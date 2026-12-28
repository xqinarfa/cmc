package repository

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/google/uuid"
	"gorm.io/gorm"

	userdomain "github.com/kalanara/cmc-backend/internal/modules/user/domain"
	"github.com/kalanara/cmc-backend/internal/platform/database"
	sharederrors "github.com/kalanara/cmc-backend/internal/shared/domain"
)

type UserRepository struct {
	db *database.DB
}

func NewUserRepository(db *database.DB) *UserRepository {
	return &UserRepository{db: db}
}

func (r *UserRepository) EnsurePractitionerSchema(ctx context.Context) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	stmts := []string{
		`ALTER TABLE users
			ADD COLUMN IF NOT EXISTS is_coach BOOLEAN NOT NULL DEFAULT FALSE,
			ADD COLUMN IF NOT EXISTS is_mentor BOOLEAN NOT NULL DEFAULT FALSE,
			ADD COLUMN IF NOT EXISTS is_consultant BOOLEAN NOT NULL DEFAULT FALSE,
			ADD COLUMN IF NOT EXISTS is_practitioner_available BOOLEAN NOT NULL DEFAULT TRUE`,
		`CREATE INDEX IF NOT EXISTS idx_users_practitioner_roles
			ON users (is_coach, is_mentor, is_consultant, is_practitioner_available)
			WHERE deleted_at IS NULL`,
		`CREATE TABLE IF NOT EXISTS practitioner_certificates (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			nip VARCHAR(50) NOT NULL,
			user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
			title VARCHAR(255) NOT NULL,
			description TEXT NOT NULL DEFAULT '',
			file_name VARCHAR(255) NOT NULL,
			file_url VARCHAR(512) NOT NULL,
			file_size BIGINT NOT NULL DEFAULT 0,
			mime_type VARCHAR(120) NOT NULL DEFAULT '',
			created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
			updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		)`,
		`CREATE INDEX IF NOT EXISTS idx_practitioner_certificates_nip
			ON practitioner_certificates (nip)`,
	}

	for _, stmt := range stmts {
		if err := r.db.GormDB.WithContext(ctxTimeout).Exec(stmt).Error; err != nil {
			return fmt.Errorf("failed to ensure practitioner schema: %w", err)
		}
	}
	return nil
}

func (r *UserRepository) Create(ctx context.Context, user *userdomain.User) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	result := omitEmptySIKData(r.db.GormDB.WithContext(ctxTimeout), user).Create(user)
	if result.Error != nil {
		if errors.Is(result.Error, gorm.ErrDuplicatedKey) {
			return sharederrors.ErrUserAlreadyExists
		}
		return fmt.Errorf("failed to create user in db: %w", result.Error)
	}
	return nil
}

func (r *UserRepository) FindByID(ctx context.Context, id uuid.UUID) (*userdomain.User, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var user userdomain.User
	result := r.db.GormDB.WithContext(ctxTimeout).Where("id = ? AND deleted_at IS NULL", id).First(&user)
	if result.Error != nil {
		if errors.Is(result.Error, gorm.ErrRecordNotFound) {
			return nil, sharederrors.ErrUserNotFound
		}
		return nil, fmt.Errorf("failed to find user by id: %w", result.Error)
	}
	return &user, nil
}

func (r *UserRepository) FindByEmail(ctx context.Context, email string) (*userdomain.User, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var user userdomain.User
	result := r.db.GormDB.WithContext(ctxTimeout).Where("email = ? AND deleted_at IS NULL", email).First(&user)
	if result.Error != nil {
		if errors.Is(result.Error, gorm.ErrRecordNotFound) {
			return nil, sharederrors.ErrUserNotFound
		}
		return nil, fmt.Errorf("failed to find user by email: %w", result.Error)
	}
	return &user, nil
}

func (r *UserRepository) FindByNIP(ctx context.Context, nip string) (*userdomain.User, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var user userdomain.User
	result := r.db.GormDB.WithContext(ctxTimeout).Where("nip = ? AND deleted_at IS NULL", nip).First(&user)
	if result.Error != nil {
		if errors.Is(result.Error, gorm.ErrRecordNotFound) {
			return nil, sharederrors.ErrUserNotFound
		}
		return nil, fmt.Errorf("failed to find user by nip: %w", result.Error)
	}
	return &user, nil
}


func (r *UserRepository) Update(ctx context.Context, user *userdomain.User) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	result := omitEmptySIKData(r.db.GormDB.WithContext(ctxTimeout), user).Save(user)
	if result.Error != nil {
		return fmt.Errorf("failed to update user: %w", result.Error)
	}
	return nil
}

// omitEmptySIKData melewati kolom sik_data (JSONB) bila kosong. String kosong
// bukan JSON valid, sehingga Postgres menolaknya dengan "invalid input syntax
// for type json" (mis. user baru dari SSO EduHub/HubNet/Google yang belum
// punya data SIK). Dengan di-omit, kolom tetap NULL / nilai lama dipertahankan.
func omitEmptySIKData(db *gorm.DB, user *userdomain.User) *gorm.DB {
	if strings.TrimSpace(user.SIKData) == "" {
		return db.Omit("SIKData")
	}
	return db
}

func (r *UserRepository) Delete(ctx context.Context, id uuid.UUID) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	result := r.db.GormDB.WithContext(ctxTimeout).Delete(&userdomain.User{}, id)
	if result.Error != nil {
		return fmt.Errorf("failed to delete user: %w", result.Error)
	}
	return nil
}

func (r *UserRepository) ListByRole(ctx context.Context, role userdomain.Role) ([]userdomain.User, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var users []userdomain.User
	query := r.db.GormDB.WithContext(ctxTimeout).Where("is_active = true AND deleted_at IS NULL")
	if role != "" {
		query = query.Where("role = ? OR role = ?", role, role.Normalize())
	} else {
		query = query.Where("role = 'pegawai' OR role IN ('coach', 'mentor', 'counselor', 'client')")
	}

	result := query.Order("full_name asc").Find(&users)
	if result.Error != nil {
		return nil, fmt.Errorf("failed to list users by role: %w", result.Error)
	}
	return users, nil
}

func (r *UserRepository) CountAdminsByUnitKerja(ctx context.Context, unitKerja string) (int64, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var count int64
	cleanUnit := strings.TrimSpace(unitKerja)
	query := r.db.GormDB.WithContext(ctxTimeout).
		Model(&userdomain.User{}).
		Where("is_active = true AND deleted_at IS NULL AND role IN ('admin', 'super_admin')")

	if cleanUnit != "" {
		query = query.Where("unit_kerja ILIKE ?", "%"+cleanUnit+"%")
	}

	if err := query.Count(&count).Error; err != nil {
		return 0, fmt.Errorf("failed to count unit admins: %w", err)
	}
	return count, nil
}

func (r *UserRepository) FindRolesByNIPs(ctx context.Context, nips []string) (map[string]userdomain.Role, error) {
	if len(nips) == 0 {
		return map[string]userdomain.Role{}, nil
	}

	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	type nipRole struct {
		NIP  string          `gorm:"column:nip"`
		Role userdomain.Role `gorm:"column:role"`
	}

	var results []nipRole
	err := r.db.GormDB.WithContext(ctxTimeout).
		Table("users").
		Select("nip, role").
		Where("nip IN (?) AND deleted_at IS NULL", nips).
		Scan(&results).Error

	if err != nil {
		return nil, fmt.Errorf("failed to fetch roles by nips: %w", err)
	}

	roleMap := make(map[string]userdomain.Role, len(results))
	for _, res := range results {
		if res.NIP != "" {
			roleMap[res.NIP] = res.Role
		}
	}
	return roleMap, nil
}

func (r *UserRepository) FindPractitionerInfoByNIPs(ctx context.Context, nips []string) (map[string]userdomain.PractitionerSummary, error) {
	if len(nips) == 0 {
		return map[string]userdomain.PractitionerSummary{}, nil
	}

	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	type userRow struct {
		NIP                     string          `gorm:"column:nip"`
		Role                    userdomain.Role `gorm:"column:role"`
		IsCoach                 bool            `gorm:"column:is_coach"`
		IsMentor                bool            `gorm:"column:is_mentor"`
		IsConsultant            bool            `gorm:"column:is_consultant"`
		IsPractitionerAvailable bool            `gorm:"column:is_practitioner_available"`
	}

	var rows []userRow
	err := r.db.GormDB.WithContext(ctxTimeout).
		Table("users").
		Select("nip, role, is_coach, is_mentor, is_consultant, is_practitioner_available").
		Where("nip IN (?) AND deleted_at IS NULL", nips).
		Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("failed to fetch practitioner info by nips: %w", err)
	}

	type certCountRow struct {
		NIP   string `gorm:"column:nip"`
		Total int    `gorm:"column:total"`
	}
	var certRows []certCountRow
	_ = r.db.GormDB.WithContext(ctxTimeout).
		Table("practitioner_certificates").
		Select("nip, COUNT(*) AS total").
		Where("nip IN (?)", nips).
		Group("nip").
		Scan(&certRows).Error

	certCounts := make(map[string]int, len(certRows))
	for _, cr := range certRows {
		certCounts[cr.NIP] = cr.Total
	}

	summaryMap := make(map[string]userdomain.PractitionerSummary, len(nips))
	for _, row := range rows {
		if row.NIP == "" {
			continue
		}
		summaryMap[row.NIP] = userdomain.PractitionerSummary{
			NIP:                     row.NIP,
			Role:                    row.Role,
			IsCoach:                 row.IsCoach,
			IsMentor:                row.IsMentor,
			IsConsultant:            row.IsConsultant,
			IsPractitionerAvailable: row.IsPractitionerAvailable,
			CertificatesCount:       certCounts[row.NIP],
		}
	}
	for nip, cnt := range certCounts {
		if _, exists := summaryMap[nip]; !exists {
			summaryMap[nip] = userdomain.PractitionerSummary{
				NIP:               nip,
				Role:              userdomain.RolePegawai,
				CertificatesCount: cnt,
			}
		}
	}

	return summaryMap, nil
}

func (r *UserRepository) ListAvailablePractitioners(ctx context.Context, roleType string, search string, unitKerja string, limit int) ([]userdomain.AvailablePractitioner, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	if limit <= 0 || limit > 200 {
		limit = 100
	}

	query := r.db.GormDB.WithContext(ctxTimeout).
		Table("users AS u").
		Select(`
			u.id,
			u.nip,
			COALESCE(NULLIF(u.full_name, ''), s.nama, '') AS full_name,
			COALESCE(NULLIF(s.nama, ''), u.full_name, '') AS nama,
			u.email,
			COALESCE(NULLIF(u.jabatan, ''), s.jabatan, '') AS jabatan,
			COALESCE(NULLIF(u.pangkat_golongan, ''), s.pangkat, '') AS pangkat_golongan,
			COALESCE(NULLIF(u.unit_kerja, ''), s.unit_kerja, '') AS unit_kerja,
			COALESCE(NULLIF(u.sub_unit_kerja, ''), s.sub_unit_kerja, '') AS sub_unit_kerja,
			COALESCE(NULLIF(u.satuan_kerja, ''), s.satuan_kerja, '') AS satuan_kerja,
			COALESCE(NULLIF(u.status_kepegawaian, ''), s.status_kepegawaian, 'PNS') AS status_kepegawaian,
			u.avatar_url,
			u.role AS system_role,
			u.is_coach,
			u.is_mentor,
			u.is_consultant,
			u.is_practitioner_available
		`).
		Joins("LEFT JOIN sik_pegawai AS s ON s.nip = u.nip").
		Where("u.is_active = true AND u.deleted_at IS NULL AND u.is_practitioner_available = true")

	switch strings.ToLower(strings.TrimSpace(roleType)) {
	case "coaching", "coach":
		query = query.Where("u.is_coach = true")
	case "mentoring", "mentor":
		query = query.Where("u.is_mentor = true")
	case "counseling", "consultant", "counselor", "konseling", "konselor":
		query = query.Where("u.is_consultant = true")
	default:
		query = query.Where("(u.is_coach = true OR u.is_mentor = true OR u.is_consultant = true)")
	}

	if cleanUnit := strings.TrimSpace(unitKerja); cleanUnit != "" {
		likeUnit := "%" + cleanUnit + "%"
		query = query.Where("(u.unit_kerja ILIKE ? OR s.unit_kerja ILIKE ?)", likeUnit, likeUnit)
	}

	if cleanSearch := strings.TrimSpace(search); cleanSearch != "" {
		likeSearch := "%" + cleanSearch + "%"
		query = query.Where(
			"(u.full_name ILIKE ? OR s.nama ILIKE ? OR u.nip ILIKE ? OR u.jabatan ILIKE ? OR u.unit_kerja ILIKE ?)",
			likeSearch, likeSearch, likeSearch, likeSearch, likeSearch,
		)
	}

	var list []userdomain.AvailablePractitioner
	if err := query.Order("u.full_name ASC").Limit(limit).Scan(&list).Error; err != nil {
		return nil, fmt.Errorf("failed to list available practitioners: %w", err)
	}

	if len(list) == 0 {
		return []userdomain.AvailablePractitioner{}, nil
	}

	// Batch-load all certificates in a single query (zero N+1)
	nips := make([]string, 0, len(list))
	for _, item := range list {
		if item.NIP != "" {
			nips = append(nips, item.NIP)
		}
	}

	certsByNIP := make(map[string][]userdomain.PractitionerCertificate)
	if len(nips) > 0 {
		var certs []userdomain.PractitionerCertificate
		if err := r.db.GormDB.WithContext(ctxTimeout).
			Where("nip IN (?)", nips).
			Order("created_at DESC").
			Find(&certs).Error; err == nil {
			for _, cert := range certs {
				certsByNIP[cert.NIP] = append(certsByNIP[cert.NIP], cert)
			}
		}
	}

	for i := range list {
		if cList, ok := certsByNIP[list[i].NIP]; ok {
			list[i].Certificates = cList
		} else {
			list[i].Certificates = []userdomain.PractitionerCertificate{}
		}
	}

	return list, nil
}

func (r *UserRepository) ListCertificatesByNIP(ctx context.Context, nip string) ([]userdomain.PractitionerCertificate, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var certs []userdomain.PractitionerCertificate
	err := r.db.GormDB.WithContext(ctxTimeout).
		Where("nip = ?", strings.TrimSpace(nip)).
		Order("created_at DESC").
		Find(&certs).Error
	if err != nil {
		return nil, fmt.Errorf("failed to list practitioner certificates: %w", err)
	}
	if certs == nil {
		return []userdomain.PractitionerCertificate{}, nil
	}
	return certs, nil
}

func (r *UserRepository) CreateCertificate(ctx context.Context, cert *userdomain.PractitionerCertificate) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	if cert.ID == uuid.Nil {
		cert.ID = uuid.New()
	}
	if err := r.db.GormDB.WithContext(ctxTimeout).Create(cert).Error; err != nil {
		return fmt.Errorf("failed to create practitioner certificate: %w", err)
	}
	return nil
}

func (r *UserRepository) FindCertificateByID(ctx context.Context, id uuid.UUID) (*userdomain.PractitionerCertificate, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var cert userdomain.PractitionerCertificate
	if err := r.db.GormDB.WithContext(ctxTimeout).Where("id = ?", id).First(&cert).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, sharederrors.ErrBadRequest
		}
		return nil, fmt.Errorf("failed to find practitioner certificate: %w", err)
	}
	return &cert, nil
}

func (r *UserRepository) DeleteCertificate(ctx context.Context, id uuid.UUID) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	if err := r.db.GormDB.WithContext(ctxTimeout).Where("id = ?", id).Delete(&userdomain.PractitionerCertificate{}).Error; err != nil {
		return fmt.Errorf("failed to delete practitioner certificate: %w", err)
	}
	return nil
}
