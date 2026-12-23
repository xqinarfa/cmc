"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertCircle,
  Ban,
  BarChart3,
  Check,
  CheckCheck,
  ChevronRight,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  Lock,
  Maximize2,
  MessageSquare,
  Minimize2,
  Paperclip,
  Pencil,
  Pin,
  Plus,
  Send,
  Star,
  Trash2,
  X,
} from "lucide-react";
import {
  resolveChatAttachmentUrl,
  type ApiSessionChatPollOption,
} from "@/lib/api";
import {
  sessionChatStore,
  useSessionChatRoom,
  type LocalChatMessage,
} from "@/lib/stores/sessionChatStore";

interface SessionLiveChatCardProps {
  sessionId?: string;
  currentUserId?: string;
  currentUserName?: string;
  currentUserRoleLabel?: string;
  practitionerRole?: string;
  sessionStatus?: string;
  fillHeight?: boolean;
}

type ChatFilterTab = "semua" | "pinned" | "starred";

function getInitials(name: string): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "US";
  return parts
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
}

function getRoleBadgeStyle(role: string): {
  badge: string;
  avatar: string;
} {
  const lower = (role || "").toLowerCase();
  if (lower.includes("admin")) {
    return {
      badge: "bg-amber-50 text-amber-800 border border-amber-200",
      avatar: "bg-amber-600",
    };
  }
  if (lower.includes("verifikator")) {
    return {
      badge: "bg-emerald-50 text-emerald-800 border border-emerald-200",
      avatar: "bg-emerald-600",
    };
  }
  if (
    lower.includes("coach") ||
    lower.includes("mentor") ||
    lower.includes("consultant") ||
    lower.includes("konselor") ||
    lower.includes("counselor")
  ) {
    return {
      badge: "bg-blue-50 text-blue-800 border border-blue-200",
      avatar: "bg-[#0a2540]",
    };
  }
  if (lower.includes("moderator")) {
    return {
      badge: "bg-indigo-50 text-indigo-800 border border-indigo-200",
      avatar: "bg-indigo-600",
    };
  }
  return {
    badge: "bg-teal-50 text-teal-800 border border-teal-200",
    avatar: "bg-teal-600",
  };
}

function formatTimeHHMM(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateHeader(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const now = new Date();
  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (isSameDay(d, now)) return "Hari Ini";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(d, yesterday)) return "Kemarin";

  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileExtLabel(name?: string): string {
  if (!name) return "FILE";
  const parts = name.split(".");
  if (parts.length < 2) return "FILE";
  return parts[parts.length - 1].toUpperCase().slice(0, 5);
}

function parsePollOptions(raw?: string): ApiSessionChatPollOption[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (o): o is ApiSessionChatPollOption =>
          o && typeof o.id === "string" && typeof o.text === "string",
      );
    }
    return [];
  } catch {
    return [];
  }
}

function isImageAttachment(mime?: string, name?: string): boolean {
  if (mime && mime.startsWith("image/")) return true;
  return /\.(jpg|jpeg|png|webp|gif)$/i.test(name || "");
}

function isVideoAttachment(mime?: string, name?: string): boolean {
  if (mime && mime.startsWith("video/")) return true;
  return /\.(mp4|webm|mov)$/i.test(name || "");
}

function isAudioAttachment(mime?: string, name?: string): boolean {
  if (mime && mime.startsWith("audio/")) return true;
  return /\.(mp3|wav|ogg)$/i.test(name || "");
}

function SessionLiveChatCardInner({
  sessionId,
  currentUserId,
  currentUserName = "Anda",
  currentUserRoleLabel = "Peserta",
  practitionerRole = "Coach",
  sessionStatus,
  fillHeight = false,
}: SessionLiveChatCardProps) {
  const normalizedStatus = (sessionStatus || "").toLowerCase();
  const isChatClosed =
    normalizedStatus === "awaiting_participant_result" ||
    normalizedStatus === "pending" ||
    normalizedStatus === "completed" ||
    normalizedStatus === "cancelled" ||
    normalizedStatus === "declined";

  const closedReasonText =
    normalizedStatus === "awaiting_participant_result"
      ? `Diskusi ditutup karena ${practitionerRole} telah mengajukan penyelesaian sesi. Riwayat diskusi tetap dapat dibaca.`
      : normalizedStatus === "pending"
        ? "Diskusi ditutup karena sesi sedang menunggu persetujuan akhir Verifikator. Riwayat diskusi tetap dapat dibaca."
        : normalizedStatus === "completed"
          ? "Diskusi ditutup karena sesi telah selesai dan disetujui Verifikator. Riwayat diskusi tetap dapat dibaca."
          : normalizedStatus === "cancelled"
            ? "Diskusi ditutup karena sesi telah dibatalkan."
            : normalizedStatus === "declined"
              ? `Diskusi ditutup karena pengajuan sesi ditolak oleh ${practitionerRole}.`
              : "";
  const { messages, loading, sending, errorMsg } = useSessionChatRoom(
    sessionId,
    currentUserId,
  );

  const [draft, setDraft] = useState("");
  const [isExpandedHeight, setIsExpandedHeight] = useState(false);
  const [filterTab, setFilterTab] = useState<ChatFilterTab>("semua");
  const [selectedReadInfoMsgId, setSelectedReadInfoMsgId] = useState<
    string | null
  >(null);

  // Staged attachment (Dokumen / Media)
  const [pendingFile, setPendingFile] = useState<{
    file: File;
    kind: "media" | "document";
  } | null>(null);

  // Poll composer state
  const [showPollCreator, setShowPollCreator] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
  const [pollAllowMultiple, setPollAllowMultiple] = useState(false);

  // Edit & Delete inline state
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState("");
  const [confirmDeleteMsgId, setConfirmDeleteMsgId] = useState<string | null>(
    null,
  );
  const [pinnedBannerIndex, setPinnedBannerIndex] = useState(0);

  const listRef = useRef<HTMLDivElement | null>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const prevMessageCountRef = useRef(0);

  const lowerCurrentRole = (currentUserRoleLabel || "").toLowerCase();
  const isCurrentUserAdmin = lowerCurrentRole.includes("admin");
  const isCurrentUserModeratorOrPractitioner =
    isCurrentUserAdmin ||
    lowerCurrentRole.includes("coach") ||
    lowerCurrentRole.includes("mentor") ||
    lowerCurrentRole.includes("consultant") ||
    lowerCurrentRole.includes("moderator");

  const scrollToBottom = useCallback((smooth = true) => {
    const el = listRef.current;
    if (!el) return;
    if (typeof el.scrollTo === "function") {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: smooth ? "smooth" : "auto",
      });
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  // Auto-scroll smoothly only when new messages arrive
  useEffect(() => {
    if (messages.length > prevMessageCountRef.current) {
      scrollToBottom(prevMessageCountRef.current > 0);
    }
    prevMessageCountRef.current = messages.length;
  }, [messages.length, scrollToBottom]);

  const handleSend = async (e?: React.FormEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!sessionId || sending) return;

    if (pendingFile) {
      const staged = pendingFile;
      const caption = draft.trim();
      const ok = await sessionChatStore.uploadFile(
        sessionId,
        staged.file,
        staged.kind,
        caption,
      );
      if (ok) {
        setPendingFile(null);
        setDraft("");
        scrollToBottom(true);
      }
      return;
    }

    const trimmed = draft.trim();
    if (!trimmed) return;
    setDraft("");
    const ok = await sessionChatStore.sendText(sessionId, trimmed, {
      id: currentUserId || "me",
      name: currentUserName,
      role: currentUserRoleLabel,
    });
    if (!ok) {
      setDraft(trimmed);
    }
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!sessionId || sending) return;
    const question = pollQuestion.trim();
    const cleanedOpts = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (!question) {
      sessionChatStore.setError(sessionId, "Pertanyaan polling wajib diisi.");
      return;
    }
    if (cleanedOpts.length < 2) {
      sessionChatStore.setError(
        sessionId,
        "Polling minimal memiliki 2 pilihan jawaban.",
      );
      return;
    }

    const ok = await sessionChatStore.sendPoll(sessionId, {
      question,
      options: cleanedOpts,
      allowMultiple: pollAllowMultiple,
    });
    if (ok) {
      setPollQuestion("");
      setPollOptions(["", ""]);
      setPollAllowMultiple(false);
      setShowPollCreator(false);
    }
  };

  const handleSaveEdit = async (messageId: string) => {
    if (!sessionId) return;
    const trimmed = editingDraft.trim();
    if (!trimmed) {
      sessionChatStore.setError(sessionId, "Isi pesan tidak boleh kosong.");
      return;
    }
    const ok = await sessionChatStore.editMessage(
      sessionId,
      messageId,
      trimmed,
    );
    if (ok) {
      setEditingMsgId(null);
      setEditingDraft("");
    }
  };

  const handleConfirmDelete = async (messageId: string) => {
    if (!sessionId) return;
    const ok = await sessionChatStore.deleteMessage(sessionId, messageId);
    if (ok) {
      setConfirmDeleteMsgId(null);
    }
  };

  const handleTogglePin = async (messageId: string) => {
    if (!sessionId) return;
    await sessionChatStore.togglePin(sessionId, messageId);
  };

  const handleToggleStar = async (messageId: string) => {
    if (!sessionId || !currentUserId) return;
    await sessionChatStore.toggleStar(sessionId, messageId, currentUserId);
  };

  const handleVotePoll = async (messageId: string, optionId: string) => {
    if (!sessionId) return;
    await sessionChatStore.votePoll(sessionId, messageId, optionId);
  };

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: "media" | "document",
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      if (sessionId) {
        sessionChatStore.setError(sessionId, "Ukuran file maksimal 20 MB.");
      }
      e.target.value = "";
      return;
    }
    if (sessionId) sessionChatStore.clearError(sessionId);
    setShowPollCreator(false);
    setPendingFile({ file, kind });
    e.target.value = "";
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const pinnedMessages = useMemo(
    () => messages.filter((m) => m.is_pinned && !m.is_deleted),
    [messages],
  );

  const starredMessages = useMemo(
    () =>
      messages.filter(
        (m) =>
          !m.is_deleted &&
          Boolean(currentUserId) &&
          (m.stars || []).some((s) => s.user_id === currentUserId),
      ),
    [messages, currentUserId],
  );

  const visibleMessages = useMemo(() => {
    if (filterTab === "pinned") return pinnedMessages;
    if (filterTab === "starred") return starredMessages;
    return messages;
  }, [filterTab, messages, pinnedMessages, starredMessages]);

  // Group visible messages with date labels
  const groupedItems = useMemo(() => {
    const items: Array<
      | { kind: "date"; key: string; label: string }
      | { kind: "message"; key: string; msg: LocalChatMessage }
    > = [];
    let lastDateLabel = "";

    for (const msg of visibleMessages) {
      const dateLabel = formatDateHeader(msg.created_at);
      if (dateLabel && dateLabel !== lastDateLabel) {
        items.push({
          kind: "date",
          key: `date-${dateLabel}-${msg.id}`,
          label: dateLabel,
        });
        lastDateLabel = dateLabel;
      }
      items.push({ kind: "message", key: msg.id, msg });
    }
    return items;
  }, [visibleMessages]);

  const activePinned =
    pinnedMessages.length > 0
      ? pinnedMessages[pinnedBannerIndex % pinnedMessages.length]
      : null;

  return (
    <section
      aria-label="Diskusi dan Live Chat Sesi"
      className={
        fillHeight
          ? "bg-white h-full overflow-hidden flex flex-col"
          : "bg-white border border-[#e2e6eb] rounded-[12px] overflow-hidden flex flex-col shadow-xs"
      }
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#eef1f5] bg-white flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-8 rounded-lg bg-[#0a2540]/8 text-[#0a2540] flex items-center justify-center shrink-0">
            <MessageSquare className="size-4" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-[13.5px] font-bold text-[#0f172a] truncate">
                Diskusi / Live Chat
              </h3>
            </div>
          </div>
        </div>

        {!fillHeight && (
          <button
            type="button"
            onClick={() => setIsExpandedHeight((v) => !v)}
            className="h-7 px-2.5 rounded-lg border border-[#e2e6eb] bg-white hover:bg-slate-50 text-[11px] font-semibold text-[#475569] hover:text-[#0a2540] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            title={isExpandedHeight ? "Ringkas area chat" : "Perluas area chat"}
          >
            {isExpandedHeight ? (
              <Minimize2 className="size-3.5" strokeWidth={2} />
            ) : (
              <Maximize2 className="size-3.5" strokeWidth={2} />
            )}
            <span>{isExpandedHeight ? "Ringkas" : "Perluas"}</span>
          </button>
        )}
      </div>

      {/* Filter Bar: Semua | Pin | Bintang */}
      <div className="px-4 py-2 bg-[#f8fafc] border-b border-[#eef1f5] flex items-center gap-1.5 flex-wrap">
        {(
          [
            {
              id: "semua",
              label: "Semua",
              count: messages.length,
              icon: MessageSquare,
            },
            {
              id: "pinned",
              label: "Pin",
              count: pinnedMessages.length,
              icon: Pin,
            },
            {
              id: "starred",
              label: "Bintang",
              count: starredMessages.length,
              icon: Star,
            },
          ] as {
            id: ChatFilterTab;
            label: string;
            count: number;
            icon: typeof MessageSquare;
          }[]
        ).map((tab) => {
          const active = filterTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`h-7 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? "bg-[#0a2540] text-white shadow-2xs"
                  : "bg-white border border-[#e2e6eb] text-[#475569] hover:bg-slate-100"
              }`}
            >
              <Icon className="size-3 shrink-0" strokeWidth={2} />
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full leading-tight ${
                  active
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Pinned Banner */}
      {activePinned && filterTab === "semua" && (
        <div className="px-4 py-2 bg-amber-50/85 border-b border-amber-200/80 flex items-center justify-between gap-2 text-[11.5px]">
          <button
            type="button"
            onClick={() => setFilterTab("pinned")}
            className="flex items-center gap-2 min-w-0 text-left cursor-pointer group"
          >
            <Pin
              className="size-3.5 text-amber-700 shrink-0"
              strokeWidth={2.2}
            />
            <div className="min-w-0 truncate">
              <span className="font-bold text-amber-950 mr-1">
                {activePinned.sender_name}:
              </span>
              <span className="text-amber-900 group-hover:underline">
                {activePinned.message_type === "poll"
                  ? `[Polling] ${activePinned.poll_question}`
                  : activePinned.content || activePinned.attachment_name}
              </span>
            </div>
          </button>
          {pinnedMessages.length > 1 && (
            <button
              type="button"
              onClick={() =>
                setPinnedBannerIndex((i) => (i + 1) % pinnedMessages.length)
              }
              className="text-[10.5px] font-semibold text-amber-800 hover:text-amber-950 inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
            >
              <span>
                {(pinnedBannerIndex % pinnedMessages.length) + 1}/
                {pinnedMessages.length}
              </span>
              <ChevronRight className="size-3.5" strokeWidth={2.2} />
            </button>
          )}
        </div>
      )}

      {/* Messages Area */}
      <div
        ref={listRef}
        className={`px-4 py-3.5 overflow-y-auto bg-[#f8fafc]/70 flex flex-col gap-3 transition-all ${
          fillHeight
            ? "flex-1 min-h-0"
            : isExpandedHeight
              ? "h-[520px]"
              : "h-[380px]"
        }`}
      >
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="size-5 text-[#0a2540] animate-spin" />
            <span>Memuat diskusi sesi...</span>
          </div>
        ) : groupedItems.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-6 gap-2">
            <div className="size-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mb-0.5">
              {filterTab === "pinned" ? (
                <Pin className="size-4" strokeWidth={2} />
              ) : filterTab === "starred" ? (
                <Star className="size-4" strokeWidth={2} />
              ) : (
                <MessageSquare className="size-4" strokeWidth={2} />
              )}
            </div>
            <p className="text-[12.5px] font-semibold text-[#334155]">
              {filterTab === "pinned"
                ? "Belum ada pesan yang di-pin"
                : filterTab === "starred"
                  ? "Belum ada pesan berbintang"
                  : "Belum ada pesan diskusi"}
            </p>
            <p className="text-[11.5px] text-[#64748b] leading-relaxed max-w-sm">
              {filterTab === "semua"
                ? `Mulai koordinasi real-time dengan teks, dokumen, media, atau polling bersama Peserta/Moderator, ${practitionerRole}, Verifikator, dan Admin.`
                : "Klik ikon Pin atau Bintang pada pesan diskusi untuk menandainya di sini."}
            </p>
          </div>
        ) : (
          groupedItems.map((item) => {
            if (item.kind === "date") {
              return (
                <div
                  key={item.key}
                  className="flex items-center justify-center my-1"
                >
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-200/75 text-slate-600 text-[10px] font-semibold">
                    {item.label}
                  </span>
                </div>
              );
            }

            const msg = item.msg;
            const isMine =
              Boolean(currentUserId) && msg.sender_id === currentUserId;
            const roleStyle = getRoleBadgeStyle(msg.sender_role);
            const otherReads = (msg.reads || []).filter(
              (r) => r.reader_id !== msg.sender_id,
            );
            const isRead = otherReads.length > 0;
            const showReadDetails = selectedReadInfoMsgId === msg.id;
            const isStarredByMe =
              Boolean(currentUserId) &&
              (msg.stars || []).some((s) => s.user_id === currentUserId);
            const canEdit =
              !msg.is_deleted &&
              !msg._optimistic &&
              msg.message_type !== "poll" &&
              (isMine || isCurrentUserAdmin);
            const canDelete =
              !msg.is_deleted &&
              !msg._optimistic &&
              (isMine || isCurrentUserModeratorOrPractitioner);
            const isEditingThis = editingMsgId === msg.id;
            const isConfirmingDelete = confirmDeleteMsgId === msg.id;

            const renderMessageBody = () => {
              if (msg.is_deleted) {
                return (
                  <p
                    className={`text-[12px] italic inline-flex items-center gap-1.5 ${
                      isMine ? "text-slate-300" : "text-slate-400"
                    }`}
                  >
                    <Ban className="size-3.5 shrink-0" strokeWidth={2} />
                    <span>
                      Pesan ini telah dihapus
                      {msg.deleted_by_name ? ` oleh ${msg.deleted_by_name}` : ""}
                    </span>
                  </p>
                );
              }

              if (isEditingThis) {
                return (
                  <div className="flex flex-col gap-1.5 mt-1">
                    <textarea
                      rows={2}
                      value={editingDraft}
                      onChange={(e) => setEditingDraft(e.target.value)}
                      aria-label="Edit isi pesan"
                      className="w-full rounded-md border border-slate-300 bg-white text-[#0f172a] text-[12px] px-2 py-1.5 focus:outline-none"
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMsgId(null);
                          setEditingDraft("");
                        }}
                        className="px-2 py-0.5 rounded text-[10.5px] font-semibold bg-slate-200 text-slate-700 hover:bg-slate-300 cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveEdit(msg.id)}
                        className="px-2 py-0.5 rounded text-[10.5px] font-semibold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        Simpan
                      </button>
                    </div>
                  </div>
                );
              }

              const attachUrl = resolveChatAttachmentUrl(msg.attachment_url);
              const pollOpts =
                msg.message_type === "poll"
                  ? parsePollOptions(msg.poll_options)
                  : [];
              const pollVotes = msg.poll_votes || [];
              const uniqueVoterCount = new Set(pollVotes.map((v) => v.voter_id))
                .size;

              return (
                <div className="flex flex-col gap-1.5">
                  {/* Media Attachment */}
                  {msg.message_type === "media" && attachUrl && (
                    <div className="rounded-lg overflow-hidden border border-black/10 bg-black/5">
                      {isImageAttachment(
                        msg.attachment_mime,
                        msg.attachment_name,
                      ) ? (
                        <a
                          href={attachUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={attachUrl}
                            alt={msg.attachment_name || "Media lampiran"}
                            className="max-h-48 w-full object-cover"
                          />
                        </a>
                      ) : isVideoAttachment(
                          msg.attachment_mime,
                          msg.attachment_name,
                        ) ? (
                        <video
                          src={attachUrl}
                          controls
                          className="max-h-48 w-full"
                        />
                      ) : isAudioAttachment(
                          msg.attachment_mime,
                          msg.attachment_name,
                        ) ? (
                        <audio
                          src={attachUrl}
                          controls
                          className="w-full p-1"
                        />
                      ) : (
                        <a
                          href={attachUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 p-2 text-xs underline"
                        >
                          <ImageIcon className="size-3.5 shrink-0" />
                          <span>{msg.attachment_name || "Lihat Media"}</span>
                        </a>
                      )}
                    </div>
                  )}

                  {/* Document Attachment */}
                  {msg.message_type === "document" && attachUrl && (
                    <a
                      href={attachUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={msg.attachment_name}
                      className={`flex items-center gap-2.5 p-2.5 rounded-lg border transition-colors ${
                        isMine
                          ? "bg-white/10 border-white/20 hover:bg-white/15 text-white"
                          : "bg-slate-50 border-slate-200 hover:bg-slate-100 text-[#0f172a]"
                      }`}
                    >
                      <div
                        className={`size-8 rounded-md flex flex-col items-center justify-center shrink-0 ${
                          isMine
                            ? "bg-white/20 text-white"
                            : "bg-[#0a2540] text-white"
                        }`}
                      >
                        <FileText className="size-3.5" strokeWidth={2} />
                        <span className="text-[7.5px] font-bold leading-none mt-0.5">
                          {getFileExtLabel(msg.attachment_name)}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[12px] font-semibold truncate">
                          {msg.attachment_name || "Dokumen"}
                        </p>
                        {msg.attachment_size ? (
                          <p
                            className={`text-[10px] ${
                              isMine ? "text-slate-300" : "text-slate-500"
                            }`}
                          >
                            {formatFileSize(msg.attachment_size)} · Klik untuk
                            unduh
                          </p>
                        ) : null}
                      </div>
                      <Download
                        className={`size-3.5 shrink-0 ${
                          isMine ? "text-white/75" : "text-slate-400"
                        }`}
                        strokeWidth={2}
                      />
                    </a>
                  )}

                  {/* Poll Block */}
                  {msg.message_type === "poll" && pollOpts.length > 0 && (
                    <div
                      className={`rounded-lg p-2.5 flex flex-col gap-2 border ${
                        isMine
                          ? "bg-white/10 border-white/15"
                          : "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <div className="flex items-start gap-1.5">
                        <BarChart3
                          className={`size-4 shrink-0 mt-0.5 ${
                            isMine ? "text-sky-300" : "text-[#0a2540]"
                          }`}
                          strokeWidth={2}
                        />
                        <p className="text-[12.5px] font-bold leading-snug">
                          {msg.poll_question || msg.content}
                        </p>
                      </div>
                      <p
                        className={`text-[10px] ${
                          isMine ? "text-sky-200" : "text-slate-500"
                        }`}
                      >
                        {msg.poll_allow_multiple
                          ? "Dapat memilih lebih dari satu"
                          : "Pilih satu jawaban"}
                      </p>
                      <div className="flex flex-col gap-1.5">
                        {pollOpts.map((opt) => {
                          const optVotes = pollVotes.filter(
                            (v) => v.option_id === opt.id,
                          );
                          const votedByMe =
                            Boolean(currentUserId) &&
                            optVotes.some((v) => v.voter_id === currentUserId);
                          const pct =
                            uniqueVoterCount > 0
                              ? Math.round(
                                  (optVotes.length / uniqueVoterCount) * 100,
                                )
                              : 0;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                void handleVotePoll(msg.id, opt.id)
                              }
                              title={
                                optVotes.length > 0
                                  ? `Pemilih: ${optVotes
                                      .map(
                                        (v) =>
                                          `${v.voter_name} (${v.voter_role})`,
                                      )
                                      .join(", ")}`
                                  : "Klik untuk memilih"
                              }
                              className={`relative overflow-hidden text-left rounded-md px-2.5 py-1.5 border text-[11.5px] transition-all cursor-pointer ${
                                votedByMe
                                  ? isMine
                                    ? "border-sky-300 bg-sky-500/25 text-white font-semibold"
                                    : "border-[#0a2540] bg-[#0a2540]/10 text-[#0a2540] font-semibold"
                                  : isMine
                                    ? "border-white/20 bg-white/5 hover:bg-white/15 text-white"
                                    : "border-slate-200 bg-white hover:bg-slate-100 text-[#1e293b]"
                              }`}
                            >
                              <span
                                className={`absolute inset-y-0 left-0 transition-all ${
                                  isMine ? "bg-sky-400/20" : "bg-[#0a2540]/10"
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                              <span className="relative flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 truncate">
                                  {votedByMe && (
                                    <Check
                                      className="size-3.5 shrink-0"
                                      strokeWidth={2.5}
                                    />
                                  )}
                                  <span className="truncate">{opt.text}</span>
                                </span>
                                <span className="text-[10.5px] shrink-0 font-semibold">
                                  {optVotes.length} ({pct}%)
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <p
                        className={`text-[10px] ${
                          isMine ? "text-slate-300" : "text-slate-500"
                        }`}
                      >
                        Total {uniqueVoterCount} pemilih
                      </p>
                    </div>
                  )}

                  {/* Text content / caption (skip duplicate content for poll) */}
                  {msg.message_type !== "poll" && msg.content && (
                    <p className="text-[12.5px] leading-relaxed whitespace-pre-wrap break-words">
                      {msg.content}
                    </p>
                  )}
                </div>
              );
            };

            const renderActionBar = () => {
              if (msg.is_deleted || msg._optimistic || isEditingThis)
                return null;
              return (
                <div
                  className={`flex items-center gap-1 mt-1 ${
                    isMine ? "justify-end" : "justify-start"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void handleToggleStar(msg.id)}
                    aria-label={
                      isStarredByMe ? "Hapus bintang" : "Beri bintang"
                    }
                    title={isStarredByMe ? "Hapus bintang" : "Beri bintang"}
                    className={`size-6 rounded-md inline-flex items-center justify-center transition-colors cursor-pointer ${
                      isStarredByMe
                        ? "bg-amber-100 text-amber-600"
                        : "text-slate-400 hover:bg-slate-200/70 hover:text-amber-600"
                    }`}
                  >
                    <Star
                      className={`size-3.5 ${
                        isStarredByMe ? "fill-amber-500 text-amber-600" : ""
                      }`}
                      strokeWidth={2}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleTogglePin(msg.id)}
                    aria-label={msg.is_pinned ? "Lepas pin" : "Pin pesan"}
                    title={msg.is_pinned ? "Lepas pin" : "Pin pesan"}
                    className={`size-6 rounded-md inline-flex items-center justify-center transition-colors cursor-pointer ${
                      msg.is_pinned
                        ? "bg-amber-100 text-amber-800"
                        : "text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                    }`}
                  >
                    <Pin
                      className={`size-3.5 ${
                        msg.is_pinned ? "fill-amber-700" : ""
                      }`}
                      strokeWidth={2}
                    />
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMsgId(msg.id);
                        setEditingDraft(msg.content || "");
                        setConfirmDeleteMsgId(null);
                      }}
                      aria-label="Ubah pesan"
                      title="Ubah pesan"
                      className="size-6 rounded-md inline-flex items-center justify-center text-slate-400 hover:bg-slate-200/70 hover:text-[#0a2540] transition-colors cursor-pointer"
                    >
                      <Pencil className="size-3.5" strokeWidth={2} />
                    </button>
                  )}
                  {canDelete && !isConfirmingDelete && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteMsgId(msg.id)}
                      aria-label="Hapus pesan"
                      title="Hapus pesan"
                      className="size-6 rounded-md inline-flex items-center justify-center text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                    >
                      <Trash2 className="size-3.5" strokeWidth={2} />
                    </button>
                  )}
                  {isConfirmingDelete && (
                    <span className="inline-flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-md px-2 py-0.5 text-[10.5px] text-red-700">
                      <span>Hapus?</span>
                      <button
                        type="button"
                        onClick={() => void handleConfirmDelete(msg.id)}
                        className="font-bold underline cursor-pointer"
                      >
                        Ya
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteMsgId(null)}
                        className="text-slate-500 hover:text-slate-700 cursor-pointer"
                      >
                        Batal
                      </button>
                    </span>
                  )}
                </div>
              );
            };

            if (isMine) {
              return (
                <div key={item.key} className="flex flex-col items-end gap-0.5">
                  <div
                    className={`max-w-[85%] rounded-[12px] rounded-tr-[4px] bg-[#0a2540] text-white px-3.5 py-2.5 shadow-2xs ${
                      msg.is_pinned ? "ring-2 ring-amber-400/70" : ""
                    }`}
                  >
                    <div className="flex items-center justify-end gap-1.5 mb-1 flex-wrap">
                      {msg.is_pinned && (
                        <span className="inline-flex items-center gap-1 text-[9.5px] px-1.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 font-semibold">
                          <Pin className="size-2.5" strokeWidth={2.5} />
                          <span>Disematkan</span>
                        </span>
                      )}
                      <span className="text-[10.5px] font-semibold text-sky-200">
                        Anda · {msg.sender_role}
                      </span>
                    </div>

                    {renderMessageBody()}

                    <div className="mt-1.5 flex items-center justify-end gap-1.5 text-[10px]">
                      {msg.edited_at && !msg.is_deleted && (
                        <span className="text-slate-300 italic">(diedit)</span>
                      )}
                      <span className="text-slate-300">
                        {formatTimeHHMM(msg.created_at)}
                      </span>
                      {msg._optimistic ? (
                        <span className="inline-flex items-center gap-1 text-slate-300">
                          <Loader2 className="size-3 animate-spin" />
                          <span>Mengirim</span>
                        </span>
                      ) : !msg.is_deleted && isRead ? (
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedReadInfoMsgId((cur) =>
                              cur === msg.id ? null : msg.id,
                            )
                          }
                          title={`Terbaca oleh: ${otherReads
                            .map((r) => `${r.reader_name} (${r.reader_role})`)
                            .join(", ")}`}
                          className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 font-semibold cursor-pointer"
                        >
                          <CheckCheck className="size-3.5" strokeWidth={2.2} />
                          <span>
                            Terbaca
                            {otherReads.length > 1
                              ? ` (${otherReads.length})`
                              : ""}
                          </span>
                        </button>
                      ) : !msg.is_deleted ? (
                        <span
                          title="Pesan terkirim ke server"
                          className="inline-flex items-center gap-1 text-slate-300"
                        >
                          <Check className="size-3" strokeWidth={2.2} />
                          <span>Terkirim</span>
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {renderActionBar()}

                  {showReadDetails && isRead && (
                    <div className="max-w-[85%] bg-white border border-slate-200 rounded-[8px] px-3 py-2 text-[10.5px] text-slate-600 shadow-xs">
                      <p className="font-semibold text-slate-700 mb-1">
                        Dibaca oleh:
                      </p>
                      <ul className="space-y-0.5">
                        {otherReads.map((r) => (
                          <li
                            key={`${msg.id}-${r.reader_id}`}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="truncate">
                              {r.reader_name}{" "}
                              <span className="text-slate-400">
                                ({r.reader_role})
                              </span>
                            </span>
                            <span className="text-[10px] text-slate-400 shrink-0">
                              {formatTimeHHMM(r.read_at)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            }

            return (
              <div key={item.key} className="flex items-start gap-2.5">
                <div
                  className={`size-7 rounded-full flex items-center justify-center text-white font-bold text-[10px] shrink-0 mt-0.5 ${roleStyle.avatar}`}
                >
                  {getInitials(msg.sender_name)}
                </div>
                <div className="max-w-[85%] flex flex-col">
                  <div
                    className={`rounded-[12px] rounded-tl-[4px] bg-white border px-3.5 py-2.5 shadow-2xs ${
                      msg.is_pinned
                        ? "border-amber-300 ring-1 ring-amber-200"
                        : "border-[#e2e6eb]"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 flex-wrap mb-1">
                      <span className="text-[11.5px] font-bold text-[#0f172a] leading-tight">
                        {msg.sender_name}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[9.5px] leading-none font-semibold ${roleStyle.badge}`}
                      >
                        {msg.sender_role}
                      </span>
                      {msg.is_pinned && (
                        <span className="inline-flex items-center gap-0.5 text-[9.5px] px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold leading-none">
                          <Pin className="size-2.5" strokeWidth={2.5} />
                          <span>Pin</span>
                        </span>
                      )}
                    </div>

                    {renderMessageBody()}

                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-[#94a3b8]">
                      <span>
                        {formatTimeHHMM(msg.created_at)}
                        {msg.edited_at && !msg.is_deleted ? " · diedit" : ""}
                      </span>
                      {!msg.is_deleted && otherReads.length > 0 && (
                        <span
                          title={`Dibaca oleh: ${otherReads
                            .map((r) => `${r.reader_name} (${r.reader_role})`)
                            .join(", ")}`}
                          className="inline-flex items-center gap-1 text-sky-600 font-medium"
                        >
                          <CheckCheck className="size-3.5" strokeWidth={2.2} />
                          <span>Terbaca ({otherReads.length})</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {renderActionBar()}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Inline Poll Creator */}
      {showPollCreator && (
        <form
          onSubmit={handleCreatePoll}
          className="px-4 py-3 bg-indigo-50/60 border-t border-indigo-200 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-[#0a2540] inline-flex items-center gap-1.5">
              <BarChart3 className="size-3.5 text-[#0a2540]" strokeWidth={2.2} />
              <span>Buat Polling Diskusi</span>
            </span>
            <button
              type="button"
              onClick={() => setShowPollCreator(false)}
              aria-label="Tutup form polling"
              className="size-6 rounded-md inline-flex items-center justify-center text-slate-500 hover:bg-indigo-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="size-3.5" strokeWidth={2.2} />
            </button>
          </div>
          <input
            type="text"
            value={pollQuestion}
            onChange={(e) => setPollQuestion(e.target.value)}
            placeholder="Pertanyaan polling..."
            aria-label="Pertanyaan polling"
            className="w-full h-8 px-2.5 rounded-md border border-indigo-200 bg-white text-xs text-[#0f172a] focus:outline-none focus:border-[#0a2540]"
          />
          <div className="flex flex-col gap-1.5">
            {pollOptions.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={opt}
                  onChange={(e) =>
                    setPollOptions((prev) =>
                      prev.map((v, i) => (i === idx ? e.target.value : v)),
                    )
                  }
                  placeholder={`Pilihan ${idx + 1}`}
                  aria-label={`Pilihan ${idx + 1}`}
                  className="flex-1 h-7 px-2.5 rounded-md border border-indigo-200 bg-white text-xs text-[#0f172a] focus:outline-none focus:border-[#0a2540]"
                />
                {pollOptions.length > 2 && (
                  <button
                    type="button"
                    onClick={() =>
                      setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label={`Hapus pilihan ${idx + 1}`}
                    className="size-6 rounded-md inline-flex items-center justify-center text-red-500 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                  >
                    <X className="size-3.5" strokeWidth={2.2} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {pollOptions.length < 6 ? (
              <button
                type="button"
                onClick={() => setPollOptions((prev) => [...prev, ""])}
                className="text-[11px] font-semibold text-[#0a2540] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="size-3" strokeWidth={2.5} />
                <span>Tambah Pilihan</span>
              </button>
            ) : (
              <span />
            )}
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={pollAllowMultiple}
                onChange={(e) => setPollAllowMultiple(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Multi-pilihan</span>
            </label>
          </div>
          <div className="flex items-center justify-end gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setShowPollCreator(false)}
              className="h-7 px-2.5 rounded-md bg-white border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-slate-600 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={sending}
              className="h-7 px-3 rounded-md bg-[#0a2540] hover:bg-[#13396b] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Send className="size-3" strokeWidth={2.2} />
              <span>Kirim Polling</span>
            </button>
          </div>
        </form>
      )}

      {/* Staged Attachment Preview */}
      {pendingFile && (
        <div className="px-4 py-2 bg-sky-50 border-t border-sky-200 flex items-center justify-between gap-2 text-[11.5px]">
          <div className="flex items-center gap-2 min-w-0">
            {pendingFile.kind === "media" ? (
              <ImageIcon
                className="size-3.5 text-sky-700 shrink-0"
                strokeWidth={2}
              />
            ) : (
              <Paperclip
                className="size-3.5 text-sky-700 shrink-0"
                strokeWidth={2}
              />
            )}
            <span className="font-semibold text-[#0a2540] truncate">
              {pendingFile.file.name}
            </span>
            <span className="text-[10.5px] text-slate-500 shrink-0">
              ({formatFileSize(pendingFile.file.size)})
            </span>
          </div>
          <button
            type="button"
            onClick={() => setPendingFile(null)}
            aria-label="Hapus lampiran"
            className="size-6 rounded-md inline-flex items-center justify-center text-slate-500 hover:bg-sky-100 hover:text-red-600 cursor-pointer"
          >
            <X className="size-3.5" strokeWidth={2.2} />
          </button>
        </div>
      )}

      {/* Error feedback */}
      {errorMsg && (
        <div className="px-4 py-2 bg-red-50 border-t border-red-200 text-[11.5px] text-red-700 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 truncate">
            <AlertCircle className="size-3.5 shrink-0" strokeWidth={2} />
            <span className="truncate">{errorMsg}</span>
          </span>
          <button
            type="button"
            onClick={() => sessionId && sessionChatStore.clearError(sessionId)}
            aria-label="Tutup pesan kesalahan"
            className="size-6 rounded-md inline-flex items-center justify-center text-red-500 hover:bg-red-100 hover:text-red-700 cursor-pointer shrink-0"
          >
            <X className="size-3.5" strokeWidth={2.2} />
          </button>
        </div>
      )}

      {/* Hidden File Inputs */}
      <input
        ref={docInputRef}
        type="file"
        accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip,.rar"
        onChange={(e) => handleFileChange(e, "document")}
        className="hidden"
        aria-label="Unggah dokumen"
      />
      <input
        ref={mediaInputRef}
        type="file"
        accept="image/*,video/*,audio/*"
        onChange={(e) => handleFileChange(e, "media")}
        className="hidden"
        aria-label="Unggah media"
      />

      {/* Rich Attachment Toolbar + Composer OR Closed Lock Banner */}
      {isChatClosed ? (
        <div className="bg-slate-50 border-t border-[#e2e6eb] px-4 py-3.5 flex items-center gap-2.5 text-slate-600">
          <div className="size-8 rounded-lg bg-slate-200/80 text-slate-600 flex items-center justify-center shrink-0">
            <Lock className="size-4" strokeWidth={2.2} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-800">
              Ruang Diskusi Ditutup
            </p>
            <p className="text-[11.5px] text-slate-600 leading-snug">
              {closedReasonText}
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-white border-t border-[#eef1f5]">
          <div className="px-3.5 pt-2.5 flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => docInputRef.current?.click()}
              className="h-7 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-[11.5px] font-semibold text-[#334155] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Lampirkan dokumen (PDF, Word, Excel, PPT, ZIP)"
            >
              <Paperclip className="size-3.5 text-slate-600" strokeWidth={2} />
              <span>Dokumen</span>
            </button>
            <button
              type="button"
              onClick={() => mediaInputRef.current?.click()}
              className="h-7 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-[11.5px] font-semibold text-[#334155] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Lampirkan foto, video, atau audio"
            >
              <ImageIcon className="size-3.5 text-slate-600" strokeWidth={2} />
              <span>Media</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowPollCreator((v) => !v);
                setPendingFile(null);
              }}
              className={`h-7 px-2.5 rounded-lg text-[11.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                showPollCreator
                  ? "bg-[#0a2540] text-white shadow-2xs"
                  : "bg-slate-100 hover:bg-slate-200/80 text-[#334155]"
              }`}
              title="Buat polling diskusi"
            >
              <BarChart3
                className={`size-3.5 ${
                  showPollCreator ? "text-white" : "text-slate-600"
                }`}
                strokeWidth={2}
              />
              <span>Polling</span>
            </button>
          </div>

          <form onSubmit={handleSend} className="p-3.5 pt-2.5 flex items-end gap-2">
            <textarea
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                pendingFile
                  ? "Tambahkan keterangan lampiran (opsional)..."
                  : "Tulis pesan diskusi... (Enter untuk kirim)"
              }
              aria-label="Tulis pesan diskusi"
              maxLength={2000}
              className="flex-1 min-h-[38px] max-h-[96px] resize-none rounded-[8px] border border-[#dce1e7] bg-[#f8fafc] focus:bg-white px-3 py-2 text-[12.5px] text-[#0f172a] placeholder:text-[#94a3b8] focus:outline-none focus:border-[#0a2540] transition-colors"
            />
            <button
              type="submit"
              disabled={(!draft.trim() && !pendingFile) || sending || !sessionId}
              aria-label="Kirim pesan"
              className="h-[38px] px-3.5 rounded-[8px] bg-[#0a2540] hover:bg-[#13396b] text-white text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0 shadow-2xs"
            >
              {sending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Send className="size-3.5" strokeWidth={2.2} />
              )}
              <span>{sending ? "Mengirim..." : "Kirim"}</span>
            </button>
          </form>
        </div>
      )}
    </section>
  );
}

export const SessionLiveChatCard = React.memo(SessionLiveChatCardInner);
export default SessionLiveChatCard;
