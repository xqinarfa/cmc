package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
	userdomain "github.com/kalanara/cmc-backend/internal/modules/user/domain"
)

type SessionType string

const (
	TypeCoaching   SessionType = "coaching"
	TypeMentoring  SessionType = "mentoring"
	TypeCounseling SessionType = "counseling"

	// Aturan Resmi Kredit JP & Pertemuan Sesi/Bulanan:
	// 1 pertemuan = 2 JP, maksimal 2 pertemuan per sesi (4 JP/sesi) dan maksimal 2 pertemuan per bulan (4 JP/bulan),
	// serta maksimal 4 JP per orang per bulan yang dapat disetujui untuk sertifikat lintas sesi.
	JPPerMeeting          = 2
	MaxMeetingsPerMonth   = 2
	MaxMeetingsPerSession = 2
	MaxSessionJP          = JPPerMeeting * MaxMeetingsPerSession // 4 JP per sesi
	MaxMonthlyJPPerPerson = JPPerMeeting * MaxMeetingsPerMonth   // 4 JP per orang per bulan lintas sesi
	AnnualTargetJP        = 20                                   // Target JP tahunan pegawai (SKP)
)

// EmployeeJPSummary represents an employee's official monthly & annual JP progress
// calculated across all Verifikator-approved sessions (both as Peserta and as Coach/Mentor/Consultant).
type EmployeeJPSummary struct {
	NIP                   string `json:"nip"`
	Nama                  string `json:"nama,omitempty"`
	Year                  int    `json:"year"`
	Month                 string `json:"month"` // YYYY-MM (WIB)
	MonthlyJP             int    `json:"monthly_jp"`
	MaxMonthlyJP          int    `json:"max_monthly_jp"`
	RemainingMonthlyJP    int    `json:"remaining_monthly_jp"`
	IsMonthlyQuotaReached bool   `json:"is_monthly_quota_reached"`
	AnnualJP              int    `json:"annual_jp"`
	TargetAnnualJP        int    `json:"target_annual_jp"`
	RemainingAnnualJP     int    `json:"remaining_annual_jp"`
	CoachingJP            int    `json:"coaching_jp"`
	MentoringJP           int    `json:"mentoring_jp"`
	CounselingJP          int    `json:"counseling_jp"`
	PesertaJP             int    `json:"peserta_jp"`
	PractitionerJP        int    `json:"practitioner_jp"`
}

type SessionStatus string

const (
	StatusAwaitingPractitioner      SessionStatus = "awaiting_practitioner"       // menunggu verifikasi kesediaan Coach/Mentor/Consultant
	StatusDeclined                  SessionStatus = "declined"                    // ditolak Coach/Mentor/Consultant dengan catatan
	StatusAwaitingParticipantResult SessionStatus = "awaiting_participant_result" // sesi selesai dilaksanakan, menunggu peserta mengisi hasil coaching
	StatusPending                   SessionStatus = "pending"                     // menunggu persetujuan akhir Verifikator
	StatusConfirmed                 SessionStatus = "confirmed"                   // diterima Coach/Mentor/Consultant & sedang berlangsung
	StatusCompleted            SessionStatus = "completed"             // disetujui Verifikator & selesai
	StatusCancelled            SessionStatus = "cancelled"             // dibatalkan
	StatusRejected             SessionStatus = "rejected"              // dikembalikan Verifikator untuk revisi
)

// SessionPeserta represents child session_peserta
type SessionPeserta struct {
	ID            uuid.UUID  `json:"id" gorm:"type:uuid;primaryKey"`
	SessionID     uuid.UUID  `json:"session_id" gorm:"column:session_id;type:uuid;not null;index"`
	UserID        *uuid.UUID `json:"user_id,omitempty" gorm:"column:user_id;type:uuid;index"`
	NIP           string     `json:"nip" gorm:"column:nip;type:varchar(50);not null;index"`
	Nama          string     `json:"nama" gorm:"column:nama;type:varchar(255);not null"`
	Email         string     `json:"email,omitempty" gorm:"column:email;type:varchar(255)"`
	Jabatan       string     `json:"jabatan,omitempty" gorm:"column:jabatan;type:varchar(255)"`
	UnitKerja     string     `json:"unit_kerja,omitempty" gorm:"column:unit_kerja;type:varchar(255)"`
	SatuanKerja   string     `json:"satuan_kerja,omitempty" gorm:"column:satuan_kerja;type:varchar(255)"`
	RoleInSession string     `json:"role_in_session" gorm:"column:role_in_session;type:varchar(50);default:'peserta'"` // 'utama', 'anggota'
	IsModerator   bool       `json:"is_moderator" gorm:"column:is_moderator;not null;default:false"`                   // Maksimal 1 moderator per sesi (khusus sesi ini)
	CurrentJP          int        `json:"current_jp" gorm:"column:current_jp;default:0"`
	TargetJP           int        `json:"target_jp" gorm:"column:target_jp;default:4"`
	Status             string     `json:"status" gorm:"column:status;type:varchar(50);default:'active'"`
	HasilCoaching      string     `json:"hasil_coaching,omitempty" gorm:"column:hasil_coaching;type:text;default:''"`
	HasilTindakLanjut  string     `json:"hasil_tindak_lanjut,omitempty" gorm:"column:hasil_tindak_lanjut;type:text;default:''"`
	HasilDampakKinerja string     `json:"hasil_dampak_kinerja,omitempty" gorm:"column:hasil_dampak_kinerja;type:text;default:''"`
	HasilSubmittedAt   *time.Time `json:"hasil_submitted_at,omitempty" gorm:"column:hasil_submitted_at"`
	CreatedAt          time.Time  `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt     time.Time  `json:"updated_at" gorm:"autoUpdateTime"`
}

func (SessionPeserta) TableName() string {
	return "session_peserta"
}

// SessionPertemuanPesertaCatatan represents child session_pertemuan_peserta_catatan
type SessionPertemuanPesertaCatatan struct {
	ID                    uuid.UUID  `json:"id" gorm:"type:uuid;primaryKey"`
	SessionID             uuid.UUID  `json:"session_id" gorm:"column:session_id;type:uuid;not null;index"`
	SessionPertemuanID    uuid.UUID  `json:"session_pertemuan_id" gorm:"column:session_pertemuan_id;type:uuid;not null;index"`
	SessionPesertaID      *uuid.UUID `json:"session_peserta_id,omitempty" gorm:"column:session_peserta_id;type:uuid;index"`
	NIP                   string     `json:"nip" gorm:"column:nip;type:varchar(50);not null;index"`
	Nama                  string     `json:"nama" gorm:"column:nama;type:varchar(255);not null"`
	DurasiMenit           int        `json:"durasi_menit,omitempty" gorm:"column:durasi_menit;default:120"`
	Tujuan                string     `json:"tujuan,omitempty" gorm:"column:tujuan;type:text"`
	IdentifikasiKebutuhan string     `json:"identifikasi_kebutuhan,omitempty" gorm:"column:identifikasi_kebutuhan;type:text"`
	AreaPengembangan      string     `json:"area_pengembangan,omitempty" gorm:"column:area_pengembangan;type:text"`
	Pembahasan            string     `json:"pembahasan,omitempty" gorm:"column:pembahasan;type:text"`
	KesepakatanSolusi     string     `json:"kesepakatan_solusi,omitempty" gorm:"column:kesepakatan_solusi;type:text"`
	UmpanBalik            string     `json:"umpan_balik,omitempty" gorm:"column:umpan_balik;type:text"`
	RencanaTindakLanjut   string     `json:"rencana_tindak_lanjut,omitempty" gorm:"column:rencana_tindak_lanjut;type:text"`
	TargetWaktu           string     `json:"target_waktu,omitempty" gorm:"column:target_waktu;type:varchar(100)"`
	ActionLearningFiles   string     `json:"action_learning_files,omitempty" gorm:"column:action_learning_files;type:text"`
	BuktiFotoFiles        string     `json:"bukti_foto_files,omitempty" gorm:"column:bukti_foto_files;type:text"`
	JPCollected           int        `json:"jp_collected" gorm:"column:jp_collected;default:2"`
	Status                string     `json:"status" gorm:"column:status;type:varchar(50);default:'completed'"` // 'draft', 'pending', 'completed', 'verified'
	VerifiedByNIP         string     `json:"verified_by_nip,omitempty" gorm:"column:verified_by_nip;type:varchar(50)"`
	VerifiedByNama        string     `json:"verified_by_nama,omitempty" gorm:"column:verified_by_nama;type:varchar(255)"`
	VerifiedAt            *time.Time `json:"verified_at,omitempty" gorm:"column:verified_at"`
	CatatanVerifikasi     string     `json:"catatan_verifikasi,omitempty" gorm:"column:catatan_verifikasi;type:text"`
	CreatedAt             time.Time  `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt             time.Time  `json:"updated_at" gorm:"autoUpdateTime"`
}

func (SessionPertemuanPesertaCatatan) TableName() string {
	return "session_pertemuan_peserta_catatan"
}

// SessionPertemuan represents child session_pertemuan
type SessionPertemuan struct {
	ID            uuid.UUID                        `json:"id" gorm:"type:uuid;primaryKey"`
	SessionID     uuid.UUID                        `json:"session_id" gorm:"type:uuid;not null;index"`
	MeetingNumber int                              `json:"meeting_number" gorm:"not null"`
	Title         string                           `json:"title" gorm:"type:varchar(255);not null"`
	ScheduledDate string                           `json:"scheduled_date" gorm:"type:varchar(100)"`
	MeetingType   string                           `json:"meeting_type" gorm:"type:varchar(50);default:'Luring'"`
	Location      string                           `json:"location" gorm:"type:varchar(255)"`
	Status        string                           `json:"status" gorm:"type:varchar(50);default:'scheduled'"`
	CatatanList   []SessionPertemuanPesertaCatatan `json:"catatan_list,omitempty" gorm:"foreignKey:SessionPertemuanID"`
	CreatedAt     time.Time                        `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt     time.Time                        `json:"updated_at" gorm:"autoUpdateTime"`
}

func (SessionPertemuan) TableName() string {
	return "session_pertemuan"
}

// Meeting represents individual meeting items within a coaching/mentoring session (retained for backward compatibility)
type Meeting struct {
	ID            uuid.UUID `json:"id" gorm:"type:uuid;primaryKey"`
	SessionID     uuid.UUID `json:"session_id" gorm:"type:uuid;not null;index"`
	MeetingNumber int       `json:"meeting_number" gorm:"not null"`
	Title         string    `json:"title" gorm:"type:varchar(255);not null"`
	ScheduledDate string    `json:"scheduled_date" gorm:"type:varchar(100)"`
	MeetingType   string    `json:"meeting_type" gorm:"type:varchar(50);default:'Luring'"`
	Location      string    `json:"location" gorm:"type:varchar(255)"`
	Summary       string    `json:"summary" gorm:"type:text"`
	JPCollected   int       `json:"jp_collected" gorm:"column:jp_collected;default:2"`
	Status        string    `json:"status" gorm:"type:varchar(50);default:'draft'"`
	CreatedAt     time.Time `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt     time.Time `json:"updated_at" gorm:"autoUpdateTime"`
}

type Session struct {
	ID              uuid.UUID            `json:"id" gorm:"type:uuid;primaryKey"`
	ClientID        uuid.UUID            `json:"client_id" gorm:"type:uuid;not null;index"`
	Client          *userdomain.User     `json:"client,omitempty" gorm:"foreignKey:ClientID"`
	PractitionerID  uuid.UUID            `json:"practitioner_id" gorm:"type:uuid;not null;index"`
	Practitioner    *userdomain.User     `json:"practitioner,omitempty" gorm:"foreignKey:PractitionerID"`
	Type            SessionType          `json:"type" gorm:"type:varchar(50);not null;index"`
	Status          SessionStatus        `json:"status" gorm:"type:varchar(50);not null;default:'pending';index"`
	Title           string               `json:"title" gorm:"type:varchar(255);not null"`
	Topic           string               `json:"topic,omitempty" gorm:"type:varchar(255)"`
	Objective       string               `json:"objective,omitempty" gorm:"type:text"`
	SessionFormat   string               `json:"session_format,omitempty" gorm:"type:varchar(50);default:'1-on-1'"`
	Token           string               `json:"token,omitempty" gorm:"type:varchar(50);index"`
	CurrentJP             int                  `json:"current_jp" gorm:"column:current_jp;default:0"`
	PractitionerCurrentJP int                  `json:"practitioner_current_jp" gorm:"-"`
	TargetJP              int                  `json:"target_jp" gorm:"column:target_jp;default:4"`
	ProgressNote    string               `json:"progress_note,omitempty" gorm:"type:varchar(255)"`
	AlertType       string               `json:"alert_type,omitempty" gorm:"type:varchar(20)"`
	AlertText       string               `json:"alert_text,omitempty" gorm:"type:text"`
	AlertAuthor           string               `json:"alert_author,omitempty" gorm:"type:varchar(255)"`
	Notes                 string               `json:"notes,omitempty" gorm:"type:text"`
	PractitionerDecision  string               `json:"practitioner_decision,omitempty" gorm:"column:practitioner_decision;type:varchar(30);default:''"`
	PractitionerNote      string               `json:"practitioner_note,omitempty" gorm:"column:practitioner_note;type:text;default:''"`
	PractitionerDecidedAt *time.Time           `json:"practitioner_decided_at,omitempty" gorm:"column:practitioner_decided_at"`
	PractitionerDecidedBy string               `json:"practitioner_decided_by,omitempty" gorm:"column:practitioner_decided_by;type:varchar(255);default:''"`
	HasilCoaching         string               `json:"hasil_coaching,omitempty" gorm:"column:hasil_coaching;type:text;default:''"`
	HasilTindakLanjut     string               `json:"hasil_tindak_lanjut,omitempty" gorm:"column:hasil_tindak_lanjut;type:text;default:''"`
	HasilDampakKinerja    string               `json:"hasil_dampak_kinerja,omitempty" gorm:"column:hasil_dampak_kinerja;type:text;default:''"`
	HasilSubmittedAt      *time.Time           `json:"hasil_submitted_at,omitempty" gorm:"column:hasil_submitted_at"`
	HasilSubmittedBy      string               `json:"hasil_submitted_by,omitempty" gorm:"column:hasil_submitted_by;type:varchar(255);default:''"`
	HasilSubmittedNIP     string               `json:"hasil_submitted_nip,omitempty" gorm:"column:hasil_submitted_nip;type:varchar(50);default:''"`
	AtasanNIP             string               `json:"atasan_nip,omitempty" gorm:"column:atasan_nip;type:varchar(50);index"`
	AtasanNama      string               `json:"atasan_nama,omitempty" gorm:"column:atasan_nama;type:varchar(255)"`
	AtasanJabatan   string               `json:"atasan_jabatan,omitempty" gorm:"column:atasan_jabatan;type:varchar(255)"`
	ScheduledAt     time.Time            `json:"scheduled_at" gorm:"not null;index"`
	DurationMinutes int                  `json:"duration_minutes" gorm:"not null;default:60"`
	MeetingURL      string               `json:"meeting_url,omitempty" gorm:"type:varchar(512)"`
	PesertaList     []SessionPeserta     `json:"peserta_list,omitempty" gorm:"foreignKey:SessionID"`
	PertemuanList   []SessionPertemuan   `json:"pertemuan_list,omitempty" gorm:"foreignKey:SessionID"`
	Meetings        []Meeting            `json:"meetings,omitempty" gorm:"foreignKey:SessionID"`
	ActivityLogs    []SessionActivityLog `json:"activity_logs,omitempty" gorm:"foreignKey:SessionID"`
	CreatedAt       time.Time            `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt       time.Time            `json:"updated_at" gorm:"autoUpdateTime"`
}

// ActivityCategory constants for session tracking & reporting
const (
	ActivityCatPembuatanSesi    = "pembuatan_sesi"
	ActivityCatPesertaModerator = "peserta_moderator"
	ActivityCatPertemuan        = "pertemuan"
	ActivityCatLaporanPeserta   = "laporan_peserta"
	ActivityCatPelaksanaan      = "pelaksanaan"
	ActivityCatVerifikasi       = "verifikasi"
	ActivityCatDiskusi          = "diskusi"
)

// SessionActivityLog records every auditable action within a session lifecycle.
type SessionActivityLog struct {
	ID          uuid.UUID  `json:"id" gorm:"type:uuid;primaryKey"`
	SessionID   uuid.UUID  `json:"session_id" gorm:"column:session_id;type:uuid;not null;index"`
	Category    string     `json:"category" gorm:"column:category;type:varchar(50);not null;index"`
	Action      string     `json:"action" gorm:"column:action;type:varchar(80);not null"`
	Title       string     `json:"title" gorm:"column:title;type:varchar(255);not null"`
	Description string     `json:"description,omitempty" gorm:"column:description;type:text"`
	ActorUserID *uuid.UUID `json:"actor_user_id,omitempty" gorm:"column:actor_user_id;type:uuid"`
	ActorNIP    string     `json:"actor_nip,omitempty" gorm:"column:actor_nip;type:varchar(50)"`
	ActorName   string     `json:"actor_name,omitempty" gorm:"column:actor_name;type:varchar(255)"`
	ActorRole   string     `json:"actor_role,omitempty" gorm:"column:actor_role;type:varchar(80)"`
	TargetType  string     `json:"target_type,omitempty" gorm:"column:target_type;type:varchar(50)"`
	TargetID    string     `json:"target_id,omitempty" gorm:"column:target_id;type:varchar(100)"`
	TargetLabel string     `json:"target_label,omitempty" gorm:"column:target_label;type:varchar(255)"`
	Metadata    string     `json:"metadata,omitempty" gorm:"column:metadata;type:text"`
	CreatedAt   time.Time  `json:"created_at" gorm:"autoCreateTime"`
}

func (SessionActivityLog) TableName() string {
	return "session_activity_logs"
}

// SessionChatMessage represents a real-time discussion/chat message within a session.
type SessionChatMessage struct {
	ID                uuid.UUID             `json:"id" gorm:"type:uuid;primaryKey"`
	SessionID         uuid.UUID             `json:"session_id" gorm:"type:uuid;not null;index"`
	SenderID          uuid.UUID             `json:"sender_id" gorm:"type:uuid;not null"`
	SenderNIP         string                `json:"sender_nip,omitempty" gorm:"column:sender_nip;type:varchar(50)"`
	SenderName        string                `json:"sender_name" gorm:"column:sender_name;type:varchar(255);not null"`
	SenderRole        string                `json:"sender_role" gorm:"column:sender_role;type:varchar(80);not null"`
	MessageType       string                `json:"message_type" gorm:"column:message_type;type:varchar(20);not null;default:'text'"`
	Content           string                `json:"content" gorm:"column:content;type:text;not null"`
	AttachmentURL     string                `json:"attachment_url,omitempty" gorm:"column:attachment_url;type:text"`
	AttachmentName    string                `json:"attachment_name,omitempty" gorm:"column:attachment_name;type:varchar(255)"`
	AttachmentMIME    string                `json:"attachment_mime,omitempty" gorm:"column:attachment_mime;type:varchar(120)"`
	AttachmentSize    int64                 `json:"attachment_size,omitempty" gorm:"column:attachment_size;type:bigint"`
	PollQuestion      string                `json:"poll_question,omitempty" gorm:"column:poll_question;type:text"`
	PollOptions       string                `json:"poll_options,omitempty" gorm:"column:poll_options;type:text"`
	PollAllowMultiple bool                  `json:"poll_allow_multiple" gorm:"column:poll_allow_multiple;not null;default:false"`
	IsPinned          bool                  `json:"is_pinned" gorm:"column:is_pinned;not null;default:false"`
	PinnedAt          *time.Time            `json:"pinned_at,omitempty" gorm:"column:pinned_at"`
	PinnedByName      string                `json:"pinned_by_name,omitempty" gorm:"column:pinned_by_name;type:varchar(255)"`
	EditedAt          *time.Time            `json:"edited_at,omitempty" gorm:"column:edited_at"`
	IsDeleted         bool                  `json:"is_deleted" gorm:"column:is_deleted;not null;default:false"`
	DeletedAt         *time.Time            `json:"deleted_at,omitempty" gorm:"column:deleted_at"`
	DeletedByName     string                `json:"deleted_by_name,omitempty" gorm:"column:deleted_by_name;type:varchar(255)"`
	Reads             []SessionChatRead     `json:"reads" gorm:"foreignKey:MessageID;references:ID"`
	PollVotes         []SessionChatPollVote `json:"poll_votes" gorm:"foreignKey:MessageID;references:ID"`
	Stars             []SessionChatStar     `json:"stars" gorm:"foreignKey:MessageID;references:ID"`
	CreatedAt         time.Time             `json:"created_at" gorm:"autoCreateTime"`
}

func (SessionChatMessage) TableName() string {
	return "session_chat_messages"
}

type SessionChatPollOption struct {
	ID   string `json:"id"`
	Text string `json:"text"`
}

type SessionChatPollVote struct {
	ID        uuid.UUID `json:"id" gorm:"type:uuid;primaryKey"`
	MessageID uuid.UUID `json:"message_id" gorm:"type:uuid;not null;index"`
	SessionID uuid.UUID `json:"session_id" gorm:"type:uuid;not null;index"`
	OptionID  string    `json:"option_id" gorm:"column:option_id;type:varchar(64);not null"`
	VoterID   uuid.UUID `json:"voter_id" gorm:"type:uuid;not null"`
	VoterNIP  string    `json:"voter_nip,omitempty" gorm:"column:voter_nip;type:varchar(50)"`
	VoterName string    `json:"voter_name" gorm:"column:voter_name;type:varchar(255);not null"`
	VoterRole string    `json:"voter_role" gorm:"column:voter_role;type:varchar(80);not null"`
	CreatedAt time.Time `json:"created_at" gorm:"autoCreateTime"`
}

func (SessionChatPollVote) TableName() string {
	return "session_chat_poll_votes"
}

type SessionChatStar struct {
	ID        uuid.UUID `json:"id" gorm:"type:uuid;primaryKey"`
	MessageID uuid.UUID `json:"message_id" gorm:"type:uuid;not null;index"`
	SessionID uuid.UUID `json:"session_id" gorm:"type:uuid;not null;index"`
	UserID    uuid.UUID `json:"user_id" gorm:"type:uuid;not null"`
	CreatedAt time.Time `json:"created_at" gorm:"autoCreateTime"`
}

func (SessionChatStar) TableName() string {
	return "session_chat_stars"
}

// SessionChatRead records when a participant/practitioner/verifikator/admin read a chat message.
type SessionChatRead struct {
	ID         uuid.UUID `json:"id" gorm:"type:uuid;primaryKey"`
	MessageID  uuid.UUID `json:"message_id" gorm:"type:uuid;not null;index"`
	SessionID  uuid.UUID `json:"session_id" gorm:"type:uuid;not null;index"`
	ReaderID   uuid.UUID `json:"reader_id" gorm:"type:uuid;not null"`
	ReaderNIP  string    `json:"reader_nip,omitempty" gorm:"column:reader_nip;type:varchar(50)"`
	ReaderName string    `json:"reader_name" gorm:"column:reader_name;type:varchar(255);not null"`
	ReaderRole string    `json:"reader_role" gorm:"column:reader_role;type:varchar(80);not null"`
	ReadAt     time.Time `json:"read_at" gorm:"column:read_at;autoCreateTime"`
}

func (SessionChatRead) TableName() string {
	return "session_chat_reads"
}

// SessionCertificate stores a globally unique, scannable certificate generated per participant upon Verifikator approval.
type SessionCertificate struct {
	ID                uuid.UUID  `json:"id" gorm:"type:uuid;primaryKey"`
	SessionID         uuid.UUID  `json:"session_id" gorm:"type:uuid;not null;index"`
	SessionPesertaID  *uuid.UUID `json:"session_peserta_id,omitempty" gorm:"column:session_peserta_id;type:uuid"`
	PesertaNIP        string     `json:"peserta_nip" gorm:"column:peserta_nip;type:varchar(50);not null;index"`
	PesertaNama       string     `json:"peserta_nama" gorm:"column:peserta_nama;type:varchar(255);not null"`
	PesertaJabatan    string     `json:"peserta_jabatan,omitempty" gorm:"column:peserta_jabatan;type:varchar(255)"`
	PesertaUnitKerja  string     `json:"peserta_unit_kerja,omitempty" gorm:"column:peserta_unit_kerja;type:varchar(255)"`
	RecipientRole     string     `json:"recipient_role,omitempty" gorm:"column:recipient_role;type:varchar(40);default:'peserta'"`
	CertificateCode   string     `json:"certificate_code" gorm:"column:certificate_code;type:varchar(80);uniqueIndex;not null"`
	CertificateNumber string     `json:"certificate_number" gorm:"column:certificate_number;type:varchar(120);uniqueIndex;not null"`
	VerificationHash  string     `json:"verification_hash" gorm:"column:verification_hash;type:varchar(64);not null"`
	SessionType       string     `json:"session_type" gorm:"column:session_type;type:varchar(50);not null"`
	SessionTitle      string     `json:"session_title" gorm:"column:session_title;type:varchar(255);not null"`
	PractitionerName  string     `json:"practitioner_name,omitempty" gorm:"column:practitioner_name;type:varchar(255)"`
	PractitionerNIP   string     `json:"practitioner_nip,omitempty" gorm:"column:practitioner_nip;type:varchar(50)"`
	VerifikatorName   string     `json:"verifikator_name,omitempty" gorm:"column:verifikator_name;type:varchar(255)"`
	VerifikatorNIP    string     `json:"verifikator_nip,omitempty" gorm:"column:verifikator_nip;type:varchar(50)"`
	JPEarned          int        `json:"jp_earned" gorm:"column:jp_earned;not null;default:2"`
	IssuedAt          time.Time  `json:"issued_at" gorm:"column:issued_at;not null"`
	Status            string     `json:"status" gorm:"column:status;type:varchar(30);not null;default:'VALID'"`
	ScanCount         int        `json:"scan_count" gorm:"column:scan_count;not null;default:0"`
	LastScannedAt     *time.Time `json:"last_scanned_at,omitempty" gorm:"column:last_scanned_at"`
	CreatedAt         time.Time  `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt         time.Time  `json:"updated_at" gorm:"autoUpdateTime"`
}

func (SessionCertificate) TableName() string {
	return "session_certificates"
}

// UserNotification stores a persistent per-user notification generated from session activities
// and discussions. Read notifications remain permanently recorded in the database.
type UserNotification struct {
	ID              uuid.UUID  `json:"id" gorm:"type:uuid;primaryKey"`
	RecipientUserID *uuid.UUID `json:"recipient_user_id,omitempty" gorm:"column:recipient_user_id;type:uuid;index"`
	RecipientNIP    string     `json:"recipient_nip,omitempty" gorm:"column:recipient_nip;type:varchar(50);index"`
	SessionID       *uuid.UUID `json:"session_id,omitempty" gorm:"column:session_id;type:uuid;index"`
	SessionTitle    string     `json:"session_title,omitempty" gorm:"column:session_title;type:varchar(255)"`
	Category        string     `json:"category" gorm:"column:category;type:varchar(50);not null"`
	Action          string     `json:"action" gorm:"column:action;type:varchar(80);not null"`
	Title           string     `json:"title" gorm:"column:title;type:varchar(255);not null"`
	Message         string     `json:"message" gorm:"column:message;type:text;not null"`
	ActorUserID     *uuid.UUID `json:"actor_user_id,omitempty" gorm:"column:actor_user_id;type:uuid"`
	ActorNIP        string     `json:"actor_nip,omitempty" gorm:"column:actor_nip;type:varchar(50)"`
	ActorName       string     `json:"actor_name,omitempty" gorm:"column:actor_name;type:varchar(255)"`
	ActorRole       string     `json:"actor_role,omitempty" gorm:"column:actor_role;type:varchar(80)"`
	LinkURL         string     `json:"link_url,omitempty" gorm:"column:link_url;type:varchar(512)"`
	IsRead          bool       `json:"is_read" gorm:"column:is_read;not null;default:false"`
	ReadAt          *time.Time `json:"read_at,omitempty" gorm:"column:read_at"`
	CreatedAt       time.Time  `json:"created_at" gorm:"autoCreateTime"`
}

func (UserNotification) TableName() string {
	return "user_notifications"
}

// NotificationListResult wraps user notifications along with unread and total counters.
type NotificationListResult struct {
	Items       []UserNotification `json:"items"`
	UnreadCount int64              `json:"unread_count"`
	TotalCount  int64              `json:"total_count"`
}

// UserActivityLogItem extends SessionActivityLog with session context for the user activity log view.
type UserActivityLogItem struct {
	SessionActivityLog
	SessionTitle string `json:"session_title,omitempty" gorm:"column:session_title"`
	SessionType  string `json:"session_type,omitempty" gorm:"column:session_type"`
}

type SendChatMessageInput struct {
	MessageType       string   `json:"message_type,omitempty"` // 'text' | 'document' | 'media' | 'poll'
	Content           string   `json:"content,omitempty" validate:"omitempty,max=2000"`
	AttachmentURL     string   `json:"attachment_url,omitempty"`
	AttachmentName    string   `json:"attachment_name,omitempty"`
	AttachmentMIME    string   `json:"attachment_mime,omitempty"`
	AttachmentSize    int64    `json:"attachment_size,omitempty"`
	PollQuestion      string   `json:"poll_question,omitempty" validate:"omitempty,max=500"`
	PollOptions       []string `json:"poll_options,omitempty"`
	PollAllowMultiple bool     `json:"poll_allow_multiple,omitempty"`
}

type UpdateChatMessageInput struct {
	Content string `json:"content" validate:"required,min=1,max=2000"`
}

type VoteChatPollInput struct {
	OptionID string `json:"option_id" validate:"required"`
}

type ToggleChatStarResult struct {
	MessageID uuid.UUID `json:"message_id"`
	IsStarred bool      `json:"is_starred"`
	StarCount int       `json:"star_count"`
}

type MarkChatReadInput struct {
	MessageIDs []uuid.UUID `json:"message_ids,omitempty"`
}

type ChatReadReceiptEvent struct {
	SessionID  uuid.UUID   `json:"session_id"`
	MessageIDs []uuid.UUID `json:"message_ids"`
	ReaderID   uuid.UUID   `json:"reader_id"`
	ReaderNIP  string      `json:"reader_nip,omitempty"`
	ReaderName string      `json:"reader_name"`
	ReaderRole string      `json:"reader_role"`
	ReadAt     time.Time   `json:"read_at"`
}

type PesertaInput struct {
	NIP           string `json:"nip" validate:"required"`
	Nama          string `json:"nama" validate:"required"`
	Email         string `json:"email,omitempty"`
	Jabatan       string `json:"jabatan,omitempty"`
	UnitKerja     string `json:"unit_kerja,omitempty"`
	SatuanKerja   string `json:"satuan_kerja,omitempty"`
	RoleInSession string `json:"role_in_session,omitempty"` // 'utama', 'anggota'
}

type BookSessionInput struct {
	PractitionerID  *uuid.UUID     `json:"practitioner_id,omitempty" validate:"omitempty"`
	PractitionerNIP string         `json:"practitioner_nip,omitempty" validate:"omitempty"`
	Type            SessionType    `json:"type" validate:"required,oneof=coaching mentoring counseling"`
	Title           string         `json:"title" validate:"required,min=3,max=255"`
	Topic           string         `json:"topic" validate:"omitempty,max=255"`
	Objective       string         `json:"objective" validate:"omitempty,max=1000"`
	SessionFormat   string         `json:"session_format" validate:"omitempty,oneof=1-on-1 1-on-group"`
	ClientNIP       string         `json:"client_nip,omitempty" validate:"omitempty"`
	AtasanNIP       string         `json:"atasan_nip,omitempty" validate:"omitempty"`
	AtasanNama      string         `json:"atasan_nama,omitempty" validate:"omitempty"`
	AtasanJabatan   string         `json:"atasan_jabatan,omitempty" validate:"omitempty"`
	Notes           string         `json:"notes" validate:"omitempty,max=1000"`
	ScheduledAt     *time.Time     `json:"scheduled_at"`
	DurationMinutes int            `json:"duration_minutes" validate:"omitempty,min=15,max=240"`
	Peserta         []PesertaInput `json:"peserta,omitempty"`
}

type UpdateSessionStatusInput struct {
	Status SessionStatus `json:"status" validate:"required,oneof=awaiting_practitioner declined awaiting_participant_result pending confirmed completed cancelled rejected"`
	Notes  string        `json:"notes" validate:"omitempty,max=1000"`
}

type SubmitHasilCoachingInput struct {
	HasilCoaching      string `json:"hasil_coaching" validate:"required,min=10,max=4000"`
	HasilTindakLanjut  string `json:"hasil_tindak_lanjut" validate:"omitempty,max=4000"`
	HasilDampakKinerja string `json:"hasil_dampak_kinerja" validate:"omitempty,max=4000"`
}

type UpdateSessionInput struct {
	Title           *string        `json:"title,omitempty" validate:"omitempty,min=3,max=255"`
	Topic           *string        `json:"topic,omitempty" validate:"omitempty,max=255"`
	Objective       *string        `json:"objective,omitempty" validate:"omitempty,max=1000"`
	Type            *SessionType   `json:"type,omitempty" validate:"omitempty,oneof=coaching mentoring counseling"`
	SessionFormat   *string        `json:"session_format,omitempty" validate:"omitempty,oneof=1-on-1 1-on-group"`
	TargetJP        *int           `json:"target_jp,omitempty" validate:"omitempty,min=1,max=100"`
	Notes           *string        `json:"notes,omitempty" validate:"omitempty,max=2000"`
	PractitionerID  *uuid.UUID     `json:"practitioner_id,omitempty"`
	PractitionerNIP *string        `json:"practitioner_nip,omitempty" validate:"omitempty,max=50"`
	ClientNIP       *string        `json:"client_nip,omitempty" validate:"omitempty,max=50"`
	AtasanNIP       *string        `json:"atasan_nip,omitempty" validate:"omitempty,max=50"`
	AtasanNama      *string        `json:"atasan_nama,omitempty" validate:"omitempty,max=255"`
	AtasanJabatan   *string        `json:"atasan_jabatan,omitempty" validate:"omitempty,max=255"`
	Peserta         []PesertaInput `json:"peserta,omitempty"`
}

type AddMeetingInput struct {
	MeetingNumber int    `json:"meeting_number" validate:"omitempty"`
	Title         string `json:"title" validate:"required,min=3,max=255"`
	ScheduledDate string `json:"scheduled_date" validate:"omitempty,max=100"`
	MeetingType   string `json:"meeting_type" validate:"omitempty,oneof=Luring Daring Hybrid online offline hybrid luring daring"`
	Location      string `json:"location" validate:"omitempty,max=255"`
	Summary       string `json:"summary" validate:"omitempty,max=5000"`
	JPCollected   int    `json:"jp_collected" validate:"omitempty,min=1,max=10"`
	Status        string `json:"status" validate:"omitempty,oneof=draft completed pending lengkap scheduled ongoing"`
}

type UpdateMeetingInput struct {
	Title         string `json:"title" validate:"omitempty,min=3,max=255"`
	ScheduledDate string `json:"scheduled_date" validate:"omitempty,max=100"`
	MeetingType   string `json:"meeting_type" validate:"omitempty,oneof=Luring Daring Hybrid online offline hybrid luring daring"`
	Location      string `json:"location" validate:"omitempty,max=255"`
	Summary       string `json:"summary" validate:"omitempty,max=5000"`
	JPCollected   int    `json:"jp_collected" validate:"omitempty,min=1,max=10"`
	Status        string `json:"status" validate:"omitempty,oneof=draft completed pending lengkap scheduled ongoing"`
}

// CatatPertemuanPesertaInput represents the input when an employee records notes for a meeting
type CatatPertemuanPesertaInput struct {
	SessionPertemuanID    uuid.UUID `json:"session_pertemuan_id,omitempty"`
	PertemuanKe           int       `json:"pertemuan_ke,omitempty"`
	NIP                   string    `json:"nip" validate:"required"`
	Nama                  string    `json:"nama" validate:"required"`
	Tanggal               string    `json:"tanggal,omitempty"`
	Waktu                 string    `json:"waktu,omitempty"`
	DurasiMenit           int       `json:"durasi_menit,omitempty"`
	Moda                  string    `json:"moda,omitempty"`
	Lokasi                string    `json:"lokasi,omitempty"`
	Tujuan                string    `json:"tujuan,omitempty"`
	IdentifikasiKebutuhan string    `json:"identifikasi_kebutuhan,omitempty"`
	AreaPengembangan      string    `json:"area_pengembangan,omitempty"`
	Pembahasan            string    `json:"pembahasan" validate:"required"`
	KesepakatanSolusi     string    `json:"kesepakatan_solusi,omitempty"`
	UmpanBalik            string    `json:"umpan_balik,omitempty"`
	RencanaTindakLanjut   string    `json:"rencana_tindak_lanjut,omitempty"`
	TargetWaktu           string    `json:"target_waktu,omitempty"`
	ActionLearningFiles   string    `json:"action_learning_files,omitempty"`
	BuktiFotoFiles        string    `json:"bukti_foto_files,omitempty"`
	JPCollected           int       `json:"jp_collected,omitempty"`
	Status                string    `json:"status,omitempty"`
}

const (
	AccessScopeAll         = "all"
	AccessScopeSatuanKerja = "satuan_kerja"
	AccessScopeUnitKerja   = "unit_kerja"
	AccessScopeSubUnit     = "sub_unit"
	AccessScopeMine        = "mine"
)

// SessionAccessScope describes the server-resolved organizational visibility level
// for the authenticated user (SuperAdmin > Eselon I > Admin / Eselon II / Kepala Unit > Eselon III/IV > Pegawai).
type SessionAccessScope struct {
	Level            string `json:"level"`
	Label            string `json:"label,omitempty"`
	EselonLevel      int    `json:"eselon_level,omitempty"`
	SatuanKerja      string `json:"satuan_kerja,omitempty"`
	UnitKerja        string `json:"unit_kerja,omitempty"`
	SubUnitKerja     string `json:"sub_unit_kerja,omitempty"`
	SubUnitKerjaKode string `json:"sub_unit_kerja_kode,omitempty"`
}

type SessionListFilter struct {
	Status      string              `json:"status,omitempty"`
	Type        string              `json:"type,omitempty"`
	Search      string              `json:"search,omitempty"`
	Sort        string              `json:"sort,omitempty"`
	Scope       string              `json:"scope,omitempty"` // 'mine' forces user-involvement filtering; empty/default applies hierarchical role/eselon scope
	AccessScope *SessionAccessScope `json:"-"`               // Server-resolved hierarchical scope (never accepted from client input)
	Page        int                 `json:"page"`
	Limit       int                 `json:"limit"`
}

type PaginatedSessionsResult struct {
	Items       []Session           `json:"items"`
	Total       int64               `json:"total"`
	Page        int                 `json:"page"`
	Limit       int                 `json:"limit"`
	TotalPages  int                 `json:"total_pages"`
	AccessScope *SessionAccessScope `json:"access_scope,omitempty"`
}

type SetModeratorInput struct {
	PesertaID *uuid.UUID `json:"peserta_id,omitempty"` // nil untuk mencabut moderator pada sesi ini
}

type SessionRepository interface {
	EnsureModeratorSchema(ctx context.Context) error
	EnsurePractitionerVerificationSchema(ctx context.Context) error
	Create(ctx context.Context, session *Session) error
	FindByID(ctx context.Context, id uuid.UUID) (*Session, error)
	FindByClientID(ctx context.Context, clientID uuid.UUID) ([]Session, error)
	FindByPractitionerID(ctx context.Context, practitionerID uuid.UUID) ([]Session, error)
	FindByInvolvement(ctx context.Context, userID uuid.UUID, nip string) ([]Session, error)
	FindAll(ctx context.Context) ([]Session, error)
	FindPaginated(ctx context.Context, isAdmin bool, userID uuid.UUID, nip string, filter SessionListFilter) ([]Session, int64, error)
	Update(ctx context.Context, session *Session) error
	UpdateStatus(ctx context.Context, id uuid.UUID, status SessionStatus, notes string) error

	// Meetings
	AddMeeting(ctx context.Context, meeting *Meeting) error
	UpdateMeeting(ctx context.Context, meeting *Meeting) error
	FindMeetingByID(ctx context.Context, sessionID uuid.UUID, meetingID uuid.UUID) (*Meeting, error)
	DeleteMeeting(ctx context.Context, sessionID uuid.UUID, meetingID uuid.UUID) error

	// Session Peserta
	AddPeserta(ctx context.Context, peserta *SessionPeserta) error
	ListPeserta(ctx context.Context, sessionID uuid.UUID) ([]SessionPeserta, error)
	DeletePeserta(ctx context.Context, sessionID uuid.UUID, pesertaID uuid.UUID) error
	SetModerator(ctx context.Context, sessionID uuid.UUID, pesertaID *uuid.UUID) error
	EnsureHasilCoachingSchema(ctx context.Context) error
	SavePesertaHasilCoaching(ctx context.Context, sessionID uuid.UUID, nip string, hasil string, tindakLanjut string, dampakKinerja string, submittedAt time.Time) error

	// Session Pertemuan
	AddPertemuan(ctx context.Context, pertemuan *SessionPertemuan) error
	UpdatePertemuan(ctx context.Context, pertemuan *SessionPertemuan) error
	FindPertemuanByID(ctx context.Context, sessionID uuid.UUID, pertemuanID uuid.UUID) (*SessionPertemuan, error)
	ListPertemuan(ctx context.Context, sessionID uuid.UUID) ([]SessionPertemuan, error)

	// Session Pertemuan Peserta Catatan
	SaveCatatanPertemuan(ctx context.Context, catatan *SessionPertemuanPesertaCatatan) error
	DeleteCatatanPertemuan(ctx context.Context, sessionID uuid.UUID, pertemuanID uuid.UUID, nip string) error
	ListCatatanByPertemuan(ctx context.Context, pertemuanID uuid.UUID) ([]SessionPertemuanPesertaCatatan, error)
	ListCatatanBySession(ctx context.Context, sessionID uuid.UUID) ([]SessionPertemuanPesertaCatatan, error)

	// Session Activity Logs (Audit & Tracking)
	EnsureActivityLogSchema(ctx context.Context) error
	CreateActivityLog(ctx context.Context, logEntry *SessionActivityLog) error
	ListActivityLogs(ctx context.Context, sessionID uuid.UUID, category string) ([]SessionActivityLog, error)

	// Session Live Chat / Diskusi
	EnsureChatSchema(ctx context.Context) error
	CreateChatMessage(ctx context.Context, msg *SessionChatMessage) error
	FindChatMessageByID(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID) (*SessionChatMessage, error)
	UpdateChatMessage(ctx context.Context, msg *SessionChatMessage) error
	ListChatMessages(ctx context.Context, sessionID uuid.UUID, limit int) ([]SessionChatMessage, error)
	MarkChatMessagesRead(ctx context.Context, sessionID uuid.UUID, readerID uuid.UUID, readerNIP, readerName, readerRole string, messageIDs []uuid.UUID) ([]uuid.UUID, error)
	ToggleChatPollVote(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID, optionID string, allowMultiple bool, voterID uuid.UUID, voterNIP, voterName, voterRole string) error
	ToggleChatStar(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID, userID uuid.UUID) (bool, int, error)

	// Unique Per-Participant Certificates & Barcode Tracking
	EnsureCertificateSchema(ctx context.Context) error
	UpsertSessionCertificate(ctx context.Context, cert *SessionCertificate) error
	ListCertificatesBySession(ctx context.Context, sessionID uuid.UUID) ([]SessionCertificate, error)
	ListCertificatesForUser(ctx context.Context, isAdmin bool, userID uuid.UUID, nip string) ([]SessionCertificate, error)
	SumApprovedMonthlyJPByNIP(ctx context.Context, nip string, yearMonth string, excludeSessionID uuid.UUID) (int, error)
	SumCommittedMonthlyJPByNIP(ctx context.Context, nip string, yearMonth string, excludeSessionID uuid.UUID, beforeCreatedAt time.Time) (int, error)
	GetEmployeeJPSummaryByNIP(ctx context.Context, nip string, year int, yearMonth string) (*EmployeeJPSummary, error)
	FindCertificateByCodeAndTrackScan(ctx context.Context, code string) (*SessionCertificate, error)

	// Persistent Real-Time User Notifications & User Activity Log
	EnsureNotificationSchema(ctx context.Context) error
	CreateNotifications(ctx context.Context, notifications []UserNotification) error
	ListUserNotifications(ctx context.Context, userID uuid.UUID, nip string, status string, category string, limit int) ([]UserNotification, int64, int64, error)
	MarkNotificationRead(ctx context.Context, notificationID uuid.UUID, userID uuid.UUID, nip string) (*UserNotification, error)
	MarkAllNotificationsRead(ctx context.Context, userID uuid.UUID, nip string) (int64, error)
	ListUserActivityLogs(ctx context.Context, isAdmin bool, userID uuid.UUID, nip string, scope string, category string, limit int) ([]UserActivityLogItem, error)

	// Reporting Keaktifan Coaching & Reward Praktisi (Coach/Mentor/Counselor)
	GetSessionReporting(ctx context.Context, year int, yearMonth string, sessionType string) (*SessionReportingResult, error)
}

type SessionUsecase interface {
	BookSession(ctx context.Context, clientID uuid.UUID, input BookSessionInput) (*Session, error)
	GetSession(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) (*Session, error)
	ListUserSessions(ctx context.Context, currentUserID uuid.UUID, role userdomain.Role) ([]Session, error)
	ListUserSessionsPaginated(ctx context.Context, currentUserID uuid.UUID, role userdomain.Role, filter SessionListFilter) (*PaginatedSessionsResult, error)
	UpdateSession(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input UpdateSessionInput) (*Session, error)
	UpdateStatus(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input UpdateSessionStatusInput) error
	SubmitHasilCoaching(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input SubmitHasilCoachingInput) (*Session, error)

	// Meetings
	AddMeeting(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input AddMeetingInput) (*Meeting, error)
	UpdateMeeting(ctx context.Context, sessionID uuid.UUID, meetingID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input UpdateMeetingInput) (*Meeting, error)
	DeleteMeeting(ctx context.Context, sessionID uuid.UUID, meetingID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) error

	// Children methods
	ListPeserta(ctx context.Context, sessionID uuid.UUID) ([]SessionPeserta, error)
	AddPeserta(ctx context.Context, sessionID uuid.UUID, input PesertaInput) (*SessionPeserta, error)
	SetModerator(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, pesertaID *uuid.UUID) (*Session, error)
	ListPertemuan(ctx context.Context, sessionID uuid.UUID) ([]SessionPertemuan, error)
	SaveCatatanPertemuan(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input CatatPertemuanPesertaInput) (*SessionPertemuanPesertaCatatan, error)
	DeleteCatatanPertemuan(ctx context.Context, sessionID uuid.UUID, pertemuanID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, targetNIP string) error
	ListCatatanPertemuan(ctx context.Context, pertemuanID uuid.UUID) ([]SessionPertemuanPesertaCatatan, error)
	ListActivityLogs(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, category string) ([]SessionActivityLog, error)

	// Real-Time Live Chat / Diskusi
	ListChatMessages(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) ([]SessionChatMessage, error)
	SendChatMessage(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input SendChatMessageInput) (*SessionChatMessage, error)
	UpdateChatMessage(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input UpdateChatMessageInput) (*SessionChatMessage, error)
	DeleteChatMessage(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) (*SessionChatMessage, error)
	TogglePinChatMessage(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) (*SessionChatMessage, error)
	ToggleStarChatMessage(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) (*ToggleChatStarResult, error)
	VoteChatPoll(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input VoteChatPollInput) (*SessionChatMessage, error)
	MarkChatMessagesRead(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input MarkChatReadInput) (*ChatReadReceiptEvent, error)
	ResolveChatParticipantInfo(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) (name string, nip string, sessionRole string, err error)

	// Unique Per-Participant Certificates & Barcode Tracking
	ListMyCertificates(ctx context.Context, currentUserID uuid.UUID, role userdomain.Role) ([]SessionCertificate, error)
	ListSessionCertificates(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) ([]SessionCertificate, error)
	VerifyCertificateByCode(ctx context.Context, code string) (*SessionCertificate, error)

	// Employee Monthly & Annual JP Summary (Peserta + Coach/Mentor/Consultant)
	GetMyJPSummary(ctx context.Context, currentUserID uuid.UUID, role userdomain.Role, year int, yearMonth string) (*EmployeeJPSummary, error)
	GetEmployeeJPSummaryByNIP(ctx context.Context, nip string, year int, yearMonth string) (*EmployeeJPSummary, error)

	// Persistent Real-Time User Notifications & User Activity Log
	SetNotificationCallback(cb func(notif *UserNotification))
	ListUserNotifications(ctx context.Context, currentUserID uuid.UUID, status string, category string, limit int) (*NotificationListResult, error)
	MarkNotificationRead(ctx context.Context, notificationID uuid.UUID, currentUserID uuid.UUID) (*UserNotification, error)
	MarkAllNotificationsRead(ctx context.Context, currentUserID uuid.UUID) (int64, error)
	ListUserActivityLogs(ctx context.Context, currentUserID uuid.UUID, role userdomain.Role, scope string, category string, limit int) ([]UserActivityLogItem, error)
	ResolveNotificationIdentity(ctx context.Context, currentUserID uuid.UUID) (nip string, unreadCount int64, err error)

	ResendNotification(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID) error

	// Reporting Keaktifan Coaching & Reward Praktisi
	GetSessionReporting(ctx context.Context, year int, yearMonth string, sessionType string) (*SessionReportingResult, error)
}

// SessionReportingSummary holds high-level KPI metrics for the CMC reporting dashboard.
type SessionReportingSummary struct {
	Year                     int    `json:"year"`
	Month                    string `json:"month,omitempty"`
	SessionType              string `json:"session_type,omitempty"`
	TotalSessions            int    `json:"total_sessions"`
	OngoingSessions          int    `json:"ongoing_sessions"`
	PendingSessions          int    `json:"pending_sessions"`
	CompletedSessions        int    `json:"completed_sessions"`
	TotalMeetings            int    `json:"total_meetings"`
	TotalActivePractitioners int    `json:"total_active_practitioners"`
	TotalActiveParticipants  int    `json:"total_active_participants"`
	TotalCertificates        int    `json:"total_certificates"`
	TotalJPEarned            int    `json:"total_jp_earned"`
}

// PractitionerActivityRow represents a Coach/Mentor/Counselor row for reward evaluation.
type PractitionerActivityRow struct {
	Rank               int    `json:"rank"`
	NIP                string `json:"nip"`
	Nama               string `json:"nama"`
	Jabatan            string `json:"jabatan,omitempty"`
	UnitKerja          string `json:"unit_kerja,omitempty"`
	Roles              string `json:"roles"`
	TotalSessions      int    `json:"total_sessions"`
	CompletedSessions  int    `json:"completed_sessions"`
	OngoingSessions    int    `json:"ongoing_sessions"`
	TotalMeetings      int    `json:"total_meetings"`
	UniqueParticipants int    `json:"unique_participants"`
	TotalJP            int    `json:"total_jp"`
	TotalCertificates  int    `json:"total_certificates"`
	RewardTier         string `json:"reward_tier"`
}

// ParticipantActivityRow represents an active Coachee/Mentee/Client row.
type ParticipantActivityRow struct {
	Rank              int    `json:"rank"`
	NIP               string `json:"nip"`
	Nama              string `json:"nama"`
	Jabatan           string `json:"jabatan,omitempty"`
	UnitKerja         string `json:"unit_kerja,omitempty"`
	TotalSessions     int    `json:"total_sessions"`
	CompletedSessions int    `json:"completed_sessions"`
	OngoingSessions   int    `json:"ongoing_sessions"`
	TotalMeetings     int    `json:"total_meetings"`
	TotalJP           int    `json:"total_jp"`
	TotalCertificates int    `json:"total_certificates"`
}

// UnitActivityRow aggregates CMC activity per Unit Kerja.
type UnitActivityRow struct {
	UnitKerja          string `json:"unit_kerja"`
	TotalSessions      int    `json:"total_sessions"`
	CompletedSessions  int    `json:"completed_sessions"`
	ActiveParticipants int    `json:"active_participants"`
	TotalJP            int    `json:"total_jp"`
}

// SessionReportingResult is the full payload for GET /api/v1/sessions/reporting.
type SessionReportingResult struct {
	Summary                 SessionReportingSummary   `json:"summary"`
	PractitionerLeaderboard []PractitionerActivityRow `json:"practitioner_leaderboard"`
	ParticipantLeaderboard  []ParticipantActivityRow  `json:"participant_leaderboard"`
	UnitSummary             []UnitActivityRow         `json:"unit_summary"`
}
