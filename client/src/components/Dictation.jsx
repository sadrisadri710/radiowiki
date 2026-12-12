import { useEffect, useRef, useState } from 'react';
import { api, getToken } from '../api.js';

const BASE = window.radiowiki?.apiBase || '';
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

// Spoken punctuation commands (Turkish). Matched as whole words (Unicode-aware, so "noktasal" is untouched).
const W = (words) => new RegExp(`[ \\t]*(?<!\\p{L})(?:${words})(?!\\p{L})[ \\t]*`, 'giu');
const COMMANDS = [
  [W('yeni paragraf'), '\n\n'],
  [W('yeni satır|alt satır|satır başı'), '\n'],
  [W('iki nokta'), ': '],
  [W('noktalı virgül'), '; '],
  [W('nokta'), '. '],
  [W('virgül'), ', '],
  [W('parantez aç|aç parantez'), ' ('],
  [W('parantez kapat|parantez kapa|kapa parantez|kapat parantez'), ') '],
  [W('soru işareti'), '? '],
];

// Voice mode commands: "deşifre modu" starts writing, "bekleme modu" pauses it (the mic keeps listening).
const MODE_RE = /[ \t]*(?<!\p{L})(de[şs]ifre\s+mod(?:u|una\s+ge[çc])|bekleme\s+mod(?:u|una\s+ge[çc])|beklemeye\s+al)(?!\p{L})[.,!?]*[ \t]*/giu;

const REPORT_RE = /[ \t]*(?<!\p{L})rapor(?:u)?\s+oluştur(?!\p{L})[.,!?]*[ \t]*/iu;

/** Splits a transcript on mode commands. Returns the text spoken while active and the mode at the end. */
export function splitModes(text, active) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(MODE_RE)) {
    if (active) out.push(text.slice(last, m.index));
    active = /^de/i.test(m[1]);
    last = m.index + m[0].length;
  }
  if (active) out.push(text.slice(last));
  return { text: out.join(' ').replace(/\s{2,}/g, ' ').trim(), active };
}

export function applyCommands(text) {
  let s = ` ${text} `;
  for (const [re, rep] of COMMANDS) s = s.replace(re, rep);
  // Capitalise after sentence ends and line breaks inside the dictated text.
  s = s.replace(/([.?]\s+|\n)(\p{Ll})/gu, (_, a, b) => a + b.toLocaleUpperCase('tr-TR'));
  s = s.replace(/ +([.,;:?)])/g, '$1').replace(/\( +/g, '(');
  return s.replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n').replace(/ {2,}/g, ' ').replace(/^ +| +$/g, '');
}

// Inserts text into a textarea value at the cursor, adding spacing and a capital letter where needed.
export function insertAt(value, start, end, text) {
  const before = value.slice(0, start);
  const after = value.slice(end);
  const sentenceStart = /(^|[.?:!]\s*|\n\s*)$/.test(before);
  let piece = sentenceStart ? text.replace(/^\p{Ll}/u, (c) => c.toLocaleUpperCase('tr-TR')) : text;
  if (before && !/[\s(]$/.test(before) && !/^[\s.,;:)?]/.test(piece)) piece = ` ${piece}`;
  if (after && !/^[\s.,;:)?]/.test(after) && !/\s$/.test(piece)) piece = `${piece} `;
  return { value: before + piece + after, cursor: before.length + piece.length };
}

let serverConfig;
function getServerConfig() {
  serverConfig ||= api('/api/dictation/config').catch(() => ({ server: false }));
  return serverConfig;
}

const SILENCE_LEVEL = 0.015; // RMS below this counts as silence
const SILENCE_MS = 900;      // pause that ends a segment
const MAX_SEGMENT_MS = 20000;

/**
 * Microphone button. While on, it listens continuously in two modes:
 * "Deşifre modu" writes what is said; "Bekleme modu" ignores speech until "deşifre modu" is said again.
 * onText(text) is called with each finished piece of dictated text.
 * Uses the server's transcription service when configured (needed in the desktop app),
 * otherwise the browser's built-in speech recognition (Chrome/Edge).
 */
export default function DictationButton({ onText, onCommand, label = 'Dikte', big = true }) {
  const [mode, setMode] = useState(null); // 'server' | 'browser' | 'none'
  const [on, setOn] = useState(false);
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const onRef = useRef(false);
  const activeRef = useRef(true);
  const stopRef = useRef(null);
  const queueRef = useRef(Promise.resolve());
  const onTextRef = useRef(onText);
  onTextRef.current = onText;
  const onCommandRef = useRef(onCommand);
  onCommandRef.current = onCommand;

  useEffect(() => {
    getServerConfig().then((c) => {
      if (c.server) setMode('server');
      else if (SpeechRec && !window.radiowiki?.desktop) setMode('browser');
      else setMode('none');
    });
    return () => { onRef.current = false; stopRef.current?.(); };
  }, []);

  function handleTranscript(raw) {
    const { text, active: next } = splitModes(raw, activeRef.current);
    if (next !== activeRef.current) { activeRef.current = next; setActive(next); }
    // "rapor oluştur" runs the report command; text said before it is written first.
    const parts = text.split(REPORT_RE);
    parts.forEach((part, i) => {
      const out = part && applyCommands(part);
      if (out) onTextRef.current(out);
      if (i < parts.length - 1) onCommandRef.current?.('report');
    });
  }

  async function startServer() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    let rec, hadSpeech, silentFor, segStart;

    const send = (blob) => {
      queueRef.current = queueRef.current.then(async () => {
        setBusy(true);
        try {
          const fd = new FormData();
          fd.append('audio', blob, 'dikte.webm');
          const res = await fetch(`${BASE}/api/dictation/transcribe`, { method: 'POST', headers: { Authorization: `Bearer ${getToken()}` }, body: fd });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error);
          if (data.text) handleTranscript(data.text);
        } catch (e) { setError(e.message); }
        setBusy(false);
      });
    };

    const startSegment = () => {
      const chunks = [];
      const r = new MediaRecorder(stream);
      const speech = { v: false };
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        // Segments with no speech are dropped, so silence costs nothing.
        if (speech.v && chunks.length) send(new Blob(chunks, { type: r.mimeType || 'audio/webm' }));
        if (onRef.current) startSegment();
      };
      r.start();
      rec = r; hadSpeech = speech; silentFor = 0; segStart = Date.now();
    };

    const timer = setInterval(() => {
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) sum += v * v;
      const loud = Math.sqrt(sum / buf.length) > SILENCE_LEVEL;
      if (loud) { hadSpeech.v = true; silentFor = 0; } else silentFor += 100;
      const long = Date.now() - segStart > MAX_SEGMENT_MS;
      if (rec.state === 'recording' && hadSpeech.v && (silentFor >= SILENCE_MS || long)) rec.stop();
    }, 100);

    startSegment();
    stopRef.current = () => {
      clearInterval(timer);
      if (rec?.state === 'recording') rec.stop();
      setTimeout(() => { stream.getTracks().forEach((t) => t.stop()); ctx.close(); }, 300);
    };
  }

  function startBrowser() {
    let rec;
    const begin = () => {
      rec = new SpeechRec();
      rec.lang = 'tr-TR';
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (e) => {
        let live = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) handleTranscript(r[0].transcript);
          else live += r[0].transcript;
        }
        setInterim(live);
      };
      rec.onerror = (e) => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { onRef.current = false; setOn(false); }
        if (e.error !== 'no-speech' && e.error !== 'aborted') setError(`Dikte hatası: ${e.error}`);
      };
      // The browser ends recognition after a pause; restart while the mic is on.
      rec.onend = () => { setInterim(''); if (onRef.current) begin(); };
      rec.start();
    };
    begin();
    stopRef.current = () => { try { rec?.stop(); } catch { /* already stopped */ } };
  }

  async function toggle() {
    setError('');
    if (onRef.current) {
      onRef.current = false; setOn(false); setInterim('');
      stopRef.current?.(); stopRef.current = null;
      return;
    }
    onRef.current = true; setOn(true);
    activeRef.current = true; setActive(true);
    try { mode === 'server' ? await startServer() : startBrowser(); } catch (e) {
      onRef.current = false; setOn(false);
      setError(`Mikrofon açılamadı: ${e.message}`);
    }
  }

  if (mode === null) return null;
  if (mode === 'none') {
    return <span className="muted small-text" title="Masaüstü uygulamasında dikte için sunucuya ELEVENLABS_API_KEY eklenmeli. Web sürümünde Chrome veya Edge kullanın.">Dikte kullanılamıyor</span>;
  }
  return (
    <span className={big ? 'dictation big' : 'dictation'}>
      <button type="button" className={`${big ? '' : 'small '}${on ? 'recording-btn' : 'secondary'}`} onClick={toggle}
        title='Açıkken "bekleme modu" deyince yazmayı durdurur, "deşifre modu" deyince devam eder.'>
        {on ? '■ Mikrofonu kapat' : `🎤 ${label}`}
      </button>
      {on && (
        <span className={active ? 'dict-mode active' : 'dict-mode standby'}>
          {active ? 'Deşifre modu' : 'Bekleme modu: "deşifre modu" deyin'}
        </span>
      )}
      {busy && <span className="muted small-text"> çevriliyor…</span>}
      {interim && active && <span className="muted small-text"> {interim}</span>}
      {error && <span className="error small-text"> {error}</span>}
    </span>
  );
}
