/**
 * Client-side image optimization & WebP conversion utility.
 * Converts raster images (PNG, JPEG, BMP, oversized WebP) to compressed `.webp`
 * using the browser's native WebP encoder before uploading, reducing payload size
 * and speeding up page loads.
 */

export interface WebpConvertOptions {
  /** Maximum width in pixels (preserves aspect ratio, never upscales). Default: 1920 */
  maxWidth?: number;
  /** Maximum height in pixels (preserves aspect ratio, never upscales). Default: 1200 */
  maxHeight?: number;
  /** WebP lossy quality (0..1). Default: 0.85 */
  quality?: number;
}

const CONVERTIBLE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/bmp",
  "image/avif",
]);

function replaceExtensionWithWebp(fileName: string): string {
  const trimmed = (fileName || "image").trim();
  const base = trimmed.replace(/\.[^/.]+$/, "");
  return `${base || "image"}.webp`;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(objectUrl);
      reject(err);
    };
    img.src = objectUrl;
  });
}

/**
 * Checks whether a file is a raster image eligible for WebP conversion.
 * Skips PDFs, documents, videos, SVGs, and animated GIFs.
 */
export function isConvertibleImage(file: File): boolean {
  if (!file) return false;
  const mime = (file.type || "").toLowerCase();
  if (CONVERTIBLE_MIME_TYPES.has(mime)) return true;
  if (!mime) {
    return /\.(png|jpe?g|webp|bmp|avif)$/i.test(file.name || "");
  }
  return false;
}

/**
 * Converts an eligible image File into a compressed `.webp` File.
 * Non-image files (e.g. PDF, DOCX, MP4, GIF, SVG) are returned unchanged.
 */
export async function convertImageToWebp(
  file: File,
  options: WebpConvertOptions = {},
): Promise<File> {
  if (typeof window === "undefined" || !isConvertibleImage(file)) {
    return file;
  }

  const maxWidth = options.maxWidth ?? 1920;
  const maxHeight = options.maxHeight ?? 1200;
  const quality = Math.min(1, Math.max(0.1, options.quality ?? 0.85));

  try {
    const img = await loadImageElement(file);
    const origW = img.naturalWidth || img.width;
    const origH = img.naturalHeight || img.height;
    if (!origW || !origH) return file;

    const scale = Math.min(1, maxWidth / origW, maxHeight / origH);
    const targetW = Math.max(1, Math.round(origW * scale));
    const targetH = Math.max(1, Math.round(origH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), "image/webp", quality);
    });

    if (!blob || blob.type !== "image/webp") {
      return file;
    }

    // If the input was already WebP, unchanged in dimensions, and already smaller, keep original
    const alreadyWebp =
      file.type.toLowerCase() === "image/webp" ||
      /\.webp$/i.test(file.name || "");
    if (alreadyWebp && scale === 1 && file.size <= blob.size) {
      return file;
    }

    const webpName = replaceExtensionWithWebp(file.name);
    return new File([blob], webpName, {
      type: "image/webp",
      lastModified: Date.now(),
    });
  } catch {
    // Graceful fallback to original file if canvas decode/encode fails
    return file;
  }
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => resolve("");
    reader.readAsDataURL(file);
  });
}
