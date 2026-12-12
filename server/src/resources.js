import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { audit } from './db.js';

const MAX_PDF = 40 * 1024 * 1024;
export const RESOURCE_CATEGORIES = ['Nöroradyoloji', 'Baş-boyun', 'Toraks', 'Abdomen', 'Muskuloskeletal', 'Meme', 'Pediatri', 'Girişimsel', 'Fizik ve teknik', 'Rehber / sınıflama', 'Diğer'];

// PDF library. Anyone can upload; files are visible to others only after an admin approves them.
export function registerResourceRoutes(app, db, { requireUser, requireAdmin, dataDir }) {
  const dir = path.join(dataDir, 'resources');
  fs.mkdirSync(dir, { recursive: true });
  db.exec(`
    CREATE TABLE IF NOT EXISTS resources (
      id INTEGER PRIMARY KEY,
      uploader_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      description TEXT,
      category TEXT NOT NULL,
      file TEXT NOT NULL,
      size INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',   -- pending | approved | rejected
      reject_reason TEXT,
      reviewed_by INTEGER,
      reviewed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS resource_reads (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      resource_id INTEGER NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
      read_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, resource_id)
    );
  `);

  const out = (r) => ({
    id: r.id, title: r.title, description: r.description, category: r.category, size: r.size, status: r.status,
    rejectReason: r.reject_reason, createdAt: r.created_at, uploader: r.uploader_name, mine: !!r.mine, isRead: !!r.is_read,
  });

  app.get('/api/resources/categories', async () => ({ categories: RESOURCE_CATEGORIES }));

  // Approved resources for everyone, plus the caller's own uploads in any state.
  app.get('/api/resources', async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    const rows = db.prepare(`
      SELECT r.*, us.name AS uploader_name, (r.uploader_id = ?) AS mine,
        EXISTS (SELECT 1 FROM resource_reads rr WHERE rr.user_id = ? AND rr.resource_id = r.id) AS is_read
      FROM resources r LEFT JOIN users us ON us.id = r.uploader_id
      WHERE r.status = 'approved' OR r.uploader_id = ?
      ORDER BY r.category, r.title`).all(u.id, u.id, u.id);
    return { resources: rows.map(out) };
  });

  app.post('/api/resources', async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    if (!req.isMultipart()) return reply.code(400).send({ error: 'Form verisi bekleniyor.' });
    const fields = {};
    let pdf = null;
    try {
      for await (const part of req.parts({ limits: { fileSize: MAX_PDF, files: 1 } })) {
        if (part.type === 'file') pdf = await part.toBuffer();
        else fields[part.fieldname] = part.value;
      }
    } catch (err) {
      if (err.code === 'FST_REQ_FILE_TOO_LARGE') return reply.code(413).send({ error: 'PDF en fazla 40 MB olabilir.' });
      throw err;
    }
    const title = String(fields.title || '').trim().slice(0, 200);
    const category = RESOURCE_CATEGORIES.includes(fields.category) ? fields.category : 'Diğer';
    if (!title) return reply.code(400).send({ error: 'Başlık gerekli.' });
    if (!pdf || pdf.subarray(0, 5).toString('latin1') !== '%PDF-') return reply.code(400).send({ error: 'Yalnızca PDF dosyası yüklenebilir.' });
    if (fields.rights !== 'true') return reply.code(400).send({ error: 'Belgeyi paylaşma hakkınız olduğunu onaylayın.' });
    const file = `${crypto.randomUUID()}.pdf`;
    fs.writeFileSync(path.join(dir, file), pdf, { mode: 0o600 });
    // Admin uploads are published right away; everyone else waits for review.
    const status = u.role === 'admin' ? 'approved' : 'pending';
    const r = db.prepare('INSERT INTO resources (uploader_id, title, description, category, file, size, status) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(u.id, title, String(fields.description || '').trim().slice(0, 1000) || null, category, file, pdf.length, status);
    audit(db, u.id, 'resource_uploaded', `resource:${r.lastInsertRowid}`, req.ip);
    return { id: Number(r.lastInsertRowid), status };
  });

  app.get('/api/resources/:id/file', async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    const r = db.prepare('SELECT * FROM resources WHERE id = ?').get(Number(req.params.id));
    if (!r || (r.status !== 'approved' && r.uploader_id !== u.id && u.role !== 'admin')) return reply.code(404).send({ error: 'Bulunamadı.' });
    reply.header('Content-Disposition', `inline; filename="resource-${r.id}.pdf"`).type('application/pdf');
    return fs.createReadStream(path.join(dir, path.basename(r.file)));
  });

  app.post('/api/resources/:id/read', async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    const id = Number(req.params.id);
    if (req.body?.isRead) db.prepare('INSERT OR IGNORE INTO resource_reads (user_id, resource_id) VALUES (?, ?)').run(u.id, id);
    else db.prepare('DELETE FROM resource_reads WHERE user_id = ? AND resource_id = ?').run(u.id, id);
    return { ok: true };
  });

  app.delete('/api/resources/:id', async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    const r = db.prepare('SELECT * FROM resources WHERE id = ?').get(Number(req.params.id));
    if (!r) return reply.code(404).send({ error: 'Bulunamadı.' });
    // Owners can withdraw their pending uploads; admins can delete anything.
    if (u.role !== 'admin' && !(r.uploader_id === u.id && r.status !== 'approved')) return reply.code(403).send({ error: 'Yetkiniz yok.' });
    fs.rmSync(path.join(dir, path.basename(r.file)), { force: true });
    db.prepare('DELETE FROM resources WHERE id = ?').run(r.id);
    audit(db, u.id, 'resource_deleted', `resource:${r.id}`, req.ip);
    return { ok: true };
  });

  app.get('/api/admin/resources', async (req, reply) => {
    if (!requireAdmin(req, reply)) return;
    const rows = db.prepare(`SELECT r.*, us.name AS uploader_name, us.email AS uploader_email FROM resources r LEFT JOIN users us ON us.id = r.uploader_id
      ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END, r.created_at DESC`).all();
    return { resources: rows.map((r) => ({ ...out(r), uploaderEmail: r.uploader_email })) };
  });

  app.post('/api/admin/resources/:id/review', async (req, reply) => {
    const admin = requireAdmin(req, reply);
    if (!admin) return;
    const status = req.body?.status;
    if (!['approved', 'rejected'].includes(status)) return reply.code(400).send({ error: 'Geçersiz karar.' });
    const reason = status === 'rejected' ? String(req.body?.reason || '').trim().slice(0, 500) || null : null;
    const r = db.prepare(`UPDATE resources SET status = ?, reject_reason = ?, reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ?`)
      .run(status, reason, admin.id, Number(req.params.id));
    if (!r.changes) return reply.code(404).send({ error: 'Bulunamadı.' });
    audit(db, admin.id, `resource_${status}`, `resource:${req.params.id}`, req.ip);
    return { ok: true };
  });
}
