"use client";

import { motion } from "framer-motion";

interface SesiHeaderCardProps {
  collectedJp: number;
  targetJp: number;
  completedMeetings: number;
  totalMeetings: number;
  progressPercent: number;
  title?: string;
  description?: string;
  category?: string;
  status?: string;
  statusLabel?: string;
  practitionerName?: string;
  practitionerRole?: string;
  startDate?: string;
  sessionFormat?: string;
}

export default function SesiHeaderCard({
  collectedJp,
  targetJp,
  completedMeetings,
  totalMeetings,
  progressPercent,
  title = "Penguatan Kepemimpinan Pelayanan Publik",
  description,
  category = "Coaching",
  status = "confirmed",
  statusLabel = "Berlangsung",
  practitionerName = "Rudi Santoso, M.M.",
  practitionerRole = "Coach",
  startDate = "6 Jan 2025",
  sessionFormat = "1-on-1",
}: SesiHeaderCardProps) {
  const isCompleted = status === "completed" || status === "selesai";
  const isCancelled = status === "cancelled" || status === "dibatalkan";
  const isReturned = status === "rejected" || status === "dikembalikan";
  const isDeclined = status === "declined" || status === "ditolak";
  const isPendingVerifikator = status === "pending";
  const isPending =
    status === "awaiting_practitioner" ||
    status === "awaiting_participant_result" ||
    status === "menunggu_konfirmasi";

  const badgeBg =
    isCompleted || isCancelled
      ? "bg-slate-100 text-slate-700 border border-slate-200"
      : isDeclined
        ? "bg-red-50 text-red-700 border border-red-200"
        : isReturned
          ? "bg-orange-50 text-orange-800 border border-orange-200"
          : isPendingVerifikator
            ? "bg-blue-50 text-blue-700 border border-blue-200"
            : isPending
              ? "bg-amber-50 text-amber-800 border border-amber-200"
              : "bg-[#ecfdf3] text-[#067647] border border-emerald-200";

  const dotBg =
    isCompleted || isCancelled
      ? "bg-slate-500"
      : isDeclined
        ? "bg-red-600"
        : isReturned
          ? "bg-orange-500"
          : isPendingVerifikator
            ? "bg-blue-600"
            : isPending
              ? "bg-amber-500"
              : "bg-[#067647]";

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, ease: "easeOut" }}
      className="bg-white border border-[#e2e6eb] rounded-[10px] shadow-[0px_12px_16px_rgba(0,0,0,0.06)] p-5 w-full"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Left Info Details */}
        <div className="flex flex-col gap-2 min-w-0">
          {/* Session Title */}
          <h2 className="text-[18px] font-bold text-[#0f172a] tracking-[-0.3px] leading-[24px]">
            {title}
          </h2>

          {/* Session Description / Objective */}
          <p className="text-[13px] text-[#64748b] leading-relaxed pt-0.5 whitespace-pre-line">
            {description?.trim()
              ? description.trim()
              : "Belum ada deskripsi atau tujuan sesi yang ditambahkan."}
          </p>
        </div>

        {/* Right Status Details */}
        <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0">
          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full ${badgeBg}`}
          >
            <span className={`size-2 rounded-full ${dotBg}`} />
            <span className="text-[12.5px] font-semibold whitespace-nowrap">
              {statusLabel}
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
