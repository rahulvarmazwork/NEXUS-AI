import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import { z } from 'zod';
import { countAdministrators, getDb, getUploadBaseDir, writeAuthAudit } from '../config/database.ts';
import { requireAuth, requireCsrfOrigin, requireRole, type AuthedRequest } from '../middleware/authMiddleware.ts';
import { safeResolveInside } from '../services/securityService.ts';
import { getClientIp, safeJsonParse, sanitizeUser } from '../services/sessionService.ts';

export function mountAdminRoutes(app: express.Express) {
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
      const docs = db.prepare(`SELECT stored_name FROM user_documents WHERE user_id = ?`).all(delReq.user_id) as Array<{
        stored_name: string;
      }>;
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

  app.get('/api/review/status', requireAuth, requireRole('reviewer', 'administrator'), (req: AuthedRequest, res) => {
    res.json({ ok: true, role: req.authUser!.role });
  });
}
