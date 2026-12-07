import { describe, it, expect } from "vitest";
import { encodeCode128B, generateQrMatrix } from "@/lib/barcodeGenerator";

describe("Certificate Barcode & QR Code Generators", () => {
  it("encodes distinct Code 128B barcodes for each unique participant certificate code", () => {
    const bars1 = encodeCode128B("CMC-2026-A3F9-84K2P1");
    const bars2 = encodeCode128B("CMC-2026-A3F9-99Z7M4");

    expect(bars1.length).toBeGreaterThan(100);
    expect(bars1.every((m) => m === 0 || m === 1)).toBe(true);
    // Start B pattern begins with 2 dark modules, Stop ends with 2 dark modules
    expect(bars1.slice(0, 2)).toEqual([1, 1]);
    expect(bars1.slice(-2)).toEqual([1, 1]);
    expect(bars1).not.toEqual(bars2);
  });

  it("generates standards-compliant square QR matrices with 3 finder patterns unique per participant URL", () => {
    const qr1 = generateQrMatrix("https://cmc.dephub.go.id/verify/CMC-2026-A3F9-84K2P1");
    const qr2 = generateQrMatrix("https://cmc.dephub.go.id/verify/CMC-2026-A3F9-99Z7M4");

    expect(qr1.length).toBeGreaterThanOrEqual(21);
    expect(qr1.length).toBe(qr1[0].length);
    // Top-left, top-right, bottom-left 7x7 finder corners must be dark
    const n = qr1.length;
    expect(qr1[0][0]).toBe(true);
    expect(qr1[3][3]).toBe(true);
    expect(qr1[0][n - 1]).toBe(true);
    expect(qr1[n - 1][0]).toBe(true);
    // Unique payloads produce distinct QR matrices
    expect(qr1).not.toEqual(qr2);
  });
});
