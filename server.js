'use strict';
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const express = require('express');
const compression = require('compression');
const { openDb } = require('./src/db');
const { createAuth } = require('./src/auth');

class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const bad = (m) => new HttpError(400, m);

/* ---------- yoxlama (validation) köməkçiləri ---------- */
const str = (v, max, label, req = false) => {
  const s = String(v ?? '').replace(/\r\n/g, '\n').trim();
  if (req && !s) throw bad(`"${label}" sahəsi boş ola bilməz.`);
  if (s.length > max) throw bad(`"${label}" çox uzundur (ən çoxu ${max} simvol).`);
  return s;
};
const int = (v, min, max, label) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw bad(`"${label}" yanlış dəyərdir.`);
  return n;
};
const date = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const flag = (v, dflt = 0) => (v === undefined || v === null ? dflt : v === true || v === 1 || v === '1' || v === 'true' ? 1 : 0);
const STATUSES = ['read', 'reading', 'want'];
const now = () => new Date().toISOString();
const today = () => new Date(Date.now() + Number(process.env.TZ_OFFSET_HOURS ?? 4) * 3600 * 1000).toISOString().slice(0, 10);
const nameKey = (s) => s.toLocaleLowerCase('az').replace(/\s+/g, ' ').trim();
const idParam = (req) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw bad('Yanlış identifikator.');
  return id;
};
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
const isProd = () => process.env.NODE_ENV === 'production';
const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

function createApp(db, auth) {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(compression());

  /* ---------- təhlükəsizlik başlıqları ---------- */
  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'same-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    });
    if (req.secure || req.get('x-forwarded-proto') === 'https') res.set('Strict-Transport-Security', 'max-age=31536000');
    next();
  });

  const json = express.json({ limit: '300kb' });
  app.use((req, res, next) => (req.path === '/api/import' ? next() : json(req, res, next)));

  /* ---------- CSRF qoruması: yazma sorğuları yalnız saytın öz səhifəsindən ---------- */
  app.use('/api', (req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD') return next();
    if (req.get('x-requested-with') !== 'kitabxana') return next(new HttpError(403, 'Sorğu rədd edildi.'));
    const origin = req.get('origin');
    if (origin) { try { if (new URL(origin).host !== req.get('host')) return next(new HttpError(403, 'Sorğu rədd edildi.')); } catch { return next(new HttpError(403, 'Sorğu rədd edildi.')); } }
    next();
  });
  app.use('/api', (req, res, next) => { if (req.path !== '/health' && !/\/cover$/.test(req.path)) res.set('Cache-Control', 'no-store'); next(); });

  const requireOwner = (req, res, next) =>
    auth.isOwner(req).then((ok) => (ok ? next() : next(new HttpError(401, 'Bu əməliyyat üçün sahib kimi daxil olmalısınız.')))).catch(next);

  /* ---------- sağlamlıq və sessiya ---------- */
  app.get('/api/health', ah(async (req, res) => { await db.get('SELECT 1 AS ok'); res.json({ ok: true, db: db.kind }); }));
  app.get('/api/session', ah(async (req, res) => {
    const needsSetup = await auth.needsSetup();
    res.json({ owner: await auth.isOwner(req), needsSetup, setupToken: needsSetup && isProd() });
  }));
  app.post('/api/login', ah(async (req, res) => {
    if (!auth.allowed(req.ip)) throw new HttpError(429, 'Çox sayda uğursuz cəhd. 10 dəqiqədən sonra yenidən cəhd edin.');
    if (!(await auth.check(String(req.body?.password ?? '')))) { auth.fail(req.ip); throw new HttpError(401, 'Parol yanlışdır.'); }
    await auth.issue(req, res);
    res.json({ owner: true });
  }));
  app.post('/api/logout', (req, res) => { auth.clear(res); res.json({ owner: false }); });
  app.post('/api/setup', ah(async (req, res) => {
    if (!auth.allowed(req.ip)) throw new HttpError(429, 'Çox sayda uğursuz cəhd. 10 dəqiqədən sonra yenidən cəhd edin.');
    if (isProd()) {
      // İnternetdə ilk ziyarətçinin sahib olmasının qarşısı: yalnız serverdəki gizli kodu bilən parol yarada bilər.
      const want = process.env.SETUP_TOKEN;
      if (!want) throw new HttpError(403, 'Parol hələ təyin edilməyib. Təhlükəsizlik üçün serverdə OWNER_PASSWORD (və ya SETUP_TOKEN) dəyişənini təyin edin.');
      if (!safeEq(req.body?.token ?? '', want)) { auth.fail(req.ip); throw new HttpError(403, 'Qurulum kodu yanlışdır.'); }
    }
    const pw = String(req.body?.password ?? '');
    if (pw.length < 8) throw bad('Parol ən azı 8 simvol olmalıdır.');
    if (pw.length > 200) throw bad('Parol çox uzundur.');
    if (!(await auth.setup(pw))) throw new HttpError(409, 'Parol artıq təyin edilib.');
    await auth.issue(req, res);
    res.json({ owner: true });
  }));

  /* ---------- bütün ictimai məlumat ---------- */
  app.get('/api/data', ah(async (req, res) => {
    const isOwner = await auth.isOwner(req);
    const [shelves, categories, authors, books, quotes, notes] = await Promise.all([
      db.all('SELECT id, name, description, position FROM shelves ORDER BY position, id'),
      db.all('SELECT id, name, position FROM categories ORDER BY position, id'),
      db.all('SELECT id, name, bio FROM authors ORDER BY name'),
      db.all(`SELECT id, title, author_id, shelf_id, category_id, summary, review, review_public, status, rating, pages,
                     current_page, year, started_at, finished_at, color, cover_v, created_at, updated_at FROM books ORDER BY id`),
      db.all('SELECT id, book_id, text, page, comment, featured, created_at FROM quotes ORDER BY id DESC'),
      db.all(`SELECT id, title, body, book_id, is_public, created_at, updated_at FROM notes ${isOwner ? '' : 'WHERE is_public = 1'} ORDER BY updated_at DESC`),
    ]);
    if (!isOwner) for (const b of books) if (!b.review_public) b.review = '';
    res.json({ owner: isOwner, shelves, categories, authors, books, quotes, notes });
  }));

  /* ---------- kitablar ---------- */
  async function resolveAuthor(t, name) {
    const key = nameKey(name);
    const found = await t.get('SELECT id FROM authors WHERE name_key = ?', [key]);
    if (found) return found.id;
    return t.insert('INSERT INTO authors (name, name_key, bio, created_at) VALUES (?, ?, \'\', ?)', [name, key, now()]);
  }
  const dropOrphanAuthor = (t, id) =>
    id ? t.run("DELETE FROM authors WHERE id = ? AND bio = '' AND NOT EXISTS (SELECT 1 FROM books WHERE author_id = authors.id)", [id]) : null;

  async function parseBook(t, b) {
    const out = {
      title: str(b.title, 200, 'Kitabın adı', true),
      author: str(b.author, 120, 'Müəllif', true),
      summary: str(b.summary, 4000, 'Qısa məzmun'),
      review: str(b.review, 10000, 'Rəy'),
      review_public: flag(b.review_public, 1),
      status: STATUSES.includes(b.status) ? b.status : 'want',
      rating: int(b.rating ?? 0, 0, 5, 'Qiymət') ?? 0,
      pages: int(b.pages, 1, 20000, 'Səhifə sayı'),
      current_page: int(b.current_page ?? 0, 0, 20000, 'Hazırkı səhifə') ?? 0,
      year: int(b.year, 1, 2100, 'Nəşr ili'),
      started_at: date(b.started_at),
      finished_at: date(b.finished_at),
      shelf_id: int(b.shelf_id, 1, 2147483647, 'Rəf'),
      category_id: int(b.category_id, 1, 2147483647, 'Kateqoriya'),
      color: typeof b.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(b.color) ? b.color.toLowerCase() : null,
    };
    if (out.shelf_id && !(await t.get('SELECT id FROM shelves WHERE id = ?', [out.shelf_id]))) throw bad('Belə rəf yoxdur.');
    if (out.category_id && !(await t.get('SELECT id FROM categories WHERE id = ?', [out.category_id]))) throw bad('Belə kateqoriya yoxdur.');
    applyStatusRules(out);
    return out;
  }
  function applyStatusRules(o) {
    if (o.pages && o.current_page > o.pages) o.current_page = o.pages;
    if (o.status === 'reading' && !o.started_at) o.started_at = today();
    if (o.status === 'read') {
      if (!o.finished_at) o.finished_at = today();
      if (o.pages) o.current_page = o.pages;
    }
  }
  const BOOK_COLS = 'title, author_id, shelf_id, category_id, summary, review, review_public, status, rating, pages, current_page, year, started_at, finished_at, color';
  const bookVals = (o, authorId) => [o.title, authorId, o.shelf_id, o.category_id, o.summary, o.review, o.review_public, o.status, o.rating, o.pages, o.current_page, o.year, o.started_at, o.finished_at, o.color];
  const loadBook = async (id) => db.get('SELECT * FROM books WHERE id = ?', [id]);

  app.post('/api/books', requireOwner, ah(async (req, res) => {
    const id = await db.tx(async (t) => {
      const o = await parseBook(t, req.body || {});
      const authorId = await resolveAuthor(t, o.author);
      const ts = now();
      return t.insert(`INSERT INTO books (${BOOK_COLS}, created_at, updated_at) VALUES (${Array(15).fill('?').join(',')}, ?, ?)`, [...bookVals(o, authorId), ts, ts]);
    });
    res.status(201).json(await loadBook(id));
  }));

  app.put('/api/books/:id', requireOwner, ah(async (req, res) => {
    const id = idParam(req);
    await db.tx(async (t) => {
      const old = await t.get('SELECT author_id FROM books WHERE id = ?', [id]);
      if (!old) throw new HttpError(404, 'Kitab tapılmadı.');
      const o = await parseBook(t, req.body || {});
      const authorId = await resolveAuthor(t, o.author);
      await t.run(`UPDATE books SET ${BOOK_COLS.split(', ').map((c) => c + ' = ?').join(', ')}, updated_at = ? WHERE id = ?`, [...bookVals(o, authorId), now(), id]);
      if (old.author_id !== authorId) await dropOrphanAuthor(t, old.author_id);
    });
    res.json(await loadBook(id));
  }));

  app.patch('/api/books/:id/progress', requireOwner, ah(async (req, res) => {
    const id = idParam(req);
    const b = await loadBook(id);
    if (!b) throw new HttpError(404, 'Kitab tapılmadı.');
    const body = req.body || {};
    const o = { status: b.status, current_page: b.current_page, pages: b.pages, started_at: b.started_at, finished_at: b.finished_at, rating: b.rating };
    if (body.current_page !== undefined) {
      o.current_page = int(body.current_page, 0, 20000, 'Hazırkı səhifə') ?? 0;
      if (body.status === undefined && o.current_page > 0 && o.status === 'want') o.status = 'reading';
      if (body.status === undefined && o.pages && o.current_page >= o.pages) o.status = 'read';
    }
    if (body.status !== undefined) {
      if (!STATUSES.includes(body.status)) throw bad('Yanlış status.');
      o.status = body.status;
      if (o.status !== 'read') o.finished_at = null;
    }
    if (body.rating !== undefined) o.rating = int(body.rating, 0, 5, 'Qiymət') ?? 0;
    if (o.status === 'read' && !body.finished_at && !o.finished_at) o.finished_at = date(body.today) || today();
    if (o.status === 'reading' && !o.started_at) o.started_at = date(body.today) || today();
    applyStatusRules(o);
    await db.run('UPDATE books SET status = ?, current_page = ?, started_at = ?, finished_at = ?, rating = ?, updated_at = ? WHERE id = ?',
      [o.status, o.current_page, o.started_at, o.finished_at, o.rating, now(), id]);
    res.json(await loadBook(id));
  }));

  app.delete('/api/books/:id', requireOwner, ah(async (req, res) => {
    const id = idParam(req);
    await db.tx(async (t) => {
      const b = await t.get('SELECT author_id FROM books WHERE id = ?', [id]);
      if (!b) throw new HttpError(404, 'Kitab tapılmadı.');
      await t.run('DELETE FROM quotes WHERE book_id = ?', [id]);
      await t.run('UPDATE notes SET book_id = NULL WHERE book_id = ?', [id]);
      await t.run('DELETE FROM covers WHERE book_id = ?', [id]);
      await t.run('DELETE FROM books WHERE id = ?', [id]);
      await dropOrphanAuthor(t, b.author_id);
    });
    res.status(204).end();
  }));

  /* ---------- üz qabığı ---------- */
  const sniff = (buf) => {
    if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
    if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
    if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
    return null;
  };
  app.put('/api/books/:id/cover', requireOwner, express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '4mb' }), ah(async (req, res) => {
    const id = idParam(req);
    if (!(await loadBook(id))) throw new HttpError(404, 'Kitab tapılmadı.');
    const buf = req.body;
    const mime = Buffer.isBuffer(buf) ? sniff(buf) : null;
    if (!mime) throw bad('Yalnız JPEG, PNG və ya WebP şəkil yükləmək olar (ən çoxu 4 MB).');
    await db.tx(async (t) => {
      await t.run('DELETE FROM covers WHERE book_id = ?', [id]);
      await t.run('INSERT INTO covers (book_id, mime, data) VALUES (?, ?, ?)', [id, mime, buf]);
      await t.run('UPDATE books SET cover_v = cover_v + 1, updated_at = ? WHERE id = ?', [now(), id]);
    });
    res.json({ cover_v: (await loadBook(id)).cover_v });
  }));
  app.delete('/api/books/:id/cover', requireOwner, ah(async (req, res) => {
    const id = idParam(req);
    await db.tx(async (t) => {
      await t.run('DELETE FROM covers WHERE book_id = ?', [id]);
      await t.run('UPDATE books SET cover_v = 0, updated_at = ? WHERE id = ?', [now(), id]);
    });
    res.status(204).end();
  }));
  app.get('/api/books/:id/cover', ah(async (req, res) => {
    const c = await db.get('SELECT mime, data FROM covers WHERE book_id = ?', [idParam(req)]);
    if (!c) throw new HttpError(404, 'Üz qabığı yoxdur.');
    res.set({ 'Content-Type': c.mime, 'Cache-Control': 'public, max-age=31536000, immutable' }).send(c.data);
  }));

  /* ---------- rəflər və kateqoriyalar ---------- */
  for (const [route, table, hasDesc, label] of [['shelves', 'shelves', true, 'Rəf'], ['categories', 'categories', false, 'Kateqoriya']]) {
    const col = hasDesc ? 'id, name, description, position' : 'id, name, position';
    app.post(`/api/${route}`, requireOwner, ah(async (req, res) => {
      const name = str(req.body?.name, 80, `${label} adı`, true);
      const desc = hasDesc ? str(req.body?.description, 200, 'Təsvir') : null;
      const pos = ((await db.get(`SELECT MAX(position) AS m FROM ${table}`))?.m ?? -1) + 1;
      const id = hasDesc
        ? await db.insert('INSERT INTO shelves (name, description, position, created_at) VALUES (?, ?, ?, ?)', [name, desc, pos, now()])
        : await db.insert('INSERT INTO categories (name, position, created_at) VALUES (?, ?, ?)', [name, pos, now()]);
      res.status(201).json(await db.get(`SELECT ${col} FROM ${table} WHERE id = ?`, [id]));
    }));
    app.put(`/api/${route}-order`, requireOwner, ah(async (req, res) => {
      const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number) : [];
      if (!ids.length || ids.some((i) => !Number.isInteger(i))) throw bad('Yanlış sıralama.');
      await db.tx(async (t) => { for (let i = 0; i < ids.length; i++) await t.run(`UPDATE ${table} SET position = ? WHERE id = ?`, [i, ids[i]]); });
      res.json({ ok: true });
    }));
    app.put(`/api/${route}/:id`, requireOwner, ah(async (req, res) => {
      const id = idParam(req);
      const name = str(req.body?.name, 80, `${label} adı`, true);
      const r = hasDesc
        ? await db.run('UPDATE shelves SET name = ?, description = ? WHERE id = ?', [name, str(req.body?.description, 200, 'Təsvir'), id])
        : await db.run('UPDATE categories SET name = ? WHERE id = ?', [name, id]);
      if (!r.changes) throw new HttpError(404, `${label} tapılmadı.`);
      res.json(await db.get(`SELECT ${col} FROM ${table} WHERE id = ?`, [id]));
    }));
    app.delete(`/api/${route}/:id`, requireOwner, ah(async (req, res) => {
      const id = idParam(req);
      const fk = hasDesc ? 'shelf_id' : 'category_id';
      await db.tx(async (t) => { await t.run(`UPDATE books SET ${fk} = NULL WHERE ${fk} = ?`, [id]); await t.run(`DELETE FROM ${table} WHERE id = ?`, [id]); });
      res.status(204).end();
    }));
  }

  /* ---------- müəlliflər ---------- */
  app.put('/api/authors/:id', requireOwner, ah(async (req, res) => {
    const id = idParam(req);
    const name = str(req.body?.name, 120, 'Müəllifin adı', true);
    const bio = str(req.body?.bio, 4000, 'Müəllif haqqında');
    const dup = await db.get('SELECT id FROM authors WHERE name_key = ? AND id <> ?', [nameKey(name), id]);
    if (dup) throw new HttpError(409, 'Bu adda müəllif artıq var.');
    const r = await db.run('UPDATE authors SET name = ?, name_key = ?, bio = ? WHERE id = ?', [name, nameKey(name), bio, id]);
    if (!r.changes) throw new HttpError(404, 'Müəllif tapılmadı.');
    res.json(await db.get('SELECT id, name, bio FROM authors WHERE id = ?', [id]));
  }));

  /* ---------- sitatlar ---------- */
  const parseQuote = async (b) => {
    const bookId = int(b.book_id, 1, 2147483647, 'Kitab');
    if (!bookId || !(await loadBook(bookId))) throw bad('Sitat üçün kitab seçin.');
    return [bookId, str(b.text, 3000, 'Sitat', true), str(b.page, 30, 'Səhifə'), str(b.comment, 1000, 'Şərh'), flag(b.featured)];
  };
  app.post('/api/quotes', requireOwner, ah(async (req, res) => {
    const id = await db.insert('INSERT INTO quotes (book_id, text, page, comment, featured, created_at) VALUES (?, ?, ?, ?, ?, ?)', [...(await parseQuote(req.body || {})), now()]);
    res.status(201).json(await db.get('SELECT id, book_id, text, page, comment, featured, created_at FROM quotes WHERE id = ?', [id]));
  }));
  app.put('/api/quotes/:id', requireOwner, ah(async (req, res) => {
    const id = idParam(req);
    const r = await db.run('UPDATE quotes SET book_id = ?, text = ?, page = ?, comment = ?, featured = ? WHERE id = ?', [...(await parseQuote(req.body || {})), id]);
    if (!r.changes) throw new HttpError(404, 'Sitat tapılmadı.');
    res.json(await db.get('SELECT id, book_id, text, page, comment, featured, created_at FROM quotes WHERE id = ?', [id]));
  }));
  app.delete('/api/quotes/:id', requireOwner, ah(async (req, res) => { await db.run('DELETE FROM quotes WHERE id = ?', [idParam(req)]); res.status(204).end(); }));

  /* ---------- şəxsi ədəbi qeydlər ---------- */
  const parseNote = async (b) => {
    const bookId = int(b.book_id, 1, 2147483647, 'Kitab');
    if (bookId && !(await loadBook(bookId))) throw bad('Belə kitab yoxdur.');
    return [str(b.title, 200, 'Başlıq', true), str(b.body, 20000, 'Qeyd'), bookId, flag(b.is_public)];
  };
  app.post('/api/notes', requireOwner, ah(async (req, res) => {
    const ts = now();
    const id = await db.insert('INSERT INTO notes (title, body, book_id, is_public, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [...(await parseNote(req.body || {})), ts, ts]);
    res.status(201).json(await db.get('SELECT id, title, body, book_id, is_public, created_at, updated_at FROM notes WHERE id = ?', [id]));
  }));
  app.put('/api/notes/:id', requireOwner, ah(async (req, res) => {
    const id = idParam(req);
    const r = await db.run('UPDATE notes SET title = ?, body = ?, book_id = ?, is_public = ?, updated_at = ? WHERE id = ?', [...(await parseNote(req.body || {})), now(), id]);
    if (!r.changes) throw new HttpError(404, 'Qeyd tapılmadı.');
    res.json(await db.get('SELECT id, title, body, book_id, is_public, created_at, updated_at FROM notes WHERE id = ?', [id]));
  }));
  app.delete('/api/notes/:id', requireOwner, ah(async (req, res) => { await db.run('DELETE FROM notes WHERE id = ?', [idParam(req)]); res.status(204).end(); }));

  /* ---------- ehtiyat nüsxə: endirmək və bərpa etmək ---------- */
  app.get('/api/export', requireOwner, ah(async (req, res) => {
    const withCovers = req.query.covers !== '0';
    const out = { app: 'klassik-kitabxana', version: 1, exported_at: now() };
    for (const t of ['shelves', 'categories', 'authors', 'books', 'quotes', 'notes']) out[t] = await db.all(`SELECT * FROM ${t} ORDER BY id`);
    out.covers = withCovers ? (await db.all('SELECT book_id, mime, data FROM covers ORDER BY book_id')).map((c) => ({ book_id: c.book_id, mime: c.mime, data: Buffer.from(c.data).toString('base64') })) : [];
    res.set({ 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="kitabxana-ehtiyat-${today()}.json"` });
    res.send(JSON.stringify(out));
  }));

  app.post('/api/import', requireOwner, express.json({ limit: '80mb' }), ah(async (req, res) => {
    const d = req.body;
    if (!d || d.app !== 'klassik-kitabxana' || d.version !== 1) throw bad('Bu fayl kitabxana ehtiyat nüsxəsi deyil.');
    const arr = (k) => { if (!Array.isArray(d[k])) throw bad(`Ehtiyat faylı zədəlidir ("${k}" yoxdur).`); return d[k]; };
    const I = (v, label) => { const n = int(v, 0, 2147483647, label); return n; };
    const T = (v, max, label, req) => str(v, max, label, req);
    const counts = await db.tx(async (t) => {
      for (const tb of ['quotes', 'notes', 'covers', 'books', 'authors', 'categories', 'shelves']) await t.run(`DELETE FROM ${tb}`);
      for (const r of arr('shelves')) await t.run('INSERT INTO shelves (id, name, description, position, created_at) VALUES (?,?,?,?,?)', [I(r.id), T(r.name, 80, 'Rəf', true), T(r.description, 200, 'Təsvir'), I(r.position) ?? 0, T(r.created_at, 40, 'Tarix') || now()]);
      for (const r of arr('categories')) await t.run('INSERT INTO categories (id, name, position, created_at) VALUES (?,?,?,?)', [I(r.id), T(r.name, 80, 'Kateqoriya', true), I(r.position) ?? 0, T(r.created_at, 40, 'Tarix') || now()]);
      for (const r of arr('authors')) await t.run('INSERT INTO authors (id, name, name_key, bio, created_at) VALUES (?,?,?,?,?)', [I(r.id), T(r.name, 120, 'Müəllif', true), nameKey(T(r.name, 120, 'Müəllif', true)), T(r.bio, 4000, 'Bio'), T(r.created_at, 40, 'Tarix') || now()]);
      for (const r of arr('books')) {
        await t.run(`INSERT INTO books (id, ${BOOK_COLS}, cover_v, created_at, updated_at) VALUES (${Array(19).fill('?').join(',')})`, [
          I(r.id), T(r.title, 200, 'Ad', true), I(r.author_id), I(r.shelf_id), I(r.category_id), T(r.summary, 4000, 'Məzmun'), T(r.review, 10000, 'Rəy'), flag(r.review_public, 1),
          STATUSES.includes(r.status) ? r.status : 'want', int(r.rating ?? 0, 0, 5, 'Qiymət') ?? 0, int(r.pages, 1, 20000, 'Səhifə'), int(r.current_page ?? 0, 0, 20000, 'Səhifə') ?? 0, int(r.year, 1, 2100, 'İl'),
          date(r.started_at), date(r.finished_at), /^#[0-9a-fA-F]{6}$/.test(r.color || '') ? r.color : null, 0, T(r.created_at, 40, 'Tarix') || now(), T(r.updated_at, 40, 'Tarix') || now()]);
      }
      for (const c of arr('covers')) {
        const buf = Buffer.from(String(c.data || ''), 'base64');
        const mime = sniff(buf);
        if (!mime) continue;
        await t.run('INSERT INTO covers (book_id, mime, data) VALUES (?,?,?)', [I(c.book_id), mime, buf]);
        await t.run('UPDATE books SET cover_v = 1 WHERE id = ?', [I(c.book_id)]);
      }
      for (const r of arr('quotes')) await t.run('INSERT INTO quotes (id, book_id, text, page, comment, featured, created_at) VALUES (?,?,?,?,?,?,?)', [I(r.id), I(r.book_id), T(r.text, 3000, 'Sitat', true), T(r.page, 30, 'Səhifə'), T(r.comment, 1000, 'Şərh'), flag(r.featured), T(r.created_at, 40, 'Tarix') || now()]);
      for (const r of arr('notes')) await t.run('INSERT INTO notes (id, title, body, book_id, is_public, created_at, updated_at) VALUES (?,?,?,?,?,?,?)', [I(r.id), T(r.title, 200, 'Başlıq', true), T(r.body, 20000, 'Qeyd'), I(r.book_id), flag(r.is_public), T(r.created_at, 40, 'Tarix') || now(), T(r.updated_at, 40, 'Tarix') || now()]);
      return { books: d.books.length, quotes: d.quotes.length, notes: d.notes.length };
    });
    if (db.kind === 'pg') {
      for (const tb of ['shelves', 'categories', 'authors', 'books', 'quotes', 'notes']) {
        await db.run(`SELECT setval(pg_get_serial_sequence('${tb}', 'id'), COALESCE((SELECT MAX(id) FROM ${tb}), 1), (SELECT MAX(id) IS NOT NULL FROM ${tb}))`);
      }
    }
    res.json({ ok: true, ...counts });
  }));

  app.use('/api', (req, res, next) => next(new HttpError(404, 'Belə ünvan yoxdur.')));

  /* ---------- statik fayllar ---------- */
  app.use(express.static(path.join(__dirname, 'public'), {
    setHeaders(res, file) {
      if (/\.(woff2|png|jpg|svg|ico)$/.test(file)) res.set('Cache-Control', 'public, max-age=2592000');
      else res.set('Cache-Control', 'no-cache');
    },
  }));
  app.use((req, res) => res.status(404).type('text/plain; charset=utf-8').send('Səhifə tapılmadı.'));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.too.large') err = new HttpError(413, 'Göndərilən məlumat çox böyükdür.');
    else if (err.type === 'entity.parse.failed') err = new HttpError(400, 'Göndərilən məlumat oxuna bilmədi.');
    const status = err.status || 500;
    if (status >= 500) console.error('[xəta]', err);
    res.status(status).json({ error: status >= 500 ? 'Serverdə xəta baş verdi. Bir az sonra yenidən cəhd edin.' : err.message });
  });
  return app;
}

async function start() {
  let db;
  try { db = await openDb(); } catch (e) {
    console.error('Verilənlər bazasına qoşulmaq alınmadı:', e.message);
    console.error('DATABASE_URL dəyişənini yoxlayın (README.md-də izah olunub).');
    process.exit(1);
  }
  const auth = await createAuth(db);
  const app = createApp(db, auth);
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', async () => {
    console.log(`Mənim Klassik Kitabxanam işləyir (baza: ${db.kind === 'pg' ? 'PostgreSQL' : 'SQLite'})`);
    console.log(`  Kompüterdə açın:  http://localhost:${port}`);
    for (const list of Object.values(os.networkInterfaces())) for (const n of list || []) if (n.family === 'IPv4' && !n.internal) console.log(`  Telefondan (eyni Wi-Fi):  http://${n.address}:${port}`);
    console.log('  Dayandırmaq üçün: Ctrl + C');
    if (await auth.needsSetup()) console.log(isProd() ? '  DİQQƏT: sahib parolu təyin edilməyib. OWNER_PASSWORD təyin edin.' : '  İlk dəfədir: saytda qıfıl ikonuna basıb sahib parolunuzu yaradın.');
    if (db.kind === 'sqlite' && process.env.NODE_ENV === 'production') console.warn('DİQQƏT: istehsalatda SQLite fayl yaddaşı müvəqqətidir. DATABASE_URL təyin edin.');
  });
}

if (require.main === module) start();
module.exports = { createApp };
