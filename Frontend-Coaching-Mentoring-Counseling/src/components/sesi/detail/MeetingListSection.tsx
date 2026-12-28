"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Pencil,
  Plus,
  Printer,
  Trash2,
} from "lucide-react";
import { Meeting } from "@/lib/sessionData";
import {
  calculateMeetingJpEligibility,
  JP_PER_MEETING,
  MAX_MONTHLY_JP_PER_PERSON,
} from "@/lib/jpCalculations";
import {
  ApiSession,
  ApiSessionPertemuan,
  ApiSessionPertemuanPesertaCatatan,
  ApiSessionPeserta,
  ApiEmployeeJPSummary,
  deleteCatatanPertemuan,
  resolveBackendFileUrl,
} from "@/lib/api";

interface MeetingListSectionProps {
  sessionId?: string;
  session?: ApiSession | null;
  meetings: Meeting[];
  filledMeetings: number;
  totalMeetings: number;
  onViewDetail?: (meeting: Meeting) => void;
  onDeleteDraft: (id: number | string) => void;
  onDeleteOwnReport?: (meeting: Meeting) => void | Promise<void>;
  onOpenAddMeeting: () => void;
  onOpenFinishModal: () => void;
  onEditMeeting?: (meeting: Meeting) => void;
  onRefreshSession?: () => void | Promise<void>;
  onToast?: (msg: string) => void;
  currentUserNip?: string;
  isVerified?: boolean;
  isCompleted?: boolean;
  isParticipant?: boolean;
  isPractitioner?: boolean;
  isAdmin?: boolean;
  isSessionModerator?: boolean;
  canScheduleMeeting?: boolean;
  canFinishSession?: boolean;
  practitionerRole?: string;
  sessionStatus?: string;
  verifikatorName?: string;
  myJpSummary?: ApiEmployeeJPSummary | null;
}

function normalizeNip(v?: string | null): string {
  return v ? String(v).trim().replace(/\s+/g, "").toLowerCase() : "";
}

interface ParsedAttachment {
  name: string;
  url?: string;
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
    } catch {
      // Fallback
    }
  }
  return trimmed
    .split(/[\n,;]+/)
    .map(parseAttachmentItem)
    .filter((x): x is ParsedAttachment => Boolean(x));
}

function formatDateTime(value?: string | null): string {
  if (!value) return "";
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

export default function MeetingListSection({
  sessionId,
  session,
  meetings,
  filledMeetings,
  totalMeetings,
  onDeleteDraft,
  onOpenAddMeeting,
  onEditMeeting,
  onRefreshSession,
  onToast,
  currentUserNip,
  isVerified = true,
  isCompleted = false,
  isParticipant = true,
  isPractitioner = false,
  isAdmin = false,
  isSessionModerator = false,
  canScheduleMeeting = true,
  practitionerRole = "Coach",
  sessionStatus,
  myJpSummary = null,
}: MeetingListSectionProps) {
  const router = useRouter();
  const [expandedMeetingIds, setExpandedMeetingIds] = useState<
    Record<string, boolean>
  >({});
  const [selectedNipByMeeting, setSelectedNipByMeeting] = useState<
    Record<string, string>
  >({});
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);

  const isCompletedSession =
    isCompleted || sessionStatus === "completed" || sessionStatus === "selesai";
  const isCancelledSession =
    sessionStatus === "cancelled" || sessionStatus === "dibatalkan";
  const isAwaitingPractitioner = sessionStatus === "awaiting_practitioner";
  const isDeclinedByPractitioner =
    sessionStatus === "declined" || sessionStatus === "ditolak";
  const isPendingApproval =
    !isCompletedSession &&
    !isCancelledSession &&
    !isAwaitingPractitioner &&
    !isDeclinedByPractitioner &&
    (sessionStatus === "pending" ||
      sessionStatus === "awaiting_participant_result" ||
      !isVerified);

  const canAddMeeting =
    isVerified &&
    !isCompletedSession &&
    !isAwaitingPractitioner &&
    !isDeclinedByPractitioner &&
    !isPendingApproval &&
    !isCancelledSession;

  // QC Row 12: Catatan pertemuan hanya diisi oleh Coach/Mentor/Consultant, Moderator sesi, atau Admin (bukan Coachee biasa)
  const canFillReport =
    (isPractitioner || isSessionModerator || isAdmin) && canAddMeeting;
  const canCreateSchedule = canScheduleMeeting && canAddMeeting;

  const currentNipNorm = normalizeNip(currentUserNip);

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

  const pertemuanById = useMemo(() => {
    const map = new Map<string, ApiSessionPertemuan>();
    for (const p of session?.pertemuan_list || []) {
      map.set(p.id, p);
    }
    return map;
  }, [session]);

  const toggleExpand = (id: string) => {
    setExpandedMeetingIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const canEditForParticipant = (_pesertaNip: string): boolean => {
    if (isAdmin) return true;
    if (!canAddMeeting) return false;
    return isPractitioner || isSessionModerator;
  };

  const canDeleteForParticipant = (_pesertaNip: string): boolean => {
    if (isAdmin) return true;
    if (!canAddMeeting) return false;
    return isPractitioner || isSessionModerator;
  };

  const getNoteFor = (
    pertemuan: ApiSessionPertemuan | undefined,
    peserta: ApiSessionPeserta,
  ): ApiSessionPertemuanPesertaCatatan | undefined => {
    if (!pertemuan?.catatan_list) return undefined;
    const targetNorm = normalizeNip(peserta.nip);
    return pertemuan.catatan_list.find(
      (c) =>
        (targetNorm && normalizeNip(c.nip) === targetNorm) ||
        (c.session_peserta_id && c.session_peserta_id === peserta.id),
    );
  };

  const handleDeleteParticipantNote = async (
    meetingId: string,
    meetingNumber: number,
    peserta: ApiSessionPeserta,
  ) => {
    if (!sessionId) return;
    const key = `${meetingId}:${peserta.nip}`;
    setDeletingKey(key);
    try {
      await deleteCatatanPertemuan(
        sessionId,
        meetingId,
        isAdmin ? peserta.nip : undefined,
      );
      setConfirmDeleteKey(null);
      onToast?.(
        `Catatan Pertemuan #${meetingNumber} untuk ${peserta.nama} dihapus.`,
      );
      await onRefreshSession?.();
    } catch (err) {
      onToast?.(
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

  // Jika sesi belum completed & pegawai yang login sudah punya kuota terpakai di bulan ini dari sesi lain yang disetujui,
  // potong sisa kuota bulanan yang tersedia untuk sesi ini.
  const remainingMonthlyJpByMonth = useMemo(() => {
    if (isCompletedSession || !myJpSummary?.month) return undefined;
    return { [myJpSummary.month]: myJpSummary.remaining_monthly_jp };
  }, [isCompletedSession, myJpSummary]);

  // Hitung kelayakan JP per pertemuan sesuai regulasi resmi:
  // 1 pertemuan = 2 JP, maks. 2 pertemuan (4 JP) per sesi & per bulan lintas seluruh sesi.
  const meetingJpEligibility = useMemo(() => {
    return calculateMeetingJpEligibility(
      meetings.map((m) => {
        const raw = pertemuanById.get(String(m.id));
        const hasAnyNote =
          (raw?.catatan_list?.length ?? 0) > 0 ||
          (m.completedCount ?? 0) > 0 ||
          m.status === "lengkap";
        const firstNoteJp = raw?.catatan_list?.[0]?.jp_collected;
        return {
          id: m.id,
          number: m.number,
          scheduled_date: raw?.scheduled_date || m.dateStr,
          status: m.status,
          isCompleted: hasAnyNote,
          jpCollected:
            typeof firstNoteJp === "number" ? firstNoteJp : m.jpCollected,
        };
      }),
      { remainingMonthlyJpByMonth },
    );
  }, [meetings, pertemuanById, remainingMonthlyJpByMonth]);

  // Kelayakan JP per peserta (setiap peserta maks. 2 pertemuan = 4 JP/sesi & 4 JP/bulan lintas sesi)
  const participantJpEligibilityByNip = useMemo(() => {
    const map = new Map<string, ReturnType<typeof calculateMeetingJpEligibility>>();
    const myNipNorm = normalizeNip(myJpSummary?.nip);
    for (const p of participants) {
      const pNorm = normalizeNip(p.nip);
      if (!pNorm) continue;
      const pRemaining =
        !isCompletedSession && myNipNorm && pNorm === myNipNorm && myJpSummary?.month
          ? { [myJpSummary.month]: myJpSummary.remaining_monthly_jp }
          : undefined;
      const elig = calculateMeetingJpEligibility(
        meetings.map((m) => {
          const raw = pertemuanById.get(String(m.id));
          const matchedNote = raw?.catatan_list?.find(
            (c) =>
              normalizeNip(c.nip) === pNorm ||
              (c.session_peserta_id && c.session_peserta_id === p.id),
          );
          return {
            id: m.id,
            number: m.number,
            scheduled_date: raw?.scheduled_date || m.dateStr,
            isCompleted: Boolean(matchedNote),
            jpCollected:
              typeof matchedNote?.jp_collected === "number"
                ? matchedNote.jp_collected
                : undefined,
          };
        }),
        { remainingMonthlyJpByMonth: pRemaining },
      );
      map.set(pNorm, elig);
    }
    return map;
  }, [participants, meetings, pertemuanById, isCompletedSession, myJpSummary]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="bg-white border border-[#e2e6eb] rounded-[12px] overflow-hidden shadow-2xs"
    >
      {/* Unified Clean Header */}
      <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h3 className="text-[14px] font-bold text-[#0f172a]">
            Pertemuan &amp; Catatan
          </h3>
          <span className="text-[11.5px] font-medium text-slate-500">
            {filledMeetings}/{totalMeetings} terisi
          </span>
          <span
            className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold"
            title="Regulasi: 1 pertemuan = 2 JP, maksimal 2 pertemuan (4 JP) per bulan per orang lintas sesi"
          >
            {meetingJpEligibility.eligibleJp} / {MAX_MONTHLY_JP_PER_PERSON} JP
          </span>
          {isSessionModerator && (
            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10.5px] font-semibold">
              Moderator
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 print:hidden">
          {meetings.length > 0 && sessionId && (
            <Link
              href={`/sesi/detail/${encodeURIComponent(sessionId)}/catatan`}
              className="h-8 px-2.5 rounded-[7px] border border-slate-200 bg-white hover:bg-slate-50 text-[#0a2540] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              title="Buka halaman detail laporan pertemuan seluruh sesi"
            >
              <FileText className="size-3.5" />
              <span>Detail Laporan Sesi</span>
            </Link>
          )}
          {meetings.length > 0 && (
            <button
              type="button"
              onClick={() => window.print()}
              className="h-8 px-2.5 rounded-[7px] text-slate-500 hover:text-[#0f172a] hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Cetak seluruh catatan pertemuan"
            >
              <Printer className="size-3.5" />
              <span className="hidden sm:inline">Cetak</span>
            </button>
          )}
          {canCreateSchedule && (
            <button
              type="button"
              onClick={onOpenAddMeeting}
              className="h-8 px-3 rounded-[7px] bg-[#0a2540] hover:bg-[#13396b] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="size-3.5" strokeWidth={2.4} />
              <span>Tambah Pertemuan</span>
            </button>
          )}
        </div>
      </div>

      {/* Peringatan Batas Kuota JP Sesi & Bulanan (Non-blocking) */}
      {meetingJpEligibility.hasMonthlyOverflow && (
        <div className="px-5 py-2.5 bg-amber-50/90 border-b border-amber-200/80 text-[11.5px] text-amber-900 flex items-start gap-2">
          <span className="font-bold shrink-0">Info Kuota JP:</span>
          <span>
            Setiap sesi maksimal <strong>4 JP (2 pertemuan × 2 JP)</strong> dan
            dalam 1 bulan maksimal <strong>2 pertemuan (4 JP)</strong> yang
            dihitung. Pertemuan ke-3 dan seterusnya tetap tercatat sebagai
            dokumentasi, namun <strong>tidak menambah JP (0 JP)</strong>. Saat
            disetujui Verifikator, sertifikat dibatasi maksimal{" "}
            <strong>4 JP per orang per bulan lintas seluruh sesi</strong>.
          </span>
        </div>
      )}

      {/* Empty State */}
      {meetings.length === 0 ? (
        <div className="px-6 py-10 text-center flex flex-col items-center justify-center gap-2">
          <div className="size-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mb-1">
            {isCompletedSession ? (
              <CheckCircle2 className="size-5 text-emerald-600" />
            ) : isPendingApproval ? (
              <Clock className="size-5 text-amber-600" />
            ) : (
              <Calendar className="size-5 text-slate-500" />
            )}
          </div>
          <h4 className="text-[13.5px] font-semibold text-slate-800">
            {isCompletedSession
              ? "Sesi Selesai Dilaksanakan"
              : isPendingApproval
                ? "Menunggu Persetujuan Verifikator"
                : "Belum Ada Pertemuan"}
          </h4>
          <p className="text-xs text-slate-500 max-w-md leading-relaxed">
            {isCompletedSession
              ? "Sesi ini telah selesai dan disetujui Verifikator."
              : isPendingApproval
                ? `Sesi telah diajukan selesai oleh ${practitionerRole} dan sedang dalam tahap penyelesaian / verifikasi.`
                : canCreateSchedule
                  ? "Buat jadwal pertemuan pertama agar peserta dapat mencatat hasil pertemuan."
                  : "Belum ada jadwal pertemuan yang dibuat untuk sesi ini."}
          </p>
          {canCreateSchedule && (
            <button
              type="button"
              onClick={onOpenAddMeeting}
              className="mt-2 h-8.5 px-3.5 rounded-[8px] bg-[#0a2540] hover:bg-[#13396b] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="size-3.5" />
              <span>Tambah Pertemuan Pertama</span>
            </button>
          )}
        </div>
      ) : (
        /* Unified Meeting + Inline Expandable Notes List */
        <div className="divide-y divide-slate-100">
          {meetings.map((meeting) => {
            const meetingIdStr = String(meeting.id);
            const rawPertemuan = pertemuanById.get(meetingIdStr);
            const isExpanded = Boolean(expandedMeetingIds[meetingIdStr]);
            const filledCount =
              rawPertemuan?.catatan_list?.length ??
              meeting.completedCount ??
              (meeting.status === "lengkap" ? 1 : 0);
            const totalParticipantsCount = Math.max(participants.length, 1);

            const statusDotClass =
              meeting.status === "lengkap"
                ? "bg-emerald-500"
                : meeting.status === "draft"
                  ? "bg-amber-400"
                  : "bg-slate-300";

            const activeNipFilter =
              selectedNipByMeeting[meetingIdStr] || "all";
            const shownParticipants =
              activeNipFilter === "all"
                ? participants
                : participants.filter(
                    (p) => normalizeNip(p.nip) === normalizeNip(activeNipFilter),
                  );

            const fillUrl = sessionId
              ? `/sesi/detail/catat?sessionId=${encodeURIComponent(sessionId)}&pertemuan=${meeting.number}&meetingId=${encodeURIComponent(meetingIdStr)}`
              : `/sesi/detail/catat?pertemuan=${meeting.number}&meetingId=${encodeURIComponent(meetingIdStr)}`;

            return (
              <div key={meetingIdStr} className="break-inside-avoid">
                {/* Meeting Summary Row */}
                <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 transition-colors">
                  <button
                    type="button"
                    onClick={() => toggleExpand(meetingIdStr)}
                    className="flex items-start gap-3 text-left min-w-0 flex-1 cursor-pointer group"
                  >
                    <div className="mt-1 flex items-center gap-1.5 shrink-0">
                      <span
                        className={`size-2 rounded-full ${statusDotClass}`}
                      />
                      <span className="text-xs font-bold text-[#0a2540] tabular-nums">
                        #{meeting.number}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-semibold text-[#0f172a] group-hover:text-blue-700 transition-colors leading-snug">
                        {meeting.title || `Pertemuan #${meeting.number}`}
                      </div>
                      <div className="text-[11.5px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {meeting.dateStr && <span>{meeting.dateStr}</span>}
                        {rawPertemuan?.location && (
                          <span>· {rawPertemuan.location}</span>
                        )}
                        <span>
                          · {filledCount}/{totalParticipantsCount} catatan
                        </span>
                        {meetingJpEligibility.eligibleMeetingIds.has(
                          meetingIdStr,
                        ) && (
                          <span className="text-emerald-700 font-semibold">
                            · +{JP_PER_MEETING} JP
                          </span>
                        )}
                        {meetingJpEligibility.overflowMeetingIds.has(
                          meetingIdStr,
                        ) && (
                          <span
                            className="text-amber-700 font-semibold"
                            title="Melebihi batas maksimal 4 JP per sesi (2 pertemuan) atau 2 pertemuan per bulan sehingga JP tidak dihitung"
                          >
                            · 0 JP (Maks. 4 JP/sesi)
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  {/* Compact Action Controls */}
                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap pl-7 sm:pl-0 print:hidden">
                    {canFillReport && !meeting.currentUserCompleted && (
                      <button
                        type="button"
                        onClick={() => router.push(fillUrl)}
                        className="h-7.5 px-2.5 rounded-[7px] bg-[#0a2540] hover:bg-[#13396b] text-white text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Plus className="size-3" strokeWidth={2.5} />
                        <span>Isi Catatan</span>
                      </button>
                    )}

                    {canFillReport && meeting.currentUserCompleted && (
                      <button
                        type="button"
                        onClick={() => router.push(fillUrl)}
                        className="h-7.5 px-2.5 rounded-[7px] text-[#0a2540] hover:bg-slate-100 text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Pencil className="size-3" />
                        <span>Edit</span>
                      </button>
                    )}

                    {isAdmin && onEditMeeting && (
                      <button
                        type="button"
                        onClick={() => onEditMeeting(meeting)}
                        className="h-7.5 px-2.5 rounded-[7px] text-slate-600 hover:bg-slate-100 text-[11.5px] font-medium cursor-pointer transition-colors"
                      >
                        Edit Jadwal
                      </button>
                    )}

                    {canCreateSchedule &&
                      meeting.status === "draft" &&
                      !meeting.currentUserCompleted && (
                        <button
                          type="button"
                          onClick={() => onDeleteDraft(meeting.id)}
                          className="h-7.5 px-2 rounded-[7px] text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                          title="Hapus draf pertemuan"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}

                    <button
                      type="button"
                      onClick={() => toggleExpand(meetingIdStr)}
                      aria-expanded={isExpanded}
                      className={`h-7.5 px-2.5 rounded-[7px] border text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        isExpanded
                          ? "bg-slate-100 border-slate-300 text-[#0a2540]"
                          : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <span>{isExpanded ? "Tutup" : "Catatan"}</span>
                      <ChevronDown
                        className={`size-3.5 transition-transform duration-200 ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Inline Expandable Complete Participant Notes */}
                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                      className="overflow-hidden border-t border-slate-100 bg-slate-50/40"
                    >
                      <div className="px-5 py-4 space-y-4">
                        {/* Participant switcher + Open Dedicated Page link */}
                        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
                          {participants.length > 1 ? (
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedNipByMeeting((prev) => ({
                                    ...prev,
                                    [meetingIdStr]: "all",
                                  }))
                                }
                                className={`px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 cursor-pointer transition-colors ${
                                  activeNipFilter === "all"
                                    ? "bg-[#0a2540] text-white"
                                    : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                                }`}
                              >
                                Semua ({participants.length})
                              </button>
                              {participants.map((p) => {
                                const active =
                                  activeNipFilter !== "all" &&
                                  normalizeNip(activeNipFilter) ===
                                    normalizeNip(p.nip);
                                const hasPNote = Boolean(
                                  getNoteFor(rawPertemuan, p),
                                );
                                return (
                                  <button
                                    key={p.id || p.nip}
                                    type="button"
                                    onClick={() =>
                                      setSelectedNipByMeeting((prev) => ({
                                        ...prev,
                                        [meetingIdStr]: p.nip,
                                      }))
                                    }
                                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 cursor-pointer transition-colors inline-flex items-center gap-1 ${
                                      active
                                        ? "bg-[#0a2540] text-white"
                                        : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                                    }`}
                                  >
                                    <span>{p.nama}</span>
                                    {hasPNote && (
                                      <span
                                        className={`size-1.5 rounded-full ${
                                          active
                                            ? "bg-emerald-300"
                                            : "bg-emerald-500"
                                        }`}
                                      />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <div />
                          )}

                          {sessionId && (
                            <Link
                              href={`/sesi/detail/${encodeURIComponent(sessionId)}/catatan?meetingId=${encodeURIComponent(meetingIdStr)}&pertemuan=${meeting.number}`}
                              className="text-[11.5px] font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 shrink-0"
                            >
                              <span>Buka Halaman Detail</span>
                              <ExternalLink className="size-3" />
                            </Link>
                          )}
                        </div>

                        {/* Distinct Per-Participant Cards for Clear Separation */}
                        <div className="space-y-4">
                          {shownParticipants.map((peserta, pIdx) => {
                            const note = getNoteFor(rawPertemuan, peserta);
                            const step1Fields = [
                              {
                                label: "Tanggal & Waktu",
                                value:
                                  rawPertemuan?.scheduled_date ||
                                  meeting.dateStr,
                              },
                              {
                                label: "Durasi",
                                value: note?.durasi_menit
                                  ? `${note.durasi_menit} menit`
                                  : undefined,
                              },
                              {
                                label: "Moda Pelaksanaan",
                                value: rawPertemuan?.meeting_type,
                              },
                              {
                                label: "Tempat / Lokasi",
                                value: rawPertemuan?.location,
                              },
                              {
                                label: "Pertemuan ke-",
                                value: `Pertemuan #${meeting.number}`,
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
                                label: `Umpan Balik (Feedback) dari ${practitionerRole}`,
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

                            const canEditP = canEditForParticipant(peserta.nip);
                            const canDeleteP = canDeleteForParticipant(
                              peserta.nip,
                            );
                            const delKey = `${meetingIdStr}:${peserta.nip}`;
                            const pesertaEditUrl = `${fillUrl}${peserta.nip ? `&targetNip=${encodeURIComponent(peserta.nip)}` : ""}`;

                            return (
                              <div
                                key={`${meetingIdStr}-${peserta.id || peserta.nip}`}
                                className="rounded-[10px] bg-white border border-slate-200/90 shadow-2xs overflow-hidden"
                              >
                                {/* Distinct Participant Header Bar */}
                                <div className="px-4 py-2.5 bg-slate-50/90 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                                    {participants.length > 1 && (
                                      <span className="px-2 py-0.5 rounded bg-[#0a2540] text-white text-[10px] font-bold">
                                        Peserta {pIdx + 1}
                                      </span>
                                    )}
                                    <span className="text-[13px] font-bold text-[#0f172a]">
                                      {peserta.nama}
                                    </span>
                                    {peserta.nip && (
                                      <span className="text-[11px] font-mono text-slate-500">
                                        {peserta.nip}
                                      </span>
                                    )}
                                    {hasNote ? (
                                      (() => {
                                        const pElig =
                                          participantJpEligibilityByNip.get(
                                            normalizeNip(peserta.nip),
                                          );
                                        const isEligibleForP = pElig
                                          ? pElig.eligibleMeetingIds.has(
                                              meetingIdStr,
                                            )
                                          : meetingJpEligibility.eligibleMeetingIds.has(
                                              meetingIdStr,
                                            );
                                        return isEligibleForP ? (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10.5px] font-semibold text-emerald-700">
                                            <CheckCircle2 className="size-3" />
                                            <span>+{JP_PER_MEETING} JP</span>
                                          </span>
                                        ) : (
                                          <span
                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10.5px] font-semibold text-amber-800"
                                            title="Melebihi batas maksimal 4 JP per sesi (2 pertemuan) atau 2 pertemuan per bulan"
                                          >
                                            <span>0 JP (Maks. 4 JP/sesi)</span>
                                          </span>
                                        );
                                      })()
                                    ) : (
                                      <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10.5px] text-amber-700 font-medium">
                                        Belum diisi
                                      </span>
                                    )}
                                    {note?.updated_at && (
                                      <span className="text-[11px] text-slate-400 hidden sm:inline">
                                        · {formatDateTime(note.updated_at)}
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-1 print:hidden">
                                    {canEditP && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          router.push(pesertaEditUrl)
                                        }
                                        className="h-7 px-2.5 rounded-[6px] bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-[#0a2540] inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <Pencil className="size-3" />
                                        <span>
                                          {hasNote ? "Edit" : "Isi Catatan"}
                                        </span>
                                      </button>
                                    )}
                                    {hasNote &&
                                      canDeleteP &&
                                      (confirmDeleteKey === delKey ? (
                                        <span className="h-7 px-2 rounded bg-rose-50 border border-rose-200 text-rose-700 text-[11px] inline-flex items-center gap-1.5">
                                          <span>Hapus?</span>
                                          <button
                                            type="button"
                                            disabled={deletingKey === delKey}
                                            onClick={() =>
                                              handleDeleteParticipantNote(
                                                meetingIdStr,
                                                meeting.number,
                                                peserta,
                                              )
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
                                            setConfirmDeleteKey(delKey)
                                          }
                                          className="h-7 px-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                          title="Hapus catatan"
                                        >
                                          <Trash2 className="size-3" />
                                        </button>
                                      ))}
                                  </div>
                                </div>

                                <div className="p-4">
                                {!hasNote ? (
                                  <p className="text-xs text-slate-400 italic">
                                    Belum ada catatan pelaksanaan.
                                  </p>
                                ) : (
                                  <div className="space-y-4">
                                    {/* Bagian 1: Data & Tujuan Pertemuan */}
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

                                    {/* Bagian 2: Pembahasan & Umpan Balik */}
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

                                    {/* Bagian 3: Tindak Lanjut & Lampiran */}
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

                                        {/* Dokumen Action Learning */}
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
                                                    <span className="max-w-[240px] truncate">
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
                                                    <span className="max-w-[240px] truncate">
                                                      {f.name}
                                                    </span>
                                                  </span>
                                                );
                                              })}
                                            </div>
                                          </div>
                                        )}

                                        {/* Bukti Dokumentasi Foto & Video */}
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
                                                      className="w-52 rounded-[8px] overflow-hidden border border-slate-200 bg-white"
                                                    >
                                                      <video
                                                        src={href}
                                                        controls
                                                        className="w-full h-28 object-cover bg-black"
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
                                                      className="group block w-32 rounded-[8px] overflow-hidden border border-slate-200 bg-white hover:border-blue-300 transition-colors"
                                                    >
                                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                                      <img
                                                        src={href}
                                                        alt={f.name}
                                                        className="w-full h-20 object-cover group-hover:scale-105 transition-transform duration-200"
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
                                                    <span className="max-w-[240px] truncate">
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
                                      <p className="text-xs text-slate-600 bg-white border border-slate-200/80 rounded-md px-3 py-2">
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
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}

      {/* Ringkasan Hasil Sesi (QC Row 18: selalu tampil untuk Verifikator & peserta saat sudah diisi) */}
      {(participants.some(
        (p) =>
          p.hasil_coaching || p.hasil_tindak_lanjut || p.hasil_dampak_kinerja,
      ) ||
        Boolean(
          session?.hasil_coaching ||
            session?.hasil_tindak_lanjut ||
            session?.hasil_dampak_kinerja,
        )) && (
        <div className="border-t border-slate-100 px-5 py-4 bg-emerald-50/35 space-y-3 break-inside-avoid">
          <h4 className="text-[11.5px] font-bold uppercase tracking-wider text-emerald-700">
            Hasil {sessionTypeLabel}
          </h4>
          {participants.some(
            (p) =>
              p.hasil_coaching ||
              p.hasil_tindak_lanjut ||
              p.hasil_dampak_kinerja,
          ) ? (
            <div className="space-y-3">
              {participants
                .filter(
                  (p) =>
                    p.hasil_coaching ||
                    p.hasil_tindak_lanjut ||
                    p.hasil_dampak_kinerja,
                )
                .map((p) => (
                  <div
                    key={`hasil-${p.id || p.nip}`}
                    className="pl-3.5 border-l-2 border-emerald-400 space-y-1.5"
                  >
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-[#0f172a]">
                        {p.nama}
                      </span>
                      {p.hasil_submitted_at && (
                        <span className="text-[11px] text-slate-400">
                          · {formatDateTime(p.hasil_submitted_at)}
                        </span>
                      )}
                    </div>
                    <dl className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-2">
                      {p.hasil_coaching && (
                        <div>
                          <dt className="text-[11px] text-slate-400">
                            Hasil {sessionTypeLabel}
                          </dt>
                          <dd className="text-[12.5px] text-slate-700 whitespace-pre-wrap leading-relaxed mt-0.5">
                            {p.hasil_coaching}
                          </dd>
                        </div>
                      )}
                      {p.hasil_tindak_lanjut && (
                        <div>
                          <dt className="text-[11px] text-slate-400">
                            Tindak Lanjut
                          </dt>
                          <dd className="text-[12.5px] text-slate-700 whitespace-pre-wrap leading-relaxed mt-0.5">
                            {p.hasil_tindak_lanjut}
                          </dd>
                        </div>
                      )}
                      {p.hasil_dampak_kinerja && (
                        <div>
                          <dt className="text-[11px] text-slate-400">
                            Dampak Kinerja
                          </dt>
                          <dd className="text-[12.5px] text-slate-700 whitespace-pre-wrap leading-relaxed mt-0.5">
                            {p.hasil_dampak_kinerja}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>
                ))}
            </div>
          ) : (
            <div className="pl-3.5 border-l-2 border-emerald-400 space-y-1.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-[#0f172a]">
                  {session?.hasil_submitted_by || "Ringkasan Sesi"}
                </span>
                {session?.hasil_submitted_at && (
                  <span className="text-[11px] text-slate-400">
                    · {formatDateTime(session.hasil_submitted_at)}
                  </span>
                )}
              </div>
              <dl className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-2">
                {session?.hasil_coaching && (
                  <div>
                    <dt className="text-[11px] text-slate-400">
                      Hasil {sessionTypeLabel}
                    </dt>
                    <dd className="text-[12.5px] text-slate-700 whitespace-pre-wrap leading-relaxed mt-0.5">
                      {session.hasil_coaching}
                    </dd>
                  </div>
                )}
                {session?.hasil_tindak_lanjut && (
                  <div>
                    <dt className="text-[11px] text-slate-400">Tindak Lanjut</dt>
                    <dd className="text-[12.5px] text-slate-700 whitespace-pre-wrap leading-relaxed mt-0.5">
                      {session.hasil_tindak_lanjut}
                    </dd>
                  </div>
                )}
                {session?.hasil_dampak_kinerja && (
                  <div>
                    <dt className="text-[11px] text-slate-400">Dampak Kinerja</dt>
                    <dd className="text-[12.5px] text-slate-700 whitespace-pre-wrap leading-relaxed mt-0.5">
                      {session.hasil_dampak_kinerja}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          )}
        </div>
      )}
    </motion.section>
  );
}
