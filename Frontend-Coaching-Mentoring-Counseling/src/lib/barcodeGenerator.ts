/**
 * Pure TypeScript standards-compliant Barcode & QR Code generators (zero external dependencies):
 * 1. Code 128B (ISO/IEC 15417) 1D linear barcode — scannable by physical barcode scanners & phone apps.
 * 2. QR Code (ISO/IEC 18004, Byte Mode, ECC Level L, Versions 1–6) — scannable by smartphone cameras.
 */

// ─── 1. Code 128B (ISO/IEC 15417) ────────────────────────────────────────────

const CODE128_PATTERNS: string[] = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
  "114131", "311141", "411131", "211412", "211214", "211232", "2331112",
];

/**
 * Encodes an ASCII string into an array of binary modules (1 = black bar, 0 = white space)
 * conforming to ISO/IEC 15417 Code 128B.
 */
export function encodeCode128B(rawValue: string): number[] {
  const sanitized = (rawValue || "CMC-CERT")
    .split("")
    .map((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code <= 126 ? ch : "-";
    })
    .join("");

  const START_B = 104;
  const STOP = 106;
  const values: number[] = [START_B];
  let checksum = START_B;

  for (let i = 0; i < sanitized.length; i++) {
    const val = sanitized.charCodeAt(i) - 32;
    values.push(val);
    checksum += val * (i + 1);
  }
  values.push(checksum % 103);
  values.push(STOP);

  const modules: number[] = [];
  for (const val of values) {
    const pattern = CODE128_PATTERNS[val] || CODE128_PATTERNS[0];
    for (let i = 0; i < pattern.length; i++) {
      const width = Number(pattern[i]);
      const bit = i % 2 === 0 ? 1 : 0;
      for (let w = 0; w < width; w++) {
        modules.push(bit);
      }
    }
  }
  return modules;
}

// ─── 2. QR Code (ISO/IEC 18004, Byte Mode, ECC-L, Versions 1–6) ──────────────

interface QrVersionSpec {
  version: number;
  size: number;
  dataCodewords: number;
  eccCodewords: number;
  alignmentCenters: number[];
}

const QR_VERSIONS_L: QrVersionSpec[] = [
  { version: 1, size: 21, dataCodewords: 19, eccCodewords: 7, alignmentCenters: [] },
  { version: 2, size: 25, dataCodewords: 34, eccCodewords: 10, alignmentCenters: [6, 18] },
  { version: 3, size: 29, dataCodewords: 55, eccCodewords: 15, alignmentCenters: [6, 22] },
  { version: 4, size: 33, dataCodewords: 80, eccCodewords: 20, alignmentCenters: [6, 26] },
  { version: 5, size: 37, dataCodewords: 108, eccCodewords: 26, alignmentCenters: [6, 30] },
  { version: 6, size: 41, dataCodewords: 136, eccCodewords: 18, alignmentCenters: [6, 34] },
];

// GF(256) multiplication with primitive polynomial 0x11d
function gfMul(a: number, b: number): number {
  let res = 0;
  let aa = a;
  let bb = b;
  for (let i = 0; i < 8; i++) {
    if ((bb & 1) !== 0) res ^= aa;
    const hi = aa & 0x80;
    aa = (aa << 1) & 0xff;
    if (hi !== 0) aa ^= 0x1d;
    bb >>= 1;
  }
  return res;
}

function rsGeneratorPoly(degree: number): number[] {
  let poly = [1];
  let root = 1;
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
    root = gfMul(root, 2);
  }
  return poly;
}

function rsComputeRemainder(data: number[], eccCount: number): number[] {
  const gen = rsGeneratorPoly(eccCount);
  const rem = new Array<number>(eccCount).fill(0);
  for (const b of data) {
    const factor = b ^ rem.shift()!;
    rem.push(0);
    for (let i = 0; i < eccCount; i++) {
      rem[i] ^= gfMul(gen[i + 1], factor);
    }
  }
  return rem;
}

function computeFormatBits(eccIndicator: number, mask: number): number {
  const data = (eccIndicator << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) {
    rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

/**
 * Generates a standards-compliant scannable QR Code boolean matrix (true = dark module)
 * using ISO/IEC 18004 Byte Mode and Error Correction Level L.
 */
export function generateQrMatrix(text: string): boolean[][] {
  const bytes = Array.from(new TextEncoder().encode(text || "CMC"));

  // Select smallest version (1..5 single-block ECC-L; 6 uses 2 blocks handled below)
  let spec = QR_VERSIONS_L[0];
  for (const cand of QR_VERSIONS_L) {
    // 4 bits mode + 8 bits length + payload bytes + up to 4 bits terminator
    if (bytes.length + 2 <= cand.dataCodewords) {
      spec = cand;
      break;
    }
    spec = cand;
  }

  const maxPayload = spec.dataCodewords - 2;
  const payload = bytes.slice(0, Math.max(0, maxPayload));

  // Build bit stream: Byte mode (0100) + 8-bit length + payload + terminator
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };
  pushBits(0b0100, 4);
  pushBits(payload.length, 8);
  for (const b of payload) {
    pushBits(b, 8);
  }

  const totalDataBits = spec.dataCodewords * 8;
  const termLen = Math.min(4, totalDataBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCW: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    dataCW.push(b);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataCW.length < spec.dataCodewords) {
    dataCW.push(padBytes[padIdx % 2]);
    padIdx += 1;
  }

  // Compute ECC codewords (Version 6 Level L has 2 blocks of 68 data + 18 ecc; Versions 1–5 have 1 block)
  let finalCodewords: number[];
  if (spec.version === 6) {
    const b1 = dataCW.slice(0, 68);
    const b2 = dataCW.slice(68, 136);
    const e1 = rsComputeRemainder(b1, 18);
    const e2 = rsComputeRemainder(b2, 18);
    finalCodewords = [];
    for (let i = 0; i < 68; i++) {
      finalCodewords.push(b1[i], b2[i]);
    }
    for (let i = 0; i < 18; i++) {
      finalCodewords.push(e1[i], e2[i]);
    }
  } else {
    const ecc = rsComputeRemainder(dataCW, spec.eccCodewords);
    finalCodewords = [...dataCW, ...ecc];
  }

  const size = spec.size;
  const modules: boolean[][] = Array.from({ length: size }, () =>
    new Array<boolean>(size).fill(false),
  );
  const isFunc: boolean[][] = Array.from({ length: size }, () =>
    new Array<boolean>(size).fill(false),
  );

  const setFunc = (r: number, c: number, dark: boolean) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    modules[r][c] = dark;
    isFunc[r][c] = true;
  };

  // Finder patterns + separators
  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
        const dark = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 && (dist === 3 || dist <= 1);
        setFunc(r, c, dark);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  const centers = spec.alignmentCenters;
  for (const rCenter of centers) {
    for (const cCenter of centers) {
      if (isFunc[rCenter][cCenter]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFunc(rCenter + dr, cCenter + dc, dist === 2 || dist === 0);
        }
      }
    }
  }

  // Reserve format info areas & dark module
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      setFunc(8, i, false);
      setFunc(i, 8, false);
    }
  }
  for (let i = size - 8; i < size; i++) {
    setFunc(8, i, false);
    setFunc(i, 8, false);
  }
  setFunc(size - 8, 8, true);

  // Place data bits in upward/downward zigzag with mask 0 ((r + c) % 2 === 0)
  const mask = 0;
  let bitIdx = 0;
  const totalBits = finalCodewords.length * 8;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      const upward = ((right + 1) & 2) === 0;
      const r = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (isFunc[r][c]) continue;
        let dark = false;
        if (bitIdx < totalBits) {
          const cw = finalCodewords[bitIdx >>> 3];
          dark = ((cw >>> (7 - (bitIdx & 7))) & 1) === 1;
          bitIdx += 1;
        }
        if ((r + c) % 2 === 0) {
          dark = !dark;
        }
        modules[r][c] = dark;
      }
    }
  }

  // Write format info bits (ECC Level L = 01, Mask = 000)
  const fmt = computeFormatBits(0b01, mask);
  for (let i = 0; i <= 5; i++) setFunc(8, i, ((fmt >>> i) & 1) === 1);
  setFunc(8, 7, ((fmt >>> 6) & 1) === 1);
  setFunc(8, 8, ((fmt >>> 7) & 1) === 1);
  setFunc(7, 8, ((fmt >>> 8) & 1) === 1);
  for (let i = 9; i < 15; i++) setFunc(14 - i, 8, ((fmt >>> i) & 1) === 1);

  for (let i = 0; i < 8; i++) setFunc(size - 1 - i, 8, ((fmt >>> i) & 1) === 1);
  for (let i = 8; i < 15; i++) setFunc(8, size - 15 + i, ((fmt >>> i) & 1) === 1);

  return modules;
}
