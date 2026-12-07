import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import type { ApiSession } from "@/lib/api";

const mockPush = vi.fn();
const stableRouter = { push: mockPush };
let mockPathname = "/diskusi";

vi.mock("next/navigation", () => ({
  useRouter: () => stableRouter,
  usePathname: () => mockPathname,
}));

const mockFetchSessions = vi.fn();
const mockFetchCurrentUser = vi.fn();

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    fetchSessions: (...args: unknown[]) => mockFetchSessions(...args),
    fetchCurrentUser: (...args: unknown[]) => mockFetchCurrentUser(...args),
  };
});

const EMPTY_NOTIFICATIONS_STATE = {
  items: [],
  unreadCount: 0,
  totalCount: 0,
  loading: false,
  initialized: true,
  streamStatus: "live" as const,
  errorMsg: null,
};

vi.mock("@/lib/stores/notificationStore", () => ({
  notificationStore: {
    resetAll: vi.fn(),
    refresh: vi.fn(),
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
  },
  useNotifications: () => EMPTY_NOTIFICATIONS_STATE,
}));

vi.mock("@/components/sesi/detail/SessionLiveChatCard", () => ({
  SessionLiveChatCard: ({
    sessionId,
    currentUserRoleLabel,
    practitionerRole,
    fillHeight,
  }: {
    sessionId?: string;
    currentUserRoleLabel?: string;
    practitionerRole?: string;
    fillHeight?: boolean;
  }) => (
    <div
      data-testid="mock-live-chat"
      data-session-id={sessionId}
      data-role={currentUserRoleLabel}
      data-practitioner-role={practitionerRole}
      data-fill-height={String(Boolean(fillHeight))}
    >
      Chat Room: {sessionId}
    </div>
  ),
}));

import DiskusiPage from "@/app/diskusi/page";
import AppNavbar from "@/components/common/AppNavbar";

const SAMPLE_SESSIONS: ApiSession[] = [
  {
    id: "sess-coaching-1",
    client_id: "user-1",
    practitioner_id: "coach-1",
    type: "coaching",
    title: "Coaching Kepemimpinan Strategis",
    topic: "Kepemimpinan",
    status: "confirmed",
    token: "CMC-1111-AAAA",
    scheduled_at: "2026-12-01T08:00:00Z",
    created_at: "2026-12-01T08:00:00Z",
    updated_at: "2026-12-02T00:00:00Z",
    practitioner: {
      id: "coach-1",
      nip: "198001012005011001",
      email: "coach@dephub.go.id",
      full_name: "Coach Budi Santoso",
      role: "coach",
    },
    peserta_list: [
      {
        id: "p-1",
        session_id: "sess-coaching-1",
        user_id: "user-1",
        nip: "199001012015031001",
        nama: "Andi Pratama",
        is_moderator: true,
      },
    ],
  },
  {
    id: "sess-mentoring-2",
    client_id: "user-1",
    practitioner_id: "mentor-2",
    type: "mentoring",
    title: "Mentoring Manajemen Proyek Transportasi",
    topic: "Manajemen Proyek",
    status: "completed",
    token: "CMC-2222-BBBB",
    scheduled_at: "2026-11-20T08:00:00Z",
    created_at: "2026-11-20T08:00:00Z",
    updated_at: "2026-11-25T00:00:00Z",
    practitioner: {
      id: "mentor-2",
      nip: "197802022003011002",
      email: "mentor@dephub.go.id",
      full_name: "Mentor Sari Dewi",
      role: "mentor",
    },
    peserta_list: [
      {
        id: "p-2",
        session_id: "sess-mentoring-2",
        user_id: "user-1",
        nip: "199001012015031001",
        nama: "Andi Pratama",
        is_moderator: false,
      },
    ],
  },
];

describe("Halaman Diskusi & Tombol Pesan pada AppNavbar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPathname = "/diskusi";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: {
            id: "user-1",
            nip: "199001012015031001",
            full_name: "Andi Pratama",
            role: "pegawai",
          },
        }),
      }),
    );
    localStorage.setItem("auth_token", "test-jwt");
    localStorage.setItem(
      "user",
      JSON.stringify({
        id: "user-1",
        nip: "199001012015031001",
        full_name: "Andi Pratama",
        role: "pegawai",
      }),
    );
    mockFetchSessions.mockResolvedValue(SAMPLE_SESSIONS);
    mockFetchCurrentUser.mockResolvedValue({
      id: "user-1",
      nip: "199001012015031001",
      full_name: "Andi Pratama",
      role: "pegawai",
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("menampilkan tombol Pesan di sebelah Sertifikat pada AppNavbar dan menavigasi ke /diskusi", () => {
    mockPathname = "/dashboard";
    render(<AppNavbar />);

    const nav = screen.getByRole("navigation", { name: "Menu Utama" });
    const buttons = Array.from(nav.querySelectorAll("button")).map((b) =>
      b.textContent?.trim(),
    );
    const sertifikatIdx = buttons.indexOf("Sertifikat");
    const pesanIdx = buttons.indexOf("Pesan");

    expect(sertifikatIdx).toBeGreaterThan(-1);
    expect(pesanIdx).toBe(sertifikatIdx + 1);

    fireEvent.click(screen.getByRole("button", { name: "Pesan" }));
    expect(mockPush).toHaveBeenCalledWith("/diskusi");
  });

  it("merender split-pane 30% daftar sesi & 70% display chat serta mengganti chat saat sesi dipilih", async () => {
    render(<DiskusiPage />);

    // Verify 30% / 70% layout containers exist
    const listPane = screen.getByTestId("diskusi-session-list");
    const chatPane = screen.getByTestId("diskusi-chat-pane");
    expect(listPane.className).toContain("lg:w-[30%]");
    expect(chatPane.className).toContain("lg:w-[70%]");

    // First session auto-selected
    await waitFor(() => {
      const chat = screen.getByTestId("mock-live-chat");
      expect(chat).toHaveAttribute("data-session-id", "sess-coaching-1");
      expect(chat).toHaveAttribute("data-role", "Moderator");
      expect(chat).toHaveAttribute("data-practitioner-role", "Coach");
      expect(chat).toHaveAttribute("data-fill-height", "true");
    });

    // Click second session -> chat switches immediately without page reload
    fireEvent.click(
      screen.getByRole("button", {
        name: /Mentoring Manajemen Proyek Transportasi/i,
      }),
    );

    await waitFor(() => {
      const chat = screen.getByTestId("mock-live-chat");
      expect(chat).toHaveAttribute("data-session-id", "sess-mentoring-2");
      expect(chat).toHaveAttribute("data-role", "Peserta");
      expect(chat).toHaveAttribute("data-practitioner-role", "Mentor");
    });

    // Search filters left session list
    const searchInput = screen.getByPlaceholderText(
      /Cari sesi, topik, atau pendamping/i,
    );
    fireEvent.change(searchInput, { target: { value: "Manajemen Proyek" } });
    expect(
      screen.queryByRole("button", {
        name: /Coaching Kepemimpinan Strategis/i,
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: /Mentoring Manajemen Proyek Transportasi/i,
      }),
    ).toBeInTheDocument();
  });
});
