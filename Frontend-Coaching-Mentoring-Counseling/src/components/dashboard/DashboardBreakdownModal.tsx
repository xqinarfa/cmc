"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ApiSession } from "@/lib/api";
import { calculateJpSummary } from "@/lib/jpCalculations";

interface DashboardBreakdownModalProps {
  isOpen: boolean;
  onClose: () => void;
  sessions?: ApiSession[];
}

export function DashboardBreakdownModal({
  isOpen,
  onClose,
  sessions = [],
}: DashboardBreakdownModalProps) {
  const summary = calculateJpSummary(sessions);
  const completedOrActiveSessions = sessions.filter(
    (s) => s.status !== "cancelled",
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="breakdown-modal-title"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            transition={{ type: "spring", stiffness: 380, damping: 26 }}
            className="relative w-full max-w-[520px] bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 id="breakdown-modal-title" className="font-bold text-slate-900 text-sm">
                  Rincian Capaian 20 Jam Pelajaran (JP)
                </h3>
                <span className="text-[11px] text-slate-500">Tahun Anggaran 2026 · Standar BKN</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="size-7 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex flex-col gap-3 text-xs">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[11px] text-slate-500 block">Total Target</span>
                  <span className="text-base font-extrabold text-slate-900">{summary.targetJp} JP</span>
                </div>
                <div className="p-3 bg-blue-50 rounded-xl border border-blue-200">
                  <span className="text-[11px] text-blue-700 block">Tercapai</span>
                  <span className="text-base font-extrabold text-blue-800">{summary.totalJp} JP</span>
                </div>
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200">
                  <span className="text-[11px] text-amber-700 block">Sisa Kewajiban</span>
                  <span className="text-base font-extrabold text-amber-800">{summary.sisaJp} JP</span>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-2 max-h-60 overflow-y-auto">
                <span className="font-bold text-slate-800">Daftar Sesi Pengembangan Anda:</span>
                {completedOrActiveSessions.length === 0 ? (
                  <div className="p-4 rounded-lg border border-dashed border-slate-200 bg-slate-50/60 text-center text-slate-500">
                    Belum ada sesi pengembangan yang tercatat untuk akun Anda.
                  </div>
                ) : (
                  completedOrActiveSessions.map((item) => {
                    const jpValue = item.current_jp ?? 0;
                    const isVerified = item.status === "completed";
                    const formattedDate = item.scheduled_at
                      ? new Date(item.scheduled_at).toLocaleDateString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })
                      : "-";
                    return (
                      <div key={item.id} className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/60 flex items-center justify-between gap-2">
                        <div className="flex flex-col min-w-0">
                          <span className="font-semibold text-slate-900 truncate">{item.title}</span>
                          <span className="text-[10.5px] text-slate-500">
                            {formattedDate}
                            {item.practitioner?.full_name ? ` · ${item.practitioner.full_name}` : ""}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-bold text-blue-700 text-xs">{jpValue} JP</span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                              isVerified
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {isVerified ? "Terverifikasi" : "Berjalan"}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs transition-colors cursor-pointer"
              >
                Tutup Rincian
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
