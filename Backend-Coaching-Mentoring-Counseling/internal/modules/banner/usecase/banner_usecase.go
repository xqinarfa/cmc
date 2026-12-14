package usecase

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/kalanara/cmc-backend/internal/modules/banner/domain"
)

type bannerUsecase struct {
	repo domain.BannerRepository
}

// NewBannerUsecase creates a new Hero Banner usecase.
func NewBannerUsecase(repo domain.BannerRepository) domain.BannerUsecase {
	return &bannerUsecase{repo: repo}
}

func (u *bannerUsecase) GetConfig(ctx context.Context) (*domain.HeroBannerConfig, error) {
	cfg, err := u.repo.Get(ctx)
	if err != nil {
		return nil, err
	}
	if cfg == nil {
		return domain.DefaultHeroBannerConfig(), nil
	}
	return sanitizeConfig(cfg), nil
}

func (u *bannerUsecase) SaveConfig(ctx context.Context, cfg *domain.HeroBannerConfig, updatedBy *uuid.UUID) (*domain.HeroBannerConfig, error) {
	sanitized := sanitizeConfig(cfg)
	sanitized.UpdatedAt = time.Now().UTC()

	if err := u.repo.Upsert(ctx, sanitized, updatedBy); err != nil {
		return nil, err
	}
	return sanitized, nil
}

func (u *bannerUsecase) ResetConfig(ctx context.Context, updatedBy *uuid.UUID) (*domain.HeroBannerConfig, error) {
	def := domain.DefaultHeroBannerConfig()
	if err := u.repo.Upsert(ctx, def, updatedBy); err != nil {
		return nil, err
	}
	return def, nil
}

func sanitizeConfig(in *domain.HeroBannerConfig) *domain.HeroBannerConfig {
	def := domain.DefaultHeroBannerConfig()
	if in == nil {
		return def
	}

	out := &domain.HeroBannerConfig{
		Tagline:             strings.TrimSpace(in.Tagline),
		HeadlineLine1:       strings.TrimSpace(in.HeadlineLine1),
		HeadlineLine2:       strings.TrimSpace(in.HeadlineLine2),
		HeadlineLine3:       strings.TrimSpace(in.HeadlineLine3),
		Subtitle:            strings.TrimSpace(in.Subtitle),
		CardTitle:           strings.TrimSpace(in.CardTitle),
		CardSubtitle:        strings.TrimSpace(in.CardSubtitle),
		AutoPlayIntervalSec: in.AutoPlayIntervalSec,
		ImageWidthPercent:   in.ImageWidthPercent,
		UpdatedAt:           in.UpdatedAt,
	}

	if out.Tagline == "" {
		out.Tagline = def.Tagline
	}
	if out.HeadlineLine1 == "" && out.HeadlineLine2 == "" && out.HeadlineLine3 == "" {
		out.HeadlineLine1 = def.HeadlineLine1
		out.HeadlineLine2 = def.HeadlineLine2
		out.HeadlineLine3 = def.HeadlineLine3
	}
	if out.Subtitle == "" {
		out.Subtitle = def.Subtitle
	}
	if out.CardTitle == "" {
		out.CardTitle = def.CardTitle
	}
	if out.CardSubtitle == "" {
		out.CardSubtitle = def.CardSubtitle
	}
	if out.AutoPlayIntervalSec < 2 {
		out.AutoPlayIntervalSec = 5
	} else if out.AutoPlayIntervalSec > 60 {
		out.AutoPlayIntervalSec = 60
	}
	if out.ImageWidthPercent < 55 || out.ImageWidthPercent > 95 {
		out.ImageWidthPercent = def.ImageWidthPercent
	}

	slides := make([]domain.HeroBannerSlide, 0, len(in.Slides))
	for idx, s := range in.Slides {
		img := strings.TrimSpace(s.ImageURL)
		if img == "" {
			continue
		}
		id := strings.TrimSpace(s.ID)
		if id == "" {
			id = fmt.Sprintf("slide-%d-%s", idx+1, uuid.NewString()[:8])
		}
		isActive := true
		if s.IsActive != nil {
			isActive = *s.IsActive
		}
		posX := 50
		if s.PositionX != nil {
			posX = clampPercent(*s.PositionX)
		}
		posY := 50
		if s.PositionY != nil {
			posY = clampPercent(*s.PositionY)
		}
		objectFit := strings.ToLower(strings.TrimSpace(s.ObjectFit))
		if objectFit != "contain" {
			objectFit = "cover"
		}
		slides = append(slides, domain.HeroBannerSlide{
			ID:        id,
			ImageURL:  img,
			Caption:   strings.TrimSpace(s.Caption),
			IsActive:  &isActive,
			PositionX: &posX,
			PositionY: &posY,
			ObjectFit: objectFit,
		})
	}

	if len(slides) == 0 {
		slides = def.Slides
	}
	out.Slides = slides

	if out.UpdatedAt.IsZero() {
		out.UpdatedAt = time.Now().UTC()
	}
	return out
}

func clampPercent(v int) int {
	if v < 0 {
		return 0
	}
	if v > 100 {
		return 100
	}
	return v
}
