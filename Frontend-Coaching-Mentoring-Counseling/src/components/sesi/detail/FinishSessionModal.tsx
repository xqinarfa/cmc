"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CalendarClock, CheckCircle2, Loader2 } from "lucide-react";

export interface ScheduleFinishPayload {
  date: string;
  time: string;
  note: string;
}

interface FinishSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  onScheduleFinish?: (payload: ScheduleFinishPayload) => void | Promise<void>;
  initialMode?: "now" | "schedule";
  isSubmitting?: boolean;
  practitionerRole?: string;
  verifikatorName?: string;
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
  verifikatorName = "Verifikator (Atasan Langsung)",
}: FinishSessionModalProps) {
  const [mode, setMode] = useState<"now" | "schedule">(initialMode);
  const [scheduleDate, setScheduleDate] = useState<string>(
    getDefaultScheduleDate,
  );
  const [scheduleTime, setScheduleTime] = useState<string>("16:00");
  const [scheduleNote, setScheduleNote] = useState<string>("");

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setScheduleDate(getDefaultScheduleDate());
      setScheduleTime("16:00");
      setScheduleNote("");
    }
  }, [isOpen, initialMode]);

  const handleScheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleDate || !onScheduleFinish) return;
    onScheduleFinish({
      date: scheduleDate,
      time: scheduleTime || "16:00",
      note: scheduleNote.trim(),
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
          <div className="fixed inset-0" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
            className="relative z-10 bg-white rounded-xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200"
          >
            {/* Mode Switcher (jika opsi penjadwalan tersedia) */}
            {onScheduleFinish && (
              <div className="px-6 pt-5 pb-0">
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
                    <span>Selesaikan Sekarang</span>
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
              <>
                <div className="p-6 text-center">
                  <div className="size-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4">
                    <CheckCircle2 className="size-6" strokeWidth={2} />
                  </div>
                  <h3 className="font-bold text-[#0f172a] text-lg">
                    Tandai Sesi Selesai &amp; Minta Hasil Peserta?
                  </h3>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                    Sebagai <strong>{practitionerRole}</strong>, Anda menandai
                    bahwa seluruh rangkaian pertemuan pada sesi ini telah
                    selesai dilaksanakan. Setelah ini,{" "}
                    <strong>Peserta diharuskan mengisi Hasil Coaching</strong>{" "}
                    yang kemudian otomatis diteruskan ke{" "}
                    <strong>{verifikatorName}</strong> untuk ditinjau,
                    disetujui, dan diterbitkan <strong>sertifikat</strong>{" "}
                    resminya.
                  </p>
                </div>

                <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={onClose}
                    className="h-9 px-4 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer disabled:opacity-60"
                  >
                    Kembali
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={onConfirm}
                    className="h-9 px-4 rounded-lg bg-[#0a2540] text-white text-xs font-semibold hover:bg-[#13396b] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {isSubmitting && (
                      <Loader2 className="size-3.5 animate-spin" />
                    )}
                    <span>Ya, Tandai Sesi Selesai</span>
                  </button>
                </div>
              </>
            ) : (
              <form onSubmit={handleScheduleSubmit}>
                <div className="p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="size-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                      <CalendarClock className="size-5" strokeWidth={2} />
                    </div>
                    <div>
                      <h3 className="font-bold text-[#0f172a] text-base leading-tight">
                        Jadwalkan Penyelesaian Sesi
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Tentukan rencana tanggal penutupan sesi bersama peserta.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3.5">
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
                        htmlFor="schedule-finish-note"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Catatan / Agenda Penutupan (Opsional)
                      </label>
                      <textarea
                        id="schedule-finish-note"
                        rows={3}
                        value={scheduleNote}
                        onChange={(e) => setScheduleNote(e.target.value)}
                        placeholder="Contoh: Review capaian akhir, evaluasi tindak lanjut, dan persiapan pengisian hasil sesi."
                        className="w-full p-2.5 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#0a2540] resize-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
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
                    <span>Simpan Jadwal Penyelesaian</span>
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
