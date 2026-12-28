"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { AppNavbar, AppFooter } from "@/components/common";
import {
  SesiBaruHero,
  SesiBaruStepper,
  Step1DataSesi,
  Step3Konfirmasi,
  CoachSelectionModal,
  TokenSuccessModal,
} from "@/components/sesi/baru";
import type {
  LoggedInUserData,
  JenisKegiatanType,
} from "@/components/sesi/baru/Step1DataSesi";
import type { SelectedPractitionerRoles } from "@/components/sesi/baru/CoachSelectionModal";
import { AlertTriangle } from "lucide-react";
import {
  bookSession,
  fetchCurrentUser,
  fetchMyJpSummary,
  fetchEmployeeJpSummaryByNip,
  ApiEmployeeJPSummary,
} from "@/lib/api";
import { canAssignOtherParticipants } from "@/lib/authGuard";
import { SesiToast } from "@/components/sesi";

const DRAFT_STORAGE_PREFIX = "cmc_sesi_baru_draft_v1";

interface SesiBaruDraft {
  currentStep?: 1 | 2;
  jenisKegiatan?: JenisKegiatanType;
  tipeSesi?: "1-on-1" | "1-on-group";
  topik?: string;
  tujuan?: string;
  assignedPegawai?: LoggedInUserData | null;
  groupPesertaList?: LoggedInUserData[];
  selectedCoach?: string;
  selectedCoachId?: string;
  selectedCoachNip?: string;
  selectedCoachRoles?: SelectedPractitionerRoles | null;
  atasanLangsung?: string;
  jabatanAtasan?: string;
  atasanNip?: string;
}

function getDraftStorageKey(nip?: string): string {
  const cleanNip = (nip || "").trim();
  return cleanNip ? `${DRAFT_STORAGE_PREFIX}_${cleanNip}` : DRAFT_STORAGE_PREFIX;
}

export default function CatatSesiBaruPage() {
  const router = useRouter();

  // Multi-step form state (1: Data Sesi & Pendamping, 2: Konfirmasi)
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);

  // Form fields
  const [jenisKegiatan, setJenisKegiatan] =
    useState<JenisKegiatanType>("coaching");
  const [tipeSesi, setTipeSesi] = useState<"1-on-1" | "1-on-group">("1-on-1");
  const [topik, setTopik] = useState("");
  const [tujuan, setTujuan] = useState("");

  // Step 2 fields
  const [assignedPegawai, setAssignedPegawai] = useState<LoggedInUserData | null>(null);
  const [groupPesertaList, setGroupPesertaList] = useState<LoggedInUserData[]>([]);
  const [selectedCoach, setSelectedCoach] = useState<string>("");
  const [selectedCoachId, setSelectedCoachId] = useState<string>("");
  const [selectedCoachNip, setSelectedCoachNip] = useState<string>("");
  const [selectedCoachRoles, setSelectedCoachRoles] =
    useState<SelectedPractitionerRoles | null>(null);
  const [showCoachModal, setShowCoachModal] = useState(false);
  const [coachSearchTerm, setCoachSearchTerm] = useState("");
  const [atasanLangsung, setAtasanLangsung] = useState(
    "Dr. Budi Hartono, M.Si.",
  );
  const [jabatanAtasan, setJabatanAtasan] = useState(
    "Kepala Bagian · Sekretariat BKT",
  );
  const [atasanNip, setAtasanNip] = useState<string>("197211051998031001");
  const [loggedInUser, setLoggedInUser] = useState<LoggedInUserData | undefined>(undefined);
  const [participantJpSummary, setParticipantJpSummary] =
    useState<ApiEmployeeJPSummary | null>(null);
  const [practitionerJpSummary, setPractitionerJpSummary] =
    useState<ApiEmployeeJPSummary | null>(null);
  const [draftStorageKey, setDraftStorageKey] = useState<string>(DRAFT_STORAGE_PREFIX);
  const [isDraftHydrated, setIsDraftHydrated] = useState<boolean>(false);

  useEffect(() => {
    let userObj: LoggedInUserData | undefined;
    try {
      const stored =
        localStorage.getItem("user") || localStorage.getItem("cmc_user");
      if (stored) {
        const u = JSON.parse(stored);
        userObj = {
          full_name: u.full_name || u.nama || u.name,
          nama_lengkap_gelar: u.nama_lengkap_gelar || u.full_name || u.nama || u.name,
          nip: u.nip,
          role: u.role,
          unit: u.unit_kerja || u.unit || u.satker || u.satuan_kerja || u.agency,
          unit_kerja: u.unit_kerja || u.unit,
          satuan_kerja: u.satuan_kerja || u.satker,
          jabatan: u.jabatan,
          jenis_jabatan: u.jenis_jabatan,
          eselon: u.eselon,
          is_coach: Boolean(u.is_coach),
          is_mentor: Boolean(u.is_mentor),
          is_consultant: Boolean(u.is_consultant),
          pangkat_golongan: u.pangkat_golongan || (u.pangkat ? `${u.pangkat} (${u.golongan_ruang || ""})` : undefined),
          status_kepegawaian: u.status_kepegawaian,
          pendidikan_terakhir: u.pendidikan_terakhir,
          atasan_langsung_nip: u.atasan_langsung_nip,
          atasan_langsung_nama: u.atasan_langsung_nama,
          atasan_langsung_jabatan: u.atasan_langsung_jabatan,
          sik_synced_at: u.sik_synced_at,
        };
        setLoggedInUser(userObj);
      }
    } catch {}

    const storageKey = getDraftStorageKey(userObj?.nip);
    setDraftStorageKey(storageKey);

    let restoredDraft: SesiBaruDraft | null = null;
    try {
      const rawDraft = localStorage.getItem(storageKey);
      if (rawDraft) {
        restoredDraft = JSON.parse(rawDraft) as SesiBaruDraft;
      }
    } catch {}

    if (restoredDraft) {
      if (
        restoredDraft.jenisKegiatan === "coaching" ||
        restoredDraft.jenisKegiatan === "mentoring" ||
        restoredDraft.jenisKegiatan === "counseling"
      ) {
        setJenisKegiatan(restoredDraft.jenisKegiatan);
      }
      const canAssign = canAssignOtherParticipants(userObj);
      if (
        canAssign &&
        (restoredDraft.tipeSesi === "1-on-1" ||
          restoredDraft.tipeSesi === "1-on-group")
      ) {
        setTipeSesi(restoredDraft.tipeSesi);
      } else {
        setTipeSesi("1-on-1");
      }
      if (typeof restoredDraft.topik === "string") {
        setTopik(restoredDraft.topik);
      }
      if (typeof restoredDraft.tujuan === "string") {
        setTujuan(restoredDraft.tujuan);
      }
      if (canAssign && restoredDraft.assignedPegawai !== undefined) {
        setAssignedPegawai(restoredDraft.assignedPegawai);
      } else {
        setAssignedPegawai(null);
      }
      if (
        canAssign &&
        Array.isArray(restoredDraft.groupPesertaList) &&
        restoredDraft.groupPesertaList.length > 0
      ) {
        setGroupPesertaList(restoredDraft.groupPesertaList);
      } else if (userObj) {
        setGroupPesertaList([userObj]);
      }
      if (typeof restoredDraft.selectedCoach === "string") {
        setSelectedCoach(restoredDraft.selectedCoach);
      }
      if (typeof restoredDraft.selectedCoachId === "string") {
        setSelectedCoachId(restoredDraft.selectedCoachId);
      }
      if (typeof restoredDraft.selectedCoachNip === "string") {
        setSelectedCoachNip(restoredDraft.selectedCoachNip);
      }
      if (restoredDraft.selectedCoachRoles !== undefined) {
        setSelectedCoachRoles(restoredDraft.selectedCoachRoles);
      }
      if (restoredDraft.atasanLangsung) {
        setAtasanLangsung(restoredDraft.atasanLangsung);
      } else if (userObj?.atasan_langsung_nama) {
        setAtasanLangsung(userObj.atasan_langsung_nama);
      }
      if (restoredDraft.jabatanAtasan) {
        setJabatanAtasan(restoredDraft.jabatanAtasan);
      } else if (userObj?.atasan_langsung_jabatan) {
        setJabatanAtasan(userObj.atasan_langsung_jabatan);
      }
      if (restoredDraft.atasanNip) {
        setAtasanNip(restoredDraft.atasanNip);
      } else if (userObj?.atasan_langsung_nip) {
        setAtasanNip(userObj.atasan_langsung_nip);
      }
      if (restoredDraft.currentStep === 2 && restoredDraft.selectedCoach) {
        setCurrentStep(2);
      }
    } else if (userObj) {
      setGroupPesertaList((prev) => (prev.length === 0 ? [userObj!] : prev));
      if (userObj.atasan_langsung_nama) {
        setAtasanLangsung(userObj.atasan_langsung_nama);
      }
      if (userObj.atasan_langsung_jabatan) {
        setJabatanAtasan(userObj.atasan_langsung_jabatan);
      }
      if (userObj.atasan_langsung_nip) {
        setAtasanNip(userObj.atasan_langsung_nip);
      }
    }

    setIsDraftHydrated(true);

    // Segarkan profil user terbaru dari backend agar status Pejabat Struktural & Coach/Mentor/Consultant selalu akurat
    let active = true;
    fetchCurrentUser()
      .then((fresh) => {
        if (!active || !fresh) return;
        setLoggedInUser((prev) => ({
          ...prev,
          full_name: fresh.full_name || prev?.full_name,
          nama_lengkap_gelar:
            fresh.nama_lengkap_gelar || fresh.full_name || prev?.nama_lengkap_gelar,
          nip: fresh.nip || prev?.nip,
          role: fresh.role || prev?.role,
          unit: fresh.unit_kerja || fresh.satuan_kerja || prev?.unit,
          unit_kerja: fresh.unit_kerja || prev?.unit_kerja,
          sub_unit_kerja: fresh.sub_unit_kerja || prev?.sub_unit_kerja,
          sub_unit_kerja_kode: fresh.sub_unit_kerja_kode || prev?.sub_unit_kerja_kode,
          satuan_kerja: fresh.satuan_kerja || prev?.satuan_kerja,
          jabatan: fresh.jabatan || prev?.jabatan,
          jenis_jabatan: fresh.jenis_jabatan || prev?.jenis_jabatan,
          eselon: fresh.eselon || prev?.eselon,
          is_coach: Boolean(fresh.is_coach),
          is_mentor: Boolean(fresh.is_mentor),
          is_consultant: Boolean(fresh.is_consultant),
          pangkat_golongan: fresh.pangkat_golongan || prev?.pangkat_golongan,
          status_kepegawaian: fresh.status_kepegawaian || prev?.status_kepegawaian,
          pendidikan_terakhir: fresh.pendidikan_terakhir || prev?.pendidikan_terakhir,
          atasan_langsung_nip: fresh.atasan_langsung_nip || prev?.atasan_langsung_nip,
          atasan_langsung_nama: fresh.atasan_langsung_nama || prev?.atasan_langsung_nama,
          atasan_langsung_jabatan:
            fresh.atasan_langsung_jabatan || prev?.atasan_langsung_jabatan,
          sik_synced_at: fresh.sik_synced_at || prev?.sik_synced_at,
        }));
        if (!canAssignOtherParticipants(fresh)) {
          setTipeSesi("1-on-1");
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  // Simpan otomatis seluruh input form ke localStorage agar tidak hilang saat reload
  useEffect(() => {
    if (!isDraftHydrated) return;
    try {
      const draft: SesiBaruDraft = {
        currentStep,
        jenisKegiatan,
        tipeSesi,
        topik,
        tujuan,
        assignedPegawai,
        groupPesertaList,
        selectedCoach,
        selectedCoachId,
        selectedCoachNip,
        selectedCoachRoles,
        atasanLangsung,
        jabatanAtasan,
        atasanNip,
      };
      localStorage.setItem(draftStorageKey, JSON.stringify(draft));
    } catch {}
  }, [
    isDraftHydrated,
    draftStorageKey,
    currentStep,
    jenisKegiatan,
    tipeSesi,
    topik,
    tujuan,
    assignedPegawai,
    groupPesertaList,
    selectedCoach,
    selectedCoachId,
    selectedCoachNip,
    selectedCoachRoles,
    atasanLangsung,
    jabatanAtasan,
    atasanNip,
  ]);

  // Submission & Created Session State
  const [createdSessionId, setCreatedSessionId] = useState("");
  const [generatedToken, setGeneratedToken] = useState("");
  const [copiedToken, setCopiedToken] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  }, []);

  // Daftar NIP peserta aktif pada sesi (tidak boleh sama dengan Coach / Mentor / Consultant)
  const participantNips = useMemo(() => {
    const nips: string[] = [];
    if (tipeSesi === "1-on-group") {
      if (groupPesertaList.length > 0) {
        groupPesertaList.forEach((p) => {
          if (p.nip?.trim()) nips.push(p.nip.trim());
        });
      } else if (loggedInUser?.nip?.trim()) {
        nips.push(loggedInUser.nip.trim());
      }
    } else {
      const singleNip = (assignedPegawai?.nip || loggedInUser?.nip || "").trim();
      if (singleNip) nips.push(singleNip);
    }
    return Array.from(new Set(nips));
  }, [tipeSesi, groupPesertaList, assignedPegawai, loggedInUser]);

  const handleSelectCoach = useCallback(
    (
      coachName: string,
      coachId?: string,
      coachNip?: string,
      roles?: SelectedPractitionerRoles,
    ) => {
      const cleanCoachNip = (coachNip || "").trim();
      if (coachName && cleanCoachNip && participantNips.includes(cleanCoachNip)) {
        showToast(
          "Peserta tidak boleh merangkap sebagai Coach / Mentor / Consultant pada sesi yang sama.",
        );
        return;
      }
      setSelectedCoach(coachName);
      if (!coachName) {
        setSelectedCoachId("");
        setSelectedCoachNip("");
        setSelectedCoachRoles(null);
        return;
      }
      if (coachId !== undefined) {
        setSelectedCoachId(coachId);
      }
      if (coachNip !== undefined) {
        setSelectedCoachNip(cleanCoachNip);
      }
      if (roles !== undefined) {
        setSelectedCoachRoles(roles);
      }
    },
    [participantNips, showToast],
  );

  // Jika jenis kegiatan berubah, pastikan pendamping terpilih sesuai peran baru (Coach / Mentor / Consultant)
  const handleJenisKegiatanChange = useCallback(
    (nextJenis: JenisKegiatanType) => {
      setJenisKegiatan(nextJenis);
      if (!selectedCoach) return;
      const matchesNewRole =
        selectedCoachRoles &&
        ((nextJenis === "coaching" && selectedCoachRoles.is_coach) ||
          (nextJenis === "mentoring" && selectedCoachRoles.is_mentor) ||
          (nextJenis === "counseling" && selectedCoachRoles.is_consultant));
      if (!matchesNewRole) {
        setSelectedCoach("");
        setSelectedCoachId("");
        setSelectedCoachNip("");
        setSelectedCoachRoles(null);
      }
    },
    [selectedCoach, selectedCoachRoles],
  );

  const handleAtasanChange = useCallback((nama: string, jabatan: string, nip?: string) => {
    setAtasanLangsung((prev) => (prev !== nama ? nama : prev));
    setJabatanAtasan((prev) => (prev !== jabatan ? jabatan : prev));
    if (nip) {
      setAtasanNip(nip);
    }
  }, []);

  const handleAssignedPegawaiChange = useCallback(
    (pegawai: LoggedInUserData | null) => {
      const nextNip = (pegawai?.nip || loggedInUser?.nip || "").trim();
      if (nextNip && selectedCoachNip && nextNip === selectedCoachNip.trim()) {
        setSelectedCoach("");
        setSelectedCoachId("");
        setSelectedCoachNip("");
        setSelectedCoachRoles(null);
        showToast(
          "Pendamping direset karena pegawai yang sama telah dipilih sebagai peserta.",
        );
      }
      setAssignedPegawai(pegawai);
    },
    [loggedInUser?.nip, selectedCoachNip, showToast],
  );

  const handleGroupPesertaListChange = useCallback(
    (list: LoggedInUserData[]) => {
      if (
        selectedCoachNip &&
        list.some((p) => (p.nip || "").trim() === selectedCoachNip.trim())
      ) {
        setSelectedCoach("");
        setSelectedCoachId("");
        setSelectedCoachNip("");
        setSelectedCoachRoles(null);
        showToast(
          "Pendamping direset karena pegawai tersebut terdaftar sebagai peserta kelompok.",
        );
      }
      setGroupPesertaList(list);
    },
    [selectedCoachNip, showToast],
  );

  // Jaga konsistensi: jika Coach/Mentor/Consultant terpilih ternyata sama dengan peserta (mis. dari cache draft lama), otomatis reset
  useEffect(() => {
    const cleanCoachNip = selectedCoachNip.trim();
    if (cleanCoachNip && participantNips.includes(cleanCoachNip)) {
      setSelectedCoach("");
      setSelectedCoachId("");
      setSelectedCoachNip("");
      setSelectedCoachRoles(null);
      if (currentStep === 2) {
        setCurrentStep(1);
      }
    }
  }, [selectedCoachNip, participantNips, currentStep]);

  const handleOpenCoachModal = useCallback(() => {
    setShowCoachModal(true);
  }, []);

  const handleCloseCoachModal = useCallback(() => {
    setShowCoachModal(false);
  }, []);

  // Navigation handlers
  const handleNextStep = () => {
    if (currentStep === 1) {
      if (!topik.trim()) {
        setTopik(
          "Peningkatan kemampuan analisis kebijakan transportasi publik",
        );
      }
      if (!selectedCoach) {
        const label =
          jenisKegiatan === "mentoring"
            ? "Mentor"
            : jenisKegiatan === "counseling"
              ? "Consultant"
              : "Coach";
        showToast(`Silakan pilih ${label} yang tersedia terlebih dahulu.`);
        setShowCoachModal(true);
        return;
      }
      setCurrentStep(2);
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(1);
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } else {
      router.push("/sesi");
    }
  };

  const handleStepClick = (step: 1 | 2) => {
    if (step === 1) {
      setCurrentStep(1);
    } else if (step === 2) {
      if (!topik.trim()) {
        setTopik(
          "Peningkatan kemampuan analisis kebijakan transportasi publik",
        );
      }
      if (!selectedCoach) {
        const label =
          jenisKegiatan === "mentoring"
            ? "Mentor"
            : jenisKegiatan === "counseling"
              ? "Consultant"
              : "Coach";
        showToast(`Silakan pilih ${label} yang tersedia terlebih dahulu.`);
        setShowCoachModal(true);
        return;
      }
      setCurrentStep(2);
    }
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Submit form ke Backend Go API
  const handleSubmitSession = async () => {
    try {
      setIsSubmitting(true);

      const isValidUUID = (str?: string): boolean => {
        if (!str) return false;
        return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
      };

      // Tentukan default fallback UUID yang valid di DB PostgreSQL
      const defaultPractitionerId =
        jenisKegiatan === "mentoring"
          ? "b0000000-0000-0000-0000-000000000001"
          : "b0000000-0000-0000-0000-000000000002";

      // Selalu pastikan practitioner_id berbentuk UUID RFC 4122 agar Go JSON unmarshaler tidak melempar INVALID_BODY
      const practitionerId = isValidUUID(selectedCoachId)
        ? selectedCoachId!
        : defaultPractitionerId;

      // NIP dikirimkan jika coach dipilih dari SIK
      const coachNip =
        selectedCoachNip || (!isValidUUID(selectedCoachId) ? selectedCoachId : undefined);

      let clientNip = assignedPegawai?.nip;
      let notes = "";
      const pesertaPayload: {
        nip: string;
        nama: string;
        email?: string;
        jabatan?: string;
        unit_kerja?: string;
        satuan_kerja?: string;
        role_in_session?: string;
      }[] = [];

      if (tipeSesi === "1-on-group") {
        if (groupPesertaList.length > 0) {
          // Client NIP utama memakai peserta pertama
          clientNip = groupPesertaList[0].nip;
          groupPesertaList.forEach((p, idx) => {
            if (p.nip) {
              pesertaPayload.push({
                nip: p.nip,
                nama: p.nama_lengkap_gelar || p.full_name || p.name || `Pegawai ${idx + 1}`,
                email: (p as any).email,
                jabatan: p.jabatan,
                unit_kerja: p.unit_kerja || p.unit,
                satuan_kerja: p.satuan_kerja,
                role_in_session: idx === 0 ? "utama" : "anggota",
              });
            }
          });
          const daftarPesertaStr = groupPesertaList
            .map(
              (p, idx) =>
                `${idx + 1}. ${p.nama_lengkap_gelar || p.full_name || p.name} (NIP: ${p.nip})`,
            )
            .join("\n");
          notes = `Daftar Peserta Kelompok (Total ${groupPesertaList.length} orang):\n${daftarPesertaStr}`;
        }
      } else {
        const singlePegawai = assignedPegawai || loggedInUser;
        if (singlePegawai && singlePegawai.nip) {
          clientNip = singlePegawai.nip;
          pesertaPayload.push({
            nip: singlePegawai.nip,
            nama: singlePegawai.nama_lengkap_gelar || singlePegawai.full_name || singlePegawai.name || "Pegawai",
            email: (singlePegawai as any).email,
            jabatan: singlePegawai.jabatan,
            unit_kerja: singlePegawai.unit_kerja || singlePegawai.unit,
            satuan_kerja: singlePegawai.satuan_kerja,
            role_in_session: "utama",
          });
        }
      }

      const session = await bookSession({
        practitioner_id: practitionerId,
        practitioner_nip: coachNip || undefined,
        type: jenisKegiatan,
        title:
          topik.trim() ||
          `Sesi ${
            jenisKegiatan === "coaching"
              ? "Coaching"
              : jenisKegiatan === "mentoring"
                ? "Mentoring"
                : "Counseling"
          }`,
        topic: topik.trim(),
        objective: tujuan.trim() || undefined,
        session_format: tipeSesi,
        client_nip: clientNip,
        atasan_nip: atasanNip || undefined,
        atasan_nama: atasanLangsung || undefined,
        atasan_jabatan: jabatanAtasan || undefined,
        notes: notes || undefined,
        peserta: pesertaPayload.length > 0 ? pesertaPayload : undefined,
      });

      const tokenResult =
        session.token ||
        "CMC-" + Math.random().toString(36).substring(2, 6).toUpperCase();
      try {
        localStorage.removeItem(draftStorageKey);
      } catch {}
      setCreatedSessionId(session.id || "");
      setGeneratedToken(tokenResult);
      setShowSuccessModal(true);
      const practitionerRoleLabel =
        jenisKegiatan === "mentoring"
          ? "Mentor"
          : jenisKegiatan === "counseling"
            ? "Consultant"
            : "Coach";
      if (session.status === "confirmed") {
        showToast("Sesi berhasil dibuat dan langsung berlangsung!");
      } else {
        showToast(
          `Sesi berhasil diajukan! Menunggu verifikasi dari ${practitionerRoleLabel} sebelum sesi dapat berlangsung.`,
        );
      }
    } catch (err) {
      showToast(
        err instanceof Error
          ? `Gagal membuat sesi: ${err.message}`
          : "Terjadi kesalahan saat membuat sesi.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyToken = () => {
    if (!generatedToken) return;
    navigator.clipboard.writeText(generatedToken);
    setCopiedToken(true);
    showToast("Token berhasil disalin ke clipboard!");
    setTimeout(() => setCopiedToken(false), 2000);
  };

  // Cek kuota 4 JP/bulan peserta (atau user login) untuk notifikasi peringatan batas maksimal JP (Catatan Meeting Baris 6)
  useEffect(() => {
    let active = true;
    const targetNip = assignedPegawai?.nip?.trim();
    const fetcher = targetNip
      ? fetchEmployeeJpSummaryByNip(targetNip)
      : fetchMyJpSummary();
    fetcher
      .then((res) => {
        if (active) setParticipantJpSummary(res);
      })
      .catch(() => {
        if (active) setParticipantJpSummary(null);
      });
    return () => {
      active = false;
    };
  }, [assignedPegawai?.nip, loggedInUser?.nip]);

  // Cek kuota 4 JP/bulan Coach/Mentor/Counselor yang dipilih
  useEffect(() => {
    let active = true;
    const coachNip = selectedCoachNip.trim();
    if (!coachNip) {
      setPractitionerJpSummary(null);
      return;
    }
    fetchEmployeeJpSummaryByNip(coachNip)
      .then((res) => {
        if (active) setPractitionerJpSummary(res);
      })
      .catch(() => {
        if (active) setPractitionerJpSummary(null);
      });
    return () => {
      active = false;
    };
  }, [selectedCoachNip]);

  return (
    <div className="min-h-dvh w-full bg-[#f7f9fb] text-[#0f172a] font-sans antialiased selection:bg-[#0a2540] selection:text-white flex flex-col justify-between">
      {/* 1. Top Navigation Bar */}
      <AppNavbar />

      {/* 2. Hero Section */}
      <SesiBaruHero />

      {/* 3. Main Content: Stepper & Single-Column Form */}
      <main className="full mx-auto px-4 sm:px-8 lg:px-16 xl:px-24 -mt-12 relative z-20 flex flex-col gap-4 pb-16 flex-1 w-full">
        {/* Stepper Card */}
        <SesiBaruStepper
          currentStep={currentStep}
          onStepClick={handleStepClick}
        />

        {/* Notifikasi Peringatan Batas Maksimal 4 JP/Bulan (Catatan Meeting Baris 6) */}
        {(participantJpSummary?.is_monthly_quota_reached ||
          practitionerJpSummary?.is_monthly_quota_reached) && (
          <div
            role="alert"
            className="bg-amber-50 border border-amber-300 rounded-[12px] px-4 py-3.5 shadow-2xs flex items-start gap-3 text-amber-950"
          >
            <div className="size-8 rounded-full bg-amber-100 border border-amber-300 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
              <AlertTriangle className="size-4" />
            </div>
            <div className="flex flex-col gap-1 text-xs leading-relaxed">
              <span className="font-bold text-[13px] text-amber-950">
                Peringatan: Batas Maksimal 4 JP Bulan Ini Sudah Terpenuhi
              </span>
              {participantJpSummary?.is_monthly_quota_reached && (
                <p>
                  {assignedPegawai?.full_name || assignedPegawai?.nama_lengkap_gelar
                    ? `Peserta ${assignedPegawai.nama_lengkap_gelar || assignedPegawai.full_name}`
                    : "Anda"}{" "}
                  telah mencapai batas maksimal{" "}
                  <strong>
                    {participantJpSummary.monthly_jp} /{" "}
                    {participantJpSummary.max_monthly_jp || 4} JP
                  </strong>{" "}
                  pada bulan ini. Anda tetap dapat membuat dan melaksanakan sesi
                  (tercatat di riwayat), namun sesi ini{" "}
                  <strong>tidak akan menambah JP (0 JP)</strong> dan{" "}
                  <strong>tidak mendapatkan sertifikat</strong>.
                </p>
              )}
              {practitionerJpSummary?.is_monthly_quota_reached && (
                <p>
                  Pendamping yang dipilih (<strong>{selectedCoach}</strong>) telah
                  mencapai batas maksimal{" "}
                  <strong>
                    {practitionerJpSummary.monthly_jp} /{" "}
                    {practitionerJpSummary.max_monthly_jp || 4} JP
                  </strong>{" "}
                  bulan ini. Sesi tetap tercatat di riwayat pendamping, namun
                  pendamping tidak mendapatkan tambahan JP maupun sertifikat
                  untuk bulan ini.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Form Steps */}
        <div className="flex flex-col gap-4 pt-1">
          <div className="flex flex-col gap-4">
            {currentStep === 1 ? (
              <Step1DataSesi
                key="step-1"
                jenisKegiatan={jenisKegiatan}
                onJenisKegiatanChange={handleJenisKegiatanChange}
                tipeSesi={tipeSesi}
                onTipeSesiChange={setTipeSesi}
                topik={topik}
                onTopikChange={setTopik}
                tujuan={tujuan}
                onTujuanChange={setTujuan}
                selectedCoach={selectedCoach}
                selectedCoachNip={selectedCoachNip}
                onSelectCoach={handleSelectCoach}
                onOpenCoachModal={handleOpenCoachModal}
                atasanLangsung={atasanLangsung}
                jabatanAtasan={jabatanAtasan}
                userData={loggedInUser}
                assignedPegawai={assignedPegawai}
                onAssignedPegawaiChange={handleAssignedPegawaiChange}
                groupPesertaList={groupPesertaList}
                onGroupPesertaListChange={handleGroupPesertaListChange}
                onAtasanChange={handleAtasanChange}
              />
            ) : (
              <Step3Konfirmasi
                key="step-2"
                jenisKegiatan={jenisKegiatan}
                tipeSesi={tipeSesi}
                topik={topik}
                selectedCoach={selectedCoach}
                atasanLangsung={atasanLangsung}
                atasanNip={atasanNip}
                assignedPegawai={assignedPegawai}
                groupPesertaList={groupPesertaList}
              />
            )}

            {/* Action Buttons Bar */}
            <div className="bg-white border border-[#e2e6eb] rounded-[10px] px-4 sm:px-[22px] py-[14px] sm:py-[16px] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-4 shadow-2xs">
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={handlePrevStep}
                disabled={isSubmitting}
                className="h-[38px] sm:h-[36px] px-[16px] rounded-[8px] bg-white border border-[#e2e6eb] hover:bg-slate-50 text-[13px] font-medium text-[#334155] flex items-center justify-center gap-[6px] transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
              >
                {currentStep > 1 && (
                  <svg
                    className="size-[12px] text-[#334155]"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15 19l-7-7 7-7"
                    />
                  </svg>
                )}
                <span className="leading-[19.5px]">
                  {currentStep === 1 ? "Batal" : "Kembali"}
                </span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={
                  currentStep === 2 ? handleSubmitSession : handleNextStep
                }
                disabled={isSubmitting}
                className="h-[38px] sm:h-[36px] px-[18px] rounded-[8px] bg-[#0a2540] hover:bg-[#13396b] text-white text-[13px] font-medium flex items-center justify-center gap-[6px] transition-colors cursor-pointer shadow-xs disabled:opacity-50"
              >
                {isSubmitting ? (
                  <span className="leading-[19.5px]">Menyimpan Sesi...</span>
                ) : (
                  <>
                    <span className="leading-[19.5px]">
                      {currentStep === 1
                        ? "Lanjut ke Konfirmasi"
                        : "Ajukan Sesi"}
                    </span>
                    {currentStep < 2 && (
                      <svg
                        className="size-[12px] text-white"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="2.5"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                    )}
                  </>
                )}
              </motion.button>
            </div>
          </div>
        </div>
      </main>

      {/* Modals */}
      <CoachSelectionModal
        isOpen={showCoachModal}
        searchTerm={coachSearchTerm}
        onSearchTermChange={setCoachSearchTerm}
        selectedCoach={selectedCoach}
        selectedCoachId={selectedCoachId}
        onSelectCoach={handleSelectCoach}
        onClose={handleCloseCoachModal}
        roleFilter={jenisKegiatan}
        unitKerjaNama={assignedPegawai?.unit_kerja}
        excludedNips={participantNips}
      />

      <TokenSuccessModal
        isOpen={showSuccessModal}
        token={generatedToken}
        copied={copiedToken}
        onCopyToken={handleCopyToken}
        onClose={() => setShowSuccessModal(false)}
        onStartMeetings={() =>
          router.push(
            createdSessionId ? `/sesi/detail/${createdSessionId}` : "/sesi",
          )
        }
        onBackToHome={() => router.push("/sesi")}
        verifikatorName={atasanLangsung}
        practitionerName={selectedCoach}
        practitionerRole={
          jenisKegiatan === "mentoring"
            ? "Mentor"
            : jenisKegiatan === "counseling"
              ? "Consultant"
              : "Coach"
        }
      />

      {/* Toast Notification */}
      <SesiToast message={toastMessage} />

      {/* Footer */}
      <AppFooter onShowToast={showToast} />
    </div>
  );
}
