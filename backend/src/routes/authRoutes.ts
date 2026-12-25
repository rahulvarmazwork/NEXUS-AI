import type express from 'express';
import { z } from 'zod';
import type { AppRole } from '../../../shared/types/auth.ts';
import { AUTH_CONSTANTS, SERVER_CONFIG } from '../config/environment.ts';
import { getAppUrl, getGoogleRedirectUri } from '../config/cors.ts';
import { countAdministrators, ensureWorkspaceRow, getDb, writeAuthAudit } from '../config/database.ts';
import { requireAuth, requireCsrfOrigin, type AuthedRequest } from '../middleware/authMiddleware.ts';
import { isSmtpConfigured, sendTransactionalEmail } from '../services/mailerService.ts';
import {
  consumeOAuthState,
  createOAuthState,
  isGoogleOAuthConfigured,
  renderOAuthCallbackHtml,
} from '../services/oauthService.ts';
import {
  checkRateLimit,
  generateId,
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
  timingSafeStringEqual,
  validatePasswordStrength,
  verifyPassword,
  verifyTotpCode,
} from '../services/securityService.ts';
import {
  createSessionForUser,
  detectSuspiciousLogin,
  getClientIp,
  getCookieOptions,
  issueVerificationToken,
  recordLoginEvent,
  resolveSessionFromReq,
  safeJsonParse,
  sanitizeUser,
} from '../services/sessionService.ts';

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

export function mountAuthRoutes(app: express.Express) {
  app.get('/api/auth/config', (req, res) => {
    const adminPasscodeSet = Boolean(SERVER_CONFIG.adminBootstrapPasscode);
    res.json({
      googleConfigured: isGoogleOAuthConfigured(),
      smtpConfigured: isSmtpConfigured(),
      needsInitialAdmin: countAdministrators() === 0,
      adminPasscodeRequired: adminPasscodeSet,
      googleRedirectUri: getGoogleRedirectUri(req),
      zeroCostMode: true,
    });
  });

  app.post('/api/auth/bootstrap-admin', requireCsrfOrigin, async (req, res) => {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`bootstrap:${ip}`, 5, 15 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Too many attempts. Please wait before trying again.' });
      return;
    }

    const configuredPasscode = SERVER_CONFIG.adminBootstrapPasscode;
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
    const verifyUrl = `${getAppUrl(req)}/#/verify-email?token=${encodeURIComponent(verifyToken)}`;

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
        nextFails >= AUTH_CONSTANTS.maxFailedAttempts
          ? new Date(Date.now() + AUTH_CONSTANTS.lockoutDurationMs).toISOString()
          : null;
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
        new Date(now.getTime() + AUTH_CONSTANTS.mfaChallengeTtlMs).toISOString(),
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
    res.cookie(AUTH_CONSTANTS.oauthStateCookieName, nonce, getCookieOptions(req, 10 * 60 * 1000, '/auth/callback'));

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

  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const stateNonce = req.cookies?.[AUTH_CONSTANTS.oauthStateCookieName] as string | undefined;

    res.clearCookie(AUTH_CONSTANTS.oauthStateCookieName, getCookieOptions(req, undefined, '/auth/callback'));

    const entry = consumeOAuthState(state, stateNonce);
    if (error || !code || !entry) {
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, error || 'Invalid or expired OAuth state', entry?.openerOrigin));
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
          res
            .status(409)
            .type('html')
            .send(renderOAuthCallbackHtml(false, 'This Google account is already linked to another user.', entry.openerOrigin));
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
    res.clearCookie(AUTH_CONSTANTS.sessionCookieName, getCookieOptions(req, undefined, '/'));
    res.json({ ok: true });
  });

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
    res.clearCookie(AUTH_CONSTANTS.sessionCookieName, getCookieOptions(req, undefined, '/'));
    res.json({ ok: true, revokedCount: Number(info.changes) });
  });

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
    const verifyUrl = `${getAppUrl(req)}/#/verify-email?token=${encodeURIComponent(token)}`;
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
      new Date(now.getTime() + AUTH_CONSTANTS.resetTokenTtlMs).toISOString(),
      now.toISOString()
    );

    const resetUrl = `${getAppUrl(req)}/#/reset-password?token=${encodeURIComponent(rawToken)}`;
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
    db.prepare(`UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL`).run(now, tok.user_id);

    writeAuthAudit({
      actorUserId: String(tok.user_id),
      action: 'PASSWORD_RESET_COMPLETED',
      ipAddress: ip,
    });
    res.clearCookie(AUTH_CONSTANTS.sessionCookieName, getCookieOptions(req, undefined, '/'));
    res.json({ ok: true, message: 'Password updated. All previous sessions were signed out.' });
  });
}
