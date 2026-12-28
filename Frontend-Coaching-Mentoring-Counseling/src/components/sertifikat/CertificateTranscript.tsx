"use client";

import { withBasePath } from "@/lib/basePath";
import Link from "next/link";
import { CertificateItem } from "@/lib/certificateData";
import { ASSETS } from "@/lib/assets";
import { CertificateQRCode } from "./CertificateBarcode";

interface CertificateTranscriptProps {
  cert: CertificateItem;
}

export default function CertificateTranscript({
  cert,
}: CertificateTranscriptProps) {
  const recipient = cert.recipient || {
    name: "Aparatur Sipil Negara",
    nip: "-",
    rank: "Pegawai BPSDMP",
    position: "Aparatur Sipil Negara",
    workUnit: "Kementerian Perhubungan Republik Indonesia",
    agency: "Badan Pengembangan SDM Perhubungan — Kementerian Perhubungan RI",
  };

  const trackingCode = cert.trackingCode || cert.certNumber.replace(/\//g, "-");
  const verifyPath = `/verify/${encodeURIComponent(trackingCode)}`;
  const verifyUrl =
    cert.qrPayload && cert.qrPayload.startsWith("http")
      ? cert.qrPayload
      : typeof window !== "undefined" && window.location?.origin
        ? `${window.location.origin}${verifyPath}`
        : `https://cmc.dephub.go.id${verifyPath}`;

  return (
    <>
      <style jsx global>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 0;
          }
          html,
          body {
            width: 297mm !important;
            height: 210mm !important;
            max-height: 210mm !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: hidden !important;
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * {
            visibility: hidden !important;
          }
          #printable-transcript,
          #printable-transcript * {
            visibility: visible !important;
          }
          #printable-transcript {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            width: 297mm !important;
            height: 209mm !important;
            max-width: 297mm !important;
            max-height: 209mm !important;
            box-sizing: border-box !important;
            margin: 0 !important;
            padding: 12mm 16mm !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            overflow: hidden !important;
            page-break-before: avoid !important;
            page-break-after: avoid !important;
            break-inside: avoid !important;
          }
        }
      `}</style>

      <div
        id="printable-transcript"
        className="w-full max-w-[920px] sm:min-h-[600px] sm:aspect-[297/210] bg-white rounded-xl shadow-lg border-[3px] border-[#0a2540]/30 p-5 sm:px-9 sm:py-6 relative text-slate-900 flex flex-col justify-between gap-3"
        style={{
          backgroundImage: "radial-gradient(#0a2540 0.4px, transparent 0.4px)",
          backgroundSize: "20px 20px",
        }}
      >
        {/* Guilloche Inner Border (Identik dengan Halaman Depan) */}
        <div className="absolute inset-2.5 border-2 border-[#b45309]/40 rounded-lg pointer-events-none print:rounded-none" />
        <div className="absolute inset-3.5 border border-dashed border-[#0a2540]/25 rounded-md pointer-events-none print:rounded-none" />

        {/* Watermark Emblem */}
        <div
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center opacity-[0.04] pointer-events-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={withBasePath("/assets/febee0dc3de182eb1dae3bdcc158fb031a384cb9.svg")}
            alt=""
            className="w-[340px] h-[340px] object-contain"
          />
        </div>

        {/* Top: Header Halaman Belakang */}
        <div className="relative z-10 flex flex-col items-center text-center">
          <div className="flex items-center justify-center gap-3 mb-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ASSETS.bpsdmpLogo}
              alt="BPSDMP Logo"
              className="h-7 sm:h-8 w-auto object-contain"
            />
            <div className="w-px h-5 bg-slate-300" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ASSETS.corpuLogo}
              alt="Kemenhub Corpu"
              className="h-6 sm:h-7.5 w-auto object-contain"
            />
          </div>

          <span className="text-[11px] sm:text-[12.5px] font-bold tracking-[2px] uppercase text-[#b45309]">
            Transkrip Kompetensi &amp; Jam Pelajaran (JP)
          </span>
          <span className="font-mono text-[10px] text-slate-500 font-semibold mt-0.5">
            Lampiran Resmi Sertifikat Nomor: {cert.certNumber}
          </span>

          <div className="w-28 sm:w-40 h-[2px] bg-gradient-to-r from-transparent via-[#b45309] to-transparent my-2" />
        </div>

        {/* Middle: Tabel Materi / Rincian Sesi (langsung di bawah header) */}
        <div className="relative z-10 flex-1 flex flex-col justify-start pt-1">
          {cert.modules && cert.modules.length > 0 ? (
            <div className="overflow-x-auto rounded-lg border border-slate-200/90 bg-white/95">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="bg-[#0a2540] text-white font-bold">
                    <th className="py-2 px-3 w-10 text-center">No.</th>
                    <th className="py-2 px-3">Materi / Topik Sesi</th>
                    <th className="py-2 px-3">Domain Kompetensi</th>
                    <th className="py-2 px-3 text-right w-20">JP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cert.modules.map((m, idx) => (
                    <tr key={idx} className="even:bg-slate-50/60">
                      <td className="py-2 px-3 text-center font-semibold text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-3 font-bold text-slate-900">
                        {m.name}
                      </td>
                      <td className="py-2 px-3 text-slate-600">
                        {m.competencyDomain}
                      </td>
                      <td className="py-2 px-3 text-right font-extrabold text-[#0a2540]">
                        {m.jp} JP
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 font-extrabold bg-slate-50">
                    <td
                      colSpan={3}
                      className="py-2 px-3 text-right text-slate-700"
                    >
                      TOTAL JAM PELAJARAN DIAKUI:
                    </td>
                    <td className="py-2 px-3 text-right text-xs text-[#0a2540]">
                      {cert.jp} JP
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : (
            <div className="rounded-lg border border-slate-200/90 bg-white/95 overflow-hidden">
              <table className="w-full text-left text-[11.5px]">
                <thead>
                  <tr className="bg-[#0a2540] text-white font-bold">
                    <th className="py-2 px-3.5 w-10 text-center">No.</th>
                    <th className="py-2 px-3.5">
                      Program / Topik Pembelajaran
                    </th>
                    <th className="py-2 px-3.5">Metode</th>
                    <th className="py-2 px-3.5">Pembimbing Resmi</th>
                    <th className="py-2 px-3.5 text-right w-20">Bobot JP</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="py-3 px-3.5 text-center font-semibold text-slate-500">
                      1
                    </td>
                    <td className="py-3 px-3.5 font-bold text-slate-900">
                      {cert.title}
                    </td>
                    <td className="py-3 px-3.5 text-slate-600">
                      {cert.categoryLabel} &amp; Action Learning
                    </td>
                    <td className="py-3 px-3.5 text-slate-700 font-medium">
                      {cert.coachOrMentor.name}
                    </td>
                    <td className="py-3 px-3.5 text-right font-extrabold text-[#0a2540]">
                      {cert.jp} JP
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 font-extrabold bg-slate-50">
                    <td
                      colSpan={4}
                      className="py-2 px-3.5 text-right text-slate-700"
                    >
                      TOTAL JAM PELAJARAN DIAKUI:
                    </td>
                    <td className="py-2 px-3.5 text-right text-xs text-[#0a2540]">
                      {cert.jp} JP
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>

        {/* Bottom: QR Code Verifikasi & Pejabat Penandatangan (Seragam dengan Halaman Depan) */}
        <div className="relative z-10 w-full grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200/80 items-end">
          {/* Left: QR Code Verifikasi */}
          <div className="flex flex-col items-center sm:items-start text-center sm:text-left gap-1">
            <Link
              href={verifyPath}
              target="_blank"
              title="Buka halaman verifikasi & tracking sertifikat"
              className="p-1.5 bg-white border border-slate-200 rounded-lg shadow-2xs inline-flex items-center justify-center hover:border-[#0a2540] transition-colors"
            >
              <CertificateQRCode value={verifyUrl} size={68} />
            </Link>
            <span className="text-[8.5px] font-mono text-slate-500">
              ID SIASN: {cert.siasnTransactionId}
            </span>
          </div>

          {/* Right: Pejabat Penandatangan */}
          <div className="flex flex-col items-center sm:items-end text-center sm:text-right">
            <span className="text-[10px] text-slate-500">
              Jakarta, {cert.issueDate}
            </span>
            <span className="text-[10.5px] font-bold text-slate-800 mt-0.5">
              {cert.signee.title}
            </span>
            <span className="text-[9.5px] text-slate-500 mb-5">
              {cert.signee.agency}
            </span>

            <div className="flex flex-col items-center sm:items-end">
              <strong className="text-[11.5px] font-extrabold text-[#0a2540] underline decoration-slate-400">
                {cert.signee.name}
              </strong>
              <span className="text-[9.5px] text-slate-600 font-mono">
                NIP. {cert.signee.nip}
              </span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
