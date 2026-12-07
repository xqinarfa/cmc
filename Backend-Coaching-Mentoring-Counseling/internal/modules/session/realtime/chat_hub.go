package realtime

import (
	"encoding/json"
	"fmt"
	"log/slog"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/nats-io/nats.go"

	platformnats "github.com/kalanara/cmc-backend/internal/platform/nats"
)

// ChatEventType defines real-time event names emitted over WebSocket / SSE / NATS.
type ChatEventType string

const (
	EventConnected      ChatEventType = "connected"
	EventMessage        ChatEventType = "message"
	EventMessageUpdated ChatEventType = "message_updated"
	EventReadReceipt    ChatEventType = "read_receipt"
	EventPresence       ChatEventType = "presence"
	EventPong           ChatEventType = "pong"
)

// OnlineParticipant represents a currently connected user in a session chat room.
type OnlineParticipant struct {
	UserID   uuid.UUID `json:"user_id"`
	UserName string    `json:"user_name"`
	UserRole string    `json:"user_role"`
}

// PresencePayload is broadcast when users join or leave a session's chat stream.
type PresencePayload struct {
	SessionID   uuid.UUID           `json:"session_id"`
	OnlineCount int                 `json:"online_count"`
	OnlineUsers []OnlineParticipant `json:"online_users"`
}

// ChatEvent is a single real-time event streamed to session subscribers.
type ChatEvent struct {
	Type      ChatEventType `json:"type"`
	SessionID uuid.UUID     `json:"session_id"`
	Payload   any           `json:"payload"`
	Timestamp time.Time     `json:"timestamp"`
}

type natsChatEnvelope struct {
	NodeID    string          `json:"node_id"`
	Type      ChatEventType   `json:"type"`
	SessionID uuid.UUID       `json:"session_id"`
	Payload   json.RawMessage `json:"payload"`
	Timestamp time.Time       `json:"timestamp"`
}

type subscriber struct {
	ch   chan ChatEvent
	user OnlineParticipant
}

// ChatHub manages real-time session chat subscriptions, online presence,
// and optional NATS pub/sub fan-out across backend instances.
type ChatHub struct {
	mu         sync.RWMutex
	rooms      map[uuid.UUID]map[*subscriber]struct{}
	nodeID     string
	natsClient *platformnats.Client
	natsSub    *nats.Subscription
}

// NewChatHub creates a new thread-safe session chat hub.
func NewChatHub() *ChatHub {
	return &ChatHub{
		rooms:  make(map[uuid.UUID]map[*subscriber]struct{}),
		nodeID: uuid.NewString(),
	}
}

// AttachNATS connects the hub to NATS Pub/Sub (`session.chat.*`) so chat events
// propagate in real time across multiple backend instances.
func (h *ChatHub) AttachNATS(nc *platformnats.Client) {
	if nc == nil || nc.Conn == nil {
		return
	}
	h.mu.Lock()
	h.natsClient = nc
	if h.natsSub != nil {
		_ = h.natsSub.Unsubscribe()
	}
	sub, err := nc.Conn.Subscribe("session.chat.*", func(m *nats.Msg) {
		var env natsChatEnvelope
		if err := json.Unmarshal(m.Data, &env); err != nil {
			return
		}
		if env.NodeID == h.nodeID {
			// Already delivered locally on publish
			return
		}
		var payload any
		_ = json.Unmarshal(env.Payload, &payload)
		h.deliverLocal(env.SessionID, ChatEvent{
			Type:      env.Type,
			SessionID: env.SessionID,
			Payload:   payload,
			Timestamp: env.Timestamp,
		})
	})
	if err != nil {
		slog.Warn("Failed to subscribe ChatHub to NATS", "error", err)
	} else {
		h.natsSub = sub
		slog.Info("ChatHub connected to NATS real-time pub/sub", "subject", "session.chat.*")
	}
	h.mu.Unlock()
}

// Subscribe registers a client for real-time events in a session room and returns
// its event channel, the current online presence snapshot, and an unsubscribe callback.
func (h *ChatHub) Subscribe(sessionID uuid.UUID, user OnlineParticipant) (<-chan ChatEvent, PresencePayload, func()) {
	sub := &subscriber{
		ch:   make(chan ChatEvent, 64),
		user: user,
	}

	h.mu.Lock()
	if _, ok := h.rooms[sessionID]; !ok {
		h.rooms[sessionID] = make(map[*subscriber]struct{})
	}
	h.rooms[sessionID][sub] = struct{}{}
	presence := h.snapshotPresenceLocked(sessionID)
	h.mu.Unlock()

	h.Publish(sessionID, EventPresence, presence)

	var once sync.Once
	unsubscribe := func() {
		once.Do(func() {
			h.mu.Lock()
			if subs, ok := h.rooms[sessionID]; ok {
				delete(subs, sub)
				if len(subs) == 0 {
					delete(h.rooms, sessionID)
				}
			}
			updatedPresence := h.snapshotPresenceLocked(sessionID)
			close(sub.ch)
			h.mu.Unlock()

			if updatedPresence.OnlineCount > 0 {
				h.Publish(sessionID, EventPresence, updatedPresence)
			}
		})
	}

	return sub.ch, presence, unsubscribe
}

// Publish delivers an event to local subscribers immediately and fans it out over NATS.
func (h *ChatHub) Publish(sessionID uuid.UUID, eventType ChatEventType, payload any) {
	evt := ChatEvent{
		Type:      eventType,
		SessionID: sessionID,
		Payload:   payload,
		Timestamp: time.Now().UTC(),
	}

	h.deliverLocal(sessionID, evt)

	h.mu.RLock()
	nc := h.natsClient
	nodeID := h.nodeID
	h.mu.RUnlock()

	if nc != nil && nc.Conn != nil && nc.Conn.IsConnected() {
		if rawPayload, err := json.Marshal(payload); err == nil {
			env := natsChatEnvelope{
				NodeID:    nodeID,
				Type:      eventType,
				SessionID: sessionID,
				Payload:   rawPayload,
				Timestamp: evt.Timestamp,
			}
			if rawEnv, err := json.Marshal(env); err == nil {
				subject := fmt.Sprintf("session.chat.%s", sessionID.String())
				_ = nc.Conn.Publish(subject, rawEnv)
			}
		}
	}
}

func (h *ChatHub) deliverLocal(sessionID uuid.UUID, evt ChatEvent) {
	h.mu.RLock()
	subs := h.rooms[sessionID]
	for sub := range subs {
		select {
		case sub.ch <- evt:
		default:
			// Drop if client buffer is full to avoid blocking broadcasters
		}
	}
	h.mu.RUnlock()
}

func (h *ChatHub) snapshotPresenceLocked(sessionID uuid.UUID) PresencePayload {
	subs := h.rooms[sessionID]
	seen := make(map[uuid.UUID]OnlineParticipant, len(subs))
	users := make([]OnlineParticipant, 0, len(subs))
	for sub := range subs {
		if _, exists := seen[sub.user.UserID]; !exists {
			seen[sub.user.UserID] = sub.user
			users = append(users, sub.user)
		}
	}
	return PresencePayload{
		SessionID:   sessionID,
		OnlineCount: len(users),
		OnlineUsers: users,
	}
}
