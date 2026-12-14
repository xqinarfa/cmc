"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  ExternalLink,
  Eye,
  EyeOff,
  Home,
  Image as ImageIcon,
  Images,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { AppNavbar, AppFooter, AdminGuard } from "@/components/common";
import { ASSETS } from "@/lib/assets";
import {
  DEFAULT_HERO_BANNER_CONFIG,
  HeroBannerConfig,
  fetchHeroBannerConfig,
  loadHeroBannerConfig,
  resetHeroBannerConfigRemote,
  resolveBannerImageUrl,
  saveHeroBannerConfigRemote,
  uploadHeroBannerImage,
} from "@/lib/heroBannerData";

interface ToastState {
  message: string;
  tone: "success" | "warning" | "error";
}

function MasterBannerContent() {
  const [config, setConfig] = useState<HeroBannerConfig>(
    DEFAULT_HERO_BANNER_CONFIG,
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [uploadingSlideIdx, setUploadingSlideIdx] = useState<number | null>(
    null,
  );
  const [uploadingBulk, setUploadingBulk] = useState(false);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    let isMounted = true;
    setConfig(loadHeroBannerConfig());

    fetchHeroBannerConfig()
      .then((remote) => {
        if (isMounted && remote) {
          setConfig(remote);
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const activePreviewSlides = config.slides.filter(
    (s) => s.isActive !== false && s.imageUrl.trim(),
  );
  const previewSlides =
    activePreviewSlides.length > 0
      ? activePreviewSlides
      : DEFAULT_HERO_BANNER_CONFIG.slides;
  const safePreviewIdx = previewIdx % previewSlides.length;
  const currentPreviewSlide = previewSlides[safePreviewIdx];

  useEffect(() => {
    if (previewSlides.length <= 1) return;
    const ms = Math.max(2000, (config.autoPlayIntervalSec || 5) * 1000);
    const timer = setInterval(() => {
      setPreviewIdx((prev) => (prev + 1) % previewSlides.length);
    }, ms);
    return () => clearInterval(timer);
  }, [previewSlides.length, config.autoPlayIntervalSec]);

  const showToast = (
    message: string,
    tone: "success" | "warning" | "error" = "success",
  ) => {
    setToast({ message, tone });
    setTimeout(() => setToast(null), 4000);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await saveHeroBannerConfigRemote(config);
      setConfig(res.data);
      if (!res.success) {
        showToast(res.message, "error");
      } else if (!res.persistedToServer) {
        showToast(res.message, "warning");
      } else {
        showToast(res.message, "success");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      const res = await resetHeroBannerConfigRemote();
      setConfig(res.data);
      setPreviewIdx(0);
      if (!res.success) {
        showToast(res.message, "error");
      } else if (!res.persistedToServer) {
        showToast(res.message, "warning");
      } else {
        showToast(res.message, "success");
      }
    } finally {
      setResetting(false);
    }
  };

  const handleUploadSlideImage = async (idx: number, file: File | null) => {
    if (!file) return;
    setUploadingSlideIdx(idx);
    try {
      const res = await uploadHeroBannerImage(file);
      if (!res.success || !res.url) {
        showToast(res.message, "error");
        return;
      }
      setConfig((prev) => {
        const next = [...prev.slides];
        next[idx] = { ...next[idx], imageUrl: res.url! };
        return { ...prev, slides: next };
      });
      showToast(
        res.uploadedToServer
          ? `${res.message} Klik 'Simpan Perubahan' untuk menerbitkan.`
          : res.message,
        res.uploadedToServer ? "success" : "warning",
      );
    } finally {
      setUploadingSlideIdx(null);
    }
  };

  const handleBulkUploadImages = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingBulk(true);
    try {
      const uploadedSlides: HeroBannerConfig["slides"] = [];
      let failedCount = 0;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const res = await uploadHeroBannerImage(file);
        if (res.success && res.url) {
          const cleanName = file.name.replace(/\.[^/.]+$/, "");
          uploadedSlides.push({
            id: `slide-${Date.now()}-${i}`,
            imageUrl: res.url,
            caption: cleanName || `Banner ${config.slides.length + i + 1}`,
            isActive: true,
            positionX: 50,
            positionY: 50,
            objectFit: "cover",
          });
        } else {
          failedCount++;
        }
      }

      if (uploadedSlides.length > 0) {
        setConfig((prev) => ({
          ...prev,
          slides: [...prev.slides, ...uploadedSlides],
        }));
        showToast(
          failedCount > 0
            ? `${uploadedSlides.length} gambar ditambahkan (${failedCount} gagal). Klik 'Simpan Perubahan' untuk menerbitkan.`
            : `${uploadedSlides.length} gambar carousel berhasil diunggah. Klik 'Simpan Perubahan' untuk menerbitkan.`,
          failedCount > 0 ? "warning" : "success",
        );
      } else {
        showToast(
          "Tidak ada gambar yang berhasil diunggah (pastikan PNG/JPG/WEBP maks. 5MB).",
          "error",
        );
      }
    } finally {
      setUploadingBulk(false);
    }
  };

  const moveSlide = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= config.slides.length) return;
    setConfig((prev) => {
      const next = [...prev.slides];
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...prev, slides: next };
    });
  };

  const toggleSlideActive = (idx: number) => {
    setConfig((prev) => {
      const next = [...prev.slides];
      const current = next[idx];
      next[idx] = { ...current, isActive: current.isActive === false };
      return { ...prev, slides: next };
    });
  };

  const updateSlideFocalPoint = (
    idx: number,
    patch: Partial<{
      positionX: number;
      positionY: number;
      objectFit: "cover" | "contain";
    }>,
  ) => {
    setConfig((prev) => {
      const next = [...prev.slides];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, slides: next };
    });
    const slideId = config.slides[idx]?.id;
    const activeIdx = previewSlides.findIndex((s) => s.id === slideId);
    if (activeIdx >= 0) {
      setPreviewIdx(activeIdx);
    }
  };

  return (
    <div className="min-h-dvh w-full bg-[#f7f9fb] text-[#0f172a] font-sans antialiased selection:bg-[#0a2540] selection:text-white flex flex-col justify-between">
      <AppNavbar />

      {/* Hero Section */}
      <section
        className="relative w-full overflow-hidden pt-24 pb-28 text-white shadow-[0px_12px_28px_0px_rgba(15,23,42,0.08)]"
        style={{
          backgroundImage:
            "linear-gradient(134.65deg, rgb(10, 34, 68) 0%, rgb(13, 44, 84) 45%, rgb(11, 58, 107) 100%)",
          borderBottomLeftRadius: "24px",
          borderBottomRightRadius: "24px",
        }}
      >
        <div
          aria-hidden="true"
          className="absolute opacity-90 -right-[100px] -top-[100px] size-[500px] rounded-full pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(circle, rgba(37,99,235,0.35) 0%, rgba(37,99,235,0) 65%)",
          }}
        />
        <div className="w-full mx-auto px-6 sm:px-12 lg:px-18 xl:px-24 relative z-10">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-[12px] text-white/70 font-medium mb-2.5"
          >
            <Link
              href="/dashboard"
              className="text-white/60 hover:text-white transition-colors inline-flex items-center gap-1"
            >
              <Home className="size-3.5" strokeWidth={2} />
              <span>Beranda</span>
            </Link>
            <span className="text-white/40">/</span>
            <Link
              href="/master"
              className="text-white/60 hover:text-white transition-colors"
            >
              Master Data
            </Link>
            <span className="text-white/40">/</span>
            <span className="text-white font-semibold">Master Banner</span>
          </nav>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pt-1 pb-1">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
              className="flex flex-col gap-1.5 max-w-2xl"
            >
              <h1 className="text-[26px] sm:text-[28px] font-bold leading-tight text-white tracking-[-0.4px]">
                Master Banner &amp; Tampilan Hero
              </h1>
              <p className="text-[13.5px] font-normal leading-[21px] text-white/90">
                Atur teks hero halaman utama serta kelola carousel multi-gambar
                banner secara dinamis untuk seluruh pengguna.
              </p>
            </motion.div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/"
                className="h-9 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-[8px] bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[12px] font-semibold transition-all backdrop-blur-md"
              >
                <ExternalLink className="size-3.5" />
                <span>Lihat Beranda</span>
              </Link>
              <button
                type="button"
                onClick={handleReset}
                disabled={resetting || saving}
                className="h-9 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-[8px] bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[12px] font-semibold transition-all cursor-pointer disabled:opacity-50"
              >
                {resetting ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="size-3.5" />
                )}
                <span>Reset Default</span>
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || resetting}
                className="h-9 px-4 inline-flex items-center justify-center gap-1.5 rounded-[8px] bg-emerald-500 hover:bg-emerald-600 text-white text-[12px] font-semibold transition-all shadow-2xs cursor-pointer disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                <span>{saving ? "Menyimpan..." : "Simpan Perubahan"}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="w-full mx-auto px-4 sm:px-8 lg:px-16 xl:px-24 -mt-10 relative z-20 pb-16 flex-1 flex flex-col gap-5">
        {toast && (
          <div
            className={`px-4 py-3 rounded-[12px] text-xs font-semibold shadow-xs border ${
              toast.tone === "error"
                ? "bg-rose-50 border-rose-200 text-rose-800"
                : toast.tone === "warning"
                  ? "bg-amber-50 border-amber-200 text-amber-800"
                  : "bg-emerald-50 border-emerald-200 text-emerald-800"
            }`}
          >
            {toast.message}
          </div>
        )}

        {/* Section 0: Live Hero Preview */}
        <div className="bg-white border border-[#e2e6eb] rounded-[14px] p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#0f172a] flex items-center gap-2">
                <Sparkles className="size-4 text-indigo-600" />
                <span>Pratinjau Langsung Tampilan Hero</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Simulasi real-time tampilan Hero dan carousel ({previewSlides.length}{" "}
                slide aktif) pada halaman utama.
              </p>
            </div>
            {loading && (
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <Loader2 className="size-3.5 animate-spin" />
                Memuat data server...
              </span>
            )}
          </div>

          <div className="relative rounded-[12px] border border-[#e2e6eb] bg-white overflow-hidden min-h-[270px] sm:min-h-[300px] flex items-center p-5 sm:p-8">
            {/* Right photo banner preview */}
            <div
              aria-hidden="true"
              style={{
                width: `${Math.max(55, Math.min(95, config.imageWidthPercent || 72))}%`,
              }}
              className="absolute right-0 top-0 bottom-0 pointer-events-none select-none overflow-hidden transition-[width] duration-200"
            >
              <AnimatePresence initial={false}>
                <motion.img
                  key={currentPreviewSlide.id || safePreviewIdx}
                  src={resolveBannerImageUrl(currentPreviewSlide.imageUrl)}
                  alt={currentPreviewSlide.caption || ""}
                  initial={{ opacity: 0, scale: 1.03 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.65, ease: "easeInOut" }}
                  style={{
                    objectPosition: `${currentPreviewSlide.positionX ?? 50}% ${currentPreviewSlide.positionY ?? 50}%`,
                  }}
                  className={`absolute inset-0 w-full h-full ${
                    currentPreviewSlide.objectFit === "contain"
                      ? "object-contain"
                      : "object-cover"
                  }`}
                />
              </AnimatePresence>
              <div className="absolute inset-0 bg-gradient-to-r from-white via-white/55 to-transparent" />
            </div>

            {/* Left text preview */}
            <div className="relative z-10 max-w-md flex flex-col gap-2.5">
              <span className="text-[10px] font-extrabold text-[#64748b] tracking-[1.2px] uppercase">
                {config.tagline}
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-[#0b1c38] tracking-tight leading-[1.12]">
                {config.headlineLine1 && (
                  <span className="block">{config.headlineLine1}</span>
                )}
                {config.headlineLine2 && (
                  <span className="block">{config.headlineLine2}</span>
                )}
                {config.headlineLine3 && (
                  <span className="block">{config.headlineLine3}</span>
                )}
              </h3>
              <p className="text-xs sm:text-[13px] text-[#475569] leading-relaxed line-clamp-3">
                {config.subtitle}
              </p>

              {previewSlides.length > 1 && (
                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewIdx(
                        (prev) =>
                          (prev - 1 + previewSlides.length) %
                          previewSlides.length,
                      )
                    }
                    className="size-6 rounded-full bg-white/90 hover:bg-white border border-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                    aria-label="Slide sebelumnya"
                  >
                    <ChevronLeft className="size-3.5" />
                  </button>
                  <div className="flex items-center gap-1">
                    {previewSlides.map((s, idx) => (
                      <button
                        key={s.id || idx}
                        type="button"
                        onClick={() => setPreviewIdx(idx)}
                        aria-label={`Preview slide ${idx + 1}`}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          idx === safePreviewIdx
                            ? "w-5 bg-[#0b1c38]"
                            : "w-1.5 bg-slate-300"
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewIdx((prev) => (prev + 1) % previewSlides.length)
                    }
                    className="size-6 rounded-full bg-white/90 hover:bg-white border border-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                    aria-label="Slide berikutnya"
                  >
                    <ChevronRight className="size-3.5" />
                  </button>
                  <span className="text-[10.5px] font-semibold text-slate-500 ml-1">
                    {safePreviewIdx + 1} / {previewSlides.length}
                  </span>
                </div>
              )}
            </div>

            {/* Floating Glass Card Preview */}
            <div className="hidden lg:flex items-center justify-between gap-3 absolute bottom-4 right-5 z-20 w-[330px] backdrop-blur-xs bg-white/95 border border-slate-200/80 rounded-xl p-3 shadow-md">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="size-8 rounded-lg bg-[#eff6ff] flex items-center justify-center shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={ASSETS.sparkleBlue}
                    alt=""
                    className="size-4"
                    aria-hidden="true"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#0f172a] truncate">
                    {config.cardTitle}
                  </div>
                  <div className="text-[11px] text-[#64748b] truncate">
                    {config.cardSubtitle}
                  </div>
                </div>
              </div>
              <ArrowRight className="size-4 text-slate-400 shrink-0" />
            </div>
          </div>
        </div>

        {/* Section 1: Carousel Gambar Hero */}
        <div className="bg-white border border-[#e2e6eb] rounded-[14px] p-5 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#0f172a] flex items-center gap-2">
                <ImageIcon className="size-4 text-[#0a2540]" />
                <span>
                  Daftar Gambar Carousel Hero ({config.slides.length} slide,{" "}
                  {activePreviewSlides.length} aktif)
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tambahkan lebih dari 1 gambar untuk mengaktifkan carousel
                otomatis di halaman utama.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 border border-[#e2e6eb] rounded-[8px] px-2.5 h-8.5">
                <span className="whitespace-nowrap">Lebar Gambar:</span>
                <input
                  type="range"
                  min={55}
                  max={95}
                  step={1}
                  value={config.imageWidthPercent || 72}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      imageWidthPercent: Math.max(
                        55,
                        Math.min(95, Number(e.target.value) || 72),
                      ),
                    }))
                  }
                  className="w-20 accent-[#0a2244] cursor-pointer"
                />
                <span className="font-bold text-[#0f172a] w-8 text-right">
                  {config.imageWidthPercent || 72}%
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-slate-600 bg-slate-50 border border-[#e2e6eb] rounded-[8px] px-2.5 h-8.5">
                <span>Interval:</span>
                <input
                  type="number"
                  min={2}
                  max={60}
                  value={config.autoPlayIntervalSec}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      autoPlayIntervalSec: Math.max(
                        2,
                        Math.min(60, Number(e.target.value) || 5),
                      ),
                    }))
                  }
                  className="w-12 text-center font-bold text-[#0f172a] bg-white border border-[#e2e6eb] rounded px-1 py-0.5"
                />
                <span>dtk</span>
              </div>

              <label className="h-8.5 px-3 rounded-[8px] bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                {uploadingBulk ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Images className="size-3.5" />
                )}
                <span>
                  {uploadingBulk ? "Mengunggah..." : "Unggah Banyak Gambar"}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  disabled={uploadingBulk}
                  onChange={(e) => {
                    handleBulkUploadImages(e.target.files);
                    e.currentTarget.value = "";
                  }}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={() =>
                  setConfig((prev) => ({
                    ...prev,
                    slides: [
                      ...prev.slides,
                      {
                        id: `slide-${Date.now()}`,
                        imageUrl: "",
                        caption: `Banner ${prev.slides.length + 1}`,
                        isActive: true,
                        positionX: 50,
                        positionY: 50,
                        objectFit: "cover",
                      },
                    ],
                  }))
                }
                className="h-8.5 px-3 rounded-[8px] bg-[#0a2244] hover:bg-[#13396b] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="size-3.5" />
                <span>Tambah Slide</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {config.slides.map((slide, idx) => {
              const isSlideActive = slide.isActive !== false;
              const isUploadingThis = uploadingSlideIdx === idx;
              return (
                <div
                  key={slide.id}
                  className={`p-4 rounded-[12px] border flex flex-col md:flex-row gap-4 items-start transition-colors ${
                    isSlideActive
                      ? "border-[#e2e6eb] bg-slate-50/50"
                      : "border-slate-200/70 bg-slate-100/60 opacity-75"
                  }`}
                >
                  {/* Interactive Thumbnail Preview (click to set focal point center) */}
                  <div className="w-full md:w-52 shrink-0 flex flex-col gap-1.5">
                    <div
                      role="button"
                      tabIndex={0}
                      title="Klik pada gambar untuk menentukan titik fokus (center) tampilan Hero"
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const x = Math.round(
                          ((e.clientX - rect.left) / rect.width) * 100,
                        );
                        const y = Math.round(
                          ((e.clientY - rect.top) / rect.height) * 100,
                        );
                        updateSlideFocalPoint(idx, {
                          positionX: Math.max(0, Math.min(100, x)),
                          positionY: Math.max(0, Math.min(100, y)),
                        });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          updateSlideFocalPoint(idx, {
                            positionX: 50,
                            positionY: 50,
                          });
                        }
                      }}
                      className="w-full h-28 rounded-[10px] border border-[#e2e6eb] bg-slate-100 overflow-hidden flex items-center justify-center relative cursor-crosshair group"
                    >
                      {slide.imageUrl ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={resolveBannerImageUrl(slide.imageUrl)}
                            alt={slide.caption || `Banner ${idx + 1}`}
                            style={{
                              objectPosition: `${slide.positionX ?? 50}% ${slide.positionY ?? 50}%`,
                            }}
                            className={`w-full h-full ${
                              slide.objectFit === "contain"
                                ? "object-contain"
                                : "object-cover"
                            }`}
                          />
                          {/* Focal Point Crosshair Dot */}
                          <span
                            aria-hidden="true"
                            style={{
                              left: `${slide.positionX ?? 50}%`,
                              top: `${slide.positionY ?? 50}%`,
                            }}
                            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 size-4 rounded-full border-2 border-white bg-blue-600/85 shadow-[0_0_0_2px_rgba(15,23,42,0.4)]"
                          />
                        </>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          Pratinjau Gambar
                        </span>
                      )}
                      {!isSlideActive && (
                        <span className="absolute top-1.5 left-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-900/75 text-white">
                          Nonaktif
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-500 text-center flex items-center justify-center gap-1">
                      <Crosshair className="size-3 text-blue-600" />
                      <span>
                        Klik gambar untuk atur fokus ({slide.positionX ?? 50}%,{" "}
                        {slide.positionY ?? 50}%)
                      </span>
                    </span>
                  </div>

                  {/* Fields */}
                  <div className="flex-1 w-full space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Slide #{idx + 1}
                        </span>
                        <span
                          className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-full ${
                            isSlideActive
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {isSlideActive ? "Aktif" : "Disembunyikan"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => toggleSlideActive(idx)}
                          className="p-1 rounded border border-[#e2e6eb] bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
                          title={
                            isSlideActive
                              ? "Sembunyikan slide"
                              : "Tampilkan slide"
                          }
                        >
                          {isSlideActive ? (
                            <Eye className="size-3.5 text-emerald-600" />
                          ) : (
                            <EyeOff className="size-3.5 text-slate-400" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSlide(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 rounded border border-[#e2e6eb] bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                          title="Geser ke atas"
                        >
                          <ArrowUp className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSlide(idx, 1)}
                          disabled={idx === config.slides.length - 1}
                          className="p-1 rounded border border-[#e2e6eb] bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                          title="Geser ke bawah"
                        >
                          <ArrowDown className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              slides: prev.slides.filter(
                                (s) => s.id !== slide.id,
                              ),
                            }))
                          }
                          disabled={config.slides.length <= 1}
                          className="p-1 rounded text-rose-600 hover:bg-rose-50 disabled:opacity-40 cursor-pointer"
                          title="Hapus slide"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={slide.caption || ""}
                        onChange={(e) => {
                          const next = [...config.slides];
                          next[idx] = { ...slide, caption: e.target.value };
                          setConfig((prev) => ({ ...prev, slides: next }));
                        }}
                        placeholder="Keterangan Banner"
                        className="h-8 px-2.5 rounded-[8px] border border-[#e2e6eb] bg-white text-xs"
                      />
                      <input
                        type="text"
                        value={slide.imageUrl}
                        onChange={(e) => {
                          const next = [...config.slides];
                          next[idx] = { ...slide, imageUrl: e.target.value };
                          setConfig((prev) => ({ ...prev, slides: next }));
                        }}
                        placeholder="URL Gambar (/uploads/... atau /assets/... atau https://...)"
                        className="sm:col-span-2 h-8 px-2.5 rounded-[8px] border border-[#e2e6eb] bg-white text-xs font-mono"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <label className="inline-flex items-center gap-1.5 h-7.5 px-2.5 rounded-[8px] bg-white border border-[#e2e6eb] hover:bg-slate-100 text-[11px] font-semibold text-slate-700 cursor-pointer">
                        {isUploadingThis ? (
                          <Loader2 className="size-3.5 animate-spin text-blue-600" />
                        ) : (
                          <Upload className="size-3.5" />
                        )}
                        <span>
                          {isUploadingThis
                            ? "Mengonversi ke WebP & mengunggah..."
                            : "Unggah Gambar (otomatis dikonversi ke WebP)"}
                        </span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          disabled={isUploadingThis}
                          onChange={(e) => {
                            handleUploadSlideImage(
                              idx,
                              e.target.files?.[0] || null,
                            );
                            e.currentTarget.value = "";
                          }}
                          className="hidden"
                        />
                      </label>

                      {/* Fit Mode Toggle */}
                      <div className="inline-flex items-center rounded-[8px] border border-[#e2e6eb] bg-white overflow-hidden text-[11px]">
                        <button
                          type="button"
                          onClick={() =>
                            updateSlideFocalPoint(idx, { objectFit: "cover" })
                          }
                          className={`px-2 py-1 font-semibold cursor-pointer transition-colors ${
                            (slide.objectFit || "cover") === "cover"
                              ? "bg-[#0a2244] text-white"
                              : "text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          Penuh (Cover)
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSlideFocalPoint(idx, { objectFit: "contain" })
                          }
                          className={`px-2 py-1 font-semibold cursor-pointer transition-colors ${
                            slide.objectFit === "contain"
                              ? "bg-[#0a2244] text-white"
                              : "text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          Utuh (Contain)
                        </button>
                      </div>
                    </div>

                    {/* Focal Point / Center Position Sliders & Presets */}
                    <div className="p-2.5 rounded-[8px] bg-white border border-[#e2e6eb] space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-700 flex items-center gap-1">
                          <Crosshair className="size-3 text-blue-600" />
                          <span>Atur Posisi / Center Gambar</span>
                        </span>
                        <div className="flex flex-wrap items-center gap-1">
                          {[
                            { label: "Kiri", x: 15, y: 50 },
                            { label: "Tengah", x: 50, y: 50 },
                            { label: "Kanan", x: 85, y: 50 },
                            { label: "Atas", x: 50, y: 20 },
                            { label: "Bawah", x: 50, y: 80 },
                          ].map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() =>
                                updateSlideFocalPoint(idx, {
                                  positionX: preset.x,
                                  positionY: preset.y,
                                })
                              }
                              className="px-2 py-0.5 rounded bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-[10.5px] font-semibold text-slate-600 cursor-pointer transition-colors"
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <label className="flex items-center gap-2 text-[11px] text-slate-600">
                          <span className="w-16 shrink-0">Horizontal</span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={slide.positionX ?? 50}
                            onChange={(e) =>
                              updateSlideFocalPoint(idx, {
                                positionX: Number(e.target.value),
                              })
                            }
                            className="flex-1 accent-blue-600 cursor-pointer"
                          />
                          <span className="w-8 text-right font-mono font-semibold text-slate-800">
                            {slide.positionX ?? 50}%
                          </span>
                        </label>
                        <label className="flex items-center gap-2 text-[11px] text-slate-600">
                          <span className="w-16 shrink-0">Vertikal</span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={slide.positionY ?? 50}
                            onChange={(e) =>
                              updateSlideFocalPoint(idx, {
                                positionY: Number(e.target.value),
                              })
                            }
                            className="flex-1 accent-blue-600 cursor-pointer"
                          />
                          <span className="w-8 text-right font-mono font-semibold text-slate-800">
                            {slide.positionY ?? 50}%
                          </span>
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section 2: Teks Hero */}
        <div className="bg-white border border-[#e2e6eb] rounded-[14px] p-5 shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-[#0f172a]">
            Teks &amp; Konten Hero Halaman Utama
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tagline Atas
              </label>
              <input
                type="text"
                value={config.tagline}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, tagline: e.target.value }))
                }
                className="w-full h-9 px-3 rounded-[8px] border border-[#e2e6eb] text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Headline Baris 1
              </label>
              <input
                type="text"
                value={config.headlineLine1}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    headlineLine1: e.target.value,
                  }))
                }
                className="w-full h-9 px-3 rounded-[8px] border border-[#e2e6eb] text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Headline Baris 2
              </label>
              <input
                type="text"
                value={config.headlineLine2}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    headlineLine2: e.target.value,
                  }))
                }
                className="w-full h-9 px-3 rounded-[8px] border border-[#e2e6eb] text-xs"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Headline Baris 3
              </label>
              <input
                type="text"
                value={config.headlineLine3}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    headlineLine3: e.target.value,
                  }))
                }
                className="w-full h-9 px-3 rounded-[8px] border border-[#e2e6eb] text-xs"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Deskripsi Hero
              </label>
              <textarea
                rows={3}
                value={config.subtitle}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, subtitle: e.target.value }))
                }
                className="w-full p-2.5 rounded-[8px] border border-[#e2e6eb] text-xs resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Judul Kartu Mengambang
              </label>
              <input
                type="text"
                value={config.cardTitle}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, cardTitle: e.target.value }))
                }
                className="w-full h-9 px-3 rounded-[8px] border border-[#e2e6eb] text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Subjudul Kartu Mengambang
              </label>
              <input
                type="text"
                value={config.cardSubtitle}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    cardSubtitle: e.target.value,
                  }))
                }
                className="w-full h-9 px-3 rounded-[8px] border border-[#e2e6eb] text-xs"
              />
            </div>
          </div>
        </div>
      </main>

      <AppFooter />
    </div>
  );
}

export default function MasterBannerPage() {
  return (
    <AdminGuard>
      <MasterBannerContent />
    </AdminGuard>
  );
}
