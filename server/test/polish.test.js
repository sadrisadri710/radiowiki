import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { buildApp } from '../src/app.js';
import { newToken } from '../src/security.js';
import { rulePolish } from '../src/polish.js';

test('rule-based polish fixes split terms, spoken numbers and groups by organ', () => {
  const out = rulePolish('karaciğer normal. parankim homojen. safra kesesinde on iki milimetre taş. dalak normal. safra kesesi duvarı dört milimetre. sağ tiroid lobda yirmi iki çarpı on beş milimetre hipo ekoik nodül ti rads dört. sıfır virgül beş santimetre kist');
  assert.match(out, /^Karaciğer normal\. Parankim homojen\.\n\nSafra kesesinde 12 mm taş\. Safra kesesi duvarı 4 mm\./);
  assert.match(out, /22x15 mm hipoekoik nodül TI-RADS 4/);
  assert.match(out, /0,5 cm kist\.$/);
});

test('polish endpoint: rules by default, local AI when configured, falls back on errors', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-pol-'));
  let calls = 0;
  const fetchImpl = async (url, opts) => {
    calls++;
    assert.match(url, /\/api\/chat$/);
    const body = JSON.parse(opts.body);
    assert.equal(body.model, 'test-model');
    if (calls === 2) return new Response('down', { status: 500 });
    return Response.json({ message: { content: 'BULGULAR:\nDüzenlenmiş rapor.' } });
  };
  const app = buildApp({ port: 0, host: '127.0.0.1', dataDir, clientDist: '/x', videoKey: crypto.randomBytes(32), faceMatchThreshold: 0.5, sessionDays: 7, defaultRetentionDays: 90, maxVideoBytes: 1024, consentVersion: 'v' },
    { logger: false, autoRefreshPool: false, fetchImpl });
  await app.ready();
  after(async () => { await app.close(); fs.rmSync(dataDir, { recursive: true, force: true }); delete process.env.OLLAMA_MODEL; });
  app.db.prepare("INSERT INTO users (id, email, name, password_hash, status, role) VALUES (1, 'a@x.com', 'a', 'x', 'active', 'user')").run();
  const token = newToken();
  app.db.prepare("INSERT INTO sessions (token, user_id, stage, expires_at) VALUES (?, 1, 'full', '2999-01-01')").run(token);
  const post = (payload) => app.inject({ method: 'POST', url: '/api/report/polish', payload, headers: { authorization: `Bearer ${token}` } });

  let r = await post({ text: 'dalak normal' });
  assert.equal(r.statusCode, 200);
  assert.deepEqual(JSON.parse(r.body), { text: 'Dalak normal.', provider: 'rules' });
  assert.equal((await post({ text: 'T.C. 12345678901 dalak normal' })).statusCode, 400);

  process.env.OLLAMA_MODEL = 'test-model';
  r = JSON.parse((await post({ text: 'dalak normal', template: 'BULGULAR:' })).body);
  assert.equal(r.provider, 'ollama');
  assert.equal(r.text, 'BULGULAR:\nDüzenlenmiş rapor.');
  r = JSON.parse((await post({ text: 'dalak normal' })).body);
  assert.equal(r.provider, 'rules');
  assert.match(r.note, /Yalnızca kural tabanlı/);
});
