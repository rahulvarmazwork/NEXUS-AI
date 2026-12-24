-- NEXUS AI — Portable Zero-Cost PostgreSQL Schema
-- Works with: Local PostgreSQL 15/16+ (Docker or native) OR Supabase Free (PostgreSQL)
-- No Google Cloud SQL, Firebase, or paid extensions required.

-- Optional: enable full-text search helpers (built-in to PostgreSQL)
-- Optional: uncomment below only after installing pgvector locally or on Supabase Free:
-- CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================================================
-- 1. Users, Roles, OAuth, Sessions, MFA & Security Audit (Zero-Cost Ready)
-- ============================================================================
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  password_hash TEXT,
  full_name TEXT NOT NULL DEFAULT 'Workspace User',
  phone TEXT NOT NULL DEFAULT '',
  photo_url TEXT NOT NULL DEFAULT '',
  company_name TEXT NOT NULL DEFAULT '',
  business_category TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'individual_user' CHECK (
    role IN ('visitor', 'individual_user', 'business_supplier', 'analyst', 'reviewer', 'administrator')
  ),
  mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  mfa_secret TEXT NOT NULL DEFAULT '',
  mfa_backup_codes_hash JSONB NOT NULL DEFAULT '[]'::jsonb,
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  deletion_requested_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);

CREATE TABLE IF NOT EXISTS oauth_accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  provider_user_id TEXT NOT NULL,
  provider_email TEXT NOT NULL,
  connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider, provider_user_id)
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  user_agent TEXT NOT NULL DEFAULT '',
  ip_address TEXT NOT NULL DEFAULT '',
  device_label TEXT NOT NULL DEFAULT 'Unknown device',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  is_suspicious BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS email_verification_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mfa_challenges (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS login_history (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users (id) ON DELETE SET NULL,
  email_attempted TEXT NOT NULL,
  event_type TEXT NOT NULL,
  success BOOLEAN NOT NULL,
  ip_address TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  suspicious BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_documents (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  original_name TEXT NOT NULL,
  stored_name TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  sha256_hash TEXT NOT NULL,
  scan_status TEXT NOT NULL CHECK (scan_status IN ('clean', 'flagged', 'quarantined')),
  scan_detail TEXT NOT NULL DEFAULT '',
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS account_deletion_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  reason TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'cancelled')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS auth_audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT,
  target_user_id TEXT,
  action TEXT NOT NULL,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. Per-User Private Workspace State
-- ============================================================================
CREATE TABLE IF NOT EXISTS user_workspaces (
  user_id TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  saved_project_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  saved_tender_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  followed_company_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  saved_material_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  stock_watchlists JSONB NOT NULL DEFAULT '[]'::jsonb,
  tender_alerts JSONB NOT NULL DEFAULT '[]'::jsonb,
  saved_reports JSONB NOT NULL DEFAULT '[]'::jsonb,
  saved_research JSONB NOT NULL DEFAULT '[]'::jsonb,
  notification_prefs JSONB NOT NULL DEFAULT '{"emailAlerts":true,"tenderDeadlines":true,"securityAlerts":true,"marketDigest":false}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. Trader Portfolio Holdings & Trade Journal (migrated from schema.ts)
-- ============================================================================
CREATE TABLE IF NOT EXISTS portfolio_holdings (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  symbol TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0),
  avg_price DOUBLE PRECISION NOT NULL CHECK (avg_price >= 0),
  sector TEXT NOT NULL DEFAULT 'Equity',
  added_at TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_portfolio_holdings_user ON portfolio_holdings (user_id, symbol);

CREATE TABLE IF NOT EXISTS trade_journal_entries (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  trade_date TEXT NOT NULL,
  symbol TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('Long', 'Short')),
  entry_price DOUBLE PRECISION NOT NULL,
  exit_price DOUBLE PRECISION NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0),
  charges DOUBLE PRECISION NOT NULL DEFAULT 0,
  strategy TEXT NOT NULL DEFAULT '',
  mistakes TEXT NOT NULL DEFAULT 'None',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_trade_journal_user_date ON trade_journal_entries (user_id, trade_date DESC);

-- ============================================================================
-- 4. Append-Only Audit Trail (migrated from schema.ts)
-- ============================================================================
CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  actor TEXT NOT NULL,
  role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  timestamp_label TEXT NOT NULL,
  metadata TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_created ON audit_logs (user_id, created_at DESC);

-- ============================================================================
-- 5. Core Government Intelligence & Procurement Tables (public sources only)
-- ============================================================================
CREATE TABLE IF NOT EXISTS data_sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  official_url TEXT NOT NULL,
  jurisdiction TEXT NOT NULL,
  access_method TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'Unverified',
  last_checked_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  external_id TEXT NOT NULL UNIQUE,
  source_id TEXT REFERENCES data_sources (id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  state TEXT NOT NULL,
  sector TEXT NOT NULL,
  authority TEXT NOT NULL,
  stage TEXT NOT NULL,
  estimated_cost_cr DOUBLE PRECISION,
  source_url TEXT,
  published_at TEXT,
  verification_status TEXT NOT NULL DEFAULT 'Unverified',
  search_vector tsvector GENERATED ALWAYS AS (
    to_tsvector('english', coalesce(name, '') || ' ' || coalesce(state, '') || ' ' || coalesce(sector, '') || ' ' || coalesce(authority, ''))
  ) STORED,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_search ON projects USING GIN (search_vector);

CREATE TABLE IF NOT EXISTS tenders (
  id TEXT PRIMARY KEY,
  external_id TEXT NOT NULL UNIQUE,
  project_id TEXT REFERENCES projects (id) ON DELETE SET NULL,
  source_id TEXT REFERENCES data_sources (id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  authority TEXT NOT NULL,
  state TEXT NOT NULL,
  category TEXT NOT NULL,
  status TEXT NOT NULL,
  estimated_value_cr DOUBLE PRECISION,
  emd_inr DOUBLE PRECISION,
  closing_at TEXT,
  official_url TEXT NOT NULL,
  source_document_title TEXT,
  verification_status TEXT NOT NULL DEFAULT 'Unverified',
  search_vector tsvector GENERATED ALWAYS AS (
    to_tsvector('english', coalesce(title, '') || ' ' || coalesce(authority, '') || ' ' || coalesce(state, '') || ' ' || coalesce(category, ''))
  ) STORED,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tenders_search ON tenders USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_tenders_closing ON tenders (closing_at);

-- ============================================================================
-- 6. Locally Imported Historical Market OHLCV (User CSV / Free Datasets Only)
-- ============================================================================
CREATE TABLE IF NOT EXISTS market_ohlcv_imports (
  id SERIAL PRIMARY KEY,
  symbol TEXT NOT NULL,
  exchange TEXT NOT NULL DEFAULT 'NSE',
  timeframe TEXT NOT NULL DEFAULT '1D',
  bar_timestamp TEXT NOT NULL,
  open DOUBLE PRECISION NOT NULL,
  high DOUBLE PRECISION NOT NULL,
  low DOUBLE PRECISION NOT NULL,
  close DOUBLE PRECISION NOT NULL,
  volume BIGINT NOT NULL DEFAULT 0,
  data_source TEXT NOT NULL DEFAULT 'User CSV Import',
  verification_status TEXT NOT NULL DEFAULT 'Historical',
  imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (symbol, timeframe, bar_timestamp)
);

CREATE INDEX IF NOT EXISTS idx_market_ohlcv_symbol_ts ON market_ohlcv_imports (symbol, timeframe, bar_timestamp);

-- ============================================================================
-- 7. Document Chunks for Local RAG / Search (optional pgvector column below)
-- ============================================================================
CREATE TABLE IF NOT EXISTS document_chunks (
  id SERIAL PRIMARY KEY,
  file_name TEXT NOT NULL,
  page_label TEXT,
  clause_ref TEXT,
  content TEXT NOT NULL,
  -- embedding vector(768), -- Uncomment only after enabling pgvector extension
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_document_chunks_file ON document_chunks (file_name);
