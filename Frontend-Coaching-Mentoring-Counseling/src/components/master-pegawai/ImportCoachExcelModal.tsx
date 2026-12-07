"use client";

import React, { useState, useRef } from "react";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import {
  getPractitionerImportTemplateUrl,
  importPractitionersExcel,
  type PractitionerImportSummary,
} from "@/lib/api/sik";

interface ImportCoachExcelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImported: (summary: PractitionerImportSummary) => void;
}

export default function ImportCoachExcelModal({
  isOpen,
  onClose,
  onImported,
}: ImportCoachExcelModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [summary, setSummary] = useState<PractitionerImportSummary | null>(
    null,
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setErrorMsg(null);
    setSummary(null);
    if (file) {
      const lower = file.name.toLowerCase();
      if (!lower.endsWith(".xlsx") && !lower.endsWith(".csv")) {
        setErrorMsg("Format file harus Excel (.xlsx) atau CSV (.csv).");
        setSelectedFile(null);
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setErrorMsg("Pilih file Excel (.xlsx) atau CSV terlebih dahulu.");
      return;
    }
    setIsUploading(true);
    setErrorMsg(null);
    const res = await importPractitionersExcel(selectedFile);
    setIsUploading(false);

    if (!res.success || !res.data) {
      setErrorMsg(res.message || "Gagal mengimpor data Coach.");
      return;
    }

    setSummary(res.data);
    onImported(res.data);
  };

  const handleCloseModal = () => {
    if (isUploading) return;
    setSelectedFile(null);
    setErrorMsg(null);
    setSummary(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={handleCloseModal} />
      <div className="relative z-10 w-full max-w-2xl bg-white rounded-[16px] shadow-2xl border border-[#e2e6eb] overflow-hidden flex flex-col max-h-[88vh]">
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
              <FileSpreadsheet className="size-4.5 text-emerald-300" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <h3 className="text-[15px] font-bold leading-tight tracking-[-0.2px]">
                Impor Praktisi via Excel
              </h3>
              <p className="text-[11.5px] text-white/75 mt-0.5 truncate">
                Tetapkan Coach, Mentor, atau Consultant secara massal berdasarkan NIP SIK.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            disabled={isUploading}
            className="p-1.5 rounded-[8px] bg-white/10 hover:bg-white/20 text-white/85 hover:text-white transition-colors cursor-pointer disabled:opacity-40 shrink-0"
            aria-label="Tutup modal impor Excel"
          >
            <X className="size-4" strokeWidth={2} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex flex-col gap-4">
          {/* Template Download Banner */}
          <div className="rounded-[12px] bg-slate-50/80 border border-[#e2e6eb] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-600 leading-relaxed">
              <p className="font-bold text-[#0f172a]">
                1. Unduh Template Excel (.xlsx)
              </p>
              <p className="mt-0.5 text-[11.5px]">
                Kolom: <strong>NIP</strong> (wajib), <strong>Coach</strong>,{" "}
                <strong>Mentor</strong>, <strong>Consultant</strong>,{" "}
                <strong>Tersedia</strong> (Ya/Tidak).
              </p>
            </div>
            <a
              href={getPractitionerImportTemplateUrl()}
              download="Template_Impor_Coach_CMC.xlsx"
              className="inline-flex items-center justify-center gap-1.5 h-8.5 px-3 rounded-[8px] bg-[#0a2244] hover:bg-[#13396b] text-white text-xs font-semibold shrink-0 transition-colors shadow-2xs"
            >
              <Download className="size-3.5" strokeWidth={2} />
              <span>Template .xlsx</span>
            </a>
          </div>

          {/* File Upload Dropzone */}
          <div className="flex flex-col gap-2">
            <label className="text-[11px] font-bold uppercase tracking-[0.5px] text-[#64748b]">
              2. Unggah File Excel (.xlsx) atau CSV (.csv)
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="w-full rounded-[12px] border border-dashed border-slate-300 hover:border-[#0a2540]/50 bg-slate-50/60 hover:bg-slate-100/70 p-5 flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer disabled:opacity-50"
            >
              <div className="size-10 rounded-[10px] bg-white border border-[#e2e6eb] flex items-center justify-center text-[#0a2540] shadow-2xs">
                <Upload className="size-4.5" strokeWidth={2} />
              </div>
              {selectedFile ? (
                <>
                  <p className="text-xs font-bold text-[#0a2540]">
                    {selectedFile.name}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {(selectedFile.size / 1024).toFixed(1)} KB · Klik untuk
                    mengganti file
                  </p>
                </>
              ) : (
                <>
                  <p className="text-xs font-semibold text-slate-700">
                    Klik untuk memilih file Excel (.xlsx) atau CSV
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Maksimal 10 MB · NIP dicocokkan otomatis dengan Master Pegawai SIK
                  </p>
                </>
              )}
            </button>
          </div>

          {/* Error Feedback */}
          {errorMsg && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700 flex items-center gap-2">
              <XCircle className="size-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Summary Results */}
          {summary && (
            <div className="flex flex-col gap-3 pt-1">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <div className="text-[10.5px] font-semibold text-slate-500 uppercase">
                    Total Baris
                  </div>
                  <div className="text-lg font-bold text-slate-900">
                    {summary.total_rows}
                  </div>
                </div>
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3">
                  <div className="text-[10.5px] font-semibold text-emerald-700 uppercase">
                    Berhasil
                  </div>
                  <div className="text-lg font-bold text-emerald-800">
                    {summary.success_count}
                  </div>
                </div>
                <div className="rounded-lg bg-red-50 border border-red-200 p-3">
                  <div className="text-[10.5px] font-semibold text-red-700 uppercase">
                    Gagal / Lewati
                  </div>
                  <div className="text-lg font-bold text-red-800">
                    {summary.failed_count + summary.skipped_count}
                  </div>
                </div>
              </div>

              {summary.results && summary.results.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-56 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600 sticky top-0">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Baris</th>
                        <th className="px-3 py-2 font-semibold">NIP / Nama</th>
                        <th className="px-3 py-2 font-semibold">Status</th>
                        <th className="px-3 py-2 font-semibold">Keterangan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {summary.results.map((r) => (
                        <tr key={`${r.row}-${r.nip}`} className="bg-white">
                          <td className="px-3 py-2 font-mono text-slate-500">
                            #{r.row}
                          </td>
                          <td className="px-3 py-2">
                            <div className="font-mono font-semibold text-slate-800">
                              {r.nip || "-"}
                            </div>
                            {r.nama && (
                              <div className="text-[11px] text-slate-500">
                                {r.nama}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {r.status === "success" ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10.5px] font-semibold">
                                <CheckCircle2 className="size-3" />
                                Berhasil
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-[10.5px] font-semibold">
                                <XCircle className="size-3" />
                                {r.status === "skipped" ? "Dilewati" : "Gagal"}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-slate-600">
                            {r.message}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50/80 border-t border-[#e2e6eb] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleCloseModal}
            disabled={isUploading}
            className="h-8.5 px-3.5 rounded-[8px] bg-white border border-[#e2e6eb] hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50 transition-colors"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => void handleUpload()}
            disabled={!selectedFile || isUploading}
            className="h-8.5 px-4 rounded-[8px] bg-[#0a2244] hover:bg-[#13396b] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-2xs transition-colors"
          >
            {isUploading ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Mengimpor...</span>
              </>
            ) : (
              <>
                <Upload className="size-3.5" strokeWidth={2} />
                <span>Mulai Impor</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
