'use strict';
/**
 * Yalnız kitabxana sahibi üçün giriş sistemi.
 * Parol: OWNER_PASSWORD mühit dəyişəni (üstünlük təşkil edir) və ya ilk qurulumda verilənlər bazasında hash kimi saxlanır.
 * Sessiya: imzalı, HttpOnly, SameSite=Lax cookie (parol dəyişəndə köhnə sessiyalar avtomatik etibarsız olur).
 */
const crypto = require('crypto');
const { promisify } = require('util');
const scrypt = promisify(crypto.scrypt);

const COOKIE = 'kk_sess';
const SESSION_MS = 30 * 24 * 3600 * 1000;

async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}
async function verifyPassword(pw, stored) {
  const [alg, saltHex, keyHex] = String(stored || '').split('$');
  if (alg !== 'scrypt' || !saltHex || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const key = await scrypt(pw, Buffer.from(saltHex, 'hex'), expected.length);
  return crypto.timingSafeEqual(key, expected);
}

async function createAuth(db) {
  const getSetting = async (k) => (await db.get('SELECT value FROM settings WHERE key = ?', [k]))?.value || null;
  const setSetting = (k, v) =>
    db.run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [k, v]);

  let secret = process.env.SESSION_SECRET || (await getSetting('session_secret'));
  if (!secret) { secret = crypto.randomBytes(32).toString('hex'); await setSetting('session_secret', secret); }

  const envHash = process.env.OWNER_PASSWORD ? await hashPassword(process.env.OWNER_PASSWORD) : null;
  const currentHash = async () => envHash || (await getSetting('owner_pw'));
  const sigKey = async () => crypto.createHmac('sha256', secret).update((await currentHash()) || 'none').digest();
  const mac = async (exp) => crypto.createHmac('sha256', await sigKey()).update(String(exp)).digest('base64url');

  const attempts = new Map();
  function throttle(ip) {
    const now = Date.now();
    const e = attempts.get(ip);
    if (!e || e.reset < now) { attempts.set(ip, { n: 0, reset: now + 10 * 60 * 1000 }); return true; }
    return e.n < 8;
  }
  const fail = (ip) => { const e = attempts.get(ip); if (e) e.n++; };

  function parseCookies(header) {
    const out = {};
    for (const part of String(header || '').split(';')) {
      const i = part.indexOf('=');
      if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
    }
    return out;
  }

  return {
    async needsSetup() { return !(await currentHash()); },
    async setup(pw) {
      if (await currentHash()) return false;
      await setSetting('owner_pw', await hashPassword(pw));
      return true;
    },
    allowed: throttle,
    fail,
    async check(pw) { const h = await currentHash(); return !!h && (await verifyPassword(pw, h)); },
    async issue(req, res) {
      const exp = Date.now() + SESSION_MS;
      const secure = req.secure || req.get('x-forwarded-proto') === 'https';
      res.cookie(COOKIE, `${exp}.${await mac(exp)}`, {
        httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: SESSION_MS,
      });
    },
    clear(res) { res.clearCookie(COOKIE, { path: '/' }); },
    async isOwner(req) {
      const tok = parseCookies(req.headers.cookie)[COOKIE];
      if (!tok) return false;
      const [exp, sig] = tok.split('.');
      if (!exp || !sig || Number(exp) < Date.now()) return false;
      const good = Buffer.from(await mac(exp));
      const got = Buffer.from(sig);
      return good.length === got.length && crypto.timingSafeEqual(good, got);
    },
  };
}

module.exports = { createAuth, hashPassword };
