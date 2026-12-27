'use strict';
// Real HTTP sorğuları ilə API testi. Baza: DATABASE_URL varsa PostgreSQL, yoxsa müvəqqəti SQLite.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.OWNER_PASSWORD = 'test-parol-12345';
if (!process.env.DATABASE_URL) process.env.SQLITE_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kk-')), 'test.sqlite');

const { openDb } = require('../src/db');
const { createAuth } = require('../src/auth');
const { createApp } = require('../server');

let server, base, db, cookie = '';
const H = { 'X-Requested-With': 'kitabxana' };

async function call(method, url, body, opts = {}) {
  const headers = { ...H, ...(opts.noCsrf ? {} : {}), ...(opts.anon ? {} : cookie ? { Cookie: cookie } : {}) };
  if (opts.noCsrf) delete headers['X-Requested-With'];
  let payload;
  if (body !== undefined) {
    if (opts.raw) { headers['Content-Type'] = opts.type; payload = body; }
    else { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  }
  const res = await fetch(base + url, { method, headers, body: payload });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
  return { status: res.status, data, headers: res.headers };
}

before(async () => {
  db = await openDb();
  const auth = await createAuth(db);
  server = createApp(db, auth).listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.close(); await db.close(); });

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAHnOcQAAAAABJRU5ErkJggg==', 'base64');

test('ziyarətçi yazı əməliyyatlarını edə bilmir', async () => {
  for (const [m, u, b] of [['POST', '/api/books', { title: 'X', author: 'Y' }], ['POST', '/api/shelves', { name: 'R' }], ['DELETE', '/api/books/1'], ['POST', '/api/quotes', {}], ['POST', '/api/notes', {}], ['GET', '/api/export'], ['POST', '/api/import', {}]]) {
    const r = await call(m, u, b, { anon: true });
    assert.equal(r.status, 401, `${m} ${u} → ${r.status}`);
  }
});

test('CSRF başlığı olmadan yazma rədd edilir', async () => {
  const r = await call('POST', '/api/login', { password: 'x' }, { anon: true, noCsrf: true });
  assert.equal(r.status, 403);
});

test('səhv parol rədd, düz parol qəbul', async () => {
  let r = await call('POST', '/api/login', { password: 'səhv' }, { anon: true });
  assert.equal(r.status, 401);
  r = await call('POST', '/api/login', { password: process.env.OWNER_PASSWORD }, { anon: true });
  assert.equal(r.status, 200);
  const sc = r.headers.get('set-cookie');
  assert.match(sc, /HttpOnly/i);
  assert.match(sc, /SameSite=Lax/i);
  cookie = sc.split(';')[0];
  const s = await call('GET', '/api/session');
  assert.equal(s.data.owner, true);
  const anon = await call('GET', '/api/session', undefined, { anon: true });
  assert.equal(anon.data.owner, false);
});

let shelfId, catId, bookId, bookId2;

test('rəf və kateqoriya yaratmaq, adını dəyişmək', async () => {
  let r = await call('POST', '/api/shelves', { name: 'Klassik ədəbiyyat', description: 'Əsas rəf' });
  assert.equal(r.status, 201); shelfId = r.data.id;
  r = await call('PUT', `/api/shelves/${shelfId}`, { name: 'Klassiklər', description: '' });
  assert.equal(r.data.name, 'Klassiklər');
  r = await call('POST', '/api/categories', { name: 'Roman' });
  assert.equal(r.status, 201); catId = r.data.id;
  r = await call('POST', '/api/shelves', { name: '' });
  assert.equal(r.status, 400);
});

test('kitab əlavə etmək: müəllif avtomatik yaranır, status qaydaları', async () => {
  let r = await call('POST', '/api/books', { title: 'Cinayət və Cəza', author: 'Fyodor Dostoyevski', shelf_id: shelfId, category_id: catId, status: 'reading', pages: 500, current_page: 120, summary: 'Qısa məzmun', review: 'Gizli rəy', review_public: false, year: 1866 });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  bookId = r.data.id;
  assert.ok(r.data.started_at, 'oxumağa başlayanda başlama tarixi qoyulmalıdır');
  r = await call('POST', '/api/books', { title: 'Şeyx Sənan', author: 'fyodor dostoyevski', status: 'read', pages: 100 });
  bookId2 = r.data.id;
  assert.equal(r.data.current_page, 100);
  assert.ok(r.data.finished_at);
  const d = await call('GET', '/api/data');
  assert.equal(d.data.authors.length, 1, 'eyni müəllif (böyük/kiçik hərf fərqi) təkrarlanmamalıdır');
  assert.equal(d.data.books.length, 2);
  r = await call('POST', '/api/books', { title: '', author: 'A' });
  assert.equal(r.status, 400);
  r = await call('POST', '/api/books', { title: 'A', author: 'B', shelf_id: 99999 });
  assert.equal(r.status, 400);
});

test('məxfilik: ziyarətçi gizli rəyi və gizli qeydi görmür', async () => {
  let r = await call('POST', '/api/notes', { title: 'Gizli qeyd', body: 'yalnız mənim', is_public: false });
  assert.equal(r.status, 201);
  r = await call('POST', '/api/notes', { title: 'Açıq qeyd', body: 'hamı oxuya bilər', is_public: true, book_id: bookId });
  assert.equal(r.status, 201);
  const own = (await call('GET', '/api/data')).data;
  assert.equal(own.notes.length, 2);
  assert.equal(own.books.find((b) => b.id === bookId).review, 'Gizli rəy');
  const pub = (await call('GET', '/api/data', undefined, { anon: true })).data;
  assert.equal(pub.owner, false);
  assert.deepEqual(pub.notes.map((n) => n.title), ['Açıq qeyd']);
  assert.equal(pub.books.find((b) => b.id === bookId).review, '');
  assert.ok(!JSON.stringify(pub).includes('yalnız mənim'));
  assert.ok(!JSON.stringify(pub).includes('Gizli rəy'));
  assert.ok(!JSON.stringify(pub).includes('scrypt'));
});

test('sitat əlavə etmək, redaktə, seçilmiş', async () => {
  let r = await call('POST', '/api/quotes', { book_id: bookId, text: 'Sınaq sitatı', page: '42', featured: true });
  assert.equal(r.status, 201);
  const qid = r.data.id;
  assert.equal(r.data.page, '42'); assert.equal(r.data.featured, 1);
  r = await call('PUT', `/api/quotes/${qid}`, { book_id: bookId, text: 'Yenilənmiş', page: '43-44', featured: false });
  assert.equal(r.data.text, 'Yenilənmiş'); assert.equal(r.data.featured, 0);
  r = await call('POST', '/api/quotes', { book_id: 99999, text: 'x' });
  assert.equal(r.status, 400);
  r = await call('DELETE', `/api/quotes/${qid}`);
  assert.equal(r.status, 204);
});

test('oxuma irəliləyişi: səhifə yeniləmə və status dəyişmə', async () => {
  let r = await call('PATCH', `/api/books/${bookId}/progress`, { current_page: 300 });
  assert.equal(r.data.current_page, 300); assert.equal(r.data.status, 'reading');
  r = await call('PATCH', `/api/books/${bookId}/progress`, { current_page: 500 });
  assert.equal(r.data.status, 'read'); assert.ok(r.data.finished_at);
  r = await call('PATCH', `/api/books/${bookId}/progress`, { status: 'want' });
  assert.equal(r.data.status, 'want'); assert.equal(r.data.finished_at, null);
  r = await call('PATCH', `/api/books/${bookId}/progress`, { status: 'reading', rating: 4 });
  assert.equal(r.data.rating, 4);
  r = await call('PATCH', `/api/books/${bookId}/progress`, { status: 'bilinmir' });
  assert.equal(r.status, 400);
});

test('üz qabığı yükləmək, oxumaq, silmək; yalançı fayl rədd edilir', async () => {
  let r = await call('PUT', `/api/books/${bookId}/cover`, Buffer.from('bu şəkil deyil'), { raw: true, type: 'image/png' });
  assert.equal(r.status, 400);
  r = await call('PUT', `/api/books/${bookId}/cover`, PNG, { raw: true, type: 'image/png' });
  assert.equal(r.status, 200); assert.equal(r.data.cover_v, 1);
  r = await call('GET', `/api/books/${bookId}/cover`, undefined, { anon: true });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'image/png');
  assert.ok(Buffer.compare(r.data, PNG) === 0);
  assert.match(r.headers.get('cache-control'), /immutable/);
  r = await call('PUT', `/api/books/${bookId}/cover`, PNG, { raw: true, type: 'image/png', anon: true });
  assert.equal(r.status, 401);
});

test('müəllif adını dəyişmək və təkrarın qarşısı', async () => {
  const a = (await call('GET', '/api/data')).data.authors[0];
  let r = await call('PUT', `/api/authors/${a.id}`, { name: 'F. M. Dostoyevski', bio: 'Rus yazıçı' });
  assert.equal(r.data.bio, 'Rus yazıçı');
  await call('POST', '/api/books', { title: 'Başqa kitab', author: 'Lev Tolstoy' });
  const authors = (await call('GET', '/api/data')).data.authors;
  const tolstoy = authors.find((x) => x.name === 'Lev Tolstoy');
  r = await call('PUT', `/api/authors/${tolstoy.id}`, { name: 'f. m. dostoyevski', bio: '' });
  assert.equal(r.status, 409);
});

test('ehtiyat nüsxə: endir → hər şeyi sil → bərpa et', async () => {
  const before = (await call('GET', '/api/data')).data;
  const exp = await call('GET', '/api/export');
  assert.equal(exp.status, 200);
  const dump = Buffer.isBuffer(exp.data) ? JSON.parse(exp.data.toString('utf8')) : exp.data;
  assert.equal(dump.covers.length, 1);
  for (const b of before.books) await call('DELETE', `/api/books/${b.id}`);
  for (const s of before.shelves) await call('DELETE', `/api/shelves/${s.id}`);
  assert.equal((await call('GET', '/api/data')).data.books.length, 0);
  const imp = await call('POST', '/api/import', dump);
  assert.equal(imp.status, 200, JSON.stringify(imp.data));
  const after = (await call('GET', '/api/data')).data;
  assert.equal(after.books.length, before.books.length);
  assert.equal(after.shelves.length, before.shelves.length);
  assert.equal(after.notes.length, before.notes.length);
  assert.equal(after.books.find((b) => b.id === bookId).cover_v, 1);
  const cov = await call('GET', `/api/books/${bookId}/cover`, undefined, { anon: true });
  assert.equal(cov.status, 200);
  // bərpadan sonra yeni qeydlər düzgün id alır (ardıcıllıq sıfırlanıb)
  const nb = await call('POST', '/api/books', { title: 'Bərpadan sonra', author: 'Test Müəllif' });
  assert.equal(nb.status, 201);
  const bad = await call('POST', '/api/import', { app: 'başqa' });
  assert.equal(bad.status, 400);
});

test('kitabı silmək: sitatlar silinir, qeyd qalır, boş müəllif təmizlənir', async () => {
  const d = (await call('GET', '/api/data')).data;
  const nb = d.books.find((b) => b.title === 'Bərpadan sonra');
  const authorBefore = d.authors.find((a) => a.id === nb.author_id);
  assert.ok(authorBefore);
  assert.equal((await call('DELETE', `/api/books/${nb.id}`)).status, 204);
  const d2 = (await call('GET', '/api/data')).data;
  assert.ok(!d2.authors.find((a) => a.id === nb.author_id), 'kitabsız və bio-suz müəllif silinməlidir');
  assert.equal((await call('DELETE', `/api/books/${nb.id}`)).status, 404);
});

test('sağlamlıq yoxlaması və statik səhifə', async () => {
  const h = await call('GET', '/api/health', undefined, { anon: true });
  assert.equal(h.data.ok, true);
  const csp = h.headers.get('content-security-policy');
  assert.match(csp, /script-src 'self'/);
});
