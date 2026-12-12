import { useEffect, useMemo, useState } from 'react';
import { api, getToken } from '../api.js';

const BASE = window.radiowiki?.apiBase || '';
const STATUS = { pending: 'Onay bekliyor', approved: 'Yayında', rejected: 'Reddedildi' };
const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;

// Loads a PDF with the session token and shows it in the built-in PDF viewer.
export function PdfViewer({ id, onClose }) {
  const [url, setUrl] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    // A signed link lets the built-in PDF viewer stream big books page by page instead of loading them whole.
    api(`/api/resources/${id}/link`).then((r) => setUrl(`${BASE}${r.url}`)).catch((e) => setError(e.message || 'PDF açılamadı.'));
  }, [id]);
  return (
    <div className="pdf-viewer">
      <div className="toolbar">
        <button className="small secondary" onClick={onClose}>‹ Listeye dön</button>
        {url && <a className="button small" href={url} download={`kaynak-${id}.pdf`}>İndir</a>}
      </div>
      {error ? <p className="error">{error}</p> : url ? <iframe title="PDF" src={url} className="pdf-frame" /> : <p className="hint">Yükleniyor…</p>}
    </div>
  );
}

const MAX_BYTES = 1024 * 1024 * 1024;

// XMLHttpRequest instead of fetch so large uploads can show progress.
function uploadWithProgress(fd, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${BASE}/api/resources`);
    xhr.setRequestHeader('Authorization', `Bearer ${getToken()}`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else reject(new Error(data.error || `Yükleme başarısız (${xhr.status}).`));
    };
    xhr.onerror = () => reject(new Error('Bağlantı koptu, yükleme tamamlanamadı.'));
    xhr.send(fd);
  });
}

function UploadForm({ categories, onDone }) {
  const [form, setForm] = useState({ title: '', category: '', description: '' });
  const [file, setFile] = useState(null);
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [msg, setMsg] = useState('');

  async function submit(e) {
    e.preventDefault(); setMsg('');
    if (!file) return setMsg('PDF dosyası seçin.');
    const fd = new FormData();
    if (file.size > MAX_BYTES) return setMsg('PDF en fazla 1 GB olabilir.');
    Object.entries(form).forEach(([k, v]) => fd.append(k, v));
    fd.append('rights', rights ? 'true' : 'false');
    fd.append('size', String(file.size));
    fd.append('file', file, file.name);
    setBusy(true); setProgress(0);
    try {
      const r = await uploadWithProgress(fd, setProgress);
      setMsg(r.status === 'approved' ? 'Yüklendi ve yayınlandı.' : 'Yüklendi. Yönetici onayından sonra herkes görebilecek.');
      setForm({ title: '', category: '', description: '' }); setFile(null); setRights(false); e.target.reset();
      onDone();
    } catch (err) { setMsg(err.message); } finally { setBusy(false); }
  }

  return (
    <form className="upload card-lite" onSubmit={submit}>
      <h3>PDF kaynak ekle</h3>
      <div className="grid2">
        <label>Başlık<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></label>
        <label>Başlık altı (kategori)
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required>
            <option value="">Seçin</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
      </div>
      <label>Kısa açıklama (isteğe bağlı)<input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
      <label>PDF dosyası (en fazla 1 GB)<input type="file" accept="application/pdf,.pdf" onChange={(e) => setFile(e.target.files[0] || null)} required /></label>
      <label className="checkbox">
        <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} />
        <span>Bu belgeyi paylaşma hakkım var. Hasta kimlik bilgisi içermiyor.</span>
      </label>
      <button disabled={busy || !rights}>{busy ? `Yükleniyor… %${progress}` : 'Yükle'}</button>
      {busy && <progress className="upload-progress" max="100" value={progress} />}
      {msg && <p className="hint">{msg}</p>}
    </form>
  );
}

export default function Resources() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [viewing, setViewing] = useState(null);
  const [showUpload, setShowUpload] = useState(false);

  const load = () => api('/api/resources').then((r) => setItems(r.resources));
  useEffect(() => { load(); api('/api/resources/categories').then((r) => setCategories(r.categories)); }, []);

  const groups = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR');
    const g = new Map();
    for (const r of items) {
      if (q && !`${r.title} ${r.description || ''} ${r.category}`.toLocaleLowerCase('tr-TR').includes(q)) continue;
      if (!g.has(r.category)) g.set(r.category, []);
      g.get(r.category).push(r);
    }
    return [...g.entries()];
  }, [items, search]);

  async function toggleRead(r) {
    await api(`/api/resources/${r.id}/read`, { method: 'POST', body: { isRead: !r.isRead } });
    load();
  }
  async function withdraw(r) {
    if (!window.confirm('Bu yükleme geri çekilsin mi?')) return;
    await api(`/api/resources/${r.id}`, { method: 'DELETE' });
    load();
  }

  if (viewing) return <PdfViewer id={viewing} onClose={() => setViewing(null)} />;

  return (
    <div className="resources">
      <div className="row" style={{ justifyContent: 'space-between', marginTop: 0 }}>
        <h2 style={{ margin: 0 }}>Kaynaklar</h2>
        <div className="row" style={{ marginTop: 0 }}>
          <input className="search" placeholder="Kaynak ara" value={search} onChange={(e) => setSearch(e.target.value)} />
          <button className="small" onClick={() => setShowUpload((s) => !s)}>{showUpload ? 'Kapat' : '+ PDF ekle'}</button>
        </div>
      </div>
      {showUpload && <UploadForm categories={categories} onDone={load} />}
      {groups.length === 0 && <p className="muted">Henüz kaynak yok.</p>}
      {groups.map(([cat, list]) => (
        <div key={cat}>
          <h3>{cat}</h3>
          <ul className="res-list">
            {list.map((r) => (
              <li key={r.id}>
                {r.status === 'approved' && <input type="checkbox" checked={r.isRead} onChange={() => toggleRead(r)} title="Okundu" />}
                <div className="res-main">
                  <a href="#" className={r.isRead ? 'done' : ''} onClick={(e) => { e.preventDefault(); setViewing(r.id); }}>{r.title}</a>
                  {r.description && <div className="muted small-text">{r.description}</div>}
                  <div className="muted small-text">{mb(r.size)}{r.uploader ? ` · ${r.uploader}` : ''}</div>
                </div>
                {r.mine && r.status !== 'approved' && (
                  <span className={`status ${r.status}`}>{STATUS[r.status]}{r.rejectReason ? `: ${r.rejectReason}` : ''}</span>
                )}
                {r.mine && r.status !== 'approved' && <button className="link" title="Geri çek" onClick={() => withdraw(r)}>×</button>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
