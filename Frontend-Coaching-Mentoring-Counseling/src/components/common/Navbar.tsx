"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  GraduationCap,
  BookOpen,
  Users,
  ClipboardCheck,
  LayoutGrid,
  User,
  Menu,
  X,
} from "lucide-react";
import { ASSETS } from "@/lib/assets";
import { fetchCurrentUser } from "@/lib/api";

export default function Navbar() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userName, setUserName] = useState<string>("");
  const [userPhoto, setUserPhoto] = useState<string | null>(null);

  const isHome = pathname === "/";
  const isAbout = pathname === "/tentang";
  const isLoginPage = pathname === "/login";

  useEffect(() => {
    if (typeof window === "undefined") return;

    const token =
      localStorage.getItem("auth_token") ||
      localStorage.getItem("token") ||
      localStorage.getItem("cmc_token");

    if (!token) {
      setIsLoggedIn(false);
      setUserName("");
      setUserPhoto(null);
      return;
    }

    setIsLoggedIn(true);

    const cached =
      localStorage.getItem("user") || localStorage.getItem("cmc_user");
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        setUserName(
          parsed?.full_name || parsed?.nama_lengkap_gelar || parsed?.name || "",
        );
        const photo =
          parsed?.avatar_url || parsed?.foto_url || parsed?.photo || null;
        if (photo && typeof photo === "string" && photo.trim() !== "") {
          setUserPhoto(photo);
        }
      } catch {
        // ignore invalid cached JSON
      }
    }

    fetchCurrentUser()
      .then((user) => {
        if (user) {
          setIsLoggedIn(true);
          setUserName(user.full_name || "");
          if (user.avatar_url && user.avatar_url.trim() !== "") {
            setUserPhoto(user.avatar_url);
          }
        }
      })
      .catch(() => {
        // Keep localStorage auth state if offline/unreachable; token invalidation handled on protected routes
      });
  }, [pathname]);

  return (
    <header className="sticky top-0 z-50 backdrop-blur-md bg-white/95 border-b border-[#f1f5f9] shadow-xs">
      <div className="w-full mx-auto px-6 sm:px-12 lg:px-18 xl:px-24 h-20 flex items-center justify-between gap-4">
        {/* Left: Branding */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-3.5 cursor-pointer group"
            title="Beranda CMC Kementerian Perhubungan"
            aria-label="Beranda CMC Kementerian Perhubungan"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ASSETS.corpuLogo}
              alt="Logo Kemenhub Corporate University"
              className="h-10 sm:h-11 w-auto object-contain drop-shadow-xs group-hover:scale-[1.02] transition-transform shrink-0"
            />

            <div className="hidden md:block w-px h-8 bg-[#e2e8f0]" />

            <div className="hidden md:flex flex-col">
              <span className="font-black text-[#0a1d37] text-base tracking-tight leading-tight group-hover:text-blue-700 transition-colors">
                CMC
              </span>
              <span className="text-[#64748b] text-[9.5px] uppercase font-semibold tracking-tight">
                Coaching, Mentoring &amp; Counselling
              </span>
            </div>
          </Link>
        </div>

        {/* Right: External Services, Divider, Login/Dashboard Button & Mobile Hamburger */}
        <div className="flex items-center gap-2 sm:gap-3 md:gap-4">
          {/* External Service Links (Desktop & Tablet) */}
          {/* External Service Links (Desktop & Tablet) */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Ekosistem Layanan">
            <Link
              href="https://bpsdm.kemenhub.go.id/elearning/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-[#0e1937]/5 text-slate-600 transition-colors"
              title="E-Learning LMS"
            >
              <GraduationCap className="w-4 h-4 text-teal-600" aria-hidden="true" />
              <span className="text-xs sm:text-sm font-semibold">LMS</span>
            </Link>

            <Link
              href="https://bpsdm.kemenhub.go.id/kms"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-[#0e1937]/5 text-slate-600 transition-colors"
              title="Knowledge Management System"
            >
              <BookOpen className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span className="text-xs sm:text-sm font-semibold">KMS</span>
            </Link>

            <Link
              href="/"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0e1937]/5 hover:bg-[#0e1937]/10 text-[#0e1937] transition-colors"
              title="Coaching, Mentoring & Counseling"
            >
              <Users className="w-4 h-4 text-indigo-600" aria-hidden="true" />
              <span className="text-xs sm:text-sm font-semibold">CMC</span>
            </Link>

            <Link
              href="https://bpsdm.kemenhub.go.id/edp"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-[#0e1937]/5 text-slate-600 transition-colors"
              title="Evaluasi Dampak Pelatihan (EDP)"
            >
              <ClipboardCheck className="w-4 h-4 text-[#0e1937]" aria-hidden="true" />
              <span className="text-xs sm:text-sm font-semibold">EDP</span>
            </Link>
          </nav>

          {/* Divider */}
          <div className="hidden sm:block w-px h-6 bg-slate-200 mx-1"></div>

          {/* Login / Dashboard Button */}
          {!isLoginPage && (
            <Link
              href={isLoggedIn ? "/dashboard" : "/login"}
              className="flex items-center gap-1.5 sm:gap-2 bg-[#0e1937] text-white px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold hover:bg-blue-900 transition-all hover:shadow-md active:scale-95 shrink-0"
            >
              {isLoggedIn ? (
                <>
                  {userPhoto ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={userPhoto}
                      alt={userName || "Dashboard"}
                      className="w-4 h-4 sm:w-5 sm:h-5 rounded-full object-cover border border-white/50 shadow-sm shrink-0"
                      onError={() => setUserPhoto(null)}
                    />
                  ) : (
                    <LayoutGrid className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  )}
                  <span>Dashboard</span>
                </>
              ) : (
                <>
                  <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span>Masuk</span>
                </>
              )}
            </Link>
          )}

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-slate-600 hover:text-[#0e1937] hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Menu navigasi"
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? (
              <X className="w-6 h-6" />
            ) : (
              <Menu className="w-6 h-6" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="md:hidden border-t border-slate-200 px-6 py-4 bg-white flex flex-col gap-2 shadow-lg overflow-hidden"
          >
            <Link
              href="/"
              onClick={() => setIsMobileMenuOpen(false)}
              className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors ${
                isHome
                  ? "bg-blue-50 text-blue-700"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              Beranda
            </Link>
            <Link
              href="/tentang"
              onClick={() => setIsMobileMenuOpen(false)}
              className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors ${
                isAbout
                  ? "bg-blue-50 text-blue-700"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              Tentang CMC
            </Link>
            <Link
              href={isHome ? "#cara-kerja" : "/#cara-kerja"}
              onClick={() => setIsMobileMenuOpen(false)}
              className="px-3.5 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cara Kerja
            </Link>
            <Link
              href={isHome ? "#faq" : "/#faq"}
              onClick={() => setIsMobileMenuOpen(false)}
              className="px-3.5 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              FAQ
            </Link>

            <div className="pt-2 border-t border-slate-100 mt-1 flex flex-col gap-1.5">
              <Link
                href="https://bpsdm.kemenhub.go.id/elearning/"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                title="E-Learning LMS"
              >
                <GraduationCap className="w-4 h-4 text-teal-600" aria-hidden="true" />
                <span>LMS (E-Learning)</span>
              </Link>
              <Link
                href="https://bpsdm.kemenhub.go.id/kms"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                title="Knowledge Management System"
              >
                <BookOpen className="w-4 h-4 text-blue-600" aria-hidden="true" />
                <span>KMS (Knowledge Management)</span>
              </Link>
              <Link
                href="/"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold text-[#0e1937] bg-[#0e1937]/5 hover:bg-[#0e1937]/10 transition-colors"
                title="Coaching, Mentoring & Counseling"
              >
                <Users className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                <span>CMC (Coaching, Mentoring &amp; Counseling)</span>
              </Link>
              <Link
                href="https://bpsdm.kemenhub.go.id/edp"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                title="Evaluasi Dampak Pelatihan (EDP)"
              >
                <ClipboardCheck className="w-4 h-4 text-[#0e1937]" aria-hidden="true" />
                <span>EDP (Evaluasi Dampak Pelatihan)</span>
              </Link>
            </div>

            {!isLoginPage && (
              <div className="pt-2 border-t border-slate-100 mt-1">
                <Link
                  href={isLoggedIn ? "/dashboard" : "/login"}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#0e1937] text-white text-sm font-bold"
                >
                  {isLoggedIn ? (
                    <>
                      <LayoutGrid className="w-4 h-4" />
                      <span>Dashboard</span>
                    </>
                  ) : (
                    <>
                      <User className="w-4 h-4" />
                      <span>Masuk dengan SIK</span>
                    </>
                  )}
                </Link>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
