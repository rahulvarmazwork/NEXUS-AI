import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import QRCode from 'qrcode';
import { z } from 'zod';
import { AUTH_CONSTANTS } from '../config/environment.ts';
import { getDb, getUploadBaseDir, writeAuthAudit } from '../config/database.ts';
import { requireAuth, requireCsrfOrigin, type AuthedRequest } from '../middleware/authMiddleware.ts';
import {
  buildOtpAuthUri,
  generateBackupCodes,
  generateBase32Secret,
  generateId,
  hashPassword,
  parseDeviceLabel,
  safeResolveInside,
  sha256Hex,
  timingSafeStringEqual,
  validateAvatarImage,
  validatePasswordStrength,
  verifyPassword,
  verifyTotpCode,
} from '../services/securityService.ts';
import {
  getClientIp,
  getCookieOptions,
  safeJsonParse,
  sanitizeUser,
} from '../services/sessionService.ts';

const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  phone: z.string().trim().max(30).optional().default(''),
  companyName: z.string().trim().max(150).optional().default(''),
  businessCategory: z.string().trim().max(100).optional().default(''),
});

export function mountAccountRoutes(app: express.Express) {
  app.put('/api/account/profile', requireCsrfOrigin, requireAuth, (req: AuthedRequest, res) => {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
      return;
    }

    const db = getDb();
    const now = new Date().toISOString();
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
    const row = db.prepare(`SELECT password_hash FROM users WHERE id = ?`).get(req.authUser!.id) as {
      password_hash: string | null;
    };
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
    const row = db
      .prepare(`SELECT password_hash, mfa_secret, mfa_backup_codes_hash FROM users WHERE id = ?`)
      .get(req.authUser!.id) as Record<string, any>;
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
      res.clearCookie(AUTH_CONSTANTS.sessionCookieName, getCookieOptions(req, undefined, '/'));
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
}
