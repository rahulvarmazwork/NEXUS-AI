import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import QRCode from 'qrcode';
import { z } from 'zod';
import {
  countAdministrators,
  ensureWorkspaceRow,
  getDb,
  getUploadBaseDir,
  writeAuthAudit,
  type AppRole,
} from './db.ts';
import { isSmtpConfigured, sendTransactionalEmail } from './mailer.ts';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  getAppUrl,
  getGoogleRedirectUri,
  isAllowedRequestOrigin,
  isGoogleOAuthConfigured,
  renderOAuthCallbackHtml,
} from './oauthHelpers.ts';
import {
  buildOtpAuthUri,
  checkRateLimit,
  generateBackupCodes,
  generateBase32Secret,
  generateId,
  generateOpaqueToken,
  hashPassword,
  parseDeviceLabel,
  safeResolveInside,
  sha256Hex,
  timingSafeStringEqual,
  validateAndScanDocument,
  validateAvatarImage,
  validatePasswordStrength,
  verifyPassword,
  verifyTotpCode,
} from './security.ts';

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes
const MFA_CHALLENGE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes
const MAX_FAILED_ATTEMPTS = 5;

const ALL_ROLES: AppRole[] = [
  'visitor',
  'individual_user',
  'business_supplier',
  'analyst',
  'reviewer',
  'administrator',
];

export interface AuthUser {
  id: string;
  email: string;
  emailVerified: boolean;
  hasPassword: boolean;
  fullName: string;
  phone: string;
  photoUrl: string;
  companyName: string;
  businessCategory: string;
  role: AppRole;
  mfaEnabled: boolean;
  deletionRequestedAt: string | null;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface AuthedRequest extends Request {
  authUser?: AuthUser;
  authSessionId?: string;
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function getCookieOptions(req: Request, maxAgeMs?: number, cookiePath = '/') {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    getAppUrl().startsWith('https://');
  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: (isHttps ? 'none' : 'lax') as 'none' | 'lax',
    path: cookiePath,
    ...(maxAgeMs !== undefined ? { maxAge: maxAgeMs } : {}),
  };
}

function sanitizeUser(row: Record<string, any>): AuthUser {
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

function recordLoginEvent(params: {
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

function detectSuspiciousLogin(userId: string, ip: string, userAgent: string): { suspicious: boolean; reason: string } {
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

function createSessionForUser(req: Request, res: Response, userId: string, suspicious: boolean): string {
  const db = getDb();
  const rawToken = generateOpaqueToken(32);
  const tokenHash = sha256Hex(rawToken);
  const sessionId = generateId('sess');
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_MS);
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

  res.cookie(SESSION_COOKIE_NAME, rawToken, getCookieOptions(req, SESSION_TTL_MS, '/'));
  return sessionId;
}

function resolveSessionFromReq(req: Request): { user: AuthUser; sessionId: string } | null {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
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

  // Soft-touch last_seen_at
  db.prepare(`UPDATE sessions SET last_seen_at = ? WHERE id = ?`).run(new Date().toISOString(), row.session_id);
  return { user: sanitizeUser(row), sessionId: String(row.session_id) };
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const resolved = resolveSessionFromReq(req);
  if (!resolved) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }
  req.authUser = resolved.user;
  req.authSessionId = resolved.sessionId;
  next();
}

export function requireRole(...roles: AppRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.authUser.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}

function requireCsrfOrigin(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  const xrw = typeof req.headers['x-requested-with'] === 'string' ? req.headers['x-requested-with'] : undefined;
  const fwdHost = typeof req.headers['x-forwarded-host'] === 'string' ? req.headers['x-forwarded-host'] : undefined;
  if (!isAllowedRequestOrigin(req.headers.origin, req.headers.host, fwdHost, xrw)) {
    res.status(403).json({ error: 'Forbidden request origin (CSRF protection).' });
    return;
  }
  next();
}

function issueVerificationToken(userId: string): string {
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
  ).run(generateId('evt'), userId, sha256Hex(rawToken), new Date(now.getTime() + VERIFY_TOKEN_TTL_MS).toISOString(), now.toISOString());
  return rawToken;
}

function safeJsonParse<T>(raw: string | undefined, fallback: T): T {
  try {
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

// =============================================================================
// ZOD SCHEMAS
// =============================================================================
const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(200),
  password: z.string(),
  accountType: z.enum(['individual_user', 'business_supplier']).optional(),
  phone: z.string().trim().max(30).optional(),
  companyName: z.string().trim().max(150).optional(),
  businessCategory: z.string().trim().max(100).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Please enter your password.'),
});

const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  phone: z.string().trim().max(30).optional().default(''),
  companyName: z.string().trim().max(150).optional().default(''),
  businessCategory: z.string().trim().max(100).optional().default(''),
});

const workspaceUpdateSchema = z.object({
  savedProjectIds: z.array(z.string().max(100)).max(200).optional(),
  savedTenderIds: z.array(z.string().max(100)).max(200).optional(),
  followedCompanyIds: z.array(z.string().max(100)).max(200).optional(),
  savedMaterialIds: z.array(z.string().max(100)).max(200).optional(),
  stockWatchlists: z.array(z.object({
    symbol: z.string().trim().min(1).max(40),
    note: z.string().max(300).optional().default(''),
    addedAt: z.string().max(40),
  })).max(200).optional(),
  tenderAlerts: z.array(z.object({
    id: z.string().max(80),
    title: z.string().trim().min(1).max(160),
    keyword: z.string().max(100),
    channel: z.enum(['in_app', 'email_digest']),
    enabled: z.boolean(),
    createdAt: z.string().max(40),
  })).max(100).optional(),
  savedReports: z.array(z.object({
    id: z.string().max(80),
    title: z.string().trim().min(1).max(180),
    category: z.string().max(60),
    summary: z.string().max(1000),
    createdAt: z.string().max(40),
  })).max(100).optional(),
  savedResearch: z.array(z.object({
    id: z.string().max(80),
    symbol: z.string().trim().min(1).max(40),
    title: z.string().trim().min(1).max(160),
    notes: z.string().max(2000),
    createdAt: z.string().max(40),
  })).max(100).optional(),
  notificationPrefs: z.object({
    emailAlerts: z.boolean(),
    tenderDeadlines: z.boolean(),
    securityAlerts: z.boolean(),
    marketDigest: z.boolean(),
  }).optional(),
});

// =============================================================================
// ROUTE MOUNTING
// =============================================================================
export function mountAuthRoutes(app: express.Express) {
  // Public auth config (never leaks secrets)
  app.get('/api/auth/config', (req, res) => {
    const adminPasscodeSet = Boolean(process.env['ADMIN_BOOTSTRAP_PASSCODE']?.trim());
    res.json({
      googleConfigured: isGoogleOAuthConfigured(),
      smtpConfigured: isSmtpConfigured(),
      needsInitialAdmin: countAdministrators() === 0,
      adminPasscodeRequired: adminPasscodeSet,
      googleRedirectUri: getGoogleRedirectUri(req),
      zeroCostMode: true,
    });
  });

  // One-time initial administrator setup/claim (locks once an admin exists)
  app.post('/api/auth/bootstrap-admin', requireCsrfOrigin, async (req, res) => {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`bootstrap:${ip}`, 5, 15 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Too many attempts. Please wait before trying again.' });
      return;
    }

    const configuredPasscode = process.env['ADMIN_BOOTSTRAP_PASSCODE']?.trim() || '';
    if (countAdministrators() > 0) {
      res.status(403).json({ error: 'An administrator account has already been claimed. Bootstrap is locked.' });
      return;
    }

    const parsed = z.object({
      fullName: z.string().trim().min(2).max(120),
      email: z.string().trim().toLowerCase().email().max(200),
      password: z.string(),
      bootstrapPasscode: z.string().optional(),
    }).safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input.' });
      return;
    }

    if (configuredPasscode) {
      const provided = String(parsed.data.bootstrapPasscode || '');
      if (!timingSafeStringEqual(provided, configuredPasscode)) {
        res.status(403).json({ error: 'Invalid bootstrap passcode.' });
        return;
      }
    }

    const pwError = validatePasswordStrength(parsed.data.password);
    if (pwError) {
      res.status(400).json({ error: pwError });
      return;
    }

    const db = getDb();
    const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(parsed.data.email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const userId = generateId('usr');
    const pwHash = await hashPassword(parsed.data.password);

    db.prepare(
      `INSERT INTO users (id, email, email_verified, password_hash, full_name, role, created_at, updated_at)
       VALUES (?, ?, 1, ?, ?, 'administrator', ?, ?)`
    ).run(userId, parsed.data.email, pwHash, parsed.data.fullName, now, now);

    ensureWorkspaceRow(userId);
    createSessionForUser(req, res, userId, false);
    recordLoginEvent({
      userId,
      emailAttempted: parsed.data.email,
      eventType: 'admin_bootstrap',
      success: true,
      ip,
      userAgent: String(req.headers['user-agent'] || ''),
    });
    writeAuthAudit({
      actorUserId: userId,
      targetUserId: userId,
      action: 'INITIAL_ADMIN_CLAIMED',
      metadata: { email: parsed.data.email },
      ipAddress: ip,
    });

    const userRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userId) as Record<string, any>;
    res.status(201).json({ user: sanitizeUser(userRow) });
  });

  // Register (never allows self-promotion to admin/analyst/reviewer!)
  app.post('/api/auth/register', requireCsrfOrigin, async (req, res) => {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      res.status(429).json({ error: 'Too many registration attempts. Please try again later.' });
      return;
    }

    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
      return;
    }

    const pwErr = validatePasswordStrength(parsed.data.password);
    if (pwErr) {
      res.status(400).json({ error: pwErr });
      return;
    }

    const db = getDb();
    const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(parsed.data.email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email address already exists.' });
      return;
    }

    // Server strictly chooses allowed public signup role (never trusts admin/reviewer/analyst)
    const assignedRole: AppRole =
      parsed.data.accountType === 'business_supplier' ? 'business_supplier' : 'individual_user';

    const now = new Date().toISOString();
    const userId = generateId('usr');
    const pwHash = await hashPassword(parsed.data.password);

    db.prepare(
      `INSERT INTO users (id, email, email_verified, password_hash, full_name, phone, company_name, business_category, role, created_at, updated_at)
       VALUES (?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      userId,
      parsed.data.email,
      pwHash,
      parsed.data.fullName,
      parsed.data.phone || '',
      parsed.data.companyName || '',
      parsed.data.businessCategory || '',
      assignedRole,
      now,
      now
    );

    ensureWorkspaceRow(userId);
    const verifyToken = issueVerificationToken(userId);
    const verifyUrl = `${getAppUrl()}/#/verify-email?token=${encodeURIComponent(verifyToken)}`;

    const mailResult = await sendTransactionalEmail({
      to: parsed.data.email,
      subject: 'Verify your NEXUS AI account',
      text: `Hello ${parsed.data.fullName},\n\nVerify your NEXUS AI email address using this link (expires in 24 hours):\n${verifyUrl}\n`,
      html: `<p>Hello ${parsed.data.fullName},</p><p>Please verify your NEXUS AI email address:</p><p><a href="${verifyUrl}">Verify Email Address</a></p><p>This link expires in 24 hours.</p>`,
    });

    createSessionForUser(req, res, userId, false);
    recordLoginEvent({
      userId,
      emailAttempted: parsed.data.email,
      eventType: 'register',
      success: true,
      ip,
      userAgent: String(req.headers['user-agent'] || ''),
    });
    writeAuthAudit({
      actorUserId: userId,
      targetUserId: userId,
      action: 'USER_REGISTERED',
      metadata: { role: assignedRole },
      ipAddress: ip,
    });

    const userRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userId) as Record<string, any>;
    res.status(201).json({
      user: sanitizeUser(userRow),
      emailDelivery: mailResult,
      ...(mailResult.mode === 'local_preview' ? { previewVerificationToken: verifyToken } : {}),
    });
  });

  // Login (rate-limited, lockout-protected, suspicious detection, optional MFA step)
  app.post('/api/auth/login', requireCsrfOrigin, async (req, res) => {
    const ip = getClientIp(req);
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login credentials.' });
      return;
    }

    const email = parsed.data.email;
    const rlIp = checkRateLimit(`login:ip:${ip}`, 15, 15 * 60 * 1000);
    const rlEmail = checkRateLimit(`login:email:${email}`, 10, 15 * 60 * 1000);
    if (!rlIp.allowed || !rlEmail.allowed) {
      const retryAfter = Math.max(rlIp.retryAfterSec, rlEmail.retryAfterSec);
      res.setHeader('Retry-After', String(retryAfter));
      res.status(429).json({ error: `Too many login attempts. Please wait ${retryAfter} seconds.` });
      return;
    }

    const db = getDb();
    const ua = String(req.headers['user-agent'] || '');
    const row = db.prepare(`SELECT * FROM users WHERE email = ?`).get(email) as Record<string, any> | undefined;

    if (!row) {
      recordLoginEvent({
        userId: null,
        emailAttempted: email,
        eventType: 'login_password',
        success: false,
        ip,
        userAgent: ua,
        reason: 'Account not found',
      });
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (row.locked_until && new Date(String(row.locked_until)).getTime() > Date.now()) {
      const mins = Math.ceil((new Date(String(row.locked_until)).getTime() - Date.now()) / 60000);
      res.status(423).json({
        error: `Account temporarily locked due to repeated failed attempts. Try again in ${mins} minute(s).`,
      });
      return;
    }

    if (!row.password_hash) {
      res.status(401).json({
        error: 'This account uses Google Sign-In. Please click "Continue with Google" or reset your password.',
      });
      return;
    }

    const valid = await verifyPassword(parsed.data.password, String(row.password_hash));
    if (!valid) {
      const nextFails = Number(row.failed_login_attempts || 0) + 1;
      const lockedUntil =
        nextFails >= MAX_FAILED_ATTEMPTS ? new Date(Date.now() + LOCKOUT_DURATION_MS).toISOString() : null;
      db.prepare(`UPDATE users SET failed_login_attempts = ?, locked_until = ? WHERE id = ?`).run(
        nextFails,
        lockedUntil,
        row.id
      );
      recordLoginEvent({
        userId: String(row.id),
        emailAttempted: email,
        eventType: 'login_password',
        success: false,
        ip,
        userAgent: ua,
        reason: lockedUntil ? 'Locked after 5 failed attempts' : 'Wrong password',
        suspicious: nextFails >= 3,
      });
      res.status(401).json({
        error: lockedUntil
          ? 'Too many failed attempts. Your account has been locked for 15 minutes.'
          : 'Invalid email or password.',
      });
      return;
    }

    // If MFA is enabled, issue a short-lived challenge token instead of a session cookie
    if (row.mfa_enabled) {
      const rawChallenge = generateOpaqueToken(24);
      const now = new Date();
      db.prepare(
        `INSERT INTO mfa_challenges (id, user_id, token_hash, expires_at, created_at)
         VALUES (?, ?, ?, ?, ?)`
      ).run(
        generateId('mfac'),
        row.id,
        sha256Hex(rawChallenge),
        new Date(now.getTime() + MFA_CHALLENGE_TTL_MS).toISOString(),
        now.toISOString()
      );
      res.json({
        mfaRequired: true,
        challengeToken: rawChallenge,
        email: String(row.email),
      });
      return;
    }

    const risk = detectSuspiciousLogin(String(row.id), ip, ua);
    ensureWorkspaceRow(String(row.id));
    createSessionForUser(req, res, String(row.id), risk.suspicious);
    recordLoginEvent({
      userId: String(row.id),
      emailAttempted: email,
      eventType: 'login_password',
      success: true,
      ip,
      userAgent: ua,
      reason: risk.reason,
      suspicious: risk.suspicious,
    });

    const refreshed = db.prepare(`SELECT * FROM users WHERE id = ?`).get(row.id) as Record<string, any>;
    res.json({
      user: sanitizeUser(refreshed),
      suspiciousAlert: risk.suspicious ? risk.reason : null,
    });
  });

  // Complete MFA login challenge (accepts 6-digit TOTP or single-use backup code)
  app.post('/api/auth/login/mfa', requireCsrfOrigin, (req, res) => {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`mfa:${ip}`, 10, 10 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Too many verification attempts. Please wait before trying again.' });
      return;
    }

    const parsed = z.object({
      challengeToken: z.string().min(10),
      code: z.string().trim().min(6).max(20),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid 6-digit authenticator code or backup code.' });
      return;
    }

    const db = getDb();
    const challengeHash = sha256Hex(parsed.data.challengeToken);
    const ch = db
      .prepare(
        `SELECT c.id AS challenge_id, c.expires_at, c.used_at, u.*
         FROM mfa_challenges c
         JOIN users u ON u.id = c.user_id
         WHERE c.token_hash = ?`
      )
      .get(challengeHash) as Record<string, any> | undefined;

    if (!ch || ch.used_at || new Date(String(ch.expires_at)).getTime() <= Date.now()) {
      res.status(401).json({ error: 'MFA challenge expired or invalid. Please sign in again.' });
      return;
    }

    const rawCode = parsed.data.code.toUpperCase();
    let verified = verifyTotpCode(String(ch.mfa_secret || ''), rawCode);
    let usedBackup = false;

    if (!verified) {
      const hashes = safeJsonParse<string[]>(String(ch.mfa_backup_codes_hash || '[]'), []);
      const codeHash = sha256Hex(rawCode);
      const matchIdx = hashes.findIndex((h) => timingSafeStringEqual(h, codeHash));
      if (matchIdx !== -1) {
        verified = true;
        usedBackup = true;
        hashes.splice(matchIdx, 1);
        db.prepare(`UPDATE users SET mfa_backup_codes_hash = ? WHERE id = ?`).run(
          JSON.stringify(hashes),
          ch.id
        );
      }
    }

    if (!verified) {
      recordLoginEvent({
        userId: String(ch.id),
        emailAttempted: String(ch.email),
        eventType: 'login_mfa',
        success: false,
        ip,
        userAgent: String(req.headers['user-agent'] || ''),
        reason: 'Invalid MFA code',
        suspicious: true,
      });
      res.status(401).json({ error: 'Invalid verification code.' });
      return;
    }

    db.prepare(`UPDATE mfa_challenges SET used_at = ? WHERE id = ?`).run(new Date().toISOString(), ch.challenge_id);

    const ua = String(req.headers['user-agent'] || '');
    const risk = detectSuspiciousLogin(String(ch.id), ip, ua);
    createSessionForUser(req, res, String(ch.id), risk.suspicious);
    recordLoginEvent({
      userId: String(ch.id),
      emailAttempted: String(ch.email),
      eventType: usedBackup ? 'login_mfa_backup' : 'login_mfa_totp',
      success: true,
      ip,
      userAgent: ua,
      reason: usedBackup ? 'Used single-use backup code' : risk.reason,
      suspicious: risk.suspicious,
    });

    const refreshed = db.prepare(`SELECT * FROM users WHERE id = ?`).get(ch.id) as Record<string, any>;
    res.json({
      user: sanitizeUser(refreshed),
      usedBackupCode: usedBackup,
      suspiciousAlert: risk.suspicious ? risk.reason : null,
    });
  });

  // Google OAuth URL (popup opens provider URL directly)
  app.get('/api/auth/google/url', (req, res) => {
    const clientId = process.env['GOOGLE_CLIENT_ID']?.trim() || '';
    if (!clientId || !process.env['GOOGLE_CLIENT_SECRET']?.trim()) {
      res.status(503).json({
        error: 'Google sign-in is not connected yet. Please sign in with email and password, or add your Google sign-in keys in Settings > Secrets.',
      });
      return;
    }

    const mode = req.query['mode'] === 'link' ? 'link' : 'login';
    let linkUserId: string | undefined;
    if (mode === 'link') {
      const resolved = resolveSessionFromReq(req);
      if (!resolved) {
        res.status(401).json({ error: 'Sign in first to link a Google account.' });
        return;
      }
      linkUserId = resolved.user.id;
    }

    const reqOrigin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const { state, nonce } = createOAuthState(mode, linkUserId, reqOrigin);
    res.cookie(STATE_COOKIE_NAME, nonce, getCookieOptions(req, 10 * 60 * 1000, '/auth/callback'));

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: getGoogleRedirectUri(req),
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    });

    res.json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}` });
  });

  // Google OAuth callback (both with and without trailing slash)
  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

    res.clearCookie(STATE_COOKIE_NAME, getCookieOptions(req, undefined, '/auth/callback'));

    const entry = consumeOAuthState(state, stateNonce);
    if (error || !code || !entry) {
      res.status(400).type('html').send(renderOAuthCallbackHtml(false, error || 'Invalid or expired OAuth state', entry?.openerOrigin));
      return;
    }

    try {
      const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: process.env['GOOGLE_CLIENT_ID'] || '',
          client_secret: process.env['GOOGLE_CLIENT_SECRET'] || '',
          code,
          redirect_uri: getGoogleRedirectUri(req),
        }),
      });

      const tokenData = (await tokenResp.json()) as { access_token?: string; error?: string };
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error || 'Token exchange failed');
      }

      const infoResp = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const profile = (await infoResp.json()) as {
        sub?: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
        picture?: string;
      };

      if (!infoResp.ok || !profile.sub || !profile.email) {
        throw new Error('Could not retrieve verified Google profile.');
      }

      const db = getDb();
      const now = new Date().toISOString();
      const ip = getClientIp(req);
      const ua = String(req.headers['user-agent'] || '');

      if (entry.mode === 'link' && entry.linkUserId) {
        const conflict = db
          .prepare(`SELECT user_id FROM oauth_accounts WHERE provider = 'google' AND provider_user_id = ?`)
          .get(profile.sub) as { user_id: string } | undefined;
        if (conflict && conflict.user_id !== entry.linkUserId) {
          res.status(409).type('html').send(renderOAuthCallbackHtml(false, 'This Google account is already linked to another user.', entry.openerOrigin));
          return;
        }
        db.prepare(
          `INSERT OR REPLACE INTO oauth_accounts (id, user_id, provider, provider_user_id, provider_email, connected_at)
           VALUES (?, ?, 'google', ?, ?, ?)`
        ).run(generateId('oa'), entry.linkUserId, profile.sub, profile.email.toLowerCase(), now);
        writeAuthAudit({
          actorUserId: entry.linkUserId,
          targetUserId: entry.linkUserId,
          action: 'GOOGLE_ACCOUNT_LINKED',
          metadata: { email: profile.email.toLowerCase() },
          ipAddress: ip,
        });
        res.type('html').send(renderOAuthCallbackHtml(true, undefined, entry.openerOrigin));
        return;
      }

      // Login or create account via Google
      const linked = db
        .prepare(`SELECT user_id FROM oauth_accounts WHERE provider = 'google' AND provider_user_id = ?`)
        .get(profile.sub) as { user_id: string } | undefined;

      let targetUserId: string;
      if (linked) {
        targetUserId = linked.user_id;
      } else {
        const emailLower = profile.email.toLowerCase();
        const existingUser = db
          .prepare(`SELECT id FROM users WHERE email = ?`)
          .get(emailLower) as { id: string } | undefined;

        if (existingUser) {
          targetUserId = existingUser.id;
        } else {
          targetUserId = generateId('usr');
          db.prepare(
            `INSERT INTO users (id, email, email_verified, password_hash, full_name, photo_url, role, created_at, updated_at)
             VALUES (?, ?, ?, NULL, ?, ?, 'individual_user', ?, ?)`
          ).run(
            targetUserId,
            emailLower,
            profile.email_verified ? 1 : 0,
            profile.name || emailLower.split('@')[0],
            profile.picture || '',
            now,
            now
          );
          ensureWorkspaceRow(targetUserId);
        }

        db.prepare(
          `INSERT OR IGNORE INTO oauth_accounts (id, user_id, provider, provider_user_id, provider_email, connected_at)
           VALUES (?, ?, 'google', ?, ?, ?)`
        ).run(generateId('oa'), targetUserId, profile.sub, emailLower, now);
      }

      const risk = detectSuspiciousLogin(targetUserId, ip, ua);
      createSessionForUser(req, res, targetUserId, risk.suspicious);
      recordLoginEvent({
        userId: targetUserId,
        emailAttempted: profile.email.toLowerCase(),
        eventType: 'login_google_oauth',
        success: true,
        ip,
        userAgent: ua,
        reason: risk.reason,
        suspicious: risk.suspicious,
      });

      res.type('html').send(renderOAuthCallbackHtml(true, undefined, entry.openerOrigin));
    } catch (err) {
      console.error('Google OAuth callback error:', err);
      res.status(500).type('html').send(renderOAuthCallbackHtml(false, 'Google sign-in failed.', entry.openerOrigin));
    }
  });

  // Current user session endpoint
  app.get('/api/auth/me', (req, res) => {
    const resolved = resolveSessionFromReq(req);
    if (!resolved) {
      res.json({ authenticated: false, user: null });
      return;
    }
    const db = getDb();
    const oauthAccounts = db
      .prepare(`SELECT provider, provider_email, connected_at FROM oauth_accounts WHERE user_id = ?`)
      .all(resolved.user.id) as Array<{ provider: string; provider_email: string; connected_at: string }>;
    const suspiciousRow = db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM login_history
         WHERE user_id = ? AND suspicious = 1 AND created_at > ?`
      )
      .get(resolved.user.id, new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()) as { cnt?: number } | undefined;

    res.json({
      authenticated: true,
      user: resolved.user,
      currentSessionId: resolved.sessionId,
      connectedProviders: oauthAccounts,
      suspiciousEvents7d: Number(suspiciousRow?.cnt ?? 0),
    });
  });

  // Logout current device
  app.post('/api/auth/logout', requireCsrfOrigin, (req, res) => {
    const resolved = resolveSessionFromReq(req);
    if (resolved) {
      const db = getDb();
      db.prepare(`UPDATE sessions SET revoked_at = ? WHERE id = ?`).run(new Date().toISOString(), resolved.sessionId);
      writeAuthAudit({
        actorUserId: resolved.user.id,
        action: 'LOGOUT',
        ipAddress: getClientIp(req),
      });
    }
    res.clearCookie(SESSION_COOKIE_NAME, getCookieOptions(req, undefined, '/'));
    res.json({ ok: true });
  });

  // Logout ALL devices
  app.post('/api/auth/logout-all', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const now = new Date().toISOString();
    const info = db
      .prepare(`UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL`)
      .run(now, req.authUser!.id);
    writeAuthAudit({
      actorUserId: req.authUser!.id,
      action: 'LOGOUT_ALL_DEVICES',
      metadata: { revokedCount: info.changes },
      ipAddress: getClientIp(req),
    });
    res.clearCookie(SESSION_COOKIE_NAME, getCookieOptions(req, undefined, '/'));
    res.json({ ok: true, revokedCount: Number(info.changes) });
  });

  // Email verification
  app.post('/api/auth/verify-email', requireCsrfOrigin, (req, res) => {
    const parsed = z.object({ token: z.string().min(10) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid verification token.' });
      return;
    }

    const db = getDb();
    const tokenHash = sha256Hex(parsed.data.token);
    const tok = db
      .prepare(`SELECT * FROM email_verification_tokens WHERE token_hash = ?`)
      .get(tokenHash) as Record<string, any> | undefined;

    if (!tok || tok.used_at || new Date(String(tok.expires_at)).getTime() <= Date.now()) {
      res.status(400).json({ error: 'Verification link is invalid or has expired.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare(`UPDATE email_verification_tokens SET used_at = ? WHERE id = ?`).run(now, tok.id);
    db.prepare(`UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?`).run(now, tok.user_id);

    writeAuthAudit({
      actorUserId: String(tok.user_id),
      action: 'EMAIL_VERIFIED',
      ipAddress: getClientIp(req),
    });

    res.json({ ok: true, message: 'Email address verified successfully.' });
  });

  app.post('/api/auth/resend-verification', requireCsrfOrigin, requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    if (user.emailVerified) {
      res.json({ ok: true, message: 'Your email is already verified.' });
      return;
    }
    const rl = checkRateLimit(`verify-resend:${user.id}`, 3, 15 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Please wait before requesting another verification email.' });
      return;
    }

    const token = issueVerificationToken(user.id);
    const verifyUrl = `${getAppUrl()}/#/verify-email?token=${encodeURIComponent(token)}`;
    const mailResult = await sendTransactionalEmail({
      to: user.email,
      subject: 'Verify your NEXUS AI account',
      text: `Verify your email address: ${verifyUrl}`,
      html: `<p><a href="${verifyUrl}">Verify your NEXUS AI email address</a></p>`,
    });

    res.json({
      ok: true,
      emailDelivery: mailResult,
      ...(mailResult.mode === 'local_preview' ? { previewVerificationToken: token } : {}),
    });
  });

  // Forgot password & reset password
  app.post('/api/auth/forgot-password', requireCsrfOrigin, async (req, res) => {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`forgot:${ip}`, 8, 15 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Too many password reset requests. Please try again later.' });
      return;
    }

    const parsed = z.object({ email: z.string().trim().toLowerCase().email() }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }

    const db = getDb();
    const userRow = db
      .prepare(`SELECT id, email, full_name FROM users WHERE email = ?`)
      .get(parsed.data.email) as { id: string; email: string; full_name: string } | undefined;

    if (!userRow) {
      // Never disclose account existence
      res.json({
        ok: true,
        message: 'If an account matches that email, a password reset link has been prepared.',
        smtpConfigured: isSmtpConfigured(),
      });
      return;
    }

    const rawToken = generateOpaqueToken(32);
    const now = new Date();
    db.prepare(`UPDATE password_reset_tokens SET used_at = ? WHERE user_id = ? AND used_at IS NULL`).run(
      now.toISOString(),
      userRow.id
    );
    db.prepare(
      `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      generateId('prt'),
      userRow.id,
      sha256Hex(rawToken),
      new Date(now.getTime() + RESET_TOKEN_TTL_MS).toISOString(),
      now.toISOString()
    );

    const resetUrl = `${getAppUrl()}/#/reset-password?token=${encodeURIComponent(rawToken)}`;
    const mailResult = await sendTransactionalEmail({
      to: userRow.email,
      subject: 'Reset your NEXUS AI password',
      text: `Reset your NEXUS AI password (valid for 30 minutes):\n${resetUrl}\n`,
      html: `<p>Click below to reset your NEXUS AI password (expires in 30 minutes):</p><p><a href="${resetUrl}">Reset Password</a></p>`,
    });

    writeAuthAudit({
      actorUserId: userRow.id,
      action: 'PASSWORD_RESET_REQUESTED',
      ipAddress: ip,
    });

    res.json({
      ok: true,
      message: 'If an account matches that email, a password reset link has been prepared.',
      emailDelivery: mailResult,
      ...(mailResult.mode === 'local_preview' ? { previewResetToken: rawToken } : {}),
    });
  });

  app.post('/api/auth/reset-password', requireCsrfOrigin, async (req, res) => {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`reset:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Too many attempts. Please wait before trying again.' });
      return;
    }

    const parsed = z.object({
      token: z.string().min(10),
      newPassword: z.string(),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid password reset request.' });
      return;
    }

    const pwErr = validatePasswordStrength(parsed.data.newPassword);
    if (pwErr) {
      res.status(400).json({ error: pwErr });
      return;
    }

    const db = getDb();
    const tok = db
      .prepare(`SELECT * FROM password_reset_tokens WHERE token_hash = ?`)
      .get(sha256Hex(parsed.data.token)) as Record<string, any> | undefined;

    if (!tok || tok.used_at || new Date(String(tok.expires_at)).getTime() <= Date.now()) {
      res.status(400).json({ error: 'Password reset link is invalid or expired.' });
      return;
    }

    const now = new Date().toISOString();
    const newHash = await hashPassword(parsed.data.newPassword);
    db.prepare(`UPDATE password_reset_tokens SET used_at = ? WHERE id = ?`).run(now, tok.id);
    db.prepare(
      `UPDATE users SET password_hash = ?, failed_login_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?`
    ).run(newHash, now, tok.user_id);
    // Revoke all sessions on password reset
    db.prepare(`UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL`).run(now, tok.user_id);

    writeAuthAudit({
      actorUserId: String(tok.user_id),
      action: 'PASSWORD_RESET_COMPLETED',
      ipAddress: ip,
    });
    res.clearCookie(SESSION_COOKIE_NAME, getCookieOptions(req, undefined, '/'));
    res.json({ ok: true, message: 'Password updated. All previous sessions were signed out.' });
  });

  // ===========================================================================
  // ACCOUNT PROFILE, PHOTO, PASSWORD, MFA, SESSIONS, DELETION
  // ===========================================================================
  app.put('/api/account/profile', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
      return;
    }

    const db = getDb();
    const now = new Date().toISOString();
    // Explicitly updates ONLY editable profile columns (never role/email/email_verified)
    db.prepare(
      `UPDATE users SET full_name = ?, phone = ?, company_name = ?, business_category = ?, updated_at = ? WHERE id = ?`
    ).run(
      parsed.data.fullName,
      parsed.data.phone,
      parsed.data.companyName,
      parsed.data.businessCategory,
      now,
      req.authUser!.id
    );

    writeAuthAudit({
      actorUserId: req.authUser!.id,
      action: 'PROFILE_UPDATED',
      ipAddress: getClientIp(req),
    });

    const updated = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.authUser!.id) as Record<string, any>;
    res.json({ user: sanitizeUser(updated) });
  });

  app.post('/api/account/photo', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const { imageBase64 } = req.body ?? {};
    if (typeof imageBase64 !== 'string' || !imageBase64) {
      res.status(400).json({ error: 'Missing image data.' });
      return;
    }

    const cleanB64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
    const buffer = Buffer.from(cleanB64, 'base64');
    const check = validateAvatarImage(buffer);
    if (!check.ok) {
      res.status(400).json({ error: check.error || 'Invalid image.' });
      return;
    }

    const avatarDir = path.join(getUploadBaseDir(), 'avatars');
    const storedName = `${req.authUser!.id}_${Date.now()}${check.ext}`;
    const dest = safeResolveInside(avatarDir, storedName);
    fs.writeFileSync(dest, buffer);

    const photoUrl = `/api/account/photo/${storedName}`;
    const db = getDb();
    db.prepare(`UPDATE users SET photo_url = ?, updated_at = ? WHERE id = ?`).run(
      photoUrl,
      new Date().toISOString(),
      req.authUser!.id
    );

    const updated = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.authUser!.id) as Record<string, any>;
    res.json({ user: sanitizeUser(updated) });
  });

  app.get('/api/account/photo/:fileName', (req, res) => {
    const fileName = String(req.params['fileName'] || '');
    if (!/^[a-zA-Z0-9_.-]+\.(png|jpg|jpeg|webp)$/i.test(fileName)) {
      res.status(400).json({ error: 'Invalid photo filename.' });
      return;
    }
    try {
      const target = safeResolveInside(path.join(getUploadBaseDir(), 'avatars'), fileName);
      if (!fs.existsSync(target)) {
        res.status(404).json({ error: 'Photo not found.' });
        return;
      }
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.sendFile(target);
    } catch {
      res.status(400).json({ error: 'Invalid photo path.' });
    }
  });

  app.delete('/api/account/photo', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    db.prepare(`UPDATE users SET photo_url = '', updated_at = ? WHERE id = ?`).run(
      new Date().toISOString(),
      req.authUser!.id
    );
    const updated = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.authUser!.id) as Record<string, any>;
    res.json({ user: sanitizeUser(updated) });
  });

  app.post('/api/account/password', requireCsrfOrigin, requireAuth, async (req: AuthedRequest, res) => {
    const parsed = z.object({
      currentPassword: z.string().optional().default(''),
      newPassword: z.string(),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request.' });
      return;
    }

    const pwErr = validatePasswordStrength(parsed.data.newPassword);
    if (pwErr) {
      res.status(400).json({ error: pwErr });
      return;
    }

    const db = getDb();
    const row = db.prepare(`SELECT password_hash FROM users WHERE id = ?`).get(req.authUser!.id) as { password_hash: string | null };
    if (row.password_hash) {
      const match = await verifyPassword(parsed.data.currentPassword, row.password_hash);
      if (!match) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }
    }

    const now = new Date().toISOString();
    const newHash = await hashPassword(parsed.data.newPassword);
    db.prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`).run(newHash, now, req.authUser!.id);
    // Revoke all other sessions
    db.prepare(`UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id != ? AND revoked_at IS NULL`).run(
      now,
      req.authUser!.id,
      req.authSessionId || ''
    );

    writeAuthAudit({
      actorUserId: req.authUser!.id,
      action: 'PASSWORD_CHANGED',
      ipAddress: getClientIp(req),
    });

    res.json({ ok: true, message: 'Password updated and other active sessions revoked.' });
  });

  // MFA Setup / Enable / Disable
  app.post('/api/account/mfa/setup', requireCsrfOrigin, requireAuth, async (req: AuthedRequest, res) => {
    const secret = generateBase32Secret(20);
    const otpAuthUri = buildOtpAuthUri(req.authUser!.email, secret);
    const qrCodeDataUrl = await QRCode.toDataURL(otpAuthUri, { width: 220, margin: 1 });
    const backup = generateBackupCodes(8);

    const db = getDb();
    db.prepare(`UPDATE users SET mfa_secret = ?, mfa_backup_codes_hash = ?, updated_at = ? WHERE id = ?`).run(
      secret,
      JSON.stringify(backup.hashes),
      new Date().toISOString(),
      req.authUser!.id
    );

    res.json({
      secret,
      qrCodeDataUrl,
      backupCodes: backup.plain,
    });
  });

  app.post('/api/account/mfa/enable', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const parsed = z.object({ code: z.string().trim().length(6) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter the 6-digit code from your authenticator app.' });
      return;
    }

    const db = getDb();
    const row = db.prepare(`SELECT mfa_secret FROM users WHERE id = ?`).get(req.authUser!.id) as { mfa_secret: string };
    if (!row?.mfa_secret || !verifyTotpCode(row.mfa_secret, parsed.data.code)) {
      res.status(400).json({ error: 'Incorrect 6-digit code. Check your device clock and try again.' });
      return;
    }

    db.prepare(`UPDATE users SET mfa_enabled = 1, updated_at = ? WHERE id = ?`).run(
      new Date().toISOString(),
      req.authUser!.id
    );
    writeAuthAudit({
      actorUserId: req.authUser!.id,
      action: 'MFA_ENABLED',
      ipAddress: getClientIp(req),
    });

    const updated = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.authUser!.id) as Record<string, any>;
    res.json({ user: sanitizeUser(updated) });
  });

  app.post('/api/account/mfa/disable', requireCsrfOrigin, requireAuth, async (req: AuthedRequest, res) => {
    const parsed = z.object({
      password: z.string().optional().default(''),
      code: z.string().trim().min(6).max(20),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter your authenticator code or backup code to disable MFA.' });
      return;
    }

    const db = getDb();
    const row = db.prepare(`SELECT password_hash, mfa_secret, mfa_backup_codes_hash FROM users WHERE id = ?`).get(req.authUser!.id) as Record<string, any>;
    if (row.password_hash) {
      const okPw = await verifyPassword(parsed.data.password, String(row.password_hash));
      if (!okPw) {
        res.status(401).json({ error: 'Password is incorrect.' });
        return;
      }
    }

    let okCode = verifyTotpCode(String(row.mfa_secret || ''), parsed.data.code);
    if (!okCode) {
      const hashes = safeJsonParse<string[]>(String(row.mfa_backup_codes_hash || '[]'), []);
      const codeHash = sha256Hex(parsed.data.code.toUpperCase());
      okCode = hashes.some((h) => timingSafeStringEqual(h, codeHash));
    }
    if (!okCode) {
      res.status(401).json({ error: 'Invalid MFA or backup code.' });
      return;
    }

    db.prepare(`UPDATE users SET mfa_enabled = 0, mfa_secret = '', mfa_backup_codes_hash = '[]', updated_at = ? WHERE id = ?`).run(
      new Date().toISOString(),
      req.authUser!.id
    );
    writeAuthAudit({
      actorUserId: req.authUser!.id,
      action: 'MFA_DISABLED',
      ipAddress: getClientIp(req),
    });

    const updated = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.authUser!.id) as Record<string, any>;
    res.json({ user: sanitizeUser(updated) });
  });

  // Sessions & Login History
  app.get('/api/account/sessions', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT id, device_label, ip_address, created_at, last_seen_at, expires_at, is_suspicious
         FROM sessions
         WHERE user_id = ? AND revoked_at IS NULL
         ORDER BY last_seen_at DESC`
      )
      .all(req.authUser!.id) as Array<Record<string, any>>;

    res.json({
      sessions: rows.map((r) => ({
        id: r.id,
        deviceLabel: r.device_label,
        ipAddress: r.ip_address,
        createdAt: r.created_at,
        lastSeenAt: r.last_seen_at,
        expiresAt: r.expires_at,
        isSuspicious: Boolean(r.is_suspicious),
        isCurrent: r.id === req.authSessionId,
      })),
    });
  });

  app.delete('/api/account/sessions/:sessionId', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const sessionId = String(req.params['sessionId'] || '');
    const db = getDb();
    const info = db
      .prepare(`UPDATE sessions SET revoked_at = ? WHERE id = ? AND user_id = ? AND revoked_at IS NULL`)
      .run(new Date().toISOString(), sessionId, req.authUser!.id);
    if (Number(info.changes) === 0) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }
    if (sessionId === req.authSessionId) {
      res.clearCookie(SESSION_COOKIE_NAME, getCookieOptions(req, undefined, '/'));
    }
    res.json({ ok: true });
  });

  app.get('/api/account/login-history', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT id, event_type, success, ip_address, user_agent, reason, suspicious, created_at
         FROM login_history
         WHERE user_id = ?
         ORDER BY created_at DESC LIMIT 40`
      )
      .all(req.authUser!.id) as Array<Record<string, any>>;

    res.json({
      events: rows.map((r) => ({
        id: r.id,
        eventType: r.event_type,
        success: Boolean(r.success),
        ipAddress: r.ip_address,
        deviceLabel: parseDeviceLabel(String(r.user_agent || '')),
        reason: r.reason,
        suspicious: Boolean(r.suspicious),
        createdAt: r.created_at,
      })),
    });
  });

  app.delete('/api/account/oauth/google', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    if (!req.authUser!.hasPassword) {
      res.status(400).json({ error: 'Set a password before disconnecting Google so you do not lose access to your account.' });
      return;
    }
    db.prepare(`DELETE FROM oauth_accounts WHERE user_id = ? AND provider = 'google'`).run(req.authUser!.id);
    writeAuthAudit({
      actorUserId: req.authUser!.id,
      action: 'GOOGLE_ACCOUNT_UNLINKED',
      ipAddress: getClientIp(req),
    });
    res.json({ ok: true });
  });

  app.post('/api/account/delete-request', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const parsed = z.object({
      action: z.enum(['request', 'cancel']).default('request'),
      reason: z.string().trim().max(500).optional().default(''),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request.' });
      return;
    }

    const db = getDb();
    const now = new Date().toISOString();
    if (parsed.data.action === 'cancel') {
      db.prepare(`UPDATE users SET deletion_requested_at = NULL, updated_at = ? WHERE id = ?`).run(now, req.authUser!.id);
      db.prepare(`UPDATE account_deletion_requests SET status = 'cancelled', processed_at = ? WHERE user_id = ? AND status = 'pending'`).run(
        now,
        req.authUser!.id
      );
      writeAuthAudit({ actorUserId: req.authUser!.id, action: 'DELETION_REQUEST_CANCELLED', ipAddress: getClientIp(req) });
    } else {
      db.prepare(`UPDATE users SET deletion_requested_at = ?, updated_at = ? WHERE id = ?`).run(now, now, req.authUser!.id);
      db.prepare(
        `INSERT INTO account_deletion_requests (id, user_id, reason, status, requested_at)
         VALUES (?, ?, ?, 'pending', ?)`
      ).run(generateId('delreq'), req.authUser!.id, parsed.data.reason, now);
      writeAuthAudit({ actorUserId: req.authUser!.id, action: 'DELETION_REQUESTED', ipAddress: getClientIp(req) });
    }

    const updated = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.authUser!.id) as Record<string, any>;
    res.json({ user: sanitizeUser(updated) });
  });

  // ===========================================================================
  // PRIVATE PERSONALIZED WORKSPACE (Strictly scoped to req.authUser.id)
  // ===========================================================================
  app.get('/api/workspace', requireAuth, (req: AuthedRequest, res) => {
    ensureWorkspaceRow(req.authUser!.id);
    const db = getDb();
    const row = db
      .prepare(`SELECT * FROM user_workspaces WHERE user_id = ?`)
      .get(req.authUser!.id) as Record<string, any>;

    res.json({
      workspace: {
        savedProjectIds: safeJsonParse(row.saved_project_ids_json, []),
        savedTenderIds: safeJsonParse(row.saved_tender_ids_json, []),
        followedCompanyIds: safeJsonParse(row.followed_company_ids_json, []),
        savedMaterialIds: safeJsonParse(row.saved_material_ids_json, []),
        stockWatchlists: safeJsonParse(row.stock_watchlists_json, []),
        tenderAlerts: safeJsonParse(row.tender_alerts_json, []),
        savedReports: safeJsonParse(row.saved_reports_json, []),
        savedResearch: safeJsonParse(row.saved_research_json, []),
        notificationPrefs: safeJsonParse(row.notification_prefs_json, {
          emailAlerts: true,
          tenderDeadlines: true,
          securityAlerts: true,
          marketDigest: false,
        }),
        updatedAt: row.updated_at,
      },
    });
  });

  app.put('/api/workspace', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const parsed = workspaceUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid workspace payload.' });
      return;
    }

    ensureWorkspaceRow(req.authUser!.id);
    const db = getDb();
    const current = db
      .prepare(`SELECT * FROM user_workspaces WHERE user_id = ?`)
      .get(req.authUser!.id) as Record<string, any>;
    const d = parsed.data;
    const now = new Date().toISOString();

    db.prepare(
      `UPDATE user_workspaces SET
        saved_project_ids_json = ?,
        saved_tender_ids_json = ?,
        followed_company_ids_json = ?,
        saved_material_ids_json = ?,
        stock_watchlists_json = ?,
        tender_alerts_json = ?,
        saved_reports_json = ?,
        saved_research_json = ?,
        notification_prefs_json = ?,
        updated_at = ?
       WHERE user_id = ?`
    ).run(
      JSON.stringify(d.savedProjectIds ?? safeJsonParse(current.saved_project_ids_json, [])),
      JSON.stringify(d.savedTenderIds ?? safeJsonParse(current.saved_tender_ids_json, [])),
      JSON.stringify(d.followedCompanyIds ?? safeJsonParse(current.followed_company_ids_json, [])),
      JSON.stringify(d.savedMaterialIds ?? safeJsonParse(current.saved_material_ids_json, [])),
      JSON.stringify(d.stockWatchlists ?? safeJsonParse(current.stock_watchlists_json, [])),
      JSON.stringify(d.tenderAlerts ?? safeJsonParse(current.tender_alerts_json, [])),
      JSON.stringify(d.savedReports ?? safeJsonParse(current.saved_reports_json, [])),
      JSON.stringify(d.savedResearch ?? safeJsonParse(current.saved_research_json, [])),
      JSON.stringify(d.notificationPrefs ?? safeJsonParse(current.notification_prefs_json, {})),
      now,
      req.authUser!.id
    );

    res.json({ ok: true, updatedAt: now });
  });

  // Private Document Uploads (validated, magic-byte checked, heuristic malware scanned, ownership enforced)
  app.get('/api/workspace/documents', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT id, original_name, mime_type, size_bytes, sha256_hash, scan_status, scan_detail, uploaded_at
         FROM user_documents
         WHERE user_id = ?
         ORDER BY uploaded_at DESC`
      )
      .all(req.authUser!.id) as Array<Record<string, any>>;

    res.json({
      documents: rows.map((r) => ({
        id: r.id,
        originalName: r.original_name,
        mimeType: r.mime_type,
        sizeBytes: Number(r.size_bytes),
        sha256Hash: r.sha256_hash,
        scanStatus: r.scan_status,
        scanDetail: r.scan_detail,
        uploadedAt: r.uploaded_at,
      })),
    });
  });

  app.post('/api/workspace/documents', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const rl = checkRateLimit(`upload:${req.authUser!.id}`, 20, 15 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Upload rate limit reached. Please wait before uploading more files.' });
      return;
    }

    const { fileName, fileBase64 } = req.body ?? {};
    if (typeof fileName !== 'string' || !fileName.trim() || typeof fileBase64 !== 'string' || !fileBase64) {
      res.status(400).json({ error: 'Provide a file name and base64 file content.' });
      return;
    }

    const cleanName = path.basename(fileName).replace(/[^\w.\- ]+/g, '_').slice(0, 120);
    const cleanB64 = fileBase64.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanB64, 'base64');

    const scan = validateAndScanDocument(cleanName, buffer);
    if (!scan.allowed) {
      writeAuthAudit({
        actorUserId: req.authUser!.id,
        action: 'DOCUMENT_UPLOAD_BLOCKED',
        metadata: { fileName: cleanName, reason: scan.scanDetail },
        ipAddress: getClientIp(req),
      });
      res.status(400).json({ error: scan.scanDetail, scanStatus: scan.scanStatus });
      return;
    }

    const docsDir = path.join(getUploadBaseDir(), 'documents');
    const docId = generateId('doc');
    const storedName = `${docId}${scan.detectedExt}`;
    const dest = safeResolveInside(docsDir, storedName);
    fs.writeFileSync(dest, buffer);

    const hash = sha256Hex(buffer);
    const now = new Date().toISOString();
    const db = getDb();
    db.prepare(
      `INSERT INTO user_documents (id, user_id, original_name, stored_name, mime_type, size_bytes, sha256_hash, scan_status, scan_detail, uploaded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(docId, req.authUser!.id, cleanName, storedName, scan.detectedMime, buffer.length, hash, scan.scanStatus, scan.scanDetail, now);

    res.status(201).json({
      document: {
        id: docId,
        originalName: cleanName,
        mimeType: scan.detectedMime,
        sizeBytes: buffer.length,
        sha256Hash: hash,
        scanStatus: scan.scanStatus,
        scanDetail: scan.scanDetail,
        uploadedAt: now,
      },
    });
  });

  app.get('/api/workspace/documents/:docId/download', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const doc = db
      .prepare(`SELECT * FROM user_documents WHERE id = ? AND user_id = ?`)
      .get(String(req.params['docId'] || ''), req.authUser!.id) as Record<string, any> | undefined;

    if (!doc) {
      res.status(404).json({ error: 'Document not found or access denied.' });
      return;
    }

    const filePath = safeResolveInside(path.join(getUploadBaseDir(), 'documents'), String(doc.stored_name));
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Stored file missing on disk.' });
      return;
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename="${String(doc.original_name).replace(/"/g, '')}"`);
    res.setHeader('Content-Type', String(doc.mime_type || 'application/octet-stream'));
    res.sendFile(filePath);
  });

  app.delete('/api/workspace/documents/:docId', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const doc = db
      .prepare(`SELECT * FROM user_documents WHERE id = ? AND user_id = ?`)
      .get(String(req.params['docId'] || ''), req.authUser!.id) as Record<string, any> | undefined;

    if (!doc) {
      res.status(404).json({ error: 'Document not found or access denied.' });
      return;
    }

    try {
      const filePath = safeResolveInside(path.join(getUploadBaseDir(), 'documents'), String(doc.stored_name));
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {
      /* ignore unlink failure */
    }
    db.prepare(`DELETE FROM user_documents WHERE id = ? AND user_id = ?`).run(doc.id, req.authUser!.id);
    res.json({ ok: true });
  });

  // ===========================================================================
  // ADMINISTRATOR RBAC ROUTES (Strictly server-verified role='administrator')
  // ===========================================================================
  app.get('/api/admin/users', requireAuth, requireRole('administrator'), (_req, res) => {
    const db = getDb();
    const rows = db
      .prepare(`SELECT * FROM users ORDER BY created_at DESC LIMIT 200`)
      .all() as Array<Record<string, any>>;
    res.json({ users: rows.map(sanitizeUser) });
  });

  app.patch('/api/admin/users/:userId/role', requireCsrfOrigin, requireAuth, requireRole('administrator'), (req: AuthedRequest, res) => {
    const parsed = z.object({
      role: z.enum(['visitor', 'individual_user', 'business_supplier', 'analyst', 'reviewer', 'administrator']),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid role specified.' });
      return;
    }

    const targetId = String(req.params['userId'] || '');
    const db = getDb();
    const target = db.prepare(`SELECT * FROM users WHERE id = ?`).get(targetId) as Record<string, any> | undefined;
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    if (target.role === 'administrator' && parsed.data.role !== 'administrator' && countAdministrators() <= 1) {
      res.status(400).json({ error: 'Cannot demote the last remaining administrator.' });
      return;
    }

    db.prepare(`UPDATE users SET role = ?, updated_at = ? WHERE id = ?`).run(
      parsed.data.role,
      new Date().toISOString(),
      targetId
    );
    writeAuthAudit({
      actorUserId: req.authUser!.id,
      targetUserId: targetId,
      action: 'ROLE_UPDATED',
      metadata: { from: target.role, to: parsed.data.role },
      ipAddress: getClientIp(req),
    });

    const updated = db.prepare(`SELECT * FROM users WHERE id = ?`).get(targetId) as Record<string, any>;
    res.json({ user: sanitizeUser(updated) });
  });

  app.patch('/api/admin/users/:userId/verify', requireCsrfOrigin, requireAuth, requireRole('administrator'), (req: AuthedRequest, res) => {
    const parsed = z.object({ verified: z.boolean() }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid verification flag.' });
      return;
    }
    const targetId = String(req.params['userId'] || '');
    const db = getDb();
    db.prepare(`UPDATE users SET email_verified = ?, updated_at = ? WHERE id = ?`).run(
      parsed.data.verified ? 1 : 0,
      new Date().toISOString(),
      targetId
    );
    const updated = db.prepare(`SELECT * FROM users WHERE id = ?`).get(targetId) as Record<string, any> | undefined;
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    writeAuthAudit({
      actorUserId: req.authUser!.id,
      targetUserId: targetId,
      action: parsed.data.verified ? 'ADMIN_VERIFIED_USER' : 'ADMIN_UNVERIFIED_USER',
      ipAddress: getClientIp(req),
    });
    res.json({ user: sanitizeUser(updated) });
  });

  app.get('/api/admin/deletion-requests', requireAuth, requireRole('administrator'), (_req, res) => {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT r.id, r.user_id, r.reason, r.status, r.requested_at, r.processed_at, u.email, u.full_name, u.role
         FROM account_deletion_requests r
         JOIN users u ON u.id = r.user_id
         ORDER BY r.requested_at DESC LIMIT 100`
      )
      .all() as Array<Record<string, any>>;
    res.json({ requests: rows });
  });

  app.patch('/api/admin/deletion-requests/:requestId', requireCsrfOrigin, requireAuth, requireRole('administrator'), (req: AuthedRequest, res) => {
    const parsed = z.object({ action: z.enum(['approve', 'cancel']) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid action.' });
      return;
    }
    const reqId = String(req.params['requestId'] || '');
    const db = getDb();
    const delReq = db.prepare(`SELECT * FROM account_deletion_requests WHERE id = ?`).get(reqId) as Record<string, any> | undefined;
    if (!delReq || delReq.status !== 'pending') {
      res.status(404).json({ error: 'Pending deletion request not found.' });
      return;
    }

    const now = new Date().toISOString();
    if (parsed.data.action === 'approve') {
      const targetUser = db.prepare(`SELECT role FROM users WHERE id = ?`).get(delReq.user_id) as { role: string } | undefined;
      if (targetUser?.role === 'administrator' && countAdministrators() <= 1) {
        res.status(400).json({ error: 'Cannot delete the last remaining administrator.' });
        return;
      }
      // Clean stored files
      const docs = db.prepare(`SELECT stored_name FROM user_documents WHERE user_id = ?`).all(delReq.user_id) as Array<{ stored_name: string }>;
      for (const doc of docs) {
        try {
          const p = safeResolveInside(path.join(getUploadBaseDir(), 'documents'), doc.stored_name);
          if (fs.existsSync(p)) fs.unlinkSync(p);
        } catch {
          /* ignore */
        }
      }
      db.prepare(`DELETE FROM users WHERE id = ?`).run(delReq.user_id);
      writeAuthAudit({
        actorUserId: req.authUser!.id,
        targetUserId: String(delReq.user_id),
        action: 'ACCOUNT_DELETED_BY_ADMIN',
        ipAddress: getClientIp(req),
      });
    } else {
      db.prepare(`UPDATE account_deletion_requests SET status = 'cancelled', processed_at = ? WHERE id = ?`).run(now, reqId);
      db.prepare(`UPDATE users SET deletion_requested_at = NULL, updated_at = ? WHERE id = ?`).run(now, delReq.user_id);
    }

    res.json({ ok: true });
  });

  app.get('/api/admin/auth-audit', requireAuth, requireRole('administrator', 'reviewer'), (_req, res) => {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT id, actor_user_id, target_user_id, action, metadata_json, ip_address, created_at
         FROM auth_audit_logs
         ORDER BY created_at DESC LIMIT 120`
      )
      .all() as Array<Record<string, any>>;
    res.json({
      logs: rows.map((r) => ({
        id: r.id,
        actorUserId: r.actor_user_id,
        targetUserId: r.target_user_id,
        action: r.action,
        metadata: safeJsonParse(r.metadata_json, {}),
        ipAddress: r.ip_address,
        createdAt: r.created_at,
      })),
    });
  });

  // Reviewer & Admin demo endpoint check
  app.get('/api/review/status', requireAuth, requireRole('reviewer', 'administrator'), (req: AuthedRequest, res) => {
    res.json({ ok: true, role: req.authUser!.role });
  });
}
