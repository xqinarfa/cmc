import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import type {
  ApiUserNotification,
  ApiUserActivityLogItem,
  NotificationWebSocketCallbacks,
} from "@/lib/api/notifications";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => "/notifikasi",
}));

let wsCallbacks: NotificationWebSocketCallbacks | null = null;
const mockFetchNotifications = vi.fn();
const mockMarkNotificationReadApi = vi.fn();
const mockMarkAllNotificationsReadApi = vi.fn();
const mockFetchUserActivities = vi.fn();

vi.mock("@/lib/api/notifications", async () => {
  const actual = await vi.importActual<
    typeof import("@/lib/api/notifications")
  >("@/lib/api/notifications");
  return {
    ...actual,
    fetchNotifications: (...args: unknown[]) => mockFetchNotifications(...args),
    markNotificationReadApi: (...args: unknown[]) =>
      mockMarkNotificationReadApi(...args),
    markAllNotificationsReadApi: (...args: unknown[]) =>
      mockMarkAllNotificationsReadApi(...args),
    fetchUserActivities: (...args: unknown[]) =>
      mockFetchUserActivities(...args),
    subscribeNotificationWebSocket: (cbs: NotificationWebSocketCallbacks) => {
      wsCallbacks = cbs;
      cbs.onStatusChange?.("live");
      return () => {
        wsCallbacks = null;
      };
    },
  };
});

vi.mock("@/components/common", async () => {
  const { NavbarNotificationBell } = await import(
    "@/components/common/NavbarNotificationBell"
  );
  return {
    AppNavbar: () => (
      <header data-testid="mock-navbar">
        <NavbarNotificationBell />
      </header>
    ),
    AppFooter: () => <footer data-testid="mock-footer" />,
  };
});

import NotifikasiPage from "@/app/notifikasi/page";
import { notificationStore } from "@/lib/stores/notificationStore";

const SAMPLE_NOTIFICATIONS: ApiUserNotification[] = [
  {
    id: "notif-unread-1",
    session_id: "sess-1",
    session_title: "Coaching Kepemimpinan",
    category: "pertemuan",
    action: "meeting_created",
    title: "Pertemuan #1 Ditambahkan",
    message: "Jadwal Pertemuan #1 berhasil dibuat oleh Coach Budi.",
    actor_name: "Coach Budi",
    actor_role: "Coach",
    link_url: "/sesi/detail/sess-1?tab=pertemuan",
    is_read: false,
    created_at: new Date().toISOString(),
  },
  {
    id: "notif-read-1",
    session_id: "sess-1",
    session_title: "Coaching Kepemimpinan",
    category: "verifikasi",
    action: "session_approved",
    title: "Sesi Disetujui Verifikator",
    message: "Verifikator menyetujui sesi Coaching Kepemimpinan.",
    actor_name: "Dr. Verifikator",
    actor_role: "Verifikator",
    link_url: "/sesi/detail/sess-1",
    is_read: true,
    read_at: new Date().toISOString(),
    created_at: new Date(Date.now() - 3600_000).toISOString(),
  },
];

const SAMPLE_ACTIVITIES: ApiUserActivityLogItem[] = [
  {
    id: "act-1",
    session_id: "sess-1",
    session_title: "Coaching Kepemimpinan",
    session_type: "coaching",
    category: "laporan_peserta",
    action: "report_submitted",
    title: "Laporan Pertemuan #1 Dikirim",
    description: "Peserta mengirim laporan hasil pertemuan pertama.",
    actor_name: "Andi Pratama",
    actor_role: "Peserta",
    created_at: new Date().toISOString(),
  },
];

describe("Modul Notifikasi Real-Time & Aktivitas User", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    notificationStore.resetAll();
    localStorage.setItem("auth_token", "test-jwt-token");
    mockFetchNotifications.mockResolvedValue({
      items: SAMPLE_NOTIFICATIONS,
      unread_count: 1,
      total_count: 2,
    });
    mockMarkNotificationReadApi.mockImplementation(async (id: string) => ({
      ...SAMPLE_NOTIFICATIONS[0],
      id,
      is_read: true,
      read_at: new Date().toISOString(),
    }));
    mockMarkAllNotificationsReadApi.mockResolvedValue({ updated_count: 1 });
    mockFetchUserActivities.mockResolvedValue(SAMPLE_ACTIVITIES);
  });

  afterEach(() => {
    notificationStore.resetAll();
    localStorage.clear();
  });

  it("menampilkan notifikasi belum dibaca di navbar, menyimpan arsip sudah dibaca di /notifikasi, menerima push WebSocket, dan memuat tab Aktivitas User secara lazy", async () => {
    render(<NotifikasiPage />);

    // 1. Both unread and read notifications are visible in /notifikasi (Semua)
    await waitFor(() => {
      expect(screen.getByText("Pertemuan #1 Ditambahkan")).toBeInTheDocument();
      expect(screen.getByText("Sesi Disetujui Verifikator")).toBeInTheDocument();
    });

    // Activity tab has NOT fetched yet (lazy-loaded only when active!)
    expect(mockFetchUserActivities).not.toHaveBeenCalled();

    // 2. Navbar bell badge shows 1 unread, and popover shows ONLY unread items
    expect(screen.getByTestId("navbar-unread-badge")).toHaveTextContent("1");
    fireEvent.click(screen.getByRole("button", { name: /Notifikasi \(1 belum dibaca\)/i }));
    await waitFor(() => {
      expect(screen.getByText("Notifikasi Belum Dibaca")).toBeInTheDocument();
    });

    // 3. Incoming real-time WebSocket notification updates badge and list immediately without reload
    const realtimeNotif: ApiUserNotification = {
      id: "notif-ws-live",
      session_id: "sess-1",
      session_title: "Coaching Kepemimpinan",
      category: "diskusi",
      action: "chat_message_sent",
      title: "Pesan Diskusi Baru",
      message: "Coach Budi: Mohon siapkan bahan pertemuan besok.",
      actor_name: "Coach Budi",
      actor_role: "Coach",
      link_url: "/sesi/detail/sess-1?tab=diskusi",
      is_read: false,
      created_at: new Date().toISOString(),
    };
    act(() => {
      wsCallbacks?.onNotification?.(realtimeNotif);
    });

    await waitFor(() => {
      expect(screen.getByTestId("navbar-unread-badge")).toHaveTextContent("2");
      expect(screen.getAllByText("Pesan Diskusi Baru").length).toBeGreaterThanOrEqual(1);
    });

    // 4. Close popover & filter "Sudah Dibaca" -> main list shows ONLY permanently archived read notifications
    fireEvent.click(screen.getByRole("button", { name: /^Tutup$/i }));
    fireEvent.click(screen.getByRole("button", { name: /Sudah Dibaca \(1\)/i }));
    await waitFor(() => {
      expect(screen.getByText("Sesi Disetujui Verifikator")).toBeInTheDocument();
      expect(screen.queryByText("Pertemuan #1 Ditambahkan")).not.toBeInTheDocument();
    });

    // 5. Switch back to "Semua" and mark all as read -> badge disappears, but all 3 stay recorded!
    fireEvent.click(screen.getByRole("button", { name: /Semua \(3\)/i }));
    fireEvent.click(screen.getByRole("button", { name: /Tandai Semua Dibaca/i }));
    await waitFor(() => {
      expect(mockMarkAllNotificationsReadApi).toHaveBeenCalledTimes(1);
      expect(screen.queryByTestId("navbar-unread-badge")).not.toBeInTheDocument();
      expect(screen.getByText("Sesi Disetujui Verifikator")).toBeInTheDocument();
      expect(screen.getByText("Pertemuan #1 Ditambahkan")).toBeInTheDocument();
    });

    // 6. Clicking "Aktivitas User" tab lazy-loads user activity logs
    fireEvent.click(screen.getByRole("tab", { name: /Aktivitas User/i }));
    await waitFor(() => {
      expect(mockFetchUserActivities).toHaveBeenCalledWith({
        scope: "mine",
        category: "semua",
        limit: 200,
      });
      expect(screen.getByText("Laporan Pertemuan #1 Dikirim")).toBeInTheDocument();
    });
  });
});
