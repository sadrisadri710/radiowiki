import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { buildApp } from '../src/app.js';
import { newToken } from '../src/security.js';
import { TEMPLATES, PHRASES } from '../src/templates.js';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-res-'));
const cfg = {
  port: 0, host: '127.0.0.1', dataDir, clientDist: '/nonexistent', videoKey: crypto.randomBytes(32),
  faceMatchThreshold: 0.5, sessionDays: 7, defaultRetentionDays: 90, maxVideoBytes: 1024, consentVersion: 'v',
};
let app;
const tokens = {};
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');

async function upload(who, fields, body = PDF) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  fd.append('file', new Blob([body], { type: 'application/pdf' }), 'x.pdf');
  const res = new Response(fd);
  return app.inject({
    method: 'POST', url: '/api/resources', payload: Buffer.from(await res.arrayBuffer()),
    headers: { 'content-type': res.headers.get('content-type'), authorization: `Bearer ${tokens[who]}` },
  });
}
const get = (who, url) => app.inject({ url, headers: { authorization: `Bearer ${tokens[who]}` } });

before(async () => {
  app = buildApp(cfg, { logger: false, autoRefreshPool: false });
  await app.ready();
  for (const [id, name, role] of [[1, 'admin', 'admin'], [2, 'ayse', 'user'], [3, 'mehmet', 'user']]) {
    app.db.prepare("INSERT INTO users (id, email, name, password_hash, status, role) VALUES (?, ?, ?, 'x', 'active', ?)").run(id, `${name}@x.com`, name, role);
    tokens[name] = newToken();
    app.db.prepare("INSERT INTO sessions (token, user_id, stage, expires_at) VALUES (?, ?, 'full', '2999-01-01')").run(tokens[name], id);
  }
});
after(async () => { await app.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });

test('PDF needs admin approval before others see it', async () => {
  const up = await upload('ayse', { title: 'Fleischner rehberi', category: 'Toraks', rights: 'true' });
  assert.equal(up.statusCode, 200, up.body);
  assert.equal(up.json().status, 'pending');
  const id = up.json().id;

  assert.equal((await get('ayse', '/api/resources')).json().resources.length, 1); // own pending visible
  assert.equal((await get('mehmet', '/api/resources')).json().resources.length, 0);
  assert.equal((await get('mehmet', `/api/resources/${id}/file`)).statusCode, 404);

  const queue = (await get('admin', '/api/admin/resources')).json().resources;
  assert.equal(queue[0].status, 'pending');
  const ok = await app.inject({ method: 'POST', url: `/api/admin/resources/${id}/review`, headers: { authorization: `Bearer ${tokens.admin}` }, payload: { status: 'approved' } });
  assert.equal(ok.statusCode, 200);

  const seen = (await get('mehmet', '/api/resources')).json().resources;
  assert.equal(seen.length, 1);
  const file = await get('mehmet', `/api/resources/${id}/file`);
  assert.equal(file.statusCode, 200);
  assert.ok(file.rawPayload.subarray(0, 5).equals(Buffer.from('%PDF-')));
  // a regular user cannot delete someone else's approved file
  assert.equal((await app.inject({ method: 'DELETE', url: `/api/resources/${id}`, headers: { authorization: `Bearer ${tokens.mehmet}` } })).statusCode, 403);
});

test('non-PDF and missing rights confirmation are rejected', async () => {
  assert.equal((await upload('ayse', { title: 'x', category: 'Diğer', rights: 'true' }, Buffer.from('not a pdf'))).statusCode, 400);
  assert.equal((await upload('ayse', { title: 'x', category: 'Diğer' })).statusCode, 400);
});

test('admin uploads are published directly', async () => {
  const up = await upload('admin', { title: 'BI-RADS atlası', category: 'Meme', rights: 'true' });
  assert.equal(up.json().status, 'approved');
});

test('imported template library is well formed', () => {
  const ids = new Set();
  for (const t of TEMPLATES) {
    assert.ok(t.id && t.category && t.modality && t.region && t.name && t.body, t.id);
    assert.ok(!ids.has(t.id), `duplicate ${t.id}`);
    ids.add(t.id);
  }
  assert.ok(TEMPLATES.length >= 50);
  assert.ok(PHRASES.every((p) => p.category && p.text));
});

test('large PDFs stream to disk; signed links and range requests work', async () => {
  const big = Buffer.concat([PDF, crypto.randomBytes(300 * 1024)]); // bigger than the 1 KB video limit in this config
  const up = await upload('admin', { title: 'Kitap', category: 'Abdomen', rights: 'true', size: String(big.length) }, big);
  assert.equal(up.statusCode, 200, up.body);
  const { id } = JSON.parse(up.body);
  assert.equal((await app.inject({ url: `/api/resources/${id}/file` })).statusCode, 401);
  const link = JSON.parse((await get('mehmet', `/api/resources/${id}/link`)).body);
  assert.equal(link.size, big.length);
  const whole = await app.inject({ url: link.url });
  assert.equal(whole.statusCode, 200);
  assert.equal(whole.rawPayload.length, big.length);
  const part = await app.inject({ url: link.url, headers: { range: 'bytes=0-4' } });
  assert.equal(part.statusCode, 206);
  assert.equal(part.body, '%PDF-');
  assert.equal(part.headers['content-range'], `bytes 0-4/${big.length}`);
  const forged = await app.inject({ url: link.url.replace(/sig=[^&]+/, 'sig=abc') });
  assert.equal(forged.statusCode, 401);
  const notPdf = await upload('ayse', { title: 'x', category: 'Diğer', rights: 'true' }, Buffer.from('hello world'));
  assert.equal(notPdf.statusCode, 400);
  assert.deepEqual(fs.readdirSync(path.join(dataDir, 'resources')).filter((f) => f.endsWith('.part')), []);
});
