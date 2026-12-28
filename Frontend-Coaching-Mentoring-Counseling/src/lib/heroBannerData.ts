import { ASSETS } from "@/lib/assets";
import { withBasePath } from "@/lib/basePath";
import { resolveBackendFileUrl } from "@/lib/api/sik";
import { convertImageToWebp, fileToDataUrl } from "@/lib/imageToWebp";

export interface HeroBannerSlide {
  id: string;
  imageUrl: string;
  caption?: string;
  isActive?: boolean;
  /** Horizontal focal point in % (0 = left, 50 = center, 100 = right) */
  positionX?: number;
  /** Vertical focal point in % (0 = top, 50 = center, 100 = bottom) */
  positionY?: number;
  /** Image fit mode: cover (fill neatly) or contain (show full image) */
  objectFit?: "cover" | "contain";
}

export interface HeroBannerConfig {
  tagline: string;
  headlineLine1: string;
  headlineLine2: string;
  headlineLine3: string;
  subtitle: string;
  cardTitle: string;
  cardSubtitle: string;
  autoPlayIntervalSec: number;
  /** Desktop hero banner image container width in vw percentage (55 - 95, default 72) */
  imageWidthPercent: number;
  slides: HeroBannerSlide[];
  updatedAt: string;
}

const STORAGE_KEY = "cmc_hero_banner_config_v1";

export const DEFAULT_HERO_BANNER_CONFIG: HeroBannerConfig = {
  tagline: "BERSAMA MEMBANGUN SDM UNGGUL",
  headlineLine1: "Kembangkan",
  headlineLine2: "Kompetensi.",
  headlineLine3: "Bertumbuh Bersama.",
  subtitle:
    "Platform Coaching, Mentoring, dan Counselling Kementerian Perhubungan untuk mendukung pengembangan kompetensi pegawai secara terstruktur, terukur, dan terintegrasi.",
  cardTitle: "Pengembangan hari ini",
  cardSubtitle: "untuk pelayanan yang lebih baik di masa depan.",
  autoPlayIntervalSec: 5,
  imageWidthPercent: 72,
  slides: [
    {
      id: "slide-default-1",
      imageUrl: ASSETS.heroBanner,
      caption: "Banner Utama CMC Kemenhub",
      isActive: true,
      positionX: 50,
      positionY: 50,
      objectFit: "cover",
    },
  ],
  updatedAt: new Date().toISOString(),
};

function getApiBaseUrl(): string {
  const envUrl =
    process.env.NEXT_PUBLIC_API_URL ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    "http://localhost:8080/api/v1";
  const clean = envUrl.replace(/\/$/, "");
  return clean.endsWith("/api/v1") ? clean : `${clean}/api/v1`;
}

function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return (
      localStorage.getItem("auth_token") ||
      localStorage.getItem("token") ||
      localStorage.getItem("cmc_token")
    );
  } catch {
    return null;
  }
}

/**
 * Resolves a slide image URL for rendering:
 * - Absolute URLs (`http://`, `https://`, `data:`, `blob:`) are returned as-is.
 * - Frontend public assets (`/assets/...`, `/hero-...`) are returned as-is.
 * - Backend uploaded paths (`/uploads/...`) are resolved against backend origin.
 */
export function resolveBannerImageUrl(url?: string): string {
  if (!url) return ASSETS.heroBanner;
  const trimmed = url.trim();
  if (!trimmed) return ASSETS.heroBanner;
  if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) {
    return trimmed;
  }
  // Public asset frontend: tambahkan basePath (mis. /cmc) bila belum ada
  if (trimmed.startsWith("/assets/") || trimmed.startsWith(withBasePath("/assets/"))) {
    return withBasePath(trimmed);
  }
  if (trimmed.startsWith("/uploads/")) {
    return resolveBackendFileUrl(trimmed);
  }
  return trimmed;
}

function clampPercent(val: unknown, fallback: number): number {
  if (typeof val !== "number" || Number.isNaN(val)) return fallback;
  return Math.max(0, Math.min(100, Math.round(val)));
}

export function normalizeHeroBannerConfig(
  parsed?: Partial<HeroBannerConfig> | null,
): HeroBannerConfig {
  if (!parsed) return DEFAULT_HERO_BANNER_CONFIG;
  const rawSlides = Array.isArray(parsed.slides)
    ? parsed.slides
        .filter((s): s is HeroBannerSlide => Boolean(s && s.imageUrl?.trim()))
        .map((s, idx) => ({
          id: s.id || `slide-${idx + 1}`,
          imageUrl: s.imageUrl.trim(),
          caption: s.caption || "",
          isActive: s.isActive !== false,
          positionX: clampPercent(s.positionX, 50),
          positionY: clampPercent(s.positionY, 50),
          objectFit: (s.objectFit === "contain" ? "contain" : "cover") as
            | "cover"
            | "contain",
        }))
    : [];

  const imageWidthPercent =
    typeof parsed.imageWidthPercent === "number" &&
    parsed.imageWidthPercent >= 55 &&
    parsed.imageWidthPercent <= 95
      ? Math.round(parsed.imageWidthPercent)
      : DEFAULT_HERO_BANNER_CONFIG.imageWidthPercent;

  return {
    tagline: parsed.tagline || DEFAULT_HERO_BANNER_CONFIG.tagline,
    headlineLine1:
      parsed.headlineLine1 ?? DEFAULT_HERO_BANNER_CONFIG.headlineLine1,
    headlineLine2:
      parsed.headlineLine2 ?? DEFAULT_HERO_BANNER_CONFIG.headlineLine2,
    headlineLine3:
      parsed.headlineLine3 ?? DEFAULT_HERO_BANNER_CONFIG.headlineLine3,
    subtitle: parsed.subtitle || DEFAULT_HERO_BANNER_CONFIG.subtitle,
    cardTitle: parsed.cardTitle || DEFAULT_HERO_BANNER_CONFIG.cardTitle,
    cardSubtitle:
      parsed.cardSubtitle || DEFAULT_HERO_BANNER_CONFIG.cardSubtitle,
    autoPlayIntervalSec:
      typeof parsed.autoPlayIntervalSec === "number" &&
      parsed.autoPlayIntervalSec >= 2
        ? Math.min(60, parsed.autoPlayIntervalSec)
        : DEFAULT_HERO_BANNER_CONFIG.autoPlayIntervalSec,
    imageWidthPercent,
    slides:
      rawSlides.length > 0 ? rawSlides : DEFAULT_HERO_BANNER_CONFIG.slides,
    updatedAt: parsed.updatedAt || DEFAULT_HERO_BANNER_CONFIG.updatedAt,
  };
}

export function loadHeroBannerConfig(): HeroBannerConfig {
  if (typeof window === "undefined") return DEFAULT_HERO_BANNER_CONFIG;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_HERO_BANNER_CONFIG;
    return normalizeHeroBannerConfig(JSON.parse(raw));
  } catch {
    return DEFAULT_HERO_BANNER_CONFIG;
  }
}

export function saveHeroBannerConfig(config: HeroBannerConfig): void {
  if (typeof window === "undefined") return;
  const payload = normalizeHeroBannerConfig({
    ...config,
    updatedAt: new Date().toISOString(),
  });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore localStorage quota errors when backend stores canonical data
  }
  window.dispatchEvent(
    new CustomEvent("cmc_hero_banner_updated", { detail: payload }),
  );
}

export function resetHeroBannerConfig(): HeroBannerConfig {
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
    window.dispatchEvent(
      new CustomEvent("cmc_hero_banner_updated", {
        detail: DEFAULT_HERO_BANNER_CONFIG,
      }),
    );
  }
  return DEFAULT_HERO_BANNER_CONFIG;
}

/**
 * Fetches the authoritative Hero Banner config from the backend API (public endpoint).
 * Syncs the result into localStorage cache and falls back to cached/default config if offline.
 */
export async function fetchHeroBannerConfig(): Promise<HeroBannerConfig> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/master/banner`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) {
      return loadHeroBannerConfig();
    }
    const json = await res.json();
    const data = json?.data || json;
    const normalized = normalizeHeroBannerConfig(data);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    } catch {}
    return normalized;
  } catch {
    return loadHeroBannerConfig();
  }
}

/**
 * Persists Hero Banner configuration to the backend API (Super Admin / Admin)
 * and updates local cache + broadcasts update event.
 */
export async function saveHeroBannerConfigRemote(
  config: HeroBannerConfig,
): Promise<{
  success: boolean;
  persistedToServer: boolean;
  message: string;
  data: HeroBannerConfig;
}> {
  const payload = normalizeHeroBannerConfig({
    ...config,
    updatedAt: new Date().toISOString(),
  });

  const token = getAuthToken();
  try {
    const res = await fetch(`${getApiBaseUrl()}/master/banner`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });

    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const errMsg =
        json?.message || `Gagal menyimpan ke server (HTTP ${res.status})`;
      return {
        success: false,
        persistedToServer: false,
        message: errMsg,
        data: payload,
      };
    }

    const saved = normalizeHeroBannerConfig(json?.data || payload);
    saveHeroBannerConfig(saved);
    return {
      success: true,
      persistedToServer: true,
      message:
        json?.message ||
        "Perubahan Master Banner Hero berhasil disimpan ke server!",
      data: saved,
    };
  } catch {
    // Offline fallback: persist locally so preview still works
    saveHeroBannerConfig(payload);
    return {
      success: true,
      persistedToServer: false,
      message:
        "Server tidak terjangkau — perubahan disimpan sementara di browser lokal.",
      data: payload,
    };
  }
}

/**
 * Resets Hero Banner configuration on the backend API (Super Admin / Admin).
 */
export async function resetHeroBannerConfigRemote(): Promise<{
  success: boolean;
  persistedToServer: boolean;
  message: string;
  data: HeroBannerConfig;
}> {
  const token = getAuthToken();
  try {
    const res = await fetch(`${getApiBaseUrl()}/master/banner/reset`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        success: false,
        persistedToServer: false,
        message:
          json?.message || `Gagal mereset Master Banner (HTTP ${res.status})`,
        data: DEFAULT_HERO_BANNER_CONFIG,
      };
    }
    const restored = normalizeHeroBannerConfig(
      json?.data || DEFAULT_HERO_BANNER_CONFIG,
    );
    saveHeroBannerConfig(restored);
    return {
      success: true,
      persistedToServer: true,
      message:
        json?.message ||
        "Tampilan Hero & Banner dikembalikan ke pengaturan bawaan.",
      data: restored,
    };
  } catch {
    const restored = resetHeroBannerConfig();
    return {
      success: true,
      persistedToServer: false,
      message:
        "Server tidak terjangkau — pengaturan lokal dikembalikan ke default.",
      data: restored,
    };
  }
}

/**
 * Converts the selected image to compressed WebP (max 1920x1200, quality 0.85)
 * and uploads it to the backend `/api/v1/master/banner/upload` endpoint.
 * Falls back to a local WebP DataURL only if the backend is unreachable.
 */
export async function uploadHeroBannerImage(file: File): Promise<{
  success: boolean;
  url?: string;
  uploadedToServer?: boolean;
  message: string;
}> {
  if (file.size > 15 * 1024 * 1024) {
    return {
      success: false,
      message: "Ukuran gambar mentah maksimal 15 MB sebelum konversi WebP.",
    };
  }

  const webpFile = await convertImageToWebp(file, {
    maxWidth: 1920,
    maxHeight: 1200,
    quality: 0.85,
  });

  if (webpFile.size > 5 * 1024 * 1024) {
    return {
      success: false,
      message: "Ukuran gambar hasil konversi WebP melebihi batas 5 MB.",
    };
  }

  const token = getAuthToken();
  const formData = new FormData();
  formData.append("file", webpFile);

  try {
    const res = await fetch(`${getApiBaseUrl()}/master/banner/upload`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: formData,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        success: false,
        message:
          json?.message || `Gagal mengunggah gambar (HTTP ${res.status})`,
      };
    }
    const url = json?.data?.url;
    if (!url) {
      return {
        success: false,
        message: "Server tidak mengembalikan URL gambar.",
      };
    }
    const kb = Math.max(1, Math.round(webpFile.size / 1024));
    return {
      success: true,
      url,
      uploadedToServer: true,
      message: `Gambar berhasil dikonversi ke WebP (${kb} KB) & diunggah.`,
    };
  } catch {
    // Fallback to WebP DataURL if offline (only for <= 2MB)
    if (webpFile.size > 2 * 1024 * 1024) {
      return {
        success: false,
        message:
          "Server tidak terjangkau dan ukuran WebP melebihi batas lokal 2 MB.",
      };
    }
    const dataUrl = await fileToDataUrl(webpFile);
    if (!dataUrl) {
      return { success: false, message: "Gagal membaca file gambar." };
    }
    const kb = Math.max(1, Math.round(webpFile.size / 1024));
    return {
      success: true,
      url: dataUrl,
      uploadedToServer: false,
      message: `Gambar dikonversi ke WebP (${kb} KB) secara lokal (server tidak terjangkau).`,
    };
  }
}
