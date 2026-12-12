import { SITES } from './sites.js';

const TRACKING = /^(utm_|fbclid$|gclid$|mc_)/;

// Same article should map to one row regardless of #anchors or tracking params.
export function normalizeUrl(raw) {
  let u;
  try { u = new URL(String(raw)); } catch { return null; }
  if (!['http:', 'https:'].includes(u.protocol)) return null;
  u.hash = '';
  for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
  u.hostname = u.hostname.toLowerCase();
  let s = u.toString();
  if (u.pathname !== '/' && s.endsWith('/') && !u.search) s = s.slice(0, -1);
  return s;
}

export function siteForUrl(url) {
  const host = new URL(url).hostname.replace(/^www\./, '');
  return SITES.find((s) => {
    const sh = new URL(s.url).hostname.replace(/^www\./, '');
    return host === sh || host.endsWith(`.${sh}`);
  });
}

export function registerReadingRoutes(app, db, requireUser) {
  const row = (r) => ({ id: r.id, siteId: r.site_id, url: r.url, title: r.title, isRead: !!r.is_read, readAt: r.read_at, createdAt: r.created_at });

  app.get('/api/reading', async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    const site = req.query.site;
    const rows = site
      ? db.prepare('SELECT * FROM reading_items WHERE user_id = ? AND site_id = ? ORDER BY is_read, COALESCE(read_at, created_at) DESC').all(u.id, site)
      : db.prepare('SELECT * FROM reading_items WHERE user_id = ? ORDER BY is_read, COALESCE(read_at, created_at) DESC').all(u.id);
    return { items: rows.map(row) };
  });

  app.get('/api/reading/stats', async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    const rows = db.prepare('SELECT site_id, SUM(is_read) AS read, COUNT(*) AS total FROM reading_items WHERE user_id = ? GROUP BY site_id').all(u.id);
    return { stats: Object.fromEntries(rows.map((r) => [r.site_id, { read: r.read, total: r.total }])) };
  });

  // Adds a page to the list (or updates it). isRead=true ticks it.
  app.post('/api/reading', async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    const url = normalizeUrl(req.body?.url);
    if (!url) return reply.code(400).send({ error: 'Geçerli bir link girin.' });
    // Links outside the site tabs (e.g. a YouTube video from the daily program) are kept under 'other'.
    const site = siteForUrl(url) || { id: 'other' };
    const title = String(req.body?.title || '').trim().slice(0, 300) || url;
    const isRead = req.body?.isRead ? 1 : 0;
    db.prepare(`
      INSERT INTO reading_items (user_id, site_id, url, title, is_read, read_at)
      VALUES (?, ?, ?, ?, ?, CASE WHEN ? = 1 THEN datetime('now') END)
      ON CONFLICT (user_id, url) DO UPDATE SET
        title = excluded.title,
        is_read = MAX(is_read, excluded.is_read),
        read_at = COALESCE(read_at, excluded.read_at)`)
      .run(u.id, site.id, url, title, isRead, isRead);
    return { item: row(db.prepare('SELECT * FROM reading_items WHERE user_id = ? AND url = ?').get(u.id, url)) };
  });

  app.patch('/api/reading/:id', async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    const isRead = req.body?.isRead ? 1 : 0;
    const r = db.prepare(`UPDATE reading_items SET is_read = ?, read_at = CASE WHEN ? = 1 THEN COALESCE(read_at, datetime('now')) END WHERE id = ? AND user_id = ?`)
      .run(isRead, isRead, Number(req.params.id), u.id);
    if (!r.changes) return reply.code(404).send({ error: 'Bulunamadı.' });
    return { item: row(db.prepare('SELECT * FROM reading_items WHERE id = ?').get(Number(req.params.id))) };
  });

  app.delete('/api/reading/:id', async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    db.prepare('DELETE FROM reading_items WHERE id = ? AND user_id = ?').run(Number(req.params.id), u.id);
    return { ok: true };
  });
}
