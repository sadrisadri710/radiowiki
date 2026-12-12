import { useEffect, useMemo, useRef, useState } from 'react';
import { api, getToken } from '../api.js';
import DictationButton, { insertAt } from '../components/Dictation.jsx';

const BASE = window.radiowiki?.apiBase || '';
const norm = (s) => s.toLocaleLowerCase('tr-TR');

export default function Report() {
  const [templates, setTemplates] = useState([]);
  const [phrases, setPhrases] = useState([]);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState({});
  const [selected, setSelected] = useState(null);
  const [clinical, setClinical] = useState('');
  const [findings, setFindings] = useState('');
  const [report, setReport] = useState('');
  const [phraseCat, setPhraseCat] = useState('');
  const [phraseSearch, setPhraseSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState('');
  const [polishing, setPolishing] = useState(false);
  const [provider, setProvider] = useState('rules');
  const [undo, setUndo] = useState(null);
  const previewRef = useRef('');
  const reportValRef = useRef('');
  reportValRef.current = report;
  const [msg, setMsg] = useState('');
  const abortRef = useRef(null);
  const findingsRef = useRef(null);
  const reportRef = useRef(null);
  const lastFocus = useRef('report');

  const load = () => api('/api/report/templates').then((r) => { setTemplates(r.templates); setPhrases(r.phrases); setAiEnabled(r.aiEnabled); });
  useEffect(() => { load(); api('/api/report/polish/config').then((r) => setProvider(r.provider)).catch(() => {}); }, []);

  const updatePreview = (v) => { previewRef.current = v; setPreview(v); };
  function addToPreview(text) {
    const v = previewRef.current;
    updatePreview(insertAt(v, v.length, v.length, text).value);
  }

  // "Rapor oluştur": cleans up the dictated preview and puts it into the report.
  async function buildReport() {
    const text = previewRef.current.trim();
    if (!text) { setMsg('Önizlemede düzenlenecek metin yok.'); return; }
    setPolishing(true); setMsg('');
    const before = reportValRef.current;
    const base = before.trim() ? before : selected?.body || '';
    try {
      const r = await api('/api/report/polish', { method: 'POST', body: { text, template: base, clinical } });
      let next;
      if (r.provider === 'rules') {
        // The rule-based pass only tidies the dictation, so it is added to the end of the report.
        next = before.trim() ? `${before.replace(/\s+$/, '')}\n\n${r.text}` : r.text;
      } else next = r.text; // the AI pass returns the whole report, merged with the template
      setUndo({ report: before, preview: previewRef.current });
      setReport(next);
      updatePreview('');
      setMsg(r.note || 'Rapor oluşturuldu. Kontrol edip düzenleyin.');
    } catch (err) { setMsg(err.message); }
    setPolishing(false);
  }

  function undoBuild() {
    if (!undo) return;
    setReport(undo.report); updatePreview(undo.preview); setUndo(null); setMsg('Geri alındı.');
  }

  const providerName = { rules: 'kural tabanlı düzeltme (ücretsiz)', ollama: 'yerel yapay zekâ, Ollama (ücretsiz)', claude: 'Claude yapay zekâ (ücretli)' }[provider] || provider;

  const groups = useMemo(() => {
    const q = norm(search.trim());
    const g = new Map();
    for (const t of templates) {
      if (q && !norm(`${t.name} ${t.modality} ${t.region} ${t.category}`).includes(q)) continue;
      if (!g.has(t.category)) g.set(t.category, []);
      g.get(t.category).push(t);
    }
    return [...g.entries()];
  }, [templates, search]);

  const phraseCats = useMemo(() => [...new Set(phrases.map((p) => p.category))], [phrases]);
  const shownPhrases = useMemo(() => {
    const q = norm(phraseSearch.trim());
    const own = selected?.phrases?.map((text, i) => ({ id: `t${i}`, text, category: 'Bu şablonun cümleleri' })) || [];
    return [...own, ...phrases].filter((p) => (!phraseCat || p.category === phraseCat) && (!q || norm(p.text).includes(q)));
  }, [phrases, phraseCat, phraseSearch, selected]);

  function choose(t) {
    if (report.trim() && report !== selected?.body && !window.confirm('Rapor alanındaki metin şablonla değiştirilecek. Devam edilsin mi?')) return;
    setSelected(t);
    setReport(t.body);
    setMsg('');
  }

  // Inserts text at the cursor of whichever box (findings or report) was used last.
  function insert(text, target = lastFocus.current) {
    const el = target === 'findings' ? findingsRef.current : reportRef.current;
    const [value, setValue] = target === 'findings' ? [findings, setFindings] : [report, setReport];
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const r = insertAt(value, start, end, text);
    setValue(r.value);
    requestAnimationFrame(() => { if (el) { el.focus(); el.setSelectionRange(r.cursor, r.cursor); } });
  }

  async function draft() {
    setMsg(''); setBusy(true); setReport('');
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const res = await fetch(`${BASE}/api/report/draft`, {
        method: 'POST', signal: ctrl.signal,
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

  async function copy() { await navigator.clipboard.writeText(report); setMsg('Rapor panoya kopyalandı.'); }

  async function saveTemplate() {
    const name = window.prompt('Şablon adı:');
    if (!name) return;
    const mod = window.prompt('Modalite (ör. BT, MR, US):', selected?.modality || '');
    if (!mod) return;
    const reg = window.prompt('Bölge:', selected?.region || '');
    if (!reg) return;
    try { await api('/api/report/templates', { method: 'POST', body: { name, modality: mod, region: reg, body: report } }); setMsg('Şablon kaydedildi.'); load(); }
    catch (err) { setMsg(err.message); }
  }

  async function savePhrase() {
    const el = reportRef.current;
    const sel = el && el.selectionEnd > el.selectionStart ? report.slice(el.selectionStart, el.selectionEnd).trim() : '';
    const text = window.prompt('Kaydedilecek cümle (rapordan seçtiğiniz metin otomatik gelir):', sel);
    if (!text) return;
    try { await api('/api/report/phrases', { method: 'POST', body: { text, category: 'Kişisel cümlelerim' } }); setMsg('Cümle kaydedildi.'); load(); }
    catch (err) { setMsg(err.message); }
  }

  async function removeTemplate(t) {
    if (!window.confirm(`"${t.name}" silinsin mi?`)) return;
    await api(`/api/report/templates/${t.id}`, { method: 'DELETE' });
    if (selected?.id === t.id) setSelected(null);
    load();
  }
  async function removePhrase(p) {
    if (!window.confirm('Bu cümle silinsin mi?')) return;
    await api(`/api/report/phrases/${p.id}`, { method: 'DELETE' });
    load();
  }

  return (
    <div className="report">
      <aside className="templates">
        <h3>Şablonlar</h3>
        <input className="search" placeholder="Şablon ara (ör. karotis, acil, tiroid)" value={search} onChange={(e) => setSearch(e.target.value)} />
        {groups.map(([cat, list]) => {
          const isOpen = search.trim() || open[cat] || list.some((t) => t.id === selected?.id);
          return (
            <div key={cat} className="tpl-group">
              <button className="group-head" onClick={() => setOpen({ ...open, [cat]: !isOpen })}>
                <span>{isOpen ? '▾' : '▸'} {cat}</span><span className="muted small-text">{list.length}</span>
              </button>
              {isOpen && (
                <ul>
                  {list.map((t) => (
                    <li key={t.id} className={selected?.id === t.id ? 'active' : ''}>
                      <a href="#" onClick={(e) => { e.preventDefault(); choose(t); }}>{t.name}</a>
                      {t.own && <button className="link" title="Sil" onClick={() => removeTemplate(t)}>×</button>}
                      <div className="muted small-text">{t.modality} · {t.region}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </aside>

      <section className="inputs">
        <p className="warning">Hasta adı, T.C. kimlik no, protokol no gibi kimlik bilgilerini yazmayın veya söylemeyin. Taslak yalnızca öneridir; raporun son hali hekim sorumluluğundadır.</p>
        <label>Klinik bilgi (isteğe bağlı)
          <input value={clinical} onChange={(e) => setClinical(e.target.value)} placeholder="ör. Sağ alt kadran ağrısı, ateş" />
        </label>
        <div className="dict-panel">
          <div className="label-row"><strong>Dikte önizleme</strong><span className="muted small-text">Düzenleme: {providerName}</span></div>
          <div className="dict-actions">
            <DictationButton label="Dikteyi başlat" onText={addToPreview} onCommand={() => buildReport()} />
            <button className="big-btn" disabled={polishing || !preview.trim()} onClick={buildReport}>{polishing ? 'Düzenleniyor…' : '📝 Rapor oluştur'}</button>
            <button className="big-btn secondary" disabled={!preview} onClick={() => updatePreview('')}>Temizle</button>
            {undo && <button className="big-btn secondary" onClick={undoBuild}>↶ Geri al</button>}
          </div>
          <textarea className="preview" rows={6} value={preview} onChange={(e) => updatePreview(e.target.value)}
            placeholder='Söyledikleriniz önce burada görünür. "rapor oluştur" dediğinizde ya da düğmeye bastığınızda ses tanıma hataları düzeltilir, ilişkili bulgular aynı paragrafta toplanır ve metin rapora aktarılır. "bekleme modu" / "deşifre modu" ile duraklatıp sürdürebilirsiniz.' />
        </div>

        <div className="label-row">
          <span>Bulgularım (yapay zekâ taslağı için)</span>
          <DictationButton onText={(t) => insert(t, 'findings')} />
        </div>
        <textarea ref={findingsRef} rows={6} value={findings} onFocus={() => { lastFocus.current = 'findings'; }} onChange={(e) => setFindings(e.target.value)}
          placeholder="Bulguları kısa notlarla yazın ya da dikte edin. ör. sağ üst lob apikal 8 mm solid nodül" />
        <div className="row" style={{ justifyContent: 'flex-start', marginTop: 8 }}>
          {busy ? (
            <button className="secondary" onClick={() => abortRef.current?.abort()}>Durdur</button>
          ) : (
            <button disabled={!aiEnabled || !findings.trim()} onClick={draft}>Yapay zekâ ile rapor taslağı oluştur</button>
          )}
          {!aiEnabled && <span className="muted small-text">Yapay zekâ bu sunucuda kapalı. Şablon, cümle ve dikte kullanılabilir.</span>}
        </div>

        <div className="phrase-lib">
          <div className="label-row"><span>Cümle kütüphanesi</span><button className="small secondary" onClick={savePhrase}>+ Cümle kaydet</button></div>
          <div className="row" style={{ marginTop: 4, justifyContent: 'flex-start' }}>
            <select value={phraseCat} onChange={(e) => setPhraseCat(e.target.value)}>
              <option value="">Tüm başlıklar</option>
              {selected?.phrases?.length > 0 && <option>Bu şablonun cümleleri</option>}
              {phraseCats.map((c) => <option key={c}>{c}</option>)}
            </select>
            <input className="search" placeholder="Cümle ara" value={phraseSearch} onChange={(e) => setPhraseSearch(e.target.value)} />
          </div>
          <p className="muted small-text">Tıklayınca imlecin olduğu yere (rapor ya da bulgular) eklenir. [...] alanlarını doldurun.</p>
          <div className="phrases">
            {shownPhrases.map((p) => (
              <div key={p.id} className="phrase-row">
                <button className="phrase" onClick={() => insert(p.text)} title={p.category}>{p.text}</button>
                {p.own && <button className="link" title="Sil" onClick={() => removePhrase(p)}>×</button>}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="output">
        <div className="row" style={{ justifyContent: 'space-between', marginTop: 0, alignItems: 'center' }}>
          <h3 style={{ margin: 0 }}>Rapor {selected && <span className="muted small-text">({selected.name})</span>}</h3>
          <div>
            <DictationButton onText={(t) => insert(t, 'report')} />
            <button className="small secondary" disabled={!report} onClick={saveTemplate}>Şablon olarak kaydet</button>
            <button className="small" disabled={!report} onClick={copy}>Kopyala</button>
          </div>
        </div>
        <textarea ref={reportRef} className="report-text" value={report} onFocus={() => { lastFocus.current = 'report'; }} onChange={(e) => setReport(e.target.value)}
          placeholder="Soldan bir şablon seçin, dikte edin ya da bulgularınızdan taslak oluşturun. Metni burada düzenleyebilirsiniz." />
        {busy && <p className="hint">Taslak yazılıyor…</p>}
        {msg && <p className="hint">{msg}</p>}
      </section>
    </div>
  );
}
