"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Award, ExternalLink, FileText, Search, X } from "lucide-react";
import {
  AvailablePractitioner,
  fetchAvailablePractitioners,
  resolveBackendFileUrl,
} from "@/lib/api/sik";

export interface SelectedPractitionerRoles {
  is_coach: boolean;
  is_mentor: boolean;
  is_consultant: boolean;
}

interface CoachSelectionModalProps {
  isOpen: boolean;
  searchTerm: string;
  onSearchTermChange: (term: string) => void;
  selectedCoach: string;
  selectedCoachId?: string;
  onSelectCoach: (
    coachName: string,
    coachId?: string,
    coachNip?: string,
    roles?: SelectedPractitionerRoles,
  ) => void;
  onClose: () => void;
  roleFilter?: "coaching" | "mentoring" | "counseling";
  unitKerjaNama?: string;
  excludedNips?: string[];
}

export default function CoachSelectionModal({
  isOpen,
  searchTerm,
  onSearchTermChange,
  selectedCoach,
  selectedCoachId,
  onSelectCoach,
  onClose,
  roleFilter = "coaching",
  excludedNips = [],
}: CoachSelectionModalProps) {
  const [practitioners, setPractitioners] = useState<AvailablePractitioner[]>(
    [],
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  // Load ONLY practitioners who are designated for roleFilter AND marked Tersedia
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setLoading(true);
    setError(null);

    const loadAvailable = async () => {
      try {
        const res = await fetchAvailablePractitioners({
          type: roleFilter,
          q: searchTerm,
          limit: 100,
        });
        if (isMounted) {
          setPractitioners(res.items || []);
        }
      } catch (err: unknown) {
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal memuat daftar praktisi tersedia",
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    const timer = setTimeout(loadAvailable, searchTerm ? 220 : 0);
    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [isOpen, roleFilter, searchTerm]);

  // Single body scroll-lock + Escape key handler
  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const excludedNipSet = useMemo(
    () => new Set(excludedNips.map((n) => (n || "").trim()).filter(Boolean)),
    [excludedNips],
  );

  // Strict client-side verification matching backend rules
  const filteredPractitioners = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return practitioners.filter((p) => {
      if (!p.is_practitioner_available) return false;
      if (roleFilter === "coaching" && !p.is_coach) return false;
      if (roleFilter === "mentoring" && !p.is_mentor) return false;
      if (roleFilter === "counseling" && !p.is_consultant) return false;

      if (!term) return true;
      const hay = [
        p.full_name,
        p.nama,
        p.nip,
        p.jabatan,
        p.unit_kerja,
        ...(p.certificates || []).map((c) => `${c.title} ${c.description}`),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(term);
    });
  }, [practitioners, roleFilter, searchTerm]);

  const roleLabel =
    roleFilter === "mentoring"
      ? "Mentor"
      : roleFilter === "counseling"
        ? "Consultant"
        : "Coach";

  const getInitials = (nama: string) => {
    if (!nama) return "PR";
    const parts = nama
      .replace(/,\s*.*$/, "")
      .trim()
      .split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="coach-selection-modal"
          role="dialog"
          aria-modal="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overscroll-none"
        >
          {/* Backdrop click to close */}
          <div
            className="fixed inset-0 bg-transparent cursor-pointer"
            onClick={onClose}
            aria-hidden="true"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
            className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col z-10 max-h-[90vh] overscroll-contain"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#0a2540] via-[#13396b] to-[#1e3a5f] p-6 text-white relative">
              <button
                type="button"
                onClick={onClose}
                className="absolute top-5 right-5 p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                title="Tutup Modal"
              >
                <X className="size-4" />
              </button>

              <div className="flex items-center gap-2 mb-1.5">
                <Award className="size-4 text-amber-400" />
                <span className="text-xs uppercase font-bold tracking-wider text-amber-400">
                  Praktisi Tersedia · {roleLabel}
                </span>
              </div>
              <h3 className="text-xl font-bold tracking-tight text-white">
                Pilih {roleLabel} Tersedia
              </h3>
              <p className="text-slate-200 text-xs leading-relaxed max-w-md mt-1">
                Menampilkan pegawai yang telah ditetapkan sebagai{" "}
                <strong>{roleLabel}</strong> dan sedang berstatus{" "}
                <strong>Tersedia</strong>.
              </p>
            </div>

            {/* Search Input */}
            <div className="p-6 pb-3 space-y-3">
              <div className="relative">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => onSearchTermChange(e.target.value)}
                  placeholder={`Cari nama ${roleLabel.toLowerCase()}, NIP, unit kerja, atau sertifikat...`}
                  className="w-full pl-10 pr-8 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0a2540] focus:bg-white transition-all"
                  autoFocus
                />
                <Search className="size-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => onSearchTermChange("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer p-1"
                  >
                    ✕
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  Ditemukan{" "}
                  <strong className="text-slate-900">
                    {filteredPractitioners.length}
                  </strong>{" "}
                  {roleLabel} berstatus Tersedia
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  Tersedia
                </span>
              </div>
            </div>

            {/* List of Available Practitioners */}
            <div className="flex-1 overflow-y-auto px-6 pb-6 space-y-2.5 max-h-[380px]">
              {loading && (
                <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-500">
                  <div className="size-8 rounded-full border-2 border-[#0a2540] border-t-transparent animate-spin" />
                  <p className="text-xs font-medium">
                    Memuat daftar {roleLabel} yang tersedia...
                  </p>
                </div>
              )}

              {!loading && error && (
                <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <span>⚠️</span>
                  <span>{error}</span>
                </div>
              )}

              {!loading && !error && filteredPractitioners.length === 0 && (
                <div className="py-10 text-center space-y-2">
                  <div className="size-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <Award className="size-6" />
                  </div>
                  <p className="text-sm font-bold text-slate-800">
                    Belum ada {roleLabel} yang berstatus Tersedia
                  </p>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                    {searchTerm
                      ? `Tidak ada ${roleLabel} yang cocok dengan pencarian "${searchTerm}".`
                      : `Pastikan pegawai sudah ditetapkan sebagai ${roleLabel} di menu Master Pegawai dan mengaktifkan status Tersedia.`}
                  </p>
                </div>
              )}

              {!loading &&
                !error &&
                filteredPractitioners.map((p) => {
                  const displayName = p.full_name || p.nama;
                  const cleanNip = (p.nip || "").trim();
                  const isExcludedAsParticipant =
                    Boolean(cleanNip) && excludedNipSet.has(cleanNip);
                  const isSelected =
                    !isExcludedAsParticipant &&
                    ((p.id && p.id === selectedCoachId) ||
                      (cleanNip && cleanNip === selectedCoachId) ||
                      displayName === selectedCoach);

                  const roles: { label: string; cls: string }[] = [];
                  if (p.is_coach) {
                    roles.push({
                      label: "Coach",
                      cls: "bg-blue-50 text-blue-700 border-blue-200",
                    });
                  }
                  if (p.is_mentor) {
                    roles.push({
                      label: "Mentor",
                      cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
                    });
                  }
                  if (p.is_consultant) {
                    roles.push({
                      label: "Consultant",
                      cls: "bg-amber-50 text-amber-800 border-amber-200",
                    });
                  }

                  return (
                    <div
                      key={p.id || p.nip}
                      aria-disabled={isExcludedAsParticipant}
                      onClick={() => {
                        if (isExcludedAsParticipant) return;
                        onSelectCoach(displayName, p.id || cleanNip, cleanNip, {
                          is_coach: p.is_coach,
                          is_mentor: p.is_mentor,
                          is_consultant: p.is_consultant,
                        });
                        onClose();
                      }}
                      className={`p-4 rounded-2xl border transition-all flex flex-col gap-2.5 group ${
                        isExcludedAsParticipant
                          ? "bg-slate-50 border-slate-200 opacity-65 cursor-not-allowed"
                          : isSelected
                            ? "bg-blue-50/70 border-blue-600 ring-1 ring-blue-600 cursor-pointer"
                            : "bg-white border-slate-200 hover:border-blue-300 hover:bg-slate-50/70 shadow-2xs cursor-pointer"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="size-10 rounded-full bg-gradient-to-br from-[#0a2540] to-blue-800 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs border border-white mt-0.5">
                            {getInitials(displayName)}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span
                              className={`font-bold text-xs sm:text-sm transition-colors truncate ${
                                isExcludedAsParticipant
                                  ? "text-slate-600"
                                  : "text-slate-900 group-hover:text-blue-700"
                              }`}
                            >
                              {displayName}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              {roles.map((r) => (
                                <span
                                  key={r.label}
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${r.cls}`}
                                >
                                  {r.label}
                                </span>
                              ))}
                              {isExcludedAsParticipant ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                                  Sudah menjadi Peserta
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  <span className="size-1.5 rounded-full bg-emerald-500" />
                                  Tersedia
                                </span>
                              )}
                            </div>
                            <span className="text-[11.5px] text-slate-600 truncate mt-1">
                              {p.jabatan || "Pegawai ASN"}
                              {p.unit_kerja ? ` · ${p.unit_kerja}` : ""}
                            </span>
                            <span className="text-[10.5px] text-slate-400 font-mono mt-0.5">
                              NIP: {cleanNip || "-"}
                            </span>
                          </div>
                        </div>

                        <div className="shrink-0 flex items-center gap-2 pt-1">
                          {isExcludedAsParticipant ? (
                            <span className="text-[11px] font-semibold text-rose-600">
                              Tidak dapat dipilih
                            </span>
                          ) : (
                            <>
                              {isSelected && (
                                <span className="text-xs font-bold text-blue-700 hidden sm:inline">
                                  Terpilih
                                </span>
                              )}
                              <div
                                className={`size-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                                  isSelected
                                    ? "bg-blue-600 border-blue-600"
                                    : "border-slate-300 group-hover:border-blue-400"
                                }`}
                              >
                                {isSelected && (
                                  <div className="size-2 rounded-full bg-white" />
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Uploaded Certificates Preview */}
                      {p.certificates && p.certificates.length > 0 && (
                        <div
                          className="pt-2.5 border-t border-slate-100 space-y-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="text-[10.5px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                            <FileText className="size-3 text-blue-600" />
                            <span>Sertifikat ({p.certificates.length})</span>
                          </div>
                          <div className="space-y-1">
                            {p.certificates.map((cert) => (
                              <div
                                key={cert.id}
                                className="flex items-start justify-between gap-2 bg-slate-50/90 border border-slate-200/80 rounded-xl px-2.5 py-1.5 text-[11px]"
                              >
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-800 truncate">
                                    {cert.title}
                                  </div>
                                  {cert.description && (
                                    <div className="text-slate-500 text-[10.5px] line-clamp-2">
                                      {cert.description}
                                    </div>
                                  )}
                                </div>
                                {cert.file_url && (
                                  <a
                                    href={resolveBackendFileUrl(cert.file_url)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-blue-700 hover:underline shrink-0 pt-0.5"
                                  >
                                    <span>Lihat</span>
                                    <ExternalLink className="size-3" />
                                  </a>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                Filter aktif:{" "}
                <strong className="text-slate-800">{roleLabel} Tersedia</strong>
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold transition-colors cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
