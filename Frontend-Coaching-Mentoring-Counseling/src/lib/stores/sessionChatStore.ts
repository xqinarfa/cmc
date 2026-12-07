"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import {
  deleteSessionChatMessage,
  fetchSessionChatMessages,
  markSessionChatRead,
  sendSessionChatMessage,
  sendSessionChatPoll,
  subscribeSessionChatStream,
  togglePinSessionChatMessage,
  toggleStarSessionChatMessage,
  updateSessionChatMessage,
  uploadSessionChatFile,
  voteSessionChatPoll,
  type ApiChatOnlineParticipant,
  type ApiChatReadReceiptEvent,
  type ApiSessionChatMessage,
  type ApiSessionChatRead,
} from "@/lib/api";

export interface LocalChatMessage extends ApiSessionChatMessage {
  _optimistic?: boolean;
}

export interface SessionChatRoomState {
  messages: LocalChatMessage[];
  loading: boolean;
  sending: boolean;
  streamStatus: "connecting" | "live" | "reconnecting";
  onlineUsers: ApiChatOnlineParticipant[];
  errorMsg: string | null;
  initialized: boolean;
}

const DEFAULT_ROOM_STATE: SessionChatRoomState = {
  messages: [],
  loading: true,
  sending: false,
  streamStatus: "connecting",
  onlineUsers: [],
  errorMsg: null,
  initialized: false,
};

interface RoomEntry {
  state: SessionChatRoomState;
  listeners: Set<() => void>;
  subscribersCount: number;
  unsubscribeStream: (() => void) | null;
  teardownTimer: ReturnType<typeof setTimeout> | null;
  markingRead: boolean;
  wasReconnecting: boolean;
  currentUserId?: string;
}

const rooms = new Map<string, RoomEntry>();

function mergeReadReceipt(
  messages: LocalChatMessage[],
  receipt: ApiChatReadReceiptEvent,
): LocalChatMessage[] {
  if (!receipt.message_ids || receipt.message_ids.length === 0) return messages;
  const idSet = new Set(receipt.message_ids);
  return messages.map((msg) => {
    if (!idSet.has(msg.id)) return msg;
    const existingReads = msg.reads || [];
    if (existingReads.some((r) => r.reader_id === receipt.reader_id)) {
      return msg;
    }
    const nextRead: ApiSessionChatRead = {
      id: `${msg.id}-${receipt.reader_id}`,
      message_id: msg.id,
      session_id: receipt.session_id,
      reader_id: receipt.reader_id,
      reader_nip: receipt.reader_nip,
      reader_name: receipt.reader_name,
      reader_role: receipt.reader_role,
      read_at: receipt.read_at,
    };
    return {
      ...msg,
      reads: [...existingReads, nextRead],
    };
  });
}

function getOrCreateRoom(sessionId: string): RoomEntry {
  let entry = rooms.get(sessionId);
  if (!entry) {
    entry = {
      state: { ...DEFAULT_ROOM_STATE },
      listeners: new Set(),
      subscribersCount: 0,
      unsubscribeStream: null,
      teardownTimer: null,
      markingRead: false,
      wasReconnecting: false,
    };
    rooms.set(sessionId, entry);
  }
  return entry;
}

function setRoomState(
  sessionId: string,
  updater: (prev: SessionChatRoomState) => SessionChatRoomState,
) {
  const entry = getOrCreateRoom(sessionId);
  entry.state = updater(entry.state);
  entry.listeners.forEach((listener) => listener());
}

async function markUnreadInternal(sessionId: string, userId?: string) {
  const entry = rooms.get(sessionId);
  if (!entry || !userId || entry.markingRead) return;
  if (
    typeof document !== "undefined" &&
    document.visibilityState === "hidden"
  ) {
    return;
  }

  const unreadIds = entry.state.messages
    .filter(
      (m) =>
        !m._optimistic &&
        !m.is_deleted &&
        m.sender_id !== userId &&
        !(m.reads || []).some((r) => r.reader_id === userId),
    )
    .map((m) => m.id);

  if (unreadIds.length === 0) return;

  entry.markingRead = true;
  try {
    const receipt = await markSessionChatRead(sessionId, unreadIds);
    if (receipt && receipt.message_ids && receipt.message_ids.length > 0) {
      setRoomState(sessionId, (prev) => ({
        ...prev,
        messages: mergeReadReceipt(prev.messages, receipt),
      }));
    }
  } catch {
    // Non-blocking read receipt error
  } finally {
    entry.markingRead = false;
  }
}

async function fetchRoomMessages(sessionId: string, silent = false) {
  const entry = getOrCreateRoom(sessionId);
  if (!silent && !entry.state.initialized) {
    setRoomState(sessionId, (prev) => ({ ...prev, loading: true, errorMsg: null }));
  }
  try {
    const list = await fetchSessionChatMessages(sessionId);
    setRoomState(sessionId, (prev) => ({
      ...prev,
      messages: list,
      loading: false,
      initialized: true,
      errorMsg: null,
    }));
    void markUnreadInternal(sessionId, entry.currentUserId);
  } catch (err) {
    setRoomState(sessionId, (prev) => ({
      ...prev,
      loading: false,
      initialized: true,
      errorMsg: err instanceof Error ? err.message : "Gagal memuat diskusi sesi",
    }));
  }
}

function ensureStreamConnected(sessionId: string) {
  const entry = getOrCreateRoom(sessionId);
  if (entry.teardownTimer) {
    clearTimeout(entry.teardownTimer);
    entry.teardownTimer = null;
  }
  if (entry.unsubscribeStream) return;

  entry.unsubscribeStream = subscribeSessionChatStream(sessionId, {
    onStatusChange: (status) => {
      setRoomState(sessionId, (prev) => ({ ...prev, streamStatus: status }));
      if (status === "reconnecting") {
        entry.wasReconnecting = true;
      } else if (status === "live" && entry.wasReconnecting) {
        entry.wasReconnecting = false;
        void fetchRoomMessages(sessionId, true);
      }
    },
    onConnected: (presence) => {
      setRoomState(sessionId, (prev) => ({
        ...prev,
        onlineUsers: presence.online_users || [],
      }));
    },
    onPresence: (presence) => {
      setRoomState(sessionId, (prev) => ({
        ...prev,
        onlineUsers: presence.online_users || [],
      }));
    },
    onMessage: (incoming) => {
      setRoomState(sessionId, (prev) => {
        if (prev.messages.some((m) => m.id === incoming.id)) {
          return prev;
        }
        const filtered = prev.messages.filter(
          (m) =>
            !(
              m._optimistic &&
              m.sender_id === incoming.sender_id &&
              m.content === incoming.content
            ),
        );
        return { ...prev, messages: [...filtered, incoming] };
      });
      if (incoming.sender_id !== entry.currentUserId) {
        void markUnreadInternal(sessionId, entry.currentUserId);
      }
    },
    onMessageUpdated: (updated) => {
      setRoomState(sessionId, (prev) => ({
        ...prev,
        messages: prev.messages.map((m) => (m.id === updated.id ? updated : m)),
      }));
    },
    onReadReceipt: (receipt) => {
      setRoomState(sessionId, (prev) => ({
        ...prev,
        messages: mergeReadReceipt(prev.messages, receipt),
      }));
    },
  });
}

export const sessionChatStore = {
  /** Reset all in-memory rooms (useful in unit tests). */
  resetAll() {
    rooms.forEach((entry) => {
      if (entry.teardownTimer) clearTimeout(entry.teardownTimer);
      if (entry.unsubscribeStream) entry.unsubscribeStream();
    });
    rooms.clear();
  },

  clearError(sessionId: string) {
    setRoomState(sessionId, (prev) => ({ ...prev, errorMsg: null }));
  },

  setError(sessionId: string, msg: string) {
    setRoomState(sessionId, (prev) => ({ ...prev, errorMsg: msg }));
  },

  async sendText(
    sessionId: string,
    content: string,
    sender: { id: string; name: string; role: string },
  ) {
    const trimmed = content.trim();
    if (!trimmed) return false;

    const optimisticId = `temp-${Date.now()}`;
    const optimisticMsg: LocalChatMessage = {
      id: optimisticId,
      session_id: sessionId,
      sender_id: sender.id || "me",
      sender_name: sender.name,
      sender_role: sender.role,
      message_type: "text",
      content: trimmed,
      reads: [],
      poll_votes: [],
      stars: [],
      created_at: new Date().toISOString(),
      _optimistic: true,
    };

    setRoomState(sessionId, (prev) => ({
      ...prev,
      sending: true,
      errorMsg: null,
      messages: [...prev.messages, optimisticMsg],
    }));

    try {
      const persisted = await sendSessionChatMessage(sessionId, trimmed);
      setRoomState(sessionId, (prev) => {
        const nextMessages = prev.messages.some((m) => m.id === persisted.id)
          ? prev.messages.filter((m) => m.id !== optimisticId)
          : prev.messages.map((m) => (m.id === optimisticId ? persisted : m));
        return { ...prev, sending: false, messages: nextMessages };
      });
      return true;
    } catch (err) {
      setRoomState(sessionId, (prev) => ({
        ...prev,
        sending: false,
        messages: prev.messages.filter((m) => m.id !== optimisticId),
        errorMsg:
          err instanceof Error ? err.message : "Gagal mengirim pesan diskusi",
      }));
      return false;
    }
  },

  async uploadFile(
    sessionId: string,
    file: File,
    kind: "media" | "document",
    caption?: string,
  ) {
    setRoomState(sessionId, (prev) => ({ ...prev, sending: true, errorMsg: null }));
    try {
      const persisted = await uploadSessionChatFile(sessionId, file, kind, caption);
      setRoomState(sessionId, (prev) => ({
        ...prev,
        sending: false,
        messages: prev.messages.some((m) => m.id === persisted.id)
          ? prev.messages
          : [...prev.messages, persisted],
      }));
      return true;
    } catch (err) {
      setRoomState(sessionId, (prev) => ({
        ...prev,
        sending: false,
        errorMsg:
          err instanceof Error ? err.message : "Gagal mengunggah lampiran",
      }));
      return false;
    }
  },

  async sendPoll(
    sessionId: string,
    input: { question: string; options: string[]; allowMultiple?: boolean },
  ) {
    setRoomState(sessionId, (prev) => ({ ...prev, sending: true, errorMsg: null }));
    try {
      const created = await sendSessionChatPoll(sessionId, input);
      setRoomState(sessionId, (prev) => ({
        ...prev,
        sending: false,
        messages: prev.messages.some((m) => m.id === created.id)
          ? prev.messages
          : [...prev.messages, created],
      }));
      return true;
    } catch (err) {
      setRoomState(sessionId, (prev) => ({
        ...prev,
        sending: false,
        errorMsg: err instanceof Error ? err.message : "Gagal membuat polling",
      }));
      return false;
    }
  },

  async editMessage(sessionId: string, messageId: string, content: string) {
    try {
      setRoomState(sessionId, (prev) => ({ ...prev, errorMsg: null }));
      const updated = await updateSessionChatMessage(sessionId, messageId, content);
      setRoomState(sessionId, (prev) => ({
        ...prev,
        messages: prev.messages.map((m) => (m.id === updated.id ? updated : m)),
      }));
      return true;
    } catch (err) {
      setRoomState(sessionId, (prev) => ({
        ...prev,
        errorMsg: err instanceof Error ? err.message : "Gagal mengubah pesan",
      }));
      return false;
    }
  },

  async deleteMessage(sessionId: string, messageId: string) {
    try {
      setRoomState(sessionId, (prev) => ({ ...prev, errorMsg: null }));
      const deleted = await deleteSessionChatMessage(sessionId, messageId);
      setRoomState(sessionId, (prev) => ({
        ...prev,
        messages: prev.messages.map((m) => (m.id === deleted.id ? deleted : m)),
      }));
      return true;
    } catch (err) {
      setRoomState(sessionId, (prev) => ({
        ...prev,
        errorMsg: err instanceof Error ? err.message : "Gagal menghapus pesan",
      }));
      return false;
    }
  },

  async togglePin(sessionId: string, messageId: string) {
    try {
      setRoomState(sessionId, (prev) => ({ ...prev, errorMsg: null }));
      const updated = await togglePinSessionChatMessage(sessionId, messageId);
      setRoomState(sessionId, (prev) => ({
        ...prev,
        messages: prev.messages.map((m) => (m.id === updated.id ? updated : m)),
      }));
    } catch (err) {
      setRoomState(sessionId, (prev) => ({
        ...prev,
        errorMsg:
          err instanceof Error ? err.message : "Gagal mengubah status pin",
      }));
    }
  },

  async toggleStar(sessionId: string, messageId: string, currentUserId?: string) {
    if (!currentUserId) return;
    try {
      setRoomState(sessionId, (prev) => ({ ...prev, errorMsg: null }));
      const res = await toggleStarSessionChatMessage(sessionId, messageId);
      setRoomState(sessionId, (prev) => ({
        ...prev,
        messages: prev.messages.map((m) => {
          if (m.id !== messageId) return m;
          const existing = (m.stars || []).filter(
            (s) => s.user_id !== currentUserId,
          );
          const nextStars = res.is_starred
            ? [
                ...existing,
                {
                  id: `${messageId}-${currentUserId}`,
                  message_id: messageId,
                  session_id: sessionId,
                  user_id: currentUserId,
                  created_at: new Date().toISOString(),
                },
              ]
            : existing;
          return { ...m, stars: nextStars };
        }),
      }));
    } catch (err) {
      setRoomState(sessionId, (prev) => ({
        ...prev,
        errorMsg:
          err instanceof Error ? err.message : "Gagal mengubah bintang pesan",
      }));
    }
  },

  async votePoll(sessionId: string, messageId: string, optionId: string) {
    try {
      setRoomState(sessionId, (prev) => ({ ...prev, errorMsg: null }));
      const updated = await voteSessionChatPoll(sessionId, messageId, optionId);
      setRoomState(sessionId, (prev) => ({
        ...prev,
        messages: prev.messages.map((m) => (m.id === updated.id ? updated : m)),
      }));
    } catch (err) {
      setRoomState(sessionId, (prev) => ({
        ...prev,
        errorMsg:
          err instanceof Error ? err.message : "Gagal menyimpan suara polling",
      }));
    }
  },

  markUnread(sessionId: string, userId?: string) {
    void markUnreadInternal(sessionId, userId);
  },
};

const getServerSnapshot = (): SessionChatRoomState => DEFAULT_ROOM_STATE;

/**
 * Isolated React hook subscribing ONLY the chat component to its room state.
 * Parent page re-renders or tab switches never reload the page or reset the live socket.
 */
export function useSessionChatRoom(
  sessionId?: string,
  currentUserId?: string,
): SessionChatRoomState {
  const subscribe = useCallback(
    (listener: () => void) => {
      if (!sessionId) return () => {};
      const entry = getOrCreateRoom(sessionId);
      entry.listeners.add(listener);
      return () => {
        entry.listeners.delete(listener);
      };
    },
    [sessionId],
  );

  const getSnapshot = useCallback((): SessionChatRoomState => {
    if (!sessionId) return DEFAULT_ROOM_STATE;
    return getOrCreateRoom(sessionId).state;
  }, [sessionId]);

  const state = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    if (!sessionId) return;
    const entry = getOrCreateRoom(sessionId);
    entry.currentUserId = currentUserId;
    entry.subscribersCount += 1;

    if (!entry.state.initialized) {
      void fetchRoomMessages(sessionId, false);
    } else if (currentUserId) {
      void markUnreadInternal(sessionId, currentUserId);
    }
    ensureStreamConnected(sessionId);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void markUnreadInternal(sessionId, entry.currentUserId);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      entry.subscribersCount = Math.max(0, entry.subscribersCount - 1);
      if (entry.subscribersCount === 0) {
        // Grace period so tab switches (Sesi <-> Aktivitas) keep socket & messages warm
        entry.teardownTimer = setTimeout(() => {
          if (entry.subscribersCount === 0 && entry.unsubscribeStream) {
            entry.unsubscribeStream();
            entry.unsubscribeStream = null;
          }
        }, 2500);
      }
    };
  }, [sessionId, currentUserId]);

  return state;
}
