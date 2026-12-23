"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ExternalLink,
  MessageSquare,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { AppNavbar } from "@/components/common";
import { SessionLiveChatCard } from "@/components/sesi/detail/SessionLiveChatCard";
import {
  fetchCurrentUser,
  fetchSessions,
  type ApiSession,
  type ApiUser,
} from "@/lib/api";
import {
  notificationStore,
  useNotifications,
} from "@/lib/stores/notificationStore";
import { isSuperAdminOrAdmin } from "@/lib/authGuard";

type SessionStatusFilter = "semua" | "confirmed" | "pending" | "completed";

function getSessionTypeMeta(type?: string) {
  switch ((type || "").toLowerCase()) {
    case "mentoring":
      return {
        label: "Mentoring",
        practitionerRole: "Mentor",
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
        avatarClass: "bg-emerald-600 text-white",
        short: "MT",
      };
    case "counseling":
      return {
        label: "Counseling",
        practitionerRole: "Consultant",
        badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
        avatarClass: "bg-purple-600 text-white",
        short: "CS",
      };
    default:
      return {
        label: "Coaching",
        practitionerRole: "Coach",
        badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
        avatarClass: "bg-[#0a2540] text-white",
        short: "CH",
      };
  }
}

function getSessionStatusMeta(status?: string) {
  switch ((status || "").toLowerCase()) {
    case "confirmed":
      return {
        label: "Berlangsung",
        cls: "bg-blue-50 text-blue-700 border-blue-200",
      };
    case "pending":
      return {
        label: "Menunggu Verifikasi",
        cls: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "completed":
      return {
        label: "Selesai",
        cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "rejected":
      return {
        label: "Perlu Revisi",
        cls: "bg-rose-50 text-rose-700 border-rose-200",
      };
    case "cancelled":
      return {
        label: "Dibatalkan",
        cls: "bg-slate-100 text-slate-600 border-slate-200",
      };
    default:
      return {
        label: status || "Aktif",
        cls: "bg-slate-100 text-slate-600 border-slate-200",
      };
  }
}

function resolveUserSessionRoleLabel(
  session: ApiSession,
  user: Partial<ApiUser> | null,
): string {
  if (!user) return "Peserta";
  if (isSuperAdminOrAdmin(user.role)) return "Admin";

  const uid = (user.id || "").trim();
  const nip = (user.nip || "").trim();
  const email = (user.email || "").trim().toLowerCase();
  const typeMeta = getSessionTypeMeta(session.type);

  const isPractitioner =
    (uid && session.practitioner_id === uid) ||
    (nip &&
      session.practitioner?.nip &&
      session.practitioner.nip.trim() === nip);
  if (isPractitioner) return typeMeta.practitionerRole;

  if (nip && session.atasan_nip && session.atasan_nip.trim() === nip) {
    return "Verifikator";
  }

  const isModerator = (session.peserta_list || []).some(
    (p) =>
      p.is_moderator &&
      ((uid && p.user_id === uid) ||
        (nip && p.nip?.trim() === nip) ||
        (email && p.email?.trim().toLowerCase() === email)),
  );
  if (isModerator) return "Moderator";

  return "Peserta";
}

export default function DiskusiPage() {
  const router = useRouter();
  const { items: notifications } = useNotifications();

  const [currentUser, setCurrentUser] = useState<Partial<ApiUser> | null>(null);
  const [sessions, setSessions] = useState<ApiSession[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] =
    useState<SessionStatusFilter>("semua");
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    null,
  );
  const [mobileShowChat, setMobileShowChat] = useState<boolean>(false);

  // Count unread discussion notifications per session
  const unreadChatBySession = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const n of notifications) {
      if (!n.is_read && n.category === "diskusi" && n.session_id) {
        const list = map.get(n.session_id) || [];
        list.push(n.id);
        map.set(n.session_id, list);
      }
    }
    return map;
  }, [notifications]);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchSessions();
      const sorted = [...list].sort((a, b) => {
        const ta = new Date(a.updated_at || a.created_at || 0).getTime();
        const tb = new Date(b.updated_at || b.created_at || 0).getTime();
        return tb - ta;
      });
      setSessions(sorted);

      setSelectedSessionId((prev) => {
        if (prev && sorted.some((s) => s.id === prev)) return prev;
        if (typeof window !== "undefined") {
          const urlSesi = new URLSearchParams(window.location.search).get(
            "sesi",
          );
          if (urlSesi && sorted.some((s) => s.id === urlSesi)) {
            return urlSesi;
          }
        }
        return sorted[0]?.id || null;
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat daftar sesi diskusi",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const token =
      localStorage.getItem("auth_token") ||
      localStorage.getItem("token") ||
      localStorage.getItem("cmc_token");
    if (!token) {
      router.push("/login");
      return;
    }

    try {
      const stored =
        localStorage.getItem("user") || localStorage.getItem("cmc_user");
      if (stored) {
        setCurrentUser(JSON.parse(stored));
      }
    } catch {}

    fetchCurrentUser()
      .then((u) => {
        if (u) setCurrentUser(u);
      })
      .catch(() => {});

    void loadSessions();
  }, [router, loadSessions]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      if (statusFilter !== "semua" && s.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (s.title || "").toLowerCase().includes(q) ||
        (s.topic || "").toLowerCase().includes(q) ||
        (s.token || "").toLowerCase().includes(q) ||
        (s.practitioner?.full_name || "").toLowerCase().includes(q) ||
        (s.client?.full_name || "").toLowerCase().includes(q)
      );
    });
  }, [sessions, searchQuery, statusFilter]);

  const selectedSession = useMemo(
    () => sessions.find((s) => s.id === selectedSessionId) || null,
    [sessions, selectedSessionId],
  );

  const handleSelectSession = (session: ApiSession) => {
    setSelectedSessionId(session.id);
    setMobileShowChat(true);

    // Sync ?sesi= query param without triggering page reload
    if (typeof window !== "undefined") {
      const nextUrl = `/diskusi?sesi=${encodeURIComponent(session.id)}`;
      window.history.replaceState(null, "", nextUrl);
    }

    // Mark unread discussion notifications for this session as read
    const unreadIds = unreadChatBySession.get(session.id);
    if (unreadIds && unreadIds.length > 0) {
      unreadIds.forEach((nid) => {
        void notificationStore.markAsRead(nid);
      });
    }
  };

  const selectedTypeMeta = selectedSession
    ? getSessionTypeMeta(selectedSession.type)
    : null;
  const selectedStatusMeta = selectedSession
    ? getSessionStatusMeta(selectedSession.status)
    : null;
  const currentUserRoleLabel = selectedSession
    ? resolveUserSessionRoleLabel(selectedSession, currentUser)
    : "Peserta";
  const currentUserDisplayName =
    currentUser?.nama_lengkap_gelar || currentUser?.full_name || "Anda";

  return (
    <div className="h-screen flex flex-col bg-[#f4f6f9] text-[#111927] overflow-hidden">
      <AppNavbar />

      {/* Main Split-Pane Workspace: Left 30% Daftar Sesi | Right 70% Display Chat */}
      <main className="flex-1 min-h-0 w-full mx-auto px-6 sm:px-12 lg:px-18 xl:px-24 flex overflow-hidden bg-white lg:border-x lg:border-[#e2e6eb]">
        {/* LEFT PANE (30%): Daftar Sesi */}
        <aside
          aria-label="Daftar Sesi Diskusi"
          data-testid="diskusi-session-list"
          className={`${
            mobileShowChat ? "hidden lg:flex" : "flex"
          } w-full lg:w-[30%] lg:min-w-[310px] lg:max-w-[440px] shrink-0 flex-col border-r border-[#e2e6eb] bg-white min-h-0`}
        >
          {/* Sidebar Header */}
          <div className="px-4 py-3.5 border-b border-[#eef1f5] bg-[#f8fafc]/80 flex flex-col gap-3 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="size-8 rounded-lg bg-[#0a2540] text-white flex items-center justify-center shrink-0">
                  <MessageSquare className="size-4" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-sm font-bold text-[#0f172a] leading-tight truncate">
                    Ruang Diskusi Sesi
                  </h1>
                  <p className="text-[11px] text-slate-500">
                    {sessions.length} sesi tersedia
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void loadSessions()}
                disabled={loading}
                title="Muat ulang daftar sesi"
                aria-label="Muat ulang daftar sesi"
                className="size-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 flex items-center justify-center cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`size-3.5 ${loading ? "animate-spin" : ""}`}
                />
              </button>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari sesi, topik, atau pendamping..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:border-[#0a2540] focus:ring-2 focus:ring-[#0a2540]/10 outline-none"
              />
            </div>

            {/* Quick Status Filter Pills */}
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {(
                [
                  { key: "semua", label: "Semua" },
                  { key: "confirmed", label: "Berlangsung" },
                  { key: "pending", label: "Verifikasi" },
                  { key: "completed", label: "Selesai" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer shrink-0 ${
                    statusFilter === tab.key
                      ? "bg-[#0a2540] text-white"
                      : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable Session List */}
          <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100">
            {error ? (
              <div className="p-6 text-center">
                <p className="text-xs font-semibold text-rose-700">{error}</p>
                <button
                  type="button"
                  onClick={() => void loadSessions()}
                  className="mt-2.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Coba Lagi
                </button>
              </div>
            ) : loading ? (
              <div className="p-4 flex flex-col gap-2.5 animate-pulse">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-18 bg-slate-100 rounded-lg" />
                ))}
              </div>
            ) : filteredSessions.length === 0 ? (
              <div className="p-8 text-center flex flex-col items-center gap-2">
                <div className="size-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                  <MessageSquare className="size-4" />
                </div>
                <p className="text-xs font-semibold text-slate-700">
                  {sessions.length === 0
                    ? "Belum ada sesi diskusi"
                    : "Sesi tidak ditemukan"}
                </p>
                <p className="text-[11px] text-slate-500">
                  {sessions.length === 0
                    ? "Ajukan sesi baru untuk mulai berdiskusi secara real-time."
                    : "Coba ubah kata kunci pencarian atau filter status."}
                </p>
                {sessions.length === 0 && (
                  <Link
                    href="/sesi/baru"
                    className="mt-1 px-3 py-1.5 rounded-lg bg-[#0a2540] text-white text-xs font-semibold hover:bg-[#13385f]"
                  >
                    Ajukan Sesi Baru
                  </Link>
                )}
              </div>
            ) : (
              filteredSessions.map((session) => {
                const isSelected = session.id === selectedSessionId;
                const typeMeta = getSessionTypeMeta(session.type);
                const statusMeta = getSessionStatusMeta(session.status);
                const unreadChatCount =
                  unreadChatBySession.get(session.id)?.length || 0;
                const participantCount = Math.max(
                  session.peserta_list?.length || 0,
                  1,
                );

                return (
                  <button
                    key={session.id}
                    type="button"
                    onClick={() => handleSelectSession(session)}
                    aria-pressed={isSelected}
                    className={`w-full text-left px-4 py-3.5 flex items-start gap-3 transition-colors cursor-pointer border-l-4 ${
                      isSelected
                        ? "bg-blue-50/80 border-l-[#0a2540]"
                        : "bg-white hover:bg-slate-50 border-l-transparent"
                    }`}
                  >
                    <div
                      className={`size-9 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 ${typeMeta.avatarClass}`}
                    >
                      {typeMeta.short}
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col gap-1">
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`text-xs leading-snug line-clamp-1 ${
                            isSelected
                              ? "font-bold text-[#0a2540]"
                              : "font-semibold text-slate-900"
                          }`}
                        >
                          {session.title || "Sesi Tanpa Judul"}
                        </span>
                        {unreadChatCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold shrink-0">
                            {unreadChatCount}
                          </span>
                        )}
                      </div>

                      {session.practitioner?.full_name && (
                        <span className="text-[11px] text-slate-600 truncate">
                          {typeMeta.practitionerRole}:{" "}
                          {session.practitioner.full_name}
                        </span>
                      )}

                      <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[9.5px] font-semibold ${typeMeta.badgeClass}`}
                        >
                          {typeMeta.label}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[9.5px] font-semibold ${statusMeta.cls}`}
                        >
                          {statusMeta.label}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-400 ml-auto">
                          <Users className="size-3" />
                          {participantCount}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* RIGHT PANE (70%): Display Chat */}
        <section
          aria-label="Display Chat Sesi"
          data-testid="diskusi-chat-pane"
          className={`${
            mobileShowChat ? "flex" : "hidden lg:flex"
          } flex-1 lg:w-[70%] min-w-0 flex-col bg-[#f8fafc] min-h-0`}
        >
          {selectedSession && selectedTypeMeta && selectedStatusMeta ? (
            <>
              {/* Active Session Context Header */}
              <div className="px-4 py-3 bg-white border-b border-[#e2e6eb] flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    className="lg:hidden inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="size-3.5" />
                    <span>Sesi</span>
                  </button>

                  <div
                    className={`hidden sm:flex size-9 rounded-lg items-center justify-center font-bold text-xs shrink-0 ${selectedTypeMeta.avatarClass}`}
                  >
                    {selectedTypeMeta.short}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-sm font-bold text-slate-900 truncate">
                        {selectedSession.title}
                      </h2>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold shrink-0 ${selectedTypeMeta.badgeClass}`}
                      >
                        {selectedTypeMeta.label}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold shrink-0 ${selectedStatusMeta.cls}`}
                      >
                        {selectedStatusMeta.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {selectedSession.practitioner?.full_name
                        ? `${selectedTypeMeta.practitionerRole}: ${selectedSession.practitioner.full_name}`
                        : selectedTypeMeta.practitionerRole}
                      {" · "}
                      {Math.max(
                        selectedSession.peserta_list?.length || 0,
                        1,
                      )}{" "}
                      Peserta
                      {selectedSession.token
                        ? ` · Token: ${selectedSession.token}`
                        : ""}
                    </p>
                  </div>
                </div>

                <Link
                  href={`/sesi/detail/${selectedSession.id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0a2540] shrink-0 transition-colors"
                >
                  <span className="hidden sm:inline">Detail Sesi</span>
                  <ExternalLink className="size-3.5" />
                </Link>
              </div>

              {/* Isolated Live Chat Workspace filling 100% of remaining right pane height */}
              <div className="flex-1 min-h-0 flex flex-col">
                <SessionLiveChatCard
                  key={selectedSession.id}
                  sessionId={selectedSession.id}
                  currentUserId={currentUser?.id}
                  currentUserName={currentUserDisplayName}
                  currentUserRoleLabel={currentUserRoleLabel}
                  practitionerRole={selectedTypeMeta.practitionerRole}
                  sessionStatus={selectedSession.status}
                  fillHeight
                />
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-3">
              <div className="size-14 rounded-2xl bg-[#0a2540]/5 text-[#0a2540] flex items-center justify-center">
                <MessageSquare className="size-7" />
              </div>
              <div className="max-w-sm">
                <h2 className="text-base font-bold text-slate-900">
                  Pilih Sesi untuk Memulai Diskusi
                </h2>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Pilih salah satu sesi Coaching, Mentoring, atau Counseling
                  pada daftar di sebelah kiri untuk menampilkan ruang chat
                  real-time beserta dokumen, media, dan polling.
                </p>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
