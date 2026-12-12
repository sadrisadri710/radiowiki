import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { audit } from './db.js';

export const MAX_PDF = 1024 * 1024 * 1024; // 1 GB (textbooks)
const LINK_TTL_MS = 6 * 60 * 60 * 1000;
const DISK_RESERVE = 500 * 1024 * 1024; // keep this much free for face videos and the database
export const RESOURCE_CATEGORIES = ['Nöroradyoloji', 'Baş-boyun', 'Toraks', 'Abdomen', 'Muskuloskeletal', 'Meme', 'Pediatri', 'Girişimsel', 'Fizik ve teknik', 'Rehber / sınıflama', 'Diğer'];

// PDF library. Anyone can upload; files are visible to others only after an admin approves them.
export function registerResourceRoutes(app, db, { requireUser, requireAdmin, dataDir }) {
  const dir = path.join(dataDir, 'resources');
  fs.mkdirSync(dir, { recursive: true });
  // Remove uploads that were cut off by a crash or restart.
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.part')) fs.rmSync(path.join(dir, f), { force: true });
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

  // Signed, short-lived file links, so the browser's PDF viewer can stream large files with range requests.
  const linkKey = crypto.randomBytes(32);
  const sign = (id, exp) => crypto.createHmac('sha256', linkKey).update(`${id}.${exp}`).digest('base64url');
  const validLink = (id, exp, sig) => {
    if (!sig || !exp || Number(exp) < Date.now()) return false;
    const want = Buffer.from(sign(id, exp));
    const got = Buffer.from(String(sig));
    return want.length === got.length && crypto.timingSafeEqual(want, got);
  };
  const canSee = (r, u) => r && (r.status === 'approved' || r.uploader_id === u.id || u.role === 'admin');

  async function freeBytes() {
    try { const st = await fs.promises.statfs(dir); return st.bavail * st.bsize; } catch { return Infinity; }
  }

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
    const file = `${crypto.randomUUID()}.pdf`;
    const tmp = path.join(dir, `${file}.part`);
    let size = 0;
    let head = Buffer.alloc(0);
    let gotFile = false;
    const cleanup = () => fs.promises.rm(tmp, { force: true });
    try {
      for await (const part of req.parts({ limits: { fileSize: MAX_PDF, files: 1 } })) {
        if (part.type !== 'file') { fields[part.fieldname] = part.value; continue; }
        // Fields are sent before the file, so the declared size can be checked against free disk space first.
        const declared = Number(fields.size || 0);
        if (declared && declared + DISK_RESERVE > await freeBytes()) {
          part.file.resume();
          return reply.code(507).send({ error: 'Sunucuda bu dosya için yeterli disk alanı yok.' });
        }
        gotFile = true;
        // Stream to disk instead of memory: books can be hundreds of MB.
        await pipeline(part.file, new Transform({
          transform(chunk, enc, cb) {
            size += chunk.length;
            if (head.length < 5) head = Buffer.concat([head, chunk.subarray(0, 5 - head.length)]);
            cb(null, chunk);
          },
        }), fs.createWriteStream(tmp, { mode: 0o600 }));
        if (part.file.truncated) { await cleanup(); return reply.code(413).send({ error: 'PDF en fazla 1 GB olabilir.' }); }
      }
    } catch (err) {
      await cleanup();
      if (err.code === 'FST_REQ_FILE_TOO_LARGE') return reply.code(413).send({ error: 'PDF en fazla 1 GB olabilir.' });
      if (err.code === 'ENOSPC') return reply.code(507).send({ error: 'Sunucunun diski doldu, dosya kaydedilemedi.' });
      throw err;
    }
    const title = String(fields.title || '').trim().slice(0, 200);
    const category = RESOURCE_CATEGORIES.includes(fields.category) ? fields.category : 'Diğer';
    let problem = null;
    if (!title) problem = 'Başlık gerekli.';
    else if (!gotFile || head.toString('latin1') !== '%PDF-') problem = 'Yalnızca PDF dosyası yüklenebilir.';
    else if (fields.rights !== 'true') problem = 'Belgeyi paylaşma hakkınız olduğunu onaylayın.';
    if (problem) { await cleanup(); return reply.code(400).send({ error: problem }); }
    await fs.promises.rename(tmp, path.join(dir, file));
    // Admin uploads are published right away; everyone else waits for review.
    const status = u.role === 'admin' ? 'approved' : 'pending';
    const r = db.prepare('INSERT INTO resources (uploader_id, title, description, category, file, size, status) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(u.id, title, String(fields.description || '').trim().slice(0, 1000) || null, category, file, size, status);
    audit(db, u.id, 'resource_uploaded', `resource:${r.lastInsertRowid}`, req.ip);
    return { id: Number(r.lastInsertRowid), status };
  });

  app.get('/api/resources/:id/link', async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    const r = db.prepare('SELECT * FROM resources WHERE id = ?').get(Number(req.params.id));
    if (!canSee(r, u)) return reply.code(404).send({ error: 'Bulunamadı.' });
    const exp = Date.now() + LINK_TTL_MS;
    return { url: `/api/resources/${r.id}/file?exp=${exp}&sig=${sign(r.id, exp)}`, size: r.size };
  });

  // Accepts either a Bearer token or a signed link. Supports Range so large PDFs open page by page.
  app.get('/api/resources/:id/file', async (req, reply) => {
    const id = Number(req.params.id);
    const r = db.prepare('SELECT * FROM resources WHERE id = ?').get(id);
    if (!validLink(id, req.query.exp, req.query.sig)) {
      const u = requireUser(req, reply);
      if (!u) return;
      if (!canSee(r, u)) return reply.code(404).send({ error: 'Bulunamadı.' });
    } else if (!r) return reply.code(404).send({ error: 'Bulunamadı.' });
    const filePath = path.join(dir, path.basename(r.file));
    const total = (await fs.promises.stat(filePath)).size;
    reply.header('Content-Disposition', `inline; filename="resource-${r.id}.pdf"`).header('Accept-Ranges', 'bytes')
      .header('Cache-Control', 'private, max-age=3600').type('application/pdf');
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (m && (m[1] || m[2])) {
      let start = m[1] ? Number(m[1]) : Math.max(0, total - Number(m[2]));
      let end = m[1] && m[2] ? Math.min(Number(m[2]), total - 1) : total - 1;
      if (start >= total || start > end) return reply.code(416).header('Content-Range', `bytes */${total}`).send();
      reply.code(206).header('Content-Range', `bytes ${start}-${end}/${total}`).header('Content-Length', end - start + 1);
      return reply.send(fs.createReadStream(filePath, { start, end }));
    }
    reply.header('Content-Length', total);
    return reply.send(fs.createReadStream(filePath));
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
