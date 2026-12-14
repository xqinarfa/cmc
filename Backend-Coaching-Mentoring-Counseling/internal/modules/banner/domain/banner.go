package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
)

// HeroBannerSlide represents a single image slide in the landing page hero carousel.
type HeroBannerSlide struct {
	ID        string `json:"id"`
	ImageURL  string `json:"imageUrl"`
	Caption   string `json:"caption,omitempty"`
	IsActive  *bool  `json:"isActive,omitempty"`
	PositionX *int   `json:"positionX,omitempty"`
	PositionY *int   `json:"positionY,omitempty"`
	ObjectFit string `json:"objectFit,omitempty"`
}

// HeroBannerConfig represents the full dynamic configuration for the landing page hero section.
type HeroBannerConfig struct {
	Tagline             string            `json:"tagline"`
	HeadlineLine1       string            `json:"headlineLine1"`
	HeadlineLine2       string            `json:"headlineLine2"`
	HeadlineLine3       string            `json:"headlineLine3"`
	Subtitle            string            `json:"subtitle"`
	CardTitle           string            `json:"cardTitle"`
	CardSubtitle        string            `json:"cardSubtitle"`
	AutoPlayIntervalSec int               `json:"autoPlayIntervalSec"`
	ImageWidthPercent   int               `json:"imageWidthPercent"`
	Slides              []HeroBannerSlide `json:"slides"`
	UpdatedAt           time.Time         `json:"updatedAt"`
}

// DefaultHeroBannerConfig returns the built-in default configuration for the CMC Kemenhub Hero section.
func DefaultHeroBannerConfig() *HeroBannerConfig {
	active := true
	posX := 50
	posY := 50
	return &HeroBannerConfig{
		Tagline:             "BERSAMA MEMBANGUN SDM UNGGUL",
		HeadlineLine1:       "Kembangkan",
		HeadlineLine2:       "Kompetensi.",
		HeadlineLine3:       "Bertumbuh Bersama.",
		Subtitle:            "Platform Coaching, Mentoring, dan Counselling Kementerian Perhubungan untuk mendukung pengembangan kompetensi pegawai secara terstruktur, terukur, dan terintegrasi.",
		CardTitle:           "Pengembangan hari ini",
		CardSubtitle:        "untuk pelayanan yang lebih baik di masa depan.",
		AutoPlayIntervalSec: 5,
		ImageWidthPercent:   72,
		Slides: []HeroBannerSlide{
			{
				ID:        "slide-default-1",
				ImageURL:  "/assets/c783e2aa43c95e178e53ef2f8101387bf06e746e.png",
				Caption:   "Banner Utama CMC Kemenhub",
				IsActive:  &active,
				PositionX: &posX,
				PositionY: &posY,
				ObjectFit: "cover",
			},
		},
		UpdatedAt: time.Now().UTC(),
	}
}

// BannerRepository defines persistence operations for the Hero Banner configuration.
type BannerRepository interface {
	EnsureSchema(ctx context.Context) error
	Get(ctx context.Context) (*HeroBannerConfig, error)
	Upsert(ctx context.Context, cfg *HeroBannerConfig, updatedBy *uuid.UUID) error
	Delete(ctx context.Context) error
}

// BannerUsecase defines business logic for managing the Hero Banner configuration.
type BannerUsecase interface {
	GetConfig(ctx context.Context) (*HeroBannerConfig, error)
	SaveConfig(ctx context.Context, cfg *HeroBannerConfig, updatedBy *uuid.UUID) (*HeroBannerConfig, error)
	ResetConfig(ctx context.Context, updatedBy *uuid.UUID) (*HeroBannerConfig, error)
}
