"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { ASSETS } from "@/lib/assets";
import {
  DEFAULT_HERO_BANNER_CONFIG,
  HeroBannerConfig,
  fetchHeroBannerConfig,
  loadHeroBannerConfig,
  resolveBannerImageUrl,
} from "@/lib/heroBannerData";

export default function HeroSection() {
  const [config, setConfig] = useState<HeroBannerConfig>(
    DEFAULT_HERO_BANNER_CONFIG,
  );
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    let isMounted = true;
    setConfig(loadHeroBannerConfig());

    fetchHeroBannerConfig().then((remote) => {
      if (isMounted && remote) {
        setConfig(remote);
      }
    });

    const onUpdate = () => {
      setConfig(loadHeroBannerConfig());
      setActiveSlide(0);
    };
    window.addEventListener("cmc_hero_banner_updated", onUpdate);
    return () => {
      isMounted = false;
      window.removeEventListener("cmc_hero_banner_updated", onUpdate);
    };
  }, []);

  const activeSlides = config.slides.filter(
    (s) => s.isActive !== false && s.imageUrl?.trim(),
  );
  const slides =
    activeSlides.length > 0 ? activeSlides : DEFAULT_HERO_BANNER_CONFIG.slides;
  const safeIndex = activeSlide % slides.length;
  const currentSlide = slides[safeIndex];
  const heroWidthVw = Math.max(
    55,
    Math.min(95, config.imageWidthPercent || 72),
  );
  const posX =
    typeof currentSlide.positionX === "number" ? currentSlide.positionX : 50;
  const posY =
    typeof currentSlide.positionY === "number" ? currentSlide.positionY : 50;
  const fitClass =
    currentSlide.objectFit === "contain" ? "object-contain" : "object-cover";

  useEffect(() => {
    if (slides.length <= 1 || isPaused) return;
    const ms = Math.max(2000, (config.autoPlayIntervalSec || 5) * 1000);
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, ms);
    return () => clearInterval(timer);
  }, [slides.length, config.autoPlayIntervalSec, isPaused]);

  return (
    <section className="relative w-full min-h-[calc(100vh-80px)] min-h-[calc(100dvh-80px)] flex flex-col justify-between pb-8 lg:pb-12 overflow-hidden">
      {/* Full-bleed Photo Banner Carousel */}
      <div
        aria-hidden
        style={{ "--hero-img-w": `${heroWidthVw}vw` } as React.CSSProperties}
        className="absolute right-0 top-0 h-full w-full lg:w-[var(--hero-img-w)] pointer-events-none select-none overflow-hidden z-0 transition-[width] duration-300"
      >
        <AnimatePresence initial={false}>
          <motion.img
            key={currentSlide.id || safeIndex}
            src={resolveBannerImageUrl(currentSlide.imageUrl)}
            alt={currentSlide.caption || ""}
            initial={{ opacity: 0, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75, ease: "easeInOut" }}
            style={{ objectPosition: `${posX}% ${posY}%` }}
            className={`absolute inset-0 w-full h-[76vh] ${fitClass}`}
          />
        </AnimatePresence>
        {/* Smooth Radial Gradient Mask blending left text area into crisp hero banner */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          preserveAspectRatio="none"
          viewBox="0 0 1329 468"
          aria-hidden="true"
        >
          <defs>
            <radialGradient
              id="heroMaskGrad"
              gradientUnits="userSpaceOnUse"
              cx="0"
              cy="0"
              r="10"
              gradientTransform="matrix(133.67 -3.6613e-9 0.0000042412 317.77 0.0000031231 234)"
            >
              <stop stopColor="#ffffff" stopOpacity="1" offset="0.24" />
              <stop stopColor="#ffffff" stopOpacity="0" offset="0.52" />
            </radialGradient>
          </defs>
          <rect
            x="0"
            y="0"
            width="100%"
            height="100%"
            fill="url(#heroMaskGrad)"
          />
        </svg>
        {/* Mobile text contrast overlay */}
        <div className="absolute inset-0 bg-gradient-to-r from-white via-white/90 to-white/45 lg:hidden" />
      </div>

      {/* Main Container aligned to 1440px / 1680px Grid */}
      <div className="relative z-10 w-full max-w-[1440px] 2xl:max-w-[1680px] mx-auto px-4 sm:px-8 md:px-12 lg:px-16 2xl:px-20 flex-1 flex flex-col justify-between">
        {/* Hero Banner Area: flex-1 ensures balanced vertical centering on full-height viewports */}
        <div className="relative w-full flex-1 min-h-[420px] sm:min-h-[468px] 2xl:min-h-[520px] flex items-center py-6 lg:py-4">
          {/* Left Hero Content (Figma 748:3482) */}
          <div className="relative z-10 flex flex-col gap-3.5 sm:gap-5 lg:gap-6 2xl:gap-8 items-start max-w-[560px] lg:max-w-[620px] xl:max-w-[700px] 2xl:max-w-[800px] py-6 sm:py-8 lg:py-0">
            {/* Tagline */}
            <div className="text-[10px] xs:text-[11px] sm:text-xs md:text-[13px] 2xl:text-[15px] font-extrabold text-[#64748b] tracking-[1px] sm:tracking-[1.2px] 2xl:tracking-[1.5px] uppercase whitespace-nowrap">
              {config.tagline}
            </div>

            {/* Heading 1 - Fluid Responsive Typography across all screen resolutions */}
            <div className="w-full">
              <h1 className="text-[clamp(1.75rem,3.2vw+0.75rem,3.75rem)] 2xl:text-[4.25rem] font-extrabold text-[#0b1c38] tracking-[-0.03em] leading-[1.12]">
                {config.headlineLine1 && (
                  <span className="block">{config.headlineLine1}</span>
                )}
                {config.headlineLine2 && (
                  <span className="block">{config.headlineLine2}</span>
                )}
                {config.headlineLine3 && (
                  <span className="block">{config.headlineLine3}</span>
                )}
              </h1>
            </div>

            {/* Subtitle / Description */}
            <div className="max-w-[480px] sm:max-w-[520px] lg:max-w-[580px] xl:max-w-[640px] 2xl:max-w-[720px]">
              <p className="text-[clamp(0.875rem,0.65vw+0.65rem,1.15rem)] 2xl:text-[1.25rem] text-[#475569] leading-relaxed">
                {config.subtitle}
              </p>
            </div>

            {/* Carousel Controls (when more than 1 banner slide) */}
            {slides.length > 1 && (
              <div
                className="flex flex-wrap items-center gap-2 pt-1"
                onMouseEnter={() => setIsPaused(true)}
                onMouseLeave={() => setIsPaused(false)}
              >
                <button
                  type="button"
                  onClick={() =>
                    setActiveSlide(
                      (prev) => (prev - 1 + slides.length) % slides.length,
                    )
                  }
                  aria-label="Banner sebelumnya"
                  className="size-7 rounded-full bg-white/90 hover:bg-white border border-slate-200 text-slate-700 flex items-center justify-center shadow-2xs cursor-pointer transition-colors"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <div className="flex items-center gap-1.5">
                  {slides.map((s, idx) => (
                    <button
                      key={s.id || idx}
                      type="button"
                      onClick={() => setActiveSlide(idx)}
                      aria-label={`Banner ${idx + 1}`}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        idx === safeIndex
                          ? "w-6 bg-[#0b1c38]"
                          : "w-2 bg-slate-300 hover:bg-slate-400"
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setActiveSlide((prev) => (prev + 1) % slides.length)
                  }
                  aria-label="Banner berikutnya"
                  className="size-7 rounded-full bg-white/90 hover:bg-white border border-slate-200 text-slate-700 flex items-center justify-center shadow-2xs cursor-pointer transition-colors"
                >
                  <ChevronRight className="size-4" />
                </button>
                <span className="text-[11px] font-semibold text-slate-500 ml-1">
                  {safeIndex + 1} / {slides.length}
                </span>
              </div>
            )}

            {/* Buttons CTA */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 2xl:gap-4 pt-1 sm:pt-2 w-full hidden">
              {/* Masuk dengan SIK */}
              <Link
                href="/login"
                className="relative inline-flex items-center gap-2 px-4 py-2.5 sm:px-5 sm:py-3 lg:px-6 lg:py-3.5 2xl:px-7 2xl:py-4 rounded-lg bg-[#0b1c38] hover:bg-[#142d54] text-white text-xs sm:text-sm lg:text-[15px] 2xl:text-base font-semibold transition-all shadow-[0px_4px_6px_-1px_rgba(15,23,42,0.1),0px_2px_4px_-2px_rgba(15,23,42,0.1)] active:scale-95"
              >
                <span>Masuk dengan SIK</span>
                <img
                  src={ASSETS.arrowRightWhite}
                  alt=""
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 2xl:w-5 2xl:h-5 shrink-0"
                  aria-hidden="true"
                />
              </Link>

              {/* Pelajari CMC */}
              <Link
                href="/tentang"
                className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 py-2.5 sm:px-5 sm:py-3 lg:px-6 lg:py-3.5 2xl:px-7 2xl:py-4 rounded-lg bg-white border border-[#cbd5e1] hover:bg-slate-50 text-[#334155] text-xs sm:text-sm lg:text-[15px] 2xl:text-base font-semibold transition-all active:scale-95 shadow-sm"
              >
                <span>Pelajari CMC</span>
                <img
                  src={ASSETS.arrowDownSlate}
                  alt=""
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 2xl:w-5 2xl:h-5 shrink-0"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>

          {/* Floating Interactive Glass Card Button at Bottom (Figma 748:3502) */}
          <Link
            href="#cara-kerja"
            role="button"
            className="group relative lg:absolute z-20 mt-6 lg:mt-0 lg:-bottom-[28px] lg:right-4 xl:right-[32px] w-full sm:w-[420px] md:w-[460px] lg:w-[500px] xl:w-[532px] 2xl:w-[600px] backdrop-blur-[6px] bg-white/95 hover:bg-white border border-white/60 hover:border-blue-200/90 border-solid rounded-xl p-3.5 sm:p-4 2xl:p-5 shadow-[0px_20px_25px_-5px_rgba(0,0,0,0.1),0px_8px_10px_-6px_rgba(0,0,0,0.1)] hover:shadow-[0px_24px_34px_-6px_rgba(37,99,235,0.18),0px_10px_14px_-6px_rgba(15,23,42,0.1)] flex items-center justify-between gap-3 sm:gap-3.5 2xl:gap-4 text-left overflow-hidden cursor-pointer transition-all duration-300 ease-out hover:-translate-y-1.5 hover:scale-[1.01] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            {/* Subtle shimmer sheen on hover */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-blue-50/70 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full"
            />

            <div className="relative z-10 flex items-center gap-3 sm:gap-3.5 2xl:gap-4 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 2xl:w-12 2xl:h-12 rounded-lg bg-[#eff6ff] group-hover:bg-blue-100 flex items-center justify-center shrink-0 transition-all duration-300 group-hover:scale-110 group-hover:rotate-6">
                <img
                  src={ASSETS.sparkleBlue}
                  alt=""
                  className="w-5 h-5 sm:w-6 sm:h-6 2xl:w-7 2xl:h-7 shrink-0 transition-transform duration-300 group-hover:scale-105"
                  aria-hidden="true"
                />
              </div>
              <div className="flex flex-col min-w-0">
                <h4 className="text-xs sm:text-[13px] lg:text-sm 2xl:text-base font-bold text-[#0f172a] group-hover:text-blue-700 leading-tight transition-colors duration-300">
                  {config.cardTitle}
                </h4>
                <p className="text-[10.5px] sm:text-xs lg:text-[13px] 2xl:text-sm text-[#64748b] leading-normal">
                  {config.cardSubtitle}
                </p>
              </div>
            </div>

            <ArrowRight
              aria-hidden="true"
              className="relative z-10 w-4 h-4 sm:w-5 sm:h-5 text-slate-400 group-hover:text-blue-600 transition-all duration-300 group-hover:translate-x-1 shrink-0"
            />
          </Link>
        </div>

        {/* Bottom Section: Gap + Trust Features Bar pinned cleanly to bottom of viewport */}
        <div className="w-full mt-auto">
          {/* Gap before Trust Features Bar */}
          <div className="h-6 sm:h-8 lg:h-12 2xl:h-14 w-full shrink-0" />

          {/* Trust Features Bar (Figma 748:3512) - strictly isolated on clean white background */}
          <div className="w-full pt-5 sm:pt-6 lg:pt-7 2xl:pt-8 border-t border-[rgba(226,232,240,0.8)] border-solid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 lg:gap-6 2xl:gap-8">
            {/* Item 1 */}
            <div className="flex items-start gap-2.5 sm:gap-3 2xl:gap-3.5">
              <div className="w-8 h-8 sm:w-9 sm:h-9 lg:w-10 lg:h-10 2xl:w-12 2xl:h-12 rounded-lg bg-[#eff6ff] flex items-center justify-center shrink-0">
                <img
                  src={ASSETS.shieldKey}
                  alt=""
                  className="w-4 h-4 sm:w-[18px] sm:h-[18px] lg:w-5 lg:h-5 2xl:w-6 2xl:h-6 shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div className="flex flex-col">
                <h5 className="text-xs sm:text-[13px] lg:text-sm 2xl:text-base font-bold text-[#0f172a] leading-tight">
                  Terintegrasi dengan SIK
                </h5>
                <p className="text-[10.5px] sm:text-[11.5px] lg:text-xs 2xl:text-sm text-[#64748b] leading-normal">
                  Akses mudah dan aman
                </p>
              </div>
            </div>

            {/* Item 2 */}
            <div className="flex items-start gap-2.5 sm:gap-3 2xl:gap-3.5">
              <div className="w-8 h-8 sm:w-9 sm:h-9 lg:w-10 lg:h-10 2xl:w-12 2xl:h-12 rounded-lg bg-[#f0f9ff] flex items-center justify-center shrink-0">
                <img
                  src={ASSETS.lockShield}
                  alt=""
                  className="w-4 h-4 sm:w-[18px] sm:h-[18px] lg:w-5 lg:h-5 2xl:w-6 2xl:h-6 shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div className="flex flex-col">
                <h5 className="text-xs sm:text-[13px] lg:text-sm 2xl:text-base font-bold text-[#0f172a] leading-tight">
                  Data terlindungi
                </h5>
                <p className="text-[10.5px] sm:text-[11.5px] lg:text-xs 2xl:text-sm text-[#64748b] leading-normal">
                  Sesuai standar keamanan pemerintah
                </p>
              </div>
            </div>

            {/* Item 3 */}
            <div className="flex items-start gap-2.5 sm:gap-3 2xl:gap-3.5">
              <div className="w-8 h-8 sm:w-9 sm:h-9 lg:w-10 lg:h-10 2xl:w-12 2xl:h-12 rounded-lg bg-[#eef2ff] flex items-center justify-center shrink-0">
                <img
                  src={ASSETS.clockRewind}
                  alt=""
                  className="w-4 h-4 sm:w-[18px] sm:h-[18px] lg:w-5 lg:h-5 2xl:w-6 2xl:h-6 shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div className="flex flex-col">
                <h5 className="text-xs sm:text-[13px] lg:text-sm 2xl:text-base font-bold text-[#0f172a] leading-tight">
                  Mendukung 20 JP/tahun
                </h5>
                <p className="text-[10.5px] sm:text-[11.5px] lg:text-xs 2xl:text-sm text-[#64748b] leading-normal">
                  Pengembangan kompetensi berkelanjutan
                </p>
              </div>
            </div>

            {/* Item 4 */}
            <div className="flex items-start gap-2.5 sm:gap-3 2xl:gap-3.5">
              <div className="w-8 h-8 sm:w-9 sm:h-9 lg:w-10 lg:h-10 2xl:w-12 2xl:h-12 rounded-lg bg-[#ecfdf5] flex items-center justify-center shrink-0">
                <img
                  src={ASSETS.usersCheck}
                  alt=""
                  className="w-4 h-4 sm:w-[18px] sm:h-[18px] lg:w-5 lg:h-5 2xl:w-6 2xl:h-6 shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div className="flex flex-col">
                <h5 className="text-xs sm:text-[13px] lg:text-sm 2xl:text-base font-bold text-[#0f172a] leading-tight">
                  Untuk seluruh pegawai
                </h5>
                <p className="text-[10.5px] sm:text-[11.5px] lg:text-xs 2xl:text-sm text-[#64748b] leading-normal">
                  Kementerian Perhubungan
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
