"use client";

import { withBasePath } from "@/lib/basePath";
import { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Building2,
  Check,
  HelpCircle,
  History,
  Home,
  Image as ImageIcon,
  Landmark,
  LayoutGrid,
  RefreshCw,
  Users,
} from "lucide-react";
import { AppNavbar, AppFooter, AdminGuard } from "@/components/common";
import {
  searchSikPegawai,
  fetchSatuanKerjaList,
  fetchUnitKerjaList,
  fetchSubUnitKerjaList,
} from "@/lib/api";

function MasterDashboardContent() {
  const [stats, setStats] = useState({
    totalPegawai: 0,
    totalSatker: 0,
    totalUnit: 0,
    totalSubUnit: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    async function loadMasterSummary() {
      try {
        setLoading(true);
        const [pegawaiRes, satkerRes, unitRes, subUnitRes] =
          await Promise.allSettled([
            searchSikPegawai("", 1, 0),
            fetchSatuanKerjaList(),
            fetchUnitKerjaList(),
            fetchSubUnitKerjaList(),
          ]);

        if (isMounted) {
          setStats({
            totalPegawai:
              pegawaiRes.status === "fulfilled"
                ? pegawaiRes.value.total || 0
                : 0,
            totalSatker:
              satkerRes.status === "fulfilled" && Array.isArray(satkerRes.value)
                ? satkerRes.value.length
                : 0,
            totalUnit:
              unitRes.status === "fulfilled" && Array.isArray(unitRes.value)
                ? unitRes.value.length
                : 0,
            totalSubUnit:
              subUnitRes.status === "fulfilled" &&
              Array.isArray(subUnitRes.value)
                ? subUnitRes.value.length
                : 0,
          });
        }
      } catch (err) {
        console.error("Gagal memuat ringkasan master data:", err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadMasterSummary();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="min-h-dvh w-full bg-[#f7f9fb] text-[#0f172a] font-sans antialiased selection:bg-[#0a2540] selection:text-white flex flex-col justify-between">
      {/* 1. TOP HEADER NAVBAR */}
      <AppNavbar />

      {/* 2. HERO SECTION (Seragam dengan DashboardHero) */}
      <section
        className="relative w-full overflow-hidden pt-24 pb-28 text-white shadow-[0px_12px_28px_0px_rgba(15,23,42,0.08)]"
        style={{
          backgroundImage:
            "linear-gradient(134.65deg, rgb(10, 34, 68) 0%, rgb(13, 44, 84) 45%, rgb(11, 58, 107) 100%)",
          borderBottomLeftRadius: "24px",
          borderBottomRightRadius: "24px",
          borderTopLeftRadius: "0px",
          borderTopRightRadius: "0px",
        }}
      >
        {/* Radial Glow Gradient */}
        <div
          aria-hidden="true"
          className="absolute opacity-90 -right-[100px] -top-[100px] size-[500px] rounded-full pointer-events-none"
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
        <div className="w-full mx-auto px-6 sm:px-12 lg:px-18 xl:px-24 relative z-10">
          {/* Breadcrumb */}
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
            <span className="text-white font-semibold">Master Data</span>
          </nav>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1 pb-1">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="flex flex-col gap-1.5 max-w-2xl"
            >
              <h1 className="text-[26px] sm:text-[28px] font-bold leading-tight text-white tracking-[-0.4px]">
                Pusat Master Data Terpadu
              </h1>
              <p className="text-[13.5px] font-normal leading-[21px] text-white/90">
                Kelola dan integrasikan seluruh basis data kepegawaian serta
                struktur kelembagaan Kementerian Perhubungan untuk mendukung
                program Coaching, Mentoring, dan Counseling.
              </p>
            </motion.div>

            {/* Status Badge */}
            <div className="inline-flex items-center gap-3 bg-white/10 backdrop-blur-md px-4 py-2.5 rounded-[12px] border border-white/15 text-xs text-white self-start sm:self-auto">
              <div className="size-8 rounded-lg bg-white/15 flex items-center justify-center text-emerald-300 shrink-0">
                <RefreshCw className="size-4" strokeWidth={2} />
              </div>
              <div>
                <div className="font-semibold text-white text-[12.5px]">
                  Terhubung SIK Dephub
                </div>
                <div className="text-[11px] text-white/75">
                  SOAP Web Service Aktif
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. MAIN CONTENT CONTAINER (Seragam dengan DashboardPage) */}
      <main className="w-full mx-auto px-4 sm:px-8 lg:px-16 xl:px-24 -mt-10 relative z-20 pb-16 flex-1 flex flex-col gap-5">
        {/* Global Summary Stats Bar (Seragam dengan DashboardExecutiveJpCard) */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="bg-gray-100 border border-[#e2e6eb] rounded-[14px] p-5.5 shadow-[0px_12px_24px_rgba(0,0,0,0.09)] w-full relative overflow-hidden transition-all"
        >
          {/* Background Pattern Image (halus di atas kartu) */}
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-[0.06] invert rounded-[14px] overflow-hidden pointer-events-none"
            style={{
              backgroundImage: `url("${withBasePath("/hero-background.svg")}")`,
              backgroundSize: "cover",
              backgroundPosition: "center",
              backgroundRepeat: "no-repeat",
            }}
          />

          <div className="relative z-10 flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-bold tracking-[0.6px] uppercase text-[#64748b]">
                Ringkasan Basis Data Terintegrasi
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {/* Stat 1: Pegawai */}
              <div className="flex items-center gap-3.5 bg-white/85 backdrop-blur-xs border border-[#e2e6eb] rounded-[12px] p-3.5 shadow-2xs">
                <div className="size-11 rounded-[10px] bg-blue-50 border border-blue-200/70 flex items-center justify-center text-[#0a2540] shrink-0">
                  <Users className="size-5" strokeWidth={2} />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#64748b] uppercase tracking-[0.5px]">
                    Total Pegawai
                  </div>
                  <div className="text-[22px] font-extrabold text-[#0f172a] leading-tight mt-0.5 tracking-[-0.4px]">
                    {loading ? (
                      <span className="inline-block w-16 h-6 bg-slate-200 animate-pulse rounded" />
                    ) : (
                      stats.totalPegawai.toLocaleString("id-ID")
                    )}
                  </div>
                  <div className="text-[11px] text-[#64748b]">
                    Aparatur Sipil Negara
                  </div>
                </div>
              </div>

              {/* Stat 2: Satker */}
              <div className="flex items-center gap-3.5 bg-white/85 backdrop-blur-xs border border-[#e2e6eb] rounded-[12px] p-3.5 shadow-2xs">
                <div className="size-11 rounded-[10px] bg-amber-50 border border-amber-200/70 flex items-center justify-center text-amber-700 shrink-0">
                  <Building2 className="size-5" strokeWidth={2} />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#64748b] uppercase tracking-[0.5px]">
                    Satuan Kerja
                  </div>
                  <div className="text-[22px] font-extrabold text-[#0f172a] leading-tight mt-0.5 tracking-[-0.4px]">
                    {loading ? (
                      <span className="inline-block w-10 h-6 bg-slate-200 animate-pulse rounded" />
                    ) : (
                      stats.totalSatker.toLocaleString("id-ID")
                    )}
                  </div>
                  <div className="text-[11px] text-[#64748b]">
                    Tingkat Eselon I
                  </div>
                </div>
              </div>

              {/* Stat 3: Unit Kerja */}
              <div className="flex items-center gap-3.5 bg-white/85 backdrop-blur-xs border border-[#e2e6eb] rounded-[12px] p-3.5 shadow-2xs">
                <div className="size-11 rounded-[10px] bg-indigo-50 border border-indigo-200/70 flex items-center justify-center text-indigo-700 shrink-0">
                  <Landmark className="size-5" strokeWidth={2} />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#64748b] uppercase tracking-[0.5px]">
                    Unit Kerja / Kantor
                  </div>
                  <div className="text-[22px] font-extrabold text-[#0f172a] leading-tight mt-0.5 tracking-[-0.4px]">
                    {loading ? (
                      <span className="inline-block w-12 h-6 bg-slate-200 animate-pulse rounded" />
                    ) : (
                      stats.totalUnit.toLocaleString("id-ID")
                    )}
                  </div>
                  <div className="text-[11px] text-[#64748b]">
                    UPT &amp; Balai Seluruh RI
                  </div>
                </div>
              </div>

              {/* Stat 4: Sub Unit Kerja */}
              <div className="flex items-center gap-3.5 bg-white/85 backdrop-blur-xs border border-[#e2e6eb] rounded-[12px] p-3.5 shadow-2xs">
                <div className="size-11 rounded-[10px] bg-emerald-50 border border-emerald-200/70 flex items-center justify-center text-emerald-700 shrink-0">
                  <LayoutGrid className="size-5" strokeWidth={2} />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#64748b] uppercase tracking-[0.5px]">
                    Sub Unit Kerja
                  </div>
                  <div className="text-[22px] font-extrabold text-[#0f172a] leading-tight mt-0.5 tracking-[-0.4px]">
                    {loading ? (
                      <span className="inline-block w-10 h-6 bg-slate-200 animate-pulse rounded" />
                    ) : (
                      stats.totalSubUnit.toLocaleString("id-ID")
                    )}
                  </div>
                  <div className="text-[11px] text-[#64748b]">
                    Seksi / Bagian Operasional
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Section Header + Two Main Cards Grid */}
        <div className="flex flex-col gap-3 pt-2">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-[11.5px] font-bold tracking-[0.6px] uppercase text-[#64748b]">
              Modul Master Data
            </span>
            <span className="text-[12px] font-semibold text-[#0a2540] bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1.5">
              <span>4</span>
            </span>
            <div className="flex-1 h-px bg-[#e2e6eb] min-w-[24px]" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Master Pegawai */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.05, ease: "easeOut" }}
              className="group bg-white rounded-[14px] border border-[#e2e6eb] shadow-xs hover:shadow-[0px_10px_24px_rgba(15,23,42,0.07)] hover:border-[#0a2540]/30 transition-all duration-200 flex flex-col overflow-hidden"
            >
              <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="size-10 rounded-[10px] bg-[#0a2540]/5 border border-[#0a2540]/15 flex items-center justify-center text-[#0a2540] group-hover:bg-[#0a2540] group-hover:text-white transition-colors">
                      <Users className="size-5" strokeWidth={2} />
                    </div>
                    <span className="text-[11px] font-semibold text-[#64748b] bg-slate-50 border border-[#e2e6eb] px-2 py-0.5 rounded-full">
                      {stats.totalPegawai.toLocaleString("id-ID")} ASN
                    </span>
                  </div>

                  <div>
                    <h2 className="text-[16px] font-bold text-[#0f172a] tracking-[-0.2px]">
                      Master Pegawai
                    </h2>
                    <p className="text-[12px] text-[#64748b] mt-0.5 leading-relaxed">
                      Direktori ASN, peran praktisi, dan sinkronisasi SIK.
                    </p>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="pt-3.5 border-t border-[#e2e6eb] flex flex-col gap-2">
                  <Link
                    href="/master-pegawai"
                    className="w-full h-9 px-3.5 inline-flex items-center justify-center gap-1.5 text-[12px] font-semibold text-white bg-[#0a2244] hover:bg-[#13396b] rounded-[8px] shadow-2xs transition-colors"
                  >
                    <span>Buka Master Pegawai</span>
                    <ArrowRight
                      className="size-3.5 group-hover:translate-x-0.5 transition-transform"
                      strokeWidth={2.2}
                    />
                  </Link>
                  <Link
                    href="/master-pegawai/sync-history"
                    className="w-full h-8 px-3 inline-flex items-center justify-center gap-1.5 text-[11.5px] font-semibold text-[#475569] bg-slate-50 hover:bg-slate-100 border border-[#e2e6eb] rounded-[8px] transition-colors"
                  >
                    <History
                      className="size-3.5 text-[#64748b]"
                      strokeWidth={2}
                    />
                    <span>Riwayat Sinkronisasi</span>
                  </Link>
                </div>
              </div>
            </motion.div>

            {/* Card 2: Master Instansi */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.1, ease: "easeOut" }}
              className="group bg-white rounded-[14px] border border-[#e2e6eb] shadow-xs hover:shadow-[0px_10px_24px_rgba(15,23,42,0.07)] hover:border-amber-400/70 transition-all duration-200 flex flex-col overflow-hidden"
            >
              <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="size-10 rounded-[10px] bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-700 group-hover:bg-amber-600 group-hover:text-white transition-colors">
                      <Building2 className="size-5" strokeWidth={2} />
                    </div>
                    <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-full">
                      {stats.totalUnit.toLocaleString("id-ID")} Unit
                    </span>
                  </div>

                  <div>
                    <h2 className="text-[16px] font-bold text-[#0f172a] tracking-[-0.2px]">
                      Master Instansi
                    </h2>
                    <p className="text-[12px] text-[#64748b] mt-0.5 leading-relaxed">
                      Hierarki Satuan Kerja, Unit Kerja, dan Sub Unit.
                    </p>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="pt-3.5 border-t border-[#e2e6eb] flex flex-col gap-2">
                  <Link
                    href="/master-instansi"
                    className="w-full h-9 px-3.5 inline-flex items-center justify-center gap-1.5 text-[12px] font-semibold text-white bg-[#0a2244] hover:bg-[#13396b] rounded-[8px] shadow-2xs transition-colors"
                  >
                    <span>Buka Master Instansi</span>
                    <ArrowRight
                      className="size-3.5 group-hover:translate-x-0.5 transition-transform"
                      strokeWidth={2.2}
                    />
                  </Link>
                </div>
              </div>
            </motion.div>

            {/* Card 3: Master Pusat Bantuan */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.15, ease: "easeOut" }}
              className="group bg-white rounded-[14px] border border-[#e2e6eb] shadow-xs hover:shadow-[0px_10px_24px_rgba(15,23,42,0.07)] hover:border-emerald-400/70 transition-all duration-200 flex flex-col overflow-hidden"
            >
              <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="size-10 rounded-[10px] bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                      <HelpCircle className="size-5" strokeWidth={2} />
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full">
                      Panduan &amp; FAQ
                    </span>
                  </div>

                  <div>
                    <h2 className="text-[16px] font-bold text-[#0f172a] tracking-[-0.2px]">
                      Master Pusat Bantuan
                    </h2>
                    <p className="text-[12px] text-[#64748b] mt-0.5 leading-relaxed">
                      Kelola Alur Sistem, Panduan, Video Tutorial, dan FAQ.
                    </p>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="pt-3.5 border-t border-[#e2e6eb] flex flex-col gap-2">
                  <Link
                    href="/master-bantuan"
                    className="w-full h-9 px-3.5 inline-flex items-center justify-center gap-1.5 text-[12px] font-semibold text-white bg-[#0a2244] hover:bg-[#13396b] rounded-[8px] shadow-2xs transition-colors"
                  >
                    <span>Kelola Pusat Bantuan</span>
                    <ArrowRight
                      className="size-3.5 group-hover:translate-x-0.5 transition-transform"
                      strokeWidth={2.2}
                    />
                  </Link>
                  <Link
                    href="/bantuan"
                    className="w-full h-8 px-3 inline-flex items-center justify-center gap-1.5 text-[11.5px] font-semibold text-[#475569] bg-slate-50 hover:bg-slate-100 border border-[#e2e6eb] rounded-[8px] transition-colors"
                  >
                    <span>Pratinjau Halaman Bantuan</span>
                  </Link>
                </div>
              </div>
            </motion.div>

            {/* Card 4: Master Banner */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.2, ease: "easeOut" }}
              className="group bg-white rounded-[14px] border border-[#e2e6eb] shadow-xs hover:shadow-[0px_10px_24px_rgba(15,23,42,0.07)] hover:border-indigo-400/70 transition-all duration-200 flex flex-col overflow-hidden"
            >
              <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="size-10 rounded-[10px] bg-indigo-50 border border-indigo-200/80 flex items-center justify-center text-indigo-700 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <ImageIcon className="size-5" strokeWidth={2} />
                    </div>
                    <span className="text-[11px] font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200/80 px-2 py-0.5 rounded-full">
                      Carousel Hero
                    </span>
                  </div>

                  <div>
                    <h2 className="text-[16px] font-bold text-[#0f172a] tracking-[-0.2px]">
                      Master Banner
                    </h2>
                    <p className="text-[12px] text-[#64748b] mt-0.5 leading-relaxed">
                      Kelola teks Hero dan carousel multi-gambar beranda.
                    </p>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="pt-3.5 border-t border-[#e2e6eb] flex flex-col gap-2">
                  <Link
                    href="/master-banner"
                    className="w-full h-9 px-3.5 inline-flex items-center justify-center gap-1.5 text-[12px] font-semibold text-white bg-[#0a2244] hover:bg-[#13396b] rounded-[8px] shadow-2xs transition-colors"
                  >
                    <span>Kelola Master Banner</span>
                    <ArrowRight
                      className="size-3.5 group-hover:translate-x-0.5 transition-transform"
                      strokeWidth={2.2}
                    />
                  </Link>
                  <Link
                    href="/"
                    className="w-full h-8 px-3 inline-flex items-center justify-center gap-1.5 text-[11.5px] font-semibold text-[#475569] bg-slate-50 hover:bg-slate-100 border border-[#e2e6eb] rounded-[8px] transition-colors"
                  >
                    <span>Lihat Beranda</span>
                  </Link>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </main>

      {/* 4. INSTITUTIONAL FOOTER */}
      <AppFooter />
    </div>
  );
}

export default function MasterDashboardPage() {
  return (
    <AdminGuard>
      <MasterDashboardContent />
    </AdminGuard>
  );
}
