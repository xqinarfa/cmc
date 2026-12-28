"use client";

import React, { useState, useEffect, useCallback, useMemo, Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileText,
  Home,
  Image as ImageIcon,
  Layers,
  Loader2,
  Pencil,
  Printer,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { AppNavbar, AppFooter } from "@/components/common";
import {
  calculateMeetingJpEligibility,
  JP_PER_MEETING,
} from "@/lib/jpCalculations";
import {
  ApiSession,
  ApiSessionPertemuan,
  ApiSessionPertemuanPesertaCatatan,
  ApiSessionPeserta,
  ApiUser,
  deleteCatatanPertemuan,
  fetchCurrentUser,
  fetchSession,
  resolveBackendFileUrl,
} from "@/lib/api";
import { isSuperAdminOrAdmin } from "@/lib/authGuard";

interface ParsedAttachment {
  name: string;
  url?: string;
}

function normalizeNip(v?: string | null): string {
  return v ? String(v).trim().replace(/\s+/g, "").toLowerCase() : "";
}

function parseAttachmentItem(item: unknown): ParsedAttachment | null {
  if (!item) return null;
  if (typeof item === "object") {
    const obj = item as { name?: unknown; url?: unknown };
    const name = obj.name ? String(obj.name).trim() : "";
    const url = obj.url ? String(obj.url).trim() : "";
    if (!name && !url) return null;
    return { name: name || url, url: url || undefined };
  }
  const str = String(item).trim();
  if (!str) return null;
  if (str.startsWith("{")) {
    try {
      return parseAttachmentItem(JSON.parse(str));
    } catch {}
  }
  if (/^(https?:\/\/|\/uploads\/)/i.test(str)) {
    const seg = str.split("/").pop() || str;
    return { name: seg, url: str };
  }
  return { name: str };
}

function parseFileList(raw?: string | null): ParsedAttachment[] {
  if (!raw || !raw.trim()) return [];
  const trimmed = raw.trim();
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .map(parseAttachmentItem)
          .filter((x): x is ParsedAttachment => Boolean(x));
      }
    } catch {}
  }
  return trimmed
    .split(/[\n,;]+/)
    .map(parseAttachmentItem)
    .filter((x): x is ParsedAttachment => Boolean(x));
}

function formatDateTime(value?: string | null): string {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function SessionCatatanPageContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = typeof params?.id === "string" ? params.id : "";

  const initialMeetingId = searchParams.get("meetingId") || "";
  const initialPertemuan = searchParams.get("pertemuan") || "";
  const initialNip = searchParams.get("nip") || "";

  const [session, setSession] = useState<ApiSession | null>(null);
  const [currentUser, setCurrentUser] = useState<ApiUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedMeetingId, setSelectedMeetingId] = useState<string>(
    initialMeetingId || "all",
  );
  const [selectedNip, setSelectedNip] = useState<string>(initialNip || "all");
  const [searchQuery, setSearchQuery] = useState("");
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = useCallback(async () => {
    if (!sessionId) return;
    try {
      setLoading(true);
      setErrorMsg(null);
      const [sessionData, userData] = await Promise.all([
        fetchSession(sessionId),
        fetchCurrentUser().catch(() => null),
      ]);
      setSession(sessionData);
      if (userData) {
        setCurrentUser(userData);
      } else {
        try {
          const cached =
            localStorage.getItem("user") || localStorage.getItem("cmc_user");
          if (cached) setCurrentUser(JSON.parse(cached));
        } catch {}
      }

      const list = sessionData.pertemuan_list || [];
      if (initialMeetingId && list.some((p) => p.id === initialMeetingId)) {
        setSelectedMeetingId(initialMeetingId);
      } else if (initialPertemuan) {
        const num = Number(initialPertemuan);
        const byNum = list.find((p) => p.meeting_number === num);
        if (byNum) setSelectedMeetingId(byNum.id);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Gagal memuat detail laporan pertemuan sesi.",
      );
    } finally {
      setLoading(false);
    }
  }, [sessionId, initialMeetingId, initialPertemuan]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const meetings: ApiSessionPertemuan[] = useMemo(() => {
    const list = [...(session?.pertemuan_list || [])];
    return list.sort((a, b) => (a.meeting_number || 0) - (b.meeting_number || 0));
  }, [session]);

  const participants: ApiSessionPeserta[] = useMemo(() => {
    if (session?.peserta_list && session.peserta_list.length > 0) {
      return session.peserta_list;
    }
    if (session?.client) {
      return [
        {
          id: session.client.id,
          session_id: session.id,
          user_id: session.client.id,
          nip: session.client.nip || "",
          nama: session.client.full_name || "Peserta",
          email: session.client.email,
          jabatan: session.client.jabatan,
          unit_kerja: session.client.unit_kerja,
          satuan_kerja: session.client.satuan_kerja,
          role_in_session: "utama",
          current_jp: session.current_jp || 0,
          target_jp: session.target_jp || 4,
          status: "active",
          hasil_coaching: session.hasil_coaching,
          hasil_tindak_lanjut: session.hasil_tindak_lanjut,
          hasil_dampak_kinerja: session.hasil_dampak_kinerja,
          hasil_submitted_at: session.hasil_submitted_at,
        },
      ];
    }
    return [];
  }, [session]);

  const isAdmin = isSuperAdminOrAdmin(currentUser?.role);
  const currentNipNorm = normalizeNip(currentUser?.nip);

  const isPractitioner = useMemo(() => {
    if (!session || !currentUser) return false;
    return (
      session.practitioner_id === currentUser.id ||
      (Boolean(currentNipNorm) &&
        normalizeNip(session.practitioner?.nip) === currentNipNorm)
    );
  }, [session, currentUser, currentNipNorm]);

  const isSessionModerator = useMemo(() => {
    if (!currentUser) return false;
    return participants.some(
      (p) =>
        p.is_moderator &&
        (p.user_id === currentUser.id ||
          (Boolean(currentNipNorm) && normalizeNip(p.nip) === currentNipNorm)),
    );
  }, [participants, currentUser, currentNipNorm]);

  const isSessionEditable = useMemo(() => {
    const st = (session?.status || "").toLowerCase();
    return st === "confirmed" || st === "rejected";
  }, [session]);

  const canEditForParticipant = (_pesertaNip: string): boolean => {
    if (isAdmin) return true;
    if (!isSessionEditable) return false;
    return isPractitioner || isSessionModerator;
  };

  const canDeleteForParticipant = (_pesertaNip: string): boolean => {
    if (isAdmin) return true;
    if (!isSessionEditable) return false;
    return isPractitioner || isSessionModerator;
  };

  const filteredParticipants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return participants;
    return participants.filter(
      (p) =>
        (p.nama || "").toLowerCase().includes(q) ||
        (p.nip || "").toLowerCase().includes(q) ||
        (p.jabatan || "").toLowerCase().includes(q),
    );
  }, [participants, searchQuery]);

  const visibleMeetings = useMemo(() => {
    if (selectedMeetingId === "all") return meetings;
    return meetings.filter((m) => m.id === selectedMeetingId);
  }, [meetings, selectedMeetingId]);

  const visibleParticipants = useMemo(() => {
    if (selectedNip === "all") return filteredParticipants;
    return filteredParticipants.filter(
      (p) => normalizeNip(p.nip) === normalizeNip(selectedNip),
    );
  }, [filteredParticipants, selectedNip]);

  const getNoteFor = (
    meeting: ApiSessionPertemuan,
    peserta: ApiSessionPeserta,
  ): ApiSessionPertemuanPesertaCatatan | undefined => {
    const list = meeting.catatan_list || [];
    const targetNorm = normalizeNip(peserta.nip);
    return list.find(
      (c) =>
        (targetNorm && normalizeNip(c.nip) === targetNorm) ||
        (c.session_peserta_id && c.session_peserta_id === peserta.id),
    );
  };

  const participantJpEligibilityByNip = useMemo(() => {
    const map = new Map<string, ReturnType<typeof calculateMeetingJpEligibility>>();
    for (const p of participants) {
      const pNorm = normalizeNip(p.nip);
      if (!pNorm) continue;
      map.set(
        pNorm,
        calculateMeetingJpEligibility(
          meetings.map((m) => ({
            id: m.id,
            meeting_number: m.meeting_number,
            scheduled_date: m.scheduled_date,
            isCompleted: Boolean(
              (m.catatan_list || []).some(
                (c) =>
                  normalizeNip(c.nip) === pNorm ||
                  (c.session_peserta_id && c.session_peserta_id === p.id),
              ),
            ),
          })),
        ),
      );
    }
    return map;
  }, [participants, meetings]);

  const countCompletedForParticipant = (peserta: ApiSessionPeserta): number => {
    return meetings.reduce((acc, m) => {
      const note = getNoteFor(m, peserta);
      if (
        note &&
        (note.status === "completed" ||
          note.status === "verified" ||
          Boolean(note.pembahasan || note.tujuan))
      ) {
        return acc + 1;
      }
      return acc;
    }, 0);
  };

  const handleDeleteNote = async (
    meeting: ApiSessionPertemuan,
    peserta: ApiSessionPeserta,
  ) => {
    const key = `${meeting.id}:${peserta.nip}`;
    setDeletingKey(key);
    try {
      await deleteCatatanPertemuan(
        sessionId,
        meeting.id,
        isAdmin ? peserta.nip : undefined,
      );
      setConfirmDeleteKey(null);
      showToast(
        `Catatan Pertemuan #${meeting.meeting_number} untuk ${peserta.nama} dihapus.`,
      );
      await loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menghapus catatan pertemuan.",
      );
    } finally {
      setDeletingKey(null);
    }
  };

  const sessionTypeLabel =
    session?.type === "mentoring"
      ? "Mentoring"
      : session?.type === "counseling"
        ? "Counseling"
        : "Coaching";

  const practitionerRoleLabel =
    session?.type === "mentoring"
      ? "Mentor"
      : session?.type === "counseling"
        ? "Consultant"
        : "Coach";

  return (
    <div className="min-h-dvh w-full bg-[#f7f9fb] text-[#0f172a] font-sans antialiased flex flex-col justify-between">
      <div className="print:hidden">
        <AppNavbar />
      </div>

      {/* Hero Header */}
      <section
        className="relative w-full overflow-hidden pt-20 pb-20 text-white shadow-[0px_12px_28px_0px_rgba(15,23,42,0.08)] print:bg-white print:text-slate-900 print:pt-4 print:pb-4 print:shadow-none"
        style={{
          backgroundImage:
            "linear-gradient(134.65deg, rgb(10, 34, 68) 0%, rgb(13, 44, 84) 45%, rgb(11, 58, 107) 100%)",
          borderBottomLeftRadius: "24px",
          borderBottomRightRadius: "24px",
        }}
      >
        <div className="w-full mx-auto px-4 sm:px-8 lg:px-16 xl:px-24 relative z-10">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-[12px] text-white/70 font-medium mb-3 print:hidden"
          >
            <Link
              href="/dashboard"
              className="text-white/60 hover:text-white transition-colors inline-flex items-center gap-1"
            >
              <Home className="size-3.5" />
              <span>Beranda</span>
            </Link>
            <span className="text-white/40">/</span>
            <Link
              href={`/sesi/detail/${sessionId}?tab=pertemuan`}
              className="text-white/60 hover:text-white transition-colors"
            >
              Detail Sesi
            </Link>
            <span className="text-white/40">/</span>
            <span className="text-white font-semibold">
              Detail Laporan Pertemuan
            </span>
          </nav>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-500/25 border border-blue-300/30 text-blue-100 uppercase tracking-wider">
                  {sessionTypeLabel}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/10 border border-white/15 text-white/90">
                  {meetings.length} Pertemuan · {participants.length} Peserta
                </span>
              </div>
              <h1 className="text-2xl sm:text-[28px] font-bold leading-tight tracking-[-0.4px]">
                Detail Laporan Pertemuan Sesi
              </h1>
              <p className="text-[13.5px] text-white/85 leading-relaxed">
                {session?.title || "Memuat judul sesi..."}
                {session?.practitioner?.full_name
                  ? ` — ${practitionerRoleLabel}: ${session.practitioner.full_name}`
                  : ""}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <Link
                href={`/sesi/detail/${sessionId}?tab=pertemuan`}
                className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-[8px] bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold transition-colors"
              >
                <ArrowLeft className="size-3.5" />
                <span>Kembali ke Detail Sesi</span>
              </Link>
              <button
                type="button"
                onClick={() => window.print()}
                className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-[8px] bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
              >
                <Printer className="size-3.5" />
                <span>Cetak / Simpan PDF</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="w-full mx-auto px-4 sm:px-8 lg:px-16 xl:px-24 -mt-10 relative z-20 pb-16 flex-1 flex flex-col gap-5 print:mt-0 print:px-4">
        {toast && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-[12px] text-xs font-semibold shadow-xs print:hidden">
            {toast}
          </div>
        )}

        {loading ? (
          <div className="bg-white border border-[#e2e6eb] rounded-[14px] p-12 flex flex-col items-center justify-center gap-3 shadow-xs">
            <Loader2 className="size-7 text-[#0a2540] animate-spin" />
            <p className="text-xs font-semibold text-slate-600">
              Memuat detail laporan pertemuan...
            </p>
          </div>
        ) : errorMsg ? (
          <div className="bg-white border border-rose-200 rounded-[14px] p-8 text-center space-y-3 shadow-xs">
            <p className="text-sm font-bold text-rose-700">{errorMsg}</p>
            <button
              type="button"
              onClick={loadData}
              className="h-9 px-4 rounded-lg bg-[#0a2244] text-white text-xs font-semibold cursor-pointer"
            >
              Muat Ulang
            </button>
          </div>
        ) : (
          <>
            {/* Meeting Filter Bar */}
            <div className="bg-white border border-[#e2e6eb] rounded-[12px] p-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3 print:hidden">
              <div className="flex items-center gap-2 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setSelectedMeetingId("all")}
                  className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold shrink-0 border transition-colors cursor-pointer ${
                    selectedMeetingId === "all"
                      ? "bg-[#0a2244] text-white border-[#0a2244]"
                      : "bg-slate-50 text-slate-700 border-[#e2e6eb] hover:bg-slate-100"
                  }`}
                >
                  Semua Pertemuan ({meetings.length})
                </button>
                {meetings.map((m) => {
                  const active = selectedMeetingId === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedMeetingId(m.id)}
                      className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold shrink-0 border transition-colors cursor-pointer ${
                        active
                          ? "bg-[#0a2244] text-white border-[#0a2244]"
                          : "bg-slate-50 text-slate-700 border-[#e2e6eb] hover:bg-slate-100"
                      }`}
                    >
                      Pertemuan #{m.meeting_number} (
                      {(m.catatan_list || []).length}/{participants.length})
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Sidebar: Participant Filter */}
              <aside className="lg:col-span-4 xl:col-span-3 bg-white border border-[#e2e6eb] rounded-[12px] p-4 shadow-2xs space-y-3 lg:sticky lg:top-[76px] print:hidden">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <Users className="size-4 text-[#0a2540]" />
                  <span>Peserta ({participants.length})</span>
                </h2>

                {participants.length > 3 && (
                  <div className="relative">
                    <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari nama / NIP..."
                      className="w-full h-8 pl-8 pr-3 rounded-[8px] border border-[#e2e6eb] bg-slate-50 text-xs focus:bg-white focus:outline-none focus:border-[#0a2540]"
                    />
                  </div>
                )}

                <div className="space-y-1.5 max-h-[60vh] overflow-y-auto">
                  <button
                    type="button"
                    onClick={() => setSelectedNip("all")}
                    className={`w-full text-left px-3 py-2 rounded-[8px] border text-xs transition-colors cursor-pointer flex items-center justify-between ${
                      selectedNip === "all"
                        ? "bg-[#0a2244] text-white border-[#0a2244]"
                        : "bg-slate-50 text-slate-700 border-[#e2e6eb] hover:bg-slate-100"
                    }`}
                  >
                    <span className="font-semibold">
                      Semua Peserta ({filteredParticipants.length})
                    </span>
                    <Layers className="size-3.5 opacity-80" />
                  </button>

                  {filteredParticipants.map((p) => {
                    const active =
                      selectedNip !== "all" &&
                      normalizeNip(selectedNip) === normalizeNip(p.nip);
                    const done = countCompletedForParticipant(p);
                    return (
                      <button
                        key={p.id || p.nip}
                        type="button"
                        onClick={() => setSelectedNip(p.nip)}
                        className={`w-full text-left p-2.5 rounded-[8px] border transition-colors cursor-pointer space-y-0.5 ${
                          active
                            ? "bg-blue-50 border-blue-300"
                            : "bg-white border-[#e2e6eb] hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-bold text-[#0f172a]">
                            {p.nama}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                              done > 0
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {done}/{meetings.length}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {p.nip || "-"}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </aside>

              {/* Right Content: Meetings with Distinct Per-Participant Cards */}
              <div className="lg:col-span-8 xl:col-span-9 space-y-5 print:col-span-12">
                {visibleMeetings.length === 0 ? (
                  <div className="bg-white border border-[#e2e6eb] rounded-[12px] p-10 text-center space-y-2">
                    <Calendar className="size-8 text-slate-300 mx-auto" />
                    <p className="text-sm font-bold text-slate-700">
                      Belum ada pertemuan tercatat
                    </p>
                  </div>
                ) : (
                  visibleMeetings.map((meeting) => (
                    <div
                      key={meeting.id}
                      className="bg-white border border-[#e2e6eb] rounded-[12px] shadow-2xs overflow-hidden break-inside-avoid"
                    >
                      <div className="px-5 py-3.5 bg-slate-50 border-b border-[#e2e6eb] flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded bg-[#0a2244] text-white text-[11px] font-bold">
                              Pertemuan #{meeting.meeting_number}
                            </span>
                            <h2 className="text-sm font-bold text-[#0f172a]">
                              {meeting.title ||
                                `Pertemuan #${meeting.meeting_number}`}
                            </h2>
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {[
                              meeting.scheduled_date,
                              meeting.meeting_type,
                              meeting.location,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        </div>
                      </div>

                      <div className="p-4 bg-slate-50/40 space-y-4">
                        {visibleParticipants.map((peserta, pIdx) => {
                          const note = getNoteFor(meeting, peserta);
                          const step1Fields = [
                            {
                              label: "Tanggal & Waktu",
                              value: meeting.scheduled_date,
                            },
                            {
                              label: "Moda Pelaksanaan",
                              value: meeting.meeting_type,
                            },
                            {
                              label: "Tempat / Lokasi",
                              value: meeting.location,
                            },
                            {
                              label: "Pertemuan ke-",
                              value: `Pertemuan #${meeting.meeting_number}`,
                            },
                            {
                              label: "Tujuan Pertemuan",
                              value: note?.tujuan,
                              full: true,
                            },
                          ].filter((f) => Boolean(f.value && f.value.trim()));

                          const step2Fields = [
                            {
                              label:
                                "Area Pengembangan / Hubungan Tanggung Jawab Pekerjaan",
                              value: note?.area_pengembangan,
                              full: true,
                            },
                            {
                              label: "Identifikasi Kebutuhan / Permasalahan",
                              value: note?.identifikasi_kebutuhan,
                              full: true,
                            },
                            {
                              label: "Pembahasan",
                              value: note?.pembahasan,
                              full: true,
                            },
                            {
                              label: `Umpan Balik (Feedback) dari ${practitionerRoleLabel}`,
                              value: note?.umpan_balik,
                            },
                            {
                              label: "Kesepakatan Solusi / Kesimpulan",
                              value: note?.kesepakatan_solusi,
                            },
                          ].filter((f) => Boolean(f.value && f.value.trim()));

                          const step3Fields = [
                            {
                              label: "Rencana Tindak Lanjut",
                              value: note?.rencana_tindak_lanjut,
                              full: !note?.target_waktu,
                            },
                            {
                              label: "Target Waktu",
                              value: note?.target_waktu,
                            },
                          ].filter((f) => Boolean(f.value && f.value.trim()));

                          const actionFiles = parseFileList(
                            note?.action_learning_files,
                          );
                          const photoFiles = parseFileList(
                            note?.bukti_foto_files,
                          );
                          const hasNote =
                            Boolean(note?.tujuan) ||
                            step2Fields.length > 0 ||
                            step3Fields.length > 0 ||
                            actionFiles.length > 0 ||
                            photoFiles.length > 0 ||
                            note?.status === "completed" ||
                            note?.status === "verified";

                          const canEdit = canEditForParticipant(peserta.nip);
                          const canDelete = canDeleteForParticipant(peserta.nip);
                          const deleteKey = `${meeting.id}:${peserta.nip}`;
                          const editUrl = `/sesi/detail/catat?sessionId=${encodeURIComponent(sessionId)}&pertemuan=${meeting.meeting_number}&meetingId=${encodeURIComponent(meeting.id)}${peserta.nip ? `&targetNip=${encodeURIComponent(peserta.nip)}` : ""}`;

                          return (
                            <div
                              key={`${meeting.id}-${peserta.id || peserta.nip}`}
                              className="rounded-[10px] bg-white border border-slate-200 shadow-2xs overflow-hidden"
                            >
                              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  {participants.length > 1 && (
                                    <span className="px-2 py-0.5 rounded bg-[#0a2540] text-white text-[10px] font-bold">
                                      Peserta {pIdx + 1}
                                    </span>
                                  )}
                                  <span className="text-[13px] font-bold text-[#0f172a]">
                                    {peserta.nama}
                                  </span>
                                  <span className="text-[11px] font-mono text-slate-500">
                                    {peserta.nip || "-"}
                                  </span>
                                  {hasNote ? (
                                    (() => {
                                      const pElig =
                                        participantJpEligibilityByNip.get(
                                          normalizeNip(peserta.nip),
                                        );
                                      const isEligible = pElig
                                        ? pElig.eligibleMeetingIds.has(
                                            String(meeting.id),
                                          )
                                        : (note?.jp_collected ?? JP_PER_MEETING) > 0;
                                      return isEligible ? (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10.5px] font-semibold">
                                          <CheckCircle2 className="size-3" />
                                          <span>+{JP_PER_MEETING} JP</span>
                                        </span>
                                      ) : (
                                        <span
                                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10.5px] font-semibold"
                                          title="Melebihi batas maksimal 2 pertemuan (4 JP) per bulan"
                                        >
                                          <span>0 JP (Kuota 2x/bln)</span>
                                        </span>
                                      );
                                    })()
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10.5px] font-medium">
                                      Belum diisi
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-1.5 print:hidden">
                                  {canEdit && (
                                    <button
                                      type="button"
                                      onClick={() => router.push(editUrl)}
                                      className="h-7 px-2.5 rounded-[6px] bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-[#0a2540] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Pencil className="size-3" />
                                      <span>
                                        {hasNote ? "Edit" : "Isi Catatan"}
                                      </span>
                                    </button>
                                  )}
                                  {hasNote &&
                                    canDelete &&
                                    (confirmDeleteKey === deleteKey ? (
                                      <span className="h-7 px-2 rounded bg-rose-50 border border-rose-200 text-rose-700 text-[11px] inline-flex items-center gap-1.5">
                                        <span>Hapus?</span>
                                        <button
                                          type="button"
                                          disabled={deletingKey === deleteKey}
                                          onClick={() =>
                                            handleDeleteNote(meeting, peserta)
                                          }
                                          className="font-bold underline cursor-pointer"
                                        >
                                          Ya
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setConfirmDeleteKey(null)
                                          }
                                          className="text-slate-500 cursor-pointer"
                                        >
                                          Batal
                                        </button>
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setConfirmDeleteKey(deleteKey)
                                        }
                                        className="h-7 px-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                      >
                                        <Trash2 className="size-3.5" />
                                      </button>
                                    ))}
                                </div>
                              </div>

                              <div className="p-4">
                                {!hasNote ? (
                                  <p className="text-xs text-slate-400 italic">
                                    Belum ada catatan pelaksanaan untuk
                                    pertemuan ini.
                                  </p>
                                ) : (
                                  <div className="space-y-4">
                                    {step1Fields.length > 0 && (
                                      <div className="space-y-1.5">
                                        <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#0a2540]/70">
                                          1. Data &amp; Tujuan Pertemuan
                                        </div>
                                        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-2">
                                          {step1Fields.map((f) => (
                                            <div
                                              key={f.label}
                                              className={
                                                f.full
                                                  ? "sm:col-span-2 lg:col-span-4"
                                                  : ""
                                              }
                                            >
                                              <dt className="text-[11px] font-medium text-slate-400">
                                                {f.label}
                                              </dt>
                                              <dd className="text-[12.5px] text-slate-700 whitespace-pre-wrap leading-relaxed mt-0.5">
                                                {f.value?.trim()}
                                              </dd>
                                            </div>
                                          ))}
                                        </dl>
                                      </div>
                                    )}

                                    {step2Fields.length > 0 && (
                                      <div className="space-y-1.5 pt-2.5 border-t border-slate-200/70">
                                        <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#0a2540]/70">
                                          2. Pembahasan &amp; Umpan Balik
                                        </div>
                                        <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2.5">
                                          {step2Fields.map((f) => (
                                            <div
                                              key={f.label}
                                              className={
                                                f.full ? "md:col-span-2" : ""
                                              }
                                            >
                                              <dt className="text-[11px] font-medium text-slate-400">
                                                {f.label}
                                              </dt>
                                              <dd className="text-[12.5px] text-slate-700 whitespace-pre-wrap leading-relaxed mt-0.5">
                                                {f.value?.trim()}
                                              </dd>
                                            </div>
                                          ))}
                                        </dl>
                                      </div>
                                    )}

                                    {(step3Fields.length > 0 ||
                                      actionFiles.length > 0 ||
                                      photoFiles.length > 0) && (
                                      <div className="space-y-2.5 pt-2.5 border-t border-slate-200/70">
                                        <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#0a2540]/70">
                                          3. Tindak Lanjut &amp; Lampiran
                                        </div>
                                        {step3Fields.length > 0 && (
                                          <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2">
                                            {step3Fields.map((f) => (
                                              <div
                                                key={f.label}
                                                className={
                                                  f.full ? "md:col-span-2" : ""
                                                }
                                              >
                                                <dt className="text-[11px] font-medium text-slate-400">
                                                  {f.label}
                                                </dt>
                                                <dd className="text-[12.5px] text-slate-700 whitespace-pre-wrap leading-relaxed mt-0.5">
                                                  {f.value?.trim()}
                                                </dd>
                                              </div>
                                            ))}
                                          </dl>
                                        )}

                                        {actionFiles.length > 0 && (
                                          <div className="space-y-1.5">
                                            <div className="text-[11px] font-medium text-slate-400">
                                              Dokumen Action Learning (
                                              {actionFiles.length})
                                            </div>
                                            <div className="flex flex-wrap gap-2">
                                              {actionFiles.map((f, idx) => {
                                                const href = f.url
                                                  ? resolveBackendFileUrl(f.url)
                                                  : "";
                                                return href ? (
                                                  <a
                                                    key={`doc-${idx}`}
                                                    href={href}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[7px] bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 text-blue-700 text-[11.5px] font-medium transition-colors"
                                                  >
                                                    <FileText className="size-3.5 shrink-0" />
                                                    <span className="max-w-[260px] truncate">
                                                      {f.name}
                                                    </span>
                                                    <ExternalLink className="size-3 shrink-0 opacity-70" />
                                                  </a>
                                                ) : (
                                                  <span
                                                    key={`doc-${idx}`}
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[7px] bg-white border border-slate-200 text-slate-700 text-[11.5px]"
                                                  >
                                                    <FileText className="size-3.5 text-slate-400 shrink-0" />
                                                    <span className="max-w-[260px] truncate">
                                                      {f.name}
                                                    </span>
                                                  </span>
                                                );
                                              })}
                                            </div>
                                          </div>
                                        )}

                                        {photoFiles.length > 0 && (
                                          <div className="space-y-1.5">
                                            <div className="text-[11px] font-medium text-slate-400">
                                              Bukti Dokumentasi (
                                              {photoFiles.length})
                                            </div>
                                            <div className="flex flex-wrap gap-2.5">
                                              {photoFiles.map((f, idx) => {
                                                const href = f.url
                                                  ? resolveBackendFileUrl(f.url)
                                                  : "";
                                                const isVideoFile =
                                                  /\.(mp4|webm|mov)(\?.*)?$/i.test(
                                                    f.url || f.name,
                                                  );
                                                return href ? (
                                                  isVideoFile ? (
                                                    <div
                                                      key={`vid-${idx}`}
                                                      className="w-56 rounded-[8px] overflow-hidden border border-slate-200 bg-white"
                                                    >
                                                      <video
                                                        src={href}
                                                        controls
                                                        className="w-full h-32 object-cover bg-black"
                                                      />
                                                      <div className="px-2 py-1 text-[10px] text-slate-600 truncate">
                                                        {f.name}
                                                      </div>
                                                    </div>
                                                  ) : (
                                                    <a
                                                      key={`img-${idx}`}
                                                      href={href}
                                                      target="_blank"
                                                      rel="noopener noreferrer"
                                                      className="group block w-36 rounded-[8px] overflow-hidden border border-slate-200 bg-white hover:border-blue-300 transition-colors"
                                                    >
                                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                                      <img
                                                        src={href}
                                                        alt={f.name}
                                                        className="w-full h-24 object-cover group-hover:scale-105 transition-transform duration-200"
                                                      />
                                                      <div className="px-2 py-1 text-[10px] text-slate-600 truncate">
                                                        {f.name}
                                                      </div>
                                                    </a>
                                                  )
                                                ) : (
                                                  <span
                                                    key={`img-${idx}`}
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[7px] bg-white border border-slate-200 text-slate-700 text-[11.5px]"
                                                  >
                                                    <ImageIcon className="size-3.5 text-slate-400 shrink-0" />
                                                    <span className="max-w-[260px] truncate">
                                                      {f.name}
                                                    </span>
                                                  </span>
                                                );
                                              })}
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    )}

                                    {note?.catatan_verifikasi && (
                                      <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded-md px-3 py-2">
                                        <span className="font-semibold text-slate-700">
                                          Catatan Verifikasi
                                          {note.verified_by_nama
                                            ? ` (${note.verified_by_nama})`
                                            : ""}
                                          :{" "}
                                        </span>
                                        {note.catatan_verifikasi}
                                      </p>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}

                {(visibleParticipants.some(
                  (p) =>
                    p.hasil_coaching ||
                    p.hasil_tindak_lanjut ||
                    p.hasil_dampak_kinerja,
                ) ||
                  Boolean(
                    session?.hasil_coaching ||
                      session?.hasil_tindak_lanjut ||
                      session?.hasil_dampak_kinerja,
                  )) && (
                  <div className="bg-white border border-emerald-200 rounded-[12px] p-5 space-y-3 shadow-2xs break-inside-avoid">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                      Hasil {sessionTypeLabel}
                    </h2>
                    {visibleParticipants.some(
                      (p) =>
                        p.hasil_coaching ||
                        p.hasil_tindak_lanjut ||
                        p.hasil_dampak_kinerja,
                    ) ? (
                      <div className="space-y-3">
                        {visibleParticipants
                          .filter(
                            (p) =>
                              p.hasil_coaching ||
                              p.hasil_tindak_lanjut ||
                              p.hasil_dampak_kinerja,
                          )
                          .map((p) => (
                            <div
                              key={`hasil-${p.id || p.nip}`}
                              className="p-3.5 rounded-[10px] bg-emerald-50/40 border border-emerald-200/70 space-y-2"
                            >
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-bold text-[#0f172a]">
                                  {p.nama} ({p.nip})
                                </span>
                                {p.hasil_submitted_at && (
                                  <span className="text-[11px] text-slate-500">
                                    {formatDateTime(p.hasil_submitted_at)}
                                  </span>
                                )}
                              </div>
                              <dl className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {p.hasil_coaching && (
                                  <div>
                                    <dt className="text-[11px] text-slate-500">
                                      Hasil {sessionTypeLabel}
                                    </dt>
                                    <dd className="text-xs text-slate-800 whitespace-pre-wrap mt-0.5">
                                      {p.hasil_coaching}
                                    </dd>
                                  </div>
                                )}
                                {p.hasil_tindak_lanjut && (
                                  <div>
                                    <dt className="text-[11px] text-slate-500">
                                      Tindak Lanjut
                                    </dt>
                                    <dd className="text-xs text-slate-800 whitespace-pre-wrap mt-0.5">
                                      {p.hasil_tindak_lanjut}
                                    </dd>
                                  </div>
                                )}
                                {p.hasil_dampak_kinerja && (
                                  <div>
                                    <dt className="text-[11px] text-slate-500">
                                      Dampak Kinerja
                                    </dt>
                                    <dd className="text-xs text-slate-800 whitespace-pre-wrap mt-0.5">
                                      {p.hasil_dampak_kinerja}
                                    </dd>
                                  </div>
                                )}
                              </dl>
                            </div>
                          ))}
                      </div>
                    ) : (
                      <div className="p-3.5 rounded-[10px] bg-emerald-50/40 border border-emerald-200/70 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-[#0f172a]">
                            {session?.hasil_submitted_by || "Ringkasan Sesi"}
                          </span>
                          {session?.hasil_submitted_at && (
                            <span className="text-[11px] text-slate-500">
                              {formatDateTime(session.hasil_submitted_at)}
                            </span>
                          )}
                        </div>
                        <dl className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          {session?.hasil_coaching && (
                            <div>
                              <dt className="text-[11px] text-slate-500">
                                Hasil {sessionTypeLabel}
                              </dt>
                              <dd className="text-xs text-slate-800 whitespace-pre-wrap mt-0.5">
                                {session.hasil_coaching}
                              </dd>
                            </div>
                          )}
                          {session?.hasil_tindak_lanjut && (
                            <div>
                              <dt className="text-[11px] text-slate-500">
                                Tindak Lanjut
                              </dt>
                              <dd className="text-xs text-slate-800 whitespace-pre-wrap mt-0.5">
                                {session.hasil_tindak_lanjut}
                              </dd>
                            </div>
                          )}
                          {session?.hasil_dampak_kinerja && (
                            <div>
                              <dt className="text-[11px] text-slate-500">
                                Dampak Kinerja
                              </dt>
                              <dd className="text-xs text-slate-800 whitespace-pre-wrap mt-0.5">
                                {session.hasil_dampak_kinerja}
                              </dd>
                            </div>
                          )}
                        </dl>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </main>

      <div className="print:hidden">
        <AppFooter />
      </div>
    </div>
  );
}

export default function SessionCatatanPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex items-center justify-center bg-[#f7f9fb]">
          <Loader2 className="size-7 text-[#0a2540] animate-spin" />
        </div>
      }
    >
      <SessionCatatanPageContent />
    </Suspense>
  );
}
