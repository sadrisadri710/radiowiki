import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function PoolAdmin() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ url: '', title: '', kind: 'video' });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => api('/api/admin/pool').then(setData);
  useEffect(() => { load(); }, []);

  async function add(e) {
    e.preventDefault(); setMsg('');
    try { await api('/api/admin/pool', { method: 'POST', body: form }); setForm({ ...form, url: '', title: '' }); load(); }
    catch (err) { setMsg(err.message); }
  }
  async function refresh() {
    setBusy(true); setMsg('');
    try {
      const r = await api('/api/admin/pool/refresh', { method: 'POST' });
      setMsg(`Yenilendi: ${Object.entries(r.added).map(([k, v]) => `${k} ${v === 'error' ? 'hata' : `+${v}`}`).join(', ')}`);
      load();
    } catch (err) { setMsg(err.message); } finally { setBusy(false); }
  }
  if (!data) return <p className="hint">Yükleniyor…</p>;

  return (
    <div>
      <p className="muted">
        EVToday ve Ultrasoundcases'teki yeni makaleler haftada bir otomatik eklenir
        {data.refreshedAt && ` (son: ${new Date(data.refreshedAt).toLocaleString('tr-TR')})`}.
        Radiopaedia, IMAIOS, Radiology Assistant ve videolar için linkleri buradan ekleyin. Kullanıcıların "sonra okuyacağım" listesi de programa dahildir.
      </p>
      <table>
        <thead><tr><th>Site</th><th>Tür</th><th>Kaynak</th><th>Adet</th></tr></thead>
        <tbody>
          {data.counts.map((c, i) => (
            <tr key={i}><td>{c.site_id || 'Dış bağlantı'}</td><td>{c.kind === 'video' ? 'Video' : 'Makale'}</td><td>{c.source === 'sitemap' ? 'Otomatik' : 'Elle'}</td><td>{c.n}</td></tr>
          ))}
        </tbody>
      </table>
      <div className="row" style={{ justifyContent: 'flex-start' }}>
        <button className="small secondary" disabled={busy} onClick={refresh}>{busy ? 'Yenileniyor…' : 'Otomatik listeyi şimdi yenile'}</button>
      </div>

      <h3>Elle link ekle</h3>
      <form onSubmit={add} className="pool-form">
        <input placeholder="Link (ör. YouTube videosu, Radiopaedia makalesi)" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} required />
        <input placeholder="Başlık (isteğe bağlı)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
          <option value="video">Video</option>
          <option value="article">Makale</option>
        </select>
        <button className="small">Ekle</button>
      </form>
      {msg && <p className="hint">{msg}</p>}

      <table>
        <thead><tr><th>Başlık</th><th>Tür</th><th>Link</th><th /></tr></thead>
        <tbody>
          {data.manual.map((m) => (
            <tr key={m.id}>
              <td>{m.title}</td><td>{m.kind === 'video' ? 'Video' : 'Makale'}</td>
              <td><a href={m.url} target="_blank" rel="noreferrer">{m.url}</a></td>
              <td><button className="small secondary" onClick={async () => { await api(`/api/admin/pool/${m.id}`, { method: 'DELETE' }); load(); }}>Sil</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
