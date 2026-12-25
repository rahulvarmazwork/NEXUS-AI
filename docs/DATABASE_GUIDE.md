# Database Guide

NEXUS AI keeps database operations 100% free of cloud SQL billing by using built-in Node.js SQLite (`node:sqlite`) as the default primary store and providing an optional local PostgreSQL schema (`database/schemas/schema.sql`) via Docker Compose.

## 1. Primary Store — Local SQLite (`database/migrations/001_sqlite_auth_init.ts`)

- Configured via `AUTH_DB_PATH` (default `./data/nexus_auth.db`, ignored by Git).
- Executed automatically on server startup by `getDb()` (`backend/src/config/database.ts`) with `WAL` mode, `foreign_keys = ON`, and `busy_timeout = 5000`.
- **Tables:**
  - `users`: User accounts, `scrypt` hashes, roles, verification flags, lockout counters, MFA secrets & hashed backup codes.
  - `oauth_accounts`: Linked Google OAuth accounts (`provider`, `provider_user_id`, `provider_email`).
  - `sessions`: Active and revoked device sessions (`token_hash`, `device_label`, `ip_address`, `expires_at`, `is_suspicious`).
  - `mfa_challenges`, `email_verification_tokens`, `password_reset_tokens`: Single-use cryptographic token hashes with expiry timestamps.
  - `login_history`: Sign-in attempts, reasons, and anomaly flags.
  - `account_deletion_requests`: User-initiated deletion workflow approved or cancelled by admins.
  - `auth_audit_logs`: Immutable security and RBAC audit ledger.
  - `user_workspaces`: Private JSON workspace columns per `user_id` (`saved_project_ids_json`, `saved_tender_ids_json`, `stock_watchlists_json`, `tender_alerts_json`, etc.).
  - `user_documents`: Uploaded tender document metadata, `sha256_hash`, and heuristic scan status (`clean` / `flagged`).

## 2. Optional Local PostgreSQL (`database/schemas/schema.sql` & `docker-compose.yml`)

- Defines relational PostgreSQL tables for full domain ingestion (`sources`, `documents`, `projects`, `tenders`, `companies`, `relationships`, `forecasts`, `watchlists`, `alerts`, `users` with `TEXT` IDs matching auth `user_id` foreign keys).
- Mounted cleanly in `docker-compose.yml` (`./database/schemas/schema.sql:/docker-entrypoint-initdb.d/01_schema.sql:ro`) for local `postgres:16-alpine` testing at ₹0 cloud cost.
