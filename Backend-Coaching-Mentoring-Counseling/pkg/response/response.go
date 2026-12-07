package response

import (
	"errors"
	"log/slog"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	sharederrors "github.com/kalanara/cmc-backend/internal/shared/domain"
)

// StandardResponse is the uniform API response structure.
type StandardResponse struct {
	Success   bool        `json:"success"`
	Message   string      `json:"message,omitempty"`
	Data      interface{} `json:"data,omitempty"`
	Errors    interface{} `json:"errors,omitempty"`
	Code      string      `json:"code,omitempty"`
	RequestID string      `json:"request_id,omitempty"`
}

// JSON sends a successful response with standard envelope.
func JSON(c *gin.Context, httpStatus int, message string, data interface{}) {
	reqID, _ := c.Get("RequestID")
	reqIDStr, _ := reqID.(string)

	c.JSON(httpStatus, StandardResponse{
		Success:   true,
		Message:   message,
		Data:      data,
		RequestID: reqIDStr,
	})
}

// Error sends an error response with standardized structure and domain error code mapping.
func Error(c *gin.Context, httpStatus int, code string, message string, details interface{}) {
	reqID, _ := c.Get("RequestID")
	reqIDStr, _ := reqID.(string)

	c.JSON(httpStatus, StandardResponse{
		Success:   false,
		Code:      code,
		Message:   message,
		Errors:    details,
		RequestID: reqIDStr,
	})
}

// HandleDomainError maps domain sentinel errors directly to HTTP status and code.
func HandleDomainError(c *gin.Context, err error) {
	switch {
	case errors.Is(err, sharederrors.ErrUserNotFound):
		Error(c, http.StatusNotFound, "USER_NOT_FOUND", "User not found", nil)
	case errors.Is(err, sharederrors.ErrUserAlreadyExists):
		Error(c, http.StatusConflict, "USER_EXISTS", "User already registered with this email", nil)
	case errors.Is(err, sharederrors.ErrInvalidCredentials):
		Error(c, http.StatusUnauthorized, "INVALID_CREDENTIALS", "Invalid email or password", nil)
	case errors.Is(err, sharederrors.ErrUnauthorized), errors.Is(err, sharederrors.ErrTokenExpired), errors.Is(err, sharederrors.ErrInvalidToken):
		Error(c, http.StatusUnauthorized, "UNAUTHORIZED", err.Error(), nil)
	case errors.Is(err, sharederrors.ErrTokenRevoked):
		Error(c, http.StatusUnauthorized, "TOKEN_REVOKED", "Token has been revoked or logged out", nil)
	case errors.Is(err, sharederrors.ErrForbidden):
		msg := strings.TrimPrefix(err.Error(), sharederrors.ErrForbidden.Error()+": ")
		if msg == sharederrors.ErrForbidden.Error() {
			msg = "You do not have permission to access this resource"
		}
		Error(c, http.StatusForbidden, "FORBIDDEN", msg, nil)
	case errors.Is(err, sharederrors.ErrSessionNotFound):
		Error(c, http.StatusNotFound, "SESSION_NOT_FOUND", "Session not found", nil)
	case errors.Is(err, sharederrors.ErrPractitionerNotFound):
		Error(c, http.StatusBadRequest, "PRACTITIONER_NOT_FOUND", "Selected practitioner does not exist or has invalid role", nil)
	case errors.Is(err, sharederrors.ErrPegawaiNotFound):
		Error(c, http.StatusNotFound, "PEGAWAI_NOT_FOUND", "Pegawai tidak ditemukan di SIK", nil)
	case errors.Is(err, sharederrors.ErrSessionAlreadyCompleted):
		Error(c, http.StatusBadRequest, "SESSION_ALREADY_COMPLETED", err.Error(), nil)
	case errors.Is(err, sharederrors.ErrSessionNotVerified):
		Error(c, http.StatusBadRequest, "SESSION_NOT_VERIFIED", err.Error(), nil)
	case errors.Is(err, sharederrors.ErrMaxMonthlyMeetingsExceeded):
		Error(c, http.StatusBadRequest, "MAX_MONTHLY_MEETINGS_EXCEEDED", err.Error(), nil)
	case errors.Is(err, sharederrors.ErrBadRequest):
		msg := strings.TrimPrefix(err.Error(), sharederrors.ErrBadRequest.Error()+": ")
		Error(c, http.StatusBadRequest, "BAD_REQUEST", msg, nil)
	case errors.Is(err, sharederrors.ErrInvalidSessionStatus):
		Error(c, http.StatusBadRequest, "INVALID_SESSION_STATUS", err.Error(), nil)
	case errors.Is(err, sharederrors.ErrConflict):
		Error(c, http.StatusConflict, "CONFLICT", err.Error(), nil)
	case errors.Is(err, sharederrors.ErrRateLimitExceeded):
		Error(c, http.StatusTooManyRequests, "RATE_LIMIT_EXCEEDED", "Rate limit exceeded, please retry later", nil)
	default:
		reqID, _ := c.Get("RequestID")
		slog.Error("Unhandled domain error", "error", err, "request_id", reqID, "method", c.Request.Method, "path", c.Request.URL.Path)
		Error(c, http.StatusInternalServerError, "INTERNAL_ERROR", "An unexpected error occurred", nil)
	}
}
