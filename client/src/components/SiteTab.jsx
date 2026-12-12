import { useCallback, useEffect, useRef, useState } from 'react';
import { api, normalizeUrl } from '../api.js';

const isDesktop = !!window.radiowiki?.desktop;

function ReadingList({ site, items, onToggle, onRemove, onOpen, onAdd }) {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const shown = items.filter((i) => filter === 'all' || (filter === 'unread' ? !i.isRead : i.isRead));
  const readCount = items.filter((i) => i.isRead).length;

  async function add(e) {
    e.preventDefault();
    setError('');
    try { await onAdd({ url, title }); setUrl(''); setTitle(''); } catch (err) { setError(err.message); }
  }

  return (
    <aside className="reading-list">
      <h3>Okuma listem <span className="muted">({readCount}/{items.length} okundu)</span></h3>
      <div className="filters">
        {[['all', 'Tümü'], ['unread', 'Okunmadı'], ['read', 'Okundu']].map(([id, name]) => (
          <button key={id} className={filter === id ? 'tab active small' : 'tab small'} onClick={() => setFilter(id)}>{name}</button>
        ))}
      </div>
      <ul>
        {shown.map((i) => (
          <li key={i.id} className={i.isRead ? 'done' : ''}>
            <input type="checkbox" checked={i.isRead} onChange={() => onToggle(i)} title="Okundu" />
            <a href={i.url} onClick={(e) => { e.preventDefault(); onOpen(i.url); }} title={i.url}>{i.title}</a>
            <button className="link" onClick={() => onRemove(i)} title="Listeden çıkar">×</button>
          </li>
        ))}
        {shown.length === 0 && <li className="muted">Liste boş.</li>}
      </ul>
      <form onSubmit={add} className="add-link">
        <input placeholder={`${site.name} linki`} value={url} onChange={(e) => setUrl(e.target.value)} required />
        <input placeholder="Başlık (isteğe bağlı)" value={title} onChange={(e) => setTitle(e.target.value)} />
        <button className="small">Listeye ekle</button>
        {error && <p className="error">{error}</p>}
      </form>
    </aside>
  );
}

export default function SiteTab({ site, onChanged, navigateTo }) {
  const webviewRef = useRef(null);
  const [items, setItems] = useState([]);
  const [page, setPage] = useState({ url: site.url, title: site.name });
  const [nav, setNav] = useState({ back: false, forward: false });
  const [showList, setShowList] = useState(true);
  const [msg, setMsg] = useState('');

  const load = useCallback(() => api(`/api/reading?site=${site.id}`).then((r) => setItems(r.items)), [site.id]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const wv = webviewRef.current;
    if (!wv) return;
    const update = () => {
      setPage({ url: wv.getURL(), title: wv.getTitle() });
      setNav({ back: wv.canGoBack(), forward: wv.canGoForward() });
    };
    const events = ['did-navigate', 'did-navigate-in-page', 'page-title-updated', 'did-stop-loading'];
    events.forEach((ev) => wv.addEventListener(ev, update));
    return () => events.forEach((ev) => wv.removeEventListener(ev, update));
  }, []);

  useEffect(() => {
    if (!navigateTo || !webviewRef.current) return;
    const wv = webviewRef.current;
    // A freshly mounted webview must finish attaching before loadURL works.
    try { wv.loadURL(navigateTo.url); } catch { wv.setAttribute('src', navigateTo.url); }
  }, [navigateTo]);

  const current = items.find((i) => i.url === normalizeUrl(page.url)) || null;

  async function save(body) {
    const { item } = await api('/api/reading', { method: 'POST', body });
    await load();
    onChanged?.();
    return item;
  }
  async function markCurrent(isRead) {
    setMsg('');
    try {
      if (current && !isRead) await toggle({ ...current, isRead: true });
      else await save({ url: page.url, title: page.title, isRead });
      setMsg(isRead ? 'Okundu olarak işaretlendi.' : 'Listeye eklendi.');
    } catch (err) { setMsg(err.message); }
  }
  async function toggle(item) {
    await api(`/api/reading/${item.id}`, { method: 'PATCH', body: { isRead: !item.isRead } });
    await load();
    onChanged?.();
  }
  async function remove(item) {
    await api(`/api/reading/${item.id}`, { method: 'DELETE' });
    await load();
    onChanged?.();
  }
  function openUrl(url) {
    if (isDesktop && webviewRef.current) webviewRef.current.loadURL(url);
    else window.open(url, '_blank', 'noopener');
  }

  return (
    <div className="site-tab">
      {isDesktop && (
        <div className="toolbar">
          <button className="small secondary" disabled={!nav.back} onClick={() => webviewRef.current.goBack()}>‹</button>
          <button className="small secondary" disabled={!nav.forward} onClick={() => webviewRef.current.goForward()}>›</button>
          <button className="small secondary" onClick={() => webviewRef.current.reload()}>⟳</button>
          <button className="small secondary" onClick={() => webviewRef.current.loadURL(site.url)}>Ana sayfa</button>
          <span className="page-title" title={page.url}>{page.title}</span>
          {current?.isRead ? (
            <button className="small" onClick={() => toggle(current)}>✓ Okundu (geri al)</button>
          ) : (
            <>
              {!current && <button className="small secondary" onClick={() => markCurrent(false)}>Sonra okuyacağım</button>}
              <button className="small" onClick={() => markCurrent(true)}>Okundu olarak işaretle</button>
            </>
          )}
          <button className="small secondary" onClick={() => setShowList((s) => !s)}>{showList ? 'Listeyi gizle' : 'Listeyi göster'}</button>
          {msg && <span className="hint small-text">{msg}</span>}
        </div>
      )}
      <div className="site-body">
        {isDesktop ? (
          // Real browser view; logins persist in the shared "sites" partition, each user with their own account.
          <webview ref={webviewRef} src={site.url} partition="persist:sites" allowpopups="true" className="site-frame" />
        ) : (
          <div className="placeholder">
            <p><strong>{site.name}</strong> web sürümünde uygulama içinde açılamıyor (site buna izin vermiyor).</p>
            <a className="button" href={site.url} target="_blank" rel="noreferrer">Yeni sekmede aç</a>
            <p className="muted">Okuduğunuz sayfanın linkini sağdaki listeye ekleyip tik atabilirsiniz. Masaüstü uygulamasında site bu sekmede açılır ve tek tıkla işaretlenir.</p>
          </div>
        )}
        {(showList || !isDesktop) && (
          <ReadingList site={site} items={items} onToggle={toggle} onRemove={remove} onOpen={openUrl} onAdd={(b) => save(b)} />
        )}
      </div>
    </div>
  );
}
