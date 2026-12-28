"use client";

import { withBasePath } from "@/lib/basePath";
import Link from "next/link";
import { CertificateItem } from "@/lib/certificateData";
import { ASSETS } from "@/lib/assets";
import { CertificateQRCode } from "./CertificateBarcode";

interface CertificateDocumentProps {
  cert: CertificateItem;
}

export default function CertificateDocument({ cert }: CertificateDocumentProps) {
  const recipient = cert.recipient || {
    name: "Aparatur Sipil Negara",
    nip: "-",
    rank: "Pegawai BPSDMP",
    position: "Aparatur Sipil Negara",
    workUnit: "Kementerian Perhubungan Republik Indonesia",
    agency: "Badan Pengembangan SDM Perhubungan — Kementerian Perhubungan RI",
  };

  const trackingCode =
    cert.trackingCode || cert.certNumber.replace(/\//g, "-");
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
          #printable-certificate,
          #printable-certificate * {
            visibility: visible !important;
          }
          #printable-certificate {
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
        id="printable-certificate"
        className="w-full max-w-[920px] sm:min-h-[600px] sm:aspect-[297/210] bg-white rounded-xl shadow-lg border-[3px] border-[#0a2540]/30 p-5 sm:px-9 sm:py-6 relative text-center text-slate-900 flex flex-col justify-between gap-3"
        style={{
          backgroundImage: "radial-gradient(#0a2540 0.4px, transparent 0.4px)",
          backgroundSize: "20px 20px",
        }}
      >
        {/* Guilloche Inner Border */}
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

        {/* Top: Header Logos & Institution */}
        <div className="relative z-10 flex flex-col items-center">
          <div className="flex items-center justify-center gap-4 mb-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ASSETS.bpsdmpLogo}
              alt="BPSDMP Logo"
              className="h-8 sm:h-9 w-auto object-contain"
            />
            <div className="w-px h-6 bg-slate-300" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ASSETS.corpuLogo}
              alt="Kemenhub Corpu"
              className="h-7 sm:h-8.5 w-auto object-contain"
            />
          </div>

          <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-[2px] text-[#0a2540]">
            Kementerian Perhubungan Republik Indonesia
          </span>
          <span className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-[1px] text-slate-600">
            Badan Pengembangan Sumber Daya Manusia Perhubungan
          </span>
          <span className="text-[8.5px] sm:text-[9px] font-medium uppercase tracking-[0.5px] text-slate-500">
            Pusat Pengembangan SDM Aparatur Perhubungan
          </span>

          <div className="w-28 sm:w-40 h-[2px] bg-gradient-to-r from-transparent via-[#b45309] to-transparent my-2" />

          <span className="text-[11px] sm:text-[12.5px] font-bold tracking-[2.5px] uppercase text-[#b45309]">
            Sertifikat Pengembangan Kompetensi
          </span>
          <span className="font-mono text-[10px] text-slate-500 font-semibold mt-0.5">
            Nomor: {cert.certNumber}
          </span>
        </div>

        {/* Middle: Recipient & Competency Recognition */}
        <div className="relative z-10 flex flex-col items-center my-1">
          <p className="text-[10px] sm:text-[11px] text-slate-500 uppercase tracking-widest font-medium">
            Diberikan Secara Sah Kepada:
          </p>

          <h2 className="font-extrabold text-[19px] sm:text-[25px] text-[#0a2540] tracking-tight mt-0.5 font-serif leading-tight">
            {recipient.name}
          </h2>
          <div className="text-[10.5px] sm:text-[11.5px] text-slate-600 font-mono mt-0.5">
            NIP: {recipient.nip}
            {recipient.rank ? ` · ${recipient.rank}` : ""}
          </div>
          <div className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 max-w-xl">
            {recipient.position}
            {recipient.workUnit ? ` — ${recipient.workUnit}` : ""}
          </div>

          <p className="text-[11px] sm:text-[12px] text-slate-700 leading-relaxed max-w-2xl mt-2.5 px-2 font-normal">
            Atas komitmen dan keberhasilan dalam menyelesaikan seluruh tahapan
            pembelajaran <strong>{cert.title}</strong> melalui Coaching and
            Mentoring Center (CMC) dengan bobot pengakuan kompetensi sebesar:
          </p>

          <div className="my-2 px-5 py-1.5 rounded-xl bg-gradient-to-r from-[#0a2540] to-[#13396b] text-white shadow-sm inline-flex items-center gap-2">
            <span className="text-[17px] sm:text-[20px] font-black">
              {cert.jp}
            </span>
            <span className="text-xs sm:text-[13px] font-bold tracking-wider">
              JAM PELAJARAN (JP)
            </span>
          </div>

          <p className="text-[9.5px] sm:text-[10px] text-slate-500 max-w-xl italic">
            &quot;Tercatat pada Sistem Informasi ASN (SIASN BKN) sebagai
            pemenuhan target pengembangan kompetensi tahunan.&quot;
          </p>
        </div>

        {/* Bottom: QR Code Verifikasi & Pejabat Penandatangan */}
        <div className="relative z-10 w-full grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200/80 items-end">
          {/* Left: QR Code Verifikasi */}
          <div className="flex flex-col items-center sm:items-start text-center sm:text-left gap-1">
            <Link
              href={verifyPath}
              target="_blank"
              title="Buka halaman verifikasi & tracking sertifikat"
              className="p-1.5 bg-white border border-slate-200 rounded-lg shadow-2xs inline-flex items-center justify-center hover:border-[#0a2540] transition-colors"
            >
              <CertificateQRCode value={verifyUrl} size={74} />
            </Link>
            <span className="text-[9px] font-mono text-slate-500">
              Scan QR Code untuk verifikasi keaslian sertifikat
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
