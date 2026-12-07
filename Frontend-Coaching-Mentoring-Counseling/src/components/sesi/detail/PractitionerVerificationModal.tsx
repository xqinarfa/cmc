"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, XCircle, X } from "lucide-react";

interface PractitionerVerificationModalProps {
  isOpen: boolean;
  mode: "accept" | "decline";
  practitionerRole: string;
  sessionTitle?: string;
  isSubmitting?: boolean;
  onClose: () => void;
  onConfirm: (note: string) => void | Promise<void>;
}

const ACCEPT_QUICK_NOTES = [
  "Siap mendampingi sesi ini. Jadwal pertemuan pertama dapat segera kita sepakati.",
  "Pengajuan diterima. Mohon peserta menyiapkan materi/isu utama sebelum pertemuan ke-1.",
  "Diterima dengan catatan: pelaksanaan dilakukan secara daring/hybrid sesuai kesepakatan.",
];

const DECLINE_QUICK_NOTES = [
  "Mohon maaf, jadwal pendampingan saya sedang penuh pada periode ini. Silakan ajukan ke pendamping lain.",
  "Topik pengembangan di luar bidang keahlian saya. Disarankan memilih praktisi yang lebih sesuai.",
  "Perlu penyesuaian topik dan tujuan sesi terlebih dahulu sebelum pelaksanaan.",
];

export function PractitionerVerificationModal({
  isOpen,
  mode,
  practitionerRole,
  sessionTitle,
  isSubmitting = false,
  onClose,
  onConfirm,
}: PractitionerVerificationModalProps) {
  const [note, setNote] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setNote("");
      setValidationError(null);
    }
  }, [isOpen, mode]);

  const isAccept = mode === "accept";
  const quickNotes = isAccept ? ACCEPT_QUICK_NOTES : DECLINE_QUICK_NOTES;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = note.trim();
    if (!trimmed) {
      setValidationError(
        isAccept
          ? `Catatan penerimaan wajib diisi oleh ${practitionerRole}.`
          : `Catatan alasan penolakan wajib diisi oleh ${practitionerRole}.`,
      );
      return;
    }
    setValidationError(null);
    await onConfirm(trimmed);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="practitioner-verify-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        >
          <div className="fixed inset-0" onClick={isSubmitting ? undefined : onClose} />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-10"
          >
            {/* Header */}
            <div
              className={`px-6 py-4 flex items-start justify-between gap-3 border-b ${
                isAccept
                  ? "bg-emerald-50/80 border-emerald-200/80"
                  : "bg-red-50/80 border-red-200/80"
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`size-10 rounded-xl flex items-center justify-center shrink-0 ${
                    isAccept
                      ? "bg-emerald-600 text-white"
                      : "bg-red-600 text-white"
                  }`}
                >
                  {isAccept ? (
                    <CheckCircle2 className="size-5" />
                  ) : (
                    <XCircle className="size-5" />
                  )}
                </div>
                <div className="flex flex-col gap-0.5">
                  <h3
                    id="practitioner-verify-title"
                    className="text-[15px] font-bold text-[#0f172a]"
                  >
                    {isAccept
                      ? `Terima Sesi dengan Catatan (${practitionerRole})`
                      : `Tolak Sesi dengan Catatan (${practitionerRole})`}
                  </h3>
                  <p className="text-[12px] text-[#475569] leading-relaxed">
                    {isAccept
                      ? "Setelah diterima, status sesi akan berubah menjadi Berlangsung dan jadwal pertemuan dapat segera dibuat."
                      : "Sesi yang ditolak tidak akan berlangsung. Catatan alasan penolakan akan disampaikan kepada peserta dan Verifikator."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                aria-label="Tutup modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white/70 transition-colors cursor-pointer disabled:opacity-50"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Body */}
            <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
              {sessionTitle && (
                <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 block">
                    Judul / Topik Sesi
                  </span>
                  <span className="text-[13px] font-semibold text-[#0f172a]">
                    {sessionTitle}
                  </span>
                </div>
              )}

              {/* Quick Suggestions */}
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500">
                  Pilih template catatan cepat (opsional):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {quickNotes.map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setNote(preset);
                        setValidationError(null);
                      }}
                      className="text-left text-[11px] px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200/80 text-slate-700 transition-colors cursor-pointer border border-slate-200/70"
                    >
                      {preset.length > 68 ? `${preset.slice(0, 68)}...` : preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mandatory Note Textarea */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="practitioner-verification-note"
                  className="text-[12.5px] font-semibold text-[#0f172a]"
                >
                  {isAccept ? "Catatan Penerimaan" : "Catatan / Alasan Penolakan"}{" "}
                  <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="practitioner-verification-note"
                  rows={4}
                  maxLength={1000}
                  value={note}
                  onChange={(e) => {
                    setNote(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  placeholder={
                    isAccept
                      ? "Tuliskan catatan penerimaan, arahan awal, atau kesepakatan jadwal untuk peserta..."
                      : "Tuliskan alasan penolakan atau saran tindak lanjut bagi peserta..."
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0a2540]/20 focus:border-[#0a2540] resize-y"
                />
                <div className="flex items-center justify-between text-[11px]">
                  {validationError ? (
                    <span className="text-red-600 font-medium">
                      {validationError}
                    </span>
                  ) : (
                    <span className="text-slate-400">
                      Catatan ini akan tercatat pada log aktivitas dan notifikasi.
                    </span>
                  )}
                  <span className="text-slate-400 font-mono">
                    {note.length}/1000
                  </span>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="h-9 px-4 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !note.trim()}
                  className={`h-9 px-4 rounded-lg text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs disabled:opacity-50 ${
                    isAccept
                      ? "bg-[#067647] hover:bg-[#05603a]"
                      : "bg-red-600 hover:bg-red-700"
                  }`}
                >
                  {isSubmitting
                    ? "Menyimpan..."
                    : isAccept
                      ? "Terima & Mulai Sesi"
                      : "Tolak Sesi"}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
