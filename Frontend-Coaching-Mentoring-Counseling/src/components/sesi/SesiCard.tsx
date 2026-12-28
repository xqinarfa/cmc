"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { SessionItem } from "@/lib/sessionData";

interface SesiCardProps {
  session: SessionItem;
  index: number;
  copiedTokenId?: string | null;
  sendingNotifId?: string | null;
  canVerifyAsPractitioner?: boolean;
  currentUserNip?: string;
  currentUserId?: string;
  onCopyToken?: (sessionId: string, token: string) => void;
  onResendNotif?: (sessionId: string, title: string) => void;
  onAcceptSession?: (session: SessionItem) => void;
  onDeclineSession?: (session: SessionItem) => void;
  onOpenFixModal?: (session: SessionItem) => void;
  onOpenCertModal?: (session: SessionItem) => void;
}

export default function SesiCard({
  session,
  index,
  sendingNotifId,
  canVerifyAsPractitioner = false,
  currentUserNip,
  currentUserId,
  onResendNotif,
  onAcceptSession,
  onDeclineSession,
  onOpenFixModal,
  onOpenCertModal,
}: SesiCardProps) {
  const isMentoring = session.category === "Mentoring";
  const isCounseling = session.category === "Counseling";
  const isAwaitingPractitioner = session.rawStatus === "awaiting_practitioner";
  const isPendingVerifikator = session.rawStatus === "pending";
  const showPractitionerVerifyActions =
    isAwaitingPractitioner &&
    canVerifyAsPractitioner &&
    Boolean(onAcceptSession || onDeclineSession);

  // Deteksi peran pengguna yang login pada sesi ini: Coachee/Peserta, Coach/Mentor/Consultant, atau Verifikator
  const norm = (v?: string) => (v ? v.trim().replace(/\s+/g, "").toLowerCase() : "");
  let effectiveNip = norm(currentUserNip);
  let effectiveId = currentUserId || "";
  if (!effectiveNip && typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem("user") || localStorage.getItem("cmc_user");
      if (raw) {
        const parsed = JSON.parse(raw);
        effectiveNip = norm(parsed?.nip);
        if (!effectiveId && parsed?.id) effectiveId = String(parsed.id);
      }
    } catch {}
  }

  const isViewerPractitioner = Boolean(
    (effectiveId && session.practitionerId && effectiveId === session.practitionerId) ||
    (effectiveNip && session.practitionerNip && effectiveNip === norm(session.practitionerNip)),
  );
  const isViewerVerifikator = Boolean(
    effectiveNip && session.atasanNip && effectiveNip === norm(session.atasanNip),
  );
  const isViewerParticipant = Boolean(
    effectiveNip &&
    ((session.pesertaNip && effectiveNip === norm(session.pesertaNip)) ||
      (session.participantNips || []).some((n) => norm(n) === effectiveNip)),
  );

  const practitionerRoleLabel = isMentoring
    ? "Mentor"
    : isCounseling
      ? "Consultant"
      : "Coach";
  const participantRoleLabel = isMentoring
    ? "Mentee"
    : isCounseling
      ? "Klien"
      : "Coachee";

  const viewerRoleBadge = isViewerPractitioner
    ? {
        label: `Sebagai ${practitionerRoleLabel}`,
        className: "bg-emerald-50 text-emerald-800 border-emerald-200",
      }
    : isViewerVerifikator
      ? {
          label: "Sebagai Verifikator",
          className: "bg-amber-50 text-amber-800 border-amber-200",
        }
      : isViewerParticipant
        ? {
            label: `Sebagai ${participantRoleLabel}`,
            className: "bg-blue-50 text-blue-800 border-blue-200",
          }
        : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      whileHover={{ y: -2 }}
      className="bg-white border border-[#e2e8f0] hover:border-slate-300 rounded-[14px] overflow-hidden relative shadow-xs hover:shadow-md transition-shadow duration-200"
    >
      {/* Card Main Content */}
      <div className="p-5 sm:p-5.5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Left Information */}
        <div className="flex flex-col gap-2 flex-1 min-w-0">
          {/* Type & User Role Badges */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Category Badge */}
            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm text-[11px] font-bold uppercase tracking-[0.5px] ${
                isMentoring
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : isCounseling
                    ? "bg-indigo-50 text-indigo-800 border border-indigo-200"
                    : "bg-slate-100 text-[#0a2540] border border-slate-200"
              }`}
            >
              <span>{session.category}</span>
            </div>

            {/* Role Badge: Coachee / Coach / Verifikator */}
            {viewerRoleBadge && (
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${viewerRoleBadge.className}`}
              >
                {viewerRoleBadge.label}
              </span>
            )}
          </div>

          {/* Title: Clickable link */}
          <Link
            href={`/sesi/detail/${session.id}`}
            className="text-[16px] font-semibold text-[#0f172a] hover:text-[#1e5fa8] tracking-[-0.2px] leading-snug transition-colors no-underline block hover:underline"
          >
            {session.title}
          </Link>

          {/* Meta Info: Peserta (Coachee/Mentee) & Pendamping (Coach/Mentor/Consultant) */}
          <div className="flex items-start gap-x-6 gap-y-2 flex-wrap text-[12.5px] text-[#64748b] pt-0.5">
            {session.pesertaName && (
              <div className="flex flex-col leading-tight">
                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#94a3b8]">
                  {participantRoleLabel}
                  {session.pesertaCount && session.pesertaCount > 1
                    ? ` (+${session.pesertaCount - 1} lainnya)`
                    : ""}
                </span>
                <span className="font-semibold text-[#0f172a] mt-0.5">
                  {session.pesertaName}
                </span>
                {session.pesertaNip && (
                  <p className="text-[11px] text-[#64748b] font-mono mt-0.5">
                    NIP: {session.pesertaNip}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-col leading-tight">
              <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#94a3b8]">
                {practitionerRoleLabel}
              </span>
              <span className="font-semibold text-[#334155] mt-0.5">
                {session.mentorOrCoachName}
              </span>
              {session.practitionerNip && (
                <p className="text-[11px] text-[#64748b] font-mono mt-0.5">
                  NIP: {session.practitionerNip}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex flex-col items-start md:items-end gap-2.5 shrink-0 min-w-[180px]">

          {/* Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap justify-start md:justify-end">
            <Link
              href={`/sesi/detail/${session.id}`}
              className="h-[34px] px-3.5 rounded-[8px] bg-white border border-[#e2e6eb] hover:bg-[#f8fafc] text-[#334155] text-[12.5px] font-medium inline-flex items-center justify-center transition-colors cursor-pointer shadow-2xs no-underline"
            >
              Detail
            </Link>

            {/* Practitioner Direct Verify Actions (Terima / Tolak dengan Catatan) */}
            {showPractitionerVerifyActions && onAcceptSession && (
              <button
                type="button"
                onClick={() => onAcceptSession(session)}
                className="h-[34px] px-3.5 rounded-[8px] bg-[#067647] hover:bg-[#05603a] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
              >
                <svg
                  className="size-3.5 text-white"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5 13l4 4L19 7"
                  />
                </svg>
                <span>Terima</span>
              </button>
            )}

            {showPractitionerVerifyActions && onDeclineSession && (
              <button
                type="button"
                onClick={() => onDeclineSession(session)}
                className="h-[34px] px-3 rounded-[8px] bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-[12.5px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <span>Tolak</span>
              </button>
            )}

            {/* Waiting Confirmation Resend Notif (hanya untuk Peserta, bukan Coach/Verifikator) */}
            {session.status === "menunggu_konfirmasi" &&
              !showPractitionerVerifyActions &&
              !isViewerPractitioner &&
              !isViewerVerifikator && (
                <button
                  type="button"
                  disabled={sendingNotifId === session.id}
                  onClick={() =>
                    onResendNotif && onResendNotif(session.id, session.title)
                  }
                  className="h-[34px] px-3.5 rounded-[8px] bg-[#0a2540] hover:bg-[#13396b] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs disabled:opacity-70"
                >
                  {sendingNotifId === session.id ? (
                    <>
                      <svg
                        className="size-3 animate-spin text-white"
                        viewBox="0 0 24 24"
                        fill="none"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                        />
                      </svg>
                      <span>Mengirim...</span>
                    </>
                  ) : (
                    <span>Kirim Ulang Notifikasi</span>
                  )}
                </button>
              )}

            {/* Dikembalikan: Perbaiki & Ajukan */}
            {session.status === "dikembalikan" && (
              <button
                type="button"
                onClick={() => onOpenFixModal && onOpenFixModal(session)}
                className="h-[34px] px-4 rounded-[8px] bg-[#b42318] hover:bg-[#912018] text-white text-[12.5px] font-semibold transition-colors cursor-pointer shadow-2xs"
              >
                Perbaiki &amp; Ajukan
              </button>
            )}

            {/* Berlangsung: Lanjutkan */}
            {session.status === "berlangsung" && (
              <Link
                href={`/sesi/detail/${session.id}`}
                className="h-[34px] px-4 rounded-[8px] bg-[#0a2540] hover:bg-[#13396b] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer shadow-xs no-underline group/link"
              >
                <span>Lanjutkan</span>
                <svg
                  className="size-3 text-white group-hover/link:translate-x-0.5 transition-transform"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M14 5l7 7m0 0l-7 7m7-7H3"
                  />
                </svg>
              </Link>
            )}

            {/* Selesai: Sertifikat */}
            {session.status === "selesai" && (
              <button
                type="button"
                onClick={() => onOpenCertModal && onOpenCertModal(session)}
                className="h-[34px] px-3.5 rounded-[8px] bg-white border border-[#e2e6eb] hover:bg-slate-50 text-[#334155] hover:text-[#0a2540] text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
              >
                <svg
                  className="size-3.5 text-[#334155]"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                <span>Sertifikat</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Status / Verification Note Strip */}
      {session.alertText &&
        (session.status === "menunggu_konfirmasi" ||
          session.status === "dikembalikan" ||
          session.status === "ditolak") && (
          <div
            className={`px-5 py-2.5 border-t text-[12px] leading-relaxed flex items-start gap-2 ${
              session.alertType === "red" ||
              session.status === "ditolak" ||
              session.status === "dikembalikan"
                ? "bg-[#fef3f2]/80 border-red-100 text-[#912018]"
                : session.alertType === "blue" || isPendingVerifikator
                  ? "bg-blue-50/75 border-blue-100 text-blue-900"
                  : "bg-[#fef6e7]/80 border-amber-100 text-[#92400e]"
            }`}
          >
            <span
              className={`size-1.5 rounded-full mt-1.5 shrink-0 ${
                session.alertType === "red" ||
                session.status === "ditolak" ||
                session.status === "dikembalikan"
                  ? "bg-[#b42318]"
                  : session.alertType === "blue" || isPendingVerifikator
                    ? "bg-blue-600"
                    : "bg-amber-500"
              }`}
            />
            <p className="min-w-0">
              {session.alertAuthor && (
                <strong className="font-semibold mr-1">
                  {session.alertAuthor.endsWith(":")
                    ? session.alertAuthor
                    : `${session.alertAuthor}:`}
                </strong>
              )}
              <span>{session.alertText}</span>
            </p>
          </div>
        )}

      {/* Accepted Note Strip when Session is Ongoing */}
      {session.status === "berlangsung" && session.practitionerNote && (
        <div className="px-5 py-2 border-t border-emerald-100 bg-emerald-50/60 text-[12px] text-emerald-900 flex items-start gap-2">
          <span className="size-1.5 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
          <p className="min-w-0">
            <strong className="font-semibold mr-1">
              Catatan{" "}
              {session.practitionerDecidedBy || session.mentorOrCoachName}:
            </strong>
            <span>&ldquo;{session.practitionerNote}&rdquo;</span>
          </p>
        </div>
      )}
    </motion.div>
  );
}
