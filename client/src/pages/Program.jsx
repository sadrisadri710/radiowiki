import { useEffect, useState } from 'react';
import { api } from '../api.js';

const KIND = { article: 'Günün makalesi', video: 'Günün videosu' };
const dayLabel = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });

export default function Program({ sites, onOpen }) {
  const [day, setDay] = useState(null);
  const [picks, setPicks] = useState([]);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');
  const siteName = (id) => sites.find((s) => s.id === id)?.name || 'Dış bağlantı';

  const load = () => Promise.all([
    api('/api/program/today').then((r) => { setDay(r.day); setPicks(r.picks); }),
    api('/api/program/history').then((r) => setHistory(r.picks)),
  ]).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  async function toggle(p) {
    if (p.readingId) await api(`/api/reading/${p.readingId}`, { method: 'PATCH', body: { isRead: !p.isRead } });
    else await api('/api/reading', { method: 'POST', body: { url: p.url, title: p.title, isRead: true } });
    load();
  }

  const Item = ({ p, big }) => (
    <div className={big ? 'pick big' : 'pick'}>
      <input type="checkbox" checked={p.isRead} onChange={() => toggle(p)} title="Okundu" />
      <div>
        {big && <div className="muted">{KIND[p.kind]} · {siteName(p.siteId)}</div>}
        <a href={p.url} onClick={(e) => { e.preventDefault(); onOpen(p.siteId, p.url); }} className={p.isRead ? 'done' : ''}>{p.title}</a>
        {!big && <span className="muted"> · {p.kind === 'video' ? 'video' : 'makale'}</span>}
      </div>
    </div>
  );

  return (
    <div className="program">
      <h2>Günlük çalışma programı</h2>
      {day && <p className="muted">{dayLabel(day)}</p>}
      {error && <p className="error">{error}</p>}
      {picks.map((p) => <Item key={p.id} p={p} big />)}
      {day && !picks.some((p) => p.kind === 'article') && <p className="muted">Bugün için okunmamış makale kalmadı. Yönetici havuza yeni link ekleyebilir.</p>}
      {day && !picks.some((p) => p.kind === 'video') && <p className="muted">Video havuzu boş. Yönetici "Program havuzu" bölümünden video ekleyebilir.</p>}

      {history.length > 0 && (
        <>
          <h3>Önceki günler</h3>
          {Object.entries(history.reduce((acc, p) => ((acc[p.day] ||= []).push(p), acc), {})).map(([d, ps]) => (
            <div key={d} className="history-day">
              <div className="muted">{dayLabel(d)}</div>
              {ps.map((p) => <Item key={p.id} p={p} />)}
            </div>
          ))}
        </>
      )}
    </div>
  );
}
