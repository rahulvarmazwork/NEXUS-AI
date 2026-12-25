import type { Request, Response } from 'express';
import { ALL_ROLES, type AppRole, type AuthUser } from '../../../shared/types/auth.ts';
import { AUTH_CONSTANTS } from '../config/environment.ts';
import { getAppUrl } from '../config/cors.ts';
import { getDb } from '../config/database.ts';
import {
  generateId,
  generateOpaqueToken,
  parseDeviceLabel,
  sha256Hex,
} from './securityService.ts';

export function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export function getCookieOptions(req: Request, maxAgeMs?: number, cookiePath = '/') {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    getAppUrl(req).startsWith('https://');
  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: (isHttps ? 'none' : 'lax') as 'none' | 'lax',
    path: cookiePath,
    ...(maxAgeMs !== undefined ? { maxAge: maxAgeMs } : {}),
  };
}

export function sanitizeUser(row: Record<string, any>): AuthUser {
  return {
    id: String(row.id),
    email: String(row.email),
    emailVerified: Boolean(row.email_verified),
    hasPassword: Boolean(row.password_hash),
    fullName: String(row.full_name || ''),
    phone: String(row.phone || ''),
    photoUrl: String(row.photo_url || ''),
    companyName: String(row.company_name || ''),
    businessCategory: String(row.business_category || ''),
    role: (ALL_ROLES.includes(row.role) ? row.role : 'individual_user') as AppRole,
    mfaEnabled: Boolean(row.mfa_enabled),
    deletionRequestedAt: row.deletion_requested_at ? String(row.deletion_requested_at) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    lastLoginAt: row.last_login_at ? String(row.last_login_at) : null,
  };
}

export function recordLoginEvent(params: {
  userId: string | null;
  emailAttempted: string;
  eventType: string;
  success: boolean;
  ip: string;
  userAgent: string;
  reason?: string;
  suspicious?: boolean;
}) {
  const db = getDb();
  db.prepare(
    `INSERT INTO login_history (id, user_id, email_attempted, event_type, success, ip_address, user_agent, reason, suspicious, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    generateId('lhist'),
    params.userId,
    params.emailAttempted.slice(0, 200),
    params.eventType,
    params.success ? 1 : 0,
    params.ip.slice(0, 100),
    params.userAgent.slice(0, 300),
    (params.reason || '').slice(0, 240),
    params.suspicious ? 1 : 0,
    new Date().toISOString()
  );
}

export function detectSuspiciousLogin(
  userId: string,
  ip: string,
  userAgent: string
): { suspicious: boolean; reason: string } {
  const db = getDb();
  const prev = db
    .prepare(
      `SELECT ip_address, user_agent FROM login_history
       WHERE user_id = ? AND success = 1
       ORDER BY created_at DESC LIMIT 5`
    )
    .all(userId) as Array<{ ip_address: string; user_agent: string }>;

  if (prev.length === 0) return { suspicious: false, reason: '' };

  const knownIp = prev.some((p) => p.ip_address === ip);
  const knownUa = prev.some((p) => p.user_agent === userAgent);

  const recentFailsRow = db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM login_history
       WHERE user_id = ? AND success = 0 AND created_at > ?`
    )
    .get(userId, new Date(Date.now() - 30 * 60 * 1000).toISOString()) as { cnt?: number } | undefined;
  const recentFails = Number(recentFailsRow?.cnt ?? 0);

  if (recentFails >= 2) {
    return { suspicious: true, reason: `Multiple failed sign-in attempts (${recentFails}) before this login.` };
  }
  if (!knownIp && !knownUa) {
    return { suspicious: true, reason: 'New device and new IP address detected.' };
  }
  if (!knownIp) {
    return { suspicious: true, reason: 'Sign-in from an unfamiliar IP address.' };
  }
  return { suspicious: false, reason: '' };
}

export function createSessionForUser(req: Request, res: Response, userId: string, suspicious: boolean): string {
  const db = getDb();
  const rawToken = generateOpaqueToken(32);
  const tokenHash = sha256Hex(rawToken);
  const sessionId = generateId('sess');
  const now = new Date();
  const expires = new Date(now.getTime() + AUTH_CONSTANTS.sessionTtlMs);
  const ua = String(req.headers['user-agent'] || '');
  const ip = getClientIp(req);

  db.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, user_agent, ip_address, device_label, created_at, last_seen_at, expires_at, is_suspicious)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    sessionId,
    userId,
    tokenHash,
    ua.slice(0, 300),
    ip.slice(0, 100),
    parseDeviceLabel(ua),
    now.toISOString(),
    now.toISOString(),
    expires.toISOString(),
    suspicious ? 1 : 0
  );

  db.prepare(`UPDATE users SET last_login_at = ?, failed_login_attempts = 0, locked_until = NULL WHERE id = ?`).run(
    now.toISOString(),
    userId
  );

  res.cookie(AUTH_CONSTANTS.sessionCookieName, rawToken, getCookieOptions(req, AUTH_CONSTANTS.sessionTtlMs, '/'));
  return sessionId;
}

export function resolveSessionFromReq(req: Request): { user: AuthUser; sessionId: string } | null {
  const rawToken = req.cookies?.[AUTH_CONSTANTS.sessionCookieName] as string | undefined;
  if (!rawToken || rawToken.length < 20) return null;

  const db = getDb();
  const tokenHash = sha256Hex(rawToken);
  const row = db
    .prepare(
      `SELECT s.id AS session_id, s.expires_at, s.revoked_at, u.*
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as Record<string, any> | undefined;

  if (!row || row.revoked_at) return null;
  if (new Date(String(row.expires_at)).getTime() <= Date.now()) {
    db.prepare(`UPDATE sessions SET revoked_at = ? WHERE id = ?`).run(new Date().toISOString(), row.session_id);
    return null;
  }

  db.prepare(`UPDATE sessions SET last_seen_at = ? WHERE id = ?`).run(new Date().toISOString(), row.session_id);
  return { user: sanitizeUser(row), sessionId: String(row.session_id) };
}

export function issueVerificationToken(userId: string): string {
  const db = getDb();
  const rawToken = generateOpaqueToken(32);
  const now = new Date();
  db.prepare(`UPDATE email_verification_tokens SET used_at = ? WHERE user_id = ? AND used_at IS NULL`).run(
    now.toISOString(),
    userId
  );
  db.prepare(
    `INSERT INTO email_verification_tokens (id, user_id, token_hash, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(
    generateId('evt'),
    userId,
    sha256Hex(rawToken),
    new Date(now.getTime() + AUTH_CONSTANTS.verifyTokenTtlMs).toISOString(),
    now.toISOString()
  );
  return rawToken;
}

export function safeJsonParse<T>(raw: string | undefined, fallback: T): T {
  try {
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
