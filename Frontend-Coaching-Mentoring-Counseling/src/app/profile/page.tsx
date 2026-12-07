"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  User,
  Mail,
  Phone,
  Building2,
  Briefcase,
  Award,
  GraduationCap,
  Calendar,
  MapPin,
  Save,
  RefreshCw,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Camera,
} from "lucide-react";
import { AppNavbar, AppFooter } from "@/components/common";
import {
  fetchCurrentUser,
  updateCurrentUserProfile,
  syncMyProfileWithSIK,
  ApiUser,
  UpdateUserProfileInput,
} from "@/lib/api";

interface ProfileFormState {
  full_name: string;
  gelar_depan: string;
  gelar_belakang: string;
  email: string;
  phone: string;
  avatar_url: string;
  tempat_lahir: string;
  tanggal_lahir: string;
  jenis_kelamin: string;
  agama: string;
  jabatan: string;
  jenis_jabatan: string;
  pangkat_golongan: string;
  eselon: string;
  pendidikan_terakhir: string;
  satuan_kerja: string;
  unit_kerja: string;
  sub_unit_kerja: string;
}

const EMPTY_FORM: ProfileFormState = {
  full_name: "",
  gelar_depan: "",
  gelar_belakang: "",
  email: "",
  phone: "",
  avatar_url: "",
  tempat_lahir: "",
  tanggal_lahir: "",
  jenis_kelamin: "",
  agama: "",
  jabatan: "",
  jenis_jabatan: "",
  pangkat_golongan: "",
  eselon: "",
  pendidikan_terakhir: "",
  satuan_kerja: "",
  unit_kerja: "",
  sub_unit_kerja: "",
};

function mapUserToForm(u: Partial<ApiUser>): ProfileFormState {
  return {
    full_name: u.full_name || "",
    gelar_depan: u.gelar_depan || "",
    gelar_belakang: u.gelar_belakang || "",
    email: u.email || "",
    phone: u.phone || "",
    avatar_url: u.avatar_url || "",
    tempat_lahir: u.tempat_lahir || "",
    tanggal_lahir: u.tanggal_lahir || "",
    jenis_kelamin: u.jenis_kelamin || "",
    agama: u.agama || "",
    jabatan: u.jabatan || "",
    jenis_jabatan: u.jenis_jabatan || "",
    pangkat_golongan: u.pangkat_golongan || "",
    eselon: u.eselon || "",
    pendidikan_terakhir: u.pendidikan_terakhir || "",
    satuan_kerja: u.satuan_kerja || "",
    unit_kerja: u.unit_kerja || "",
    sub_unit_kerja: u.sub_unit_kerja || "",
  };
}

function getInitials(name: string): string {
  if (!name) return "US";
  const parts = name
    .replace(/,\s*.*$/, "")
    .trim()
    .split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function formatRoleLabel(role?: string): { label: string; badgeClass: string } {
  const norm = (role || "pegawai").toLowerCase();
  if (norm === "super_admin" || norm === "superadmin") {
    return {
      label: "Super Admin",
      badgeClass: "bg-red-100 text-red-800 border-red-200",
    };
  }
  if (norm === "admin") {
    return {
      label: "Admin Unit",
      badgeClass: "bg-purple-100 text-purple-800 border-purple-200",
    };
  }
  return {
    label: "Pegawai",
    badgeClass: "bg-blue-100 text-blue-800 border-blue-200",
  };
}

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<ApiUser | null>(null);
  const [form, setForm] = useState<ProfileFormState>(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncingSIK, setIsSyncingSIK] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    title: string;
    message: string;
  } | null>(null);

  const loadProfile = useCallback(async () => {
    if (typeof window === "undefined") return;
    const token =
      localStorage.getItem("auth_token") ||
      localStorage.getItem("token") ||
      localStorage.getItem("cmc_token");

    if (!token) {
      router.replace("/login?redirect=/profile");
      return;
    }

    setLoading(true);
    try {
      const profile = await fetchCurrentUser();
      setUser(profile);
      setForm(mapUserToForm(profile));
      setAvatarError(false);
    } catch {
      const cached =
        localStorage.getItem("user") || localStorage.getItem("cmc_user");
      if (cached) {
        try {
          const parsed = JSON.parse(cached) as ApiUser;
          setUser(parsed);
          setForm(mapUserToForm(parsed));
        } catch {
          // ignore
        }
      }
      setFeedback({
        type: "error",
        title: "Gagal Memuat Profil",
        message:
          "Tidak dapat mengambil data profil terbaru dari server. Pastikan koneksi aktif.",
      });
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleFieldChange = (field: keyof ProfileFormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (field === "avatar_url") {
      setAvatarError(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!form.full_name.trim()) {
      setFeedback({
        type: "error",
        title: "Validasi Gagal",
        message: "Nama lengkap wajib diisi.",
      });
      return;
    }

    if (!form.email.trim() || !form.email.includes("@")) {
      setFeedback({
        type: "error",
        title: "Validasi Gagal",
        message: "Masukkan alamat email yang valid.",
      });
      return;
    }

    setIsSaving(true);
    try {
      const payload: UpdateUserProfileInput = {
        full_name: form.full_name.trim(),
        gelar_depan: form.gelar_depan.trim(),
        gelar_belakang: form.gelar_belakang.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        avatar_url: form.avatar_url.trim(),
        tempat_lahir: form.tempat_lahir.trim(),
        tanggal_lahir: form.tanggal_lahir.trim(),
        jenis_kelamin: form.jenis_kelamin.trim(),
        agama: form.agama.trim(),
        jabatan: form.jabatan.trim(),
        jenis_jabatan: form.jenis_jabatan.trim(),
        pangkat_golongan: form.pangkat_golongan.trim(),
        eselon: form.eselon.trim(),
        pendidikan_terakhir: form.pendidikan_terakhir.trim(),
        satuan_kerja: form.satuan_kerja.trim(),
        unit_kerja: form.unit_kerja.trim(),
        sub_unit_kerja: form.sub_unit_kerja.trim(),
      };

      const updated = await updateCurrentUserProfile(payload);
      setUser(updated);
      setForm(mapUserToForm(updated));
      setFeedback({
        type: "success",
        title: "Profil Berhasil Disimpan",
        message: "Perubahan informasi profil Anda telah diperbarui di sistem.",
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menyimpan perubahan profil.";
      setFeedback({
        type: "error",
        title: "Gagal Menyimpan Profil",
        message: msg,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSyncSIK = async () => {
    setFeedback(null);
    setIsSyncingSIK(true);
    try {
      const synced = await syncMyProfileWithSIK();
      if (synced) {
        setUser(synced);
        setForm(mapUserToForm(synced));
        setAvatarError(false);
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("cmc_user_updated", { detail: synced }),
          );
        }
        setFeedback({
          type: "success",
          title: "Sinkronisasi SIK Berhasil",
          message:
            "Data kepegawaian Anda berhasil disinkronkan dari Master SIK Kemenhub.",
        });
      } else {
        setFeedback({
          type: "error",
          title: "Sinkronisasi Tidak Tersedia",
          message:
            "Pastikan akun Anda memiliki NIP terdaftar di Master SIK Kemenhub.",
        });
      }
    } catch {
      setFeedback({
        type: "error",
        title: "Gagal Sinkronisasi SIK",
        message: "Terjadi kesalahan saat menyinkronkan data dari SIK.",
      });
    } finally {
      setIsSyncingSIK(false);
    }
  };

  const roleBadge = formatRoleLabel(user?.role);
  const displayTitleName = [
    form.gelar_depan.trim(),
    form.full_name.trim() || user?.full_name || "Pengguna CMC",
  ]
    .filter(Boolean)
    .join(" ")
    .concat(form.gelar_belakang.trim() ? `, ${form.gelar_belakang.trim()}` : "");

  return (
    <div className="min-h-dvh w-full bg-[#f7f9fb] text-[#0f172a] font-sans antialiased flex flex-col">
      <AppNavbar />

      <main className="flex-1 w-full max-w-[1140px] mx-auto px-4 sm:px-8 lg:px-12 py-8">
        {/* Back Link */}
        <div className="mb-5">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-[#0a2540] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Dashboard</span>
          </Link>
        </div>

        {/* Hero Profile Summary Card */}
        <div className="bg-gradient-to-r from-[#0a2540] via-[#10355c] to-[#1e3a5f] rounded-2xl p-6 sm:p-8 text-white shadow-lg mb-6 relative overflow-hidden">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4 sm:gap-5 min-w-0">
              <div className="size-16 sm:size-20 rounded-2xl bg-white/15 border-2 border-white/30 flex items-center justify-center text-white font-extrabold text-xl sm:text-2xl overflow-hidden shrink-0 shadow-md">
                {form.avatar_url && !avatarError ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={form.avatar_url}
                    alt={displayTitleName}
                    className="size-full object-cover"
                    onError={() => setAvatarError(true)}
                  />
                ) : (
                  <span>{getInitials(form.full_name || user?.full_name || "")}</span>
                )}
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${roleBadge.badgeClass}`}
                  >
                    <ShieldCheck className="w-3 h-3" />
                    {roleBadge.label}
                  </span>
                  {user?.status_kepegawaian && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/15 text-blue-100 border border-white/20">
                      {user.status_kepegawaian}
                    </span>
                  )}
                </div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white truncate">
                  {loading ? "Memuat Profil..." : displayTitleName}
                </h1>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs sm:text-sm text-blue-100/90">
                  {user?.nip && (
                    <span className="font-mono">NIP: {user.nip}</span>
                  )}
                  {(form.unit_kerja || user?.unit_kerja) && (
                    <span className="truncate">
                      {form.unit_kerja || user?.unit_kerja}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {user?.nip && (
              <button
                type="button"
                onClick={handleSyncSIK}
                disabled={isSyncingSIK || loading}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs sm:text-sm font-semibold transition-all cursor-pointer disabled:opacity-50 shrink-0"
              >
                <RefreshCw
                  className={`w-4 h-4 ${isSyncingSIK ? "animate-spin" : ""}`}
                />
                <span>
                  {isSyncingSIK ? "Menyinkronkan..." : "Sinkronkan Data SIK"}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`mb-6 p-4 rounded-xl border flex items-start gap-3 text-sm ${
              feedback.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-rose-50 border-rose-200 text-rose-900"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <div className="font-bold">{feedback.title}</div>
              <p className="text-xs sm:text-sm opacity-90 mt-0.5">
                {feedback.message}
              </p>
            </div>
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center shadow-xs">
            <div className="inline-block size-8 border-2 border-[#0a2540] border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-sm font-medium text-slate-600">
              Memuat informasi profil pengguna...
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Section 1: Informasi Pribadi & Kontak */}
            <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
                <div className="size-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-[#0a2540]">
                    Informasi Pribadi &amp; Kontak
                  </h2>
                  <p className="text-xs text-slate-500">
                    Perbarui identitas pribadi, email aktif, nomor telepon, dan foto profil Anda.
                  </p>
                </div>
              </div>

              <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                <div className="md:col-span-2">
                  <label
                    htmlFor="profile-full-name"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Nama Lengkap <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="profile-full-name"
                    type="text"
                    required
                    value={form.full_name}
                    onChange={(e) =>
                      handleFieldChange("full_name", e.target.value)
                    }
                    placeholder="Masukkan nama lengkap"
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-gelar-depan"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Gelar Depan
                  </label>
                  <input
                    id="profile-gelar-depan"
                    type="text"
                    value={form.gelar_depan}
                    onChange={(e) =>
                      handleFieldChange("gelar_depan", e.target.value)
                    }
                    placeholder="Contoh: Dr., Ir."
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-gelar-belakang"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Gelar Belakang
                  </label>
                  <input
                    id="profile-gelar-belakang"
                    type="text"
                    value={form.gelar_belakang}
                    onChange={(e) =>
                      handleFieldChange("gelar_belakang", e.target.value)
                    }
                    placeholder="Contoh: S.T., M.M."
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-email"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      Email <span className="text-rose-500">*</span>
                    </span>
                  </label>
                  <input
                    id="profile-email"
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => handleFieldChange("email", e.target.value)}
                    placeholder="nama@kemenhub.go.id"
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-phone"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>Nomor HP / Telepon</span>
                  </label>
                  <input
                    id="profile-phone"
                    type="text"
                    value={form.phone}
                    onChange={(e) => handleFieldChange("phone", e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-tempat-lahir"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>Tempat Lahir</span>
                  </label>
                  <input
                    id="profile-tempat-lahir"
                    type="text"
                    value={form.tempat_lahir}
                    onChange={(e) =>
                      handleFieldChange("tempat_lahir", e.target.value)
                    }
                    placeholder="Contoh: Jakarta"
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-tanggal-lahir"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>Tanggal Lahir</span>
                  </label>
                  <input
                    id="profile-tanggal-lahir"
                    type="date"
                    value={form.tanggal_lahir}
                    onChange={(e) =>
                      handleFieldChange("tanggal_lahir", e.target.value)
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-jenis-kelamin"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Jenis Kelamin
                  </label>
                  <select
                    id="profile-jenis-kelamin"
                    value={form.jenis_kelamin}
                    onChange={(e) =>
                      handleFieldChange("jenis_kelamin", e.target.value)
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                  >
                    <option value="">Pilih Jenis Kelamin</option>
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="profile-agama"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Agama
                  </label>
                  <input
                    id="profile-agama"
                    type="text"
                    value={form.agama}
                    onChange={(e) => handleFieldChange("agama", e.target.value)}
                    placeholder="Contoh: Islam, Kristen, Katolik, Hindu, Buddha"
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="profile-avatar-url"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    <Camera className="w-3.5 h-3.5 text-slate-400" />
                    <span>URL Foto Profil</span>
                  </label>
                  <input
                    id="profile-avatar-url"
                    type="url"
                    value={form.avatar_url}
                    onChange={(e) =>
                      handleFieldChange("avatar_url", e.target.value)
                    }
                    placeholder="https://..."
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>
              </div>
            </section>

            {/* Section 2: Informasi Kepegawaian & Instansi */}
            <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
                <div className="size-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-[#0a2540]">
                    Informasi Kepegawaian &amp; Instansi
                  </h2>
                  <p className="text-xs text-slate-500">
                    Data jabatan, pangkat, pendidikan, dan penempatan unit kerja Anda.
                  </p>
                </div>
              </div>

              <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    NIP{" "}
                    <span className="text-slate-400 font-normal">
                      (terkunci sesuai akun SIK)
                    </span>
                  </label>
                  <input
                    type="text"
                    value={user?.nip || "-"}
                    disabled
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-100 text-slate-500 rounded-xl border border-slate-200 cursor-not-allowed"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-pendidikan"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
                    <span>Pendidikan Terakhir</span>
                  </label>
                  <input
                    id="profile-pendidikan"
                    type="text"
                    value={form.pendidikan_terakhir}
                    onChange={(e) =>
                      handleFieldChange("pendidikan_terakhir", e.target.value)
                    }
                    placeholder="Contoh: S-1, S-2, S-3"
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-jabatan"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                    <span>Jabatan</span>
                  </label>
                  <input
                    id="profile-jabatan"
                    type="text"
                    value={form.jabatan}
                    onChange={(e) =>
                      handleFieldChange("jabatan", e.target.value)
                    }
                    placeholder="Contoh: Analis SDM Aparatur Ahli Muda"
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-jenis-jabatan"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Jenis Jabatan
                  </label>
                  <input
                    id="profile-jenis-jabatan"
                    type="text"
                    value={form.jenis_jabatan}
                    onChange={(e) =>
                      handleFieldChange("jenis_jabatan", e.target.value)
                    }
                    placeholder="Contoh: Struktural, Fungsional, Pelaksana"
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-pangkat"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    <Award className="w-3.5 h-3.5 text-slate-400" />
                    <span>Pangkat / Golongan</span>
                  </label>
                  <input
                    id="profile-pangkat"
                    type="text"
                    value={form.pangkat_golongan}
                    onChange={(e) =>
                      handleFieldChange("pangkat_golongan", e.target.value)
                    }
                    placeholder="Contoh: Penata Tk. I (III/d)"
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-eselon"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Eselon
                  </label>
                  <input
                    id="profile-eselon"
                    type="text"
                    value={form.eselon}
                    onChange={(e) =>
                      handleFieldChange("eselon", e.target.value)
                    }
                    placeholder="Contoh: III.a, IV.a, Non Eselon"
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="profile-satker"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Satuan Kerja (Eselon I)
                  </label>
                  <input
                    id="profile-satker"
                    type="text"
                    value={form.satuan_kerja}
                    onChange={(e) =>
                      handleFieldChange("satuan_kerja", e.target.value)
                    }
                    placeholder="Contoh: Badan Pengembangan Sumber Daya Manusia Perhubungan"
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-unit"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Unit Kerja / Kantor
                  </label>
                  <input
                    id="profile-unit"
                    type="text"
                    value={form.unit_kerja}
                    onChange={(e) =>
                      handleFieldChange("unit_kerja", e.target.value)
                    }
                    placeholder="Contoh: Pusat Pengembangan SDM Aparatur Perhubungan"
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-sub-unit"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Sub Unit Kerja
                  </label>
                  <input
                    id="profile-sub-unit"
                    type="text"
                    value={form.sub_unit_kerja}
                    onChange={(e) =>
                      handleFieldChange("sub_unit_kerja", e.target.value)
                    }
                    placeholder="Contoh: Bagian Umum"
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                  />
                </div>
              </div>
            </section>

            {/* Action Bar */}
            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => user && setForm(mapUserToForm(user))}
                disabled={isSaving}
                className="px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                Reset Perubahan
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#0a2540] hover:bg-[#143a66] text-white text-sm font-bold shadow-md transition-all cursor-pointer disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <div className="size-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Simpan Perubahan</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </main>

      <AppFooter />
    </div>
  );
}
