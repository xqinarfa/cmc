"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, Loader2, Undo2, XCircle } from "lucide-react";

export type VerifikatorDecisionMode = "approve" | "return" | "cancel";

interface VerifikatorDecisionModalProps {
  isOpen: boolean;
  mode: VerifikatorDecisionMode;
  isPending?: boolean;
  sessionTitle?: string;
  isSubmitting?: boolean;
  onClose: () => void;
  onConfirm: (note: string) => void | Promise<void>;
}

export function VerifikatorDecisionModal({
  isOpen,
  mode,
  isPending = true,
  sessionTitle,
  isSubmitting = false,
  onClose,
  onConfirm,
}: VerifikatorDecisionModalProps) {
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setNote("");
      setError(null);
    }
  }, [isOpen, mode]);

  const isApprove = mode === "approve";
  const isReturn = mode === "return";
  const isRequired = !isApprove;

  const config = isApprove
    ? {
        icon: <CheckCircle2 className="size-6" strokeWidth={2} />,
        iconBg: "bg-emerald-100 text-emerald-700",
        title: isPending
          ? "Setujui Sesi & Terbitkan Sertifikat?"
          : "Setujui Sesi Lebih Awal?",
        description: isPending
          ? "Anda akan menyetujui hasil sesi ini dan menerbitkan sertifikat resmi bagi peserta."
          : "Sebagai Verifikator, Anda menyetujui sesi ini lebih awal dan menerbitkan sertifikat resmi bagi peserta.",
        label: "Keterangan / Catatan Verifikator (Opsional)",
        placeholder:
          "Contoh: Pelaksanaan sesi dan hasil capaian telah sesuai target kinerja.",
        submitLabel: isPending
          ? "Ya, Setujui & Terbitkan"
          : "Ya, Setujui Lebih Awal",
        submitClass: "bg-[#067647] hover:bg-[#05603a] text-white",
      }
    : isReturn
      ? {
          icon: <Undo2 className="size-6" strokeWidth={2} />,
          iconBg: "bg-amber-100 text-amber-700",
          title: "Kembalikan Sesi untuk Perbaikan?",
          description:
            "Sesi akan dikembalikan kepada Peserta dan Pendamping agar dapat memperbaiki hasil atau laporan pertemuan sebelum diajukan kembali.",
          label: "Keterangan / Alasan Pengembalian (Wajib)",
          placeholder:
            "Tuliskan hal yang perlu diperbaiki atau dilengkapi oleh Peserta / Pendamping...",
          submitLabel: "Kembalikan Sesi",
          submitClass: "bg-amber-600 hover:bg-amber-700 text-white",
        }
      : {
          icon: <XCircle className="size-6" strokeWidth={2} />,
          iconBg: "bg-red-100 text-red-700",
          title: isPending ? "Tolak Sesi Ini?" : "Batalkan Sesi Ini?",
          description:
            "Tindakan ini akan membatalkan/menolak sesi secara permanen dan menghentikan proses penerbitan sertifikat.",
          label: isPending
            ? "Keterangan / Alasan Penolakan (Wajib)"
            : "Keterangan / Alasan Pembatalan (Wajib)",
          placeholder:
            "Tuliskan alasan penolakan atau pembatalan sesi ini...",
          submitLabel: isPending ? "Ya, Tolak Sesi" : "Ya, Batalkan Sesi",
          submitClass: "bg-red-600 hover:bg-red-700 text-white",
        };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = note.trim();
    if (isRequired && !trimmed) {
      setError("Keterangan wajib diisi sebelum melanjutkan.");
      return;
    }
    setError(null);
    onConfirm(trimmed);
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
            <form onSubmit={handleSubmit}>
              <div className="p-6">
                <div className="flex items-start gap-3.5 mb-4">
                  <div
                    className={`size-11 rounded-full flex items-center justify-center shrink-0 ${config.iconBg}`}
                  >
                    {config.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-[#0f172a] text-base leading-snug">
                      {config.title}
                    </h3>
                    {sessionTitle && (
                      <p className="text-[11.5px] font-semibold text-[#0a2540] mt-0.5 truncate">
                        {sessionTitle}
                      </p>
                    )}
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      {config.description}
                    </p>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="verifikator-decision-note"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    {config.label}
                  </label>
                  <textarea
                    id="verifikator-decision-note"
                    rows={3}
                    value={note}
                    onChange={(e) => {
                      setNote(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder={config.placeholder}
                    className={`w-full p-2.5 rounded-lg border text-xs text-slate-800 focus:outline-none resize-none ${
                      error
                        ? "border-red-400 focus:border-red-500 bg-red-50/40"
                        : "border-slate-200 focus:border-[#0a2540]"
                    }`}
                  />
                  {error && (
                    <p className="text-[11px] font-medium text-red-600 mt-1">
                      {error}
                    </p>
                  )}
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
                  disabled={isSubmitting}
                  className={`h-9 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${config.submitClass}`}
                >
                  {isSubmitting && (
                    <Loader2 className="size-3.5 animate-spin" />
                  )}
                  <span>{config.submitLabel}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
