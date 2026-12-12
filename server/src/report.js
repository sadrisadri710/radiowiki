import Anthropic from '@anthropic-ai/sdk';
import { TEMPLATES, PHRASES } from './templates.js';
import { audit } from './db.js';

const MAX_INPUT = 12000;

const SYSTEM_PROMPT = `Sen Türkiye'de çalışan deneyimli bir radyoloğa rapor yazımında yardım eden bir asistansın.
Görevin, kullanıcının yazdığı bulguları kısa, standart Türkçe radyoloji raporu diline çevirmek.

Kurallar:
- Yalnızca kullanıcının verdiği bulguları kullan. Bulgu, ölçü, lokalizasyon veya tanı uydurma.
- Bir şablon verildiyse onun bölüm düzenini koru (TEKNİK, BULGULAR, SONUÇ). Kullanıcının bulgusu bir şablon cümlesiyle çelişiyorsa o cümleyi bulguyla değiştir. Çelişmeyen şablon cümlelerini aynen bırak.
- Şablon yoksa yalnızca kullanıcının bulgularından BULGULAR ve SONUÇ bölümleri yaz. Bahsedilmeyen yapılar için normal cümle ekleme.
- SONUÇ bölümünde patolojik bulguları önem sırasına göre kısa maddeler halinde özetle. Gerekiyorsa ayırıcı tanı ve öneri (ör. klinik korelasyon, kontrol inceleme) ekle, ama kesin tanı koyma.
- BI-RADS, TI-RADS, LI-RADS, Bosniak, Fleischner gibi sınıflamaları yalnızca gerekli bilgi bulgularda varsa kullan. Bilgi eksikse eksik olanı SONUÇ'un sonunda "Not:" satırında belirt.
- Kullanıcının belirsiz bıraktığı ve raporu değiştirecek bir nokta varsa (ör. taraf, ölçü) "[?]" ile işaretle.
- Sadece rapor metnini yaz. Giriş, açıklama veya markdown biçimlendirmesi (**, #) kullanma.`;

// Rough screen for direct patient identifiers. Reports must be drafted without them.
const PHI_PATTERNS = [
  { re: /\b[1-9]\d{10}\b/, label: 'T.C. kimlik numarası' },
  { re: /(?:\+90|\b0)\s?5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}\b/, label: 'telefon numarası' },
  { re: /\b(hasta\s*ad[ıi]|ad[ıi]\s*soyad[ıi]|protokol\s*(no|numaras[ıi]))\s*[:=]/i, label: 'hasta adı veya protokol numarası' },
];

export function findIdentifiers(text) {
  return PHI_PATTERNS.filter((p) => p.re.test(text)).map((p) => p.label);
}

export function registerReportRoutes(app, db, { requireUser }) {
  const model = process.env.CLAUDE_MODEL || 'claude-opus-5-5';
  const aiEnabled = () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
  let client;
  const getClient = () => (client ||= app.anthropicClient || new Anthropic());

  db.exec(`
    CREATE TABLE IF NOT EXISTS user_phrases (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      text TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS user_templates (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      modality TEXT NOT NULL,
      region TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  app.get('/api/report/templates', async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    const mine = db.prepare('SELECT id, name, modality, region, body FROM user_templates WHERE user_id = ? ORDER BY modality, region, name').all(u.id)
      .map((t) => ({ ...t, id: `u${t.id}`, own: true, phrases: [], category: 'Kişisel şablonlarım' }));
    const myPhrases = db.prepare('SELECT id, category, text FROM user_phrases WHERE user_id = ? ORDER BY category, id').all(u.id)
      .map((p) => ({ ...p, id: `p${p.id}`, own: true }));
    return {
      templates: [...mine, ...TEMPLATES],
      phrases: [...myPhrases, ...PHRASES.map((p, i) => ({ ...p, id: `b${i}` }))],
      aiEnabled: aiEnabled() || !!app.anthropicClient,
    };
  });

  app.post('/api/report/templates', async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    const { name, modality, region, body } = req.body || {};
    if (![name, modality, region, body].every((v) => typeof v === 'string' && v.trim())) return reply.code(400).send({ error: 'Ad, modalite, bölge ve metin gerekli.' });
    if (body.length > MAX_INPUT) return reply.code(400).send({ error: 'Şablon çok uzun.' });
    const ids = findIdentifiers(body);
    if (ids.length) return reply.code(400).send({ error: `Şablonda ${ids.join(', ')} olabilir. Kimlik bilgisi içermeyen bir şablon kaydedin.` });
    const r = db.prepare('INSERT INTO user_templates (user_id, name, modality, region, body) VALUES (?, ?, ?, ?, ?)').run(u.id, name.trim(), modality.trim(), region.trim(), body);
    return { id: `u${r.lastInsertRowid}` };
  });

  app.post('/api/report/phrases', async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    const text = String(req.body?.text || '').trim();
    const category = String(req.body?.category || '').trim() || 'Kişisel cümlelerim';
    if (!text || text.length > 2000) return reply.code(400).send({ error: 'Cümle boş ya da çok uzun.' });
    const ids = findIdentifiers(text);
    if (ids.length) return reply.code(400).send({ error: `Cümlede ${ids.join(', ')} olabilir.` });
    const r = db.prepare('INSERT INTO user_phrases (user_id, category, text) VALUES (?, ?, ?)').run(u.id, category.slice(0, 100), text);
    return { id: `p${r.lastInsertRowid}` };
  });

  app.delete('/api/report/phrases/:id', async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    db.prepare('DELETE FROM user_phrases WHERE id = ? AND user_id = ?').run(Number(String(req.params.id).replace(/^p/, '')), u.id);
    return { ok: true };
  });

  app.delete('/api/report/templates/:id', async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    db.prepare('DELETE FROM user_templates WHERE id = ? AND user_id = ?').run(Number(String(req.params.id).replace(/^u/, '')), u.id);
    return { ok: true };
  });

  // Streams the AI draft as plain text. Report text is not stored on the server.
  app.post('/api/report/draft', async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    if (!aiEnabled() && !app.anthropicClient) return reply.code(503).send({ error: 'Yapay zekâ desteği bu sunucuda açık değil (ANTHROPIC_API_KEY tanımlı değil).' });
    const findings = String(req.body?.findings || '').trim();
    const template = String(req.body?.template || '').trim();
    const modality = String(req.body?.modality || '').slice(0, 100);
    const region = String(req.body?.region || '').slice(0, 100);
    const clinical = String(req.body?.clinical || '').trim().slice(0, 1000);
    if (!findings) return reply.code(400).send({ error: 'Önce bulguları yazın.' });
    if (findings.length + template.length > MAX_INPUT) return reply.code(400).send({ error: 'Metin çok uzun.' });
    const ids = findIdentifiers(`${findings}\n${clinical}`);
    if (ids.length) return reply.code(400).send({ error: `Metinde ${ids.join(', ')} olabilir. Hasta kimlik bilgilerini silip tekrar deneyin.` });

    const userText = [
      modality || region ? `İnceleme: ${[modality, region].filter(Boolean).join(' – ')}` : null,
      clinical ? `Klinik bilgi: ${clinical}` : null,
      template ? `Şablon:\n<sablon>\n${template}\n</sablon>` : 'Şablon yok.',
      `Bulgularım:\n<bulgular>\n${findings}\n</bulgular>`,
      'Bu bulgulardan raporu yaz.',
    ].filter(Boolean).join('\n\n');

    audit(db, u.id, 'report_draft', `${modality} ${region}`.trim() || null, req.ip);

    const stream = getClient().beta.messages.stream({
      model,
      max_tokens: 8000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium' },
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userText }],
    });

    reply.raw.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
    req.raw.on('close', () => { if (!reply.raw.writableEnded) stream.abort(); });
    stream.on('text', (t) => reply.raw.write(t));
    try {
      const final = await stream.finalMessage();
      if (final.stop_reason === 'refusal') reply.raw.write('\n\n[Yapay zekâ bu isteği yanıtlamadı. Bulguları farklı ifade etmeyi deneyin.]');
      else if (final.stop_reason === 'max_tokens') reply.raw.write('\n\n[Taslak uzunluk sınırında kesildi.]');
    } catch (err) {
      if (err instanceof Anthropic.AuthenticationError) reply.raw.write('\n\n[Hata: API anahtarı geçersiz.]');
      else if (err instanceof Anthropic.RateLimitError) reply.raw.write('\n\n[Hata: Çok fazla istek. Biraz sonra tekrar deneyin.]');
      else if (err instanceof Anthropic.APIUserAbortError) { /* client left */ }
      else { app.log.error(err); reply.raw.write('\n\n[Hata: Taslak oluşturulamadı.]'); }
    }
    reply.raw.end();
    return reply;
  });
}
