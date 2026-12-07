"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import {
  fetchNotifications,
  markAllNotificationsReadApi,
  markNotificationReadApi,
  subscribeNotificationWebSocket,
  type ApiUserNotification,
  type NotificationStreamStatus,
} from "@/lib/api/notifications";

export interface NotificationStoreState {
  items: ApiUserNotification[];
  unreadCount: number;
  totalCount: number;
  loading: boolean;
  initialized: boolean;
  streamStatus: NotificationStreamStatus;
  errorMsg: string | null;
}

const DEFAULT_STATE: NotificationStoreState = {
  items: [],
  unreadCount: 0,
  totalCount: 0,
  loading: false,
  initialized: false,
  streamStatus: "idle",
  errorMsg: null,
};

let state: NotificationStoreState = { ...DEFAULT_STATE };
const listeners = new Set<() => void>();
let subscribersCount = 0;
let unsubscribeWS: (() => void) | null = null;
let teardownTimer: ReturnType<typeof setTimeout> | null = null;
let wasReconnecting = false;
let inFlightFetch: Promise<void> | null = null;

function emit() {
  listeners.forEach((listener) => listener());
}

function setState(
  updater: (prev: NotificationStoreState) => NotificationStoreState,
) {
  state = updater(state);
  emit();
}

function hasAuthToken(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(
    localStorage.getItem("auth_token") ||
      localStorage.getItem("token") ||
      localStorage.getItem("cmc_token"),
  );
}

async function loadNotifications(silent = false): Promise<void> {
  if (!hasAuthToken()) {
    setState((prev) => ({
      ...prev,
      loading: false,
      initialized: true,
      streamStatus: "idle",
    }));
    return;
  }

  if (inFlightFetch) {
    return inFlightFetch;
  }

  if (!silent && !state.initialized) {
    setState((prev) => ({ ...prev, loading: true, errorMsg: null }));
  }

  inFlightFetch = (async () => {
    try {
      const res = await fetchNotifications({ status: "all", limit: 150 });
      setState((prev) => ({
        ...prev,
        items: res.items,
        unreadCount: res.unread_count,
        totalCount: res.total_count,
        loading: false,
        initialized: true,
        errorMsg: null,
      }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        loading: false,
        initialized: true,
        errorMsg:
          err instanceof Error ? err.message : "Gagal memuat notifikasi",
      }));
    } finally {
      inFlightFetch = null;
    }
  })();

  return inFlightFetch;
}

function ensureWebSocketConnected() {
  if (teardownTimer) {
    clearTimeout(teardownTimer);
    teardownTimer = null;
  }
  if (!hasAuthToken() || unsubscribeWS) return;

  unsubscribeWS = subscribeNotificationWebSocket({
    onStatusChange: (status) => {
      setState((prev) => ({ ...prev, streamStatus: status }));
      if (status === "reconnecting") {
        wasReconnecting = true;
      } else if (status === "live" && wasReconnecting) {
        wasReconnecting = false;
        void loadNotifications(true);
      }
    },
    onConnected: (info) => {
      if (typeof info.unread_count === "number") {
        setState((prev) => ({
          ...prev,
          unreadCount: info.unread_count ?? prev.unreadCount,
        }));
      }
    },
    onNotification: (incoming) => {
      setState((prev) => {
        if (prev.items.some((n) => n.id === incoming.id)) {
          return prev;
        }
        const nextItems = [incoming, ...prev.items];
        const nextUnread = incoming.is_read
          ? prev.unreadCount
          : prev.unreadCount + 1;
        return {
          ...prev,
          items: nextItems,
          unreadCount: nextUnread,
          totalCount: prev.totalCount + 1,
        };
      });
    },
    onNotificationRead: (updated) => {
      setState((prev) => {
        let wasUnread = false;
        const nextItems = prev.items.map((n) => {
          if (n.id !== updated.id) return n;
          if (!n.is_read) wasUnread = true;
          return {
            ...n,
            is_read: true,
            read_at: updated.read_at || new Date().toISOString(),
          };
        });
        return {
          ...prev,
          items: nextItems,
          unreadCount: wasUnread
            ? Math.max(0, prev.unreadCount - 1)
            : prev.unreadCount,
        };
      });
    },
    onAllRead: (payload) => {
      const readAt = payload.read_at || new Date().toISOString();
      setState((prev) => ({
        ...prev,
        unreadCount: 0,
        items: prev.items.map((n) =>
          n.is_read ? n : { ...n, is_read: true, read_at: readAt },
        ),
      }));
    },
  });
}

export const notificationStore = {
  /** Reset all state and close active WebSocket (used on logout and in tests). */
  resetAll() {
    if (teardownTimer) {
      clearTimeout(teardownTimer);
      teardownTimer = null;
    }
    if (unsubscribeWS) {
      unsubscribeWS();
      unsubscribeWS = null;
    }
    wasReconnecting = false;
    inFlightFetch = null;
    state = { ...DEFAULT_STATE };
    emit();
  },

  async refresh(silent = false) {
    await loadNotifications(silent);
  },

  async markAsRead(notificationId: string) {
    const existing = state.items.find((n) => n.id === notificationId);
    if (existing?.is_read) return;

    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      unreadCount: Math.max(0, prev.unreadCount - 1),
      items: prev.items.map((n) =>
        n.id === notificationId ? { ...n, is_read: true, read_at: nowIso } : n,
      ),
    }));

    try {
      const updated = await markNotificationReadApi(notificationId);
      setState((prev) => ({
        ...prev,
        items: prev.items.map((n) =>
          n.id === notificationId ? { ...n, ...updated, is_read: true } : n,
        ),
      }));
    } catch {
      // Non-blocking fallback; refresh to re-sync with server
      void loadNotifications(true);
    }
  },

  async markAllAsRead() {
    if (state.unreadCount === 0) return;

    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      unreadCount: 0,
      items: prev.items.map((n) =>
        n.is_read ? n : { ...n, is_read: true, read_at: nowIso },
      ),
    }));

    try {
      await markAllNotificationsReadApi();
    } catch {
      void loadNotifications(true);
    }
  },
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const getSnapshot = (): NotificationStoreState => state;
const getServerSnapshot = (): NotificationStoreState => DEFAULT_STATE;

/**
 * Isolated external-store hook for real-time user notifications.
 * Only components subscribing via this hook re-render on incoming WebSocket notifications.
 */
export function useNotifications(): NotificationStoreState {
  const stableSubscribe = useCallback(subscribe, []);
  const stableSnapshot = useCallback(getSnapshot, []);

  const current = useSyncExternalStore(
    stableSubscribe,
    stableSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    subscribersCount += 1;
    if (!state.initialized) {
      void loadNotifications(false);
    }
    ensureWebSocketConnected();

    return () => {
      subscribersCount = Math.max(0, subscribersCount - 1);
      if (subscribersCount === 0) {
        teardownTimer = setTimeout(() => {
          if (subscribersCount === 0 && unsubscribeWS) {
            unsubscribeWS();
            unsubscribeWS = null;
          }
        }, 3000);
      }
    };
  }, []);

  return current;
}
