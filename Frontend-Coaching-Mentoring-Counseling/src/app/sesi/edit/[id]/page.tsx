"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Save,
  ShieldAlert,
} from "lucide-react";
import { AppNavbar, AppFooter } from "@/components/common";
import {
  SesiBaruHero,
  SesiBaruStepper,
  Step1DataSesi,
  Step3Konfirmasi,
  CoachSelectionModal,
} from "@/components/sesi/baru";
import type {
  LoggedInUserData,
  JenisKegiatanType,
} from "@/components/sesi/baru/Step1DataSesi";
import type { SelectedPractitionerRoles } from "@/components/sesi/baru/CoachSelectionModal";
import {
  fetchCurrentUser,
  fetchSession,
  updateSession,
  type ApiSession,
  type PesertaInput,
} from "@/lib/api";
import { SesiToast } from "@/components/sesi";

function mapJenisKegiatan(raw?: string): JenisKegiatanType {
  const lower = (raw || "").toLowerCase();
  if (lower === "mentoring") return "mentoring";
  if (lower === "counseling" || lower === "konseling") return "counseling";
  return "coaching";
}

export default function EditSesiPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = typeof params?.id === "string" ? params.id : "";
  const detailHref = sessionId ? `/sesi/detail/${sessionId}` : "/sesi";

  // Multi-step form state (1: Data Sesi & Pendamping, 2: Konfirmasi)
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);

  // Page load state
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [existingSession, setExistingSession] = useState<ApiSession | null>(
    null,
  );
  const [loggedInUser, setLoggedInUser] = useState<
    LoggedInUserData | undefined
  >(undefined);

  // Form fields
  const [jenisKegiatan, setJenisKegiatan] =
    useState<JenisKegiatanType>("coaching");
  const [tipeSesi, setTipeSesi] = useState<"1-on-1" | "1-on-group">("1-on-1");
  const [topik, setTopik] = useState("");
  const [tujuan, setTujuan] = useState("");

  // Pegawai, Pendamping & Pejabat Penilai fields
  const [assignedPegawai, setAssignedPegawai] =
    useState<LoggedInUserData | null>(null);
  const [groupPesertaList, setGroupPesertaList] = useState<LoggedInUserData[]>(
    [],
  );
  const [selectedCoach, setSelectedCoach] = useState<string>("");
  const [selectedCoachId, setSelectedCoachId] = useState<string>("");
  const [selectedCoachNip, setSelectedCoachNip] = useState<string>("");
  const [selectedCoachRoles, setSelectedCoachRoles] =
    useState<SelectedPractitionerRoles | null>(null);
  const [showCoachModal, setShowCoachModal] = useState(false);
  const [coachSearchTerm, setCoachSearchTerm] = useState("");
  const [atasanLangsung, setAtasanLangsung] = useState("");
  const [jabatanAtasan, setJabatanAtasan] = useState("");
  const [atasanNip, setAtasanNip] = useState<string>("");

  // Submission & feedback
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  }, []);

  const hydrateFromSession = useCallback((s: ApiSession) => {
    setExistingSession(s);
    const jenis = mapJenisKegiatan(s.type);
    setJenisKegiatan(jenis);
    const fmt: "1-on-1" | "1-on-group" =
      s.session_format === "1-on-group" ? "1-on-group" : "1-on-1";
    setTipeSesi(fmt);
    setTopik(s.title || s.topic || "");
    setTujuan(s.objective || "");

    // Hydrate participants
    const mappedPesertas: LoggedInUserData[] = (s.peserta_list || []).map(
      (p) => ({
        full_name: p.nama,
        nama_lengkap_gelar: p.nama,
        nip: p.nip,
        jabatan: p.jabatan,
        unit: p.unit_kerja || p.satuan_kerja,
        unit_kerja: p.unit_kerja,
        satuan_kerja: p.satuan_kerja,
      }),
    );

    if (mappedPesertas.length > 0) {
      setGroupPesertaList(mappedPesertas);
      const primary =
        s.peserta_list?.find((p) => p.role_in_session === "utama") ||
        s.peserta_list?.[0];
      if (primary) {
        setAssignedPegawai({
          full_name: primary.nama,
          nama_lengkap_gelar: primary.nama,
          nip: primary.nip,
          jabatan: primary.jabatan,
          unit: primary.unit_kerja || primary.satuan_kerja,
          unit_kerja: primary.unit_kerja,
          satuan_kerja: primary.satuan_kerja,
        });
      }
    } else if (s.client) {
      const clientObj: LoggedInUserData = {
        full_name: s.client.full_name,
        nama_lengkap_gelar: s.client.nama_lengkap_gelar || s.client.full_name,
        nip: s.client.nip,
        jabatan: s.client.jabatan,
        unit: s.client.unit_kerja || s.client.satuan_kerja,
        unit_kerja: s.client.unit_kerja,
        satuan_kerja: s.client.satuan_kerja,
      };
      setAssignedPegawai(clientObj);
      setGroupPesertaList([clientObj]);
    }

    // Hydrate practitioner
    const prac = s.practitioner;
    const pracName = prac?.nama_lengkap_gelar || prac?.full_name || "";
    setSelectedCoach(pracName);
    setSelectedCoachId(s.practitioner_id || prac?.id || "");
    setSelectedCoachNip(prac?.nip || "");
    setSelectedCoachRoles(
      prac
        ? {
            is_coach: Boolean(prac.is_coach) || jenis === "coaching",
            is_mentor: Boolean(prac.is_mentor) || jenis === "mentoring",
            is_consultant: Boolean(prac.is_consultant) || jenis === "counseling",
          }
        : null,
    );

    // Hydrate Verifikator / Atasan Langsung
    setAtasanLangsung(s.atasan_nama || s.client?.atasan_langsung_nama || "");
    setJabatanAtasan(
      s.atasan_jabatan || s.client?.atasan_langsung_jabatan || "",
    );
    setAtasanNip(s.atasan_nip || s.client?.atasan_langsung_nip || "");
  }, []);

  const loadData = useCallback(async () => {
    if (!sessionId) {
      setLoadError("ID sesi tidak valid.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);

    try {
      const stored =
        typeof window !== "undefined"
          ? localStorage.getItem("user") || localStorage.getItem("cmc_user")
          : null;
      if (stored) {
        const u = JSON.parse(stored);
        setLoggedInUser({
          full_name: u.full_name || u.nama || u.name,
          nama_lengkap_gelar:
            u.nama_lengkap_gelar || u.full_name || u.nama || u.name,
          nip: u.nip,
          role: u.role,
          unit: u.unit_kerja || u.unit || u.satker || u.satuan_kerja,
          unit_kerja: u.unit_kerja || u.unit,
          satuan_kerja: u.satuan_kerja || u.satker,
          jabatan: u.jabatan,
          jenis_jabatan: u.jenis_jabatan,
          eselon: u.eselon,
          is_coach: Boolean(u.is_coach),
          is_mentor: Boolean(u.is_mentor),
          is_consultant: Boolean(u.is_consultant),
          atasan_langsung_nip: u.atasan_langsung_nip,
          atasan_langsung_nama: u.atasan_langsung_nama,
          atasan_langsung_jabatan: u.atasan_langsung_jabatan,
        });
      }
    } catch {}

    try {
      const [freshUser, sessionData] = await Promise.all([
        fetchCurrentUser().catch(() => null),
        fetchSession(sessionId),
      ]);

      if (freshUser) {
        setLoggedInUser((prev) => ({
          ...prev,
          full_name: freshUser.full_name || prev?.full_name,
          nama_lengkap_gelar:
            freshUser.nama_lengkap_gelar ||
            freshUser.full_name ||
            prev?.nama_lengkap_gelar,
          nip: freshUser.nip || prev?.nip,
          role: freshUser.role || prev?.role,
          unit: freshUser.unit_kerja || freshUser.satuan_kerja || prev?.unit,
          unit_kerja: freshUser.unit_kerja || prev?.unit_kerja,
          sub_unit_kerja: freshUser.sub_unit_kerja || prev?.sub_unit_kerja,
          sub_unit_kerja_kode:
            freshUser.sub_unit_kerja_kode || prev?.sub_unit_kerja_kode,
          satuan_kerja: freshUser.satuan_kerja || prev?.satuan_kerja,
          jabatan: freshUser.jabatan || prev?.jabatan,
          jenis_jabatan: freshUser.jenis_jabatan || prev?.jenis_jabatan,
          eselon: freshUser.eselon || prev?.eselon,
          is_coach: Boolean(freshUser.is_coach),
          is_mentor: Boolean(freshUser.is_mentor),
          is_consultant: Boolean(freshUser.is_consultant),
          pangkat_golongan:
            freshUser.pangkat_golongan || prev?.pangkat_golongan,
          status_kepegawaian:
            freshUser.status_kepegawaian || prev?.status_kepegawaian,
          pendidikan_terakhir:
            freshUser.pendidikan_terakhir || prev?.pendidikan_terakhir,
          atasan_langsung_nip:
            freshUser.atasan_langsung_nip || prev?.atasan_langsung_nip,
          atasan_langsung_nama:
            freshUser.atasan_langsung_nama || prev?.atasan_langsung_nama,
          atasan_langsung_jabatan:
            freshUser.atasan_langsung_jabatan || prev?.atasan_langsung_jabatan,
          sik_synced_at: freshUser.sik_synced_at || prev?.sik_synced_at,
        }));
      }

      hydrateFromSession(sessionData);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Gagal memuat data sesi untuk diedit.",
      );
    } finally {
      setLoading(false);
    }
  }, [sessionId, hydrateFromSession]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const isAdmin =
    loggedInUser?.role === "admin" || loggedInUser?.role === "super_admin";
  const isDeclinedSession =
    existingSession?.status === "declined" ||
    existingSession?.status === "cancelled";

  // Daftar NIP peserta aktif pada sesi (tidak boleh sama dengan Coach / Mentor / Consultant)
  const participantNips = useMemo(() => {
    const nips: string[] = [];
    if (tipeSesi === "1-on-group") {
      groupPesertaList.forEach((p) => {
        if (p.nip?.trim()) nips.push(p.nip.trim());
      });
    } else {
      const singleNip = (
        assignedPegawai?.nip ||
        existingSession?.client?.nip ||
        ""
      ).trim();
      if (singleNip) nips.push(singleNip);
    }
    return Array.from(new Set(nips));
  }, [tipeSesi, groupPesertaList, assignedPegawai, existingSession]);

  const handleSelectCoach = useCallback(
    (
      coachName: string,
      coachId?: string,
      coachNip?: string,
      roles?: SelectedPractitionerRoles,
    ) => {
      const cleanCoachNip = (coachNip || "").trim();
      if (
        coachName &&
        cleanCoachNip &&
        participantNips.includes(cleanCoachNip)
      ) {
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

  const handleAtasanChange = useCallback(
    (nama: string, jabatan: string, nip?: string) => {
      setAtasanLangsung((prev) => (prev !== nama ? nama : prev));
      setJabatanAtasan((prev) => (prev !== jabatan ? jabatan : prev));
      if (nip !== undefined) {
        setAtasanNip(nip);
      }
    },
    [],
  );

  const handleAssignedPegawaiChange = useCallback(
    (pegawai: LoggedInUserData | null) => {
      const nextNip = (pegawai?.nip || "").trim();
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
    [selectedCoachNip, showToast],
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

  const handleOpenCoachModal = useCallback(() => {
    setShowCoachModal(true);
  }, []);

  const handleCloseCoachModal = useCallback(() => {
    setShowCoachModal(false);
  }, []);

  const validateStep1 = (): boolean => {
    if (!topik.trim() || topik.trim().length < 3) {
      showToast("Judul / Topik pengembangan minimal 3 karakter.");
      return false;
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
      return false;
    }
    if (tipeSesi === "1-on-group" && groupPesertaList.length === 0) {
      showToast("Minimal harus terdapat 1 peserta dalam sesi kelompok.");
      return false;
    }
    return true;
  };

  const handleNextStep = () => {
    if (currentStep === 1) {
      if (!validateStep1()) return;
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
      router.push(detailHref);
    }
  };

  const handleStepClick = (step: 1 | 2) => {
    if (step === 1) {
      setCurrentStep(1);
    } else if (step === 2) {
      if (!validateStep1()) return;
      setCurrentStep(2);
    }
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSubmitEdit = async () => {
    if (!sessionId) return;
    if (!validateStep1()) {
      setCurrentStep(1);
      return;
    }

    try {
      setIsSubmitting(true);

      const isValidUUID = (str?: string): boolean => {
        if (!str) return false;
        return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          str,
        );
      };

      const practitionerId = isValidUUID(selectedCoachId)
        ? selectedCoachId
        : undefined;
      const coachNip =
        selectedCoachNip ||
        (!isValidUUID(selectedCoachId) ? selectedCoachId : undefined);

      let clientNip = assignedPegawai?.nip;
      let notes = existingSession?.notes || "";
      const pesertaPayload: PesertaInput[] = [];

      if (tipeSesi === "1-on-group") {
        if (groupPesertaList.length > 0) {
          clientNip = groupPesertaList[0].nip;
          groupPesertaList.forEach((p, idx) => {
            if (p.nip) {
              pesertaPayload.push({
                nip: p.nip,
                nama:
                  p.nama_lengkap_gelar ||
                  p.full_name ||
                  p.name ||
                  `Pegawai ${idx + 1}`,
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
        const singlePegawai = assignedPegawai;
        if (singlePegawai && singlePegawai.nip) {
          clientNip = singlePegawai.nip;
          pesertaPayload.push({
            nip: singlePegawai.nip,
            nama:
              singlePegawai.nama_lengkap_gelar ||
              singlePegawai.full_name ||
              singlePegawai.name ||
              "Pegawai",
            jabatan: singlePegawai.jabatan,
            unit_kerja: singlePegawai.unit_kerja || singlePegawai.unit,
            satuan_kerja: singlePegawai.satuan_kerja,
            role_in_session: "utama",
          });
        }
      }

      await updateSession(sessionId, {
        title: topik.trim(),
        topic: topik.trim(),
        objective: tujuan.trim(),
        type: jenisKegiatan,
        session_format: tipeSesi,
        practitioner_id: practitionerId,
        practitioner_nip: coachNip || undefined,
        client_nip: clientNip || undefined,
        atasan_nip: atasanNip.trim(),
        atasan_nama: atasanLangsung.trim(),
        atasan_jabatan: jabatanAtasan.trim(),
        notes: notes || undefined,
        peserta: pesertaPayload.length > 0 ? pesertaPayload : undefined,
      });

      showToast(
        "Perubahan sesi berhasil disimpan dan diajukan kembali ke Pendamping untuk verifikasi!",
      );
      setTimeout(() => {
        router.push(detailHref);
      }, 650);
    } catch (err) {
      showToast(
        err instanceof Error
          ? `Gagal memperbarui sesi: ${err.message}`
          : "Terjadi kesalahan saat menyimpan perubahan sesi.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh w-full bg-[#f7f9fb] text-[#0f172a] font-sans antialiased selection:bg-[#0a2540] selection:text-white flex flex-col justify-between">
      {/* 1. Top Navigation Bar */}
      <AppNavbar />

      {/* 2. Hero Section */}
      <SesiBaruHero
        title="Edit Data Sesi"
        subtitle="Perbarui informasi pegawai, pendamping, pejabat penilai, jenis kegiatan, atau topik pengembangan sesi."
        breadcrumbLabel="Edit Sesi"
        detailHref={detailHref}
      />

      {/* 3. Main Content */}
      <main className="full mx-auto px-4 sm:px-8 lg:px-16 xl:px-24 -mt-12 relative z-20 flex flex-col gap-4 pb-16 flex-1 w-full">
        {loading ? (
          <div className="bg-white border border-[#e2e6eb] rounded-[12px] p-10 shadow-xs flex flex-col items-center justify-center gap-3">
            <Loader2 className="size-6 text-[#0a2540] animate-spin" />
            <p className="text-[13px] font-medium text-[#64748b]">
              Memuat data sesi untuk diedit...
            </p>
          </div>
        ) : loadError ? (
          <div className="bg-white border border-red-200 rounded-[12px] p-6 shadow-xs flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <AlertCircle className="size-5 text-red-600 shrink-0 mt-0.5" />
              <div className="flex flex-col gap-1">
                <h2 className="text-sm font-bold text-red-800">
                  Gagal memuat data sesi
                </h2>
                <p className="text-xs text-red-600">{loadError}</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => void loadData()}
                className="h-8 px-3.5 rounded-lg bg-[#0a2540] hover:bg-[#13396b] text-white text-xs font-semibold cursor-pointer"
              >
                Coba Lagi
              </button>
              <Link
                href={detailHref}
                className="h-8 px-3.5 rounded-lg bg-white border border-[#e2e6eb] hover:bg-slate-50 text-[#334155] text-xs font-semibold inline-flex items-center"
              >
                Kembali ke Detail Sesi
              </Link>
            </div>
          </div>
        ) : !isAdmin ? (
          <div className="bg-amber-50 border border-amber-200 rounded-[12px] p-6 shadow-xs flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <ShieldAlert className="size-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="flex flex-col gap-1">
                <h2 className="text-sm font-bold text-amber-950">
                  Akses Edit Sesi Khusus Admin
                </h2>
                <p className="text-xs text-amber-900 leading-relaxed">
                  Hanya Admin atau Super Admin yang memiliki kewenangan untuk
                  mengubah data sesi yang sudah dibuat.
                </p>
              </div>
            </div>
            <div>
              <Link
                href={detailHref}
                className="h-8 px-3.5 rounded-lg bg-[#0a2540] hover:bg-[#13396b] text-white text-xs font-semibold inline-flex items-center"
              >
                Kembali ke Detail Sesi
              </Link>
            </div>
          </div>
        ) : !isDeclinedSession ? (
          <div className="bg-amber-50 border border-amber-200 rounded-[12px] p-6 shadow-xs flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <ShieldAlert className="size-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="flex flex-col gap-1">
                <h2 className="text-sm font-bold text-amber-950">
                  Sesi Tidak Dapat Diedit
                </h2>
                <p className="text-xs text-amber-900 leading-relaxed">
                  Selama berstatus menunggu, berlangsung, atau selesai, Admin
                  tidak dapat mengubah data sesi. Admin hanya dapat mengedit
                  sesi ketika <strong>ditolak oleh Coach / Mentor / Consultant</strong>.
                </p>
              </div>
            </div>
            <div>
              <Link
                href={detailHref}
                className="h-8 px-3.5 rounded-lg bg-[#0a2540] hover:bg-[#13396b] text-white text-xs font-semibold inline-flex items-center"
              >
                Kembali ke Detail Sesi
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Catatan Penolakan Pendamping (Referensi Edit Admin) */}
            {existingSession?.practitioner_note && (
              <div className="bg-red-50 border border-red-200 rounded-[10px] px-4 py-3 text-xs text-red-900 flex items-start gap-2.5 shadow-2xs">
                <AlertCircle className="size-4 text-red-600 shrink-0 mt-0.5" />
                <div className="flex flex-col gap-0.5">
                  <span className="font-bold text-red-950">
                    Catatan Penolakan{" "}
                    {existingSession.practitioner_decided_by || "Pendamping"}:
                  </span>
                  <span>&ldquo;{existingSession.practitioner_note}&rdquo;</span>
                </div>
              </div>
            )}

            {/* Stepper Card */}
            <SesiBaruStepper
              currentStep={currentStep}
              onStepClick={handleStepClick}
            />

            {/* Form Steps */}
            <div className="flex flex-col gap-4 pt-1">
              <div className="flex flex-col gap-4">
                {currentStep === 1 ? (
                  <Step1DataSesi
                    key="edit-step-1"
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
                    key="edit-step-2"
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
                      <ChevronLeft
                        className="size-3.5 text-[#334155]"
                        strokeWidth={2.5}
                      />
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
                      currentStep === 2 ? handleSubmitEdit : handleNextStep
                    }
                    disabled={isSubmitting}
                    className="h-[38px] sm:h-[36px] px-[18px] rounded-[8px] bg-[#0a2540] hover:bg-[#13396b] text-white text-[13px] font-medium flex items-center justify-center gap-[6px] transition-colors cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin" />
                        <span className="leading-[19.5px]">
                          Menyimpan Perubahan...
                        </span>
                      </>
                    ) : currentStep === 1 ? (
                      <>
                        <span className="leading-[19.5px]">
                          Lanjut ke Konfirmasi
                        </span>
                        <ChevronRight
                          className="size-3.5 text-white"
                          strokeWidth={2.5}
                        />
                      </>
                    ) : (
                      <>
                        <Save className="size-3.5 text-white" strokeWidth={2.2} />
                        <span className="leading-[19.5px]">
                          Simpan Perubahan
                        </span>
                      </>
                    )}
                  </motion.button>
                </div>
              </div>
            </div>
          </>
        )}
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

      {/* Toast Notification */}
      <SesiToast message={toastMessage} />

      {/* Footer */}
      <AppFooter onShowToast={showToast} />
    </div>
  );
}
