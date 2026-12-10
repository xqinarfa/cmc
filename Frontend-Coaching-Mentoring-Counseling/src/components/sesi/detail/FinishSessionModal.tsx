"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CalendarClock, CheckCircle2, Loader2 } from "lucide-react";

export interface ScheduleFinishPayload {
  date: string;
  time: string;
  note: string;
  hasil?: FinishWithHasilPayload;
}

export interface FinishWithHasilPayload {
  hasil_coaching: string;
  hasil_tindak_lanjut: string;
  hasil_dampak_kinerja: string;
}

interface FinishSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (hasil?: FinishWithHasilPayload) => void | Promise<void>;
  onScheduleFinish?: (payload: ScheduleFinishPayload) => void | Promise<void>;
  initialMode?: "now" | "schedule";
  isSubmitting?: boolean;
  practitionerRole?: string;
  sessionCategory?: string;
  verifikatorName?: string;
  initialHasil?: string;
  initialTindakLanjut?: string;
  initialDampakKinerja?: string;
}

function getDefaultScheduleDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split("T")[0];
}

export function FinishSessionModal({
  isOpen,
  onClose,
  onConfirm,
  onScheduleFinish,
  initialMode = "now",
  isSubmitting = false,
  practitionerRole = "Coach / Mentor / Consultant",
  sessionCategory = "Coaching",
  verifikatorName = "Verifikator (Atasan Langsung)",
  initialHasil = "",
  initialTindakLanjut = "",
  initialDampakKinerja = "",
}: FinishSessionModalProps) {
  const [mode, setMode] = useState<"now" | "schedule">(initialMode);
  const [scheduleDate, setScheduleDate] = useState<string>(
    getDefaultScheduleDate,
  );
  const [scheduleTime, setScheduleTime] = useState<string>("16:00");
  const [scheduleNote, setScheduleNote] = useState<string>("");

  const [hasilCoaching, setHasilCoaching] = useState<string>(initialHasil);
  const [tindakLanjut, setTindakLanjut] = useState<string>(initialTindakLanjut);
  const [dampakKinerja, setDampakKinerja] = useState<string>(
    initialDampakKinerja,
  );
  const [hasilError, setHasilError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setScheduleDate(getDefaultScheduleDate());
      setScheduleTime("16:00");
      setScheduleNote("");
      setHasilCoaching(initialHasil || "");
      setTindakLanjut(initialTindakLanjut || "");
      setDampakKinerja(initialDampakKinerja || "");
      setHasilError(null);
    }
  }, [
    isOpen,
    initialMode,
    initialHasil,
    initialTindakLanjut,
    initialDampakKinerja,
  ]);

  const handleFinishNowSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanHasil = hasilCoaching.trim();
    const cleanTindak = tindakLanjut.trim();
    if (cleanHasil.length < 10) {
      setHasilError(
        `Ringkasan hasil ${sessionCategory} wajib diisi minimal 10 karakter.`,
      );
      return;
    }
    if (cleanTindak.length < 5) {
      setHasilError("Rencana tindak lanjut wajib diisi (minimal 5 karakter).");
      return;
    }
    setHasilError(null);
    void onConfirm({
      hasil_coaching: cleanHasil,
      hasil_tindak_lanjut: cleanTindak,
      hasil_dampak_kinerja: dampakKinerja.trim(),
    });
  };

  const handleScheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleDate || !onScheduleFinish) return;
    const cleanHasil = hasilCoaching.trim();
    const cleanTindak = tindakLanjut.trim();
    if (cleanHasil.length < 10) {
      setHasilError(
        `Ringkasan hasil ${sessionCategory} wajib diisi minimal 10 karakter.`,
      );
      return;
    }
    if (cleanTindak.length < 5) {
      setHasilError("Rencana tindak lanjut wajib diisi (minimal 5 karakter).");
      return;
    }
    setHasilError(null);
    onScheduleFinish({
      date: scheduleDate,
      time: scheduleTime || "16:00",
      note: scheduleNote.trim(),
      hasil: {
        hasil_coaching: cleanHasil,
        hasil_tindak_lanjut: cleanTindak,
        hasil_dampak_kinerja: dampakKinerja.trim(),
      },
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
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
            className="relative z-10 bg-white rounded-xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-hidden flex flex-col border border-slate-200"
          >
            {/* Mode Switcher (jika opsi penjadwalan tersedia) */}
            {onScheduleFinish && (
              <div className="px-6 pt-5 pb-0 shrink-0">
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setMode("now")}
                    className={`h-8 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      mode === "now"
                        ? "bg-[#0a2540] text-white shadow-2xs"
                        : "text-slate-600 hover:text-[#0a2540]"
                    }`}
                  >
                    <CheckCircle2 className="size-3.5" strokeWidth={2.2} />
                    <span>Selesaikan &amp; Lengkapi Hasil</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("schedule")}
                    className={`h-8 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      mode === "schedule"
                        ? "bg-amber-600 text-white shadow-2xs"
                        : "text-slate-600 hover:text-amber-700"
                    }`}
                  >
                    <CalendarClock className="size-3.5" strokeWidth={2.2} />
                    <span>Jadwalkan</span>
                  </button>
                </div>
              </div>
            )}

            {mode === "now" ? (
              <form
                onSubmit={handleFinishNowSubmit}
                className="flex flex-col overflow-hidden flex-1"
              >
                <div className="p-6 overflow-y-auto space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="size-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="size-5" strokeWidth={2} />
                    </div>
                    <div>
                      <h3 className="font-bold text-[#0f172a] text-base leading-tight">
                        {initialHasil?.trim()
                          ? `Perbarui Hasil & Selesaikan Sesi ${sessionCategory}`
                          : `Selesaikan Sesi & Lengkapi Hasil ${sessionCategory}`}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        Sebagai <strong>{practitionerRole}</strong>, lengkapi
                        hasil sesi di bawah agar langsung diteruskan ke{" "}
                        <strong>{verifikatorName}</strong> untuk verifikasi dan
                        penerbitan sertifikat.
                      </p>
                    </div>
                  </div>

                  {hasilError && (
                    <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                      {hasilError}
                    </div>
                  )}

                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="finish-hasil-coaching"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Ringkasan Hasil &amp; Capaian {sessionCategory}{" "}
                        <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        id="finish-hasil-coaching"
                        rows={3}
                        required
                        value={hasilCoaching}
                        onChange={(e) => setHasilCoaching(e.target.value)}
                        placeholder={`Tuliskan ringkasan capaian utama dari sesi ${sessionCategory} ini...`}
                        className="w-full p-2.5 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#0a2540] resize-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="finish-tindak-lanjut"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Rencana Tindak Lanjut{" "}
                        <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        id="finish-tindak-lanjut"
                        rows={2}
                        required
                        value={tindakLanjut}
                        onChange={(e) => setTindakLanjut(e.target.value)}
                        placeholder="Langkah konkret yang akan diterapkan peserta pasca sesi..."
                        className="w-full p-2.5 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#0a2540] resize-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="finish-dampak-kinerja"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Dampak terhadap Kinerja (Opsional)
                      </label>
                      <textarea
                        id="finish-dampak-kinerja"
                        rows={2}
                        value={dampakKinerja}
                        onChange={(e) => setDampakKinerja(e.target.value)}
                        placeholder="Manfaat yang diharapkan terhadap kinerja individu/unit kerja..."
                        className="w-full p-2.5 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#0a2540] resize-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={onClose}
                    className="h-9 px-4 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer disabled:opacity-60"
                  >
                    Kembali
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="h-9 px-4 rounded-lg bg-[#067647] text-white text-xs font-semibold hover:bg-[#05603a] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-xs"
                  >
                    {isSubmitting && (
                      <Loader2 className="size-3.5 animate-spin" />
                    )}
                    <span>
                      {initialHasil?.trim()
                        ? "Perbarui Hasil & Ajukan Verifikasi"
                        : "Simpan Hasil & Selesaikan Sesi"}
                    </span>
                  </button>
                </div>
              </form>
            ) : (
              <form
                onSubmit={handleScheduleSubmit}
                className="flex flex-col overflow-hidden flex-1"
              >
                <div className="p-6 overflow-y-auto space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                      <CalendarClock className="size-5" strokeWidth={2} />
                    </div>
                    <div>
                      <h3 className="font-bold text-[#0f172a] text-base leading-tight">
                        Jadwalkan Penyelesaian &amp; Lengkapi Hasil
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Tentukan rencana penutupan sesi sekaligus lengkapi hasil{" "}
                        {sessionCategory}.
                      </p>
                    </div>
                  </div>

                  {hasilError && (
                    <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                      {hasilError}
                    </div>
                  )}

                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="schedule-finish-date"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Tanggal Penyelesaian
                        </label>
                        <input
                          id="schedule-finish-date"
                          type="date"
                          required
                          value={scheduleDate}
                          onChange={(e) => setScheduleDate(e.target.value)}
                          className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#0a2540]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="schedule-finish-time"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Waktu (WIB)
                        </label>
                        <input
                          id="schedule-finish-time"
                          type="time"
                          required
                          value={scheduleTime}
                          onChange={(e) => setScheduleTime(e.target.value)}
                          className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#0a2540]"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="schedule-hasil-coaching"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Ringkasan Hasil &amp; Capaian {sessionCategory}{" "}
                        <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        id="schedule-hasil-coaching"
                        rows={3}
                        required
                        value={hasilCoaching}
                        onChange={(e) => setHasilCoaching(e.target.value)}
                        placeholder={`Tuliskan ringkasan capaian utama dari sesi ${sessionCategory} ini...`}
                        className="w-full p-2.5 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#0a2540] resize-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="schedule-tindak-lanjut"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Rencana Tindak Lanjut{" "}
                        <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        id="schedule-tindak-lanjut"
                        rows={2}
                        required
                        value={tindakLanjut}
                        onChange={(e) => setTindakLanjut(e.target.value)}
                        placeholder="Langkah konkret yang akan diterapkan peserta pasca sesi..."
                        className="w-full p-2.5 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#0a2540] resize-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="schedule-dampak-kinerja"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Dampak terhadap Kinerja (Opsional)
                      </label>
                      <textarea
                        id="schedule-dampak-kinerja"
                        rows={2}
                        value={dampakKinerja}
                        onChange={(e) => setDampakKinerja(e.target.value)}
                        placeholder="Manfaat yang diharapkan terhadap kinerja individu/unit kerja..."
                        className="w-full p-2.5 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#0a2540] resize-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="schedule-finish-note"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Catatan / Agenda Penutupan (Opsional)
                      </label>
                      <textarea
                        id="schedule-finish-note"
                        rows={2}
                        value={scheduleNote}
                        onChange={(e) => setScheduleNote(e.target.value)}
                        placeholder="Contoh: Review capaian akhir dan evaluasi tindak lanjut."
                        className="w-full p-2.5 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#0a2540] resize-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={onClose}
                    className="h-9 px-4 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer disabled:opacity-60"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || !scheduleDate}
                    className="h-9 px-4 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {isSubmitting && (
                      <Loader2 className="size-3.5 animate-spin" />
                    )}
                    <span>Simpan Jadwal &amp; Hasil Sesi</span>
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
