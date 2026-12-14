/**
 * SIK (Sistem Informasi Kepegawaian) API Client
 * Terintegrasi langsung dengan Master Data Kepegawaian Kementerian Perhubungan RI
 */

import { convertImageToWebp } from "@/lib/imageToWebp";

export interface SIKPegawai {
  nip: string;
  nama: string;
  gelar_depan?: string;
  gelar_belakang?: string;
  tempat_lahir?: string;
  tanggal_lahir?: string;
  jenis_kelamin?: string;
  agama?: string;
  status_perkawinan?: string;
  email_dinas?: string;
  email_pribadi?: string;
  no_hp?: string;
  status_kepegawaian?: string;
  pangkat?: string;
  golongan_ruang?: string;
  jabatan?: string;
  jenis_jabatan?: string;
  eselon?: string;
  unit_kerja?: string;
  sub_unit_kerja?: string;
  sub_unit_kerja_kode?: string;
  satuan_kerja?: string;
  instansi_induk?: string;
  lokasi_kerja?: string;
  pendidikan_terakhir?: string;
  jurusan?: string;
  nama_sekolah?: string;
  tahun_lulus?: number;
  foto_url?: string;
  atasan_langsung_nip?: string;
  atasan_langsung_nama?: string;
  atasan_langsung_jabatan?: string;
  masa_kerja_tahun?: number;
  masa_kerja_bulan?: number;
  system_role?: string;
  is_coach?: boolean;
  is_mentor?: boolean;
  is_consultant?: boolean;
  is_practitioner_available?: boolean;
  certificates_count?: number;
}

export interface PractitionerCertificate {
  id: string;
  nip: string;
  user_id?: string;
  title: string;
  description: string;
  file_name: string;
  file_url: string;
  file_size: number;
  mime_type?: string;
  created_at?: string;
}

export interface PegawaiPractitionerInfo {
  nip: string;
  nama: string;
  unit_kerja: string;
  jabatan?: string;
  is_registered?: boolean;
  is_coach: boolean;
  is_mentor: boolean;
  is_consultant: boolean;
  is_practitioner_available: boolean;
  certificates: PractitionerCertificate[];
}

export interface AvailablePractitioner {
  id: string;
  nip: string;
  nama: string;
  full_name: string;
  email?: string;
  jabatan?: string;
  pangkat_golongan?: string;
  unit_kerja?: string;
  sub_unit_kerja?: string;
  satuan_kerja?: string;
  status_kepegawaian?: string;
  avatar_url?: string;
  system_role?: string;
  is_coach: boolean;
  is_mentor: boolean;
  is_consultant: boolean;
  is_practitioner_available: boolean;
  certificates: PractitionerCertificate[];
}

export function resolveBackendFileUrl(fileUrl: string): string {
  if (!fileUrl) return "";
  if (/^https?:\/\//i.test(fileUrl)) return fileUrl;
  const envUrl =
    process.env.NEXT_PUBLIC_API_URL ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    "http://localhost:8080/api/v1";
  const origin = envUrl.replace(/\/api\/v1\/?$/, "").replace(/\/$/, "");
  const cleanPath = fileUrl.startsWith("/") ? fileUrl : `/${fileUrl}`;
  return `${origin}${cleanPath}`;
}

function getApiUrl(endpoint: string): string {
  const envUrl =
    process.env.NEXT_PUBLIC_API_URL ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    "http://localhost:8080/api/v1";

  const cleanBase = envUrl.replace(/\/$/, "");
  const base = cleanBase.endsWith("/api/v1") ? cleanBase : `${cleanBase}/api/v1`;
  const cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  return `${base}${cleanEndpoint}`;
}

function getAuthHeader(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const token =
    localStorage.getItem("auth_token") ||
    localStorage.getItem("token") ||
    localStorage.getItem("cmc_token");
  if (!token) return {};
  return { Authorization: `Bearer ${token}` };
}

/**
 * Mengambil data pegawai SIK berdasarkan NIP
 */
export async function fetchSikPegawai(nip: string): Promise<SIKPegawai | null> {
  if (!nip) return null;
  try {
    const res = await fetch(getApiUrl(`/sik/pegawai/${encodeURIComponent(nip)}`), {
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeader(),
      },
    });
    if (!res.ok) return null;
    const body = await res.json();
    return body.data || null;
  } catch (err) {
    console.error("Gagal memuat data pegawai SIK:", err);
    return null;
  }
}

/**
 * Mengambil profil SIK dari user yang sedang login
 */
export async function fetchMySikProfile(): Promise<SIKPegawai | null> {
  try {
    const res = await fetch(getApiUrl("/sik/me"), {
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeader(),
      },
    });
    if (!res.ok) return null;
    const body = await res.json();
    return body.data || null;
  } catch (err) {
    console.error("Gagal memuat profil SIK user:", err);
    return null;
  }
}

/**
 * Memaksa sinkronisasi profil user atau master data dengan SIK Kemenhub
 */
export async function syncMyProfileWithSIK(): Promise<any | null> {
  const authHeader = getAuthHeader();
  if (!authHeader.Authorization) {
    return null;
  }
  try {
    const res = await fetch(getApiUrl("/users/sync-sik"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeader,
      },
    });
    if (!res.ok) return null;
    const body = await res.json();
    if (body.data && typeof window !== "undefined") {
      localStorage.setItem("user", JSON.stringify(body.data));
      localStorage.setItem("cmc_user", JSON.stringify(body.data));
    }
    return body.data || null;
  } catch (err) {
    console.error("Gagal sinkronisasi data user dengan SIK:", err);
    return null;
  }
}

export interface UnitSyncResult {
  unit_kerja_id: string;
  unit_kerja_nama: string;
  total_pegawai: number;
  success: boolean;
  message: string;
}

export interface SIKSyncData {
  total_pegawai: number;
  source: string;
  synced_at: string;
  message?: string;
  units?: UnitSyncResult[];
}

/**
 * Sinkronisasi Master Data Pegawai SIK Kemenhub (System Master Sync)
 * Mendukung sinkronisasi berdasarkan 1 hingga maksimal 5 kantor/unit kerja secara bersamaan
 */
export async function syncMasterSIK(
  unitKerjaIds?: string[],
  unitKerjaNames?: string[]
): Promise<{
  success: boolean;
  message: string;
  data?: SIKSyncData;
}> {
  if (unitKerjaIds && unitKerjaIds.length > 5) {
    return {
      success: false,
      message: "Maksimal 5 kantor untuk disinkronkan secara bersamaan",
    };
  }

  try {
    const payload: { unit_kerja_ids?: string[]; unit_kerja_names?: string[] } = {};
    if (unitKerjaIds && unitKerjaIds.length > 0) {
      payload.unit_kerja_ids = unitKerjaIds;
    }
    if (unitKerjaNames && unitKerjaNames.length > 0) {
      payload.unit_kerja_names = unitKerjaNames;
    }

    const res = await fetch(getApiUrl("/sik/sync"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeader(),
      },
      body: Object.keys(payload).length > 0 ? JSON.stringify(payload) : undefined,
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        success: false,
        message: body?.message || `Gagal sinkronisasi master SIK (${res.status})`,
      };
    }
    return {
      success: true,
      message: body?.message || "Master data SIK Kemenhub berhasil disinkronkan",
      data: body?.data,
    };
  } catch (err: any) {
    console.error("Gagal sinkronisasi master data SIK:", err);
    return {
      success: false,
      message: "Gagal menghubungi server SIK. Pastikan server backend sedang aktif.",
    };
  }
}

export interface SIKSummaryStats {
  total: number;
  pns_count: number;
  pppk_count: number;
  units_count: number;
}

export interface SIKPegawaiSearchResult {
  items: SIKPegawai[];
  total: number;
  page?: number;
  limit?: number;
  total_pages?: number;
  has_prev?: boolean;
  has_next?: boolean;
  stats?: SIKSummaryStats;
}

/**
 * Pencarian & pagination pegawai di SIK berdasarkan nama, NIP, jabatan, unit kerja, atau sub unit kerja
 */
export async function searchSikPegawai(
  query: string,
  limit = 20,
  offset = 0,
  unitKerja = "",
  subUnitKerja = "",
  satuanKerja = "",
  status = "",
  options?: {
    page?: number;
    includeStats?: boolean;
    structuralOnly?: boolean;
    signal?: AbortSignal;
  }
): Promise<SIKPegawaiSearchResult> {
  try {
    const clampedLimit = Math.min(100, Math.max(1, limit));
    const params = new URLSearchParams({
      q: query,
      limit: clampedLimit.toString(),
    });
    if (options?.page && options.page > 0) {
      params.append("page", options.page.toString());
    } else {
      params.append("offset", Math.max(0, offset).toString());
    }
    if (options?.includeStats) params.append("include_stats", "true");
    if (options?.structuralOnly) params.append("structural_only", "true");
    if (unitKerja && unitKerja !== "all") params.append("unit_kerja", unitKerja);
    if (subUnitKerja && subUnitKerja !== "all") params.append("sub_unit_kerja", subUnitKerja);
    if (satuanKerja && satuanKerja !== "all") params.append("satuan_kerja", satuanKerja);
    if (status && status !== "all") params.append("status", status);

    const res = await fetch(getApiUrl(`/sik/pegawai?${params.toString()}`), {
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeader(),
      },
      signal: options?.signal,
    });
    if (!res.ok) return { items: [], total: 0 };
    const body = await res.json();
    const data = body.data || {};
    return {
      items: data.items || [],
      total: data.total || 0,
      page: data.page,
      limit: data.limit,
      total_pages: data.total_pages,
      has_prev: data.has_prev,
      has_next: data.has_next,
      stats: data.stats,
    };
  } catch (err: any) {
    if (err?.name === "AbortError") {
      throw err;
    }
    console.error("Gagal melakukan pencarian pegawai SIK:", err);
    return { items: [], total: 0 };
  }
}

export interface SIKSyncChangeItem {
  nip: string;
  nama: string;
  unit_kerja: string;
  action: "INSERT" | "UPDATE" | string;
  changed_fields?: string[];
  details: string;
}

export interface SIKUnitSyncSummary {
  unit_kerja_id: string;
  unit_kerja_nama: string;
  total_pegawai: number;
  inserted: number;
  updated: number;
  unchanged: number;
  failed: number;
  success: boolean;
  message: string;
}

export interface SIKSyncHistoryItem {
  id: string;
  sync_type: string;
  status: "SUCCESS" | "PARTIAL" | "FAILED" | string;
  triggered_by_nip?: string;
  triggered_by_name: string;
  source: string;
  target_units: string[];
  total_fetched: number;
  total_inserted: number;
  total_updated: number;
  total_unchanged: number;
  total_failed: number;
  duration_ms: number;
  message?: string;
  error_message?: string;
  unit_summaries?: SIKUnitSyncSummary[];
  changes_log?: SIKSyncChangeItem[];
  created_at: string;
}

/**
 * Mengambil riwayat sinkronisasi data SIK
 */
export async function fetchSikSyncHistories(
  limit = 20,
  offset = 0,
  status = ""
): Promise<{ items: SIKSyncHistoryItem[]; total: number }> {
  try {
    const params = new URLSearchParams({
      limit: limit.toString(),
      offset: offset.toString(),
    });
    if (status && status !== "all") params.append("status", status);

    const res = await fetch(getApiUrl(`/sik/sync-history?${params.toString()}`), {
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeader(),
      },
    });
    if (!res.ok) return { items: [], total: 0 };
    const body = await res.json();
    return {
      items: body.data?.items || [],
      total: body.data?.total || 0,
    };
  } catch (err) {
    console.error("Gagal memuat riwayat sinkronisasi SIK:", err);
    return { items: [], total: 0 };
  }
}

/**
 * Mengambil detail riwayat sinkronisasi SIK beserta log perubahan
 */
export async function fetchSikSyncHistoryDetail(
  id: string
): Promise<SIKSyncHistoryItem | null> {
  if (!id) return null;
  try {
    const res = await fetch(getApiUrl(`/sik/sync-history/${encodeURIComponent(id)}`), {
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeader(),
      },
    });
    if (!res.ok) return null;
    const body = await res.json();
    return body.data || null;
  } catch (err) {
    console.error("Gagal memuat detail riwayat sinkronisasi SIK:", err);
    return null;
  }
}

export interface ResetPasswordResult {
  nip: string;
  nama: string;
  password_default: string;
  role?: string;
  email?: string;
}

/**
 * Mereset kata sandi pegawai menjadi NIP agar dapat login langsung
 */
export async function resetPegawaiPassword(
  nip: string
): Promise<{ success: boolean; message: string; data?: ResetPasswordResult }> {
  const cleanNIP = nip.trim();
  if (!cleanNIP) {
    throw new Error("NIP pegawai wajib diisi");
  }

  try {
    const res = await fetch(getApiUrl(`/sik/pegawai/${encodeURIComponent(cleanNIP)}/reset-password`), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeader(),
      },
    });

    const body = await res.json();
    if (!res.ok || body.success === false) {
      throw new Error(body.message || body.errors || "Gagal mereset kata sandi pegawai");
    }

    return {
      success: true,
      message: body.message || "Kata sandi pegawai berhasil di-reset menjadi NIP",
      data: body.data,
    };
  } catch (err: any) {
    console.error("Error mereset kata sandi pegawai:", err);
    throw err;
  }
}

export interface PegawaiRoleInfo {
  nip: string;
  nama: string;
  unit_kerja: string;
  role: string;
  role_label?: string;
  is_registered: boolean;
  unit_admins_count: number;
  target_admin_quota: number;
}

/**
 * Mengambil informasi peran aktif sistem dan statistik kuota admin unit kerja
 */
export async function fetchPegawaiRoleInfo(
  nip: string
): Promise<PegawaiRoleInfo | null> {
  const cleanNIP = nip.trim();
  if (!cleanNIP) return null;

  try {
    const res = await fetch(getApiUrl(`/sik/pegawai/${encodeURIComponent(cleanNIP)}/role`), {
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeader(),
      },
    });
    if (!res.ok) return null;
    const body = await res.json();
    return body.data || null;
  } catch (err) {
    console.error("Gagal memuat peran pegawai:", err);
    return null;
  }
}

/**
 * Memperbarui peran sistem pegawai (misalnya menjadikan Admin Unit Kerja)
 */
export async function updatePegawaiRole(
  nip: string,
  role: string
): Promise<{ success: boolean; message: string; data?: PegawaiRoleInfo }> {
  const cleanNIP = nip.trim();
  if (!cleanNIP) {
    throw new Error("NIP pegawai wajib diisi");
  }

  try {
    const res = await fetch(getApiUrl(`/sik/pegawai/${encodeURIComponent(cleanNIP)}/role`), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeader(),
      },
      body: JSON.stringify({ role }),
    });

    const body = await res.json();
    if (!res.ok || body.success === false) {
      throw new Error(body.message || body.errors || "Gagal memperbarui peran pegawai");
    }

    return {
      success: true,
      message: body.message || "Peran pegawai berhasil diperbarui",
      data: body.data,
    };
  } catch (err: any) {
    console.error("Error memperbarui peran pegawai:", err);
    throw err;
  }
}

export interface SIKPegawaiLookupItem {
  pegawai: SIKPegawai;
  already_exists: boolean;
  name_matched: boolean;
}

export interface SIKPegawaiLookupResult {
  items: SIKPegawaiLookupItem[];
  total: number;
  source: string;
  searched_scope: string;
  hint?: string;
}

/**
 * Mencari kandidat pegawai secara langsung (live) di SIK Kemenhub berdasarkan NIP dan/atau Nama
 */
export async function lookupSikPegawaiLive(params: {
  nip?: string;
  nama?: string;
  unit_kerja?: string;
}): Promise<{
  success: boolean;
  message: string;
  data?: SIKPegawaiLookupResult;
}> {
  const nip = (params.nip || "").trim();
  const nama = (params.nama || "").trim();
  const unit_kerja =
    params.unit_kerja && params.unit_kerja !== "all"
      ? params.unit_kerja.trim()
      : "";

  if (!nip && !nama) {
    return {
      success: false,
      message: "Masukkan NIP atau Nama pegawai untuk mencari di SIK.",
    };
  }

  try {
    const res = await fetch(getApiUrl("/sik/pegawai/lookup"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeader(),
      },
      body: JSON.stringify({
        nip: nip || undefined,
        nama: nama || undefined,
        unit_kerja: unit_kerja || undefined,
      }),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || body?.success === false) {
      return {
        success: false,
        message:
          body?.message ||
          `Gagal mencari pegawai di SIK Kemenhub (${res.status})`,
      };
    }
    return {
      success: true,
      message: body?.message || "Pencarian SIK selesai",
      data: body?.data,
    };
  } catch (err) {
    console.error("Gagal melakukan lookup pegawai SIK live:", err);
    return {
      success: false,
      message:
        "Gagal menghubungi server SIK. Pastikan server backend sedang aktif.",
    };
  }
}

export interface SIKIndividualSyncItem {
  pegawai: SIKPegawai;
  action: "INSERT" | "UPDATE" | "UNCHANGED" | string;
  changed_fields?: string[];
}

export interface SIKIndividualSyncFailedItem {
  nip?: string;
  nama?: string;
  reason: string;
}

export interface SIKIndividualSyncResult {
  synced: SIKIndividualSyncItem[];
  failed?: SIKIndividualSyncFailedItem[];
  total_synced: number;
  total_inserted: number;
  total_updated: number;
  total_unchanged: number;
  source: string;
  synced_at: string;
  message: string;
  history_id?: string;
}

/**
 * Menyinkronkan / menambahkan pegawai tertentu berdasarkan NIP dan/atau Nama dari SIK ke aplikasi
 */
export async function syncSikPegawaiIndividual(params: {
  nip?: string;
  nama?: string;
  nips?: string[];
  unit_kerja?: string;
}): Promise<{
  success: boolean;
  message: string;
  data?: SIKIndividualSyncResult;
}> {
  const nip = (params.nip || "").trim();
  const nama = (params.nama || "").trim();
  const nips = (params.nips || []).map((n) => n.trim()).filter(Boolean);
  const unit_kerja =
    params.unit_kerja && params.unit_kerja !== "all"
      ? params.unit_kerja.trim()
      : "";

  if (!nip && !nama && nips.length === 0) {
    return {
      success: false,
      message: "NIP atau Nama pegawai wajib diisi untuk sinkronisasi.",
    };
  }

  try {
    const res = await fetch(getApiUrl("/sik/pegawai/sync"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeader(),
      },
      body: JSON.stringify({
        nip: nip || undefined,
        nama: nama || undefined,
        nips: nips.length > 0 ? nips : undefined,
        unit_kerja: unit_kerja || undefined,
      }),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || body?.success === false) {
      return {
        success: false,
        message:
          body?.message ||
          `Gagal menyinkronkan pegawai dari SIK (${res.status})`,
      };
    }
    return {
      success: true,
      message: body?.message || "Pegawai berhasil disinkronkan dari SIK",
      data: body?.data,
    };
  } catch (err) {
    console.error("Gagal sinkronisasi individu pegawai SIK:", err);
    return {
      success: false,
      message:
        "Gagal menghubungi server SIK. Pastikan server backend sedang aktif.",
    };
  }
}

/**
 * Mengambil penetapan praktisi (Coach, Mentor, Consultant), ketersediaan, dan sertifikat pegawai
 */
export async function fetchPegawaiPractitionerInfo(
  nip: string,
): Promise<PegawaiPractitionerInfo | null> {
  if (!nip) return null;
  try {
    const res = await fetch(
      getApiUrl(`/sik/pegawai/${encodeURIComponent(nip)}/practitioner`),
      {
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeader(),
        },
      },
    );
    if (!res.ok) return null;
    const body = await res.json();
    return body?.data || null;
  } catch (err) {
    console.error("Gagal memuat informasi praktisi pegawai:", err);
    return null;
  }
}

/**
 * Menetapkan atau mengubah peran praktisi (Coach, Mentor, Consultant) pegawai
 */
export async function updatePegawaiPractitioner(
  nip: string,
  payload: {
    is_coach: boolean;
    is_mentor: boolean;
    is_consultant: boolean;
    is_practitioner_available?: boolean;
  },
): Promise<{
  success: boolean;
  message: string;
  data?: PegawaiPractitionerInfo;
}> {
  try {
    const res = await fetch(
      getApiUrl(`/sik/pegawai/${encodeURIComponent(nip)}/practitioner`),
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeader(),
        },
        body: JSON.stringify(payload),
      },
    );
    const body = await res.json().catch(() => null);
    if (!res.ok || body?.success === false) {
      return {
        success: false,
        message:
          body?.message ||
          `Gagal menyimpan penetapan praktisi (${res.status})`,
      };
    }
    return {
      success: true,
      message: body?.message || "Penetapan praktisi berhasil disimpan",
      data: body?.data,
    };
  } catch (err) {
    console.error("Gagal memperbarui penetapan praktisi:", err);
    return {
      success: false,
      message: "Gagal menghubungi server. Pastikan backend sedang aktif.",
    };
  }
}

/**
 * Mengunggah satu sertifikat praktisi lengkap dengan judul & deskripsi
 */
export async function uploadPractitionerCertificate(
  nip: string,
  params: { title: string; description: string; file: File },
): Promise<{
  success: boolean;
  message: string;
  data?: PractitionerCertificate;
}> {
  try {
    const optimizedFile = await convertImageToWebp(params.file, {
      maxWidth: 1800,
      maxHeight: 1800,
      quality: 0.85,
    });
    const formData = new FormData();
    formData.append("title", params.title.trim());
    formData.append("description", params.description.trim());
    formData.append("file", optimizedFile);

    const res = await fetch(
      getApiUrl(`/sik/pegawai/${encodeURIComponent(nip)}/certificates`),
      {
        method: "POST",
        headers: {
          ...getAuthHeader(),
        },
        body: formData,
      },
    );
    const body = await res.json().catch(() => null);
    if (!res.ok || body?.success === false) {
      return {
        success: false,
        message:
          body?.message || `Gagal mengunggah sertifikat (${res.status})`,
      };
    }
    return {
      success: true,
      message: body?.message || "Sertifikat berhasil diunggah",
      data: body?.data,
    };
  } catch (err) {
    console.error("Gagal mengunggah sertifikat praktisi:", err);
    return {
      success: false,
      message: "Gagal mengunggah sertifikat ke server.",
    };
  }
}

/**
 * Menghapus sertifikat praktisi tertentu
 */
export async function deletePractitionerCertificate(
  nip: string,
  certId: string,
): Promise<{ success: boolean; message: string }> {
  try {
    const res = await fetch(
      getApiUrl(
        `/sik/pegawai/${encodeURIComponent(nip)}/certificates/${encodeURIComponent(certId)}`,
      ),
      {
        method: "DELETE",
        headers: {
          ...getAuthHeader(),
        },
      },
    );
    const body = await res.json().catch(() => null);
    if (!res.ok || body?.success === false) {
      return {
        success: false,
        message: body?.message || `Gagal menghapus sertifikat (${res.status})`,
      };
    }
    return {
      success: true,
      message: body?.message || "Sertifikat berhasil dihapus",
    };
  } catch (err) {
    console.error("Gagal menghapus sertifikat praktisi:", err);
    return {
      success: false,
      message: "Gagal menghubungi server untuk menghapus sertifikat.",
    };
  }
}

/**
 * Mengubah status ketersediaan (Tersedia / Belum Tersedia) untuk user yang sedang login
 */
export async function updateMyPractitionerAvailability(
  available: boolean,
): Promise<{
  success: boolean;
  message: string;
  data?: Record<string, unknown>;
}> {
  try {
    const res = await fetch(getApiUrl("/users/me/availability"), {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeader(),
      },
      body: JSON.stringify({ is_practitioner_available: available }),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || body?.success === false) {
      return {
        success: false,
        message:
          body?.message ||
          `Gagal memperbarui status ketersediaan (${res.status})`,
      };
    }
    return {
      success: true,
      message: body?.message || "Status ketersediaan berhasil diperbarui",
      data: body?.data,
    };
  } catch (err) {
    console.error("Gagal mengubah ketersediaan praktisi:", err);
    return {
      success: false,
      message: "Gagal menghubungi server untuk memperbarui status.",
    };
  }
}

/**
 * Mengambil daftar Coach / Mentor / Consultant yang berstatus Tersedia
 */
export async function fetchAvailablePractitioners(params: {
  type?: "coaching" | "mentoring" | "counseling" | "";
  q?: string;
  unit_kerja?: string;
  limit?: number;
}): Promise<{ items: AvailablePractitioner[]; total: number }> {
  try {
    const qs = new URLSearchParams();
    if (params.type) qs.set("type", params.type);
    if (params.q && params.q.trim()) qs.set("q", params.q.trim());
    if (params.unit_kerja && params.unit_kerja.trim())
      qs.set("unit_kerja", params.unit_kerja.trim());
    qs.set("limit", String(params.limit || 100));

    const res = await fetch(
      getApiUrl(`/practitioners/available?${qs.toString()}`),
      {
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeader(),
        },
      },
    );
    if (!res.ok) return { items: [], total: 0 };
    const body = await res.json();
    const data = body?.data;
    if (data && Array.isArray(data.items)) {
      return {
        items: data.items,
        total: typeof data.total === "number" ? data.total : data.items.length,
      };
    }
    return { items: [], total: 0 };
  } catch (err) {
    console.error("Gagal memuat praktisi tersedia:", err);
    return { items: [], total: 0 };
  }
}

export interface PractitionerImportRowResult {
  row: number;
  nip: string;
  nama?: string;
  roles?: string[];
  status: "success" | "failed" | "skipped";
  message: string;
}

export interface PractitionerImportSummary {
  total_rows: number;
  success_count: number;
  failed_count: number;
  skipped_count: number;
  results: PractitionerImportRowResult[];
}

export function getPractitionerImportTemplateUrl(): string {
  return getApiUrl("/sik/practitioners/import-template");
}

export async function importPractitionersExcel(
  file: File,
): Promise<{
  success: boolean;
  message: string;
  data?: PractitionerImportSummary;
}> {
  const formData = new FormData();
  formData.append("file", file);

  try {
    const res = await fetch(getApiUrl("/sik/practitioners/import-excel"), {
      method: "POST",
      headers: {
        ...getAuthHeader(),
      },
      body: formData,
    });
    const body = await res.json();
    if (!res.ok || body.success === false) {
      return {
        success: false,
        message: body.message || "Gagal mengimpor data Coach dari Excel",
      };
    }
    return {
      success: true,
      message: body.message || "Impor Excel selesai diproses",
      data: body.data,
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || "Terjadi kesalahan jaringan saat mengunggah Excel",
    };
  }
}




