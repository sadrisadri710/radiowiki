// "Rapor oluştur": turns dictated text into a tidy report.
// 1) Free rule-based pass (always): fixes common speech-recognition splits in radiology terms,
//    spoken numbers and units, and groups sentences about the same organ into one paragraph.
// 2) Optional AI pass that also fixes misheard words and groups related findings:
//    - "ollama": a local model on the server machine (free, report text never leaves the machine)
//    - "claude": Anthropic API (paid; uses ANTHROPIC_API_KEY)
//    Chosen by POLISH_PROVIDER; default is ollama when OLLAMA_MODEL is set, otherwise rules only.
import { findIdentifiers } from './report.js';

const MAX_INPUT = 12000;

// ---------- rule-based pass ----------
const B = (s) => new RegExp(`(?<!\\p{L})(?:${s})(?!\\p{L})`, 'giu');

const TERM_FIXES = [
  [B('(hipo|hiper|izo|an)[ -](ekoik|ekojen|dens|intens|vasküler|attenüe)'), (m, a, b) => (a + b).toLocaleLowerCase('tr-TR')],
  [B('hetero[ -]jen'), 'heterojen'], [B('homo[ -]jen'), 'homojen'],
  [B('hepato[ -](megali|steatoz|splenomegali)'), (m, a) => `hepato${a.toLocaleLowerCase('tr-TR')}`],
  [B('spleno[ -]megali'), 'splenomegali'], [B('lenf[ -]adenopati'), 'lenfadenopati'], 
  [B('kole[ -](sistit|litiazis|dokolitiazis)'), (m, a) => `kole${a.toLocaleLowerCase('tr-TR')}`],
  [B('nefro[ -]litiazis'), 'nefrolitiazis'], [B('hidro[ -]nefroz'), 'hidronefroz'], [B('hidro[ -]üreteronefroz'), 'hidroüreteronefroz'],
  [B('pelvi[ -]?kal(?:i|ik)s?i[ -]?yel'), 'pelvikalisiyel'], [B('kortiko[ -]medüller'), 'kortikomedüller'],
[B('peri[ -](kolesistik|renal|hepatik|portal|vasküler)'), (m, a) => `peri${a.toLocaleLowerCase('tr-TR')}`],
  [B('intra[ -](hepatik|abdominal|parankimal|luminal)'), (m, a) => `intra${a.toLocaleLowerCase('tr-TR')}`],
  [B('ekstra[ -](hepatik|renal)'), (m, a) => `ekstra${a.toLocaleLowerCase('tr-TR')}`],
  [B('kalsifik[ -]asyon'), 'kalsifikasyon'], [B('kist[ -]ik'), 'kistik'], [B('septa[ -]syon'), 'septasyon'],
  [B('(ti|tı|bi|li|pi|o)[ -]?rads'), (m, a) => `${({ ti: 'TI', 'tı': 'TI', bi: 'BI', li: 'LI', pi: 'PI', o: 'O' })[a.toLocaleLowerCase('tr-TR')]}-RADS`],
  [B('bosnyak|bozniak'), 'Bosniak'], [B('dopler|doppler'), 'Doppler'],
  [B('be te|bete'), 'BT'], [B('em ar|emar'), 'MR'],
  [B('vena kava inferior|vena kava inferiyor'), 'vena kava inferior'],
];

const ONES = { sıfır: 0, bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, yedi: 7, sekiz: 8, dokuz: 9 };
const TENS = { on: 10, yirmi: 20, otuz: 30, kırk: 40, elli: 50, altmış: 60, yetmiş: 70, seksen: 80, doksan: 90 };
const NUM_WORD = [...Object.keys(TENS), ...Object.keys(ONES), 'yüz'].join('|');
const NUM_RUN = new RegExp(`(?<!\\p{L})(?:${NUM_WORD})(?:\\s+(?:${NUM_WORD}))*(?!\\p{L})`, 'giu');

function wordsToNumber(run) {
  let total = 0;
  let cur = 0;
  for (const w of run.toLocaleLowerCase('tr-TR').split(/\s+/)) {
    if (w === 'yüz') { cur = (cur || 1) * 100; continue; }
    cur += TENS[w] ?? ONES[w] ?? 0;
  }
  return total + cur;
}

const UNIT = '(mm|cm|ml|cc|hu|cm/sn|m/sn)';

/** Converts spoken numbers next to units/measurements into digits. "on iki milimetre" -> "12 mm". */
function fixNumbers(s) {
  s = s.replace(B('milimetre'), 'mm').replace(B('santimetre|santim'), 'cm').replace(B('mililitre'), 'ml')
    .replace(B('hounsfield(?: ünitesi| unit)?'), 'HU').replace(B('santimetre bölü saniye|cm bölü saniye'), 'cm/sn');
  // Only convert number words that are part of a measurement, so "bir adet" or "iki taraflı" stay as words.
  const measure = new RegExp(`(?<!\\p{L})((?:${NUM_WORD})(?:\\s+(?:${NUM_WORD}))*)(?=\\s*(?:(?:virgül|,)\\s*(?:${NUM_WORD}|\\d)|x|çarpı|${UNIT}(?!\\p{L})))`, 'giu');
  s = s.replace(measure, (m) => String(wordsToNumber(m)));
  s = s.replace(new RegExp(`(\\d)\\s*(?:virgül|,)\\s*((?:${NUM_WORD})(?:\\s+(?:${NUM_WORD}))*)(?=\\s*(?:x|çarpı|${UNIT}))`, 'giu'), (m, a, b) => `${a},${wordsToNumber(b)}`);
  s = s.replace(new RegExp(`(?<=\\d\\s*(?:x|çarpı)\\s*)((?:${NUM_WORD})(?:\\s+(?:${NUM_WORD}))*)(?!\\p{L})`, 'giu'), (m) => String(wordsToNumber(m)));
  s = s.replace(/(\d)\s*(?:,|virgül)\s*(\d)(?=\s*(?:x|çarpı|mm|cm|ml|cc)(?!\p{L}))/giu, '$1,$2');
  // Grades and categories: "grade bir" -> "grade 1", "TI-RADS dört" -> "TI-RADS 4".
  s = s.replace(new RegExp(`((?:grade|derece|evre|tip|kategori|[A-Z]{1,2}-RADS|Bosniak)\\s+)((?:${NUM_WORD})(?:\\s+(?:${NUM_WORD}))*)(?!\\p{L})`, 'giu'), (m, a, b) => a + wordsToNumber(b));
  s = s.replace(/(\d+(?:,\d+)?)\s*(?:x|çarpı)\s*(?=\d)/giu, '$1x');
  return s.replace(new RegExp(`(\\d)\\s*${UNIT}(?!\\p{L})`, 'giu'), (m, d, u) => `${d} ${u.toLowerCase() === 'hu' ? 'HU' : u.toLowerCase()}`);
}

// Organ groups, in usual report order. A sentence goes to the first group whose keyword it mentions.
const ORGANS = [
  ['karaciğer', 'hepat', 'portal ven', 'hepatik ven', 'safra yol', 'koledok', 'intrahepatik'],
  ['safra kese', 'kolesist', 'kolelit'],
  ['pankreas', 'wirsung'],
  ['dalak', 'splen'],
  ['böbrek', 'renal', 'pelvikalis', 'üreter', 'hidronefroz', 'nefro'],
  ['sürrenal', 'adrenal'],
  ['mesane'],
  ['prostat', 'uterus', 'over', 'endometr', 'testis', 'skrotal'],
  ['aort', 'vena kava', 'damar', 'arter', 'trombüs', 'karotis'],
  ['lenf', 'lenfadenopati'],
  ['asit', 'serbest sıvı', 'mayi', 'koleksiyon'],
  ['tiroid', 'istmus', 'nodül'],
  ['akciğer', 'plevra', 'konsolidasyon', 'buzlu cam', 'bronş'],
  ['kalp', 'perikard', 'mediast'],
  ['beyin', 'serebral', 'serebell', 'ventrikül', 'kanama', 'hematom', 'iskemi', 'infarkt'],
  ['kemik', 'vertebra', 'fraktür', 'kırık', 'disk'],
];

function groupParagraphs(text) {
  const blocks = text.split(/\n{2,}/);
  return blocks.map((block) => {
    const sentences = block.replace(/\n/g, ' ').match(/[^.!?]+[.!?]*/g)?.map((x) => x.trim()).filter(Boolean) || [];
    if (sentences.length < 3) return block.trim();
    const groups = new Map();
    let prev = null;
    for (const sentence of sentences) {
      const low = sentence.toLocaleLowerCase('tr-TR');
      const idx = ORGANS.findIndex((keys) => keys.some((k) => low.includes(k)));
      // A sentence that names no organ continues the previous one (e.g. "Parankim ekosu homojen.").
      const key = idx === -1 ? (prev ?? `other${groups.size}`) : `organ${idx}`;
      prev = key;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(sentence);
    }
    return [...groups.values()].map((g) => g.join(' ')).join('\n\n');
  }).filter(Boolean).join('\n\n');
}

export function rulePolish(text) {
  let s = text.replace(/\r/g, '');
  for (const [re, rep] of TERM_FIXES) s = s.replace(re, rep);
  s = fixNumbers(s);
  s = s.replace(/[ \t]+([.,;:)])/g, '$1').replace(/\( +/g, '(').replace(/[ \t]{2,}/g, ' ');
  s = s.split('\n').map((l) => l.trim()).join('\n');
  // Sentence case after full stops and at line starts.
  s = s.replace(/(^|[.?!]\s+|\n)(\p{Ll})/gu, (m, a, b) => a + b.toLocaleUpperCase('tr-TR'));
  // End each sentence-like line with a full stop.
  s = s.split('\n').map((l) => (l && !/[.!?:]$/.test(l) && !/^[A-ZÇĞİÖŞÜ\s]+:?$/.test(l) ? `${l}.` : l)).join('\n');
  return groupParagraphs(s).trim();
}

// ---------- AI pass ----------
const POLISH_PROMPT = `Sen Türkçe radyoloji raporlarını düzenleyen bir asistansın. Sana konuşma tanıma ile dikte edilmiş bir metin verilecek.
Görevlerin:
1. Ses tanıma hatalarını düzelt: yanlış duyulmuş tıbbi terimleri bağlama göre doğru terimle değiştir (ör. "hipo ekoik" -> "hipoekoik", "kole sistit" -> "kolesistit"), sayıları ve birimleri rakamla yaz (ör. "on iki milimetre" -> "12 mm").
2. Birbiriyle ilişkili patolojileri aynı paragrafta topla (ör. safra taşı, kese duvar kalınlaşması ve perikolesistik sıvı tek paragraf). Aynı organa ait bulgular bir arada olsun.
3. Standart rapor diliyle, kısa ve net cümlelerle yaz. Bir şablon verildiyse onun bölüm düzenini koru, dikte edilen bulguyla çelişen şablon cümlesini değiştir, çelişmeyenleri aynen bırak.
Kurallar: Dikte edilmeyen bulgu, ölçü, taraf veya tanı ekleme. Emin olamadığın bir kelimeyi "[?]" ile işaretle. Sadece rapor metnini yaz, açıklama veya markdown kullanma.`;

function buildUserText({ text, template, clinical }) {
  return [
    clinical ? `Klinik bilgi: ${clinical}` : null,
    template ? `Şablon:\n<sablon>\n${template}\n</sablon>` : 'Şablon yok.',
    `Dikte edilen metin:\n<dikte>\n${text}\n</dikte>`,
    'Raporu düzenle.',
  ].filter(Boolean).join('\n\n');
}

export function polishProvider() {
  const p = (process.env.POLISH_PROVIDER || '').toLowerCase();
  if (p) return p;
  return process.env.OLLAMA_MODEL ? 'ollama' : 'rules';
}

async function ollamaPolish(input, fetchImpl) {
  const url = (process.env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/$/, '');
  const res = await fetchImpl(`${url}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.OLLAMA_MODEL || 'gemma3:4b',
      stream: false,
      options: { temperature: 0.2 },
      messages: [{ role: 'system', content: POLISH_PROMPT }, { role: 'user', content: buildUserText(input) }],
    }),
    signal: AbortSignal.timeout(180000),
  });
  if (!res.ok) throw new Error(`Yerel yapay zekâ yanıt vermedi (${res.status}). Ollama çalışıyor mu?`);
  const data = await res.json();
  return String(data.message?.content || '').trim();
}

async function claudePolish(input, client) {
  const stream = client.beta.messages.stream({
    model: process.env.CLAUDE_MODEL || 'claude-opus-5-5',
    max_tokens: 8000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low' },
    system: POLISH_PROMPT,
    messages: [{ role: 'user', content: buildUserText(input) }],
  });
  const msg = await stream.finalMessage();
  if (msg.stop_reason === 'refusal') throw new Error('Yapay zekâ bu metni düzenlemeyi reddetti.');
  return msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
}

export function registerPolishRoutes(app, { requireUser, getClaude, fetchImpl = fetch }) {
  app.get('/api/report/polish/config', async (req, reply) => {
    if (!requireUser(req, reply)) return;
    return { provider: polishProvider() };
  });

  // Body: { text, template?, clinical? }. Returns { text, provider, note? }. Nothing is stored.
  app.post('/api/report/polish', async (req, reply) => {
    if (!requireUser(req, reply)) return;
    const text = String(req.body?.text || '').trim();
    const template = String(req.body?.template || '').trim();
    const clinical = String(req.body?.clinical || '').trim().slice(0, 1000);
    if (!text) return reply.code(400).send({ error: 'Önizlemede düzenlenecek metin yok.' });
    if (text.length + template.length > MAX_INPUT) return reply.code(400).send({ error: 'Metin çok uzun.' });
    const ids = findIdentifiers(`${text}\n${clinical}`);
    if (ids.length) return reply.code(400).send({ error: `Metinde ${ids.join(', ')} olabilir. Hasta kimlik bilgilerini silip tekrar deneyin.` });

    const ruled = rulePolish(text);
    const provider = polishProvider();
    if (provider === 'rules') return { text: ruled, provider };
    try {
      const input = { text: ruled, template, clinical };
      const out = provider === 'claude' ? await claudePolish(input, getClaude()) : await ollamaPolish(input, fetchImpl);
      if (!out) throw new Error('Yapay zekâ boş yanıt verdi.');
      return { text: out, provider };
    } catch (err) {
      req.log.warn({ err: err.message }, 'polish AI pass failed');
      return { text: ruled, provider: 'rules', note: `Yapay zekâ düzenlemesi yapılamadı (${err.message}). Yalnızca kural tabanlı düzeltme uygulandı.` };
    }
  });
}
