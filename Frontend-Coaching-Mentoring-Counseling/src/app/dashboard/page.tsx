"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Globe,
  Building2,
  Users,
  User,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { AppNavbar, AppFooter } from "@/components/common";
import { INITIAL_COACHES } from "@/lib/dashboardData";
import {
  SessionItem as SesiSessionItem,
  FilterTab,
  CategoryFilter,
  SortOrder,
} from "@/lib/sessionData";
import {
  fetchCurrentUser,
  fetchSessionsPaginated,
  resendNotification,
  updateSessionStatus,
  mapApiSessionToSessionItem,
  ApiSession,
  SessionAccessScope,
} from "@/lib/api";
import { calculateJpSummary } from "@/lib/jpCalculations";
import {
  DashboardHero,
  DashboardExecutiveJpCard,
  DashboardBreakdownModal,
  DashboardCoachFinderModal,
  DashboardCertModal,
  DashboardToast,
} from "@/components/dashboard";
import {
  SesiFilterBar,
  SesiCard,
  SesiEmptyState,
  SesiCertModal,
  SesiFixModal,
} from "@/components/sesi";
import { PractitionerVerificationModal } from "@/components/sesi/detail";

function SesiCardSkeleton() {
  return (
    <div className="bg-white border border-[#e2e6eb] rounded-[14px] overflow-hidden shadow-xs animate-pulse">
      <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-2 flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <div className="h-5 w-20 bg-slate-200 rounded-full" />
            <div className="h-5 w-24 bg-slate-200 rounded-full" />
          </div>
          <div className="h-4 w-3/4 bg-slate-200 rounded" />
          <div className="h-3 w-1/2 bg-slate-200 rounded" />
        </div>
        <div className="flex gap-2">
          <div className="h-8 w-24 bg-slate-200 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listTopRef = useRef<HTMLDivElement>(null);

  // Interactive dialogs & modals
  const [showBreakdownModal, setShowBreakdownModal] = useState(false);
  const [showCoachFinderModal, setShowCoachFinderModal] = useState(false);
  const [showCertModal, setShowCertModal] = useState(false);
  const [showJpBreakdown, setShowJpBreakdown] = useState(false);

  // Sesi interactive modals & inline feedback
  const [certModalSession, setCertModalSession] =
    useState<SesiSessionItem | null>(null);
  const [fixModalSession, setFixModalSession] =
    useState<SesiSessionItem | null>(null);
  const [practitionerVerifyTarget, setPractitionerVerifyTarget] = useState<{
    session: SesiSessionItem;
    mode: "accept" | "decline";
  } | null>(null);
  const [isSubmittingVerify, setIsSubmittingVerify] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [fixClarificationNote, setFixClarificationNote] = useState("");
  const [copiedTokenId, setCopiedTokenId] = useState<string | null>(null);
  const [sendingNotifId, setSendingNotifId] = useState<string | null>(null);

  // Toast feedback state
  const [toast, setToast] = useState<{
    title: string;
    desc: string;
    type: "success" | "info";
  } | null>(null);

  // Sesi filter, sort & server-side pagination states
  const [activeTab, setActiveTab] = useState<FilterTab>("semua");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("semua");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<SortOrder>("terbaru");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [totalSessions, setTotalSessions] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Data states
  const [sessions, setSessions] = useState<SesiSessionItem[]>([]);
  const [jpSessions, setJpSessions] = useState<ApiSession[]>([]);
  const [summarySessions, setSummarySessions] = useState<ApiSession[]>([]);
  const [viewScope, setViewScope] = useState<"hierarchy" | "mine">("hierarchy");
  const [elevatedScope, setElevatedScope] = useState<SessionAccessScope | null>(
    null,
  );
  const [currentUserName, setCurrentUserName] = useState<string>("");
  const [currentUserIdentity, setCurrentUserIdentity] = useState<{
    id?: string;
    nip?: string;
    role?: string;
  } | null>(null);
  const [summaryRefreshKey, setSummaryRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Collapsible section states (buka / tutup card session)
  const [collapsedSections, setCollapsedSections] = useState<{
    menunggu_praktisi: boolean;
    berlangsung: boolean;
    menunggu_verifikator: boolean;
    selesai: boolean;
    ditolak: boolean;
  }>({
    menunggu_praktisi: false,
    berlangsung: false,
    menunggu_verifikator: false,
    selesai: false,
    ditolak: false,
  });

  const toggleSection = (
    section:
      | "menunggu_praktisi"
      | "berlangsung"
      | "menunggu_verifikator"
      | "selesai"
      | "ditolak",
  ) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  // Trigger toast helper
  const triggerToast = useCallback(
    (title: string, desc: string, type: "success" | "info" = "success") => {
      setToast({ title, desc, type });
      setTimeout(() => setToast(null), 3500);
    },
    [],
  );

  // Debounce search query before querying backend
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Reset to page 1 when filter, search, sort, limit, or view scope changes
  const isInitialFilterMount = useRef(true);
  useEffect(() => {
    if (isInitialFilterMount.current) {
      isInitialFilterMount.current = false;
      return;
    }
    setCurrentPage(1);
  }, [
    activeTab,
    categoryFilter,
    debouncedSearch,
    sortOrder,
    pageSize,
    viewScope,
  ]);

  // Load logged-in user identity & personal JP sessions (scope=mine) for Executive JP Card
  useEffect(() => {
    let isMounted = true;
    try {
      const stored =
        localStorage.getItem("user") || localStorage.getItem("cmc_user");
      if (stored) {
        const parsed = JSON.parse(stored);
        const displayName =
          parsed?.nama_lengkap_gelar || parsed?.full_name || parsed?.name || "";
        if (displayName) setCurrentUserName(displayName);
        setCurrentUserIdentity({
          id: parsed?.id,
          nip: parsed?.nip,
          role: parsed?.role,
        });
      }
    } catch {}

    fetchCurrentUser()
      .then((u) => {
        if (isMounted && u) {
          const displayName = u.nama_lengkap_gelar || u.full_name || "";
          if (displayName) setCurrentUserName(displayName);
          setCurrentUserIdentity({
            id: u.id,
            nip: u.nip,
            role: u.role,
          });
        }
      })
      .catch(() => {});

    fetchSessionsPaginated({ page: 1, limit: 100, scope: "mine" })
      .then((res) => {
        if (isMounted && res?.items) {
          setJpSessions(res.items);
        }
      })
      .catch(() => {
        // Silently ignore if unauthenticated
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Load summary sessions matching active scope (SuperAdmin=all, Admin=unit, Pejabat Struktural=eselon/bawahan, Pegawai=mine) for accurate tab counts
  useEffect(() => {
    let isMounted = true;
    fetchSessionsPaginated({
      page: 1,
      limit: 100,
      scope: viewScope === "mine" ? "mine" : undefined,
    })
      .then((res) => {
        if (!isMounted) return;
        if (res?.items) {
          setSummarySessions(res.items);
        }
        if (
          viewScope === "hierarchy" &&
          res?.access_scope &&
          res.access_scope.level !== "mine"
        ) {
          setElevatedScope(res.access_scope);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [viewScope, summaryRefreshKey]);

  // Fetch paginated real sessions according to backend hierarchical RBAC/eselon scope (or strictly 'mine' if toggled)
  const loadPaginatedSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchSessionsPaginated({
        page: currentPage,
        limit: pageSize,
        status: activeTab !== "semua" ? activeTab : undefined,
        type: categoryFilter !== "semua" ? categoryFilter : undefined,
        search: debouncedSearch || undefined,
        sort: sortOrder,
        scope: viewScope === "mine" ? "mine" : undefined,
      });
      setSessions(res.items.map(mapApiSessionToSessionItem));
      setTotalSessions(res.total);
      setTotalPages(res.total_pages);
      if (
        viewScope === "hierarchy" &&
        res.access_scope &&
        res.access_scope.level !== "mine"
      ) {
        setElevatedScope(res.access_scope);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memuat data sesi. Silakan coba lagi.",
      );
      setSessions([]);
      setTotalSessions(0);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  }, [
    currentPage,
    pageSize,
    activeTab,
    categoryFilter,
    debouncedSearch,
    sortOrder,
    viewScope,
  ]);

  useEffect(() => {
    loadPaginatedSessions();
  }, [loadPaginatedSessions]);

  // Keyboard shortcuts (`/` or `Ctrl+K` to focus search, `Escape` to close modals)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        (event.key === "/" ||
          ((event.ctrlKey || event.metaKey) &&
            event.key.toLowerCase() === "k")) &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
      if (event.key === "Escape") {
        setShowBreakdownModal(false);
        setShowCoachFinderModal(false);
        setShowCertModal(false);
        setCertModalSession(null);
        setFixModalSession(null);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Hash anchor listener for #pengembangan and #pengaturan
  useEffect(() => {
    const handleHash = () => {
      if (typeof window === "undefined") return;
      const hash = window.location.hash;
      if (hash === "#pengembangan") {
        const el = document.getElementById("pengembangan");
        if (el) {
          el.scrollIntoView({ behavior: "smooth" });
          setShowJpBreakdown(true);
        }
      } else if (hash === "#pengaturan") {
        triggerToast(
          "Pengaturan Akun",
          "Fitur preferensi profil dan notifikasi terhubung dengan data SSO SIK Kemenhub.",
          "info",
        );
      }
    };

    handleHash();
    window.addEventListener("hashchange", handleHash);
    return () => window.removeEventListener("hashchange", handleHash);
  }, [triggerToast]);

  const handleCopyToken = (sessionId: string, token: string) => {
    navigator.clipboard.writeText(token);
    setCopiedTokenId(sessionId);
    triggerToast(
      "Token Berhasil Disalin",
      `Kode ${token} siap dibagikan kepada Mentor/Coach.`,
    );
    setTimeout(() => setCopiedTokenId(null), 2500);
  };

  const handleResendNotif = async (sessionId: string, sessionTitle: string) => {
    setSendingNotifId(sessionId);
    const targetSession = sessions.find((s) => s.id === sessionId);
    const recipientLabel =
      targetSession?.rawStatus === "pending"
        ? "Verifikator (untuk penerbitan sertifikat)"
        : targetSession?.category === "Mentoring"
          ? "Mentor"
          : targetSession?.category === "Counseling"
            ? "Consultant"
            : "Coach / Mentor / Consultant";
    try {
      await resendNotification(sessionId);
      triggerToast(
        "Pengingat Terkirim",
        `Notifikasi pengingat untuk "${sessionTitle}" berhasil dikirim ulang ke ${recipientLabel}.`,
      );
    } catch {
      triggerToast(
        "Gagal Mengirim Notifikasi",
        `Gagal mengirim notifikasi untuk "${sessionTitle}". Coba lagi.`,
        "info",
      );
    } finally {
      setSendingNotifId(null);
    }
  };

  const canVerifySessionAsPractitioner = useCallback(
    (session: SesiSessionItem): boolean => {
      if (session.rawStatus !== "awaiting_practitioner") return false;
      if (!currentUserIdentity) return false;
      const roleNorm = (currentUserIdentity.role || "").toLowerCase();
      if (roleNorm === "admin" || roleNorm === "super_admin") return true;
      if (
        currentUserIdentity.id &&
        session.practitionerId &&
        currentUserIdentity.id === session.practitionerId
      ) {
        return true;
      }
      const userNip = (currentUserIdentity.nip || "").trim().toLowerCase();
      const pracNip = (session.practitionerNip || "").trim().toLowerCase();
      return Boolean(userNip && pracNip && userNip === pracNip);
    },
    [currentUserIdentity],
  );

  const handleConfirmPractitionerVerify = async (note: string) => {
    if (!practitionerVerifyTarget) return;
    setIsSubmittingVerify(true);
    const { session, mode } = practitionerVerifyTarget;
    const roleLabel =
      session.category === "Mentoring"
        ? "Mentor"
        : session.category === "Counseling"
          ? "Consultant"
          : "Coach";
    try {
      await updateSessionStatus(
        session.id,
        mode === "accept" ? "confirmed" : "declined",
        note,
      );
      setPractitionerVerifyTarget(null);
      triggerToast(
        mode === "accept" ? "Sesi Diterima & Berlangsung" : "Sesi Ditolak",
        mode === "accept"
          ? `Sesi "${session.title}" telah diterima oleh ${roleLabel} dengan catatan dan kini berstatus Berlangsung.`
          : `Pengajuan sesi "${session.title}" telah ditolak dengan catatan oleh ${roleLabel}.`,
        mode === "accept" ? "success" : "info",
      );
      setSummaryRefreshKey((prev) => prev + 1);
      await loadPaginatedSessions();
    } catch (err) {
      triggerToast(
        "Gagal Memproses Verifikasi",
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menyimpan keputusan verifikasi sesi.",
        "info",
      );
    } finally {
      setIsSubmittingVerify(false);
    }
  };

  const handleResetFilter = () => {
    setSearchQuery("");
    setCategoryFilter("semua");
    setActiveTab("semua");
    setSortOrder("terbaru");
    setCurrentPage(1);
  };

  // Counts for SesiFilterBar tabs (derived from active scoped summary sessions)
  const counts = useMemo(() => {
    const mappedAll = summarySessions.map(mapApiSessionToSessionItem);
    return {
      total: Math.max(mappedAll.length, totalSessions),
      menungguPraktisi: mappedAll.filter(
        (s) => s.rawStatus === "awaiting_practitioner",
      ).length,
      berlangsung: mappedAll.filter(
        (s) =>
          s.rawStatus === "confirmed" ||
          s.rawStatus === "awaiting_participant_result" ||
          s.rawStatus === "rejected",
      ).length,
      menungguVerifikator: mappedAll.filter((s) => s.rawStatus === "pending")
        .length,
      selesai: mappedAll.filter(
        (s) => s.rawStatus === "completed" || s.rawStatus === "cancelled",
      ).length,
      ditolak: mappedAll.filter((s) => s.rawStatus === "declined").length,
    };
  }, [summarySessions, totalSessions]);

  // Group current page sessions into 5 dedicated sections
  const menungguPraktisiList = sessions.filter(
    (s) => s.rawStatus === "awaiting_practitioner",
  );
  const awaitingMyVerificationCount = menungguPraktisiList.filter((s) =>
    canVerifySessionAsPractitioner(s),
  ).length;

  const berlangsungList = sessions.filter(
    (s) =>
      s.rawStatus === "confirmed" ||
      s.rawStatus === "awaiting_participant_result" ||
      s.rawStatus === "rejected",
  );
  const awaitingParticipantResultCount = berlangsungList.filter(
    (s) => s.rawStatus === "awaiting_participant_result",
  ).length;
  const revisiInBerlangsungCount = berlangsungList.filter(
    (s) => s.rawStatus === "rejected",
  ).length;

  const menungguVerifikatorList = sessions.filter(
    (s) => s.rawStatus === "pending",
  );

  const selesaiList = sessions.filter(
    (s) => s.rawStatus === "completed" || s.rawStatus === "cancelled",
  );

  const ditolakList = sessions.filter((s) => s.rawStatus === "declined");

  // Pagination helpers
  const startItem = totalSessions === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalSessions);

  const pageNumbers = useMemo((): (number | string)[] => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    if (currentPage <= 3) {
      return [1, 2, 3, 4, "...", totalPages];
    }
    if (currentPage >= totalPages - 2) {
      return [
        1,
        "...",
        totalPages - 3,
        totalPages - 2,
        totalPages - 1,
        totalPages,
      ];
    }
    return [
      1,
      "...",
      currentPage - 1,
      currentPage,
      currentPage + 1,
      "...",
      totalPages,
    ];
  }, [currentPage, totalPages]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    if (listTopRef.current) {
      listTopRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="min-h-dvh w-full bg-[#f7f9fb] text-[#0f172a] font-sans antialiased selection:bg-[#0a2540] selection:text-white flex flex-col justify-between">
      {/* 1. TOP HEADER NAVBAR */}
      <AppNavbar
        onOpenCertModal={() => setShowCertModal(true)}
        onOpenCoachFinder={() => setShowCoachFinderModal(true)}
        onOpenBreakdownModal={() => setShowBreakdownModal(true)}
      />

      {/* 2. HERO SECTION */}
      <DashboardHero />

      {/* 3. MAIN CONTENT CONTAINER */}
      <main className="w-full mx-auto px-4 sm:px-8 lg:px-16 xl:px-24 -mt-10 relative z-20 pb-16 flex-1 flex flex-col gap-5">
        {/* EXECUTIVE CAPAIAN JP CARD (Target Anchor: #pengembangan) */}
        <div id="pengembangan" className="scroll-mt-24 w-full">
          <DashboardExecutiveJpCard
            showJpBreakdown={showJpBreakdown}
            onToggleJpBreakdown={() => setShowJpBreakdown(!showJpBreakdown)}
            sessions={jpSessions}
            currentUserNip={currentUserIdentity?.nip}
          />
        </div>

        {/* Scroll anchor */}
        <div ref={listTopRef} />

        {/* Toolbar: Tabs + Search + Category + Sort + Scope Toggle (khusus Super Admin, Admin Unit, atau Pejabat Struktural / Pimpinan) */}
        <SesiFilterBar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          counts={counts}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          categoryFilter={categoryFilter}
          onCategoryChange={setCategoryFilter}
          sortOrder={sortOrder}
          onSortChange={setSortOrder}
          searchInputRef={searchInputRef}
          onResetFilter={handleResetFilter}
          extraFilterControl={
            elevatedScope && elevatedScope.level !== "mine"
              ? (() => {
                  const hierarchyShortLabel =
                    elevatedScope.level === "all"
                      ? "Semua Data"
                      : elevatedScope.level === "satuan_kerja"
                        ? "Satuan Kerja"
                        : elevatedScope.level === "unit_kerja"
                          ? "Unit Kerja"
                          : "Bawahan & Saya";
                  const HierarchyIcon =
                    elevatedScope.level === "all"
                      ? Globe
                      : elevatedScope.level === "satuan_kerja" ||
                          elevatedScope.level === "unit_kerja"
                        ? Building2
                        : Users;

                  return (
                    <div
                      role="group"
                      aria-label="Cakupan tampilan data"
                      className="inline-flex items-center h-[36px] rounded-[8px] bg-slate-100 p-0.5 border border-slate-200 shrink-0"
                    >
                      <button
                        type="button"
                        onClick={() => setViewScope("hierarchy")}
                        aria-label={hierarchyShortLabel}
                        aria-pressed={viewScope === "hierarchy"}
                        title={elevatedScope.label || hierarchyShortLabel}
                        className={`h-full w-[34px] inline-flex items-center justify-center rounded-[6px] transition-all cursor-pointer ${
                          viewScope === "hierarchy"
                            ? "bg-white text-[#0a2540] shadow-2xs"
                            : "text-slate-500 hover:text-slate-700"
                        }`}
                      >
                        <HierarchyIcon className="size-4" strokeWidth={2} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewScope("mine")}
                        aria-label="Terkait Saya Saja"
                        aria-pressed={viewScope === "mine"}
                        title="Terkait Saya Saja (hanya sesi yang melibatkan Anda secara langsung)"
                        className={`h-full w-[34px] inline-flex items-center justify-center rounded-[6px] transition-all cursor-pointer ${
                          viewScope === "mine"
                            ? "bg-white text-[#0a2540] shadow-2xs"
                            : "text-slate-500 hover:text-slate-700"
                        }`}
                      >
                        <User className="size-4" strokeWidth={2} />
                      </button>
                    </div>
                  );
                })()
              : undefined
          }
        />

        {/* Error State */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-[10px] p-4 flex items-start gap-3">
            <svg
              className="size-5 text-red-500 shrink-0 mt-0.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold text-red-700">
                Gagal memuat sesi
              </p>
              <p className="text-xs text-red-600">{error}</p>
              <button
                type="button"
                onClick={loadPaginatedSessions}
                className="mt-1 text-xs font-semibold text-red-700 underline underline-offset-2 cursor-pointer w-fit"
              >
                Coba lagi
              </button>
            </div>
          </div>
        )}

        {/* Loading Skeletons */}
        {loading && (
          <div className="flex flex-col gap-3 pt-2">
            {Array.from({ length: Math.min(pageSize, 3) }).map((_, i) => (
              <SesiCardSkeleton key={i} />
            ))}
          </div>
        )}

        {/* Section 1: Menunggu Praktisi (Coach / Mentor / Consultant) */}
        {!loading &&
          !error &&
          (activeTab === "semua" || activeTab === "menunggu_praktisi") &&
          menungguPraktisiList.length > 0 && (
            <div className="flex flex-col gap-3 pt-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-[11.5px] font-bold tracking-[0.6px] uppercase text-[#64748b]">
                  Menunggu Coach / Mentor / Consultant
                </span>
                <span className="text-[12px] font-semibold text-[#92400e] bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1.5">
                  <span>{menungguPraktisiList.length}</span>
                </span>
                {awaitingMyVerificationCount > 0 && (
                  <span className="text-[11.5px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1.5">
                    <span>{awaitingMyVerificationCount}</span>
                  </span>
                )}
                <div className="flex-1 h-px bg-[#e2e6eb] min-w-[24px]" />
                <button
                  type="button"
                  onClick={() => toggleSection("menunggu_praktisi")}
                  aria-expanded={!collapsedSections.menunggu_praktisi}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-[#e2e6eb] text-[11.5px] font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
                >
                  <span>
                    {collapsedSections.menunggu_praktisi ? "Buka" : "Tutup"}
                  </span>
                  <ChevronDown
                    className={`size-3.5 transition-transform duration-200 ${
                      collapsedSections.menunggu_praktisi ? "-rotate-90" : ""
                    }`}
                  />
                </button>
              </div>

              <AnimatePresence initial={false}>
                {!collapsedSections.menunggu_praktisi && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: "easeInOut" }}
                    className="overflow-hidden"
                  >
                    <div className="flex flex-col gap-3">
                      {menungguPraktisiList.map((session, idx) => (
                        <SesiCard
                          key={session.id}
                          session={session}
                          index={idx}
                          copiedTokenId={copiedTokenId}
                          sendingNotifId={sendingNotifId}
                          canVerifyAsPractitioner={canVerifySessionAsPractitioner(
                            session,
                          )}
                          onCopyToken={handleCopyToken}
                          onResendNotif={handleResendNotif}
                          onAcceptSession={(s) =>
                            setPractitionerVerifyTarget({
                              session: s,
                              mode: "accept",
                            })
                          }
                          onDeclineSession={(s) =>
                            setPractitionerVerifyTarget({
                              session: s,
                              mode: "decline",
                            })
                          }
                        />
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

        {/* Section 2: Berlangsung */}
        {!loading &&
          !error &&
          (activeTab === "semua" || activeTab === "berlangsung") &&
          berlangsungList.length > 0 && (
            <div className="flex flex-col gap-3 pt-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-[11.5px] font-bold tracking-[0.6px] uppercase text-[#64748b]">
                  Berlangsung
                </span>
                <span className="text-[12px] font-semibold text-[#067647] bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1.5">
                  <span>{berlangsungList.length}</span>
                </span>
                {awaitingParticipantResultCount > 0 && (
                  <span className="text-[11.5px] font-semibold text-purple-800 bg-purple-50 border border-purple-200 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1.5">
                    <span>{awaitingParticipantResultCount}</span>
                  </span>
                )}
                {revisiInBerlangsungCount > 0 && (
                  <span className="text-[11.5px] font-semibold text-red-700 bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1.5">
                    <span>{revisiInBerlangsungCount}</span>
                  </span>
                )}
                <div className="flex-1 h-px bg-[#e2e6eb] min-w-[24px]" />
                <button
                  type="button"
                  onClick={() => toggleSection("berlangsung")}
                  aria-expanded={!collapsedSections.berlangsung}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-[#e2e6eb] text-[11.5px] font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
                >
                  <span>
                    {collapsedSections.berlangsung ? "Buka" : "Tutup"}
                  </span>
                  <ChevronDown
                    className={`size-3.5 transition-transform duration-200 ${
                      collapsedSections.berlangsung ? "-rotate-90" : ""
                    }`}
                  />
                </button>
              </div>

              <AnimatePresence initial={false}>
                {!collapsedSections.berlangsung && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: "easeInOut" }}
                    className="overflow-hidden"
                  >
                    <div className="flex flex-col gap-3">
                      {berlangsungList.map((session, idx) => (
                        <SesiCard
                          key={session.id}
                          session={session}
                          index={idx}
                          copiedTokenId={copiedTokenId}
                          sendingNotifId={sendingNotifId}
                          onCopyToken={handleCopyToken}
                          onResendNotif={handleResendNotif}
                          onOpenFixModal={setFixModalSession}
                        />
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

        {/* Section 3: Menunggu Verifikator */}
        {!loading &&
          !error &&
          (activeTab === "semua" || activeTab === "menunggu_verifikator") &&
          menungguVerifikatorList.length > 0 && (
            <div className="flex flex-col gap-3 pt-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-[11.5px] font-bold tracking-[0.6px] uppercase text-[#64748b]">
                  Menunggu Verifikator
                </span>
                <span className="text-[12px] font-semibold text-blue-800 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1.5">
                  <span>{menungguVerifikatorList.length}</span>
                </span>
                <div className="flex-1 h-px bg-[#e2e6eb] min-w-[24px]" />
                <button
                  type="button"
                  onClick={() => toggleSection("menunggu_verifikator")}
                  aria-expanded={!collapsedSections.menunggu_verifikator}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-[#e2e6eb] text-[11.5px] font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
                >
                  <span>
                    {collapsedSections.menunggu_verifikator ? "Buka" : "Tutup"}
                  </span>
                  <ChevronDown
                    className={`size-3.5 transition-transform duration-200 ${
                      collapsedSections.menunggu_verifikator ? "-rotate-90" : ""
                    }`}
                  />
                </button>
              </div>

              <AnimatePresence initial={false}>
                {!collapsedSections.menunggu_verifikator && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: "easeInOut" }}
                    className="overflow-hidden"
                  >
                    <div className="flex flex-col gap-3">
                      {menungguVerifikatorList.map((session, idx) => (
                        <SesiCard
                          key={session.id}
                          session={session}
                          index={idx}
                          copiedTokenId={copiedTokenId}
                          sendingNotifId={sendingNotifId}
                          onCopyToken={handleCopyToken}
                          onResendNotif={handleResendNotif}
                        />
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

        {/* Section 4: Selesai */}
        {!loading &&
          !error &&
          (activeTab === "semua" || activeTab === "selesai") &&
          selesaiList.length > 0 && (
            <div className="flex flex-col gap-3 pt-2">
              <div className="flex items-center gap-3">
                <span className="text-[11.5px] font-bold tracking-[0.6px] uppercase text-[#64748b]">
                  Selesai
                </span>
                <span className="text-[12px] font-semibold text-[#64748b] bg-slate-100 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1.5">
                  <span>{selesaiList.length}</span>
                </span>
                <div className="flex-1 h-px bg-[#e2e6eb]" />
                <button
                  type="button"
                  onClick={() => toggleSection("selesai")}
                  aria-expanded={!collapsedSections.selesai}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-[#e2e6eb] text-[11.5px] font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
                >
                  <span>{collapsedSections.selesai ? "Buka" : "Tutup"}</span>
                  <ChevronDown
                    className={`size-3.5 transition-transform duration-200 ${
                      collapsedSections.selesai ? "-rotate-90" : ""
                    }`}
                  />
                </button>
              </div>

              <AnimatePresence initial={false}>
                {!collapsedSections.selesai && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: "easeInOut" }}
                    className="overflow-hidden"
                  >
                    <div className="flex flex-col gap-3">
                      {selesaiList.map((session, idx) => (
                        <SesiCard
                          key={session.id}
                          session={session}
                          index={idx}
                          onOpenCertModal={setCertModalSession}
                        />
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

        {/* Section 5: Ditolak */}
        {!loading &&
          !error &&
          (activeTab === "semua" || activeTab === "ditolak") &&
          ditolakList.length > 0 && (
            <div className="flex flex-col gap-3 pt-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-[11.5px] font-bold tracking-[0.6px] uppercase text-[#64748b]">
                  Ditolak
                </span>
                <span className="text-[12px] font-semibold text-red-700 bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1.5">
                  <span>{ditolakList.length}</span>
                </span>
                <div className="flex-1 h-px bg-[#e2e6eb] min-w-[24px]" />
                <button
                  type="button"
                  onClick={() => toggleSection("ditolak")}
                  aria-expanded={!collapsedSections.ditolak}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-[#e2e6eb] text-[11.5px] font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
                >
                  <span>{collapsedSections.ditolak ? "Buka" : "Tutup"}</span>
                  <ChevronDown
                    className={`size-3.5 transition-transform duration-200 ${
                      collapsedSections.ditolak ? "-rotate-90" : ""
                    }`}
                  />
                </button>
              </div>

              <AnimatePresence initial={false}>
                {!collapsedSections.ditolak && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: "easeInOut" }}
                    className="overflow-hidden"
                  >
                    <div className="flex flex-col gap-3">
                      {ditolakList.map((session, idx) => (
                        <SesiCard
                          key={session.id}
                          session={session}
                          index={idx}
                        />
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

        {/* Empty State */}
        {!loading && !error && sessions.length === 0 && (
          <SesiEmptyState
            searchQuery={searchQuery}
            onResetFilter={handleResetFilter}
          />
        )}

        {/* Server-Side Pagination & Limit Bar */}
        {!loading && !error && totalSessions > 0 && (
          <div className="bg-white border border-[#e2e6eb] rounded-[14px] px-4 sm:px-5 py-3.5 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
            {/* Range summary & limit selector */}
            <div className="flex flex-wrap items-center gap-3">
              <span>
                Menampilkan{" "}
                <strong className="text-slate-900">{startItem}</strong>–
                <strong className="text-slate-900">{endItem}</strong> dari{" "}
                <strong className="text-slate-900">{totalSessions}</strong> sesi
              </span>

              <div className="flex items-center gap-1.5 pl-3 border-l border-slate-200">
                <label
                  htmlFor="dashboard-session-limit"
                  className="text-slate-500"
                >
                  Tampilkan:
                </label>
                <select
                  id="dashboard-session-limit"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-md text-slate-800 font-semibold focus:outline-none focus:border-blue-600 cursor-pointer"
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                </select>
                <span className="text-slate-500">/ hal</span>
              </div>
            </div>

            {/* Page navigation */}
            {totalPages > 1 && (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
                  disabled={currentPage <= 1}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  aria-label="Halaman sebelumnya"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {pageNumbers.map((p, idx) =>
                  typeof p === "number" ? (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handlePageChange(p)}
                      className={`min-w-[30px] h-7.5 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        currentPage === p
                          ? "bg-[#0a2244] text-white shadow-xs"
                          : "bg-white hover:bg-slate-100 text-slate-700 border border-slate-200"
                      }`}
                    >
                      {p}
                    </button>
                  ) : (
                    <span
                      key={`ellipsis-${idx}`}
                      className="px-1 text-slate-400 select-none"
                    >
                      …
                    </span>
                  ),
                )}

                <button
                  type="button"
                  onClick={() =>
                    handlePageChange(Math.min(totalPages, currentPage + 1))
                  }
                  disabled={currentPage >= totalPages}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  aria-label="Halaman berikutnya"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* 4. INSTITUTIONAL FOOTER */}
      <AppFooter
        onShowToast={(msg) => triggerToast("Informasi Layanan", msg, "info")}
      />

      {/* 5. MODALS */}
      {practitionerVerifyTarget && (
        <PractitionerVerificationModal
          isOpen={Boolean(practitionerVerifyTarget)}
          mode={practitionerVerifyTarget.mode}
          practitionerRole={
            practitionerVerifyTarget.session.category === "Mentoring"
              ? "Mentor"
              : practitionerVerifyTarget.session.category === "Counseling"
                ? "Consultant"
                : "Coach"
          }
          sessionTitle={practitionerVerifyTarget.session.title}
          isSubmitting={isSubmittingVerify}
          onClose={() => setPractitionerVerifyTarget(null)}
          onConfirm={handleConfirmPractitionerVerify}
        />
      )}

      <SesiCertModal
        session={certModalSession}
        onClose={() => setCertModalSession(null)}
        onDownload={() => {
          setCertModalSession(null);
          triggerToast(
            "Sertifikat Diunduh",
            "Mengunduh sertifikat resmi PDF...",
          );
        }}
      />

      <SesiFixModal
        session={fixModalSession}
        uploadedFileName={uploadedFileName}
        onFileSelect={setUploadedFileName}
        clarificationNote={fixClarificationNote}
        onClarificationNoteChange={setFixClarificationNote}
        onClose={() => setFixModalSession(null)}
        onSubmit={() => {
          setFixModalSession(null);
          triggerToast(
            "Sesi Diajukan Ulang",
            "Sesi berhasil diajukan ulang ke Atasan untuk verifikasi!",
          );
        }}
      />

      <DashboardBreakdownModal
        isOpen={showBreakdownModal}
        onClose={() => setShowBreakdownModal(false)}
        sessions={jpSessions}
      />

      <DashboardCoachFinderModal
        isOpen={showCoachFinderModal}
        onClose={() => setShowCoachFinderModal(false)}
        coaches={INITIAL_COACHES}
      />

      <DashboardCertModal
        isOpen={showCertModal}
        onClose={() => setShowCertModal(false)}
        userName={currentUserName}
        totalJp={calculateJpSummary(jpSessions).totalJp}
        onDownload={() => {
          triggerToast(
            "Sertifikat Diunduh",
            "Berkas Sertifikat_CMC.pdf berhasil disimpan.",
          );
          setShowCertModal(false);
        }}
      />

      {/* 6. TOAST NOTIFICATION */}
      <DashboardToast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
