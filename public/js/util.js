// Ümumi köməkçilər: təhlükəsiz HTML şablonu, axtarış normallaşdırması, tarix formatı.

const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => MAP[c]);

class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(s);
const fmt = (v) => (v == null || v === false ? '' : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(fmt).join('') : esc(v));
/** html`...` — bütün dəyişənlər avtomatik qaçırılır (XSS qorunması); iç-içə html`` təhlükəsizdir. */
export function html(strings, ...vals) {
  let out = '';
  strings.forEach((s, i) => { out += s; if (i < vals.length) out += fmt(vals[i]); });
  return new Raw(out);
}
export const toStr = (v) => (v instanceof Raw ? v.s : esc(v));

/** Azərbaycan hərflərini (ə, ı, ş, ç, ğ, ö, ü) və diakritikləri sadələşdirir ki, "esq" → "Əsq" tapılsın. */
export function fold(s) {
  return String(s ?? '').toLocaleLowerCase('az')
    .replace(/ə/g, 'e').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ö/g, 'o').replace(/ü/g, 'u')
    .normalize('NFD').replace(/[̀-ͯ]/g, '');
}

const dtf = (() => { try { return new Intl.DateTimeFormat('az', { day: 'numeric', month: 'long', year: 'numeric' }); } catch { return null; } })();
export function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(String(iso).length <= 10 ? iso + 'T12:00:00' : iso);
  if (isNaN(d)) return '';
  return dtf ? dtf.format(d) : d.toLocaleDateString();
}
export const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export const STATUS = {
  read: { label: 'Oxunub', short: 'Oxunub' },
  reading: { label: 'Hazırda oxuyuram', short: 'Oxuyuram' },
  want: { label: 'Oxumaq istəyirəm', short: 'Oxumaq istəyirəm' },
};

export function hash(str) { let h = 2166136261; for (const c of String(str)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

// Dəri üz qabığı üçün klassik rənglər (əsas, tünd)
export const LEATHERS = [
  ['#7a1f2e', '#4a0f1a'], ['#1f4a37', '#0f2a1e'], ['#1f2f57', '#0f1a36'], ['#7a4a22', '#4a2810'],
  ['#4f4a1f', '#2c2810'], ['#52284f', '#2e122c'], ['#1f5256', '#0f2e31'], ['#8f6b34', '#5a3f17'],
  ['#3a2a22', '#1d130f'], ['#5b1a1a', '#330d0d'],
];
export const leather = (b) => {
  if (b.color && /^#[0-9a-f]{6}$/i.test(b.color)) return [b.color, shade(b.color, -0.38)];
  return LEATHERS[hash(b.title) % LEATHERS.length];
};
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(c + c * amt)));
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => f(c).toString(16).padStart(2, '0')).join('');
}

export const debounce = (fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export const plural = (n, one) => `${n} ${one}`;
export const pct = (b) => (b.pages ? Math.min(100, Math.round((b.current_page / b.pages) * 100)) : 0);

export function storage() {
  return {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* sakit */ } },
  };
}
