import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDb } from '../src/db.js';
import { initProgramTables, refreshPool, dailyPicks, today, titleFromUrl } from '../src/program.js';

function freshDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-prog-'));
  const db = openDb(dir);
  initProgramTables(db);
  db.prepare("INSERT INTO users (id, email, name, password_hash, status) VALUES (1, 'u@x.com', 'U', 'x', 'active')").run();
  return db;
}

const SITEMAPS = {
  'https://evtoday.com/robots.txt': 'User-agent: *\nDisallow: /admin/',
  'https://evtoday.com/sitemap.xml': `<urlset>
    <url><loc>https://evtoday.com/articles/2026-nov/top-tips-for-radial-access</loc></url>
    <url><loc>https://evtoday.com/articles/2026-nov/aortic-care</loc></url>
    <url><loc>https://evtoday.com/news/some-news</loc></url>
    <url><loc>https://evtoday.com/center/tevar</loc></url></urlset>`,
  'https://www.ultrasoundcases.info/robots.txt': 'User-agent: *\nDisallow: /sitemap.xml',
  'https://www.ultrasoundcases.info/sitemap.xml': '<urlset><url><loc>https://www.ultrasoundcases.info/splenic-infarct-453/</loc></url></urlset>',
};
const fakeFetch = async (u) => {
  const body = SITEMAPS[String(u)];
  return { ok: body !== undefined, status: body ? 200 : 404, text: async () => body };
};
const quiet = { warn() {} };

test('sitemap refresh keeps only article URLs and respects robots.txt', async () => {
  const db = freshDb();
  const added = await refreshPool(db, fakeFetch, quiet);
  assert.equal(added.evtoday, 2);
  assert.equal(added.ultrasoundcases, undefined); // disallowed by robots.txt
  const titles = db.prepare('SELECT title FROM program_pool ORDER BY title').all().map((r) => r.title);
  assert.deepEqual(titles, ['Aortic care', 'Top tips for radial access']);
  // second run adds nothing new
  assert.equal((await refreshPool(db, fakeFetch, quiet)).evtoday, 0);
});

test('daily picks are stable for the day and skip read or already-picked items', async () => {
  const db = freshDb();
  await refreshPool(db, fakeFetch, quiet);
  db.prepare("INSERT INTO program_pool (url, title, kind, source) VALUES ('https://youtube.com/watch?v=1', 'Video', 'video', 'admin')").run();
  // the user already read one of the two articles
  db.prepare("INSERT INTO reading_items (user_id, site_id, url, title, is_read) VALUES (1, 'evtoday', 'https://evtoday.com/articles/2026-nov/aortic-care', 'A', 1)").run();

  const d1 = dailyPicks(db, 1, '2026-12-12');
  assert.equal(d1.length, 2);
  assert.equal(d1.find((p) => p.kind === 'article').url, 'https://evtoday.com/articles/2026-nov/top-tips-for-radial-access');
  assert.deepEqual(dailyPicks(db, 1, '2026-12-12').map((p) => p.url), d1.map((p) => p.url));

  // next day: the only unread article and the only video were already picked, so nothing new
  const d2 = dailyPicks(db, 1, '2026-12-13');
  assert.equal(d2.length, 0);

  // a user's own unread list item becomes a candidate
  db.prepare("INSERT INTO reading_items (user_id, site_id, url, title, is_read) VALUES (1, 'imaios', 'https://www.imaios.com/en/e-mri/x', 'e-MRI', 0)").run();
  const d3 = dailyPicks(db, 1, '2026-12-14');
  assert.equal(d3[0].url, 'https://www.imaios.com/en/e-mri/x');
});

test('helpers', () => {
  assert.equal(titleFromUrl('https://www.ultrasoundcases.info/splenic-infarct-453/'), 'Splenic infarct');
  assert.equal(today('Europe/Istanbul', new Date('2026-12-12T22:30:00Z')), '2026-12-13');
});
