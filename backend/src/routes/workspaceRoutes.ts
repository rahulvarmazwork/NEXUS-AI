import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import { z } from 'zod';
import { ensureWorkspaceRow, getDb, getUploadBaseDir, writeAuthAudit } from '../config/database.ts';
import { requireAuth, requireCsrfOrigin, type AuthedRequest } from '../middleware/authMiddleware.ts';
import {
  checkRateLimit,
  generateId,
  safeResolveInside,
  sha256Hex,
  validateAndScanDocument,
} from '../services/securityService.ts';
import { getClientIp, safeJsonParse } from '../services/sessionService.ts';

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

export function mountWorkspaceRoutes(app: express.Express) {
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
}
