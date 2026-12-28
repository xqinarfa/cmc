"use client";

import { useState, useEffect, useRef } from "react";
import {
  Award,
  Check,
  ExternalLink,
  FileText,
  Loader2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  SIKPegawai,
  PractitionerCertificate,
  PegawaiPractitionerInfo,
  fetchPegawaiPractitionerInfo,
  updatePegawaiPractitioner,
  uploadPractitionerCertificate,
  deletePractitionerCertificate,
  resolveBackendFileUrl,
} from "@/lib/api/sik";

interface PractitionerConfigModalProps {
  pegawai: SIKPegawai | null;
  onClose: () => void;
  onUpdated: (info: PegawaiPractitionerInfo) => void;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function PractitionerConfigModal({
  pegawai,
  onClose,
  onUpdated,
}: PractitionerConfigModalProps) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingCertId, setDeletingCertId] = useState<string | null>(null);

  const [isCoach, setIsCoach] = useState(false);
  const [isMentor, setIsMentor] = useState(false);
  const [isConsultant, setIsConsultant] = useState(false);
  const [isAvailable, setIsAvailable] = useState(true);
  const [certificates, setCertificates] = useState<PractitionerCertificate[]>([]);

  // New certificate form fields
  const [certTitle, setCertTitle] = useState("");
  const [certDescription, setCertDescription] = useState("");
  const [certFile, setCertFile] = useState<File | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!pegawai) return;
    let isMounted = true;
    setLoading(true);
    setFeedback(null);
    setCertTitle("");
    setCertDescription("");
    setCertFile(null);

    // Initialize optimistically from row data
    setIsCoach(Boolean(pegawai.is_coach));
    setIsMentor(Boolean(pegawai.is_mentor));
    setIsConsultant(Boolean(pegawai.is_consultant));
    setIsAvailable(pegawai.is_practitioner_available ?? true);

    fetchPegawaiPractitionerInfo(pegawai.nip)
      .then((info) => {
        if (!isMounted || !info) return;
        setIsCoach(Boolean(info.is_coach));
        setIsMentor(Boolean(info.is_mentor));
        setIsConsultant(Boolean(info.is_consultant));
        setIsAvailable(info.is_practitioner_available ?? true);
        setCertificates(info.certificates || []);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [pegawai]);

  if (!pegawai) return null;

  const fullName = [
    pegawai.gelar_depan,
    pegawai.nama,
    pegawai.gelar_belakang ? `, ${pegawai.gelar_belakang}` : "",
  ]
    .filter(Boolean)
    .join(" ")
    .replace(" ,", ",");

  const hasAnyRole = isCoach || isMentor || isConsultant;

  const handleUploadCertificate = async (): Promise<PractitionerCertificate | null> => {
    if (!certTitle.trim()) {
      setFeedback({ type: "error", text: "Judul sertifikat wajib diisi." });
      return null;
    }
    if (!certDescription.trim()) {
      setFeedback({
        type: "error",
        text: "Deskripsi penjelasan sertifikat wajib diisi.",
      });
      return null;
    }
    if (!certFile) {
      setFeedback({
        type: "error",
        text: "Pilih file sertifikat terlebih dahulu (PDF/PNG/JPG/WEBP).",
      });
      return null;
    }

    setUploading(true);
    setFeedback(null);
    const res = await uploadPractitionerCertificate(pegawai.nip, {
      title: certTitle,
      description: certDescription,
      file: certFile,
    });
    setUploading(false);

    if (!res.success || !res.data) {
      setFeedback({ type: "error", text: res.message });
      return null;
    }

    const uploaded = res.data;
    const nextCerts = [uploaded, ...certificates];
    setCertificates(nextCerts);
    setCertTitle("");
    setCertDescription("");
    setCertFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setFeedback({
      type: "success",
      text: `Sertifikat "${uploaded.title}" berhasil diunggah.`,
    });

    onUpdated({
      nip: pegawai.nip,
      nama: fullName,
      unit_kerja: pegawai.unit_kerja || "",
      is_coach: isCoach,
      is_mentor: isMentor,
      is_consultant: isConsultant,
      is_practitioner_available: isAvailable,
      certificates: nextCerts,
    });
    return uploaded;
  };

  const handleDeleteCertificate = async (certId: string) => {
    setDeletingCertId(certId);
    setFeedback(null);
    const res = await deletePractitionerCertificate(pegawai.nip, certId);
    setDeletingCertId(null);

    if (!res.success) {
      setFeedback({ type: "error", text: res.message });
      return;
    }

    const nextCerts = certificates.filter((c) => c.id !== certId);
    setCertificates(nextCerts);
    setFeedback({ type: "success", text: "Sertifikat berhasil dihapus." });
    onUpdated({
      nip: pegawai.nip,
      nama: fullName,
      unit_kerja: pegawai.unit_kerja || "",
      is_coach: isCoach,
      is_mentor: isMentor,
      is_consultant: isConsultant,
      is_practitioner_available: isAvailable,
      certificates: nextCerts,
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);

    // If user filled certificate inputs and clicked Save directly, validate & upload first
    let currentCerts = certificates;
    if (certTitle.trim() || certDescription.trim() || certFile) {
      if (!certTitle.trim() || !certDescription.trim() || !certFile) {
        setSaving(false);
        setFeedback({
          type: "error",
          text: "Lengkapi Judul, Deskripsi, dan File sertifikat (atau kosongkan ketiganya jika belum ingin mengunggah).",
        });
        return;
      }
      const uploaded = await handleUploadCertificate();
      if (!uploaded) {
        setSaving(false);
        return;
      }
      currentCerts = [uploaded, ...certificates];
    }

    const res = await updatePegawaiPractitioner(pegawai.nip, {
      is_coach: isCoach,
      is_mentor: isMentor,
      is_consultant: isConsultant,
      is_practitioner_available: isAvailable,
    });

    setSaving(false);
    if (!res.success) {
      setFeedback({ type: "error", text: res.message });
      return;
    }

    const updatedInfo: PegawaiPractitionerInfo = res.data || {
      nip: pegawai.nip,
      nama: fullName,
      unit_kerja: pegawai.unit_kerja || "",
      is_coach: isCoach,
      is_mentor: isMentor,
      is_consultant: isConsultant,
      is_practitioner_available: isAvailable,
      certificates: currentCerts,
    };

    // Sync localStorage if the updated employee is the currently logged-in user
    try {
      const rawUser =
        localStorage.getItem("user") || localStorage.getItem("cmc_user");
      if (rawUser) {
        const parsed = JSON.parse(rawUser);
        if (parsed && parsed.nip === pegawai.nip) {
          const merged = {
            ...parsed,
            is_coach: updatedInfo.is_coach,
            is_mentor: updatedInfo.is_mentor,
            is_consultant: updatedInfo.is_consultant,
            is_practitioner_available: updatedInfo.is_practitioner_available,
          };
          localStorage.setItem("user", JSON.stringify(merged));
          localStorage.setItem("cmc_user", JSON.stringify(merged));
          window.dispatchEvent(
            new CustomEvent("cmc_user_updated", { detail: merged }),
          );
        }
      }
    } catch {}

    onUpdated(updatedInfo);
    onClose();
  };

  const roleOptions = [
    {
      key: "coach" as const,
      label: "Coach",
      criteria: "WI (Coach Center)",
      desc: "Widyaiswara / Coach Center — pendamping sesi Coaching untuk peningkatan kinerja & pemecahan masalah.",
      checked: isCoach,
      toggle: () => setIsCoach((v) => !v),
      activeStyle: "border-blue-600 bg-blue-50/70 ring-1 ring-blue-600",
      badgeStyle: "bg-blue-600 text-white",
      criteriaStyle: "bg-blue-50 text-blue-700 border-blue-200",
    },
    {
      key: "mentor" as const,
      label: "Mentor",
      criteria: "Sudah ikut CMC & Atasan",
      desc: "Pegawai/Atasan yang telah mengikuti CMC — pendamping sesi Mentoring untuk transfer pengetahuan & pengalaman.",
      checked: isMentor,
      toggle: () => setIsMentor((v) => !v),
      activeStyle: "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600",
      badgeStyle: "bg-emerald-600 text-white",
      criteriaStyle: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    {
      key: "consultant" as const,
      label: "Counselor",
      criteria: "PPK atau Psikolog",
      desc: "PPK atau Psikolog — pendamping sesi Counseling / konsultasi pengembangan diri & karier.",
      checked: isConsultant,
      toggle: () => setIsConsultant((v) => !v),
      activeStyle: "border-amber-600 bg-amber-50/70 ring-1 ring-amber-600",
      badgeStyle: "bg-amber-600 text-white",
      criteriaStyle: "bg-amber-50 text-amber-800 border-amber-200",
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-[16px] shadow-2xl border border-[#e2e6eb] overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-5 py-4 text-white flex items-center justify-between gap-3"
          style={{
            backgroundImage:
              "linear-gradient(134.65deg, rgb(10, 34, 68) 0%, rgb(13, 44, 84) 45%, rgb(11, 58, 107) 100%)",
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-9 rounded-[10px] bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <Award className="size-4.5 text-amber-300" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <h3 className="text-[15px] font-bold tracking-[-0.2px] leading-tight">
                Penetapan Praktisi CMC
              </h3>
              <p className="text-[11.5px] text-white/75 mt-0.5 truncate">
                {fullName} · <span className="font-mono">NIP {pegawai.nip}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[8px] bg-white/10 hover:bg-white/20 text-white/85 hover:text-white transition-colors cursor-pointer shrink-0"
            title="Tutup"
          >
            <X className="size-4" strokeWidth={2} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          {feedback && (
            <div
              className={`rounded-xl px-4 py-3 text-xs font-medium border ${
                feedback.type === "success"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-rose-50 border-rose-200 text-rose-800"
              }`}
            >
              {feedback.text}
            </div>
          )}

          {loading ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
              <Loader2 className="size-6 animate-spin text-[#0a2540]" />
              <span>Memuat data praktisi &amp; sertifikat...</span>
            </div>
          ) : (
            <>
              {/* 1. Pilihan Peran Praktisi (Multi-select) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    1. Pilih Peran Praktisi (Bisa pilih 1, 2, atau semua)
                  </label>
                  <span className="text-[11px] text-slate-500">
                    {[
                      isCoach && "Coach",
                      isMentor && "Mentor",
                      isConsultant && "Consultant",
                    ]
                      .filter(Boolean)
                      .join(", ") || "Belum dipilih"}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {roleOptions.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={item.toggle}
                      aria-pressed={item.checked}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                        item.checked
                          ? item.activeStyle
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="font-bold text-sm text-slate-900">
                          {item.label}
                        </span>
                        <span
                          className={`size-5 rounded-md flex items-center justify-center border transition-colors ${
                            item.checked
                              ? `${item.badgeStyle} border-transparent`
                              : "border-slate-300 bg-white text-transparent"
                          }`}
                        >
                          <Check className="size-3.5" />
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        <span
                          className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${item.criteriaStyle}`}
                        >
                          Kriteria: {item.criteria}
                        </span>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Status Ketersediaan Awal */}
              {hasAnyRole && (
                <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      Status Ketersediaan Praktisi
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Pegawai juga dapat mengubah status{" "}
                      <strong>Tersedia / Belum Tersedia</strong> secara dinamis
                      melalui menu navbar mereka.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isAvailable}
                    onClick={() => setIsAvailable((v) => !v)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer shrink-0 ${
                      isAvailable
                        ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                        : "bg-slate-200/80 text-slate-600 border-slate-300"
                    }`}
                  >
                    <span
                      className={`size-2 rounded-full ${
                        isAvailable ? "bg-emerald-500" : "bg-slate-400"
                      }`}
                    />
                    <span>{isAvailable ? "Tersedia" : "Belum Tersedia"}</span>
                  </button>
                </div>
              )}

              {/* 3. Upload Sertifikat (Bisa lebih dari 1) */}
              <div className="space-y-3 border-t border-slate-200 pt-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      2. Sertifikat Pendukung (Bisa lebih dari satu)
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Lengkapi judul, deskripsi penjelasan sertifikat, dan unggah
                      file PDF/gambar sertifikat.
                    </p>
                  </div>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                    {certificates.length} Sertifikat
                  </span>
                </div>

                {/* Upload Form Box */}
                <div className="p-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 space-y-3">
                  <div className="grid grid-cols-1 gap-3">
                    <div>
                      <label className="block text-[11.5px] font-semibold text-slate-700 mb-1">
                        Judul Sertifikat <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        value={certTitle}
                        onChange={(e) => setCertTitle(e.target.value)}
                        placeholder="Misal: Sertifikat Certified Executive Coach BNSP / ICF"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0a2540]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11.5px] font-semibold text-slate-700 mb-1">
                        Deskripsi / Penjelasan Sertifikat{" "}
                        <span className="text-rose-600">*</span>
                      </label>
                      <textarea
                        rows={2}
                        value={certDescription}
                        onChange={(e) => setCertDescription(e.target.value)}
                        placeholder="Jelaskan kompetensi, lembaga penerbit, atau masa berlaku sertifikat ini..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0a2540] resize-none"
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.webp"
                        onChange={(e) =>
                          setCertFile(e.target.files?.[0] || null)
                        }
                        className="flex-1 text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#0a2540] file:text-white hover:file:bg-[#13396b] file:cursor-pointer cursor-pointer bg-white border border-slate-200 rounded-xl pr-2"
                      />
                      <button
                        type="button"
                        onClick={handleUploadCertificate}
                        disabled={uploading}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        {uploading ? (
                          <>
                            <Loader2 className="size-3.5 animate-spin" />
                            <span>Mengunggah...</span>
                          </>
                        ) : (
                          <>
                            <Upload className="size-3.5" />
                            <span>Unggah Sertifikat</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Uploaded Certificates List */}
                {certificates.length > 0 ? (
                  <div className="space-y-2">
                    {certificates.map((cert) => (
                      <div
                        key={cert.id}
                        className="p-3.5 rounded-2xl border border-slate-200 bg-white flex items-start justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="size-9 rounded-xl bg-blue-50 text-blue-700 border border-blue-100 flex items-center justify-center shrink-0 mt-0.5">
                            <FileText className="size-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-xs text-slate-900">
                              {cert.title}
                            </div>
                            <p className="text-[11.5px] text-slate-600 mt-0.5 leading-relaxed">
                              {cert.description}
                            </p>
                            <div className="flex items-center gap-2 mt-1.5 text-[10.5px] text-slate-400">
                              <span className="truncate max-w-[220px]">
                                {cert.file_name}
                              </span>
                              <span>·</span>
                              <span>{formatBytes(cert.file_size)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={resolveBackendFileUrl(cert.file_url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition-colors"
                            title="Lihat / Unduh Sertifikat"
                          >
                            <ExternalLink className="size-3" />
                            <span>Lihat</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleDeleteCertificate(cert.id)}
                            disabled={deletingCertId === cert.id}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                            title="Hapus Sertifikat"
                          >
                            {deletingCertId === cert.id ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="size-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-4 text-xs text-slate-400 border border-slate-100 rounded-xl bg-slate-50/50">
                    Belum ada sertifikat yang diunggah untuk pegawai ini.
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50/80 border-t border-[#e2e6eb] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving || uploading}
            className="h-8.5 px-3.5 rounded-[8px] border border-[#e2e6eb] bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || uploading || loading}
            className="inline-flex items-center gap-1.5 h-8.5 px-4 rounded-[8px] bg-[#0a2244] hover:bg-[#13396b] text-white text-xs font-semibold transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <>
                <Award className="size-3.5" strokeWidth={2} />
                <span>Simpan Penetapan</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
