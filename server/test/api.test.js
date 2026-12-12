import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { buildApp } from '../src/app.js';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-test-'));
const cfg = {
  port: 0, host: '127.0.0.1', dataDir, clientDist: '/nonexistent',
  videoKey: crypto.randomBytes(32), faceMatchThreshold: 0.5, sessionDays: 7,
  defaultRetentionDays: 90, maxVideoBytes: 1024 * 1024, consentVersion: 'v-test',
};
let app;
const face = Array.from({ length: 128 }, (_, i) => Math.sin(i) * 0.1);
const otherFace = face.map((x) => x + 0.1);
const VIDEO = Buffer.from('fake-webm-bytes');

async function multipart(url, fields, token) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  fd.append('video', new Blob([VIDEO], { type: 'video/webm' }), 'v.webm');
  const res = new Response(fd);
  const headers = { 'content-type': res.headers.get('content-type') };
  if (token) headers.authorization = `Bearer ${token}`;
  return app.inject({ method: 'POST', url, headers, payload: Buffer.from(await res.arrayBuffer()) });
}

const register = (email, extra = {}) => multipart('/api/auth/register', {
  name: 'Test', email, password: 'correct-horse', consent_terms: 'true', consent_kvkk: 'true',
  consent_biometric: 'true', consent_version: 'v-test', descriptor: JSON.stringify(face), ...extra,
});

async function fullLogin(email, descriptor = face) {
  const r1 = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'correct-horse' } });
  assert.equal(r1.statusCode, 200, r1.body);
  return multipart('/api/auth/face', { descriptor: JSON.stringify(descriptor) }, r1.json().faceToken);
}

before(async () => { app = buildApp(cfg, { logger: false, autoRefreshPool: false }); await app.ready(); });
after(async () => { await app.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });

test('registration requires all three consents', async () => {
  const r = await register('a@x.com', { consent_biometric: 'false' });
  assert.equal(r.statusCode, 400);
});

test('register, approve, face login, admin sees and plays videos', async () => {
  assert.equal((await register('admin@x.com')).statusCode, 200);
  assert.equal((await register('user@x.com')).statusCode, 200);
  assert.equal((await register('user@x.com')).statusCode, 409);

  // pending accounts cannot log in
  const pending = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email: 'user@x.com', password: 'correct-horse' } });
  assert.equal(pending.statusCode, 403);

  app.db.prepare("UPDATE users SET role='admin', status='active' WHERE email='admin@x.com'").run();
  const adminLogin = await fullLogin('admin@x.com');
  assert.equal(adminLogin.statusCode, 200, adminLogin.body);
  const adminToken = adminLogin.json().token;
  const auth = { authorization: `Bearer ${adminToken}` };

  const users = (await app.inject({ url: '/api/admin/users', headers: auth })).json().users;
  const u = users.find((x) => x.email === 'user@x.com');
  assert.equal(u.status, 'pending');
  assert.equal((await app.inject({ method: 'POST', url: `/api/admin/users/${u.id}/status`, headers: auth, payload: { status: 'active' } })).statusCode, 200);

  // wrong face is rejected but its video is still stored
  const bad = await fullLogin('user@x.com', otherFace);
  assert.equal(bad.statusCode, 401);
  const good = await fullLogin('user@x.com');
  assert.equal(good.statusCode, 200);

  const vids = (await app.inject({ url: `/api/admin/users/${u.id}/videos`, headers: auth })).json().videos;
  assert.equal(vids.length, 3); // signup + failed login + ok login
  assert.deepEqual(vids.map((v) => v.kind).sort(), ['login', 'login', 'signup']);

  const play = await app.inject({ url: `/api/admin/videos/${vids[0].id}`, headers: auth });
  assert.equal(play.statusCode, 200);
  assert.deepEqual(play.rawPayload, VIDEO);

  // stored file is encrypted
  const files = fs.readdirSync(path.join(dataDir, 'videos'));
  for (const f of files) assert.ok(!fs.readFileSync(path.join(dataDir, 'videos', f)).includes(VIDEO));

  const auditRows = (await app.inject({ url: '/api/admin/audit', headers: auth })).json().entries;
  assert.ok(auditRows.some((a) => a.action === 'video_viewed'));

  // regular user cannot reach admin endpoints
  const userAuth = { authorization: `Bearer ${good.json().token}` };
  assert.equal((await app.inject({ url: '/api/admin/users', headers: userAuth })).statusCode, 403);
  assert.equal((await app.inject({ url: '/api/sites', headers: userAuth })).statusCode, 200);
});

test('retention purges old videos', async () => {
  const before = app.db.prepare('SELECT COUNT(*) AS n FROM face_videos').get().n;
  app.db.prepare("UPDATE face_videos SET created_at = datetime('now', '-91 days') WHERE id = (SELECT MIN(id) FROM face_videos)").run();
  assert.equal(app.purgeOldVideos(), 1);
  assert.equal(app.db.prepare('SELECT COUNT(*) AS n FROM face_videos').get().n, before - 1);
});

test('reading list: add, tick, dedupe, per-user isolation', async () => {
  const login = await fullLogin('user@x.com');
  const auth = { authorization: `Bearer ${login.json().token}` };
  const add = (payload) => app.inject({ method: 'POST', url: '/api/reading', headers: auth, payload });

  const a = await add({ url: 'https://radiopaedia.org/articles/appendicitis?utm_source=x#top', title: 'Appendicitis' });
  assert.equal(a.statusCode, 200, a.body);
  assert.equal(a.json().item.siteId, 'radiopaedia');
  assert.equal(a.json().item.url, 'https://radiopaedia.org/articles/appendicitis');
  assert.equal(a.json().item.isRead, false);

  // same page again, now marked read: one row, ticked
  const b = await add({ url: 'https://radiopaedia.org/articles/appendicitis', title: 'Appendicitis', isRead: true });
  assert.equal(b.json().item.id, a.json().item.id);
  assert.equal(b.json().item.isRead, true);

  assert.equal((await add({ url: 'https://example.com/x' })).json().item.siteId, 'other');
  assert.equal((await add({ url: 'ftp://example.com/x' })).statusCode, 400);
  assert.equal((await add({ url: 'https://www.imaios.com/en/e-anatomy/brain' })).json().item.siteId, 'imaios');

  const untick = await app.inject({ method: 'PATCH', url: `/api/reading/${a.json().item.id}`, headers: auth, payload: { isRead: false } });
  assert.equal(untick.json().item.isRead, false);

  const list = (await app.inject({ url: '/api/reading?site=radiopaedia', headers: auth })).json().items;
  assert.equal(list.length, 1);
  const stats = (await app.inject({ url: '/api/reading/stats', headers: auth })).json().stats;
  assert.deepEqual(stats.imaios, { read: 0, total: 1 });

  // admin cannot touch the user's item
  const admin = await fullLogin('admin@x.com');
  const adminAuth = { authorization: `Bearer ${admin.json().token}` };
  const other = await app.inject({ method: 'PATCH', url: `/api/reading/${a.json().item.id}`, headers: adminAuth, payload: { isRead: true } });
  assert.equal(other.statusCode, 404);
});
