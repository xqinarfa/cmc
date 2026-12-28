package repository

import (
	"context"
	"errors"
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	sessiondomain "github.com/kalanara/cmc-backend/internal/modules/session/domain"
	"github.com/kalanara/cmc-backend/internal/platform/database"
	sharederrors "github.com/kalanara/cmc-backend/internal/shared/domain"
)

type SessionRepository struct {
	db *database.DB
}

func NewSessionRepository(db *database.DB) *SessionRepository {
	return &SessionRepository{db: db}
}

func (r *SessionRepository) EnsureModeratorSchema(ctx context.Context) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	stmts := []string{
		`ALTER TABLE session_peserta ADD COLUMN IF NOT EXISTS is_moderator BOOLEAN NOT NULL DEFAULT FALSE`,
		`CREATE UNIQUE INDEX IF NOT EXISTS idx_session_peserta_single_moderator ON session_peserta (session_id) WHERE is_moderator = TRUE`,
	}
	for _, stmt := range stmts {
		if err := r.db.GormDB.WithContext(ctxTimeout).Exec(stmt).Error; err != nil {
			return fmt.Errorf("failed to ensure moderator schema: %w", err)
		}
	}
	return nil
}

func (r *SessionRepository) Create(ctx context.Context, session *sessiondomain.Session) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	result := r.db.GormDB.WithContext(ctxTimeout).Create(session)
	if result.Error != nil {
		return fmt.Errorf("failed to create session: %w", result.Error)
	}
	return nil
}

func (r *SessionRepository) EnsurePractitionerVerificationSchema(ctx context.Context) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	stmt := `
		ALTER TABLE sessions
			ADD COLUMN IF NOT EXISTS practitioner_decision VARCHAR(30) NOT NULL DEFAULT '',
			ADD COLUMN IF NOT EXISTS practitioner_note TEXT NOT NULL DEFAULT '',
			ADD COLUMN IF NOT EXISTS practitioner_decided_at TIMESTAMPTZ,
			ADD COLUMN IF NOT EXISTS practitioner_decided_by VARCHAR(255) NOT NULL DEFAULT '';
	`
	if err := r.db.GormDB.WithContext(ctxTimeout).Exec(stmt).Error; err != nil {
		return fmt.Errorf("failed to ensure practitioner verification schema: %w", err)
	}
	return nil
}

func (r *SessionRepository) EnsureHasilCoachingSchema(ctx context.Context) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	stmts := []string{
		`ALTER TABLE sessions
			ADD COLUMN IF NOT EXISTS hasil_coaching TEXT NOT NULL DEFAULT '',
			ADD COLUMN IF NOT EXISTS hasil_tindak_lanjut TEXT NOT NULL DEFAULT '',
			ADD COLUMN IF NOT EXISTS hasil_dampak_kinerja TEXT NOT NULL DEFAULT '',
			ADD COLUMN IF NOT EXISTS hasil_submitted_at TIMESTAMPTZ,
			ADD COLUMN IF NOT EXISTS hasil_submitted_by VARCHAR(255) NOT NULL DEFAULT '',
			ADD COLUMN IF NOT EXISTS hasil_submitted_nip VARCHAR(50) NOT NULL DEFAULT ''`,
		`ALTER TABLE session_peserta
			ADD COLUMN IF NOT EXISTS hasil_coaching TEXT NOT NULL DEFAULT '',
			ADD COLUMN IF NOT EXISTS hasil_tindak_lanjut TEXT NOT NULL DEFAULT '',
			ADD COLUMN IF NOT EXISTS hasil_dampak_kinerja TEXT NOT NULL DEFAULT '',
			ADD COLUMN IF NOT EXISTS hasil_submitted_at TIMESTAMPTZ`,
		`ALTER TABLE session_pertemuan_peserta_catatan
			ADD COLUMN IF NOT EXISTS durasi_menit INT NOT NULL DEFAULT 120`,
	}
	for _, stmt := range stmts {
		if err := r.db.GormDB.WithContext(ctxTimeout).Exec(stmt).Error; err != nil {
			return fmt.Errorf("failed to ensure hasil coaching schema: %w", err)
		}
	}
	return nil
}

func (r *SessionRepository) SavePesertaHasilCoaching(ctx context.Context, sessionID uuid.UUID, nip string, hasil string, tindakLanjut string, dampakKinerja string, submittedAt time.Time) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	return r.db.GormDB.WithContext(ctxTimeout).
		Model(&sessiondomain.SessionPeserta{}).
		Where("session_id = ? AND LOWER(TRIM(nip)) = LOWER(TRIM(?))", sessionID, nip).
		Updates(map[string]interface{}{
			"hasil_coaching":       hasil,
			"hasil_tindak_lanjut":  tindakLanjut,
			"hasil_dampak_kinerja": dampakKinerja,
			"hasil_submitted_at":   submittedAt,
		}).Error
}

func (r *SessionRepository) Update(ctx context.Context, session *sessiondomain.Session) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	updates := map[string]interface{}{
		"status":                  session.Status,
		"title":                   session.Title,
		"topic":                   session.Topic,
		"objective":               session.Objective,
		"type":                    session.Type,
		"session_format":          session.SessionFormat,
		"target_jp":               session.TargetJP,
		"notes":                   session.Notes,
		"alert_type":              session.AlertType,
		"alert_text":              session.AlertText,
		"alert_author":            session.AlertAuthor,
		"practitioner_decision":   session.PractitionerDecision,
		"practitioner_note":       session.PractitionerNote,
		"practitioner_decided_at": session.PractitionerDecidedAt,
		"practitioner_decided_by": session.PractitionerDecidedBy,
		"hasil_coaching":          session.HasilCoaching,
		"hasil_tindak_lanjut":     session.HasilTindakLanjut,
		"hasil_dampak_kinerja":    session.HasilDampakKinerja,
		"hasil_submitted_at":      session.HasilSubmittedAt,
		"hasil_submitted_by":      session.HasilSubmittedBy,
		"hasil_submitted_nip":     session.HasilSubmittedNIP,
		"atasan_nip":              session.AtasanNIP,
		"atasan_nama":             session.AtasanNama,
		"atasan_jabatan":          session.AtasanJabatan,
	}
	if session.PractitionerID != uuid.Nil {
		updates["practitioner_id"] = session.PractitionerID
	}
	if session.ClientID != uuid.Nil {
		updates["client_id"] = session.ClientID
	}

	result := r.db.GormDB.WithContext(ctxTimeout).
		Model(&sessiondomain.Session{}).
		Where("id = ?", session.ID).
		Updates(updates)
	if result.Error != nil {
		return fmt.Errorf("failed to update session: %w", result.Error)
	}
	return nil
}

func (r *SessionRepository) FindByID(ctx context.Context, id uuid.UUID) (*sessiondomain.Session, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var session sessiondomain.Session
	result := r.db.GormDB.WithContext(ctxTimeout).
		Preload("Client").
		Preload("Practitioner").
		Preload("PesertaList", func(db *gorm.DB) *gorm.DB {
			return db.Order("role_in_session asc, created_at asc")
		}).
		Preload("PertemuanList", func(db *gorm.DB) *gorm.DB {
			return db.Order("meeting_number asc")
		}).
		Preload("PertemuanList.CatatanList", func(db *gorm.DB) *gorm.DB {
			return db.Order("created_at asc")
		}).
		Preload("Meetings", func(db *gorm.DB) *gorm.DB {
			return db.Order("meeting_number asc")
		}).
		Preload("ActivityLogs", func(db *gorm.DB) *gorm.DB {
			return db.Order("created_at desc")
		}).
		Where("id = ?", id).
		First(&session)

	if result.Error != nil {
		if errors.Is(result.Error, gorm.ErrRecordNotFound) {
			return nil, sharederrors.ErrSessionNotFound
		}
		return nil, fmt.Errorf("failed to find session: %w", result.Error)
	}

	// Auto-fallback: if PesertaList is empty but Client exists, populate it in-memory or in DB
	if len(session.PesertaList) == 0 && session.Client != nil {
		peserta := sessiondomain.SessionPeserta{
			ID:            uuid.New(),
			SessionID:     session.ID,
			UserID:        &session.ClientID,
			NIP:           session.Client.NIP,
			Nama:          session.Client.FullName,
			Email:         session.Client.Email,
			Jabatan:       session.Client.Jabatan,
			UnitKerja:     session.Client.UnitKerja,
			RoleInSession: "utama",
			CurrentJP:     session.CurrentJP,
			TargetJP:      session.TargetJP,
			Status:        "active",
		}
		_ = r.db.GormDB.WithContext(ctxTimeout).Create(&peserta)
		session.PesertaList = []sessiondomain.SessionPeserta{peserta}
	}

	return &session, nil
}

func (r *SessionRepository) FindByClientID(ctx context.Context, clientID uuid.UUID) ([]sessiondomain.Session, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var sessions []sessiondomain.Session
	result := r.db.GormDB.WithContext(ctxTimeout).
		Preload("Client").
		Preload("Practitioner").
		Preload("PesertaList").
		Preload("PertemuanList").
		Preload("Meetings", func(db *gorm.DB) *gorm.DB {
			return db.Order("meeting_number asc")
		}).
		Where("client_id = ?", clientID).
		Order("created_at desc").
		Find(&sessions)

	if result.Error != nil {
		return nil, fmt.Errorf("failed to list client sessions: %w", result.Error)
	}
	return sessions, nil
}

func (r *SessionRepository) FindByPractitionerID(ctx context.Context, practitionerID uuid.UUID) ([]sessiondomain.Session, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var sessions []sessiondomain.Session
	result := r.db.GormDB.WithContext(ctxTimeout).
		Preload("Client").
		Preload("Practitioner").
		Preload("PesertaList").
		Preload("PertemuanList").
		Preload("Meetings", func(db *gorm.DB) *gorm.DB {
			return db.Order("meeting_number asc")
		}).
		Where("practitioner_id = ?", practitionerID).
		Order("created_at desc").
		Find(&sessions)

	if result.Error != nil {
		return nil, fmt.Errorf("failed to list practitioner sessions: %w", result.Error)
	}
	return sessions, nil
}

func (r *SessionRepository) FindByInvolvement(ctx context.Context, userID uuid.UUID, nip string) ([]sessiondomain.Session, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var sessions []sessiondomain.Session
	query := r.db.GormDB.WithContext(ctxTimeout).
		Preload("Client").
		Preload("Practitioner").
		Preload("PesertaList").
		Preload("PertemuanList").
		Preload("Meetings", func(db *gorm.DB) *gorm.DB {
			return db.Order("meeting_number asc")
		})

	cleanNIP := strings.TrimSpace(nip)
	if cleanNIP != "" {
		query = query.Joins("LEFT JOIN users AS c ON c.id = sessions.client_id").
			Where(`
				sessions.client_id = ? 
				OR sessions.practitioner_id = ? 
				OR sessions.atasan_nip = ? 
				OR c.atasan_langsung_nip = ?
				OR sessions.id IN (SELECT session_id FROM session_peserta WHERE user_id = ? OR nip = ?)
			`, userID, userID, cleanNIP, cleanNIP, userID, cleanNIP)
	} else {
		query = query.Where(`
			sessions.client_id = ? 
			OR sessions.practitioner_id = ?
			OR sessions.id IN (SELECT session_id FROM session_peserta WHERE user_id = ?)
		`, userID, userID, userID)
	}

	result := query.Order("sessions.created_at desc").Find(&sessions)
	if result.Error != nil {
		return nil, fmt.Errorf("failed to list involved sessions: %w", result.Error)
	}
	return sessions, nil
}

func (r *SessionRepository) FindAll(ctx context.Context) ([]sessiondomain.Session, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var sessions []sessiondomain.Session
	result := r.db.GormDB.WithContext(ctxTimeout).
		Preload("Client").
		Preload("Practitioner").
		Preload("PesertaList").
		Preload("PertemuanList").
		Preload("Meetings", func(db *gorm.DB) *gorm.DB {
			return db.Order("meeting_number asc")
		}).
		Order("created_at desc").
		Find(&sessions)

	if result.Error != nil {
		return nil, fmt.Errorf("failed to list all sessions: %w", result.Error)
	}
	return sessions, nil
}

func extractSubUnitKodePrefix(kode string) string {
	clean := strings.TrimSpace(kode)
	if len(clean) < 9 {
		return ""
	}
	for _, ch := range clean {
		if ch < '0' || ch > '9' {
			return ""
		}
	}
	prefix := clean
	for len(prefix) > 6 && strings.HasSuffix(prefix, "000") {
		prefix = strings.TrimSuffix(prefix, "000")
	}
	// Require at least 9 digits (Bidang/Bagian level or deeper) so sub-unit prefix never expands to whole unit_kerja
	if len(prefix) < 9 {
		return ""
	}
	return prefix
}

// FindPaginated retrieves paginated sessions using SQL-level filtering, COUNT, LIMIT/OFFSET,
// and single-query LEFT JOINs for Client & Practitioner to completely avoid N+1 queries.
func (r *SessionRepository) FindPaginated(ctx context.Context, isAdmin bool, userID uuid.UUID, nip string, filter sessiondomain.SessionListFilter) ([]sessiondomain.Session, int64, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	page := filter.Page
	if page < 1 {
		page = 1
	}
	limit := filter.Limit
	if limit < 1 {
		limit = 10
	}
	if limit > 100 {
		limit = 100
	}
	offset := (page - 1) * limit

	cleanNIP := strings.TrimSpace(nip)
	cleanStatus := strings.ToLower(strings.TrimSpace(filter.Status))
	cleanType := strings.ToLower(strings.TrimSpace(filter.Type))
	if cleanType == "konseling" {
		cleanType = string(sessiondomain.TypeCounseling)
	}
	if cleanStatus == "all" || cleanStatus == "semua" {
		cleanStatus = ""
	}
	if cleanType == "all" || cleanType == "semua" {
		cleanType = ""
	}
	cleanSearch := strings.TrimSpace(filter.Search)
	cleanSort := strings.ToLower(strings.TrimSpace(filter.Sort))

	applyFilters := func(q *gorm.DB) *gorm.DB {
		scopeLevel := ""
		if filter.AccessScope != nil {
			scopeLevel = strings.ToLower(strings.TrimSpace(filter.AccessScope.Level))
		} else if isAdmin {
			scopeLevel = sessiondomain.AccessScopeAll
		} else {
			scopeLevel = sessiondomain.AccessScopeMine
		}

		if scopeLevel != sessiondomain.AccessScopeAll {
			clauses := make([]string, 0, 12)
			args := make([]interface{}, 0, 20)

			// 1. Always include sessions directly involving the authenticated user
			if cleanNIP != "" {
				clauses = append(clauses,
					`sessions.client_id = ?`,
					`sessions.practitioner_id = ?`,
					`LOWER(TRIM(sessions.atasan_nip)) = LOWER(?)`,
					`LOWER(TRIM("Client"."atasan_langsung_nip")) = LOWER(?)`,
					`LOWER(TRIM("Practitioner"."nip")) = LOWER(?)`,
					`EXISTS (SELECT 1 FROM session_peserta sp WHERE sp.session_id = sessions.id AND (sp.user_id = ? OR LOWER(TRIM(sp.nip)) = LOWER(?)))`,
				)
				args = append(args, userID, userID, cleanNIP, cleanNIP, cleanNIP, userID, cleanNIP)
			} else {
				clauses = append(clauses,
					`sessions.client_id = ?`,
					`sessions.practitioner_id = ?`,
					`EXISTS (SELECT 1 FROM session_peserta sp WHERE sp.session_id = sessions.id AND sp.user_id = ?)`,
				)
				args = append(args, userID, userID, userID)
			}

			// 2. Hierarchical organizational visibility (Admin unit_kerja, Eselon I satuan_kerja, Eselon II/Kepala Unit unit_kerja, Eselon III/IV sub_unit + subordinates)
			if filter.AccessScope != nil {
				switch scopeLevel {
				case sessiondomain.AccessScopeSatuanKerja:
					if satker := strings.TrimSpace(filter.AccessScope.SatuanKerja); satker != "" {
						clauses = append(clauses,
							`LOWER(TRIM("Client"."satuan_kerja")) = LOWER(?)`,
							`EXISTS (SELECT 1 FROM session_peserta sp WHERE sp.session_id = sessions.id AND LOWER(TRIM(sp.satuan_kerja)) = LOWER(?))`,
							`EXISTS (SELECT 1 FROM sik_pegawai kp WHERE LOWER(TRIM(kp.nip)) = LOWER(TRIM("Client"."nip")) AND LOWER(TRIM(kp.satuan_kerja)) = LOWER(?))`,
							`EXISTS (SELECT 1 FROM session_peserta sp JOIN sik_pegawai kp ON LOWER(TRIM(kp.nip)) = LOWER(TRIM(sp.nip)) WHERE sp.session_id = sessions.id AND LOWER(TRIM(kp.satuan_kerja)) = LOWER(?))`,
						)
						args = append(args, satker, satker, satker, satker)
					}
				case sessiondomain.AccessScopeUnitKerja:
					if unit := strings.TrimSpace(filter.AccessScope.UnitKerja); unit != "" {
						clauses = append(clauses,
							`LOWER(TRIM("Client"."unit_kerja")) = LOWER(?)`,
							`EXISTS (SELECT 1 FROM session_peserta sp WHERE sp.session_id = sessions.id AND LOWER(TRIM(sp.unit_kerja)) = LOWER(?))`,
							`EXISTS (SELECT 1 FROM sik_pegawai kp WHERE LOWER(TRIM(kp.nip)) = LOWER(TRIM("Client"."nip")) AND LOWER(TRIM(kp.unit_kerja)) = LOWER(?))`,
							`EXISTS (SELECT 1 FROM session_peserta sp JOIN sik_pegawai kp ON LOWER(TRIM(kp.nip)) = LOWER(TRIM(sp.nip)) WHERE sp.session_id = sessions.id AND LOWER(TRIM(kp.unit_kerja)) = LOWER(?))`,
						)
						args = append(args, unit, unit, unit, unit)
					}
				case sessiondomain.AccessScopeSubUnit:
					unit := strings.TrimSpace(filter.AccessScope.UnitKerja)
					subUnit := strings.TrimSpace(filter.AccessScope.SubUnitKerja)
					subPrefix := extractSubUnitKodePrefix(filter.AccessScope.SubUnitKerjaKode)

					if subUnit != "" {
						if unit != "" {
							clauses = append(clauses,
								`(LOWER(TRIM("Client"."unit_kerja")) = LOWER(?) AND LOWER(TRIM("Client"."sub_unit_kerja")) = LOWER(?))`,
								`EXISTS (SELECT 1 FROM sik_pegawai kp WHERE LOWER(TRIM(kp.nip)) = LOWER(TRIM("Client"."nip")) AND LOWER(TRIM(kp.unit_kerja)) = LOWER(?) AND LOWER(TRIM(kp.sub_unit_kerja)) = LOWER(?))`,
								`EXISTS (SELECT 1 FROM session_peserta sp JOIN sik_pegawai kp ON LOWER(TRIM(kp.nip)) = LOWER(TRIM(sp.nip)) WHERE sp.session_id = sessions.id AND LOWER(TRIM(kp.unit_kerja)) = LOWER(?) AND LOWER(TRIM(kp.sub_unit_kerja)) = LOWER(?))`,
							)
							args = append(args, unit, subUnit, unit, subUnit, unit, subUnit)
						} else {
							clauses = append(clauses,
								`LOWER(TRIM("Client"."sub_unit_kerja")) = LOWER(?)`,
								`EXISTS (SELECT 1 FROM sik_pegawai kp WHERE LOWER(TRIM(kp.nip)) = LOWER(TRIM("Client"."nip")) AND LOWER(TRIM(kp.sub_unit_kerja)) = LOWER(?))`,
								`EXISTS (SELECT 1 FROM session_peserta sp JOIN sik_pegawai kp ON LOWER(TRIM(kp.nip)) = LOWER(TRIM(sp.nip)) WHERE sp.session_id = sessions.id AND LOWER(TRIM(kp.sub_unit_kerja)) = LOWER(?))`,
							)
							args = append(args, subUnit, subUnit, subUnit)
						}
					}

					if subPrefix != "" {
						likePrefix := subPrefix + "%"
						clauses = append(clauses,
							`TRIM("Client"."sub_unit_kerja_kode") LIKE ?`,
							`EXISTS (SELECT 1 FROM sik_pegawai kp WHERE LOWER(TRIM(kp.nip)) = LOWER(TRIM("Client"."nip")) AND TRIM(kp.sub_unit_kerja_kode) LIKE ?)`,
							`EXISTS (SELECT 1 FROM session_peserta sp JOIN sik_pegawai kp ON LOWER(TRIM(kp.nip)) = LOWER(TRIM(sp.nip)) WHERE sp.session_id = sessions.id AND TRIM(kp.sub_unit_kerja_kode) LIKE ?)`,
						)
						args = append(args, likePrefix, likePrefix, likePrefix)
					}

					// Include direct and 2-level indirect subordinates via atasan_langsung_nip chain
					if cleanNIP != "" {
						clauses = append(clauses,
							`EXISTS (
								SELECT 1 FROM sik_pegawai kp
								WHERE (LOWER(TRIM(kp.nip)) = LOWER(TRIM("Client"."nip"))
									OR EXISTS (SELECT 1 FROM session_peserta sp WHERE sp.session_id = sessions.id AND LOWER(TRIM(sp.nip)) = LOWER(TRIM(kp.nip))))
								AND (
									LOWER(TRIM(kp.atasan_langsung_nip)) = LOWER(?)
									OR EXISTS (
										SELECT 1 FROM sik_pegawai mid
										WHERE LOWER(TRIM(mid.nip)) = LOWER(TRIM(kp.atasan_langsung_nip))
										AND LOWER(TRIM(mid.atasan_langsung_nip)) = LOWER(?)
									)
								)
							)`,
						)
						args = append(args, cleanNIP, cleanNIP)
					}
				}
			}

			q = q.Where("("+strings.Join(clauses, " OR ")+")", args...)
		}

		if cleanStatus != "" {
			switch cleanStatus {
			case "menunggu_praktisi":
				q = q.Where("LOWER(sessions.status) = ?", "awaiting_practitioner")
			case "menunggu_verifikator":
				q = q.Where("LOWER(sessions.status) = ?", "pending")
			case "perlu_tindakan":
				q = q.Where("LOWER(sessions.status) IN ?", []string{"awaiting_practitioner", "awaiting_participant_result", "pending", "rejected"})
			case "berlangsung":
				q = q.Where("LOWER(sessions.status) IN ?", []string{"confirmed", "awaiting_participant_result", "rejected"})
			case "selesai":
				q = q.Where("LOWER(sessions.status) IN ?", []string{"completed", "cancelled"})
			case "ditolak":
				q = q.Where("LOWER(sessions.status) = ?", "declined")
			default:
				if strings.Contains(cleanStatus, ",") {
					parts := strings.Split(cleanStatus, ",")
					cleanedParts := make([]string, 0, len(parts))
					for _, p := range parts {
						if t := strings.TrimSpace(p); t != "" {
							cleanedParts = append(cleanedParts, t)
						}
					}
					if len(cleanedParts) > 0 {
						q = q.Where("LOWER(sessions.status) IN ?", cleanedParts)
					}
				} else {
					q = q.Where("LOWER(sessions.status) = ?", cleanStatus)
				}
			}
		}

		if cleanType != "" {
			q = q.Where("LOWER(sessions.type) = ?", cleanType)
		}

		if cleanSearch != "" {
			pattern := "%" + cleanSearch + "%"
			q = q.Where(`(
				sessions.title ILIKE ?
				OR sessions.topic ILIKE ?
				OR sessions.token ILIKE ?
				OR "Practitioner"."full_name" ILIKE ?
				OR "Client"."full_name" ILIKE ?
			)`, pattern, pattern, pattern, pattern, pattern)
		}

		return q
	}

	// Query 1: Exact total count with SQL joins & filters
	countQuery := r.db.GormDB.WithContext(ctxTimeout).
		Model(&sessiondomain.Session{}).
		Joins(`LEFT JOIN users AS "Client" ON "Client"."id" = sessions.client_id`).
		Joins(`LEFT JOIN users AS "Practitioner" ON "Practitioner"."id" = sessions.practitioner_id`)
	countQuery = applyFilters(countQuery)

	var total int64
	if err := countQuery.Count(&total).Error; err != nil {
		return nil, 0, fmt.Errorf("failed to count paginated sessions: %w", err)
	}

	if total == 0 {
		return []sessiondomain.Session{}, 0, nil
	}

	// Query 2: Fetch page items + Client & Practitioner in a single SQL query (zero N+1)
	var sessions []sessiondomain.Session
	dataQuery := r.db.GormDB.WithContext(ctxTimeout).
		Model(&sessiondomain.Session{}).
		Joins("Client").
		Joins("Practitioner")
	dataQuery = applyFilters(dataQuery)

	orderClause := "sessions.created_at DESC"
	if cleanSort == "terlama" || cleanSort == "asc" {
		orderClause = "sessions.created_at ASC"
	}

	if err := dataQuery.
		Order(orderClause).
		Limit(limit).
		Offset(offset).
		Find(&sessions).Error; err != nil {
		return nil, 0, fmt.Errorf("failed to fetch paginated sessions: %w", err)
	}

	return sessions, total, nil
}

func (r *SessionRepository) UpdateStatus(ctx context.Context, id uuid.UUID, status sessiondomain.SessionStatus, notes string) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	updates := map[string]interface{}{
		"status": status,
	}
	if notes != "" {
		updates["notes"] = notes
	}

	result := r.db.GormDB.WithContext(ctxTimeout).
		Model(&sessiondomain.Session{}).
		Where("id = ?", id).
		Updates(updates)

	if result.Error != nil {
		return fmt.Errorf("failed to update session status: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return sharederrors.ErrSessionNotFound
	}
	return nil
}

// -------------------------------------------------------------
// Meetings (Backward Compatible)
// -------------------------------------------------------------

func (r *SessionRepository) AddMeeting(ctx context.Context, meeting *sessiondomain.Meeting) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	if meeting.MeetingNumber > 0 {
		var existing sessiondomain.Meeting
		err := r.db.GormDB.WithContext(ctxTimeout).
			Where("session_id = ? AND meeting_number = ?", meeting.SessionID, meeting.MeetingNumber).
			First(&existing).Error

		if err == nil {
			existing.Title = meeting.Title
			if meeting.ScheduledDate != "" {
				existing.ScheduledDate = meeting.ScheduledDate
			}
			if meeting.MeetingType != "" {
				existing.MeetingType = meeting.MeetingType
			}
			if meeting.Location != "" {
				existing.Location = meeting.Location
			}
			if meeting.Summary != "" {
				existing.Summary = meeting.Summary
			}
			if meeting.JPCollected > 0 {
				existing.JPCollected = meeting.JPCollected
			}
			if meeting.Status != "" {
				existing.Status = meeting.Status
			}
			*meeting = existing
			return r.UpdateMeeting(ctx, meeting)
		}
	} else {
		var maxNumber int
		r.db.GormDB.WithContext(ctxTimeout).
			Model(&sessiondomain.Meeting{}).
			Where("session_id = ?", meeting.SessionID).
			Select("COALESCE(MAX(meeting_number), 0)").
			Scan(&maxNumber)
		meeting.MeetingNumber = maxNumber + 1
	}

	if err := r.db.GormDB.WithContext(ctxTimeout).Create(meeting).Error; err != nil {
		return fmt.Errorf("failed to add meeting: %w", err)
	}

	// Also sync to session_pertemuan
	pertemuan := sessiondomain.SessionPertemuan{
		ID:            meeting.ID,
		SessionID:     meeting.SessionID,
		MeetingNumber: meeting.MeetingNumber,
		Title:         meeting.Title,
		ScheduledDate: meeting.ScheduledDate,
		MeetingType:   meeting.MeetingType,
		Location:      meeting.Location,
		Status:        meeting.Status,
	}
	_ = r.db.GormDB.WithContext(ctxTimeout).Save(&pertemuan)

	// Recalculate session JP
	r.recalculateSessionJP(ctxTimeout, meeting.SessionID)
	return nil
}

func (r *SessionRepository) UpdateMeeting(ctx context.Context, meeting *sessiondomain.Meeting) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	if err := r.db.GormDB.WithContext(ctxTimeout).Save(meeting).Error; err != nil {
		return fmt.Errorf("failed to update meeting: %w", err)
	}

	// Sync to session_pertemuan
	pertemuan := sessiondomain.SessionPertemuan{
		ID:            meeting.ID,
		SessionID:     meeting.SessionID,
		MeetingNumber: meeting.MeetingNumber,
		Title:         meeting.Title,
		ScheduledDate: meeting.ScheduledDate,
		MeetingType:   meeting.MeetingType,
		Location:      meeting.Location,
		Status:        meeting.Status,
	}
	_ = r.db.GormDB.WithContext(ctxTimeout).Save(&pertemuan)

	// Recalculate session JP
	r.recalculateSessionJP(ctxTimeout, meeting.SessionID)
	return nil
}

func (r *SessionRepository) FindMeetingByID(ctx context.Context, sessionID uuid.UUID, meetingID uuid.UUID) (*sessiondomain.Meeting, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var meeting sessiondomain.Meeting
	err := r.db.GormDB.WithContext(ctxTimeout).
		Where("id = ? AND session_id = ?", meetingID, sessionID).
		First(&meeting).Error
	if err != nil {
		return nil, err
	}
	return &meeting, nil
}

func (r *SessionRepository) DeleteMeeting(ctx context.Context, sessionID uuid.UUID, meetingID uuid.UUID) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	result := r.db.GormDB.WithContext(ctxTimeout).
		Where("id = ? AND session_id = ?", meetingID, sessionID).
		Delete(&sessiondomain.Meeting{})

	if result.Error != nil {
		return fmt.Errorf("failed to delete meeting: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return errors.New("meeting not found")
	}

	_ = r.db.GormDB.WithContext(ctxTimeout).
		Where("id = ? AND session_id = ?", meetingID, sessionID).
		Delete(&sessiondomain.SessionPertemuan{})

	r.recalculateSessionJP(ctxTimeout, sessionID)
	return nil
}

// -------------------------------------------------------------
// Session Peserta
// -------------------------------------------------------------

func (r *SessionRepository) AddPeserta(ctx context.Context, peserta *sessiondomain.SessionPeserta) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	if peserta.ID == uuid.Nil {
		peserta.ID = uuid.New()
	}

	var existing sessiondomain.SessionPeserta
	err := r.db.GormDB.WithContext(ctxTimeout).
		Where("session_id = ? AND nip = ?", peserta.SessionID, peserta.NIP).
		First(&existing).Error

	if err == nil {
		// Update existing
		existing.Nama = peserta.Nama
		existing.Jabatan = peserta.Jabatan
		existing.UnitKerja = peserta.UnitKerja
		existing.RoleInSession = peserta.RoleInSession
		*peserta = existing
		return r.db.GormDB.WithContext(ctxTimeout).Save(peserta).Error
	}

	return r.db.GormDB.WithContext(ctxTimeout).Create(peserta).Error
}

func (r *SessionRepository) ListPeserta(ctx context.Context, sessionID uuid.UUID) ([]sessiondomain.SessionPeserta, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var list []sessiondomain.SessionPeserta
	err := r.db.GormDB.WithContext(ctxTimeout).
		Where("session_id = ?", sessionID).
		Order("role_in_session asc, nama asc").
		Find(&list).Error

	return list, err
}

func (r *SessionRepository) DeletePeserta(ctx context.Context, sessionID uuid.UUID, pesertaID uuid.UUID) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	return r.db.GormDB.WithContext(ctxTimeout).
		Where("id = ? AND session_id = ?", pesertaID, sessionID).
		Delete(&sessiondomain.SessionPeserta{}).Error
}

func (r *SessionRepository) SetModerator(ctx context.Context, sessionID uuid.UUID, pesertaID *uuid.UUID) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	return r.db.GormDB.WithContext(ctxTimeout).Transaction(func(tx *gorm.DB) error {
		// Selalu reset seluruh moderator pada sesi ini agar maksimal hanya 1 peserta yang menjadi moderator per sesi
		if err := tx.Model(&sessiondomain.SessionPeserta{}).
			Where("session_id = ? AND is_moderator = ?", sessionID, true).
			Update("is_moderator", false).Error; err != nil {
			return fmt.Errorf("failed to reset session moderator: %w", err)
		}

		if pesertaID == nil || *pesertaID == uuid.Nil {
			return nil
		}

		res := tx.Model(&sessiondomain.SessionPeserta{}).
			Where("id = ? AND session_id = ?", *pesertaID, sessionID).
			Update("is_moderator", true)
		if res.Error != nil {
			return fmt.Errorf("failed to set session moderator: %w", res.Error)
		}
		if res.RowsAffected == 0 {
			return fmt.Errorf("%w: peserta tidak ditemukan pada sesi ini", sharederrors.ErrBadRequest)
		}
		return nil
	})
}

// -------------------------------------------------------------
// Session Pertemuan
// -------------------------------------------------------------

func (r *SessionRepository) AddPertemuan(ctx context.Context, pertemuan *sessiondomain.SessionPertemuan) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	if pertemuan.ID == uuid.Nil {
		pertemuan.ID = uuid.New()
	}

	if pertemuan.MeetingNumber <= 0 {
		var maxNumber int
		r.db.GormDB.WithContext(ctxTimeout).
			Model(&sessiondomain.SessionPertemuan{}).
			Where("session_id = ?", pertemuan.SessionID).
			Select("COALESCE(MAX(meeting_number), 0)").
			Scan(&maxNumber)
		pertemuan.MeetingNumber = maxNumber + 1
	}

	if err := r.db.GormDB.WithContext(ctxTimeout).Create(pertemuan).Error; err != nil {
		return err
	}

	// Also mirror to meetings table for compatibility without wiping jp_collected
	var existingMeeting sessiondomain.Meeting
	if errFind := r.db.GormDB.WithContext(ctxTimeout).
		Where("id = ?", pertemuan.ID).
		First(&existingMeeting).Error; errFind == nil {
		_ = r.db.GormDB.WithContext(ctxTimeout).
			Model(&sessiondomain.Meeting{}).
			Where("id = ?", pertemuan.ID).
			Updates(map[string]interface{}{
				"meeting_number": pertemuan.MeetingNumber,
				"title":          pertemuan.Title,
				"scheduled_date": pertemuan.ScheduledDate,
				"meeting_type":   pertemuan.MeetingType,
				"location":       pertemuan.Location,
				"status":         pertemuan.Status,
			})
	} else {
		meeting := sessiondomain.Meeting{
			ID:            pertemuan.ID,
			SessionID:     pertemuan.SessionID,
			MeetingNumber: pertemuan.MeetingNumber,
			Title:         pertemuan.Title,
			ScheduledDate: pertemuan.ScheduledDate,
			MeetingType:   pertemuan.MeetingType,
			Location:      pertemuan.Location,
			JPCollected:   sessiondomain.JPPerMeeting,
			Status:        pertemuan.Status,
		}
		_ = r.db.GormDB.WithContext(ctxTimeout).Create(&meeting)
	}

	return nil
}

func (r *SessionRepository) UpdatePertemuan(ctx context.Context, pertemuan *sessiondomain.SessionPertemuan) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	if err := r.db.GormDB.WithContext(ctxTimeout).Save(pertemuan).Error; err != nil {
		return err
	}

	// Also mirror to meetings table without overwriting jp_collected
	res := r.db.GormDB.WithContext(ctxTimeout).
		Model(&sessiondomain.Meeting{}).
		Where("id = ?", pertemuan.ID).
		Updates(map[string]interface{}{
			"meeting_number": pertemuan.MeetingNumber,
			"title":          pertemuan.Title,
			"scheduled_date": pertemuan.ScheduledDate,
			"meeting_type":   pertemuan.MeetingType,
			"location":       pertemuan.Location,
			"status":         pertemuan.Status,
		})
	if res.Error == nil && res.RowsAffected == 0 {
		meeting := sessiondomain.Meeting{
			ID:            pertemuan.ID,
			SessionID:     pertemuan.SessionID,
			MeetingNumber: pertemuan.MeetingNumber,
			Title:         pertemuan.Title,
			ScheduledDate: pertemuan.ScheduledDate,
			MeetingType:   pertemuan.MeetingType,
			Location:      pertemuan.Location,
			JPCollected:   sessiondomain.JPPerMeeting,
			Status:        pertemuan.Status,
		}
		_ = r.db.GormDB.WithContext(ctxTimeout).Create(&meeting)
	}

	return nil
}

func (r *SessionRepository) FindPertemuanByID(ctx context.Context, sessionID uuid.UUID, pertemuanID uuid.UUID) (*sessiondomain.SessionPertemuan, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var pertemuan sessiondomain.SessionPertemuan
	err := r.db.GormDB.WithContext(ctxTimeout).
		Preload("CatatanList", func(db *gorm.DB) *gorm.DB {
			return db.Order("created_at asc")
		}).
		Where("id = ? AND session_id = ?", pertemuanID, sessionID).
		First(&pertemuan).Error

	if err != nil {
		return nil, err
	}
	return &pertemuan, nil
}

func (r *SessionRepository) ListPertemuan(ctx context.Context, sessionID uuid.UUID) ([]sessiondomain.SessionPertemuan, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var list []sessiondomain.SessionPertemuan
	err := r.db.GormDB.WithContext(ctxTimeout).
		Preload("CatatanList", func(db *gorm.DB) *gorm.DB {
			return db.Order("created_at asc")
		}).
		Where("session_id = ?", sessionID).
		Order("meeting_number asc").
		Find(&list).Error

	return list, err
}

// -------------------------------------------------------------
// Session Pertemuan Peserta Catatan
// -------------------------------------------------------------

func (r *SessionRepository) SaveCatatanPertemuan(ctx context.Context, catatan *sessiondomain.SessionPertemuanPesertaCatatan) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	if catatan.ID == uuid.Nil {
		catatan.ID = uuid.New()
	}

	// Check if this participant already has a note for this specific meeting
	var existing sessiondomain.SessionPertemuanPesertaCatatan
	err := r.db.GormDB.WithContext(ctxTimeout).
		Where("session_pertemuan_id = ? AND nip = ?", catatan.SessionPertemuanID, catatan.NIP).
		First(&existing).Error

	if err == nil {
		// Update existing note (preserve 0 JP when meeting exceeds monthly 2-meeting quota)
		catatan.ID = existing.ID
		if catatan.Tujuan == "" {
			catatan.Tujuan = existing.Tujuan
		}
		if catatan.Pembahasan == "" {
			catatan.Pembahasan = existing.Pembahasan
		}
		if catatan.JPCollected < 0 {
			catatan.JPCollected = 0
		}
		if err := r.db.GormDB.WithContext(ctxTimeout).Save(catatan).Error; err != nil {
			return err
		}
	} else {
		// Create new note
		if catatan.JPCollected < 0 {
			catatan.JPCollected = 0
		}
		if err := r.db.GormDB.WithContext(ctxTimeout).Create(catatan).Error; err != nil {
			return err
		}
	}

	// Update pertemuan status to completed
	_ = r.db.GormDB.WithContext(ctxTimeout).
		Model(&sessiondomain.SessionPertemuan{}).
		Where("id = ?", catatan.SessionPertemuanID).
		Update("status", "completed")

	// Update mirrored meetings table
	_ = r.db.GormDB.WithContext(ctxTimeout).
		Model(&sessiondomain.Meeting{}).
		Where("id = ?", catatan.SessionPertemuanID).
		Updates(map[string]interface{}{
			"status":       "completed",
			"summary":      catatan.Pembahasan,
			"jp_collected": catatan.JPCollected,
		})

	// Recalculate participant JP in session_peserta respecting max 2 meetings (4 JP) per month
	r.recalculateParticipantJP(ctxTimeout, catatan.SessionID, catatan.NIP)

	// Recalculate overall session JP
	r.recalculateSessionJP(ctxTimeout, catatan.SessionID)
	return nil
}

func (r *SessionRepository) DeleteCatatanPertemuan(ctx context.Context, sessionID uuid.UUID, pertemuanID uuid.UUID, nip string) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	res := r.db.GormDB.WithContext(ctxTimeout).
		Where("session_id = ? AND session_pertemuan_id = ? AND LOWER(TRIM(nip)) = LOWER(TRIM(?))", sessionID, pertemuanID, nip).
		Delete(&sessiondomain.SessionPertemuanPesertaCatatan{})
	if res.Error != nil {
		return fmt.Errorf("failed to delete catatan pertemuan: %w", res.Error)
	}
	if res.RowsAffected == 0 {
		return fmt.Errorf("%w: laporan pertemuan peserta tidak ditemukan", sharederrors.ErrSessionNotFound)
	}

	// Check remaining notes for this meeting; if none remain, revert meeting status to draft
	var remainingCount int64
	_ = r.db.GormDB.WithContext(ctxTimeout).
		Model(&sessiondomain.SessionPertemuanPesertaCatatan{}).
		Where("session_id = ? AND session_pertemuan_id = ?", sessionID, pertemuanID).
		Count(&remainingCount)

	if remainingCount == 0 {
		_ = r.db.GormDB.WithContext(ctxTimeout).
			Model(&sessiondomain.SessionPertemuan{}).
			Where("id = ?", pertemuanID).
			Update("status", "draft")
		_ = r.db.GormDB.WithContext(ctxTimeout).
			Model(&sessiondomain.Meeting{}).
			Where("id = ?", pertemuanID).
			Updates(map[string]interface{}{
				"status":  "draft",
				"summary": "",
			})
	} else {
		var latestNote sessiondomain.SessionPertemuanPesertaCatatan
		if err := r.db.GormDB.WithContext(ctxTimeout).
			Where("session_id = ? AND session_pertemuan_id = ?", sessionID, pertemuanID).
			Order("updated_at desc").
			First(&latestNote).Error; err == nil {
			_ = r.db.GormDB.WithContext(ctxTimeout).
				Model(&sessiondomain.Meeting{}).
				Where("id = ?", pertemuanID).
				Update("summary", latestNote.Pembahasan)
		}
	}

	// Recalculate participant JP in session_peserta respecting max 2 meetings (4 JP) per month
	r.recalculateParticipantJP(ctxTimeout, sessionID, nip)

	// Recalculate overall session JP
	r.recalculateSessionJP(ctxTimeout, sessionID)
	return nil
}

func (r *SessionRepository) ListCatatanByPertemuan(ctx context.Context, pertemuanID uuid.UUID) ([]sessiondomain.SessionPertemuanPesertaCatatan, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var list []sessiondomain.SessionPertemuanPesertaCatatan
	err := r.db.GormDB.WithContext(ctxTimeout).
		Where("session_pertemuan_id = ?", pertemuanID).
		Order("created_at asc").
		Find(&list).Error

	return list, err
}

func (r *SessionRepository) ListCatatanBySession(ctx context.Context, sessionID uuid.UUID) ([]sessiondomain.SessionPertemuanPesertaCatatan, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var list []sessiondomain.SessionPertemuanPesertaCatatan
	err := r.db.GormDB.WithContext(ctxTimeout).
		Where("session_id = ?", sessionID).
		Order("created_at asc").
		Find(&list).Error

	return list, err
}

func extractRepoYearMonth(dateStr string, fallback time.Time) string {
	clean := strings.TrimSpace(dateStr)
	if clean != "" {
		if len(clean) >= 7 && (clean[4] == '-' || clean[4] == '/') &&
			clean[0] >= '0' && clean[0] <= '9' && clean[5] >= '0' && clean[5] <= '9' {
			return clean[:4] + "-" + clean[5:7]
		}
		if len(clean) >= 10 && (clean[2] == '-' || clean[2] == '/') && (clean[5] == '-' || clean[5] == '/') {
			return clean[6:10] + "-" + clean[3:5]
		}
		for _, layout := range []string{
			time.RFC3339,
			"2006-01-02 15:04:05",
			"2006-01-02 15:04",
			"2006-01-02",
			"02-01-2006",
			"02/01/2006",
			"02 Jan 2006",
		} {
			if t, err := time.Parse(layout, clean); err == nil {
				return t.Format("2006-01")
			}
		}
	}
	wib := time.FixedZone("WIB", 7*3600)
	if !fallback.IsZero() {
		return fallback.In(wib).Format("2006-01")
	}
	return time.Now().In(wib).Format("2006-01")
}

func (r *SessionRepository) recalculateParticipantJP(ctx context.Context, sessionID uuid.UUID, nip string) {
	cleanNIP := strings.TrimSpace(nip)
	if cleanNIP == "" {
		return
	}

	var notes []sessiondomain.SessionPertemuanPesertaCatatan
	_ = r.db.GormDB.WithContext(ctx).
		Where("session_id = ? AND LOWER(TRIM(nip)) = LOWER(TRIM(?)) AND (status = 'completed' OR status = 'verified')", sessionID, cleanNIP).
		Find(&notes)

	var pertemuanList []sessiondomain.SessionPertemuan
	_ = r.db.GormDB.WithContext(ctx).
		Where("session_id = ?", sessionID).
		Find(&pertemuanList)

	pertemuanDateByID := make(map[uuid.UUID]string, len(pertemuanList))
	for _, p := range pertemuanList {
		pertemuanDateByID[p.ID] = p.ScheduledDate
	}

	// Aturan Resmi: 1 pertemuan = 2 JP, maks. 2 pertemuan (4 JP) per bulan & per sesi,
	// dan hormati jp_collected = 0 jika catatan melebihi kuota JP bulanan lintas sesi.
	monthJP := make(map[string]int)
	for _, n := range notes {
		if n.JPCollected <= 0 {
			continue
		}
		ym := extractRepoYearMonth(pertemuanDateByID[n.SessionPertemuanID], n.CreatedAt)
		remainingInMonth := sessiondomain.MaxMonthlyJPPerPerson - monthJP[ym]
		if remainingInMonth <= 0 {
			continue
		}
		add := n.JPCollected
		if add > sessiondomain.JPPerMeeting {
			add = sessiondomain.JPPerMeeting
		}
		if add > remainingInMonth {
			add = remainingInMonth
		}
		monthJP[ym] += add
	}

	participantTotalJP := 0
	for _, jp := range monthJP {
		participantTotalJP += jp
	}
	if participantTotalJP > sessiondomain.MaxSessionJP {
		participantTotalJP = sessiondomain.MaxSessionJP
	}

	_ = r.db.GormDB.WithContext(ctx).
		Model(&sessiondomain.SessionPeserta{}).
		Where("session_id = ? AND LOWER(TRIM(nip)) = LOWER(TRIM(?))", sessionID, cleanNIP).
		Update("current_jp", participantTotalJP)
}

func (r *SessionRepository) recalculateSessionJP(ctx context.Context, sessionID uuid.UUID) {
	var meetings []sessiondomain.Meeting
	_ = r.db.GormDB.WithContext(ctx).
		Where("session_id = ? AND (status = 'lengkap' OR status = 'completed')", sessionID).
		Order("meeting_number asc, created_at asc").
		Find(&meetings)

	// Aturan Resmi: 1 pertemuan = 2 JP, maks. 2 pertemuan (4 JP) per bulan & per sesi,
	// dan hormati jp_collected = 0 jika pertemuan melebihi kuota bulanan lintas sesi.
	monthJP := make(map[string]int)
	for _, m := range meetings {
		if m.JPCollected <= 0 {
			continue
		}
		ym := extractRepoYearMonth(m.ScheduledDate, m.CreatedAt)
		remainingInMonth := sessiondomain.MaxMonthlyJPPerPerson - monthJP[ym]
		if remainingInMonth <= 0 {
			continue
		}
		add := m.JPCollected
		if add > sessiondomain.JPPerMeeting {
			add = sessiondomain.JPPerMeeting
		}
		if add > remainingInMonth {
			add = remainingInMonth
		}
		monthJP[ym] += add
	}

	totalJP := 0
	for _, jp := range monthJP {
		totalJP += jp
	}
	if totalJP > sessiondomain.MaxSessionJP {
		totalJP = sessiondomain.MaxSessionJP
	}

	_ = r.db.GormDB.WithContext(ctx).
		Model(&sessiondomain.Session{}).
		Where("id = ?", sessionID).
		Update("current_jp", totalJP)
}

// -------------------------------------------------------------
// Session Activity Logs (Audit & Tracking)
// -------------------------------------------------------------

func (r *SessionRepository) EnsureActivityLogSchema(ctx context.Context) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	stmts := []string{
		`CREATE TABLE IF NOT EXISTS session_activity_logs (
			id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
			session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
			category VARCHAR(50) NOT NULL,
			action VARCHAR(80) NOT NULL,
			title VARCHAR(255) NOT NULL,
			description TEXT,
			actor_user_id UUID,
			actor_nip VARCHAR(50),
			actor_name VARCHAR(255),
			actor_role VARCHAR(80),
			target_type VARCHAR(50),
			target_id VARCHAR(100),
			target_label VARCHAR(255),
			metadata TEXT,
			created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
		)`,
		`CREATE INDEX IF NOT EXISTS idx_session_activity_logs_session_created ON session_activity_logs (session_id, created_at DESC)`,
		`CREATE INDEX IF NOT EXISTS idx_session_activity_logs_session_category ON session_activity_logs (session_id, category)`,
	}
	for _, stmt := range stmts {
		if err := r.db.GormDB.WithContext(ctxTimeout).Exec(stmt).Error; err != nil {
			return fmt.Errorf("failed to ensure activity log schema: %w", err)
		}
	}
	return nil
}

func (r *SessionRepository) CreateActivityLog(ctx context.Context, logEntry *sessiondomain.SessionActivityLog) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	if logEntry.ID == uuid.Nil {
		logEntry.ID = uuid.New()
	}
	return r.db.GormDB.WithContext(ctxTimeout).Create(logEntry).Error
}

func (r *SessionRepository) ListActivityLogs(ctx context.Context, sessionID uuid.UUID, category string) ([]sessiondomain.SessionActivityLog, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var logs []sessiondomain.SessionActivityLog
	query := r.db.GormDB.WithContext(ctxTimeout).
		Where("session_id = ?", sessionID)
	if strings.TrimSpace(category) != "" && strings.ToLower(strings.TrimSpace(category)) != "semua" {
		query = query.Where("category = ?", strings.TrimSpace(category))
	}
	err := query.Order("created_at desc").Find(&logs).Error
	return logs, err
}

// -------------------------------------------------------------
// Session Live Chat / Diskusi
// -------------------------------------------------------------

func (r *SessionRepository) EnsureChatSchema(ctx context.Context) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	stmts := []string{
		`CREATE TABLE IF NOT EXISTS session_chat_messages (
			id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
			session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
			sender_id UUID NOT NULL,
			sender_nip VARCHAR(50) NOT NULL DEFAULT '',
			sender_name VARCHAR(255) NOT NULL,
			sender_role VARCHAR(80) NOT NULL,
			message_type VARCHAR(20) NOT NULL DEFAULT 'text',
			content TEXT NOT NULL DEFAULT '',
			attachment_url TEXT NOT NULL DEFAULT '',
			attachment_name VARCHAR(255) NOT NULL DEFAULT '',
			attachment_mime VARCHAR(120) NOT NULL DEFAULT '',
			attachment_size BIGINT NOT NULL DEFAULT 0,
			poll_question TEXT NOT NULL DEFAULT '',
			poll_options TEXT NOT NULL DEFAULT '',
			poll_allow_multiple BOOLEAN NOT NULL DEFAULT FALSE,
			is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
			pinned_at TIMESTAMP WITH TIME ZONE,
			pinned_by_name VARCHAR(255) NOT NULL DEFAULT '',
			edited_at TIMESTAMP WITH TIME ZONE,
			is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
			deleted_at TIMESTAMP WITH TIME ZONE,
			deleted_by_name VARCHAR(255) NOT NULL DEFAULT '',
			created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
		)`,
		`ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS message_type VARCHAR(20) NOT NULL DEFAULT 'text'`,
		`ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS attachment_url TEXT NOT NULL DEFAULT ''`,
		`ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS attachment_name VARCHAR(255) NOT NULL DEFAULT ''`,
		`ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS attachment_mime VARCHAR(120) NOT NULL DEFAULT ''`,
		`ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS attachment_size BIGINT NOT NULL DEFAULT 0`,
		`ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS poll_question TEXT NOT NULL DEFAULT ''`,
		`ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS poll_options TEXT NOT NULL DEFAULT ''`,
		`ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS poll_allow_multiple BOOLEAN NOT NULL DEFAULT FALSE`,
		`ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN NOT NULL DEFAULT FALSE`,
		`ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS pinned_at TIMESTAMP WITH TIME ZONE`,
		`ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS pinned_by_name VARCHAR(255) NOT NULL DEFAULT ''`,
		`ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS edited_at TIMESTAMP WITH TIME ZONE`,
		`ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE`,
		`ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE`,
		`ALTER TABLE session_chat_messages ADD COLUMN IF NOT EXISTS deleted_by_name VARCHAR(255) NOT NULL DEFAULT ''`,
		`CREATE INDEX IF NOT EXISTS idx_session_chat_messages_session_created ON session_chat_messages (session_id, created_at ASC)`,
		`CREATE TABLE IF NOT EXISTS session_chat_reads (
			id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
			message_id UUID NOT NULL REFERENCES session_chat_messages(id) ON DELETE CASCADE,
			session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
			reader_id UUID NOT NULL,
			reader_nip VARCHAR(50) NOT NULL DEFAULT '',
			reader_name VARCHAR(255) NOT NULL,
			reader_role VARCHAR(80) NOT NULL,
			read_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
			CONSTRAINT uq_session_chat_reads_msg_reader UNIQUE (message_id, reader_id)
		)`,
		`CREATE INDEX IF NOT EXISTS idx_session_chat_reads_session_reader ON session_chat_reads (session_id, reader_id)`,
		`CREATE INDEX IF NOT EXISTS idx_session_chat_reads_message ON session_chat_reads (message_id)`,
		`CREATE TABLE IF NOT EXISTS session_chat_poll_votes (
			id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
			message_id UUID NOT NULL REFERENCES session_chat_messages(id) ON DELETE CASCADE,
			session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
			option_id VARCHAR(64) NOT NULL,
			voter_id UUID NOT NULL,
			voter_nip VARCHAR(50) NOT NULL DEFAULT '',
			voter_name VARCHAR(255) NOT NULL,
			voter_role VARCHAR(80) NOT NULL,
			created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
			CONSTRAINT uq_session_chat_poll_vote UNIQUE (message_id, option_id, voter_id)
		)`,
		`CREATE INDEX IF NOT EXISTS idx_session_chat_poll_votes_message ON session_chat_poll_votes (message_id)`,
		`CREATE TABLE IF NOT EXISTS session_chat_stars (
			id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
			message_id UUID NOT NULL REFERENCES session_chat_messages(id) ON DELETE CASCADE,
			session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
			user_id UUID NOT NULL,
			created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
			CONSTRAINT uq_session_chat_star UNIQUE (message_id, user_id)
		)`,
		`CREATE INDEX IF NOT EXISTS idx_session_chat_stars_message ON session_chat_stars (message_id)`,
		`CREATE INDEX IF NOT EXISTS idx_session_chat_stars_user ON session_chat_stars (session_id, user_id)`,
	}
	for _, stmt := range stmts {
		if err := r.db.GormDB.WithContext(ctxTimeout).Exec(stmt).Error; err != nil {
			return fmt.Errorf("failed to ensure session chat schema: %w", err)
		}
	}
	return nil
}

func hydrateChatMessageSlices(m *sessiondomain.SessionChatMessage) {
	if m.Reads == nil {
		m.Reads = []sessiondomain.SessionChatRead{}
	}
	if m.PollVotes == nil {
		m.PollVotes = []sessiondomain.SessionChatPollVote{}
	}
	if m.Stars == nil {
		m.Stars = []sessiondomain.SessionChatStar{}
	}
	if m.MessageType == "" {
		m.MessageType = "text"
	}
}

func (r *SessionRepository) CreateChatMessage(ctx context.Context, msg *sessiondomain.SessionChatMessage) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	if msg.ID == uuid.Nil {
		msg.ID = uuid.New()
	}
	if msg.MessageType == "" {
		msg.MessageType = "text"
	}
	if err := r.db.GormDB.WithContext(ctxTimeout).Create(msg).Error; err != nil {
		return fmt.Errorf("failed to create chat message: %w", err)
	}
	hydrateChatMessageSlices(msg)
	return nil
}

func (r *SessionRepository) FindChatMessageByID(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID) (*sessiondomain.SessionChatMessage, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var msg sessiondomain.SessionChatMessage
	err := r.db.GormDB.WithContext(ctxTimeout).
		Preload("Reads", func(db *gorm.DB) *gorm.DB {
			return db.Order("read_at asc")
		}).
		Preload("PollVotes", func(db *gorm.DB) *gorm.DB {
			return db.Order("created_at asc")
		}).
		Preload("Stars", func(db *gorm.DB) *gorm.DB {
			return db.Order("created_at asc")
		}).
		Where("id = ? AND session_id = ?", messageID, sessionID).
		First(&msg).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("%w: pesan diskusi tidak ditemukan", sharederrors.ErrSessionNotFound)
		}
		return nil, err
	}
	hydrateChatMessageSlices(&msg)
	return &msg, nil
}

func (r *SessionRepository) UpdateChatMessage(ctx context.Context, msg *sessiondomain.SessionChatMessage) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	if err := r.db.GormDB.WithContext(ctxTimeout).
		Model(&sessiondomain.SessionChatMessage{}).
		Where("id = ? AND session_id = ?", msg.ID, msg.SessionID).
		Updates(map[string]interface{}{
			"content":         msg.Content,
			"attachment_url":  msg.AttachmentURL,
			"attachment_name": msg.AttachmentName,
			"attachment_mime": msg.AttachmentMIME,
			"attachment_size": msg.AttachmentSize,
			"is_pinned":       msg.IsPinned,
			"pinned_at":       msg.PinnedAt,
			"pinned_by_name":  msg.PinnedByName,
			"edited_at":       msg.EditedAt,
			"is_deleted":      msg.IsDeleted,
			"deleted_at":      msg.DeletedAt,
			"deleted_by_name": msg.DeletedByName,
		}).Error; err != nil {
		return fmt.Errorf("failed to update chat message: %w", err)
	}
	return nil
}

func (r *SessionRepository) ListChatMessages(ctx context.Context, sessionID uuid.UUID, limit int) ([]sessiondomain.SessionChatMessage, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	if limit <= 0 || limit > 500 {
		limit = 200
	}

	var messages []sessiondomain.SessionChatMessage
	err := r.db.GormDB.WithContext(ctxTimeout).
		Preload("Reads", func(db *gorm.DB) *gorm.DB {
			return db.Order("read_at asc")
		}).
		Preload("PollVotes", func(db *gorm.DB) *gorm.DB {
			return db.Order("created_at asc")
		}).
		Preload("Stars", func(db *gorm.DB) *gorm.DB {
			return db.Order("created_at asc")
		}).
		Where("session_id = ?", sessionID).
		Order("created_at asc").
		Limit(limit).
		Find(&messages).Error
	if err != nil {
		return nil, err
	}
	for i := range messages {
		hydrateChatMessageSlices(&messages[i])
	}
	return messages, nil
}

func (r *SessionRepository) ToggleChatPollVote(
	ctx context.Context,
	sessionID uuid.UUID,
	messageID uuid.UUID,
	optionID string,
	allowMultiple bool,
	voterID uuid.UUID,
	voterNIP, voterName, voterRole string,
) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	return r.db.GormDB.WithContext(ctxTimeout).Transaction(func(tx *gorm.DB) error {
		var existing sessiondomain.SessionChatPollVote
		err := tx.Where("message_id = ? AND option_id = ? AND voter_id = ?", messageID, optionID, voterID).
			First(&existing).Error
		if err == nil {
			// Toggle off existing vote on this option
			return tx.Delete(&existing).Error
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}

		// If single-choice poll, remove previous votes by this voter on this message
		if !allowMultiple {
			if delErr := tx.Where("message_id = ? AND voter_id = ?", messageID, voterID).
				Delete(&sessiondomain.SessionChatPollVote{}).Error; delErr != nil {
				return delErr
			}
		}

		vote := &sessiondomain.SessionChatPollVote{
			ID:        uuid.New(),
			MessageID: messageID,
			SessionID: sessionID,
			OptionID:  optionID,
			VoterID:   voterID,
			VoterNIP:  voterNIP,
			VoterName: voterName,
			VoterRole: voterRole,
			CreatedAt: time.Now().UTC(),
		}
		return tx.Create(vote).Error
	})
}

func (r *SessionRepository) ToggleChatStar(
	ctx context.Context,
	sessionID uuid.UUID,
	messageID uuid.UUID,
	userID uuid.UUID,
) (bool, int, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var isStarred bool
	var total int64

	err := r.db.GormDB.WithContext(ctxTimeout).Transaction(func(tx *gorm.DB) error {
		var existing sessiondomain.SessionChatStar
		findErr := tx.Where("message_id = ? AND user_id = ?", messageID, userID).First(&existing).Error
		if findErr == nil {
			if delErr := tx.Delete(&existing).Error; delErr != nil {
				return delErr
			}
			isStarred = false
		} else if errors.Is(findErr, gorm.ErrRecordNotFound) {
			star := &sessiondomain.SessionChatStar{
				ID:        uuid.New(),
				MessageID: messageID,
				SessionID: sessionID,
				UserID:    userID,
				CreatedAt: time.Now().UTC(),
			}
			if createErr := tx.Create(star).Error; createErr != nil {
				return createErr
			}
			isStarred = true
		} else {
			return findErr
		}

		return tx.Model(&sessiondomain.SessionChatStar{}).
			Where("message_id = ?", messageID).
			Count(&total).Error
	})
	if err != nil {
		return false, 0, err
	}
	return isStarred, int(total), nil
}

func (r *SessionRepository) MarkChatMessagesRead(
	ctx context.Context,
	sessionID uuid.UUID,
	readerID uuid.UUID,
	readerNIP, readerName, readerRole string,
	messageIDs []uuid.UUID,
) ([]uuid.UUID, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	// Find messages in this session NOT sent by readerID and NOT yet read by readerID
	query := r.db.GormDB.WithContext(ctxTimeout).
		Table("session_chat_messages m").
		Select("m.id").
		Where("m.session_id = ? AND m.sender_id <> ?", sessionID, readerID).
		Where("NOT EXISTS (SELECT 1 FROM session_chat_reads r WHERE r.message_id = m.id AND r.reader_id = ?)", readerID)

	if len(messageIDs) > 0 {
		query = query.Where("m.id IN ?", messageIDs)
	}

	var unreadIDs []uuid.UUID
	if err := query.Pluck("m.id", &unreadIDs).Error; err != nil {
		return nil, fmt.Errorf("failed to query unread chat messages: %w", err)
	}
	if len(unreadIDs) == 0 {
		return []uuid.UUID{}, nil
	}

	now := time.Now().UTC()
	reads := make([]sessiondomain.SessionChatRead, 0, len(unreadIDs))
	for _, msgID := range unreadIDs {
		reads = append(reads, sessiondomain.SessionChatRead{
			ID:         uuid.New(),
			MessageID:  msgID,
			SessionID:  sessionID,
			ReaderID:   readerID,
			ReaderNIP:  readerNIP,
			ReaderName: readerName,
			ReaderRole: readerRole,
			ReadAt:     now,
		})
	}

	if err := r.db.GormDB.WithContext(ctxTimeout).
		Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "message_id"}, {Name: "reader_id"}},
			DoNothing: true,
		}).
		Create(&reads).Error; err != nil {
		return nil, fmt.Errorf("failed to persist chat read receipts: %w", err)
	}

	return unreadIDs, nil
}

// -------------------------------------------------------------
// Unique Per-Participant Certificates & Barcode Tracking
// -------------------------------------------------------------

func (r *SessionRepository) EnsureCertificateSchema(ctx context.Context) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	stmts := []string{
		`CREATE TABLE IF NOT EXISTS session_certificates (
			id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
			session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
			session_peserta_id UUID,
			peserta_nip VARCHAR(50) NOT NULL,
			peserta_nama VARCHAR(255) NOT NULL,
			peserta_jabatan VARCHAR(255) NOT NULL DEFAULT '',
			peserta_unit_kerja VARCHAR(255) NOT NULL DEFAULT '',
			certificate_code VARCHAR(80) NOT NULL UNIQUE,
			certificate_number VARCHAR(120) NOT NULL UNIQUE,
			verification_hash VARCHAR(64) NOT NULL,
			session_type VARCHAR(50) NOT NULL,
			session_title VARCHAR(255) NOT NULL,
			practitioner_name VARCHAR(255) NOT NULL DEFAULT '',
			practitioner_nip VARCHAR(50) NOT NULL DEFAULT '',
			verifikator_name VARCHAR(255) NOT NULL DEFAULT '',
			verifikator_nip VARCHAR(50) NOT NULL DEFAULT '',
			jp_earned INT NOT NULL DEFAULT 2,
			issued_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
			status VARCHAR(30) NOT NULL DEFAULT 'VALID',
			scan_count INT NOT NULL DEFAULT 0,
			last_scanned_at TIMESTAMP WITH TIME ZONE,
			created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
			updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
			CONSTRAINT uq_session_certificates_session_peserta UNIQUE (session_id, peserta_nip)
		)`,
		`CREATE INDEX IF NOT EXISTS idx_session_certificates_peserta_nip ON session_certificates (peserta_nip)`,
		`CREATE INDEX IF NOT EXISTS idx_session_certificates_code ON session_certificates (certificate_code)`,
		`CREATE INDEX IF NOT EXISTS idx_session_certificates_session_id ON session_certificates (session_id)`,
		`ALTER TABLE session_certificates ADD COLUMN IF NOT EXISTS recipient_role VARCHAR(40) NOT NULL DEFAULT 'peserta'`,
	}
	for _, stmt := range stmts {
		if err := r.db.GormDB.WithContext(ctxTimeout).Exec(stmt).Error; err != nil {
			return fmt.Errorf("failed to ensure session_certificates schema: %w", err)
		}
	}
	return nil
}

func (r *SessionRepository) UpsertSessionCertificate(ctx context.Context, cert *sessiondomain.SessionCertificate) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	if cert.ID == uuid.Nil {
		cert.ID = uuid.New()
	}
	return r.db.GormDB.WithContext(ctxTimeout).
		Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "session_id"}, {Name: "peserta_nip"}},
			DoNothing: true,
		}).
		Create(cert).Error
}

func (r *SessionRepository) ListCertificatesBySession(ctx context.Context, sessionID uuid.UUID) ([]sessiondomain.SessionCertificate, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var list []sessiondomain.SessionCertificate
	err := r.db.GormDB.WithContext(ctxTimeout).
		Where("session_id = ? AND jp_earned > 0", sessionID).
		Order("peserta_nama asc").
		Find(&list).Error
	return list, err
}

func (r *SessionRepository) ListCertificatesForUser(ctx context.Context, isAdmin bool, userID uuid.UUID, nip string) ([]sessiondomain.SessionCertificate, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var list []sessiondomain.SessionCertificate
	query := r.db.GormDB.WithContext(ctxTimeout).
		Model(&sessiondomain.SessionCertificate{}).
		Where("jp_earned > 0")
	if !isAdmin {
		cleanNIP := strings.TrimSpace(nip)
		if cleanNIP != "" {
			// Tampilkan hanya sertifikat yang diterbitkan langsung atas nama/NIP pengguna ini
			// (mencakup sertifikat sebagai Peserta maupun sebagai Coach/Mentor/Consultant).
			// Jika kuota 4 JP bulan tersebut sudah penuh, tidak ada sertifikat atas NIP ini.
			query = query.Where("LOWER(TRIM(peserta_nip)) = LOWER(?)", cleanNIP)
		} else {
			query = query.Where(
				"session_id IN (SELECT id FROM sessions WHERE client_id = ? OR practitioner_id = ?)",
				userID, userID,
			)
		}
	}
	err := query.Order("issued_at desc").Find(&list).Error
	return list, err
}

func (r *SessionRepository) SumApprovedMonthlyJPByNIP(ctx context.Context, nip string, yearMonth string, excludeSessionID uuid.UUID) (int, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	cleanNIP := strings.TrimSpace(nip)
	cleanMonth := strings.TrimSpace(yearMonth)
	if cleanNIP == "" || cleanMonth == "" {
		return 0, nil
	}

	var total int
	query := r.db.GormDB.WithContext(ctxTimeout).
		Model(&sessiondomain.SessionCertificate{}).
		Where("LOWER(TRIM(peserta_nip)) = LOWER(?) AND UPPER(status) = 'VALID' AND TO_CHAR(issued_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') = ?", cleanNIP, cleanMonth)
	if excludeSessionID != uuid.Nil {
		query = query.Where("session_id <> ?", excludeSessionID)
	}
	if err := query.Select("COALESCE(SUM(jp_earned), 0)").Scan(&total).Error; err != nil {
		return 0, err
	}
	return total, nil
}

// SumCommittedMonthlyJPByNIP menghitung total JP pegawai pada bulan yearMonth lintas sesi lain
// (baik dari sertifikat yang sudah disetujui Verifikator maupun catatan pertemuan sesi aktif/pending
// yang dibuat lebih awal jika beforeCreatedAt diisi), tanpa menghitung ganda sesi yang sama
// dan mengabaikan sesi yang dibatalkan/ditolak.
func (r *SessionRepository) SumCommittedMonthlyJPByNIP(ctx context.Context, nip string, yearMonth string, excludeSessionID uuid.UUID, beforeCreatedAt time.Time) (int, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	cleanNIP := strings.TrimSpace(nip)
	cleanMonth := strings.TrimSpace(yearMonth)
	if cleanNIP == "" || cleanMonth == "" {
		return 0, nil
	}

	// 1. JP dari sertifikat resmi (sesi yang sudah completed/disetujui Verifikator selalu dihitung)
	var certs []sessiondomain.SessionCertificate
	certQuery := r.db.GormDB.WithContext(ctxTimeout).
		Model(&sessiondomain.SessionCertificate{}).
		Where("LOWER(TRIM(peserta_nip)) = LOWER(?) AND UPPER(status) = 'VALID' AND TO_CHAR(issued_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') = ?", cleanNIP, cleanMonth)
	if excludeSessionID != uuid.Nil {
		certQuery = certQuery.Where("session_id <> ?", excludeSessionID)
	}
	_ = certQuery.Find(&certs)

	jpBySession := make(map[uuid.UUID]int)
	for _, c := range certs {
		if c.JPEarned > 0 {
			jpBySession[c.SessionID] += c.JPEarned
		}
	}

	// 2. JP dari catatan pertemuan pada sesi aktif/pending lain di bulan yang sama (belum masuk sertifikat)
	type noteRow struct {
		SessionID     uuid.UUID
		JPCollected   int
		ScheduledDate string
		CreatedAt     time.Time
	}
	var noteRows []noteRow
	noteQuery := r.db.GormDB.WithContext(ctxTimeout).
		Table("session_pertemuan_peserta_catatan AS c").
		Select("c.session_id, c.jp_collected, COALESCE(p.scheduled_date, '') AS scheduled_date, c.created_at").
		Joins("JOIN sessions AS s ON s.id = c.session_id").
		Joins("LEFT JOIN session_pertemuan AS p ON p.id = c.session_pertemuan_id").
		Where("LOWER(TRIM(c.nip)) = LOWER(?) AND c.jp_collected > 0 AND (c.status = 'completed' OR c.status = 'verified') AND LOWER(s.status) NOT IN ('cancelled', 'declined')", cleanNIP)
	if excludeSessionID != uuid.Nil {
		noteQuery = noteQuery.Where("c.session_id <> ?", excludeSessionID)
	}
	if !beforeCreatedAt.IsZero() {
		noteQuery = noteQuery.Where("s.created_at < ?", beforeCreatedAt)
	}
	_ = noteQuery.Scan(&noteRows)

	activeBySession := make(map[uuid.UUID]int)
	for _, nr := range noteRows {
		if _, hasCert := jpBySession[nr.SessionID]; hasCert {
			continue
		}
		if extractRepoYearMonth(nr.ScheduledDate, nr.CreatedAt) != cleanMonth {
			continue
		}
		activeBySession[nr.SessionID] += nr.JPCollected
	}
	for sid, jp := range activeBySession {
		if jp > sessiondomain.MaxSessionJP {
			jp = sessiondomain.MaxSessionJP
		}
		jpBySession[sid] = jp
	}

	// 3. JP dari pertemuan selesai pada sesi aktif/pending lain di bulan yang sama dimana pegawai berperan sebagai Coach/Mentor/Consultant
	type practRow struct {
		SessionID     uuid.UUID
		ScheduledDate string
		CreatedAt     time.Time
	}
	var practRows []practRow
	practQuery := r.db.GormDB.WithContext(ctxTimeout).
		Table("session_pertemuan AS p").
		Select("p.session_id, COALESCE(p.scheduled_date, '') AS scheduled_date, p.created_at").
		Joins("JOIN sessions AS s ON s.id = p.session_id").
		Joins("JOIN users AS u ON u.id = s.practitioner_id").
		Where(`LOWER(TRIM(u.nip)) = LOWER(?) AND LOWER(s.status) NOT IN ('cancelled', 'declined')
			AND (LOWER(p.status) IN ('completed', 'lengkap')
				OR EXISTS (SELECT 1 FROM session_pertemuan_peserta_catatan c WHERE c.session_pertemuan_id = p.id))`, cleanNIP)
	if excludeSessionID != uuid.Nil {
		practQuery = practQuery.Where("p.session_id <> ?", excludeSessionID)
	}
	if !beforeCreatedAt.IsZero() {
		practQuery = practQuery.Where("s.created_at < ?", beforeCreatedAt)
	}
	_ = practQuery.Scan(&practRows)

	practActiveBySession := make(map[uuid.UUID]int)
	for _, pr := range practRows {
		if _, alreadyCounted := jpBySession[pr.SessionID]; alreadyCounted {
			continue
		}
		if extractRepoYearMonth(pr.ScheduledDate, pr.CreatedAt) != cleanMonth {
			continue
		}
		practActiveBySession[pr.SessionID] += sessiondomain.JPPerMeeting
	}
	for sid, jp := range practActiveBySession {
		if jp > sessiondomain.MaxSessionJP {
			jp = sessiondomain.MaxSessionJP
		}
		jpBySession[sid] = jp
	}

	total := 0
	for _, jp := range jpBySession {
		total += jp
	}
	if total > sessiondomain.MaxMonthlyJPPerPerson {
		total = sessiondomain.MaxMonthlyJPPerPerson
	}
	return total, nil
}

func (r *SessionRepository) GetEmployeeJPSummaryByNIP(ctx context.Context, nip string, year int, yearMonth string) (*sessiondomain.EmployeeJPSummary, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	wib := time.FixedZone("WIB", 7*3600)
	nowWIB := time.Now().In(wib)
	if year <= 0 {
		year = nowWIB.Year()
	}
	cleanMonth := strings.TrimSpace(yearMonth)
	if cleanMonth == "" {
		cleanMonth = nowWIB.Format("2006-01")
	}

	cleanNIP := strings.TrimSpace(nip)
	summary := &sessiondomain.EmployeeJPSummary{
		NIP:               cleanNIP,
		Year:              year,
		Month:             cleanMonth,
		MaxMonthlyJP:      sessiondomain.MaxMonthlyJPPerPerson,
		RemainingMonthlyJP: sessiondomain.MaxMonthlyJPPerPerson,
		TargetAnnualJP:    sessiondomain.AnnualTargetJP,
		RemainingAnnualJP: sessiondomain.AnnualTargetJP,
	}
	if cleanNIP == "" {
		return summary, nil
	}

	var certs []sessiondomain.SessionCertificate
	if err := r.db.GormDB.WithContext(ctxTimeout).
		Model(&sessiondomain.SessionCertificate{}).
		Where("LOWER(TRIM(peserta_nip)) = LOWER(?) AND UPPER(status) = 'VALID' AND EXTRACT(YEAR FROM issued_at AT TIME ZONE 'Asia/Jakarta') = ?", cleanNIP, year).
		Order("issued_at asc").
		Find(&certs).Error; err != nil {
		return nil, err
	}

	// Hitung JP tahunan & bulanan dengan tetap menegakkan batas maksimal 4 JP/orang/bulan lintas seluruh sesi
	// (mencakup peran Peserta maupun Coach/Mentor/Consultant).
	monthlyUsed := make(map[string]int)
	for _, cert := range certs {
		if summary.Nama == "" && strings.TrimSpace(cert.PesertaNama) != "" {
			summary.Nama = strings.TrimSpace(cert.PesertaNama)
		}
		if cert.JPEarned <= 0 {
			continue
		}
		ym := cert.IssuedAt.In(wib).Format("2006-01")
		used := monthlyUsed[ym]
		remaining := sessiondomain.MaxMonthlyJPPerPerson - used
		if remaining <= 0 {
			continue
		}
		recognized := cert.JPEarned
		if recognized > remaining {
			recognized = remaining
		}
		monthlyUsed[ym] = used + recognized
		summary.AnnualJP += recognized

		switch strings.ToLower(strings.TrimSpace(cert.SessionType)) {
		case "mentoring":
			summary.MentoringJP += recognized
		case "counseling", "konseling":
			summary.CounselingJP += recognized
		default:
			summary.CoachingJP += recognized
		}

		roleLower := strings.ToLower(strings.TrimSpace(cert.RecipientRole))
		if roleLower == "" || roleLower == "peserta" {
			summary.PesertaJP += recognized
		} else {
			summary.PractitionerJP += recognized
		}
	}

	summary.MonthlyJP = monthlyUsed[cleanMonth]
	if summary.MonthlyJP > sessiondomain.MaxMonthlyJPPerPerson {
		summary.MonthlyJP = sessiondomain.MaxMonthlyJPPerPerson
	}
	summary.RemainingMonthlyJP = sessiondomain.MaxMonthlyJPPerPerson - summary.MonthlyJP
	if summary.RemainingMonthlyJP < 0 {
		summary.RemainingMonthlyJP = 0
	}
	summary.IsMonthlyQuotaReached = summary.MonthlyJP >= sessiondomain.MaxMonthlyJPPerPerson

	summary.RemainingAnnualJP = summary.TargetAnnualJP - summary.AnnualJP
	if summary.RemainingAnnualJP < 0 {
		summary.RemainingAnnualJP = 0
	}

	return summary, nil
}

func (r *SessionRepository) FindCertificateByCodeAndTrackScan(ctx context.Context, code string) (*sessiondomain.SessionCertificate, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	clean := strings.TrimSpace(code)
	if clean == "" {
		return nil, fmt.Errorf("%w: kode sertifikat wajib diisi", sharederrors.ErrBadRequest)
	}
	slashVariant := strings.ReplaceAll(clean, "-", "/")

	var cert sessiondomain.SessionCertificate
	err := r.db.GormDB.WithContext(ctxTimeout).
		Where(
			"UPPER(certificate_code) = UPPER(?) OR UPPER(certificate_number) = UPPER(?) OR UPPER(certificate_number) = UPPER(?) OR UPPER(REPLACE(certificate_number, '/', '-')) = UPPER(?) OR UPPER(verification_hash) = UPPER(?)",
			clean, clean, slashVariant, clean, clean,
		).
		First(&cert).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("%w: sertifikat dengan kode tersebut tidak ditemukan", sharederrors.ErrSessionNotFound)
		}
		return nil, err
	}

	now := time.Now().UTC()
	cert.ScanCount += 1
	cert.LastScannedAt = &now
	_ = r.db.GormDB.WithContext(ctxTimeout).
		Model(&sessiondomain.SessionCertificate{}).
		Where("id = ?", cert.ID).
		Updates(map[string]interface{}{
			"scan_count":      gorm.Expr("scan_count + 1"),
			"last_scanned_at": now,
		})

	return &cert, nil
}

// -------------------------------------------------------------
// Persistent Real-Time User Notifications & User Activity Log
// -------------------------------------------------------------

func (r *SessionRepository) EnsureNotificationSchema(ctx context.Context) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	stmts := []string{
		`CREATE TABLE IF NOT EXISTS user_notifications (
			id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
			recipient_user_id UUID,
			recipient_nip VARCHAR(50) NOT NULL DEFAULT '',
			session_id UUID REFERENCES sessions(id) ON DELETE CASCADE,
			session_title VARCHAR(255) NOT NULL DEFAULT '',
			category VARCHAR(50) NOT NULL,
			action VARCHAR(80) NOT NULL,
			title VARCHAR(255) NOT NULL,
			message TEXT NOT NULL,
			actor_user_id UUID,
			actor_nip VARCHAR(50) NOT NULL DEFAULT '',
			actor_name VARCHAR(255) NOT NULL DEFAULT '',
			actor_role VARCHAR(80) NOT NULL DEFAULT '',
			link_url VARCHAR(512) NOT NULL DEFAULT '',
			is_read BOOLEAN NOT NULL DEFAULT FALSE,
			read_at TIMESTAMP WITH TIME ZONE,
			created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
		)`,
		`CREATE INDEX IF NOT EXISTS idx_user_notifications_recipient_user_created ON user_notifications (recipient_user_id, created_at DESC)`,
		`CREATE INDEX IF NOT EXISTS idx_user_notifications_recipient_nip_created ON user_notifications (LOWER(TRIM(recipient_nip)), created_at DESC)`,
		`CREATE INDEX IF NOT EXISTS idx_user_notifications_is_read ON user_notifications (is_read, created_at DESC)`,
		`CREATE INDEX IF NOT EXISTS idx_user_notifications_session_id ON user_notifications (session_id)`,
	}
	for _, stmt := range stmts {
		if err := r.db.GormDB.WithContext(ctxTimeout).Exec(stmt).Error; err != nil {
			return fmt.Errorf("failed to ensure user_notifications schema: %w", err)
		}
	}
	return nil
}

func (r *SessionRepository) CreateNotifications(ctx context.Context, notifications []sessiondomain.UserNotification) error {
	if len(notifications) == 0 {
		return nil
	}
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	for i := range notifications {
		if notifications[i].ID == uuid.Nil {
			notifications[i].ID = uuid.New()
		}
		if notifications[i].CreatedAt.IsZero() {
			notifications[i].CreatedAt = time.Now().UTC()
		}
	}
	return r.db.GormDB.WithContext(ctxTimeout).Create(&notifications).Error
}

func applyNotificationRecipientScope(db *gorm.DB, userID uuid.UUID, nip string) *gorm.DB {
	cleanNIP := strings.TrimSpace(nip)
	if userID != uuid.Nil && cleanNIP != "" {
		return db.Where("(recipient_user_id = ? OR (recipient_nip <> '' AND LOWER(TRIM(recipient_nip)) = LOWER(?)))", userID, cleanNIP)
	}
	if userID != uuid.Nil {
		return db.Where("recipient_user_id = ?", userID)
	}
	if cleanNIP != "" {
		return db.Where("recipient_nip <> '' AND LOWER(TRIM(recipient_nip)) = LOWER(?)", cleanNIP)
	}
	return db.Where("1 = 0")
}

func (r *SessionRepository) ListUserNotifications(
	ctx context.Context,
	userID uuid.UUID,
	nip string,
	status string,
	category string,
	limit int,
) ([]sessiondomain.UserNotification, int64, int64, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	if limit <= 0 || limit > 300 {
		limit = 100
	}

	var totalCount int64
	if err := applyNotificationRecipientScope(
		r.db.GormDB.WithContext(ctxTimeout).Model(&sessiondomain.UserNotification{}),
		userID, nip,
	).Count(&totalCount).Error; err != nil {
		return nil, 0, 0, err
	}

	var unreadCount int64
	if err := applyNotificationRecipientScope(
		r.db.GormDB.WithContext(ctxTimeout).Model(&sessiondomain.UserNotification{}),
		userID, nip,
	).Where("is_read = FALSE").Count(&unreadCount).Error; err != nil {
		return nil, 0, 0, err
	}

	query := applyNotificationRecipientScope(
		r.db.GormDB.WithContext(ctxTimeout).Model(&sessiondomain.UserNotification{}),
		userID, nip,
	)

	switch strings.ToLower(strings.TrimSpace(status)) {
	case "unread", "belum_dibaca":
		query = query.Where("is_read = FALSE")
	case "read", "sudah_dibaca":
		query = query.Where("is_read = TRUE")
	}

	cleanCat := strings.TrimSpace(category)
	if cleanCat != "" && !strings.EqualFold(cleanCat, "semua") && !strings.EqualFold(cleanCat, "all") {
		query = query.Where("category = ?", cleanCat)
	}

	var items []sessiondomain.UserNotification
	if err := query.Order("created_at desc").Limit(limit).Find(&items).Error; err != nil {
		return nil, 0, 0, err
	}
	if items == nil {
		items = []sessiondomain.UserNotification{}
	}
	return items, unreadCount, totalCount, nil
}

func (r *SessionRepository) MarkNotificationRead(
	ctx context.Context,
	notificationID uuid.UUID,
	userID uuid.UUID,
	nip string,
) (*sessiondomain.UserNotification, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	var notif sessiondomain.UserNotification
	err := applyNotificationRecipientScope(
		r.db.GormDB.WithContext(ctxTimeout).Model(&sessiondomain.UserNotification{}),
		userID, nip,
	).Where("id = ?", notificationID).First(&notif).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("%w: notifikasi tidak ditemukan", sharederrors.ErrSessionNotFound)
		}
		return nil, err
	}

	if !notif.IsRead {
		now := time.Now().UTC()
		if err := r.db.GormDB.WithContext(ctxTimeout).
			Model(&sessiondomain.UserNotification{}).
			Where("id = ?", notif.ID).
			Updates(map[string]interface{}{
				"is_read": true,
				"read_at": now,
			}).Error; err != nil {
			return nil, err
		}
		notif.IsRead = true
		notif.ReadAt = &now
	}

	return &notif, nil
}

func (r *SessionRepository) MarkAllNotificationsRead(ctx context.Context, userID uuid.UUID, nip string) (int64, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	now := time.Now().UTC()
	res := applyNotificationRecipientScope(
		r.db.GormDB.WithContext(ctxTimeout).Model(&sessiondomain.UserNotification{}),
		userID, nip,
	).Where("is_read = FALSE").Updates(map[string]interface{}{
		"is_read": true,
		"read_at": now,
	})
	if res.Error != nil {
		return 0, res.Error
	}
	return res.RowsAffected, nil
}

func (r *SessionRepository) ListUserActivityLogs(
	ctx context.Context,
	isAdmin bool,
	userID uuid.UUID,
	nip string,
	scope string,
	category string,
	limit int,
) ([]sessiondomain.UserActivityLogItem, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	if limit <= 0 || limit > 300 {
		limit = 150
	}

	cleanNIP := strings.TrimSpace(nip)
	cleanScope := strings.ToLower(strings.TrimSpace(scope))
	if cleanScope == "" {
		cleanScope = "mine"
	}

	query := r.db.GormDB.WithContext(ctxTimeout).
		Table("session_activity_logs").
		Select("session_activity_logs.*, COALESCE(sessions.title, '') AS session_title, COALESCE(sessions.type, '') AS session_type").
		Joins("LEFT JOIN sessions ON sessions.id = session_activity_logs.session_id")

	if cleanScope == "mine" {
		if userID != uuid.Nil && cleanNIP != "" {
			query = query.Where(
				"(session_activity_logs.actor_user_id = ? OR (session_activity_logs.actor_nip <> '' AND LOWER(TRIM(session_activity_logs.actor_nip)) = LOWER(?)))",
				userID, cleanNIP,
			)
		} else if userID != uuid.Nil {
			query = query.Where("session_activity_logs.actor_user_id = ?", userID)
		} else if cleanNIP != "" {
			query = query.Where("session_activity_logs.actor_nip <> '' AND LOWER(TRIM(session_activity_logs.actor_nip)) = LOWER(?)", cleanNIP)
		} else {
			query = query.Where("1 = 0")
		}
	} else if !isAdmin {
		// scope == "all": all sessions the user is involved in
		if cleanNIP != "" {
			query = query.Where(
				`(session_activity_logs.actor_user_id = ? OR (session_activity_logs.actor_nip <> '' AND LOWER(TRIM(session_activity_logs.actor_nip)) = LOWER(?))
				  OR session_activity_logs.session_id IN (
				      SELECT id FROM sessions WHERE client_id = ? OR practitioner_id = ? OR LOWER(TRIM(atasan_nip)) = LOWER(?)
				      UNION
				      SELECT session_id FROM session_peserta WHERE user_id = ? OR LOWER(TRIM(nip)) = LOWER(?)
				  ))`,
				userID, cleanNIP, userID, userID, cleanNIP, userID, cleanNIP,
			)
		} else {
			query = query.Where(
				`(session_activity_logs.actor_user_id = ?
				  OR session_activity_logs.session_id IN (
				      SELECT id FROM sessions WHERE client_id = ? OR practitioner_id = ?
				      UNION
				      SELECT session_id FROM session_peserta WHERE user_id = ?
				  ))`,
				userID, userID, userID, userID,
			)
		}
	}

	cleanCat := strings.TrimSpace(category)
	if cleanCat != "" && !strings.EqualFold(cleanCat, "semua") && !strings.EqualFold(cleanCat, "all") {
		query = query.Where("session_activity_logs.category = ?", cleanCat)
	}

	var items []sessiondomain.UserActivityLogItem
	if err := query.Order("session_activity_logs.created_at desc").Limit(limit).Scan(&items).Error; err != nil {
		return nil, err
	}
	if items == nil {
		items = []sessiondomain.UserActivityLogItem{}
	}
	return items, nil
}

// GetSessionReporting aggregates active practitioners (Coach/Mentor/Counselor for reward evaluation),
// active participants (Coachee/Mentee/Client), and unit-level statistics for the selected period.
func (r *SessionRepository) GetSessionReporting(ctx context.Context, year int, yearMonth string, sessionType string) (*sessiondomain.SessionReportingResult, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	if year <= 0 {
		year = time.Now().Year()
	}

	var startTime, endTime time.Time
	cleanMonth := strings.TrimSpace(yearMonth)
	if len(cleanMonth) == 7 && cleanMonth[4] == '-' {
		if parsed, err := time.Parse("2006-01", cleanMonth); err == nil {
			startTime = parsed.UTC()
			endTime = parsed.AddDate(0, 1, 0).UTC()
			year = parsed.Year()
		}
	}
	if startTime.IsZero() {
		startTime = time.Date(year, 1, 1, 0, 0, 0, 0, time.UTC)
		endTime = time.Date(year+1, 1, 1, 0, 0, 0, 0, time.UTC)
		cleanMonth = ""
	}

	q := r.db.GormDB.WithContext(ctxTimeout).
		Preload("Practitioner").
		Preload("Client").
		Preload("PesertaList").
		Preload("PertemuanList").
		Where("created_at >= ? AND created_at < ?", startTime, endTime)

	cleanType := strings.ToLower(strings.TrimSpace(sessionType))
	if cleanType == "coaching" || cleanType == "mentoring" || cleanType == "counseling" {
		q = q.Where("LOWER(type) = ?", cleanType)
	} else {
		cleanType = ""
	}

	var sessions []sessiondomain.Session
	if err := q.Order("created_at desc").Find(&sessions).Error; err != nil {
		return nil, err
	}

	// Load valid certificates within the period to attribute exact JP & certificate counts
	var certs []sessiondomain.SessionCertificate
	certQ := r.db.GormDB.WithContext(ctxTimeout).
		Where("status = ? AND issued_at >= ? AND issued_at < ?", "VALID", startTime, endTime)
	if cleanType != "" {
		certQ = certQ.Where("LOWER(session_type) = ?", cleanType)
	}
	_ = certQ.Find(&certs).Error

	type pracAgg struct {
		row       sessiondomain.PractitionerActivityRow
		roleSet   map[string]bool
		pesertaID map[string]bool
	}
	type partAgg struct {
		row sessiondomain.ParticipantActivityRow
	}
	type unitAgg struct {
		row       sessiondomain.UnitActivityRow
		pesertaID map[string]bool
	}

	pracMap := make(map[string]*pracAgg)
	partMap := make(map[string]*partAgg)
	unitMap := make(map[string]*unitAgg)

	summary := sessiondomain.SessionReportingSummary{
		Year:        year,
		Month:       cleanMonth,
		SessionType: cleanType,
	}

	for _, s := range sessions {
		if s.Status == sessiondomain.StatusCancelled || s.Status == sessiondomain.StatusDeclined {
			continue
		}
		summary.TotalSessions++
		switch s.Status {
		case sessiondomain.StatusCompleted:
			summary.CompletedSessions++
		case sessiondomain.StatusPending, sessiondomain.StatusAwaitingParticipantResult:
			summary.PendingSessions++
		case sessiondomain.StatusConfirmed:
			summary.OngoingSessions++
		}

		meetingCount := len(s.PertemuanList)
		summary.TotalMeetings += meetingCount

		// Aggregate Practitioner (Coach / Mentor / Counselor)
		if s.Practitioner != nil {
			pNIP := strings.TrimSpace(s.Practitioner.NIP)
			if pNIP == "" {
				pNIP = s.PractitionerID.String()
			}
			key := strings.ToLower(pNIP)
			agg, ok := pracMap[key]
			if !ok {
				agg = &pracAgg{
					row: sessiondomain.PractitionerActivityRow{
						NIP:       strings.TrimSpace(s.Practitioner.NIP),
						Nama:      strings.TrimSpace(s.Practitioner.FullName),
						Jabatan:   strings.TrimSpace(s.Practitioner.Jabatan),
						UnitKerja: strings.TrimSpace(s.Practitioner.UnitKerja),
					},
					roleSet:   make(map[string]bool),
					pesertaID: make(map[string]bool),
				}
				pracMap[key] = agg
			}
			agg.row.TotalSessions++
			if s.Status == sessiondomain.StatusCompleted {
				agg.row.CompletedSessions++
			} else if s.Status == sessiondomain.StatusConfirmed {
				agg.row.OngoingSessions++
			}
			agg.row.TotalMeetings += meetingCount
			switch s.Type {
			case sessiondomain.TypeMentoring:
				agg.roleSet["Mentor"] = true
			case sessiondomain.TypeCounseling:
				agg.roleSet["Counselor"] = true
			default:
				agg.roleSet["Coach"] = true
			}
			for _, ps := range s.PesertaList {
				pn := strings.ToLower(strings.TrimSpace(ps.NIP))
				if pn != "" {
					agg.pesertaID[pn] = true
				}
			}
			if len(s.PesertaList) == 0 && s.Client != nil && strings.TrimSpace(s.Client.NIP) != "" {
				agg.pesertaID[strings.ToLower(strings.TrimSpace(s.Client.NIP))] = true
			}
		}

		// Aggregate Participants & Unit Kerja
		seenSessionUnits := make(map[string]bool)
		addParticipant := func(nip, nama, jabatan, unit string) {
			cleanNIP := strings.TrimSpace(nip)
			if cleanNIP == "" {
				return
			}
			key := strings.ToLower(cleanNIP)
			agg, ok := partMap[key]
			if !ok {
				agg = &partAgg{
					row: sessiondomain.ParticipantActivityRow{
						NIP:       cleanNIP,
						Nama:      strings.TrimSpace(nama),
						Jabatan:   strings.TrimSpace(jabatan),
						UnitKerja: strings.TrimSpace(unit),
					},
				}
				partMap[key] = agg
			}
			agg.row.TotalSessions++
			if s.Status == sessiondomain.StatusCompleted {
				agg.row.CompletedSessions++
			} else if s.Status == sessiondomain.StatusConfirmed {
				agg.row.OngoingSessions++
			}
			agg.row.TotalMeetings += meetingCount

			uName := strings.TrimSpace(unit)
			if uName == "" {
				uName = "Unit Lainnya"
			}
			uKey := strings.ToLower(uName)
			uAgg, uOk := unitMap[uKey]
			if !uOk {
				uAgg = &unitAgg{
					row:       sessiondomain.UnitActivityRow{UnitKerja: uName},
					pesertaID: make(map[string]bool),
				}
				unitMap[uKey] = uAgg
			}
			uAgg.pesertaID[key] = true
			if !seenSessionUnits[uKey] {
				seenSessionUnits[uKey] = true
				uAgg.row.TotalSessions++
				if s.Status == sessiondomain.StatusCompleted {
					uAgg.row.CompletedSessions++
				}
			}
		}

		if len(s.PesertaList) > 0 {
			for _, ps := range s.PesertaList {
				addParticipant(ps.NIP, ps.Nama, ps.Jabatan, ps.UnitKerja)
			}
		} else if s.Client != nil {
			addParticipant(s.Client.NIP, s.Client.FullName, s.Client.Jabatan, s.Client.UnitKerja)
		}
	}

	// Attribute certificates & JP
	for _, cert := range certs {
		summary.TotalCertificates++
		summary.TotalJPEarned += cert.JPEarned
		cKey := strings.ToLower(strings.TrimSpace(cert.PesertaNIP))
		if cKey == "" {
			continue
		}
		isPracCert := cert.RecipientRole != "" && !strings.EqualFold(cert.RecipientRole, "peserta")
		if isPracCert {
			if agg, ok := pracMap[cKey]; ok {
				agg.row.TotalJP += cert.JPEarned
				agg.row.TotalCertificates++
			}
		} else {
			if agg, ok := partMap[cKey]; ok {
				agg.row.TotalJP += cert.JPEarned
				agg.row.TotalCertificates++
			}
			uName := strings.TrimSpace(cert.PesertaUnitKerja)
			if uName == "" {
				uName = "Unit Lainnya"
			}
			if uAgg, ok := unitMap[strings.ToLower(uName)]; ok {
				uAgg.row.TotalJP += cert.JPEarned
			}
		}
	}

	pracRows := make([]sessiondomain.PractitionerActivityRow, 0, len(pracMap))
	for _, agg := range pracMap {
		roles := make([]string, 0, len(agg.roleSet))
		for rName := range agg.roleSet {
			roles = append(roles, rName)
		}
		sort.Strings(roles)
		agg.row.Roles = strings.Join(roles, ", ")
		agg.row.UniqueParticipants = len(agg.pesertaID)
		pracRows = append(pracRows, agg.row)
	}
	sort.Slice(pracRows, func(i, j int) bool {
		if pracRows[i].CompletedSessions != pracRows[j].CompletedSessions {
			return pracRows[i].CompletedSessions > pracRows[j].CompletedSessions
		}
		if pracRows[i].TotalSessions != pracRows[j].TotalSessions {
			return pracRows[i].TotalSessions > pracRows[j].TotalSessions
		}
		if pracRows[i].TotalMeetings != pracRows[j].TotalMeetings {
			return pracRows[i].TotalMeetings > pracRows[j].TotalMeetings
		}
		return pracRows[i].TotalJP > pracRows[j].TotalJP
	})
	for i := range pracRows {
		pracRows[i].Rank = i + 1
		switch {
		case i == 0 && pracRows[i].CompletedSessions > 0:
			pracRows[i].RewardTier = "Top 1 · Prioritas Reward"
		case i == 1 && pracRows[i].CompletedSessions > 0:
			pracRows[i].RewardTier = "Top 2 · Prioritas Reward"
		case i == 2 && pracRows[i].CompletedSessions > 0:
			pracRows[i].RewardTier = "Top 3 · Prioritas Reward"
		case pracRows[i].CompletedSessions >= 2:
			pracRows[i].RewardTier = "Sangat Aktif"
		default:
			pracRows[i].RewardTier = "Aktif"
		}
	}

	partRows := make([]sessiondomain.ParticipantActivityRow, 0, len(partMap))
	for _, agg := range partMap {
		partRows = append(partRows, agg.row)
	}
	sort.Slice(partRows, func(i, j int) bool {
		if partRows[i].CompletedSessions != partRows[j].CompletedSessions {
			return partRows[i].CompletedSessions > partRows[j].CompletedSessions
		}
		if partRows[i].TotalSessions != partRows[j].TotalSessions {
			return partRows[i].TotalSessions > partRows[j].TotalSessions
		}
		if partRows[i].TotalMeetings != partRows[j].TotalMeetings {
			return partRows[i].TotalMeetings > partRows[j].TotalMeetings
		}
		return partRows[i].TotalJP > partRows[j].TotalJP
	})
	for i := range partRows {
		partRows[i].Rank = i + 1
	}

	unitRows := make([]sessiondomain.UnitActivityRow, 0, len(unitMap))
	for _, agg := range unitMap {
		agg.row.ActiveParticipants = len(agg.pesertaID)
		unitRows = append(unitRows, agg.row)
	}
	sort.Slice(unitRows, func(i, j int) bool {
		if unitRows[i].TotalSessions != unitRows[j].TotalSessions {
			return unitRows[i].TotalSessions > unitRows[j].TotalSessions
		}
		return unitRows[i].ActiveParticipants > unitRows[j].ActiveParticipants
	})

	summary.TotalActivePractitioners = len(pracRows)
	summary.TotalActiveParticipants = len(partRows)

	return &sessiondomain.SessionReportingResult{
		Summary:                 summary,
		PractitionerLeaderboard: pracRows,
		ParticipantLeaderboard:  partRows,
		UnitSummary:             unitRows,
	}, nil
}
