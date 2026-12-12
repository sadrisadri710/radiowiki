import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import fs from 'node:fs';
import path from 'node:path';
import { openDb, getSetting, setSetting, audit } from './db.js';
import {
  hashPassword, verifyPassword, newToken, writeEncrypted, readEncrypted, parseDescriptor, faceDistance,
} from './security.js';
import { SITES } from './sites.js';
import { registerReadingRoutes } from './reading.js';
import { registerReportRoutes } from './report.js';
import { registerPolishRoutes } from './polish.js';
import Anthropic from '@anthropic-ai/sdk';
import { registerResourceRoutes } from './resources.js';
import { registerDictationRoutes } from './dictation.js';
import { initProgramTables, registerProgramRoutes, refreshPool, poolNeedsRefresh } from './program.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONSENT_KINDS = ['terms', 'kvkk', 'biometric'];

export function buildApp(config, { logger = true, fetchImpl = fetch, autoRefreshPool = true, anthropicClient = null } = {}) {
  const app = Fastify({ logger, trustProxy: true });
  const db = openDb(config.dataDir);
  const videoDir = path.join(config.dataDir, 'videos');
  const key = config.videoKey;
  initProgramTables(db);
  app.decorate('db', db);
  app.decorate('fetchImpl', fetchImpl);
  app.decorate('anthropicClient', anthropicClient);

  app.register(multipart, { limits: { fileSize: config.maxVideoBytes, files: 1, fields: 20 } });

  // ---------- helpers ----------
  async function readMultipart(req) {
    const fields = {};
    let video = null;
    for await (const part of req.parts()) {
      if (part.type === 'file') {
        if (part.fieldname !== 'video') { await part.toBuffer(); continue; }
        const buf = await part.toBuffer();
        video = { buffer: buf, mime: part.mimetype };
      } else {
        fields[part.fieldname] = part.value;
      }
    }
    return { fields, video };
  }

  function storeVideo(userId, kind, video, ip, extra = {}) {
    const file = writeEncrypted(videoDir, video.buffer, key);
    db.prepare('INSERT INTO face_videos (user_id, kind, file, mime, distance, matched, ip) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(userId, kind, file, video.mime || 'video/webm', extra.distance ?? null, extra.matched ?? null, ip);
  }

  function createSession(userId, stage, minutes) {
    const token = newToken();
    const expires = new Date(Date.now() + minutes * 60_000).toISOString();
    db.prepare('INSERT INTO sessions (token, user_id, stage, expires_at) VALUES (?, ?, ?, ?)').run(token, userId, stage, expires);
    return token;
  }

  function sessionFrom(req, stage = 'full') {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!token) return null;
    const row = db.prepare(`SELECT s.token, s.stage, s.expires_at, u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`).get(token);
    if (!row || row.stage !== stage || new Date(row.expires_at) < new Date()) return null;
    return row;
  }

  const publicUser = (u) => ({ id: u.id, email: u.email, name: u.name, institution: u.institution, role: u.role, status: u.status });

  function requireUser(req, reply) {
    const s = sessionFrom(req);
    if (!s || s.status !== 'active') { reply.code(401).send({ error: 'Oturum geçersiz.' }); return null; }
    return s;
  }
  function requireAdmin(req, reply) {
    const s = requireUser(req, reply);
    if (!s) return null;
    if (s.role !== 'admin') { reply.code(403).send({ error: 'Yetkiniz yok.' }); return null; }
    return s;
  }

  // ---------- auth ----------
  app.get('/api/consent-version', async () => ({ version: config.consentVersion }));

  app.post('/api/auth/register', async (req, reply) => {
    if (!req.isMultipart()) return reply.code(400).send({ error: 'Form verisi bekleniyor.' });
    const { fields, video } = await readMultipart(req);
    const email = String(fields.email || '').trim().toLowerCase();
    const name = String(fields.name || '').trim();
    const password = String(fields.password || '');
    const institution = String(fields.institution || '').trim() || null;
    if (!EMAIL_RE.test(email) || !name) return reply.code(400).send({ error: 'Ad ve geçerli bir e-posta gerekli.' });
    if (password.length < 10) return reply.code(400).send({ error: 'Şifre en az 10 karakter olmalı.' });
    for (const k of CONSENT_KINDS) {
      if (fields[`consent_${k}`] !== 'true') return reply.code(400).send({ error: 'Tüm onay kutularının işaretlenmesi gerekiyor.' });
    }
    if (fields.consent_version !== config.consentVersion) return reply.code(409).send({ error: 'Onay metinleri güncellendi, sayfayı yenileyin.' });
    const descriptor = parseDescriptor(fields.descriptor);
    if (!descriptor || !video) return reply.code(400).send({ error: 'Yüz kaydı alınamadı, tekrar deneyin.' });
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) return reply.code(409).send({ error: 'Bu e-posta ile kayıtlı bir hesap var.' });

    const info = db.prepare('INSERT INTO users (email, name, institution, password_hash, face_descriptor) VALUES (?, ?, ?, ?, ?)')
      .run(email, name, institution, hashPassword(password), JSON.stringify(descriptor));
    const userId = Number(info.lastInsertRowid);
    for (const k of CONSENT_KINDS) {
      db.prepare('INSERT INTO consents (user_id, kind, version, ip) VALUES (?, ?, ?, ?)').run(userId, k, config.consentVersion, req.ip);
    }
    storeVideo(userId, 'signup', video, req.ip);
    audit(db, userId, 'register', `user:${userId}`, req.ip);
    return { ok: true, status: 'pending', message: 'Hesabınız oluşturuldu. Yönetici onayından sonra giriş yapabilirsiniz.' };
  });

  // Step 1: password. Returns a short-lived token that only allows the face step.
  app.post('/api/auth/login', async (req, reply) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      audit(db, user?.id, 'login_password_failed', email, req.ip);
      return reply.code(401).send({ error: 'E-posta veya şifre hatalı.' });
    }
    if (user.status === 'pending') return reply.code(403).send({ error: 'Hesabınız henüz yönetici tarafından onaylanmadı.' });
    if (user.status !== 'active') return reply.code(403).send({ error: 'Hesabınız aktif değil.' });
    return { faceToken: createSession(user.id, 'password_ok', 5) };
  });

  // Step 2: face. Every attempt's video is stored for admin review.
  app.post('/api/auth/face', async (req, reply) => {
    const pending = sessionFrom(req, 'password_ok');
    if (!pending) return reply.code(401).send({ error: 'Süre doldu, tekrar giriş yapın.' });
    const { fields, video } = await readMultipart(req);
    const descriptor = parseDescriptor(fields.descriptor);
    if (!descriptor || !video) return reply.code(400).send({ error: 'Yüz kaydı alınamadı, tekrar deneyin.' });
    const template = JSON.parse(pending.face_descriptor);
    const distance = faceDistance(descriptor, template);
    const matched = distance <= config.faceMatchThreshold;
    storeVideo(pending.id, 'login', video, req.ip, { distance, matched: matched ? 1 : 0 });
    audit(db, pending.id, matched ? 'login_face_ok' : 'login_face_failed', `distance:${distance.toFixed(3)}`, req.ip);
    if (!matched) return reply.code(401).send({ error: 'Yüz doğrulanamadı. Işığı iyi bir yerde tekrar deneyin.' });
    db.prepare('DELETE FROM sessions WHERE token = ?').run(pending.token);
    const token = createSession(pending.id, 'full', config.sessionDays * 24 * 60);
    return { token, user: publicUser(pending) };
  });

  app.post('/api/auth/logout', async (req) => {
    const s = sessionFrom(req);
    if (s) db.prepare('DELETE FROM sessions WHERE token = ?').run(s.token);
    return { ok: true };
  });

  app.get('/api/me', async (req, reply) => {
    const s = requireUser(req, reply);
    if (!s) return;
    return { user: publicUser(s) };
  });

  app.get('/api/sites', async (req, reply) => {
    if (!requireUser(req, reply)) return;
    return { sites: SITES };
  });

  registerReadingRoutes(app, db, requireUser);
  registerProgramRoutes(app, db, { requireUser, requireAdmin });
  registerReportRoutes(app, db, { requireUser });
  let claude;
  registerPolishRoutes(app, { requireUser, fetchImpl, getClaude: () => (claude ||= anthropicClient || new Anthropic()) });
  registerResourceRoutes(app, db, { requireUser, requireAdmin, dataDir: config.dataDir });
  registerDictationRoutes(app, db, { requireUser, fetchImpl });

  // ---------- admin ----------
  app.get('/api/admin/users', async (req, reply) => {
    if (!requireAdmin(req, reply)) return;
    const users = db.prepare(`
      SELECT u.id, u.email, u.name, u.institution, u.role, u.status, u.created_at,
        (SELECT COUNT(*) FROM face_videos v WHERE v.user_id = u.id) AS video_count,
        (SELECT COUNT(*) FROM face_videos v WHERE v.user_id = u.id AND v.kind = 'login' AND v.matched = 0) AS failed_logins
      FROM users u ORDER BY u.created_at DESC`).all();
    return { users };
  });

  app.post('/api/admin/users/:id/status', async (req, reply) => {
    const admin = requireAdmin(req, reply);
    if (!admin) return;
    const status = req.body?.status;
    if (!['active', 'rejected', 'disabled'].includes(status)) return reply.code(400).send({ error: 'Geçersiz durum.' });
    const id = Number(req.params.id);
    if (id === admin.id) return reply.code(400).send({ error: 'Kendi hesabınızın durumunu değiştiremezsiniz.' });
    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, id);
    if (status !== 'active') db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
    audit(db, admin.id, `user_${status}`, `user:${id}`, req.ip);
    return { ok: true };
  });

  app.get('/api/admin/users/:id/videos', async (req, reply) => {
    if (!requireAdmin(req, reply)) return;
    const videos = db.prepare('SELECT id, kind, mime, distance, matched, ip, created_at FROM face_videos WHERE user_id = ? ORDER BY created_at DESC')
      .all(Number(req.params.id));
    return { videos };
  });

  // Videos are fetched with the bearer token and played from a blob URL, so every view is logged.
  app.get('/api/admin/videos/:id', async (req, reply) => {
    const admin = requireAdmin(req, reply);
    if (!admin) return;
    const v = db.prepare('SELECT * FROM face_videos WHERE id = ?').get(Number(req.params.id));
    if (!v) return reply.code(404).send({ error: 'Video bulunamadı.' });
    audit(db, admin.id, 'video_viewed', `video:${v.id} user:${v.user_id}`, req.ip);
    reply.header('Cache-Control', 'no-store').type(v.mime);
    return readEncrypted(videoDir, v.file, key);
  });

  app.get('/api/admin/audit', async (req, reply) => {
    if (!requireAdmin(req, reply)) return;
    const rows = db.prepare(`SELECT a.*, u.email AS actor_email FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.id DESC LIMIT 500`).all();
    return { entries: rows };
  });

  app.get('/api/admin/settings', async (req, reply) => {
    if (!requireAdmin(req, reply)) return;
    return { retentionDays: Number(getSetting(db, 'video_retention_days', config.defaultRetentionDays)) };
  });

  app.put('/api/admin/settings', async (req, reply) => {
    const admin = requireAdmin(req, reply);
    if (!admin) return;
    const days = Number(req.body?.retentionDays);
    if (!Number.isInteger(days) || days < 1 || days > 3650) return reply.code(400).send({ error: 'Süre 1 ile 3650 gün arasında olmalı.' });
    setSetting(db, 'video_retention_days', days);
    audit(db, admin.id, 'retention_changed', `days:${days}`, req.ip);
    return { ok: true, retentionDays: days };
  });

  // ---------- retention ----------
  function purgeOldVideos() {
    const days = Number(getSetting(db, 'video_retention_days', config.defaultRetentionDays));
    const old = db.prepare(`SELECT id, file FROM face_videos WHERE created_at < datetime('now', ?)`).all(`-${days} days`);
    for (const v of old) {
      fs.rmSync(path.join(videoDir, path.basename(v.file)), { force: true });
      db.prepare('DELETE FROM face_videos WHERE id = ?').run(v.id);
    }
    db.prepare(`DELETE FROM sessions WHERE expires_at < ?`).run(new Date().toISOString());
    if (old.length) audit(db, null, 'videos_purged', `count:${old.length} days:${days}`, null);
    return old.length;
  }
  app.decorate('purgeOldVideos', purgeOldVideos);
  function maybeRefreshPool() {
    if (autoRefreshPool && poolNeedsRefresh(db)) refreshPool(db, fetchImpl, app.log).catch((e) => app.log.warn(e));
  }
  const timer = setInterval(() => { purgeOldVideos(); maybeRefreshPool(); }, 60 * 60_000);
  timer.unref();
  app.addHook('onReady', async () => { purgeOldVideos(); maybeRefreshPool(); });
  app.addHook('onClose', async () => { clearInterval(timer); db.close(); });

  // ---------- web client ----------
  if (fs.existsSync(config.clientDist)) {
    app.register(fastifyStatic, { root: config.clientDist });
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith('/api/')) return reply.code(404).send({ error: 'Bulunamadı.' });
      return reply.sendFile('index.html');
    });
  }

  return app;
}
