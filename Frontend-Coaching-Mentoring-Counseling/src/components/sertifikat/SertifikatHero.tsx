"use client";

import { withBasePath } from "@/lib/basePath";
import Link from "next/link";
import { motion } from "framer-motion";

interface SertifikatHeroProps {
  onOpenVerifier: () => void;
  onOpenExport: () => void;
  user?: {
    full_name?: string;
    nip?: string;
  } | null;
}

export default function SertifikatHero({
  onOpenVerifier,
  onOpenExport,
  user,
}: SertifikatHeroProps) {
  return (
    <section
      className="relative w-full overflow-hidden pt-7 pb-20 px-4 sm:px-6 lg:px-8 text-white shadow-[0px_12px_28px_0px_rgba(15,23,42,0.08)]"
      style={{
        backgroundImage:
          "linear-gradient(134.65deg, rgb(10, 34, 68) 0%, rgb(13, 44, 84) 45%, rgb(11, 58, 107) 100%)",
        borderBottomLeftRadius: "24px",
        borderBottomRightRadius: "24px",
      }}
    >
      {/* Radial Glow Gradient */}
      <div
        aria-hidden="true"
        className="absolute opacity-90 -right-[100px] -top-[100px] size-[520px] rounded-full pointer-events-none"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(37,99,235,0.35) 0%, rgba(37,99,235,0) 65%)",
        }}
      />

      {/* Kemenhub Hero Image Blend */}
      <div
        aria-hidden="true"
        className="absolute right-0 top-0 bottom-0 w-[55%] pointer-events-none overflow-hidden hidden md:block opacity-45 mix-blend-luminosity"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={withBasePath("/assets/kemenhub_hero.png")}
          alt="Kementerian Perhubungan"
          className="w-full h-full object-cover object-left"
          style={{
            maskImage:
              "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.4) 30%, rgba(0,0,0,1) 85%)",
            WebkitMaskImage:
              "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.4) 30%, rgba(0,0,0,1) 85%)",
          }}
        />
      </div>

      {/* Content Container */}
      <div className="w-full mx-auto px-4 sm:px-8 lg:px-16 xl:px-24 relative z-10">
        {/* Breadcrumb Context */}
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 text-[12px] text-white/70 font-medium mb-3"
        >
          <Link
            href="/dashboard"
            className="text-white/60 hover:text-white transition-colors"
          >
            Beranda
          </Link>
          <span className="text-white/40">/</span>
          <span className="text-white/60">Kredensial Digital</span>
          <span className="text-white/40">/</span>
          <span className="text-white font-semibold">
            Sertifikat Kompetensi
          </span>
        </nav>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pt-1 pb-1">
          {/* Left Title & Description */}
          <div className="flex flex-col gap-2 max-w-2xl">
            <h1 className="text-[26px] sm:text-[32px] font-extrabold leading-tight text-white tracking-[-0.5px]">
              Sertifikat Pengembangan Kompetensi
            </h1>
            <p className="text-[13.5px] font-normal leading-[22px] text-white/90">
              Portofolio sertifikat digital resmi untuk{" "}
              <strong>{user?.full_name || "Aparatur Sipil Negara"}</strong>
              {user?.nip ? ` (NIP: ${user.nip})` : ""}. Ditandatangani secara
              elektronik (BSrE BSSN) dan terintegrasi langsung dengan database
              kompetensi SIASN BKN.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
