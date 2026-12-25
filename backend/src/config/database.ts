import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { runSqliteAuthMigrations } from '../../../database/migrations/001_sqlite_auth_init.ts';
import { SERVER_CONFIG } from './environment.ts';

let dbInstance: DatabaseSync | null = null;

export function getUploadBaseDir(): string {
  const base = path.resolve(SERVER_CONFIG.uploadStorageDir);
  fs.mkdirSync(base, { recursive: true });
  fs.mkdirSync(path.join(base, 'avatars'), { recursive: true });
  fs.mkdirSync(path.join(base, 'documents'), { recursive: true });
  return base;
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  const resolvedPath = path.resolve(SERVER_CONFIG.authDbPath);
  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });

  const db = new DatabaseSync(resolvedPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');

  runSqliteAuthMigrations(db);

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
