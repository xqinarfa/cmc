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
  copiedTokenId,
  sendingNotifId,
  canVerifyAsPractitioner = false,
  onCopyToken,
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
          {/* Type & Status Badges */}
          <div className="flex items-center gap-2.5 flex-wrap">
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
          </div>

          {/* Title: Clickable link */}
          <Link
            href={`/sesi/detail/${session.id}`}
            className="text-[16px] font-semibold text-[#0f172a] hover:text-[#1e5fa8] tracking-[-0.2px] leading-snug transition-colors no-underline block hover:underline"
          >
            {session.title}
          </Link>

          {/* Meta Info: Pegawai (Peserta) & Pendamping + NIP */}
          <div className="flex items-start gap-x-6 gap-y-2 flex-wrap text-[12.5px] text-[#64748b] pt-0.5">
            <div className="flex flex-col leading-tight">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-semibold text-[#334155]">
                  {session.mentorOrCoachName}
                </span>
              </div>
              {session.practitionerNip && (
                <p className="text-[11.5px] text-[#64748b] font-mono mt-0.5">
                  NIP: {session.practitionerNip}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex flex-col items-start md:items-end gap-2.5 shrink-0 min-w-[220px]">
          {/* Token Box for waiting confirmation */}
          {session.token && (
            <button
              type="button"
              onClick={() =>
                onCopyToken && onCopyToken(session.id, session.token!)
              }
              className="bg-[#f7f9fb] hover:bg-slate-100 border border-[#e2e6eb] border-dashed rounded-[6px] px-2.5 py-1 flex items-center gap-2 cursor-pointer transition-colors group/btn"
              title="Klik untuk menyalin token pairing"
            >
              <span className="text-[11.5px] text-[#64748b]">Token</span>
              <span className="font-bold text-[12px] text-[#0a2540] tracking-wider font-mono">
                {session.token}
              </span>
              <span className="size-5 rounded bg-white border border-slate-200 flex items-center justify-center text-[#64748b] group-hover/btn:text-[#0a2540] transition-colors">
                {copiedTokenId === session.id ? (
                  <svg
                    className="size-3.5 text-emerald-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="3"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                ) : (
                  <svg
                    className="size-3 text-[#64748b]"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3"
                    />
                  </svg>
                )}
              </span>
            </button>
          )}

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

            {/* Waiting Confirmation Resend Notif (when viewer is not verifying as practitioner) */}
            {session.status === "menunggu_konfirmasi" &&
              !showPractitionerVerifyActions && (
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
