// API Client & WebSocket subscriber untuk modul Notifikasi Real-Time & Log Aktivitas User

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";

export interface ApiUserNotification {
  id: string;
  recipient_user_id?: string;
  recipient_nip?: string;
  session_id?: string;
  session_title?: string;
  category: string;
  action: string;
  title: string;
  message: string;
  actor_user_id?: string;
  actor_nip?: string;
  actor_name?: string;
  actor_role?: string;
  link_url?: string;
  is_read: boolean;
  read_at?: string | null;
  created_at: string;
}

export interface ApiNotificationListResult {
  items: ApiUserNotification[];
  unread_count: number;
  total_count: number;
}

export interface ApiUserActivityLogItem {
  id: string;
  session_id: string;
  session_title?: string;
  session_type?: string;
  category: string;
  action: string;
  title: string;
  description?: string;
  actor_user_id?: string;
  actor_nip?: string;
  actor_name?: string;
  actor_role?: string;
  target_type?: string;
  target_id?: string;
  target_label?: string;
  metadata?: string;
  created_at: string;
}

function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  const raw =
    localStorage.getItem("auth_token") ||
    localStorage.getItem("token") ||
    localStorage.getItem("cmc_token") ||
    null;
  if (!raw || raw.startsWith("demo-token")) return null;
  return raw;
}

async function notifFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      message = body.error || body.message || message;
    } catch {}
    throw new Error(message);
  }

  const body = await res.json();
  return (body.data ?? body) as T;
}

export async function fetchNotifications(params?: {
  status?: "all" | "unread" | "read";
  category?: string;
  limit?: number;
}): Promise<ApiNotificationListResult> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.category && params.category !== "semua") {
    qs.set("category", params.category);
  }
  if (params?.limit) qs.set("limit", String(params.limit));
  const query = qs.toString() ? `?${qs.toString()}` : "";

  const result = await notifFetch<ApiNotificationListResult>(
    `/notifications${query}`,
  );
  return {
    items: Array.isArray(result?.items) ? result.items : [],
    unread_count: Number(result?.unread_count ?? 0),
    total_count: Number(result?.total_count ?? 0),
  };
}

export async function markNotificationReadApi(
  notificationId: string,
): Promise<ApiUserNotification> {
  return notifFetch<ApiUserNotification>(
    `/notifications/${encodeURIComponent(notificationId)}/read`,
    { method: "POST" },
  );
}

export async function markAllNotificationsReadApi(): Promise<{
  updated_count: number;
}> {
  return notifFetch<{ updated_count: number }>(`/notifications/read-all`, {
    method: "POST",
  });
}

export async function fetchUserActivities(params?: {
  scope?: "mine" | "all";
  category?: string;
  limit?: number;
}): Promise<ApiUserActivityLogItem[]> {
  const qs = new URLSearchParams();
  if (params?.scope) qs.set("scope", params.scope);
  if (params?.category && params.category !== "semua") {
    qs.set("category", params.category);
  }
  if (params?.limit) qs.set("limit", String(params.limit));
  const query = qs.toString() ? `?${qs.toString()}` : "";

  const result = await notifFetch<ApiUserActivityLogItem[]>(
    `/notifications/activities${query}`,
  );
  return Array.isArray(result) ? result : [];
}

export type NotificationStreamStatus =
  | "idle"
  | "connecting"
  | "live"
  | "reconnecting";

export interface NotificationWebSocketCallbacks {
  onStatusChange?: (status: NotificationStreamStatus) => void;
  onConnected?: (info: { user_id?: string; unread_count?: number }) => void;
  onNotification?: (notif: ApiUserNotification) => void;
  onNotificationRead?: (notif: ApiUserNotification) => void;
  onAllRead?: (payload: { updated_count?: number; read_at?: string }) => void;
}

/**
 * Opens a persistent real-time WebSocket connection to `/api/v1/notifications/ws`
 * with 25-second ping keepalive and exponential-backoff auto-reconnect (zero page reload).
 */
export function subscribeNotificationWebSocket(
  callbacks: NotificationWebSocketCallbacks,
): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  let closed = false;
  let ws: WebSocket | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let pingTimer: ReturnType<typeof setInterval> | null = null;
  let attempt = 0;

  const dispatchEvent = (type: string, payload: unknown) => {
    switch (type) {
      case "connected":
        callbacks.onConnected?.(
          (payload as { user_id?: string; unread_count?: number }) || {},
        );
        break;
      case "notification":
        if (payload && typeof payload === "object") {
          callbacks.onNotification?.(payload as ApiUserNotification);
        }
        break;
      case "notification_read":
        if (payload && typeof payload === "object") {
          callbacks.onNotificationRead?.(payload as ApiUserNotification);
        }
        break;
      case "notifications_read_all":
        callbacks.onAllRead?.(
          (payload as { updated_count?: number; read_at?: string }) || {},
        );
        break;
      default:
        break;
    }
  };

  const scheduleReconnect = () => {
    if (closed) return;
    callbacks.onStatusChange?.("reconnecting");
    const delayMs = Math.min(15000, 1500 * Math.pow(1.6, attempt));
    attempt += 1;
    retryTimer = setTimeout(() => {
      if (!closed) connect();
    }, delayMs);
  };

  const connect = () => {
    if (closed) return;
    const token = getAuthToken();
    if (!token || typeof WebSocket === "undefined") {
      callbacks.onStatusChange?.("idle");
      return;
    }

    callbacks.onStatusChange?.(attempt === 0 ? "connecting" : "reconnecting");
    let wsBase: string;
    if (/^https?:\/\//i.test(API_BASE)) {
      wsBase = API_BASE.replace(/^http:\/\//i, "ws://").replace(
        /^https:\/\//i,
        "wss://",
      );
    } else if (/^wss?:\/\//i.test(API_BASE)) {
      wsBase = API_BASE;
    } else {
      const wsProto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const cleanPath = API_BASE.startsWith("/") ? API_BASE : `/${API_BASE}`;
      wsBase = `${wsProto}//${window.location.host}${cleanPath}`;
    }
    const wsUrl = `${wsBase}/notifications/ws?token=${encodeURIComponent(token)}`;

    try {
      const socket = new WebSocket(wsUrl);
      ws = socket;

      socket.onopen = () => {
        if (closed) {
          socket.close();
          return;
        }
        attempt = 0;
        callbacks.onStatusChange?.("live");
        if (pingTimer) clearInterval(pingTimer);
        pingTimer = setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) {
            try {
              socket.send(JSON.stringify({ type: "ping" }));
            } catch {}
          }
        }, 25000);
      };

      socket.onmessage = (ev) => {
        if (closed || typeof ev.data !== "string") return;
        try {
          const frame = JSON.parse(ev.data) as {
            type?: string;
            payload?: unknown;
          };
          if (frame && frame.type) {
            dispatchEvent(frame.type, frame.payload);
          }
        } catch {}
      };

      socket.onerror = () => {
        // onclose will handle reconnect
      };

      socket.onclose = () => {
        if (pingTimer) {
          clearInterval(pingTimer);
          pingTimer = null;
        }
        if (ws === socket) {
          ws = null;
        }
        if (closed) return;
        scheduleReconnect();
      };
    } catch {
      scheduleReconnect();
    }
  };

  connect();

  return () => {
    closed = true;
    if (retryTimer) clearTimeout(retryTimer);
    if (pingTimer) clearInterval(pingTimer);
    if (ws) {
      try {
        ws.close();
      } catch {}
      ws = null;
    }
  };
}

export const NOTIFICATION_CATEGORIES: {
  key: string;
  label: string;
  badgeClass: string;
  dotClass: string;
}[] = [
  {
    key: "semua",
    label: "Semua Kategori",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    dotClass: "bg-slate-500",
  },
  {
    key: "pembuatan_sesi",
    label: "Pembuatan Sesi",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    dotClass: "bg-blue-600",
  },
  {
    key: "peserta_moderator",
    label: "Peserta & Moderator",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    dotClass: "bg-indigo-600",
  },
  {
    key: "pertemuan",
    label: "Jadwal Pertemuan",
    badgeClass: "bg-cyan-50 text-cyan-700 border-cyan-200",
    dotClass: "bg-cyan-600",
  },
  {
    key: "laporan_peserta",
    label: "Laporan Pertemuan",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    dotClass: "bg-amber-500",
  },
  {
    key: "pelaksanaan",
    label: "Pelaksanaan & Pengingat",
    badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
    dotClass: "bg-purple-600",
  },
  {
    key: "verifikasi",
    label: "Verifikasi Sesi",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dotClass: "bg-emerald-600",
  },
  {
    key: "diskusi",
    label: "Pesan & Diskusi",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
    dotClass: "bg-sky-500",
  },
];

export function getNotificationCategoryMeta(category?: string, action?: string) {
  if (action === "session_declined_by_practitioner") {
    return {
      key: category || "verifikasi",
      label: "Sesi Ditolak",
      badgeClass: "bg-red-50 text-red-700 border-red-200",
      dotClass: "bg-red-600",
    };
  }
  if (action === "session_accepted_by_practitioner") {
    return {
      key: category || "verifikasi",
      label: "Sesi Diterima",
      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
      dotClass: "bg-emerald-600",
    };
  }
  if (action === "session_rejected_revision") {
    return {
      key: category || "verifikasi",
      label: "Perlu Perbaikan",
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
      dotClass: "bg-rose-600",
    };
  }
  const found = NOTIFICATION_CATEGORIES.find((c) => c.key === category);
  if (found) return found;
  return {
    key: category || "lainnya",
    label: category || "Aktivitas",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    dotClass: "bg-blue-600",
  };
}

export function formatRelativeNotificationTime(iso?: string | null): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 45) return "Baru saja";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} menit yang lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam yang lalu`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay === 1) return "Kemarin";
  if (diffDay < 7) return `${diffDay} hari yang lalu`;
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
