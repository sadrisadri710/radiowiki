import { useState } from 'react';
import { api } from '../api.js';
import FaceCapture from '../components/FaceCapture.jsx';

export default function Login({ onLoggedIn, onRegister }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [faceToken, setFaceToken] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submitPassword(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const { faceToken } = await api('/api/auth/login', { method: 'POST', body: { email, password }, token: null });
      setFaceToken(faceToken);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  async function submitFace({ video, descriptor }) {
    setError(''); setBusy(true);
    const form = new FormData();
    form.append('descriptor', JSON.stringify(descriptor));
    form.append('video', video, 'login.webm');
    try {
      const { token, user } = await api('/api/auth/face', { method: 'POST', form, token: faceToken });
      onLoggedIn(token, user);
    } catch (err) {
      setError(err.message);
      if (/Süre doldu/.test(err.message)) setFaceToken(null);
    } finally { setBusy(false); }
  }

  return (
    <div className="card narrow">
      <h1>Radiowiki</h1>
      {!faceToken ? (
        <form onSubmit={submitPassword}>
          <label>E-posta<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></label>
          <label>Şifre<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
          <button disabled={busy}>Devam</button>
          <p className="muted">Hesabınız yok mu? <a href="#" onClick={(e) => { e.preventDefault(); onRegister(); }}>Kayıt olun</a></p>
        </form>
      ) : (
        <>
          <h2>Yüz doğrulama</h2>
          <p className="muted">Bu girişin videosu kaydedilir ve yönetici tarafından incelenebilir.</p>
          <FaceCapture onCapture={submitFace} buttonLabel="Doğrula" />
        </>
      )}
      {busy && <p className="hint">Kontrol ediliyor…</p>}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
