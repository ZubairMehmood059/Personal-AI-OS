-- V5: auth security hardening (refresh token families + DB-backed throttling)

ALTER TABLE refresh_tokens
    ADD COLUMN IF NOT EXISTS family_id UUID;

-- Backfill existing tokens: each legacy token becomes its own family.
UPDATE refresh_tokens SET family_id = id WHERE family_id IS NULL;

ALTER TABLE refresh_tokens
    ALTER COLUMN family_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_family_id ON refresh_tokens(family_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expires_at ON refresh_tokens(expires_at);

-- Generic fixed-window throttle counters (DB-backed, multi-instance safe).
CREATE TABLE IF NOT EXISTS auth_throttle_counters (
    id UUID PRIMARY KEY,
    bucket_name VARCHAR(80) NOT NULL,
    key_hash VARCHAR(128) NOT NULL,
    window_start TIMESTAMPTZ NOT NULL,
    window_seconds INTEGER NOT NULL,
    count INTEGER NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_auth_throttle_bucket_key_window UNIQUE (bucket_name, key_hash, window_start)
);

CREATE INDEX IF NOT EXISTS idx_auth_throttle_expires_at ON auth_throttle_counters(expires_at);
CREATE INDEX IF NOT EXISTS idx_auth_throttle_lookup ON auth_throttle_counters(bucket_name, key_hash, window_start);

-- Tracks failed login attempts for temporary lockout (no permanent lockout).
CREATE TABLE IF NOT EXISTS auth_login_guards (
    id UUID PRIMARY KEY,
    subject_hash VARCHAR(128) NOT NULL UNIQUE,
    failed_count INTEGER NOT NULL DEFAULT 0,
    window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    locked_until TIMESTAMPTZ NULL,
    last_failed_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_login_guards_locked_until ON auth_login_guards(locked_until);
