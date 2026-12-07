"use client";

import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Clock, Copy, Check } from "lucide-react";

interface TokenSuccessModalProps {
  isOpen: boolean;
  token: string;
  copied: boolean;
  onCopyToken: () => void;
  onClose: () => void;
  onStartMeetings?: () => void;
  onBackToHome: () => void;
  verifikatorName?: string;
  practitionerName?: string;
  practitionerRole?: string;
}

export default function TokenSuccessModal({
  isOpen,
  token,
  copied,
  onCopyToken,
  onClose,
  onStartMeetings,
  onBackToHome,
  verifikatorName = "Atasan Langsung",
  practitionerName,
  practitionerRole = "Coach / Mentor / Consultant",
}: TokenSuccessModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        >
          <div className="fixed inset-0" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
            className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 flex flex-col items-center text-center gap-4 z-10"
          >
            {/* Waiting Verification Icon */}
            <div className="size-14 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shadow-xs border border-amber-200/70">
              <Clock className="w-7 h-7" />
            </div>

            <div className="flex flex-col gap-1.5">
              <h3 className="font-bold text-[#0f172a] text-lg">
                Pengajuan Sesi Berhasil Dikirim!
              </h3>
              <p className="text-xs text-[#64748b] leading-relaxed max-w-[360px]">
                Sesi kini berstatus{" "}
                <strong className="text-amber-700">
                  Menunggu Verifikasi {practitionerRole}
                </strong>
                {practitionerName ? ` (${practitionerName})` : ""}. Setelah
                diterima dengan catatan, sesi akan mulai{" "}
                <strong className="text-emerald-700">Berlangsung</strong>.
              </p>
            </div>

            {/* Workflow Steps Summary */}
            <div className="w-full bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 text-left space-y-2 text-[11.5px] text-slate-600">
              <div className="font-bold text-slate-800 text-[11px] uppercase tracking-wider">
                Alur Pelaksanaan Sesi
              </div>
              <ol className="space-y-1.5 list-decimal list-inside">
                <li>
                  <strong className="text-amber-800">
                    Verifikasi oleh {practitionerRole}
                  </strong>
                  : menerima sesi dengan catatan atau menolak dengan catatan.
                </li>
                <li>
                  Setelah diterima, status menjadi{" "}
                  <strong className="text-slate-800">Berlangsung</strong> dan
                  jadwal pertemuan dapat dibuat.
                </li>
                <li>
                  <strong className="text-slate-800">
                    Peserta mengisi laporan pertemuan
                  </strong>{" "}
                  yang telah dilaksanakan.
                </li>
                <li>
                  <strong className="text-slate-800">
                    {practitionerRole}
                  </strong>{" "}
                  menandai sesi selesai.
                </li>
                <li>
                  Masuk ke{" "}
                  <strong className="text-slate-800">
                    Verifikator ({verifikatorName})
                  </strong>{" "}
                  untuk disetujui &amp; penerbitan sertifikat.
                </li>
              </ol>
            </div>

            {/* Reference Session Code */}
            {token && (
              <div className="w-full px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 bg-[#f8fafc] flex items-center justify-between gap-2">
                <div className="flex flex-col text-left">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Kode Referensi Sesi
                  </span>
                  <span className="font-mono text-sm font-bold text-[#0a2540] tracking-wider select-all">
                    {token}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onCopyToken}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-[11.5px] font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-500" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Actions */}
            <div className="w-full flex flex-col gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onStartMeetings || onBackToHome}
                className="w-full h-10 rounded-lg bg-[#0a2540] hover:bg-[#13396b] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs active:scale-95"
              >
                <span>Lihat Detail Sesi</span>
                <ArrowRight className="size-4" />
              </button>
              <button
                type="button"
                onClick={onBackToHome}
                className="w-full h-9 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer"
              >
                Lihat Daftar Sesi
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
