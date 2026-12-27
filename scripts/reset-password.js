'use strict';
// Sahib parolunu sıfırlamaq:  node scripts/reset-password.js
// (Uzaq baza üçün əvvəlcə DATABASE_URL dəyişənini təyin edin.)
const readline = require('readline');
const { openDb } = require('../src/db');
const { hashPassword } = require('../src/auth');

(async () => {
  let pw = process.argv[2];
  if (!pw) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    pw = await new Promise((r) => rl.question('Yeni parol (ən azı 8 simvol): ', (a) => { rl.close(); r(a); }));
  }
  pw = String(pw || '').replace(/[\r\n]+$/, '');
  if (pw.length < 8 || pw.length > 200) { console.error('Parol 8 ilə 200 simvol arasında olmalıdır.'); process.exit(1); }
  const db = await openDb();
  await db.run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', ['owner_pw', await hashPassword(pw)]);
  await db.close();
  console.log(`Parol yeniləndi (baza: ${db.kind === 'pg' ? 'PostgreSQL' : 'SQLite'}). Köhnə sessiyalar etibarsız oldu.`);
  if (process.env.OWNER_PASSWORD) console.log('DİQQƏT: bu mühitdə OWNER_PASSWORD təyin olunub, server həmin dəyişəni istifadə edəcək.');
})().catch((e) => { console.error('Xəta:', e.message); process.exit(1); });
