package unit_test

import (
	"context"
	"testing"

	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"go.uber.org/mock/gomock"

	sessiondomain "github.com/kalanara/cmc-backend/internal/modules/session/domain"
	sessionrealtime "github.com/kalanara/cmc-backend/internal/modules/session/realtime"
	sessionusecase "github.com/kalanara/cmc-backend/internal/modules/session/usecase"
	userdomain "github.com/kalanara/cmc-backend/internal/modules/user/domain"
	sharederrors "github.com/kalanara/cmc-backend/internal/shared/domain"
	"github.com/kalanara/cmc-backend/test/mocks"
)

func TestSessionUsecase_BookSession_Success(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	clientID := uuid.New()
	practitionerID := uuid.New()

	client := &userdomain.User{
		ID:   clientID,
		Role: userdomain.RoleClient,
	}

	practitioner := &userdomain.User{
		ID:   practitionerID,
		Role: userdomain.RoleCoach,
	}

	mockUserRepo.EXPECT().FindByID(ctx, clientID).Return(client, nil)
	mockUserRepo.EXPECT().FindByID(ctx, practitionerID).Return(practitioner, nil)
	mockSessionRepo.EXPECT().Create(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, session *sessiondomain.Session) error {
		assert.Equal(t, clientID, session.ClientID)
		assert.Equal(t, practitionerID, session.PractitionerID)
		assert.Equal(t, sessiondomain.TypeCoaching, session.Type)
		assert.Equal(t, sessiondomain.StatusAwaitingPractitioner, session.Status)
		assert.NotEmpty(t, session.Token)
		assert.True(t, len(session.Token) > 5)
		return nil
	})
	mockSessionRepo.EXPECT().AddPeserta(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().AddPertemuan(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	input := sessiondomain.BookSessionInput{
		PractitionerID: &practitionerID,
		Type:           sessiondomain.TypeCoaching,
		Title:          "Akselerasi Kinerja 2026",
		Topic:          "Kinerja",
		Objective:      "Pencapaian KPI",
	}

	session, err := usecase.BookSession(ctx, clientID, input)
	require.NoError(t, err)
	require.NotNil(t, session)
	assert.Equal(t, "Akselerasi Kinerja 2026", session.Title)
}

func TestSessionUsecase_BookSession_ClientNotFound(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	clientID := uuid.New()

	mockUserRepo.EXPECT().FindByID(ctx, clientID).Return(nil, sharederrors.ErrUserNotFound)

	testPractitionerID := uuid.New()
	input := sessiondomain.BookSessionInput{
		PractitionerID: &testPractitionerID,
		Type:           sessiondomain.TypeCoaching,
		Title:          "Akselerasi Kinerja",
	}

	_, err := usecase.BookSession(ctx, clientID, input)
	require.Error(t, err)
	assert.Equal(t, sharederrors.ErrUserNotFound, err)
}

func TestSessionUsecase_BookSession_PractitionerRoleMismatch(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	clientID := uuid.New()
	practitionerID := uuid.New()

	client := &userdomain.User{ID: clientID, Role: userdomain.RoleClient}
	// User is a coach, but request is for mentoring
	practitioner := &userdomain.User{ID: practitionerID, Role: userdomain.RoleCoach}

	mockUserRepo.EXPECT().FindByID(ctx, clientID).Return(client, nil)
	mockUserRepo.EXPECT().FindByID(ctx, practitionerID).Return(practitioner, nil)

	input := sessiondomain.BookSessionInput{
		PractitionerID: &practitionerID,
		Type:           sessiondomain.TypeMentoring, // requires RoleMentor
		Title:          "Mentoring Karier",
	}

	_, err := usecase.BookSession(ctx, clientID, input)
	require.Error(t, err)
	assert.Equal(t, sharederrors.ErrPractitionerNotFound, err)
}

func TestSessionUsecase_GetSession_Forbidden(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	clientID := uuid.New()
	practitionerID := uuid.New()
	unrelatedUserID := uuid.New()

	session := &sessiondomain.Session{
		ID:             sessionID,
		ClientID:       clientID,
		PractitionerID: practitionerID,
	}

	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, unrelatedUserID).Return(&userdomain.User{ID: unrelatedUserID, NIP: "99999999"}, nil)

	// An unrelated client attempts to view the session
	_, err := usecase.GetSession(ctx, sessionID, unrelatedUserID, userdomain.RoleClient)
	require.Error(t, err)
	assert.Equal(t, sharederrors.ErrForbidden, err)
}

func TestSessionUsecase_AddMeeting_NormalizesMeetingType(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	coachID := uuid.New()

	session := &sessiondomain.Session{
		ID:             sessionID,
		PractitionerID: coachID,
		Status:         sessiondomain.StatusConfirmed,
	}

	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockSessionRepo.EXPECT().AddMeeting(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, m *sessiondomain.Meeting) error {
		// "offline" should be normalized to "Luring"
		assert.Equal(t, "Luring", m.MeetingType)
		assert.Equal(t, 2, m.JPCollected)
		assert.Equal(t, "draft", m.Status)
		return nil
	})
	mockSessionRepo.EXPECT().AddPertemuan(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	input := sessiondomain.AddMeetingInput{
		Title:       "Pertemuan Tatap Muka",
		MeetingType: "offline",
	}

	meeting, err := usecase.AddMeeting(ctx, sessionID, coachID, userdomain.RoleCoach, input)
	require.NoError(t, err)
	require.NotNil(t, meeting)
	assert.Equal(t, "Luring", meeting.MeetingType)
}

func TestSessionUsecase_AddMeeting_RequiresSessionVerified(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	coachID := uuid.New()

	// Session with status 'pending' (not yet verified by atasan)
	session := &sessiondomain.Session{
		ID:             sessionID,
		PractitionerID: coachID,
		Status:         sessiondomain.StatusPending,
	}

	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)

	input := sessiondomain.AddMeetingInput{
		Title:       "Pertemuan 1",
		MeetingType: "Luring",
	}

	meeting, err := usecase.AddMeeting(ctx, sessionID, coachID, userdomain.RoleCoach, input)
	require.Error(t, err)
	require.Nil(t, meeting)
	assert.ErrorIs(t, err, sharederrors.ErrSessionNotVerified)
}

func TestSessionUsecase_UpdateStatus_Success(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	atasanID := uuid.New()
	atasanNIP := "198406202006041004"

	session := &sessiondomain.Session{
		ID:        sessionID,
		AtasanNIP: atasanNIP,
		Status:    sessiondomain.StatusPending,
	}

	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, atasanID).Return(&userdomain.User{ID: atasanID, NIP: atasanNIP}, nil)
	mockSessionRepo.EXPECT().UpdateStatus(ctx, sessionID, sessiondomain.StatusConfirmed, "Disetujui").Return(nil)
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	input := sessiondomain.UpdateSessionStatusInput{
		Status: sessiondomain.StatusConfirmed,
		Notes:  "Disetujui",
	}

	err := usecase.UpdateStatus(ctx, sessionID, atasanID, userdomain.RoleClient, input)
	require.NoError(t, err)
}

func TestSessionUsecase_UpdateStatus_ForbiddenForNonAtasan(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	clientID := uuid.New()
	clientNIP := "199403302025052001"

	session := &sessiondomain.Session{
		ID:        sessionID,
		ClientID:  clientID,
		AtasanNIP: "198406202006041004",
		Status:    sessiondomain.StatusPending,
	}

	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, clientID).Return(&userdomain.User{ID: clientID, NIP: clientNIP}, nil)

	input := sessiondomain.UpdateSessionStatusInput{
		Status: sessiondomain.StatusConfirmed,
		Notes:  "Mencoba menyetujui sendiri",
	}

	err := usecase.UpdateStatus(ctx, sessionID, clientID, userdomain.RoleClient, input)
	require.Error(t, err)
	assert.Equal(t, sharederrors.ErrForbidden, err)
}

func TestSessionUsecase_ResendNotification_Success(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	clientID := uuid.New()
	coachID := uuid.New()

	session := &sessiondomain.Session{
		ID:             sessionID,
		ClientID:       clientID,
		PractitionerID: coachID,
		Status:         sessiondomain.StatusPending,
	}

	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	err := usecase.ResendNotification(ctx, sessionID, clientID)
	require.NoError(t, err)
}

func TestSessionUsecase_ListUserSessions_ClientAndCoach(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	userID := uuid.New()
	userNIP := "198406202006041004"

	mockUserRepo.EXPECT().FindByID(ctx, userID).Return(&userdomain.User{ID: userID, NIP: userNIP}, nil)
	mockSessionRepo.EXPECT().FindByInvolvement(ctx, userID, userNIP).Return([]sessiondomain.Session{{Title: "Involved Session"}}, nil)
	sessions, err := usecase.ListUserSessions(ctx, userID, userdomain.RoleClient)
	require.NoError(t, err)
	assert.Len(t, sessions, 1)
}

func TestSessionUsecase_SaveCatatanPertemuan_AllowedForParticipantAndForbiddenForPractitionerOrOutsider(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	pertemuanID := uuid.New()
	coachID := uuid.New()
	pesertaID := uuid.New()
	outsiderID := uuid.New()

	session := &sessiondomain.Session{
		ID:             sessionID,
		Type:           sessiondomain.TypeCoaching,
		PractitionerID: coachID,
		Status:         sessiondomain.StatusConfirmed,
		PesertaList: []sessiondomain.SessionPeserta{
			{ID: uuid.New(), UserID: &pesertaID, NIP: "199403302025052001", Nama: "Peserta A"},
		},
		PertemuanList: []sessiondomain.SessionPertemuan{
			{ID: pertemuanID, SessionID: sessionID, MeetingNumber: 1, Title: "Pertemuan 1", Status: "scheduled"},
		},
	}

	// 1. Peserta biasa (bukan Moderator) TIDAK dapat mengisi catatan pertemuan (QC Row 12 -> ErrForbidden)
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, pesertaID).Return(&userdomain.User{
		ID:       pesertaID,
		NIP:      "199403302025052001",
		FullName: "Peserta A",
	}, nil)

	_, err := usecase.SaveCatatanPertemuan(ctx, sessionID, pesertaID, userdomain.RolePegawai, sessiondomain.CatatPertemuanPesertaInput{
		PertemuanKe: 1,
		NIP:         "199403302025052001",
		Nama:        "Peserta A",
		Pembahasan:  "Peserta mencoba mencatat hasil pertemuan 1",
	})
	require.Error(t, err)
	assert.ErrorIs(t, err, sharederrors.ErrForbidden)

	// 2. Coach/Practitioner sesi ini DAPAT mengisi dan melengkapi catatan pertemuan peserta (QC Row 12)
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, coachID).Return(&userdomain.User{
		ID:       coachID,
		NIP:      "198904122014031002",
		FullName: "Coach Budi",
	}, nil)
	mockSessionRepo.EXPECT().UpdatePertemuan(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().SumCommittedMonthlyJPByNIP(ctx, gomock.Any(), gomock.Any(), sessionID, gomock.Any()).Return(0, nil).AnyTimes()
	mockSessionRepo.EXPECT().SaveCatatanPertemuan(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	coachCatatan, err := usecase.SaveCatatanPertemuan(ctx, sessionID, coachID, userdomain.RolePegawai, sessiondomain.CatatPertemuanPesertaInput{
		PertemuanKe: 1,
		NIP:         "199403302025052001",
		Nama:        "Peserta A",
		Pembahasan:  "Coach melengkapi catatan pertemuan peserta",
	})
	require.NoError(t, err)
	require.NotNil(t, coachCatatan)
	assert.Equal(t, "199403302025052001", coachCatatan.NIP)

	// 3. Outsider (bukan Peserta) tetap ErrForbidden
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, outsiderID).Return(&userdomain.User{
		ID:       outsiderID,
		NIP:      "199999999999999999",
		FullName: "Orang Luar",
	}, nil)

	_, err = usecase.SaveCatatanPertemuan(ctx, sessionID, outsiderID, userdomain.RolePegawai, sessiondomain.CatatPertemuanPesertaInput{
		PertemuanKe: 1,
		NIP:         "199403302025052001",
		Nama:        "Peserta A",
		Pembahasan:  "Mencoba mengisi laporan peserta",
	})
	require.Error(t, err)
	assert.ErrorIs(t, err, sharederrors.ErrForbidden)
}

func TestSessionUsecase_SaveCatatanPertemuan_ForbiddenForOtherParticipantNIP(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	pesertaAUserID := uuid.New()
	pesertaBUserID := uuid.New()

	session := &sessiondomain.Session{
		ID:     sessionID,
		Status: sessiondomain.StatusConfirmed,
		PesertaList: []sessiondomain.SessionPeserta{
			{ID: uuid.New(), UserID: &pesertaAUserID, NIP: "199001012015031001", Nama: "Peserta A"},
			{ID: uuid.New(), UserID: &pesertaBUserID, NIP: "199202022016032002", Nama: "Peserta B"},
		},
	}

	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, pesertaAUserID).Return(&userdomain.User{
		ID:       pesertaAUserID,
		NIP:      "199001012015031001",
		FullName: "Peserta A",
	}, nil)

	// Peserta A tries to save report under Peserta B's NIP
	_, err := usecase.SaveCatatanPertemuan(ctx, sessionID, pesertaAUserID, userdomain.RolePegawai, sessiondomain.CatatPertemuanPesertaInput{
		PertemuanKe: 1,
		NIP:         "199202022016032002",
		Nama:        "Peserta B",
		Pembahasan:  "Mencoba mengisi laporan milik peserta lain",
	})
	require.Error(t, err)
	assert.ErrorIs(t, err, sharederrors.ErrForbidden)
}

func TestSessionUsecase_SaveCatatanPertemuan_SuccessForOwnParticipant(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	pesertaAUserID := uuid.New()
	pesertaARecordID := uuid.New()

	pertemuanID := uuid.New()
	session := &sessiondomain.Session{
		ID:     sessionID,
		Status: sessiondomain.StatusConfirmed,
		PesertaList: []sessiondomain.SessionPeserta{
			{ID: pesertaARecordID, UserID: &pesertaAUserID, NIP: "199001012015031001", Nama: "Peserta A", IsModerator: true},
		},
		PertemuanList: []sessiondomain.SessionPertemuan{
			{ID: pertemuanID, SessionID: sessionID, MeetingNumber: 1, Title: "Pertemuan 1", Status: "draft"},
		},
	}

	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, pesertaAUserID).Return(&userdomain.User{
		ID:       pesertaAUserID,
		NIP:      "199001012015031001",
		FullName: "Peserta A",
	}, nil)
	mockSessionRepo.EXPECT().UpdatePertemuan(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().SumCommittedMonthlyJPByNIP(ctx, gomock.Any(), gomock.Any(), sessionID, gomock.Any()).Return(0, nil).AnyTimes()
	mockSessionRepo.EXPECT().SaveCatatanPertemuan(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, c *sessiondomain.SessionPertemuanPesertaCatatan) error {
		assert.Equal(t, "199001012015031001", c.NIP)
		require.NotNil(t, c.SessionPesertaID)
		assert.Equal(t, pesertaARecordID, *c.SessionPesertaID)
		return nil
	})
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	catatan, err := usecase.SaveCatatanPertemuan(ctx, sessionID, pesertaAUserID, userdomain.RolePegawai, sessiondomain.CatatPertemuanPesertaInput{
		PertemuanKe: 1,
		NIP:         "199001012015031001",
		Nama:        "Peserta A",
		Tanggal:     "2026-12-01",
		Pembahasan:  "Laporan pertemuan sendiri",
	})
	require.NoError(t, err)
	require.NotNil(t, catatan)
	assert.Equal(t, "199001012015031001", catatan.NIP)
}

func TestSessionUsecase_SaveCatatanPertemuan_RequiresExistingMeeting(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	pesertaAUserID := uuid.New()

	session := &sessiondomain.Session{
		ID:     sessionID,
		Status: sessiondomain.StatusConfirmed,
		PesertaList: []sessiondomain.SessionPeserta{
			{ID: uuid.New(), UserID: &pesertaAUserID, NIP: "199001012015031001", Nama: "Peserta A", IsModerator: true},
		},
		PertemuanList: []sessiondomain.SessionPertemuan{}, // belum ada pertemuan
	}

	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, pesertaAUserID).Return(&userdomain.User{
		ID:       pesertaAUserID,
		NIP:      "199001012015031001",
		FullName: "Peserta A",
	}, nil)

	_, err := usecase.SaveCatatanPertemuan(ctx, sessionID, pesertaAUserID, userdomain.RolePegawai, sessiondomain.CatatPertemuanPesertaInput{
		PertemuanKe: 1,
		NIP:         "199001012015031001",
		Nama:        "Peserta A",
		Pembahasan:  "Mencoba mengisi sebelum pertemuan dibuat",
	})
	require.Error(t, err)
	assert.ErrorIs(t, err, sharederrors.ErrBadRequest)
}

func TestSessionUsecase_AddMeeting_AllowedForParticipantAndForbiddenForOutsider(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	pesertaID := uuid.New()
	coachID := uuid.New()
	outsiderID := uuid.New()

	session := &sessiondomain.Session{
		ID:             sessionID,
		ClientID:       pesertaID,
		PractitionerID: coachID,
		Status:         sessiondomain.StatusConfirmed,
		PesertaList: []sessiondomain.SessionPeserta{
			{ID: uuid.New(), UserID: &pesertaID, NIP: "199001012015031001", Nama: "Peserta Biasa", IsModerator: false},
		},
	}

	// 1. Peserta terdaftar pada sesi dapat menambahkan pertemuan
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, pesertaID).Return(&userdomain.User{
		ID:   pesertaID,
		NIP:  "199001012015031001",
		Role: userdomain.RolePegawai,
	}, nil)
	mockSessionRepo.EXPECT().AddPertemuan(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().AddMeeting(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	meeting, err := usecase.AddMeeting(ctx, sessionID, pesertaID, userdomain.RolePegawai, sessiondomain.AddMeetingInput{
		Title:       "Pertemuan 1",
		MeetingType: "Luring",
	})
	require.NoError(t, err)
	require.NotNil(t, meeting)

	// 2. Outsider tetap ErrForbidden
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, outsiderID).Return(&userdomain.User{
		ID:   outsiderID,
		NIP:  "199999999999999999",
		Role: userdomain.RolePegawai,
	}, nil)

	_, err = usecase.AddMeeting(ctx, sessionID, outsiderID, userdomain.RolePegawai, sessiondomain.AddMeetingInput{
		Title:       "Pertemuan 2",
		MeetingType: "Luring",
	})
	require.Error(t, err)
	assert.ErrorIs(t, err, sharederrors.ErrForbidden)
}

func TestSessionUsecase_SubmitHasilCoaching_ForwardsToVerifikator(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	pesertaID := uuid.New()
	coachID := uuid.New()

	pesertaUser := &userdomain.User{
		ID:       pesertaID,
		NIP:      "199001012015031001",
		FullName: "Peserta ASN",
		Role:     userdomain.RolePegawai,
	}
	coachUser := &userdomain.User{
		ID:       coachID,
		NIP:      "198001012005011001",
		FullName: "Coach Utama",
		Role:     userdomain.RolePegawai,
	}
	session := &sessiondomain.Session{
		ID:             sessionID,
		ClientID:       pesertaID,
		Client:         pesertaUser,
		PractitionerID: coachID,
		Practitioner:   coachUser,
		AtasanNIP:      "197501011999031001",
		AtasanNama:     "Dr. Verifikator",
		Type:           sessiondomain.TypeCoaching,
		Status:         sessiondomain.StatusAwaitingParticipantResult,
		Title:          "Coaching Kepemimpinan",
		PesertaList: []sessiondomain.SessionPeserta{
			{ID: uuid.New(), UserID: &pesertaID, NIP: pesertaUser.NIP, Nama: pesertaUser.FullName},
		},
	}

	var savedLog *sessiondomain.SessionActivityLog
	var savedNotifs []sessiondomain.UserNotification

	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, pesertaID).Return(pesertaUser, nil)
	mockSessionRepo.EXPECT().SavePesertaHasilCoaching(ctx, sessionID, pesertaUser.NIP, "Mampu menyusun rencana aksi kepemimpinan", "Implementasi SOP baru di unit", "Peningkatan kecepatan layanan 20%", gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().Update(ctx, gomock.Any()).DoAndReturn(func(_ context.Context, s *sessiondomain.Session) error {
		assert.Equal(t, sessiondomain.StatusPending, s.Status)
		assert.Equal(t, "Mampu menyusun rencana aksi kepemimpinan", s.HasilCoaching)
		assert.Equal(t, "Implementasi SOP baru di unit", s.HasilTindakLanjut)
		assert.Equal(t, "Peserta ASN", s.HasilSubmittedBy)
		return nil
	})
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).DoAndReturn(func(_ context.Context, l *sessiondomain.SessionActivityLog) error {
		savedLog = l
		return nil
	})
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).DoAndReturn(func(_ context.Context, notifs []sessiondomain.UserNotification) error {
		savedNotifs = append(savedNotifs, notifs...)
		return nil
	})
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)

	updated, err := usecase.SubmitHasilCoaching(ctx, sessionID, pesertaID, userdomain.RolePegawai, sessiondomain.SubmitHasilCoachingInput{
		HasilCoaching:      "Mampu menyusun rencana aksi kepemimpinan",
		HasilTindakLanjut:  "Implementasi SOP baru di unit",
		HasilDampakKinerja: "Peningkatan kecepatan layanan 20%",
	})
	require.NoError(t, err)
	require.NotNil(t, updated)
	assert.Equal(t, sessiondomain.StatusPending, updated.Status)
	require.NotNil(t, savedLog)
	assert.Equal(t, "hasil_coaching_submitted", savedLog.Action)
	require.GreaterOrEqual(t, len(savedNotifs), 2) // Coach + Verifikator
}

func TestSessionUsecase_AddMeeting_AllowedForSessionModerator(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	moderatorUserID := uuid.New()
	coachID := uuid.New()

	session := &sessiondomain.Session{
		ID:             sessionID,
		ClientID:       moderatorUserID,
		PractitionerID: coachID,
		Status:         sessiondomain.StatusConfirmed,
		PesertaList: []sessiondomain.SessionPeserta{
			{ID: uuid.New(), UserID: &moderatorUserID, NIP: "199001012015031001", Nama: "Peserta Moderator", IsModerator: true},
		},
	}

	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, moderatorUserID).Return(&userdomain.User{
		ID:   moderatorUserID,
		NIP:  "199001012015031001",
		Role: userdomain.RolePegawai,
	}, nil)
	mockSessionRepo.EXPECT().AddMeeting(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().AddPertemuan(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	meeting, err := usecase.AddMeeting(ctx, sessionID, moderatorUserID, userdomain.RolePegawai, sessiondomain.AddMeetingInput{
		Title:       "Pertemuan oleh Moderator",
		MeetingType: "Daring",
	})
	require.NoError(t, err)
	require.NotNil(t, meeting)
	assert.Equal(t, "Pertemuan oleh Moderator", meeting.Title)
}

func TestSessionUsecase_SetModerator_OnlyPractitionerOrAdmin(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	coachID := uuid.New()
	pesertaUserID := uuid.New()
	pesertaRecordID := uuid.New()

	session := &sessiondomain.Session{
		ID:             sessionID,
		PractitionerID: coachID,
		Status:         sessiondomain.StatusConfirmed,
		PesertaList: []sessiondomain.SessionPeserta{
			{ID: pesertaRecordID, UserID: &pesertaUserID, NIP: "199001012015031001", Nama: "Peserta A"},
		},
	}

	// 1. Peserta mencoba menunjuk moderator -> ditolak Forbidden
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, pesertaUserID).Return(&userdomain.User{ID: pesertaUserID, NIP: "199001012015031001"}, nil)
	_, err := usecase.SetModerator(ctx, sessionID, pesertaUserID, userdomain.RolePegawai, &pesertaRecordID)
	require.Error(t, err)
	assert.ErrorIs(t, err, sharederrors.ErrForbidden)

	// 2. Coach menunjuk Peserta A sebagai moderator sesi ini -> berhasil
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, coachID).Return(&userdomain.User{ID: coachID, NIP: "198001012005011001"}, nil)
	mockSessionRepo.EXPECT().SetModerator(ctx, sessionID, &pesertaRecordID).Return(nil)
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	updated, err := usecase.SetModerator(ctx, sessionID, coachID, userdomain.RolePegawai, &pesertaRecordID)
	require.NoError(t, err)
	require.NotNil(t, updated)
}

func TestSessionUsecase_UpdateStatus_ModeratorCanSubmitToVerifikator(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	coachID := uuid.New()
	moderatorID := uuid.New()
	regularPesertaID := uuid.New()

	session := &sessiondomain.Session{
		ID:             sessionID,
		PractitionerID: coachID,
		Status:         sessiondomain.StatusConfirmed,
		PesertaList: []sessiondomain.SessionPeserta{
			{ID: uuid.New(), UserID: &moderatorID, NIP: "199001012015031001", Nama: "Moderator", IsModerator: true},
			{ID: uuid.New(), UserID: &regularPesertaID, NIP: "199202022016032002", Nama: "Peserta Biasa", IsModerator: false},
		},
	}

	// 1. Peserta terdaftar (Coachee) kini DAPAT menandai sesi selesai (QC Row 20)
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, regularPesertaID).Return(&userdomain.User{ID: regularPesertaID, NIP: "199202022016032002"}, nil)
	mockSessionRepo.EXPECT().UpdateStatus(ctx, sessionID, sessiondomain.StatusPending, "Mencoba menyelesaikan sesi").Return(nil)
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()
	err := usecase.UpdateStatus(ctx, sessionID, regularPesertaID, userdomain.RolePegawai, sessiondomain.UpdateSessionStatusInput{
		Status: sessiondomain.StatusPending,
		Notes:  "Mencoba menyelesaikan sesi",
	})
	require.NoError(t, err)

	// 2. Moderator sesi ini menandai sesi selesai (pending ke verifikator) -> Berhasil
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, moderatorID).Return(&userdomain.User{ID: moderatorID, NIP: "199001012015031001"}, nil)
	mockSessionRepo.EXPECT().UpdateStatus(ctx, sessionID, sessiondomain.StatusPending, "Diajukan oleh Moderator").Return(nil)
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()
	err = usecase.UpdateStatus(ctx, sessionID, moderatorID, userdomain.RolePegawai, sessiondomain.UpdateSessionStatusInput{
		Status: sessiondomain.StatusPending,
		Notes:  "Diajukan oleh Moderator",
	})
	require.NoError(t, err)
}

func TestSessionUsecase_UpdateStatus_VerifikatorEarlyApprovalAndCancelGuards(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	coachID := uuid.New()
	verifikatorID := uuid.New()
	pesertaID := uuid.New()

	session := &sessiondomain.Session{
		ID:             sessionID,
		ClientID:       pesertaID,
		PractitionerID: coachID,
		AtasanNIP:      "197501011999031001",
		Status:         sessiondomain.StatusConfirmed, // belum ditandai selesai (pending)
		PesertaList: []sessiondomain.SessionPeserta{
			{ID: uuid.New(), UserID: &pesertaID, NIP: "199001012015031001", Nama: "Peserta", IsModerator: true},
		},
		PertemuanList: []sessiondomain.SessionPertemuan{
			{ID: uuid.New(), SessionID: sessionID, MeetingNumber: 1, Title: "Pertemuan 1", Status: "completed"},
		},
	}

	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().UpsertSessionCertificate(ctx, gomock.Any()).Return(nil).AnyTimes()

	// 1. Verifikator menyetujui lebih awal (confirmed -> completed) -> Berhasil
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, verifikatorID).Return(&userdomain.User{ID: verifikatorID, NIP: "197501011999031001"}, nil)
	mockUserRepo.EXPECT().FindByID(ctx, coachID).Return(&userdomain.User{ID: coachID, NIP: "198001012005011001", FullName: "Coach"}, nil).Times(1)
	mockSessionRepo.EXPECT().UpdateStatus(ctx, sessionID, sessiondomain.StatusCompleted, "Disetujui lebih awal").Return(nil)
	mockSessionRepo.EXPECT().SumApprovedMonthlyJPByNIP(ctx, gomock.Any(), gomock.Any(), sessionID).Return(0, nil).AnyTimes()
	err := usecase.UpdateStatus(ctx, sessionID, verifikatorID, userdomain.RolePegawai, sessiondomain.UpdateSessionStatusInput{
		Status: sessiondomain.StatusCompleted,
		Notes:  "Disetujui lebih awal",
	})
	require.NoError(t, err)

	// 2. Peserta (termasuk Moderator) mencoba membatalkan sesi -> Ditolak Forbidden
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, pesertaID).Return(&userdomain.User{ID: pesertaID, NIP: "199001012015031001"}, nil)
	err = usecase.UpdateStatus(ctx, sessionID, pesertaID, userdomain.RolePegawai, sessiondomain.UpdateSessionStatusInput{
		Status: sessiondomain.StatusCancelled,
		Notes:  "Peserta coba batal",
	})
	require.Error(t, err)
	assert.ErrorIs(t, err, sharederrors.ErrForbidden)

	// 3. Coach membatalkan sesi -> Berhasil
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, coachID).Return(&userdomain.User{ID: coachID, NIP: "198001012005011001"}, nil)
	mockSessionRepo.EXPECT().UpdateStatus(ctx, sessionID, sessiondomain.StatusCancelled, "Tidak sesuai").Return(nil)
	err = usecase.UpdateStatus(ctx, sessionID, coachID, userdomain.RolePegawai, sessiondomain.UpdateSessionStatusInput{
		Status: sessiondomain.StatusCancelled,
		Notes:  "Tidak sesuai",
	})
	require.NoError(t, err)

	// 4. Verifikator membatalkan sesi -> Berhasil
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, verifikatorID).Return(&userdomain.User{ID: verifikatorID, NIP: "197501011999031001"}, nil)
	mockSessionRepo.EXPECT().UpdateStatus(ctx, sessionID, sessiondomain.StatusCancelled, "Tidak sesuai").Return(nil)
	err = usecase.UpdateStatus(ctx, sessionID, verifikatorID, userdomain.RolePegawai, sessiondomain.UpdateSessionStatusInput{
		Status: sessiondomain.StatusCancelled,
		Notes:  "Tidak sesuai",
	})
	require.NoError(t, err)
}

func TestSessionUsecase_AdminCanEditSessionAndParticipantReport(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	adminID := uuid.New()
	pegawaiID := uuid.New()
	pesertaRecordID := uuid.New()
	pertemuanID := uuid.New()

	session := &sessiondomain.Session{
		ID:     sessionID,
		Title:  "Judul Lama",
		Status: sessiondomain.StatusCompleted,
		PesertaList: []sessiondomain.SessionPeserta{
			{ID: pesertaRecordID, NIP: "199001012015031001", Nama: "Peserta A"},
		},
		PertemuanList: []sessiondomain.SessionPertemuan{
			{ID: pertemuanID, SessionID: sessionID, MeetingNumber: 1, Title: "Pertemuan 1", Status: "completed"},
		},
	}

	newTitle := "Judul Diperbarui Admin"

	// 1. Non-admin tidak boleh UpdateSession
	_, err := usecase.UpdateSession(ctx, sessionID, pegawaiID, userdomain.RolePegawai, sessiondomain.UpdateSessionInput{
		Title: &newTitle,
	})
	require.Error(t, err)
	assert.ErrorIs(t, err, sharederrors.ErrForbidden)

	// 2. Admin tidak boleh UpdateSession selama status bukan declined (mis. menunggu / selesai)
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	_, err = usecase.UpdateSession(ctx, sessionID, adminID, userdomain.RoleAdmin, sessiondomain.UpdateSessionInput{
		Title: &newTitle,
	})
	require.Error(t, err)
	assert.ErrorIs(t, err, sharederrors.ErrBadRequest)

	// 3. Admin boleh UpdateSession ketika sesi ditolak oleh Coach/Mentor/Consultant, lalu status kembali ke awaiting_practitioner
	declinedSession := &sessiondomain.Session{
		ID:     sessionID,
		Type:   sessiondomain.TypeCoaching,
		Title:  "Judul Lama",
		Status: sessiondomain.StatusDeclined,
		PesertaList: []sessiondomain.SessionPeserta{
			{ID: pesertaRecordID, NIP: "199001012015031001", Nama: "Peserta A"},
		},
	}
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(declinedSession, nil)
	mockSessionRepo.EXPECT().Update(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, s *sessiondomain.Session) error {
		assert.Equal(t, "Judul Diperbarui Admin", s.Title)
		assert.Equal(t, sessiondomain.StatusAwaitingPractitioner, s.Status)
		return nil
	})
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(declinedSession, nil)
	updated, err := usecase.UpdateSession(ctx, sessionID, adminID, userdomain.RoleAdmin, sessiondomain.UpdateSessionInput{
		Title: &newTitle,
	})
	require.NoError(t, err)
	require.NotNil(t, updated)

	// 4. Admin boleh mengedit laporan peserta meskipun bukan peserta & status completed
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockSessionRepo.EXPECT().UpdatePertemuan(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().SumCommittedMonthlyJPByNIP(ctx, gomock.Any(), gomock.Any(), sessionID, gomock.Any()).Return(0, nil).AnyTimes()
	mockSessionRepo.EXPECT().SaveCatatanPertemuan(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, c *sessiondomain.SessionPertemuanPesertaCatatan) error {
		assert.Equal(t, "199001012015031001", c.NIP)
		assert.Equal(t, "Revisi laporan oleh Admin", c.Pembahasan)
		return nil
	})
	catatan, err := usecase.SaveCatatanPertemuan(ctx, sessionID, adminID, userdomain.RoleAdmin, sessiondomain.CatatPertemuanPesertaInput{
		PertemuanKe: 1,
		NIP:         "199001012015031001",
		Nama:        "Peserta A",
		Pembahasan:  "Revisi laporan oleh Admin",
	})
	require.NoError(t, err)
	require.NotNil(t, catatan)
	assert.Equal(t, "199001012015031001", catatan.NIP)
}

func TestSessionUsecase_ActivityLogs_RecordedAndListed(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	verifikatorID := uuid.New()
	coachID := uuid.New()

	session := &sessiondomain.Session{
		ID:             sessionID,
		PractitionerID: coachID,
		AtasanNIP:      "197501011999031001",
		AtasanNama:     "Dr. Verifikator",
		Status:         sessiondomain.StatusConfirmed,
		Title:          "Coaching Kinerja",
		PertemuanList: []sessiondomain.SessionPertemuan{
			{ID: uuid.New(), SessionID: sessionID, MeetingNumber: 1, Title: "Pertemuan 1", Status: "completed"},
		},
	}

	var recorded []*sessiondomain.SessionActivityLog
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, verifikatorID).Return(&userdomain.User{
		ID:       verifikatorID,
		NIP:      "197501011999031001",
		FullName: "Dr. Verifikator",
		Role:     userdomain.RolePegawai,
	}, nil)
	mockUserRepo.EXPECT().FindByID(ctx, coachID).Return(&userdomain.User{
		ID:       coachID,
		NIP:      "198001012005011001",
		FullName: "Coach",
		Role:     userdomain.RolePegawai,
	}, nil).AnyTimes()
	mockSessionRepo.EXPECT().UpdateStatus(ctx, sessionID, sessiondomain.StatusCompleted, "Disetujui cepat").Return(nil)
	mockSessionRepo.EXPECT().SumApprovedMonthlyJPByNIP(ctx, gomock.Any(), gomock.Any(), sessionID).Return(0, nil).AnyTimes()
	mockSessionRepo.EXPECT().UpsertSessionCertificate(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, log *sessiondomain.SessionActivityLog) error {
		recorded = append(recorded, log)
		return nil
	})
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	err := usecase.UpdateStatus(ctx, sessionID, verifikatorID, userdomain.RolePegawai, sessiondomain.UpdateSessionStatusInput{
		Status: sessiondomain.StatusCompleted,
		Notes:  "Disetujui cepat",
	})
	require.NoError(t, err)
	require.Len(t, recorded, 1)
	assert.Equal(t, sessiondomain.ActivityCatVerifikasi, recorded[0].Category)
	assert.Equal(t, "session_approved_early", recorded[0].Action)
	assert.Equal(t, "Dr. Verifikator", recorded[0].ActorName)

	// ListActivityLogs enforces GetSession access check then queries ListActivityLogs
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, verifikatorID).Return(&userdomain.User{
		ID:       verifikatorID,
		NIP:      "197501011999031001",
		FullName: "Dr. Verifikator",
		Role:     userdomain.RolePegawai,
	}, nil)
	mockUserRepo.EXPECT().FindByID(ctx, coachID).Return(&userdomain.User{
		ID:       coachID,
		NIP:      "198001012005011001",
		FullName: "Coach",
		Role:     userdomain.RolePegawai,
	}, nil).AnyTimes()
	mockSessionRepo.EXPECT().ListActivityLogs(ctx, sessionID, sessiondomain.ActivityCatVerifikasi).Return([]sessiondomain.SessionActivityLog{*recorded[0]}, nil)

	logs, err := usecase.ListActivityLogs(ctx, sessionID, verifikatorID, userdomain.RolePegawai, sessiondomain.ActivityCatVerifikasi)
	require.NoError(t, err)
	require.Len(t, logs, 1)
	assert.Equal(t, "session_approved_early", logs[0].Action)
}

func TestSessionUsecase_LiveChat_SendReadAndRoleResolution(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	coachID := uuid.New()
	moderatorID := uuid.New()
	verifikatorID := uuid.New()
	outsiderID := uuid.New()

	session := &sessiondomain.Session{
		ID:             sessionID,
		Type:           sessiondomain.TypeCoaching,
		PractitionerID: coachID,
		AtasanNIP:      "197501011999031001",
		AtasanNama:     "Dr. Verifikator",
		Status:         sessiondomain.StatusConfirmed,
		PesertaList: []sessiondomain.SessionPeserta{
			{ID: uuid.New(), UserID: &moderatorID, NIP: "199001012015031001", Nama: "Andi Moderator", IsModerator: true},
		},
	}

	// 1. Moderator sends a message -> SenderRole resolved as "Moderator"
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, moderatorID).Return(&userdomain.User{
		ID:       moderatorID,
		NIP:      "199001012015031001",
		FullName: "Andi Moderator",
		Role:     userdomain.RolePegawai,
	}, nil).Times(2)
	mockSessionRepo.EXPECT().CreateChatMessage(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, msg *sessiondomain.SessionChatMessage) error {
		assert.Equal(t, "Moderator", msg.SenderRole)
		assert.Equal(t, "Andi Moderator", msg.SenderName)
		assert.Equal(t, "Halo Coach, jadwal sudah siap!", msg.Content)
		return nil
	})
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	sentMsg, err := usecase.SendChatMessage(ctx, sessionID, moderatorID, userdomain.RolePegawai, sessiondomain.SendChatMessageInput{
		Content: "Halo Coach, jadwal sudah siap!",
	})
	require.NoError(t, err)
	require.NotNil(t, sentMsg)
	assert.Equal(t, "Moderator", sentMsg.SenderRole)

	// 2. Verifikator marks message read -> ReaderRole resolved as "Verifikator"
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, verifikatorID).Return(&userdomain.User{
		ID:       verifikatorID,
		NIP:      "197501011999031001",
		FullName: "Dr. Verifikator",
		Role:     userdomain.RolePegawai,
	}, nil).Times(2)
	mockSessionRepo.EXPECT().MarkChatMessagesRead(ctx, sessionID, verifikatorID, "197501011999031001", "Dr. Verifikator", "Verifikator", []uuid.UUID{sentMsg.ID}).
		Return([]uuid.UUID{sentMsg.ID}, nil)

	receipt, err := usecase.MarkChatMessagesRead(ctx, sessionID, verifikatorID, userdomain.RolePegawai, sessiondomain.MarkChatReadInput{
		MessageIDs: []uuid.UUID{sentMsg.ID},
	})
	require.NoError(t, err)
	require.NotNil(t, receipt)
	assert.Equal(t, "Verifikator", receipt.ReaderRole)
	assert.Equal(t, []uuid.UUID{sentMsg.ID}, receipt.MessageIDs)

	// 3. Outsider cannot read chat messages -> Forbidden
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, outsiderID).Return(&userdomain.User{
		ID:       outsiderID,
		NIP:      "999999999999999999",
		FullName: "Orang Luar",
		Role:     userdomain.RolePegawai,
	}, nil)

	_, err = usecase.ListChatMessages(ctx, sessionID, outsiderID, userdomain.RolePegawai)
	require.Error(t, err)
	assert.ErrorIs(t, err, sharederrors.ErrForbidden)
}

func TestChatHub_RealTimeBroadcastAndPresence(t *testing.T) {
	hub := sessionrealtime.NewChatHub()
	sessionID := uuid.New()
	u1 := sessionrealtime.OnlineParticipant{UserID: uuid.New(), UserName: "Coach Budi", UserRole: "Coach"}
	u2 := sessionrealtime.OnlineParticipant{UserID: uuid.New(), UserName: "Peserta A", UserRole: "Peserta"}

	ch1, p1, unsub1 := hub.Subscribe(sessionID, u1)
	defer unsub1()
	assert.Equal(t, 1, p1.OnlineCount)
	// Drain initial presence event
	<-ch1

	ch2, p2, unsub2 := hub.Subscribe(sessionID, u2)
	assert.Equal(t, 2, p2.OnlineCount)
	// Drain presence updates on both channels
	<-ch1
	<-ch2

	// Broadcast a chat message event
	hub.Publish(sessionID, sessionrealtime.EventMessage, map[string]string{"content": "Halo real-time"})
	evt1 := <-ch1
	evt2 := <-ch2
	assert.Equal(t, sessionrealtime.EventMessage, evt1.Type)
	assert.Equal(t, sessionrealtime.EventMessage, evt2.Type)

	// Unsubscribe u2 and verify presence drops to 1
	unsub2()
	presenceAfter := <-ch1
	assert.Equal(t, sessionrealtime.EventPresence, presenceAfter.Type)
	payload, ok := presenceAfter.Payload.(sessionrealtime.PresencePayload)
	require.True(t, ok)
	assert.Equal(t, 1, payload.OnlineCount)
}

func TestSessionUsecase_LiveChat_PollEditDeletePinStar(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	coachID := uuid.New()
	pesertaID := uuid.New()

	session := &sessiondomain.Session{
		ID:             sessionID,
		Type:           sessiondomain.TypeCoaching,
		PractitionerID: coachID,
		Status:         sessiondomain.StatusConfirmed,
		PesertaList: []sessiondomain.SessionPeserta{
			{ID: uuid.New(), UserID: &pesertaID, NIP: "199001012015031001", Nama: "Peserta A"},
		},
	}

	coachUser := &userdomain.User{ID: coachID, NIP: "198001012005011001", FullName: "Coach Budi", Role: userdomain.RoleCoach}
	pesertaUser := &userdomain.User{ID: pesertaID, NIP: "199001012015031001", FullName: "Peserta A", Role: userdomain.RolePegawai}

	// 1. Create Poll
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil).AnyTimes()
	mockUserRepo.EXPECT().FindByID(ctx, coachID).Return(coachUser, nil).AnyTimes()
	mockUserRepo.EXPECT().FindByID(ctx, pesertaID).Return(pesertaUser, nil).AnyTimes()

	var createdPoll *sessiondomain.SessionChatMessage
	mockSessionRepo.EXPECT().CreateChatMessage(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, msg *sessiondomain.SessionChatMessage) error {
		assert.Equal(t, "poll", msg.MessageType)
		assert.Equal(t, "Pilih jadwal pertemuan?", msg.PollQuestion)
		assert.Contains(t, msg.PollOptions, "Senin pagi")
		createdPoll = msg
		return nil
	})
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	pollMsg, err := usecase.SendChatMessage(ctx, sessionID, coachID, userdomain.RoleCoach, sessiondomain.SendChatMessageInput{
		MessageType:  "poll",
		PollQuestion: "Pilih jadwal pertemuan?",
		PollOptions:  []string{"Senin pagi", "Selasa sore"},
	})
	require.NoError(t, err)
	require.NotNil(t, createdPoll)

	// 2. Vote on poll option "opt-1"
	mockSessionRepo.EXPECT().FindChatMessageByID(ctx, sessionID, pollMsg.ID).Return(pollMsg, nil).Times(2)
	mockSessionRepo.EXPECT().ToggleChatPollVote(ctx, sessionID, pollMsg.ID, "opt-1", false, pesertaID, "199001012015031001", "Peserta A", "Peserta").Return(nil)
	voted, err := usecase.VoteChatPoll(ctx, sessionID, pollMsg.ID, pesertaID, userdomain.RolePegawai, sessiondomain.VoteChatPollInput{OptionID: "opt-1"})
	require.NoError(t, err)
	require.NotNil(t, voted)

	// 3. Edit message: non-sender non-admin forbidden, sender allowed
	textMsg := &sessiondomain.SessionChatMessage{
		ID:          uuid.New(),
		SessionID:   sessionID,
		SenderID:    coachID,
		SenderName:  "Coach Budi",
		SenderRole:  "Coach",
		MessageType: "text",
		Content:     "Pesan awal",
	}
	mockSessionRepo.EXPECT().FindChatMessageByID(ctx, sessionID, textMsg.ID).Return(textMsg, nil)
	_, err = usecase.UpdateChatMessage(ctx, sessionID, textMsg.ID, pesertaID, userdomain.RolePegawai, sessiondomain.UpdateChatMessageInput{Content: "Coba ubah"})
	require.ErrorIs(t, err, sharederrors.ErrForbidden)

	mockSessionRepo.EXPECT().FindChatMessageByID(ctx, sessionID, textMsg.ID).Return(textMsg, nil).Times(2)
	mockSessionRepo.EXPECT().UpdateChatMessage(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, m *sessiondomain.SessionChatMessage) error {
		assert.Equal(t, "Pesan diperbarui", m.Content)
		assert.NotNil(t, m.EditedAt)
		return nil
	})
	edited, err := usecase.UpdateChatMessage(ctx, sessionID, textMsg.ID, coachID, userdomain.RoleCoach, sessiondomain.UpdateChatMessageInput{Content: "Pesan diperbarui"})
	require.NoError(t, err)
	assert.Equal(t, "Pesan diperbarui", edited.Content)

	// 4. Pin & Star message
	mockSessionRepo.EXPECT().FindChatMessageByID(ctx, sessionID, textMsg.ID).Return(textMsg, nil).Times(2)
	mockSessionRepo.EXPECT().UpdateChatMessage(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, m *sessiondomain.SessionChatMessage) error {
		assert.True(t, m.IsPinned)
		assert.Equal(t, "Coach Budi", m.PinnedByName)
		return nil
	})
	pinned, err := usecase.TogglePinChatMessage(ctx, sessionID, textMsg.ID, coachID, userdomain.RoleCoach)
	require.NoError(t, err)
	assert.True(t, pinned.IsPinned)

	mockSessionRepo.EXPECT().FindChatMessageByID(ctx, sessionID, textMsg.ID).Return(textMsg, nil)
	mockSessionRepo.EXPECT().ToggleChatStar(ctx, sessionID, textMsg.ID, pesertaID).Return(true, 1, nil)
	starRes, err := usecase.ToggleStarChatMessage(ctx, sessionID, textMsg.ID, pesertaID, userdomain.RolePegawai)
	require.NoError(t, err)
	assert.True(t, starRes.IsStarred)
	assert.Equal(t, 1, starRes.StarCount)

	// 5. Delete message clears content & pin
	mockSessionRepo.EXPECT().FindChatMessageByID(ctx, sessionID, textMsg.ID).Return(textMsg, nil).Times(2)
	mockSessionRepo.EXPECT().UpdateChatMessage(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, m *sessiondomain.SessionChatMessage) error {
		assert.True(t, m.IsDeleted)
		assert.False(t, m.IsPinned)
		assert.Empty(t, m.Content)
		return nil
	})
	deleted, err := usecase.DeleteChatMessage(ctx, sessionID, textMsg.ID, coachID, userdomain.RoleCoach)
	require.NoError(t, err)
	assert.True(t, deleted.IsDeleted)
}

func TestSessionUsecase_DeleteCatatanPertemuan_Rules(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	pertemuanID := uuid.New()
	pesertaAID := uuid.New()

	activeSession := &sessiondomain.Session{
		ID:     sessionID,
		Status: sessiondomain.StatusConfirmed,
		PesertaList: []sessiondomain.SessionPeserta{
			{ID: uuid.New(), UserID: &pesertaAID, NIP: "199001012015031001", Nama: "Peserta A"},
		},
		PertemuanList: []sessiondomain.SessionPertemuan{
			{ID: pertemuanID, SessionID: sessionID, MeetingNumber: 1, Title: "Pertemuan 1"},
		},
	}

	pesertaAUser := &userdomain.User{ID: pesertaAID, NIP: "199001012015031001", FullName: "Peserta A", Role: userdomain.RolePegawai}

	// 1. Peserta dapat menghapus laporannya sendiri selama sesi masih berlangsung (confirmed)
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(activeSession, nil)
	mockUserRepo.EXPECT().FindByID(ctx, pesertaAID).Return(pesertaAUser, nil)
	mockSessionRepo.EXPECT().DeleteCatatanPertemuan(ctx, sessionID, pertemuanID, "199001012015031001").Return(nil)
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil)

	err := usecase.DeleteCatatanPertemuan(ctx, sessionID, pertemuanID, pesertaAID, userdomain.RolePegawai, "")
	require.NoError(t, err)

	// 2. Peserta tidak boleh menghapus laporan milik peserta lain
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(activeSession, nil)
	mockUserRepo.EXPECT().FindByID(ctx, pesertaAID).Return(pesertaAUser, nil)
	err = usecase.DeleteCatatanPertemuan(ctx, sessionID, pertemuanID, pesertaAID, userdomain.RolePegawai, "199202022016032002")
	require.ErrorIs(t, err, sharederrors.ErrForbidden)

	// 3. Jika sesi sudah ditandai selesai (pending) atau selesai/ditutup (completed), peserta tidak dapat menghapus laporan
	pendingSession := *activeSession
	pendingSession.Status = sessiondomain.StatusPending
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(&pendingSession, nil)
	err = usecase.DeleteCatatanPertemuan(ctx, sessionID, pertemuanID, pesertaAID, userdomain.RolePegawai, "")
	require.ErrorIs(t, err, sharederrors.ErrBadRequest)

	completedSession := *activeSession
	completedSession.Status = sessiondomain.StatusCompleted
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(&completedSession, nil)
	err = usecase.DeleteCatatanPertemuan(ctx, sessionID, pertemuanID, pesertaAID, userdomain.RolePegawai, "")
	require.ErrorIs(t, err, sharederrors.ErrSessionAlreadyCompleted)
}

func TestSessionUsecase_UniqueParticipantCertificates_GeneratedAndVerified(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	verifikatorID := uuid.New()
	p1ID := uuid.New()
	p2ID := uuid.New()

	groupSession := &sessiondomain.Session{
		ID:         sessionID,
		Type:       sessiondomain.TypeCoaching,
		Title:      "Coaching Kelompok Kepemimpinan",
		AtasanNIP:  "197501011999031001",
		AtasanNama: "Dr. Verifikator",
		Status:     sessiondomain.StatusPending,
		PesertaList: []sessiondomain.SessionPeserta{
			{ID: uuid.New(), UserID: &p1ID, NIP: "199001012015031001", Nama: "Peserta Satu", CurrentJP: 4},
			{ID: uuid.New(), UserID: &p2ID, NIP: "199202022016032002", Nama: "Peserta Dua", CurrentJP: 4},
		},
		PertemuanList: []sessiondomain.SessionPertemuan{
			{ID: uuid.New(), SessionID: sessionID, MeetingNumber: 1, Title: "Pertemuan 1", Status: "completed"},
		},
	}

	var generated []*sessiondomain.SessionCertificate
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(groupSession, nil)
	mockUserRepo.EXPECT().FindByID(ctx, verifikatorID).Return(&userdomain.User{
		ID: verifikatorID, NIP: "197501011999031001", FullName: "Dr. Verifikator", Role: userdomain.RolePegawai,
	}, nil)
	mockSessionRepo.EXPECT().UpdateStatus(ctx, sessionID, sessiondomain.StatusCompleted, "Disetujui").Return(nil)
	mockSessionRepo.EXPECT().SumApprovedMonthlyJPByNIP(ctx, gomock.Any(), gomock.Any(), sessionID).Return(0, nil).Times(2)
	mockSessionRepo.EXPECT().UpsertSessionCertificate(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, cert *sessiondomain.SessionCertificate) error {
		generated = append(generated, cert)
		return nil
	}).Times(2)
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	err := usecase.UpdateStatus(ctx, sessionID, verifikatorID, userdomain.RolePegawai, sessiondomain.UpdateSessionStatusInput{
		Status: sessiondomain.StatusCompleted,
		Notes:  "Disetujui",
	})
	require.NoError(t, err)
	require.Len(t, generated, 2)
	assert.NotEqual(t, generated[0].CertificateCode, generated[1].CertificateCode)
	assert.NotEqual(t, generated[0].CertificateNumber, generated[1].CertificateNumber)
	assert.NotEqual(t, generated[0].VerificationHash, generated[1].VerificationHash)
	assert.Equal(t, "199001012015031001", generated[0].PesertaNIP)
	assert.Equal(t, "199202022016032002", generated[1].PesertaNIP)

	// Verify public barcode scan tracking
	scanned := *generated[0]
	scanned.ScanCount = 1
	mockSessionRepo.EXPECT().FindCertificateByCodeAndTrackScan(ctx, generated[0].CertificateCode).Return(&scanned, nil)
	verified, err := usecase.VerifyCertificateByCode(ctx, generated[0].CertificateCode)
	require.NoError(t, err)
	assert.Equal(t, generated[0].CertificateCode, verified.CertificateCode)
	assert.Equal(t, 1, verified.ScanCount)
}

func TestSessionUsecase_Notifications_AndUserActivityLog(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	var pushed []*sessiondomain.UserNotification
	usecase.SetNotificationCallback(func(notif *sessiondomain.UserNotification) {
		pushed = append(pushed, notif)
	})

	ctx := context.Background()
	sessionID := uuid.New()
	coachID := uuid.New()
	pesertaID := uuid.New()
	verifikatorNIP := "197501011999031001"

	session := &sessiondomain.Session{
		ID:             sessionID,
		Type:           sessiondomain.TypeCoaching,
		Title:          "Coaching Kinerja ASN",
		ClientID:       pesertaID,
		PractitionerID: coachID,
		AtasanNIP:      verifikatorNIP,
		Status:         sessiondomain.StatusConfirmed,
		PesertaList: []sessiondomain.SessionPeserta{
			{ID: uuid.New(), UserID: &pesertaID, NIP: "199001012015031001", Nama: "Peserta A"},
		},
	}

	var persistedNotifs []sessiondomain.UserNotification
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockSessionRepo.EXPECT().AddMeeting(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().AddPertemuan(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, list []sessiondomain.UserNotification) error {
		persistedNotifs = append(persistedNotifs, list...)
		return nil
	})

	// Coach adds a meeting -> Peserta A (deduped from ClientID + PesertaList) and Verifikator (AtasanNIP) receive notifications; Coach (actor) excluded
	_, err := usecase.AddMeeting(ctx, sessionID, coachID, userdomain.RoleCoach, sessiondomain.AddMeetingInput{
		Title:       "Pertemuan Pertama",
		MeetingType: "Daring",
	})
	require.NoError(t, err)
	require.Len(t, persistedNotifs, 2)
	require.Len(t, pushed, 2)
	assert.Equal(t, sessiondomain.ActivityCatPertemuan, persistedNotifs[0].Category)
	assert.Contains(t, persistedNotifs[0].LinkURL, "/sesi/detail/"+sessionID.String()+"?tab=pertemuan")
	assert.False(t, persistedNotifs[0].IsRead)

	// ListUserNotifications returns both unread & read items with counters
	mockUserRepo.EXPECT().FindByID(ctx, pesertaID).Return(&userdomain.User{ID: pesertaID, NIP: "199001012015031001"}, nil)
	mockSessionRepo.EXPECT().ListUserNotifications(ctx, pesertaID, "199001012015031001", "all", "", 50).
		Return(persistedNotifs[:1], int64(1), int64(2), nil)

	res, err := usecase.ListUserNotifications(ctx, pesertaID, "all", "", 50)
	require.NoError(t, err)
	assert.Equal(t, int64(1), res.UnreadCount)
	assert.Equal(t, int64(2), res.TotalCount)
	assert.Len(t, res.Items, 1)

	// MarkNotificationRead marks read without deleting from DB
	readCopy := persistedNotifs[0]
	readCopy.IsRead = true
	mockUserRepo.EXPECT().FindByID(ctx, pesertaID).Return(&userdomain.User{ID: pesertaID, NIP: "199001012015031001"}, nil)
	mockSessionRepo.EXPECT().MarkNotificationRead(ctx, readCopy.ID, pesertaID, "199001012015031001").Return(&readCopy, nil)
	updated, err := usecase.MarkNotificationRead(ctx, readCopy.ID, pesertaID)
	require.NoError(t, err)
	assert.True(t, updated.IsRead)

	// ListUserActivityLogs queries personal user activity logs
	mockUserRepo.EXPECT().FindByID(ctx, coachID).Return(&userdomain.User{ID: coachID, NIP: "198001012005011001"}, nil)
	mockSessionRepo.EXPECT().ListUserActivityLogs(ctx, false, coachID, "198001012005011001", "mine", "", 100).
		Return([]sessiondomain.UserActivityLogItem{
			{
				SessionActivityLog: sessiondomain.SessionActivityLog{
					ID:        uuid.New(),
					SessionID: sessionID,
					Category:  sessiondomain.ActivityCatPertemuan,
					Title:     "Pertemuan #1 Ditambahkan",
				},
				SessionTitle: "Coaching Kinerja ASN",
			},
		}, nil)
	actLogs, err := usecase.ListUserActivityLogs(ctx, coachID, userdomain.RoleCoach, "mine", "", 100)
	require.NoError(t, err)
	require.Len(t, actLogs, 1)
	assert.Equal(t, "Coaching Kinerja ASN", actLogs[0].SessionTitle)
}

func TestNotificationHub_RealTimeDeliveryByUserAndNIP(t *testing.T) {
	hub := sessionrealtime.NewNotificationHub()
	userID := uuid.New()
	nip := "197501011999031001"

	ch, unsub := hub.Subscribe(userID, nip)
	defer unsub()

	// 1. Notification addressed ONLY by NIP (e.g. Verifikator AtasanNIP) is delivered cleanly
	hub.PublishNotification(&sessiondomain.UserNotification{
		ID:           uuid.New(),
		RecipientNIP: nip,
		Title:        "Menunggu Verifikasi Sesi",
		Message:      "Sesi diajukan selesai oleh Coach.",
	})
	evt1 := <-ch
	assert.Equal(t, sessionrealtime.NotifEventNew, evt1.Type)

	// 2. Notification addressed by BOTH userID and NIP is delivered ONCE (deduplicated per subscriber)
	uidCopy := userID
	hub.PublishNotification(&sessiondomain.UserNotification{
		ID:              uuid.New(),
		RecipientUserID: &uidCopy,
		RecipientNIP:    nip,
		Title:           "Pesan Diskusi Baru",
		Message:         "Halo dari ruang diskusi",
	})
	evt2 := <-ch
	assert.Equal(t, sessionrealtime.NotifEventNew, evt2.Type)
	select {
	case dup := <-ch:
		t.Fatalf("unexpected duplicate notification delivered: %+v", dup)
	default:
	}
}

func TestSessionUsecase_ListUserSessionsPaginated_ScopeMineForcesInvolvementEvenForAdmin(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	adminID := uuid.New()
	adminNIP := "198001012005011001"
	filter := sessiondomain.SessionListFilter{
		Page:  1,
		Limit: 10,
		Scope: "mine",
	}

	mockUserRepo.EXPECT().FindByID(ctx, adminID).Return(&userdomain.User{
		ID:   adminID,
		NIP:  adminNIP,
		Role: userdomain.RoleSuperAdmin,
	}, nil)
	// Must pass isAll=false and AccessScope.Level=="mine" when Scope=="mine" even though caller is SuperAdmin
	mockSessionRepo.EXPECT().FindPaginated(ctx, false, adminID, adminNIP, gomock.Any()).DoAndReturn(
		func(_ context.Context, isAll bool, _ uuid.UUID, _ string, f sessiondomain.SessionListFilter) ([]sessiondomain.Session, int64, error) {
			assert.False(t, isAll)
			require.NotNil(t, f.AccessScope)
			assert.Equal(t, sessiondomain.AccessScopeMine, f.AccessScope.Level)
			return []sessiondomain.Session{
				{ID: uuid.New(), Title: "Sesi Terkait Admin Saja"},
			}, 1, nil
		},
	)

	res, err := usecase.ListUserSessionsPaginated(ctx, adminID, userdomain.RoleSuperAdmin, filter)
	require.NoError(t, err)
	assert.Equal(t, int64(1), res.Total)
	assert.Len(t, res.Items, 1)
	require.NotNil(t, res.AccessScope)
	assert.Equal(t, sessiondomain.AccessScopeMine, res.AccessScope.Level)
}

func TestSessionUsecase_HierarchicalAccessScope_ByRoleAndEselon(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)
	ctx := context.Background()

	// 1. SuperAdmin -> AccessScopeAll (melihat semua data)
	superAdminID := uuid.New()
	mockSessionRepo.EXPECT().FindPaginated(ctx, true, superAdminID, "", gomock.Any()).DoAndReturn(
		func(_ context.Context, isAll bool, _ uuid.UUID, _ string, f sessiondomain.SessionListFilter) ([]sessiondomain.Session, int64, error) {
			assert.True(t, isAll)
			require.NotNil(t, f.AccessScope)
			assert.Equal(t, sessiondomain.AccessScopeAll, f.AccessScope.Level)
			return []sessiondomain.Session{{ID: uuid.New(), Title: "All Sessions"}}, 1, nil
		},
	)
	resSuper, err := usecase.ListUserSessionsPaginated(ctx, superAdminID, userdomain.RoleSuperAdmin, sessiondomain.SessionListFilter{Page: 1, Limit: 10})
	require.NoError(t, err)
	require.NotNil(t, resSuper.AccessScope)
	assert.Equal(t, sessiondomain.AccessScopeAll, resSuper.AccessScope.Level)

	// 2. Admin -> AccessScopeUnitKerja (hanya unit yang sama)
	adminID := uuid.New()
	adminUser := &userdomain.User{
		ID:        adminID,
		NIP:       "198501012008011001",
		Role:      userdomain.RoleAdmin,
		UnitKerja: "Pusat Pengembangan SDM Perhubungan Darat",
	}
	mockUserRepo.EXPECT().FindByID(ctx, adminID).Return(adminUser, nil)
	mockSessionRepo.EXPECT().FindPaginated(ctx, false, adminID, adminUser.NIP, gomock.Any()).DoAndReturn(
		func(_ context.Context, isAll bool, _ uuid.UUID, _ string, f sessiondomain.SessionListFilter) ([]sessiondomain.Session, int64, error) {
			assert.False(t, isAll)
			require.NotNil(t, f.AccessScope)
			assert.Equal(t, sessiondomain.AccessScopeUnitKerja, f.AccessScope.Level)
			assert.Equal(t, "Pusat Pengembangan SDM Perhubungan Darat", f.AccessScope.UnitKerja)
			return []sessiondomain.Session{}, 0, nil
		},
	)
	resAdmin, err := usecase.ListUserSessionsPaginated(ctx, adminID, userdomain.RoleAdmin, sessiondomain.SessionListFilter{Page: 1, Limit: 10})
	require.NoError(t, err)
	assert.Equal(t, sessiondomain.AccessScopeUnitKerja, resAdmin.AccessScope.Level)

	// Admin ditolak membuka detail sesi milik unit lain (unit isolation)
	otherUnitSessionID := uuid.New()
	mockSessionRepo.EXPECT().FindByID(ctx, otherUnitSessionID).Return(&sessiondomain.Session{
		ID:       otherUnitSessionID,
		ClientID: uuid.New(),
		Client: &userdomain.User{
			UnitKerja: "Pusat Data dan Teknologi Informasi",
		},
	}, nil)
	mockUserRepo.EXPECT().FindByID(ctx, adminID).Return(adminUser, nil)
	_, err = usecase.GetSession(ctx, otherUnitSessionID, adminID, userdomain.RoleAdmin)
	require.Error(t, err)
	assert.ErrorIs(t, err, sharederrors.ErrForbidden)

	// 3. Pejabat Struktural Eselon I -> AccessScopeSatuanKerja (seluruh satuan kerja)
	eselon1ID := uuid.New()
	eselon1User := &userdomain.User{
		ID:           eselon1ID,
		NIP:          "196801011993031001",
		Role:         userdomain.RolePegawai,
		Jabatan:      "Kepala Badan Pengembangan Sumber Daya Manusia Perhubungan",
		JenisJabatan: "Struktural",
		Eselon:       "I.a",
		SatuanKerja:  "Badan Pengembangan Sumber Daya Manusia Perhubungan",
		UnitKerja:    "Sekretariat Badan Pengembangan SDM Perhubungan",
	}
	mockUserRepo.EXPECT().FindByID(ctx, eselon1ID).Return(eselon1User, nil)
	mockSessionRepo.EXPECT().FindPaginated(ctx, false, eselon1ID, eselon1User.NIP, gomock.Any()).DoAndReturn(
		func(_ context.Context, isAll bool, _ uuid.UUID, _ string, f sessiondomain.SessionListFilter) ([]sessiondomain.Session, int64, error) {
			require.NotNil(t, f.AccessScope)
			assert.Equal(t, sessiondomain.AccessScopeSatuanKerja, f.AccessScope.Level)
			assert.Equal(t, 1, f.AccessScope.EselonLevel)
			assert.Equal(t, "Badan Pengembangan Sumber Daya Manusia Perhubungan", f.AccessScope.SatuanKerja)
			return []sessiondomain.Session{}, 0, nil
		},
	)
	resEs1, err := usecase.ListUserSessionsPaginated(ctx, eselon1ID, userdomain.RolePegawai, sessiondomain.SessionListFilter{Page: 1, Limit: 10})
	require.NoError(t, err)
	assert.Equal(t, sessiondomain.AccessScopeSatuanKerja, resEs1.AccessScope.Level)

	// 4. Kepala Kantor / Kepala Balai (bahkan Eselon III.a) -> AccessScopeUnitKerja (semua data kantor/unit tersebut seperti admin)
	kepalaBalaiID := uuid.New()
	kepalaBalaiUser := &userdomain.User{
		ID:           kepalaBalaiID,
		NIP:          "197201011998031001",
		Role:         userdomain.RolePegawai,
		Jabatan:      "Kepala Balai Pengelola Transportasi Darat Kelas II Jawa Barat",
		JenisJabatan: "Struktural",
		Eselon:       "III.a",
		SatuanKerja:  "Ditjen Perhubungan Darat",
		UnitKerja:    "Balai Pengelola Transportasi Darat Kelas II Jawa Barat",
	}
	mockUserRepo.EXPECT().FindByID(ctx, kepalaBalaiID).Return(kepalaBalaiUser, nil)
	mockSessionRepo.EXPECT().FindPaginated(ctx, false, kepalaBalaiID, kepalaBalaiUser.NIP, gomock.Any()).DoAndReturn(
		func(_ context.Context, isAll bool, _ uuid.UUID, _ string, f sessiondomain.SessionListFilter) ([]sessiondomain.Session, int64, error) {
			require.NotNil(t, f.AccessScope)
			assert.Equal(t, sessiondomain.AccessScopeUnitKerja, f.AccessScope.Level)
			assert.Equal(t, "Balai Pengelola Transportasi Darat Kelas II Jawa Barat", f.AccessScope.UnitKerja)
			return []sessiondomain.Session{}, 0, nil
		},
	)
	resBalai, err := usecase.ListUserSessionsPaginated(ctx, kepalaBalaiID, userdomain.RolePegawai, sessiondomain.SessionListFilter{Page: 1, Limit: 10})
	require.NoError(t, err)
	assert.Equal(t, sessiondomain.AccessScopeUnitKerja, resBalai.AccessScope.Level)

	// 5. Kepala Bidang (Eselon III.a, bukan kepala kantor) -> AccessScopeSubUnit (hanya bidang & bawahannya)
	kabidID := uuid.New()
	kabidUser := &userdomain.User{
		ID:               kabidID,
		NIP:              "197401012000032001",
		Role:             userdomain.RolePegawai,
		Jabatan:          "Kepala Bidang Pendidikan dan Pelatihan Manajerial",
		JenisJabatan:     "Struktural",
		Eselon:           "III.a",
		UnitKerja:        "Pusat Pengembangan SDM Aparatur Perhubungan",
		SubUnitKerja:     "Bidang Pendidikan dan Pelatihan Manajerial",
		SubUnitKerjaKode: "008006002000000",
	}
	mockUserRepo.EXPECT().FindByID(ctx, kabidID).Return(kabidUser, nil)
	mockSessionRepo.EXPECT().FindPaginated(ctx, false, kabidID, kabidUser.NIP, gomock.Any()).DoAndReturn(
		func(_ context.Context, isAll bool, _ uuid.UUID, _ string, f sessiondomain.SessionListFilter) ([]sessiondomain.Session, int64, error) {
			require.NotNil(t, f.AccessScope)
			assert.Equal(t, sessiondomain.AccessScopeSubUnit, f.AccessScope.Level)
			assert.Equal(t, 3, f.AccessScope.EselonLevel)
			assert.Equal(t, "Bidang Pendidikan dan Pelatihan Manajerial", f.AccessScope.SubUnitKerja)
			return []sessiondomain.Session{}, 0, nil
		},
	)
	resKabid, err := usecase.ListUserSessionsPaginated(ctx, kabidID, userdomain.RolePegawai, sessiondomain.SessionListFilter{Page: 1, Limit: 10})
	require.NoError(t, err)
	assert.Equal(t, sessiondomain.AccessScopeSubUnit, resKabid.AccessScope.Level)

	// Kepala Bidang dapat membuka detail sesi bawahan di bidang yang sama
	subordinateSessionID := uuid.New()
	mockSessionRepo.EXPECT().FindByID(ctx, subordinateSessionID).Return(&sessiondomain.Session{
		ID:       subordinateSessionID,
		ClientID: uuid.New(),
		Client: &userdomain.User{
			UnitKerja:        "Pusat Pengembangan SDM Aparatur Perhubungan",
			SubUnitKerja:     "Bidang Pendidikan dan Pelatihan Manajerial",
			SubUnitKerjaKode: "008006002001000",
		},
	}, nil)
	mockUserRepo.EXPECT().FindByID(ctx, kabidID).Return(kabidUser, nil)
	gotSess, err := usecase.GetSession(ctx, subordinateSessionID, kabidID, userdomain.RolePegawai)
	require.NoError(t, err)
	require.NotNil(t, gotSess)

	// 6. Pegawai biasa (Fungsional non-struktural) -> AccessScopeMine
	pegawaiID := uuid.New()
	pegawaiUser := &userdomain.User{
		ID:           pegawaiID,
		NIP:          "199107272015031003",
		Role:         userdomain.RolePegawai,
		Jabatan:      "Analis Kebijakan Ahli Pertama",
		JenisJabatan: "Fungsional",
		UnitKerja:    "Pusat Pengembangan SDM Perhubungan Darat",
	}
	mockUserRepo.EXPECT().FindByID(ctx, pegawaiID).Return(pegawaiUser, nil)
	mockSessionRepo.EXPECT().FindPaginated(ctx, false, pegawaiID, pegawaiUser.NIP, gomock.Any()).DoAndReturn(
		func(_ context.Context, isAll bool, _ uuid.UUID, _ string, f sessiondomain.SessionListFilter) ([]sessiondomain.Session, int64, error) {
			assert.False(t, isAll)
			require.NotNil(t, f.AccessScope)
			assert.Equal(t, sessiondomain.AccessScopeMine, f.AccessScope.Level)
			return []sessiondomain.Session{}, 0, nil
		},
	)
	resPeg, err := usecase.ListUserSessionsPaginated(ctx, pegawaiID, userdomain.RolePegawai, sessiondomain.SessionListFilter{Page: 1, Limit: 10})
	require.NoError(t, err)
	assert.Equal(t, sessiondomain.AccessScopeMine, resPeg.AccessScope.Level)
}

func TestSessionUsecase_BookSession_AssignOtherParticipantRules(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	pegawaiID := uuid.New()
	strukturalID := uuid.New()
	coachUserID := uuid.New()
	practitionerID := uuid.New()
	targetPesertaID := uuid.New()

	practitioner := &userdomain.User{
		ID:      practitionerID,
		NIP:     "197801012005011001",
		Role:    userdomain.RolePegawai,
		IsCoach: true,
	}

	// 1. Pegawai pelaksana biasa (non-struktural, non-admin, non-coach) mencoba menugaskan NIP lain -> Forbidden
	regularPegawai := &userdomain.User{
		ID:           pegawaiID,
		NIP:          "199403302025052001",
		FullName:     "Pegawai Pelaksana",
		Role:         userdomain.RolePegawai,
		JenisJabatan: "Pelaksana",
	}
	mockUserRepo.EXPECT().FindByID(ctx, pegawaiID).Return(regularPegawai, nil)
	mockUserRepo.EXPECT().FindByID(ctx, practitionerID).Return(practitioner, nil)

	_, err := usecase.BookSession(ctx, pegawaiID, sessiondomain.BookSessionInput{
		PractitionerID: &practitionerID,
		Type:           sessiondomain.TypeCoaching,
		Title:          "Sesi Orang Lain",
		ClientNIP:      "199001012015031001",
	})
	require.Error(t, err)
	assert.ErrorIs(t, err, sharederrors.ErrForbidden)

	// 2. Pejabat Struktural diperbolehkan menugaskan peserta lain -> Berhasil
	pejabatStruktural := &userdomain.User{
		ID:           strukturalID,
		NIP:          "197501011999031001",
		FullName:     "Kepala Bagian",
		Role:         userdomain.RolePegawai,
		JenisJabatan: "Struktural",
		Eselon:       "III.a",
	}
	targetUser := &userdomain.User{
		ID:       targetPesertaID,
		NIP:      "199001012015031001",
		FullName: "Staf Ditugaskan",
		Role:     userdomain.RolePegawai,
	}
	mockUserRepo.EXPECT().FindByID(ctx, strukturalID).Return(pejabatStruktural, nil)
	mockUserRepo.EXPECT().FindByID(ctx, practitionerID).Return(practitioner, nil)
	mockUserRepo.EXPECT().FindByNIP(ctx, "199001012015031001").Return(targetUser, nil).AnyTimes()
	mockSessionRepo.EXPECT().Create(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, s *sessiondomain.Session) error {
		assert.Equal(t, targetPesertaID, s.ClientID)
		assert.Contains(t, s.Notes, "Pejabat Struktural")
		return nil
	})
	mockSessionRepo.EXPECT().AddPeserta(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().AddPertemuan(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	sess, err := usecase.BookSession(ctx, strukturalID, sessiondomain.BookSessionInput{
		PractitionerID: &practitionerID,
		Type:           sessiondomain.TypeCoaching,
		Title:          "Penugasan oleh Pejabat Struktural",
		ClientNIP:      "199001012015031001",
	})
	require.NoError(t, err)
	require.NotNil(t, sess)

	// 3. Coach / Mentor / Consultant diperbolehkan menugaskan peserta lain -> Berhasil
	coachAssigner := &userdomain.User{
		ID:           coachUserID,
		NIP:          "198201012008011002",
		FullName:     "Coach Senior",
		Role:         userdomain.RolePegawai,
		JenisJabatan: "Fungsional",
		IsCoach:      true,
	}
	mockUserRepo.EXPECT().FindByID(ctx, coachUserID).Return(coachAssigner, nil)
	mockUserRepo.EXPECT().FindByID(ctx, practitionerID).Return(practitioner, nil)
	mockSessionRepo.EXPECT().Create(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().AddPeserta(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().AddPertemuan(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil).AnyTimes()
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	sess2, err := usecase.BookSession(ctx, coachUserID, sessiondomain.BookSessionInput{
		PractitionerID: &practitionerID,
		Type:           sessiondomain.TypeCoaching,
		Title:          "Penugasan oleh Coach",
		ClientNIP:      "199001012015031001",
	})
	require.NoError(t, err)
	require.NotNil(t, sess2)
	assert.Equal(t, sessiondomain.StatusAwaitingPractitioner, sess2.Status)
}

func TestSessionUsecase_PractitionerVerificationWorkflow(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)
	ctx := context.Background()

	sessionID := uuid.New()
	clientID := uuid.New()
	coachID := uuid.New()

	coachUser := &userdomain.User{
		ID:       coachID,
		NIP:      "197801012005011001",
		FullName: "Dr. Coach Utama",
		Role:     userdomain.RolePegawai,
		IsCoach:  true,
	}
	clientUser := &userdomain.User{
		ID:       clientID,
		NIP:      "199201012018011002",
		FullName: "Peserta ASN",
		Role:     userdomain.RolePegawai,
	}

	awaitingSession := &sessiondomain.Session{
		ID:             sessionID,
		ClientID:       clientID,
		Client:         clientUser,
		PractitionerID: coachID,
		Practitioner:   coachUser,
		AtasanNIP:      "197501011999031001",
		AtasanNama:     "Dr. Verifikator Utama",
		Type:           sessiondomain.TypeCoaching,
		Status:         sessiondomain.StatusAwaitingPractitioner,
		Title:          "Coaching Kepemimpinan",
	}

	// 1. Peserta tidak boleh menerima sesi atas nama Coach -> ErrForbidden
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(awaitingSession, nil)
	mockUserRepo.EXPECT().FindByID(ctx, clientID).Return(clientUser, nil)
	err := usecase.UpdateStatus(ctx, sessionID, clientID, userdomain.RolePegawai, sessiondomain.UpdateSessionStatusInput{
		Status: sessiondomain.StatusConfirmed,
		Notes:  "Coba terima sendiri",
	})
	require.Error(t, err)
	assert.ErrorIs(t, err, sharederrors.ErrForbidden)

	// 2. Coach wajib mengisi catatan saat menerima sesi -> ErrBadRequest jika catatan kosong
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(awaitingSession, nil)
	mockUserRepo.EXPECT().FindByID(ctx, coachID).Return(coachUser, nil)
	err = usecase.UpdateStatus(ctx, sessionID, coachID, userdomain.RolePegawai, sessiondomain.UpdateSessionStatusInput{
		Status: sessiondomain.StatusConfirmed,
		Notes:  "   ",
	})
	require.Error(t, err)
	assert.ErrorIs(t, err, sharederrors.ErrBadRequest)

	// 3. Tidak boleh menambah pertemuan saat masih awaiting_practitioner -> ErrSessionNotVerified
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(awaitingSession, nil)
	_, err = usecase.AddMeeting(ctx, sessionID, coachID, userdomain.RolePegawai, sessiondomain.AddMeetingInput{
		Title: "Pertemuan 1",
	})
	require.Error(t, err)
	assert.ErrorIs(t, err, sharederrors.ErrSessionNotVerified)

	// 4. Coach menerima sesi dengan catatan -> status berubah menjadi confirmed, log aktivitas & notifikasi tercatat
	sessionCopyAccept := *awaitingSession
	var acceptLog *sessiondomain.SessionActivityLog
	var acceptNotifs []sessiondomain.UserNotification
	var liveNotifs []*sessiondomain.UserNotification
	usecase.SetNotificationCallback(func(n *sessiondomain.UserNotification) {
		liveNotifs = append(liveNotifs, n)
	})
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(&sessionCopyAccept, nil)
	mockUserRepo.EXPECT().FindByID(ctx, coachID).Return(coachUser, nil)
	mockSessionRepo.EXPECT().Update(ctx, gomock.Any()).DoAndReturn(func(_ context.Context, s *sessiondomain.Session) error {
		assert.Equal(t, sessiondomain.StatusConfirmed, s.Status)
		assert.Equal(t, "accepted", s.PractitionerDecision)
		assert.Equal(t, "Siap mendampingi mulai minggu depan", s.PractitionerNote)
		assert.Equal(t, "Dr. Coach Utama", s.PractitionerDecidedBy)
		assert.NotNil(t, s.PractitionerDecidedAt)
		return nil
	})
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).DoAndReturn(func(_ context.Context, log *sessiondomain.SessionActivityLog) error {
		acceptLog = log
		return nil
	})
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).DoAndReturn(func(_ context.Context, notifs []sessiondomain.UserNotification) error {
		acceptNotifs = append(acceptNotifs, notifs...)
		return nil
	})

	err = usecase.UpdateStatus(ctx, sessionID, coachID, userdomain.RolePegawai, sessiondomain.UpdateSessionStatusInput{
		Status: sessiondomain.StatusConfirmed,
		Notes:  "Siap mendampingi mulai minggu depan",
	})
	require.NoError(t, err)
	require.NotNil(t, acceptLog)
	assert.Equal(t, sessiondomain.ActivityCatVerifikasi, acceptLog.Category)
	assert.Equal(t, "session_accepted_by_practitioner", acceptLog.Action)
	assert.Contains(t, acceptLog.Title, "Diterima Coach")
	assert.Contains(t, acceptLog.Description, "Siap mendampingi mulai minggu depan")
	assert.Contains(t, acceptLog.Metadata, `"decision":"accepted"`)
	assert.Contains(t, acceptLog.Metadata, `"practitioner_note":"Siap mendampingi mulai minggu depan"`)
	require.Len(t, acceptNotifs, 2) // Peserta (client) + Verifikator
	assert.Equal(t, "session_accepted_by_practitioner", acceptNotifs[0].Action)
	assert.Contains(t, acceptNotifs[0].Message, "Siap mendampingi mulai minggu depan")
	assert.Len(t, liveNotifs, 2)

	// 5. Coach menolak sesi dengan catatan -> status berubah menjadi declined, alert red, log aktivitas & notifikasi tercatat
	sessionCopyDecline := *awaitingSession
	var declineLog *sessiondomain.SessionActivityLog
	var declineNotifs []sessiondomain.UserNotification
	liveNotifs = nil
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(&sessionCopyDecline, nil)
	mockUserRepo.EXPECT().FindByID(ctx, coachID).Return(coachUser, nil)
	mockSessionRepo.EXPECT().Update(ctx, gomock.Any()).DoAndReturn(func(_ context.Context, s *sessiondomain.Session) error {
		assert.Equal(t, sessiondomain.StatusDeclined, s.Status)
		assert.Equal(t, "declined", s.PractitionerDecision)
		assert.Equal(t, "Jadwal sedang penuh bulan ini", s.PractitionerNote)
		assert.Equal(t, "red", s.AlertType)
		assert.Equal(t, "Jadwal sedang penuh bulan ini", s.AlertText)
		return nil
	})
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).DoAndReturn(func(_ context.Context, log *sessiondomain.SessionActivityLog) error {
		declineLog = log
		return nil
	})
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).DoAndReturn(func(_ context.Context, notifs []sessiondomain.UserNotification) error {
		declineNotifs = append(declineNotifs, notifs...)
		return nil
	})

	err = usecase.UpdateStatus(ctx, sessionID, coachID, userdomain.RolePegawai, sessiondomain.UpdateSessionStatusInput{
		Status: sessiondomain.StatusDeclined,
		Notes:  "Jadwal sedang penuh bulan ini",
	})
	require.NoError(t, err)
	require.NotNil(t, declineLog)
	assert.Equal(t, sessiondomain.ActivityCatVerifikasi, declineLog.Category)
	assert.Equal(t, "session_declined_by_practitioner", declineLog.Action)
	assert.Contains(t, declineLog.Title, "Ditolak oleh Coach")
	assert.Contains(t, declineLog.Description, "Jadwal sedang penuh bulan ini")
	assert.Contains(t, declineLog.Metadata, `"decision":"declined"`)
	assert.Contains(t, declineLog.Metadata, `"practitioner_note":"Jadwal sedang penuh bulan ini"`)
	require.Len(t, declineNotifs, 2) // Peserta (client) + Verifikator
	assert.Equal(t, "session_declined_by_practitioner", declineNotifs[0].Action)
	assert.Contains(t, declineNotifs[0].Message, "Jadwal sedang penuh bulan ini")
	assert.Len(t, liveNotifs, 2)

	// 6. Sesi yang sudah ditolak tidak bisa diisi laporan pertemuan
	declinedSession := *awaitingSession
	declinedSession.Status = sessiondomain.StatusDeclined
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(&declinedSession, nil)
	_, err = usecase.SaveCatatanPertemuan(ctx, sessionID, clientID, userdomain.RolePegawai, sessiondomain.CatatPertemuanPesertaInput{
		NIP:        clientUser.NIP,
		Nama:       clientUser.FullName,
		Pembahasan: "Catatan uji",
	})
	require.Error(t, err)
	assert.ErrorIs(t, err, sharederrors.ErrBadRequest)
}

func TestSessionUsecase_MonthlyMeetingLimit_MaxTwoMeetingsPerMonth(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	coachID := uuid.New()
	m1ID := uuid.New()
	m2ID := uuid.New()
	m3ID := uuid.New()

	session := &sessiondomain.Session{
		ID:             sessionID,
		PractitionerID: coachID,
		Type:           sessiondomain.TypeCoaching,
		Status:         sessiondomain.StatusConfirmed,
		Meetings: []sessiondomain.Meeting{
			{ID: m1ID, SessionID: sessionID, MeetingNumber: 1, Title: "Pertemuan 1", ScheduledDate: "2026-12-05", JPCollected: 2},
			{ID: m2ID, SessionID: sessionID, MeetingNumber: 2, Title: "Pertemuan 2", ScheduledDate: "2026-12-18", JPCollected: 2},
			{ID: m3ID, SessionID: sessionID, MeetingNumber: 3, Title: "Pertemuan 3", ScheduledDate: "2027-01-10", JPCollected: 2},
		},
	}

	// 1. Adding a 3rd meeting in 2026-12 is ALLOWED (non-blocking), but JPCollected must be 0 (not counted)
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockSessionRepo.EXPECT().AddMeeting(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, m *sessiondomain.Meeting) error {
		assert.Equal(t, 0, m.JPCollected, "Pertemuan ke-3 di bulan yang sama tetap diizinkan namun JP = 0")
		return nil
	})
	mockSessionRepo.EXPECT().AddPertemuan(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, log *sessiondomain.SessionActivityLog) error {
		assert.Contains(t, log.Description, "Peringatan:")
		return nil
	})
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	extraMeeting, err := usecase.AddMeeting(ctx, sessionID, coachID, userdomain.RoleCoach, sessiondomain.AddMeetingInput{
		Title:         "Pertemuan Ke-3 di Bulan Sama",
		ScheduledDate: "2026-12-28",
		MeetingType:   "Daring",
	})
	require.NoError(t, err)
	assert.Equal(t, 0, extraMeeting.JPCollected)

	// 2. Moving meeting #3 from 2027-01 into 2026-12 (which already has 2 meetings) is ALLOWED, but JPCollected becomes 0
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockSessionRepo.EXPECT().FindMeetingByID(ctx, sessionID, m3ID).Return(&session.Meetings[2], nil)
	mockSessionRepo.EXPECT().FindPertemuanByID(ctx, sessionID, m3ID).Return(nil, nil)
	mockSessionRepo.EXPECT().UpdateMeeting(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, m *sessiondomain.Meeting) error {
		assert.Equal(t, 0, m.JPCollected, "Memindahkan pertemuan ke bulan yang sudah penuh 2 pertemuan menjadikan JP = 0")
		return nil
	})
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	movedMeeting, err := usecase.UpdateMeeting(ctx, sessionID, m3ID, coachID, userdomain.RoleCoach, sessiondomain.UpdateMeetingInput{
		ScheduledDate: "2026-12-29",
	})
	require.NoError(t, err)
	assert.Equal(t, 0, movedMeeting.JPCollected)

	// 3. Adding a 4th meeting in a different month (2027-01) on a session that already has >=2 meetings is allowed,
	// but JPCollected = 0 because 1 session is capped at max 4 JP (2 meetings x 2 JP).
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockSessionRepo.EXPECT().AddMeeting(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, m *sessiondomain.Meeting) error {
		assert.Equal(t, 0, m.JPCollected, "1 sesi maksimal 4 JP (2 pertemuan), pertemuan tambahan meski beda bulan tetap 0 JP")
		return nil
	})
	mockSessionRepo.EXPECT().AddPertemuan(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	createdOverflow, err := usecase.AddMeeting(ctx, sessionID, coachID, userdomain.RoleCoach, sessiondomain.AddMeetingInput{
		Title:         "Pertemuan Tambahan Januari",
		ScheduledDate: "2027-01-20",
		MeetingType:   "Luring",
		JPCollected:   6,
	})
	require.NoError(t, err)
	assert.Equal(t, 0, createdOverflow.JPCollected)

	// 4. Adding a 2nd meeting to a session with only 1 existing meeting succeeds and normalizes JPCollected to 2 JP
	freshSessionID := uuid.New()
	freshSession := &sessiondomain.Session{
		ID:             freshSessionID,
		PractitionerID: coachID,
		Status:         sessiondomain.StatusConfirmed,
		Meetings: []sessiondomain.Meeting{
			{ID: uuid.New(), SessionID: freshSessionID, MeetingNumber: 1, ScheduledDate: "2027-01-05", JPCollected: 2},
		},
	}
	mockSessionRepo.EXPECT().FindByID(ctx, freshSessionID).Return(freshSession, nil)
	mockSessionRepo.EXPECT().AddMeeting(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, m *sessiondomain.Meeting) error {
		assert.Equal(t, sessiondomain.JPPerMeeting, m.JPCollected)
		return nil
	})
	mockSessionRepo.EXPECT().AddPertemuan(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	created, err := usecase.AddMeeting(ctx, freshSessionID, coachID, userdomain.RoleCoach, sessiondomain.AddMeetingInput{
		Title:         "Pertemuan Ke-2 Januari",
		ScheduledDate: "2027-01-20",
		MeetingType:   "Luring",
		JPCollected:   6, // Must be normalized to 2 JP
	})
	require.NoError(t, err)
	assert.Equal(t, 2, created.JPCollected)
}

func TestSessionUsecase_MonthlyCertificateJPCap_Max4JPPerPersonAcrossSessions(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	verifikatorID := uuid.New()
	pAID := uuid.New()
	pBID := uuid.New()
	pCID := uuid.New()

	session := &sessiondomain.Session{
		ID:         sessionID,
		Type:       sessiondomain.TypeMentoring,
		Title:      "Mentoring Multi Sesi Bulanan",
		AtasanNIP:  "197501011999031001",
		AtasanNama: "Dr. Verifikator",
		Status:     sessiondomain.StatusPending,
		PesertaList: []sessiondomain.SessionPeserta{
			// Peserta A: 0 JP sebelumnya bulan ini, sesi ini 6 JP -> di-cap menjadi 4 JP
			{ID: uuid.New(), UserID: &pAID, NIP: "199001012015031001", Nama: "Peserta A", CurrentJP: 6},
			// Peserta B: sudah punya 2 JP bulan ini di sesi lain, sesi ini 4 JP -> hanya disetujui 2 JP (total 4 JP)
			{ID: uuid.New(), UserID: &pBID, NIP: "199202022016032002", Nama: "Peserta B", CurrentJP: 4},
			// Peserta C: sudah penuh 4 JP bulan ini di sesi lain -> 0 JP tersisa, tidak terbit sertifikat tambahan
			{ID: uuid.New(), UserID: &pCID, NIP: "199303032017033003", Nama: "Peserta C", CurrentJP: 4},
		},
		PertemuanList: []sessiondomain.SessionPertemuan{
			{ID: uuid.New(), SessionID: sessionID, MeetingNumber: 1, Title: "Pertemuan 1", Status: "completed"},
			{ID: uuid.New(), SessionID: sessionID, MeetingNumber: 2, Title: "Pertemuan 2", Status: "completed"},
		},
	}

	var generated []*sessiondomain.SessionCertificate
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, verifikatorID).Return(&userdomain.User{
		ID: verifikatorID, NIP: "197501011999031001", FullName: "Dr. Verifikator", Role: userdomain.RolePegawai,
	}, nil)
	mockSessionRepo.EXPECT().UpdateStatus(ctx, sessionID, sessiondomain.StatusCompleted, "Disetujui").Return(nil)

	mockSessionRepo.EXPECT().SumApprovedMonthlyJPByNIP(ctx, "199001012015031001", gomock.Any(), sessionID).Return(0, nil)
	mockSessionRepo.EXPECT().SumApprovedMonthlyJPByNIP(ctx, "199202022016032002", gomock.Any(), sessionID).Return(2, nil)
	mockSessionRepo.EXPECT().SumApprovedMonthlyJPByNIP(ctx, "199303032017033003", gomock.Any(), sessionID).Return(4, nil)

	mockSessionRepo.EXPECT().UpsertSessionCertificate(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, cert *sessiondomain.SessionCertificate) error {
		generated = append(generated, cert)
		return nil
	}).Times(2)
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	err := usecase.UpdateStatus(ctx, sessionID, verifikatorID, userdomain.RolePegawai, sessiondomain.UpdateSessionStatusInput{
		Status: sessiondomain.StatusCompleted,
		Notes:  "Disetujui",
	})
	require.NoError(t, err)
	require.Len(t, generated, 2, "Peserta C yang sudah mencapai 4 JP bulan ini tidak boleh mendapat sertifikat tambahan")

	jpByNIP := make(map[string]int)
	for _, c := range generated {
		jpByNIP[c.PesertaNIP] = c.JPEarned
	}
	assert.Equal(t, 4, jpByNIP["199001012015031001"], "Peserta A dibatasi maksimal 4 JP per bulan")
	assert.Equal(t, 2, jpByNIP["199202022016032002"], "Peserta B hanya mendapat sisa kuota 2 JP (2 + 2 = 4 JP/bulan)")
	_, hasC := jpByNIP["199303032017033003"]
	assert.False(t, hasC, "Peserta C sudah mencapai batas 4 JP/bulan")
}

func TestSessionUsecase_LiveChat_ClosedWhenSessionSubmittedOrCompleted(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	coachID := uuid.New()

	closedStatuses := []sessiondomain.SessionStatus{
		sessiondomain.StatusAwaitingParticipantResult,
		sessiondomain.StatusPending,
		sessiondomain.StatusCompleted,
		sessiondomain.StatusCancelled,
		sessiondomain.StatusDeclined,
	}

	for _, st := range closedStatuses {
		session := &sessiondomain.Session{
			ID:             sessionID,
			Type:           sessiondomain.TypeCoaching,
			PractitionerID: coachID,
			Status:         st,
		}
		mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
		mockUserRepo.EXPECT().FindByID(ctx, coachID).Return(&userdomain.User{
			ID:       coachID,
			FullName: "Coach Budi",
			Role:     userdomain.RolePegawai,
		}, nil).AnyTimes()

		_, err := usecase.SendChatMessage(ctx, sessionID, coachID, userdomain.RolePegawai, sessiondomain.SendChatMessageInput{
			Content: "Halo masih bisa chat?",
		})
		require.ErrorIs(t, err, sharederrors.ErrBadRequest, "Chat harus tertutup pada status %s", st)
	}
}

func TestSessionUsecase_Certificates_IssuedForBothPesertaAndPractitioner(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	verifikatorID := uuid.New()
	coachID := uuid.New()
	pesertaID := uuid.New()

	session := &sessiondomain.Session{
		ID:             sessionID,
		Type:           sessiondomain.TypeCoaching,
		Title:          "Coaching Pengembangan Kepemimpinan",
		PractitionerID: coachID,
		Practitioner: &userdomain.User{
			ID:        coachID,
			NIP:       "198001012005011001",
			FullName:  "Coach Budi",
			Jabatan:   "Widyaiswara Ahli Madya",
			UnitKerja: "BPSDM Perhubungan",
		},
		AtasanNIP:  "197501011999031001",
		AtasanNama: "Dr. Verifikator",
		Status:     sessiondomain.StatusPending,
		CurrentJP:  4,
		PesertaList: []sessiondomain.SessionPeserta{
			{ID: uuid.New(), UserID: &pesertaID, NIP: "199001012015031001", Nama: "Andi Peserta", CurrentJP: 4},
		},
		PertemuanList: []sessiondomain.SessionPertemuan{
			{ID: uuid.New(), SessionID: sessionID, MeetingNumber: 1, Title: "Pertemuan 1", Status: "completed"},
			{ID: uuid.New(), SessionID: sessionID, MeetingNumber: 2, Title: "Pertemuan 2", Status: "completed"},
		},
	}

	var generated []*sessiondomain.SessionCertificate
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, verifikatorID).Return(&userdomain.User{
		ID: verifikatorID, NIP: "197501011999031001", FullName: "Dr. Verifikator", Role: userdomain.RolePegawai,
	}, nil)
	mockSessionRepo.EXPECT().UpdateStatus(ctx, sessionID, sessiondomain.StatusCompleted, "Disetujui").Return(nil)
	mockSessionRepo.EXPECT().SumApprovedMonthlyJPByNIP(ctx, "199001012015031001", gomock.Any(), sessionID).Return(0, nil)
	mockSessionRepo.EXPECT().SumApprovedMonthlyJPByNIP(ctx, "198001012005011001", gomock.Any(), sessionID).Return(0, nil)
	mockSessionRepo.EXPECT().UpsertSessionCertificate(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, cert *sessiondomain.SessionCertificate) error {
		generated = append(generated, cert)
		return nil
	}).Times(2)
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	err := usecase.UpdateStatus(ctx, sessionID, verifikatorID, userdomain.RolePegawai, sessiondomain.UpdateSessionStatusInput{
		Status: sessiondomain.StatusCompleted,
		Notes:  "Disetujui",
	})
	require.NoError(t, err)
	require.Len(t, generated, 2, "Peserta dan Coach keduanya wajib menerima sertifikat & JP")

	byNIP := make(map[string]*sessiondomain.SessionCertificate)
	for _, c := range generated {
		byNIP[c.PesertaNIP] = c
	}

	require.Contains(t, byNIP, "199001012015031001")
	assert.Equal(t, "peserta", byNIP["199001012015031001"].RecipientRole)
	assert.Equal(t, 4, byNIP["199001012015031001"].JPEarned)

	require.Contains(t, byNIP, "198001012005011001")
	assert.Equal(t, "coach", byNIP["198001012005011001"].RecipientRole)
	assert.Equal(t, 4, byNIP["198001012005011001"].JPEarned)
	assert.Contains(t, byNIP["198001012005011001"].CertificateNumber, "-PR-")
}

func TestSessionUsecase_EmployeeMonthlyQuotaCrossSession_ZeroJPWhenFull(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	pertemuanID := uuid.New()
	pesertaID := uuid.New()
	coachID := uuid.New()
	pesertaNIP := "199001012015031001"

	session := &sessiondomain.Session{
		ID:             sessionID,
		Type:           sessiondomain.TypeCoaching,
		Title:          "Sesi Kedua Bulan Sama",
		PractitionerID: coachID,
		Status:         sessiondomain.StatusConfirmed,
		PesertaList: []sessiondomain.SessionPeserta{
			{ID: uuid.New(), UserID: &pesertaID, NIP: pesertaNIP, Nama: "Andi Peserta"},
		},
		PertemuanList: []sessiondomain.SessionPertemuan{
			{ID: pertemuanID, SessionID: sessionID, MeetingNumber: 1, Title: "Pertemuan 1", ScheduledDate: "2026-12-23", Status: "draft"},
		},
	}

	// 1. Peserta sudah memiliki 4 JP disetujui di bulan 2026-12 dari sesi lain -> Coach mengisi catatan tetap tersimpan dengan JPCollected = 0
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, coachID).Return(&userdomain.User{
		ID: coachID, NIP: "198001012005011001", FullName: "Coach Budi", Role: userdomain.RolePegawai,
	}, nil)
	mockSessionRepo.EXPECT().FindPertemuanByID(ctx, sessionID, pertemuanID).Return(&session.PertemuanList[0], nil)
	mockSessionRepo.EXPECT().UpdatePertemuan(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().SumCommittedMonthlyJPByNIP(ctx, pesertaNIP, "2026-12", sessionID, gomock.Any()).Return(4, nil)
	mockSessionRepo.EXPECT().SaveCatatanPertemuan(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, c *sessiondomain.SessionPertemuanPesertaCatatan) error {
		assert.Equal(t, 0, c.JPCollected, "Jika JP bulanan pegawai sudah terpenuhi 4 JP di sesi lain, catatan baru mendapat 0 JP")
		return nil
	})
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	savedNote, err := usecase.SaveCatatanPertemuan(ctx, sessionID, coachID, userdomain.RolePegawai, sessiondomain.CatatPertemuanPesertaInput{
		SessionPertemuanID: pertemuanID,
		NIP:                pesertaNIP,
		Nama:               "Andi Peserta",
		Pembahasan:         "Pembahasan tambahan meski kuota bulanan sudah 4 JP",
	})
	require.NoError(t, err)
	assert.Equal(t, 0, savedNote.JPCollected)

	// 2. GetMyJPSummary mengembalikan ringkasan JP Bulanan & Tahunan pegawai (termasuk peran Peserta + Pendamping)
	mockUserRepo.EXPECT().FindByID(ctx, pesertaID).Return(&userdomain.User{
		ID: pesertaID, NIP: pesertaNIP, FullName: "Andi Peserta", Role: userdomain.RolePegawai,
	}, nil).Times(2)
	mockSessionRepo.EXPECT().FindByInvolvement(ctx, pesertaID, pesertaNIP).Return([]sessiondomain.Session{}, nil)
	mockSessionRepo.EXPECT().GetEmployeeJPSummaryByNIP(ctx, pesertaNIP, 2026, "2026-12").Return(&sessiondomain.EmployeeJPSummary{
		NIP:                   pesertaNIP,
		Nama:                  "Andi Peserta",
		Year:                  2026,
		Month:                 "2026-12",
		MonthlyJP:             4,
		MaxMonthlyJP:          4,
		RemainingMonthlyJP:    0,
		IsMonthlyQuotaReached: true,
		AnnualJP:              12,
		TargetAnnualJP:        20,
		RemainingAnnualJP:     8,
		CoachingJP:            8,
		MentoringJP:           4,
		PesertaJP:             8,
		PractitionerJP:        4,
	}, nil)

	jpSummary, err := usecase.GetMyJPSummary(ctx, pesertaID, userdomain.RolePegawai, 2026, "2026-12")
	require.NoError(t, err)
	assert.Equal(t, 4, jpSummary.MonthlyJP)
	assert.True(t, jpSummary.IsMonthlyQuotaReached)
	assert.Equal(t, 12, jpSummary.AnnualJP)
	assert.Equal(t, 4, jpSummary.PractitionerJP)
}

func TestSessionUsecase_Certificates_PractitionerSkippedWhenMonthly4JPFull(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockSessionRepo := mocks.NewMockSessionRepository(ctrl)
	mockUserRepo := mocks.NewMockUserRepository(ctrl)
	usecase := sessionusecase.NewSessionUsecase(mockSessionRepo, mockUserRepo, nil)

	ctx := context.Background()
	sessionID := uuid.New()
	verifikatorID := uuid.New()
	coachID := uuid.New()
	pesertaID := uuid.New()

	session := &sessiondomain.Session{
		ID:             sessionID,
		Type:           sessiondomain.TypeMentoring,
		Title:          "Mentoring Lanjutan",
		PractitionerID: coachID,
		Practitioner: &userdomain.User{
			ID:       coachID,
			NIP:      "198001012005011001",
			FullName: "Mentor Penuh Kuota",
		},
		AtasanNIP:  "197501011999031001",
		AtasanNama: "Dr. Verifikator",
		Status:     sessiondomain.StatusPending,
		CurrentJP:  4,
		PesertaList: []sessiondomain.SessionPeserta{
			{ID: uuid.New(), UserID: &pesertaID, NIP: "199001012015031001", Nama: "Peserta Baru", CurrentJP: 4},
		},
		PertemuanList: []sessiondomain.SessionPertemuan{
			{ID: uuid.New(), SessionID: sessionID, MeetingNumber: 1, Title: "Pertemuan 1", Status: "completed"},
			{ID: uuid.New(), SessionID: sessionID, MeetingNumber: 2, Title: "Pertemuan 2", Status: "completed"},
		},
	}

	var generated []*sessiondomain.SessionCertificate
	mockSessionRepo.EXPECT().FindByID(ctx, sessionID).Return(session, nil)
	mockUserRepo.EXPECT().FindByID(ctx, verifikatorID).Return(&userdomain.User{
		ID: verifikatorID, NIP: "197501011999031001", FullName: "Dr. Verifikator", Role: userdomain.RolePegawai,
	}, nil)
	mockSessionRepo.EXPECT().UpdateStatus(ctx, sessionID, sessiondomain.StatusCompleted, "Disetujui").Return(nil)
	// Peserta belum punya JP bulan ini (0 JP) -> berhak dapat sertifikat 4 JP
	mockSessionRepo.EXPECT().SumApprovedMonthlyJPByNIP(ctx, "199001012015031001", gomock.Any(), sessionID).Return(0, nil)
	// Mentor SUDAH punya 4 JP bulan ini dari sesi lain -> TIDAK mendapat JP dan TIDAK diterbitkan sertifikat
	mockSessionRepo.EXPECT().SumApprovedMonthlyJPByNIP(ctx, "198001012005011001", gomock.Any(), sessionID).Return(4, nil)
	mockSessionRepo.EXPECT().UpsertSessionCertificate(ctx, gomock.Any()).DoAndReturn(func(ctx context.Context, cert *sessiondomain.SessionCertificate) error {
		generated = append(generated, cert)
		return nil
	}).Times(1)
	mockSessionRepo.EXPECT().CreateActivityLog(ctx, gomock.Any()).Return(nil)
	mockSessionRepo.EXPECT().CreateNotifications(ctx, gomock.Any()).Return(nil).AnyTimes()

	err := usecase.UpdateStatus(ctx, sessionID, verifikatorID, userdomain.RolePegawai, sessiondomain.UpdateSessionStatusInput{
		Status: sessiondomain.StatusCompleted,
		Notes:  "Disetujui",
	})
	require.NoError(t, err)
	require.Len(t, generated, 1, "Hanya Peserta yang menerima sertifikat; Mentor yang sudah 4 JP bulan ini tidak mendapat sertifikat")
	assert.Equal(t, "199001012015031001", generated[0].PesertaNIP)
	assert.Equal(t, "peserta", generated[0].RecipientRole)
	assert.Equal(t, 4, generated[0].JPEarned)
}
