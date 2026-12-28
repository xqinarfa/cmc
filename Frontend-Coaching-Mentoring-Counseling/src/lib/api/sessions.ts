// API Client untuk modul Sesi — menghubungkan ke backend Go REST API

import { convertImageToWebp } from "@/lib/imageToWebp";
import { BASE_PATH, withBasePath } from "@/lib/basePath";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";

// ─── Types (sesuai response JSON dari backend Go) ───────────────────────────

export interface ApiUser {
  id: string;
  nip: string;
  email: string;
  full_name: string;
  role: string;
  phone?: string;
  avatar_url?: string;
  provider?: string;
  is_active?: boolean;
  gelar_depan?: string;
  gelar_belakang?: string;
  nama_lengkap_gelar?: string;
  tempat_lahir?: string;
  tanggal_lahir?: string;
  jenis_kelamin?: string;
  agama?: string;
  jabatan?: string;
  jenis_jabatan?: string;
  unit_kerja?: string;
  sub_unit_kerja?: string;
  sub_unit_kerja_kode?: string;
  satuan_kerja?: string;
  instansi_induk?: string;
  eselon?: string;
  status_kepegawaian?: string;
  pendidikan_terakhir?: string;
  pangkat_golongan?: string;
  atasan_langsung_nip?: string;
  atasan_langsung_nama?: string;
  atasan_langsung_jabatan?: string;
  masa_kerja_tahun?: number;
  masa_kerja_bulan?: number;
  is_coach?: boolean;
  is_mentor?: boolean;
  is_consultant?: boolean;
  is_practitioner_available?: boolean;
  sik_synced_at?: string;
}

export interface UpdateUserProfileInput {
  full_name?: string;
  email?: string;
  phone?: string;
  avatar_url?: string;
  gelar_depan?: string;
  gelar_belakang?: string;
  tempat_lahir?: string;
  tanggal_lahir?: string;
  jenis_kelamin?: string;
  agama?: string;
  jabatan?: string;
  jenis_jabatan?: string;
  pangkat_golongan?: string;
  unit_kerja?: string;
  sub_unit_kerja?: string;
  satuan_kerja?: string;
  eselon?: string;
  pendidikan_terakhir?: string;
}

export interface ApiSessionPeserta {
  id: string;
  session_id: string;
  user_id?: string;
  nip: string;
  nama: string;
  email?: string;
  jabatan?: string;
  unit_kerja?: string;
  satuan_kerja?: string;
  role_in_session?: string; // 'utama' | 'anggota'
  is_moderator?: boolean;   // Maks. 1 peserta moderator khusus pada sesi ini
  current_jp?: number;
  target_jp?: number;
  status?: string;
  hasil_coaching?: string;
  hasil_tindak_lanjut?: string;
  hasil_dampak_kinerja?: string;
  hasil_submitted_at?: string;
  created_at?: string;
  updated_at?: string;
}

export interface ApiSessionPertemuanPesertaCatatan {
  id: string;
  session_id: string;
  session_pertemuan_id: string;
  session_peserta_id?: string;
  nip: string;
  nama: string;
  durasi_menit?: number;
  tujuan?: string;
  identifikasi_kebutuhan?: string;
  area_pengembangan?: string;
  pembahasan?: string;
  kesepakatan_solusi?: string;
  umpan_balik?: string;
  rencana_tindak_lanjut?: string;
  target_waktu?: string;
  action_learning_files?: string;
  bukti_foto_files?: string;
  jp_collected?: number;
  status: string; // 'draft' | 'pending' | 'completed' | 'verified'
  verified_by_nip?: string;
  verified_by_nama?: string;
  verified_at?: string;
  catatan_verifikasi?: string;
  created_at?: string;
  updated_at?: string;
}

export interface ApiSessionPertemuan {
  id: string;
  session_id: string;
  meeting_number: number;
  title: string;
  scheduled_date?: string;
  meeting_type?: string;
  location?: string;
  status: string;
  catatan_list?: ApiSessionPertemuanPesertaCatatan[];
  created_at?: string;
  updated_at?: string;
}

export interface ApiMeeting {
  id: string;
  session_id: string;
  meeting_number: number;
  title: string;
  scheduled_date?: string;   // ISO 8601
  meeting_type?: string;     // "online" | "offline" | "hybrid"
  location?: string;
  summary?: string;
  jp_collected?: number;
  status: string;            // "draft" | "completed" | "pending"
  created_at: string;
  updated_at: string;
}

export interface ApiSessionActivityLog {
  id: string;
  session_id: string;
  category:
    | "pembuatan_sesi"
    | "peserta_moderator"
    | "pertemuan"
    | "laporan_peserta"
    | "pelaksanaan"
    | "verifikasi"
    | string;
  action: string;
  title: string;
  description?: string;
  actor_user_id?: string;
  actor_nip?: string;
  actor_name?: string;
  actor_role?: string;
  target_type?: string;
  target_id?: string;
  target_label?: string;
  metadata?: string;
  created_at: string;
}

export interface ApiSessionChatRead {
  id: string;
  message_id: string;
  session_id: string;
  reader_id: string;
  reader_nip?: string;
  reader_name: string;
  reader_role: string;
  read_at: string;
}

export interface ApiSessionChatPollOption {
  id: string;
  text: string;
}

export interface ApiSessionChatPollVote {
  id: string;
  message_id: string;
  session_id: string;
  option_id: string;
  voter_id: string;
  voter_nip?: string;
  voter_name: string;
  voter_role: string;
  created_at: string;
}

export interface ApiSessionChatStar {
  id: string;
  message_id: string;
  session_id: string;
  user_id: string;
  created_at: string;
}

export interface ApiToggleChatStarResult {
  message_id: string;
  is_starred: boolean;
  star_count: number;
}

export interface ApiSessionChatMessage {
  id: string;
  session_id: string;
  sender_id: string;
  sender_nip?: string;
  sender_name: string;
  sender_role: string;
  message_type?: "text" | "document" | "media" | "poll" | string;
  content: string;
  attachment_url?: string;
  attachment_name?: string;
  attachment_mime?: string;
  attachment_size?: number;
  poll_question?: string;
  poll_options?: string; // JSON array of ApiSessionChatPollOption
  poll_allow_multiple?: boolean;
  is_pinned?: boolean;
  pinned_at?: string;
  pinned_by_name?: string;
  edited_at?: string;
  is_deleted?: boolean;
  deleted_at?: string;
  deleted_by_name?: string;
  reads: ApiSessionChatRead[];
  poll_votes?: ApiSessionChatPollVote[];
  stars?: ApiSessionChatStar[];
  created_at: string;
}

export interface ApiChatReadReceiptEvent {
  session_id: string;
  message_ids: string[];
  reader_id: string;
  reader_nip?: string;
  reader_name: string;
  reader_role: string;
  read_at: string;
}

export interface ApiChatOnlineParticipant {
  user_id: string;
  user_name: string;
  user_role: string;
}

export interface ApiChatPresencePayload {
  session_id: string;
  online_count: number;
  online_users: ApiChatOnlineParticipant[];
}

export interface ApiSessionCertificate {
  id: string;
  session_id: string;
  session_peserta_id?: string;
  peserta_nip: string;
  peserta_nama: string;
  peserta_jabatan?: string;
  peserta_unit_kerja?: string;
  recipient_role?: string;
  certificate_code: string;
  certificate_number: string;
  verification_hash: string;
  session_type: string;
  session_title: string;
  practitioner_name?: string;
  practitioner_nip?: string;
  verifikator_name?: string;
  verifikator_nip?: string;
  jp_earned: number;
  issued_at: string;
  status: "VALID" | "REVOKED" | string;
  scan_count: number;
  last_scanned_at?: string;
  created_at?: string;
  updated_at?: string;
}

export interface ApiSession {
  id: string;
  client_id: string;
  practitioner_id?: string;
  type: string;              // "coaching" | "mentoring" | "counseling"
  status: string;            // "awaiting_practitioner" | "declined" | "pending" | "rejected" | "confirmed" | "completed" | "cancelled"
  title?: string;
  topic?: string;
  objective?: string;
  session_format?: string;   // "1-on-1" | "1-on-group"
  token?: string;
  current_jp?: number;
  practitioner_current_jp?: number;
  target_jp?: number;
  progress_note?: string;
  alert_type?: string;       // "amber" | "red"
  alert_text?: string;
  alert_author?: string;
  notes?: string;
  practitioner_decision?: "accepted" | "declined" | string;
  practitioner_note?: string;
  practitioner_decided_at?: string;
  practitioner_decided_by?: string;
  hasil_coaching?: string;
  hasil_tindak_lanjut?: string;
  hasil_dampak_kinerja?: string;
  hasil_submitted_at?: string;
  hasil_submitted_by?: string;
  hasil_submitted_nip?: string;
  atasan_nip?: string;
  atasan_nama?: string;
  atasan_jabatan?: string;
  scheduled_at?: string;     // ISO 8601
  duration_minutes?: number;
  peserta_list?: ApiSessionPeserta[];
  pertemuan_list?: ApiSessionPertemuan[];
  meetings?: ApiMeeting[];
  activity_logs?: ApiSessionActivityLog[];
  practitioner?: ApiUser;
  client?: ApiUser & {
    atasan_langsung_nip?: string;
    atasan_langsung_nama?: string;
    atasan_langsung_jabatan?: string;
  };
  created_at: string;
  updated_at: string;
}

export interface PesertaInput {
  nip: string;
  nama: string;
  email?: string;
  jabatan?: string;
  unit_kerja?: string;
  satuan_kerja?: string;
  role_in_session?: string;
}

export interface BookSessionInput {
  practitioner_id: string;
  practitioner_nip?: string;
  type: string;
  title?: string;
  topic?: string;
  objective?: string;
  session_format?: string;
  client_nip?: string;
  atasan_nip?: string;
  atasan_nama?: string;
  atasan_jabatan?: string;
  notes?: string;
  scheduled_at?: string;
  duration_minutes?: number;
  peserta?: PesertaInput[];
}

export interface CatatPertemuanPesertaInput {
  session_pertemuan_id?: string;
  pertemuan_ke?: number;
  nip: string;
  nama: string;
  tanggal?: string;
  waktu?: string;
  durasi_menit?: number;
  moda?: string;
  lokasi?: string;
  tujuan?: string;
  identifikasi_kebutuhan?: string;
  area_pengembangan?: string;
  pembahasan: string;
  kesepakatan_solusi?: string;
  umpan_balik?: string;
  rencana_tindak_lanjut?: string;
  target_waktu?: string;
  action_learning_files?: string;
  bukti_foto_files?: string;
  jp_collected?: number;
  status?: string;
}

export interface AddMeetingInput {
  meeting_number?: number;
  title: string;
  scheduled_date?: string;
  meeting_type?: string;
  location?: string;
  summary?: string;
  jp_collected?: number;
  status?: string;
}

// ─── Auth Helper ─────────────────────────────────────────────────────────────

function getAuthToken(): string {
  if (typeof window === "undefined") return "";
  return (
    localStorage.getItem("auth_token") ||
    localStorage.getItem("cmc_token") ||
    ""
  );
}

function authHeaders(): HeadersInit {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${getAuthToken()}`,
  };
}

// ─── Generic Fetcher ─────────────────────────────────────────────────────────

async function apiFetch<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...authHeaders(),
      ...(options?.headers || {}),
    },
  });

  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      message = body.error || body.message || message;
    } catch {
      // ignore JSON parse error
    }

    // Handle token expired (401)
    if (
      res.status === 401 &&
      (message.toLowerCase().includes("token has expired") ||
        message.toLowerCase().includes("expired") ||
        message.toLowerCase().includes("unauthorized"))
    ) {
      const refreshToken =
        typeof window !== "undefined"
          ? localStorage.getItem("refresh_token") ||
            localStorage.getItem("cmc_refresh_token")
          : null;

      if (refreshToken) {
        try {
          const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refresh_token: refreshToken }),
          });

          if (refreshRes.ok) {
            const refreshData = await refreshRes.json();
            const newAccess =
              refreshData.token ||
              refreshData.tokens?.access_token ||
              refreshData.data?.tokens?.access_token ||
              refreshData.data?.token;

            if (newAccess && typeof window !== "undefined") {
              localStorage.setItem("auth_token", newAccess);
              localStorage.setItem("cmc_token", newAccess);
              localStorage.setItem("token", newAccess);
              document.cookie = `auth_token=${newAccess}; path=/; max-age=86400; SameSite=Lax`;

              if (refreshData.tokens?.refresh_token) {
                localStorage.setItem("refresh_token", refreshData.tokens.refresh_token);
                localStorage.setItem("cmc_refresh_token", refreshData.tokens.refresh_token);
              }

              // Retry original request with newly issued token
              const retryRes = await fetch(`${API_BASE}${path}`, {
                ...options,
                headers: {
                  ...authHeaders(),
                  Authorization: `Bearer ${newAccess}`,
                  ...(options?.headers || {}),
                },
              });

              if (retryRes.ok) {
                if (retryRes.status === 204) return undefined as unknown as T;
                const retryJson = await retryRes.json();
                return (retryJson.data !== undefined ? retryJson.data : retryJson) as T;
              }
            }
          }
        } catch {
          // Refresh failed
        }
      }

      // If refresh failed or unavailable: clear invalid token and redirect to login
      // window.location.pathname menyertakan basePath (mis. /cmc), sedangkan
      // param redirect memakai path aplikasi (tanpa basePath) seperti router.
      const appPath =
        typeof window !== "undefined" && BASE_PATH && window.location.pathname.startsWith(BASE_PATH)
          ? window.location.pathname.slice(BASE_PATH.length) || "/"
          : typeof window !== "undefined"
            ? window.location.pathname
            : "";
      if (typeof window !== "undefined" && !appPath.startsWith("/login")) {
        localStorage.removeItem("auth_token");
        localStorage.removeItem("cmc_token");
        localStorage.removeItem("token");
        window.location.href = withBasePath(
          `/login?error=session_expired&redirect=${encodeURIComponent(
            appPath + window.location.search
          )}`
        );
      }
    }

    throw new Error(message);
  }

  // 204 No Content
  if (res.status === 204) return undefined as unknown as T;

  const json = await res.json();
  // Backend wraps response in { data: ... } or returns direct
  return (json.data !== undefined ? json.data : json) as T;
}

// ─── Session Endpoints ────────────────────────────────────────────────────────

export interface SessionAccessScope {
  level: "all" | "satuan_kerja" | "unit_kerja" | "sub_unit" | "mine" | string;
  label?: string;
  eselon_level?: number;
  satuan_kerja?: string;
  unit_kerja?: string;
  sub_unit_kerja?: string;
  sub_unit_kerja_kode?: string;
}

export interface PaginatedSessionsResponse {
  items: ApiSession[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
  access_scope?: SessionAccessScope;
}

export async function fetchSessions(filters?: {
  status?: string;
  type?: string;
  search?: string;
  scope?: "mine" | "hierarchy" | "all";
}): Promise<ApiSession[]> {
  const params = new URLSearchParams();
  if (filters?.status) params.set("status", filters.status);
  if (filters?.type) params.set("type", filters.type);
  if (filters?.search) params.set("search", filters.search);
  if (filters?.scope) params.set("scope", filters.scope);
  const qs = params.toString() ? `?${params.toString()}` : "";
  const result = await apiFetch<
    ApiSession[] | { sessions?: ApiSession[]; items?: ApiSession[] }
  >(`/sessions${qs}`);
  // Handle array, { sessions: [] }, or { items: [] }
  if (Array.isArray(result)) return result;
  if (result && typeof result === "object") {
    if (Array.isArray(result.items)) return result.items;
    if (Array.isArray(result.sessions)) return result.sessions;
  }
  return [];
}

/**
 * Mengambil daftar sesi secara terpaginasi dari backend (server-side limit, offset, filter & search)
 */
export async function fetchSessionsPaginated(params?: {
  page?: number;
  limit?: number;
  status?: string;
  type?: string;
  search?: string;
  sort?: string;
  scope?: "mine" | "hierarchy" | "all";
}): Promise<PaginatedSessionsResponse> {
  const page = Math.max(1, params?.page ?? 1);
  const limit = Math.min(100, Math.max(1, params?.limit ?? 5));

  const query = new URLSearchParams();
  query.set("page", String(page));
  query.set("limit", String(limit));

  if (params?.status && params.status !== "all" && params.status !== "semua") {
    query.set("status", params.status);
  }
  if (params?.type && params.type !== "all" && params.type !== "semua") {
    const lowerType = params.type.toLowerCase();
    const normalizedType =
      lowerType === "konseling" ? "counseling" : lowerType;
    query.set("type", normalizedType);
  }
  if (params?.search && params.search.trim()) {
    query.set("search", params.search.trim());
  }
  if (params?.sort && params.sort.trim()) {
    query.set("sort", params.sort.trim());
  }
  if (params?.scope) {
    query.set("scope", params.scope);
  }

  const result = await apiFetch<PaginatedSessionsResponse | ApiSession[]>(
    `/sessions?${query.toString()}`
  );

  // Fallback if backend returns plain array
  if (Array.isArray(result)) {
    const start = (page - 1) * limit;
    const sliced = result.slice(start, start + limit);
    return {
      items: sliced,
      total: result.length,
      page,
      limit,
      total_pages: Math.max(1, Math.ceil(result.length / limit)),
    };
  }

  return {
    items: Array.isArray(result?.items) ? result.items : [],
    total: typeof result?.total === "number" ? result.total : 0,
    page: typeof result?.page === "number" ? result.page : page,
    limit: typeof result?.limit === "number" ? result.limit : limit,
    total_pages:
      typeof result?.total_pages === "number"
        ? Math.max(1, result.total_pages)
        : 1,
    access_scope: result?.access_scope,
  };
}

export async function fetchSession(id: string): Promise<ApiSession> {
  return apiFetch<ApiSession>(`/sessions/${id}`);
}

export async function bookSession(
  input: BookSessionInput
): Promise<ApiSession> {
  return apiFetch<ApiSession>("/sessions", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateSessionStatus(
  id: string,
  status: string,
  notes?: string
): Promise<void> {
  await apiFetch<void>(`/sessions/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status, notes }),
  });
}

export interface SubmitHasilCoachingInput {
  hasil_coaching: string;
  hasil_tindak_lanjut?: string;
  hasil_dampak_kinerja?: string;
}

export async function submitHasilCoaching(
  sessionId: string,
  input: SubmitHasilCoachingInput
): Promise<ApiSession> {
  return apiFetch<ApiSession>(`/sessions/${sessionId}/hasil-coaching`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function addMeeting(
  sessionId: string,
  input: AddMeetingInput
): Promise<ApiMeeting> {
  return apiFetch<ApiMeeting>(`/sessions/${sessionId}/meetings`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateMeeting(
  sessionId: string,
  meetingId: string,
  input: Partial<AddMeetingInput>
): Promise<ApiMeeting> {
  return apiFetch<ApiMeeting>(`/sessions/${sessionId}/meetings/${meetingId}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteMeeting(
  sessionId: string,
  meetingId: string
): Promise<void> {
  await apiFetch<void>(`/sessions/${sessionId}/meetings/${meetingId}`, {
    method: "DELETE",
  });
}

export async function resendNotification(sessionId: string): Promise<void> {
  await apiFetch<void>(`/sessions/${sessionId}/resend-notification`, {
    method: "POST",
  });
}

// ─── Child: session_peserta Endpoints ────────────────────────────────────────

export async function fetchSessionPeserta(sessionId: string): Promise<ApiSessionPeserta[]> {
  const result = await apiFetch<ApiSessionPeserta[] | { data: ApiSessionPeserta[] }>(`/sessions/${sessionId}/peserta`);
  if (Array.isArray(result)) return result;
  if (result && typeof result === "object" && "data" in result) return (result as { data: ApiSessionPeserta[] }).data;
  return [];
}

export async function addSessionPeserta(sessionId: string, input: PesertaInput): Promise<ApiSessionPeserta> {
  return apiFetch<ApiSessionPeserta>(`/sessions/${sessionId}/peserta`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export interface UpdateSessionInput {
  title?: string;
  topic?: string;
  objective?: string;
  type?: string;
  session_format?: string;
  target_jp?: number;
  notes?: string;
  practitioner_id?: string;
  practitioner_nip?: string;
  client_nip?: string;
  atasan_nip?: string;
  atasan_nama?: string;
  atasan_jabatan?: string;
  peserta?: PesertaInput[];
}

export async function updateSession(
  sessionId: string,
  input: UpdateSessionInput
): Promise<ApiSession> {
  return apiFetch<ApiSession>(`/sessions/${sessionId}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function setSessionModerator(
  sessionId: string,
  pesertaId: string | null
): Promise<ApiSession> {
  return apiFetch<ApiSession>(`/sessions/${sessionId}/moderator`, {
    method: "PUT",
    body: JSON.stringify({ peserta_id: pesertaId }),
  });
}

// ─── Child: session_pertemuan Endpoints ──────────────────────────────────────

export async function fetchSessionPertemuan(sessionId: string): Promise<ApiSessionPertemuan[]> {
  const result = await apiFetch<ApiSessionPertemuan[] | { data: ApiSessionPertemuan[] }>(`/sessions/${sessionId}/pertemuan`);
  if (Array.isArray(result)) return result;
  if (result && typeof result === "object" && "data" in result) return (result as { data: ApiSessionPertemuan[] }).data;
  return [];
}

// ─── Child: session_pertemuan_peserta_catatan Endpoints ──────────────────────

export async function saveCatatanPertemuan(
  sessionId: string,
  input: CatatPertemuanPesertaInput
): Promise<ApiSessionPertemuanPesertaCatatan> {
  return apiFetch<ApiSessionPertemuanPesertaCatatan>(`/sessions/${sessionId}/catatan`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function fetchCatatanPertemuan(
  sessionId: string,
  pertemuanId: string
): Promise<ApiSessionPertemuanPesertaCatatan[]> {
  const result = await apiFetch<ApiSessionPertemuanPesertaCatatan[] | { data: ApiSessionPertemuanPesertaCatatan[] }>(
    `/sessions/${sessionId}/pertemuan/${pertemuanId}/catatan`
  );
  if (Array.isArray(result)) return result;
  if (result && typeof result === "object" && "data" in result) return (result as { data: ApiSessionPertemuanPesertaCatatan[] }).data;
  return [];
}

export async function deleteCatatanPertemuan(
  sessionId: string,
  pertemuanId: string,
  nip?: string
): Promise<void> {
  const qs = nip && nip.trim() ? `?nip=${encodeURIComponent(nip.trim())}` : "";
  await apiFetch<void>(
    `/sessions/${sessionId}/pertemuan/${pertemuanId}/catatan${qs}`,
    { method: "DELETE" }
  );
}

export async function fetchSessionActivities(
  sessionId: string,
  category?: string
): Promise<ApiSessionActivityLog[]> {
  const qs = category && category !== "semua" ? `?category=${encodeURIComponent(category)}` : "";
  const result = await apiFetch<ApiSessionActivityLog[] | { data: ApiSessionActivityLog[] }>(
    `/sessions/${sessionId}/activities${qs}`
  );
  if (Array.isArray(result)) return result;
  if (result && typeof result === "object" && "data" in result) {
    return (result as { data: ApiSessionActivityLog[] }).data;
  }
  return [];
}

// ─── Session Real-Time Live Chat / Diskusi Endpoints ────────────────────────

export async function fetchSessionChatMessages(
  sessionId: string
): Promise<ApiSessionChatMessage[]> {
  const result = await apiFetch<ApiSessionChatMessage[] | { data: ApiSessionChatMessage[] }>(
    `/sessions/${sessionId}/chat`
  );
  if (Array.isArray(result)) return result;
  if (result && typeof result === "object" && "data" in result) {
    return (result as { data: ApiSessionChatMessage[] }).data ?? [];
  }
  return [];
}

export function resolveChatAttachmentUrl(url?: string): string {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("blob:")) {
    return url;
  }
  const backendOrigin = API_BASE.replace(/\/api\/v1\/?$/, "");
  return `${backendOrigin}${url.startsWith("/") ? url : `/${url}`}`;
}

export async function sendSessionChatMessage(
  sessionId: string,
  content: string
): Promise<ApiSessionChatMessage> {
  return apiFetch<ApiSessionChatMessage>(`/sessions/${sessionId}/chat`, {
    method: "POST",
    body: JSON.stringify({ message_type: "text", content }),
  });
}

export async function sendSessionChatPoll(
  sessionId: string,
  input: {
    question: string;
    options: string[];
    allowMultiple?: boolean;
  }
): Promise<ApiSessionChatMessage> {
  return apiFetch<ApiSessionChatMessage>(`/sessions/${sessionId}/chat`, {
    method: "POST",
    body: JSON.stringify({
      message_type: "poll",
      poll_question: input.question,
      poll_options: input.options,
      poll_allow_multiple: Boolean(input.allowMultiple),
    }),
  });
}

export interface UploadedCatatanAttachment {
  name: string;
  url: string;
  mime_type?: string;
  size?: number;
}

export async function uploadCatatanFile(
  sessionId: string,
  file: File,
  kind: "action_learning" | "bukti_foto",
): Promise<UploadedCatatanAttachment> {
  const isVideo =
    file.type.startsWith("video/") ||
    /\.(mp4|webm|mov)$/i.test(file.name);

  if (isVideo && file.size > 25 * 1024 * 1024) {
    throw new Error("Ukuran file video maksimal 25 MB.");
  }
  if (!isVideo && file.size > 10 * 1024 * 1024) {
    throw new Error("Ukuran file maksimal 10 MB.");
  }

  const optimizedFile =
    kind === "bukti_foto" && !isVideo
      ? await convertImageToWebp(file, {
          maxWidth: 1600,
          maxHeight: 1600,
          quality: 0.85,
        })
      : file;

  const formData = new FormData();
  formData.append("file", optimizedFile);
  formData.append("kind", kind);

  const res = await fetch(`${API_BASE}/sessions/${sessionId}/catatan/upload`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getAuthToken()}`,
    },
    body: formData,
  });

  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      message = body.error || body.message || message;
    } catch {}
    throw new Error(message);
  }

  const body = await res.json();
  const data = body.data ?? body;
  return {
    name: data.name || optimizedFile.name,
    url: data.url || "",
    mime_type: data.mime_type,
    size: data.size,
  };
}

export async function uploadSessionChatFile(
  sessionId: string,
  file: File,
  kind: "media" | "document",
  caption?: string
): Promise<ApiSessionChatMessage> {
  const optimizedFile = await convertImageToWebp(file, {
    maxWidth: 1600,
    maxHeight: 1600,
    quality: 0.82,
  });
  const formData = new FormData();
  formData.append("file", optimizedFile);
  formData.append("kind", kind);
  if (caption && caption.trim()) {
    formData.append("content", caption.trim());
  }

  const res = await fetch(`${API_BASE}/sessions/${sessionId}/chat/upload`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getAuthToken()}`,
    },
    body: formData,
  });

  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      message = body.error || body.message || message;
    } catch {}
    throw new Error(message);
  }

  const body = await res.json();
  return (body.data ?? body) as ApiSessionChatMessage;
}

export async function updateSessionChatMessage(
  sessionId: string,
  messageId: string,
  content: string
): Promise<ApiSessionChatMessage> {
  return apiFetch<ApiSessionChatMessage>(`/sessions/${sessionId}/chat/${messageId}`, {
    method: "PUT",
    body: JSON.stringify({ content }),
  });
}

export async function deleteSessionChatMessage(
  sessionId: string,
  messageId: string
): Promise<ApiSessionChatMessage> {
  return apiFetch<ApiSessionChatMessage>(`/sessions/${sessionId}/chat/${messageId}`, {
    method: "DELETE",
  });
}

export async function togglePinSessionChatMessage(
  sessionId: string,
  messageId: string
): Promise<ApiSessionChatMessage> {
  return apiFetch<ApiSessionChatMessage>(`/sessions/${sessionId}/chat/${messageId}/pin`, {
    method: "POST",
  });
}

export async function toggleStarSessionChatMessage(
  sessionId: string,
  messageId: string
): Promise<ApiToggleChatStarResult> {
  return apiFetch<ApiToggleChatStarResult>(`/sessions/${sessionId}/chat/${messageId}/star`, {
    method: "POST",
  });
}

export async function voteSessionChatPoll(
  sessionId: string,
  messageId: string,
  optionId: string
): Promise<ApiSessionChatMessage> {
  return apiFetch<ApiSessionChatMessage>(`/sessions/${sessionId}/chat/${messageId}/vote`, {
    method: "POST",
    body: JSON.stringify({ option_id: optionId }),
  });
}

export async function markSessionChatRead(
  sessionId: string,
  messageIds?: string[]
): Promise<ApiChatReadReceiptEvent> {
  return apiFetch<ApiChatReadReceiptEvent>(`/sessions/${sessionId}/chat/read`, {
    method: "POST",
    body: JSON.stringify({ message_ids: messageIds ?? [] }),
  });
}

export interface ChatStreamCallbacks {
  onConnected?: (presence: ApiChatPresencePayload) => void;
  onMessage?: (message: ApiSessionChatMessage) => void;
  onMessageUpdated?: (message: ApiSessionChatMessage) => void;
  onReadReceipt?: (receipt: ApiChatReadReceiptEvent) => void;
  onPresence?: (presence: ApiChatPresencePayload) => void;
  onStatusChange?: (status: "connecting" | "live" | "reconnecting") => void;
}

/**
 * Connects to the real-time session discussion stream using native WebSocket
 * (backed by NATS Pub/Sub on the Go server) with automatic exponential-backoff
 * reconnect and seamless SSE fallback if WebSocket cannot be established.
 */
export function subscribeSessionChatStream(
  sessionId: string,
  callbacks: ChatStreamCallbacks
): () => void {
  let closed = false;
  let ws: WebSocket | null = null;
  let controller: AbortController | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let pingTimer: ReturnType<typeof setInterval> | null = null;
  let attempt = 0;
  let wsConsecutiveFailures = 0;

  const dispatchEvent = (eventName: string, parsed: unknown) => {
    if (!parsed) return;
    if (eventName === "connected") {
      callbacks.onConnected?.(parsed as ApiChatPresencePayload);
    } else if (eventName === "message") {
      callbacks.onMessage?.(parsed as ApiSessionChatMessage);
    } else if (eventName === "message_updated") {
      callbacks.onMessageUpdated?.(parsed as ApiSessionChatMessage);
    } else if (eventName === "read_receipt") {
      callbacks.onReadReceipt?.(parsed as ApiChatReadReceiptEvent);
    } else if (eventName === "presence") {
      callbacks.onPresence?.(parsed as ApiChatPresencePayload);
    }
  };

  const scheduleReconnect = () => {
    if (closed) return;
    attempt += 1;
    callbacks.onStatusChange?.("reconnecting");
    const delayMs = Math.min(5000, 1200 * attempt);
    retryTimer = setTimeout(() => {
      if (!closed) {
        connect();
      }
    }, delayMs);
  };

  const connectSSEFallback = async (token: string) => {
    controller = new AbortController();
    callbacks.onStatusChange?.(attempt === 0 ? "connecting" : "reconnecting");

    try {
      const res = await fetch(`${API_BASE}/sessions/${sessionId}/chat/stream`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "text/event-stream",
        },
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        throw new Error(`SSE stream failed with HTTP ${res.status}`);
      }

      attempt = 0;
      callbacks.onStatusChange?.("live");

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      while (!closed) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let sepIndex = buffer.indexOf("\n\n");
        while (sepIndex !== -1) {
          const rawBlock = buffer.slice(0, sepIndex).replace(/\r/g, "");
          buffer = buffer.slice(sepIndex + 2);

          let eventName = "message";
          const dataLines: string[] = [];
          for (const line of rawBlock.split("\n")) {
            if (!line || line.startsWith(":")) continue;
            if (line.startsWith("event:")) {
              eventName = line.slice(6).trim();
            } else if (line.startsWith("data:")) {
              dataLines.push(line.slice(5).trim());
            }
          }
          if (dataLines.length > 0) {
            try {
              dispatchEvent(eventName, JSON.parse(dataLines.join("\n")));
            } catch {}
          }
          sepIndex = buffer.indexOf("\n\n");
        }
      }
    } catch {
      // Disconnected — handled below
    }

    scheduleReconnect();
  };

  const connect = () => {
    if (closed) return;
    const token = getAuthToken();
    if (!token) {
      callbacks.onStatusChange?.("reconnecting");
      return;
    }

    // Prefer native WebSocket; fall back to SSE if WebSocket fails twice consecutively or isn't available
    const canUseWS =
      typeof window !== "undefined" &&
      typeof window.WebSocket === "function" &&
      wsConsecutiveFailures < 2;

    if (!canUseWS) {
      void connectSSEFallback(token);
      return;
    }

    callbacks.onStatusChange?.(attempt === 0 ? "connecting" : "reconnecting");
    let wsBase: string;
    if (/^https?:\/\//i.test(API_BASE)) {
      wsBase = API_BASE.replace(/^http:\/\//i, "ws://").replace(/^https:\/\//i, "wss://");
    } else if (/^wss?:\/\//i.test(API_BASE)) {
      wsBase = API_BASE;
    } else {
      const wsProto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const cleanPath = API_BASE.startsWith("/") ? API_BASE : `/${API_BASE}`;
      wsBase = `${wsProto}//${window.location.host}${cleanPath}`;
    }
    const wsUrl = `${wsBase}/sessions/${sessionId}/chat/ws?token=${encodeURIComponent(token)}`;

    let opened = false;
    try {
      const socket = new WebSocket(wsUrl);
      ws = socket;

      socket.onopen = () => {
        if (closed) {
          socket.close();
          return;
        }
        opened = true;
        attempt = 0;
        wsConsecutiveFailures = 0;
        callbacks.onStatusChange?.("live");
        if (pingTimer) clearInterval(pingTimer);
        pingTimer = setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) {
            try {
              socket.send(JSON.stringify({ type: "ping" }));
            } catch {}
          }
        }, 25000);
      };

      socket.onmessage = (ev) => {
        if (closed || typeof ev.data !== "string") return;
        try {
          const frame = JSON.parse(ev.data) as { type?: string; payload?: unknown };
          if (frame && frame.type) {
            dispatchEvent(frame.type, frame.payload);
          }
        } catch {}
      };

      socket.onerror = () => {
        // Closed handler handles reconnect / fallback
      };

      socket.onclose = () => {
        if (pingTimer) {
          clearInterval(pingTimer);
          pingTimer = null;
        }
        if (ws === socket) {
          ws = null;
        }
        if (closed) return;
        if (!opened) {
          wsConsecutiveFailures += 1;
        }
        scheduleReconnect();
      };
    } catch {
      wsConsecutiveFailures += 1;
      void connectSSEFallback(token);
    }
  };

  connect();

  return () => {
    closed = true;
    if (retryTimer) clearTimeout(retryTimer);
    if (pingTimer) clearInterval(pingTimer);
    if (ws) {
      try {
        ws.close();
      } catch {}
      ws = null;
    }
    if (controller) controller.abort();
  };
}

// ─── Unique Per-Participant Certificate & Public Barcode Tracking Endpoints ──

export async function fetchMyCertificates(): Promise<ApiSessionCertificate[]> {
  const result = await apiFetch<
    ApiSessionCertificate[] | { data: ApiSessionCertificate[] }
  >("/certificates");
  if (Array.isArray(result)) return result;
  if (result && typeof result === "object" && "data" in result) {
    return (result as { data: ApiSessionCertificate[] }).data ?? [];
  }
  return [];
}

export async function fetchSessionCertificates(
  sessionId: string
): Promise<ApiSessionCertificate[]> {
  const result = await apiFetch<
    ApiSessionCertificate[] | { data: ApiSessionCertificate[] }
  >(`/sessions/${sessionId}/certificates`);
  if (Array.isArray(result)) return result;
  if (result && typeof result === "object" && "data" in result) {
    return (result as { data: ApiSessionCertificate[] }).data ?? [];
  }
  return [];
}

/**
 * Public (no-auth) certificate verification endpoint triggered when scanning a barcode/QR code.
 */
export async function verifyCertificatePublic(
  code: string
): Promise<ApiSessionCertificate> {
  const res = await fetch(
    `${API_BASE}/certificates/verify/${encodeURIComponent(code.trim())}`,
    {
      method: "GET",
      headers: { Accept: "application/json" },
    }
  );
  if (!res.ok) {
    let message = `Sertifikat tidak ditemukan (HTTP ${res.status})`;
    try {
      const body = await res.json();
      message = body.error || body.message || message;
    } catch {}
    throw new Error(message);
  }
  const body = await res.json();
  return (body.data ?? body) as ApiSessionCertificate;
}

// ─── User / Practitioners Endpoints ──────────────────────────────────────────

export async function fetchPractitioners(role?: string): Promise<ApiUser[]> {
  const qs = role ? `?role=${encodeURIComponent(role)}` : "";
  const result = await apiFetch<ApiUser[] | { practitioners: ApiUser[] }>(
    `/users/practitioners${qs}`
  );
  if (Array.isArray(result)) return result;
  if (result && typeof result === "object" && "practitioners" in result)
    return (result as { practitioners: ApiUser[] }).practitioners ?? [];
  return [];
}

export async function fetchCurrentUser(): Promise<ApiUser> {
  return apiFetch<ApiUser>("/users/me");
}

export interface ApiEmployeeJPSummary {
  nip: string;
  nama?: string;
  year: number;
  month: string;
  monthly_jp: number;
  max_monthly_jp: number;
  remaining_monthly_jp: number;
  is_monthly_quota_reached: boolean;
  annual_jp: number;
  target_annual_jp: number;
  remaining_annual_jp: number;
  coaching_jp: number;
  mentoring_jp: number;
  counseling_jp: number;
  peserta_jp: number;
  practitioner_jp: number;
}

export async function fetchMyJpSummary(
  year?: number,
  month?: string
): Promise<ApiEmployeeJPSummary> {
  const qs = new URLSearchParams();
  if (year && year > 0) qs.set("year", String(year));
  if (month && month.trim()) qs.set("month", month.trim());
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return apiFetch<ApiEmployeeJPSummary>(`/users/me/jp-summary${suffix}`);
}

export async function fetchEmployeeJpSummaryByNip(
  nip: string,
  year?: number,
  month?: string
): Promise<ApiEmployeeJPSummary> {
  const qs = new URLSearchParams();
  if (year && year > 0) qs.set("year", String(year));
  if (month && month.trim()) qs.set("month", month.trim());
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return apiFetch<ApiEmployeeJPSummary>(
    `/pegawai/${encodeURIComponent(nip.trim())}/jp-summary${suffix}`
  );
}

export async function updateCurrentUserProfile(
  input: UpdateUserProfileInput
): Promise<ApiUser> {
  const updated = await apiFetch<ApiUser>("/users/me", {
    method: "PUT",
    body: JSON.stringify(input),
  });
  if (updated && typeof window !== "undefined") {
    localStorage.setItem("user", JSON.stringify(updated));
    localStorage.setItem("cmc_user", JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent("cmc_user_updated", { detail: updated }));
  }
  return updated;
}

// ─── Reporting Keaktifan Coaching & Reward Praktisi ─────────────────────────

export interface ApiSessionReportingSummary {
  year: number;
  month?: string;
  session_type?: string;
  total_sessions: number;
  ongoing_sessions: number;
  pending_sessions: number;
  completed_sessions: number;
  total_meetings: number;
  total_active_practitioners: number;
  total_active_participants: number;
  total_certificates: number;
  total_jp_earned: number;
}

export interface ApiPractitionerActivityRow {
  rank: number;
  nip: string;
  nama: string;
  jabatan?: string;
  unit_kerja?: string;
  roles: string;
  total_sessions: number;
  completed_sessions: number;
  ongoing_sessions: number;
  total_meetings: number;
  unique_participants: number;
  total_jp: number;
  total_certificates: number;
  reward_tier: string;
}

export interface ApiParticipantActivityRow {
  rank: number;
  nip: string;
  nama: string;
  jabatan?: string;
  unit_kerja?: string;
  total_sessions: number;
  completed_sessions: number;
  ongoing_sessions: number;
  total_meetings: number;
  total_jp: number;
  total_certificates: number;
}

export interface ApiUnitActivityRow {
  unit_kerja: string;
  total_sessions: number;
  completed_sessions: number;
  active_participants: number;
  total_jp: number;
}

export interface ApiSessionReporting {
  summary: ApiSessionReportingSummary;
  practitioner_leaderboard: ApiPractitionerActivityRow[];
  participant_leaderboard: ApiParticipantActivityRow[];
  unit_summary: ApiUnitActivityRow[];
}

export async function fetchSessionReporting(params?: {
  year?: number;
  month?: string;
  type?: string;
}): Promise<ApiSessionReporting> {
  const qs = new URLSearchParams();
  if (params?.year && params.year > 0) qs.set("year", String(params.year));
  if (params?.month && params.month.trim()) qs.set("month", params.month.trim());
  if (params?.type && params.type.trim()) qs.set("type", params.type.trim());
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return apiFetch<ApiSessionReporting>(`/sessions/reporting${suffix}`);
}
