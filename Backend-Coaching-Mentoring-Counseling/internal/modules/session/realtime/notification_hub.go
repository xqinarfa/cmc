package realtime

import (
	"encoding/json"
	"log/slog"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/nats-io/nats.go"

	sessiondomain "github.com/kalanara/cmc-backend/internal/modules/session/domain"
	platformnats "github.com/kalanara/cmc-backend/internal/platform/nats"
)

// NotificationEventType defines real-time event names emitted over WebSocket / NATS for user notifications.
type NotificationEventType string

const (
	NotifEventConnected NotificationEventType = "connected"
	NotifEventNew       NotificationEventType = "notification"
	NotifEventRead      NotificationEventType = "notification_read"
	NotifEventReadAll   NotificationEventType = "notifications_read_all"
	NotifEventPong      NotificationEventType = "pong"
)

// NotificationEvent is a real-time frame pushed to a user's WebSocket connection.
type NotificationEvent struct {
	Type      NotificationEventType `json:"type"`
	Payload   any                   `json:"payload"`
	Timestamp time.Time             `json:"timestamp"`
}

type natsNotificationEnvelope struct {
	NodeID          string                `json:"node_id"`
	Type            NotificationEventType `json:"type"`
	RecipientUserID *uuid.UUID            `json:"recipient_user_id,omitempty"`
	RecipientNIP    string                `json:"recipient_nip,omitempty"`
	Payload         json.RawMessage       `json:"payload"`
	Timestamp       time.Time             `json:"timestamp"`
}

type notifSubscriber struct {
	ch      chan NotificationEvent
	userID  uuid.UUID
	userNIP string // normalized lowercase trimmed
}

// NotificationHub manages per-user real-time notification subscriptions across userID and NIP
// with optional NATS pub/sub fan-out for horizontal scaling.
type NotificationHub struct {
	mu         sync.RWMutex
	byUserID   map[uuid.UUID]map[*notifSubscriber]struct{}
	byNIP      map[string]map[*notifSubscriber]struct{}
	nodeID     string
	natsClient *platformnats.Client
	natsSub    *nats.Subscription
}

// NewNotificationHub creates a new thread-safe user notification hub.
func NewNotificationHub() *NotificationHub {
	return &NotificationHub{
		byUserID: make(map[uuid.UUID]map[*notifSubscriber]struct{}),
		byNIP:    make(map[string]map[*notifSubscriber]struct{}),
		nodeID:   uuid.NewString(),
	}
}

// AttachNATS subscribes the hub to NATS Pub/Sub (`user.notifications.events`) so
// notifications propagate across backend instances in real time.
func (h *NotificationHub) AttachNATS(nc *platformnats.Client) {
	if nc == nil || nc.Conn == nil {
		return
	}
	h.mu.Lock()
	h.natsClient = nc
	if h.natsSub != nil {
		_ = h.natsSub.Unsubscribe()
	}
	sub, err := nc.Conn.Subscribe("user.notifications.events", func(m *nats.Msg) {
		var env natsNotificationEnvelope
		if err := json.Unmarshal(m.Data, &env); err != nil {
			return
		}
		if env.NodeID == h.nodeID {
			return
		}
		var payload any
		_ = json.Unmarshal(env.Payload, &payload)
		h.deliverLocal(env.RecipientUserID, env.RecipientNIP, NotificationEvent{
			Type:      env.Type,
			Payload:   payload,
			Timestamp: env.Timestamp,
		})
	})
	if err != nil {
		slog.Warn("Failed to subscribe NotificationHub to NATS", "error", err)
	} else {
		h.natsSub = sub
		slog.Info("NotificationHub connected to NATS real-time pub/sub", "subject", "user.notifications.events")
	}
	h.mu.Unlock()
}

// Subscribe registers an active WebSocket connection for a user (indexed by both userID and normalized NIP).
func (h *NotificationHub) Subscribe(userID uuid.UUID, userNIP string) (<-chan NotificationEvent, func()) {
	normNIP := strings.ToLower(strings.TrimSpace(userNIP))
	sub := &notifSubscriber{
		ch:      make(chan NotificationEvent, 64),
		userID:  userID,
		userNIP: normNIP,
	}

	h.mu.Lock()
	if userID != uuid.Nil {
		if _, ok := h.byUserID[userID]; !ok {
			h.byUserID[userID] = make(map[*notifSubscriber]struct{})
		}
		h.byUserID[userID][sub] = struct{}{}
	}
	if normNIP != "" {
		if _, ok := h.byNIP[normNIP]; !ok {
			h.byNIP[normNIP] = make(map[*notifSubscriber]struct{})
		}
		h.byNIP[normNIP][sub] = struct{}{}
	}
	h.mu.Unlock()

	var once sync.Once
	unsubscribe := func() {
		once.Do(func() {
			h.mu.Lock()
			if userID != uuid.Nil {
				if subs, ok := h.byUserID[userID]; ok {
					delete(subs, sub)
					if len(subs) == 0 {
						delete(h.byUserID, userID)
					}
				}
			}
			if normNIP != "" {
				if subs, ok := h.byNIP[normNIP]; ok {
					delete(subs, sub)
					if len(subs) == 0 {
						delete(h.byNIP, normNIP)
					}
				}
			}
			close(sub.ch)
			h.mu.Unlock()
		})
	}

	return sub.ch, unsubscribe
}

// PublishNotification delivers a newly created persistent notification to the targeted user in real time.
func (h *NotificationHub) PublishNotification(notif *sessiondomain.UserNotification) {
	if notif == nil {
		return
	}
	h.PublishEvent(notif.RecipientUserID, notif.RecipientNIP, NotifEventNew, notif)
}

// PublishEvent pushes any NotificationEvent to a targeted user (matching either userID or NIP)
// and fans it out across NATS if connected.
func (h *NotificationHub) PublishEvent(recipientUserID *uuid.UUID, recipientNIP string, eventType NotificationEventType, payload any) {
	evt := NotificationEvent{
		Type:      eventType,
		Payload:   payload,
		Timestamp: time.Now().UTC(),
	}

	h.deliverLocal(recipientUserID, recipientNIP, evt)

	h.mu.RLock()
	nc := h.natsClient
	nodeID := h.nodeID
	h.mu.RUnlock()

	if nc != nil && nc.Conn != nil && nc.Conn.IsConnected() {
		if rawPayload, err := json.Marshal(payload); err == nil {
			env := natsNotificationEnvelope{
				NodeID:          nodeID,
				Type:            eventType,
				RecipientUserID: recipientUserID,
				RecipientNIP:    strings.ToLower(strings.TrimSpace(recipientNIP)),
				Payload:         rawPayload,
				Timestamp:       evt.Timestamp,
			}
			if rawEnv, err := json.Marshal(env); err == nil {
				_ = nc.Conn.Publish("user.notifications.events", rawEnv)
			}
		}
	}
}

func (h *NotificationHub) deliverLocal(recipientUserID *uuid.UUID, recipientNIP string, evt NotificationEvent) {
	normNIP := strings.ToLower(strings.TrimSpace(recipientNIP))
	delivered := make(map[*notifSubscriber]struct{})

	h.mu.RLock()
	if recipientUserID != nil && *recipientUserID != uuid.Nil {
		for sub := range h.byUserID[*recipientUserID] {
			delivered[sub] = struct{}{}
		}
	}
	if normNIP != "" {
		for sub := range h.byNIP[normNIP] {
			delivered[sub] = struct{}{}
		}
	}
	for sub := range delivered {
		select {
		case sub.ch <- evt:
		default:
			// Drop if client channel is full so broadcasters never block
		}
	}
	h.mu.RUnlock()
}
