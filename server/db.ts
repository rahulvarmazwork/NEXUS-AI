import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type AppRole =
  | 'visitor'
  | 'individual_user'
  | 'business_supplier'
  | 'analyst'
  | 'reviewer'
  | 'administrator';

const DEFAULT_DB_PATH = process.env['AUTH_DB_PATH'] || './data/nexus_auth.db';

let dbInstance: DatabaseSync | null = null;

export function getUploadBaseDir(): string {
  const base = path.resolve(process.env['UPLOAD_STORAGE_DIR'] || './local_uploads');
  fs.mkdirSync(base, { recursive: true });
  fs.mkdirSync(path.join(base, 'avatars'), { recursive: true });
  fs.mkdirSync(path.join(base, 'documents'), { recursive: true });
  return base;
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  const resolvedPath = path.resolve(DEFAULT_DB_PATH);
  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });

  const db = new DatabaseSync(resolvedPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      email_verified INTEGER NOT NULL DEFAULT 0,
      password_hash TEXT,
      full_name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      photo_url TEXT DEFAULT '',
      company_name TEXT DEFAULT '',
      business_category TEXT DEFAULT '',
      role TEXT NOT NULL DEFAULT 'individual_user' CHECK (
        role IN ('visitor', 'individual_user', 'business_supplier', 'analyst', 'reviewer', 'administrator')
      ),
      mfa_enabled INTEGER NOT NULL DEFAULT 0,
      mfa_secret TEXT DEFAULT '',
      mfa_backup_codes_hash TEXT DEFAULT '[]',
      failed_login_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT,
      deletion_requested_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_login_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
    CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);

    CREATE TABLE IF NOT EXISTS oauth_accounts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      provider_user_id TEXT NOT NULL,
      provider_email TEXT NOT NULL,
      connected_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      UNIQUE (provider, provider_user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_oauth_user ON oauth_accounts (user_id);

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      user_agent TEXT DEFAULT '',
      ip_address TEXT DEFAULT '',
      device_label TEXT DEFAULT 'Unknown device',
      created_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      is_suspicious INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions (token_hash);

    CREATE TABLE IF NOT EXISTS email_verification_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS mfa_challenges (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS login_history (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      email_attempted TEXT NOT NULL,
      event_type TEXT NOT NULL,
      success INTEGER NOT NULL,
      ip_address TEXT DEFAULT '',
      user_agent TEXT DEFAULT '',
      reason TEXT DEFAULT '',
      suspicious INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_login_history_user ON login_history (user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS user_workspaces (
      user_id TEXT PRIMARY KEY,
      saved_project_ids_json TEXT NOT NULL DEFAULT '[]',
      saved_tender_ids_json TEXT NOT NULL DEFAULT '[]',
      followed_company_ids_json TEXT NOT NULL DEFAULT '[]',
      saved_material_ids_json TEXT NOT NULL DEFAULT '[]',
      stock_watchlists_json TEXT NOT NULL DEFAULT '[]',
      tender_alerts_json TEXT NOT NULL DEFAULT '[]',
      saved_reports_json TEXT NOT NULL DEFAULT '[]',
      saved_research_json TEXT NOT NULL DEFAULT '[]',
      notification_prefs_json TEXT NOT NULL DEFAULT '{"emailAlerts":true,"tenderDeadlines":true,"securityAlerts":true,"marketDigest":false}',
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_documents (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL UNIQUE,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      sha256_hash TEXT NOT NULL,
      scan_status TEXT NOT NULL CHECK (scan_status IN ('clean', 'flagged', 'quarantined')),
      scan_detail TEXT DEFAULT '',
      uploaded_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_user_docs_user ON user_documents (user_id, uploaded_at DESC);

    CREATE TABLE IF NOT EXISTS account_deletion_requests (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      reason TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'cancelled')),
      requested_at TEXT NOT NULL,
      processed_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS auth_audit_logs (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT,
      target_user_id TEXT,
      action TEXT NOT NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      ip_address TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_auth_audit_created ON auth_audit_logs (created_at DESC);
  `);

  dbInstance = db;
  return db;
}

export function ensureWorkspaceRow(userId: string): void {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT OR IGNORE INTO user_workspaces (user_id, updated_at) VALUES (?, ?)`
  ).run(userId, now);
}

export function writeAuthAudit(params: {
  actorUserId: string | null;
  targetUserId?: string | null;
  action: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}): void {
  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO auth_audit_logs (id, actor_user_id, target_user_id, action, metadata_json, ip_address, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      `aud_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
      params.actorUserId,
      params.targetUserId ?? null,
      params.action,
      JSON.stringify(params.metadata ?? {}),
      params.ipAddress ?? '',
      new Date().toISOString()
    );
  } catch {
    // Non-fatal audit write failure
  }
}

export function countAdministrators(): number {
  const db = getDb();
  const row = db
    .prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'administrator'`)
    .get() as { cnt?: number } | undefined;
  return Number(row?.cnt ?? 0);
}
