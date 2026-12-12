import { useEffect, useState } from 'react';
import { api } from '../api.js';
import Admin from './Admin.jsx';

const isDesktop = !!window.radiowiki?.desktop;

function SiteFrame({ site }) {
  if (isDesktop) {
    // Electron <webview>: a real browser view; logins persist in the shared "sites" partition.
    return <webview src={site.url} partition="persist:sites" allowpopups="true" className="site-frame" />;
  }
  // On the web most of these sites refuse to be framed, so we offer a new browser tab instead.
  return (
    <div className="placeholder">
      <p><strong>{site.name}</strong> web sürümünde uygulama içinde açılamıyor (site buna izin vermiyor).</p>
      <a className="button" href={site.url} target="_blank" rel="noreferrer">Yeni sekmede aç</a>
      <p className="muted">Masaüstü uygulamasında bu sekme doğrudan uygulama içinde açılır.</p>
    </div>
  );
}

export default function Home({ user, onLogout }) {
  const [sites, setSites] = useState([]);
  const [tab, setTab] = useState('program');
  const [visited, setVisited] = useState(new Set(['program']));

  useEffect(() => { api('/api/sites').then((r) => setSites(r.sites)).catch(() => {}); }, []);

  function open(id) { setTab(id); setVisited((v) => new Set(v).add(id)); }

  const tabs = [
    { id: 'program', name: 'Günlük çalışma programı' },
    { id: 'report', name: 'Rapor asistanı' },
    ...sites.map((s) => ({ id: s.id, name: s.name })),
    ...(user.role === 'admin' ? [{ id: 'admin', name: 'Yönetim' }] : []),
  ];

  return (
    <div className="app">
      <header>
        <strong>Radiowiki</strong>
        <nav>
          {tabs.map((t) => (
            <button key={t.id} className={tab === t.id ? 'tab active' : 'tab'} onClick={() => open(t.id)}>{t.name}</button>
          ))}
        </nav>
        <span className="user">{user.name} · <a href="#" onClick={(e) => { e.preventDefault(); onLogout(); }}>Çıkış</a></span>
      </header>
      <main>
        {tab === 'program' && <div className="placeholder"><h2>Günlük çalışma programı</h2><p className="muted">Bu sekme 3. adımda eklenecek.</p></div>}
        {tab === 'report' && <div className="placeholder"><h2>Rapor asistanı</h2><p className="muted">Bu sekme 4. adımda eklenecek.</p></div>}
        {tab === 'admin' && <Admin me={user} />}
        {/* Site tabs stay mounted once opened so pages and logins are kept while switching tabs. */}
        {sites.filter((s) => visited.has(s.id)).map((s) => (
          <div key={s.id} className="site-wrap" style={{ display: tab === s.id ? 'flex' : 'none' }}>
            <SiteFrame site={s} />
          </div>
        ))}
      </main>
    </div>
  );
}
