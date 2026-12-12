// In the desktop app the API lives on the configured server; on the web it is same-origin.
const BASE = window.radiowiki?.apiBase || '';

export function getToken() { return localStorage.getItem('rw_token'); }
export function setToken(t) { t ? localStorage.setItem('rw_token', t) : localStorage.removeItem('rw_token'); }

export async function api(path, { method = 'GET', body, token = getToken(), form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch(BASE + path, { method, headers, body: payload });
  const type = res.headers.get('content-type') || '';
  const data = type.includes('application/json') ? await res.json() : await res.blob();
  if (!res.ok) throw new Error(data?.error || `Hata (${res.status})`);
  return data;
}
