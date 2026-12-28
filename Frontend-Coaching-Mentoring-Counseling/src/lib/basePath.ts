/**
 * Subpath tempat aplikasi di-deploy, mis. "/cmc" untuk
 * https://bpsdm.kemenhub.go.id/cmc. Kosong saat berjalan di root (dev lokal).
 *
 * Next.js otomatis menambahkan basePath untuk <Link>, router dan /_next,
 * tapi TIDAK untuk <img src>, CSS url(), metadata icon, atau window.location.
 * Gunakan withBasePath() untuk path seperti itu.
 */
export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");

export function withBasePath(path: string): string {
  if (!BASE_PATH || !path.startsWith("/") || path.startsWith(`${BASE_PATH}/`)) {
    return path;
  }
  return `${BASE_PATH}${path}`;
}
