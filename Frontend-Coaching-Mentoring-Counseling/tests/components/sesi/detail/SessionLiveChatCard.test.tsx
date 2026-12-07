import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { SessionLiveChatCard } from "@/components/sesi/detail/SessionLiveChatCard";
import { sessionChatStore } from "@/lib/stores/sessionChatStore";
import type {
  ApiChatReadReceiptEvent,
  ApiSessionChatMessage,
  ChatStreamCallbacks,
} from "@/lib/api";

let capturedCallbacks: ChatStreamCallbacks = {};

const mockFetchMessages = vi.fn();
const mockSendMessage = vi.fn();
const mockSendPoll = vi.fn();
const mockUploadFile = vi.fn();
const mockUpdateMessage = vi.fn();
const mockDeleteMessage = vi.fn();
const mockTogglePin = vi.fn();
const mockToggleStar = vi.fn();
const mockVotePoll = vi.fn();
const mockMarkRead = vi.fn();
const mockUnsubscribe = vi.fn();

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    fetchSessionChatMessages: (...args: unknown[]) => mockFetchMessages(...args),
    sendSessionChatMessage: (...args: unknown[]) => mockSendMessage(...args),
    sendSessionChatPoll: (...args: unknown[]) => mockSendPoll(...args),
    uploadSessionChatFile: (...args: unknown[]) => mockUploadFile(...args),
    updateSessionChatMessage: (...args: unknown[]) => mockUpdateMessage(...args),
    deleteSessionChatMessage: (...args: unknown[]) => mockDeleteMessage(...args),
    togglePinSessionChatMessage: (...args: unknown[]) => mockTogglePin(...args),
    toggleStarSessionChatMessage: (...args: unknown[]) => mockToggleStar(...args),
    voteSessionChatPoll: (...args: unknown[]) => mockVotePoll(...args),
    markSessionChatRead: (...args: unknown[]) => mockMarkRead(...args),
    subscribeSessionChatStream: (
      _sessionId: string,
      callbacks: ChatStreamCallbacks,
    ) => {
      capturedCallbacks = callbacks;
      callbacks.onStatusChange?.("live");
      callbacks.onConnected?.({
        session_id: "session-1",
        online_count: 2,
        online_users: [
          { user_id: "user-me", user_name: "Andi Pratama", user_role: "Moderator" },
          { user_id: "user-coach", user_name: "Coach Budi", user_role: "Coach" },
        ],
      });
      return mockUnsubscribe;
    },
  };
});

describe("SessionLiveChatCard", () => {
  beforeEach(() => {
    sessionChatStore.resetAll();
    vi.clearAllMocks();
    capturedCallbacks = {};
  });

  it("renders messages with role badges, Terkirim/Terbaca status, and real-time read receipt updates", async () => {
    const initialMessages: ApiSessionChatMessage[] = [
      {
        id: "msg-1",
        session_id: "session-1",
        sender_id: "user-coach",
        sender_name: "Coach Budi",
        sender_role: "Coach",
        message_type: "text",
        content: "Selamat pagi, silakan isi jadwal pertemuan pertama ya.",
        reads: [],
        poll_votes: [],
        stars: [],
        created_at: "2026-12-01T09:00:00Z",
      },
      {
        id: "msg-2",
        session_id: "session-1",
        sender_id: "user-me",
        sender_name: "Andi Pratama",
        sender_role: "Moderator",
        message_type: "text",
        content: "Siap Coach, jadwal sudah saya buat!",
        reads: [],
        poll_votes: [],
        stars: [],
        created_at: "2026-12-01T09:05:00Z",
      },
    ];

    mockFetchMessages.mockResolvedValue(initialMessages);
    mockMarkRead.mockResolvedValue({
      session_id: "session-1",
      message_ids: ["msg-1"],
      reader_id: "user-me",
      reader_name: "Andi Pratama",
      reader_role: "Moderator",
      read_at: "2026-12-01T09:06:00Z",
    });

    render(
      <SessionLiveChatCard
        sessionId="session-1"
        currentUserId="user-me"
        currentUserName="Andi Pratama"
        currentUserRoleLabel="Moderator"
        practitionerRole="Coach"
      />,
    );

    await waitFor(() => {
      expect(
        screen.getByText("Selamat pagi, silakan isi jadwal pertemuan pertama ya."),
      ).toBeDefined();
    });

    expect(screen.getByText("Diskusi / Live Chat")).toBeDefined();
    expect(screen.getByText("Coach Budi")).toBeDefined();
    expect(screen.getByText("Terkirim")).toBeDefined();

    await waitFor(() => {
      expect(mockMarkRead).toHaveBeenCalledWith("session-1", ["msg-1"]);
    });

    // Simulate real-time read receipt from Verifikator for our message (msg-2)
    const receiptEvent: ApiChatReadReceiptEvent = {
      session_id: "session-1",
      message_ids: ["msg-2"],
      reader_id: "user-verif",
      reader_name: "Dr. Verifikator",
      reader_role: "Verifikator",
      read_at: "2026-12-01T09:07:00Z",
    };

    act(() => {
      capturedCallbacks.onReadReceipt?.(receiptEvent);
    });

    const terbacaBtn = await screen.findByRole("button", { name: /Terbaca/i });
    expect(terbacaBtn).toBeDefined();

    fireEvent.click(terbacaBtn);
    expect(screen.getByText(/Dr. Verifikator/)).toBeDefined();
    expect(screen.getByText(/\(Verifikator\)/)).toBeDefined();
  });

  it("supports dokumen, media, polling, ubah, hapus, pin, and star actions", async () => {
    const initialMessages: ApiSessionChatMessage[] = [
      {
        id: "msg-doc",
        session_id: "session-1",
        sender_id: "user-me",
        sender_name: "Andi Pratama",
        sender_role: "Moderator",
        message_type: "document",
        content: "Materi rapat terlampir",
        attachment_url: "/uploads/chat/session-1/materi.pdf",
        attachment_name: "materi.pdf",
        attachment_size: 204800,
        reads: [],
        poll_votes: [],
        stars: [],
        created_at: "2026-12-01T09:10:00Z",
      },
      {
        id: "msg-poll",
        session_id: "session-1",
        sender_id: "user-coach",
        sender_name: "Coach Budi",
        sender_role: "Coach",
        message_type: "poll",
        content: "Pilih jadwal pertemuan 2?",
        poll_question: "Pilih jadwal pertemuan 2?",
        poll_options: JSON.stringify([
          { id: "opt-1", text: "Senin 09:00" },
          { id: "opt-2", text: "Rabu 14:00" },
        ]),
        poll_allow_multiple: false,
        reads: [],
        poll_votes: [],
        stars: [],
        created_at: "2026-12-01T09:15:00Z",
      },
    ];

    mockFetchMessages.mockResolvedValue(initialMessages);
    mockMarkRead.mockResolvedValue({
      session_id: "session-1",
      message_ids: ["msg-poll"],
      reader_id: "user-me",
      reader_name: "Andi Pratama",
      reader_role: "Moderator",
      read_at: "2026-12-01T09:16:00Z",
    });

    mockTogglePin.mockResolvedValue({
      ...initialMessages[0],
      is_pinned: true,
      pinned_by_name: "Andi Pratama",
    });
    mockToggleStar.mockResolvedValue({
      message_id: "msg-doc",
      is_starred: true,
      star_count: 1,
    });
    mockVotePoll.mockResolvedValue({
      ...initialMessages[1],
      poll_votes: [
        {
          id: "vote-1",
          message_id: "msg-poll",
          session_id: "session-1",
          option_id: "opt-1",
          voter_id: "user-me",
          voter_name: "Andi Pratama",
          voter_role: "Moderator",
          created_at: "2026-12-01T09:17:00Z",
        },
      ],
    });
    mockUpdateMessage.mockResolvedValue({
      ...initialMessages[0],
      content: "Materi rapat versi terbaru",
      edited_at: "2026-12-01T09:18:00Z",
    });
    mockDeleteMessage.mockResolvedValue({
      ...initialMessages[0],
      is_deleted: true,
      deleted_by_name: "Andi Pratama",
      content: "",
    });
    mockSendPoll.mockResolvedValue({
      id: "msg-new-poll",
      session_id: "session-1",
      sender_id: "user-me",
      sender_name: "Andi Pratama",
      sender_role: "Moderator",
      message_type: "poll",
      content: "Moda pertemuan?",
      poll_question: "Moda pertemuan?",
      poll_options: JSON.stringify([
        { id: "opt-1", text: "Daring" },
        { id: "opt-2", text: "Luring" },
      ]),
      poll_allow_multiple: false,
      reads: [],
      poll_votes: [],
      stars: [],
      created_at: "2026-12-01T09:20:00Z",
    });

    render(
      <SessionLiveChatCard
        sessionId="session-1"
        currentUserId="user-me"
        currentUserName="Andi Pratama"
        currentUserRoleLabel="Moderator"
        practitionerRole="Coach"
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("materi.pdf")).toBeDefined();
      expect(screen.getByText(/Pilih jadwal pertemuan 2\?/)).toBeDefined();
    });

    // Vote on poll option
    fireEvent.click(screen.getByRole("button", { name: /Senin 09:00/i }));
    await waitFor(() => {
      expect(mockVotePoll).toHaveBeenCalledWith("session-1", "msg-poll", "opt-1");
      expect(screen.getByText(/1 \(100%\)/)).toBeDefined();
    });

    // Pin & Star first message
    const pinButtons = screen.getAllByLabelText("Pin pesan");
    fireEvent.click(pinButtons[0]);
    await waitFor(() => {
      expect(mockTogglePin).toHaveBeenCalledWith("session-1", "msg-doc");
    });

    const starButtons = screen.getAllByLabelText("Beri bintang");
    fireEvent.click(starButtons[0]);
    await waitFor(() => {
      expect(mockToggleStar).toHaveBeenCalledWith("session-1", "msg-doc");
    });

    // Edit own message
    fireEvent.click(screen.getByLabelText("Ubah pesan"));
    const editInput = screen.getByLabelText("Edit isi pesan");
    fireEvent.change(editInput, { target: { value: "Materi rapat versi terbaru" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    await waitFor(() => {
      expect(mockUpdateMessage).toHaveBeenCalledWith(
        "session-1",
        "msg-doc",
        "Materi rapat versi terbaru",
      );
      expect(screen.getByText("Materi rapat versi terbaru")).toBeDefined();
    });

    // Create a new Poll via inline poll creator
    fireEvent.click(screen.getByRole("button", { name: /Polling/i }));
    fireEvent.change(screen.getByLabelText("Pertanyaan polling"), {
      target: { value: "Moda pertemuan?" },
    });
    fireEvent.change(screen.getByLabelText("Pilihan 1"), {
      target: { value: "Daring" },
    });
    fireEvent.change(screen.getByLabelText("Pilihan 2"), {
      target: { value: "Luring" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Kirim Polling" }));
    await waitFor(() => {
      expect(mockSendPoll).toHaveBeenCalledWith("session-1", {
        question: "Moda pertemuan?",
        options: ["Daring", "Luring"],
        allowMultiple: false,
      });
    });

    // Delete own message
    const deleteButtons = screen.getAllByLabelText("Hapus pesan");
    fireEvent.click(deleteButtons[0]);
    fireEvent.click(screen.getByRole("button", { name: "Ya" }));
    await waitFor(() => {
      expect(mockDeleteMessage).toHaveBeenCalledWith("session-1", "msg-doc");
      expect(screen.getByText(/Pesan ini telah dihapus oleh Andi Pratama/)).toBeDefined();
    });
  });
});
