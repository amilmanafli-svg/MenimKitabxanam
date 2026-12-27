'use strict';
// İstehsalatda ilk ziyarətçinin sahib parolu yaratmasının qarşısı. Həmişə müvəqqəti SQLite istifadə edir.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

delete process.env.DATABASE_URL;
delete process.env.OWNER_PASSWORD;
process.env.NODE_ENV = 'production';
process.env.SETUP_TOKEN = 'qurulum-kodu-12345';
process.env.SQLITE_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kk-setup-')), 'test.sqlite');

const { openDb } = require('../src/db');
const { createAuth } = require('../src/auth');
const { createApp } = require('../server');

let server, base, db;
const post = async (url, body) => {
  const r = await fetch(base + url, { method: 'POST', headers: { 'X-Requested-With': 'kitabxana', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, data: await r.json(), cookie: r.headers.get('set-cookie') };
};
before(async () => { db = await openDb(); server = createApp(db, await createAuth(db)).listen(0); base = `http://127.0.0.1:${server.address().port}`; });
after(async () => { server.close(); await db.close(); });

test('sessiya: qurulum lazımdır və kod tələb olunur', async () => {
  const s = await (await fetch(base + '/api/session')).json();
  assert.equal(s.needsSetup, true); assert.equal(s.setupToken, true); assert.equal(s.owner, false);
});
test('SETUP_TOKEN təyin edilməyibsə, parol yaratmaq rədd edilir', async () => {
  const keep = process.env.SETUP_TOKEN; delete process.env.SETUP_TOKEN;
  const r = await post('/api/setup', { password: 'cox-guclu-parol' });
  process.env.SETUP_TOKEN = keep;
  assert.equal(r.status, 403); assert.match(r.data.error, /OWNER_PASSWORD/);
});
test('kodsuz və yanlış kodla rədd edilir', async () => {
  assert.equal((await post('/api/setup', { password: 'cox-guclu-parol' })).status, 403);
  assert.equal((await post('/api/setup', { password: 'cox-guclu-parol', token: 'yanlis' })).status, 403);
  const s = await (await fetch(base + '/api/session')).json();
  assert.equal(s.needsSetup, true, 'parol hələ yaradılmamalıdır');
});
test('düzgün kodla parol yaranır, ikinci dəfə rədd edilir', async () => {
  assert.equal((await post('/api/setup', { password: 'qisa', token: 'qurulum-kodu-12345' })).status, 400);
  const ok = await post('/api/setup', { password: 'cox-guclu-parol', token: 'qurulum-kodu-12345' });
  assert.equal(ok.status, 200); assert.match(ok.cookie, /HttpOnly/i);
  assert.equal((await post('/api/setup', { password: 'basqa-parol-123', token: 'qurulum-kodu-12345' })).status, 409);
  assert.equal((await post('/api/login', { password: 'cox-guclu-parol' })).status, 200);
});
