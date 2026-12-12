import { useEffect, useState } from 'react';
import ThemeSelect from '../components/ThemeSelect.jsx';
import { api } from '../api.js';
import Admin from './Admin.jsx';
import SiteTab from '../components/SiteTab.jsx';
import Program from './Program.jsx';
import Report from './Report.jsx';
import Resources from './Resources.jsx';

export default function Home({ user, onLogout }) {
  const [sites, setSites] = useState([]);
  const [tab, setTab] = useState('program');
  const [visited, setVisited] = useState(new Set(['program']));
  const [stats, setStats] = useState({});
  const [navigate, setNavigate] = useState(null);
  const loadStats = () => api('/api/reading/stats').then((r) => setStats(r.stats)).catch(() => {});

  useEffect(() => { api('/api/sites').then((r) => setSites(r.sites)).catch(() => {}); loadStats(); }, []);

  function open(id) { setTab(id); setVisited((v) => new Set(v).add(id)); }
  // Opens a link from the daily program: in its site tab on desktop, otherwise in a browser tab.
  function openLink(siteId, url) {
    if (window.radiowiki?.desktop && sites.some((s) => s.id === siteId)) {
      open(siteId);
      setNavigate({ siteId, url, at: Date.now() });
    } else {
      window.open(url, '_blank', 'noopener');
    }
  }

  const tabs = [
    { id: 'program', name: 'Günlük çalışma programı' },
    { id: 'report', name: 'Rapor asistanı' },
    { id: 'resources', name: 'Kaynaklar' },
    ...sites.map((s) => ({ id: s.id, name: s.name, badge: stats[s.id] ? `${stats[s.id].read}/${stats[s.id].total}` : null })),
    ...(user.role === 'admin' ? [{ id: 'admin', name: 'Yönetim' }] : []),
  ];

  return (
    <div className="app">
      <header>
        <strong>Radiowiki</strong>
        <nav>
          {tabs.map((t) => (
            <button key={t.id} className={tab === t.id ? 'tab active' : 'tab'} onClick={() => open(t.id)}>{t.name}{t.badge && <span className="badge">{t.badge}</span>}</button>
          ))}
        </nav>
        <ThemeSelect />
        <span className="user">{user.name} · <a href="#" onClick={(e) => { e.preventDefault(); onLogout(); }}>Çıkış</a></span>
      </header>
      <main>
        {tab === 'program' && <Program sites={sites} onOpen={openLink} />}
        {/* Kept mounted so a half-written report survives tab switches. */}
        <div style={{ display: tab === 'report' ? 'block' : 'none', height: '100%' }}><Report /></div>
        {tab === 'resources' && <Resources />}
        {tab === 'admin' && <Admin me={user} />}
        {/* Site tabs stay mounted once opened so pages and logins are kept while switching tabs. */}
        {sites.filter((s) => visited.has(s.id)).map((s) => (
          <div key={s.id} className="site-wrap" style={{ display: tab === s.id ? 'flex' : 'none' }}>
            <SiteTab site={s} onChanged={loadStats} navigateTo={navigate?.siteId === s.id ? navigate : null} />
          </div>
        ))}
      </main>
    </div>
  );
}
