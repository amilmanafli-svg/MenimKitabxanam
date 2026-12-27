// Ortaq interfeys hissələri: ikonlar, üz qabığı/qabırğa, ulduzlar, pəncərələr (modal), bildirişlər və bütün formlar.
import { html, raw, esc, fold, fmtDate, STATUS, LEATHERS, leather, hash, todayISO } from './util.js';
import { api } from './api.js';
import { S, reload } from './state.js';

/* ---------------- ikonlar ---------------- */
const P = {
  menu: 'M4 7h16M4 12h16M4 17h16', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3',
  edit: 'M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.2 6.5 20.2l1-6.2L3 9.6l6.2-.9L12 3z',
  sliders: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M8 15v4',
  logout: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14', upload: 'M12 16V5M7 9l5-5 5 5M5 20h14',
  check: 'M5 12l5 5 9-10', lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
  up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  rows: 'M5 4v16M10 6v14M15 4v16M20 8v12', quote: 'M10 7H5v6h4l-2 4M19 7h-5v6h4l-2 4',
};
export const ic = (n, cls = '') => raw(`<svg class="ic ${cls}" viewBox="0 0 24 24" width="20" height="20" fill="${n === 'star' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`);

/* ---------------- bildiriş ---------------- */
export function toast(msg, kind = 'ok') {
  const root = document.getElementById('toast-root');
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => el.classList.add('out'), kind === 'err' ? 5000 : 2600);
  setTimeout(() => el.remove(), kind === 'err' ? 5500 : 3000);
}

/* ---------------- ulduzlar ---------------- */
export function stars(n, { id = null, big = false } = {}) {
  const items = [1, 2, 3, 4, 5].map((i) => {
    const on = i <= n;
    const s = html`<span class="st ${on ? 'on' : ''}">${ic('star')}</span>`;
    return id ? html`<button type="button" class="st-btn" data-act="set-rating" data-id="${id}" data-rating="${n === i ? 0 : i}" aria-label="${i} ulduz">${s}</button>` : s;
  });
  return html`<span class="stars ${big ? 'big' : ''}" role="img" aria-label="5 üzərindən ${n} ulduz">${items}</span>`;
}

/* ---------------- üz qabığı və qabırğa ---------------- */
export function coverHtml(b) {
  const [c1, c2] = leather(b);
  const len = b.title.length;
  const tier = len > 46 ? 't4' : len > 30 ? 't3' : len > 16 ? 't2' : 't1';
  const inner = b.cover_v > 0
    ? html`<img class="cover-img" src="/api/books/${b.id}/cover?v=${b.cover_v}" alt="" loading="lazy" decoding="async">`
    : html`<span class="cover-frame"></span><span class="cover-title ${tier}">${b.title}</span><span class="cover-orn">❦</span><span class="cover-author">${b.authorName}</span>`;
  const ribbon = b.status === 'reading' ? html`<span class="ribbon reading" title="Hazırda oxuyuram"></span>` : b.status === 'read' ? html`<span class="ribbon read" title="Oxunub"></span>` : '';
  return html`<span class="cover ${b.cover_v > 0 ? 'has-img' : 'gen'}" style="--bc:${c1};--bc2:${c2}">${inner}${ribbon}</span>`;
}
export function bookLink(b) {
  return html`<a class="book" href="#/kitab/${b.id}" title="${b.title} — ${b.authorName}" aria-label="${b.title}, ${b.authorName}">${coverHtml(b)}</a>`;
}
export function spineLink(b) {
  const [c1, c2] = leather(b);
  const h = 150 + (hash(b.title) % 46);
  const w = Math.max(30, Math.min(54, 26 + Math.round((b.pages || 240) / 20)));
  return html`<a class="spine-cell" href="#/kitab/${b.id}" title="${b.title} — ${b.authorName}" aria-label="${b.title}, ${b.authorName}">
    <span class="spine" style="--bc:${c1};--bc2:${c2};--w:${w}px;--h:${h}px"><span class="spine-text">${b.title}</span></span></a>`;
}

export function emptyState(text, sub = '', action = '') {
  return html`<div class="empty"><div class="empty-orn">❦</div><p class="empty-t">${text}</p>${sub ? html`<p class="empty-s">${sub}</p>` : ''}${action}</div>`;
}

/* ---------------- modal ---------------- */
let openCount = 0;
export function openModal({ title, content, size = 'md', onClose, dismissible = true }) {
  const root = document.getElementById('modal-root');
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal-back"></div><section class="modal ${size}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <header class="modal-head"><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Bağla">${ic('close').s}</button></header>
    <div class="modal-body">${content.s ?? esc(content)}</div></section>`;
  const prevFocus = document.activeElement;
  root.appendChild(wrap);
  document.body.classList.add('modal-open');
  openCount++;
  let closed = false;
  const close = (result) => {
    if (closed) return; closed = true;
    wrap.remove(); openCount--;
    if (!openCount) document.body.classList.remove('modal-open');
    document.removeEventListener('keydown', onKey, true);
    prevFocus?.focus?.();
    onClose?.(result);
  };
  const onKey = (e) => { if (e.key === 'Escape' && dismissible && wrap === root.lastElementChild) { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onKey, true);
  wrap.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]') || (dismissible && e.target.classList.contains('modal-back'))) close();
  });
  const first = wrap.querySelector('input:not([type=hidden]):not([type=radio]):not([type=file]), textarea, select');
  if (first && !matchMedia('(pointer: coarse)').matches) first.focus();
  return { el: wrap, close, body: wrap.querySelector('.modal-body') };
}

export function confirmDialog({ title = 'Təsdiq', message, confirm = 'Bəli', danger = false }) {
  return new Promise((resolve) => {
    const m = openModal({
      title, size: 'sm', onClose: (r) => resolve(r === true),
      content: html`<p class="confirm-msg">${message}</p><div class="form-actions"><button class="btn ghost" data-close type="button">Ləğv et</button><button class="btn ${danger ? 'danger' : 'gold'}" data-ok type="button">${confirm}</button></div>`,
    });
    m.el.querySelector('[data-ok]').addEventListener('click', () => m.close(true));
  });
}

/* ---------------- form köməkçiləri ---------------- */
function formError(form, msg) {
  let el = form.querySelector('.form-error');
  if (!el) { el = document.createElement('p'); el.className = 'form-error'; el.setAttribute('role', 'alert'); form.querySelector('.form-actions').before(el); }
  el.textContent = msg; el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
async function guarded(form, btn, fn) {
  const btns = form.querySelectorAll('button'); btns.forEach((x) => (x.disabled = true));
  try { await fn(); } catch (e) { formError(form, e.message || 'Xəta baş verdi.'); btns.forEach((x) => (x.disabled = false)); return false; }
  return true;
}
const num = (v) => (v === '' || v == null ? null : Number(v));

/* ---------------- kitab seçici (sitat və qeyd üçün) ---------------- */
function pickerHtml(selected) {
  const b = selected ? S.maps.books.get(selected) : null;
  return html`<div class="picker" data-picker><input type="hidden" name="book_id" value="${b ? b.id : ''}">
    <input type="text" class="picker-input" placeholder="Kitab adı və ya müəllif yazın…" autocomplete="off" value="${b ? b.title + ' — ' + b.authorName : ''}">
    <ul class="picker-list hidden" role="listbox"></ul></div>`;
}
function bindPicker(root) {
  const p = root.querySelector('[data-picker]'); if (!p) return;
  const hid = p.querySelector('[type=hidden]'), inp = p.querySelector('.picker-input'), list = p.querySelector('.picker-list');
  const show = () => {
    const q = fold(inp.value).split(/\s+/).filter(Boolean);
    const hits = S.data.books.filter((b) => q.every((t) => b.hay.includes(t))).slice(0, 40);
    list.innerHTML = hits.length ? hits.map((b) => `<li><button type="button" data-id="${b.id}"><strong>${esc(b.title)}</strong><span>${esc(b.authorName)}</span></button></li>`).join('') : '<li class="none">Heç nə tapılmadı</li>';
    list.classList.remove('hidden');
  };
  inp.addEventListener('focus', show);
  inp.addEventListener('input', () => { hid.value = ''; show(); });
  list.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest('button[data-id]'); if (!btn) return;
    e.preventDefault();
    const b = S.maps.books.get(Number(btn.dataset.id));
    hid.value = b.id; inp.value = `${b.title} — ${b.authorName}`; list.classList.add('hidden');
  });
  inp.addEventListener('blur', () => setTimeout(() => list.classList.add('hidden'), 120));
}

/* ---------------- üz qabığını kiçildir ---------------- */
async function resizeCover(file) {
  let src, w, h;
  try { src = await createImageBitmap(file); w = src.width; h = src.height; }
  catch {
    src = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Şəkil oxuna bilmədi. JPG, PNG və ya WebP seçin.')); i.src = URL.createObjectURL(file); });
    w = src.naturalWidth; h = src.naturalHeight;
  }
  const k = Math.min(1, 640 / w, 960 / h);
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(src, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
  if (!blob) throw new Error('Şəkil emal edilə bilmədi.');
  return blob;
}

/* ================= KİTAB FORMU ================= */
export function openBookForm(book, { goto = false } = {}) {
  const d = S.data;
  const b = book || { status: 'want', review_public: 1, rating: 0 };
  const statusSeg = Object.entries(STATUS).map(([v, s]) => html`<label><input type="radio" name="status" value="${v}" ${b.status === v ? 'checked' : ''}><span>${s.label}</span></label>`);
  const m = openModal({
    title: book ? 'Kitabı redaktə et' : 'Yeni kitab əlavə et', size: 'lg',
    content: html`<form class="form" novalidate>
      <div class="field"><label for="f-title">Kitabın adı *</label><input id="f-title" name="title" maxlength="200" required value="${b.title || ''}"></div>
      <div class="field"><label for="f-author">Müəllif *</label><input id="f-author" name="author" maxlength="120" list="dl-authors" required value="${b.authorName && book ? b.authorName : ''}" autocomplete="off">
        <datalist id="dl-authors">${d.authors.map((a) => html`<option value="${a.name}"></option>`)}</datalist></div>
      <div class="field"><span class="lbl">Oxuma statusu</span><div class="seg">${statusSeg}</div></div>
      <div class="grid2">
        <div class="field"><label for="f-shelf">Rəf</label><select id="f-shelf" name="shelf_id"><option value="">— Rəfsiz —</option>
          ${d.shelves.map((s) => html`<option value="${s.id}" ${b.shelf_id === s.id ? 'selected' : ''}>${s.name}</option>`)}<option value="__new__">＋ Yeni rəf yarat…</option></select>
          <input class="hidden mt" name="new_shelf" maxlength="80" placeholder="Yeni rəfin adı"></div>
        <div class="field"><label for="f-cat">Kateqoriya</label><select id="f-cat" name="category_id"><option value="">— Kateqoriyasız —</option>
          ${d.categories.map((s) => html`<option value="${s.id}" ${b.category_id === s.id ? 'selected' : ''}>${s.name}</option>`)}<option value="__new__">＋ Yeni kateqoriya yarat…</option></select>
          <input class="hidden mt" name="new_category" maxlength="80" placeholder="Yeni kateqoriyanın adı"></div>
      </div>
      <div class="grid3">
        <div class="field"><label for="f-pages">Səhifə sayı</label><input id="f-pages" name="pages" type="number" inputmode="numeric" min="1" max="20000" value="${b.pages ?? ''}"></div>
        <div class="field"><label for="f-cur">Hazırkı səhifə</label><input id="f-cur" name="current_page" type="number" inputmode="numeric" min="0" max="20000" value="${b.current_page || ''}"></div>
        <div class="field"><label for="f-year">Nəşr ili</label><input id="f-year" name="year" type="number" inputmode="numeric" min="1" max="2100" value="${b.year ?? ''}"></div>
      </div>
      <div class="grid2">
        <div class="field"><label for="f-start">Oxumağa başlama tarixi</label><input id="f-start" name="started_at" type="date" value="${b.started_at || ''}"></div>
        <div class="field"><label for="f-fin">Bitirmə tarixi</label><input id="f-fin" name="finished_at" type="date" value="${b.finished_at || ''}"></div>
      </div>
      <div class="field"><span class="lbl">Qiymətim</span><div class="rate-input" data-rate>${[1, 2, 3, 4, 5].map((i) => html`<button type="button" class="st-btn" data-v="${i}" aria-label="${i} ulduz"><span class="st ${i <= b.rating ? 'on' : ''}">${ic('star')}</span></button>`)}<input type="hidden" name="rating" value="${b.rating || 0}"></div></div>
      <div class="field"><label for="f-sum">Qısa məzmun</label><textarea id="f-sum" name="summary" rows="4" maxlength="4000">${b.summary || ''}</textarea></div>
      <div class="field"><label for="f-rev">Mənim fikir və rəyim</label><textarea id="f-rev" name="review" rows="5" maxlength="10000">${b.review || ''}</textarea>
        <label class="check"><input type="checkbox" name="review_public" ${b.review_public ? 'checked' : ''}> Rəyi ziyarətçilərə göstər</label></div>
      <div class="field"><span class="lbl">Üz qabığı</span>
        <div class="cover-up"><div class="cover-prev" id="cover-prev">${book && b.cover_v > 0 ? html`<img src="/api/books/${b.id}/cover?v=${b.cover_v}" alt="">` : html`<span>Şəkil yoxdur</span>`}</div>
          <div class="cover-up-side"><label class="btn ghost sm file-btn">${ic('upload')} Şəkil seç<input type="file" name="cover" accept="image/*" hidden></label>
            ${book && b.cover_v > 0 ? html`<label class="check"><input type="checkbox" name="remove_cover"> Üz qabığını sil</label>` : ''}
            <p class="hint">Şəkil avtomatik kiçildilir. Yüklənməsə, aşağıdakı rəngdə dəri üzlük göstərilir.</p></div></div>
        <div class="swatches" role="radiogroup" aria-label="Üzlük rəngi"><label title="Avtomatik"><input type="radio" name="color" value="" ${!b.color ? 'checked' : ''}><span class="sw auto">A</span></label>
          ${LEATHERS.map(([c]) => html`<label><input type="radio" name="color" value="${c}" ${b.color === c ? 'checked' : ''}><span class="sw" style="background:${c}"></span></label>`)}</div></div>
      <div class="form-actions">
        <button type="button" class="btn ghost" data-close>Ləğv et</button>
        ${book ? '' : html`<button type="submit" class="btn ghost" value="again">Saxla və yenisini əlavə et</button>`}
        <button type="submit" class="btn gold" value="save">Saxla</button>
      </div></form>`,
  });
  const form = m.el.querySelector('form');
  for (const [sel, nn] of [['shelf_id', 'new_shelf'], ['category_id', 'new_category']]) {
    form[sel].addEventListener('change', () => form[nn].classList.toggle('hidden', form[sel].value !== '__new__'));
  }
  const rate = form.querySelector('[data-rate]'), rin = rate.querySelector('[name=rating]');
  rate.addEventListener('click', (e) => {
    const bt = e.target.closest('[data-v]'); if (!bt) return;
    const v = Number(bt.dataset.v); rin.value = Number(rin.value) === v ? 0 : v;
    rate.querySelectorAll('[data-v]').forEach((x) => x.firstElementChild.classList.toggle('on', Number(x.dataset.v) <= Number(rin.value)));
  });
  form.cover.addEventListener('change', () => {
    const f = form.cover.files[0]; if (!f) return;
    const prev = m.el.querySelector('#cover-prev'); prev.innerHTML = '';
    const img = new Image(); img.src = URL.createObjectURL(f); img.alt = ''; prev.appendChild(img);
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const again = e.submitter?.value === 'again';
    const fd = new FormData(form);
    const title = String(fd.get('title')).trim(), author = String(fd.get('author')).trim();
    if (!title) return formError(form, 'Kitabın adını yazın.');
    if (!author) return formError(form, 'Müəllifin adını yazın.');
    let savedId;
    const ok = await guarded(form, null, async () => {
      let shelf = fd.get('shelf_id'), cat = fd.get('category_id');
      if (shelf === '__new__') { const n = String(fd.get('new_shelf')).trim(); if (!n) throw new Error('Yeni rəfin adını yazın.'); shelf = (await api.addShelf({ name: n })).id; }
      if (cat === '__new__') { const n = String(fd.get('new_category')).trim(); if (!n) throw new Error('Yeni kateqoriyanın adını yazın.'); cat = (await api.addCategory({ name: n })).id; }
      const body = {
        title, author, status: fd.get('status'), shelf_id: num(shelf), category_id: num(cat), pages: num(fd.get('pages')), current_page: num(fd.get('current_page')) ?? 0,
        year: num(fd.get('year')), started_at: fd.get('started_at') || null, finished_at: fd.get('finished_at') || null, rating: Number(fd.get('rating')) || 0,
        summary: fd.get('summary'), review: fd.get('review'), review_public: fd.get('review_public') === 'on', color: fd.get('color') || null,
      };
      if (body.status === 'reading' && !body.started_at) body.started_at = todayISO();
      if (body.status === 'read' && !body.finished_at) body.finished_at = todayISO();
      const saved = book ? await api.saveBook(book.id, body) : await api.addBook(body);
      savedId = saved.id;
      const file = form.cover.files[0];
      if (file) await api.putCover(saved.id, await resizeCover(file));
      else if (fd.get('remove_cover') === 'on') await api.delCover(saved.id);
      await reload();
    });
    if (!ok) return;
    m.close();
    toast(book ? 'Dəyişikliklər saxlanıldı.' : 'Kitab rəfə əlavə edildi.');
    if (again) openBookForm(null);
    else if (goto && savedId) location.hash = `#/kitab/${savedId}`;
  });
  return m;
}

/* ================= SİTAT FORMU ================= */
export function openQuoteForm(q, bookId) {
  const e0 = q || { featured: 0 };
  const m = openModal({
    title: q ? 'Sitatı redaktə et' : 'Yeni sitat əlavə et',
    content: html`<form class="form" novalidate>
      <div class="field"><label>Hansı kitabdan? *</label>${pickerHtml(q ? q.book_id : bookId)}</div>
      <div class="field"><label for="q-text">Sitat *</label><textarea id="q-text" name="text" rows="6" maxlength="3000">${e0.text || ''}</textarea></div>
      <div class="field"><label for="q-page">Səhifə</label><input id="q-page" name="page" maxlength="30" placeholder="məs. 142" value="${e0.page || ''}"></div>
      <div class="field"><label for="q-com">Şəxsi şərhim</label><textarea id="q-com" name="comment" rows="3" maxlength="1000">${e0.comment || ''}</textarea></div>
      <label class="check"><input type="checkbox" name="featured" ${e0.featured ? 'checked' : ''}> Seçilmiş sitat (ana səhifədə göstərilə bilər)</label>
      <div class="form-actions"><button type="button" class="btn ghost" data-close>Ləğv et</button><button class="btn gold" type="submit">Saxla</button></div></form>`,
  });
  bindPicker(m.el);
  const form = m.el.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    if (!fd.get('book_id')) return formError(form, 'Siyahıdan kitab seçin.');
    if (!String(fd.get('text')).trim()) return formError(form, 'Sitatın mətnini yazın.');
    const body = { book_id: Number(fd.get('book_id')), text: fd.get('text'), page: fd.get('page'), comment: fd.get('comment'), featured: fd.get('featured') === 'on' };
    const ok = await guarded(form, null, async () => { q ? await api.saveQuote(q.id, body) : await api.addQuote(body); await reload(); });
    if (ok) { m.close(); toast('Sitat saxlanıldı.'); }
  });
}

/* ================= QEYD FORMU / BAXIŞI ================= */
export function openNoteForm(n) {
  const e0 = n || { is_public: 0 };
  const m = openModal({
    title: n ? 'Qeydi redaktə et' : 'Yeni ədəbi qeyd', size: 'lg',
    content: html`<form class="form" novalidate>
      <div class="field"><label for="n-title">Başlıq *</label><input id="n-title" name="title" maxlength="200" value="${e0.title || ''}"></div>
      <div class="field"><label for="n-body">Qeydim</label><textarea id="n-body" name="body" rows="12" maxlength="20000">${e0.body || ''}</textarea></div>
      <div class="field"><label>Əlaqəli kitab (könüllü)</label>${pickerHtml(n ? n.book_id : null)}</div>
      <label class="check"><input type="checkbox" name="is_public" ${e0.is_public ? 'checked' : ''}> Ziyarətçilərə göstər <small>(işarələnməsə, yalnız siz görürsünüz)</small></label>
      <div class="form-actions"><button type="button" class="btn ghost" data-close>Ləğv et</button><button class="btn gold" type="submit">Saxla</button></div></form>`,
  });
  bindPicker(m.el);
  const form = m.el.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    if (!String(fd.get('title')).trim()) return formError(form, 'Qeyd üçün başlıq yazın.');
    const body = { title: fd.get('title'), body: fd.get('body'), book_id: num(fd.get('book_id')), is_public: fd.get('is_public') === 'on' };
    const ok = await guarded(form, null, async () => { n ? await api.saveNote(n.id, body) : await api.addNote(body); await reload(); });
    if (ok) { m.close(); toast('Qeyd saxlanıldı.'); }
  });
}
export function openNoteView(n) {
  const b = n.book_id ? S.maps.books.get(n.book_id) : null;
  const m = openModal({
    title: n.title, size: 'lg',
    content: html`<article class="note-full"><p class="note-meta">${fmtDate(n.updated_at)}${b ? html` · <a href="#/kitab/${b.id}" data-close>${b.title}</a>` : ''}${S.owner ? html` · <span class="pill">${n.is_public ? 'Ziyarətçilərə açıq' : 'Yalnız mən'}</span>` : ''}</p>
      <div class="prose">${n.body || '—'}</div></article>
      ${S.owner ? html`<div class="form-actions"><button class="btn danger" data-del type="button">${ic('trash')} Sil</button><button class="btn gold" data-edit type="button">${ic('edit')} Redaktə et</button></div>` : ''}`,
  });
  m.el.querySelector('[data-edit]')?.addEventListener('click', () => { m.close(); openNoteForm(n); });
  m.el.querySelector('[data-del]')?.addEventListener('click', async () => {
    if (!(await confirmDialog({ title: 'Qeydi sil', message: `"${n.title}" qeydi həmişəlik silinsin?`, confirm: 'Sil', danger: true }))) return;
    try { await api.delNote(n.id); await reload(); m.close(); toast('Qeyd silindi.'); } catch (e) { toast(e.message, 'err'); }
  });
}

/* ================= MÜƏLLİF FORMU ================= */
export function openAuthorForm(a) {
  const m = openModal({
    title: 'Müəllifi redaktə et',
    content: html`<form class="form" novalidate>
      <div class="field"><label for="a-name">Ad *</label><input id="a-name" name="name" maxlength="120" value="${a.name}"></div>
      <div class="field"><label for="a-bio">Müəllif haqqında</label><textarea id="a-bio" name="bio" rows="7" maxlength="4000">${a.bio || ''}</textarea></div>
      <div class="form-actions"><button type="button" class="btn ghost" data-close>Ləğv et</button><button class="btn gold" type="submit">Saxla</button></div></form>`,
  });
  const form = m.el.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    if (!String(fd.get('name')).trim()) return formError(form, 'Müəllifin adını yazın.');
    const ok = await guarded(form, null, async () => { await api.saveAuthor(a.id, { name: fd.get('name'), bio: fd.get('bio') }); await reload(); });
    if (ok) { m.close(); toast('Müəllif məlumatı saxlanıldı.'); }
  });
}

/* ================= RƏF VƏ KATEQORİYA İDARƏSİ ================= */
export function openShelvesManager(tab = 'shelves') {
  const m = openModal({ title: 'Rəflər və kateqoriyalar', size: 'lg', content: html`<div id="mgr"></div>` });
  const host = m.el.querySelector('#mgr');
  let cur = tab;
  const draw = () => {
    const isShelf = cur === 'shelves';
    const items = isShelf ? S.data.shelves : S.data.categories;
    const used = (id) => S.data.books.filter((b) => (isShelf ? b.shelf_id : b.category_id) === id).length;
    host.innerHTML = html`<div class="tabs"><button class="tab ${isShelf ? 'on' : ''}" data-tab="shelves" type="button">Rəflər</button><button class="tab ${!isShelf ? 'on' : ''}" data-tab="categories" type="button">Kateqoriyalar</button></div>
      <p class="hint">${isShelf ? 'Rəf silinəndə içindəki kitablar silinmir, "rəfsiz" qalır.' : 'Kateqoriya silinəndə kitablar silinmir.'}</p>
      <ul class="mgr-list">${items.length ? items.map((it, i) => html`<li data-id="${it.id}">
        <div class="mgr-main"><input class="mgr-name" value="${it.name}" maxlength="80" aria-label="Ad">${isShelf ? html`<input class="mgr-desc" value="${it.description}" maxlength="200" placeholder="Qısa təsvir (könüllü)" aria-label="Təsvir">` : ''}<small>${used(it.id)} kitab</small></div>
        <div class="mgr-btns"><button type="button" class="icon-btn" data-m="up" ${i === 0 ? 'disabled' : ''} aria-label="Yuxarı">${ic('up')}</button><button type="button" class="icon-btn" data-m="down" ${i === items.length - 1 ? 'disabled' : ''} aria-label="Aşağı">${ic('down')}</button>
        <button type="button" class="icon-btn" data-m="save" aria-label="Saxla">${ic('check')}</button><button type="button" class="icon-btn danger" data-m="del" aria-label="Sil">${ic('trash')}</button></div></li>`) : html`<li class="none">Hələ heç nə yoxdur.</li>`}</ul>
      <form class="mgr-add"><input name="name" maxlength="80" placeholder="${isShelf ? 'Yeni rəfin adı' : 'Yeni kateqoriyanın adı'}" aria-label="Yeni ad"><button class="btn gold sm" type="submit">${ic('plus')} Əlavə et</button></form>`.s;
  };
  draw();
  const api_ = () => (cur === 'shelves' ? { add: api.addShelf, save: api.saveShelf, del: api.delShelf, order: api.orderShelves } : { add: api.addCategory, save: api.saveCategory, del: api.delCategory, order: api.orderCategories });
  const wrap = async (fn, okMsg) => { try { await fn(); await reload(); draw(); if (okMsg) toast(okMsg); } catch (e) { toast(e.message, 'err'); } };
  host.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-tab]'); if (t) { cur = t.dataset.tab; return draw(); }
    const btn = e.target.closest('[data-m]'); if (!btn) return;
    const li = btn.closest('li'), id = Number(li.dataset.id), A = api_();
    const items = cur === 'shelves' ? S.data.shelves : S.data.categories;
    if (btn.dataset.m === 'save') await wrap(() => A.save(id, { name: li.querySelector('.mgr-name').value, description: li.querySelector('.mgr-desc')?.value ?? '' }), 'Saxlanıldı.');
    if (btn.dataset.m === 'del') {
      if (!(await confirmDialog({ title: 'Silmək', message: 'Bu element silinsin? Kitablar silinməyəcək.', confirm: 'Sil', danger: true }))) return;
      await wrap(() => A.del(id), 'Silindi.');
    }
    if (btn.dataset.m === 'up' || btn.dataset.m === 'down') {
      const ids = items.map((x) => x.id), i = ids.indexOf(id), j = btn.dataset.m === 'up' ? i - 1 : i + 1;
      [ids[i], ids[j]] = [ids[j], ids[i]];
      await wrap(() => A.order(ids));
    }
  });
  host.addEventListener('submit', async (e) => {
    e.preventDefault();
    const inp = e.target.elements.name; if (!inp.value.trim()) return;
    await wrap(() => api_().add({ name: inp.value }), 'Əlavə edildi.');
  });
}

/* ================= GİRİŞ / QURULUM ================= */
export function openLogin() {
  const setup = S.needsSetup;
  const m = openModal({
    title: setup ? 'İlk qurulum: sahib parolu' : 'Sahib girişi', size: 'sm',
    content: html`<form class="form" novalidate>
      ${setup ? html`<p class="hint">Bu kitabxananın hələ parolu yoxdur. Yalnız siz redaktə edə biləsiniz deyə, güclü parol yaradın (ən azı 8 simvol).</p>` : html`<p class="hint">Kitab əlavə etmək və redaktə etmək üçün parolu daxil edin.</p>`}
      <div class="field"><label for="l-pw">Parol</label><input id="l-pw" name="password" type="password" autocomplete="${setup ? 'new-password' : 'current-password'}" required></div>
      ${setup ? html`<div class="field"><label for="l-pw2">Parolu təkrarlayın</label><input id="l-pw2" name="password2" type="password" autocomplete="new-password"></div>` : ''}
      ${setup && S.setupToken ? html`<div class="field"><label for="l-tok">Qurulum kodu</label><input id="l-tok" name="token" type="password" autocomplete="off"><p class="hint">Bu, serverdə (Render → Environment) təyin etdiyiniz SETUP_TOKEN dəyəridir.</p></div>` : ''}
      <div class="form-actions"><button type="button" class="btn ghost" data-close>Ləğv et</button><button class="btn gold" type="submit">${ic('lock')} ${setup ? 'Parolu yarat' : 'Daxil ol'}</button></div></form>`,
  });
  const form = m.el.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pw = form.password.value;
    if (setup) {
      if (pw.length < 8) return formError(form, 'Parol ən azı 8 simvol olmalıdır.');
      if (pw !== form.password2.value) return formError(form, 'Parollar eyni deyil.');
    } else if (!pw) return formError(form, 'Parolu yazın.');
    const ok = await guarded(form, null, async () => { await (setup ? api.setup(pw, form.token?.value) : api.login(pw)); await reload(); });
    if (ok) { m.close(); toast('Xoş gəlmisiniz! Sahib rejimi aktivdir.'); }
  });
}

/* ================= PARAMETRLƏR / EHTİYAT NÜSXƏ ================= */
export function openSettings() {
  const m = openModal({
    title: 'Sahib parametrləri',
    content: html`<div class="settings">
      <section><h3>Ehtiyat nüsxə</h3><p class="hint">Bütün kitab, sitat, qeyd və üz qabıqlarını bir fayla yazıb telefonunuza və ya kompüterinizə endirin. Məlumatlar həmişə bazada saxlanılır; bu fayl əlavə təhlükəsizlikdir.</p>
        <a class="btn gold" href="/api/export" download>${ic('download')} Ehtiyat nüsxəni endir</a>
        <a class="btn ghost" href="/api/export?covers=0" download>Üz qabıqsız (kiçik fayl)</a></section>
      <section><h3>Ehtiyat nüsxədən bərpa</h3><p class="hint"><strong>Diqqət:</strong> bərpa zamanı hazırkı bütün məlumat faylın məzmunu ilə əvəz olunur.</p>
        <label class="btn ghost file-btn">${ic('upload')} Fayl seç və bərpa et<input type="file" id="imp" accept="application/json,.json" hidden></label></section>
      <section><h3>İdarəetmə</h3><div class="row-btns"><button class="btn ghost" data-go="shelves" type="button">Rəfləri və kateqoriyaları idarə et</button>
        <button class="btn ghost" data-go="logout" type="button">${ic('logout')} Çıxış</button></div></section></div>`,
  });
  m.el.querySelector('[data-go=shelves]').addEventListener('click', () => { m.close(); openShelvesManager(); });
  m.el.querySelector('[data-go=logout]').addEventListener('click', async () => { await api.logout(); await reload(); m.close(); toast('Sahib rejimindən çıxdınız.'); });
  m.el.querySelector('#imp').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    if (!(await confirmDialog({ title: 'Bərpa', message: `"${f.name}" faylından bərpa edilsin? Hazırkı bütün məlumat silinəcək.`, confirm: 'Bərpa et', danger: true }))) return;
    try {
      const obj = JSON.parse(await f.text());
      const r = await api.importBackup(obj);
      await reload(); m.close(); toast(`Bərpa tamamlandı: ${r.books} kitab, ${r.quotes} sitat, ${r.notes} qeyd.`);
    } catch (err) { toast(err instanceof SyntaxError ? 'Fayl oxuna bilmədi.' : err.message, 'err'); }
  });
}
