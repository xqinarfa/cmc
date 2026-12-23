export const JP_PER_MEETING = 2;
export const MAX_MEETINGS_PER_MONTH = 2;
export const MAX_MEETINGS_PER_SESSION = 2;
export const MAX_SESSION_JP = JP_PER_MEETING * MAX_MEETINGS_PER_SESSION; // 4 JP per sesi
export const MAX_MONTHLY_JP_PER_PERSON = JP_PER_MEETING * MAX_MEETINGS_PER_MONTH; // 4 JP per orang per bulan lintas sesi

export interface JpProgressSummary {
  totalJp: number;
  monthlyJp: number;
  monthlyMaxJp: number;
  currentMonthKey: string;
  currentMonthLabel: string;
  targetJp: number;
  percentage: number;
  coachingJp: number;
  coachingTarget: number;
  mentoringJp: number;
  mentoringTarget: number;
  counselingJp: number;
  sisaJp: number;
  coachingWidth: number;
  mentoringWidth: number;
  counselingWidth: number;
  countPerluTindakan: number;
  countBerlangsung: number;
  countSelesai: number;
  countKonfirmasi: number;
  countRevisi: number;
  perluTindakanSubtitle: string;
  berlangsungSubtitle: string;
}

export interface MeetingJpEligibility {
  eligibleJp: number;
  eligibleMeetingsCount: number;
  totalCompletedMeetings: number;
  eligibleMeetingIds: Set<string>;
  overflowMeetingIds: Set<string>;
  hasMonthlyOverflow: boolean;
  monthlyBreakdown: Record<
    string,
    {
      totalMeetings: number;
      eligibleMeetings: number;
      overflowMeetings: number;
      jp: number;
    }
  >;
}

const ID_MONTH_MAP: Record<string, string> = {
  jan: "01",
  januari: "01",
  feb: "02",
  februari: "02",
  mar: "03",
  maret: "03",
  apr: "04",
  april: "04",
  mei: "05",
  may: "05",
  jun: "06",
  juni: "06",
  jul: "07",
  juli: "07",
  agu: "08",
  ags: "08",
  agustus: "08",
  aug: "08",
  sep: "09",
  sept: "09",
  september: "09",
  okt: "10",
  oktober: "10",
  oct: "10",
  nov: "11",
  november: "11",
  des: "12",
  desember: "12",
  dec: "12",
};

export function extractMonthKey(dateLike?: string | null): string {
  const raw = (dateLike || "").trim();
  if (raw) {
    // YYYY-MM or YYYY/MM
    const isoMatch = raw.match(/^(\d{4})[-/](\d{2})/);
    if (isoMatch) {
      return `${isoMatch[1]}-${isoMatch[2]}`;
    }
    // DD-MM-YYYY or DD/MM/YYYY
    const dmyMatch = raw.match(/^(\d{2})[-/](\d{2})[-/](\d{4})/);
    if (dmyMatch) {
      return `${dmyMatch[3]}-${dmyMatch[2]}`;
    }
    // Indonesian or English month name e.g. "20 Des 2024", "15 Januari 2025"
    const textMatch = raw
      .toLowerCase()
      .match(/\b(\d{1,2})\s+([a-z]{3,9})\s+(\d{4})\b/);
    if (textMatch) {
      const m = ID_MONTH_MAP[textMatch[2]];
      if (m) {
        return `${textMatch[3]}-${m}`;
      }
    }
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, "0");
      return `${y}-${m}`;
    }
  }
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

/**
 * Menghitung kelayakan JP pertemuan pada sebuah sesi sesuai regulasi resmi:
 * - 1 pertemuan = 2 JP
 * - Dalam 1 bulan maksimal 2 pertemuan yang dihitung JP-nya (maks. 4 JP/bulan)
 * - Pertemuan ke-3 dst tetap diperbolehkan, namun JP tidak dihitung (0 JP)
 * - Perolehan JP per sesi yang disetujui Verifikator dibatasi maks. 4 JP/bulan
 */
export interface MeetingJpEligibilityOptions {
  /** Sisa kuota JP bulanan pegawai per bulan YYYY-MM dari sesi lain (mis. 0 jika sudah dapat 4 JP di sesi lain) */
  remainingMonthlyJpByMonth?: Record<string, number>;
}

export function calculateMeetingJpEligibility(
  meetings: Array<{
    id: string | number;
    number?: number;
    meeting_number?: number;
    dateStr?: string;
    scheduled_date?: string;
    status?: string;
    isCompleted?: boolean;
    jpCollected?: number;
  }> = [],
  options?: MeetingJpEligibilityOptions,
): MeetingJpEligibility {
  const sorted = [...meetings].sort(
    (a, b) =>
      Number(a.number ?? a.meeting_number ?? 0) -
      Number(b.number ?? b.meeting_number ?? 0),
  );

  const monthlyBreakdown: MeetingJpEligibility["monthlyBreakdown"] = {};
  const eligibleMeetingIds = new Set<string>();
  const overflowMeetingIds = new Set<string>();
  let totalCompletedMeetings = 0;
  let eligibleMeetingsCount = 0;
  let totalScheduledInSession = 0;

  for (const m of sorted) {
    const stat = (m.status || "").toLowerCase();
    const isDone =
      m.isCompleted !== undefined
        ? m.isCompleted
        : stat === "lengkap" || stat === "completed" || stat === "verified";

    const ym = extractMonthKey(m.scheduled_date || m.dateStr);
    if (!monthlyBreakdown[ym]) {
      monthlyBreakdown[ym] = {
        totalMeetings: 0,
        eligibleMeetings: 0,
        overflowMeetings: 0,
        jp: 0,
      };
    }

    const monthCapJp =
      options?.remainingMonthlyJpByMonth &&
      typeof options.remainingMonthlyJpByMonth[ym] === "number"
        ? Math.min(
            MAX_MONTHLY_JP_PER_PERSON,
            Math.max(0, options.remainingMonthlyJpByMonth[ym]),
          )
        : MAX_MONTHLY_JP_PER_PERSON;
    const maxEligibleMeetingsForMonth = Math.floor(monthCapJp / JP_PER_MEETING);

    const idKey = String(m.id);
    totalScheduledInSession += 1;

    if (!isDone) {
      // Tetap hitung posisi jadwal sesi & bulanan untuk penandaan overflow
      monthlyBreakdown[ym].totalMeetings += 1;
      if (
        monthlyBreakdown[ym].totalMeetings > maxEligibleMeetingsForMonth ||
        totalScheduledInSession > MAX_MEETINGS_PER_SESSION
      ) {
        monthlyBreakdown[ym].overflowMeetings += 1;
        overflowMeetingIds.add(idKey);
      }
      continue;
    }

    totalCompletedMeetings += 1;
    monthlyBreakdown[ym].totalMeetings += 1;

    // Jika Backend sudah secara eksplisit menetapkan jp_collected = 0 (mis. kuota bulanan lintas sesi sudah penuh),
    // hormati 0 JP tersebut.
    if (m.jpCollected === 0) {
      monthlyBreakdown[ym].overflowMeetings += 1;
      overflowMeetingIds.add(idKey);
      continue;
    }

    // Aturan Resmi:
    // 1. 1 sesi maksimal 4 JP (maks. 2 pertemuan × 2 JP)
    // 2. Dalam 1 bulan maksimal 4 JP per orang lintas seluruh sesi (dipotong sisa kuota bulanan)
    if (
      eligibleMeetingsCount < MAX_MEETINGS_PER_SESSION &&
      monthlyBreakdown[ym].eligibleMeetings < maxEligibleMeetingsForMonth
    ) {
      monthlyBreakdown[ym].eligibleMeetings += 1;
      monthlyBreakdown[ym].jp += JP_PER_MEETING;
      eligibleMeetingsCount += 1;
      eligibleMeetingIds.add(idKey);
    } else {
      monthlyBreakdown[ym].overflowMeetings += 1;
      overflowMeetingIds.add(idKey);
    }
  }

  const rawEligibleJp = eligibleMeetingsCount * JP_PER_MEETING;
  const eligibleJp = Math.min(MAX_SESSION_JP, rawEligibleJp);
  const hasMonthlyOverflow = overflowMeetingIds.size > 0;

  return {
    eligibleJp,
    eligibleMeetingsCount,
    totalCompletedMeetings,
    eligibleMeetingIds,
    overflowMeetingIds,
    hasMonthlyOverflow,
    monthlyBreakdown,
  };
}

export function calculateJpSummary(
  sessions: Array<{
    category?: string;
    type?: string;
    status?: string;
    rawStatus?: string;
    section?: string;
    currentJp?: number;
    current_jp?: number;
    targetJp?: number;
    target_jp?: number;
    scheduled_at?: string;
    scheduledAt?: string;
    updated_at?: string;
    updatedAt?: string;
    created_at?: string;
    createdAt?: string;
    date?: string;
    timeValue?: string;
    pesertaNip?: string;
    participantNips?: string[];
    practitionerNip?: string;
    peserta_list?: Array<{ nip?: string }>;
    practitioner?: { nip?: string };
    client?: { nip?: string };
    pertemuan_list?: Array<{
      id: string;
      meeting_number?: number;
      scheduled_date?: string;
      status?: string;
      catatan_list?: Array<{ nip?: string }>;
    }>;
    meetings?: Array<{
      id: string;
      meeting_number?: number;
      scheduled_date?: string;
      status?: string;
    }>;
  }> = [],
  customTargetJp = 20,
  currentUserNip?: string,
): JpProgressSummary {
  const targetJp = customTargetJp;
  const cleanUserNip = (currentUserNip || "")
    .trim()
    .replace(/\s+/g, "")
    .toLowerCase();

  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const currentMonthLabel = now.toLocaleDateString("id-ID", {
    month: "short",
    year: "numeric",
  });

  let coachingJp = 0;
  let mentoringJp = 0;
  let counselingJp = 0;
  let countKonfirmasi = 0;
  let countRevisi = 0;
  let countBerlangsung = 0;
  let countSelesai = 0;
  let countPerluTindakan = 0;

  // Aturan Resmi: 1 pertemuan = 2 JP, maks. 2 pertemuan/sesi (4 JP/sesi) & maks. 4 JP per orang per bulan
  // lintas seluruh sesi yang disetujui Verifikator (berlaku untuk Peserta maupun Coach/Mentor/Consultant).
  const monthlyUsedJp = new Map<string, number>();

  for (const s of sessions) {
    const rawType = (s.category || s.type || "").toLowerCase();

    // Hitung JP sesi yang akurat (utamakan pertemuan selesai jika tersedia, lalu current_jp, maks. 4 JP/sesi)
    let sessionEligibleJp = Math.min(
      MAX_SESSION_JP,
      Math.max(0, Number(s.currentJp ?? s.current_jp ?? 0)),
    );
    if (s.pertemuan_list && s.pertemuan_list.length > 0) {
      const elig = calculateMeetingJpEligibility(
        s.pertemuan_list.map((p) => ({
          id: p.id,
          meeting_number: p.meeting_number,
          scheduled_date: p.scheduled_date,
          status: p.status,
          isCompleted:
            p.status === "completed" ||
            p.status === "lengkap" ||
            (p.catatan_list?.length ?? 0) > 0,
        })),
      );
      if (elig.totalCompletedMeetings > 0) {
        sessionEligibleJp = elig.eligibleJp;
      }
    } else if (s.meetings && s.meetings.length > 0) {
      const elig = calculateMeetingJpEligibility(s.meetings);
      if (elig.totalCompletedMeetings > 0) {
        sessionEligibleJp = elig.eligibleJp;
      }
    }
    const rawJp = sessionEligibleJp;

    const sec = s.section;
    const stat = (s.rawStatus || s.status || "").toLowerCase();

    const isApprovedCompleted =
      stat === "completed" ||
      stat === "selesai" ||
      (sec === "selesai" && stat !== "cancelled" && stat !== "dibatalkan");

    // Jika currentUserNip diberikan, hanya hitung JP dari sesi dimana user adalah Peserta atau Coach/Mentor/Consultant
    let isEligibleRecipient = true;
    if (cleanUserNip) {
      const pNips = [
        ...(s.participantNips || []),
        ...(s.peserta_list || []).map((p) => p.nip || ""),
        ...(s.pesertaNip ? [s.pesertaNip] : []),
        ...(s.client?.nip ? [s.client.nip] : []),
        ...(s.practitionerNip ? [s.practitionerNip] : []),
        ...(s.practitioner?.nip ? [s.practitioner.nip] : []),
      ]
        .map((n) => n.trim().replace(/\s+/g, "").toLowerCase())
        .filter(Boolean);
      if (pNips.length > 0 && !pNips.includes(cleanUserNip)) {
        isEligibleRecipient = false;
      }
    }

    // Hanya JP dari sesi yang disetujui Verifikator yang dihitung,
    // dengan batas maksimal 4 JP per orang per bulan lintas semua sesi.
    let recognizedJp = 0;
    if (isApprovedCompleted && isEligibleRecipient && rawJp > 0) {
      const monthKey = extractMonthKey(
        s.updatedAt ||
          s.updated_at ||
          s.scheduledAt ||
          s.scheduled_at ||
          s.createdAt ||
          s.created_at ||
          s.date ||
          s.timeValue,
      );
      const usedInMonth = monthlyUsedJp.get(monthKey) ?? 0;
      const remainingInMonth = Math.max(
        0,
        MAX_MONTHLY_JP_PER_PERSON - usedInMonth,
      );
      recognizedJp = Math.min(rawJp, remainingInMonth);
      monthlyUsedJp.set(monthKey, usedInMonth + recognizedJp);
    }

    if (rawType.includes("coach")) {
      coachingJp += recognizedJp;
    } else if (rawType.includes("mentor")) {
      mentoringJp += recognizedJp;
    } else if (rawType.includes("counsel") || rawType.includes("konsel")) {
      counselingJp += recognizedJp;
    }

    if (
      sec === "perlu_tindakan" ||
      stat === "pending" ||
      stat === "awaiting_practitioner" ||
      stat === "awaiting_participant_result" ||
      stat === "menunggu_konfirmasi" ||
      stat === "rejected" ||
      stat === "dikembalikan"
    ) {
      countPerluTindakan++;
      if (stat === "rejected" || stat === "dikembalikan") {
        countRevisi++;
      } else {
        countKonfirmasi++;
      }
    } else if (
      sec === "berlangsung" ||
      stat === "confirmed" ||
      stat === "active" ||
      stat === "berlangsung"
    ) {
      countBerlangsung++;
    } else if (sec === "selesai" || stat === "completed" || stat === "selesai") {
      countSelesai++;
    }
  }

  const totalJp = coachingJp + mentoringJp + counselingJp;
  const monthlyJp = Math.min(
    MAX_MONTHLY_JP_PER_PERSON,
    monthlyUsedJp.get(currentMonthKey) ?? 0,
  );
  const sisaJp = Math.max(0, targetJp - totalJp);
  const percentage = Math.min(100, Math.round((totalJp / targetJp) * 100));

  // Visual widths for the dual/triple segment progress bar (max 100% combined)
  const coachingWidth = Math.min(100, (coachingJp / targetJp) * 100);
  const mentoringWidth = Math.min(
    Math.max(0, 100 - coachingWidth),
    (mentoringJp / targetJp) * 100,
  );
  const counselingWidth = Math.min(
    Math.max(0, 100 - coachingWidth - mentoringWidth),
    (counselingJp / targetJp) * 100,
  );

  // Dynamic subtitles
  let perluTindakanSubtitle = "Semua sesi terkonfirmasi";
  if (countKonfirmasi > 0 && countRevisi > 0) {
    perluTindakanSubtitle = `${countKonfirmasi} konfirmasi · ${countRevisi} revisi`;
  } else if (countKonfirmasi > 0) {
    perluTindakanSubtitle = `${countKonfirmasi} menunggu konfirmasi`;
  } else if (countRevisi > 0) {
    perluTindakanSubtitle = `${countRevisi} perlu perbaikan`;
  } else if (countPerluTindakan > 0) {
    perluTindakanSubtitle = `${countPerluTindakan} perlu tindakan`;
  }

  let berlangsungSubtitle = "Belum ada sesi berjalan";
  if (countBerlangsung > 0) {
    berlangsungSubtitle = `${countBerlangsung} sesi aktif berjalan`;
  }

  return {
    totalJp,
    monthlyJp,
    monthlyMaxJp: MAX_MONTHLY_JP_PER_PERSON,
    currentMonthKey,
    currentMonthLabel,
    targetJp,
    percentage,
    coachingJp,
    coachingTarget: 10,
    mentoringJp,
    mentoringTarget: 10,
    counselingJp,
    sisaJp,
    coachingWidth,
    mentoringWidth,
    counselingWidth,
    countPerluTindakan,
    countBerlangsung,
    countSelesai,
    countKonfirmasi,
    countRevisi,
    perluTindakanSubtitle,
    berlangsungSubtitle,
  };
}
