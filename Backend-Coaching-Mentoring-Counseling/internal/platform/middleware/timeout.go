package middleware

import (
	"context"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

func Timeout(d time.Duration) gin.HandlerFunc {
	return func(c *gin.Context) {
		// Do not apply short request timeout to long-lived real-time WebSocket / SSE connections
		path := c.Request.URL.Path
		if strings.EqualFold(c.GetHeader("Upgrade"), "websocket") ||
			strings.Contains(strings.ToLower(c.GetHeader("Accept")), "text/event-stream") ||
			strings.HasSuffix(path, "/chat/ws") ||
			strings.HasSuffix(path, "/chat/stream") ||
			strings.HasSuffix(path, "/notifications/ws") {
			c.Next()
			return
		}

		ctx, cancel := context.WithTimeout(c.Request.Context(), d)
		defer cancel()

		c.Request = c.Request.WithContext(ctx)
		c.Next()
	}
}
