"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Compass,
  Copy,
  Crown,
  FileBadge2,
  GraduationCap,
  Handshake,
  History,
  Home,
  Inbox,
  Info,
  KeyRound,
  LayoutGrid,
  List,
  LogIn,
  MessageCircle,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  Upload,
  User,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  AppNavbar,
  AppFooter,
  AdminGuard,
  SearchableSelect,
} from "@/components/common";
import PractitionerConfigModal from "@/components/master-pegawai/PractitionerConfigModal";
import ImportCoachExcelModal from "@/components/master-pegawai/ImportCoachExcelModal";
import { isSuperAdmin } from "@/lib/authGuard";
import {
  fetchCurrentUser,
  searchSikPegawai,
  fetchSikPegawai,
  syncMyProfileWithSIK,
  syncMasterSIK,
  lookupSikPegawaiLive,
  syncSikPegawaiIndividual,
  SIKPegawaiLookupResult,
  SIKIndividualSyncResult,
  resetPegawaiPassword,
  ResetPasswordResult,
  fetchPegawaiRoleInfo,
  updatePegawaiRole,
  PegawaiRoleInfo,
  PegawaiPractitionerInfo,
  SIKPegawai,
  SIKSyncData,
  UnitSyncResult,
  fetchSatuanKerjaList,
  fetchUnitKerjaList,
  fetchSubUnitKerjaList,
  SatuanKerjaItem,
  UnitKerjaItem,
  SubUnitKerjaItem,
} from "@/lib/api";

function MasterPegawaiContent() {
  const [pegawaiList, setPegawaiList] = useState<SIKPegawai[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFetchingPegawai, setIsFetchingPegawai] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pagination & Server-side filtering (default 10/halaman agar initial load sangat cepat)
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [jumpPageInput, setJumpPageInput] = useState<string>("");
  const [reloadTick, setReloadTick] = useState<number>(0);
  const hasLoadedStatsRef = useRef<boolean>(false);
  const hasInitialLoadedRef = useRef<boolean>(false);

  // Master Organization References (Hierarki: Satker -> Unit Kerja -> Sub Unit Kerja)
  const [satuanKerjaList, setSatuanKerjaList] = useState<SatuanKerjaItem[]>([]);
  const [unitKerjaList, setUnitKerjaList] = useState<UnitKerjaItem[]>([]);
  const [subUnitKerjaList, setSubUnitKerjaList] = useState<SubUnitKerjaItem[]>(
    [],
  );

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [selectedSatker, setSelectedSatker] = useState<string>("all");
  const [selectedUnit, setSelectedUnit] = useState<string>("all");
  const [selectedSubUnit, setSelectedSubUnit] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");

  // Global Statistics (Overview Cards)
  const [globalStats, setGlobalStats] = useState<{
    total: number;
    pnsCount: number;
    pppkCount: number;
    unitsCount: number;
  }>({
    total: 0,
    pnsCount: 0,
    pppkCount: 0,
    unitsCount: 0,
  });

  // Detail Modal
  const [selectedPegawai, setSelectedPegawai] = useState<SIKPegawai | null>(
    null,
  );
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Reset Password Modal states
  const [pegawaiToReset, setPegawaiToReset] = useState<SIKPegawai | null>(null);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [resetSuccessResult, setResetSuccessResult] =
    useState<ResetPasswordResult | null>(null);

  // Set Role Modal states
  const [pegawaiToSetRole, setPegawaiToSetRole] = useState<SIKPegawai | null>(
    null,
  );
  const [roleInfoLoading, setRoleInfoLoading] = useState(false);
  const [roleInfo, setRoleInfo] = useState<PegawaiRoleInfo | null>(null);
  const [targetRole, setTargetRole] = useState<string>("admin");
  const [isSavingRole, setIsSavingRole] = useState(false);

  // Set Practitioner (Coach / Mentor / Consultant + Sertifikat) Modal state
  const [pegawaiToSetPractitioner, setPegawaiToSetPractitioner] =
    useState<SIKPegawai | null>(null);
  const [isImportCoachModalOpen, setIsImportCoachModalOpen] = useState(false);

  // User Authentication & Role Authorization (Super Admin vs Admin)
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const cached =
      localStorage.getItem("user") || localStorage.getItem("cmc_user");
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (parsed?.role) {
          setCurrentUserRole(parsed.role);
        }
      } catch {}
    }
    fetchCurrentUser()
      .then((u) => {
        if (u?.role) setCurrentUserRole(u.role);
      })
      .catch(() => {});
  }, []);

  const isUserSuperAdmin = isSuperAdmin(currentUserRole);

  // Sync state
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [syncModalTab, setSyncModalTab] = useState<"pegawai" | "kantor">(
    "pegawai",
  );
  const [selectedUnitsToSync, setSelectedUnitsToSync] = useState<string[]>([]);
  const [syncSearchQuery, setSyncSearchQuery] = useState("");
  const [syncResultData, setSyncResultData] = useState<SIKSyncData | null>(
    null,
  );

  // Individual SIK Pegawai Lookup & Sync (by Nama & NIP)
  const [lookupNipInput, setLookupNipInput] = useState("");
  const [lookupNamaInput, setLookupNamaInput] = useState("");
  const [lookupUnitKerja, setLookupUnitKerja] = useState("all");
  const [isLookingUpSik, setIsLookingUpSik] = useState(false);
  const [lookupResult, setLookupResult] =
    useState<SIKPegawaiLookupResult | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [selectedLookupNips, setSelectedLookupNips] = useState<string[]>([]);
  const [isSyncingIndividual, setIsSyncingIndividual] = useState(false);
  const [syncingSingleNip, setSyncingSingleNip] = useState<string | null>(null);
  const [individualSyncResult, setIndividualSyncResult] =
    useState<SIKIndividualSyncResult | null>(null);

  // Toast state
  const [toast, setToast] = useState<{
    title: string;
    message: string;
    type: "success" | "info" | "error";
  } | null>(null);

  const showToast = (
    title: string,
    message: string,
    type: "success" | "info" | "error" = "success",
  ) => {
    setToast({ title, message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Background non-blocking load for organization filter dropdown references (runs once, never blocks pegawai table)
  useEffect(() => {
    let active = true;
    Promise.all([
      fetchSatuanKerjaList().catch(() => []),
      fetchUnitKerjaList().catch(() => []),
      fetchSubUnitKerjaList().catch(() => []),
    ]).then(([satkerData, unitData, subUnitData]) => {
      if (!active) return;
      setSatuanKerjaList(satkerData || []);
      setUnitKerjaList(unitData || []);
      setSubUnitKerjaList(subUnitData || []);
      if (unitData && unitData.length > 0) {
        setGlobalStats((prev) => ({
          ...prev,
          unitsCount: unitData.length,
        }));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Reload helper (used after SIK Sync or Retry) without reloading organization references or blanking UI
  const loadInitialData = useCallback(async () => {
    hasLoadedStatsRef.current = false;
    setReloadTick((t) => t + 1);
  }, []);

  // Debounce search query input (300ms) and reset to page 1 in the same update
  useEffect(() => {
    const handler = setTimeout(() => {
      const trimmed = searchQuery.trim();
      setDebouncedSearch((prev) => {
        if (prev !== trimmed) {
          setCurrentPage(1);
        }
        return trimmed;
      });
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // Unified single-source server-side paginated employee loader with AbortController (zero duplicate fetches)
  useEffect(() => {
    const controller = new AbortController();
    const needStats = !hasLoadedStatsRef.current;

    if (!hasInitialLoadedRef.current) {
      setLoading(true);
    } else {
      setIsFetchingPegawai(true);
    }
    setError(null);

    const fetchPage = async () => {
      try {
        const offset = (currentPage - 1) * pageSize;
        const res = await searchSikPegawai(
          debouncedSearch,
          pageSize,
          offset,
          selectedUnit !== "all" ? selectedUnit : "",
          selectedSubUnit !== "all" ? selectedSubUnit : "",
          selectedSatker !== "all" ? selectedSatker : "",
          selectedStatus !== "all" ? selectedStatus : "",
          {
            page: currentPage,
            includeStats: needStats,
            signal: controller.signal,
          },
        );
        if (controller.signal.aborted) return;

        setPegawaiList(res.items || []);
        setTotalCount(res.total || 0);

        if (res.stats) {
          hasLoadedStatsRef.current = true;
          setGlobalStats((prev) => ({
            total: res.stats!.total,
            pnsCount: res.stats!.pns_count,
            pppkCount: res.stats!.pppk_count,
            unitsCount: prev.unitsCount || res.stats!.units_count,
          }));
        }
        hasInitialLoadedRef.current = true;
      } catch (err: any) {
        if (err?.name === "AbortError") return;
        console.error("Gagal memuat master data pegawai:", err);
        setError(
          "Gagal menghubungi layanan SIK. Pastikan server backend sedang berjalan.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setIsFetchingPegawai(false);
        }
      }
    };

    void fetchPage();

    return () => {
      controller.abort();
    };
  }, [
    currentPage,
    pageSize,
    debouncedSearch,
    selectedSatker,
    selectedUnit,
    selectedSubUnit,
    selectedStatus,
    reloadTick,
  ]);

  // Open Multi-Office Sync Modal with optional initial unit pre-selection
  const handleOpenSyncModal = (initialUnitNama?: string) => {
    setSyncModalTab("kantor");
    setSyncResultData(null);
    setSyncSearchQuery("");

    let targets: string[] = [];
    if (initialUnitNama && initialUnitNama !== "all") {
      targets = [initialUnitNama];
    } else if (selectedUnit && selectedUnit !== "all") {
      targets = [selectedUnit];
    } else if (selectedUnitsToSync.length > 0) {
      targets = selectedUnitsToSync.slice(0, 5);
    } else {
      // Default to Pusbang SDM Aparatur if available
      const defaultUnit = unitKerjaList.find(
        (u) =>
          u.nama.toLowerCase().includes("aparatur") ||
          (u.id && u.id.includes("aparatur")),
      );
      if (defaultUnit) {
        targets = [defaultUnit.nama];
      }
    }
    setSelectedUnitsToSync(targets);
    setIsSyncModalOpen(true);
  };

  // Open Individual Employee Sync Modal (by Nama & NIP)
  const handleOpenIndividualSyncModal = (prefillQuery?: string) => {
    setSyncModalTab("pegawai");
    setLookupError(null);
    setIndividualSyncResult(null);
    setLookupResult(null);
    setSelectedLookupNips([]);

    if (prefillQuery && prefillQuery.trim()) {
      const trimmed = prefillQuery.trim();
      const digitsOnly = trimmed.replace(/\s+/g, "");
      if (/^\d{6,}$/.test(digitsOnly)) {
        setLookupNipInput(digitsOnly);
        setLookupNamaInput("");
      } else {
        setLookupNamaInput(trimmed);
        setLookupNipInput("");
      }
    } else {
      setLookupNipInput("");
      setLookupNamaInput("");
    }
    setLookupUnitKerja(selectedUnit !== "all" ? selectedUnit : "all");
    setIsSyncModalOpen(true);
  };

  // Search live candidate employees directly from SIK Kemenhub SOAP
  const handleLookupSikPegawai = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const nip = lookupNipInput.trim();
    const nama = lookupNamaInput.trim();

    if (!nip && !nama) {
      setLookupError(
        "Masukkan NIP atau Nama pegawai yang ingin dicari di SIK.",
      );
      return;
    }

    setIsLookingUpSik(true);
    setLookupError(null);
    setLookupResult(null);
    setIndividualSyncResult(null);
    setSelectedLookupNips([]);

    try {
      const res = await lookupSikPegawaiLive({
        nip,
        nama,
        unit_kerja: lookupUnitKerja !== "all" ? lookupUnitKerja : "",
      });

      if (res.success && res.data) {
        setLookupResult(res.data);
        if (res.data.items.length === 1) {
          setSelectedLookupNips([res.data.items[0].pegawai.nip]);
        } else if (res.data.items.length > 1) {
          const newOnes = res.data.items
            .filter((i) => !i.already_exists)
            .slice(0, 5)
            .map((i) => i.pegawai.nip);
          if (newOnes.length > 0) {
            setSelectedLookupNips(newOnes);
          }
        }
      } else {
        setLookupError(res.message || "Gagal mencari pegawai di SIK Kemenhub.");
      }
    } catch {
      setLookupError("Gagal menghubungi server SIK. Pastikan backend aktif.");
    } finally {
      setIsLookingUpSik(false);
    }
  };

  const handleToggleLookupNip = (nip: string) => {
    setSelectedLookupNips((prev) => {
      if (prev.includes(nip)) {
        return prev.filter((item) => item !== nip);
      }
      if (prev.length >= 20) {
        showToast(
          "Batas Maksimal",
          "Maksimal 20 pegawai dapat disinkronkan sekaligus.",
          "info",
        );
        return prev;
      }
      return [...prev, nip];
    });
  };

  // Sync / Add selected employee(s) from SIK into the application DB
  const handleSyncIndividualPegawai = async (overrideNips?: string[]) => {
    const targetNips =
      overrideNips && overrideNips.length > 0
        ? overrideNips
        : selectedLookupNips;

    const cleanNipInput = lookupNipInput.trim();
    const cleanNamaInput = lookupNamaInput.trim();

    if (targetNips.length === 0 && !cleanNipInput && !cleanNamaInput) {
      showToast(
        "Pilih Pegawai",
        "Cari dan pilih minimal 1 pegawai, atau masukkan NIP/Nama terlebih dahulu.",
        "info",
      );
      return;
    }

    setIsSyncingIndividual(true);
    if (overrideNips && overrideNips.length === 1) {
      setSyncingSingleNip(overrideNips[0]);
    }
    setLookupError(null);

    try {
      const res = await syncSikPegawaiIndividual({
        nips: targetNips.length > 0 ? targetNips : undefined,
        nip: targetNips.length === 0 ? cleanNipInput : undefined,
        nama: targetNips.length === 0 ? cleanNamaInput : undefined,
        unit_kerja: lookupUnitKerja !== "all" ? lookupUnitKerja : "",
      });

      if (res.success && res.data) {
        setIndividualSyncResult(res.data);
        const syncedNipSet = new Set(
          (res.data.synced || []).map((s) => s.pegawai.nip),
        );
        setLookupResult((prev) =>
          prev
            ? {
                ...prev,
                items: prev.items.map((item) =>
                  syncedNipSet.has(item.pegawai.nip)
                    ? { ...item, already_exists: true }
                    : item,
                ),
              }
            : prev,
        );
        setSelectedLookupNips((prev) =>
          prev.filter((nip) => !syncedNipSet.has(nip)),
        );
        showToast(
          "Pegawai Berhasil Disinkronkan",
          res.data.message ||
            `${res.data.total_synced} pegawai berhasil ditambahkan/diperbarui dari SIK.`,
          "success",
        );
        await loadInitialData();
      } else {
        setLookupError(res.message || "Gagal menyinkronkan pegawai dari SIK.");
        showToast("Gagal Sinkronisasi", res.message, "error");
      }
    } catch {
      setLookupError("Gagal menghubungi server SIK.");
      showToast(
        "Sinkronisasi Gagal",
        "Gagal menghubungi server backend.",
        "error",
      );
    } finally {
      setIsSyncingIndividual(false);
      setSyncingSingleNip(null);
    }
  };

  // Toggle selection with max 5 offices constraint
  const handleToggleUnitToSync = (unitNama: string) => {
    setSelectedUnitsToSync((prev) => {
      if (prev.includes(unitNama)) {
        return prev.filter((item) => item !== unitNama);
      }
      if (prev.length >= 5) {
        showToast(
          "Batas Maksimal Tercapai",
          "Maksimal 5 kantor untuk disinkronkan secara bersamaan.",
          "info",
        );
        return prev;
      }
      return [...prev, unitNama];
    });
  };

  // Execute Multiple Office Sync
  const handleExecuteMultiSync = async () => {
    if (selectedUnitsToSync.length === 0) {
      showToast(
        "Pilih Kantor",
        "Silakan pilih minimal 1 kantor untuk disinkronkan.",
        "info",
      );
      return;
    }
    if (selectedUnitsToSync.length > 5) {
      showToast(
        "Batas Maksimal",
        "Maksimal 5 kantor untuk disinkronkan secara bersamaan.",
        "error",
      );
      return;
    }

    setIsSyncing(true);
    setSyncResultData(null);
    try {
      const res = await syncMasterSIK(selectedUnitsToSync, selectedUnitsToSync);
      if (res.success && res.data) {
        setSyncResultData(res.data);
        showToast(
          "Sinkronisasi Berhasil",
          res.message ||
            `Sinkronisasi ${selectedUnitsToSync.length} kantor berhasil diselesaikan.`,
          "success",
        );
        // Refresh local user profile if logged in
        await syncMyProfileWithSIK().catch(() => null);
        await loadInitialData();
      } else {
        showToast("Gagal Sinkronisasi", res.message, "error");
      }
    } catch (err: any) {
      showToast(
        "Sinkronisasi Gagal",
        "Gagal memperbarui data dari SIK.",
        "error",
      );
    } finally {
      setIsSyncing(false);
    }
  };

  // Open detail modal with full SIK attributes
  const handleOpenDetail = async (pegawai: SIKPegawai) => {
    setSelectedPegawai(pegawai);
    setLoadingDetail(true);
    try {
      const fullData = await fetchSikPegawai(pegawai.nip);
      if (fullData) {
        setSelectedPegawai(fullData);
      }
    } catch (err) {
      console.warn("Gagal mengambil detail mendalam pegawai:", err);
    } finally {
      setLoadingDetail(false);
    }
  };

  // Copy text helper
  const handleCopyText = (
    text: string,
    label: string = "Teks",
    e?: React.MouseEvent,
  ) => {
    if (e) e.stopPropagation();
    navigator.clipboard.writeText(text);
    showToast(`${label} Disalin`, `${label} telah disalin ke clipboard.`);
  };

  // Reset Password handlers
  const handleRequestResetPassword = (p: SIKPegawai, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!isUserSuperAdmin) {
      showToast(
        "Akses Terbatas",
        "Reset kata sandi pegawai hanya dapat dilakukan oleh Super Admin.",
        "error",
      );
      return;
    }
    setPegawaiToReset(p);
    setResetSuccessResult(null);
  };

  const handleConfirmResetPassword = async () => {
    if (!pegawaiToReset) return;
    setIsResettingPassword(true);
    try {
      const res = await resetPegawaiPassword(pegawaiToReset.nip);
      setResetSuccessResult(
        res.data || {
          nip: pegawaiToReset.nip,
          nama: formatFullName(pegawaiToReset),
          password_default: pegawaiToReset.nip,
          role: "pegawai",
          email: pegawaiToReset.email_dinas,
        },
      );
      showToast(
        "Kata Sandi Direset",
        `Kata sandi untuk NIP ${pegawaiToReset.nip} berhasil diatur menjadi NIP.`,
        "success",
      );
    } catch (err: any) {
      showToast(
        "Gagal Reset Kata Sandi",
        err.message ||
          "Terjadi kesalahan saat mengatur ulang kata sandi pegawai.",
        "error",
      );
    } finally {
      setIsResettingPassword(false);
    }
  };

  const handleOpenSetPractitionerModal = (
    p: SIKPegawai,
    e?: React.MouseEvent,
  ) => {
    if (e) e.stopPropagation();
    setPegawaiToSetPractitioner(p);
  };

  const handlePractitionerUpdated = (info: PegawaiPractitionerInfo) => {
    const certCount = info.certificates?.length ?? 0;
    setPegawaiList((prev) =>
      prev.map((item) =>
        item.nip === info.nip
          ? {
              ...item,
              is_coach: info.is_coach,
              is_mentor: info.is_mentor,
              is_consultant: info.is_consultant,
              is_practitioner_available: info.is_practitioner_available,
              certificates_count: certCount,
            }
          : item,
      ),
    );
    setSelectedPegawai((prev) =>
      prev && prev.nip === info.nip
        ? {
            ...prev,
            is_coach: info.is_coach,
            is_mentor: info.is_mentor,
            is_consultant: info.is_consultant,
            is_practitioner_available: info.is_practitioner_available,
            certificates_count: certCount,
          }
        : prev,
    );

    const activeRoles = [
      info.is_coach && "Coach",
      info.is_mentor && "Mentor",
      info.is_consultant && "Consultant",
    ].filter(Boolean);

    showToast(
      "Penetapan Praktisi Diperbarui",
      activeRoles.length > 0
        ? `${info.nama} ditetapkan sebagai ${activeRoles.join(", ")} (${certCount} sertifikat).`
        : `Penetapan praktisi untuk ${info.nama} telah diperbarui.`,
      "success",
    );
  };

  const renderPractitionerBadges = (p: SIKPegawai) => {
    const roles: { label: string; cls: string }[] = [];
    if (p.is_coach) {
      roles.push({
        label: "Coach",
        cls: "bg-blue-50 text-blue-700 border-blue-200",
      });
    }
    if (p.is_mentor) {
      roles.push({
        label: "Mentor",
        cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
      });
    }
    if (p.is_consultant) {
      roles.push({
        label: "Consultant",
        cls: "bg-amber-50 text-amber-800 border-amber-200",
      });
    }
    if (roles.length === 0) return null;

    return (
      <div className="flex flex-wrap items-center gap-1 mt-1">
        {roles.map((r) => (
          <span
            key={r.label}
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${r.cls}`}
          >
            {r.label}
          </span>
        ))}
        <span
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${
            p.is_practitioner_available
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-slate-100 text-slate-500 border-slate-200"
          }`}
          title="Status ketersediaan praktisi"
        >
          <span
            className={`size-1.5 rounded-full ${
              p.is_practitioner_available ? "bg-emerald-500" : "bg-slate-400"
            }`}
          />
          {p.is_practitioner_available ? "Tersedia" : "Belum Tersedia"}
        </span>
        {(p.certificates_count ?? 0) > 0 && (
          <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            {p.certificates_count} Sertifikat
          </span>
        )}
      </div>
    );
  };

  // Set Role handlers
  const handleOpenSetRoleModal = async (
    p: SIKPegawai,
    e?: React.MouseEvent,
  ) => {
    if (e) e.stopPropagation();
    if (!isUserSuperAdmin) {
      showToast(
        "Akses Terbatas",
        "Manajemen hak akses & peran pegawai hanya dapat diakses oleh Super Admin.",
        "error",
      );
      return;
    }
    setPegawaiToSetRole(p);
    setRoleInfo(null);
    setRoleInfoLoading(true);
    setTargetRole(p.system_role || "admin");
    try {
      const data = await fetchPegawaiRoleInfo(p.nip);
      if (data) {
        setRoleInfo(data);
        setTargetRole(data.role || "admin");
      }
    } catch (err) {
      console.error("Gagal mengambil info role:", err);
    } finally {
      setRoleInfoLoading(false);
    }
  };

  const handleSaveRole = async () => {
    if (!pegawaiToSetRole) return;
    setIsSavingRole(true);
    try {
      const res = await updatePegawaiRole(pegawaiToSetRole.nip, targetRole);
      // Update local pegawaiList item to reflect change immediately
      setPegawaiList((prev) =>
        prev.map((item) =>
          item.nip === pegawaiToSetRole.nip
            ? { ...item, system_role: targetRole }
            : item,
        ),
      );
      if (selectedPegawai && selectedPegawai.nip === pegawaiToSetRole.nip) {
        setSelectedPegawai({ ...selectedPegawai, system_role: targetRole });
      }
      showToast(
        "Peran Berhasil Diperbarui",
        res.message || `Peran untuk ${pegawaiToSetRole.nama} berhasil diubah.`,
        "success",
      );
      setPegawaiToSetRole(null);
    } catch (err: any) {
      showToast(
        "Gagal Mengubah Peran",
        err.message || "Terjadi kesalahan saat menyimpan peran.",
        "error",
      );
    } finally {
      setIsSavingRole(false);
    }
  };

  // Role Badge Helper
  const renderRoleBadge = (role?: string) => {
    switch (role) {
      case "admin":
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-800 border border-purple-200 shadow-xs"
            title="Admin Unit Kerja"
          >
            <Crown className="size-3" strokeWidth={2.2} />
            <span>Admin Unit</span>
          </span>
        );
      case "coach":
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-200 shadow-xs"
            title="Pelatih Coaching"
          >
            <Compass className="size-3" strokeWidth={2.2} />
            <span>Coach</span>
          </span>
        );
      case "mentor":
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-100 text-teal-800 border border-teal-200 shadow-xs"
            title="Pembimbing Mentoring"
          >
            <Handshake className="size-3" strokeWidth={2.2} />
            <span>Mentor</span>
          </span>
        );
      case "counselor":
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200 shadow-xs"
            title="Konselor Bimbingan"
          >
            <MessageCircle className="size-3" strokeWidth={2.2} />
            <span>Konselor</span>
          </span>
        );
      case "super_admin":
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-800 border border-red-200 shadow-xs"
            title="Super Administrator"
          >
            <ShieldCheck className="size-3" strokeWidth={2.2} />
            <span>Super Admin</span>
          </span>
        );
      default:
        return (
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200"
            title="Pegawai / Klien"
          >
            <span>Pegawai</span>
          </span>
        );
    }
  };

  // Dynamic list of Satuan Kerja (diurutkan berdasarkan kode ASC)
  const availableSatkers = useMemo(() => {
    if (satuanKerjaList.length > 0) {
      return [...satuanKerjaList].sort((a, b) =>
        (a.kode || "").localeCompare(b.kode || ""),
      );
    }
    const map = new Map<string, { id: string; kode: string; nama: string }>();
    pegawaiList.forEach((p) => {
      if (p.satuan_kerja && !map.has(p.satuan_kerja)) {
        map.set(p.satuan_kerja, {
          id: p.satuan_kerja,
          kode: p.satuan_kerja,
          nama: p.satuan_kerja,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      a.kode.localeCompare(b.kode),
    );
  }, [satuanKerjaList, pegawaiList]);

  // Dynamic list of Unit Kerja (diurutkan berdasarkan kode ASC, difilter jika satker dipilih)
  const availableUnits = useMemo(() => {
    if (unitKerjaList.length > 0) {
      return [...unitKerjaList]
        .filter((u) => {
          if (selectedSatker === "all") return true;
          return (
            u.satuan_kerja_nama === selectedSatker ||
            u.satuan_kerja_id === selectedSatker
          );
        })
        .sort((a, b) => (a.kode || "").localeCompare(b.kode || ""));
    }
    const map = new Map<string, { id: string; kode: string; nama: string }>();
    pegawaiList.forEach((p) => {
      if (
        p.unit_kerja &&
        (selectedSatker === "all" || p.satuan_kerja === selectedSatker)
      ) {
        if (!map.has(p.unit_kerja)) {
          map.set(p.unit_kerja, {
            id: p.unit_kerja,
            kode: p.unit_kerja,
            nama: p.unit_kerja,
          });
        }
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      a.kode.localeCompare(b.kode),
    );
  }, [unitKerjaList, pegawaiList, selectedSatker]);

  // Dynamic list of Sub Unit Kerja (diurutkan berdasarkan kode ASC, difilter jika unit/satker dipilih)
  const availableSubUnits = useMemo(() => {
    if (subUnitKerjaList.length > 0) {
      return [...subUnitKerjaList]
        .filter((s) => {
          if (
            selectedUnit !== "all" &&
            s.unit_kerja_nama !== selectedUnit &&
            s.unit_kerja_id !== selectedUnit
          ) {
            return false;
          }
          if (
            selectedSatker !== "all" &&
            s.satuan_kerja_nama &&
            s.satuan_kerja_nama !== selectedSatker &&
            s.satuan_kerja_id !== selectedSatker
          ) {
            return false;
          }
          return true;
        })
        .sort((a, b) => (a.kode || "").localeCompare(b.kode || ""));
    }
    const map = new Map<string, { id: string; kode: string; nama: string }>();
    pegawaiList.forEach((p) => {
      if (p.sub_unit_kerja) {
        if (selectedSatker !== "all" && p.satuan_kerja !== selectedSatker)
          return;
        if (selectedUnit !== "all" && p.unit_kerja !== selectedUnit) return;
        if (!map.has(p.sub_unit_kerja)) {
          map.set(p.sub_unit_kerja, {
            id: p.sub_unit_kerja,
            kode: p.sub_unit_kerja_kode || p.sub_unit_kerja,
            nama: p.sub_unit_kerja,
          });
        }
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      a.kode.localeCompare(b.kode),
    );
  }, [subUnitKerjaList, pegawaiList, selectedSatker, selectedUnit]);

  // Options formatted for SearchableSelect filter dropdowns (deduplicated by value)
  const satkerSelectOptions = useMemo(() => {
    const seen = new Set<string>();
    return availableSatkers
      .filter((s) => {
        if (!s.nama || seen.has(s.nama)) return false;
        seen.add(s.nama);
        return true;
      })
      .map((s) => ({
        value: s.nama,
        label: s.nama,
        code: s.kode,
      }));
  }, [availableSatkers]);

  const unitSelectOptions = useMemo(() => {
    const seen = new Set<string>();
    return availableUnits
      .filter((u) => {
        if (!u.nama || seen.has(u.nama)) return false;
        seen.add(u.nama);
        return true;
      })
      .map((u) => ({
        value: u.nama,
        label: u.nama,
        code: u.kode,
      }));
  }, [availableUnits]);

  const allUnitSelectOptions = useMemo(() => {
    const seen = new Set<string>();
    return [...unitKerjaList]
      .sort((a, b) => (a.kode || "").localeCompare(b.kode || ""))
      .filter((u) => {
        if (!u.nama || seen.has(u.nama)) return false;
        seen.add(u.nama);
        return true;
      })
      .map((u) => ({
        value: u.nama,
        label: u.nama,
        code: u.kode,
      }));
  }, [unitKerjaList]);

  const subUnitSelectOptions = useMemo(() => {
    const seen = new Set<string>();
    return availableSubUnits
      .filter((sub) => {
        if (!sub.nama || seen.has(sub.nama)) return false;
        seen.add(sub.nama);
        return true;
      })
      .map((sub) => ({
        value: sub.nama,
        label: sub.nama,
        code: sub.kode,
      }));
  }, [availableSubUnits]);

  const statusSelectOptions = useMemo(
    () => [
      { value: "PNS", label: "PNS (Tetap)" },
      { value: "PPPK", label: "PPPK" },
      { value: "NON_PNS", label: "Lainnya" },
    ],
    [],
  );

  // Units filtered for sync modal search
  const filteredUnitsForSync = useMemo(() => {
    const q = syncSearchQuery.toLowerCase().trim();
    return unitKerjaList.filter((u) => {
      if (!q) return true;
      return (
        (u.nama && u.nama.toLowerCase().includes(q)) ||
        (u.kode && u.kode.toLowerCase().includes(q)) ||
        (u.satuan_kerja_nama && u.satuan_kerja_nama.toLowerCase().includes(q))
      );
    });
  }, [unitKerjaList, syncSearchQuery]);

  // Active employee list for the current page (server-side filtered & paginated)
  const filteredList = pegawaiList;

  // Overview statistics calculation (reflects verified global database counts)
  const stats = useMemo(() => {
    return {
      total: globalStats.total,
      pnsCount: globalStats.pnsCount,
      pppkCount: globalStats.pppkCount,
      unitsCount: globalStats.unitsCount || availableUnits.length,
    };
  }, [globalStats, availableUnits]);

  // Render Pagination Controls Bar
  const renderPaginationControls = () => {
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const startItem = totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
    const endItem = Math.min(currentPage * pageSize, totalCount);

    const getPageNumbers = (): (number | string)[] => {
      if (totalPages <= 7) {
        return Array.from({ length: totalPages }, (_, i) => i + 1);
      }
      if (currentPage <= 4) {
        return [1, 2, 3, 4, 5, "...", totalPages];
      }
      if (currentPage >= totalPages - 3) {
        return [
          1,
          "...",
          totalPages - 4,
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
    };

    const pages = getPageNumbers();

    const handleJump = (e: React.FormEvent) => {
      e.preventDefault();
      const pageNum = parseInt(jumpPageInput, 10);
      if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalPages) {
        setCurrentPage(pageNum);
        setJumpPageInput("");
      } else {
        showToast(
          "Halaman Tidak Valid",
          `Masukkan nomor halaman antara 1 dan ${totalPages}`,
          "info",
        );
      }
    };

    return (
      <div className="px-6 py-4 bg-slate-50/70 border-t border-slate-200 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-600">
        {/* Left: Summary & Per Page Dropdown */}
        <div className="flex flex-wrap items-center gap-3">
          <div>
            Menampilkan{" "}
            <span className="font-bold text-slate-900">{startItem}</span> –{" "}
            <span className="font-bold text-slate-900">{endItem}</span> dari{" "}
            <span className="font-bold text-slate-900">{totalCount}</span>{" "}
            pegawai
          </div>
          <div className="flex items-center gap-1.5 ml-2 border-l border-slate-200 pl-3">
            <span className="text-slate-500">Tampilkan:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-slate-800 font-semibold focus:border-blue-500 outline-none cursor-pointer"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span className="text-slate-500">/ hal</span>
          </div>
        </div>

        {/* Right: Page Navigation Buttons & Jump Input */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1">
            {/* First Page */}
            <button
              type="button"
              onClick={() => setCurrentPage(1)}
              disabled={currentPage === 1 || isFetchingPegawai}
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-600 transition-colors cursor-pointer disabled:cursor-not-allowed"
              title="Halaman Pertama"
            >
              <ChevronsLeft className="size-4" strokeWidth={2} />
            </button>

            {/* Prev Page */}
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1 || isFetchingPegawai}
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-600 transition-colors cursor-pointer disabled:cursor-not-allowed"
              title="Halaman Sebelumnya"
            >
              <ChevronLeft className="size-4" strokeWidth={2} />
            </button>

            {/* Page numbers */}
            {pages.map((p, idx) =>
              typeof p === "number" ? (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCurrentPage(p)}
                  disabled={isFetchingPegawai}
                  className={`min-w-[32px] h-8 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    currentPage === p
                      ? "bg-blue-600 text-white shadow-xs"
                      : "bg-white hover:bg-slate-100 text-slate-700 border border-slate-200"
                  }`}
                >
                  {p}
                </button>
              ) : (
                <span key={idx} className="px-1 text-slate-400 select-none">
                  •••
                </span>
              ),
            )}

            {/* Next Page */}
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages || isFetchingPegawai}
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-600 transition-colors cursor-pointer disabled:cursor-not-allowed"
              title="Halaman Berikutnya"
            >
              <ChevronRight className="size-4" strokeWidth={2} />
            </button>

            {/* Last Page */}
            <button
              type="button"
              onClick={() => setCurrentPage(totalPages)}
              disabled={currentPage === totalPages || isFetchingPegawai}
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-600 transition-colors cursor-pointer disabled:cursor-not-allowed"
              title="Halaman Terakhir"
            >
              <ChevronsRight className="size-4" strokeWidth={2} />
            </button>
          </div>

          {/* Jump Form */}
          <form
            onSubmit={handleJump}
            className="flex items-center gap-1.5 ml-2 border-l border-slate-200 pl-3"
          >
            <span className="text-slate-500">Ke:</span>
            <input
              type="number"
              min={1}
              max={totalPages}
              placeholder={currentPage.toString()}
              value={jumpPageInput}
              onChange={(e) => setJumpPageInput(e.target.value)}
              className="w-12 px-2 py-1 text-center bg-white border border-slate-200 rounded-lg text-slate-800 text-xs font-medium focus:border-blue-500 outline-none"
            />
            <button
              type="submit"
              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-700 font-semibold rounded-lg text-xs transition-colors cursor-pointer"
            >
              Buka
            </button>
          </form>
        </div>
      </div>
    );
  };

  // Formatting helpers
  const formatFullName = (p: SIKPegawai) => {
    const depan = p.gelar_depan ? `${p.gelar_depan} ` : "";
    const belakang = p.gelar_belakang ? `, ${p.gelar_belakang}` : "";
    return `${depan}${p.nama}${belakang}`;
  };

  const getInitials = (nama: string) => {
    if (!nama) return "PG";
    const parts = nama
      .replace(/,\s*.*$/, "")
      .trim()
      .split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  };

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
            src="/assets/kemenhub_hero.png"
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
            <Link
              href="/master"
              className="text-white/60 hover:text-white transition-colors"
            >
              Master Data
            </Link>
            <span className="text-white/40">/</span>
            <span className="text-white font-semibold">Master Pegawai</span>
          </nav>

          <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 pt-1 pb-1">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="flex flex-col gap-1.5 max-w-2xl"
            >
              <h1 className="text-[26px] sm:text-[28px] font-bold leading-tight text-white tracking-[-0.4px]">
                Master Data Pegawai
              </h1>
              <p className="text-[13.5px] font-normal leading-[21px] text-white/90">
                Direktori resmi data aparatur sipil negara di lingkungan
                Kementerian Perhubungan. Terhubung langsung dengan basis data
                kepegawaian untuk verifikasi jabatan, pangkat, dan unit kerja.
              </p>
            </motion.div>

            {/* Hero Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/master-pegawai/sync-history"
                className="h-9 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-[8px] bg-white/10 hover:bg-white/20 active:bg-white/25 border border-white/15 text-white text-[12px] font-semibold transition-all backdrop-blur-md cursor-pointer"
                title="Lihat riwayat sinkronisasi dan catatan perubahan data pegawai dari SIK"
              >
                <History className="size-3.5" strokeWidth={2} />
                <span>Riwayat Sync</span>
              </Link>

              <button
                type="button"
                onClick={() => setIsImportCoachModalOpen(true)}
                className="h-9 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-[8px] bg-amber-500/90 hover:bg-amber-500 active:bg-amber-600 border border-amber-400/40 text-white text-[12px] font-semibold transition-all shadow-2xs cursor-pointer"
                title="Impor daftar Coach / Mentor / Consultant secara massal melalui file Excel (.xlsx)"
              >
                <Upload className="size-3.5" strokeWidth={2} />
                <span>Impor Praktisi</span>
              </button>

              <button
                onClick={() => handleOpenIndividualSyncModal()}
                disabled={isSyncing || isSyncingIndividual}
                className="h-9 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-[8px] bg-emerald-500/90 hover:bg-emerald-500 active:bg-emerald-600 border border-emerald-400/40 text-white text-[12px] font-semibold transition-all shadow-2xs cursor-pointer disabled:opacity-50"
                title="Cari dan tambahkan pegawai langsung dari SIK Kemenhub berdasarkan Nama dan/atau NIP"
              >
                <UserPlus className="size-3.5" strokeWidth={2} />
                <span>Sync Pegawai</span>
              </button>

              <button
                onClick={() => handleOpenSyncModal()}
                disabled={isSyncing}
                className="h-9 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-[8px] bg-white/10 hover:bg-white/20 active:bg-white/25 border border-white/15 text-white text-[12px] font-semibold transition-all backdrop-blur-md cursor-pointer disabled:opacity-50"
                title="Sinkronkan data pegawai SIK berdasarkan unit kerja / kantor (Maksimal 5 kantor bersamaan)"
              >
                <RefreshCw
                  className={`size-3.5 ${isSyncing ? "animate-spin" : ""}`}
                  strokeWidth={2}
                />
                <span>
                  {isSyncing ? "Menyinkronkan..." : "Sinkronkan Kantor"}
                </span>
              </button>

              <button
                onClick={() => {
                  setCurrentPage(1);
                  loadInitialData();
                }}
                disabled={loading || isFetchingPegawai}
                className="h-9 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-[8px] bg-white text-[#0a2244] hover:bg-slate-100 font-semibold text-[12px] transition-all shadow-2xs cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`size-3.5 ${loading || isFetchingPegawai ? "animate-spin" : ""}`}
                  strokeWidth={2}
                />
                <span>Segarkan</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3. MAIN CONTENT CONTAINER (Seragam dengan DashboardPage) */}
      <main className="w-full mx-auto px-4 sm:px-8 lg:px-16 xl:px-24 -mt-10 relative z-20 pb-16 flex-1 flex flex-col gap-5">
        {/* Metric Statistics Floating Card (Minimalis & Seragam dengan Dashboard) */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="bg-gray-100 border border-[#e2e6eb] rounded-[14px] px-4 py-3.5 sm:px-6 sm:py-4 shadow-[0px_12px_24px_rgba(0,0,0,0.09)] w-full relative overflow-hidden transition-all"
        >
          {/* Background Pattern Image */}
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-[0.06] invert rounded-[14px] overflow-hidden pointer-events-none"
            style={{
              backgroundImage: 'url("/hero-background.svg")',
              backgroundSize: "cover",
              backgroundPosition: "center",
              backgroundRepeat: "no-repeat",
            }}
          />

          <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80">
            {/* Total Pegawai */}
            <div className="flex items-center gap-3 py-2 sm:py-1 sm:pr-5">
              <div className="size-9 rounded-[10px] bg-white/90 border border-[#e2e6eb] flex items-center justify-center text-[#0a2540] shrink-0 shadow-2xs">
                <Users className="size-4" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#64748b] uppercase tracking-[0.4px]">
                  Total Pegawai
                </div>
                <div className="text-[20px] font-extrabold text-[#0f172a] leading-tight tracking-[-0.4px]">
                  {stats.total.toLocaleString("id-ID")}
                </div>
              </div>
            </div>

            {/* PNS */}
            <div className="flex items-center gap-3 py-2 sm:py-1 sm:px-5">
              <div className="size-9 rounded-[10px] bg-white/90 border border-[#e2e6eb] flex items-center justify-center text-emerald-700 shrink-0 shadow-2xs">
                <CheckCircle2 className="size-4" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#64748b] uppercase tracking-[0.4px]">
                  PNS
                </div>
                <div className="text-[20px] font-extrabold text-[#0f172a] leading-tight tracking-[-0.4px]">
                  {stats.pnsCount.toLocaleString("id-ID")}
                </div>
              </div>
            </div>

            {/* PPPK / Kontrak */}
            <div className="flex items-center gap-3 py-2 sm:py-1 sm:px-5">
              <div className="size-9 rounded-[10px] bg-white/90 border border-[#e2e6eb] flex items-center justify-center text-indigo-700 shrink-0 shadow-2xs">
                <FileBadge2 className="size-4" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#64748b] uppercase tracking-[0.4px]">
                  PPPK / Kontrak
                </div>
                <div className="text-[20px] font-extrabold text-[#0f172a] leading-tight tracking-[-0.4px]">
                  {stats.pppkCount.toLocaleString("id-ID")}
                </div>
              </div>
            </div>

            {/* Unit Kerja */}
            <div className="flex items-center gap-3 py-2 sm:py-1 sm:pl-5">
              <div className="size-9 rounded-[10px] bg-white/90 border border-[#e2e6eb] flex items-center justify-center text-amber-700 shrink-0 shadow-2xs">
                <Building2 className="size-4" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#64748b] uppercase tracking-[0.4px]">
                  Unit Kerja
                </div>
                <div className="text-[20px] font-extrabold text-[#0f172a] leading-tight tracking-[-0.4px]">
                  {stats.unitsCount.toLocaleString("id-ID")}
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Filter & Search Toolbar (Simple & Minimalis) */}
        <div className="bg-white rounded-[14px] p-3.5 sm:p-4 border border-[#e2e6eb] shadow-xs">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <Search className="size-4" strokeWidth={2} />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari NIP, nama, jabatan, atau unit kerja..."
                className="w-full h-9 pl-9 pr-8 text-[13px] bg-slate-50/80 hover:bg-slate-100/70 focus:bg-white rounded-[10px] border border-[#e2e6eb] focus:border-[#0a2540]/40 focus:ring-2 focus:ring-[#0a2540]/10 outline-none transition-all placeholder:text-slate-400"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="size-3.5" strokeWidth={2} />
                </button>
              )}
            </div>

            {/* Filters & View Toggles */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Satuan Kerja (Kantor Induk) */}
              <SearchableSelect
                value={selectedSatker}
                onChange={(val) => {
                  setSelectedSatker(val);
                  setSelectedUnit("all");
                  setSelectedSubUnit("all");
                  setCurrentPage(1);
                }}
                options={satkerSelectOptions}
                allOptionLabel="Semua Satuan Kerja"
                searchPlaceholder="Cari Satuan Kerja / Kode..."
                triggerClassName="max-w-[210px] w-auto"
                title="Pilih Satuan Kerja / Kantor Induk (Bisa dicari)"
              />

              {/* Unit Kerja (Kantor / Balai) */}
              <div className="flex items-center gap-1.5">
                <SearchableSelect
                  value={selectedUnit}
                  onChange={(val) => {
                    setSelectedUnit(val);
                    setSelectedSubUnit("all");
                    setCurrentPage(1);
                  }}
                  options={unitSelectOptions}
                  allOptionLabel="Semua Unit Kerja"
                  searchPlaceholder="Cari Unit Kerja / Balai / Kode..."
                  triggerClassName="max-w-[220px] w-auto"
                  title="Pilih Unit Kerja / Kantor / Balai (Bisa dicari)"
                />
                {selectedUnit !== "all" && (
                  <button
                    type="button"
                    onClick={() => handleOpenSyncModal(selectedUnit)}
                    className="p-2 text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-xl border border-blue-200 transition-colors shrink-0 cursor-pointer"
                    title={`Sinkronkan SIK kantor ${selectedUnit}`}
                  >
                    <RefreshCw className="size-3.5" strokeWidth={2} />
                  </button>
                )}
              </div>

              {/* Sub Unit Kerja (di bawah Unit Kerja) */}
              <SearchableSelect
                value={selectedSubUnit}
                onChange={(val) => {
                  setSelectedSubUnit(val);
                  setCurrentPage(1);
                }}
                options={subUnitSelectOptions}
                allOptionLabel="Semua Sub Unit Kerja"
                searchPlaceholder="Cari Sub Unit Kerja / Kode..."
                triggerClassName="max-w-[230px] w-auto"
                title="Pilih Sub Unit Kerja (Bisa dicari)"
              />

              {/* Status Kepegawaian */}
              <SearchableSelect
                value={selectedStatus}
                onChange={(val) => {
                  setSelectedStatus(val);
                  setCurrentPage(1);
                }}
                options={statusSelectOptions}
                allOptionLabel="Semua Status"
                searchPlaceholder="Cari status..."
                triggerClassName="max-w-[170px] w-auto"
                dropdownClassName="w-48"
                title="Pilih Status Kepegawaian"
              />

              {/* View Switcher */}
              <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                    viewMode === "table"
                      ? "bg-white text-slate-900 shadow-xs font-semibold"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                  title="Tampilan Tabel"
                >
                  <List className="size-4" strokeWidth={2} />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                    viewMode === "grid"
                      ? "bg-white text-slate-900 shadow-xs font-semibold"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                  title="Tampilan Grid Kartu"
                >
                  <LayoutGrid className="size-4" strokeWidth={2} />
                </button>
              </div>
            </div>
          </div>

          {/* Active Filter Chips */}
          {(selectedStatus !== "all" ||
            selectedSatker !== "all" ||
            selectedUnit !== "all" ||
            selectedSubUnit !== "all" ||
            searchQuery) && (
            <div className="flex flex-wrap items-center gap-2 pt-3 mt-3 border-t border-slate-100 text-xs text-slate-600">
              <span className="font-semibold text-slate-500">
                Filter Aktif:
              </span>
              {searchQuery && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-medium border border-blue-200">
                  Pencarian: &quot;{searchQuery}&quot;
                  <button
                    onClick={() => setSearchQuery("")}
                    className="hover:text-blue-900 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              )}
              {selectedSatker !== "all" && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-medium border border-indigo-200">
                  Satker: {selectedSatker}
                  <button
                    onClick={() => setSelectedSatker("all")}
                    className="hover:text-indigo-900 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              )}
              {selectedUnit !== "all" && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 font-medium border border-purple-200">
                  Unit: {selectedUnit}
                  <button
                    onClick={() => setSelectedUnit("all")}
                    className="hover:text-purple-900 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              )}
              {selectedSubUnit !== "all" && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-50 text-cyan-700 font-medium border border-cyan-200">
                  Sub Unit: {selectedSubUnit}
                  <button
                    onClick={() => setSelectedSubUnit("all")}
                    className="hover:text-cyan-900 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              )}
              {selectedStatus !== "all" && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-medium border border-emerald-200">
                  Status: {selectedStatus}
                  <button
                    onClick={() => setSelectedStatus("all")}
                    className="hover:text-emerald-900 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              )}
              <button
                onClick={() => {
                  setSearchQuery("");
                  setSelectedStatus("all");
                  setSelectedSatker("all");
                  setSelectedUnit("all");
                  setSelectedSubUnit("all");
                }}
                className="text-blue-600 hover:text-blue-800 font-medium underline cursor-pointer ml-1"
              >
                Reset Semua Filter
              </button>
            </div>
          )}
        </div>

        {/* Content Section: Loading / Error / Empty / Table / Grid */}
        {loading ? (
          <div className="bg-white rounded-[14px] border border-[#e2e6eb] shadow-xs overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="h-4 w-48 bg-slate-200 rounded animate-pulse" />
              <div className="h-7 w-32 bg-slate-200 rounded-lg animate-pulse" />
            </div>
            <div className="divide-y divide-slate-100">
              {Array.from({ length: Math.min(pageSize, 8) }).map((_, idx) => (
                <div
                  key={idx}
                  className="px-6 py-4 flex items-center justify-between gap-4 animate-pulse"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="size-10 rounded-full bg-slate-200 shrink-0" />
                    <div className="flex flex-col gap-1.5 flex-1">
                      <div className="h-3.5 w-48 bg-slate-200 rounded" />
                      <div className="h-3 w-32 bg-slate-100 rounded" />
                    </div>
                  </div>
                  <div className="hidden md:block h-3.5 w-36 bg-slate-100 rounded" />
                  <div className="hidden lg:block h-3.5 w-44 bg-slate-100 rounded" />
                  <div className="h-7 w-24 bg-slate-200 rounded-lg" />
                </div>
              ))}
            </div>
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 rounded-[14px] p-8 text-center">
            <div className="inline-flex size-12 rounded-full bg-red-100 text-red-600 items-center justify-center mb-3">
              <AlertTriangle className="size-6" strokeWidth={2} />
            </div>
            <h3 className="text-base font-bold text-red-900 mb-1">
              Gagal Memuat Data
            </h3>
            <p className="text-sm text-red-700 mb-4 max-w-md mx-auto">
              {error}
            </p>
            <button
              onClick={() => {
                setCurrentPage(1);
                loadInitialData();
              }}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="bg-white rounded-[14px] border border-[#e2e6eb] p-12 text-center shadow-xs">
            <div className="inline-flex size-14 rounded-2xl bg-slate-100 text-slate-400 items-center justify-center mb-3">
              <Inbox className="size-7" strokeWidth={1.8} />
            </div>
            <h3 className="text-base font-bold text-slate-800">
              Tidak Ada Pegawai Ditemukan
            </h3>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Tidak ditemukan data pegawai yang cocok dengan kriteria pencarian
              atau filter yang dipilih.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => handleOpenIndividualSyncModal(searchQuery)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl transition-colors shadow-xs cursor-pointer"
              >
                <UserPlus className="size-4" strokeWidth={2} />
                <span>Cari &amp; Tambah dari SIK Kemenhub</span>
              </button>
              <button
                onClick={() => {
                  setSearchQuery("");
                  setSelectedStatus("all");
                  setSelectedSatker("all");
                  setSelectedUnit("all");
                  setSelectedSubUnit("all");
                  setCurrentPage(1);
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Reset Filter
              </button>
            </div>
          </div>
        ) : viewMode === "table" ? (
          /* TABLE VIEW */
          <div className="relative bg-white rounded-[14px] border border-[#e2e6eb] shadow-xs overflow-hidden">
            {isFetchingPegawai && (
              <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] flex items-center justify-center z-20 transition-all">
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900/90 text-white rounded-full text-xs font-semibold shadow-lg">
                  <div className="size-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Memuat data pegawai...</span>
                </div>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-[#e2e6eb] text-[11px] font-bold text-[#64748b] uppercase tracking-[0.5px]">
                    <th className="py-3 pl-5 pr-4">Pegawai</th>
                    <th className="py-3 px-4">NIP</th>
                    <th className="py-3 px-4">Pangkat / Gol.</th>
                    <th className="py-3 px-4">Jabatan</th>
                    <th className="py-3 px-4">Unit &amp; Sub Unit Kerja</th>
                    <th className="py-3 px-4">Status &amp; Peran</th>
                    <th className="py-3 pr-5 pl-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[13px]">
                  {filteredList.map((p) => (
                    <tr
                      key={p.nip}
                      onClick={() => handleOpenDetail(p)}
                      className="hover:bg-slate-50/70 transition-colors cursor-pointer group"
                    >
                      {/* Avatar & Nama */}
                      <td className="py-3 pl-5 pr-4">
                        <div className="flex items-center gap-3">
                          <div className="size-9 rounded-full bg-[#0a2540]/10 text-[#0a2540] border border-[#0a2540]/15 flex items-center justify-center font-bold text-[11px] shrink-0">
                            {getInitials(p.nama)}
                          </div>
                          <div>
                            <div className="font-semibold text-[#0f172a] group-hover:text-[#0a2540] transition-colors">
                              {formatFullName(p)}
                            </div>
                            <div className="text-[11.5px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                              <span>
                                {p.jenis_kelamin === "L"
                                  ? "Laki-laki"
                                  : p.jenis_kelamin === "P"
                                    ? "Perempuan"
                                    : "ASN"}
                              </span>
                              {p.pendidikan_terakhir && (
                                <>
                                  <span>•</span>
                                  <span>
                                    {p.pendidikan_terakhir}{" "}
                                    {p.jurusan ? `(${p.jurusan})` : ""}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* NIP */}
                      <td className="py-4 px-4 font-mono text-xs text-slate-600">
                        <span>{p.nip}</span>
                      </td>

                      {/* Pangkat & Golongan */}
                      <td className="py-4 px-4 text-xs">
                        <div className="font-medium text-slate-800">
                          {p.pangkat || "-"}
                        </div>
                        <div className="text-slate-400">
                          {p.golongan_ruang ? `Gol. ${p.golongan_ruang}` : "-"}
                        </div>
                      </td>

                      {/* Jabatan */}
                      <td className="py-4 px-4 text-xs">
                        <div
                          className="font-medium text-slate-800 max-w-[220px] truncate"
                          title={p.jabatan}
                        >
                          {p.jabatan || "-"}
                        </div>
                        <div className="text-slate-400 mt-0.5">
                          {p.jenis_jabatan || "Struktural / Fungsional"}
                        </div>
                      </td>

                      {/* Unit & Sub Unit Kerja */}
                      <td className="py-4 px-4 text-xs">
                        <div
                          className="font-medium text-slate-800 max-w-[220px] truncate"
                          title={p.unit_kerja}
                        >
                          {p.unit_kerja || "-"}
                        </div>
                        {p.sub_unit_kerja && (
                          <div
                            className="text-blue-600 max-w-[220px] truncate text-[11px] font-medium mt-0.5"
                            title={p.sub_unit_kerja}
                          >
                            ↳ {p.sub_unit_kerja}
                          </div>
                        )}
                        <div
                          className="text-slate-400 max-w-[220px] truncate text-[11px]"
                          title={p.satuan_kerja}
                        >
                          {p.satuan_kerja || "Kementerian Perhubungan"}
                        </div>
                      </td>

                      {/* Status & Peran */}
                      <td className="py-4 px-4">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              p.status_kepegawaian === "PNS"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : p.status_kepegawaian === "PPPK"
                                  ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                                  : "bg-slate-100 text-slate-700 border border-slate-200"
                            }`}
                          >
                            {p.status_kepegawaian || "PNS"}
                          </span>
                          {renderRoleBadge(p.system_role)}
                          {renderPractitionerBadges(p)}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-4 pr-6 pl-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={(e) =>
                              handleOpenSetPractitionerModal(p, e)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 active:bg-emerald-200 text-emerald-800 text-xs font-semibold border border-emerald-200/80 transition-colors cursor-pointer"
                            title="Set Pegawai sebagai Coach, Mentor, atau Consultant & Upload Sertifikat"
                          >
                            <Award className="size-3.5 text-emerald-700" />
                            <span className="hidden xl:inline">Praktisi</span>
                          </button>
                          {isUserSuperAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={(e) => handleOpenSetRoleModal(p, e)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 active:bg-purple-200 text-purple-800 text-xs font-semibold border border-purple-200/80 transition-colors cursor-pointer"
                                title="Atur Peran Sistem Pegawai (Admin Unit, Coach, Mentor, Konselor, Pegawai)"
                              >
                                <Crown className="size-3.5 text-purple-700" strokeWidth={2} />
                              </button>
                              <button
                                type="button"
                                onClick={(e) =>
                                  handleRequestResetPassword(p, e)
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 active:bg-amber-200 text-amber-800 text-xs font-semibold border border-amber-200/80 transition-colors cursor-pointer"
                                title="Reset Kata Sandi pegawai menjadi NIP untuk login"
                              >
                                <KeyRound className="size-3.5 text-amber-700" strokeWidth={2} />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenDetail(p);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <span>Detail</span>
                            <ChevronRight className="size-3.5" strokeWidth={2} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls for Table View */}
            {renderPaginationControls()}
          </div>
        ) : (
          /* GRID CARD VIEW */
          <div className="relative space-y-6">
            {isFetchingPegawai && (
              <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] flex items-center justify-center z-20 transition-all min-h-[300px] rounded-2xl">
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900/90 text-white rounded-full text-xs font-semibold shadow-lg">
                  <div className="size-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Memuat data pegawai...</span>
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredList.map((p) => (
                <div
                  key={p.nip}
                  onClick={() => handleOpenDetail(p)}
                  className="bg-white rounded-[14px] border border-[#e2e6eb] p-5 shadow-xs hover:shadow-md hover:border-[#0a2540]/30 transition-all cursor-pointer flex flex-col justify-between group"
                >
                  <div>
                    {/* Top card header */}
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3">
                        <div className="size-12 rounded-2xl bg-gradient-to-br from-blue-700 to-indigo-800 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-xs">
                          {getInitials(p.nama)}
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors text-sm line-clamp-1">
                            {formatFullName(p)}
                          </h4>
                          <div className="text-xs text-slate-500 mt-0.5">
                            <span className="font-mono">{p.nip}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0 ${
                            p.status_kepegawaian === "PNS"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-indigo-50 text-indigo-700 border border-indigo-200"
                          }`}
                        >
                          {p.status_kepegawaian || "PNS"}
                        </span>
                        {renderRoleBadge(p.system_role)}
                      </div>
                    </div>

                    {/* Body Info */}
                    <div className="space-y-2 text-xs text-slate-600 border-t border-slate-100 pt-3">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-slate-400 shrink-0">
                          Jabatan:
                        </span>
                        <span
                          className="font-medium text-slate-800 text-right line-clamp-1"
                          title={p.jabatan}
                        >
                          {p.jabatan || "-"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400">Pangkat/Gol:</span>
                        <span className="font-medium text-slate-800">
                          {p.pangkat
                            ? `${p.pangkat} (${p.golongan_ruang || "-"})`
                            : "-"}
                        </span>
                      </div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-slate-400 shrink-0">
                          Unit Kerja:
                        </span>
                        <span
                          className="font-medium text-slate-800 text-right line-clamp-1"
                          title={p.unit_kerja}
                        >
                          {p.unit_kerja || "-"}
                        </span>
                      </div>
                      {p.sub_unit_kerja && (
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-slate-400 shrink-0">
                            Sub Unit:
                          </span>
                          <span
                            className="font-medium text-blue-600 text-right line-clamp-1 text-[11px]"
                            title={p.sub_unit_kerja}
                          >
                            {p.sub_unit_kerja}
                          </span>
                        </div>
                      )}
                      {renderPractitionerBadges(p)}
                    </div>
                  </div>

                  {/* Footer card action */}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-1.5 text-xs flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={(e) => handleOpenSetPractitionerModal(p, e)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 active:bg-emerald-200 text-emerald-800 font-semibold border border-emerald-200/80 transition-colors cursor-pointer"
                        title="Set Pegawai sebagai Coach, Mentor, atau Consultant & Upload Sertifikat"
                      >
                        <Award className="size-3.5 text-emerald-700" />
                        <span>Praktisi</span>
                      </button>
                    </div>
                    {isUserSuperAdmin && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => handleOpenSetRoleModal(p, e)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 active:bg-purple-200 text-purple-800 font-semibold border border-purple-200/80 transition-colors cursor-pointer"
                          title="Atur Peran Sistem Pegawai"
                        >
                          <Crown className="size-3.5 text-purple-700" strokeWidth={2} />
                          <span>Role</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleRequestResetPassword(p, e)}
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 active:bg-amber-200 text-amber-800 font-semibold border border-amber-200/80 transition-colors cursor-pointer"
                          title="Reset Kata Sandi ke NIP"
                        >
                          <KeyRound className="size-3.5 text-amber-700" strokeWidth={2} />
                          <span>Reset PW</span>
                        </button>
                      </div>
                    )}
                    <span className="text-blue-600 font-semibold group-hover:text-blue-700 flex items-center gap-1">
                      <span>Detail</span>
                      <ArrowRight
                        className="size-3.5 transform group-hover:translate-x-1 transition-transform"
                        strokeWidth={2}
                      />
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination Controls for Grid View */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              {renderPaginationControls()}
            </div>
          </div>
        )}
      </main>

      {/* DETAIL MODAL PEGAWAI SIK */}
      {selectedPegawai && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setSelectedPegawai(null)}
        >
          <div
            className="bg-white rounded-[16px] shadow-2xl border border-[#e2e6eb] w-full max-w-2xl max-h-[88vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              className="px-5 py-5 text-white relative"
              style={{
                backgroundImage:
                  "linear-gradient(134.65deg, rgb(10, 34, 68) 0%, rgb(13, 44, 84) 45%, rgb(11, 58, 107) 100%)",
              }}
            >
              <button
                onClick={() => setSelectedPegawai(null)}
                className="absolute top-4 right-4 p-1.5 rounded-[8px] bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                title="Tutup"
              >
                <X className="size-4" strokeWidth={2} />
              </button>

              <div className="flex items-center gap-3.5 pr-10">
                <div className="size-12 rounded-[12px] bg-white/15 border border-white/20 text-white flex items-center justify-center font-bold text-base shrink-0">
                  {getInitials(selectedPegawai.nama)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                    <span className="text-[10.5px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-400/30">
                      {selectedPegawai.status_kepegawaian || "PNS"}
                    </span>
                    {selectedPegawai.eselon && (
                      <span className="text-[10.5px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-blue-400/20 text-blue-200 border border-blue-400/30">
                        Eselon {selectedPegawai.eselon}
                      </span>
                    )}
                    {renderRoleBadge(selectedPegawai.system_role)}
                  </div>
                  <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.3px] text-white truncate">
                    {formatFullName(selectedPegawai)}
                  </h3>
                  <div className="text-white/75 text-xs mt-0.5 font-mono">
                    NIP: {selectedPegawai.nip}
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-5 text-[13px]">
              {loadingDetail && (
                <div className="bg-blue-50 border border-blue-200 text-blue-700 px-3.5 py-2 rounded-[10px] text-xs flex items-center gap-2">
                  <div className="size-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                  <span>
                    Memverifikasi kelengkapan profil dengan SIK Kemenhub...
                  </span>
                </div>
              )}

              {/* SECTION: DATA JABATAN & KEPEGAWAIAN */}
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-[0.6px] text-[#64748b] mb-2.5 flex items-center gap-1.5">
                  <Briefcase className="size-3.5 text-[#0a2540]" strokeWidth={2} />
                  <span>Jabatan &amp; Kepegawaian</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3 bg-slate-50/70 p-4 rounded-[12px] border border-[#e2e6eb]">
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      Jabatan
                    </span>
                    <span className="font-semibold text-[#0f172a]">
                      {selectedPegawai.jabatan || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      Jenis Jabatan
                    </span>
                    <span className="font-semibold text-[#0f172a]">
                      {selectedPegawai.jenis_jabatan || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      Pangkat / Golongan Ruang
                    </span>
                    <span className="font-semibold text-[#0f172a]">
                      {selectedPegawai.pangkat || "-"} (
                      {selectedPegawai.golongan_ruang || "-"})
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      Masa Kerja
                    </span>
                    <span className="font-semibold text-[#0f172a]">
                      {selectedPegawai.masa_kerja_tahun ?? 0} Tahun{" "}
                      {selectedPegawai.masa_kerja_bulan ?? 0} Bulan
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      Unit Kerja
                    </span>
                    <span className="font-semibold text-[#0f172a]">
                      {selectedPegawai.unit_kerja || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      Sub Unit Kerja
                    </span>
                    <span className="font-semibold text-[#0f172a]">
                      {selectedPegawai.sub_unit_kerja || "-"}
                      {selectedPegawai.sub_unit_kerja_kode && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-mono bg-blue-50 text-blue-700 border border-blue-200/70">
                          {selectedPegawai.sub_unit_kerja_kode}
                        </span>
                      )}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      Satuan Kerja
                    </span>
                    <span className="font-semibold text-[#0f172a]">
                      {selectedPegawai.satuan_kerja || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      Lokasi Kerja
                    </span>
                    <span className="font-semibold text-[#0f172a]">
                      {selectedPegawai.lokasi_kerja || "-"}
                    </span>
                  </div>
                </div>
              </div>

              {/* SECTION: DATA PRIBADI & KONTAK */}
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-[0.6px] text-[#64748b] mb-2.5 flex items-center gap-1.5">
                  <User className="size-3.5 text-emerald-700" strokeWidth={2} />
                  <span>Informasi Pribadi &amp; Kontak</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3 bg-slate-50/70 p-4 rounded-[12px] border border-[#e2e6eb]">
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      Tempat, Tanggal Lahir
                    </span>
                    <span className="font-semibold text-[#0f172a]">
                      {selectedPegawai.tempat_lahir || "-"},{" "}
                      {selectedPegawai.tanggal_lahir || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      Jenis Kelamin / Agama
                    </span>
                    <span className="font-semibold text-[#0f172a]">
                      {selectedPegawai.jenis_kelamin === "L"
                        ? "Laki-laki"
                        : selectedPegawai.jenis_kelamin === "P"
                          ? "Perempuan"
                          : "-"}{" "}
                      / {selectedPegawai.agama || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      Email Dinas Kemenhub
                    </span>
                    <span className="font-semibold text-[#0f172a] font-mono text-xs break-all">
                      {selectedPegawai.email_dinas || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      Email Pribadi
                    </span>
                    <span className="font-semibold text-[#0f172a] font-mono text-xs break-all">
                      {selectedPegawai.email_pribadi || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      No. Handphone / WhatsApp
                    </span>
                    <span className="font-semibold text-[#0f172a] font-mono text-xs">
                      {selectedPegawai.no_hp || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      Status Perkawinan
                    </span>
                    <span className="font-semibold text-[#0f172a]">
                      {selectedPegawai.status_perkawinan || "-"}
                    </span>
                  </div>
                </div>
              </div>

              {/* SECTION: PENDIDIKAN & ATASAN */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Pendidikan */}
                <div>
                  <h4 className="text-[11px] font-bold uppercase tracking-[0.6px] text-[#64748b] mb-2.5 flex items-center gap-1.5">
                    <GraduationCap
                      className="size-3.5 text-purple-700"
                      strokeWidth={2}
                    />
                    <span>Pendidikan Terakhir</span>
                  </h4>
                  <div className="bg-slate-50/70 p-4 rounded-[12px] border border-[#e2e6eb] space-y-2.5">
                    <div>
                      <span className="text-[11px] text-slate-400 block">
                        Jenjang &amp; Jurusan
                      </span>
                      <span className="font-semibold text-[#0f172a]">
                        {selectedPegawai.pendidikan_terakhir || "-"}{" "}
                        {selectedPegawai.jurusan
                          ? `• ${selectedPegawai.jurusan}`
                          : ""}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 block">
                        Perguruan Tinggi / Sekolah
                      </span>
                      <span className="font-semibold text-[#0f172a]">
                        {selectedPegawai.nama_sekolah || "-"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 block">
                        Tahun Kelulusan
                      </span>
                      <span className="font-semibold text-[#0f172a]">
                        {selectedPegawai.tahun_lulus || "-"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Atasan Langsung */}
                <div>
                  <h4 className="text-[11px] font-bold uppercase tracking-[0.6px] text-[#64748b] mb-2.5 flex items-center gap-1.5">
                    <Users className="size-3.5 text-amber-700" strokeWidth={2} />
                    <span>Atasan Langsung</span>
                  </h4>
                  <div className="bg-slate-50/70 p-4 rounded-[12px] border border-[#e2e6eb] space-y-2.5">
                    <div>
                      <span className="text-[11px] text-slate-400 block">
                        Nama Atasan
                      </span>
                      <span className="font-semibold text-[#0f172a]">
                        {selectedPegawai.atasan_langsung_nama || "-"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 block">
                        NIP Atasan
                      </span>
                      <span className="font-semibold text-[#0f172a] font-mono text-xs">
                        {selectedPegawai.atasan_langsung_nip || "-"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 block">
                        Jabatan Atasan
                      </span>
                      <span className="font-semibold text-[#0f172a]">
                        {selectedPegawai.atasan_langsung_jabatan || "-"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3.5 bg-slate-50/80 border-t border-[#e2e6eb] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="text-[11.5px] text-slate-500">
                Terverifikasi SIK BPSDM Kemenhub
              </div>
              <div className="flex items-center gap-1.5 flex-wrap justify-end">
                <button
                  type="button"
                  onClick={() =>
                    handleOpenSetPractitionerModal(selectedPegawai)
                  }
                  className="h-8.5 px-3 inline-flex items-center gap-1.5 rounded-[8px] bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold transition-colors cursor-pointer"
                  title="Set Pegawai sebagai Coach, Mentor, atau Consultant & Upload Sertifikat"
                >
                  <Award className="size-3.5" strokeWidth={2} />
                  <span>Praktisi</span>
                </button>
                {isUserSuperAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleOpenSetRoleModal(selectedPegawai)}
                      className="h-8.5 px-3 inline-flex items-center gap-1.5 rounded-[8px] bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 text-xs font-semibold transition-colors cursor-pointer"
                      title="Atur Peran Sistem Pegawai (Admin Unit, Coach, Mentor, Konselor, Pegawai)"
                    >
                      <Crown className="size-3.5" strokeWidth={2} />
                      <span>Atur Role</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleRequestResetPassword(selectedPegawai)
                      }
                      className="h-8.5 px-3 inline-flex items-center gap-1.5 rounded-[8px] bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold transition-colors cursor-pointer"
                      title="Reset kata sandi pegawai ini menjadi NIP"
                    >
                      <KeyRound className="size-3.5" strokeWidth={2} />
                      <span>Reset PW</span>
                    </button>
                  </>
                )}
                <button
                  onClick={() => setSelectedPegawai(null)}
                  className="h-8.5 px-3.5 rounded-[8px] bg-[#0a2244] hover:bg-[#13396b] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RESET PASSWORD CONFIRMATION & SUCCESS MODAL */}
      {pegawaiToReset && isUserSuperAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => {
            if (!isResettingPassword) {
              setPegawaiToReset(null);
              setResetSuccessResult(null);
            }
          }}
        >
          <div
            className="bg-white rounded-[16px] shadow-2xl border border-[#e2e6eb] w-full max-w-lg overflow-hidden flex flex-col animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              className="px-5 py-4 text-white flex items-center justify-between gap-3"
              style={{
                backgroundImage:
                  "linear-gradient(134.65deg, rgb(10, 34, 68) 0%, rgb(13, 44, 84) 45%, rgb(11, 58, 107) 100%)",
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="size-9 rounded-[10px] bg-white/15 border border-white/20 flex items-center justify-center text-amber-300 shrink-0">
                  <KeyRound className="size-4.5" strokeWidth={2} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-bold text-white leading-tight tracking-[-0.2px]">
                    {resetSuccessResult
                      ? "Kata Sandi Berhasil Direset"
                      : "Reset Kata Sandi Pegawai"}
                  </h3>
                  <p className="text-[11.5px] text-white/75 mt-0.5 truncate">
                    {resetSuccessResult
                      ? "Kredensial login aktif untuk sistem CMC"
                      : "Atur ulang kata sandi default menggunakan NIP"}
                  </p>
                </div>
              </div>
              {!isResettingPassword && (
                <button
                  onClick={() => {
                    setPegawaiToReset(null);
                    setResetSuccessResult(null);
                  }}
                  className="p-1.5 rounded-[8px] bg-white/10 hover:bg-white/20 text-white/85 hover:text-white transition-colors cursor-pointer shrink-0"
                  title="Tutup"
                >
                  <X className="size-4" strokeWidth={2} />
                </button>
              )}
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 text-[13px]">
              {!resetSuccessResult ? (
                <>
                  {/* Pegawai Info Card */}
                  <div className="bg-slate-50/80 border border-[#e2e6eb] rounded-[12px] p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11.5px] text-slate-500 pb-1.5 border-b border-slate-200/70">
                      <span>Profil Pegawai SIK</span>
                      <span className="font-mono text-slate-700 font-semibold">
                        {pegawaiToReset.nip}
                      </span>
                    </div>
                    <div>
                      <div className="font-bold text-[#0f172a] text-sm">
                        {formatFullName(pegawaiToReset)}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        {pegawaiToReset.jabatan || "-"}
                      </div>
                      <div className="text-[11.5px] text-slate-500">
                        {pegawaiToReset.unit_kerja || "-"}
                      </div>
                    </div>
                  </div>

                  {/* Warning / Informational Box */}
                  <div className="bg-amber-50/80 border border-amber-200 rounded-[12px] p-3.5 text-amber-900 text-xs space-y-2">
                    <div className="flex items-center gap-1.5 font-bold text-amber-800">
                      <Info className="size-4 text-amber-600 shrink-0" strokeWidth={2} />
                      <span>Konfirmasi Kata Sandi Default</span>
                    </div>
                    <p className="leading-relaxed text-amber-900/90">
                      Kata sandi pegawai ini akan diatur ulang menjadi NIP:
                    </p>
                    <div className="bg-white border border-amber-200 rounded-[8px] py-2 px-3 font-mono text-center font-bold text-amber-950 text-sm select-all">
                      {pegawaiToReset.nip}
                    </div>
                    <p className="text-[11px] text-amber-700 leading-normal">
                      Pegawai dapat langsung login menggunakan NIP sebagai
                      username dan password.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  {/* Success View */}
                  <div className="text-center py-1">
                    <div className="size-12 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center mb-2.5">
                      <Check className="size-6" strokeWidth={2.5} />
                    </div>
                    <h4 className="text-sm font-bold text-[#0f172a]">
                      Kata Sandi Berhasil Diatur
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5 max-w-sm mx-auto">
                      Akun pegawai telah aktif. Gunakan kredensial berikut untuk
                      login.
                    </p>
                  </div>

                  {/* Credential Box */}
                  <div className="bg-slate-50/80 border border-[#e2e6eb] rounded-[12px] p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">Nama Pegawai</span>
                      <span className="font-semibold text-[#0f172a] text-right">
                        {resetSuccessResult.nama}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200/70">
                      <span className="text-slate-500">NIP (Username)</span>
                      <span className="font-mono font-bold text-[#0a2540]">
                        {resetSuccessResult.nip}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200/70">
                      <span className="text-slate-500">Kata Sandi Baru</span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-emerald-700">
                          {resetSuccessResult.password_default}
                        </span>
                        <button
                          onClick={() =>
                            handleCopyText(
                              resetSuccessResult.password_default,
                              "Kata Sandi",
                            )
                          }
                          className="p-1 hover:bg-slate-200 rounded text-slate-500 cursor-pointer"
                          title="Salin Kata Sandi"
                        >
                          <Copy className="size-3.5" strokeWidth={2} />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200/70">
                      <span className="text-slate-500">Peran Akses</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200 uppercase">
                        {resetSuccessResult.role || "pegawai"}
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50/80 px-5 py-3.5 border-t border-[#e2e6eb] flex items-center justify-end gap-2">
              {!resetSuccessResult ? (
                <>
                  <button
                    type="button"
                    onClick={() => setPegawaiToReset(null)}
                    disabled={isResettingPassword}
                    className="h-8.5 px-3.5 rounded-[8px] border border-[#e2e6eb] bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmResetPassword}
                    disabled={isResettingPassword}
                    className="inline-flex items-center gap-1.5 h-8.5 px-4 rounded-[8px] bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
                  >
                    {isResettingPassword ? (
                      <>
                        <div className="size-3.5 border-2 border-slate-900 border-t-transparent rounded-full animate-spin" />
                        <span>Mereset...</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="size-3.5" strokeWidth={2} />
                        <span>Reset Kata Sandi</span>
                      </>
                    )}
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-1.5 h-8.5 px-3.5 rounded-[8px] bg-white border border-[#e2e6eb] hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <LogIn className="size-3.5" strokeWidth={2} />
                    <span>Ke Login</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setPegawaiToReset(null);
                      setResetSuccessResult(null);
                    }}
                    className="h-8.5 px-4 rounded-[8px] bg-[#0a2244] hover:bg-[#13396b] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Selesai
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SET ROLE MODAL (ATUR PERAN PEGAWAI & KUOTA ADMIN UNIT KERJA) */}
      {pegawaiToSetRole && isUserSuperAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => {
            if (!isSavingRole) setPegawaiToSetRole(null);
          }}
        >
          <div
            className="bg-white rounded-[16px] shadow-2xl border border-[#e2e6eb] w-full max-w-xl overflow-hidden flex flex-col max-h-[88vh] animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              className="px-5 py-4 text-white flex items-center justify-between gap-3"
              style={{
                backgroundImage:
                  "linear-gradient(134.65deg, rgb(10, 34, 68) 0%, rgb(13, 44, 84) 45%, rgb(11, 58, 107) 100%)",
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="size-9 rounded-[10px] bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                  <Crown className="size-4.5 text-amber-300" strokeWidth={2} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-bold tracking-[-0.2px] leading-tight text-white">
                    Atur Peran Sistem Pegawai
                  </h3>
                  <p className="text-[11.5px] text-white/75 mt-0.5 truncate">
                    Tentukan hak akses pegawai dalam platform CMC BPSDM Perhubungan.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!isSavingRole) setPegawaiToSetRole(null);
                }}
                disabled={isSavingRole}
                className="p-1.5 rounded-[8px] bg-white/10 hover:bg-white/20 text-white/85 hover:text-white transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                title="Tutup"
              >
                <X className="size-4" strokeWidth={2} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 overflow-y-auto">
              {/* Pegawai Info Card */}
              <div className="bg-slate-50/80 border border-[#e2e6eb] rounded-[12px] p-3.5 flex items-center gap-3">
                <div className="size-10 rounded-full bg-[#0a2540]/10 text-[#0a2540] border border-[#0a2540]/15 flex items-center justify-center font-bold text-xs shrink-0">
                  {getInitials(pegawaiToSetRole.nama)}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-bold text-[#0f172a] text-sm truncate">
                    {formatFullName(pegawaiToSetRole)}
                  </h4>
                  <div className="text-[11.5px] text-slate-500 font-mono">
                    NIP: {pegawaiToSetRole.nip}
                  </div>
                  <div
                    className="text-[11.5px] text-slate-600 mt-0.5 truncate flex items-center gap-1"
                    title={pegawaiToSetRole.unit_kerja}
                  >
                    <Building2 className="size-3.5 text-slate-400 shrink-0" strokeWidth={2} />
                    <span className="truncate">{pegawaiToSetRole.unit_kerja || "-"}</span>
                  </div>
                </div>
              </div>

              {/* Admin Unit Quota Guideline Banner */}
              <div className="bg-amber-50/70 border border-amber-200 rounded-[12px] p-3.5 text-xs">
                <div className="flex items-start gap-2.5">
                  <div className="size-8 rounded-[8px] bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <Scale className="size-4" strokeWidth={2} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
                      <span className="font-bold text-amber-950 uppercase tracking-[0.4px] text-[10.5px]">
                        Pedoman Kuota Admin Unit
                      </span>
                      {roleInfoLoading ? (
                        <span className="text-slate-400 text-[11px] animate-pulse">
                          Menghitung...
                        </span>
                      ) : roleInfo ? (
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[10.5px] ${
                            roleInfo.unit_admins_count >= 2
                              ? "bg-amber-200/80 text-amber-900 border border-amber-300"
                              : "bg-emerald-100 text-emerald-800 border border-emerald-200"
                          }`}
                        >
                          {roleInfo.unit_admins_count} /{" "}
                          {roleInfo.target_admin_quota || 2} Admin Aktif
                        </span>
                      ) : null}
                    </div>
                    <p className="text-amber-900/90 leading-relaxed text-[11.5px]">
                      Disarankan <strong>1–2 Admin Unit</strong> per Unit Kerja
                      untuk mengelola penugasan praktisi dan pemantauan sesi.
                    </p>
                    {roleInfo &&
                      roleInfo.unit_admins_count >= 2 &&
                      targetRole === "admin" &&
                      roleInfo.role !== "admin" && (
                        <div className="mt-2 p-2 bg-amber-100/80 border border-amber-300/80 rounded-[8px] text-amber-950 font-medium text-[11px] flex items-center gap-1.5">
                          <AlertTriangle className="size-3.5 text-amber-700 shrink-0" strokeWidth={2} />
                          <span>
                            Unit kerja ini sudah memiliki{" "}
                            {roleInfo.unit_admins_count} admin aktif. Anda tetap
                            dapat menambahkan jika diperlukan.
                          </span>
                        </div>
                      )}
                  </div>
                </div>
              </div>

              {/* Role Selection Options */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[0.5px] text-[#64748b] mb-2">
                  Pilih Peran Sistem Pegawai
                </label>
                <div className="space-y-2">
                  {/* SUPER ADMIN */}
                  <label
                    className={`flex items-start gap-3 p-3 rounded-[12px] border transition-all cursor-pointer ${
                      targetRole === "super_admin"
                        ? "border-red-500 bg-red-50/40 ring-1 ring-red-500/30"
                        : "border-[#e2e6eb] hover:border-slate-300 bg-white"
                    }`}
                  >
                    <input
                      type="radio"
                      name="systemRoleOption"
                      value="super_admin"
                      checked={targetRole === "super_admin"}
                      onChange={(e) => setTargetRole(e.target.value)}
                      className="mt-1 text-red-600 focus:ring-red-500"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <ShieldCheck className="size-4 text-red-600 shrink-0" strokeWidth={2} />
                        <span className="font-bold text-[#0f172a] text-[13px]">
                          Super Admin
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200">
                          BPSDM Pusat
                        </span>
                      </div>
                      <p className="text-slate-500 text-[11.5px] mt-0.5 leading-relaxed">
                        Akses penuh ke seluruh modul, konfigurasi sistem, dan
                        manajemen data lintas instansi se-Kemenhub.
                      </p>
                    </div>
                  </label>

                  {/* ADMIN UNIT KERJA */}
                  <label
                    className={`flex items-start gap-3 p-3 rounded-[12px] border transition-all cursor-pointer ${
                      targetRole === "admin"
                        ? "border-purple-500 bg-purple-50/40 ring-1 ring-purple-500/30"
                        : "border-[#e2e6eb] hover:border-slate-300 bg-white"
                    }`}
                  >
                    <input
                      type="radio"
                      name="systemRoleOption"
                      value="admin"
                      checked={targetRole === "admin"}
                      onChange={(e) => setTargetRole(e.target.value)}
                      className="mt-1 text-purple-600 focus:ring-purple-500"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Crown className="size-4 text-purple-600 shrink-0" strokeWidth={2} />
                        <span className="font-bold text-[#0f172a] text-[13px]">
                          Admin Unit Kerja
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                          Disarankan 1–2 per Unit
                        </span>
                      </div>
                      <p className="text-slate-500 text-[11.5px] mt-0.5 leading-relaxed">
                        Mengelola data kepegawaian, verifikasi sesi, dan
                        memantau kegiatan CMC di unit kerja terkait.
                      </p>
                    </div>
                  </label>

                  {/* PEGAWAI */}
                  <label
                    className={`flex items-start gap-3 p-3 rounded-[12px] border transition-all cursor-pointer ${
                      targetRole === "pegawai" || targetRole === "client"
                        ? "border-[#0a2540] bg-slate-50 ring-1 ring-[#0a2540]/20"
                        : "border-[#e2e6eb] hover:border-slate-300 bg-white"
                    }`}
                  >
                    <input
                      type="radio"
                      name="systemRoleOption"
                      value="pegawai"
                      checked={
                        targetRole === "pegawai" || targetRole === "client"
                      }
                      onChange={(e) => setTargetRole(e.target.value)}
                      className="mt-1 text-[#0a2540] focus:ring-[#0a2540]"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <User className="size-4 text-slate-600 shrink-0" strokeWidth={2} />
                        <span className="font-bold text-[#0f172a] text-[13px]">
                          Pegawai
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                          Standar
                        </span>
                      </div>
                      <p className="text-slate-500 text-[11.5px] mt-0.5 leading-relaxed">
                        Peran dasar seluruh ASN Kemenhub untuk mengikuti maupun
                        mendampingi sesi pembelajaran.
                      </p>
                    </div>
                  </label>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50/80 px-5 py-3.5 border-t border-[#e2e6eb] flex items-center justify-between gap-3">
              <div className="text-[11.5px] text-slate-500">
                Password default:{" "}
                <span className="font-mono font-semibold text-slate-700">
                  NIP Pegawai
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPegawaiToSetRole(null)}
                  disabled={isSavingRole}
                  className="h-8.5 px-3.5 rounded-[8px] border border-[#e2e6eb] bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSaveRole}
                  disabled={isSavingRole}
                  className="inline-flex items-center gap-1.5 h-8.5 px-4 rounded-[8px] bg-[#0a2244] hover:bg-[#13396b] text-white text-xs font-semibold transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
                >
                  {isSavingRole ? (
                    <>
                      <div className="size-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Simpan Peran</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* UNIFIED SIK SYNC MODAL (PER PEGAWAI BY NAMA/NIP & MULTI-UNIT PER KANTOR) */}
      {isSyncModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-200"
          onClick={() => {
            if (!isSyncing && !isSyncingIndividual && !isLookingUpSik) {
              setIsSyncModalOpen(false);
            }
          }}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full border border-slate-200/80 overflow-hidden flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#0a2540] to-[#1e3a5f] p-6 text-white relative">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="size-11 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-amber-400 shadow-inner">
                    {syncModalTab === "pegawai" ? (
                      <svg
                        className="size-6"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"
                        />
                      </svg>
                    ) : (
                      <svg
                        className="size-6"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                        />
                      </svg>
                    )}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white tracking-tight">
                      {syncModalTab === "pegawai"
                        ? "Sync Pegawai SIK (Nama & NIP)"
                        : "Sinkronisasi Kantor / Unit Kerja SIK"}
                    </h2>
                    <p className="text-xs text-slate-300 mt-0.5">
                      {syncModalTab === "pegawai"
                        ? "Cari pegawai langsung dari Master SIK Kemenhub berdasarkan Nama dan/atau NIP untuk ditambahkan ke aplikasi"
                        : "Pilih 1 hingga maksimal 5 kantor untuk disinkronkan bersamaan dari Master SIK Kemenhub"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSyncModalOpen(false)}
                  disabled={isSyncing || isSyncingIndividual || isLookingUpSik}
                  className="size-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
                  title="Tutup"
                >
                  <svg
                    className="size-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>

              {/* Mode Switcher Tabs */}
              <div className="mt-4 flex items-center gap-2 p-1 rounded-xl bg-slate-950/30 border border-white/10">
                <button
                  type="button"
                  onClick={() => setSyncModalTab("pegawai")}
                  disabled={isSyncing || isSyncingIndividual}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    syncModalTab === "pegawai"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-200 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <svg
                    className="size-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                    />
                  </svg>
                  <span>Per Pegawai (Nama / NIP)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSyncModalTab("kantor")}
                  disabled={isSyncing || isSyncingIndividual}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    syncModalTab === "kantor"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-200 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <svg
                    className="size-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                    />
                  </svg>
                  <span>Per Kantor (Maks. 5)</span>
                </button>
              </div>

              {/* Status & Counter Pill for Kantor Mode */}
              {syncModalTab === "kantor" && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-300">Status Pilihan:</span>
                    <span
                      className={`px-3 py-1 rounded-full font-semibold ${
                        selectedUnitsToSync.length === 0
                          ? "bg-slate-800/80 text-slate-300"
                          : selectedUnitsToSync.length === 5
                            ? "bg-amber-500/20 text-amber-300 border border-amber-400/40"
                            : "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
                      }`}
                    >
                      Terpilih: {selectedUnitsToSync.length} / 5 Kantor
                    </span>
                  </div>
                  {selectedUnitsToSync.length === 5 && (
                    <span className="text-amber-300 font-medium text-[11px] flex items-center gap-1">
                      <svg
                        className="size-3.5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                      Batas maksimal 5 kantor tercapai
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* MODAL BODY: TAB 1 - SYNC PER PEGAWAI (NAMA / NIP) */}
            {syncModalTab === "pegawai" ? (
              <>
                <div className="p-6 overflow-y-auto space-y-5 flex-1">
                  {/* Search Form */}
                  <form
                    onSubmit={handleLookupSikPegawai}
                    className="space-y-4 bg-slate-50/80 p-4 rounded-2xl border border-slate-200/80"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label
                          htmlFor="sik-lookup-nip"
                          className="block text-xs font-semibold text-slate-700 mb-1.5"
                        >
                          NIP Pegawai{" "}
                          <span className="text-slate-400 font-normal">
                            (18 digit, lintas Kemenhub)
                          </span>
                        </label>
                        <input
                          id="sik-lookup-nip"
                          type="text"
                          value={lookupNipInput}
                          onChange={(e) => setLookupNipInput(e.target.value)}
                          placeholder="Contoh: 197311041997032001"
                          className="w-full px-3.5 py-2.5 text-xs font-mono bg-white rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all placeholder:font-sans placeholder:text-slate-400"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="sik-lookup-nama"
                          className="block text-xs font-semibold text-slate-700 mb-1.5"
                        >
                          Nama Pegawai{" "}
                          <span className="text-slate-400 font-normal">
                            (opsional jika NIP diisi)
                          </span>
                        </label>
                        <input
                          id="sik-lookup-nama"
                          type="text"
                          value={lookupNamaInput}
                          onChange={(e) => setLookupNamaInput(e.target.value)}
                          placeholder="Contoh: Budi Santoso"
                          className="w-full px-3.5 py-2.5 text-xs bg-white rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all placeholder:text-slate-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Kantor / Unit Kerja{" "}
                        <span className="text-slate-400 font-normal">
                          (opsional — membantu pencarian berdasarkan Nama di
                          luar BPSDM)
                        </span>
                      </label>
                      <SearchableSelect
                        value={lookupUnitKerja}
                        onChange={(val) => setLookupUnitKerja(val)}
                        options={allUnitSelectOptions}
                        allOptionLabel="Otomatis (Semua Kemenhub by NIP / 5 Kantor Utama BPSDM by Nama)"
                        searchPlaceholder="Cari nama kantor atau kode unit kerja..."
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <p className="text-[11px] text-slate-500 leading-relaxed max-w-md">
                        Tip: Isi <strong>NIP 18 digit</strong> untuk pencarian
                        instan lintas seluruh Kemenhub, atau isi{" "}
                        <strong>Nama</strong> untuk mencari dan memilih kandidat
                        dari SIK sebelum ditambahkan.
                      </p>
                      <button
                        type="submit"
                        disabled={
                          isLookingUpSik ||
                          isSyncingIndividual ||
                          (!lookupNipInput.trim() && !lookupNamaInput.trim())
                        }
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-50"
                      >
                        {isLookingUpSik ? (
                          <>
                            <div className="size-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            <span>Mencari di SIK...</span>
                          </>
                        ) : (
                          <>
                            <svg
                              className="size-4"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                              />
                            </svg>
                            <span>Cari di SIK Kemenhub</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>

                  {/* Error Alert */}
                  {lookupError && (
                    <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2.5">
                      <svg
                        className="size-4 text-red-500 shrink-0 mt-0.5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                      <span>{lookupError}</span>
                    </div>
                  )}

                  {/* Lookup Results List */}
                  {lookupResult && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-xs font-bold text-slate-800">
                            Hasil Pencarian SIK ({lookupResult.total} Pegawai)
                          </h3>
                          <p className="text-[11px] text-slate-500">
                            {lookupResult.searched_scope}
                          </p>
                        </div>

                        {lookupResult.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                selectedLookupNips.length ===
                                Math.min(lookupResult.items.length, 20)
                              ) {
                                setSelectedLookupNips([]);
                              } else {
                                setSelectedLookupNips(
                                  lookupResult.items
                                    .slice(0, 20)
                                    .map((i) => i.pegawai.nip),
                                );
                              }
                            }}
                            className="text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                          >
                            {selectedLookupNips.length ===
                            Math.min(lookupResult.items.length, 20)
                              ? "Batal Pilih Semua"
                              : `Pilih Semua (${Math.min(lookupResult.items.length, 20)})`}
                          </button>
                        )}
                      </div>

                      {lookupResult.hint && (
                        <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 text-[11px] text-amber-900">
                          {lookupResult.hint}
                        </div>
                      )}

                      {lookupResult.items.length === 0 ? (
                        <div className="p-8 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                          Tidak ditemukan kandidat pegawai di SIK Kemenhub untuk
                          kriteria tersebut.
                        </div>
                      ) : (
                        <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100 max-h-72 overflow-y-auto">
                          {lookupResult.items.map((item) => {
                            const p = item.pegawai;
                            const isChecked = selectedLookupNips.includes(
                              p.nip,
                            );
                            const isThisRowSyncing =
                              isSyncingIndividual && syncingSingleNip === p.nip;

                            return (
                              <div
                                key={p.nip}
                                onClick={() => handleToggleLookupNip(p.nip)}
                                className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors cursor-pointer ${
                                  isChecked
                                    ? "bg-emerald-50/60 hover:bg-emerald-50"
                                    : "bg-white hover:bg-slate-50"
                                }`}
                              >
                                <div className="flex items-start gap-3 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => {}}
                                    className="mt-1 size-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 cursor-pointer shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-bold text-slate-900 text-xs">
                                        {formatFullName(p)}
                                      </span>
                                      {item.already_exists ? (
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                          Sudah di Aplikasi
                                        </span>
                                      ) : (
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                          Baru • Belum di Aplikasi
                                        </span>
                                      )}
                                      {p.status_kepegawaian && (
                                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700">
                                          {p.status_kepegawaian}
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[11px] font-mono text-slate-600 mt-0.5">
                                      NIP: {p.nip}
                                    </div>
                                    <div className="text-[11px] text-slate-600 mt-0.5 truncate">
                                      {p.jabatan || "-"}
                                      {p.pangkat
                                        ? ` • ${p.pangkat}${p.golongan_ruang ? ` (${p.golongan_ruang})` : ""}`
                                        : ""}
                                    </div>
                                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                      {p.unit_kerja || "-"}
                                      {p.satuan_kerja
                                        ? ` • ${p.satuan_kerja}`
                                        : ""}
                                    </div>
                                    {lookupNamaInput.trim() &&
                                      !item.name_matched && (
                                        <div className="text-[10px] text-amber-700 font-medium mt-1">
                                          Catatan: Nama di SIK berbeda dengan
                                          kata kunci &ldquo;{lookupNamaInput}
                                          &rdquo;. Pastikan NIP sudah sesuai.
                                        </div>
                                      )}
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  disabled={isSyncingIndividual}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSyncIndividualPegawai([p.nip]);
                                  }}
                                  className={`shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
                                    item.already_exists
                                      ? "bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200"
                                      : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                                  }`}
                                >
                                  {isThisRowSyncing ? (
                                    <>
                                      <div className="size-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                                      <span>Proses...</span>
                                    </>
                                  ) : item.already_exists ? (
                                    <span>Perbarui</span>
                                  ) : (
                                    <span>+ Tambahkan</span>
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Individual Sync Success Result */}
                  {individualSyncResult && (
                    <div className="p-4 bg-emerald-50/80 border border-emerald-200 rounded-2xl space-y-3 animate-in fade-in duration-200">
                      <div className="flex items-center justify-between pb-2 border-b border-emerald-200/70">
                        <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs">
                          <svg
                            className="size-4 text-emerald-600"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="2"
                              d="M5 13l4 4L19 7"
                            />
                          </svg>
                          <span>Sinkronisasi Pegawai Berhasil</span>
                        </div>
                        <span className="text-[11px] text-emerald-700 font-mono">
                          {new Date(
                            individualSyncResult.synced_at,
                          ).toLocaleTimeString("id-ID")}
                        </span>
                      </div>

                      <p className="text-xs text-emerald-800 font-medium">
                        {individualSyncResult.message}
                      </p>

                      {individualSyncResult.synced &&
                        individualSyncResult.synced.length > 0 && (
                          <div className="space-y-1.5">
                            {individualSyncResult.synced.map((s) => (
                              <div
                                key={s.pegawai.nip}
                                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/90 border border-emerald-200/70 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-900 truncate">
                                    {formatFullName(s.pegawai)}
                                  </div>
                                  <div className="text-[11px] text-slate-500 font-mono truncate">
                                    {s.pegawai.nip} •{" "}
                                    {s.pegawai.unit_kerja || "-"}
                                  </div>
                                </div>
                                <span
                                  className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    s.action === "INSERT"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : s.action === "UPDATE"
                                        ? "bg-blue-100 text-blue-800"
                                        : "bg-slate-100 text-slate-600"
                                  }`}
                                >
                                  {s.action === "INSERT"
                                    ? "Ditambahkan"
                                    : s.action === "UPDATE"
                                      ? "Diperbarui"
                                      : "Sudah Terbaru"}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        {individualSyncResult.synced?.[0] && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery(
                                individualSyncResult.synced[0].pegawai.nip,
                              );
                              setIsSyncModalOpen(false);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            <span>Tampilkan di Tabel</span>
                          </button>
                        )}
                        <Link
                          href="/master-pegawai/sync-history"
                          onClick={() => setIsSyncModalOpen(false)}
                          className="inline-flex items-center gap-1.5 text-xs text-blue-700 hover:text-blue-900 font-semibold ml-auto"
                        >
                          <span>Lihat Log Audit</span>
                          <svg
                            className="size-3.5"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="2"
                              d="M14 5l7 7m0 0l-7 7m7-7H3"
                            />
                          </svg>
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                {/* Modal Footer for Tab 1 (Pegawai) */}
                <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setIsSyncModalOpen(false)}
                    disabled={isSyncingIndividual || isLookingUpSik}
                    className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Tutup
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSyncIndividualPegawai()}
                    disabled={
                      isSyncingIndividual ||
                      isLookingUpSik ||
                      (selectedLookupNips.length === 0 &&
                        !lookupNipInput.trim())
                    }
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold transition-all shadow-md disabled:opacity-50 cursor-pointer"
                  >
                    {isSyncingIndividual ? (
                      <>
                        <div className="size-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Menyinkronkan Pegawai...</span>
                      </>
                    ) : selectedLookupNips.length > 0 ? (
                      <span>
                        Tambahkan / Sync Terpilih ({selectedLookupNips.length}{" "}
                        Pegawai)
                      </span>
                    ) : (
                      <span>Langsung Sync NIP ke Aplikasi</span>
                    )}
                  </button>
                </div>
              </>
            ) : (
              <>
                {/* MODAL BODY: TAB 2 - SYNC PER KANTOR (MAKS. 5 KANTOR) */}
                <div className="p-6 overflow-y-auto space-y-5 flex-1">
                  {/* Quick Actions & Presets */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-slate-500 font-medium">
                      Aksi Cepat:
                    </span>
                    {selectedUnit !== "all" && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!selectedUnitsToSync.includes(selectedUnit)) {
                            if (selectedUnitsToSync.length >= 5) {
                              showToast(
                                "Batas Maksimal",
                                "Maksimal 5 kantor untuk disinkronkan secara bersamaan.",
                                "info",
                              );
                              return;
                            }
                            setSelectedUnitsToSync([
                              ...selectedUnitsToSync,
                              selectedUnit,
                            ]);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-medium border border-blue-200 transition-colors"
                      >
                        + Kantor Aktif: {selectedUnit}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const pusbang = unitKerjaList.find((u) =>
                          u.nama.toLowerCase().includes("aparatur"),
                        );
                        if (
                          pusbang &&
                          !selectedUnitsToSync.includes(pusbang.nama)
                        ) {
                          if (selectedUnitsToSync.length >= 5) {
                            showToast(
                              "Batas Maksimal",
                              "Maksimal 5 kantor untuk disinkronkan secara bersamaan.",
                              "info",
                            );
                            return;
                          }
                          setSelectedUnitsToSync([
                            ...selectedUnitsToSync,
                            pusbang.nama,
                          ]);
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 font-medium transition-colors"
                    >
                      + Pusbang Aparatur
                    </button>
                    {selectedUnitsToSync.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedUnitsToSync([])}
                        className="px-2.5 py-1 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 font-medium transition-colors ml-auto"
                      >
                        Kosongkan ({selectedUnitsToSync.length})
                      </button>
                    )}
                  </div>

                  {/* Selected Offices Chips */}
                  {selectedUnitsToSync.length > 0 && (
                    <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                      <div className="text-xs font-semibold text-slate-600 mb-2">
                        Daftar Kantor yang Akan Disinkronkan (
                        {selectedUnitsToSync.length}):
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {selectedUnitsToSync.map((unitNama, idx) => {
                          const unitObj = unitKerjaList.find(
                            (u) => u.nama === unitNama,
                          );
                          return (
                            <span
                              key={unitNama}
                              className="inline-flex items-center gap-1.5 pl-2.5 pr-2 py-1 rounded-xl bg-blue-100/70 border border-blue-200 text-blue-900 text-xs font-medium"
                            >
                              <span className="font-bold text-blue-700">
                                #{idx + 1}
                              </span>
                              <span className="truncate max-w-[260px]">
                                {unitObj?.kode ? `[${unitObj.kode}] ` : ""}
                                {unitNama}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleToggleUnitToSync(unitNama)}
                                className="size-4 rounded-full hover:bg-blue-200 text-blue-700 flex items-center justify-center cursor-pointer ml-1"
                                title="Hapus pilihan"
                              >
                                ×
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Search Box in Modal */}
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <svg
                        className="size-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                        />
                      </svg>
                    </div>
                    <input
                      type="text"
                      value={syncSearchQuery}
                      onChange={(e) => setSyncSearchQuery(e.target.value)}
                      placeholder="Cari nama kantor atau kode unit kerja..."
                      className="w-full pl-10 pr-4 py-2 text-xs bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all placeholder:text-slate-400"
                    />
                  </div>

                  {/* List of Available Offices with Checkboxes */}
                  <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100 max-h-60 overflow-y-auto">
                    {filteredUnitsForSync.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-400">
                        Tidak ditemukan unit kerja yang cocok dengan pencarian.
                      </div>
                    ) : (
                      filteredUnitsForSync.map((unit) => {
                        const isSelected = selectedUnitsToSync.includes(
                          unit.nama,
                        );
                        const isMaxReached =
                          selectedUnitsToSync.length >= 5 && !isSelected;

                        return (
                          <div
                            key={unit.id || unit.kode}
                            onClick={() => {
                              if (!isMaxReached) {
                                handleToggleUnitToSync(unit.nama);
                              }
                            }}
                            className={`flex items-center justify-between p-3.5 transition-colors text-xs ${
                              isSelected
                                ? "bg-blue-50/70 hover:bg-blue-50 cursor-pointer"
                                : isMaxReached
                                  ? "bg-slate-50/50 opacity-50 cursor-not-allowed"
                                  : "hover:bg-slate-50 cursor-pointer"
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0 pr-3">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                disabled={isMaxReached}
                                onChange={() => {}}
                                className="size-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  {unit.kode && (
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-200 text-slate-800">
                                      {unit.kode}
                                    </span>
                                  )}
                                  <span className="font-semibold text-slate-900 truncate">
                                    {unit.nama}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                  {unit.satuan_kerja_nama ||
                                    "Kementerian Perhubungan"}
                                </div>
                              </div>
                            </div>

                            <div className="shrink-0 text-right">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600">
                                {unit.total_pegawai || 0} Pegawai
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Sync Results Card (if sync has run) */}
                  {syncResultData && (
                    <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl animate-in fade-in duration-200">
                      <div className="flex items-center justify-between mb-3 pb-2 border-b border-emerald-200/60">
                        <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs">
                          <svg
                            className="size-4 text-emerald-600"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="2"
                              d="M5 13l4 4L19 7"
                            />
                          </svg>
                          Hasil Sinkronisasi SIK Terkini
                        </div>
                        <span className="text-[11px] text-emerald-700 font-mono">
                          {new Date(
                            syncResultData.synced_at,
                          ).toLocaleTimeString("id-ID")}
                        </span>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs text-emerald-800 font-medium">
                          {syncResultData.message ||
                            `Total ${syncResultData.total_pegawai} pegawai terverifikasi di master SIK.`}
                        </p>

                        {syncResultData.units &&
                          syncResultData.units.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                              {syncResultData.units.map((uResult) => (
                                <div
                                  key={uResult.unit_kerja_id}
                                  className="p-2.5 rounded-xl bg-white/80 border border-emerald-200/70 text-xs shadow-2xs"
                                >
                                  <div className="font-semibold text-slate-900 truncate">
                                    {uResult.unit_kerja_nama}
                                  </div>
                                  <div className="flex items-center justify-between text-[11px] text-emerald-700 mt-1">
                                    <span>{uResult.message}</span>
                                    <span className="font-bold">
                                      {uResult.total_pegawai} Pegawai
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                        <div className="pt-2 flex justify-end">
                          <Link
                            href="/master-pegawai/sync-history"
                            onClick={() => setIsSyncModalOpen(false)}
                            className="inline-flex items-center gap-1.5 text-xs text-blue-700 hover:text-blue-900 font-semibold"
                          >
                            <span>Lihat Log Audit &amp; Catatan Perubahan</span>
                            <svg
                              className="size-3.5"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                d="M14 5l7 7m0 0l-7 7m7-7H3"
                              />
                            </svg>
                          </Link>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Modal Footer for Tab 2 (Kantor) */}
                <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setIsSyncModalOpen(false)}
                    disabled={isSyncing}
                    className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Tutup
                  </button>

                  <button
                    type="button"
                    onClick={handleExecuteMultiSync}
                    disabled={isSyncing || selectedUnitsToSync.length === 0}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold transition-all shadow-md disabled:opacity-50 cursor-pointer"
                  >
                    <svg
                      className={`size-4 ${isSyncing ? "animate-spin" : ""}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                      />
                    </svg>
                    <span>
                      {isSyncing
                        ? `Menyinkronkan ${selectedUnitsToSync.length} Kantor...`
                        : `Mulai Sinkronisasi (${selectedUnitsToSync.length} Kantor)`}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* MODAL PENETAPAN PRAKTISI (COACH / MENTOR / CONSULTANT & SERTIFIKAT) */}
      <PractitionerConfigModal
        pegawai={pegawaiToSetPractitioner}
        onClose={() => setPegawaiToSetPractitioner(null)}
        onUpdated={handlePractitionerUpdated}
      />

      {/* MODAL IMPOR MASSAL COACH / MENTOR / CONSULTANT VIA EXCEL (.XLSX / .CSV) */}
      <ImportCoachExcelModal
        isOpen={isImportCoachModalOpen}
        onClose={() => setIsImportCoachModalOpen(false)}
        onImported={(summary) => {
          setReloadTick((prev) => prev + 1);
          showToast(
            "Impor Coach via Excel Selesai",
            `${summary.success_count} pegawai berhasil ditetapkan sebagai Coach/Mentor/Consultant (${summary.failed_count} gagal).`,
            summary.failed_count > 0 && summary.success_count === 0
              ? "error"
              : "success",
          );
        }}
      />

      {/* FLOATING TOAST NOTIFICATION */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-5 duration-200">
          <div
            className={`flex items-start gap-3 p-4 rounded-2xl shadow-xl border text-sm max-w-sm ${
              toast.type === "success"
                ? "bg-emerald-950 border-emerald-800 text-emerald-100"
                : toast.type === "error"
                  ? "bg-red-950 border-red-800 text-red-100"
                  : "bg-slate-900 border-slate-800 text-slate-100"
            }`}
          >
            <div className="size-5 rounded-full flex items-center justify-center shrink-0 mt-0.5">
              {toast.type === "success" ? (
                <svg
                  className="size-5 text-emerald-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              ) : toast.type === "error" ? (
                <svg
                  className="size-5 text-red-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              ) : (
                <svg
                  className="size-5 text-blue-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              )}
            </div>
            <div>
              <div className="font-bold text-white text-xs">{toast.title}</div>
              <div className="text-xs opacity-90 mt-0.5">{toast.message}</div>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <AppFooter />
    </div>
  );
}

export default function MasterPegawaiPage() {
  return (
    <AdminGuard>
      <MasterPegawaiContent />
    </AdminGuard>
  );
}
