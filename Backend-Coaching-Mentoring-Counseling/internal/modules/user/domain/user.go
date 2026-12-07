package domain

import (
	"context"
	"encoding/json"
	"strings"
	"time"

	"github.com/google/uuid"
)

// Role represents user authorization roles in Coaching, Mentoring & Counseling system.
type Role string

const (
	RoleSuperAdmin Role = "super_admin"
	RoleAdmin      Role = "admin"
	RolePegawai    Role = "pegawai"

	// Backward-compatibility aliases for legacy roles
	RoleClient    Role = "client"
	RoleCoach     Role = "coach"
	RoleMentor    Role = "mentor"
	RoleCounselor Role = "counselor"
)

var AllRoles = []Role{
	RoleSuperAdmin,
	RoleAdmin,
	RolePegawai,
}

func (r Role) IsValid() bool {
	switch r.Normalize() {
	case RoleSuperAdmin, RoleAdmin, RolePegawai:
		return true
	default:
		return false
	}
}

func (r Role) Normalize() Role {
	switch strings.ToLower(strings.TrimSpace(string(r))) {
	case "super_admin", "superadmin", "super admin":
		return RoleSuperAdmin
	case "admin":
		return RoleAdmin
	case "pegawai", "client":
		return RolePegawai
	default:
		return r
	}
}

// IsAdmin returns true if role is either admin or super_admin.
func (r Role) IsAdmin() bool {
	norm := r.Normalize()
	return norm == RoleAdmin || norm == RoleSuperAdmin
}

// IsSuperAdmin returns true if role is super_admin.
func (r Role) IsSuperAdmin() bool {
	return r.Normalize() == RoleSuperAdmin
}

// IsPegawai returns true if role is pegawai.
func (r Role) IsPegawai() bool {
	return r.Normalize() == RolePegawai
}

func (r Role) String() string {
	return string(r)
}

// User represents the core user account in the system, synchronized with SIK Kemenhub data.
type User struct {
	ID                     uuid.UUID  `json:"id" gorm:"type:uuid;primaryKey"`
	NIP                    string     `json:"nip,omitempty" gorm:"column:nip;type:varchar(50);index"`
	Email                  string     `json:"email" gorm:"type:varchar(255);uniqueIndex;not null"`
	PasswordHash           string     `json:"-" gorm:"type:varchar(255);not null"`
	FullName               string     `json:"full_name" gorm:"type:varchar(255);not null"`
	Role                   Role       `json:"role" gorm:"type:varchar(50);not null;index"`
	Phone                  string     `json:"phone" gorm:"type:varchar(50)"`
	AvatarURL              string     `json:"avatar_url" gorm:"type:varchar(512)"`
	Provider               string     `json:"provider" gorm:"type:varchar(50);default:'LOCAL'"`
	IsActive               bool       `json:"is_active" gorm:"type:boolean;default:true"`
	GelarDepan             string     `json:"gelar_depan,omitempty" gorm:"column:gelar_depan;type:varchar(50)"`
	GelarBelakang          string     `json:"gelar_belakang,omitempty" gorm:"column:gelar_belakang;type:varchar(50)"`
	TempatLahir            string     `json:"tempat_lahir,omitempty" gorm:"column:tempat_lahir;type:varchar(100)"`
	TanggalLahir           string     `json:"tanggal_lahir,omitempty" gorm:"column:tanggal_lahir;type:varchar(50)"`
	JenisKelamin           string     `json:"jenis_kelamin,omitempty" gorm:"column:jenis_kelamin;type:varchar(20)"`
	Agama                  string     `json:"agama,omitempty" gorm:"column:agama;type:varchar(50)"`
	Jabatan                string     `json:"jabatan,omitempty" gorm:"column:jabatan;type:varchar(255)"`
	JenisJabatan           string     `json:"jenis_jabatan,omitempty" gorm:"column:jenis_jabatan;type:varchar(100)"`
	PangkatGolongan        string     `json:"pangkat_golongan,omitempty" gorm:"column:pangkat_golongan;type:varchar(100)"`
	UnitKerja              string     `json:"unit_kerja,omitempty" gorm:"column:unit_kerja;type:varchar(255)"`
	SubUnitKerja           string     `json:"sub_unit_kerja,omitempty" gorm:"column:sub_unit_kerja;type:varchar(255)"`
	SubUnitKerjaKode       string     `json:"sub_unit_kerja_kode,omitempty" gorm:"column:sub_unit_kerja_kode;type:varchar(100)"`
	SatuanKerja            string     `json:"satuan_kerja,omitempty" gorm:"column:satuan_kerja;type:varchar(255)"`
	InstansiInduk          string     `json:"instansi_induk,omitempty" gorm:"column:instansi_induk;type:varchar(255);default:'Kementerian Perhubungan'"`
	Eselon                 string     `json:"eselon,omitempty" gorm:"column:eselon;type:varchar(50)"`
	StatusKepegawaian      string     `json:"status_kepegawaian,omitempty" gorm:"column:status_kepegawaian;type:varchar(50);default:'PNS'"`
	PendidikanTerakhir     string     `json:"pendidikan_terakhir,omitempty" gorm:"column:pendidikan_terakhir;type:varchar(255)"`
	AtasanLangsungNIP      string     `json:"atasan_langsung_nip,omitempty" gorm:"column:atasan_langsung_nip;type:varchar(50)"`
	AtasanLangsungNama     string     `json:"atasan_langsung_nama,omitempty" gorm:"column:atasan_langsung_nama;type:varchar(255)"`
	AtasanLangsungJabatan  string     `json:"atasan_langsung_jabatan,omitempty" gorm:"column:atasan_langsung_jabatan;type:varchar(255)"`
	MasaKerjaTahun         int        `json:"masa_kerja_tahun" gorm:"column:masa_kerja_tahun;default:0"`
	MasaKerjaBulan         int        `json:"masa_kerja_bulan" gorm:"column:masa_kerja_bulan;default:0"`
	IsCoach                bool       `json:"is_coach" gorm:"column:is_coach;default:false"`
	IsMentor               bool       `json:"is_mentor" gorm:"column:is_mentor;default:false"`
	IsConsultant           bool       `json:"is_consultant" gorm:"column:is_consultant;default:false"`
	IsPractitionerAvailable bool      `json:"is_practitioner_available" gorm:"column:is_practitioner_available;default:true"`
	SIKSyncedAt            *time.Time `json:"sik_synced_at,omitempty" gorm:"column:sik_synced_at"`
	SIKData                string     `json:"sik_data,omitempty" gorm:"column:sik_data;type:jsonb"`
	CreatedAt              time.Time  `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt              time.Time  `json:"updated_at" gorm:"autoUpdateTime"`
	DeletedAt              *time.Time `json:"deleted_at,omitempty" gorm:"index"`
}

// HasPractitionerRole returns true if the user is designated as Coach, Mentor, or Consultant.
func (u *User) HasPractitionerRole() bool {
	return u.IsCoach || u.IsMentor || u.IsConsultant
}

// IsPejabatStruktural returns true if the user holds a structural leadership position
// according to SIK Kemenhub data (JenisJabatan="Struktural"/"Pimpinan", valid Eselon, acting head, or structural title fallback).
func (u *User) IsPejabatStruktural() bool {
	if u == nil {
		return false
	}
	jj := strings.ToLower(strings.TrimSpace(u.JenisJabatan))
	if strings.Contains(jj, "struktural") || strings.Contains(jj, "pimpinan") {
		return true
	}
	es := strings.ToLower(strings.TrimSpace(u.Eselon))
	if es != "" && es != "-" && es != "0" && es != "non" && es != "non eselon" && es != "non-eselon" && es != "tidak ada" && es != "n/a" {
		return true
	}
	jab := strings.ToLower(strings.TrimSpace(u.Jabatan))
	actingLeaderPrefixes := []string{
		"plt. kepala", "plh. kepala", "pjs. kepala",
		"plt. direktur", "plh. direktur", "pjs. direktur",
	}
	for _, prefix := range actingLeaderPrefixes {
		if strings.HasPrefix(jab, prefix) {
			return true
		}
	}
	if jj == "" {
		structuralPrefixes := []string{
			"kepala ", "direktur", "sekretaris ",
			"inspektur jenderal", "inspektur wilayah", "inspektur investigasi",
			"kabag ", "kasubbag ", "kabid ", "kasi ",
			"pimpinan ", "menteri", "wakil menteri",
		}
		for _, prefix := range structuralPrefixes {
			if strings.HasPrefix(jab, prefix) {
				return true
			}
		}
	}
	return false
}

// EselonTier parses the user's structural echelon level (1 = Eselon I, 2 = Eselon II, 3 = Eselon III, 4 = Eselon IV, 0 = non-structural/unknown).
func (u *User) EselonTier() int {
	if u == nil {
		return 0
	}
	es := strings.ToLower(strings.TrimSpace(u.Eselon))
	es = strings.ReplaceAll(es, "eselon", "")
	es = strings.ReplaceAll(es, "-", " ")
	es = strings.TrimSpace(es)

	switch {
	case es == "i" || es == "i.a" || es == "i.b" || es == "ia" || es == "ib" || es == "1" || es == "1a" || es == "1b" || strings.HasPrefix(es, "i.") || strings.HasPrefix(es, "i "):
		return 1
	case es == "ii" || es == "ii.a" || es == "ii.b" || es == "iia" || es == "iib" || es == "2" || es == "2a" || es == "2b" || strings.HasPrefix(es, "ii.") || strings.HasPrefix(es, "ii "):
		return 2
	case es == "iii" || es == "iii.a" || es == "iii.b" || es == "iiia" || es == "iiib" || es == "3" || es == "3a" || es == "3b" || strings.HasPrefix(es, "iii.") || strings.HasPrefix(es, "iii "):
		return 3
	case es == "iv" || es == "iv.a" || es == "iv.b" || es == "iva" || es == "ivb" || es == "4" || es == "4a" || es == "4b" || strings.HasPrefix(es, "iv.") || strings.HasPrefix(es, "iv "):
		return 4
	}

	if !u.IsPejabatStruktural() {
		return 0
	}

	jab := strings.ToLower(strings.TrimSpace(u.Jabatan))
	jabClean := jab
	for _, prefix := range []string{"plt. ", "plh. ", "pjs. "} {
		jabClean = strings.TrimPrefix(jabClean, prefix)
	}
	switch {
	case strings.HasPrefix(jabClean, "sekretaris jenderal"),
		strings.HasPrefix(jabClean, "direktur jenderal"),
		strings.HasPrefix(jabClean, "inspektur jenderal"),
		strings.HasPrefix(jabClean, "kepala badan"),
		strings.HasPrefix(jabClean, "staf ahli menteri"):
		return 1
	case strings.HasPrefix(jabClean, "kepala pusat"),
		strings.HasPrefix(jabClean, "kepala pusbang"),
		strings.HasPrefix(jabClean, "kepala biro"),
		strings.HasPrefix(jabClean, "direktur "),
		jabClean == "direktur",
		strings.HasPrefix(jabClean, "sekretaris badan"),
		strings.HasPrefix(jabClean, "sekretaris direktorat"),
		strings.HasPrefix(jabClean, "sekretaris inspektorat"),
		strings.HasPrefix(jabClean, "inspektur wilayah"),
		strings.HasPrefix(jabClean, "inspektur investigasi"):
		return 2
	case strings.HasPrefix(jabClean, "kepala bidang"),
		strings.HasPrefix(jabClean, "kepala bagian"),
		strings.HasPrefix(jabClean, "kabid "),
		strings.HasPrefix(jabClean, "kabag "),
		strings.HasPrefix(jabClean, "kepala subdirektorat"),
		strings.HasPrefix(jabClean, "kasubdit "),
		strings.HasPrefix(jabClean, "kepala balai"),
		strings.HasPrefix(jabClean, "kepala kantor"):
		return 3
	case strings.HasPrefix(jabClean, "kepala subbagian"),
		strings.HasPrefix(jabClean, "kasubbag "),
		strings.HasPrefix(jabClean, "kepala subbidang"),
		strings.HasPrefix(jabClean, "kasubbid "),
		strings.HasPrefix(jabClean, "kepala seksi"),
		strings.HasPrefix(jabClean, "kasi "):
		return 4
	}
	return 0
}

// IsMinisterLevel returns true if the user is a Minister or Deputy Minister.
func (u *User) IsMinisterLevel() bool {
	if u == nil {
		return false
	}
	jab := strings.ToLower(strings.TrimSpace(u.Jabatan))
	return jab == "menteri" || strings.HasPrefix(jab, "menteri ") || jab == "wakil menteri" || strings.HasPrefix(jab, "wakil menteri ")
}

// IsUnitHead returns true if the structural official is the head of an entire office/unit kerja
// (e.g., Kepala Kantor, Kepala Balai, Kepala Pusat, Kepala Biro, Direktur, Kepala KSOP/UPP),
// granting full unit-level visibility even if their echelon is Eselon III (e.g., Balai/Kantor Kelas II/III).
func (u *User) IsUnitHead() bool {
	if u == nil || !u.IsPejabatStruktural() {
		return false
	}
	jab := strings.ToLower(strings.TrimSpace(u.Jabatan))
	for _, prefix := range []string{"plt. ", "plh. ", "pjs. "} {
		jab = strings.TrimPrefix(jab, prefix)
	}
	if strings.Contains(jab, "wakil") ||
		strings.Contains(jab, "subbagian") ||
		strings.Contains(jab, "subbidang") ||
		strings.Contains(jab, "seksi") ||
		strings.Contains(jab, "subseksi") {
		return false
	}
	unitHeadPrefixes := []string{
		"kepala kantor",
		"kepala balai",
		"kepala pusat",
		"kepala pusbang",
		"kepala biro",
		"kepala unit",
		"kepala politeknik",
		"kepala sekolah",
		"kepala akademi",
		"kepala stasiun",
		"kepala distrik",
		"kepala otoritas",
		"kepala ksop",
		"kepala upp",
		"kepala pelabuhan",
		"kepala bandar",
		"direktur ",
		"sekretaris badan",
		"sekretaris direktorat",
		"sekretaris inspektorat",
		"inspektur wilayah",
		"inspektur investigasi",
	}
	if jab == "direktur" {
		return true
	}
	for _, prefix := range unitHeadPrefixes {
		if strings.HasPrefix(jab, prefix) {
			return true
		}
	}
	return false
}

// CanAssignOtherParticipants returns true if the user is permitted to assign session participants
// other than themselves (Admin/SuperAdmin, Pejabat Struktural, or Coach/Mentor/Consultant).
func (u *User) CanAssignOtherParticipants() bool {
	if u == nil {
		return false
	}
	if u.Role.IsAdmin() || u.HasPractitionerRole() || u.IsPejabatStruktural() {
		return true
	}
	switch strings.ToLower(strings.TrimSpace(string(u.Role))) {
	case string(RoleCoach), string(RoleMentor), string(RoleCounselor), "consultant":
		return true
	}
	return false
}

// PractitionerCertificate represents an uploaded credential/certificate for a designated Coach, Mentor, or Consultant.
type PractitionerCertificate struct {
	ID          uuid.UUID  `json:"id" gorm:"type:uuid;primaryKey"`
	NIP         string     `json:"nip" gorm:"column:nip;type:varchar(50);not null;index"`
	UserID      *uuid.UUID `json:"user_id,omitempty" gorm:"column:user_id;type:uuid;index"`
	Title       string     `json:"title" gorm:"column:title;type:varchar(255);not null"`
	Description string     `json:"description" gorm:"column:description;type:text;default:''"`
	FileName    string     `json:"file_name" gorm:"column:file_name;type:varchar(255);not null"`
	FileURL     string     `json:"file_url" gorm:"column:file_url;type:varchar(512);not null"`
	FileSize    int64      `json:"file_size" gorm:"column:file_size;default:0"`
	MimeType    string     `json:"mime_type" gorm:"column:mime_type;type:varchar(120);default:''"`
	CreatedAt   time.Time  `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt   time.Time  `json:"updated_at" gorm:"autoUpdateTime"`
}

func (PractitionerCertificate) TableName() string {
	return "practitioner_certificates"
}

// PractitionerSummary holds batch-loaded practitioner flags and certificate counts keyed by NIP.
type PractitionerSummary struct {
	NIP                     string
	Role                    Role
	IsCoach                 bool
	IsMentor                bool
	IsConsultant            bool
	IsPractitionerAvailable bool
	CertificatesCount       int
}

// AvailablePractitioner represents a practitioner who is currently available for Coaching, Mentoring, or Counseling.
type AvailablePractitioner struct {
	ID                      uuid.UUID                 `json:"id" gorm:"column:id"`
	NIP                     string                    `json:"nip" gorm:"column:nip"`
	Nama                    string                    `json:"nama" gorm:"column:nama"`
	FullName                string                    `json:"full_name" gorm:"column:full_name"`
	Email                   string                    `json:"email,omitempty" gorm:"column:email"`
	Jabatan                 string                    `json:"jabatan,omitempty" gorm:"column:jabatan"`
	PangkatGolongan         string                    `json:"pangkat_golongan,omitempty" gorm:"column:pangkat_golongan"`
	UnitKerja               string                    `json:"unit_kerja,omitempty" gorm:"column:unit_kerja"`
	SubUnitKerja            string                    `json:"sub_unit_kerja,omitempty" gorm:"column:sub_unit_kerja"`
	SatuanKerja             string                    `json:"satuan_kerja,omitempty" gorm:"column:satuan_kerja"`
	StatusKepegawaian       string                    `json:"status_kepegawaian,omitempty" gorm:"column:status_kepegawaian"`
	AvatarURL               string                    `json:"avatar_url,omitempty" gorm:"column:avatar_url"`
	SystemRole              string                    `json:"system_role,omitempty" gorm:"column:system_role"`
	IsCoach                 bool                      `json:"is_coach" gorm:"column:is_coach"`
	IsMentor                bool                      `json:"is_mentor" gorm:"column:is_mentor"`
	IsConsultant            bool                      `json:"is_consultant" gorm:"column:is_consultant"`
	IsPractitionerAvailable bool                      `json:"is_practitioner_available" gorm:"column:is_practitioner_available"`
	Certificates            []PractitionerCertificate `json:"certificates" gorm:"-"`
}

// UserResponse represents safe user data returned in API responses with full SIK attributes.
type UserResponse struct {
	ID                     uuid.UUID   `json:"id"`
	NIP                    string      `json:"nip,omitempty"`
	Email                  string      `json:"email"`
	FullName               string      `json:"full_name"`
	Role                   Role        `json:"role"`
	Phone                  string      `json:"phone,omitempty"`
	AvatarURL              string      `json:"avatar_url,omitempty"`
	Provider               string      `json:"provider,omitempty"`
	IsActive               bool        `json:"is_active"`
	GelarDepan             string      `json:"gelar_depan,omitempty"`
	GelarBelakang          string      `json:"gelar_belakang,omitempty"`
	NamaLengkapGelar       string      `json:"nama_lengkap_gelar,omitempty"`
	TempatLahir            string      `json:"tempat_lahir,omitempty"`
	TanggalLahir           string      `json:"tanggal_lahir,omitempty"`
	JenisKelamin           string      `json:"jenis_kelamin,omitempty"`
	Agama                  string      `json:"agama,omitempty"`
	Jabatan                string      `json:"jabatan,omitempty"`
	JenisJabatan           string      `json:"jenis_jabatan,omitempty"`
	PangkatGolongan        string      `json:"pangkat_golongan,omitempty"`
	UnitKerja              string      `json:"unit_kerja,omitempty"`
	SubUnitKerja           string      `json:"sub_unit_kerja,omitempty"`
	SubUnitKerjaKode       string      `json:"sub_unit_kerja_kode,omitempty"`
	SatuanKerja            string      `json:"satuan_kerja,omitempty"`
	InstansiInduk          string      `json:"instansi_induk,omitempty"`
	Eselon                 string      `json:"eselon,omitempty"`
	StatusKepegawaian      string      `json:"status_kepegawaian,omitempty"`
	PendidikanTerakhir     string      `json:"pendidikan_terakhir,omitempty"`
	AtasanLangsungNIP      string      `json:"atasan_langsung_nip,omitempty"`
	AtasanLangsungNama     string      `json:"atasan_langsung_nama,omitempty"`
	AtasanLangsungJabatan  string      `json:"atasan_langsung_jabatan,omitempty"`
	MasaKerjaTahun          int                       `json:"masa_kerja_tahun"`
	MasaKerjaBulan          int                       `json:"masa_kerja_bulan"`
	IsCoach                 bool                      `json:"is_coach"`
	IsMentor                bool                      `json:"is_mentor"`
	IsConsultant            bool                      `json:"is_consultant"`
	IsPractitionerAvailable bool                      `json:"is_practitioner_available"`
	Certificates            []PractitionerCertificate `json:"certificates,omitempty"`
	SIKSyncedAt             *time.Time                `json:"sik_synced_at,omitempty"`
	SIKData                 interface{}               `json:"sik_data,omitempty"`
	CreatedAt               time.Time                 `json:"created_at"`
}

func (u *User) FormatNamaLengkap() string {
	var parts []string
	if strings.TrimSpace(u.GelarDepan) != "" {
		parts = append(parts, strings.TrimSpace(u.GelarDepan))
	}
	parts = append(parts, strings.TrimSpace(u.FullName))
	res := strings.Join(parts, " ")
	if strings.TrimSpace(u.GelarBelakang) != "" {
		res = res + ", " + strings.TrimSpace(u.GelarBelakang)
	}
	return res
}

func (u *User) ToResponse() *UserResponse {
	var parsedSIKData interface{}
	if u.SIKData != "" {
		_ = json.Unmarshal([]byte(u.SIKData), &parsedSIKData)
	}

	return &UserResponse{
		ID:                    u.ID,
		NIP:                   u.NIP,
		Email:                 u.Email,
		FullName:              u.FullName,
		Role:                  u.Role,
		Phone:                 u.Phone,
		AvatarURL:             u.AvatarURL,
		Provider:              u.Provider,
		IsActive:              u.IsActive,
		GelarDepan:            u.GelarDepan,
		GelarBelakang:         u.GelarBelakang,
		NamaLengkapGelar:      u.FormatNamaLengkap(),
		TempatLahir:           u.TempatLahir,
		TanggalLahir:          u.TanggalLahir,
		JenisKelamin:          u.JenisKelamin,
		Agama:                 u.Agama,
		Jabatan:               u.Jabatan,
		JenisJabatan:          u.JenisJabatan,
		PangkatGolongan:       u.PangkatGolongan,
		UnitKerja:             u.UnitKerja,
		SubUnitKerja:          u.SubUnitKerja,
		SubUnitKerjaKode:      u.SubUnitKerjaKode,
		SatuanKerja:           u.SatuanKerja,
		InstansiInduk:         u.InstansiInduk,
		Eselon:                u.Eselon,
		StatusKepegawaian:     u.StatusKepegawaian,
		PendidikanTerakhir:    u.PendidikanTerakhir,
		AtasanLangsungNIP:     u.AtasanLangsungNIP,
		AtasanLangsungNama:    u.AtasanLangsungNama,
		AtasanLangsungJabatan: u.AtasanLangsungJabatan,
		MasaKerjaTahun:          u.MasaKerjaTahun,
		MasaKerjaBulan:          u.MasaKerjaBulan,
		IsCoach:                 u.IsCoach,
		IsMentor:                u.IsMentor,
		IsConsultant:            u.IsConsultant,
		IsPractitionerAvailable: u.IsPractitionerAvailable,
		SIKSyncedAt:             u.SIKSyncedAt,
		SIKData:                 parsedSIKData,
		CreatedAt:               u.CreatedAt,
	}
}

// UserRepository defines database contracts for user module.
type UserRepository interface {
	EnsurePractitionerSchema(ctx context.Context) error
	Create(ctx context.Context, user *User) error
	FindByID(ctx context.Context, id uuid.UUID) (*User, error)
	FindByEmail(ctx context.Context, email string) (*User, error)
	FindByNIP(ctx context.Context, nip string) (*User, error)
	Update(ctx context.Context, user *User) error
	Delete(ctx context.Context, id uuid.UUID) error
	ListByRole(ctx context.Context, role Role) ([]User, error)
	CountAdminsByUnitKerja(ctx context.Context, unitKerja string) (int64, error)
	FindRolesByNIPs(ctx context.Context, nips []string) (map[string]Role, error)
	FindPractitionerInfoByNIPs(ctx context.Context, nips []string) (map[string]PractitionerSummary, error)
	ListAvailablePractitioners(ctx context.Context, roleType string, search string, unitKerja string, limit int) ([]AvailablePractitioner, error)
	ListCertificatesByNIP(ctx context.Context, nip string) ([]PractitionerCertificate, error)
	CreateCertificate(ctx context.Context, cert *PractitionerCertificate) error
	FindCertificateByID(ctx context.Context, id uuid.UUID) (*PractitionerCertificate, error)
	DeleteCertificate(ctx context.Context, id uuid.UUID) error
}

// UpdateProfileInput holds editable user profile fields for PUT/PATCH /api/v1/users/me.
type UpdateProfileInput struct {
	FullName           *string `json:"full_name,omitempty"`
	Email              *string `json:"email,omitempty"`
	Phone              *string `json:"phone,omitempty"`
	AvatarURL          *string `json:"avatar_url,omitempty"`
	GelarDepan         *string `json:"gelar_depan,omitempty"`
	GelarBelakang      *string `json:"gelar_belakang,omitempty"`
	TempatLahir        *string `json:"tempat_lahir,omitempty"`
	TanggalLahir       *string `json:"tanggal_lahir,omitempty"`
	JenisKelamin       *string `json:"jenis_kelamin,omitempty"`
	Agama              *string `json:"agama,omitempty"`
	Jabatan            *string `json:"jabatan,omitempty"`
	JenisJabatan       *string `json:"jenis_jabatan,omitempty"`
	PangkatGolongan    *string `json:"pangkat_golongan,omitempty"`
	UnitKerja          *string `json:"unit_kerja,omitempty"`
	SubUnitKerja       *string `json:"sub_unit_kerja,omitempty"`
	SatuanKerja        *string `json:"satuan_kerja,omitempty"`
	Eselon             *string `json:"eselon,omitempty"`
	PendidikanTerakhir *string `json:"pendidikan_terakhir,omitempty"`
}

// UserUsecase defines business logic contracts for user module.
type UserUsecase interface {
	GetProfile(ctx context.Context, userID uuid.UUID) (*UserResponse, error)
	UpdateProfile(ctx context.Context, userID uuid.UUID, input UpdateProfileInput) (*UserResponse, error)
	UpdatePractitionerAvailability(ctx context.Context, userID uuid.UUID, available bool) (*UserResponse, error)
	ListPractitioners(ctx context.Context, role Role) ([]UserResponse, error)
	ListAvailablePractitioners(ctx context.Context, roleType string, search string, unitKerja string, limit int) ([]AvailablePractitioner, error)
	SyncSIK(ctx context.Context, userID uuid.UUID) (*UserResponse, error)
}
