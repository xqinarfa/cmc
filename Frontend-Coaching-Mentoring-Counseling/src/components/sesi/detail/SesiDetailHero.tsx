"use client";

import { withBasePath } from "@/lib/basePath";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  CalendarClock,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Undo2,
  User,
  Users,
  XCircle,
} from "lucide-react";

export interface SesiDetailHeroProps {
  copiedToken?: boolean;
  onCopyToken?: () => void;
  onResendNotification?: () => void;
  onCancelSession?: () => void;
  onApproveSession?: () => void;
  onRejectSession?: () => void;
  onAcceptByPractitioner?: () => void;
  onDeclineByPractitioner?: () => void;
  onFinishSession?: () => void;
  onScheduleFinishSession?: () => void;
  onEditSession?: () => void;
  onResubmitSession?: () => void;
  isResubmitting?: boolean;
  isOngoing?: boolean;
  isAwaitingPractitioner?: boolean;
  isDeclined?: boolean;
  isCancelled?: boolean;
  isPending?: boolean;
  isCompleted?: boolean;
  hasCertificate?: boolean;
  isVerifikator?: boolean;
  token?: string;
  practitionerRole?: string;
  verifikatorName?: string;
  category?: string;
  sessionFormat?: string;
  showActions?: boolean;
}

export default function SesiDetailHero({
  copiedToken = false,
  onCopyToken,
  onResendNotification,
  onCancelSession,
  onApproveSession,
  onRejectSession,
  onAcceptByPractitioner,
  onDeclineByPractitioner,
  onFinishSession,
  onScheduleFinishSession,
  onEditSession,
  onResubmitSession,
  isResubmitting = false,
  isOngoing = false,
  isAwaitingPractitioner = false,
  isDeclined = false,
  isCancelled = false,
  isPending = false,
  isCompleted = false,
  hasCertificate = false,
  isVerifikator = false,
  token,
  practitionerRole = "Coach",
  verifikatorName,
  category,
  sessionFormat,
  showActions = true,
}: SesiDetailHeroProps) {
  const isTerminal = isCompleted || isDeclined || isCancelled;
  const canAdminEditOrResubmit = isDeclined || isCancelled;
  const hasAnyAction =
    showActions &&
    Boolean(
      (isCompleted && hasCertificate) ||
      (canAdminEditOrResubmit && (onEditSession || onResubmitSession)) ||
      (isAwaitingPractitioner &&
        (onAcceptByPractitioner || onDeclineByPractitioner)) ||
      (isOngoing && (onFinishSession || onScheduleFinishSession)) ||
      (!isAwaitingPractitioner &&
        !isDeclined &&
        !isCancelled &&
        isVerifikator &&
        Boolean(onApproveSession || (isPending && onRejectSession))) ||
      (token && onCopyToken) ||
      (!isTerminal && onResendNotification) ||
      (!isTerminal && isVerifikator && onCancelSession),
    );
  const hasSessionMeta = showActions && Boolean(category || sessionFormat);
  const hasFloatingBar = hasSessionMeta || hasAnyAction;

  const isMentoring = category?.toLowerCase() === "mentoring";
  const isCounseling =
    category?.toLowerCase() === "counseling" ||
    category?.toLowerCase() === "konseling";
  const isGroup = sessionFormat === "1-on-group";

  return (
    <>
      <section
        className={`relative w-full overflow-hidden pt-6 ${
          hasFloatingBar ? "pb-20" : "pb-14"
        } px-4 sm:px-6 lg:px-8 text-white shadow-[0px_12px_28px_0px_rgba(15,23,42,0.08)]`}
        style={{
          backgroundImage:
            "linear-gradient(134.65deg, rgb(10, 34, 68) 0%, rgb(13, 44, 84) 45%, rgb(11, 58, 107) 100%)",
          borderBottomLeftRadius: "24px",
          borderBottomRightRadius: "24px",
          borderTopLeftRadius: "0px",
          borderTopRightRadius: "0px",
        }}
      >
        {/* Radial Flare in top right corner (Figma Node 836:274) */}
        <div
          aria-hidden="true"
          className="absolute opacity-90 -right-[100px] -top-[100px] size-[500px] rounded-full pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(circle, rgba(37,99,235,0.35) 0%, rgba(37,99,235,0) 65%)",
          }}
        />

        {/* Kemenhub Hero Image Blend (Figma Node 842:845) */}
        <div
          aria-hidden="true"
          className="absolute right-0 top-0 bottom-0 w-[55%] pointer-events-none overflow-hidden hidden md:block opacity-35 mix-blend-luminosity"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={withBasePath("/assets/kemenhub_hero.png")}
            alt="Kementerian Perhubungan"
            className="w-full h-full object-cover object-left"
            style={{
              maskImage:
                "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.4) 30%, rgba(0,0,0,1) 85%)",
              WebkitMaskImage:
                "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.4) 30%, rgba(0,0,0,1) 85%)",
            }}
          />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="w-full mx-auto px-4 sm:px-8 lg:px-16 xl:px-24 relative z-10 flex flex-col gap-3"
        >
          {/* Breadcrumb (Figma Node 835:44) */}
          <nav className="flex items-center gap-2 text-[12.5px] leading-[18.75px]">
            <Link
              href="/dashboard"
              className="text-white/70 hover:text-white transition-colors"
            >
              Beranda
            </Link>
            <span className="text-white/40">/</span>
            <Link
              href="/sesi"
              className="text-white/70 hover:text-white transition-colors"
            >
              Sesi
            </Link>
            <span className="text-white/40">/</span>
            <span className="font-medium text-white">Detail Sesi</span>
          </nav>

          {/* Page Head Title */}
          <div className="flex flex-col gap-1 min-w-0 pt-2 pb-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-[22px] font-bold leading-[33px] text-white tracking-[-0.4px]">
                Detail Sesi
              </h1>
            </div>
            <p className="text-[13.5px] font-normal leading-[20.25px] text-white/90">
              Kelola detail sesi, pertemuan, diskusi real-time, dan aktivitas
              pengembangan kompetensi Anda.
            </p>
          </div>
        </motion.div>
      </section>

      {/* FLOATING BAR: JENIS KEGIATAN & TIPE SESI (Kiri) + AKSI SESI (Kanan) */}
      {hasFloatingBar && (
        <div className="w-full mx-auto px-4 sm:px-8 lg:px-16 xl:px-24 -mt-10 relative z-20 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* LEFT CARD: Jenis Kegiatan & Tipe Sesi */}
          {hasSessionMeta ? (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              aria-label="Informasi Jenis Kegiatan dan Tipe Sesi"
              className="bg-white border border-[#e2e6eb] rounded-[14px] px-4 py-2.5 shadow-[0px_12px_24px_rgba(0,0,0,0.08)] flex flex-wrap items-center gap-x-4 gap-y-2 w-fit max-w-full relative overflow-hidden"
            >
              {/* Subtle Background Pattern */}
              <div
                aria-hidden="true"
                className="absolute inset-0 opacity-[0.05] invert rounded-[14px] overflow-hidden pointer-events-none"
                style={{
                  backgroundImage: `url("${withBasePath("/hero-background.svg")}")`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                  backgroundRepeat: "no-repeat",
                }}
              />

              {category && (
                <div className="relative z-10 flex flex-col justify-center leading-tight min-h-[38px]">
                  <span className="text-[10px] font-bold uppercase tracking-[0.5px] text-[#64748b]">
                    Jenis Kegiatan
                  </span>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span
                      className={`size-2 rounded-full ${
                        isMentoring
                          ? "bg-[#10b981]"
                          : isCounseling
                            ? "bg-indigo-600"
                            : "bg-[#0a2540]"
                      }`}
                    />
                    <span className="text-[13px] font-bold text-[#0f172a]">
                      {category}
                    </span>
                  </div>
                </div>
              )}

              {category && sessionFormat && (
                <div className="relative z-10 h-7 w-px bg-slate-200 hidden sm:block" />
              )}

              {sessionFormat && (
                <div className="relative z-10 flex flex-col justify-center leading-tight min-h-[38px]">
                  <span className="text-[10px] font-bold uppercase tracking-[0.5px] text-[#64748b]">
                    Tipe Sesi
                  </span>
                  <div className="flex items-center gap-1.5 mt-0.5 text-[13px] font-semibold text-[#334155]">
                    {isGroup ? (
                      <Users
                        className="size-3.5 text-[#0a2540]"
                        strokeWidth={2.2}
                      />
                    ) : (
                      <User
                        className="size-3.5 text-[#0a2540]"
                        strokeWidth={2.2}
                      />
                    )}
                    <span>
                      {isGroup ? "1-on-Group (Kelompok)" : "1-on-1 (Individu)"}
                    </span>
                  </div>
                </div>
              )}
            </motion.div>
          ) : (
            <div className="hidden lg:block" />
          )}

          {/* RIGHT CARD: Aksi Sesi */}
          {hasAnyAction && (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              aria-label="Aksi Sesi"
              className="bg-white border border-[#e2e6eb] rounded-[14px] px-4 py-3 shadow-[0px_12px_24px_rgba(0,0,0,0.08)] flex items-center justify-end gap-2 w-fit max-w-full lg:ml-auto relative overflow-hidden"
            >
              {/* Subtle Background Pattern */}
              <div
                aria-hidden="true"
                className="absolute inset-0 opacity-[0.05] invert rounded-[14px] overflow-hidden pointer-events-none"
                style={{
                  backgroundImage: `url("${withBasePath("/hero-background.svg")}")`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                  backgroundRepeat: "no-repeat",
                }}
              />

              <div className="relative z-10 flex flex-wrap items-center justify-end gap-2">
                {/* Status Selesai & Disetujui: Akses cepat ke Sertifikat (hanya tampil jika user memiliki sertifikat JP > 0) */}
                {isCompleted && hasCertificate && (
                  <Link
                    href="/sertifikat"
                    className="h-[34px] px-3.5 rounded-[8px] bg-[#067647] hover:bg-[#05603a] text-white font-semibold text-[12px] inline-flex items-center justify-center gap-1.5 transition-colors shadow-2xs border border-[#067647]"
                  >
                    <svg
                      className="size-3.5 text-white"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z"
                      />
                    </svg>
                    <span>Lihat &amp; Unduh Sertifikat</span>
                  </Link>
                )}

                {/* Verifikasi Awal oleh Coach / Mentor / Consultant (Terima atau Tolak dengan Catatan) */}
                {isAwaitingPractitioner && onAcceptByPractitioner && (
                  <button
                    type="button"
                    onClick={onAcceptByPractitioner}
                    className="h-[34px] px-3.5 rounded-[8px] bg-[#067647] hover:bg-[#05603a] text-white font-semibold text-[12px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs border border-[#067647]"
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

                {isAwaitingPractitioner && onDeclineByPractitioner && (
                  <button
                    type="button"
                    onClick={onDeclineByPractitioner}
                    className="h-[34px] px-3 rounded-[8px] bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-semibold text-[12px] inline-flex items-center justify-center transition-colors cursor-pointer"
                  >
                    Tolak
                  </button>
                )}

                {/* Tutup / Selesaikan Sesi & Jadwalkan Penyelesaian (khusus Coach/Mentor/Consultant saat sesi berlangsung) */}
                {isOngoing && onFinishSession && (
                  <button
                    type="button"
                    onClick={onFinishSession}
                    title={`Tutup atau tandai sesi selesai sebagai ${practitionerRole}`}
                    className="h-[34px] px-3.5 rounded-[8px] bg-[#0a2540] hover:bg-[#13396b] border border-[#0a2540] text-white font-semibold text-[12px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                  >
                    <CheckCircle2 className="size-3.5 text-emerald-300" strokeWidth={2.2} />
                    <span>Selesaikan Sesi</span>
                  </button>
                )}

                {isOngoing && onScheduleFinishSession && (
                  <button
                    type="button"
                    onClick={onScheduleFinishSession}
                    title="Jadwalkan tanggal dan waktu penyelesaian sesi"
                    className="h-[34px] px-3 rounded-[8px] bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-semibold text-[12px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <CalendarClock className="size-3.5 text-amber-700" strokeWidth={2.2} />
                    <span>Jadwalkan Penyelesaian</span>
                  </button>
                )}

                {/* Tombol Persetujuan Verifikator (khusus Verifikator saat sesi berlangsung / menunggu persetujuan akhir) */}
                {isVerifikator &&
                  !isTerminal &&
                  !isAwaitingPractitioner &&
                  onApproveSession && (
                    <button
                      type="button"
                      onClick={onApproveSession}
                      title={
                        isPending
                          ? "Setujui sesi dan terbitkan sertifikat peserta"
                          : "Sebagai Verifikator, Anda dapat menyetujui sesi ini lebih awal meskipun belum ditandai selesai"
                      }
                      className="h-[34px] px-3.5 rounded-[8px] bg-[#067647] hover:bg-[#05603a] text-white font-semibold text-[12px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs border border-[#067647]"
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
                      <span>
                        {isPending
                          ? "Setujui & Terbitkan Sertifikat"
                          : "Setujui Lebih Awal"}
                      </span>
                    </button>
                  )}

                {/* Tombol Kembalikan Sesi oleh Verifikator (saat menunggu persetujuan akhir) */}
                {isVerifikator &&
                  !isTerminal &&
                  !isAwaitingPractitioner &&
                  isPending &&
                  onRejectSession && (
                    <button
                      type="button"
                      onClick={onRejectSession}
                      title="Kembalikan sesi kepada Peserta dan Pendamping untuk perbaikan hasil atau laporan"
                      className="h-[34px] px-3 rounded-[8px] bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-semibold text-[12px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Undo2 className="size-3.5 text-amber-700" strokeWidth={2.2} />
                      <span>Kembalikan</span>
                    </button>
                  )}

                {/* Salin Token Pairing */}
                {token && onCopyToken && (
                  <button
                    type="button"
                    onClick={onCopyToken}
                    className="h-[34px] px-3 rounded-[8px] bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[#0a2540] font-medium text-[12px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <svg
                      className="size-3.5 text-slate-500"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3"
                      />
                    </svg>
                    <span>{copiedToken ? "Tersalin!" : "Salin Token"}</span>
                  </button>
                )}

                {/* Kirim Ulang Notifikasi */}
                {!isTerminal && onResendNotification && (
                  <button
                    type="button"
                    onClick={onResendNotification}
                    className="h-[34px] px-3 rounded-[8px] bg-white hover:bg-slate-50 border border-[#e2e6eb] text-[#334155] font-medium text-[12px] inline-flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
                  >
                    Kirim Ulang Notifikasi
                  </button>
                )}

                {/* Edit Data Sesi Khusus Admin (saat ditolak pendamping atau dibatalkan) */}
                {canAdminEditOrResubmit && onEditSession && (
                  <button
                    type="button"
                    onClick={onEditSession}
                    className="h-[34px] px-3 rounded-[8px] bg-[#0a2540] hover:bg-[#13396b] border border-[#0a2540] text-white font-semibold text-[12px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                  >
                    <svg
                      className="size-3.5 text-white"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                      />
                    </svg>
                    <span>Edit</span>
                  </button>
                )}

                {/* Ajukan Sesi Ulang Khusus Admin (saat ditolak pendamping atau dibatalkan) */}
                {canAdminEditOrResubmit && onResubmitSession && (
                  <button
                    type="button"
                    disabled={isResubmitting}
                    onClick={onResubmitSession}
                    className="h-[34px] px-3.5 rounded-[8px] bg-[#067647] hover:bg-[#05603a] border border-[#067647] text-white font-semibold text-[12px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs disabled:opacity-60"
                  >
                    {isResubmitting ? (
                      <Loader2 className="size-3.5 animate-spin text-white" />
                    ) : (
                      <RotateCcw className="size-3.5 text-white" strokeWidth={2.2} />
                    )}
                    <span>
                      {isResubmitting ? "Mengajukan..." : "Ajukan Ulang"}
                    </span>
                  </button>
                )}

                {/* Tolak / Batal Sesi (khusus Verifikator) */}
                {isVerifikator && !isTerminal && onCancelSession && (
                  <button
                    type="button"
                    onClick={onCancelSession}
                    title={
                      isPending
                        ? "Tolak dan batalkan sesi ini"
                        : "Batalkan sesi ini"
                    }
                    className="h-[34px] px-3 rounded-[8px] bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-semibold text-[12px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <XCircle className="size-3.5 text-red-600" strokeWidth={2.2} />
                    <span>{isPending ? "Tolak Sesi" : "Batalkan Sesi"}</span>
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </div>
      )}
    </>
  );
}
