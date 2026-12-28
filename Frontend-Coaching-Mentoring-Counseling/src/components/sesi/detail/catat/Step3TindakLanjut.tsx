"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ExternalLink, FileText, Loader2 } from "lucide-react";
import { uploadCatatanFile } from "@/lib/api/sessions";
import { resolveBackendFileUrl } from "@/lib/api/sik";

export interface CatatanFileEntry {
  name: string;
  url?: string;
}

export function parseCatatanFileEntry(raw: string): CatatanFileEntry {
  const trimmed = (raw || "").trim();
  if (trimmed.startsWith("{")) {
    try {
      const obj = JSON.parse(trimmed);
      if (obj && typeof obj === "object" && (obj.name || obj.url)) {
        return {
          name: String(obj.name || obj.url),
          url: obj.url ? String(obj.url) : undefined,
        };
      }
    } catch {}
  }
  return { name: trimmed };
}

interface Step3TindakLanjutProps {
  sessionId?: string;
  rencanaTindakLanjut: string;
  onRencanaTindakLanjutChange: (val: string) => void;
  targetWaktu: string;
  onTargetWaktuChange: (val: string) => void;
  actionLearningFiles: string[];
  onAddActionLearningFile: (fileEntry: string) => void;
  onRemoveActionLearningFile: (index: number) => void;
  buktiFotoFiles: string[];
  onAddBuktiFotoFiles: (fileEntries: string[]) => void;
  onRemoveBuktiFotoFile: (index: number) => void;
  pernyataanSetuju: boolean;
  onPernyataanSetujuChange: (val: boolean) => void;
}

export default function Step3TindakLanjut({
  sessionId,
  rencanaTindakLanjut,
  onRencanaTindakLanjutChange,
  targetWaktu,
  onTargetWaktuChange,
  actionLearningFiles,
  onAddActionLearningFile,
  onRemoveActionLearningFile,
  buktiFotoFiles,
  onAddBuktiFotoFiles,
  onRemoveBuktiFotoFile,
  pernyataanSetuju,
  onPernyataanSetujuChange,
}: Step3TindakLanjutProps) {
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);

  const handleUploadActionLearning = async (file: File | null) => {
    if (!file) return;
    setUploadErr(null);
    if (!sessionId) {
      onAddActionLearningFile(file.name);
      return;
    }
    setUploadingDoc(true);
    try {
      const uploaded = await uploadCatatanFile(sessionId, file, "action_learning");
      onAddActionLearningFile(
        JSON.stringify({ name: uploaded.name, url: uploaded.url }),
      );
    } catch (err) {
      setUploadErr(
        err instanceof Error ? err.message : "Gagal mengunggah dokumen.",
      );
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleUploadBuktiFoto = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadErr(null);
    const selected = Array.from(files).slice(0, 5);
    if (!sessionId) {
      onAddBuktiFotoFiles(selected.map((f) => f.name));
      return;
    }
    setUploadingPhoto(true);
    try {
      const entries: string[] = [];
      for (const file of selected) {
        const uploaded = await uploadCatatanFile(sessionId, file, "bukti_foto");
        entries.push(JSON.stringify({ name: uploaded.name, url: uploaded.url }));
      }
      if (entries.length > 0) {
        onAddBuktiFotoFiles(entries);
      }
    } catch (err) {
      setUploadErr(
        err instanceof Error ? err.message : "Gagal mengunggah foto dokumentasi.",
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  return (
    <motion.div
      key="step-3"
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 16 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      className="flex flex-col gap-[15px]"
    >
      {uploadErr && (
        <div className="px-3.5 py-2.5 rounded-[8px] bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          {uploadErr}
        </div>
      )}

      {/* Field 1: Rencana Tindak Lanjut * */}
      <div className="flex flex-col gap-[6px] pb-[5px]">
        <label className="text-[12.5px] font-semibold text-[#334155] flex items-center gap-1">
          <span>Rencana Tindak Lanjut</span>
          <span className="text-[#b42318]">*</span>
        </label>
        <textarea
          rows={3}
          required
          value={rencanaTindakLanjut}
          onChange={(e) => onRencanaTindakLanjutChange(e.target.value)}
          placeholder="Apa langkah nyata yang akan dilakukan setelah pertemuan ini?"
          className="w-full min-h-[72px] px-3 py-2.5 bg-white rounded-[6px] border border-[#e2e6eb] text-[13.5px] text-[#0f172a] placeholder:text-[#94a3b8] focus:border-[#0a2540] focus:ring-1 focus:ring-[#0a2540] outline-none transition-colors resize-none leading-relaxed"
        />
      </div>

      {/* Field 2: Target Waktu (opsional) */}
      <div className="flex flex-col gap-[6px] pt-px">
        <label className="text-[12.5px] font-semibold text-[#334155] flex items-center gap-1">
          <span>Target Waktu</span>
          <span className="text-[#64748b] text-[11.5px] font-normal">(opsional)</span>
        </label>
        <input
          type="date"
          value={targetWaktu}
          onChange={(e) => onTargetWaktuChange(e.target.value)}
          className="w-full h-[40px] px-3 py-2 bg-white rounded-[6px] border border-[#e2e6eb] text-[13.5px] text-[#0f172a] focus:border-[#0a2540] focus:ring-1 focus:ring-[#0a2540] outline-none transition-colors"
        />
      </div>

      {/* Field 3: Unggah Action Learning (opsional) */}
      <div className="flex flex-col gap-[6px] pt-px">
        <label className="text-[12.5px] font-semibold text-[#334155] flex items-center gap-1">
          <span>Unggah Action Learning</span>
          <span className="text-[#64748b] text-[11.5px] font-normal">(opsional)</span>
        </label>
        <label className="w-full bg-[#f7f9fb] border border-[#e2e6eb] border-dashed rounded-[8px] p-6 flex flex-col items-center justify-center gap-1 cursor-pointer hover:border-[#0a2540] hover:bg-slate-100/60 transition-colors group">
          <input
            type="file"
            accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
            disabled={uploadingDoc}
            className="hidden"
            onChange={(e) => {
              void handleUploadActionLearning(e.target.files?.[0] || null);
              e.currentTarget.value = "";
            }}
          />
          <div className="size-6 text-[#64748b] group-hover:text-[#0a2540] transition-colors mb-1 flex items-center justify-center">
            {uploadingDoc ? (
              <Loader2 className="size-5 animate-spin text-[#0a2540]" />
            ) : (
              <svg className="w-full h-full" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
            )}
          </div>
          <span className="font-medium text-[#334155] text-[13px] leading-[19.5px]">
            {uploadingDoc ? "Mengunggah dokumen..." : "Klik untuk unggah dokumen"}
          </span>
          <span className="font-normal text-[#94a3b8] text-[11.5px] leading-[17.25px]">
            PDF, Word, Excel, PPT · maks. 10 MB
          </span>
        </label>

        {actionLearningFiles.length > 0 && (
          <div className="flex flex-col gap-1.5 pt-1">
            {actionLearningFiles.map((raw, idx) => {
              const item = parseCatatanFileEntry(raw);
              const href = item.url ? resolveBackendFileUrl(item.url) : "";
              return (
                <div
                  key={idx}
                  className="px-3 py-2 rounded-[6px] bg-[#f1f4f8] border border-[#e2e6eb] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="size-3.5 text-[#0a2540] shrink-0" />
                    {href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-blue-700 hover:underline truncate inline-flex items-center gap-1"
                      >
                        <span className="truncate">{item.name}</span>
                        <ExternalLink className="size-3 shrink-0" />
                      </a>
                    ) : (
                      <span className="font-medium text-slate-800 truncate">
                        {item.name}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveActionLearningFile(idx)}
                    className="text-slate-400 hover:text-red-600 text-xs px-1 cursor-pointer shrink-0"
                  >
                    ✕
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Field 4: Bukti Dokumentasi (opsional) */}
      <div className="flex flex-col gap-[6px] pt-px">
        <label className="text-[12.5px] font-semibold text-[#334155] flex items-center gap-1">
          <span>Bukti Dokumentasi</span>
          <span className="text-[#64748b] text-[11.5px] font-normal">(opsional)</span>
        </label>
        <label className="w-full bg-[#f7f9fb] border border-[#e2e6eb] border-dashed rounded-[8px] p-6 flex flex-col items-center justify-center gap-1 cursor-pointer hover:border-[#0a2540] hover:bg-slate-100/60 transition-colors group">
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,video/mp4,video/webm,video/quicktime"
            multiple
            disabled={uploadingPhoto}
            className="hidden"
            onChange={(e) => {
              void handleUploadBuktiFoto(e.target.files);
              e.currentTarget.value = "";
            }}
          />
          <div className="size-6 text-[#64748b] group-hover:text-[#0a2540] transition-colors mb-1 flex items-center justify-center">
            {uploadingPhoto ? (
              <Loader2 className="size-5 animate-spin text-[#0a2540]" />
            ) : (
              <svg className="w-full h-full" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
            )}
          </div>
          <span className="font-medium text-[#334155] text-[13px] leading-[19.5px]">
            {uploadingPhoto ? "Mengunggah bukti dokumentasi..." : "Klik untuk unggah foto atau video"}
          </span>
          <span className="font-normal text-[#94a3b8] text-[11.5px] leading-[17.25px]">
            Foto (JPG, PNG, WEBP · maks. 10 MB) atau Video (MP4, WEBM, MOV · maks. 25 MB) · maks. 5 file
          </span>
        </label>

        {buktiFotoFiles.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
            {buktiFotoFiles.map((raw, idx) => {
              const item = parseCatatanFileEntry(raw);
              const href = item.url ? resolveBackendFileUrl(item.url) : "";
              const isVideoFile = /\.(mp4|webm|mov)(\?.*)?$/i.test(
                item.url || item.name,
              );
              return (
                <div
                  key={idx}
                  className="relative rounded-[8px] bg-[#f1f4f8] border border-[#e2e6eb] overflow-hidden text-xs"
                >
                  {href ? (
                    isVideoFile ? (
                      <video
                        src={href}
                        controls
                        className="w-full h-24 object-cover bg-black"
                      />
                    ) : (
                      <a href={href} target="_blank" rel="noopener noreferrer" className="block">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={href}
                          alt={item.name}
                          className="w-full h-24 object-cover"
                        />
                      </a>
                    )
                  ) : (
                    <div className="px-3 py-2 font-medium text-slate-800 truncate">
                      {item.name}
                    </div>
                  )}
                  <div className="px-2 py-1 flex items-center justify-between gap-1 bg-white border-t border-slate-100">
                    <span className="text-[10.5px] text-slate-600 truncate">
                      {item.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveBuktiFotoFile(idx)}
                      className="text-slate-400 hover:text-red-600 text-xs px-1 cursor-pointer shrink-0"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Field 5: Pernyataan */}
      <div className="flex flex-col gap-[6px]">
        <label className="text-[12.5px] font-semibold text-[#334155]">
          Pernyataan
        </label>
        <div
          onClick={() => onPernyataanSetujuChange(!pernyataanSetuju)}
          className="bg-[#f7f9fb] border border-[#e2e6eb] border-solid rounded-[8px] px-4 py-3.5 flex gap-3 items-start cursor-pointer hover:bg-slate-100/70 transition-colors select-none"
        >
          <div className="pt-0.5 shrink-0">
            <div
              className={`size-[18px] rounded-[4px] border flex items-center justify-center transition-colors ${
                pernyataanSetuju
                  ? "bg-[#0a2540] border-[#0a2540] text-white"
                  : "bg-white border-[#cbd5e1] text-transparent"
              }`}
            >
              <svg className="size-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
          </div>
          <p className="text-[12.5px] text-[#334155] leading-[19.38px]">
            Saya menyatakan bahwa seluruh data yang diisi pada pertemuan ini benar dan sesuai dengan pelaksanaan sesi yang sebenarnya.
          </p>
        </div>
      </div>
    </motion.div>
  );
}
