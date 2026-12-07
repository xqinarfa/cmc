"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  verifyCertificatePublic,
  type ApiSessionCertificate,
} from "@/lib/api";
import {
  CertificateCode128,
  CertificateQRCode,
} from "@/components/sertifikat/CertificateBarcode";

interface PageProps {
  params: Promise<{ code: string }>;
}

export default function VerifyCertificatePage({ params }: PageProps) {
  const router = useRouter();
  const resolvedParams = use(params);
  const code = decodeURIComponent(resolvedParams.code || "");

  const [cert, setCert] = useState<ApiSessionCertificate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState(code);

  useEffect(() => {
    let mounted = true;
    if (!code) {
      setLoading(false);
      setError("Kode sertifikat tidak valid.");
      return;
    }

    setLoading(true);
    setError(null);
    verifyCertificatePublic(code)
      .then((data) => {
        if (mounted) setCert(data);
      })
      .catch((err) => {
        if (mounted) {
          setCert(null);
          setError(
            err instanceof Error
              ? err.message
              : "Sertifikat tidak ditemukan atau kode tidak valid.",
          );
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [code]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualCode.trim();
    if (!cleaned) return;
    router.push(`/verify/${encodeURIComponent(cleaned)}`);
  };

  const issuedDateFormatted = cert?.issued_at
    ? new Date(cert.issued_at).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "-";

  const lastScannedFormatted = cert?.last_scanned_at
    ? new Date(cert.last_scanned_at).toLocaleString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }) + " WIB"
    : "Baru saja";

  const currentUrl =
    typeof window !== "undefined" && cert
      ? `${window.location.origin}/verify/${encodeURIComponent(cert.certificate_code)}`
      : `https://cmc.dephub.go.id/verify/${encodeURIComponent(code)}`;

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a] font-sans flex flex-col">
      {/* Top Official Header */}
      <header className="bg-[#0a2540] text-white py-5 px-4 sm:px-8 border-b border-white/10">
        <div className="max-w-3xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[1.5px] text-sky-300">
              Kementerian Perhubungan RI · BPSDMP
            </p>
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight">
              Verifikasi &amp; Tracking Sertifikat CMC
            </h1>
          </div>
          <Link
            href="/sertifikat"
            className="text-xs font-semibold px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white w-fit transition-colors"
          >
            ← Portal Sertifikat
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-8 py-8 flex flex-col gap-5">
        {/* Manual Lookup Form */}
        <form
          onSubmit={handleManualSubmit}
          className="bg-white border border-[#e2e6eb] rounded-xl p-4 shadow-xs flex flex-col sm:flex-row gap-2.5"
        >
          <input
            type="text"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="Masukkan Kode Unik / Nomor Sertifikat (mis. CMC-2026-...)"
            aria-label="Kode verifikasi sertifikat"
            className="flex-1 h-10 px-3.5 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:border-[#0a2540]"
          />
          <button
            type="submit"
            className="h-10 px-5 rounded-lg bg-[#0a2540] hover:bg-[#13396b] text-white text-sm font-semibold cursor-pointer transition-colors"
          >
            Verifikasi
          </button>
        </form>

        {loading && (
          <div className="bg-white border border-[#e2e6eb] rounded-xl p-10 text-center flex flex-col items-center gap-3">
            <div className="size-8 rounded-full border-3 border-slate-200 border-t-[#0a2540] animate-spin" />
            <p className="text-sm text-slate-500 font-medium">
              Memeriksa keaslian sertifikat pada basis data resmi...
            </p>
          </div>
        )}

        {!loading && error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-6 flex flex-col gap-2">
            <div className="flex items-center gap-2 text-red-700 font-bold text-base">
              <span>✕ Sertifikat Tidak Ditemukan</span>
            </div>
            <p className="text-sm text-red-700/90">{error}</p>
            <p className="text-xs text-slate-600 mt-1">
              Pastikan kode barcode / QR Code yang dipindai berasal dari sertifikat resmi Coaching, Mentoring &amp; Counseling Kemenhub.
            </p>
          </div>
        )}

        {!loading && cert && (
          <section className="bg-white border border-emerald-200 rounded-xl overflow-hidden shadow-sm">
            {/* Status Banner */}
            <div className="bg-emerald-600 text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="size-8 rounded-full bg-white/20 flex items-center justify-center font-bold text-base">
                  ✓
                </span>
                <div>
                  <h2 className="font-extrabold text-base leading-tight">
                    SERTIFIKAT TERVERIFIKASI ASLI &amp; VALID
                  </h2>
                  <p className="text-xs text-emerald-100">
                    Tercatat resmi pada sistem Coaching, Mentoring &amp; Counseling BPSDMP
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-white text-emerald-800 text-xs font-extrabold w-fit">
                {cert.status || "VALID"}
              </span>
            </div>

            {/* Body */}
            <div className="p-6 flex flex-col gap-5">
              {/* Recipient Highlight */}
              <div className="p-4 rounded-xl bg-[#f8fafc] border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Pemilik Sertifikat (Peserta Unik)
                  </span>
                  <h3 className="text-lg font-extrabold text-[#0a2540]">
                    {cert.peserta_nama}
                  </h3>
                  <p className="text-xs font-mono text-slate-600">
                    NIP: {cert.peserta_nip}
                  </p>
                  {(cert.peserta_jabatan || cert.peserta_unit_kerja) && (
                    <p className="text-xs text-slate-500">
                      {[cert.peserta_jabatan, cert.peserta_unit_kerja]
                        .filter(Boolean)
                        .join(" — ")}
                    </p>
                  )}
                </div>
                <div className="px-4 py-2.5 rounded-xl bg-[#0a2540] text-white text-center shrink-0">
                  <div className="text-2xl font-black leading-none">
                    {cert.jp_earned} JP
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-sky-200 mt-1">
                    Diakui Resmi
                  </div>
                </div>
              </div>

              {/* Details Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block">Nomor Sertifikat</span>
                  <strong className="font-mono text-[#0a2540] text-[13px] mt-0.5 block">
                    {cert.certificate_number}
                  </strong>
                </div>
                <div className="p-3.5 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block">Kode Tracking Unik</span>
                  <strong className="font-mono text-[#0a2540] text-[13px] mt-0.5 block">
                    {cert.certificate_code}
                  </strong>
                </div>
                <div className="p-3.5 rounded-lg border border-slate-200 sm:col-span-2">
                  <span className="text-slate-500 block">Judul Program / Sesi</span>
                  <strong className="text-[#0f172a] text-sm mt-0.5 block">
                    {cert.session_title}
                  </strong>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold uppercase text-[10px]">
                    {cert.session_type}
                  </span>
                </div>
                <div className="p-3.5 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block">
                    Coach / Mentor / Consultant
                  </span>
                  <strong className="text-[#0f172a] mt-0.5 block">
                    {cert.practitioner_name || "-"}
                  </strong>
                  {cert.practitioner_nip && (
                    <span className="font-mono text-[11px] text-slate-500">
                      NIP. {cert.practitioner_nip}
                    </span>
                  )}
                </div>
                <div className="p-3.5 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block">
                    Verifikator (Atasan Langsung)
                  </span>
                  <strong className="text-[#0f172a] mt-0.5 block">
                    {cert.verifikator_name || "-"}
                  </strong>
                  {cert.verifikator_nip && (
                    <span className="font-mono text-[11px] text-slate-500">
                      NIP. {cert.verifikator_nip}
                    </span>
                  )}
                </div>
                <div className="p-3.5 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block">Tanggal Penerbitan</span>
                  <strong className="text-[#0f172a] mt-0.5 block">
                    {issuedDateFormatted}
                  </strong>
                </div>
                <div className="p-3.5 rounded-lg border border-emerald-200 bg-emerald-50/40">
                  <span className="text-emerald-800 block font-semibold">
                    Tracking Pemindaian Barcode
                  </span>
                  <strong className="text-emerald-950 mt-0.5 block">
                    Dipindai {cert.scan_count} kali
                  </strong>
                  <span className="text-[11px] text-emerald-700">
                    Terakhir: {lastScannedFormatted}
                  </span>
                </div>
              </div>

              {/* Scannable QR + Code 128 Barcode + Hash */}
              <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="p-1.5 border border-slate-300 rounded-lg bg-white">
                    <CertificateQRCode value={currentUrl} size={76} />
                  </div>
                  <CertificateCode128 value={cert.certificate_code} />
                </div>
                <div className="text-[10.5px] text-slate-500 sm:text-right max-w-xs">
                  <span className="font-semibold text-slate-700 block">
                    SHA-256 Verification Hash
                  </span>
                  <span className="font-mono break-all">
                    {cert.verification_hash}
                  </span>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
