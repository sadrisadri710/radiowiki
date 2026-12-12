import { useEffect, useState } from 'react';
import { api } from '../api.js';
import PoolAdmin from '../components/PoolAdmin.jsx';
import ResourceAdmin from '../components/ResourceAdmin.jsx';

const STATUS = { pending: 'Onay bekliyor', active: 'Aktif', rejected: 'Reddedildi', disabled: 'Devre dışı' };
const fmt = (s) => new Date(s.replace(' ', 'T') + (s.includes('T') ? '' : 'Z')).toLocaleString('tr-TR');

function VideoPlayer({ id }) {
  const [url, setUrl] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let u;
    api(`/api/admin/videos/${id}`).then((blob) => { u = URL.createObjectURL(blob); setUrl(u); }).catch((e) => setError(e.message));
    return () => u && URL.revokeObjectURL(u);
  }, [id]);
  if (error) return <p className="error">{error}</p>;
  return url ? <video src={url} controls autoPlay className="review-video" /> : <p className="hint">Yükleniyor…</p>;
}

function UserVideos({ user }) {
  const [videos, setVideos] = useState([]);
  const [playing, setPlaying] = useState(null);
  useEffect(() => { api(`/api/admin/users/${user.id}/videos`).then((r) => setVideos(r.videos)); }, [user.id]);
  return (
    <div className="videos">
      {videos.length === 0 && <p className="muted">Saklanan video yok.</p>}
      <table>
        <thead><tr><th>Tarih</th><th>Tür</th><th>Sonuç</th><th>Benzerlik mesafesi</th><th>IP</th><th /></tr></thead>
        <tbody>
          {videos.map((v) => (
            <tr key={v.id}>
              <td>{fmt(v.created_at)}</td>
              <td>{v.kind === 'signup' ? 'Kayıt' : 'Giriş'}</td>
              <td>{v.kind === 'signup' ? '–' : v.matched ? 'Eşleşti' : <span className="error">Eşleşmedi</span>}</td>
              <td>{v.distance == null ? '–' : v.distance.toFixed(3)}</td>
              <td>{v.ip}</td>
              <td><button className="small" onClick={() => setPlaying(v.id)}>İzle</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {playing && <VideoPlayer key={playing} id={playing} />}
    </div>
  );
}

export default function Admin({ me }) {
  const [section, setSection] = useState('users');
  const [users, setUsers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [audit, setAudit] = useState([]);
  const [retention, setRetention] = useState('');
  const [msg, setMsg] = useState('');

  const loadUsers = () => api('/api/admin/users').then((r) => setUsers(r.users));
  useEffect(() => {
    loadUsers();
    api('/api/admin/settings').then((r) => setRetention(String(r.retentionDays)));
  }, []);
  useEffect(() => { if (section === 'audit') api('/api/admin/audit').then((r) => setAudit(r.entries)); }, [section]);

  async function setStatus(u, status) {
    await api(`/api/admin/users/${u.id}/status`, { method: 'POST', body: { status } });
    loadUsers();
  }
  async function saveRetention(e) {
    e.preventDefault();
    try {
      const r = await api('/api/admin/settings', { method: 'PUT', body: { retentionDays: Number(retention) } });
      setMsg(`Kaydedildi: videolar ${r.retentionDays} gün sonra silinecek.`);
    } catch (err) { setMsg(err.message); }
  }

  return (
    <div className="admin">
      <div className="row">
        {[['users', 'Kullanıcılar'], ['resources', 'PDF onayı'], ['pool', 'Program havuzu'], ['audit', 'İşlem kaydı'], ['settings', 'Ayarlar']].map(([id, name]) => (
          <button key={id} className={section === id ? 'tab active' : 'tab'} onClick={() => setSection(id)}>{name}</button>
        ))}
      </div>

      {section === 'users' && (
        <>
          <table>
            <thead><tr><th>Ad</th><th>E-posta</th><th>Kurum</th><th>Durum</th><th>Video</th><th>Başarısız yüz</th><th>Kayıt</th><th /></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className={selected?.id === u.id ? 'selected' : ''}>
                  <td>{u.name}{u.role === 'admin' ? ' (yönetici)' : ''}</td>
                  <td>{u.email}</td>
                  <td>{u.institution || '–'}</td>
                  <td>{STATUS[u.status]}</td>
                  <td>{u.video_count}</td>
                  <td>{u.failed_logins || 0}</td>
                  <td>{fmt(u.created_at)}</td>
                  <td className="actions">
                    <button className="small" onClick={() => setSelected(u)}>Videolar</button>
                    {u.id !== me.id && u.status !== 'active' && <button className="small" onClick={() => setStatus(u, 'active')}>Onayla</button>}
                    {u.id !== me.id && u.status === 'pending' && <button className="small secondary" onClick={() => setStatus(u, 'rejected')}>Reddet</button>}
                    {u.id !== me.id && u.status === 'active' && <button className="small secondary" onClick={() => setStatus(u, 'disabled')}>Devre dışı bırak</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {selected && (<><h3>{selected.name} – yüz videoları</h3><UserVideos user={selected} /></>)}
        </>
      )}

      {section === 'resources' && <ResourceAdmin />}
      {section === 'pool' && <PoolAdmin />}

      {section === 'audit' && (
        <table>
          <thead><tr><th>Tarih</th><th>Kişi</th><th>İşlem</th><th>Hedef</th><th>IP</th></tr></thead>
          <tbody>
            {audit.map((a) => (
              <tr key={a.id}><td>{fmt(a.created_at)}</td><td>{a.actor_email || '–'}</td><td>{a.action}</td><td>{a.target}</td><td>{a.ip}</td></tr>
            ))}
          </tbody>
        </table>
      )}

      {section === 'settings' && (
        <form onSubmit={saveRetention} className="narrow">
          <label>Yüz videolarının saklanma süresi (gün)
            <input type="number" min="1" max="3650" value={retention} onChange={(e) => setRetention(e.target.value)} />
          </label>
          <p className="muted">Bu süreyi değiştirirseniz KVKK aydınlatma metnindeki "90 gün" ifadesini de güncelleyin.</p>
          <button>Kaydet</button>
          {msg && <p className="hint">{msg}</p>}
        </form>
      )}
    </div>
  );
}
