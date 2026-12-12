import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { buildApp } from '../src/app.js';
import { findIdentifiers } from '../src/report.js';
import { newToken } from '../src/security.js';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-rep-'));
const cfg = {
  port: 0, host: '127.0.0.1', dataDir, clientDist: '/nonexistent', videoKey: crypto.randomBytes(32),
  faceMatchThreshold: 0.5, sessionDays: 7, defaultRetentionDays: 90, maxVideoBytes: 1024, consentVersion: 'v',
};
let app, auth, lastRequest;

// Fake SDK client: records the request and streams two text chunks.
const fakeClient = {
  beta: {
    messages: {
      stream(params) {
        lastRequest = params;
        const handlers = [];
        return {
          on(ev, fn) { if (ev === 'text') handlers.push(fn); return this; },
          abort() {},
          async finalMessage() {
            for (const h of handlers) { h('BULGULAR:\n'); h('Test raporu.'); }
            return { stop_reason: 'end_turn' };
          },
        };
      },
    },
  },
};

before(async () => {
  app = buildApp(cfg, { logger: false, autoRefreshPool: false, anthropicClient: fakeClient });
  await app.ready();
  app.db.prepare("INSERT INTO users (id, email, name, password_hash, status) VALUES (1, 'u@x.com', 'U', 'x', 'active')").run();
  const token = newToken();
  app.db.prepare("INSERT INTO sessions (token, user_id, stage, expires_at) VALUES (?, 1, 'full', '2999-01-01')").run(token);
  auth = { authorization: `Bearer ${token}` };
});
after(async () => { await app.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });

test('identifier screen', () => {
  assert.deepEqual(findIdentifiers('Sağ akciğerde 12 mm nodül'), []);
  assert.ok(findIdentifiers('TC 12345678901 olan hasta').length);
  assert.ok(findIdentifiers('Hasta adı: Ali Veli').length);
  assert.ok(findIdentifiers('tel 0532 123 45 67').length);
});

test('templates list includes built-ins and own templates', async () => {
  const add = await app.inject({ method: 'POST', url: '/api/report/templates', headers: auth, payload: { name: 'Benim', modality: 'US', region: 'Boyun', body: 'BULGULAR:\nNormal.' } });
  assert.equal(add.statusCode, 200);
  const r = (await app.inject({ url: '/api/report/templates', headers: auth })).json();
  assert.ok(r.templates.some((t) => t.id === 'bt-toraks'));
  assert.ok(r.templates.some((t) => t.own && t.name === 'Benim'));
  assert.equal(r.aiEnabled, true);
});

test('draft streams text and sends findings + template to the model', async () => {
  const res = await app.inject({ method: 'POST', url: '/api/report/draft', headers: auth, payload: { modality: 'BT', region: 'Toraks', findings: 'sağ üst lobda 8 mm nodül', template: 'BULGULAR:\nNormal.' } });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body, 'BULGULAR:\nTest raporu.');
  assert.equal(lastRequest.model, 'claude-opus-5-5');
  assert.equal(lastRequest.fallbacks, 'default');
  assert.match(lastRequest.messages[0].content, /8 mm nodül/);
  assert.match(lastRequest.messages[0].content, /<sablon>/);
});

test('draft refuses text with patient identifiers', async () => {
  const res = await app.inject({ method: 'POST', url: '/api/report/draft', headers: auth, payload: { findings: 'Hasta adı: Ayşe, sağ böbrekte taş' } });
  assert.equal(res.statusCode, 400);
});

test('dictation forwards audio to the speech service and returns text', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => { calls.push({ url, init }); return { ok: true, json: async () => ({ text: ' sağ böbrek normal ' }) }; };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-dict-'));
  const app2 = buildApp({ ...cfg, dataDir: dir }, { logger: false, autoRefreshPool: false, fetchImpl });
  await app2.ready();
  app2.db.prepare("INSERT INTO users (id, email, name, password_hash, status) VALUES (1, 'u@x.com', 'U', 'x', 'active')").run();
  app2.db.prepare("INSERT INTO sessions (token, user_id, stage, expires_at) VALUES ('t', 1, 'full', '2999-01-01')").run();
  process.env.ELEVENLABS_API_KEY = 'test-key';
  try {
    const fd = new FormData();
    fd.append('audio', new Blob([Buffer.alloc(4000)], { type: 'audio/webm' }), 'a.webm');
    const res = new Response(fd);
    const r = await app2.inject({ method: 'POST', url: '/api/dictation/transcribe', payload: Buffer.from(await res.arrayBuffer()),
      headers: { 'content-type': res.headers.get('content-type'), authorization: 'Bearer t' } });
    assert.equal(r.statusCode, 200, r.body);
    assert.equal(r.json().text, 'sağ böbrek normal');
    assert.equal(calls[0].url, 'https://api.elevenlabs.io/v1/speech-to-text');
    assert.equal(calls[0].init.headers['xi-api-key'], 'test-key');
    assert.equal(calls[0].init.body.get('language_code'), 'tur');
  } finally {
    delete process.env.ELEVENLABS_API_KEY;
    await app2.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
