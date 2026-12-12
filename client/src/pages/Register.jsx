import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { CONSENTS } from '../consentTexts.js';
import FaceCapture from '../components/FaceCapture.jsx';

function ConsentModal({ consent, onAccept, onClose }) {
  const [scrolledToEnd, setScrolledToEnd] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (el && el.scrollHeight <= el.clientHeight + 4) setScrolledToEnd(true);
  }, []);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>{consent.title}</h2>
        <div
          className="consent-body"
          ref={ref}
          onScroll={(e) => {
            const el = e.currentTarget;
            if (el.scrollTop + el.clientHeight >= el.scrollHeight - 4) setScrolledToEnd(true);
          }}
        >
          {consent.body}
        </div>
        <div className="row">
          <button type="button" className="secondary" onClick={onClose}>Kapat</button>
          <button type="button" disabled={!scrolledToEnd} onClick={onAccept}>
            {scrolledToEnd ? 'Okudum, onaylıyorum' : 'Onaylamak için metnin sonuna kaydırın'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Register({ onDone }) {
  const [form, setForm] = useState({ name: '', email: '', institution: '', password: '', password2: '' });
  const [accepted, setAccepted] = useState({});
  const [openConsent, setOpenConsent] = useState(null);
  const [capture, setCapture] = useState(null);
  const [consentVersion, setConsentVersion] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');

  useEffect(() => { api('/api/consent-version', { token: null }).then((r) => setConsentVersion(r.version)).catch(() => {}); }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const allAccepted = CONSENTS.every((c) => accepted[c.kind]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (form.password !== form.password2) return setError('Şifreler eşleşmiyor.');
    if (form.password.length < 10) return setError('Şifre en az 10 karakter olmalı.');
    if (!allAccepted) return setError('Devam etmek için tüm metinleri okuyup onaylayın.');
    if (!capture) return setError('Yüz kaydını tamamlayın.');
    const fd = new FormData();
    for (const k of ['name', 'email', 'institution', 'password']) fd.append(k, form[k]);
    for (const c of CONSENTS) fd.append(`consent_${c.kind}`, 'true');
    fd.append('consent_version', consentVersion || '');
    fd.append('descriptor', JSON.stringify(capture.descriptor));
    fd.append('video', capture.video, 'signup.webm');
    setBusy(true);
    try {
      const r = await api('/api/auth/register', { method: 'POST', form: fd, token: null });
      setDone(r.message);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  if (done) {
    return (
      <div className="card narrow">
        <h1>Kayıt alındı</h1>
        <p>{done}</p>
        <button onClick={onDone}>Giriş ekranına dön</button>
      </div>
    );
  }

  return (
    <div className="card">
      <h1>Kayıt ol</h1>
      <form onSubmit={submit}>
        <div className="grid2">
          <label>Ad Soyad<input value={form.name} onChange={set('name')} required /></label>
          <label>E-posta<input type="email" value={form.email} onChange={set('email')} required /></label>
          <label>Kurum<input value={form.institution} onChange={set('institution')} /></label>
          <span />
          <label>Şifre (en az 10 karakter)<input type="password" value={form.password} onChange={set('password')} required /></label>
          <label>Şifre tekrar<input type="password" value={form.password2} onChange={set('password2')} required /></label>
        </div>

        <h2>Onaylar</h2>
        {CONSENTS.map((c) => (
          <label key={c.kind} className="checkbox">
            <input
              type="checkbox"
              checked={!!accepted[c.kind]}
              onChange={(e) => {
                if (e.target.checked) setOpenConsent(c);
                else setAccepted({ ...accepted, [c.kind]: false });
              }}
            />
            <span>{c.label} <a href="#" onClick={(e) => { e.preventDefault(); setOpenConsent(c); }}>Metni oku</a></span>
          </label>
        ))}

        <h2>Yüz kaydı</h2>
        {accepted.biometric ? (
          <FaceCapture onCapture={setCapture} />
        ) : (
          <p className="muted">Yüz kaydı için önce açık rıza metnini onaylayın.</p>
        )}

        {error && <p className="error">{error}</p>}
        <div className="row">
          <button type="button" className="secondary" onClick={onDone}>Vazgeç</button>
          <button disabled={busy || !allAccepted || !capture}>{busy ? 'Gönderiliyor…' : 'Kayıt ol'}</button>
        </div>
      </form>
      {openConsent && (
        <ConsentModal
          consent={openConsent}
          onClose={() => setOpenConsent(null)}
          onAccept={() => { setAccepted({ ...accepted, [openConsent.kind]: true }); setOpenConsent(null); }}
        />
      )}
    </div>
  );
}
