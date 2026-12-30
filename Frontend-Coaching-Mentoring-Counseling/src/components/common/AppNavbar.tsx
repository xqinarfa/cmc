"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";
import {
  User,
  LogOut,
  Award,
  HelpCircle,
  GraduationCap,
  BookOpen,
  Users,
  ClipboardCheck,
} from "lucide-react";
import { ASSETS } from "@/lib/assets";
import {
  syncMyProfileWithSIK,
  updateMyPractitionerAvailability,
} from "@/lib/api/sik";
import { isSuperAdminOrAdmin } from "@/lib/authGuard";
import { notificationStore } from "@/lib/stores/notificationStore";
import { NavbarNotificationBell } from "./NavbarNotificationBell";
import { HelpGuideModal } from "./HelpGuideModal";

export interface AppNavbarNotification {
  id: string;
  title: string;
  message: string;
  time: string;
  unread: boolean;
  type: "success" | "info" | "warning";
}

export interface LoggedInUser {
  id?: string;
  full_name: string;
  nama_lengkap_gelar?: string;
  nip?: string;
  email?: string;
  role?: string;
  jabatan?: string;
  pangkat_golongan?: string;
  unit?: string;
  unit_kerja?: string;
  agency?: string;
  satker?: string;
  satuan_kerja?: string;
  avatar_url?: string;
  total_jp?: number;
  is_coach?: boolean;
  is_mentor?: boolean;
  is_consultant?: boolean;
  is_practitioner_available?: boolean;
}

interface AppNavbarProps {
  onOpenCertModal?: () => void;
  onOpenCoachFinder?: () => void;
  onOpenBreakdownModal?: () => void;
}

export default function AppNavbar({
  onOpenCertModal,
  onOpenCoachFinder,
  onOpenBreakdownModal,
}: AppNavbarProps) {
  const pathname = usePathname();
  const router = useRouter();

  // Mobile menu drawer
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Dropdown menus & help modal
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);

  // User profile state based on authentication
  const [currentUser, setCurrentUser] = useState<LoggedInUser>({
    full_name: "Andi Pratama, S.Si.T.",
    nip: "198904122014031002",
    unit: "Balai Pengelola Transportasi Darat",
    role: "client",
    total_jp: 14,
  });

  const [avatarImgError, setAvatarImgError] = useState(false);
  const [isTogglingAvailability, setIsTogglingAvailability] = useState(false);

  // Sync logged in user from localStorage and backend API
  useEffect(() => {
    try {
      const stored =
        localStorage.getItem("user") || localStorage.getItem("cmc_user");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && (parsed.full_name || parsed.name)) {
          setCurrentUser((prev) => ({
            ...prev,
            id: parsed.id || prev.id,
            full_name: parsed.full_name || parsed.name || prev.full_name,
            nip: parsed.nip || prev.nip,
            email: parsed.email || prev.email,
            role: parsed.role || prev.role,
            unit: parsed.unit || parsed.agency || parsed.satker || prev.unit,
            avatar_url: parsed.avatar_url || prev.avatar_url,
            total_jp: parsed.total_jp ?? prev.total_jp,
            is_coach: parsed.is_coach ?? prev.is_coach,
            is_mentor: parsed.is_mentor ?? prev.is_mentor,
            is_consultant: parsed.is_consultant ?? prev.is_consultant,
            is_practitioner_available:
              parsed.is_practitioner_available ??
              prev.is_practitioner_available,
          }));
        }
      }
    } catch (e) {
      console.warn("Gagal membaca profil dari penyimpanan lokal:", e);
    }

    const handleUserUpdated = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail && (detail.full_name || detail.name)) {
        setAvatarImgError(false);
        setCurrentUser((prev) => ({
          ...prev,
          id: detail.id || prev.id,
          full_name:
            detail.nama_lengkap_gelar ||
            detail.full_name ||
            detail.name ||
            prev.full_name,
          nama_lengkap_gelar: detail.nama_lengkap_gelar,
          nip: detail.nip ?? prev.nip,
          email: detail.email ?? prev.email,
          role: detail.role ?? prev.role,
          jabatan: detail.jabatan ?? prev.jabatan,
          pangkat_golongan: detail.pangkat_golongan ?? prev.pangkat_golongan,
          unit:
            detail.unit_kerja ||
            detail.unit ||
            detail.agency ||
            detail.satker ||
            prev.unit,
          unit_kerja: detail.unit_kerja ?? prev.unit_kerja,
          satuan_kerja: detail.satuan_kerja ?? prev.satuan_kerja,
          avatar_url: detail.avatar_url ?? "",
          is_coach: detail.is_coach ?? prev.is_coach,
          is_mentor: detail.is_mentor ?? prev.is_mentor,
          is_consultant: detail.is_consultant ?? prev.is_consultant,
          is_practitioner_available:
            detail.is_practitioner_available ?? prev.is_practitioner_available,
        }));
      }
    };

    window.addEventListener("cmc_user_updated", handleUserUpdated);

    const token =
      localStorage.getItem("auth_token") ||
      localStorage.getItem("token") ||
      localStorage.getItem("cmc_token");

    if (token) {
      const apiBase =
        process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
      const cleanBase = apiBase.replace(/\/$/, "");

      fetch(`${cleanBase}/users/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      })
        .then((res) => {
          if (res.status === 401) {
            // Token kadaluarsa / tidak valid: bersihkan token lokal secara aman
            try {
              localStorage.removeItem("auth_token");
              localStorage.removeItem("token");
              localStorage.removeItem("cmc_token");
            } catch {}
            return null;
          }
          if (!res.ok) throw new Error("Gagal mengambil data profil");
          return res.json();
        })
        .then((data) => {
          if (!data) return;
          const u = data.data || data.user || data;
          if (u && (u.full_name || u.name)) {
            const updated: LoggedInUser = {
              id: u.id,
              full_name: u.nama_lengkap_gelar || u.full_name || u.name,
              nama_lengkap_gelar: u.nama_lengkap_gelar,
              nip: u.nip,
              email: u.email,
              role: u.role,
              jabatan: u.jabatan,
              pangkat_golongan: u.pangkat_golongan,
              unit: u.unit_kerja || u.unit || u.agency || u.satker,
              unit_kerja: u.unit_kerja,
              satuan_kerja: u.satuan_kerja,
              avatar_url: u.avatar_url,
              total_jp: u.total_jp ?? 14,
              is_coach: Boolean(u.is_coach),
              is_mentor: Boolean(u.is_mentor),
              is_consultant: Boolean(u.is_consultant),
              is_practitioner_available: u.is_practitioner_available ?? true,
            };
            setCurrentUser(updated);
            try {
              localStorage.setItem(
                "user",
                JSON.stringify({ ...u, ...updated }),
              );
              localStorage.setItem(
                "cmc_user",
                JSON.stringify({ ...u, ...updated }),
              );
            } catch {}
          }
        })
        .catch(() => {
          // Fallback to cached profile if backend is unreachable
        });
    }

    return () => {
      window.removeEventListener("cmc_user_updated", handleUserUpdated);
    };
  }, []);

  const isPractitioner = Boolean(
    currentUser.is_coach || currentUser.is_mentor || currentUser.is_consultant,
  );
  const practitionerRoles = [
    currentUser.is_coach && "Coach",
    currentUser.is_mentor && "Mentor",
    currentUser.is_consultant && "Consultant",
  ].filter(Boolean) as string[];
  const isAvailablePractitioner = currentUser.is_practitioner_available ?? true;

  const handleTogglePractitionerAvailability = async () => {
    if (!isPractitioner || isTogglingAvailability) return;
    const prevVal = isAvailablePractitioner;
    const nextVal = !prevVal;

    setIsTogglingAvailability(true);
    setCurrentUser((prev) => ({
      ...prev,
      is_practitioner_available: nextVal,
    }));

    const res = await updateMyPractitionerAvailability(nextVal);
    setIsTogglingAvailability(false);

    if (!res.success) {
      // Rollback on failure
      setCurrentUser((prev) => ({
        ...prev,
        is_practitioner_available: prevVal,
      }));
      return;
    }

    try {
      const stored =
        localStorage.getItem("user") || localStorage.getItem("cmc_user");
      const parsed = stored ? JSON.parse(stored) : {};
      const merged = {
        ...parsed,
        ...(res.data || {}),
        is_practitioner_available: nextVal,
      };
      localStorage.setItem("user", JSON.stringify(merged));
      localStorage.setItem("cmc_user", JSON.stringify(merged));
      window.dispatchEvent(
        new CustomEvent("cmc_user_updated", { detail: merged }),
      );
    } catch {}
  };

  const getRoleBadge = (role?: string) => {
    switch (role?.toLowerCase()) {
      case "coach":
        return {
          label: "Coach",
          color: "bg-blue-100 text-blue-700 border-blue-200",
        };
      case "mentor":
        return {
          label: "Mentor",
          color: "bg-indigo-100 text-indigo-700 border-indigo-200",
        };
      case "counselor":
        return {
          label: "Konselor",
          color: "bg-purple-100 text-purple-700 border-purple-200",
        };
      case "super_admin":
      case "superadmin":
        return {
          label: "Super Admin",
          color: "bg-rose-100 text-rose-800 border-rose-300 font-extrabold",
        };
      case "admin":
        return {
          label: "Admin BPSDM",
          color: "bg-amber-100 text-amber-800 border-amber-300 font-bold",
        };
      case "client":
      default:
        return {
          label: "ASN",
          color: "bg-emerald-100 text-emerald-700 border-emerald-200",
        };
    }
  };

  const getDisplayUnit = (user: LoggedInUser) => {
    if (user.unit) return user.unit;
    switch (user.role?.toLowerCase()) {
      case "coach":
        return "Pusbang SDM Aparatur Perhubungan";
      case "mentor":
        return "Biro Kepegawaian & Organisasi";
      case "counselor":
        return "Layanan Psikologi & Konseling BPSDM";
      case "admin":
        return "Pusdatin Kemenhub";
      default:
        return "Balai Pengelola Transportasi Darat";
    }
  };

  const getInitials = (name: string) => {
    if (!name) return "AP";
    const cleaned = name.replace(/,\s*.*$/, "").trim();
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  const handleLogout = () => {
    setShowProfileMenu(false);
    notificationStore.resetAll();
    try {
      localStorage.removeItem("auth_token");
      localStorage.removeItem("token");
      localStorage.removeItem("cmc_token");
      localStorage.removeItem("user");
      localStorage.removeItem("cmc_user");
      document.cookie = "auth_token=; path=/; max-age=0; SameSite=Lax";
    } catch (e) {
      console.warn("Gagal membersihkan data sesi:", e);
    }
    router.push("/login");
  };

  const [isSyncingSIK, setIsSyncingSIK] = useState(false);

  const handleSyncSIK = async () => {
    setIsSyncingSIK(true);
    try {
      const data = await syncMyProfileWithSIK();
      if (data) {
        setCurrentUser((prev) => ({
          ...prev,
          full_name:
            data.nama_lengkap_gelar || data.full_name || prev.full_name,
          nama_lengkap_gelar: data.nama_lengkap_gelar,
          nip: data.nip || prev.nip,
          unit: data.unit_kerja || data.unit || prev.unit,
          unit_kerja: data.unit_kerja,
          satuan_kerja: data.satuan_kerja,
          jabatan: data.jabatan || prev.jabatan,
          pangkat_golongan: data.pangkat_golongan || prev.pangkat_golongan,
        }));
      }
    } finally {
      setIsSyncingSIK(false);
    }
  };

  // Refs for outside click dismissal
  const profileMenuRef = useRef<HTMLDivElement>(null);

  // Determine active item based on current pathname
  const getActiveTab = () => {
    if (
      pathname.startsWith("/master") ||
      pathname.startsWith("/pegawai") ||
      pathname.startsWith("/instansi")
    )
      return "Master";
    if (pathname.startsWith("/sesi")) return "Sesi";
    if (pathname.startsWith("/program")) return "Program";
    if (pathname.startsWith("/pengembangan")) return "Pengembangan";
    if (pathname.startsWith("/sertifikat")) return "Sertifikat";
    if (pathname.startsWith("/laporan")) return "Laporan";
    if (pathname.startsWith("/diskusi") || pathname.startsWith("/pesan"))
      return "Pesan";
    if (pathname.startsWith("/pengaturan")) return "Pengaturan";
    if (pathname.startsWith("/notifikasi")) return "Notifikasi";
    return "Beranda";
  };

  const activeTab = getActiveTab();

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setShowProfileMenu(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Check admin authorization for Master menu
  const canAccessMaster = isSuperAdminOrAdmin(currentUser.role);

  // Handle menu item actions
  const handleNavClick = (id: string) => {
    setMobileMenuOpen(false);
    if (id === "Beranda") {
      router.push("/dashboard");
    } else if (id === "Sesi") {
      router.push("/sesi");
    } else if (id === "Master") {
      if (canAccessMaster) {
        router.push("/master");
      } else {
        router.push("/dashboard");
      }
    } else if (id === "Program") {
      if (onOpenCoachFinder) {
        onOpenCoachFinder();
      } else {
        router.push("/dashboard?open=coach-finder");
      }
    } else if (id === "Sertifikat") {
      router.push("/sertifikat");
    } else if (id === "Laporan") {
      router.push("/laporan");
    } else if (id === "Pesan") {
      router.push("/diskusi");
    } else if (id === "Pengembangan") {
      router.push("/dashboard#pengembangan");
    } else if (id === "Pengaturan") {
      router.push("/dashboard#pengaturan");
    }
  };

  const navItems = [
    { id: "Beranda", label: "Beranda" },
    // { id: "Sesi", label: "Sesi" },
    { id: "Sertifikat", label: "Sertifikat" },
    { id: "Laporan", label: "Laporan" },
    { id: "Pesan", label: "Pesan" },
    ...(canAccessMaster ? [{ id: "Master", label: "Master" }] : []),
    // { id: "Pengembangan", label: "Pengembangan" },
    // { id: "Pengaturan", label: "Pengaturan" },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 bg-white border-b border-[#e2e6eb] transition-all">
        <div className="w-full mx-auto px-4 sm:px-8 lg:px-16 xl:px-24 h-[60px] flex items-center justify-between gap-4">
          {/* Left: Mobile Trigger & Logo */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden size-9 rounded-lg hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center cursor-pointer transition-colors focus-visible:ring-2 focus-visible:ring-blue-600 outline-none"
              aria-label="Buka Menu Navigasi"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>

            <Link
              href="/"
              className="flex items-center gap-3 group"
              title="Kembali ke Landing Page Utama"
              aria-label="Kembali ke Landing Page Utama"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ASSETS.corpuLogo}
                alt="Logo Kemenhub Corporate University"
                className="h-8 w-auto object-contain shrink-0 group-hover:scale-[1.02] transition-transform"
              />
              <div className="hidden sm:block w-px h-6 bg-[#e2e8f0]" />
              <div className="hidden sm:flex flex-col leading-none">
                <span className="font-bold text-[#0f172a] text-[13px] leading-tight tracking-[-0.2px] group-hover:text-blue-700 transition-colors">
                  CMC
                </span>
                <span className="text-[#64748b] text-[10px] leading-tight tracking-[-0.2px]">
                  Kemenhub
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Desktop Navigation Items */}
          <LayoutGroup id="navbar-tabs">
            <nav
              className="hidden md:flex items-center gap-1 flex-1 h-[37px] ml-4"
              aria-label="Menu Utama"
            >
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`relative px-[12px] py-[8px] rounded-[6px] text-[13.5px] leading-[20.25px] transition-colors cursor-pointer outline-none ${
                      isActive
                        ? "text-[#0f172a] font-semibold"
                        : "text-[#64748b] font-medium hover:text-[#0f172a]"
                    }`}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <span className="relative z-10">{item.label}</span>
                    {isActive && (
                      <motion.span
                        layoutId="activeNavbarIndicator"
                        className="absolute -bottom-[8px] left-[12px] right-[12px] h-[2px] bg-[#0f172a] rounded-[1px]"
                        transition={{
                          type: "spring",
                          stiffness: 450,
                          damping: 32,
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          </LayoutGroup>

          {/* Right: Actions Controls */}
          <div className="flex items-center gap-1">
            {/* Tombol Cepat Ekosistem Kemenhub Corpu: LMS, KMS, CMC, EDP */}
            <nav
              aria-label="Ekosistem Layanan"
              className="hidden lg:flex items-center gap-0.5 mr-1.5 pr-2 border-r border-slate-200"
            >
              <Link
                href="https://bpsdm.kemenhub.go.id/elearning/"
                target="_blank"
                rel="noopener noreferrer"
                title="E-Learning LMS"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] font-semibold text-slate-600 hover:text-[#0a2540] hover:bg-slate-100 transition-colors"
              >
                <GraduationCap className="size-3.5 text-teal-600 shrink-0" aria-hidden="true" />
                <span>LMS</span>
              </Link>
              <Link
                href="https://bpsdm.kemenhub.go.id/kms"
                target="_blank"
                rel="noopener noreferrer"
                title="Knowledge Management System"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] font-semibold text-slate-600 hover:text-[#0a2540] hover:bg-slate-100 transition-colors"
              >
                <BookOpen className="size-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                <span>KMS</span>
              </Link>
              <Link
                href="/dashboard"
                title="Coaching, Mentoring & Counseling"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] font-semibold text-[#0a2540] bg-[#0a2540]/8 hover:bg-[#0a2540]/12 transition-colors"
              >
                <Users className="size-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
                <span>CMC</span>
              </Link>
              <Link
                href="https://bpsdm.kemenhub.go.id/edp"
                target="_blank"
                rel="noopener noreferrer"
                title="Evaluasi Dampak Pelatihan (EDP)"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] font-semibold text-slate-600 hover:text-[#0a2540] hover:bg-slate-100 transition-colors"
              >
                <ClipboardCheck className="size-3.5 text-[#0a2540] shrink-0" aria-hidden="true" />
                <span>EDP</span>
              </Link>
            </nav>

            {/* Dynamic Practitioner Availability Toggle (hanya tampil jika user ditunjuk sebagai Coach/Mentor/Consultant) */}
            {isPractitioner && (
              <button
                type="button"
                role="switch"
                aria-checked={isAvailablePractitioner}
                disabled={isTogglingAvailability}
                onClick={handleTogglePractitionerAvailability}
                title={`Status ${practitionerRoles.join(" / ")}: ${
                  isAvailablePractitioner ? "Tersedia" : "Belum Tersedia"
                }. Klik untuk mengubah.`}
                className={`hidden md:inline-flex items-center gap-2 px-2.5 py-1.5 rounded-full border text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-60 ${
                  isAvailablePractitioner
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                    : "bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                <span
                  className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                    isAvailablePractitioner ? "bg-emerald-500" : "bg-slate-400"
                  }`}
                >
                  <span
                    className={`inline-block size-3 transform rounded-full bg-white shadow-xs transition-transform ${
                      isAvailablePractitioner
                        ? "translate-x-3.5"
                        : "translate-x-0.5"
                    }`}
                  />
                </span>
                <span className="whitespace-nowrap">
                  {isAvailablePractitioner ? "Bersedia" : "Beristirahat"}
                </span>
              </button>
            )}

            {/* Isolated Real-Time WebSocket Notification Bell & Unread Popover */}
            <NavbarNotificationBell />

            {/* Icon-Only Help Button (Navigates to Dedicated Help Center Page) */}
            <Link
              href="/bantuan"
              aria-label="Pusat Bantuan, Panduan & FAQ"
              title="Pusat Bantuan, Panduan & FAQ"
              className="relative size-[34px] rounded-[6px] hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer outline-none text-[#334155] hover:text-[#0a2540]"
            >
              <HelpCircle className="size-[17px]" />
            </Link>

            {/* User Profile Dropdown */}
            <div className="relative pl-[6px]" ref={profileMenuRef}>
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                aria-expanded={showProfileMenu}
                aria-haspopup="true"
                className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer outline-none"
              >
                <div className="relative rounded-full shrink-0 size-[34px] overflow-hidden bg-gradient-to-br from-[#0a2540] to-blue-800 text-white font-bold text-xs flex items-center justify-center border border-slate-200 shadow-2xs">
                  {currentUser.avatar_url && !avatarImgError ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={currentUser.avatar_url}
                      alt={currentUser.full_name}
                      className="size-full object-cover"
                      onError={() => setAvatarImgError(true)}
                    />
                  ) : (
                    <span>{getInitials(currentUser.full_name)}</span>
                  )}
                </div>
                <div className="hidden sm:flex flex-col items-start text-left max-w-[160px] lg:max-w-[200px]">
                  <span className="text-xs font-bold text-slate-900 leading-tight truncate w-full">
                    {currentUser.full_name}
                  </span>
                  {currentUser.nip && (
                    <span className="text-[10.5px] font-mono text-slate-500 leading-tight truncate w-full">
                      NIP: {currentUser.nip}
                    </span>
                  )}
                </div>
                <svg
                  className={`w-[12px] h-[12px] text-slate-500 transition-transform duration-200 shrink-0 ${
                    showProfileMenu ? "rotate-180" : ""
                  }`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </motion.button>

              {/* Profile Menu Dropdown with AnimatePresence */}
              <AnimatePresence>
                {showProfileMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: -8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.96 }}
                    transition={{ type: "spring", duration: 0.22, bounce: 0 }}
                    className="absolute right-0 top-full mt-4 w-60 max-w-[calc(100vw-32px)] bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 text-xs origin-top-right"
                  >
                    <div className="pb-1 border-b border-slate-100">
                      <Link
                        href="/profile"
                        onClick={() => setShowProfileMenu(false)}
                        className="w-full text-left px-4 py-2 text-slate-700 hover:bg-slate-50 hover:text-[#0a2540] font-semibold cursor-pointer flex items-center gap-2 transition-colors"
                      >
                        <User className="w-3.5 h-3.5 text-slate-500" />
                        <span>Profile</span>
                      </Link>
                    </div>

                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full text-left px-4 py-2 text-rose-600 hover:bg-rose-50 font-semibold cursor-pointer flex items-center gap-2 transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Keluar</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Drawer with AnimatePresence */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="md:hidden border-t border-slate-200 px-4 py-3 bg-white flex flex-col gap-2 shadow-lg overflow-hidden"
            >
              {/* Mobile User Info Card */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2">
                <Link
                  href="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2.5 min-w-0 flex-1"
                >
                  <div className="size-8 rounded-full bg-[#0a2540] text-white flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden">
                    {currentUser.avatar_url && !avatarImgError ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={currentUser.avatar_url}
                        alt={currentUser.full_name}
                        className="size-full object-cover rounded-full"
                        onError={() => setAvatarImgError(true)}
                      />
                    ) : (
                      <span>{getInitials(currentUser.full_name)}</span>
                    )}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {currentUser.full_name}
                    </span>
                    <span className="text-[10px] text-slate-500 truncate">
                      {currentUser.nip
                        ? `NIP: ${currentUser.nip}`
                        : getDisplayUnit(currentUser)}
                    </span>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 px-2 py-1 rounded hover:bg-rose-50 cursor-pointer shrink-0"
                >
                  Keluar
                </button>
              </div>

              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-blue-50 text-blue-800 font-bold"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Help, System Timeline & FAQ Modal */}
      <HelpGuideModal
        isOpen={showHelpModal}
        onClose={() => setShowHelpModal(false)}
      />
    </>
  );
}
