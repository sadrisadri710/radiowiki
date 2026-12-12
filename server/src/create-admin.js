// Usage: npm run create-admin -- you@example.com
// Promotes an existing (already registered, with face video) account to admin and activates it.
import { config } from './config.js';
import { openDb, audit } from './db.js';

const email = String(process.argv[2] || '').trim().toLowerCase();
if (!email) { console.error('Kullanım: npm run create-admin -- e-posta@adres.com'); process.exit(1); }
const db = openDb(config.dataDir);
const r = db.prepare("UPDATE users SET role = 'admin', status = 'active' WHERE email = ?").run(email);
if (!r.changes) { console.error('Bu e-posta ile kayıtlı hesap yok. Önce uygulamadan kayıt olun.'); process.exit(1); }
audit(db, null, 'admin_created', email, 'cli');
console.log(`${email} artık yönetici ve aktif.`);
