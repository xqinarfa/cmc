package repository

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/kalanara/cmc-backend/internal/modules/banner/domain"
	"github.com/kalanara/cmc-backend/internal/platform/database"
)

const defaultBannerKey = "default"

type bannerRepository struct {
	db *database.DB
}

// NewBannerRepository creates a new PostgreSQL-backed Hero Banner repository.
func NewBannerRepository(db *database.DB) domain.BannerRepository {
	return &bannerRepository{db: db}
}

func (r *bannerRepository) EnsureSchema(ctx context.Context) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	const query = `
		CREATE TABLE IF NOT EXISTS hero_banner_configs (
			key VARCHAR(64) PRIMARY KEY,
			config JSONB NOT NULL,
			updated_by UUID NULL,
			updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		);
	`
	_, err := r.db.SqlDB.ExecContext(ctxTimeout, query)
	if err != nil {
		return fmt.Errorf("failed to ensure hero_banner_configs table: %w", err)
	}
	return nil
}

func (r *bannerRepository) Get(ctx context.Context) (*domain.HeroBannerConfig, error) {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	const query = `
		SELECT config, updated_at
		FROM hero_banner_configs
		WHERE key = $1
		LIMIT 1;
	`
	var raw []byte
	var updatedAt time.Time
	err := r.db.SqlDB.QueryRowContext(ctxTimeout, query, defaultBannerKey).Scan(&raw, &updatedAt)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, fmt.Errorf("failed to query hero banner config: %w", err)
	}

	var cfg domain.HeroBannerConfig
	if err := json.Unmarshal(raw, &cfg); err != nil {
		return nil, fmt.Errorf("failed to unmarshal hero banner config: %w", err)
	}
	if cfg.UpdatedAt.IsZero() {
		cfg.UpdatedAt = updatedAt
	}
	return &cfg, nil
}

func (r *bannerRepository) Upsert(ctx context.Context, cfg *domain.HeroBannerConfig, updatedBy *uuid.UUID) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	raw, err := json.Marshal(cfg)
	if err != nil {
		return fmt.Errorf("failed to marshal hero banner config: %w", err)
	}

	const query = `
		INSERT INTO hero_banner_configs (key, config, updated_by, updated_at)
		VALUES ($1, $2::jsonb, $3, $4)
		ON CONFLICT (key) DO UPDATE SET
			config = EXCLUDED.config,
			updated_by = EXCLUDED.updated_by,
			updated_at = EXCLUDED.updated_at;
	`
	_, err = r.db.SqlDB.ExecContext(ctxTimeout, query, defaultBannerKey, string(raw), updatedBy, cfg.UpdatedAt)
	if err != nil {
		return fmt.Errorf("failed to upsert hero banner config: %w", err)
	}
	return nil
}

func (r *bannerRepository) Delete(ctx context.Context) error {
	ctxTimeout, cancel := r.db.WithTimeout(ctx)
	defer cancel()

	const query = `DELETE FROM hero_banner_configs WHERE key = $1;`
	_, err := r.db.SqlDB.ExecContext(ctxTimeout, query, defaultBannerKey)
	if err != nil {
		return fmt.Errorf("failed to delete hero banner config: %w", err)
	}
	return nil
}
