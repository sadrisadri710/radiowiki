import { useEffect, useRef, useState } from 'react';
import { api, getToken } from '../api.js';

const BASE = window.radiowiki?.apiBase || '';
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

// Spoken punctuation commands (Turkish). Matched as whole words (Unicode-aware, so "noktasal" is untouched).
const W = (words) => new RegExp(`[ \\t]*(?<!\\p{L})(?:${words})(?!\\p{L})[ \\t]*`, 'giu');
const COMMANDS = [
  [W('yeni paragraf'), '\n\n'],
  [W('yeni satır|alt satır'), '\n'],
  [W('iki nokta'), ': '],
  [W('noktalı virgül'), '; '],
  [W('nokta'), '. '],
  [W('virgül'), ', '],
  [W('parantez aç'), ' ('],
  [W('parantez kapat'), ') '],
  [W('soru işareti'), '? '],
];

export function applyCommands(text) {
  let s = ` ${text} `;
  for (const [re, rep] of COMMANDS) s = s.replace(re, rep);
  // Capitalise after sentence ends and line breaks inside the dictated text.
  s = s.replace(/([.?]\s+|\n)(\p{Ll})/gu, (_, a, b) => a + b.toLocaleUpperCase('tr-TR'));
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

/**
 * Microphone button. onText(text) is called with each finished piece of dictated text.
 * Uses the server's transcription service when configured (needed in the desktop app),
 * otherwise the browser's built-in speech recognition (Chrome/Edge).
 */
export default function DictationButton({ onText, label = 'Dikte' }) {
  const [mode, setMode] = useState(null); // 'server' | 'browser' | 'none'
  const [state, setState] = useState('idle'); // idle | listening | processing
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const recRef = useRef(null);
  const chunksRef = useRef([]);

  useEffect(() => {
    getServerConfig().then((c) => {
      if (c.server) setMode('server');
      else if (SpeechRec && !window.radiowiki?.desktop) setMode('browser');
      else setMode('none');
    });
    return () => { try { recRef.current?.stop(); } catch { /* already stopped */ } };
  }, []);

  async function startServer() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const rec = new MediaRecorder(stream);
    chunksRef.current = [];
    rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
    rec.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      setState('processing');
      const fd = new FormData();
      fd.append('audio', new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' }), 'dikte.webm');
      try {
        const res = await fetch(`${BASE}/api/dictation/transcribe`, { method: 'POST', headers: { Authorization: `Bearer ${getToken()}` }, body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        if (data.text) onText(applyCommands(data.text));
      } catch (e) { setError(e.message); }
      setState('idle');
    };
    rec.start();
    recRef.current = rec;
    setState('listening');
  }

  function startBrowser() {
    const rec = new SpeechRec();
    rec.lang = 'tr-TR';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let live = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) onText(applyCommands(r[0].transcript));
        else live += r[0].transcript;
      }
      setInterim(live);
    };
    rec.onerror = (e) => { if (e.error !== 'no-speech' && e.error !== 'aborted') setError(`Dikte hatası: ${e.error}`); };
    rec.onend = () => { setState('idle'); setInterim(''); };
    rec.start();
    recRef.current = rec;
    setState('listening');
  }

  async function toggle() {
    setError('');
    if (state === 'listening') { recRef.current?.stop(); return; }
    try { mode === 'server' ? await startServer() : startBrowser(); } catch (e) { setError(`Mikrofon açılamadı: ${e.message}`); setState('idle'); }
  }

  if (mode === null) return null;
  if (mode === 'none') {
    return <span className="muted small-text" title="Masaüstü uygulamasında dikte için sunucuya ELEVENLABS_API_KEY eklenmeli. Web sürümünde Chrome veya Edge kullanın.">Dikte kullanılamıyor</span>;
  }
  return (
    <span className="dictation">
      <button type="button" className={state === 'listening' ? 'small recording-btn' : 'small secondary'} onClick={toggle} disabled={state === 'processing'}>
        {state === 'listening' ? '■ Durdur' : state === 'processing' ? 'Çevriliyor…' : `🎤 ${label}`}
      </button>
      {interim && <span className="muted small-text"> {interim}</span>}
      {error && <span className="error small-text"> {error}</span>}
    </span>
  );
}
