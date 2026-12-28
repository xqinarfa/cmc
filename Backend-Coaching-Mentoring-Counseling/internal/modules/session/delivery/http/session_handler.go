package http

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"golang.org/x/net/websocket"
	sessiondomain "github.com/kalanara/cmc-backend/internal/modules/session/domain"
	sessionrealtime "github.com/kalanara/cmc-backend/internal/modules/session/realtime"
	userdomain "github.com/kalanara/cmc-backend/internal/modules/user/domain"
	platformnats "github.com/kalanara/cmc-backend/internal/platform/nats"
	"github.com/kalanara/cmc-backend/pkg/response"
	"github.com/kalanara/cmc-backend/pkg/validator"
)

type SessionHandler struct {
	sessionUsecase sessiondomain.SessionUsecase
	validator      *validator.CustomValidator
	chatHub        *sessionrealtime.ChatHub
	notifHub       *sessionrealtime.NotificationHub
}

func NewSessionHandler(sessionUsecase sessiondomain.SessionUsecase, validator *validator.CustomValidator) *SessionHandler {
	return &SessionHandler{
		sessionUsecase: sessionUsecase,
		validator:      validator,
		chatHub:        sessionrealtime.NewChatHub(),
		notifHub:       sessionrealtime.NewNotificationHub(),
	}
}

// WireNotifications connects the session usecase notification emitter to the real-time WebSocket hub.
func (h *SessionHandler) WireNotifications() {
	if h.sessionUsecase != nil && h.notifHub != nil {
		h.sessionUsecase.SetNotificationCallback(h.notifHub.PublishNotification)
	}
}

// SetChatNATS wires the session chat hub to NATS for multi-instance real-time pub/sub.
func (h *SessionHandler) SetChatNATS(nc *platformnats.Client) {
	if h.chatHub != nil && nc != nil {
		h.chatHub.AttachNATS(nc)
	}
}

// SetNotificationNATS wires the user notification hub to NATS for multi-instance real-time pub/sub.
func (h *SessionHandler) SetNotificationNATS(nc *platformnats.Client) {
	if h.notifHub != nil && nc != nil {
		h.notifHub.AttachNATS(nc)
	}
}

// BookSession godoc
// @Summary      Book a new Coaching / Mentoring / Counseling Session
// @Description  Create a new session, auto-generates pairing token (CMC-XXXX-XXXX)
// @Tags         sessions
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        request body sessiondomain.BookSessionInput true "Session Booking Payload"
// @Success      201  {object}  map[string]interface{} "Session booked successfully"
// @Failure      400  {object}  map[string]interface{} "Validation failed"
// @Failure      401  {object}  map[string]interface{} "Unauthorized"
// @Router       /api/v1/sessions [post]
func (h *SessionHandler) BookSession(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)

	var input sessiondomain.BookSessionInput
	if err := c.ShouldBindJSON(&input); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_BODY", "Invalid JSON payload provided", nil)
		return
	}

	if valErrors := h.validator.ValidateStruct(input); len(valErrors) > 0 {
		response.Error(c, http.StatusUnprocessableEntity, "VALIDATION_FAILED", "Validation failed for request fields", valErrors)
		return
	}

	session, err := h.sessionUsecase.BookSession(c.Request.Context(), userID, input)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusCreated, "Session booked successfully", session)
}

// GetSession godoc
// @Summary      Get Session Detail by ID
// @Description  Retrieves session details, practitioner, client, and all meetings
// @Tags         sessions
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      string  true  "Session UUID"
// @Success      200  {object}  map[string]interface{} "Session details retrieved"
// @Failure      400  {object}  map[string]interface{} "Invalid ID"
// @Failure      404  {object}  map[string]interface{} "Session not found"
// @Router       /api/v1/sessions/{id} [get]
func (h *SessionHandler) GetSession(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role := roleVal.(userdomain.Role)

	idParam := c.Param("id")
	sessionID, err := uuid.Parse(idParam)
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Session ID must be a valid UUID", nil)
		return
	}

	session, err := h.sessionUsecase.GetSession(c.Request.Context(), sessionID, userID, role)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Session details retrieved", session)
}

// ListSessions godoc
// @Summary      List User Sessions
// @Description  Retrieves list of sessions for current authenticated user with optional filter, search, and server-side pagination (page & limit)
// @Tags         sessions
// @Produce      json
// @Security     BearerAuth
// @Param        status query string false "Filter by status: pending, confirmed, completed, rejected, cancelled"
// @Param        type   query string false "Filter by type: coaching, mentoring, counseling"
// @Param        search query string false "Search query by title, topic, token, or practitioner name"
// @Param        page   query int    false "Page number (enables paginated response)"
// @Param        limit  query int    false "Items per page (1-100, enables paginated response)"
// @Success      200  {object}  map[string]interface{} "Sessions retrieved successfully"
// @Router       /api/v1/sessions [get]
func (h *SessionHandler) ListSessions(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role := roleVal.(userdomain.Role)

	statusFilter := strings.ToLower(strings.TrimSpace(c.Query("status")))
	typeFilter := strings.ToLower(strings.TrimSpace(c.Query("type")))
	search := strings.TrimSpace(c.Query("search"))
	sortOrder := strings.ToLower(strings.TrimSpace(c.Query("sort")))
	scope := strings.ToLower(strings.TrimSpace(c.Query("scope")))

	pageParam := strings.TrimSpace(c.Query("page"))
	limitParam := strings.TrimSpace(c.Query("limit"))

	// Server-side SQL pagination (avoids N+1 queries and unbounded full-table loads)
	if pageParam != "" || limitParam != "" {
		page, errPage := strconv.Atoi(pageParam)
		if errPage != nil || page < 1 {
			page = 1
		}
		limit, errLimit := strconv.Atoi(limitParam)
		if errLimit != nil || limit < 1 {
			limit = 10
		}
		if limit > 100 {
			limit = 100
		}

		result, err := h.sessionUsecase.ListUserSessionsPaginated(c.Request.Context(), userID, role, sessiondomain.SessionListFilter{
			Status: statusFilter,
			Type:   typeFilter,
			Search: search,
			Sort:   sortOrder,
			Scope:  scope,
			Page:   page,
			Limit:  limit,
		})
		if err != nil {
			response.HandleDomainError(c, err)
			return
		}

		response.JSON(c, http.StatusOK, "Sessions retrieved successfully", result)
		return
	}

	effectiveRole := role
	if scope == "mine" {
		effectiveRole = userdomain.RolePegawai
	}
	sessions, err := h.sessionUsecase.ListUserSessions(c.Request.Context(), userID, effectiveRole)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	searchLower := strings.ToLower(search)
	if statusFilter != "" || typeFilter != "" || searchLower != "" {
		filtered := make([]sessiondomain.Session, 0, len(sessions))
		for _, s := range sessions {
			if statusFilter != "" && strings.ToLower(string(s.Status)) != statusFilter {
				continue
			}
			if typeFilter != "" && strings.ToLower(string(s.Type)) != typeFilter {
				continue
			}
			if searchLower != "" {
				titleMatch := strings.Contains(strings.ToLower(s.Title), searchLower)
				topicMatch := strings.Contains(strings.ToLower(s.Topic), searchLower)
				tokenMatch := strings.Contains(strings.ToLower(s.Token), searchLower)
				pracMatch := s.Practitioner != nil && strings.Contains(strings.ToLower(s.Practitioner.FullName), searchLower)
				if !titleMatch && !topicMatch && !tokenMatch && !pracMatch {
					continue
				}
			}
			filtered = append(filtered, s)
		}
		sessions = filtered
	}

	response.JSON(c, http.StatusOK, "Sessions retrieved successfully", sessions)
}

// UpdateSession godoc
// @Summary      Update Session Details (Admin Only)
// @Description  Admin edits session metadata (title, topic, objective, type, format, target JP, verifikator, notes)
// @Tags         sessions
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id      path string                            true "Session UUID"
// @Param        request body sessiondomain.UpdateSessionInput true "Session Update Payload"
// @Success      200  {object}  map[string]interface{} "Session updated successfully"
// @Router       /api/v1/sessions/{id} [put]
func (h *SessionHandler) UpdateSession(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role := roleVal.(userdomain.Role)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Session ID must be a valid UUID", nil)
		return
	}

	var input sessiondomain.UpdateSessionInput
	if err := c.ShouldBindJSON(&input); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_BODY", "Invalid JSON payload provided", nil)
		return
	}

	if valErrors := h.validator.ValidateStruct(input); len(valErrors) > 0 {
		response.Error(c, http.StatusUnprocessableEntity, "VALIDATION_FAILED", "Validation failed for request fields", valErrors)
		return
	}

	updated, err := h.sessionUsecase.UpdateSession(c.Request.Context(), sessionID, userID, role, input)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Sesi berhasil diperbarui", updated)
}

// UpdateStatus godoc
// @Summary      Update Session Status
// @Description  Change session status (pending, confirmed, completed, cancelled, rejected)
// @Tags         sessions
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id      path string                                  true "Session UUID"
// @Param        request body sessiondomain.UpdateSessionStatusInput true "Status Payload"
// @Success      200  {object}  map[string]interface{} "Status updated successfully"
// @Router       /api/v1/sessions/{id}/status [patch]
func (h *SessionHandler) UpdateStatus(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role := roleVal.(userdomain.Role)

	idParam := c.Param("id")
	sessionID, err := uuid.Parse(idParam)
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Session ID must be a valid UUID", nil)
		return
	}

	var input sessiondomain.UpdateSessionStatusInput
	if err := c.ShouldBindJSON(&input); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_BODY", "Invalid JSON payload provided", nil)
		return
	}

	if valErrors := h.validator.ValidateStruct(input); len(valErrors) > 0 {
		response.Error(c, http.StatusUnprocessableEntity, "VALIDATION_FAILED", "Validation failed for request fields", valErrors)
		return
	}

	if err := h.sessionUsecase.UpdateStatus(c.Request.Context(), sessionID, userID, role, input); err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Session status updated successfully", nil)
}

// AddMeeting godoc
// @Summary      Add Meeting to Session
// @Description  Append an individual meeting record (Pertemuan) into a session
// @Tags         sessions
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id      path string                         true "Session UUID"
// @Param        request body sessiondomain.AddMeetingInput  true "Meeting Payload"
// @Success      201  {object}  map[string]interface{} "Meeting added successfully"
// @Router       /api/v1/sessions/{id}/meetings [post]
func (h *SessionHandler) AddMeeting(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role := roleVal.(userdomain.Role)

	idParam := c.Param("id")
	sessionID, err := uuid.Parse(idParam)
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Session ID must be a valid UUID", nil)
		return
	}

	var input sessiondomain.AddMeetingInput
	if err := c.ShouldBindJSON(&input); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_BODY", "Invalid JSON payload provided", nil)
		return
	}

	if valErrors := h.validator.ValidateStruct(input); len(valErrors) > 0 {
		response.Error(c, http.StatusUnprocessableEntity, "VALIDATION_FAILED", "Validation failed for request fields", valErrors)
		return
	}

	meeting, err := h.sessionUsecase.AddMeeting(c.Request.Context(), sessionID, userID, role, input)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusCreated, "Meeting added successfully", meeting)
}

// UpdateMeeting godoc
// @Summary      Update Meeting
// @Description  Update details of an existing meeting in a session
// @Tags         sessions
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id         path string                            true "Session UUID"
// @Param        meetingId  path string                            true "Meeting UUID"
// @Param        request    body sessiondomain.UpdateMeetingInput  true "Meeting Payload"
// @Success      200  {object}  map[string]interface{} "Meeting updated successfully"
// @Router       /api/v1/sessions/{id}/meetings/{meetingId} [put]
func (h *SessionHandler) UpdateMeeting(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role := roleVal.(userdomain.Role)

	idParam := c.Param("id")
	sessionID, err := uuid.Parse(idParam)
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Session ID must be a valid UUID", nil)
		return
	}

	meetingIDParam := c.Param("meetingId")
	meetingID, err := uuid.Parse(meetingIDParam)
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Meeting ID must be a valid UUID", nil)
		return
	}

	var input sessiondomain.UpdateMeetingInput
	if err := c.ShouldBindJSON(&input); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_BODY", "Invalid JSON payload provided", nil)
		return
	}

	if valErrors := h.validator.ValidateStruct(input); len(valErrors) > 0 {
		response.Error(c, http.StatusUnprocessableEntity, "VALIDATION_FAILED", "Validation failed for request fields", valErrors)
		return
	}

	meeting, err := h.sessionUsecase.UpdateMeeting(c.Request.Context(), sessionID, meetingID, userID, role, input)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Meeting updated successfully", meeting)
}

// DeleteMeeting godoc
// @Summary      Delete Meeting Draft
// @Description  Removes a meeting draft from a session
// @Tags         sessions
// @Produce      json
// @Security     BearerAuth
// @Param        id         path string true "Session UUID"
// @Param        meetingId  path string true "Meeting UUID"
// @Success      200  {object}  map[string]interface{} "Meeting deleted successfully"
// @Router       /api/v1/sessions/{id}/meetings/{meetingId} [delete]
func (h *SessionHandler) DeleteMeeting(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role := roleVal.(userdomain.Role)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}

	meetingID, err := uuid.Parse(c.Param("meetingId"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid meeting UUID", nil)
		return
	}

	if err := h.sessionUsecase.DeleteMeeting(c.Request.Context(), sessionID, meetingID, userID, role); err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Meeting deleted successfully", nil)
}

// ResendNotification godoc
// @Summary      Resend Session Notification
// @Description  Sends an immediate notification reminder to Coach / Mentor
// @Tags         sessions
// @Produce      json
// @Security     BearerAuth
// @Param        id   path string true "Session UUID"
// @Success      200  {object}  map[string]interface{} "Reminder sent successfully"
// @Router       /api/v1/sessions/{id}/resend-notification [post]
func (h *SessionHandler) ResendNotification(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}

	if err := h.sessionUsecase.ResendNotification(c.Request.Context(), sessionID, userID); err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Notification reminder sent successfully", nil)
}

// SubmitHasilCoaching handles POST /api/v1/sessions/:id/hasil-coaching
func (h *SessionHandler) SubmitHasilCoaching(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role := roleVal.(userdomain.Role)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}

	var input sessiondomain.SubmitHasilCoachingInput
	if err := c.ShouldBindJSON(&input); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_PAYLOAD", "Invalid request body", err.Error())
		return
	}

	if valErrors := h.validator.ValidateStruct(input); len(valErrors) > 0 {
		response.Error(c, http.StatusUnprocessableEntity, "VALIDATION_FAILED", "Ringkasan hasil coaching wajib diisi (minimal 10 karakter)", valErrors)
		return
	}

	updated, err := h.sessionUsecase.SubmitHasilCoaching(c.Request.Context(), sessionID, userID, role, input)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Hasil coaching berhasil disimpan", updated)
}

// ListPeserta godoc
// @Summary      List Session Participants (session_peserta)
// @Description  Get all participants enrolled in a session
// @Tags         sessions
// @Produce      json
// @Security     BearerAuth
// @Param        id   path string true "Session UUID"
// @Success      200  {object}  map[string]interface{}
// @Router       /api/v1/sessions/{id}/peserta [get]
func (h *SessionHandler) ListPeserta(c *gin.Context) {
	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}

	list, err := h.sessionUsecase.ListPeserta(c.Request.Context(), sessionID)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Peserta retrieved successfully", list)
}

// AddPeserta godoc
// @Summary      Add Participant to Session (session_peserta)
// @Description  Enrolls an employee into a group session
// @Tags         sessions
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id       path string                     true "Session UUID"
// @Param        request  body sessiondomain.PesertaInput true "Peserta Payload"
// @Success      201  {object}  map[string]interface{}
// @Router       /api/v1/sessions/{id}/peserta [post]
func (h *SessionHandler) AddPeserta(c *gin.Context) {
	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}

	var input sessiondomain.PesertaInput
	if err := c.ShouldBindJSON(&input); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_BODY", "Invalid JSON payload provided", nil)
		return
	}

	if valErrors := h.validator.ValidateStruct(input); len(valErrors) > 0 {
		response.Error(c, http.StatusUnprocessableEntity, "VALIDATION_FAILED", "Validation failed for request fields", valErrors)
		return
	}

	peserta, err := h.sessionUsecase.AddPeserta(c.Request.Context(), sessionID, input)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusCreated, "Peserta added successfully", peserta)
}

// SetModerator godoc
// @Summary      Designate or Revoke Session Moderator (1 peserta per sesi)
// @Description  Coach/Mentor/Consultant (or Admin) designates at most one participant in THIS session as moderator to create meetings
// @Tags         sessions
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id       path string                         true "Session UUID"
// @Param        request  body sessiondomain.SetModeratorInput true "Moderator Payload (peserta_id or null)"
// @Success      200  {object}  map[string]interface{}
// @Router       /api/v1/sessions/{id}/moderator [put]
func (h *SessionHandler) SetModerator(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role := roleVal.(userdomain.Role)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}

	var input sessiondomain.SetModeratorInput
	if err := c.ShouldBindJSON(&input); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_BODY", "Invalid JSON payload provided", nil)
		return
	}

	session, err := h.sessionUsecase.SetModerator(c.Request.Context(), sessionID, userID, role, input.PesertaID)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	msg := "Moderator sesi berhasil diperbarui"
	if input.PesertaID == nil {
		msg = "Penunjukan moderator pada sesi ini berhasil dicabut"
	}
	response.JSON(c, http.StatusOK, msg, session)
}

// ListPertemuan godoc
// @Summary      List Session Meetings (session_pertemuan)
// @Description  Get list of all meetings/agenda in a session
// @Tags         sessions
// @Produce      json
// @Security     BearerAuth
// @Param        id   path string true "Session UUID"
// @Success      200  {object}  map[string]interface{}
// @Router       /api/v1/sessions/{id}/pertemuan [get]
func (h *SessionHandler) ListPertemuan(c *gin.Context) {
	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}

	list, err := h.sessionUsecase.ListPertemuan(c.Request.Context(), sessionID)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Pertemuan retrieved successfully", list)
}

// SaveCatatanPertemuan godoc
// @Summary      Save Meeting Notes per Participant (session_pertemuan_peserta_catatan)
// @Description  Record participant discussion notes, reflections, action plans, and claim JP
// @Tags         sessions
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id       path string                                     true "Session UUID"
// @Param        request  body sessiondomain.CatatPertemuanPesertaInput    true "Catatan Payload"
// @Success      200  {object}  map[string]interface{}
// @Router       /api/v1/sessions/{id}/catatan [post]
func (h *SessionHandler) SaveCatatanPertemuan(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role, _ := roleVal.(userdomain.Role)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}

	var input sessiondomain.CatatPertemuanPesertaInput
	if err := c.ShouldBindJSON(&input); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_BODY", "Invalid JSON payload provided", nil)
		return
	}

	// Auto-fill NIP from token context if not passed or empty
	if strings.TrimSpace(input.NIP) == "" {
		if nipVal, exists := c.Get("UserNIP"); exists {
			input.NIP = nipVal.(string)
		}
	}

	if valErrors := h.validator.ValidateStruct(input); len(valErrors) > 0 {
		response.Error(c, http.StatusUnprocessableEntity, "VALIDATION_FAILED", "Validation failed for request fields", valErrors)
		return
	}

	catatan, err := h.sessionUsecase.SaveCatatanPertemuan(c.Request.Context(), sessionID, userID, role, input)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Catatan pertemuan berhasil disimpan", catatan)
}

// DeleteCatatanPertemuan godoc
// @Summary      Delete Participant Meeting Report
// @Description  Allows a participant to delete their own meeting report while session is not finished/closed (or Admin anytime)
// @Tags         sessions
// @Produce      json
// @Security     BearerAuth
// @Param        id          path  string true  "Session UUID"
// @Param        pertemuanId path  string true  "Pertemuan UUID"
// @Param        nip         query string false "Optional target participant NIP (for Admin)"
// @Success      200 {object} map[string]interface{}
// @Router       /api/v1/sessions/{id}/pertemuan/{pertemuanId}/catatan [delete]
func (h *SessionHandler) DeleteCatatanPertemuan(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role, _ := roleVal.(userdomain.Role)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}
	pertemuanID, err := uuid.Parse(c.Param("pertemuanId"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid pertemuan UUID", nil)
		return
	}

	targetNIP := strings.TrimSpace(c.Query("nip"))
	if err := h.sessionUsecase.DeleteCatatanPertemuan(c.Request.Context(), sessionID, pertemuanID, userID, role, targetNIP); err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Laporan pertemuan berhasil dihapus", nil)
}

// ListCatatanPertemuan godoc
// @Summary      List Meeting Notes by Pertemuan ID
// @Description  Get participant notes for a specific meeting
// @Tags         sessions
// @Produce      json
// @Security     BearerAuth
// @Param        id           path string true "Session UUID"
// @Param        pertemuanId  path string true "Pertemuan UUID"
// @Success      200  {object}  map[string]interface{}
// @Router       /api/v1/sessions/{id}/pertemuan/{pertemuanId}/catatan [get]
func (h *SessionHandler) ListCatatanPertemuan(c *gin.Context) {
	pertemuanID, err := uuid.Parse(c.Param("pertemuanId"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid pertemuan UUID", nil)
		return
	}

	list, err := h.sessionUsecase.ListCatatanPertemuan(c.Request.Context(), pertemuanID)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Catatan pertemuan retrieved successfully", list)
}

// ListActivityLogs godoc
// @Summary      List Session Activity Logs (Audit & Tracking)
// @Description  Retrieve full chronological activity log for a session (creation, meetings, participant reports, moderator, verification, etc.)
// @Tags         sessions
// @Produce      json
// @Security     BearerAuth
// @Param        id       path  string true  "Session UUID"
// @Param        category query string false "Optional filter category"
// @Success      200  {object}  map[string]interface{}
// @Router       /api/v1/sessions/{id}/activities [get]
func (h *SessionHandler) ListActivityLogs(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role, _ := roleVal.(userdomain.Role)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}

	category := strings.TrimSpace(c.Query("category"))
	logs, err := h.sessionUsecase.ListActivityLogs(c.Request.Context(), sessionID, userID, role, category)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Log aktivitas sesi berhasil diambil", logs)
}

// ListChatMessages godoc
// @Summary      List Session Live Chat / Discussion Messages
// @Description  Returns chat messages and read receipts for a session
// @Tags         sessions
// @Produce      json
// @Security     BearerAuth
// @Param        id path string true "Session UUID"
// @Success      200 {object} map[string]interface{}
// @Router       /api/v1/sessions/{id}/chat [get]
func (h *SessionHandler) ListChatMessages(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role, _ := roleVal.(userdomain.Role)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}

	messages, err := h.sessionUsecase.ListChatMessages(c.Request.Context(), sessionID, userID, role)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Pesan diskusi berhasil diambil", messages)
}

// SendChatMessage godoc
// @Summary      Send a Real-Time Discussion Message
// @Description  Persists and broadcasts a live chat message to all connected session participants
// @Tags         sessions
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id      path string                             true "Session UUID"
// @Param        request body sessiondomain.SendChatMessageInput true "Message Payload"
// @Success      201 {object} map[string]interface{}
// @Router       /api/v1/sessions/{id}/chat [post]
func (h *SessionHandler) SendChatMessage(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role, _ := roleVal.(userdomain.Role)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}

	var input sessiondomain.SendChatMessageInput
	if err := c.ShouldBindJSON(&input); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_BODY", "Invalid JSON payload provided", nil)
		return
	}

	if valErrors := h.validator.ValidateStruct(input); len(valErrors) > 0 {
		response.Error(c, http.StatusUnprocessableEntity, "VALIDATION_FAILED", "Pesan diskusi tidak valid", valErrors)
		return
	}

	msg, err := h.sessionUsecase.SendChatMessage(c.Request.Context(), sessionID, userID, role, input)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	if h.chatHub != nil {
		h.chatHub.Publish(sessionID, sessionrealtime.EventMessage, msg)
	}

	response.JSON(c, http.StatusCreated, "Pesan berhasil dikirim", msg)
}

// UploadChatAttachment uploads a document or media file and creates a live chat message for it.
func (h *SessionHandler) UploadChatAttachment(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role, _ := roleVal.(userdomain.Role)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}

	// Ensure user is authorized in this session before saving file
	if _, _, _, err := h.sessionUsecase.ResolveChatParticipantInfo(c.Request.Context(), sessionID, userID, role); err != nil {
		response.HandleDomainError(c, err)
		return
	}

	fileHeader, err := c.FormFile("file")
	if err != nil {
		response.Error(c, http.StatusBadRequest, "FILE_REQUIRED", "File dokumen atau media wajib dipilih", nil)
		return
	}

	const maxChatFileBytes = 20 << 20 // 20 MB
	if fileHeader.Size > maxChatFileBytes {
		response.Error(c, http.StatusBadRequest, "FILE_TOO_LARGE", "Ukuran file maksimal 20 MB", nil)
		return
	}

	ext := strings.ToLower(filepath.Ext(fileHeader.Filename))
	mediaExts := map[string]bool{
		".jpg": true, ".jpeg": true, ".png": true, ".webp": true, ".gif": true,
		".mp4": true, ".webm": true, ".mov": true, ".mp3": true, ".wav": true, ".ogg": true,
	}
	docExts := map[string]bool{
		".pdf": true, ".doc": true, ".docx": true, ".xls": true, ".xlsx": true,
		".ppt": true, ".pptx": true, ".txt": true, ".csv": true, ".zip": true, ".rar": true,
	}

	if !mediaExts[ext] && !docExts[ext] {
		response.Error(c, http.StatusBadRequest, "UNSUPPORTED_FILE_TYPE", "Format file tidak didukung. Gunakan gambar/video/audio atau dokumen PDF/Office/CSV/ZIP.", nil)
		return
	}

	msgType := "document"
	if mediaExts[ext] {
		msgType = "media"
	}
	if requestedKind := strings.ToLower(strings.TrimSpace(c.PostForm("kind"))); requestedKind == "document" || requestedKind == "media" {
		if requestedKind == "media" && mediaExts[ext] {
			msgType = "media"
		} else if requestedKind == "document" {
			msgType = "document"
		}
	}

	saveDir := filepath.Join("uploads", "chat", sessionID.String())
	if mkErr := os.MkdirAll(saveDir, 0755); mkErr != nil {
		response.Error(c, http.StatusInternalServerError, "STORAGE_ERROR", "Gagal menyiapkan direktori penyimpanan", nil)
		return
	}

	storedFilename := fmt.Sprintf("%s%s", uuid.New().String(), ext)
	destPath := filepath.Join(saveDir, storedFilename)
	if saveErr := c.SaveUploadedFile(fileHeader, destPath); saveErr != nil {
		response.Error(c, http.StatusInternalServerError, "UPLOAD_FAILED", "Gagal menyimpan file lampiran", nil)
		return
	}

	publicURL := fmt.Sprintf("/uploads/chat/%s/%s", sessionID.String(), storedFilename)
	mimeType := fileHeader.Header.Get("Content-Type")
	caption := strings.TrimSpace(c.PostForm("content"))

	msg, err := h.sessionUsecase.SendChatMessage(c.Request.Context(), sessionID, userID, role, sessiondomain.SendChatMessageInput{
		MessageType:    msgType,
		Content:        caption,
		AttachmentURL:  publicURL,
		AttachmentName: filepath.Base(fileHeader.Filename),
		AttachmentMIME: mimeType,
		AttachmentSize: fileHeader.Size,
	})
	if err != nil {
		_ = os.Remove(destPath)
		response.HandleDomainError(c, err)
		return
	}

	if h.chatHub != nil {
		h.chatHub.Publish(sessionID, sessionrealtime.EventMessage, msg)
	}

	response.JSON(c, http.StatusCreated, "Lampiran berhasil dikirim", msg)
}

// UploadCatatanAttachment uploads an Action Learning document or Bukti Dokumentasi photo for a meeting report.
func (h *SessionHandler) UploadCatatanAttachment(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role, _ := roleVal.(userdomain.Role)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}

	if _, _, _, err := h.sessionUsecase.ResolveChatParticipantInfo(c.Request.Context(), sessionID, userID, role); err != nil {
		response.HandleDomainError(c, err)
		return
	}

	fileHeader, err := c.FormFile("file")
	if err != nil {
		response.Error(c, http.StatusBadRequest, "FILE_REQUIRED", "File dokumen atau foto wajib dipilih", nil)
		return
	}

	ext := strings.ToLower(filepath.Ext(fileHeader.Filename))
	videoExts := map[string]bool{
		".mp4": true, ".webm": true, ".mov": true,
	}
	allowedExts := map[string]bool{
		".pdf": true, ".doc": true, ".docx": true, ".xls": true, ".xlsx": true,
		".ppt": true, ".pptx": true, ".txt": true, ".csv": true, ".zip": true,
		".png": true, ".jpg": true, ".jpeg": true, ".webp": true,
		".mp4": true, ".webm": true, ".mov": true,
	}
	if !allowedExts[ext] {
		response.Error(c, http.StatusBadRequest, "UNSUPPORTED_FILE_TYPE", "Format file harus berupa PDF, Word, Excel, PPT, gambar (PNG/JPG/WEBP), atau video (MP4/WEBM/MOV).", nil)
		return
	}

	const maxCatatanFileBytes = 10 << 20      // 10 MB untuk dokumen & foto
	const maxCatatanVideoBytes = 25 << 20     // 25 MB untuk video bukti dokumentasi
	if videoExts[ext] {
		if fileHeader.Size > maxCatatanVideoBytes {
			response.Error(c, http.StatusBadRequest, "FILE_TOO_LARGE", "Ukuran file video maksimal 25 MB", nil)
			return
		}
	} else if fileHeader.Size > maxCatatanFileBytes {
		response.Error(c, http.StatusBadRequest, "FILE_TOO_LARGE", "Ukuran file maksimal 10 MB", nil)
		return
	}

	saveDir := filepath.Join("uploads", "catatan", sessionID.String())
	if mkErr := os.MkdirAll(saveDir, 0755); mkErr != nil {
		response.Error(c, http.StatusInternalServerError, "STORAGE_ERROR", "Gagal menyiapkan direktori penyimpanan lampiran", nil)
		return
	}

	storedFilename := fmt.Sprintf("%s%s", uuid.New().String(), ext)
	destPath := filepath.Join(saveDir, storedFilename)
	if saveErr := c.SaveUploadedFile(fileHeader, destPath); saveErr != nil {
		response.Error(c, http.StatusInternalServerError, "UPLOAD_FAILED", "Gagal menyimpan file lampiran", nil)
		return
	}

	fileURL := fmt.Sprintf("/uploads/catatan/%s/%s", sessionID.String(), storedFilename)
	mimeType := fileHeader.Header.Get("Content-Type")
	if mimeType == "" {
		mimeType = "application/octet-stream"
	}

	response.JSON(c, http.StatusCreated, "File lampiran catatan berhasil diunggah", gin.H{
		"url":       fileURL,
		"name":      filepath.Base(fileHeader.Filename),
		"mime_type": mimeType,
		"size":      fileHeader.Size,
	})
}

// UpdateChatMessage edits an existing chat message and broadcasts the updated version.
func (h *SessionHandler) UpdateChatMessage(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role, _ := roleVal.(userdomain.Role)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}
	messageID, err := uuid.Parse(c.Param("messageId"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid message UUID", nil)
		return
	}

	var input sessiondomain.UpdateChatMessageInput
	if err := c.ShouldBindJSON(&input); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_BODY", "Invalid JSON payload provided", nil)
		return
	}
	if valErrors := h.validator.ValidateStruct(input); len(valErrors) > 0 {
		response.Error(c, http.StatusUnprocessableEntity, "VALIDATION_FAILED", "Isi pesan tidak valid", valErrors)
		return
	}

	updated, err := h.sessionUsecase.UpdateChatMessage(c.Request.Context(), sessionID, messageID, userID, role, input)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	if h.chatHub != nil {
		h.chatHub.Publish(sessionID, sessionrealtime.EventMessageUpdated, updated)
	}

	response.JSON(c, http.StatusOK, "Pesan berhasil diubah", updated)
}

// DeleteChatMessage soft-deletes a chat message and broadcasts the update.
func (h *SessionHandler) DeleteChatMessage(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role, _ := roleVal.(userdomain.Role)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}
	messageID, err := uuid.Parse(c.Param("messageId"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid message UUID", nil)
		return
	}

	deleted, err := h.sessionUsecase.DeleteChatMessage(c.Request.Context(), sessionID, messageID, userID, role)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	if h.chatHub != nil {
		h.chatHub.Publish(sessionID, sessionrealtime.EventMessageUpdated, deleted)
	}

	response.JSON(c, http.StatusOK, "Pesan berhasil dihapus", deleted)
}

// TogglePinChatMessage pins or unpins a discussion message and broadcasts real-time.
func (h *SessionHandler) TogglePinChatMessage(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role, _ := roleVal.(userdomain.Role)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}
	messageID, err := uuid.Parse(c.Param("messageId"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid message UUID", nil)
		return
	}

	updated, err := h.sessionUsecase.TogglePinChatMessage(c.Request.Context(), sessionID, messageID, userID, role)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	if h.chatHub != nil {
		h.chatHub.Publish(sessionID, sessionrealtime.EventMessageUpdated, updated)
	}

	response.JSON(c, http.StatusOK, "Status pin pesan diperbarui", updated)
}

// ToggleStarChatMessage stars or unstars a message for the current user.
func (h *SessionHandler) ToggleStarChatMessage(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role, _ := roleVal.(userdomain.Role)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}
	messageID, err := uuid.Parse(c.Param("messageId"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid message UUID", nil)
		return
	}

	res, err := h.sessionUsecase.ToggleStarChatMessage(c.Request.Context(), sessionID, messageID, userID, role)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Status bintang pesan diperbarui", res)
}

// VoteChatPoll toggles a user's vote on a poll option and broadcasts live poll results.
func (h *SessionHandler) VoteChatPoll(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role, _ := roleVal.(userdomain.Role)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}
	messageID, err := uuid.Parse(c.Param("messageId"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid message UUID", nil)
		return
	}

	var input sessiondomain.VoteChatPollInput
	if err := c.ShouldBindJSON(&input); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_BODY", "Invalid JSON payload provided", nil)
		return
	}
	if valErrors := h.validator.ValidateStruct(input); len(valErrors) > 0 {
		response.Error(c, http.StatusUnprocessableEntity, "VALIDATION_FAILED", "Pilihan polling wajib dipilih", valErrors)
		return
	}

	updated, err := h.sessionUsecase.VoteChatPoll(c.Request.Context(), sessionID, messageID, userID, role, input)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	if h.chatHub != nil {
		h.chatHub.Publish(sessionID, sessionrealtime.EventMessageUpdated, updated)
	}

	response.JSON(c, http.StatusOK, "Suara polling diperbarui", updated)
}

// MarkChatRead godoc
// @Summary      Mark Session Discussion Messages as Read
// @Description  Marks unread messages from other users as read and broadcasts real-time read receipts
// @Tags         sessions
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id      path string                          false "Session UUID"
// @Param        request body sessiondomain.MarkChatReadInput false "Optional list of message UUIDs"
// @Success      200 {object} map[string]interface{}
// @Router       /api/v1/sessions/{id}/chat/read [post]
func (h *SessionHandler) MarkChatRead(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role, _ := roleVal.(userdomain.Role)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}

	var input sessiondomain.MarkChatReadInput
	_ = c.ShouldBindJSON(&input)

	receipt, err := h.sessionUsecase.MarkChatMessagesRead(c.Request.Context(), sessionID, userID, role, input)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	if h.chatHub != nil && receipt != nil && len(receipt.MessageIDs) > 0 {
		h.chatHub.Publish(sessionID, sessionrealtime.EventReadReceipt, receipt)
	}

	response.JSON(c, http.StatusOK, "Status baca pesan diperbarui", receipt)
}

// StreamChat godoc
// @Summary      Real-Time SSE Stream for Session Live Chat
// @Description  Streams new messages, read receipts, and online presence events over Server-Sent Events
// @Tags         sessions
// @Produce      text/event-stream
// @Security     BearerAuth
// @Param        id path string true "Session UUID"
// @Router       /api/v1/sessions/{id}/chat/stream [get]
func (h *SessionHandler) StreamChat(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role, _ := roleVal.(userdomain.Role)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}

	userName, _, sessionRole, err := h.sessionUsecase.ResolveChatParticipantInfo(c.Request.Context(), sessionID, userID, role)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	// Clear server write deadline for long-lived SSE connection
	rc := http.NewResponseController(c.Writer)
	_ = rc.SetWriteDeadline(time.Time{})

	c.Writer.Header().Set("Content-Type", "text/event-stream; charset=utf-8")
	c.Writer.Header().Set("Cache-Control", "no-cache, no-transform")
	c.Writer.Header().Set("Connection", "keep-alive")
	c.Writer.Header().Set("X-Accel-Buffering", "no")
	c.Status(http.StatusOK)

	writeSSE := func(eventName string, data any) bool {
		raw, err := json.Marshal(data)
		if err != nil {
			return true
		}
		if _, err := fmt.Fprintf(c.Writer, "event: %s\ndata: %s\n\n", eventName, raw); err != nil {
			return false
		}
		c.Writer.Flush()
		return true
	}

	ch, presence, unsubscribe := h.chatHub.Subscribe(sessionID, sessionrealtime.OnlineParticipant{
		UserID:   userID,
		UserName: userName,
		UserRole: sessionRole,
	})
	defer unsubscribe()

	// Emit initial connected + presence snapshot
	if !writeSSE(string(sessionrealtime.EventConnected), presence) {
		return
	}

	heartbeat := time.NewTicker(25 * time.Second)
	defer heartbeat.Stop()

	ctxDone := c.Request.Context().Done()
	for {
		select {
		case <-ctxDone:
			return
		case evt, ok := <-ch:
			if !ok {
				return
			}
			if !writeSSE(string(evt.Type), evt.Payload) {
				return
			}
		case <-heartbeat.C:
			if _, err := fmt.Fprintf(c.Writer, ": ping %d\n\n", time.Now().Unix()); err != nil {
				return
			}
			c.Writer.Flush()
		}
	}
}

// WebSocketChat upgrades the HTTP connection to a persistent bidirectional WebSocket
// backed by NATS Pub/Sub for zero-reload real-time session discussion.
func (h *SessionHandler) WebSocketChat(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role, _ := roleVal.(userdomain.Role)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}

	userName, _, sessionRole, err := h.sessionUsecase.ResolveChatParticipantInfo(c.Request.Context(), sessionID, userID, role)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	// Clear write deadline for long-lived WebSocket connection
	rc := http.NewResponseController(c.Writer)
	_ = rc.SetWriteDeadline(time.Time{})

	wsServer := websocket.Server{
		Handshake: func(cfg *websocket.Config, req *http.Request) error {
			// Allow cross-origin dev/production frontend origins (already authenticated by JWT)
			return nil
		},
		Handler: func(ws *websocket.Conn) {
			defer ws.Close()

			ch, presence, unsubscribe := h.chatHub.Subscribe(sessionID, sessionrealtime.OnlineParticipant{
				UserID:   userID,
				UserName: userName,
				UserRole: sessionRole,
			})
			defer unsubscribe()

			sendFrame := func(evtType sessionrealtime.ChatEventType, payload any) error {
				frame := sessionrealtime.ChatEvent{
					Type:      evtType,
					SessionID: sessionID,
					Payload:   payload,
					Timestamp: time.Now().UTC(),
				}
				return websocket.JSON.Send(ws, frame)
			}

			if err := sendFrame(sessionrealtime.EventConnected, presence); err != nil {
				return
			}

			// Reader goroutine: listens for client ping / mark_read / close
			done := make(chan struct{})
			go func() {
				defer close(done)
				for {
					var incoming struct {
						Type       string      `json:"type"`
						MessageIDs []uuid.UUID `json:"message_ids,omitempty"`
					}
					if err := websocket.JSON.Receive(ws, &incoming); err != nil {
						return
					}
					switch strings.ToLower(strings.TrimSpace(incoming.Type)) {
					case "ping":
						_ = sendFrame(sessionrealtime.EventPong, map[string]int64{"ts": time.Now().Unix()})
					case "mark_read":
						receipt, err := h.sessionUsecase.MarkChatMessagesRead(
							c.Request.Context(),
							sessionID,
							userID,
							role,
							sessiondomain.MarkChatReadInput{MessageIDs: incoming.MessageIDs},
						)
						if err == nil && receipt != nil && len(receipt.MessageIDs) > 0 {
							h.chatHub.Publish(sessionID, sessionrealtime.EventReadReceipt, receipt)
						}
					}
				}
			}()

			heartbeat := time.NewTicker(25 * time.Second)
			defer heartbeat.Stop()

			for {
				select {
				case <-done:
					return
				case <-c.Request.Context().Done():
					return
				case evt, ok := <-ch:
					if !ok {
						return
					}
					if err := websocket.JSON.Send(ws, evt); err != nil {
						return
					}
				case <-heartbeat.C:
					if err := sendFrame(sessionrealtime.EventPong, map[string]int64{"ts": time.Now().Unix()}); err != nil {
						return
					}
				}
			}
		},
	}

	wsServer.ServeHTTP(c.Writer, c.Request)
}

// ListMyCertificates returns unique per-participant certificates accessible to the logged-in user.
func (h *SessionHandler) ListMyCertificates(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role, _ := roleVal.(userdomain.Role)

	certs, err := h.sessionUsecase.ListMyCertificates(c.Request.Context(), userID, role)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}
	response.JSON(c, http.StatusOK, "Daftar sertifikat berhasil diambil", certs)
}

// ListSessionCertificates returns all unique participant certificates generated for a specific session.
func (h *SessionHandler) ListSessionCertificates(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role, _ := roleVal.(userdomain.Role)

	sessionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid session UUID", nil)
		return
	}

	certs, err := h.sessionUsecase.ListSessionCertificates(c.Request.Context(), sessionID, userID, role)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}
	response.JSON(c, http.StatusOK, "Sertifikat peserta sesi berhasil diambil", certs)
}

// GetMyJPSummary returns the authenticated employee's official monthly & annual JP progress
// (across all approved sessions, both as Peserta and as Coach/Mentor/Consultant).
func (h *SessionHandler) GetMyJPSummary(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role, _ := roleVal.(userdomain.Role)

	year := 0
	if yStr := strings.TrimSpace(c.Query("year")); yStr != "" {
		if parsed, err := strconv.Atoi(yStr); err == nil && parsed >= 2000 && parsed <= 2100 {
			year = parsed
		}
	}
	month := strings.TrimSpace(c.Query("month"))

	summary, err := h.sessionUsecase.GetMyJPSummary(c.Request.Context(), userID, role, year, month)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}
	response.JSON(c, http.StatusOK, "Ringkasan JP pegawai berhasil diambil", summary)
}

// GetEmployeeJPSummaryByNIP returns an employee's monthly & annual JP progress by NIP.
func (h *SessionHandler) GetEmployeeJPSummaryByNIP(c *gin.Context) {
	nip := strings.TrimSpace(c.Param("nip"))
	if nip == "" {
		response.Error(c, http.StatusBadRequest, "INVALID_NIP", "NIP pegawai wajib diisi", nil)
		return
	}

	year := 0
	if yStr := strings.TrimSpace(c.Query("year")); yStr != "" {
		if parsed, err := strconv.Atoi(yStr); err == nil && parsed >= 2000 && parsed <= 2100 {
			year = parsed
		}
	}
	month := strings.TrimSpace(c.Query("month"))

	summary, err := h.sessionUsecase.GetEmployeeJPSummaryByNIP(c.Request.Context(), nip, year, month)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}
	response.JSON(c, http.StatusOK, "Ringkasan JP pegawai berhasil diambil", summary)
}

// VerifyCertificate publicly verifies a certificate by unique barcode/QR code and increments scan tracking.
func (h *SessionHandler) VerifyCertificate(c *gin.Context) {
	code := strings.TrimSpace(c.Param("code"))
	if code == "" {
		code = strings.TrimSpace(c.Query("code"))
	}
	if code == "" {
		response.Error(c, http.StatusBadRequest, "INVALID_CODE", "Kode verifikasi sertifikat wajib diisi", nil)
		return
	}

	cert, err := h.sessionUsecase.VerifyCertificateByCode(c.Request.Context(), code)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Sertifikat terverifikasi asli dan valid", cert)
}

// -------------------------------------------------------------
// Real-Time User Notifications & User Activity Log Endpoints
// -------------------------------------------------------------

// ListNotifications returns persistent notifications for the logged-in user (all, unread, or read)
// along with unread_count and total_count.
func (h *SessionHandler) ListNotifications(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)

	status := strings.TrimSpace(c.Query("status"))
	category := strings.TrimSpace(c.Query("category"))
	limit := 100
	if rawLimit := strings.TrimSpace(c.Query("limit")); rawLimit != "" {
		if parsed, err := strconv.Atoi(rawLimit); err == nil && parsed > 0 {
			limit = parsed
		}
	}

	result, err := h.sessionUsecase.ListUserNotifications(c.Request.Context(), userID, status, category, limit)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}
	response.JSON(c, http.StatusOK, "Daftar notifikasi berhasil diambil", result)
}

// MarkNotificationRead marks a single notification as read (while keeping it permanently recorded in DB)
// and syncs the read state to the user's other active WebSocket tabs.
func (h *SessionHandler) MarkNotificationRead(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)

	notifID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Invalid notification UUID", nil)
		return
	}

	updated, err := h.sessionUsecase.MarkNotificationRead(c.Request.Context(), notifID, userID)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	if h.notifHub != nil && updated != nil {
		uidCopy := userID
		h.notifHub.PublishEvent(&uidCopy, updated.RecipientNIP, sessionrealtime.NotifEventRead, updated)
	}

	response.JSON(c, http.StatusOK, "Notifikasi ditandai sudah dibaca", updated)
}

// MarkAllNotificationsRead marks all unread notifications for the logged-in user as read
// (keeping every notification recorded in DB) and notifies open WebSocket tabs.
func (h *SessionHandler) MarkAllNotificationsRead(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)

	affected, err := h.sessionUsecase.MarkAllNotificationsRead(c.Request.Context(), userID)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	if h.notifHub != nil {
		nip, _, _ := h.sessionUsecase.ResolveNotificationIdentity(c.Request.Context(), userID)
		uidCopy := userID
		h.notifHub.PublishEvent(&uidCopy, nip, sessionrealtime.NotifEventReadAll, map[string]interface{}{
			"updated_count": affected,
			"read_at":       time.Now().UTC(),
		})
	}

	response.JSON(c, http.StatusOK, "Semua notifikasi ditandai sudah dibaca", map[string]interface{}{
		"updated_count": affected,
	})
}

// ListUserActivities returns chronological activity logs for the logged-in user
// (scope=mine for personal actions, scope=all for all sessions the user is involved in).
func (h *SessionHandler) ListUserActivities(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)
	roleVal, _ := c.Get("UserRole")
	role, _ := roleVal.(userdomain.Role)

	scope := strings.TrimSpace(c.Query("scope"))
	if scope == "" {
		scope = "mine"
	}
	category := strings.TrimSpace(c.Query("category"))
	limit := 150
	if rawLimit := strings.TrimSpace(c.Query("limit")); rawLimit != "" {
		if parsed, err := strconv.Atoi(rawLimit); err == nil && parsed > 0 {
			limit = parsed
		}
	}

	logs, err := h.sessionUsecase.ListUserActivityLogs(c.Request.Context(), userID, role, scope, category, limit)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Log aktivitas user berhasil diambil", logs)
}

// WebSocketNotifications upgrades the HTTP connection to a persistent bidirectional WebSocket
// backed by NotificationHub + NATS for real-time user notifications without page reloads.
func (h *SessionHandler) WebSocketNotifications(c *gin.Context) {
	userIDVal, exists := c.Get("UserID")
	if !exists {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user context", nil)
		return
	}
	userID := userIDVal.(uuid.UUID)

	userNIP, unreadCount, err := h.sessionUsecase.ResolveNotificationIdentity(c.Request.Context(), userID)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	// Clear write deadline for long-lived WebSocket connection
	rc := http.NewResponseController(c.Writer)
	_ = rc.SetWriteDeadline(time.Time{})

	wsServer := websocket.Server{
		Handshake: func(cfg *websocket.Config, req *http.Request) error {
			return nil
		},
		Handler: func(ws *websocket.Conn) {
			defer ws.Close()

			ch, unsubscribe := h.notifHub.Subscribe(userID, userNIP)
			defer unsubscribe()

			sendFrame := func(evtType sessionrealtime.NotificationEventType, payload any) error {
				frame := sessionrealtime.NotificationEvent{
					Type:      evtType,
					Payload:   payload,
					Timestamp: time.Now().UTC(),
				}
				return websocket.JSON.Send(ws, frame)
			}

			if err := sendFrame(sessionrealtime.NotifEventConnected, map[string]interface{}{
				"user_id":      userID,
				"unread_count": unreadCount,
			}); err != nil {
				return
			}

			done := make(chan struct{})
			go func() {
				defer close(done)
				for {
					var incoming struct {
						Type           string `json:"type"`
						NotificationID string `json:"notification_id,omitempty"`
					}
					if err := websocket.JSON.Receive(ws, &incoming); err != nil {
						return
					}
					switch strings.ToLower(strings.TrimSpace(incoming.Type)) {
					case "ping":
						_ = sendFrame(sessionrealtime.NotifEventPong, map[string]int64{"ts": time.Now().Unix()})
					case "mark_read":
						if nid, err := uuid.Parse(strings.TrimSpace(incoming.NotificationID)); err == nil {
							if updated, err := h.sessionUsecase.MarkNotificationRead(c.Request.Context(), nid, userID); err == nil && updated != nil {
								uidCopy := userID
								h.notifHub.PublishEvent(&uidCopy, userNIP, sessionrealtime.NotifEventRead, updated)
							}
						}
					case "mark_all_read":
						if affected, err := h.sessionUsecase.MarkAllNotificationsRead(c.Request.Context(), userID); err == nil {
							uidCopy := userID
							h.notifHub.PublishEvent(&uidCopy, userNIP, sessionrealtime.NotifEventReadAll, map[string]interface{}{
								"updated_count": affected,
								"read_at":       time.Now().UTC(),
							})
						}
					}
				}
			}()

			heartbeat := time.NewTicker(25 * time.Second)
			defer heartbeat.Stop()

			for {
				select {
				case <-done:
					return
				case <-c.Request.Context().Done():
					return
				case evt, ok := <-ch:
					if !ok {
						return
					}
					if err := websocket.JSON.Send(ws, evt); err != nil {
						return
					}
				case <-heartbeat.C:
					if err := sendFrame(sessionrealtime.NotifEventPong, map[string]int64{"ts": time.Now().Unix()}); err != nil {
						return
					}
				}
			}
		},
	}

	wsServer.ServeHTTP(c.Writer, c.Request)
}

// GetSessionReporting returns aggregated activity metrics for active participants and practitioners (Coach/Mentor/Counselor reward evaluation).
func (h *SessionHandler) GetSessionReporting(c *gin.Context) {
	year := time.Now().Year()
	if yStr := strings.TrimSpace(c.Query("year")); yStr != "" {
		if parsed, err := strconv.Atoi(yStr); err == nil && parsed >= 2020 && parsed <= 2100 {
			year = parsed
		}
	}
	month := strings.TrimSpace(c.Query("month"))
	sessionType := strings.TrimSpace(c.Query("type"))

	report, err := h.sessionUsecase.GetSessionReporting(c.Request.Context(), year, month, sessionType)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}

	response.JSON(c, http.StatusOK, "Laporan keaktifan CMC & reward praktisi berhasil dimuat", report)
}
