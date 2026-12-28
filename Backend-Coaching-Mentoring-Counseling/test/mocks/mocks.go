package mocks

import (
	"context"
	"reflect"
	"time"

	"github.com/google/uuid"
	authdomain "github.com/kalanara/cmc-backend/internal/modules/auth/domain"
	sessiondomain "github.com/kalanara/cmc-backend/internal/modules/session/domain"
	userdomain "github.com/kalanara/cmc-backend/internal/modules/user/domain"
	"go.uber.org/mock/gomock"
)

// MockUserRepository is a mock of UserRepository interface.
type MockUserRepository struct {
	ctrl     *gomock.Controller
	recorder *MockUserRepositoryMockRecorder
}

type MockUserRepositoryMockRecorder struct {
	mock *MockUserRepository
}

func NewMockUserRepository(ctrl *gomock.Controller) *MockUserRepository {
	mock := &MockUserRepository{ctrl: ctrl}
	mock.recorder = &MockUserRepositoryMockRecorder{mock}
	return mock
}

func (m *MockUserRepository) EXPECT() *MockUserRepositoryMockRecorder {
	return m.recorder
}

func (m *MockUserRepository) Create(ctx context.Context, user *userdomain.User) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "Create", ctx, user)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockUserRepositoryMockRecorder) Create(ctx, user interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "Create", reflect.TypeOf((*MockUserRepository)(nil).Create), ctx, user)
}

func (m *MockUserRepository) FindByID(ctx context.Context, id uuid.UUID) (*userdomain.User, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "FindByID", ctx, id)
	ret0, _ := ret[0].(*userdomain.User)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockUserRepositoryMockRecorder) FindByID(ctx, id interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "FindByID", reflect.TypeOf((*MockUserRepository)(nil).FindByID), ctx, id)
}

func (m *MockUserRepository) FindByEmail(ctx context.Context, email string) (*userdomain.User, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "FindByEmail", ctx, email)
	ret0, _ := ret[0].(*userdomain.User)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockUserRepositoryMockRecorder) FindByEmail(ctx, email interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "FindByEmail", reflect.TypeOf((*MockUserRepository)(nil).FindByEmail), ctx, email)
}

func (m *MockUserRepository) FindByNIP(ctx context.Context, nip string) (*userdomain.User, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "FindByNIP", ctx, nip)
	ret0, _ := ret[0].(*userdomain.User)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockUserRepositoryMockRecorder) FindByNIP(ctx, nip interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "FindByNIP", reflect.TypeOf((*MockUserRepository)(nil).FindByNIP), ctx, nip)
}

func (m *MockUserRepository) Update(ctx context.Context, user *userdomain.User) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "Update", ctx, user)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockUserRepositoryMockRecorder) Update(ctx, user interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "Update", reflect.TypeOf((*MockUserRepository)(nil).Update), ctx, user)
}

func (m *MockUserRepository) Delete(ctx context.Context, id uuid.UUID) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "Delete", ctx, id)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockUserRepositoryMockRecorder) Delete(ctx, id interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "Delete", reflect.TypeOf((*MockUserRepository)(nil).Delete), ctx, id)
}

func (m *MockUserRepository) ListByRole(ctx context.Context, role userdomain.Role) ([]userdomain.User, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListByRole", ctx, role)
	ret0, _ := ret[0].([]userdomain.User)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockUserRepositoryMockRecorder) ListByRole(ctx, role interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListByRole", reflect.TypeOf((*MockUserRepository)(nil).ListByRole), ctx, role)
}

func (m *MockUserRepository) CountAdminsByUnitKerja(ctx context.Context, unitKerja string) (int64, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "CountAdminsByUnitKerja", ctx, unitKerja)
	ret0, _ := ret[0].(int64)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockUserRepositoryMockRecorder) CountAdminsByUnitKerja(ctx, unitKerja interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "CountAdminsByUnitKerja", reflect.TypeOf((*MockUserRepository)(nil).CountAdminsByUnitKerja), ctx, unitKerja)
}

func (m *MockUserRepository) FindRolesByNIPs(ctx context.Context, nips []string) (map[string]userdomain.Role, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "FindRolesByNIPs", ctx, nips)
	ret0, _ := ret[0].(map[string]userdomain.Role)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockUserRepositoryMockRecorder) FindRolesByNIPs(ctx, nips interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "FindRolesByNIPs", reflect.TypeOf((*MockUserRepository)(nil).FindRolesByNIPs), ctx, nips)
}

func (m *MockUserRepository) EnsurePractitionerSchema(ctx context.Context) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "EnsurePractitionerSchema", ctx)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockUserRepositoryMockRecorder) EnsurePractitionerSchema(ctx interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "EnsurePractitionerSchema", reflect.TypeOf((*MockUserRepository)(nil).EnsurePractitionerSchema), ctx)
}

func (m *MockUserRepository) FindPractitionerInfoByNIPs(ctx context.Context, nips []string) (map[string]userdomain.PractitionerSummary, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "FindPractitionerInfoByNIPs", ctx, nips)
	ret0, _ := ret[0].(map[string]userdomain.PractitionerSummary)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockUserRepositoryMockRecorder) FindPractitionerInfoByNIPs(ctx, nips interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "FindPractitionerInfoByNIPs", reflect.TypeOf((*MockUserRepository)(nil).FindPractitionerInfoByNIPs), ctx, nips)
}

func (m *MockUserRepository) ListAvailablePractitioners(ctx context.Context, roleType string, search string, unitKerja string, limit int) ([]userdomain.AvailablePractitioner, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListAvailablePractitioners", ctx, roleType, search, unitKerja, limit)
	ret0, _ := ret[0].([]userdomain.AvailablePractitioner)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockUserRepositoryMockRecorder) ListAvailablePractitioners(ctx, roleType, search, unitKerja, limit interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListAvailablePractitioners", reflect.TypeOf((*MockUserRepository)(nil).ListAvailablePractitioners), ctx, roleType, search, unitKerja, limit)
}

func (m *MockUserRepository) ListCertificatesByNIP(ctx context.Context, nip string) ([]userdomain.PractitionerCertificate, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListCertificatesByNIP", ctx, nip)
	ret0, _ := ret[0].([]userdomain.PractitionerCertificate)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockUserRepositoryMockRecorder) ListCertificatesByNIP(ctx, nip interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListCertificatesByNIP", reflect.TypeOf((*MockUserRepository)(nil).ListCertificatesByNIP), ctx, nip)
}

func (m *MockUserRepository) CreateCertificate(ctx context.Context, cert *userdomain.PractitionerCertificate) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "CreateCertificate", ctx, cert)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockUserRepositoryMockRecorder) CreateCertificate(ctx, cert interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "CreateCertificate", reflect.TypeOf((*MockUserRepository)(nil).CreateCertificate), ctx, cert)
}

func (m *MockUserRepository) FindCertificateByID(ctx context.Context, id uuid.UUID) (*userdomain.PractitionerCertificate, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "FindCertificateByID", ctx, id)
	ret0, _ := ret[0].(*userdomain.PractitionerCertificate)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockUserRepositoryMockRecorder) FindCertificateByID(ctx, id interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "FindCertificateByID", reflect.TypeOf((*MockUserRepository)(nil).FindCertificateByID), ctx, id)
}

func (m *MockUserRepository) DeleteCertificate(ctx context.Context, id uuid.UUID) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "DeleteCertificate", ctx, id)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockUserRepositoryMockRecorder) DeleteCertificate(ctx, id interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "DeleteCertificate", reflect.TypeOf((*MockUserRepository)(nil).DeleteCertificate), ctx, id)
}

// MockTokenBlacklistRepository
type MockTokenBlacklistRepository struct {
	ctrl     *gomock.Controller
	recorder *MockTokenBlacklistRepositoryMockRecorder
}

type MockTokenBlacklistRepositoryMockRecorder struct {
	mock *MockTokenBlacklistRepository
}

func NewMockTokenBlacklistRepository(ctrl *gomock.Controller) *MockTokenBlacklistRepository {
	mock := &MockTokenBlacklistRepository{ctrl: ctrl}
	mock.recorder = &MockTokenBlacklistRepositoryMockRecorder{mock}
	return mock
}

func (m *MockTokenBlacklistRepository) EXPECT() *MockTokenBlacklistRepositoryMockRecorder {
	return m.recorder
}

func (m *MockTokenBlacklistRepository) BlacklistToken(ctx context.Context, jti string, ttl time.Duration) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "BlacklistToken", ctx, jti, ttl)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockTokenBlacklistRepositoryMockRecorder) BlacklistToken(ctx, jti, ttl interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "BlacklistToken", reflect.TypeOf((*MockTokenBlacklistRepository)(nil).BlacklistToken), ctx, jti, ttl)
}

func (m *MockTokenBlacklistRepository) IsTokenBlacklisted(ctx context.Context, jti string) (bool, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "IsTokenBlacklisted", ctx, jti)
	ret0, _ := ret[0].(bool)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockTokenBlacklistRepositoryMockRecorder) IsTokenBlacklisted(ctx, jti interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "IsTokenBlacklisted", reflect.TypeOf((*MockTokenBlacklistRepository)(nil).IsTokenBlacklisted), ctx, jti)
}

// MockJWTService
type MockJWTService struct {
	ctrl     *gomock.Controller
	recorder *MockJWTServiceMockRecorder
}

type MockJWTServiceMockRecorder struct {
	mock *MockJWTService
}

func NewMockJWTService(ctrl *gomock.Controller) *MockJWTService {
	mock := &MockJWTService{ctrl: ctrl}
	mock.recorder = &MockJWTServiceMockRecorder{mock}
	return mock
}

func (m *MockJWTService) EXPECT() *MockJWTServiceMockRecorder {
	return m.recorder
}

func (m *MockJWTService) GenerateTokenPair(user *userdomain.User) (*authdomain.TokenPair, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "GenerateTokenPair", user)
	ret0, _ := ret[0].(*authdomain.TokenPair)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockJWTServiceMockRecorder) GenerateTokenPair(user interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "GenerateTokenPair", reflect.TypeOf((*MockJWTService)(nil).GenerateTokenPair), user)
}

func (m *MockJWTService) ValidateToken(tokenString string) (*authdomain.JWTClaims, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ValidateToken", tokenString)
	ret0, _ := ret[0].(*authdomain.JWTClaims)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockJWTServiceMockRecorder) ValidateToken(tokenString interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ValidateToken", reflect.TypeOf((*MockJWTService)(nil).ValidateToken), tokenString)
}

// MockPasswordHasher
type MockPasswordHasher struct {
	ctrl     *gomock.Controller
	recorder *MockPasswordHasherMockRecorder
}

type MockPasswordHasherMockRecorder struct {
	mock *MockPasswordHasher
}

func NewMockPasswordHasher(ctrl *gomock.Controller) *MockPasswordHasher {
	mock := &MockPasswordHasher{ctrl: ctrl}
	mock.recorder = &MockPasswordHasherMockRecorder{mock}
	return mock
}

func (m *MockPasswordHasher) EXPECT() *MockPasswordHasherMockRecorder {
	return m.recorder
}

func (m *MockPasswordHasher) HashPassword(password string) (string, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "HashPassword", password)
	ret0, _ := ret[0].(string)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockPasswordHasherMockRecorder) HashPassword(password interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "HashPassword", reflect.TypeOf((*MockPasswordHasher)(nil).HashPassword), password)
}

func (m *MockPasswordHasher) CheckPassword(plainPassword, hashedPassword string) bool {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "CheckPassword", plainPassword, hashedPassword)
	ret0, _ := ret[0].(bool)
	return ret0
}

func (mr *MockPasswordHasherMockRecorder) CheckPassword(plainPassword, hashedPassword interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "CheckPassword", reflect.TypeOf((*MockPasswordHasher)(nil).CheckPassword), plainPassword, hashedPassword)
}

// MockSessionRepository
type MockSessionRepository struct {
	ctrl     *gomock.Controller
	recorder *MockSessionRepositoryMockRecorder
}

type MockSessionRepositoryMockRecorder struct {
	mock *MockSessionRepository
}

func NewMockSessionRepository(ctrl *gomock.Controller) *MockSessionRepository {
	mock := &MockSessionRepository{ctrl: ctrl}
	mock.recorder = &MockSessionRepositoryMockRecorder{mock}
	return mock
}

func (m *MockSessionRepository) EXPECT() *MockSessionRepositoryMockRecorder {
	return m.recorder
}

func (m *MockSessionRepository) EnsureModeratorSchema(ctx context.Context) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "EnsureModeratorSchema", ctx)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) EnsureModeratorSchema(ctx interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "EnsureModeratorSchema", reflect.TypeOf((*MockSessionRepository)(nil).EnsureModeratorSchema), ctx)
}

func (m *MockSessionRepository) Create(ctx context.Context, session *sessiondomain.Session) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "Create", ctx, session)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) Create(ctx, session interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "Create", reflect.TypeOf((*MockSessionRepository)(nil).Create), ctx, session)
}

func (m *MockSessionRepository) FindByID(ctx context.Context, id uuid.UUID) (*sessiondomain.Session, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "FindByID", ctx, id)
	ret0, _ := ret[0].(*sessiondomain.Session)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) FindByID(ctx, id interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "FindByID", reflect.TypeOf((*MockSessionRepository)(nil).FindByID), ctx, id)
}

func (m *MockSessionRepository) FindByClientID(ctx context.Context, clientID uuid.UUID) ([]sessiondomain.Session, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "FindByClientID", ctx, clientID)
	ret0, _ := ret[0].([]sessiondomain.Session)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) FindByClientID(ctx, clientID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "FindByClientID", reflect.TypeOf((*MockSessionRepository)(nil).FindByClientID), ctx, clientID)
}

func (m *MockSessionRepository) FindByPractitionerID(ctx context.Context, practitionerID uuid.UUID) ([]sessiondomain.Session, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "FindByPractitionerID", ctx, practitionerID)
	ret0, _ := ret[0].([]sessiondomain.Session)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) FindByPractitionerID(ctx, practitionerID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "FindByPractitionerID", reflect.TypeOf((*MockSessionRepository)(nil).FindByPractitionerID), ctx, practitionerID)
}

func (m *MockSessionRepository) FindAll(ctx context.Context) ([]sessiondomain.Session, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "FindAll", ctx)
	ret0, _ := ret[0].([]sessiondomain.Session)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) FindAll(ctx interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "FindAll", reflect.TypeOf((*MockSessionRepository)(nil).FindAll), ctx)
}

func (m *MockSessionRepository) FindByInvolvement(ctx context.Context, userID uuid.UUID, userNIP string) ([]sessiondomain.Session, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "FindByInvolvement", ctx, userID, userNIP)
	ret0, _ := ret[0].([]sessiondomain.Session)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) FindByInvolvement(ctx, userID, userNIP interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "FindByInvolvement", reflect.TypeOf((*MockSessionRepository)(nil).FindByInvolvement), ctx, userID, userNIP)
}

func (m *MockSessionRepository) FindPaginated(ctx context.Context, isAdmin bool, userID uuid.UUID, nip string, filter sessiondomain.SessionListFilter) ([]sessiondomain.Session, int64, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "FindPaginated", ctx, isAdmin, userID, nip, filter)
	ret0, _ := ret[0].([]sessiondomain.Session)
	ret1, _ := ret[1].(int64)
	ret2, _ := ret[2].(error)
	return ret0, ret1, ret2
}

func (mr *MockSessionRepositoryMockRecorder) FindPaginated(ctx, isAdmin, userID, nip, filter interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "FindPaginated", reflect.TypeOf((*MockSessionRepository)(nil).FindPaginated), ctx, isAdmin, userID, nip, filter)
}

func (m *MockSessionRepository) Update(ctx context.Context, session *sessiondomain.Session) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "Update", ctx, session)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) Update(ctx, session interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "Update", reflect.TypeOf((*MockSessionRepository)(nil).Update), ctx, session)
}

func (m *MockSessionRepository) UpdateStatus(ctx context.Context, id uuid.UUID, status sessiondomain.SessionStatus, notes string) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "UpdateStatus", ctx, id, status, notes)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) UpdateStatus(ctx, id, status, notes interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "UpdateStatus", reflect.TypeOf((*MockSessionRepository)(nil).UpdateStatus), ctx, id, status, notes)
}

func (m *MockSessionRepository) AddMeeting(ctx context.Context, meeting *sessiondomain.Meeting) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "AddMeeting", ctx, meeting)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) AddMeeting(ctx, meeting interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "AddMeeting", reflect.TypeOf((*MockSessionRepository)(nil).AddMeeting), ctx, meeting)
}

func (m *MockSessionRepository) UpdateMeeting(ctx context.Context, meeting *sessiondomain.Meeting) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "UpdateMeeting", ctx, meeting)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) UpdateMeeting(ctx, meeting interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "UpdateMeeting", reflect.TypeOf((*MockSessionRepository)(nil).UpdateMeeting), ctx, meeting)
}

func (m *MockSessionRepository) FindMeetingByID(ctx context.Context, sessionID uuid.UUID, meetingID uuid.UUID) (*sessiondomain.Meeting, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "FindMeetingByID", ctx, sessionID, meetingID)
	ret0, _ := ret[0].(*sessiondomain.Meeting)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) FindMeetingByID(ctx, sessionID, meetingID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "FindMeetingByID", reflect.TypeOf((*MockSessionRepository)(nil).FindMeetingByID), ctx, sessionID, meetingID)
}

func (m *MockSessionRepository) DeleteMeeting(ctx context.Context, sessionID uuid.UUID, meetingID uuid.UUID) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "DeleteMeeting", ctx, sessionID, meetingID)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) DeleteMeeting(ctx, sessionID, meetingID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "DeleteMeeting", reflect.TypeOf((*MockSessionRepository)(nil).DeleteMeeting), ctx, sessionID, meetingID)
}

func (m *MockSessionRepository) AddPeserta(ctx context.Context, peserta *sessiondomain.SessionPeserta) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "AddPeserta", ctx, peserta)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) AddPeserta(ctx, peserta interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "AddPeserta", reflect.TypeOf((*MockSessionRepository)(nil).AddPeserta), ctx, peserta)
}

func (m *MockSessionRepository) ListPeserta(ctx context.Context, sessionID uuid.UUID) ([]sessiondomain.SessionPeserta, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListPeserta", ctx, sessionID)
	ret0, _ := ret[0].([]sessiondomain.SessionPeserta)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) ListPeserta(ctx, sessionID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListPeserta", reflect.TypeOf((*MockSessionRepository)(nil).ListPeserta), ctx, sessionID)
}

func (m *MockSessionRepository) DeletePeserta(ctx context.Context, sessionID uuid.UUID, pesertaID uuid.UUID) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "DeletePeserta", ctx, sessionID, pesertaID)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) DeletePeserta(ctx, sessionID, pesertaID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "DeletePeserta", reflect.TypeOf((*MockSessionRepository)(nil).DeletePeserta), ctx, sessionID, pesertaID)
}

func (m *MockSessionRepository) SetModerator(ctx context.Context, sessionID uuid.UUID, pesertaID *uuid.UUID) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "SetModerator", ctx, sessionID, pesertaID)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) SetModerator(ctx, sessionID, pesertaID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "SetModerator", reflect.TypeOf((*MockSessionRepository)(nil).SetModerator), ctx, sessionID, pesertaID)
}

func (m *MockSessionRepository) AddPertemuan(ctx context.Context, pertemuan *sessiondomain.SessionPertemuan) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "AddPertemuan", ctx, pertemuan)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) AddPertemuan(ctx, pertemuan interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "AddPertemuan", reflect.TypeOf((*MockSessionRepository)(nil).AddPertemuan), ctx, pertemuan)
}

func (m *MockSessionRepository) UpdatePertemuan(ctx context.Context, pertemuan *sessiondomain.SessionPertemuan) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "UpdatePertemuan", ctx, pertemuan)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) UpdatePertemuan(ctx, pertemuan interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "UpdatePertemuan", reflect.TypeOf((*MockSessionRepository)(nil).UpdatePertemuan), ctx, pertemuan)
}

func (m *MockSessionRepository) FindPertemuanByID(ctx context.Context, sessionID uuid.UUID, pertemuanID uuid.UUID) (*sessiondomain.SessionPertemuan, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "FindPertemuanByID", ctx, sessionID, pertemuanID)
	ret0, _ := ret[0].(*sessiondomain.SessionPertemuan)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) FindPertemuanByID(ctx, sessionID, pertemuanID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "FindPertemuanByID", reflect.TypeOf((*MockSessionRepository)(nil).FindPertemuanByID), ctx, sessionID, pertemuanID)
}

func (m *MockSessionRepository) ListPertemuan(ctx context.Context, sessionID uuid.UUID) ([]sessiondomain.SessionPertemuan, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListPertemuan", ctx, sessionID)
	ret0, _ := ret[0].([]sessiondomain.SessionPertemuan)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) ListPertemuan(ctx, sessionID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListPertemuan", reflect.TypeOf((*MockSessionRepository)(nil).ListPertemuan), ctx, sessionID)
}

func (m *MockSessionRepository) SaveCatatanPertemuan(ctx context.Context, catatan *sessiondomain.SessionPertemuanPesertaCatatan) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "SaveCatatanPertemuan", ctx, catatan)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) SaveCatatanPertemuan(ctx, catatan interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "SaveCatatanPertemuan", reflect.TypeOf((*MockSessionRepository)(nil).SaveCatatanPertemuan), ctx, catatan)
}

func (m *MockSessionRepository) ListCatatanByPertemuan(ctx context.Context, pertemuanID uuid.UUID) ([]sessiondomain.SessionPertemuanPesertaCatatan, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListCatatanByPertemuan", ctx, pertemuanID)
	ret0, _ := ret[0].([]sessiondomain.SessionPertemuanPesertaCatatan)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) ListCatatanByPertemuan(ctx, pertemuanID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListCatatanByPertemuan", reflect.TypeOf((*MockSessionRepository)(nil).ListCatatanByPertemuan), ctx, pertemuanID)
}

func (m *MockSessionRepository) ListCatatanBySession(ctx context.Context, sessionID uuid.UUID) ([]sessiondomain.SessionPertemuanPesertaCatatan, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListCatatanBySession", ctx, sessionID)
	ret0, _ := ret[0].([]sessiondomain.SessionPertemuanPesertaCatatan)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) ListCatatanBySession(ctx, sessionID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListCatatanBySession", reflect.TypeOf((*MockSessionRepository)(nil).ListCatatanBySession), ctx, sessionID)
}

func (m *MockSessionRepository) DeleteCatatanPertemuan(ctx context.Context, sessionID uuid.UUID, pertemuanID uuid.UUID, nip string) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "DeleteCatatanPertemuan", ctx, sessionID, pertemuanID, nip)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) DeleteCatatanPertemuan(ctx, sessionID, pertemuanID, nip interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "DeleteCatatanPertemuan", reflect.TypeOf((*MockSessionRepository)(nil).DeleteCatatanPertemuan), ctx, sessionID, pertemuanID, nip)
}

func (m *MockSessionRepository) EnsurePractitionerVerificationSchema(ctx context.Context) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "EnsurePractitionerVerificationSchema", ctx)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) EnsurePractitionerVerificationSchema(ctx interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "EnsurePractitionerVerificationSchema", reflect.TypeOf((*MockSessionRepository)(nil).EnsurePractitionerVerificationSchema), ctx)
}

func (m *MockSessionRepository) EnsureHasilCoachingSchema(ctx context.Context) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "EnsureHasilCoachingSchema", ctx)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) EnsureHasilCoachingSchema(ctx interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "EnsureHasilCoachingSchema", reflect.TypeOf((*MockSessionRepository)(nil).EnsureHasilCoachingSchema), ctx)
}

func (m *MockSessionRepository) SavePesertaHasilCoaching(ctx context.Context, sessionID uuid.UUID, nip string, hasil string, tindakLanjut string, dampakKinerja string, submittedAt time.Time) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "SavePesertaHasilCoaching", ctx, sessionID, nip, hasil, tindakLanjut, dampakKinerja, submittedAt)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) SavePesertaHasilCoaching(ctx, sessionID, nip, hasil, tindakLanjut, dampakKinerja, submittedAt interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "SavePesertaHasilCoaching", reflect.TypeOf((*MockSessionRepository)(nil).SavePesertaHasilCoaching), ctx, sessionID, nip, hasil, tindakLanjut, dampakKinerja, submittedAt)
}

func (m *MockSessionRepository) EnsureActivityLogSchema(ctx context.Context) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "EnsureActivityLogSchema", ctx)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) EnsureActivityLogSchema(ctx interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "EnsureActivityLogSchema", reflect.TypeOf((*MockSessionRepository)(nil).EnsureActivityLogSchema), ctx)
}

func (m *MockSessionRepository) CreateActivityLog(ctx context.Context, logEntry *sessiondomain.SessionActivityLog) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "CreateActivityLog", ctx, logEntry)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) CreateActivityLog(ctx, logEntry interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "CreateActivityLog", reflect.TypeOf((*MockSessionRepository)(nil).CreateActivityLog), ctx, logEntry)
}

func (m *MockSessionRepository) ListActivityLogs(ctx context.Context, sessionID uuid.UUID, category string) ([]sessiondomain.SessionActivityLog, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListActivityLogs", ctx, sessionID, category)
	ret0, _ := ret[0].([]sessiondomain.SessionActivityLog)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) ListActivityLogs(ctx, sessionID, category interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListActivityLogs", reflect.TypeOf((*MockSessionRepository)(nil).ListActivityLogs), ctx, sessionID, category)
}

func (m *MockSessionRepository) EnsureChatSchema(ctx context.Context) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "EnsureChatSchema", ctx)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) EnsureChatSchema(ctx interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "EnsureChatSchema", reflect.TypeOf((*MockSessionRepository)(nil).EnsureChatSchema), ctx)
}

func (m *MockSessionRepository) CreateChatMessage(ctx context.Context, msg *sessiondomain.SessionChatMessage) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "CreateChatMessage", ctx, msg)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) CreateChatMessage(ctx, msg interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "CreateChatMessage", reflect.TypeOf((*MockSessionRepository)(nil).CreateChatMessage), ctx, msg)
}

func (m *MockSessionRepository) ListChatMessages(ctx context.Context, sessionID uuid.UUID, limit int) ([]sessiondomain.SessionChatMessage, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListChatMessages", ctx, sessionID, limit)
	ret0, _ := ret[0].([]sessiondomain.SessionChatMessage)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) ListChatMessages(ctx, sessionID, limit interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListChatMessages", reflect.TypeOf((*MockSessionRepository)(nil).ListChatMessages), ctx, sessionID, limit)
}

func (m *MockSessionRepository) MarkChatMessagesRead(ctx context.Context, sessionID uuid.UUID, readerID uuid.UUID, readerNIP, readerName, readerRole string, messageIDs []uuid.UUID) ([]uuid.UUID, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "MarkChatMessagesRead", ctx, sessionID, readerID, readerNIP, readerName, readerRole, messageIDs)
	ret0, _ := ret[0].([]uuid.UUID)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) MarkChatMessagesRead(ctx, sessionID, readerID, readerNIP, readerName, readerRole, messageIDs interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "MarkChatMessagesRead", reflect.TypeOf((*MockSessionRepository)(nil).MarkChatMessagesRead), ctx, sessionID, readerID, readerNIP, readerName, readerRole, messageIDs)
}

func (m *MockSessionRepository) FindChatMessageByID(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID) (*sessiondomain.SessionChatMessage, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "FindChatMessageByID", ctx, sessionID, messageID)
	ret0, _ := ret[0].(*sessiondomain.SessionChatMessage)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) FindChatMessageByID(ctx, sessionID, messageID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "FindChatMessageByID", reflect.TypeOf((*MockSessionRepository)(nil).FindChatMessageByID), ctx, sessionID, messageID)
}

func (m *MockSessionRepository) UpdateChatMessage(ctx context.Context, msg *sessiondomain.SessionChatMessage) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "UpdateChatMessage", ctx, msg)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) UpdateChatMessage(ctx, msg interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "UpdateChatMessage", reflect.TypeOf((*MockSessionRepository)(nil).UpdateChatMessage), ctx, msg)
}

func (m *MockSessionRepository) ToggleChatPollVote(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID, optionID string, allowMultiple bool, voterID uuid.UUID, voterNIP, voterName, voterRole string) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ToggleChatPollVote", ctx, sessionID, messageID, optionID, allowMultiple, voterID, voterNIP, voterName, voterRole)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) ToggleChatPollVote(ctx, sessionID, messageID, optionID, allowMultiple, voterID, voterNIP, voterName, voterRole interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ToggleChatPollVote", reflect.TypeOf((*MockSessionRepository)(nil).ToggleChatPollVote), ctx, sessionID, messageID, optionID, allowMultiple, voterID, voterNIP, voterName, voterRole)
}

func (m *MockSessionRepository) ToggleChatStar(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID, userID uuid.UUID) (bool, int, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ToggleChatStar", ctx, sessionID, messageID, userID)
	ret0, _ := ret[0].(bool)
	ret1, _ := ret[1].(int)
	ret2, _ := ret[2].(error)
	return ret0, ret1, ret2
}

func (mr *MockSessionRepositoryMockRecorder) ToggleChatStar(ctx, sessionID, messageID, userID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ToggleChatStar", reflect.TypeOf((*MockSessionRepository)(nil).ToggleChatStar), ctx, sessionID, messageID, userID)
}

func (m *MockSessionRepository) EnsureCertificateSchema(ctx context.Context) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "EnsureCertificateSchema", ctx)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) EnsureCertificateSchema(ctx interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "EnsureCertificateSchema", reflect.TypeOf((*MockSessionRepository)(nil).EnsureCertificateSchema), ctx)
}

func (m *MockSessionRepository) UpsertSessionCertificate(ctx context.Context, cert *sessiondomain.SessionCertificate) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "UpsertSessionCertificate", ctx, cert)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) UpsertSessionCertificate(ctx, cert interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "UpsertSessionCertificate", reflect.TypeOf((*MockSessionRepository)(nil).UpsertSessionCertificate), ctx, cert)
}

func (m *MockSessionRepository) ListCertificatesBySession(ctx context.Context, sessionID uuid.UUID) ([]sessiondomain.SessionCertificate, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListCertificatesBySession", ctx, sessionID)
	ret0, _ := ret[0].([]sessiondomain.SessionCertificate)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) ListCertificatesBySession(ctx, sessionID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListCertificatesBySession", reflect.TypeOf((*MockSessionRepository)(nil).ListCertificatesBySession), ctx, sessionID)
}

func (m *MockSessionRepository) ListCertificatesForUser(ctx context.Context, isAdmin bool, userID uuid.UUID, nip string) ([]sessiondomain.SessionCertificate, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListCertificatesForUser", ctx, isAdmin, userID, nip)
	ret0, _ := ret[0].([]sessiondomain.SessionCertificate)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) ListCertificatesForUser(ctx, isAdmin, userID, nip interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListCertificatesForUser", reflect.TypeOf((*MockSessionRepository)(nil).ListCertificatesForUser), ctx, isAdmin, userID, nip)
}

func (m *MockSessionRepository) SumApprovedMonthlyJPByNIP(ctx context.Context, nip string, yearMonth string, excludeSessionID uuid.UUID) (int, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "SumApprovedMonthlyJPByNIP", ctx, nip, yearMonth, excludeSessionID)
	ret0, _ := ret[0].(int)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) SumApprovedMonthlyJPByNIP(ctx, nip, yearMonth, excludeSessionID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "SumApprovedMonthlyJPByNIP", reflect.TypeOf((*MockSessionRepository)(nil).SumApprovedMonthlyJPByNIP), ctx, nip, yearMonth, excludeSessionID)
}

func (m *MockSessionRepository) SumCommittedMonthlyJPByNIP(ctx context.Context, nip string, yearMonth string, excludeSessionID uuid.UUID, beforeCreatedAt time.Time) (int, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "SumCommittedMonthlyJPByNIP", ctx, nip, yearMonth, excludeSessionID, beforeCreatedAt)
	ret0, _ := ret[0].(int)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) SumCommittedMonthlyJPByNIP(ctx, nip, yearMonth, excludeSessionID, beforeCreatedAt interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "SumCommittedMonthlyJPByNIP", reflect.TypeOf((*MockSessionRepository)(nil).SumCommittedMonthlyJPByNIP), ctx, nip, yearMonth, excludeSessionID, beforeCreatedAt)
}

func (m *MockSessionRepository) GetEmployeeJPSummaryByNIP(ctx context.Context, nip string, year int, yearMonth string) (*sessiondomain.EmployeeJPSummary, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "GetEmployeeJPSummaryByNIP", ctx, nip, year, yearMonth)
	ret0, _ := ret[0].(*sessiondomain.EmployeeJPSummary)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) GetEmployeeJPSummaryByNIP(ctx, nip, year, yearMonth interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "GetEmployeeJPSummaryByNIP", reflect.TypeOf((*MockSessionRepository)(nil).GetEmployeeJPSummaryByNIP), ctx, nip, year, yearMonth)
}

func (m *MockSessionRepository) GetSessionReporting(ctx context.Context, year int, yearMonth string, sessionType string) (*sessiondomain.SessionReportingResult, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "GetSessionReporting", ctx, year, yearMonth, sessionType)
	ret0, _ := ret[0].(*sessiondomain.SessionReportingResult)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) GetSessionReporting(ctx, year, yearMonth, sessionType interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "GetSessionReporting", reflect.TypeOf((*MockSessionRepository)(nil).GetSessionReporting), ctx, year, yearMonth, sessionType)
}

func (m *MockSessionRepository) FindCertificateByCodeAndTrackScan(ctx context.Context, code string) (*sessiondomain.SessionCertificate, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "FindCertificateByCodeAndTrackScan", ctx, code)
	ret0, _ := ret[0].(*sessiondomain.SessionCertificate)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) FindCertificateByCodeAndTrackScan(ctx, code interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "FindCertificateByCodeAndTrackScan", reflect.TypeOf((*MockSessionRepository)(nil).FindCertificateByCodeAndTrackScan), ctx, code)
}

func (m *MockSessionRepository) EnsureNotificationSchema(ctx context.Context) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "EnsureNotificationSchema", ctx)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) EnsureNotificationSchema(ctx interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "EnsureNotificationSchema", reflect.TypeOf((*MockSessionRepository)(nil).EnsureNotificationSchema), ctx)
}

func (m *MockSessionRepository) CreateNotifications(ctx context.Context, notifications []sessiondomain.UserNotification) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "CreateNotifications", ctx, notifications)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionRepositoryMockRecorder) CreateNotifications(ctx, notifications interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "CreateNotifications", reflect.TypeOf((*MockSessionRepository)(nil).CreateNotifications), ctx, notifications)
}

func (m *MockSessionRepository) ListUserNotifications(ctx context.Context, userID uuid.UUID, nip string, status string, category string, limit int) ([]sessiondomain.UserNotification, int64, int64, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListUserNotifications", ctx, userID, nip, status, category, limit)
	ret0, _ := ret[0].([]sessiondomain.UserNotification)
	ret1, _ := ret[1].(int64)
	ret2, _ := ret[2].(int64)
	ret3, _ := ret[3].(error)
	return ret0, ret1, ret2, ret3
}

func (mr *MockSessionRepositoryMockRecorder) ListUserNotifications(ctx, userID, nip, status, category, limit interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListUserNotifications", reflect.TypeOf((*MockSessionRepository)(nil).ListUserNotifications), ctx, userID, nip, status, category, limit)
}

func (m *MockSessionRepository) MarkNotificationRead(ctx context.Context, notificationID uuid.UUID, userID uuid.UUID, nip string) (*sessiondomain.UserNotification, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "MarkNotificationRead", ctx, notificationID, userID, nip)
	ret0, _ := ret[0].(*sessiondomain.UserNotification)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) MarkNotificationRead(ctx, notificationID, userID, nip interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "MarkNotificationRead", reflect.TypeOf((*MockSessionRepository)(nil).MarkNotificationRead), ctx, notificationID, userID, nip)
}

func (m *MockSessionRepository) MarkAllNotificationsRead(ctx context.Context, userID uuid.UUID, nip string) (int64, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "MarkAllNotificationsRead", ctx, userID, nip)
	ret0, _ := ret[0].(int64)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) MarkAllNotificationsRead(ctx, userID, nip interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "MarkAllNotificationsRead", reflect.TypeOf((*MockSessionRepository)(nil).MarkAllNotificationsRead), ctx, userID, nip)
}

func (m *MockSessionRepository) ListUserActivityLogs(ctx context.Context, isAdmin bool, userID uuid.UUID, nip string, scope string, category string, limit int) ([]sessiondomain.UserActivityLogItem, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListUserActivityLogs", ctx, isAdmin, userID, nip, scope, category, limit)
	ret0, _ := ret[0].([]sessiondomain.UserActivityLogItem)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionRepositoryMockRecorder) ListUserActivityLogs(ctx, isAdmin, userID, nip, scope, category, limit interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListUserActivityLogs", reflect.TypeOf((*MockSessionRepository)(nil).ListUserActivityLogs), ctx, isAdmin, userID, nip, scope, category, limit)
}

// MockAuthUsecase is a mock of AuthUsecase interface.
type MockAuthUsecase struct {
	ctrl     *gomock.Controller
	recorder *MockAuthUsecaseMockRecorder
}

type MockAuthUsecaseMockRecorder struct {
	mock *MockAuthUsecase
}

func NewMockAuthUsecase(ctrl *gomock.Controller) *MockAuthUsecase {
	mock := &MockAuthUsecase{ctrl: ctrl}
	mock.recorder = &MockAuthUsecaseMockRecorder{mock}
	return mock
}

func (m *MockAuthUsecase) EXPECT() *MockAuthUsecaseMockRecorder {
	return m.recorder
}

func (m *MockAuthUsecase) Register(ctx context.Context, input authdomain.RegisterInput) (*authdomain.AuthResponse, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "Register", ctx, input)
	ret0, _ := ret[0].(*authdomain.AuthResponse)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockAuthUsecaseMockRecorder) Register(ctx, input interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "Register", reflect.TypeOf((*MockAuthUsecase)(nil).Register), ctx, input)
}

func (m *MockAuthUsecase) Login(ctx context.Context, input authdomain.LoginInput) (*authdomain.AuthResponse, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "Login", ctx, input)
	ret0, _ := ret[0].(*authdomain.AuthResponse)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockAuthUsecaseMockRecorder) Login(ctx, input interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "Login", reflect.TypeOf((*MockAuthUsecase)(nil).Login), ctx, input)
}

func (m *MockAuthUsecase) RefreshToken(ctx context.Context, refreshToken string) (*authdomain.TokenPair, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "RefreshToken", ctx, refreshToken)
	ret0, _ := ret[0].(*authdomain.TokenPair)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockAuthUsecaseMockRecorder) RefreshToken(ctx, refreshToken interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "RefreshToken", reflect.TypeOf((*MockAuthUsecase)(nil).RefreshToken), ctx, refreshToken)
}

func (m *MockAuthUsecase) Logout(ctx context.Context, claims *authdomain.JWTClaims) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "Logout", ctx, claims)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockAuthUsecaseMockRecorder) Logout(ctx, claims interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "Logout", reflect.TypeOf((*MockAuthUsecase)(nil).Logout), ctx, claims)
}

func (m *MockAuthUsecase) LoginSSO(ctx context.Context, req authdomain.SSOLoginRequest) (*authdomain.AuthResponse, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "LoginSSO", ctx, req)
	ret0, _ := ret[0].(*authdomain.AuthResponse)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockAuthUsecaseMockRecorder) LoginSSO(ctx, req interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "LoginSSO", reflect.TypeOf((*MockAuthUsecase)(nil).LoginSSO), ctx, req)
}

func (m *MockAuthUsecase) LoginEduhub(ctx context.Context, token string, preDecodedUser ...authdomain.EduhubUserInfo) (*authdomain.AuthResponse, error) {
	m.ctrl.T.Helper()
	varargs := []interface{}{ctx, token}
	for _, a := range preDecodedUser {
		varargs = append(varargs, a)
	}
	ret := m.ctrl.Call(m, "LoginEduhub", varargs...)
	ret0, _ := ret[0].(*authdomain.AuthResponse)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockAuthUsecaseMockRecorder) LoginEduhub(ctx, token interface{}, preDecodedUser ...interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	varargs := append([]interface{}{ctx, token}, preDecodedUser...)
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "LoginEduhub", reflect.TypeOf((*MockAuthUsecase)(nil).LoginEduhub), varargs...)
}

func (m *MockAuthUsecase) LoginGoogle(ctx context.Context, code string, redirectURI ...string) (*authdomain.AuthResponse, error) {
	m.ctrl.T.Helper()
	varargs := []interface{}{ctx, code}
	for _, a := range redirectURI {
		varargs = append(varargs, a)
	}
	ret := m.ctrl.Call(m, "LoginGoogle", varargs...)
	ret0, _ := ret[0].(*authdomain.AuthResponse)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockAuthUsecaseMockRecorder) LoginGoogle(ctx, code interface{}, redirectURI ...interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	varargs := append([]interface{}{ctx, code}, redirectURI...)
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "LoginGoogle", reflect.TypeOf((*MockAuthUsecase)(nil).LoginGoogle), varargs...)
}

func (m *MockAuthUsecase) GetSSOAuthURL() string {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "GetSSOAuthURL")
	ret0, _ := ret[0].(string)
	return ret0
}

func (mr *MockAuthUsecaseMockRecorder) GetSSOAuthURL() *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "GetSSOAuthURL", reflect.TypeOf((*MockAuthUsecase)(nil).GetSSOAuthURL))
}

// MockUserUsecase is a mock of UserUsecase interface.
type MockUserUsecase struct {
	ctrl     *gomock.Controller
	recorder *MockUserUsecaseMockRecorder
}

type MockUserUsecaseMockRecorder struct {
	mock *MockUserUsecase
}

func NewMockUserUsecase(ctrl *gomock.Controller) *MockUserUsecase {
	mock := &MockUserUsecase{ctrl: ctrl}
	mock.recorder = &MockUserUsecaseMockRecorder{mock}
	return mock
}

func (m *MockUserUsecase) EXPECT() *MockUserUsecaseMockRecorder {
	return m.recorder
}

func (m *MockUserUsecase) GetProfile(ctx context.Context, userID uuid.UUID) (*userdomain.UserResponse, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "GetProfile", ctx, userID)
	ret0, _ := ret[0].(*userdomain.UserResponse)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockUserUsecaseMockRecorder) GetProfile(ctx, userID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "GetProfile", reflect.TypeOf((*MockUserUsecase)(nil).GetProfile), ctx, userID)
}

func (m *MockUserUsecase) ListPractitioners(ctx context.Context, role userdomain.Role) ([]userdomain.UserResponse, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListPractitioners", ctx, role)
	ret0, _ := ret[0].([]userdomain.UserResponse)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockUserUsecaseMockRecorder) ListPractitioners(ctx, role interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListPractitioners", reflect.TypeOf((*MockUserUsecase)(nil).ListPractitioners), ctx, role)
}

func (m *MockUserUsecase) SyncSIK(ctx context.Context, userID uuid.UUID) (*userdomain.UserResponse, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "SyncSIK", ctx, userID)
	ret0, _ := ret[0].(*userdomain.UserResponse)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockUserUsecaseMockRecorder) SyncSIK(ctx, userID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "SyncSIK", reflect.TypeOf((*MockUserUsecase)(nil).SyncSIK), ctx, userID)
}

func (m *MockUserUsecase) UpdateProfile(ctx context.Context, userID uuid.UUID, input userdomain.UpdateProfileInput) (*userdomain.UserResponse, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "UpdateProfile", ctx, userID, input)
	ret0, _ := ret[0].(*userdomain.UserResponse)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockUserUsecaseMockRecorder) UpdateProfile(ctx, userID, input interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "UpdateProfile", reflect.TypeOf((*MockUserUsecase)(nil).UpdateProfile), ctx, userID, input)
}

func (m *MockUserUsecase) UpdatePractitionerAvailability(ctx context.Context, userID uuid.UUID, available bool) (*userdomain.UserResponse, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "UpdatePractitionerAvailability", ctx, userID, available)
	ret0, _ := ret[0].(*userdomain.UserResponse)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockUserUsecaseMockRecorder) UpdatePractitionerAvailability(ctx, userID, available interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "UpdatePractitionerAvailability", reflect.TypeOf((*MockUserUsecase)(nil).UpdatePractitionerAvailability), ctx, userID, available)
}

func (m *MockUserUsecase) ListAvailablePractitioners(ctx context.Context, roleType string, search string, unitKerja string, limit int) ([]userdomain.AvailablePractitioner, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListAvailablePractitioners", ctx, roleType, search, unitKerja, limit)
	ret0, _ := ret[0].([]userdomain.AvailablePractitioner)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockUserUsecaseMockRecorder) ListAvailablePractitioners(ctx, roleType, search, unitKerja, limit interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListAvailablePractitioners", reflect.TypeOf((*MockUserUsecase)(nil).ListAvailablePractitioners), ctx, roleType, search, unitKerja, limit)
}

// MockSessionUsecase is a mock of SessionUsecase interface.
type MockSessionUsecase struct {
	ctrl     *gomock.Controller
	recorder *MockSessionUsecaseMockRecorder
}

type MockSessionUsecaseMockRecorder struct {
	mock *MockSessionUsecase
}

func NewMockSessionUsecase(ctrl *gomock.Controller) *MockSessionUsecase {
	mock := &MockSessionUsecase{ctrl: ctrl}
	mock.recorder = &MockSessionUsecaseMockRecorder{mock}
	return mock
}

func (m *MockSessionUsecase) EXPECT() *MockSessionUsecaseMockRecorder {
	return m.recorder
}

func (m *MockSessionUsecase) BookSession(ctx context.Context, clientID uuid.UUID, input sessiondomain.BookSessionInput) (*sessiondomain.Session, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "BookSession", ctx, clientID, input)
	ret0, _ := ret[0].(*sessiondomain.Session)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) BookSession(ctx, clientID, input interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "BookSession", reflect.TypeOf((*MockSessionUsecase)(nil).BookSession), ctx, clientID, input)
}

func (m *MockSessionUsecase) GetSession(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) (*sessiondomain.Session, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "GetSession", ctx, sessionID, currentUserID, role)
	ret0, _ := ret[0].(*sessiondomain.Session)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) GetSession(ctx, sessionID, currentUserID, role interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "GetSession", reflect.TypeOf((*MockSessionUsecase)(nil).GetSession), ctx, sessionID, currentUserID, role)
}

func (m *MockSessionUsecase) ListUserSessions(ctx context.Context, currentUserID uuid.UUID, role userdomain.Role) ([]sessiondomain.Session, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListUserSessions", ctx, currentUserID, role)
	ret0, _ := ret[0].([]sessiondomain.Session)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) ListUserSessions(ctx, currentUserID, role interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListUserSessions", reflect.TypeOf((*MockSessionUsecase)(nil).ListUserSessions), ctx, currentUserID, role)
}

func (m *MockSessionUsecase) ListUserSessionsPaginated(ctx context.Context, currentUserID uuid.UUID, role userdomain.Role, filter sessiondomain.SessionListFilter) (*sessiondomain.PaginatedSessionsResult, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListUserSessionsPaginated", ctx, currentUserID, role, filter)
	ret0, _ := ret[0].(*sessiondomain.PaginatedSessionsResult)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) ListUserSessionsPaginated(ctx, currentUserID, role, filter interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListUserSessionsPaginated", reflect.TypeOf((*MockSessionUsecase)(nil).ListUserSessionsPaginated), ctx, currentUserID, role, filter)
}

func (m *MockSessionUsecase) UpdateSession(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input sessiondomain.UpdateSessionInput) (*sessiondomain.Session, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "UpdateSession", ctx, sessionID, currentUserID, role, input)
	ret0, _ := ret[0].(*sessiondomain.Session)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) UpdateSession(ctx, sessionID, currentUserID, role, input interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "UpdateSession", reflect.TypeOf((*MockSessionUsecase)(nil).UpdateSession), ctx, sessionID, currentUserID, role, input)
}

func (m *MockSessionUsecase) UpdateStatus(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input sessiondomain.UpdateSessionStatusInput) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "UpdateStatus", ctx, sessionID, currentUserID, role, input)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionUsecaseMockRecorder) UpdateStatus(ctx, sessionID, currentUserID, role, input interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "UpdateStatus", reflect.TypeOf((*MockSessionUsecase)(nil).UpdateStatus), ctx, sessionID, currentUserID, role, input)
}

func (m *MockSessionUsecase) SubmitHasilCoaching(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input sessiondomain.SubmitHasilCoachingInput) (*sessiondomain.Session, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "SubmitHasilCoaching", ctx, sessionID, currentUserID, role, input)
	ret0, _ := ret[0].(*sessiondomain.Session)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) SubmitHasilCoaching(ctx, sessionID, currentUserID, role, input interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "SubmitHasilCoaching", reflect.TypeOf((*MockSessionUsecase)(nil).SubmitHasilCoaching), ctx, sessionID, currentUserID, role, input)
}

func (m *MockSessionUsecase) AddMeeting(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input sessiondomain.AddMeetingInput) (*sessiondomain.Meeting, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "AddMeeting", ctx, sessionID, currentUserID, role, input)
	ret0, _ := ret[0].(*sessiondomain.Meeting)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) AddMeeting(ctx, sessionID, currentUserID, role, input interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "AddMeeting", reflect.TypeOf((*MockSessionUsecase)(nil).AddMeeting), ctx, sessionID, currentUserID, role, input)
}

func (m *MockSessionUsecase) UpdateMeeting(ctx context.Context, sessionID uuid.UUID, meetingID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input sessiondomain.UpdateMeetingInput) (*sessiondomain.Meeting, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "UpdateMeeting", ctx, sessionID, meetingID, currentUserID, role, input)
	ret0, _ := ret[0].(*sessiondomain.Meeting)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) UpdateMeeting(ctx, sessionID, meetingID, currentUserID, role, input interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "UpdateMeeting", reflect.TypeOf((*MockSessionUsecase)(nil).UpdateMeeting), ctx, sessionID, meetingID, currentUserID, role, input)
}

func (m *MockSessionUsecase) ListPeserta(ctx context.Context, sessionID uuid.UUID) ([]sessiondomain.SessionPeserta, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListPeserta", ctx, sessionID)
	ret0, _ := ret[0].([]sessiondomain.SessionPeserta)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) ListPeserta(ctx, sessionID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListPeserta", reflect.TypeOf((*MockSessionUsecase)(nil).ListPeserta), ctx, sessionID)
}

func (m *MockSessionUsecase) AddPeserta(ctx context.Context, sessionID uuid.UUID, input sessiondomain.PesertaInput) (*sessiondomain.SessionPeserta, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "AddPeserta", ctx, sessionID, input)
	ret0, _ := ret[0].(*sessiondomain.SessionPeserta)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) AddPeserta(ctx, sessionID, input interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "AddPeserta", reflect.TypeOf((*MockSessionUsecase)(nil).AddPeserta), ctx, sessionID, input)
}

func (m *MockSessionUsecase) SetModerator(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, pesertaID *uuid.UUID) (*sessiondomain.Session, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "SetModerator", ctx, sessionID, currentUserID, role, pesertaID)
	ret0, _ := ret[0].(*sessiondomain.Session)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) SetModerator(ctx, sessionID, currentUserID, role, pesertaID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "SetModerator", reflect.TypeOf((*MockSessionUsecase)(nil).SetModerator), ctx, sessionID, currentUserID, role, pesertaID)
}

func (m *MockSessionUsecase) ListPertemuan(ctx context.Context, sessionID uuid.UUID) ([]sessiondomain.SessionPertemuan, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListPertemuan", ctx, sessionID)
	ret0, _ := ret[0].([]sessiondomain.SessionPertemuan)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) ListPertemuan(ctx, sessionID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListPertemuan", reflect.TypeOf((*MockSessionUsecase)(nil).ListPertemuan), ctx, sessionID)
}

func (m *MockSessionUsecase) SaveCatatanPertemuan(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input sessiondomain.CatatPertemuanPesertaInput) (*sessiondomain.SessionPertemuanPesertaCatatan, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "SaveCatatanPertemuan", ctx, sessionID, currentUserID, role, input)
	ret0, _ := ret[0].(*sessiondomain.SessionPertemuanPesertaCatatan)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) SaveCatatanPertemuan(ctx, sessionID, currentUserID, role, input interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "SaveCatatanPertemuan", reflect.TypeOf((*MockSessionUsecase)(nil).SaveCatatanPertemuan), ctx, sessionID, currentUserID, role, input)
}

func (m *MockSessionUsecase) DeleteCatatanPertemuan(ctx context.Context, sessionID uuid.UUID, pertemuanID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, targetNIP string) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "DeleteCatatanPertemuan", ctx, sessionID, pertemuanID, currentUserID, role, targetNIP)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionUsecaseMockRecorder) DeleteCatatanPertemuan(ctx, sessionID, pertemuanID, currentUserID, role, targetNIP interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "DeleteCatatanPertemuan", reflect.TypeOf((*MockSessionUsecase)(nil).DeleteCatatanPertemuan), ctx, sessionID, pertemuanID, currentUserID, role, targetNIP)
}

func (m *MockSessionUsecase) ListCatatanPertemuan(ctx context.Context, pertemuanID uuid.UUID) ([]sessiondomain.SessionPertemuanPesertaCatatan, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListCatatanPertemuan", ctx, pertemuanID)
	ret0, _ := ret[0].([]sessiondomain.SessionPertemuanPesertaCatatan)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) ListCatatanPertemuan(ctx, pertemuanID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListCatatanPertemuan", reflect.TypeOf((*MockSessionUsecase)(nil).ListCatatanPertemuan), ctx, pertemuanID)
}

func (m *MockSessionUsecase) ListActivityLogs(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, category string) ([]sessiondomain.SessionActivityLog, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListActivityLogs", ctx, sessionID, currentUserID, role, category)
	ret0, _ := ret[0].([]sessiondomain.SessionActivityLog)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) ListActivityLogs(ctx, sessionID, currentUserID, role, category interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListActivityLogs", reflect.TypeOf((*MockSessionUsecase)(nil).ListActivityLogs), ctx, sessionID, currentUserID, role, category)
}

func (m *MockSessionUsecase) DeleteMeeting(ctx context.Context, sessionID uuid.UUID, meetingID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "DeleteMeeting", ctx, sessionID, meetingID, currentUserID, role)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionUsecaseMockRecorder) DeleteMeeting(ctx, sessionID, meetingID, currentUserID, role interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "DeleteMeeting", reflect.TypeOf((*MockSessionUsecase)(nil).DeleteMeeting), ctx, sessionID, meetingID, currentUserID, role)
}

func (m *MockSessionUsecase) ResendNotification(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID) error {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ResendNotification", ctx, sessionID, currentUserID)
	err, _ := ret[0].(error)
	return err
}

func (mr *MockSessionUsecaseMockRecorder) ResendNotification(ctx, sessionID, currentUserID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ResendNotification", reflect.TypeOf((*MockSessionUsecase)(nil).ResendNotification), ctx, sessionID, currentUserID)
}

func (m *MockSessionUsecase) ListChatMessages(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) ([]sessiondomain.SessionChatMessage, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListChatMessages", ctx, sessionID, currentUserID, role)
	ret0, _ := ret[0].([]sessiondomain.SessionChatMessage)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) ListChatMessages(ctx, sessionID, currentUserID, role interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListChatMessages", reflect.TypeOf((*MockSessionUsecase)(nil).ListChatMessages), ctx, sessionID, currentUserID, role)
}

func (m *MockSessionUsecase) SendChatMessage(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input sessiondomain.SendChatMessageInput) (*sessiondomain.SessionChatMessage, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "SendChatMessage", ctx, sessionID, currentUserID, role, input)
	ret0, _ := ret[0].(*sessiondomain.SessionChatMessage)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) SendChatMessage(ctx, sessionID, currentUserID, role, input interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "SendChatMessage", reflect.TypeOf((*MockSessionUsecase)(nil).SendChatMessage), ctx, sessionID, currentUserID, role, input)
}

func (m *MockSessionUsecase) MarkChatMessagesRead(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input sessiondomain.MarkChatReadInput) (*sessiondomain.ChatReadReceiptEvent, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "MarkChatMessagesRead", ctx, sessionID, currentUserID, role, input)
	ret0, _ := ret[0].(*sessiondomain.ChatReadReceiptEvent)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) MarkChatMessagesRead(ctx, sessionID, currentUserID, role, input interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "MarkChatMessagesRead", reflect.TypeOf((*MockSessionUsecase)(nil).MarkChatMessagesRead), ctx, sessionID, currentUserID, role, input)
}

func (m *MockSessionUsecase) ResolveChatParticipantInfo(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) (string, string, string, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ResolveChatParticipantInfo", ctx, sessionID, currentUserID, role)
	ret0, _ := ret[0].(string)
	ret1, _ := ret[1].(string)
	ret2, _ := ret[2].(string)
	ret3, _ := ret[3].(error)
	return ret0, ret1, ret2, ret3
}

func (mr *MockSessionUsecaseMockRecorder) ResolveChatParticipantInfo(ctx, sessionID, currentUserID, role interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ResolveChatParticipantInfo", reflect.TypeOf((*MockSessionUsecase)(nil).ResolveChatParticipantInfo), ctx, sessionID, currentUserID, role)
}

func (m *MockSessionUsecase) UpdateChatMessage(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input sessiondomain.UpdateChatMessageInput) (*sessiondomain.SessionChatMessage, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "UpdateChatMessage", ctx, sessionID, messageID, currentUserID, role, input)
	ret0, _ := ret[0].(*sessiondomain.SessionChatMessage)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) UpdateChatMessage(ctx, sessionID, messageID, currentUserID, role, input interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "UpdateChatMessage", reflect.TypeOf((*MockSessionUsecase)(nil).UpdateChatMessage), ctx, sessionID, messageID, currentUserID, role, input)
}

func (m *MockSessionUsecase) DeleteChatMessage(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) (*sessiondomain.SessionChatMessage, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "DeleteChatMessage", ctx, sessionID, messageID, currentUserID, role)
	ret0, _ := ret[0].(*sessiondomain.SessionChatMessage)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) DeleteChatMessage(ctx, sessionID, messageID, currentUserID, role interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "DeleteChatMessage", reflect.TypeOf((*MockSessionUsecase)(nil).DeleteChatMessage), ctx, sessionID, messageID, currentUserID, role)
}

func (m *MockSessionUsecase) TogglePinChatMessage(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) (*sessiondomain.SessionChatMessage, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "TogglePinChatMessage", ctx, sessionID, messageID, currentUserID, role)
	ret0, _ := ret[0].(*sessiondomain.SessionChatMessage)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) TogglePinChatMessage(ctx, sessionID, messageID, currentUserID, role interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "TogglePinChatMessage", reflect.TypeOf((*MockSessionUsecase)(nil).TogglePinChatMessage), ctx, sessionID, messageID, currentUserID, role)
}

func (m *MockSessionUsecase) ToggleStarChatMessage(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) (*sessiondomain.ToggleChatStarResult, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ToggleStarChatMessage", ctx, sessionID, messageID, currentUserID, role)
	ret0, _ := ret[0].(*sessiondomain.ToggleChatStarResult)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) ToggleStarChatMessage(ctx, sessionID, messageID, currentUserID, role interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ToggleStarChatMessage", reflect.TypeOf((*MockSessionUsecase)(nil).ToggleStarChatMessage), ctx, sessionID, messageID, currentUserID, role)
}

func (m *MockSessionUsecase) VoteChatPoll(ctx context.Context, sessionID uuid.UUID, messageID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role, input sessiondomain.VoteChatPollInput) (*sessiondomain.SessionChatMessage, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "VoteChatPoll", ctx, sessionID, messageID, currentUserID, role, input)
	ret0, _ := ret[0].(*sessiondomain.SessionChatMessage)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) VoteChatPoll(ctx, sessionID, messageID, currentUserID, role, input interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "VoteChatPoll", reflect.TypeOf((*MockSessionUsecase)(nil).VoteChatPoll), ctx, sessionID, messageID, currentUserID, role, input)
}

func (m *MockSessionUsecase) ListMyCertificates(ctx context.Context, currentUserID uuid.UUID, role userdomain.Role) ([]sessiondomain.SessionCertificate, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListMyCertificates", ctx, currentUserID, role)
	ret0, _ := ret[0].([]sessiondomain.SessionCertificate)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) ListMyCertificates(ctx, currentUserID, role interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListMyCertificates", reflect.TypeOf((*MockSessionUsecase)(nil).ListMyCertificates), ctx, currentUserID, role)
}

func (m *MockSessionUsecase) ListSessionCertificates(ctx context.Context, sessionID uuid.UUID, currentUserID uuid.UUID, role userdomain.Role) ([]sessiondomain.SessionCertificate, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListSessionCertificates", ctx, sessionID, currentUserID, role)
	ret0, _ := ret[0].([]sessiondomain.SessionCertificate)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) ListSessionCertificates(ctx, sessionID, currentUserID, role interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListSessionCertificates", reflect.TypeOf((*MockSessionUsecase)(nil).ListSessionCertificates), ctx, sessionID, currentUserID, role)
}

func (m *MockSessionUsecase) VerifyCertificateByCode(ctx context.Context, code string) (*sessiondomain.SessionCertificate, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "VerifyCertificateByCode", ctx, code)
	ret0, _ := ret[0].(*sessiondomain.SessionCertificate)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) VerifyCertificateByCode(ctx, code interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "VerifyCertificateByCode", reflect.TypeOf((*MockSessionUsecase)(nil).VerifyCertificateByCode), ctx, code)
}

func (m *MockSessionUsecase) GetMyJPSummary(ctx context.Context, currentUserID uuid.UUID, role userdomain.Role, year int, yearMonth string) (*sessiondomain.EmployeeJPSummary, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "GetMyJPSummary", ctx, currentUserID, role, year, yearMonth)
	ret0, _ := ret[0].(*sessiondomain.EmployeeJPSummary)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) GetMyJPSummary(ctx, currentUserID, role, year, yearMonth interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "GetMyJPSummary", reflect.TypeOf((*MockSessionUsecase)(nil).GetMyJPSummary), ctx, currentUserID, role, year, yearMonth)
}

func (m *MockSessionUsecase) GetEmployeeJPSummaryByNIP(ctx context.Context, nip string, year int, yearMonth string) (*sessiondomain.EmployeeJPSummary, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "GetEmployeeJPSummaryByNIP", ctx, nip, year, yearMonth)
	ret0, _ := ret[0].(*sessiondomain.EmployeeJPSummary)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) GetEmployeeJPSummaryByNIP(ctx, nip, year, yearMonth interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "GetEmployeeJPSummaryByNIP", reflect.TypeOf((*MockSessionUsecase)(nil).GetEmployeeJPSummaryByNIP), ctx, nip, year, yearMonth)
}

func (m *MockSessionUsecase) GetSessionReporting(ctx context.Context, year int, yearMonth string, sessionType string) (*sessiondomain.SessionReportingResult, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "GetSessionReporting", ctx, year, yearMonth, sessionType)
	ret0, _ := ret[0].(*sessiondomain.SessionReportingResult)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) GetSessionReporting(ctx, year, yearMonth, sessionType interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "GetSessionReporting", reflect.TypeOf((*MockSessionUsecase)(nil).GetSessionReporting), ctx, year, yearMonth, sessionType)
}

func (m *MockSessionUsecase) SetNotificationCallback(cb func(notif *sessiondomain.UserNotification)) {
	m.ctrl.T.Helper()
	m.ctrl.Call(m, "SetNotificationCallback", cb)
}

func (mr *MockSessionUsecaseMockRecorder) SetNotificationCallback(cb interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "SetNotificationCallback", reflect.TypeOf((*MockSessionUsecase)(nil).SetNotificationCallback), cb)
}

func (m *MockSessionUsecase) ListUserNotifications(ctx context.Context, currentUserID uuid.UUID, status string, category string, limit int) (*sessiondomain.NotificationListResult, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListUserNotifications", ctx, currentUserID, status, category, limit)
	ret0, _ := ret[0].(*sessiondomain.NotificationListResult)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) ListUserNotifications(ctx, currentUserID, status, category, limit interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListUserNotifications", reflect.TypeOf((*MockSessionUsecase)(nil).ListUserNotifications), ctx, currentUserID, status, category, limit)
}

func (m *MockSessionUsecase) MarkNotificationRead(ctx context.Context, notificationID uuid.UUID, currentUserID uuid.UUID) (*sessiondomain.UserNotification, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "MarkNotificationRead", ctx, notificationID, currentUserID)
	ret0, _ := ret[0].(*sessiondomain.UserNotification)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) MarkNotificationRead(ctx, notificationID, currentUserID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "MarkNotificationRead", reflect.TypeOf((*MockSessionUsecase)(nil).MarkNotificationRead), ctx, notificationID, currentUserID)
}

func (m *MockSessionUsecase) MarkAllNotificationsRead(ctx context.Context, currentUserID uuid.UUID) (int64, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "MarkAllNotificationsRead", ctx, currentUserID)
	ret0, _ := ret[0].(int64)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) MarkAllNotificationsRead(ctx, currentUserID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "MarkAllNotificationsRead", reflect.TypeOf((*MockSessionUsecase)(nil).MarkAllNotificationsRead), ctx, currentUserID)
}

func (m *MockSessionUsecase) ListUserActivityLogs(ctx context.Context, currentUserID uuid.UUID, role userdomain.Role, scope string, category string, limit int) ([]sessiondomain.UserActivityLogItem, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ListUserActivityLogs", ctx, currentUserID, role, scope, category, limit)
	ret0, _ := ret[0].([]sessiondomain.UserActivityLogItem)
	ret1, _ := ret[1].(error)
	return ret0, ret1
}

func (mr *MockSessionUsecaseMockRecorder) ListUserActivityLogs(ctx, currentUserID, role, scope, category, limit interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ListUserActivityLogs", reflect.TypeOf((*MockSessionUsecase)(nil).ListUserActivityLogs), ctx, currentUserID, role, scope, category, limit)
}

func (m *MockSessionUsecase) ResolveNotificationIdentity(ctx context.Context, currentUserID uuid.UUID) (string, int64, error) {
	m.ctrl.T.Helper()
	ret := m.ctrl.Call(m, "ResolveNotificationIdentity", ctx, currentUserID)
	ret0, _ := ret[0].(string)
	ret1, _ := ret[1].(int64)
	ret2, _ := ret[2].(error)
	return ret0, ret1, ret2
}

func (mr *MockSessionUsecaseMockRecorder) ResolveNotificationIdentity(ctx, currentUserID interface{}) *gomock.Call {
	mr.mock.ctrl.T.Helper()
	return mr.mock.ctrl.RecordCallWithMethodType(mr.mock, "ResolveNotificationIdentity", reflect.TypeOf((*MockSessionUsecase)(nil).ResolveNotificationIdentity), ctx, currentUserID)
}
