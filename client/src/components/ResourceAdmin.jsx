import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { PdfViewer } from '../pages/Resources.jsx';

const STATUS = { pending: 'Onay bekliyor', approved: 'Yayında', rejected: 'Reddedildi' };

export default function ResourceAdmin() {
  const [items, setItems] = useState([]);
  const [viewing, setViewing] = useState(null);
  const load = () => api('/api/admin/resources').then((r) => setItems(r.resources));
  useEffect(() => { load(); }, []);

  async function review(r, status) {
    let reason;
    if (status === 'rejected') { reason = window.prompt('Red gerekçesi (yükleyen görecek):', ''); if (reason === null) return; }
    await api(`/api/admin/resources/${r.id}/review`, { method: 'POST', body: { status, reason } });
    load();
  }
  async function remove(r) {
    if (!window.confirm(`"${r.title}" kalıcı olarak silinsin mi?`)) return;
    await api(`/api/resources/${r.id}`, { method: 'DELETE' });
    load();
  }

  if (viewing) return <PdfViewer id={viewing} onClose={() => setViewing(null)} />;
  const pending = items.filter((r) => r.status === 'pending').length;

  return (
    <div>
      <p className="muted">{pending ? `${pending} PDF onay bekliyor.` : 'Onay bekleyen PDF yok.'} Onaylamadan önce belgeyi açıp telif ve hasta bilgisi açısından kontrol edin.</p>
      <table>
        <thead><tr><th>Başlık</th><th>Başlık altı</th><th>Yükleyen</th><th>Tarih</th><th>Durum</th><th /></tr></thead>
        <tbody>
          {items.map((r) => (
            <tr key={r.id}>
              <td><a href="#" onClick={(e) => { e.preventDefault(); setViewing(r.id); }}>{r.title}</a>{r.description && <div className="muted small-text">{r.description}</div>}</td>
              <td>{r.category}</td>
              <td>{r.uploader || '–'}<div className="muted small-text">{r.uploaderEmail}</div></td>
              <td>{new Date(`${r.createdAt.replace(' ', 'T')}Z`).toLocaleString('tr-TR')}</td>
              <td>{STATUS[r.status]}{r.rejectReason ? ` (${r.rejectReason})` : ''}</td>
              <td className="actions">
                <button className="small secondary" onClick={() => setViewing(r.id)}>Aç</button>
                {r.status !== 'approved' && <button className="small" onClick={() => review(r, 'approved')}>Onayla</button>}
                {r.status === 'pending' && <button className="small secondary" onClick={() => review(r, 'rejected')}>Reddet</button>}
                <button className="small secondary" onClick={() => remove(r)}>Sil</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
