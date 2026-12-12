import { useEffect, useState } from 'react';
import { api, getToken, setToken } from './api.js';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Home from './pages/Home.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [view, setView] = useState('loading');

  useEffect(() => {
    if (!getToken()) { setView('login'); return; }
    api('/api/me')
      .then(({ user }) => { setUser(user); setView('home'); })
      .catch(() => { setToken(null); setView('login'); });
  }, []);

  async function logout() {
    try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* already gone */ }
    setToken(null); setUser(null); setView('login');
  }

  if (view === 'loading') return <div className="center">Yükleniyor…</div>;
  if (view === 'register') return <Register onDone={() => setView('login')} />;
  if (view === 'login') {
    return (
      <Login
        onLoggedIn={(token, u) => { setToken(token); setUser(u); setView('home'); }}
        onRegister={() => setView('register')}
      />
    );
  }
  return <Home user={user} onLogout={logout} />;
}
