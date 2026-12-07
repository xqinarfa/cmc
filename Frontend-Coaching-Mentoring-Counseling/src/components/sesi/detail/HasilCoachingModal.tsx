"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface HasilCoachingModalProps {
  isOpen: boolean;
  sessionCategory?: string;
  sessionTitle?: string;
  verifikatorName?: string;
  initialHasil?: string;
  initialTindakLanjut?: string;
  initialDampakKinerja?: string;
  isSubmitting?: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    hasil_coaching: string;
    hasil_tindak_lanjut: string;
    hasil_dampak_kinerja: string;
  }) => void | Promise<void>;
}

export function HasilCoachingModal({
  isOpen,
  sessionCategory = "Coaching",
  sessionTitle,
  verifikatorName = "Verifikator (Atasan Langsung)",
  initialHasil = "",
  initialTindakLanjut = "",
  initialDampakKinerja = "",
  isSubmitting = false,
  onClose,
  onSubmit,
}: HasilCoachingModalProps) {
  const [hasilCoaching, setHasilCoaching] = useState(initialHasil);
  const [tindakLanjut, setTindakLanjut] = useState(initialTindakLanjut);
  const [dampakKinerja, setDampakKinerja] = useState(initialDampakKinerja);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setHasilCoaching(initialHasil || "");
      setTindakLanjut(initialTindakLanjut || "");
      setDampakKinerja(initialDampakKinerja || "");
      setErrorMsg(null);
    }
  }, [isOpen, initialHasil, initialTindakLanjut, initialDampakKinerja]);

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanHasil = hasilCoaching.trim();
    const cleanTindak = tindakLanjut.trim();
    if (cleanHasil.length < 10) {
      setErrorMsg(
        `Ringkasan hasil ${sessionCategory} wajib diisi minimal 10 karakter.`,
      );
      return;
    }
    if (cleanTindak.length < 5) {
      setErrorMsg("Rencana tindak lanjut wajib diisi (minimal 5 karakter).");
      return;
    }
    setErrorMsg(null);
    void onSubmit({
      hasil_coaching: cleanHasil,
      hasil_tindak_lanjut: cleanTindak,
      hasil_dampak_kinerja: dampakKinerja.trim(),
    });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
        >
          <div className="fixed inset-0" onClick={isSubmitting ? undefined : onClose} />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: "spring", stiffness: 380, damping: 28 }}
            className="relative z-10 bg-white rounded-xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200"
          >
            <div className="px-6 py-4 bg-[#0a2540] text-white flex items-start justify-between gap-3">
              <div>
                <h3 className="font-bold text-base">
                  Isi Hasil {sessionCategory} Peserta
                </h3>
                <p className="text-xs text-blue-200 mt-0.5 leading-relaxed">
                  {sessionTitle ? `Sesi: ${sessionTitle} · ` : ""}
                  Hasil ini akan ditinjau oleh{" "}
                  <strong className="text-white">{verifikatorName}</strong>{" "}
                  untuk verifikasi dan penerbitan sertifikat.
                </p>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className="text-white/70 hover:text-white text-sm cursor-pointer disabled:opacity-40"
                aria-label="Tutup modal hasil coaching"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirm} className="p-6 flex flex-col gap-4">
              {errorMsg && (
                <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                  {errorMsg}
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="hasil-coaching-input"
                  className="text-xs font-bold text-[#0f172a]"
                >
                  Ringkasan Hasil &amp; Capaian {sessionCategory}{" "}
                  <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="hasil-coaching-input"
                  rows={4}
                  required
                  value={hasilCoaching}
                  onChange={(e) => setHasilCoaching(e.target.value)}
                  placeholder={`Tuliskan poin pembelajaran utama, pemahaman baru, atau solusi yang diperoleh dari sesi ${sessionCategory} ini...`}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-xs text-slate-800 focus:outline-none focus:border-[#0a2540] focus:ring-2 focus:ring-[#0a2540]/10 resize-y"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="hasil-tindak-lanjut-input"
                  className="text-xs font-bold text-[#0f172a]"
                >
                  Rencana Tindak Lanjut &amp; Penerapan di Unit Kerja{" "}
                  <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="hasil-tindak-lanjut-input"
                  rows={3}
                  required
                  value={tindakLanjut}
                  onChange={(e) => setTindakLanjut(e.target.value)}
                  placeholder="Langkah konkret yang akan diterapkan di pekerjaan/unit kerja beserta target waktunya..."
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-xs text-slate-800 focus:outline-none focus:border-[#0a2540] focus:ring-2 focus:ring-[#0a2540]/10 resize-y"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="hasil-dampak-input"
                  className="text-xs font-bold text-[#0f172a]"
                >
                  Dampak terhadap Kompetensi &amp; Kinerja{" "}
                  <span className="text-slate-400 font-normal">(opsional)</span>
                </label>
                <textarea
                  id="hasil-dampak-input"
                  rows={2}
                  value={dampakKinerja}
                  onChange={(e) => setDampakKinerja(e.target.value)}
                  placeholder="Misal: Mempercepat proses analisis kebijakan, meningkatkan koordinasi tim..."
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-xs text-slate-800 focus:outline-none focus:border-[#0a2540] focus:ring-2 focus:ring-[#0a2540]/10 resize-y"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  className="h-9 px-4 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-9 px-4 rounded-lg bg-[#067647] hover:bg-[#05603a] text-white text-xs font-semibold cursor-pointer disabled:opacity-60 shadow-xs"
                >
                  {isSubmitting
                    ? "Menyimpan..."
                    : "Simpan & Ajukan ke Verifikator"}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
