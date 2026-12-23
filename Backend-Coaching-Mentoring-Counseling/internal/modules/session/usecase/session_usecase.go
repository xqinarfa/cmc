package usecase

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log/slog"
	"math/big"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"

	authdomain "github.com/kalanara/cmc-backend/internal/modules/auth/domain"
	sessiondomain "github.com/kalanara/cmc-backend/internal/modules/session/domain"
	userdomain "github.com/kalanara/cmc-backend/internal/modules/user/domain"
	sharederrors "github.com/kalanara/cmc-backend/internal/shared/domain"
)

type sessionUsecase struct {
	sessionRepo    sessiondomain.SessionRepository
	userRepo       userdomain.UserRepository
	eventPublisher authdomain.EventPublisher
	notifMu        sync.RWMutex
	onNotification func(notif *sessiondomain.UserNotification)
}

func NewSessionUsecase(
	sessionRepo sessiondomain.SessionRepository,
	userRepo userdomain.UserRepository,
	eventPublisher authdomain.EventPublisher,
) sessiondomain.SessionUsecase {
	return &sessionUsecase{
		sessionRepo:    sessionRepo,
		userRepo:       userRepo,
		eventPublisher: eventPublisher,
	}
}

func (u *sessionUsecase) SetNotificationCallback(cb func(notif *sessiondomain.UserNotification)) {
	u.notifMu.Lock()
	u.onNotification = cb
	u.notifMu.Unlock()
}

func generateToken() string {
	const charset = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	b1 := make([]byte, 4)
	b2 := make([]byte, 4)
	for i := range b1 {
		num, _ := rand.Int(rand.Reader, big.NewInt(int64(len(charset))))
		b1[i] = charset[num.Int64()]
	}
	for i := range b2 {
		num, _ := rand.Int(rand.Reader, big.NewInt(int64(len(charset))))
		b2[i] = charset[num.Int64()]
	}
	return fmt.Sprintf("CMC-%s-%s", string(b1), string(b2))
}

func practitionerRoleLabel(t sessiondomain.SessionType) string {
	switch t {
	case sessiondomain.TypeMentoring:
		return "Mentor"
	case sessiondomain.TypeCounseling:
		return "Consultant"
	default:
		return "Coach"
	}
}

func sessionTypeLabel(t sessiondomain.SessionType) string {
	switch t {
	case sessiondomain.TypeMentoring:
		return "Mentoring"
	case sessiondomain.TypeCounseling:
		return "Counseling"
	default:
		return "Coaching"
	}
}

func resolveActorInfo(session *sessiondomain.Session, actor *userdomain.User, actorID uuid.UUID, role userdomain.Role) (string, string, string) {
	var nip, name string
	if actor != nil {
		nip = strings.TrimSpace(actor.NIP)
		name = strings.TrimSpace(actor.FullName)
	}
	if name == "" && session != nil {
		if session.Practitioner != nil && session.PractitionerID == actorID {
			name = strings.TrimSpace(session.Practitioner.FullName)
			if nip == "" {
				nip = strings.TrimSpace(session.Practitioner.NIP)
			}
		} else if session.Client != nil && session.ClientID == actorID {
			name = strings.TrimSpace(session.Client.FullName)
			if nip == "" {
				nip = strings.TrimSpace(session.Client.NIP)
			}
		} else {
			for _, p := range session.PesertaList {
				if (p.UserID != nil && *p.UserID == actorID) || (nip != "" && strings.EqualFold(strings.TrimSpace(p.NIP), nip)) {
					name = strings.TrimSpace(p.Nama)
					if nip == "" {
						nip = strings.TrimSpace(p.NIP)
					}
					break
				}
			}
		}
	}

	roleLabel := "Peserta"
	if role == userdomain.RoleSuperAdmin {
		roleLabel = "Super Admin"
	} else if role.IsAdmin() {
		roleLabel = "Admin"
	} else if session != nil {
		if isUserSessionPractitioner(session, actorID, nip) {
			roleLabel = practitionerRoleLabel(session.Type)
		} else if isUserSessionModerator(session, actorID, nip, "") {
			roleLabel = "Moderator Sesi"
		} else {
			atasanNIP := strings.TrimSpace(session.AtasanNIP)
			clientAtasanNIP := ""
			if session.Client != nil {
				clientAtasanNIP = strings.TrimSpace(session.Client.AtasanLangsungNIP)
			}
			if nip != "" && ((atasanNIP != "" && strings.EqualFold(atasanNIP, nip)) || (clientAtasanNIP != "" && strings.EqualFold(clientAtasanNIP, nip))) {
				roleLabel = "Verifikator (Atasan Langsung)"
			}
		}
	}
	if name == "" {
		name = roleLabel
	}
	return nip, name, roleLabel
}

func (u *sessionUsecase) recordActivity(
	ctx context.Context,
	session *sessiondomain.Session,
	actor *userdomain.User,
	actorID uuid.UUID,
	role userdomain.Role,
	actorRoleOverride string,
	category string,
	action string,
	title string,
	description string,
	targetType string,
	targetID string,
	targetLabel string,
	metadata map[string]interface{},
) {
	if session == nil {
		return
	}
	nip, name, roleLabel := resolveActorInfo(session, actor, actorID, role)
	if strings.TrimSpace(actorRoleOverride) != "" {
		roleLabel = strings.TrimSpace(actorRoleOverride)
	}
	var actorPtr *uuid.UUID
	if actorID != uuid.Nil {
		idCopy := actorID
		actorPtr = &idCopy
	}
	metaJSON := ""
	if len(metadata) > 0 {
		if b, err := json.Marshal(metadata); err == nil {
			metaJSON = string(b)
		}
	}
	entry := &sessiondomain.SessionActivityLog{
		ID:          uuid.New(),
		SessionID:   session.ID,
		Category:    category,
		Action:      action,
		Title:       title,
		Description: description,
		ActorUserID: actorPtr,
		ActorNIP:    nip,
		ActorName:   name,
		ActorRole:   roleLabel,
		TargetType:  targetType,
		TargetID:    targetID,
		TargetLabel: targetLabel,
		Metadata:    metaJSON,
	}
	if err := u.sessionRepo.CreateActivityLog(ctx, entry); err != nil {
		slog.Warn("Failed to persist session activity log", "error", err, "session_id", session.ID, "action", action)
	}

	u.dispatchSessionNotifications(
		ctx,
		session,
		actorPtr,
		nip,
		name,
		roleLabel,
		category,
		action,
		title,
		description,
		action == "notification_resent",
	)
}

type notificationRecipient struct {
	userID *uuid.UUID
	nip    string
}

func notificationLinkForCategory(sessionID uuid.UUID, category string) string {
	switch category {
	case sessiondomain.ActivityCatPertemuan, sessiondomain.ActivityCatLaporanPeserta:
		return fmt.Sprintf("/sesi/detail/%s?tab=pertemuan", sessionID.String())
	case sessiondomain.ActivityCatDiskusi:
		return fmt.Sprintf("/sesi/detail/%s?tab=diskusi", sessionID.String())
	default:
		return fmt.Sprintf("/sesi/detail/%s", sessionID.String())
	}
}

func collectSessionNotificationRecipients(
	session *sessiondomain.Session,
	actorID *uuid.UUID,
	actorNIP string,
	includeActor bool,
) []notificationRecipient {
	if session == nil {
		return nil
	}

	normActorNIP := strings.ToLower(strings.TrimSpace(actorNIP))
	isActor := func(uid *uuid.UUID, nip string) bool {
		if includeActor {
			return false
		}
		if actorID != nil && *actorID != uuid.Nil && uid != nil && *uid == *actorID {
			return true
		}
		clean := strings.ToLower(strings.TrimSpace(nip))
		if normActorNIP != "" && clean != "" && clean == normActorNIP {
			return true
		}
		return false
	}

	var recipients []notificationRecipient
	byUID := make(map[uuid.UUID]int)
	byNIP := make(map[string]int)

	addCandidate := func(uid *uuid.UUID, rawNIP string) {
		var cleanUID *uuid.UUID
		if uid != nil && *uid != uuid.Nil {
			cp := *uid
			cleanUID = &cp
		}
		cleanNIP := strings.TrimSpace(rawNIP)
		normNIP := strings.ToLower(cleanNIP)
		if cleanUID == nil && normNIP == "" {
			return
		}
		if isActor(cleanUID, cleanNIP) {
			return
		}

		if cleanUID != nil {
			if idx, ok := byUID[*cleanUID]; ok {
				if recipients[idx].nip == "" && cleanNIP != "" {
					recipients[idx].nip = cleanNIP
					byNIP[normNIP] = idx
				}
				return
			}
		}
		if normNIP != "" {
			if idx, ok := byNIP[normNIP]; ok {
				if recipients[idx].userID == nil && cleanUID != nil {
					recipients[idx].userID = cleanUID
					byUID[*cleanUID] = idx
				}
				return
			}
		}

		idx := len(recipients)
		recipients = append(recipients, notificationRecipient{
			userID: cleanUID,
			nip:    cleanNIP,
		})
		if cleanUID != nil {
			byUID[*cleanUID] = idx
		}
		if normNIP != "" {
			byNIP[normNIP] = idx
		}
	}

	// 1. Session Client
	if session.ClientID != uuid.Nil || (session.Client != nil && strings.TrimSpace(session.Client.NIP) != "") {
		var clientUID *uuid.UUID
		if session.ClientID != uuid.Nil {
			cp := session.ClientID
			clientUID = &cp
		}
		clientNIP := ""
		if session.Client != nil {
			clientNIP = session.Client.NIP
		}
		addCandidate(clientUID, clientNIP)
	}

	// 2. Practitioner (Coach / Mentor / Consultant)
	if session.PractitionerID != uuid.Nil || (session.Practitioner != nil && strings.TrimSpace(session.Practitioner.NIP) != "") {
		var practUID *uuid.UUID
		if session.PractitionerID != uuid.Nil {
			cp := session.PractitionerID
			practUID = &cp
		}
		practNIP := ""
		if session.Practitioner != nil {
			practNIP = session.Practitioner.NIP
		}
		addCandidate(practUID, practNIP)
	}

	// 3. All Session Participants (including Moderator)
	for _, p := range session.PesertaList {
		addCandidate(p.UserID, p.NIP)
	}

	// 4. Verifikator / Atasan Langsung
	if strings.TrimSpace(session.AtasanNIP) != "" {
		addCandidate(nil, session.AtasanNIP)
	}
	if session.Client != nil && strings.TrimSpace(session.Client.AtasanLangsungNIP) != "" {
		addCandidate(nil, session.Client.AtasanLangsungNIP)
	}

	return recipients
}

func (u *sessionUsecase) dispatchSessionNotifications(
	ctx context.Context,
	session *sessiondomain.Session,
	actorID *uuid.UUID,
	actorNIP string,
	actorName string,
	actorRole string,
	category string,
	action string,
	title string,
	message string,
	includeActor bool,
) {
	if session == nil || session.ID == uuid.Nil {
		return
	}
	recipients := collectSessionNotificationRecipients(session, actorID, actorNIP, includeActor)
	if len(recipients) == 0 {
		return
	}

	sessionIDCopy := session.ID
	sessionTitle := strings.TrimSpace(session.Title)
	linkURL := notificationLinkForCategory(session.ID, category)
	now := time.Now().UTC()

	notifs := make([]sessiondomain.UserNotification, 0, len(recipients))
	for _, rec := range recipients {
		notifs = append(notifs, sessiondomain.UserNotification{
			ID:              uuid.New(),
			RecipientUserID: rec.userID,
			RecipientNIP:    rec.nip,
			SessionID:       &sessionIDCopy,
			SessionTitle:    sessionTitle,
			Category:        category,
			Action:          action,
			Title:           title,
			Message:         message,
			ActorUserID:     actorID,
			ActorNIP:        actorNIP,
			ActorName:       actorName,
			ActorRole:       actorRole,
			LinkURL:         linkURL,
			IsRead:          false,
			CreatedAt:       now,
		})
	}

	if err := u.sessionRepo.CreateNotifications(ctx, notifs); err != nil {
		slog.Warn("Failed to persist user notifications", "error", err, "session_id", session.ID, "action", action)
		return
	}

	u.notifMu.RLock()
	cb := u.onNotification
	u.notifMu.RUnlock()

	if cb != nil {
		for i := range notifs {
			notifCopy := notifs[i]
			cb(&notifCopy)
		}
	}
}

func (u *sessionUsecase) BookSession(ctx context.Context, clientID uuid.UUID, input sessiondomain.BookSessionInput) (*sessiondomain.Session, error) {
	client, err := u.userRepo.FindByID(ctx, clientID)
	if err != nil {
		return nil, sharederrors.ErrUserNotFound
	}
	if client.Role.Normalize() != userdomain.RolePegawai && !client.Role.IsAdmin() {
		return nil, sharederrors.ErrForbidden
	}

	var practitioner *userdomain.User
	var errPrac error

	if strings.TrimSpace(input.PractitionerNIP) != "" {
		practitioner, _ = u.userRepo.FindByNIP(ctx, strings.TrimSpace(input.PractitionerNIP))
	}
	if practitioner == nil && input.PractitionerID != nil && *input.PractitionerID != uuid.Nil {
		practitioner, errPrac = u.userRepo.FindByID(ctx, *input.PractitionerID)
	}
	if practitioner == nil {
		if errPrac != nil {
			return nil, errPrac
		}
		return nil, sharederrors.ErrPractitionerNotFound
	}

	if !practitioner.Role.IsAdmin() {
		switch input.Type {
		case sessiondomain.TypeCoaching:
			if practitioner.Role != userdomain.RoleCoach && practitioner.Role != userdomain.RoleClient && practitioner.Role != userdomain.RolePegawai {
				return nil, sharederrors.ErrPractitionerNotFound
			}
		case sessiondomain.TypeMentoring:
			if practitioner.Role != userdomain.RoleMentor && practitioner.Role != userdomain.RoleClient && practitioner.Role != userdomain.RolePegawai {
				return nil, sharederrors.ErrPractitionerNotFound
			}
		case sessiondomain.TypeCounseling:
			if practitioner.Role != userdomain.RoleCounselor && practitioner.Role != userdomain.RoleClient && practitioner.Role != userdomain.RolePegawai {
				return nil, sharederrors.ErrPractitionerNotFound
			}
		}
	}

	scheduledAt := time.Now().Add(72 * time.Hour)
	if input.ScheduledAt != nil && !input.ScheduledAt.IsZero() {
		scheduledAt = *input.ScheduledAt
	}

	duration := input.DurationMinutes
	if duration <= 0 {
		duration = 60
	}

	sessionFormat := input.SessionFormat
	if sessionFormat == "" {
		sessionFormat = "1-on-1"
	}

	topic := input.Topic
	if topic == "" {
		topic = input.Title
	}

	actualClientID := clientID
	actualClientNIP := strings.TrimSpace(client.NIP)
	requestedClientNIP := strings.TrimSpace(input.ClientNIP)
	assignedOtherByNIP := false
	targetUserFound := false
	var targetClientUser *userdomain.User
	notes := input.Notes
	canAssignOthers := client.CanAssignOtherParticipants()

	// Validasi: hanya Pejabat Struktural, Admin, dan Coach / Mentor / Consultant yang boleh menugaskan peserta selain dirinya sendiri
	assigningOtherClient := requestedClientNIP != "" && !strings.EqualFold(requestedClientNIP, actualClientNIP)
	assigningOtherInPeserta := false
	for _, p := range input.Peserta {
		pNIP := strings.TrimSpace(p.NIP)
		if pNIP != "" && (actualClientNIP == "" || !strings.EqualFold(pNIP, actualClientNIP)) {
			assigningOtherInPeserta = true
			break
		}
	}
	if (assigningOtherClient || assigningOtherInPeserta) && !canAssignOthers {
		return nil, fmt.Errorf("%w: hanya Pejabat Struktural, Admin, atau Coach / Mentor / Consultant yang dapat menugaskan peserta selain dirinya sendiri", sharederrors.ErrForbidden)
	}

	assignerRoleLabel := "Pejabat Struktural"
	if client.Role.IsAdmin() {
		assignerRoleLabel = "Admin"
	} else if client.HasPractitionerRole() {
		assignerRoleLabel = practitionerRoleLabel(input.Type)
	}

	if requestedClientNIP != "" && canAssignOthers {
		if !strings.EqualFold(requestedClientNIP, actualClientNIP) {
			assignedOtherByNIP = true
			actualClientNIP = requestedClientNIP
		}
		targetUser, errTarget := u.userRepo.FindByNIP(ctx, requestedClientNIP)
		if errTarget == nil && targetUser != nil {
			if client.Role == userdomain.RoleAdmin && client.UnitKerja != "" && targetUser.UnitKerja != "" {
				if !strings.EqualFold(strings.TrimSpace(client.UnitKerja), strings.TrimSpace(targetUser.UnitKerja)) {
					return nil, sharederrors.ErrForbidden
				}
			}
			actualClientID = targetUser.ID
			targetUserFound = true
			targetClientUser = targetUser
			if strings.TrimSpace(targetUser.NIP) != "" {
				actualClientNIP = strings.TrimSpace(targetUser.NIP)
			}
			if assignedOtherByNIP {
				assignNote := fmt.Sprintf("[Ditugaskan oleh %s: %s]", assignerRoleLabel, client.FullName)
				if notes == "" {
					notes = assignNote
				} else {
					notes = assignNote + " " + notes
				}
			}
		} else if assignedOtherByNIP {
			assignNote := fmt.Sprintf("[Ditugaskan oleh %s: %s]", assignerRoleLabel, client.FullName)
			if notes == "" {
				notes = assignNote
			} else {
				notes = assignNote + " " + notes
			}
		}
	}

	// Validasi: Peserta dan Coach / Mentor / Consultant tidak boleh orang yang sama
	practitionerNIP := strings.TrimSpace(practitioner.NIP)
	sameByID := (!assignedOtherByNIP || targetUserFound) && practitioner.ID == actualClientID
	sameByNIP := practitionerNIP != "" && actualClientNIP != "" && practitionerNIP == actualClientNIP
	if sameByID || sameByNIP {
		return nil, fmt.Errorf("%w: peserta dan Coach / Mentor / Consultant tidak boleh orang yang sama", sharederrors.ErrBadRequest)
	}
	if practitionerNIP != "" {
		for _, p := range input.Peserta {
			if strings.TrimSpace(p.NIP) == practitionerNIP {
				return nil, fmt.Errorf("%w: peserta (%s) tidak boleh merangkap sebagai Coach / Mentor / Consultant pada sesi yang sama", sharederrors.ErrBadRequest, p.Nama)
			}
		}
	}

	atasanNIP := strings.TrimSpace(input.AtasanNIP)
	atasanNama := strings.TrimSpace(input.AtasanNama)
	atasanJabatan := strings.TrimSpace(input.AtasanJabatan)

	if atasanNIP == "" && client.AtasanLangsungNIP != "" {
		atasanNIP = client.AtasanLangsungNIP
	}
	if atasanNama == "" && client.AtasanLangsungNama != "" {
		atasanNama = client.AtasanLangsungNama
	}
	if atasanJabatan == "" && client.AtasanLangsungJabatan != "" {
		atasanJabatan = client.AtasanLangsungJabatan
	}

	createdByAssignedPractitioner := client.ID == practitioner.ID ||
		(strings.TrimSpace(client.NIP) != "" && strings.EqualFold(strings.TrimSpace(client.NIP), strings.TrimSpace(practitioner.NIP)))

	initialStatus := sessiondomain.StatusAwaitingPractitioner
	var practitionerDecision string
	var practitionerDecidedAt *time.Time
	var practitionerDecidedBy string
	if createdByAssignedPractitioner {
		now := time.Now().UTC()
		initialStatus = sessiondomain.StatusConfirmed
		practitionerDecision = "accepted"
		practitionerDecidedAt = &now
		practitionerDecidedBy = practitioner.FullName
	}

	session := &sessiondomain.Session{
		ID:                    uuid.New(),
		ClientID:              actualClientID,
		PractitionerID:        practitioner.ID,
		Type:                  input.Type,
		Status:                initialStatus,
		Title:                 input.Title,
		Topic:                 topic,
		Objective:             input.Objective,
		SessionFormat:         sessionFormat,
		Token:                 generateToken(),
		CurrentJP:             0,
		TargetJP:              sessiondomain.MaxMonthlyJPPerPerson,
		Notes:                 notes,
		PractitionerDecision:  practitionerDecision,
		PractitionerDecidedAt: practitionerDecidedAt,
		PractitionerDecidedBy: practitionerDecidedBy,
		AtasanNIP:             atasanNIP,
		AtasanNama:            atasanNama,
		AtasanJabatan:         atasanJabatan,
		ScheduledAt:           scheduledAt,
		DurationMinutes:       duration,
	}

	if err := u.sessionRepo.Create(ctx, session); err != nil {
		return nil, err
	}

	// 1. Populate child: session_peserta
	if len(input.Peserta) > 0 {
		for i, pInput := range input.Peserta {
			roleInSession := pInput.RoleInSession
			if roleInSession == "" {
				if i == 0 {
					roleInSession = "utama"
				} else {
					roleInSession = "anggota"
				}
			}
			var pUserID *uuid.UUID
			if uObj, errU := u.userRepo.FindByNIP(ctx, strings.TrimSpace(pInput.NIP)); errU == nil && uObj != nil {
				pUserID = &uObj.ID
			}
			peserta := &sessiondomain.SessionPeserta{
				ID:            uuid.New(),
				SessionID:     session.ID,
				UserID:        pUserID,
				NIP:           strings.TrimSpace(pInput.NIP),
				Nama:          strings.TrimSpace(pInput.Nama),
				Email:         pInput.Email,
				Jabatan:       pInput.Jabatan,
				UnitKerja:     pInput.UnitKerja,
				SatuanKerja:   pInput.SatuanKerja,
				RoleInSession: roleInSession,
				CurrentJP:     0,
				TargetJP:      sessiondomain.MaxMonthlyJPPerPerson,
				Status:        "active",
			}
			if errAdd := u.sessionRepo.AddPeserta(ctx, peserta); errAdd != nil {
				slog.Error("Failed to add peserta to session", "error", errAdd, "session_id", session.ID, "nip", peserta.NIP)
			}
			session.PesertaList = append(session.PesertaList, *peserta)
		}
	} else {
		// Default single participant
		peserta := &sessiondomain.SessionPeserta{
			ID:            uuid.New(),
			SessionID:     session.ID,
			UserID:        &actualClientID,
			NIP:           client.NIP,
			Nama:          client.FullName,
			Email:         client.Email,
			Jabatan:       client.Jabatan,
			UnitKerja:     client.UnitKerja,
			RoleInSession: "utama",
			CurrentJP:     0,
			TargetJP:      sessiondomain.MaxMonthlyJPPerPerson,
			Status:        "active",
		}
		if errAdd := u.sessionRepo.AddPeserta(ctx, peserta); errAdd != nil {
			slog.Error("Failed to add default peserta to session", "error", errAdd, "session_id", session.ID, "nip", peserta.NIP)
		}
		session.PesertaList = append(session.PesertaList, *peserta)
	}

	// Attach Client & Practitioner references so notification recipients include both UserID and NIP
	if targetClientUser != nil {
		session.Client = targetClientUser
	} else {
		session.Client = client
	}
	session.Practitioner = practitioner

	createActorRoleOverride := ""
	if assignedOtherByNIP {
		createActorRoleOverride = assignerRoleLabel
	}

	verifikatorLabel := "Atasan Langsung"
	if session.AtasanNama != "" {
		verifikatorLabel = session.AtasanNama
	}
	createActTitle := fmt.Sprintf("Sesi %s Diajukan — Menunggu Verifikasi %s", sessionTypeLabel(session.Type), practitionerRoleLabel(session.Type))
	createActDesc := fmt.Sprintf("Sesi \"%s\" (%s) diajukan kepada %s %s dengan %d peserta terdaftar dan Verifikator %s. Menunggu verifikasi kesediaan %s (diterima/ditolak dengan catatan) sebelum sesi dapat berlangsung.",
		session.Title,
		session.SessionFormat,
		practitionerRoleLabel(session.Type),
		practitioner.FullName,
		len(session.PesertaList),
		verifikatorLabel,
		practitionerRoleLabel(session.Type),
	)
	if createdByAssignedPractitioner {
		createActTitle = fmt.Sprintf("Sesi %s Dibuat %s & Langsung Berlangsung", sessionTypeLabel(session.Type), practitionerRoleLabel(session.Type))
		createActDesc = fmt.Sprintf("Sesi \"%s\" (%s) dibuat langsung oleh %s %s dengan %d peserta terdaftar dan Verifikator %s. Sesi otomatis terkonfirmasi dan langsung berlangsung tanpa perlu persetujuan ulang %s.",
			session.Title,
			session.SessionFormat,
			practitionerRoleLabel(session.Type),
			practitioner.FullName,
			len(session.PesertaList),
			verifikatorLabel,
			practitionerRoleLabel(session.Type),
		)
	}

	// Record activity log: Pembuatan Sesi
	u.recordActivity(
		ctx,
		session,
		client,
		clientID,
		client.Role,
		createActorRoleOverride,
		sessiondomain.ActivityCatPembuatanSesi,
		"session_created",
		createActTitle,
		createActDesc,
		"session",
		session.ID.String(),
		session.Title,
		map[string]interface{}{
			"type":              session.Type,
			"session_format":    session.SessionFormat,
			"status":            session.Status,
			"token":             session.Token,
			"practitioner_name": practitioner.FullName,
			"practitioner_nip":  practitioner.NIP,
			"verifikator_nama":  session.AtasanNama,
			"verifikator_nip":   session.AtasanNIP,
			"peserta_count":     len(session.PesertaList),
			"target_jp":         session.TargetJP,
		},
	)

	if u.eventPublisher != nil {
		evt := map[string]interface{}{
			"event_id":        uuid.New(),
			"session_id":      session.ID,
			"client_id":       session.ClientID,
			"practitioner_id": session.PractitionerID,
			"type":            session.Type,
			"token":           session.Token,
			"scheduled_at":    session.ScheduledAt,
			"timestamp":       time.Now().UTC(),
		}
		_ = u.eventPublisher.PublishEvent(ctx, "session.booked", evt)
	}

	return session, nil
}

func deriveSubUnitFromJabatan(jabatan string) string {
	clean := strings.TrimSpace(jabatan)
	if idx := strings.Index(clean, "("); idx > 0 {
		clean = strings.TrimSpace(clean[:idx])
	}
	lower := strings.ToLower(clean)
	for _, prefix := range []string{"plt. ", "plh. ", "pjs. "} {
		if strings.HasPrefix(lower, prefix) {
			clean = strings.TrimSpace(clean[len(prefix):])
			lower = strings.ToLower(clean)
		}
	}
	for _, head := range []string{"kepala ", "kabid ", "kabag ", "kasubbag ", "kasubbid ", "kasi "} {
		if strings.HasPrefix(lower, head) {
			rest := strings.TrimSpace(clean[len(head):])
			restLower := strings.ToLower(rest)
			if strings.HasPrefix(restLower, "bidang ") ||
				strings.HasPrefix(restLower, "bagian ") ||
				strings.HasPrefix(restLower, "subbagian ") ||
				strings.HasPrefix(restLower, "subbidang ") ||
				strings.HasPrefix(restLower, "subdirektorat ") ||
				strings.HasPrefix(restLower, "seksi ") {
				return rest
			}
		}
	}
	return ""
}

// ResolveSessionAccessScope determines the hierarchical data visibility scope for the caller:
// - SuperAdmin / Minister -> "all"
// - Admin -> "unit_kerja" (same unit_kerja + own involvement)
// - Pejabat Struktural Eselon I -> "satuan_kerja" (all units under same satuan_kerja + own involvement)
// - Pejabat Struktural Eselon II or Kepala Kantor / Kepala Unit -> "unit_kerja" (same unit_kerja + own involvement)
// - Pejabat Struktural Eselon III / IV -> "sub_unit" (same sub_unit_kerja / kode prefix + direct/indirect subordinates + own involvement)
// - Regular employee (non-structural) -> "mine" (strictly own involvement)
// Passing requestedScope="mine" always restricts to "mine".
func ResolveSessionAccessScope(user *userdomain.User, role userdomain.Role, requestedScope string) sessiondomain.SessionAccessScope {
	if strings.EqualFold(strings.TrimSpace(requestedScope), sessiondomain.AccessScopeMine) {
		return sessiondomain.SessionAccessScope{
			Level: sessiondomain.AccessScopeMine,
			Label: "Sesi Terkait Saya",
		}
	}

	if role.IsSuperAdmin() {
		return sessiondomain.SessionAccessScope{
			Level: sessiondomain.AccessScopeAll,
			Label: "Semua Data (Super Admin)",
		}
	}

	if role.IsAdmin() {
		unit := ""
		satker := ""
		if user != nil {
			unit = strings.TrimSpace(user.UnitKerja)
			satker = strings.TrimSpace(user.SatuanKerja)
		}
		if unit != "" {
			return sessiondomain.SessionAccessScope{
				Level:       sessiondomain.AccessScopeUnitKerja,
				Label:       fmt.Sprintf("Unit Kerja: %s (Admin)", unit),
				SatuanKerja: satker,
				UnitKerja:   unit,
			}
		}
		return sessiondomain.SessionAccessScope{
			Level: sessiondomain.AccessScopeMine,
			Label: "Sesi Terkait Saya",
		}
	}

	if user != nil && user.IsPejabatStruktural() {
		if user.IsMinisterLevel() {
			return sessiondomain.SessionAccessScope{
				Level: sessiondomain.AccessScopeAll,
				Label: "Semua Data Kementerian (Pimpinan Tertinggi)",
			}
		}

		eselonTier := user.EselonTier()
		satker := strings.TrimSpace(user.SatuanKerja)
		unit := strings.TrimSpace(user.UnitKerja)
		subUnit := strings.TrimSpace(user.SubUnitKerja)
		subKode := strings.TrimSpace(user.SubUnitKerjaKode)

		// Eselon I (Pimpinan Tinggi Madya) -> seluruh Satuan Kerja
		if eselonTier == 1 && satker != "" {
			return sessiondomain.SessionAccessScope{
				Level:       sessiondomain.AccessScopeSatuanKerja,
				Label:       fmt.Sprintf("Satuan Kerja: %s (Eselon I)", satker),
				EselonLevel: 1,
				SatuanKerja: satker,
				UnitKerja:   unit,
			}
		}

		// Eselon II atau Kepala Kantor / Kepala Unit / Kepala Balai / Kepala Pusat / Direktur -> seluruh Unit Kerja
		if (eselonTier == 2 || user.IsUnitHead()) && unit != "" {
			tierTag := "Pimpinan Unit"
			if eselonTier == 2 {
				tierTag = "Eselon II / Pimpinan Unit"
			} else if eselonTier == 3 {
				tierTag = "Kepala Kantor / Unit"
			}
			return sessiondomain.SessionAccessScope{
				Level:       sessiondomain.AccessScopeUnitKerja,
				Label:       fmt.Sprintf("Unit Kerja: %s (%s)", unit, tierTag),
				EselonLevel: eselonTier,
				SatuanKerja: satker,
				UnitKerja:   unit,
			}
		}

		// Eselon III / IV / Pejabat Struktural lainnya -> Sub-Unit Kerja & Bawahan
		if subUnit == "" {
			subUnit = deriveSubUnitFromJabatan(user.Jabatan)
		}
		if subUnit != "" && unit != "" && strings.EqualFold(subUnit, unit) {
			subUnit = ""
		}

		tierTag := "Pejabat Struktural"
		switch eselonTier {
		case 3:
			tierTag = "Eselon III"
		case 4:
			tierTag = "Eselon IV"
		}
		label := fmt.Sprintf("Bawahan & Sesi Saya (%s)", tierTag)
		if subUnit != "" {
			label = fmt.Sprintf("Sub-Unit: %s (%s)", subUnit, tierTag)
		}

		return sessiondomain.SessionAccessScope{
			Level:            sessiondomain.AccessScopeSubUnit,
			Label:            label,
			EselonLevel:      eselonTier,
			SatuanKerja:      satker,
			UnitKerja:        unit,
			SubUnitKerja:     subUnit,
			SubUnitKerjaKode: subKode,
		}
	}

	return sessiondomain.SessionAccessScope{
		Level: sessiondomain.AccessScopeMine,
		Label: "Sesi Terkait Saya",
	}
}

func sessionMatchesAccessScope(session *sessiondomain.Session, scope sessiondomain.SessionAccessScope) bool {
	if session == nil {
		return false
	}
	switch scope.Level {
	case sessiondomain.AccessScopeAll:
		return true
	case sessiondomain.AccessScopeSatuanKerja:
		satker := strings.TrimSpace(scope.SatuanKerja)
		if satker == "" {
			return false
		}
		if session.Client != nil && strings.EqualFold(strings.TrimSpace(session.Client.SatuanKerja), satker) {
			return true
		}
		for _, p := range session.PesertaList {
			if strings.EqualFold(strings.TrimSpace(p.SatuanKerja), satker) {
				return true
			}
		}
	case sessiondomain.AccessScopeUnitKerja:
		unit := strings.TrimSpace(scope.UnitKerja)
		if unit == "" {
			return false
		}
		if session.Client != nil && strings.EqualFold(strings.TrimSpace(session.Client.UnitKerja), unit) {
			return true
		}
		for _, p := range session.PesertaList {
			if strings.EqualFold(strings.TrimSpace(p.UnitKerja), unit) {
				return true
			}
		}
	case sessiondomain.AccessScopeSubUnit:
		unit := strings.TrimSpace(scope.UnitKerja)
		subUnit := strings.TrimSpace(scope.SubUnitKerja)
		if session.Client != nil {
			clientUnit := strings.TrimSpace(session.Client.UnitKerja)
			clientSub := strings.TrimSpace(session.Client.SubUnitKerja)
			if subUnit != "" && strings.EqualFold(clientSub, subUnit) && (unit == "" || strings.EqualFold(clientUnit, unit)) {
				return true
			}
			cleanKode := strings.TrimSpace(scope.SubUnitKerjaKode)
			if len(cleanKode) >= 9 {
				prefix := cleanKode
				for len(prefix) > 6 && strings.HasSuffix(prefix, "000") {
					prefix = strings.TrimSuffix(prefix, "000")
				}
				if len(prefix) >= 9 && strings.HasPrefix(strings.TrimSpace(session.Client.SubUnitKerjaKode), prefix) {
					return true
				}
			}
		}
	}
	return false
}

func (u *sessionUsecase) GetSession(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) (*sessiondomain.Session, error) {
	session, err := u.sessionRepo.FindByID(ctx, sessionID)
	if err != nil {
		return nil, err
	}

	if role.IsSuperAdmin() {
		u.normalizeSessionJPForRead(ctx, session)
		return session, nil
	}

	currentUser, _ := u.userRepo.FindByID(ctx, currentUserID)
	scope := ResolveSessionAccessScope(currentUser, role, "")
	if scope.Level == sessiondomain.AccessScopeAll || sessionMatchesAccessScope(session, scope) {
		u.normalizeSessionJPForRead(ctx, session)
		return session, nil
	}

	userNIP := ""
	if currentUser != nil {
		userNIP = strings.TrimSpace(currentUser.NIP)
	}

	isAtasan := (userNIP != "" && session.AtasanNIP != "" && strings.EqualFold(strings.TrimSpace(session.AtasanNIP), userNIP)) ||
		(userNIP != "" && session.Client != nil && strings.EqualFold(strings.TrimSpace(session.Client.AtasanLangsungNIP), userNIP))

	isPeserta := false
	for _, p := range session.PesertaList {
		if (p.UserID != nil && *p.UserID == currentUserID) || (userNIP != "" && strings.EqualFold(strings.TrimSpace(p.NIP), userNIP)) {
			isPeserta = true
			break
		}
	}

	if session.ClientID != currentUserID && session.PractitionerID != currentUserID && !isAtasan && !isPeserta {
		return nil, sharederrors.ErrForbidden
	}

	u.normalizeSessionJPForRead(ctx, session)
	return session, nil
}

// normalizeSessionJPForRead memastikan nilai JP per catatan, per peserta, dan per sesi yang ditampilkan
// selalu konsisten dengan regulasi resmi:
// - 1 pertemuan = 2 JP, maksimal 2 pertemuan/sesi (4 JP/sesi)
// - Maksimal 4 JP per orang per bulan lintas seluruh sesi (sesi lebih awal / sudah disetujui diprioritaskan).
func (u *sessionUsecase) normalizeSessionJPForRead(ctx context.Context, session *sessiondomain.Session) {
	if session == nil || len(session.PertemuanList) == 0 {
		return
	}
	if session.Status == sessiondomain.StatusCancelled || session.Status == sessiondomain.StatusDeclined {
		return
	}

	beforeCreatedAt := session.CreatedAt

	// Cache kuota bulanan yang sudah terpakai di sesi lain per (nip, yearMonth)
	committedCache := make(map[string]int)
	getPriorMonthlyJP := func(nip string, ym string) int {
		cleanNIP := strings.ToLower(strings.TrimSpace(nip))
		if cleanNIP == "" || ym == "" {
			return 0
		}
		key := cleanNIP + "|" + ym
		if val, ok := committedCache[key]; ok {
			return val
		}
		var prior int
		if session.Status == sessiondomain.StatusCompleted {
			if v, err := u.sessionRepo.SumApprovedMonthlyJPByNIP(ctx, cleanNIP, ym, session.ID); err == nil {
				prior = v
			}
		} else {
			if v, err := u.sessionRepo.SumCommittedMonthlyJPByNIP(ctx, cleanNIP, ym, session.ID, beforeCreatedAt); err == nil {
				prior = v
			}
		}
		committedCache[key] = prior
		return prior
	}

	// Track JP per peserta di sesi ini & per bulan
	pesertaSessionJP := make(map[string]int)
	pesertaMonthJP := make(map[string]int)
	maxPesertaJP := 0

	for i := range session.PertemuanList {
		p := &session.PertemuanList[i]
		ym := extractYearMonth(p.ScheduledDate)
		for j := range p.CatatanList {
			c := &p.CatatanList[j]
			cleanNIP := strings.ToLower(strings.TrimSpace(c.NIP))
			if cleanNIP == "" {
				continue
			}
			priorInMonth := getPriorMonthlyJP(cleanNIP, ym)
			mKey := cleanNIP + "|" + ym
			usedInMonth := priorInMonth + pesertaMonthJP[mKey]
			usedInSession := pesertaSessionJP[cleanNIP]

			remainingMonth := sessiondomain.MaxMonthlyJPPerPerson - usedInMonth
			remainingSession := sessiondomain.MaxSessionJP - usedInSession

			if remainingMonth >= sessiondomain.JPPerMeeting && remainingSession >= sessiondomain.JPPerMeeting {
				c.JPCollected = sessiondomain.JPPerMeeting
				pesertaMonthJP[mKey] += sessiondomain.JPPerMeeting
				pesertaSessionJP[cleanNIP] += sessiondomain.JPPerMeeting
			} else {
				c.JPCollected = 0
			}
			if pesertaSessionJP[cleanNIP] > maxPesertaJP {
				maxPesertaJP = pesertaSessionJP[cleanNIP]
			}
		}
	}

	for i := range session.PesertaList {
		cleanNIP := strings.ToLower(strings.TrimSpace(session.PesertaList[i].NIP))
		if cleanNIP != "" {
			session.PesertaList[i].CurrentJP = pesertaSessionJP[cleanNIP]
		}
		session.PesertaList[i].TargetJP = sessiondomain.MaxSessionJP
	}

	// Hitung juga perolehan JP untuk Coach / Mentor / Consultant pada sesi ini
	// (1 pertemuan selesai = 2 JP, maks. 4 JP/sesi & maks. 4 JP/orang/bulan lintas seluruh sesi sebagai Peserta maupun Pendamping)
	practNIP := ""
	if session.Practitioner != nil {
		practNIP = strings.ToLower(strings.TrimSpace(session.Practitioner.NIP))
	}
	practSessionJP := 0
	practMonthJP := make(map[string]int)
	for i := range session.PertemuanList {
		p := &session.PertemuanList[i]
		isMeetingDone := strings.EqualFold(p.Status, "completed") || strings.EqualFold(p.Status, "lengkap") || len(p.CatatanList) > 0
		if !isMeetingDone {
			continue
		}
		ym := extractYearMonth(p.ScheduledDate)
		priorInMonth := 0
		if practNIP != "" {
			priorInMonth = getPriorMonthlyJP(practNIP, ym)
		}
		usedInMonth := priorInMonth + practMonthJP[ym]
		remainingMonth := sessiondomain.MaxMonthlyJPPerPerson - usedInMonth
		remainingSession := sessiondomain.MaxSessionJP - practSessionJP
		if remainingMonth >= sessiondomain.JPPerMeeting && remainingSession >= sessiondomain.JPPerMeeting {
			practMonthJP[ym] += sessiondomain.JPPerMeeting
			practSessionJP += sessiondomain.JPPerMeeting
		}
	}
	session.PractitionerCurrentJP = practSessionJP

	session.CurrentJP = maxPesertaJP
	session.TargetJP = sessiondomain.MaxSessionJP
}

func (u *sessionUsecase) ListUserSessions(ctx context.Context, currentUserID uuid.UUID, role userdomain.Role) ([]sessiondomain.Session, error) {
	if role.IsSuperAdmin() {
		return u.sessionRepo.FindAll(ctx)
	}

	currentUser, err := u.userRepo.FindByID(ctx, currentUserID)
	userNIP := ""
	if err == nil && currentUser != nil {
		userNIP = strings.TrimSpace(currentUser.NIP)
	}

	scope := ResolveSessionAccessScope(currentUser, role, "")
	if scope.Level == sessiondomain.AccessScopeAll {
		return u.sessionRepo.FindAll(ctx)
	}
	if scope.Level == sessiondomain.AccessScopeMine {
		return u.sessionRepo.FindByInvolvement(ctx, currentUserID, userNIP)
	}

	items, _, err := u.sessionRepo.FindPaginated(ctx, false, currentUserID, userNIP, sessiondomain.SessionListFilter{
		Page:        1,
		Limit:       100,
		AccessScope: &scope,
	})
	return items, err
}

func (u *sessionUsecase) ListUserSessionsPaginated(ctx context.Context, currentUserID uuid.UUID, role userdomain.Role, filter sessiondomain.SessionListFilter) (*sessiondomain.PaginatedSessionsResult, error) {
	if filter.Page < 1 {
		filter.Page = 1
	}
	if filter.Limit < 1 {
		filter.Limit = 10
	}
	if filter.Limit > 100 {
		filter.Limit = 100
	}

	onlyMine := strings.EqualFold(strings.TrimSpace(filter.Scope), sessiondomain.AccessScopeMine)
	var currentUser *userdomain.User
	userNIP := ""
	if !role.IsSuperAdmin() || onlyMine {
		if uObj, err := u.userRepo.FindByID(ctx, currentUserID); err == nil && uObj != nil {
			currentUser = uObj
			userNIP = strings.TrimSpace(uObj.NIP)
		}
	}

	accessScope := ResolveSessionAccessScope(currentUser, role, filter.Scope)
	filter.AccessScope = &accessScope
	isAll := accessScope.Level == sessiondomain.AccessScopeAll

	items, total, err := u.sessionRepo.FindPaginated(ctx, isAll, currentUserID, userNIP, filter)
	if err != nil {
		return nil, err
	}

	totalPages := int((total + int64(filter.Limit) - 1) / int64(filter.Limit))
	if totalPages < 1 {
		totalPages = 1
	}

	return &sessiondomain.PaginatedSessionsResult{
		Items:       items,
		Total:       total,
		Page:        filter.Page,
		Limit:       filter.Limit,
		TotalPages:  totalPages,
		AccessScope: &accessScope,
	}, nil
}

func (u *sessionUsecase) UpdateSession(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input sessiondomain.UpdateSessionInput) (*sessiondomain.Session, error) {
	if !role.IsAdmin() {
		return nil, fmt.Errorf("%w: hanya Admin yang memiliki akses untuk mengedit data sesi", sharederrors.ErrForbidden)
	}

	session, err := u.sessionRepo.FindByID(ctx, sessionID)
	if err != nil {
		return nil, err
	}

	if session.Status != sessiondomain.StatusDeclined && session.Status != sessiondomain.StatusCancelled {
		return nil, fmt.Errorf("%w: sesi hanya dapat diubah oleh Admin ketika berstatus ditolak oleh %s atau dibatalkan", sharederrors.ErrBadRequest, practitionerRoleLabel(session.Type))
	}

	changedFields := []string{}
	if input.Title != nil && strings.TrimSpace(*input.Title) != "" {
		session.Title = strings.TrimSpace(*input.Title)
		changedFields = append(changedFields, "judul")
	}
	if input.Topic != nil {
		session.Topic = strings.TrimSpace(*input.Topic)
		changedFields = append(changedFields, "topik")
	}
	if input.Objective != nil {
		session.Objective = strings.TrimSpace(*input.Objective)
		changedFields = append(changedFields, "tujuan")
	}
	if input.Type != nil && *input.Type != "" {
		session.Type = *input.Type
		changedFields = append(changedFields, "jenis_kegiatan")
	}
	if input.SessionFormat != nil && strings.TrimSpace(*input.SessionFormat) != "" {
		session.SessionFormat = strings.TrimSpace(*input.SessionFormat)
		changedFields = append(changedFields, "format_sesi")
	}
	if input.TargetJP != nil && *input.TargetJP > 0 {
		session.TargetJP = *input.TargetJP
		changedFields = append(changedFields, "target_jp")
	}
	if input.Notes != nil {
		session.Notes = strings.TrimSpace(*input.Notes)
		changedFields = append(changedFields, "catatan")
	}
	if input.AtasanNIP != nil {
		session.AtasanNIP = strings.TrimSpace(*input.AtasanNIP)
		changedFields = append(changedFields, "atasan_nip")
	}
	if input.AtasanNama != nil {
		session.AtasanNama = strings.TrimSpace(*input.AtasanNama)
		changedFields = append(changedFields, "atasan_nama")
	}
	if input.AtasanJabatan != nil {
		session.AtasanJabatan = strings.TrimSpace(*input.AtasanJabatan)
		changedFields = append(changedFields, "atasan_jabatan")
	}

	// Update Practitioner (Coach / Mentor / Consultant) jika disertakan
	var resolvedPractitioner *userdomain.User
	if input.PractitionerNIP != nil && strings.TrimSpace(*input.PractitionerNIP) != "" {
		if found, errFind := u.userRepo.FindByNIP(ctx, strings.TrimSpace(*input.PractitionerNIP)); errFind == nil && found != nil {
			resolvedPractitioner = found
		}
	}
	if resolvedPractitioner == nil && input.PractitionerID != nil && *input.PractitionerID != uuid.Nil {
		if found, errFind := u.userRepo.FindByID(ctx, *input.PractitionerID); errFind == nil && found != nil {
			resolvedPractitioner = found
		}
	}
	if resolvedPractitioner != nil {
		practNIP := strings.TrimSpace(resolvedPractitioner.NIP)
		// Pastikan pendamping tidak merangkap sebagai peserta
		if practNIP != "" {
			if input.ClientNIP != nil && strings.EqualFold(strings.TrimSpace(*input.ClientNIP), practNIP) {
				return nil, fmt.Errorf("%w: peserta dan Coach / Mentor / Consultant tidak boleh orang yang sama", sharederrors.ErrBadRequest)
			}
			for _, p := range input.Peserta {
				if strings.EqualFold(strings.TrimSpace(p.NIP), practNIP) {
					return nil, fmt.Errorf("%w: peserta (%s) tidak boleh merangkap sebagai Coach / Mentor / Consultant pada sesi yang sama", sharederrors.ErrBadRequest, p.Nama)
				}
			}
		}
		if session.PractitionerID != resolvedPractitioner.ID {
			session.PractitionerID = resolvedPractitioner.ID
			session.Practitioner = resolvedPractitioner
			changedFields = append(changedFields, "pendamping")
		}
	}

	// Update Client (Pegawai utama) jika client_nip disertakan
	if input.ClientNIP != nil && strings.TrimSpace(*input.ClientNIP) != "" {
		cleanClientNIP := strings.TrimSpace(*input.ClientNIP)
		if targetClient, errClient := u.userRepo.FindByNIP(ctx, cleanClientNIP); errClient == nil && targetClient != nil {
			if session.ClientID != targetClient.ID {
				session.ClientID = targetClient.ID
				session.Client = targetClient
				changedFields = append(changedFields, "pegawai")
			}
		}
	}

	// Ajukan kembali sesi yang sebelumnya ditolak ke status menunggu verifikasi Pendamping
	pRole := practitionerRoleLabel(session.Type)
	pracDisplayName := pRole
	if session.Practitioner != nil && strings.TrimSpace(session.Practitioner.FullName) != "" {
		pracDisplayName = strings.TrimSpace(session.Practitioner.FullName)
	}
	session.Status = sessiondomain.StatusAwaitingPractitioner
	session.PractitionerDecision = ""
	session.PractitionerNote = ""
	session.PractitionerDecidedBy = ""
	session.PractitionerDecidedAt = nil
	session.AlertType = "amber"
	session.AlertAuthor = fmt.Sprintf("Verifikasi %s", pRole)
	session.AlertText = fmt.Sprintf("Data sesi telah diperbarui oleh Admin dan diajukan kembali ke %s (%s) untuk verifikasi kesediaan.", pRole, pracDisplayName)
	changedFields = append(changedFields, "pengajuan_ulang")

	if err := u.sessionRepo.Update(ctx, session); err != nil {
		return nil, err
	}

	// Sinkronkan daftar peserta sesi jika disertakan (pertahankan peserta lama beserta JP/moderatornya)
	if len(input.Peserta) > 0 {
		existingByNIP := make(map[string]sessiondomain.SessionPeserta)
		for _, ep := range session.PesertaList {
			key := strings.ToLower(strings.TrimSpace(ep.NIP))
			if key != "" {
				existingByNIP[key] = ep
			}
		}

		desiredByNIP := make(map[string]sessiondomain.PesertaInput)
		desiredOrder := make([]string, 0, len(input.Peserta))
		for _, dp := range input.Peserta {
			key := strings.ToLower(strings.TrimSpace(dp.NIP))
			if key == "" {
				continue
			}
			if _, dup := desiredByNIP[key]; !dup {
				desiredByNIP[key] = dp
				desiredOrder = append(desiredOrder, key)
			}
		}

		pesertaChanged := false
		for key, ep := range existingByNIP {
			if _, stillPresent := desiredByNIP[key]; !stillPresent {
				if errDel := u.sessionRepo.DeletePeserta(ctx, sessionID, ep.ID); errDel == nil {
					pesertaChanged = true
				}
			}
		}

		for idx, key := range desiredOrder {
			if _, alreadyExists := existingByNIP[key]; alreadyExists {
				continue
			}
			dp := desiredByNIP[key]
			var userIDPtr *uuid.UUID
			if uFound, errU := u.userRepo.FindByNIP(ctx, strings.TrimSpace(dp.NIP)); errU == nil && uFound != nil {
				uidCopy := uFound.ID
				userIDPtr = &uidCopy
			}
			roleInSession := strings.TrimSpace(dp.RoleInSession)
			if roleInSession == "" {
				if idx == 0 {
					roleInSession = "utama"
				} else {
					roleInSession = "anggota"
				}
			}
			targetJP := session.TargetJP
			if targetJP <= 0 {
				targetJP = sessiondomain.MaxMonthlyJPPerPerson
			}
			newPeserta := &sessiondomain.SessionPeserta{
				ID:            uuid.New(),
				SessionID:     sessionID,
				UserID:        userIDPtr,
				NIP:           strings.TrimSpace(dp.NIP),
				Nama:          strings.TrimSpace(dp.Nama),
				Email:         strings.TrimSpace(dp.Email),
				Jabatan:       strings.TrimSpace(dp.Jabatan),
				UnitKerja:     strings.TrimSpace(dp.UnitKerja),
				SatuanKerja:   strings.TrimSpace(dp.SatuanKerja),
				RoleInSession: roleInSession,
				TargetJP:      targetJP,
				Status:        "active",
			}
			if errAdd := u.sessionRepo.AddPeserta(ctx, newPeserta); errAdd == nil {
				pesertaChanged = true
			}
		}

		if pesertaChanged {
			changedFields = append(changedFields, "peserta")
		}
	}

	u.recordActivity(
		ctx,
		session,
		nil,
		currentUserID,
		role,
		"",
		sessiondomain.ActivityCatPembuatanSesi,
		"session_updated",
		"Data Sesi Diperbarui oleh Admin",
		fmt.Sprintf("Admin memperbarui data sesi \"%s\" (bagian diubah: %s).", session.Title, strings.Join(changedFields, ", ")),
		"session",
		session.ID.String(),
		session.Title,
		map[string]interface{}{
			"changed_fields": changedFields,
			"target_jp":      session.TargetJP,
			"type":           session.Type,
			"session_format": session.SessionFormat,
		},
	)

	return u.sessionRepo.FindByID(ctx, sessionID)
}

func (u *sessionUsecase) UpdateStatus(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input sessiondomain.UpdateSessionStatusInput) error {
	session, err := u.sessionRepo.FindByID(ctx, sessionID)
	if err != nil {
		return err
	}

	prevStatus := session.Status
	pRoleLabel := practitionerRoleLabel(session.Type)
	var actorUser *userdomain.User
	actorRoleOverride := ""

	// Validasi transisi status pada alur verifikasi awal Coach / Mentor / Consultant
	if prevStatus == sessiondomain.StatusDeclined && input.Status != sessiondomain.StatusCancelled {
		return fmt.Errorf("%w: sesi ini telah ditolak oleh %s dan tidak dapat dilanjutkan", sharederrors.ErrBadRequest, pRoleLabel)
	}
	if prevStatus == sessiondomain.StatusAwaitingPractitioner {
		if input.Status == sessiondomain.StatusAwaitingParticipantResult || input.Status == sessiondomain.StatusPending || input.Status == sessiondomain.StatusCompleted || input.Status == sessiondomain.StatusRejected {
			return fmt.Errorf("%w: sesi masih menunggu verifikasi kesediaan %s dan belum berlangsung", sharederrors.ErrBadRequest, pRoleLabel)
		}
	}

	isPractitionerDecision := prevStatus == sessiondomain.StatusAwaitingPractitioner &&
		(input.Status == sessiondomain.StatusConfirmed || input.Status == sessiondomain.StatusDeclined)

	if !role.IsAdmin() {
		currentUser, _ := u.userRepo.FindByID(ctx, currentUserID)
		actorUser = currentUser
		userNIP := ""
		userEmail := ""
		if currentUser != nil {
			userNIP = strings.TrimSpace(currentUser.NIP)
			userEmail = strings.TrimSpace(currentUser.Email)
		}

		sessionAtasanNIP := strings.TrimSpace(session.AtasanNIP)
		clientAtasanNIP := ""
		if session.Client != nil {
			clientAtasanNIP = strings.TrimSpace(session.Client.AtasanLangsungNIP)
		}

		isPractitioner := isUserSessionPractitioner(session, currentUserID, userNIP)
		isModerator := isUserSessionModerator(session, currentUserID, userNIP, userEmail)

		isAtasan := (userNIP != "" && sessionAtasanNIP != "" && sessionAtasanNIP == userNIP) ||
			(userNIP != "" && clientAtasanNIP != "" && clientAtasanNIP == userNIP)

		switch input.Status {
		case sessiondomain.StatusDeclined:
			// Hanya Coach / Mentor / Consultant sesi ini (atau Admin) yang dapat menolak pengajuan sesi awal
			if !isPractitioner {
				return fmt.Errorf("%w: hanya %s pada sesi ini atau Admin yang dapat menolak pengajuan sesi", sharederrors.ErrForbidden, pRoleLabel)
			}
			actorRoleOverride = pRoleLabel
		case sessiondomain.StatusAwaitingParticipantResult, sessiondomain.StatusPending:
			// Coach / Mentor / Consultant, Moderator sesi ini, atau Admin yang dapat menandai sesi selesai
			if !isPractitioner && !isModerator {
				return fmt.Errorf("%w: hanya Coach / Mentor / Consultant, Moderator sesi ini, atau Admin yang dapat menandai sesi selesai", sharederrors.ErrForbidden)
			}
			if isPractitioner {
				actorRoleOverride = pRoleLabel
			} else if isModerator {
				actorRoleOverride = "Moderator Sesi"
			}
		case sessiondomain.StatusCompleted, sessiondomain.StatusRejected:
			// Verifikator (Atasan Langsung) atau Admin dapat menyetujui lebih awal maupun setelah ditandai selesai, atau mengembalikan untuk revisi
			if !isAtasan {
				return fmt.Errorf("%w: hanya Verifikator (Atasan Langsung) atau Admin yang dapat menyetujui atau mengembalikan sesi", sharederrors.ErrForbidden)
			}
			actorRoleOverride = "Verifikator (Atasan Langsung)"
		case sessiondomain.StatusCancelled:
			// Batal Sesi hanya bisa dilakukan oleh Coach / Mentor / Consultant, Verifikator, atau Admin
			if !isPractitioner && !isAtasan {
				return fmt.Errorf("%w: batal sesi hanya dapat dilakukan oleh Coach / Mentor / Consultant atau Verifikator", sharederrors.ErrForbidden)
			}
			if isPractitioner {
				actorRoleOverride = pRoleLabel
			} else {
				actorRoleOverride = "Verifikator (Atasan Langsung)"
			}
		case sessiondomain.StatusConfirmed:
			if prevStatus == sessiondomain.StatusAwaitingPractitioner {
				if !isPractitioner {
					return fmt.Errorf("%w: hanya %s pada sesi ini atau Admin yang dapat menerima dan memulai sesi", sharederrors.ErrForbidden, pRoleLabel)
				}
				actorRoleOverride = pRoleLabel
			} else if !isPractitioner && !isAtasan {
				return sharederrors.ErrForbidden
			}
		default:
			if !isPractitioner && !isAtasan {
				return sharederrors.ErrForbidden
			}
		}
	}

	if isPractitionerDecision {
		if actorUser == nil && currentUserID != uuid.Nil {
			actorUser, _ = u.userRepo.FindByID(ctx, currentUserID)
		}
		cleanNote := strings.TrimSpace(input.Notes)
		if cleanNote == "" {
			if input.Status == sessiondomain.StatusConfirmed {
				return fmt.Errorf("%w: catatan penerimaan wajib diisi oleh %s", sharederrors.ErrBadRequest, pRoleLabel)
			}
			return fmt.Errorf("%w: catatan alasan penolakan wajib diisi oleh %s", sharederrors.ErrBadRequest, pRoleLabel)
		}

		deciderName := ""
		if actorUser != nil {
			deciderName = strings.TrimSpace(actorUser.FullName)
		}
		if deciderName == "" && session.Practitioner != nil {
			deciderName = strings.TrimSpace(session.Practitioner.FullName)
		}
		if deciderName == "" {
			deciderName = pRoleLabel
		}

		now := time.Now().UTC()
		session.Status = input.Status
		session.PractitionerNote = cleanNote
		session.PractitionerDecidedAt = &now
		session.PractitionerDecidedBy = deciderName
		if input.Status == sessiondomain.StatusConfirmed {
			session.PractitionerDecision = "accepted"
			session.AlertType = ""
			session.AlertText = ""
			session.AlertAuthor = ""
		} else {
			session.PractitionerDecision = "declined"
			session.AlertType = "red"
			session.AlertText = cleanNote
			session.AlertAuthor = deciderName
		}

		if err := u.sessionRepo.Update(ctx, session); err != nil {
			return err
		}
	} else {
		if err := u.sessionRepo.UpdateStatus(ctx, sessionID, input.Status, input.Notes); err != nil {
			return err
		}
	}

	// Record activity log for status transition
	actCat := sessiondomain.ActivityCatPelaksanaan
	actAction := "session_status_changed"
	actTitle := fmt.Sprintf("Status Sesi Diubah (%s → %s)", prevStatus, input.Status)
	actDesc := input.Notes
	switch input.Status {
	case sessiondomain.StatusConfirmed:
		if isPractitionerDecision {
			actCat = sessiondomain.ActivityCatVerifikasi
			actAction = "session_accepted_by_practitioner"
			actTitle = fmt.Sprintf("Sesi Diterima %s & Mulai Berlangsung", pRoleLabel)
			actDesc = fmt.Sprintf("%s (%s) menerima pengajuan sesi dengan catatan: \"%s\". Sesi kini berstatus Berlangsung dan jadwal pertemuan dapat segera dibuat.", pRoleLabel, session.PractitionerDecidedBy, session.PractitionerNote)
		}
	case sessiondomain.StatusDeclined:
		actCat = sessiondomain.ActivityCatVerifikasi
		actAction = "session_declined_by_practitioner"
		actTitle = fmt.Sprintf("Pengajuan Sesi Ditolak oleh %s", pRoleLabel)
		actDesc = fmt.Sprintf("%s (%s) menolak pengajuan sesi dengan catatan: \"%s\". Sesi tidak dilanjutkan.", pRoleLabel, session.PractitionerDecidedBy, session.PractitionerNote)
	case sessiondomain.StatusAwaitingParticipantResult:
		actCat = sessiondomain.ActivityCatPelaksanaan
		actAction = "session_awaiting_participant_result"
		actTitle = fmt.Sprintf("Sesi %s Selesai — Menunggu Hasil %s Peserta", sessionTypeLabel(session.Type), sessionTypeLabel(session.Type))
		if actDesc == "" {
			actDesc = fmt.Sprintf("Sesi ditandai selesai oleh %s. Peserta diharuskan mengisi Hasil %s terlebih dahulu sebelum diteruskan ke Verifikator untuk persetujuan dan penerbitan sertifikat.", pRoleLabel, sessionTypeLabel(session.Type))
		}
	case sessiondomain.StatusPending:
		actCat = sessiondomain.ActivityCatPelaksanaan
		actAction = "session_submitted_for_approval"
		actTitle = "Sesi Ditandai Selesai & Diajukan ke Verifikator"
		if actDesc == "" {
			actDesc = "Sesi ditandai selesai dilaksanakan dan diteruskan ke Verifikator untuk persetujuan dan penerbitan sertifikat."
		}
	case sessiondomain.StatusCompleted:
		u.generateUniqueSessionCertificates(ctx, session)
		actCat = sessiondomain.ActivityCatVerifikasi
		if prevStatus != sessiondomain.StatusPending {
			actAction = "session_approved_early"
			actTitle = "Sesi Disetujui Lebih Awal oleh Verifikator & Sertifikat Terbit"
			if actDesc == "" {
				actDesc = "Verifikator menyetujui sesi lebih awal sebelum ditandai selesai. Sertifikat resmi telah diterbitkan."
			}
		} else {
			actAction = "session_approved"
			actTitle = "Sesi Disetujui Verifikator & Sertifikat Diterbitkan"
			if actDesc == "" {
				actDesc = "Verifikator menyetujui seluruh rangkaian sesi. Sertifikat resmi kini tersedia untuk diunduh."
			}
		}
	case sessiondomain.StatusRejected:
		actCat = sessiondomain.ActivityCatVerifikasi
		actAction = "session_rejected_revision"
		actTitle = "Sesi Dikembalikan Verifikator untuk Perbaikan"
		if actDesc == "" {
			actDesc = "Verifikator mengembalikan sesi untuk perbaikan atau kelengkapan laporan pertemuan."
		}
	case sessiondomain.StatusCancelled:
		actCat = sessiondomain.ActivityCatPelaksanaan
		actAction = "session_cancelled"
		actTitle = "Sesi Dibatalkan"
		if actDesc == "" {
			actDesc = "Sesi dibatalkan karena tidak sesuai ketentuan atau kesepakatan pelaksanaan."
		}
	}

	actMetadata := map[string]interface{}{
		"status_from": prevStatus,
		"status_to":   input.Status,
		"notes":       strings.TrimSpace(input.Notes),
	}
	if isPractitionerDecision {
		actMetadata["decision"] = session.PractitionerDecision
		actMetadata["practitioner_note"] = session.PractitionerNote
		actMetadata["practitioner_role"] = pRoleLabel
		actMetadata["decided_by"] = session.PractitionerDecidedBy
	}

	u.recordActivity(
		ctx,
		session,
		actorUser,
		currentUserID,
		role,
		actorRoleOverride,
		actCat,
		actAction,
		actTitle,
		actDesc,
		"session",
		session.ID.String(),
		session.Title,
		actMetadata,
	)

	if u.eventPublisher != nil {
		evt := map[string]interface{}{
			"event_id":   uuid.New(),
			"session_id": sessionID,
			"status":     input.Status,
			"updated_by": currentUserID,
			"timestamp":  time.Now().UTC(),
		}
		_ = u.eventPublisher.PublishEvent(ctx, "session.status_updated", evt)
	}

	return nil
}

// SubmitHasilCoaching saves the participant's final Coaching/Mentoring/Counseling result upon session completion
// and forwards the session to Verifikator (status -> pending) for verification & certificate issuance.
func (u *sessionUsecase) SubmitHasilCoaching(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input sessiondomain.SubmitHasilCoachingInput) (*sessiondomain.Session, error) {
	session, err := u.sessionRepo.FindByID(ctx, sessionID)
	if err != nil {
		return nil, err
	}

	if session.Status == sessiondomain.StatusAwaitingPractitioner {
		return nil, fmt.Errorf("%w: sesi masih menunggu verifikasi kesediaan %s", sharederrors.ErrBadRequest, practitionerRoleLabel(session.Type))
	}
	if session.Status == sessiondomain.StatusDeclined {
		return nil, fmt.Errorf("%w: sesi ini ditolak oleh %s", sharederrors.ErrBadRequest, practitionerRoleLabel(session.Type))
	}
	if session.Status == sessiondomain.StatusCompleted || session.Status == sessiondomain.StatusCancelled {
		return nil, sharederrors.ErrSessionAlreadyCompleted
	}

	cleanHasil := strings.TrimSpace(input.HasilCoaching)
	if len(cleanHasil) < 10 {
		return nil, fmt.Errorf("%w: ringkasan hasil sesi minimal 10 karakter", sharederrors.ErrBadRequest)
	}
	cleanTindakLanjut := strings.TrimSpace(input.HasilTindakLanjut)
	cleanDampak := strings.TrimSpace(input.HasilDampakKinerja)

	actorUser, _ := u.userRepo.FindByID(ctx, currentUserID)
	authNIP := ""
	authEmail := ""
	actorName := ""
	if actorUser != nil {
		authNIP = strings.TrimSpace(actorUser.NIP)
		authEmail = strings.TrimSpace(actorUser.Email)
		actorName = strings.TrimSpace(actorUser.FullName)
	}

	isPractitioner := (session.PractitionerID != uuid.Nil && session.PractitionerID == currentUserID) ||
		(session.Practitioner != nil && authNIP != "" && strings.EqualFold(strings.TrimSpace(session.Practitioner.NIP), authNIP))

	if !role.IsAdmin() && !isPractitioner {
		if !isUserSessionParticipant(session, currentUserID, authNIP, authEmail) {
			return nil, fmt.Errorf("%w: hanya peserta terdaftar atau %s pada sesi ini yang dapat mengisi hasil sesi", sharederrors.ErrForbidden, practitionerRoleLabel(session.Type))
		}
	}

	targetNIP := authNIP
	targetName := actorName
	for _, p := range session.PesertaList {
		if (p.UserID != nil && *p.UserID == currentUserID) ||
			(authNIP != "" && strings.EqualFold(strings.TrimSpace(p.NIP), authNIP)) ||
			(authEmail != "" && strings.EqualFold(strings.TrimSpace(p.Email), authEmail)) {
			if strings.TrimSpace(p.NIP) != "" {
				targetNIP = strings.TrimSpace(p.NIP)
			}
			if strings.TrimSpace(p.Nama) != "" {
				targetName = strings.TrimSpace(p.Nama)
			}
			break
		}
	}
	if targetNIP == "" && session.Client != nil {
		targetNIP = strings.TrimSpace(session.Client.NIP)
	}
	if targetName == "" && session.Client != nil {
		targetName = strings.TrimSpace(session.Client.FullName)
	}

	now := time.Now().UTC()
	if targetNIP != "" {
		if err := u.sessionRepo.SavePesertaHasilCoaching(ctx, sessionID, targetNIP, cleanHasil, cleanTindakLanjut, cleanDampak, now); err != nil {
			slog.Warn("Failed to save per-peserta hasil coaching", "error", err, "session_id", sessionID, "nip", targetNIP)
		}
	}

	prevStatus := session.Status
	session.HasilCoaching = cleanHasil
	session.HasilTindakLanjut = cleanTindakLanjut
	session.HasilDampakKinerja = cleanDampak
	session.HasilSubmittedAt = &now
	session.HasilSubmittedBy = targetName
	session.HasilSubmittedNIP = targetNIP

	// Jika sesi menunggu hasil peserta atau sedang revisi, otomatis teruskan ke Verifikator (status -> pending)
	forwardedToVerifikator := false
	if session.Status == sessiondomain.StatusAwaitingParticipantResult || session.Status == sessiondomain.StatusRejected {
		session.Status = sessiondomain.StatusPending
		forwardedToVerifikator = true
	}

	if err := u.sessionRepo.Update(ctx, session); err != nil {
		return nil, err
	}

	typeLabel := sessionTypeLabel(session.Type)
	verifName := strings.TrimSpace(session.AtasanNama)
	if verifName == "" {
		verifName = "Verifikator (Atasan Langsung)"
	}

	actTitle := fmt.Sprintf("Hasil %s Diisi oleh Peserta", typeLabel)
	actDesc := fmt.Sprintf("%s (NIP: %s) mengisi Hasil %s: \"%s\".", targetName, targetNIP, typeLabel, cleanHasil)
	if forwardedToVerifikator {
		actTitle = fmt.Sprintf("Hasil %s Diisi Peserta & Diajukan ke Verifikator", typeLabel)
		actDesc = fmt.Sprintf("%s (NIP: %s) telah mengisi Hasil %s. Sesi kini diteruskan kepada %s untuk diverifikasi dan diterbitkan sertifikat.", targetName, targetNIP, typeLabel, verifName)
	}

	u.recordActivity(
		ctx,
		session,
		actorUser,
		currentUserID,
		role,
		"Peserta",
		sessiondomain.ActivityCatLaporanPeserta,
		"hasil_coaching_submitted",
		actTitle,
		actDesc,
		"session",
		session.ID.String(),
		session.Title,
		map[string]interface{}{
			"status_from":        prevStatus,
			"status_to":          session.Status,
			"hasil_coaching":     cleanHasil,
			"tindak_lanjut":      cleanTindakLanjut,
			"dampak_kinerja":     cleanDampak,
			"submitted_by":       targetName,
			"submitted_nip":      targetNIP,
			"forwarded_to_verif": forwardedToVerifikator,
		},
	)

	updated, err := u.sessionRepo.FindByID(ctx, sessionID)
	if err != nil {
		return session, nil
	}
	return updated, nil
}

// isUserSessionPractitioner checks whether currentUserID/userNIP is the designated Coach/Mentor/Consultant on this specific session.
func isUserSessionPractitioner(session *sessiondomain.Session, currentUserID uuid.UUID, userNIP string) bool {
	if session == nil {
		return false
	}
	if session.PractitionerID == currentUserID {
		return true
	}
	if userNIP != "" && session.Practitioner != nil {
		pNIP := strings.TrimSpace(session.Practitioner.NIP)
		if pNIP != "" && strings.EqualFold(pNIP, userNIP) {
			return true
		}
	}
	return false
}

// isUserSessionModerator checks whether currentUserID/userNIP is the designated moderator (IsModerator == true) on THIS specific session only.
func isUserSessionModerator(session *sessiondomain.Session, currentUserID uuid.UUID, userNIP string, userEmail string) bool {
	if session == nil {
		return false
	}
	for _, p := range session.PesertaList {
		if !p.IsModerator {
			continue
		}
		if p.UserID != nil && *p.UserID == currentUserID {
			return true
		}
		if userNIP != "" && strings.TrimSpace(p.NIP) != "" && strings.EqualFold(strings.TrimSpace(p.NIP), userNIP) {
			return true
		}
		if userEmail != "" && strings.TrimSpace(p.Email) != "" && strings.EqualFold(strings.TrimSpace(p.Email), userEmail) {
			return true
		}
	}
	return false
}

// isUserSessionParticipant checks whether currentUserID/userNIP/userEmail is a registered participant (or primary client) on THIS specific session.
func isUserSessionParticipant(session *sessiondomain.Session, currentUserID uuid.UUID, userNIP string, userEmail string) bool {
	if session == nil {
		return false
	}
	if session.ClientID != uuid.Nil && session.ClientID == currentUserID {
		return true
	}
	if userNIP != "" && session.Client != nil && strings.TrimSpace(session.Client.NIP) != "" && strings.EqualFold(strings.TrimSpace(session.Client.NIP), userNIP) {
		return true
	}
	for _, p := range session.PesertaList {
		if p.UserID != nil && *p.UserID == currentUserID {
			return true
		}
		if userNIP != "" && strings.TrimSpace(p.NIP) != "" && strings.EqualFold(strings.TrimSpace(p.NIP), userNIP) {
			return true
		}
		if userEmail != "" && strings.TrimSpace(p.Email) != "" && strings.EqualFold(strings.TrimSpace(p.Email), userEmail) {
			return true
		}
	}
	return false
}

func (u *sessionUsecase) AddMeeting(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input sessiondomain.AddMeetingInput) (*sessiondomain.Meeting, error) {
	session, err := u.sessionRepo.FindByID(ctx, sessionID)
	if err != nil {
		return nil, err
	}

	// Aturan: Peserta terdaftar pada sesi ini, Coach/Mentor/Consultant sesi ini, Moderator, atau Admin dapat menambahkan pertemuan.
	if !role.IsAdmin() && session.PractitionerID != currentUserID {
		userNIP := ""
		userEmail := ""
		if currentUser, err := u.userRepo.FindByID(ctx, currentUserID); err == nil && currentUser != nil {
			userNIP = strings.TrimSpace(currentUser.NIP)
			userEmail = strings.TrimSpace(currentUser.Email)
		}

		isPractitioner := isUserSessionPractitioner(session, currentUserID, userNIP)
		isParticipant := isUserSessionParticipant(session, currentUserID, userNIP, userEmail)
		isModerator := isUserSessionModerator(session, currentUserID, userNIP, userEmail)

		if !isPractitioner && !isParticipant && !isModerator {
			return nil, fmt.Errorf("%w: hanya Peserta terdaftar, Coach / Mentor / Consultant pada sesi ini, atau Admin yang dapat menambahkan pertemuan", sharederrors.ErrForbidden)
		}
	}

	// Aturan: Jika sudah disetujui selesai (completed) tidak bisa tambah pertemuan
	if session.Status == sessiondomain.StatusCompleted {
		return nil, sharederrors.ErrSessionAlreadyCompleted
	}

	// Aturan: Pertemuan baru dapat ditambahkan selama sesi berlangsung (confirmed) atau dikembalikan untuk perbaikan (rejected)
	if session.Status != sessiondomain.StatusConfirmed && session.Status != sessiondomain.StatusRejected {
		return nil, sharederrors.ErrSessionNotVerified
	}

	// Aturan Resmi: 1 pertemuan = 2 JP, maksimal 2 pertemuan (4 JP) per sesi DAN per bulan yang dihitung JP-nya.
	// Juga periksa kuota JP bulanan pegawai lintas seluruh sesi yang sudah disetujui Verifikator.
	// Penjadwalan pertemuan tambahan tetap diperbolehkan (tidak diblokir),
	// namun berisiko tidak dihitung JP-nya (JPCollected = 0) dan tetap dibatasi maks. 4 JP/sesi & 4 JP/orang/bulan saat sertifikat terbit.
	targetMonth := extractYearMonth(input.ScheduledDate)
	countInMonth := countSessionMeetingsInMonth(session, targetMonth, uuid.Nil)
	totalInSession := countSessionMeetingsTotal(session, uuid.Nil)
	jpQuotaExceeded := countInMonth >= sessiondomain.MaxMeetingsPerMonth || totalInSession >= sessiondomain.MaxMeetingsPerSession
	jpForMeeting := sessiondomain.JPPerMeeting
	if jpQuotaExceeded {
		jpForMeeting = 0
	}

	meetingType := input.MeetingType
	switch strings.ToLower(meetingType) {
	case "online", "daring":
		meetingType = "Daring"
	case "offline", "luring":
		meetingType = "Luring"
	case "hybrid":
		meetingType = "Hybrid"
	default:
		meetingType = "Luring"
	}

	meetingNumber := input.MeetingNumber
	if meetingNumber <= 0 {
		maxNumber := 0
		for _, m := range session.Meetings {
			if m.MeetingNumber > maxNumber {
				maxNumber = m.MeetingNumber
			}
		}
		for _, p := range session.PertemuanList {
			if p.MeetingNumber > maxNumber {
				maxNumber = p.MeetingNumber
			}
		}
		meetingNumber = maxNumber + 1
	}

	status := "draft"
	lowerStatus := strings.ToLower(input.Status)
	if lowerStatus == "completed" || lowerStatus == "lengkap" {
		status = "completed"
	} else if lowerStatus == "pending" {
		status = "pending"
	}

	meeting := &sessiondomain.Meeting{
		ID:            uuid.New(),
		SessionID:     sessionID,
		MeetingNumber: meetingNumber,
		Title:         input.Title,
		ScheduledDate: input.ScheduledDate,
		MeetingType:   meetingType,
		Location:      input.Location,
		Summary:       input.Summary,
		JPCollected:   jpForMeeting, // 2 JP untuk 2 pertemuan pertama/bulan; 0 JP jika melebihi kuota bulanan
		Status:        status,
	}

	if err := u.sessionRepo.AddMeeting(ctx, meeting); err != nil {
		return nil, err
	}

	pertemuan := &sessiondomain.SessionPertemuan{
		ID:            meeting.ID,
		SessionID:     sessionID,
		MeetingNumber: meetingNumber,
		Title:         input.Title,
		ScheduledDate: input.ScheduledDate,
		MeetingType:   meetingType,
		Location:      input.Location,
		Status:        status,
	}
	_ = u.sessionRepo.AddPertemuan(ctx, pertemuan)

	meetingDesc := fmt.Sprintf("Jadwal Pertemuan #%d \"%s\" (%s%s) berhasil dibuat.",
		meeting.MeetingNumber,
		meeting.Title,
		meeting.MeetingType,
		func() string {
			if strings.TrimSpace(meeting.ScheduledDate) != "" {
				return ", " + strings.TrimSpace(meeting.ScheduledDate)
			}
			return ""
		}(),
	)
	jpWarning := ""
	if jpQuotaExceeded {
		jpWarning = fmt.Sprintf("Peringatan: Bulan %s sudah memiliki %d pertemuan (4 JP). Pertemuan tambahan tetap tersimpan namun JP tidak dihitung untuk sertifikat.", targetMonth, countInMonth)
		meetingDesc = meetingDesc + " " + jpWarning
	}

	u.recordActivity(
		ctx,
		session,
		nil,
		currentUserID,
		role,
		"",
		sessiondomain.ActivityCatPertemuan,
		"meeting_created",
		fmt.Sprintf("Pertemuan #%d Ditambahkan", meeting.MeetingNumber),
		meetingDesc,
		"meeting",
		meeting.ID.String(),
		fmt.Sprintf("Pertemuan #%d — %s", meeting.MeetingNumber, meeting.Title),
		map[string]interface{}{
			"meeting_number":    meeting.MeetingNumber,
			"title":             meeting.Title,
			"scheduled_date":    meeting.ScheduledDate,
			"meeting_type":      meeting.MeetingType,
			"location":          meeting.Location,
			"jp_collected":      meeting.JPCollected,
			"jp_quota_exceeded": jpQuotaExceeded,
			"jp_warning":        jpWarning,
		},
	)

	return meeting, nil
}

func (u *sessionUsecase) UpdateMeeting(ctx context.Context, sessionID uuid.UUID, meetingID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input sessiondomain.UpdateMeetingInput) (*sessiondomain.Meeting, error) {
	session, err := u.sessionRepo.FindByID(ctx, sessionID)
	if err != nil {
		return nil, err
	}

	if !role.IsAdmin() && session.ClientID != currentUserID && session.PractitionerID != currentUserID {
		userNIP := ""
		if currentUser, err := u.userRepo.FindByID(ctx, currentUserID); err == nil && currentUser != nil {
			userNIP = strings.TrimSpace(currentUser.NIP)
		}

		sessionAtasanNIP := strings.TrimSpace(session.AtasanNIP)
		clientAtasanNIP := ""
		if session.Client != nil {
			clientAtasanNIP = strings.TrimSpace(session.Client.AtasanLangsungNIP)
		}

		isAtasan := (userNIP != "" && sessionAtasanNIP != "" && sessionAtasanNIP == userNIP) ||
			(userNIP != "" && clientAtasanNIP != "" && clientAtasanNIP == userNIP)

		isPeserta := false
		for _, p := range session.PesertaList {
			if (p.UserID != nil && *p.UserID == currentUserID) || (userNIP != "" && strings.EqualFold(strings.TrimSpace(p.NIP), userNIP)) {
				isPeserta = true
				break
			}
		}

		if !isAtasan && !isPeserta {
			return nil, sharederrors.ErrForbidden
		}
	}

	if !role.IsAdmin() {
		if session.Status == sessiondomain.StatusCompleted {
			return nil, sharederrors.ErrSessionAlreadyCompleted
		}
		if session.Status != sessiondomain.StatusConfirmed && session.Status != sessiondomain.StatusRejected {
			return nil, sharederrors.ErrSessionNotVerified
		}
	}

	meeting, err := u.sessionRepo.FindMeetingByID(ctx, sessionID, meetingID)
	var targetPertemuan *sessiondomain.SessionPertemuan
	if err != nil {
		// Fallback jika record hanya tersimpan di session_pertemuan
		targetPertemuan, _ = u.sessionRepo.FindPertemuanByID(ctx, sessionID, meetingID)
		if targetPertemuan == nil {
			return nil, err
		}
		meeting = &sessiondomain.Meeting{
			ID:            targetPertemuan.ID,
			SessionID:     sessionID,
			MeetingNumber: targetPertemuan.MeetingNumber,
			Title:         targetPertemuan.Title,
			ScheduledDate: targetPertemuan.ScheduledDate,
			MeetingType:   targetPertemuan.MeetingType,
			Location:      targetPertemuan.Location,
			JPCollected:   2,
			Status:        targetPertemuan.Status,
		}
	} else {
		targetPertemuan, _ = u.sessionRepo.FindPertemuanByID(ctx, sessionID, meetingID)
	}

	if input.Title != "" {
		meeting.Title = input.Title
	}
	if strings.TrimSpace(input.ScheduledDate) != "" {
		meeting.ScheduledDate = input.ScheduledDate
	}
	if input.MeetingType != "" {
		meetingType := input.MeetingType
		switch strings.ToLower(meetingType) {
		case "online", "daring":
			meetingType = "Daring"
		case "offline", "luring":
			meetingType = "Luring"
		case "hybrid":
			meetingType = "Hybrid"
		default:
			meetingType = "Luring"
		}
		meeting.MeetingType = meetingType
	}
	if input.Location != "" {
		meeting.Location = input.Location
	}
	if input.Summary != "" {
		meeting.Summary = input.Summary
	}
	// Aturan Resmi: 1 pertemuan = 2 JP untuk maks. 2 pertemuan/sesi (4 JP/sesi) dan maks. 2 pertemuan/bulan;
	// jika sudah melebihi kuota, perubahan jadwal tetap diperbolehkan namun JP pertemuan ini tidak dihitung (0 JP).
	effectiveMonth := extractYearMonth(meeting.ScheduledDate)
	if countSessionMeetingsInMonth(session, effectiveMonth, meeting.ID) >= sessiondomain.MaxMeetingsPerMonth ||
		countEarlierSessionMeetingsTotal(session, meeting.ID, meeting.MeetingNumber) >= sessiondomain.MaxMeetingsPerSession {
		meeting.JPCollected = 0
	} else {
		meeting.JPCollected = sessiondomain.JPPerMeeting
	}
	if input.Status != "" {
		status := "draft"
		lowerStatus := strings.ToLower(input.Status)
		if lowerStatus == "completed" || lowerStatus == "lengkap" {
			status = "completed"
		} else if lowerStatus == "pending" {
			status = "pending"
		}
		meeting.Status = status
	}

	if err := u.sessionRepo.UpdateMeeting(ctx, meeting); err != nil {
		return nil, err
	}

	// Sinkronkan juga ke tabel child session_pertemuan agar detail sesi langsung terbarui
	if targetPertemuan != nil {
		targetPertemuan.Title = meeting.Title
		targetPertemuan.ScheduledDate = meeting.ScheduledDate
		targetPertemuan.MeetingType = meeting.MeetingType
		targetPertemuan.Location = meeting.Location
		if meeting.Status != "" {
			targetPertemuan.Status = meeting.Status
		}
		_ = u.sessionRepo.UpdatePertemuan(ctx, targetPertemuan)
	}

	u.recordActivity(
		ctx,
		session,
		nil,
		currentUserID,
		role,
		"",
		sessiondomain.ActivityCatPertemuan,
		"meeting_updated",
		fmt.Sprintf("Pertemuan #%d Diperbarui", meeting.MeetingNumber),
		fmt.Sprintf("Detail Pertemuan #%d \"%s\" (%s) diperbarui.", meeting.MeetingNumber, meeting.Title, meeting.MeetingType),
		"meeting",
		meeting.ID.String(),
		fmt.Sprintf("Pertemuan #%d — %s", meeting.MeetingNumber, meeting.Title),
		map[string]interface{}{
			"meeting_number": meeting.MeetingNumber,
			"title":          meeting.Title,
			"scheduled_date": meeting.ScheduledDate,
			"meeting_type":   meeting.MeetingType,
			"location":       meeting.Location,
			"status":         meeting.Status,
		},
	)

	return meeting, nil
}

func (u *sessionUsecase) DeleteMeeting(ctx context.Context, sessionID uuid.UUID, meetingID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) error {
	session, err := u.sessionRepo.FindByID(ctx, sessionID)
	if err != nil {
		return err
	}

	if !role.IsAdmin() && session.PractitionerID != currentUserID {
		userNIP := ""
		userEmail := ""
		if currentUser, err := u.userRepo.FindByID(ctx, currentUserID); err == nil && currentUser != nil {
			userNIP = strings.TrimSpace(currentUser.NIP)
			userEmail = strings.TrimSpace(currentUser.Email)
		}

		isPractitioner := isUserSessionPractitioner(session, currentUserID, userNIP)
		isModerator := isUserSessionModerator(session, currentUserID, userNIP, userEmail)

		if !isPractitioner && !isModerator {
			return fmt.Errorf("%w: hanya Admin, Coach / Mentor / Consultant, atau Moderator sesi ini yang dapat menghapus jadwal pertemuan", sharederrors.ErrForbidden)
		}
	}

	deletedLabel := "Pertemuan"
	for _, p := range session.PertemuanList {
		if p.ID == meetingID {
			deletedLabel = fmt.Sprintf("Pertemuan #%d — %s", p.MeetingNumber, p.Title)
			break
		}
	}

	if err := u.sessionRepo.DeleteMeeting(ctx, sessionID, meetingID); err != nil {
		return err
	}

	u.recordActivity(
		ctx,
		session,
		nil,
		currentUserID,
		role,
		"",
		sessiondomain.ActivityCatPertemuan,
		"meeting_deleted",
		"Jadwal Pertemuan Dihapus",
		fmt.Sprintf("Jadwal %s dihapus dari sesi.", deletedLabel),
		"meeting",
		meetingID.String(),
		deletedLabel,
		map[string]interface{}{
			"meeting_id": meetingID.String(),
		},
	)

	return nil
}

func (u *sessionUsecase) ListPeserta(ctx context.Context, sessionID uuid.UUID) ([]sessiondomain.SessionPeserta, error) {
	return u.sessionRepo.ListPeserta(ctx, sessionID)
}

func (u *sessionUsecase) AddPeserta(ctx context.Context, sessionID uuid.UUID, input sessiondomain.PesertaInput) (*sessiondomain.SessionPeserta, error) {
	var pUserID *uuid.UUID
	if uObj, errU := u.userRepo.FindByNIP(ctx, strings.TrimSpace(input.NIP)); errU == nil && uObj != nil {
		pUserID = &uObj.ID
	}
	role := input.RoleInSession
	if role == "" {
		role = "anggota"
	}
	peserta := &sessiondomain.SessionPeserta{
		ID:            uuid.New(),
		SessionID:     sessionID,
		UserID:        pUserID,
		NIP:           strings.TrimSpace(input.NIP),
		Nama:          strings.TrimSpace(input.Nama),
		Email:         input.Email,
		Jabatan:       input.Jabatan,
		UnitKerja:     input.UnitKerja,
		SatuanKerja:   input.SatuanKerja,
		RoleInSession: role,
		CurrentJP:     0,
		TargetJP:      sessiondomain.MaxMonthlyJPPerPerson,
		Status:        "active",
	}
	if err := u.sessionRepo.AddPeserta(ctx, peserta); err != nil {
		return nil, err
	}

	u.recordActivity(
		ctx,
		&sessiondomain.Session{
			ID:          sessionID,
			PesertaList: []sessiondomain.SessionPeserta{*peserta},
		},
		nil,
		uuid.Nil,
		userdomain.RoleAdmin,
		"Sistem",
		sessiondomain.ActivityCatPesertaModerator,
		"peserta_added",
		"Peserta Ditambahkan ke Sesi",
		fmt.Sprintf("Peserta %s (NIP: %s) ditambahkan ke sesi sebagai %s.", peserta.Nama, peserta.NIP, peserta.RoleInSession),
		"peserta",
		peserta.ID.String(),
		fmt.Sprintf("%s (%s)", peserta.Nama, peserta.NIP),
		map[string]interface{}{
			"peserta_nip":  peserta.NIP,
			"peserta_nama": peserta.Nama,
			"role":         peserta.RoleInSession,
		},
	)

	return peserta, nil
}

func (u *sessionUsecase) SetModerator(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, pesertaID *uuid.UUID) (*sessiondomain.Session, error) {
	session, err := u.sessionRepo.FindByID(ctx, sessionID)
	if err != nil {
		return nil, err
	}

	if session.Status == sessiondomain.StatusCompleted {
		return nil, sharederrors.ErrSessionAlreadyCompleted
	}

	// Hanya Coach / Mentor / Consultant pada sesi ini (atau Admin) yang boleh menunjuk/mencabut moderator sesi
	if !role.IsAdmin() {
		userNIP := ""
		if currentUser, errU := u.userRepo.FindByID(ctx, currentUserID); errU == nil && currentUser != nil {
			userNIP = strings.TrimSpace(currentUser.NIP)
		}
		if !isUserSessionPractitioner(session, currentUserID, userNIP) {
			return nil, fmt.Errorf("%w: hanya Coach / Mentor / Consultant pada sesi ini atau Admin yang dapat menunjuk moderator sesi", sharederrors.ErrForbidden)
		}
	}

	var prevMod *sessiondomain.SessionPeserta
	var nextMod *sessiondomain.SessionPeserta
	for i := range session.PesertaList {
		p := &session.PesertaList[i]
		if p.IsModerator {
			prevMod = p
		}
		if pesertaID != nil && *pesertaID != uuid.Nil && p.ID == *pesertaID {
			nextMod = p
		}
	}

	// Validasi pesertaID harus benar-benar peserta terdaftar pada sesi ini (tidak berlaku lintas sesi)
	if pesertaID != nil && *pesertaID != uuid.Nil && nextMod == nil {
		return nil, fmt.Errorf("%w: peserta yang ditunjuk tidak terdaftar pada sesi ini", sharederrors.ErrBadRequest)
	}

	if err := u.sessionRepo.SetModerator(ctx, sessionID, pesertaID); err != nil {
		return nil, err
	}

	// Record activity log for moderator assignment / switch / revocation
	modAction := "moderator_assigned"
	modTitle := "Moderator Sesi Ditunjuk"
	modDesc := ""
	targetID := ""
	targetLabel := ""
	meta := map[string]interface{}{}
	if prevMod != nil {
		meta["prev_moderator_nama"] = prevMod.Nama
		meta["prev_moderator_nip"] = prevMod.NIP
	}
	if nextMod != nil {
		meta["new_moderator_nama"] = nextMod.Nama
		meta["new_moderator_nip"] = nextMod.NIP
		targetID = nextMod.ID.String()
		targetLabel = fmt.Sprintf("%s (%s)", nextMod.Nama, nextMod.NIP)
		if prevMod != nil && prevMod.ID != nextMod.ID {
			modAction = "moderator_switched"
			modTitle = "Moderator Sesi Dipindahkan"
			modDesc = fmt.Sprintf("Hak moderator khusus sesi ini dipindahkan dari %s ke %s (hak moderator lama otomatis dicabut).", prevMod.Nama, nextMod.Nama)
		} else {
			modDesc = fmt.Sprintf("%s (NIP: %s) ditunjuk sebagai Moderator khusus pada sesi ini.", nextMod.Nama, nextMod.NIP)
		}
	} else {
		modAction = "moderator_revoked"
		modTitle = "Hak Moderator Sesi Dicabut"
		if prevMod != nil {
			targetID = prevMod.ID.String()
			targetLabel = fmt.Sprintf("%s (%s)", prevMod.Nama, prevMod.NIP)
			modDesc = fmt.Sprintf("Penunjukan moderator pada sesi ini untuk %s (NIP: %s) dicabut.", prevMod.Nama, prevMod.NIP)
		} else {
			modDesc = "Penunjukan moderator pada sesi ini dicabut."
		}
	}

	u.recordActivity(
		ctx,
		session,
		nil,
		currentUserID,
		role,
		"",
		sessiondomain.ActivityCatPesertaModerator,
		modAction,
		modTitle,
		modDesc,
		"peserta",
		targetID,
		targetLabel,
		meta,
	)

	return u.sessionRepo.FindByID(ctx, sessionID)
}

func (u *sessionUsecase) ListPertemuan(ctx context.Context, sessionID uuid.UUID) ([]sessiondomain.SessionPertemuan, error) {
	return u.sessionRepo.ListPertemuan(ctx, sessionID)
}

func (u *sessionUsecase) SaveCatatanPertemuan(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input sessiondomain.CatatPertemuanPesertaInput) (*sessiondomain.SessionPertemuanPesertaCatatan, error) {
	session, err := u.sessionRepo.FindByID(ctx, sessionID)
	if err != nil {
		return nil, err
	}

	if session.Status == sessiondomain.StatusAwaitingPractitioner {
		return nil, fmt.Errorf("%w: sesi masih menunggu verifikasi kesediaan %s sehingga laporan pertemuan belum dapat diisi", sharederrors.ErrBadRequest, practitionerRoleLabel(session.Type))
	}
	if session.Status == sessiondomain.StatusDeclined {
		return nil, fmt.Errorf("%w: sesi ini ditolak oleh %s sehingga laporan pertemuan tidak dapat diisi", sharederrors.ErrBadRequest, practitionerRoleLabel(session.Type))
	}

	var resolvedNIP string
	var resolvedNama string
	var resolvedPesertaID *uuid.UUID
	filledByPractitioner := false
	var actorUser *userdomain.User

	resolveTargetPeserta := func(requestedNIP string, fallbackNama string) error {
		var targetPeserta *sessiondomain.SessionPeserta
		for i := range session.PesertaList {
			p := &session.PesertaList[i]
			if requestedNIP != "" && strings.EqualFold(strings.TrimSpace(p.NIP), requestedNIP) {
				targetPeserta = p
				break
			}
		}
		if targetPeserta == nil && len(session.PesertaList) > 0 && requestedNIP == "" {
			targetPeserta = &session.PesertaList[0]
		}
		if targetPeserta != nil {
			resolvedNIP = strings.TrimSpace(targetPeserta.NIP)
			resolvedNama = strings.TrimSpace(targetPeserta.Nama)
			idCopy := targetPeserta.ID
			resolvedPesertaID = &idCopy
			return nil
		}
		if requestedNIP != "" {
			resolvedNIP = requestedNIP
			resolvedNama = strings.TrimSpace(fallbackNama)
			return nil
		}
		if session.Client != nil {
			resolvedNIP = strings.TrimSpace(session.Client.NIP)
			resolvedNama = strings.TrimSpace(session.Client.FullName)
			return nil
		}
		return fmt.Errorf("%w: NIP peserta wajib diisi untuk mencatat pertemuan", sharederrors.ErrBadRequest)
	}

	if role.IsAdmin() {
		// Admin memiliki akses penuh untuk mengedit/menyimpan catatan pertemuan peserta terdaftar pada sesi ini
		if err := resolveTargetPeserta(strings.TrimSpace(input.NIP), input.Nama); err != nil {
			return nil, err
		}
	} else {
		currentUser, errUser := u.userRepo.FindByID(ctx, currentUserID)
		if errUser != nil || currentUser == nil {
			return nil, sharederrors.ErrUnauthorized
		}
		actorUser = currentUser

		authNIP := strings.TrimSpace(currentUser.NIP)
		authEmail := strings.TrimSpace(currentUser.Email)

		isPractitioner := (session.PractitionerID != uuid.Nil && session.PractitionerID == currentUserID) ||
			(session.Practitioner != nil && authNIP != "" && strings.EqualFold(strings.TrimSpace(session.Practitioner.NIP), authNIP))

		var matchedPeserta *sessiondomain.SessionPeserta
		for i := range session.PesertaList {
			p := &session.PesertaList[i]
			pNIP := strings.TrimSpace(p.NIP)
			pEmail := strings.TrimSpace(p.Email)
			if (p.UserID != nil && *p.UserID == currentUserID) ||
				(authNIP != "" && pNIP != "" && strings.EqualFold(authNIP, pNIP)) ||
				(authEmail != "" && pEmail != "" && strings.EqualFold(authEmail, pEmail)) {
				matchedPeserta = p
				break
			}
		}

		isModerator := matchedPeserta != nil && (matchedPeserta.IsModerator || strings.EqualFold(strings.TrimSpace(matchedPeserta.RoleInSession), "moderator"))

		if isPractitioner {
			// Coach / Mentor / Consultant dapat menambahkan & melengkapi laporan pertemuan peserta sesi
			filledByPractitioner = true
			if err := resolveTargetPeserta(strings.TrimSpace(input.NIP), input.Nama); err != nil {
				return nil, err
			}
		} else if isModerator {
			// Moderator dapat mengisi laporan sendiri maupun membantu peserta sesi lainnya
			requestedNIP := strings.TrimSpace(input.NIP)
			if requestedNIP != "" {
				if err := resolveTargetPeserta(requestedNIP, input.Nama); err != nil {
					return nil, err
				}
			} else {
				resolvedNIP = strings.TrimSpace(matchedPeserta.NIP)
				if resolvedNIP == "" {
					resolvedNIP = authNIP
				}
				resolvedNama = strings.TrimSpace(matchedPeserta.Nama)
				if resolvedNama == "" {
					resolvedNama = strings.TrimSpace(currentUser.FullName)
				}
				idCopy := matchedPeserta.ID
				resolvedPesertaID = &idCopy
			}
		} else if matchedPeserta != nil {
			resolvedNIP = strings.TrimSpace(matchedPeserta.NIP)
			if resolvedNIP == "" {
				resolvedNIP = authNIP
			}
			resolvedNama = strings.TrimSpace(matchedPeserta.Nama)
			if resolvedNama == "" {
				resolvedNama = strings.TrimSpace(currentUser.FullName)
			}
			idCopy := matchedPeserta.ID
			resolvedPesertaID = &idCopy

			// Tolak jika peserta biasa mencoba mengisi atau menimpa laporan milik peserta lain (NIP berbeda)
			requestedNIP := strings.TrimSpace(input.NIP)
			if requestedNIP != "" && resolvedNIP != "" && !strings.EqualFold(requestedNIP, resolvedNIP) {
				return nil, fmt.Errorf("%w: setiap peserta tidak dapat mengisi laporan pertemuan milik orang lain", sharederrors.ErrForbidden)
			}
		} else if len(session.PesertaList) == 0 {
			isClient := session.ClientID == currentUserID ||
				(session.Client != nil && authNIP != "" && strings.EqualFold(strings.TrimSpace(session.Client.NIP), authNIP))
			if !isClient {
				return nil, fmt.Errorf("%w: hanya peserta terdaftar, %s, atau Moderator pada sesi ini yang dapat mengisi catatan pertemuan", sharederrors.ErrForbidden, practitionerRoleLabel(session.Type))
			}
			resolvedNIP = authNIP
			if resolvedNIP == "" && session.Client != nil {
				resolvedNIP = strings.TrimSpace(session.Client.NIP)
			}
			resolvedNama = strings.TrimSpace(currentUser.FullName)
			if resolvedNama == "" && session.Client != nil {
				resolvedNama = strings.TrimSpace(session.Client.FullName)
			}

			requestedNIP := strings.TrimSpace(input.NIP)
			if requestedNIP != "" && resolvedNIP != "" && !strings.EqualFold(requestedNIP, resolvedNIP) {
				return nil, fmt.Errorf("%w: setiap peserta tidak dapat mengisi laporan pertemuan milik orang lain", sharederrors.ErrForbidden)
			}
		} else {
			return nil, fmt.Errorf("%w: hanya peserta terdaftar, %s, atau Moderator pada sesi ini yang dapat mengisi catatan pertemuan", sharederrors.ErrForbidden, practitionerRoleLabel(session.Type))
		}
	}

	// Kunci NIP & Nama catatan ke identitas peserta target
	if resolvedNIP != "" {
		input.NIP = resolvedNIP
	}
	if resolvedNama != "" {
		input.Nama = resolvedNama
	}

	// Determine target pertemuan
	var targetPertemuan *sessiondomain.SessionPertemuan
	if input.SessionPertemuanID != uuid.Nil {
		targetPertemuan, _ = u.sessionRepo.FindPertemuanByID(ctx, sessionID, input.SessionPertemuanID)
	}
	if targetPertemuan == nil && input.PertemuanKe > 0 {
		for _, p := range session.PertemuanList {
			if p.MeetingNumber == input.PertemuanKe {
				targetPertemuan = &p
				break
			}
		}
	}

	// Aturan untuk non-Admin: Jika sudah selesai (completed) atau menunggu persetujuan Verifikator (pending), catatan tidak bisa diubah
	if !role.IsAdmin() {
		if session.Status == sessiondomain.StatusCompleted {
			return nil, sharederrors.ErrSessionAlreadyCompleted
		}
		if session.Status != sessiondomain.StatusConfirmed && session.Status != sessiondomain.StatusRejected {
			return nil, sharederrors.ErrSessionNotVerified
		}
	}

	if targetPertemuan == nil {
		// Pertemuan baru hanya boleh dibuat oleh Admin, Coach/Mentor/Consultant, atau Moderator sesi melalui AddMeeting.
		// Peserta baru dapat mengisi laporan setelah pertemuan dibuat.
		return nil, fmt.Errorf("%w: pertemuan belum dibuat. Silakan tunggu Admin, Coach / Mentor / Consultant, atau Moderator sesi menambahkan pertemuan terlebih dahulu", sharederrors.ErrBadRequest)
	} else {
		if input.Tanggal != "" || input.Waktu != "" {
			targetPertemuan.ScheduledDate = fmt.Sprintf("%s %s", strings.TrimSpace(input.Tanggal), strings.TrimSpace(input.Waktu))
		}
		if input.Moda != "" {
			targetPertemuan.MeetingType = input.Moda
		}
		if input.Lokasi != "" {
			targetPertemuan.Location = input.Lokasi
		}
		if input.Tujuan != "" {
			targetPertemuan.Title = input.Tujuan
		}
		targetPertemuan.Status = "completed"
		_ = u.sessionRepo.UpdatePertemuan(ctx, targetPertemuan)
	}

	// Aturan Resmi: 1 pertemuan = 2 JP untuk maks. 2 pertemuan/sesi (4 JP/sesi) dan maks. 2 pertemuan/bulan;
	// serta terhubung ke kuota JP Bulanan pegawai lintas seluruh sesi (maks. 4 JP/orang/bulan, baik sesi aktif maupun disetujui).
	// Pertemuan tambahan tetap bisa dicatat namun JP tidak dihitung (0 JP) apabila kuota bulanan sudah terpenuhi.
	pertemuanMonth := extractYearMonth(targetPertemuan.ScheduledDate)
	earlierInMonth := countEarlierSessionMeetingsInMonth(session, pertemuanMonth, targetPertemuan.ID, targetPertemuan.MeetingNumber)
	earlierInSession := countEarlierSessionMeetingsTotal(session, targetPertemuan.ID, targetPertemuan.MeetingNumber)
	jp := sessiondomain.JPPerMeeting
	if earlierInMonth >= sessiondomain.MaxMeetingsPerMonth || earlierInSession >= sessiondomain.MaxMeetingsPerSession {
		jp = 0
	} else if strings.TrimSpace(input.NIP) != "" {
		alreadyMonthlyJP := 0
		if committedJP, errSum := u.sessionRepo.SumCommittedMonthlyJPByNIP(ctx, input.NIP, pertemuanMonth, sessionID, session.CreatedAt); errSum == nil {
			alreadyMonthlyJP = committedJP
		} else if approvedJP, errApp := u.sessionRepo.SumApprovedMonthlyJPByNIP(ctx, input.NIP, pertemuanMonth, sessionID); errApp == nil {
			alreadyMonthlyJP = approvedJP
		}
		projectedMonthlyJP := alreadyMonthlyJP + (earlierInMonth * sessiondomain.JPPerMeeting)
		if projectedMonthlyJP >= sessiondomain.MaxMonthlyJPPerPerson {
			jp = 0
		}
	}
	status := input.Status
	if status == "" {
		status = "completed"
	}

	catatan := &sessiondomain.SessionPertemuanPesertaCatatan{
		ID:                    uuid.New(),
		SessionID:             sessionID,
		SessionPertemuanID:    targetPertemuan.ID,
		NIP:                   input.NIP,
		Nama:                  input.Nama,
		Tujuan:                input.Tujuan,
		IdentifikasiKebutuhan: input.IdentifikasiKebutuhan,
		AreaPengembangan:      input.AreaPengembangan,
		Pembahasan:            input.Pembahasan,
		KesepakatanSolusi:     input.KesepakatanSolusi,
		UmpanBalik:            input.UmpanBalik,
		RencanaTindakLanjut:   input.RencanaTindakLanjut,
		TargetWaktu:           input.TargetWaktu,
		ActionLearningFiles:   input.ActionLearningFiles,
		BuktiFotoFiles:        input.BuktiFotoFiles,
		JPCollected:           jp,
		Status:                status,
	}

	if resolvedPesertaID != nil {
		catatan.SessionPesertaID = resolvedPesertaID
	} else {
		for _, p := range session.PesertaList {
			if strings.EqualFold(strings.TrimSpace(p.NIP), strings.TrimSpace(input.NIP)) {
				idCopy := p.ID
				catatan.SessionPesertaID = &idCopy
				break
			}
		}
	}

	if err := u.sessionRepo.SaveCatatanPertemuan(ctx, catatan); err != nil {
		return nil, err
	}

	// Check whether this was an update vs fresh report submission
	hadExistingNote := false
	for _, c := range targetPertemuan.CatatanList {
		if strings.EqualFold(strings.TrimSpace(c.NIP), strings.TrimSpace(catatan.NIP)) {
			hadExistingNote = true
			break
		}
	}

	repAction := "report_submitted"
	repTitle := fmt.Sprintf("Laporan Pertemuan #%d Diisi oleh Peserta", targetPertemuan.MeetingNumber)
	repDesc := fmt.Sprintf("%s (NIP: %s) mengisi laporan Pertemuan #%d (+%d JP).", catatan.Nama, catatan.NIP, targetPertemuan.MeetingNumber, catatan.JPCollected)
	repRoleOverride := ""
	if role.IsAdmin() {
		repAction = "report_edited_by_admin"
		repTitle = fmt.Sprintf("Laporan Pertemuan #%d Diedit oleh Admin", targetPertemuan.MeetingNumber)
		repDesc = fmt.Sprintf("Admin memperbarui laporan Pertemuan #%d milik peserta %s (NIP: %s).", targetPertemuan.MeetingNumber, catatan.Nama, catatan.NIP)
	} else if filledByPractitioner {
		pRole := practitionerRoleLabel(session.Type)
		repRoleOverride = pRole
		if hadExistingNote {
			repAction = "report_updated_by_practitioner"
			repTitle = fmt.Sprintf("Catatan Pertemuan #%d Diperbarui oleh %s", targetPertemuan.MeetingNumber, pRole)
			repDesc = fmt.Sprintf("%s memperbarui catatan Pertemuan #%d untuk peserta %s (NIP: %s).", pRole, targetPertemuan.MeetingNumber, catatan.Nama, catatan.NIP)
		} else {
			repAction = "report_submitted_by_practitioner"
			repTitle = fmt.Sprintf("Catatan Pertemuan #%d Diisi oleh %s", targetPertemuan.MeetingNumber, pRole)
			repDesc = fmt.Sprintf("%s mengisi catatan Pertemuan #%d untuk peserta %s (NIP: %s) (+%d JP).", pRole, targetPertemuan.MeetingNumber, catatan.Nama, catatan.NIP, catatan.JPCollected)
		}
	} else if hadExistingNote {
		repAction = "report_updated"
		repTitle = fmt.Sprintf("Laporan Pertemuan #%d Diperbarui oleh Peserta", targetPertemuan.MeetingNumber)
		repDesc = fmt.Sprintf("%s (NIP: %s) memperbarui laporan Pertemuan #%d.", catatan.Nama, catatan.NIP, targetPertemuan.MeetingNumber)
	}

	u.recordActivity(
		ctx,
		session,
		actorUser,
		currentUserID,
		role,
		repRoleOverride,
		sessiondomain.ActivityCatLaporanPeserta,
		repAction,
		repTitle,
		repDesc,
		"catatan",
		catatan.ID.String(),
		fmt.Sprintf("Pertemuan #%d — %s", targetPertemuan.MeetingNumber, catatan.Nama),
		map[string]interface{}{
			"meeting_number": targetPertemuan.MeetingNumber,
			"peserta_nip":    catatan.NIP,
			"peserta_nama":   catatan.Nama,
			"jp_collected":   catatan.JPCollected,
			"tujuan":         catatan.Tujuan,
		},
	)

	return catatan, nil
}

func (u *sessionUsecase) DeleteCatatanPertemuan(ctx context.Context, sessionID uuid.UUID, pertemuanID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, targetNIP string) error {
	session, err := u.sessionRepo.FindByID(ctx, sessionID)
	if err != nil {
		return err
	}

	// Aturan untuk non-Admin: laporan pertemuan hanya dapat dihapus selama sesi belum ditutup/ditandai selesai
	if !role.IsAdmin() {
		if session.Status == sessiondomain.StatusCompleted || session.Status == sessiondomain.StatusCancelled {
			return sharederrors.ErrSessionAlreadyCompleted
		}
		if session.Status != sessiondomain.StatusConfirmed && session.Status != sessiondomain.StatusRejected {
			return fmt.Errorf("%w: sesi telah ditandai selesai dan sedang menunggu Verifikator sehingga laporan pertemuan tidak dapat dihapus", sharederrors.ErrBadRequest)
		}
	}

	var resolvedNIP string
	var resolvedNama string

	if role.IsAdmin() {
		resolvedNIP = strings.TrimSpace(targetNIP)
		for _, p := range session.PesertaList {
			if strings.EqualFold(strings.TrimSpace(p.NIP), resolvedNIP) {
				resolvedNama = strings.TrimSpace(p.Nama)
				break
			}
		}
		if resolvedNIP == "" {
			return fmt.Errorf("%w: NIP peserta wajib disertakan oleh Admin untuk menghapus laporan", sharederrors.ErrBadRequest)
		}
	} else {
		currentUser, err := u.userRepo.FindByID(ctx, currentUserID)
		if err != nil || currentUser == nil {
			return sharederrors.ErrForbidden
		}
		authNIP := strings.TrimSpace(currentUser.NIP)
		authEmail := strings.TrimSpace(currentUser.Email)

		var matchedPeserta *sessiondomain.SessionPeserta
		for i := range session.PesertaList {
			p := &session.PesertaList[i]
			pNIP := strings.TrimSpace(p.NIP)
			pEmail := strings.TrimSpace(p.Email)
			if (p.UserID != nil && *p.UserID == currentUserID) ||
				(authNIP != "" && pNIP != "" && strings.EqualFold(authNIP, pNIP)) ||
				(authEmail != "" && pEmail != "" && strings.EqualFold(authEmail, pEmail)) {
				matchedPeserta = p
				break
			}
		}

		if matchedPeserta != nil {
			resolvedNIP = strings.TrimSpace(matchedPeserta.NIP)
			if resolvedNIP == "" {
				resolvedNIP = authNIP
			}
			resolvedNama = strings.TrimSpace(matchedPeserta.Nama)
		} else if len(session.PesertaList) == 0 {
			isClient := session.ClientID == currentUserID ||
				(session.Client != nil && authNIP != "" && strings.EqualFold(strings.TrimSpace(session.Client.NIP), authNIP))
			if !isClient {
				return fmt.Errorf("%w: hanya peserta terdaftar pada sesi ini yang dapat menghapus catatan pertemuan", sharederrors.ErrForbidden)
			}
			resolvedNIP = authNIP
			if resolvedNIP == "" && session.Client != nil {
				resolvedNIP = strings.TrimSpace(session.Client.NIP)
			}
			resolvedNama = strings.TrimSpace(currentUser.FullName)
		} else {
			return fmt.Errorf("%w: hanya peserta terdaftar pada sesi ini yang dapat menghapus catatan pertemuan", sharederrors.ErrForbidden)
		}

		requestedNIP := strings.TrimSpace(targetNIP)
		if requestedNIP != "" && resolvedNIP != "" && !strings.EqualFold(requestedNIP, resolvedNIP) {
			return fmt.Errorf("%w: peserta tidak dapat menghapus laporan pertemuan milik peserta lain", sharederrors.ErrForbidden)
		}
	}

	meetingNumber := 0
	for _, p := range session.PertemuanList {
		if p.ID == pertemuanID {
			meetingNumber = p.MeetingNumber
			break
		}
	}

	if err := u.sessionRepo.DeleteCatatanPertemuan(ctx, sessionID, pertemuanID, resolvedNIP); err != nil {
		return err
	}

	actAction := "report_deleted"
	actTitle := fmt.Sprintf("Laporan Pertemuan #%d Dihapus oleh Peserta", meetingNumber)
	actDesc := fmt.Sprintf("%s (NIP: %s) menghapus laporan Pertemuan #%d.", resolvedNama, resolvedNIP, meetingNumber)
	if role.IsAdmin() {
		actAction = "report_deleted_by_admin"
		actTitle = fmt.Sprintf("Laporan Pertemuan #%d Dihapus oleh Admin", meetingNumber)
		actDesc = fmt.Sprintf("Admin menghapus laporan Pertemuan #%d milik peserta %s (NIP: %s).", meetingNumber, resolvedNama, resolvedNIP)
	}

	u.recordActivity(
		ctx,
		session,
		nil,
		currentUserID,
		role,
		"",
		sessiondomain.ActivityCatLaporanPeserta,
		actAction,
		actTitle,
		actDesc,
		"catatan",
		pertemuanID.String(),
		fmt.Sprintf("Pertemuan #%d — %s", meetingNumber, resolvedNama),
		map[string]interface{}{
			"meeting_number": meetingNumber,
			"peserta_nip":    resolvedNIP,
			"peserta_nama":   resolvedNama,
		},
	)

	return nil
}

func (u *sessionUsecase) ListCatatanPertemuan(ctx context.Context, pertemuanID uuid.UUID) ([]sessiondomain.SessionPertemuanPesertaCatatan, error) {
	return u.sessionRepo.ListCatatanByPertemuan(ctx, pertemuanID)
}

func (u *sessionUsecase) ListActivityLogs(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, category string) ([]sessiondomain.SessionActivityLog, error) {
	// Verify caller has read access to this session
	if _, err := u.GetSession(ctx, sessionID, currentUserID, role); err != nil {
		return nil, err
	}
	return u.sessionRepo.ListActivityLogs(ctx, sessionID, category)
}

func ensureSessionChatOpen(session *sessiondomain.Session) error {
	if session == nil {
		return nil
	}
	switch session.Status {
	case sessiondomain.StatusAwaitingParticipantResult:
		return fmt.Errorf("%w: diskusi sesi telah ditutup karena %s telah mengajukan penyelesaian sesi", sharederrors.ErrBadRequest, practitionerRoleLabel(session.Type))
	case sessiondomain.StatusPending:
		return fmt.Errorf("%w: diskusi sesi telah ditutup karena sesi sedang menunggu persetujuan akhir Verifikator", sharederrors.ErrBadRequest)
	case sessiondomain.StatusCompleted:
		return fmt.Errorf("%w: diskusi sesi telah ditutup karena sesi telah selesai dan disetujui", sharederrors.ErrBadRequest)
	case sessiondomain.StatusCancelled:
		return fmt.Errorf("%w: diskusi sesi telah ditutup karena sesi telah dibatalkan", sharederrors.ErrBadRequest)
	case sessiondomain.StatusDeclined:
		return fmt.Errorf("%w: diskusi sesi telah ditutup karena pengajuan sesi ditolak oleh %s", sharederrors.ErrBadRequest, practitionerRoleLabel(session.Type))
	default:
		return nil
	}
}

func (u *sessionUsecase) resolveChatParticipantAndSession(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) (*sessiondomain.Session, string, string, string, error) {
	session, err := u.GetSession(ctx, sessionID, currentUserID, role)
	if err != nil {
		return nil, "", "", "", err
	}

	var currentUser *userdomain.User
	if uObj, errU := u.userRepo.FindByID(ctx, currentUserID); errU == nil && uObj != nil {
		currentUser = uObj
	}

	nip, name, roleLabel := resolveActorInfo(session, currentUser, currentUserID, role)

	// Refine exact contextual role for chat display (prioritize Moderator & Verifikator clearly)
	userNIP := strings.TrimSpace(nip)
	userEmail := ""
	if currentUser != nil {
		userEmail = strings.TrimSpace(currentUser.Email)
	}
	switch {
	case role.IsAdmin():
		roleLabel = "Admin"
	case isUserSessionPractitioner(session, currentUserID, userNIP):
		roleLabel = practitionerRoleLabel(session.Type)
	case strings.TrimSpace(session.AtasanNIP) != "" && userNIP != "" && strings.TrimSpace(session.AtasanNIP) == userNIP:
		roleLabel = "Verifikator"
	case isUserSessionModerator(session, currentUserID, userNIP, userEmail):
		roleLabel = "Moderator"
	default:
		roleLabel = "Peserta"
	}

	if strings.TrimSpace(name) == "" {
		name = roleLabel
	}
	return session, name, userNIP, roleLabel, nil
}

// ResolveChatParticipantInfo authorizes the caller for the session and returns their display name, NIP,
// and contextual role in this session (Admin, Coach/Mentor/Consultant, Verifikator, Moderator, or Peserta).
func (u *sessionUsecase) ResolveChatParticipantInfo(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) (string, string, string, error) {
	_, name, userNIP, roleLabel, err := u.resolveChatParticipantAndSession(ctx, sessionID, currentUserID, role)
	return name, userNIP, roleLabel, err
}

func (u *sessionUsecase) ListChatMessages(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) ([]sessiondomain.SessionChatMessage, error) {
	if _, err := u.GetSession(ctx, sessionID, currentUserID, role); err != nil {
		return nil, err
	}
	return u.sessionRepo.ListChatMessages(ctx, sessionID, 200)
}

func (u *sessionUsecase) SendChatMessage(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input sessiondomain.SendChatMessageInput) (*sessiondomain.SessionChatMessage, error) {
	msgType := strings.ToLower(strings.TrimSpace(input.MessageType))
	if msgType == "" {
		msgType = "text"
	}
	if msgType != "text" && msgType != "document" && msgType != "media" && msgType != "poll" {
		return nil, fmt.Errorf("%w: tipe pesan tidak valid", sharederrors.ErrBadRequest)
	}

	content := strings.TrimSpace(input.Content)
	if len(content) > 2000 {
		return nil, fmt.Errorf("%w: pesan diskusi maksimal 2000 karakter", sharederrors.ErrBadRequest)
	}

	var pollQuestion string
	var pollOptionsJSON string
	switch msgType {
	case "text":
		if content == "" {
			return nil, fmt.Errorf("%w: pesan diskusi tidak boleh kosong", sharederrors.ErrBadRequest)
		}
	case "document", "media":
		if strings.TrimSpace(input.AttachmentURL) == "" {
			return nil, fmt.Errorf("%w: lampiran dokumen/media wajib diunggah", sharederrors.ErrBadRequest)
		}
	case "poll":
		pollQuestion = strings.TrimSpace(input.PollQuestion)
		if pollQuestion == "" {
			return nil, fmt.Errorf("%w: pertanyaan polling wajib diisi", sharederrors.ErrBadRequest)
		}
		var opts []sessiondomain.SessionChatPollOption
		for idx, rawOpt := range input.PollOptions {
			txt := strings.TrimSpace(rawOpt)
			if txt == "" {
				continue
			}
			opts = append(opts, sessiondomain.SessionChatPollOption{
				ID:   fmt.Sprintf("opt-%d", idx+1),
				Text: txt,
			})
		}
		if len(opts) < 2 {
			return nil, fmt.Errorf("%w: polling minimal memiliki 2 pilihan jawaban", sharederrors.ErrBadRequest)
		}
		if len(opts) > 8 {
			opts = opts[:8]
		}
		rawBytes, err := json.Marshal(opts)
		if err != nil {
			return nil, err
		}
		pollOptionsJSON = string(rawBytes)
		if content == "" {
			content = pollQuestion
		}
	}

	session, senderName, senderNIP, senderRole, err := u.resolveChatParticipantAndSession(ctx, sessionID, currentUserID, role)
	if err != nil {
		return nil, err
	}
	if err := ensureSessionChatOpen(session); err != nil {
		return nil, err
	}

	msg := &sessiondomain.SessionChatMessage{
		ID:                uuid.New(),
		SessionID:         sessionID,
		SenderID:          currentUserID,
		SenderNIP:         senderNIP,
		SenderName:        senderName,
		SenderRole:        senderRole,
		MessageType:       msgType,
		Content:           content,
		AttachmentURL:     strings.TrimSpace(input.AttachmentURL),
		AttachmentName:    strings.TrimSpace(input.AttachmentName),
		AttachmentMIME:    strings.TrimSpace(input.AttachmentMIME),
		AttachmentSize:    input.AttachmentSize,
		PollQuestion:      pollQuestion,
		PollOptions:       pollOptionsJSON,
		PollAllowMultiple: input.PollAllowMultiple,
		Reads:             []sessiondomain.SessionChatRead{},
		PollVotes:         []sessiondomain.SessionChatPollVote{},
		Stars:             []sessiondomain.SessionChatStar{},
		CreatedAt:         time.Now().UTC(),
	}

	if err := u.sessionRepo.CreateChatMessage(ctx, msg); err != nil {
		return nil, err
	}

	notifAction := "chat_message_sent"
	notifTitle := "Pesan Diskusi Baru"
	notifDesc := content
	switch msgType {
	case "document":
		notifAction = "chat_document_sent"
		notifTitle = "Dokumen Baru di Diskusi"
		if msg.AttachmentName != "" {
			notifDesc = fmt.Sprintf("%s mengirim dokumen \"%s\".", senderName, msg.AttachmentName)
		} else {
			notifDesc = fmt.Sprintf("%s mengirim dokumen baru di ruang diskusi.", senderName)
		}
	case "media":
		notifAction = "chat_media_sent"
		notifTitle = "Media Baru di Diskusi"
		if msg.AttachmentName != "" {
			notifDesc = fmt.Sprintf("%s mengirim media \"%s\".", senderName, msg.AttachmentName)
		} else {
			notifDesc = fmt.Sprintf("%s mengirim media baru di ruang diskusi.", senderName)
		}
	case "poll":
		notifAction = "chat_poll_created"
		notifTitle = "Polling Baru di Diskusi"
		notifDesc = fmt.Sprintf("%s membuat polling: \"%s\".", senderName, pollQuestion)
	default:
		preview := content
		if len(preview) > 140 {
			preview = preview[:140] + "…"
		}
		notifDesc = fmt.Sprintf("%s (%s): %s", senderName, senderRole, preview)
	}

	actorPtr := &currentUserID
	if err := u.sessionRepo.CreateActivityLog(ctx, &sessiondomain.SessionActivityLog{
		ID:          uuid.New(),
		SessionID:   session.ID,
		Category:    sessiondomain.ActivityCatDiskusi,
		Action:      notifAction,
		Title:       notifTitle,
		Description: notifDesc,
		ActorUserID: actorPtr,
		ActorNIP:    senderNIP,
		ActorName:   senderName,
		ActorRole:   senderRole,
		TargetType:  "chat_message",
		TargetID:    msg.ID.String(),
		TargetLabel: session.Title,
	}); err != nil {
		slog.Warn("Failed to persist chat activity log", "error", err, "session_id", session.ID)
	}

	u.dispatchSessionNotifications(
		ctx,
		session,
		actorPtr,
		senderNIP,
		senderName,
		senderRole,
		sessiondomain.ActivityCatDiskusi,
		notifAction,
		notifTitle,
		notifDesc,
		false,
	)

	return msg, nil
}

func (u *sessionUsecase) UpdateChatMessage(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input sessiondomain.UpdateChatMessageInput) (*sessiondomain.SessionChatMessage, error) {
	session, _, _, _, err := u.resolveChatParticipantAndSession(ctx, sessionID, currentUserID, role)
	if err != nil {
		return nil, err
	}
	if err := ensureSessionChatOpen(session); err != nil {
		return nil, err
	}

	msg, err := u.sessionRepo.FindChatMessageByID(ctx, sessionID, messageID)
	if err != nil {
		return nil, err
	}
	if msg.IsDeleted {
		return nil, fmt.Errorf("%w: pesan yang telah dihapus tidak dapat diubah", sharederrors.ErrBadRequest)
	}
	if msg.SenderID != currentUserID && !role.IsAdmin() {
		return nil, fmt.Errorf("%w: hanya pengirim atau Admin yang dapat mengubah pesan ini", sharederrors.ErrForbidden)
	}

	newContent := strings.TrimSpace(input.Content)
	if newContent == "" {
		return nil, fmt.Errorf("%w: isi pesan tidak boleh kosong", sharederrors.ErrBadRequest)
	}
	if len(newContent) > 2000 {
		return nil, fmt.Errorf("%w: pesan maksimal 2000 karakter", sharederrors.ErrBadRequest)
	}

	now := time.Now().UTC()
	msg.Content = newContent
	msg.EditedAt = &now

	if err := u.sessionRepo.UpdateChatMessage(ctx, msg); err != nil {
		return nil, err
	}
	return u.sessionRepo.FindChatMessageByID(ctx, sessionID, messageID)
}

func (u *sessionUsecase) DeleteChatMessage(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) (*sessiondomain.SessionChatMessage, error) {
	session, actorName, _, actorRole, err := u.resolveChatParticipantAndSession(ctx, sessionID, currentUserID, role)
	if err != nil {
		return nil, err
	}
	if err := ensureSessionChatOpen(session); err != nil {
		return nil, err
	}

	msg, err := u.sessionRepo.FindChatMessageByID(ctx, sessionID, messageID)
	if err != nil {
		return nil, err
	}
	if msg.IsDeleted {
		return msg, nil
	}

	canDelete := msg.SenderID == currentUserID ||
		role.IsAdmin() ||
		actorRole == "Coach" ||
		actorRole == "Mentor" ||
		actorRole == "Consultant" ||
		actorRole == "Moderator"
	if !canDelete {
		return nil, fmt.Errorf("%w: hanya pengirim, Admin, Pendamping, atau Moderator sesi yang dapat menghapus pesan ini", sharederrors.ErrForbidden)
	}

	now := time.Now().UTC()
	msg.IsDeleted = true
	msg.DeletedAt = &now
	msg.DeletedByName = actorName
	msg.Content = ""
	msg.AttachmentURL = ""
	msg.AttachmentName = ""
	msg.AttachmentMIME = ""
	msg.AttachmentSize = 0
	msg.IsPinned = false
	msg.PinnedAt = nil
	msg.PinnedByName = ""

	if err := u.sessionRepo.UpdateChatMessage(ctx, msg); err != nil {
		return nil, err
	}
	return u.sessionRepo.FindChatMessageByID(ctx, sessionID, messageID)
}

func (u *sessionUsecase) TogglePinChatMessage(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) (*sessiondomain.SessionChatMessage, error) {
	actorName, _, _, err := u.ResolveChatParticipantInfo(ctx, sessionID, currentUserID, role)
	if err != nil {
		return nil, err
	}

	msg, err := u.sessionRepo.FindChatMessageByID(ctx, sessionID, messageID)
	if err != nil {
		return nil, err
	}
	if msg.IsDeleted {
		return nil, fmt.Errorf("%w: pesan yang telah dihapus tidak dapat di-pin", sharederrors.ErrBadRequest)
	}

	if msg.IsPinned {
		msg.IsPinned = false
		msg.PinnedAt = nil
		msg.PinnedByName = ""
	} else {
		now := time.Now().UTC()
		msg.IsPinned = true
		msg.PinnedAt = &now
		msg.PinnedByName = actorName
	}

	if err := u.sessionRepo.UpdateChatMessage(ctx, msg); err != nil {
		return nil, err
	}
	return u.sessionRepo.FindChatMessageByID(ctx, sessionID, messageID)
}

func (u *sessionUsecase) ToggleStarChatMessage(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) (*sessiondomain.ToggleChatStarResult, error) {
	if _, _, _, err := u.ResolveChatParticipantInfo(ctx, sessionID, currentUserID, role); err != nil {
		return nil, err
	}

	msg, err := u.sessionRepo.FindChatMessageByID(ctx, sessionID, messageID)
	if err != nil {
		return nil, err
	}
	if msg.IsDeleted {
		return nil, fmt.Errorf("%w: pesan yang telah dihapus tidak dapat diberi bintang", sharederrors.ErrBadRequest)
	}

	isStarred, count, err := u.sessionRepo.ToggleChatStar(ctx, sessionID, messageID, currentUserID)
	if err != nil {
		return nil, err
	}
	return &sessiondomain.ToggleChatStarResult{
		MessageID: messageID,
		IsStarred: isStarred,
		StarCount: count,
	}, nil
}

func (u *sessionUsecase) VoteChatPoll(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input sessiondomain.VoteChatPollInput) (*sessiondomain.SessionChatMessage, error) {
	session, voterName, voterNIP, voterRole, err := u.resolveChatParticipantAndSession(ctx, sessionID, currentUserID, role)
	if err != nil {
		return nil, err
	}
	if err := ensureSessionChatOpen(session); err != nil {
		return nil, err
	}

	msg, err := u.sessionRepo.FindChatMessageByID(ctx, sessionID, messageID)
	if err != nil {
		return nil, err
	}
	if msg.IsDeleted || msg.MessageType != "poll" {
		return nil, fmt.Errorf("%w: pesan ini bukan polling aktif", sharederrors.ErrBadRequest)
	}

	var opts []sessiondomain.SessionChatPollOption
	if err := json.Unmarshal([]byte(msg.PollOptions), &opts); err != nil {
		return nil, fmt.Errorf("%w: opsi polling tidak valid", sharederrors.ErrBadRequest)
	}
	validOption := false
	for _, o := range opts {
		if o.ID == input.OptionID {
			validOption = true
			break
		}
	}
	if !validOption {
		return nil, fmt.Errorf("%w: pilihan polling tidak ditemukan", sharederrors.ErrBadRequest)
	}

	if err := u.sessionRepo.ToggleChatPollVote(ctx, sessionID, messageID, input.OptionID, msg.PollAllowMultiple, currentUserID, voterNIP, voterName, voterRole); err != nil {
		return nil, err
	}
	return u.sessionRepo.FindChatMessageByID(ctx, sessionID, messageID)
}

func (u *sessionUsecase) MarkChatMessagesRead(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input sessiondomain.MarkChatReadInput) (*sessiondomain.ChatReadReceiptEvent, error) {
	readerName, readerNIP, readerRole, err := u.ResolveChatParticipantInfo(ctx, sessionID, currentUserID, role)
	if err != nil {
		return nil, err
	}

	markedIDs, err := u.sessionRepo.MarkChatMessagesRead(ctx, sessionID, currentUserID, readerNIP, readerName, readerRole, input.MessageIDs)
	if err != nil {
		return nil, err
	}

	return &sessiondomain.ChatReadReceiptEvent{
		SessionID:  sessionID,
		MessageIDs: markedIDs,
		ReaderID:   currentUserID,
		ReaderNIP:  readerNIP,
		ReaderName: readerName,
		ReaderRole: readerRole,
		ReadAt:     time.Now().UTC(),
	}, nil
}

// -------------------------------------------------------------
// Unique Per-Participant Certificates & Barcode Tracking
// -------------------------------------------------------------

func generateShortRandomAlnum(n int) string {
	const charset = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	out := make([]byte, n)
	for i := 0; i < n; i++ {
		num, err := rand.Int(rand.Reader, big.NewInt(int64(len(charset))))
		if err != nil {
			out[i] = charset[i%len(charset)]
			continue
		}
		out[i] = charset[num.Int64()]
	}
	return string(out)
}

func certTypeCode(t sessiondomain.SessionType) string {
	switch strings.ToLower(string(t)) {
	case "mentoring":
		return "MENTOR"
	case "counseling", "konseling":
		return "COUNSEL"
	default:
		return "COACH"
	}
}

func extractYearMonth(dateStr string) string {
	clean := strings.TrimSpace(dateStr)
	if clean != "" {
		// Standard YYYY-MM... or YYYY/MM...
		if len(clean) >= 7 && (clean[4] == '-' || clean[4] == '/') &&
			clean[0] >= '0' && clean[0] <= '9' && clean[5] >= '0' && clean[5] <= '9' {
			return clean[:4] + "-" + clean[5:7]
		}
		// DD-MM-YYYY or DD/MM/YYYY
		if len(clean) >= 10 && (clean[2] == '-' || clean[2] == '/') && (clean[5] == '-' || clean[5] == '/') {
			return clean[6:10] + "-" + clean[3:5]
		}
		layouts := []string{
			time.RFC3339,
			"2006-01-02 15:04:05",
			"2006-01-02 15:04",
			"2006-01-02",
			"02-01-2006",
			"02/01/2006",
			"02 Jan 2006",
		}
		for _, layout := range layouts {
			if t, err := time.Parse(layout, clean); err == nil {
				return t.Format("2006-01")
			}
		}
	}
	wib := time.FixedZone("WIB", 7*3600)
	return time.Now().In(wib).Format("2006-01")
}

func countSessionMeetingsTotal(session *sessiondomain.Session, excludeMeetingID uuid.UUID) int {
	if session == nil {
		return 0
	}
	seen := make(map[uuid.UUID]struct{})
	for _, m := range session.Meetings {
		if excludeMeetingID != uuid.Nil && m.ID == excludeMeetingID {
			continue
		}
		seen[m.ID] = struct{}{}
	}
	for _, p := range session.PertemuanList {
		if excludeMeetingID != uuid.Nil && p.ID == excludeMeetingID {
			continue
		}
		seen[p.ID] = struct{}{}
	}
	return len(seen)
}

func countEarlierSessionMeetingsTotal(session *sessiondomain.Session, currentMeetingID uuid.UUID, currentMeetingNumber int) int {
	if session == nil {
		return 0
	}
	seen := make(map[uuid.UUID]struct{})
	for _, m := range session.Meetings {
		if m.ID == currentMeetingID {
			continue
		}
		if m.MeetingNumber < currentMeetingNumber {
			seen[m.ID] = struct{}{}
		}
	}
	for _, p := range session.PertemuanList {
		if p.ID == currentMeetingID {
			continue
		}
		if p.MeetingNumber < currentMeetingNumber {
			seen[p.ID] = struct{}{}
		}
	}
	return len(seen)
}

func countSessionMeetingsInMonth(session *sessiondomain.Session, targetMonth string, excludeMeetingID uuid.UUID) int {
	if session == nil || targetMonth == "" {
		return 0
	}
	seen := make(map[uuid.UUID]struct{})
	count := 0
	for _, m := range session.Meetings {
		if excludeMeetingID != uuid.Nil && m.ID == excludeMeetingID {
			continue
		}
		if extractYearMonth(m.ScheduledDate) == targetMonth {
			seen[m.ID] = struct{}{}
			count++
		}
	}
	for _, p := range session.PertemuanList {
		if excludeMeetingID != uuid.Nil && p.ID == excludeMeetingID {
			continue
		}
		if _, dup := seen[p.ID]; dup {
			continue
		}
		if extractYearMonth(p.ScheduledDate) == targetMonth {
			seen[p.ID] = struct{}{}
			count++
		}
	}
	return count
}

func countEarlierSessionMeetingsInMonth(session *sessiondomain.Session, targetMonth string, currentMeetingID uuid.UUID, currentMeetingNumber int) int {
	if session == nil || targetMonth == "" {
		return 0
	}
	seen := make(map[uuid.UUID]struct{})
	count := 0
	for _, m := range session.Meetings {
		if m.ID == currentMeetingID {
			continue
		}
		if extractYearMonth(m.ScheduledDate) == targetMonth && m.MeetingNumber < currentMeetingNumber {
			seen[m.ID] = struct{}{}
			count++
		}
	}
	for _, p := range session.PertemuanList {
		if p.ID == currentMeetingID {
			continue
		}
		if _, dup := seen[p.ID]; dup {
			continue
		}
		if extractYearMonth(p.ScheduledDate) == targetMonth && p.MeetingNumber < currentMeetingNumber {
			seen[p.ID] = struct{}{}
			count++
		}
	}
	return count
}

func (u *sessionUsecase) generateUniqueSessionCertificates(ctx context.Context, session *sessiondomain.Session) {
	if session == nil {
		return
	}
	now := time.Now().UTC()
	wib := time.FixedZone("WIB", 7*3600)
	nowWIB := now.In(wib)
	year := nowWIB.Year()
	approvalYearMonth := nowWIB.Format("2006-01")

	sessionPrefix := strings.ToUpper(strings.ReplaceAll(session.ID.String(), "-", ""))
	if len(sessionPrefix) > 4 {
		sessionPrefix = sessionPrefix[:4]
	}
	tCode := certTypeCode(session.Type)

	practUser := session.Practitioner
	if practUser == nil && session.PractitionerID != uuid.Nil {
		practUser, _ = u.userRepo.FindByID(ctx, session.PractitionerID)
	}
	practName := ""
	practNIP := ""
	practJabatan := ""
	practUnitKerja := ""
	if practUser != nil {
		practName = strings.TrimSpace(practUser.FullName)
		practNIP = strings.TrimSpace(practUser.NIP)
		practJabatan = strings.TrimSpace(practUser.Jabatan)
		practUnitKerja = strings.TrimSpace(practUser.UnitKerja)
	}
	title := strings.TrimSpace(session.Title)
	if title == "" {
		title = strings.TrimSpace(session.Topic)
	}
	if title == "" {
		title = fmt.Sprintf("Sesi %s", sessionTypeLabel(session.Type))
	}

	type participantCandidate struct {
		PesertaID     *uuid.UUID
		NIP           string
		Nama          string
		Jabatan       string
		UnitKerja     string
		RecipientRole string // "peserta" | "coach" | "mentor" | "consultant"
		JP            int
	}

	// Hitung JP maksimal yang layak disetujui per orang pada sesi ini (maks 4 JP = 2 pertemuan x 2 JP)
	clampSessionJP := func(raw int) int {
		if raw <= 0 {
			raw = sessiondomain.JPPerMeeting
		}
		if raw > sessiondomain.MaxMonthlyJPPerPerson {
			raw = sessiondomain.MaxMonthlyJPPerPerson
		}
		return raw
	}

	// Hitung JP aktual berdasarkan pertemuan yang selesai (1 pertemuan = 2 JP, maks 2 pertemuan = 4 JP/bulan)
	calcEligibleJPFromMeetings := func(participantNIP string) (int, bool) {
		if len(session.PertemuanList) == 0 && len(session.Meetings) == 0 {
			return 0, false
		}
		cleanNIP := strings.TrimSpace(participantNIP)
		monthCount := make(map[string]int)
		counted := 0
		if len(session.PertemuanList) > 0 {
			for _, p := range session.PertemuanList {
				isEligible := false
				if cleanNIP != "" && len(p.CatatanList) > 0 {
					for _, c := range p.CatatanList {
						if strings.EqualFold(strings.TrimSpace(c.NIP), cleanNIP) &&
							(c.Status == "completed" || c.Status == "verified" || strings.TrimSpace(c.Pembahasan) != "" || strings.TrimSpace(c.Tujuan) != "") {
							isEligible = true
							break
						}
					}
				} else if strings.EqualFold(p.Status, "completed") || strings.EqualFold(p.Status, "lengkap") || len(p.CatatanList) > 0 {
					isEligible = true
				}
				if !isEligible {
					continue
				}
				ym := extractYearMonth(p.ScheduledDate)
				if monthCount[ym] < sessiondomain.MaxMeetingsPerMonth {
					monthCount[ym]++
					counted++
				}
			}
		} else {
			for _, m := range session.Meetings {
				if !strings.EqualFold(m.Status, "completed") && !strings.EqualFold(m.Status, "lengkap") {
					continue
				}
				ym := extractYearMonth(m.ScheduledDate)
				if monthCount[ym] < sessiondomain.MaxMeetingsPerMonth {
					monthCount[ym]++
					counted++
				}
			}
		}
		if counted == 0 {
			return 0, false
		}
		jp := counted * sessiondomain.JPPerMeeting
		if jp > sessiondomain.MaxMonthlyJPPerPerson {
			jp = sessiondomain.MaxMonthlyJPPerPerson
		}
		return jp, true
	}

	candidates := make([]participantCandidate, 0, len(session.PesertaList)+1)
	seenNIPs := make(map[string]struct{})
	maxParticipantJP := 0

	if len(session.PesertaList) > 0 {
		for i := range session.PesertaList {
			p := session.PesertaList[i]
			pNIP := strings.TrimSpace(p.NIP)
			if pNIP == "" {
				continue
			}
			jp, hasMeetings := calcEligibleJPFromMeetings(pNIP)
			if !hasMeetings {
				jp = p.CurrentJP
				if jp <= 0 {
					jp = session.CurrentJP
				}
				if jp <= 0 {
					jp = session.TargetJP
				}
			}
			jp = clampSessionJP(jp)
			if jp > maxParticipantJP {
				maxParticipantJP = jp
			}
			idCopy := p.ID
			seenNIPs[strings.ToLower(pNIP)] = struct{}{}
			candidates = append(candidates, participantCandidate{
				PesertaID:     &idCopy,
				NIP:           pNIP,
				Nama:          strings.TrimSpace(p.Nama),
				Jabatan:       strings.TrimSpace(p.Jabatan),
				UnitKerja:     strings.TrimSpace(p.UnitKerja),
				RecipientRole: "peserta",
				JP:            jp,
			})
		}
	} else if session.Client != nil {
		cNIP := strings.TrimSpace(session.Client.NIP)
		if cNIP == "" {
			cNIP = session.ClientID.String()[:8]
		}
		jp, hasMeetings := calcEligibleJPFromMeetings(cNIP)
		if !hasMeetings {
			jp = session.CurrentJP
			if jp <= 0 {
				jp = session.TargetJP
			}
		}
		jp = clampSessionJP(jp)
		if jp > maxParticipantJP {
			maxParticipantJP = jp
		}
		seenNIPs[strings.ToLower(cNIP)] = struct{}{}
		candidates = append(candidates, participantCandidate{
			NIP:           cNIP,
			Nama:          strings.TrimSpace(session.Client.FullName),
			Jabatan:       strings.TrimSpace(session.Client.Jabatan),
			UnitKerja:     strings.TrimSpace(session.Client.UnitKerja),
			RecipientRole: "peserta",
			JP:            jp,
		})
	}

	// Coach / Mentor / Consultant juga berhak menerima JP & sertifikat saat Verifikator menyetujui sesi
	if practUser != nil {
		targetPractNIP := practNIP
		if targetPractNIP == "" && session.PractitionerID != uuid.Nil {
			targetPractNIP = session.PractitionerID.String()[:8]
		}
		if targetPractNIP != "" {
			if _, exists := seenNIPs[strings.ToLower(targetPractNIP)]; !exists {
				practJP, hasMeetings := calcEligibleJPFromMeetings("")
				if !hasMeetings {
					practJP = session.CurrentJP
					if practJP <= 0 {
						practJP = maxParticipantJP
					}
					if practJP <= 0 {
						practJP = session.TargetJP
					}
				}
				practJP = clampSessionJP(practJP)
				seenNIPs[strings.ToLower(targetPractNIP)] = struct{}{}
				candidates = append(candidates, participantCandidate{
					NIP:           targetPractNIP,
					Nama:          practName,
					Jabatan:       practJabatan,
					UnitKerja:     practUnitKerja,
					RecipientRole: strings.ToLower(practitionerRoleLabel(session.Type)),
					JP:            practJP,
				})
			}
		}
	}

	for idx, cand := range candidates {
		if cand.Nama == "" {
			if cand.RecipientRole != "peserta" {
				cand.Nama = practitionerRoleLabel(session.Type)
			} else {
				cand.Nama = "Peserta CMC"
			}
		}

		// Aturan Resmi: Maksimal 4 JP per orang per bulan lintas seluruh sesi yang disetujui Verifikator.
		// Berlaku untuk Peserta maupun Coach / Mentor / Consultant.
		approvedJP := cand.JP
		if alreadyEarnedJP, errSum := u.sessionRepo.SumApprovedMonthlyJPByNIP(ctx, cand.NIP, approvalYearMonth, session.ID); errSum == nil {
			remainingQuota := sessiondomain.MaxMonthlyJPPerPerson - alreadyEarnedJP
			if remainingQuota <= 0 {
				slog.Info("Skipping certificate issuance: recipient already reached monthly 4 JP cap across sessions",
					"session_id", session.ID,
					"nip", cand.NIP,
					"recipient_role", cand.RecipientRole,
					"month", approvalYearMonth,
					"already_earned_jp", alreadyEarnedJP,
				)
				continue
			}
			if approvedJP > remainingQuota {
				approvedJP = remainingQuota
			}
		}

		// Unique per-recipient code (deterministic prefix + cryptographic random suffix)
		randSuffix := generateShortRandomAlnum(6)
		certCode := fmt.Sprintf("CMC-%d-%s-%s", year, sessionPrefix, randSuffix)
		roleSuffix := fmt.Sprintf("P%02d", idx+1)
		if cand.RecipientRole != "peserta" {
			roleSuffix = "PR"
		}
		certNum := fmt.Sprintf("SER/CMC-%s/%d/%s-%s-%s", tCode, year, sessionPrefix, roleSuffix, randSuffix[:4])

		hashInput := fmt.Sprintf("%s|%s|%s|%s|%s|%d", session.ID.String(), cand.NIP, cand.RecipientRole, certCode, certNum, now.UnixNano())
		sum := sha256.Sum256([]byte(hashInput))
		hashHex := hex.EncodeToString(sum[:])

		cert := &sessiondomain.SessionCertificate{
			ID:                uuid.New(),
			SessionID:         session.ID,
			SessionPesertaID:  cand.PesertaID,
			PesertaNIP:        cand.NIP,
			PesertaNama:       cand.Nama,
			PesertaJabatan:    cand.Jabatan,
			PesertaUnitKerja:  cand.UnitKerja,
			RecipientRole:     cand.RecipientRole,
			CertificateCode:   certCode,
			CertificateNumber: certNum,
			VerificationHash:  hashHex,
			SessionType:       string(session.Type),
			SessionTitle:      title,
			PractitionerName:  practName,
			PractitionerNIP:   practNIP,
			VerifikatorName:   strings.TrimSpace(session.AtasanNama),
			VerifikatorNIP:    strings.TrimSpace(session.AtasanNIP),
			JPEarned:          approvedJP,
			IssuedAt:          now,
			Status:            "VALID",
		}
		if err := u.sessionRepo.UpsertSessionCertificate(ctx, cert); err != nil {
			slog.Warn("Failed to upsert unique recipient certificate", "session_id", session.ID, "nip", cand.NIP, "recipient_role", cand.RecipientRole, "error", err)
		}
	}
}

func (u *sessionUsecase) ListMyCertificates(ctx context.Context, currentUserID uuid.UUID, role userdomain.Role) ([]sessiondomain.SessionCertificate, error) {
	userNIP := ""
	if user, err := u.userRepo.FindByID(ctx, currentUserID); err == nil && user != nil {
		userNIP = strings.TrimSpace(user.NIP)
	}

	// Lazily ensure completed sessions visible to this user have unique per-participant certificates generated
	sessions, err := u.ListUserSessions(ctx, currentUserID, role)
	if err == nil {
		for i := range sessions {
			if sessions[i].Status == sessiondomain.StatusCompleted {
				u.generateUniqueSessionCertificates(ctx, &sessions[i])
			}
		}
	}

	return u.sessionRepo.ListCertificatesForUser(ctx, role.IsAdmin(), currentUserID, userNIP)
}

func (u *sessionUsecase) ListSessionCertificates(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) ([]sessiondomain.SessionCertificate, error) {
	session, err := u.GetSession(ctx, sessionID, currentUserID, role)
	if err != nil {
		return nil, err
	}
	if session.Status == sessiondomain.StatusCompleted {
		u.generateUniqueSessionCertificates(ctx, session)
	}
	return u.sessionRepo.ListCertificatesBySession(ctx, sessionID)
}

func (u *sessionUsecase) VerifyCertificateByCode(ctx context.Context, code string) (*sessiondomain.SessionCertificate, error) {
	return u.sessionRepo.FindCertificateByCodeAndTrackScan(ctx, code)
}

func (u *sessionUsecase) GetMyJPSummary(ctx context.Context, currentUserID uuid.UUID, role userdomain.Role, year int, yearMonth string) (*sessiondomain.EmployeeJPSummary, error) {
	user, err := u.userRepo.FindByID(ctx, currentUserID)
	if err != nil || user == nil {
		return nil, sharederrors.ErrUnauthorized
	}

	// Lazily ensure completed sessions involving this user (as Peserta or Practitioner) have certificates persisted
	if sessions, errList := u.ListUserSessions(ctx, currentUserID, role); errList == nil {
		for i := range sessions {
			if sessions[i].Status == sessiondomain.StatusCompleted {
				u.generateUniqueSessionCertificates(ctx, &sessions[i])
			}
		}
	}

	summary, err := u.sessionRepo.GetEmployeeJPSummaryByNIP(ctx, strings.TrimSpace(user.NIP), year, yearMonth)
	if err != nil {
		return nil, err
	}
	if summary.Nama == "" {
		summary.Nama = strings.TrimSpace(user.FullName)
	}
	return summary, nil
}

func (u *sessionUsecase) GetEmployeeJPSummaryByNIP(ctx context.Context, nip string, year int, yearMonth string) (*sessiondomain.EmployeeJPSummary, error) {
	cleanNIP := strings.TrimSpace(nip)
	if cleanNIP == "" {
		return nil, fmt.Errorf("%w: NIP pegawai wajib diisi", sharederrors.ErrBadRequest)
	}
	summary, err := u.sessionRepo.GetEmployeeJPSummaryByNIP(ctx, cleanNIP, year, yearMonth)
	if err != nil {
		return nil, err
	}
	if summary.Nama == "" {
		if user, errU := u.userRepo.FindByNIP(ctx, cleanNIP); errU == nil && user != nil {
			summary.Nama = strings.TrimSpace(user.FullName)
		}
	}
	return summary, nil
}

func (u *sessionUsecase) ResendNotification(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID) error {
	session, err := u.sessionRepo.FindByID(ctx, sessionID)
	if err != nil {
		return err
	}

	isAllowed := session.ClientID == currentUserID || session.PractitionerID == currentUserID
	if !isAllowed {
		for _, p := range session.PesertaList {
			if p.UserID != nil && *p.UserID == currentUserID {
				isAllowed = true
				break
			}
		}
	}
	if !isAllowed {
		return sharederrors.ErrForbidden
	}

	slog.Info("Notification reminder resent", "session_id", sessionID, "practitioner_id", session.PractitionerID, "status", session.Status)

	pRoleLabel := practitionerRoleLabel(session.Type)
	notifTitle := "Notifikasi Pengingat Dikirim Ulang"
	notifDesc := "Notifikasi pengingat pelaksanaan sesi dikirim ulang kepada pihak terkait."
	switch session.Status {
	case sessiondomain.StatusAwaitingPractitioner:
		notifTitle = fmt.Sprintf("Pengingat Verifikasi %s Dikirim Ulang", pRoleLabel)
		notifDesc = fmt.Sprintf("Pengingat verifikasi kesediaan sesi \"%s\" dikirim ulang kepada %s agar dapat segera diterima atau ditolak dengan catatan.", session.Title, pRoleLabel)
	case sessiondomain.StatusAwaitingParticipantResult:
		notifTitle = fmt.Sprintf("Pengingat Pengisian Hasil %s Dikirim Ulang", sessionTypeLabel(session.Type))
		notifDesc = fmt.Sprintf("Pengingat pengisian Hasil %s untuk sesi \"%s\" dikirim ulang kepada Peserta agar dapat segera diverifikasi oleh Verifikator.", sessionTypeLabel(session.Type), session.Title)
	case sessiondomain.StatusPending:
		notifTitle = "Pengingat Verifikasi Verifikator Dikirim Ulang"
		notifDesc = fmt.Sprintf("Pengingat persetujuan dan penerbitan sertifikat untuk sesi \"%s\" dikirim ulang kepada Verifikator.", session.Title)
	}

	u.recordActivity(
		ctx,
		session,
		nil,
		currentUserID,
		userdomain.RolePegawai,
		"",
		sessiondomain.ActivityCatPelaksanaan,
		"notification_resent",
		notifTitle,
		notifDesc,
		"session",
		session.ID.String(),
		session.Title,
		map[string]interface{}{
			"status": session.Status,
		},
	)

	if u.eventPublisher != nil {
		evt := map[string]interface{}{
			"event_id":        uuid.New(),
			"session_id":      sessionID,
			"practitioner_id": session.PractitionerID,
			"client_id":       currentUserID,
			"timestamp":       time.Now().UTC(),
		}
		_ = u.eventPublisher.PublishEvent(ctx, "session.reminder_sent", evt)
	}

	return nil
}

// -------------------------------------------------------------
// Persistent Real-Time User Notifications & User Activity Log
// -------------------------------------------------------------

func (u *sessionUsecase) resolveUserNIP(ctx context.Context, currentUserID uuid.UUID) string {
	if currentUserID == uuid.Nil {
		return ""
	}
	if user, err := u.userRepo.FindByID(ctx, currentUserID); err == nil && user != nil {
		return strings.TrimSpace(user.NIP)
	}
	return ""
}

func (u *sessionUsecase) ResolveNotificationIdentity(ctx context.Context, currentUserID uuid.UUID) (string, int64, error) {
	nip := u.resolveUserNIP(ctx, currentUserID)
	_, unread, _, err := u.sessionRepo.ListUserNotifications(ctx, currentUserID, nip, "unread", "", 1)
	if err != nil {
		return nip, 0, err
	}
	return nip, unread, nil
}

func (u *sessionUsecase) ListUserNotifications(
	ctx context.Context,
	currentUserID uuid.UUID,
	status string,
	category string,
	limit int,
) (*sessiondomain.NotificationListResult, error) {
	nip := u.resolveUserNIP(ctx, currentUserID)
	items, unreadCount, totalCount, err := u.sessionRepo.ListUserNotifications(ctx, currentUserID, nip, status, category, limit)
	if err != nil {
		return nil, err
	}
	return &sessiondomain.NotificationListResult{
		Items:       items,
		UnreadCount: unreadCount,
		TotalCount:  totalCount,
	}, nil
}

func (u *sessionUsecase) MarkNotificationRead(
	ctx context.Context,
	notificationID uuid.UUID,
	currentUserID uuid.UUID,
) (*sessiondomain.UserNotification, error) {
	nip := u.resolveUserNIP(ctx, currentUserID)
	return u.sessionRepo.MarkNotificationRead(ctx, notificationID, currentUserID, nip)
}

func (u *sessionUsecase) MarkAllNotificationsRead(ctx context.Context, currentUserID uuid.UUID) (int64, error) {
	nip := u.resolveUserNIP(ctx, currentUserID)
	return u.sessionRepo.MarkAllNotificationsRead(ctx, currentUserID, nip)
}

func (u *sessionUsecase) ListUserActivityLogs(
	ctx context.Context,
	currentUserID uuid.UUID,
	role userdomain.Role,
	scope string,
	category string,
	limit int,
) ([]sessiondomain.UserActivityLogItem, error) {
	nip := u.resolveUserNIP(ctx, currentUserID)
	return u.sessionRepo.ListUserActivityLogs(ctx, role.IsAdmin(), currentUserID, nip, scope, category, limit)
}
