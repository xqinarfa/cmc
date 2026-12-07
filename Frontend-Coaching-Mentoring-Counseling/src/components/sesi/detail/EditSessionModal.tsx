"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { ApiSession, UpdateSessionInput } from "@/lib/api";

interface EditSessionModalProps {
  isOpen: boolean;
  session: ApiSession | null;
  isSubmitting?: boolean;
  onClose: () => void;
  onSubmit: (input: UpdateSessionInput) => Promise<void> | void;
}

export function EditSessionModal({
  isOpen,
  session,
  isSubmitting = false,
  onClose,
  onSubmit,
}: EditSessionModalProps) {
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [objective, setObjective] = useState("");
  const [type, setType] = useState<"coaching" | "mentoring" | "counseling">(
    "coaching",
  );
  const [sessionFormat, setSessionFormat] = useState<"1-on-1" | "1-on-group">(
    "1-on-1",
  );
  const [targetJp, setTargetJp] = useState<number>(6);
  const [atasanNama, setAtasanNama] = useState("");
  const [atasanNip, setAtasanNip] = useState("");
  const [atasanJabatan, setAtasanJabatan] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (isOpen && session) {
      setTitle(session.title || "");
      setTopic(session.topic || "");
      setObjective(session.objective || "");
      const rawType = (session.type || "coaching").toLowerCase();
      setType(
        rawType === "mentoring"
          ? "mentoring"
          : rawType === "counseling"
            ? "counseling"
            : "coaching",
      );
      setSessionFormat(
        session.session_format === "1-on-group" ? "1-on-group" : "1-on-1",
      );
      setTargetJp(session.target_jp || 6);
      setAtasanNama(session.atasan_nama || "");
      setAtasanNip(session.atasan_nip || "");
      setAtasanJabatan(session.atasan_jabatan || "");
      setNotes(session.notes || "");
    }
  }, [isOpen, session]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSubmit({
      title: title.trim(),
      topic: topic.trim(),
      objective: objective.trim(),
      type,
      session_format: sessionFormat,
      target_jp: targetJp,
      atasan_nama: atasanNama.trim(),
      atasan_nip: atasanNip.trim(),
      atasan_jabatan: atasanJabatan.trim(),
      notes: notes.trim(),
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
          <motion.form
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
            onSubmit={handleSubmit}
            className="relative z-10 bg-white rounded-xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-[#0a2540] text-white text-[10px] font-bold uppercase tracking-wide">
                  Admin
                </span>
                <h3 className="font-bold text-[#0f172a] text-base">
                  Edit Data Sesi
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-slate-600 size-7 rounded-md flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-3.5 max-h-[72vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Judul Sesi *
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0a2540]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jenis Kegiatan
                  </label>
                  <select
                    value={type}
                    onChange={(e) =>
                      setType(
                        e.target.value as
                          | "coaching"
                          | "mentoring"
                          | "counseling",
                      )
                    }
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0a2540] bg-white"
                  >
                    <option value="coaching">Coaching</option>
                    <option value="mentoring">Mentoring</option>
                    <option value="counseling">Counseling</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Format Sesi
                  </label>
                  <select
                    value={sessionFormat}
                    onChange={(e) =>
                      setSessionFormat(
                        e.target.value as "1-on-1" | "1-on-group",
                      )
                    }
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0a2540] bg-white"
                  >
                    <option value="1-on-1">1-on-1 (Individu)</option>
                    <option value="1-on-group">1-on-Group (Kelompok)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Target JP
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={targetJp}
                    onChange={(e) =>
                      setTargetJp(Math.max(1, parseInt(e.target.value, 10) || 6))
                    }
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0a2540]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Topik Pembahasan
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0a2540]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tujuan / Objektif Sesi
                </label>
                <textarea
                  rows={2}
                  value={objective}
                  onChange={(e) => setObjective(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0a2540]"
                />
              </div>

              <div className="pt-2 border-t border-slate-100">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Verifikator (Atasan Langsung)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nama Verifikator
                    </label>
                    <input
                      type="text"
                      value={atasanNama}
                      onChange={(e) => setAtasanNama(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0a2540]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      NIP Verifikator
                    </label>
                    <input
                      type="text"
                      value={atasanNip}
                      onChange={(e) => setAtasanNip(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0a2540]"
                    />
                  </div>
                </div>
                <div className="mt-2.5">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jabatan Verifikator
                  </label>
                  <input
                    type="text"
                    value={atasanJabatan}
                    onChange={(e) => setAtasanJabatan(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0a2540]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan Sesi
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0a2540]"
                />
              </div>
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-4 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !title.trim()}
                className="h-9 px-4 rounded-lg bg-[#0a2540] text-white text-xs font-semibold hover:bg-[#13396b] cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? "Menyimpan..." : "Simpan Perubahan Sesi"}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
