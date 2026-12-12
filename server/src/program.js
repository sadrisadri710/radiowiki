import { SITES } from './sites.js';
import { normalizeUrl, siteForUrl } from './reading.js';
import { getSetting, setSetting, audit } from './db.js';

const MAX_PER_SITE = 5000;
const REFRESH_DAYS = 7;
const KINDS = ['article', 'video'];

export function initProgramTables(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS program_pool (
      id INTEGER PRIMARY KEY,
      site_id TEXT,
      url TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      kind TEXT NOT NULL,              -- article | video
      source TEXT NOT NULL,            -- sitemap | admin
      added_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS daily_picks (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      day TEXT NOT NULL,
      kind TEXT NOT NULL,
      url TEXT NOT NULL,
      title TEXT NOT NULL,
      site_id TEXT,
      UNIQUE (user_id, day, kind)
    );
  `);
}

// Calendar day in the app's time zone (default Türkiye), so the program changes at local midnight.
export function today(timeZone = process.env.APP_TIMEZONE || 'Europe/Istanbul', now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function titleFromUrl(url) {
  const slug = new URL(url).pathname.split('/').filter(Boolean).pop() || url;
  const words = decodeURIComponent(slug).replace(/-\d+$/, '').replace(/[-_]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function extractLocs(xml) {
  return [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)\s*(?:\]\]>)?\s*<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&'));
}

async function robotsAllows(fetchImpl, siteUrl, path) {
  try {
    const res = await fetchImpl(new URL('/robots.txt', siteUrl), { headers: { 'User-Agent': 'RadiowikiBot/0.1' } });
    if (!res.ok) return true;
    const lines = (await res.text()).split(/\r?\n/).map((l) => l.trim());
    let applies = false;
    for (const l of lines) {
      const [k, ...rest] = l.split(':');
      const v = rest.join(':').trim();
      if (/^user-agent$/i.test(k)) applies = v === '*' || /radiowiki/i.test(v);
      else if (applies && /^disallow$/i.test(k) && v && path.startsWith(v)) return false;
    }
    return true;
  } catch { return true; }
}

// Reads each site's public sitemap (links only) into the pool. Follows one level of sitemap index.
export async function refreshPool(db, fetchImpl = fetch, log = console) {
  const added = {};
  for (const site of SITES.filter((s) => s.sitemap)) {
    try {
      if (!(await robotsAllows(fetchImpl, site.url, new URL(site.sitemap).pathname))) { log.warn?.(`robots.txt disallows ${site.sitemap}`); continue; }
      const pattern = new RegExp(site.itemPattern);
      const get = async (u) => {
        const r = await fetchImpl(u, { headers: { 'User-Agent': 'RadiowikiBot/0.1' } });
        if (!r.ok) throw new Error(`${u}: HTTP ${r.status}`);
        return r.text();
      };
      const root = await get(site.sitemap);
      let locs = extractLocs(root);
      if (/<sitemapindex/i.test(root)) {
        const children = locs.slice(0, 20);
        locs = [];
        for (const c of children) locs.push(...extractLocs(await get(c)));
      }
      const urls = [...new Set(locs.map(normalizeUrl).filter((u) => u && pattern.test(u)))].slice(0, MAX_PER_SITE);
      const ins = db.prepare(`INSERT OR IGNORE INTO program_pool (site_id, url, title, kind, source) VALUES (?, ?, ?, ?, 'sitemap')`);
      let n = 0;
      for (const u of urls) n += ins.run(site.id, u, titleFromUrl(u), site.kind || 'article').changes;
      added[site.id] = n;
    } catch (err) {
      log.warn?.(`sitemap refresh failed for ${site.id}: ${err.message}`);
      added[site.id] = 'error';
    }
  }
  setSetting(db, 'pool_refreshed_at', new Date().toISOString());
  audit(db, null, 'pool_refreshed', JSON.stringify(added), null);
  return added;
}

export function poolNeedsRefresh(db) {
  const last = getSetting(db, 'pool_refreshed_at', null);
  return !last || Date.now() - new Date(last).getTime() > REFRESH_DAYS * 86_400_000;
}

function pickOne(rows, rnd) {
  return rows.length ? rows[Math.floor(rnd() * rows.length)] : null;
}

// Returns today's picks for a user, choosing them once per day and keeping them all day.
export function dailyPicks(db, userId, day = today(), rnd = Math.random) {
  const existing = db.prepare('SELECT * FROM daily_picks WHERE user_id = ? AND day = ?').all(userId, day);
  const have = new Set(existing.map((p) => p.kind));
  for (const kind of KINDS) {
    if (have.has(kind)) continue;
    // Candidates: pool items + (articles only) the user's own unread list,
    // minus anything already read or picked for this user before.
    const pool = db.prepare(`
      SELECT url, title, site_id FROM program_pool p
      WHERE kind = ?
        AND NOT EXISTS (SELECT 1 FROM reading_items r WHERE r.user_id = ? AND r.url = p.url AND r.is_read = 1)
        AND NOT EXISTS (SELECT 1 FROM daily_picks d WHERE d.user_id = ? AND d.url = p.url)`).all(kind, userId, userId);
    const own = kind === 'article' ? db.prepare(`
      SELECT url, title, site_id FROM reading_items r
      WHERE user_id = ? AND is_read = 0
        AND NOT EXISTS (SELECT 1 FROM daily_picks d WHERE d.user_id = ? AND d.url = r.url)`).all(userId, userId) : [];
    const choice = pickOne([...pool, ...own], rnd);
    if (choice) {
      db.prepare('INSERT OR IGNORE INTO daily_picks (user_id, day, kind, url, title, site_id) VALUES (?, ?, ?, ?, ?, ?)')
        .run(userId, day, kind, choice.url, choice.title, choice.site_id);
    }
  }
  return db.prepare(`
    SELECT d.*, COALESCE(r.is_read, 0) AS is_read, r.id AS reading_id FROM daily_picks d
    LEFT JOIN reading_items r ON r.user_id = d.user_id AND r.url = d.url
    WHERE d.user_id = ? AND d.day = ? ORDER BY d.kind`).all(userId, day);
}

export function registerProgramRoutes(app, db, { requireUser, requireAdmin }) {
  const out = (p) => ({ id: p.id, day: p.day, kind: p.kind, url: p.url, title: p.title, siteId: p.site_id, isRead: !!p.is_read, readingId: p.reading_id ?? null });

  app.get('/api/program/today', async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    const day = today();
    return { day, picks: dailyPicks(db, u.id, day).map(out) };
  });

  app.get('/api/program/history', async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    const rows = db.prepare(`
      SELECT d.*, COALESCE(r.is_read, 0) AS is_read, r.id AS reading_id FROM daily_picks d
      LEFT JOIN reading_items r ON r.user_id = d.user_id AND r.url = d.url
      WHERE d.user_id = ? AND d.day < ? ORDER BY d.day DESC, d.kind LIMIT 60`).all(u.id, today());
    return { picks: rows.map(out) };
  });

  app.get('/api/admin/pool', async (req, reply) => {
    if (!requireAdmin(req, reply)) return;
    const counts = db.prepare('SELECT site_id, kind, source, COUNT(*) AS n FROM program_pool GROUP BY site_id, kind, source').all();
    const manual = db.prepare("SELECT id, site_id, url, title, kind, added_at FROM program_pool WHERE source = 'admin' ORDER BY id DESC").all();
    return { counts, manual, refreshedAt: getSetting(db, 'pool_refreshed_at', null) };
  });

  app.post('/api/admin/pool', async (req, reply) => {
    const admin = requireAdmin(req, reply);
    if (!admin) return;
    const url = normalizeUrl(req.body?.url);
    const kind = req.body?.kind;
    if (!url) return reply.code(400).send({ error: 'Geçerli bir link girin.' });
    if (!KINDS.includes(kind)) return reply.code(400).send({ error: 'Tür makale ya da video olmalı.' });
    const title = String(req.body?.title || '').trim().slice(0, 300) || titleFromUrl(url);
    const site = siteForUrl(url);
    const r = db.prepare(`INSERT INTO program_pool (site_id, url, title, kind, source) VALUES (?, ?, ?, ?, 'admin')
      ON CONFLICT(url) DO UPDATE SET title = excluded.title, kind = excluded.kind, source = 'admin'`).run(site?.id ?? null, url, title, kind);
    audit(db, admin.id, 'pool_item_added', url, req.ip);
    return { ok: true, changes: r.changes };
  });

  app.delete('/api/admin/pool/:id', async (req, reply) => {
    const admin = requireAdmin(req, reply);
    if (!admin) return;
    db.prepare('DELETE FROM program_pool WHERE id = ?').run(Number(req.params.id));
    audit(db, admin.id, 'pool_item_removed', `pool:${req.params.id}`, req.ip);
    return { ok: true };
  });

  app.post('/api/admin/pool/refresh', async (req, reply) => {
    const admin = requireAdmin(req, reply);
    if (!admin) return;
    return { added: await refreshPool(db, app.fetchImpl, app.log) };
  });
}
