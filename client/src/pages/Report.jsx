import { useEffect, useMemo, useRef, useState } from 'react';
import { api, getToken } from '../api.js';

const BASE = window.radiowiki?.apiBase || '';

export default function Report() {
  const [templates, setTemplates] = useState([]);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [modality, setModality] = useState('');
  const [selected, setSelected] = useState(null);
  const [clinical, setClinical] = useState('');
  const [findings, setFindings] = useState('');
  const [report, setReport] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const abortRef = useRef(null);

  const load = () => api('/api/report/templates').then((r) => { setTemplates(r.templates); setAiEnabled(r.aiEnabled); });
  useEffect(() => { load(); }, []);

  const modalities = useMemo(() => [...new Set(templates.map((t) => t.modality))], [templates]);
  const shown = templates.filter((t) => !modality || t.modality === modality);

  function choose(t) {
    if (report.trim() && report !== selected?.body && !window.confirm('Rapor alanındaki metin şablonla değiştirilecek. Devam edilsin mi?')) return;
    setSelected(t);
    setReport(t.body);
    setMsg('');
  }

  function addPhrase(p) { setFindings((f) => (f.trim() ? `${f.trim()}\n${p}` : p)); }

  async function draft() {
    setMsg(''); setBusy(true); setReport('');
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const res = await fetch(`${BASE}/api/report/draft`, {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify({ modality: selected?.modality, region: selected?.region, template: selected?.body || '', clinical, findings }),
      });
      if (!res.ok) { setMsg((await res.json()).error || 'Taslak oluşturulamadı.'); return; }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let text = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        text += dec.decode(value, { stream: true });
        setReport(text);
      }
    } catch (err) {
      if (err.name !== 'AbortError') setMsg(err.message);
    } finally { setBusy(false); abortRef.current = null; }
  }

  async function copy() {
    await navigator.clipboard.writeText(report);
    setMsg('Rapor panoya kopyalandı.');
  }

  async function saveTemplate() {
    const name = window.prompt('Şablon adı:');
    if (!name) return;
    const mod = window.prompt('Modalite (ör. BT, MR, US):', selected?.modality || '');
    if (!mod) return;
    const reg = window.prompt('Bölge:', selected?.region || '');
    if (!reg) return;
    try {
      await api('/api/report/templates', { method: 'POST', body: { name, modality: mod, region: reg, body: report } });
      setMsg('Şablon kaydedildi.');
      load();
    } catch (err) { setMsg(err.message); }
  }

  async function removeTemplate(t) {
    if (!window.confirm(`"${t.name}" silinsin mi?`)) return;
    await api(`/api/report/templates/${t.id}`, { method: 'DELETE' });
    if (selected?.id === t.id) setSelected(null);
    load();
  }

  return (
    <div className="report">
      <aside className="templates">
        <h3>Şablonlar</h3>
        <select value={modality} onChange={(e) => setModality(e.target.value)}>
          <option value="">Tüm modaliteler</option>
          {modalities.map((m) => <option key={m}>{m}</option>)}
        </select>
        <ul>
          {shown.map((t) => (
            <li key={t.id} className={selected?.id === t.id ? 'active' : ''}>
              <a href="#" onClick={(e) => { e.preventDefault(); choose(t); }}>{t.name}</a>
              {t.own && <button className="link" title="Sil" onClick={() => removeTemplate(t)}>×</button>}
              <div className="muted small-text">{t.modality} · {t.region}{t.own ? ' · kişisel' : ''}</div>
            </li>
          ))}
        </ul>
      </aside>

      <section className="inputs">
        <p className="warning">Hasta adı, T.C. kimlik no, protokol no gibi kimlik bilgilerini yazmayın. Taslak yalnızca öneridir; raporun son hali hekim sorumluluğundadır.</p>
        <label>Klinik bilgi (isteğe bağlı)
          <input value={clinical} onChange={(e) => setClinical(e.target.value)} placeholder="ör. Sağ alt kadran ağrısı, ateş" />
        </label>
        <label>Bulgularım
          <textarea rows={10} value={findings} onChange={(e) => setFindings(e.target.value)} placeholder="Bulguları kendi notlarınızla, kısa yazın. ör. sağ üst lob apikal 8 mm solid nodül, mediastende LAP yok" />
        </label>
        {selected?.phrases?.length > 0 && (
          <div className="phrases">
            <div className="muted small-text">Hazır bulgu cümleleri (tıklayınca eklenir, X'leri düzeltin):</div>
            {selected.phrases.map((p) => <button key={p} className="phrase" onClick={() => addPhrase(p)}>{p}</button>)}
          </div>
        )}
        <div className="row" style={{ justifyContent: 'flex-start' }}>
          {busy ? (
            <button className="secondary" onClick={() => abortRef.current?.abort()}>Durdur</button>
          ) : (
            <button disabled={!aiEnabled || !findings.trim()} onClick={draft} title={aiEnabled ? '' : 'Sunucuda yapay zekâ ayarlı değil'}>
              Yapay zekâ ile rapor taslağı oluştur
            </button>
          )}
          {!aiEnabled && <span className="muted small-text">Yapay zekâ bu sunucuda kapalı. Şablonlar kullanılabilir.</span>}
        </div>
      </section>

      <section className="output">
        <div className="row" style={{ justifyContent: 'space-between', marginTop: 0 }}>
          <h3>Rapor {selected && <span className="muted small-text">({selected.name})</span>}</h3>
          <div>
            <button className="small secondary" disabled={!report} onClick={saveTemplate}>Şablon olarak kaydet</button>
            <button className="small" disabled={!report} onClick={copy}>Kopyala</button>
          </div>
        </div>
        <textarea className="report-text" value={report} onChange={(e) => setReport(e.target.value)} placeholder="Soldan bir şablon seçin ya da bulgularınızdan taslak oluşturun. Metni burada düzenleyebilirsiniz." />
        {busy && <p className="hint">Taslak yazılıyor…</p>}
        {msg && <p className="hint">{msg}</p>}
      </section>
    </div>
  );
}
