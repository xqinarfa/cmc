package http

import (
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/kalanara/cmc-backend/internal/modules/banner/domain"
	"github.com/kalanara/cmc-backend/internal/platform/middleware"
	"github.com/kalanara/cmc-backend/pkg/response"
)

var unsafeBannerFilenameRe = regexp.MustCompile(`[^a-zA-Z0-9._-]+`)

// BannerHandler handles HTTP requests for Master Banner & Hero Carousel management.
type BannerHandler struct {
	usecase domain.BannerUsecase
}

// NewBannerHandler creates a new BannerHandler instance.
func NewBannerHandler(uc domain.BannerUsecase) *BannerHandler {
	return &BannerHandler{usecase: uc}
}

// GetBanner returns the current Hero Banner & Carousel configuration (Public).
func (h *BannerHandler) GetBanner(c *gin.Context) {
	cfg, err := h.usecase.GetConfig(c.Request.Context())
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}
	response.JSON(c, http.StatusOK, "Berhasil memuat konfigurasi Master Banner", cfg)
}

// UpdateBanner updates the Hero Banner & Carousel configuration (Super Admin / Admin).
func (h *BannerHandler) UpdateBanner(c *gin.Context) {
	var payload domain.HeroBannerConfig
	if err := c.ShouldBindJSON(&payload); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_PAYLOAD", "Format data Master Banner tidak valid", err.Error())
		return
	}

	updatedBy := extractActorUUID(c)
	saved, err := h.usecase.SaveConfig(c.Request.Context(), &payload, updatedBy)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}
	response.JSON(c, http.StatusOK, "Perubahan Master Banner Hero berhasil disimpan", saved)
}

// ResetBanner resets the Hero Banner configuration back to built-in defaults (Super Admin / Admin).
func (h *BannerHandler) ResetBanner(c *gin.Context) {
	updatedBy := extractActorUUID(c)
	restored, err := h.usecase.ResetConfig(c.Request.Context(), updatedBy)
	if err != nil {
		response.HandleDomainError(c, err)
		return
	}
	response.JSON(c, http.StatusOK, "Konfigurasi Master Banner dikembalikan ke pengaturan bawaan", restored)
}

// UploadBannerImage uploads a hero banner image file to ./uploads/hero-banners and returns its public URL.
func (h *BannerHandler) UploadBannerImage(c *gin.Context) {
	fileHeader, err := c.FormFile("file")
	if err != nil {
		response.Error(c, http.StatusBadRequest, "MISSING_FILE", "File gambar banner wajib diunggah", err.Error())
		return
	}

	const maxBannerSize = 5 * 1024 * 1024 // 5 MB
	if fileHeader.Size > maxBannerSize {
		response.Error(c, http.StatusBadRequest, "FILE_TOO_LARGE", "Ukuran gambar banner maksimal 5 MB", nil)
		return
	}

	ext := strings.ToLower(filepath.Ext(fileHeader.Filename))
	allowedExts := map[string]bool{
		".png":  true,
		".jpg":  true,
		".jpeg": true,
		".webp": true,
	}
	if !allowedExts[ext] {
		response.Error(c, http.StatusBadRequest, "INVALID_FILE_TYPE", "Format gambar harus berupa PNG, JPG, JPEG, atau WEBP", nil)
		return
	}

	safeName := unsafeBannerFilenameRe.ReplaceAllString(filepath.Base(fileHeader.Filename), "_")
	if len(safeName) > 80 {
		safeName = safeName[len(safeName)-80:]
	}

	fileID := uuid.New().String()[:8]
	storedName := fmt.Sprintf("%s_%s", fileID, safeName)
	relDir := filepath.Join("uploads", "hero-banners")
	if mkErr := os.MkdirAll(relDir, 0o755); mkErr != nil {
		response.Error(c, http.StatusInternalServerError, "STORAGE_ERROR", "Gagal menyiapkan direktori penyimpanan banner", mkErr.Error())
		return
	}

	fullPath := filepath.Join(relDir, storedName)
	if saveErr := c.SaveUploadedFile(fileHeader, fullPath); saveErr != nil {
		response.Error(c, http.StatusInternalServerError, "UPLOAD_FAILED", "Gagal menyimpan gambar banner", saveErr.Error())
		return
	}

	fileURL := fmt.Sprintf("/uploads/hero-banners/%s", storedName)
	mimeType := fileHeader.Header.Get("Content-Type")
	if mimeType == "" {
		mimeType = "image/" + strings.TrimPrefix(ext, ".")
	}

	response.JSON(c, http.StatusCreated, "Gambar banner berhasil diunggah", gin.H{
		"url":      fileURL,
		"fileName": fileHeader.Filename,
		"fileSize": fileHeader.Size,
		"mimeType": mimeType,
	})
}

func extractActorUUID(c *gin.Context) *uuid.UUID {
	val, exists := c.Get(middleware.ContextKeyUserID)
	if !exists || val == nil {
		return nil
	}
	switch v := val.(type) {
	case uuid.UUID:
		return &v
	case string:
		if parsed, err := uuid.Parse(strings.TrimSpace(v)); err == nil {
			return &parsed
		}
	}
	return nil
}
