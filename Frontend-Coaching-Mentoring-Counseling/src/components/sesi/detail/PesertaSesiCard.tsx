"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, ShieldCheck, ShieldOff } from "lucide-react";
import type {
  ApiSession,
  ApiSessionPeserta,
  ApiSessionCertificate,
  ApiEmployeeJPSummary,
} from "@/lib/api";
import {
  calculateMeetingJpEligibility,
  MAX_MONTHLY_JP_PER_PERSON,
} from "@/lib/jpCalculations";

interface PesertaSesiCardProps {
  session?: ApiSession | null;
  canManageModerator?: boolean;
  practitionerRole?: string;
  isUpdatingModerator?: boolean;
  onSetModerator?: (pesertaId: string | null) => void;
  sessionCertificates?: ApiSessionCertificate[];
  myJpSummary?: ApiEmployeeJPSummary | null;
}

interface ParsedGroupPeserta {
  id?: string;
  no: number;
  name: string;
  nip?: string;
  current_jp?: number;
  target_jp?: number;
  role?: string;
  isModerator?: boolean;
}

function parseGroupPesertaFromNotes(notes?: string): ParsedGroupPeserta[] {
  if (!notes) return [];
  const lines = notes.split("\n");
  const list: ParsedGroupPeserta[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    const match = trimmed.match(
      /^(\d+)[\.\)]\s*(.+?)(?:\s*\((?:NIP:?\s*)?(\d+)\))?$/i,
    );
    if (match) {
      list.push({
        no: parseInt(match[1], 10),
        name: match[2].trim(),
        nip: match[3]?.trim(),
      });
    }
  }

  return list;
}

function getInitials(name?: string): string {
  if (!name) return "??";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

export default function PesertaSesiCard({
  session,
  canManageModerator = false,
  practitionerRole = "Coach / Mentor / Consultant",
  isUpdatingModerator = false,
  onSetModerator,
  sessionCertificates = [],
  myJpSummary = null,
}: PesertaSesiCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [pendingSwitchTarget, setPendingSwitchTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const isGroup = session?.session_format === "1-on-group";

  // Child session_peserta support from API
  const dbPesertaList: ApiSessionPeserta[] = session?.peserta_list || [];

  const isSessionCompleted =
    session?.status === "completed" || session?.status === "selesai";

  // Hitung JP peserta secara akurat:
  // - Jika sesi sudah disetujui Verifikator & sertifikat tersedia: gunakan jp_earned resmi dari sertifikat (0 jika kuota 4 JP/bln penuh)
  // - Jika sesi masih berjalan: hitung dari pertemuan selesai sambil menghormati jp_collected = 0 dari Backend
  //   dan memotong dengan sisa kuota bulanan pegawai (myJpSummary.remaining_monthly_jp) lintas sesi.
  const computeParticipantJp = (nip?: string, fallbackJp?: number): number => {
    const cleanNip = (nip || "").trim().toLowerCase();
    if (isSessionCompleted && sessionCertificates.length > 0 && cleanNip) {
      const cert = sessionCertificates.find(
        (c) => (c.peserta_nip || "").trim().toLowerCase() === cleanNip,
      );
      return cert ? Math.min(MAX_MONTHLY_JP_PER_PERSON, Math.max(0, cert.jp_earned)) : 0;
    }
    const pertemuanList = session?.pertemuan_list || [];
    if (pertemuanList.length > 0 && cleanNip) {
      const myNipClean = (myJpSummary?.nip || "").trim().toLowerCase();
      const remainingMonthlyJpByMonth =
        !isSessionCompleted && myNipClean && cleanNip === myNipClean && myJpSummary?.month
          ? { [myJpSummary.month]: myJpSummary.remaining_monthly_jp }
          : undefined;
      const eligibility = calculateMeetingJpEligibility(
        pertemuanList.map((m) => {
          const matchedNote = m.catatan_list?.find(
            (c) => c.nip && c.nip.trim().toLowerCase() === cleanNip,
          );
          return {
            id: m.id,
            meeting_number: m.meeting_number,
            scheduled_date: m.scheduled_date,
            isCompleted: Boolean(matchedNote),
            jpCollected:
              typeof matchedNote?.jp_collected === "number"
                ? matchedNote.jp_collected
                : undefined,
          };
        }),
        { remainingMonthlyJpByMonth },
      );
      return eligibility.eligibleJp;
    }
    return Math.min(MAX_MONTHLY_JP_PER_PERSON, Math.max(0, fallbackJp ?? 0));
  };

  const isMyQuotaFullForNip = (nip?: string): boolean => {
    if (!myJpSummary?.is_monthly_quota_reached || !nip || !myJpSummary.nip) {
      return false;
    }
    return nip.trim().toLowerCase() === myJpSummary.nip.trim().toLowerCase();
  };

  // Consolidated participants list
  let participantList: ParsedGroupPeserta[] = [];
  if (dbPesertaList.length > 0) {
    participantList = dbPesertaList.map((p, idx) => ({
      id: p.id,
      no: idx + 1,
      name: p.nama,
      nip: p.nip,
      current_jp: computeParticipantJp(p.nip, p.current_jp),
      target_jp: MAX_MONTHLY_JP_PER_PERSON,
      role: p.role_in_session,
      isModerator: Boolean(p.is_moderator),
    }));
  } else if (isGroup) {
    participantList = parseGroupPesertaFromNotes(session?.notes);
  }

  const activeModerator = dbPesertaList.find((p) => p.is_moderator);

  const handleRequestAssignModerator = (
    targetId: string,
    targetName: string,
  ) => {
    if (!onSetModerator) return;
    // Jika sudah ada moderator aktif lain di sesi ini, konfirmasi bahwa hak moderator lama akan otomatis dicabut
    if (activeModerator && activeModerator.id !== targetId) {
      setPendingSwitchTarget({ id: targetId, name: targetName });
      return;
    }
    onSetModerator(targetId);
  };

  // Determine main participant (Peserta Utama / Client)
  const primaryDbPeserta =
    dbPesertaList.find((p) => p.role_in_session === "utama") ||
    dbPesertaList[0];
  const mainClient = session?.client;

  const clientName =
    primaryDbPeserta?.nama || mainClient?.full_name || "Peserta Sesi";
  const clientNip = primaryDbPeserta?.nip || mainClient?.nip;
  const clientJabatan =
    primaryDbPeserta?.jabatan ||
    mainClient?.jabatan ||
    "Pegawai BPSDM / Kemenhub";
  const clientUnit =
    primaryDbPeserta?.unit_kerja ||
    mainClient?.unit_kerja ||
    mainClient?.satuan_kerja;
  const clientGolongan = mainClient?.pangkat_golongan;

  const currentJp = computeParticipantJp(
    clientNip,
    primaryDbPeserta?.current_jp ?? session?.current_jp ?? 0,
  );
  const targetJp = MAX_MONTHLY_JP_PER_PERSON;
  const progressPercent = Math.min(
    Math.round((currentJp / targetJp) * 100),
    100,
  );

  const totalParticipantsCount =
    participantList.length > 0 ? participantList.length : isGroup ? 2 : 1;
  const hasMultipleParticipants = participantList.length > 1;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="bg-white border border-[#e2e6eb] rounded-[10px] shadow-[0px_4px_12px_rgba(0,0,0,0.03)] p-5 w-full flex flex-col gap-4"
    >
      {/* Top Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-[#eef1f5]">
        <div className="flex items-center gap-2.5">
          <div className="size-8 rounded-lg bg-[#0a2540]/5 text-[#0a2540] flex items-center justify-center shrink-0">
            {isGroup ? (
              <svg
                className="size-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                />
              </svg>
            ) : (
              <svg
                className="size-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                />
              </svg>
            )}
          </div>
          <div>
            <h3 className="text-[14.5px] font-bold text-[#0f172a] leading-tight">
              Informasi Peserta Sesi
            </h3>
            <p className="text-[11.5px] text-[#64748b] mt-0.5">
              {isGroup
                ? `Setiap peserta melaporkan catatan untuk memperoleh JP`
                : "Pelaporan catatan pertemuan resmi untuk penambahan JP"}
            </p>
          </div>
        </div>

        {/* Badges */}
        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#ecfdf3] text-[#067647] border border-emerald-200">
            +2 JP / Pertemuan · Maks. 4 JP/Bln
          </span>
        </div>
      </div>

      {/* Main Participant Card (hanya ditampilkan jika peserta tunggal / 1 orang) */}
      {!hasMultipleParticipants && (
        <div className="bg-[#f8fafc] border border-[#e2e6eb] rounded-[8px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="size-11 rounded-full bg-[#0a2540] text-white font-bold text-[13px] flex items-center justify-center shrink-0 shadow-xs">
              {getInitials(clientName)}
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[14px] font-bold text-[#0f172a] truncate">
                  {clientName}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap text-[12px] text-[#64748b]">
                {clientNip && <span>NIP. {clientNip}</span>}
              </div>
            </div>
          </div>

          {/* JP Progress Box */}
          <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0 pl-0 sm:pl-4 border-t sm:border-t-0 sm:border-l border-[#e2e6eb] pt-3 sm:pt-0">
            <span className="text-[11px] font-semibold uppercase tracking-[0.3px] text-[#64748b]">
              Perolehan Jam Pelajaran
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[18px] font-extrabold text-[#067647]">
                {currentJp} / {targetJp} JP
              </span>
            </div>
            {!isSessionCompleted && isMyQuotaFullForNip(clientNip) && (
              <span className="text-[10.5px] font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                Kuota bulan ini 4/4 JP penuh
              </span>
            )}
            {isSessionCompleted && currentJp === 0 && (
              <span className="text-[10.5px] font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                Kuota 4 JP/bln terpenuhi di sesi lain
              </span>
            )}
            {!isGroup &&
              canManageModerator &&
              primaryDbPeserta?.id &&
              onSetModerator && (
                <div className="pt-1 flex items-center gap-2">
                  {primaryDbPeserta.is_moderator ? (
                    <button
                      type="button"
                      disabled={isUpdatingModerator}
                      onClick={() => onSetModerator(null)}
                      title="Cabut Moderator Sesi Ini"
                      aria-label="Cabut Moderator Sesi Ini"
                      className="h-8 px-2.5 rounded-lg bg-white border border-slate-300 hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-700 text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shadow-2xs whitespace-nowrap"
                    >
                      {isUpdatingModerator ? (
                        <Loader2 className="size-3.5 animate-spin shrink-0" />
                      ) : (
                        <ShieldOff
                          className="size-3.5 shrink-0"
                          strokeWidth={2}
                        />
                      )}
                      <span>
                        {isUpdatingModerator
                          ? "Menyimpan..."
                          : "Cabut Moderator"}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isUpdatingModerator}
                      onClick={() => onSetModerator(primaryDbPeserta.id)}
                      title="Tunjuk sebagai Moderator Sesi Ini"
                      aria-label="Tunjuk sebagai Moderator Sesi Ini"
                      className="h-8 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shadow-2xs whitespace-nowrap"
                    >
                      {isUpdatingModerator ? (
                        <Loader2 className="size-3.5 animate-spin shrink-0" />
                      ) : (
                        <ShieldCheck
                          className="size-3.5 shrink-0"
                          strokeWidth={2}
                        />
                      )}
                      <span>
                        {isUpdatingModerator
                          ? "Menyimpan..."
                          : "Jadikan Moderator"}
                      </span>
                    </button>
                  )}
                </div>
              )}
          </div>
        </div>
      )}

      {/* Group Participants Section (jika peserta lebih dari 1, menggunakan layout kartu yang konsisten) */}
      {hasMultipleParticipants && (
        <div className="flex flex-col gap-3">
          <div className="grid gap-3">
            {(isExpanded ? participantList : participantList.slice(0, 4)).map(
              (p) => (
                <div
                  key={p.id || p.no}
                  className="bg-[#f8fafc] border border-[#e2e6eb] rounded-[8px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                    <div className="size-11 rounded-full bg-[#0a2540] text-white font-bold text-[13px] flex items-center justify-center shrink-0 shadow-xs">
                      {getInitials(p.name)}
                    </div>
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[14px] font-bold text-[#0f172a] truncate">
                          {p.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap text-[12px] text-[#64748b]">
                        <span>{p.nip ? `NIP. ${p.nip}` : "Peserta Sesi"}</span>
                      </div>
                      {session?.pertemuan_list &&
                        session.pertemuan_list.length > 0 && (
                          <div className="flex items-center gap-1 flex-wrap mt-1">
                            {session.pertemuan_list.map((m) => {
                              const hasNote = m.catatan_list?.some(
                                (c) =>
                                  p.nip &&
                                  c.nip.trim().toLowerCase() ===
                                    p.nip.trim().toLowerCase(),
                              );
                              return (
                                <span
                                  key={m.id}
                                  title={`Pertemuan #${m.meeting_number}: ${
                                    hasNote
                                      ? "Catatan Terisi (+2 JP)"
                                      : "Belum Mengisi"
                                  }`}
                                  className={`text-[9.5px] px-1.5 py-0.5 rounded font-medium ${
                                    hasNote
                                      ? "bg-emerald-100 text-emerald-800 font-bold"
                                      : "bg-slate-200/70 text-slate-500"
                                  }`}
                                >
                                  P{m.meeting_number} {hasNote ? "✓" : "—"}
                                </span>
                              );
                            })}
                          </div>
                        )}
                    </div>
                  </div>

                  {/* JP Progress Box + Moderator Action (konsisten dengan kartu tunggal) */}
                  <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0 pl-0 sm:pl-4 border-t sm:border-t-0 sm:border-l border-[#e2e6eb] pt-3 sm:pt-0">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.3px] text-[#64748b]">
                      Perolehan Jam Pelajaran
                    </span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-[18px] font-extrabold text-[#067647]">
                        {p.current_jp ?? 0} / {targetJp} JP
                      </span>
                    </div>
                    {!isSessionCompleted && isMyQuotaFullForNip(p.nip) && (
                      <span className="text-[10.5px] font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                        Kuota bulan ini 4/4 JP penuh
                      </span>
                    )}
                    {isSessionCompleted && (p.current_jp ?? 0) === 0 && (
                      <span className="text-[10.5px] font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                        Kuota 4 JP/bln terpenuhi di sesi lain
                      </span>
                    )}
                    {canManageModerator && p.id && onSetModerator && (
                      <div className="pt-1 flex items-center gap-2">
                        {p.isModerator ? (
                          <button
                            type="button"
                            disabled={isUpdatingModerator}
                            onClick={() => onSetModerator(null)}
                            title="Cabut Moderator Sesi Ini"
                            aria-label="Cabut Moderator Sesi Ini"
                            className="h-8 px-2.5 rounded-lg bg-white border border-slate-300 hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-700 text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shadow-2xs whitespace-nowrap"
                          >
                            {isUpdatingModerator ? (
                              <Loader2 className="size-3.5 animate-spin shrink-0" />
                            ) : (
                              <ShieldOff
                                className="size-3.5 shrink-0"
                                strokeWidth={2}
                              />
                            )}
                            <span>
                              {isUpdatingModerator
                                ? "Menyimpan..."
                                : "Cabut Moderator"}
                            </span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isUpdatingModerator}
                            onClick={() =>
                              handleRequestAssignModerator(p.id!, p.name)
                            }
                            title={
                              activeModerator
                                ? `Pindahkan Moderator dari ${activeModerator.nama} ke ${p.name} (maks. 1 moderator per sesi)`
                                : `Tunjuk ${p.name} sebagai Moderator Sesi Ini`
                            }
                            aria-label={
                              activeModerator
                                ? `Pindahkan Moderator ke ${p.name}`
                                : `Tunjuk ${p.name} sebagai Moderator Sesi Ini`
                            }
                            className="h-8 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shadow-2xs whitespace-nowrap"
                          >
                            {isUpdatingModerator ? (
                              <Loader2 className="size-3.5 animate-spin shrink-0" />
                            ) : (
                              <ShieldCheck
                                className="size-3.5 shrink-0"
                                strokeWidth={2}
                              />
                            )}
                            <span>
                              {isUpdatingModerator
                                ? "Menyimpan..."
                                : activeModerator
                                  ? "Pindahkan Moderator"
                                  : "Jadikan Moderator"}
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ),
            )}
          </div>
        </div>
      )}

      {/* Konfirmasi Penggantian Moderator Sesi (1 Moderator per Sesi) */}
      <AnimatePresence>
        {pendingSwitchTarget && activeModerator && onSetModerator && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          >
            <div
              className="fixed inset-0"
              onClick={() => setPendingSwitchTarget(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ type: "spring", stiffness: 420, damping: 30 }}
              className="relative z-10 bg-white rounded-xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200"
            >
              <div className="p-5 flex flex-col gap-2">
                <h4 className="text-[15px] font-bold text-[#0f172a]">
                  Pindahkan Moderator Sesi?
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Hanya boleh ada <strong>1 moderator</strong> dalam setiap
                  sesi. Saat ini moderator sesi adalah{" "}
                  <strong>{activeModerator.nama}</strong>.
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Jika Anda menunjuk <strong>{pendingSwitchTarget.name}</strong>{" "}
                  sebagai moderator baru, maka hak moderator{" "}
                  <strong>{activeModerator.nama}</strong> pada sesi ini akan{" "}
                  <strong>otomatis dicabut</strong>.
                </p>
              </div>
              <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingSwitchTarget(null)}
                  className="h-8 px-3.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isUpdatingModerator}
                  onClick={() => {
                    const targetId = pendingSwitchTarget.id;
                    setPendingSwitchTarget(null);
                    onSetModerator(targetId);
                  }}
                  className="h-8 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Ya, Pindahkan Moderator
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
