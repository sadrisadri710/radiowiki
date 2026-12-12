import { audit } from './db.js';

// Radiology terms that bias speech recognition (ElevenLabs keyterms: max 50 chars, 5 words each).
const KEYTERMS = [
  'hipoekoik', 'hiperekoik', 'izoekoik', 'anekoik', 'hipodens', 'hiperdens', 'hiperintens', 'hipointens',
  'parankim', 'ekojenite', 'konsolidasyon', 'buzlu cam', 'plevral efüzyon', 'pnömotoraks', 'atelektazi',
  'lenfadenopati', 'hepatosteatoz', 'hepatomegali', 'splenomegali', 'koledok', 'pelvikaliksiyel',
  'hidronefroz', 'apendiks', 'difüzyon kısıtlılığı', 'gliotik', 'periventriküler', 'ekstrüzyon',
  'protrüzyon', 'foramen', 'TI-RADS', 'BI-RADS', 'LI-RADS', 'Bosniak', 'safenofemoral', 'safenopopliteal',
  'trifurkasyon', 'Valsalva', 'reflü', 'varikosel', 'epididim', 'adneksiyal', 'endometrium', 'myometrium',
  'aterom plağı', 'stenoz', 'oklüzyon', 'tromboembolik', 'mediasten', 'subsegmental', 'kalsifikasyon',
];

// Server-side transcription for the desktop app (Electron has no built-in speech service).
// Uses ElevenLabs Scribe when ELEVENLABS_API_KEY is set. Audio is not stored.
export function registerDictationRoutes(app, db, { requireUser, fetchImpl }) {
  const enabled = () => !!process.env.ELEVENLABS_API_KEY;

  app.get('/api/dictation/config', async (req, reply) => {
    if (!requireUser(req, reply)) return;
    return { server: enabled() };
  });

  app.post('/api/dictation/transcribe', async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    if (!enabled()) return reply.code(503).send({ error: 'Sunucuda dikte servisi ayarlı değil (ELEVENLABS_API_KEY).' });
    let audio = null;
    for await (const part of req.parts({ limits: { fileSize: 25 * 1024 * 1024, files: 1 } })) {
      if (part.type === 'file') audio = { buffer: await part.toBuffer(), mime: part.mimetype };
    }
    if (!audio || audio.buffer.length < 1000) return reply.code(400).send({ error: 'Ses kaydı çok kısa.' });

    const form = new FormData();
    form.append('model_id', process.env.ELEVENLABS_STT_MODEL || 'scribe_v2');
    form.append('language_code', 'tur');
    form.append('tag_audio_events', 'false');
    for (const k of KEYTERMS) form.append('keyterms', k);
    form.append('file', new Blob([audio.buffer], { type: audio.mime || 'audio/webm' }), 'dikte.webm');

    const res = await fetchImpl('https://api.elevenlabs.io/v1/speech-to-text', {
      method: 'POST', headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY }, body: form,
    });
    audit(db, u.id, 'dictation', `bytes:${audio.buffer.length}`, req.ip);
    if (!res.ok) {
      app.log.warn(`dictation failed: HTTP ${res.status} ${await res.text().catch(() => '')}`);
      return reply.code(502).send({ error: 'Ses metne çevrilemedi. Tekrar deneyin.' });
    }
    const data = await res.json();
    return { text: String(data.text || '').trim() };
  });
}
