// Adapter: memetakan ApiSession (backend JSON) → SessionItem (format frontend)

import type { ApiSession, ApiMeeting } from "./sessions";
import type { SessionItem, Meeting } from "@/lib/sessionData";
import {
  calculateMeetingJpEligibility,
  MAX_MONTHLY_JP_PER_PERSON,
} from "@/lib/jpCalculations";

// ─── Status Mapping ────────────────────────────────────────────────────────

const STATUS_MAP: Record<string, SessionItem["status"]> = {
  awaiting_practitioner: "menunggu_konfirmasi",
  awaiting_participant_result: "menunggu_konfirmasi",
  declined: "ditolak",
  pending: "menunggu_konfirmasi",
  rejected: "dikembalikan",
  confirmed: "berlangsung",
  completed: "selesai",
  cancelled: "selesai",
};

const STATUS_LABEL_MAP: Record<string, string> = {
  awaiting_practitioner: "Menunggu Verifikasi Pendamping",
  awaiting_participant_result: "Menunggu Hasil Coaching Peserta",
  declined: "Ditolak Pendamping",
  pending: "Menunggu Verifikasi Verifikator",
  rejected: "Perlu Revisi",
  confirmed: "Berlangsung",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

function getPractitionerRoleName(type: string): string {
  if (type === "mentoring") return "Mentor";
  if (type === "counseling" || type === "konseling") return "Consultant";
  return "Coach";
}

function getSection(status: string): SessionItem["section"] {
  if (
    status === "awaiting_practitioner" ||
    status === "awaiting_participant_result" ||
    status === "pending" ||
    status === "rejected"
  ) {
    return "perlu_tindakan";
  }
  if (status === "confirmed") return "berlangsung";
  return "selesai";
}

function getCategory(type: string): SessionItem["category"] {
  if (type === "mentoring") return "Mentoring";
  if (type === "counseling" || type === "konseling") return "Counseling";
  return "Coaching";
}

function getMentorLabel(type: string): string {
  if (type === "mentoring") return "Mentor:";
  if (type === "counseling" || type === "konseling") return "Consultant:";
  return "Coach:";
}

function getInitials(name?: string): string {
  if (!name) return "?";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

function formatRelativeDate(isoString?: string): string {
  if (!isoString) return "-";
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return "Hari ini";
  if (diffDays === 1) return "Kemarin";
  if (diffDays < 7) return `${diffDays} hari lalu`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} minggu lalu`;

  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getTimeInfo(
  session: ApiSession
): { label: string; value: string } {
  const status = session.status;
  if (status === "awaiting_practitioner" || status === "pending") {
    return { label: "Dibuat:", value: formatRelativeDate(session.created_at) };
  }
  if (status === "declined") {
    return {
      label: "Ditolak:",
      value: formatRelativeDate(
        session.practitioner_decided_at || session.updated_at
      ),
    };
  }
  if (status === "rejected") {
    return { label: "Dikembalikan:", value: formatRelativeDate(session.updated_at) };
  }
  if (status === "confirmed") {
    if (session.scheduled_at) {
      const d = new Date(session.scheduled_at);
      return {
        label: "Berikutnya:",
        value: d.toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
      };
    }
    return { label: "Dibuat:", value: formatRelativeDate(session.created_at) };
  }
  if (status === "completed") {
    return { label: "Selesai:", value: formatRelativeDate(session.updated_at) };
  }
  return { label: "Dibuat:", value: formatRelativeDate(session.created_at) };
}

// ─── Main Adapter ─────────────────────────────────────────────────────────

export function mapApiSessionToSessionItem(s: ApiSession): SessionItem {
  const practitionerName = s.practitioner?.full_name;
  const practitionerRole = getPractitionerRoleName(s.type);
  const primaryPeserta =
    s.peserta_list?.find((p) => p.role_in_session === "utama") ||
    s.peserta_list?.[0];
  const pesertaName =
    primaryPeserta?.nama?.trim() || s.client?.full_name?.trim() || undefined;
  const pesertaNip =
    primaryPeserta?.nip?.trim() || s.client?.nip?.trim() || undefined;
  const timeInfo = getTimeInfo(s);
  const frontendStatus = STATUS_MAP[s.status] ?? "menunggu_konfirmasi";

  const statusLabel =
    s.status === "awaiting_practitioner"
      ? `Menunggu Verifikasi ${practitionerRole}`
      : s.status === "awaiting_participant_result"
        ? `Menunggu Hasil ${getCategory(s.type)} Peserta`
        : s.status === "declined"
          ? `Ditolak ${practitionerRole}`
          : s.status === "pending"
            ? "Menunggu Verifikasi Verifikator"
            : (STATUS_LABEL_MAP[s.status] ?? s.status);

  const defaultAlertType: "amber" | "red" | "blue" | undefined =
    s.status === "awaiting_practitioner" ||
    s.status === "awaiting_participant_result"
      ? "amber"
      : s.status === "pending"
        ? "blue"
        : s.status === "declined" || s.status === "rejected"
          ? "red"
          : undefined;

  const verifikatorLabel = s.atasan_nama?.trim()
    ? `Verifikator (${s.atasan_nama.trim()})`
    : "Verifikator";

  const defaultAlertText =
    s.status === "awaiting_practitioner"
      ? `Menunggu verifikasi kesediaan ${practitionerRole} (${practitionerName || practitionerRole}) — diterima atau ditolak dengan catatan — sebelum sesi dapat berlangsung.`
      : s.status === "awaiting_participant_result"
        ? `Sesi telah selesai dilaksanakan. Peserta wajib mengisi Hasil ${getCategory(s.type)} sebelum diteruskan ke ${verifikatorLabel} untuk verifikasi dan penerbitan sertifikat.`
        : s.status === "declined"
          ? s.practitioner_note ||
            `Pengajuan sesi ditolak oleh ${practitionerRole}.`
          : s.status === "pending"
            ? `Sesi telah selesai dilaksanakan dan diajukan ke ${verifikatorLabel}. Menunggu verifikasi Verifikator untuk penerbitan sertifikat.`
            : undefined;

  const defaultAlertAuthor =
    s.status === "awaiting_practitioner"
      ? `Verifikasi ${practitionerRole}`
      : s.status === "awaiting_participant_result"
        ? "Hasil Peserta"
        : s.status === "pending"
          ? "Verifikasi Sertifikat"
          : s.status === "declined"
            ? s.practitioner_decided_by || practitionerName || practitionerRole
            : undefined;

  // Hitung JP sesi sesuai regulasi: 1 pertemuan = 2 JP, maks. 2 pertemuan/bulan = maks. 4 JP
  const meetingSource =
    s.pertemuan_list && s.pertemuan_list.length > 0
      ? s.pertemuan_list.map((p) => ({
          id: p.id,
          meeting_number: p.meeting_number,
          scheduled_date: p.scheduled_date,
          status: p.status,
          isCompleted:
            p.status === "completed" ||
            p.status === "lengkap" ||
            (p.catatan_list?.length ?? 0) > 0,
        }))
      : (s.meetings || []).map((m) => ({
          id: m.id,
          meeting_number: m.meeting_number,
          scheduled_date: m.scheduled_date,
          status: m.status,
        }));

  const meetingEligibility =
    meetingSource.length > 0
      ? calculateMeetingJpEligibility(meetingSource)
      : null;

  const computedCurrentJp =
    meetingEligibility && meetingEligibility.totalCompletedMeetings > 0
      ? meetingEligibility.eligibleJp
      : Math.min(MAX_MONTHLY_JP_PER_PERSON, Math.max(0, s.current_jp ?? 0));

  const participantNips = Array.from(
    new Set(
      [
        ...(s.peserta_list || []).map((p) => p.nip?.trim()).filter(Boolean),
        s.client?.nip?.trim(),
      ].filter((v): v is string => Boolean(v)),
    ),
  );

  return {
    id: s.id,
    category: getCategory(s.type),
    status: frontendStatus,
    statusLabel,
    title: s.title || s.topic || `Sesi ${s.type}`,
    mentorOrCoachLabel: getMentorLabel(s.type),
    mentorOrCoachName: practitionerName || "Belum ditentukan",
    mentorInitials: getInitials(practitionerName),
    timeLabel: timeInfo.label,
    timeValue: timeInfo.value,
    token: s.token,
    currentJp: computedCurrentJp,
    targetJp: MAX_MONTHLY_JP_PER_PERSON,
    alertType: (s.alert_type as "amber" | "red" | "blue") || defaultAlertType,
    alertText: s.alert_text || defaultAlertText,
    alertAuthor: s.alert_author || defaultAlertAuthor,
    section: getSection(s.status),
    progressNote: s.progress_note ?? undefined,
    sessionFormat: (s.session_format as "1-on-1" | "1-on-group") || "1-on-1",
    pesertaCount: s.peserta_list?.length || (s.session_format === "1-on-group" ? 2 : 1),
    pesertaName,
    pesertaNip,
    participantNips,
    rawStatus: s.status,
    practitionerId: s.practitioner_id || s.practitioner?.id,
    practitionerNip: s.practitioner?.nip?.trim() || undefined,
    atasanNip: s.atasan_nip?.trim() || s.client?.atasan_langsung_nip?.trim() || undefined,
    atasanName: s.atasan_nama?.trim() || s.client?.atasan_langsung_nama?.trim() || undefined,
    practitionerDecision: s.practitioner_decision,
    practitionerNote: s.practitioner_note,
    practitionerDecidedBy: s.practitioner_decided_by,
    createdAt: s.created_at,
    updatedAt: s.updated_at,
    scheduledAt: s.scheduled_at,
  };
}

// ─── Meeting Adapter ──────────────────────────────────────────────────────

const MEETING_TYPE_MAP: Record<string, "Luring" | "Daring" | "Hybrid"> = {
  offline: "Luring",
  online: "Daring",
  hybrid: "Hybrid",
};

export function mapApiMeetingToMeeting(m: ApiMeeting): Meeting {
  const isCompleted = m.status === "completed";
  const isDraft = m.status === "draft";

  let dateStr = "Belum dijadwalkan";
  if (m.scheduled_date) {
    const d = new Date(m.scheduled_date);
    const dateFormatted = d.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    const typeLabel =
      MEETING_TYPE_MAP[m.meeting_type ?? ""] || m.meeting_type || "Luring";
    dateStr = `${dateFormatted} · ${typeLabel}`;
  }

  return {
    id: m.id,
    number: m.meeting_number,
    title: m.title || `Pertemuan #${m.meeting_number}`,
    dateStr,
    status: isCompleted ? "lengkap" : isDraft ? "draft" : "pending",
    statusLabel: isCompleted
      ? "Lengkap"
      : isDraft
      ? "Draft — belum lengkap"
      : "Belum diisi",
    jpCollected: m.jp_collected,
    location: m.location,
    type: MEETING_TYPE_MAP[m.meeting_type ?? ""],
    topicSummary: m.summary,
    lastEdited: isDraft
      ? `Terakhir diubah ${formatRelativeDate(m.updated_at)}`
      : undefined,
  };
}
