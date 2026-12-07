"use client";

import React, { useMemo } from "react";
import { encodeCode128B, generateQrMatrix } from "@/lib/barcodeGenerator";

interface CertificateQRCodeProps {
  value: string;
  size?: number;
  className?: string;
}

export function CertificateQRCode({
  value,
  size = 88,
  className = "",
}: CertificateQRCodeProps) {
  const matrix = useMemo(() => generateQrMatrix(value), [value]);
  const count = matrix.length;
  const quietZone = 2;
  const viewSize = count + quietZone * 2;

  return (
    <svg
      role="img"
      aria-label={`QR Code verifikasi ${value}`}
      viewBox={`0 0 ${viewSize} ${viewSize}`}
      width={size}
      height={size}
      className={className}
      shapeRendering="crispEdges"
    >
      <rect width={viewSize} height={viewSize} fill="#ffffff" />
      {matrix.map((row, r) =>
        row.map((dark, c) =>
          dark ? (
            <rect
              key={`${r}-${c}`}
              x={c + quietZone}
              y={r + quietZone}
              width={1}
              height={1}
              fill="#0a2540"
            />
          ) : null,
        ),
      )}
    </svg>
  );
}

interface CertificateCode128Props {
  value: string;
  height?: number;
  className?: string;
}

export function CertificateCode128({
  value,
  height = 34,
  className = "",
}: CertificateCode128Props) {
  const modules = useMemo(() => encodeCode128B(value), [value]);
  const quiet = 10;
  const totalWidth = modules.length + quiet * 2;

  // Compress contiguous black runs into single SVG rects for crispness & speed
  const bars = useMemo(() => {
    const runs: { x: number; w: number }[] = [];
    let i = 0;
    while (i < modules.length) {
      if (modules[i] === 1) {
        const start = i;
        while (i < modules.length && modules[i] === 1) i++;
        runs.push({ x: start + quiet, w: i - start });
      } else {
        i++;
      }
    }
    return runs;
  }, [modules]);

  return (
    <div className={`inline-flex flex-col items-center gap-1 ${className}`}>
      <svg
        role="img"
        aria-label={`Barcode Code128 ${value}`}
        viewBox={`0 0 ${totalWidth} ${height}`}
        className="w-full max-w-[230px] h-9 bg-white px-1 py-0.5 rounded border border-slate-200"
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
      >
        <rect width={totalWidth} height={height} fill="#ffffff" />
        {bars.map((b, idx) => (
          <rect
            key={idx}
            x={b.x}
            y={0}
            width={b.w}
            height={height}
            fill="#0f172a"
          />
        ))}
      </svg>
      <span className="font-mono text-[9.5px] font-bold tracking-[1.2px] text-slate-700">
        {value}
      </span>
    </div>
  );
}
