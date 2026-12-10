"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { Meeting } from "@/lib/sessionData";

interface MeetingDetailModalProps {
  meeting: Meeting | null;
  onClose: () => void;
  sessionId?: string;
  isParticipant?: boolean;
  isPractitioner?: boolean;
  isSessionModerator?: boolean;
  isAdmin?: boolean;
  currentUserNip?: string;
  canEditMeeting?: boolean;
  onDeleteReport?: (meeting: Meeting, targetNip?: string) => void | Promise<void>;
}

export function MeetingDetailModal({
  meeting,
  onClose,
  sessionId,
  isParticipant = false,
  isPractitioner = false,
  isSessionModerator = false,
  isAdmin = false,
  currentUserNip,
  canEditMeeting = true,
  onDeleteReport,
}: MeetingDetailModalProps) {
  const router = useRouter();
  const [selectedTabIdx, setSelectedTabIdx] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const normalizeNip = (v?: string) =>
    v ? String(v).trim().replace(/\s+/g, "").toLowerCase() : "";

  const participantNotes = meeting?.participantNotes || [];
  const hasMultipleParticipants = participantNotes.length > 1;
  const activeParticipant =
    hasMultipleParticipants && participantNotes[selectedTabIdx]
      ? participantNotes[selectedTabIdx]
      : null;

  const isOwnParticipantTab = Boolean(
    isParticipant &&
      activeParticipant &&
      currentUserNip &&
      normalizeNip(activeParticipant.nip) === normalizeNip(currentUserNip),
  );
  const canAssistOthers =
    isAdmin || ((isPractitioner || isSessionModerator) && canEditMeeting);

  const currentTopicSummary = activeParticipant
    ? activeParticipant.pembahasan || activeParticipant.tujuan
    : meeting?.topicSummary;
  const currentFeedback = activeParticipant
    ? activeParticipant.umpanBalik
    : meeting?.feedback;
  const currentNextSteps = activeParticipant
    ? activeParticipant.rencanaTindakLanjut
    : meeting?.nextSteps;

  return (
    <AnimatePresence>
      {meeting && (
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
            className="relative z-10 bg-white rounded-xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200"
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <span
                  className={`size-2.5 rounded-full ${
                    meeting.status === "lengkap"
                      ? "bg-emerald-500"
                      : meeting.status === "draft"
                      ? "bg-amber-500"
                      : "bg-slate-400"
                  }`}
                />
                <h3 className="font-bold text-[#0f172a] text-base">
                  Detail Pertemuan #{meeting.number}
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

            {/* Modal Body */}
            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div>
                <span className="text-xs font-semibold uppercase text-slate-500 tracking-wider">
                  Topik &amp; Agenda
                </span>
                <p className="text-sm font-medium text-[#0f172a] mt-0.5">
                  {meeting.title}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200/60">
                <div>
                  <span className="text-slate-500">Waktu &amp; Moda:</span>
                  <p className="font-semibold text-slate-800 mt-0.5">
                    {meeting.dateStr}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Status Capaian:</span>
                  <p className="font-semibold text-slate-800 mt-0.5">
                    {meeting.statusLabel}
                  </p>
                </div>
              </div>

              {/* Multiple Participant Tabs (if 1-on-group session) */}
              {hasMultipleParticipants && (
                <div className="flex flex-col gap-2 pt-1 border-t border-slate-100">
                  <span className="text-[11.5px] font-bold text-slate-700">
                    Pilih Catatan Peserta:
                  </span>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {participantNotes.map((pn, idx) => (
                      <button
                        key={pn.nip}
                        type="button"
                        onClick={() => setSelectedTabIdx(idx)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
                          selectedTabIdx === idx
                            ? "bg-[#0a2540] text-white shadow-xs"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        {pn.nama.split(" ")[0]} {pn.isCompleted ? "✓ (2 JP)" : "⏳"}
                      </button>
                    ))}
                  </div>

                  {activeParticipant && (
                    <div className="flex items-center justify-between text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200">
                      <span className="font-semibold text-[#0f172a]">
                        {activeParticipant.nama}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10.5px] font-bold ${
                          activeParticipant.isCompleted
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {activeParticipant.isCompleted ? "+2 JP Tercatat" : "Belum Mengisi"}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Note Content */}
              {activeParticipant && !activeParticipant.isCompleted ? (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 text-xs text-amber-900 flex flex-col gap-2">
                  <p>
                    <strong>{activeParticipant.nama}</strong> belum menambahkan catatan pelaksanaan untuk Pertemuan #{meeting.number}.
                  </p>
                  {(isOwnParticipantTab && canEditMeeting) || canAssistOthers ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        const targetParam =
                          canAssistOthers && activeParticipant?.nip
                            ? `&targetNip=${encodeURIComponent(activeParticipant.nip)}`
                            : "";
                        router.push(
                          sessionId
                            ? `/sesi/detail/catat?sessionId=${sessionId}&pertemuan=${meeting.number}&meetingId=${meeting.id}${targetParam}`
                            : `/sesi/detail/catat?pertemuan=${meeting.number}&meetingId=${meeting.id}${targetParam}`
                        );
                      }}
                      className="self-start px-3 py-1.5 rounded-md bg-[#0a2540] text-white font-semibold text-xs hover:bg-[#13396b] cursor-pointer"
                    >
                      {canAssistOthers && !isOwnParticipantTab
                        ? `+ Isi Laporan ${activeParticipant.nama.split(" ")[0]}`
                        : "+ Isi Catatan Anda"}
                    </button>
                  ) : (
                    <p className="text-[11px] text-amber-800/90">
                      Setiap peserta hanya dapat mengisi laporan pertemuan miliknya sendiri.
                    </p>
                  )}
                </div>
              ) : (
                <>
                  {currentTopicSummary && (
                    <div>
                      <span className="text-xs font-semibold text-slate-500">Ringkasan Diskusi</span>
                      <p className="text-xs text-slate-700 mt-1 leading-relaxed bg-white border border-slate-200 rounded-md p-2.5">
                        {currentTopicSummary}
                      </p>
                    </div>
                  )}

                  {currentFeedback && (
                    <div>
                      <span className="text-xs font-semibold text-slate-500">
                        Umpan Balik Coach
                      </span>
                      <p className="text-xs text-slate-700 mt-1 leading-relaxed bg-emerald-50/50 border border-emerald-200/60 rounded-md p-2.5">
                        {currentFeedback}
                      </p>
                    </div>
                  )}

                  {currentNextSteps && (
                    <div>
                      <span className="text-xs font-semibold text-slate-500">
                        Rencana Tindak Lanjut
                      </span>
                      <p className="text-xs text-slate-700 mt-1 leading-relaxed bg-blue-50/50 border border-blue-200/60 rounded-md p-2.5">
                        {currentNextSteps}
                      </p>
                    </div>
                  )}
                </>
              )}

              {meeting.status === "pending" && !hasMultipleParticipants && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800">
                  {isParticipant
                    ? "Pertemuan ini belum memiliki catatan pelaksanaan. Anda dapat mengisi formulir catat pertemuan untuk mengklaim JP."
                    : "Peserta belum mengisi laporan pelaksanaan untuk pertemuan ini."}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete(false);
                  onClose();
                }}
                className="h-9 px-4 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
              >
                Tutup
              </button>

              {onDeleteReport &&
                ((isParticipant &&
                  canEditMeeting &&
                  meeting.currentUserCompleted &&
                  (!hasMultipleParticipants || isOwnParticipantTab)) ||
                  (isAdmin &&
                    (activeParticipant
                      ? activeParticipant.isCompleted
                      : meeting.status === "lengkap"))) &&
                (confirmDelete ? (
                  <span className="h-9 px-3 rounded-lg bg-red-50 border border-red-200 text-[#b42318] text-xs font-medium inline-flex items-center gap-2">
                    <span>Hapus laporan?</span>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDelete(false);
                        const nipArg = isAdmin
                          ? activeParticipant?.nip ||
                            meeting.participantNotes?.[0]?.nip
                          : undefined;
                        void onDeleteReport(meeting, nipArg);
                      }}
                      className="font-bold underline cursor-pointer"
                    >
                      Ya
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="text-slate-600 cursor-pointer"
                    >
                      Batal
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="h-9 px-3.5 rounded-lg bg-white border border-red-200 text-[#b42318] text-xs font-semibold hover:bg-red-50 cursor-pointer"
                  >
                    Hapus Laporan
                  </button>
                ))}

              {((isParticipant && canEditMeeting) || canAssistOthers) && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDelete(false);
                    onClose();
                    const targetParam =
                      canAssistOthers && activeParticipant?.nip
                        ? `&targetNip=${encodeURIComponent(activeParticipant.nip)}`
                        : "";
                    router.push(
                      sessionId
                        ? `/sesi/detail/catat?sessionId=${sessionId}&pertemuan=${meeting.number}&meetingId=${meeting.id}${targetParam}`
                        : `/sesi/detail/catat?pertemuan=${meeting.number}&meetingId=${meeting.id}${targetParam}`
                    );
                  }}
                  className="h-9 px-4 rounded-lg bg-[#0a2540] text-white text-xs font-semibold hover:bg-[#13396b] cursor-pointer"
                >
                  {canAssistOthers
                    ? activeParticipant
                      ? `Isi / Edit Laporan ${activeParticipant.nama.split(" ")[0]}`
                      : "Isi / Edit Laporan Peserta"
                    : hasMultipleParticipants
                      ? "Isi / Ubah Laporan Anda"
                      : meeting.currentUserCompleted
                        ? "Ubah Laporan Anda"
                        : "Formulir Catat Pertemuan"}
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
