import { html, raw, storage, todayISO, debounce } from './util.js';
import { api } from './api.js';
import { S, load, reload } from './state.js';
import {
  ic, toast, confirmDialog, openBookForm, openQuoteForm, openNoteForm, openNoteView, openAuthorForm, openShelvesManager, openLogin, openSettings,
} from './ui.js';
import {
  NAV, homeView, readView, wantView, readingView, bookView, quotesView, notesView, authorsView, authorView, notFound,
  updateArea, updateQuotes, updateNotes, updateAuthors, quoteFilters, noteFilters, authorFilters,
} from './views.js';

const $ = (id) => document.getElementById(id);
const store = storage();
let route = { key: 'home' };
let lastKey = null;

const crest = raw(`<svg class="crest-ic" viewBox="0 0 40 40" width="34" height="34" aria-hidden="true"><defs><linearGradient id="cg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d98b"/><stop offset="1" stop-color="#9a7020"/></linearGradient></defs>
<path d="M6 36V17a14 14 0 0 1 28 0v19z" fill="none" stroke="url(#cg)" stroke-width="2"/><path d="M12 36V18a8 8 0 0 1 16 0v18" fill="none" stroke="url(#cg)" stroke-width="1.2" opacity=".6"/>
<path d="M13 31h14M13 27h14M13 23h14" stroke="url(#cg)" stroke-width="2.4" stroke-linecap="round"/></svg>`);

/* ---------- yönləndirmə ---------- */
function resolve() {
  const path = location.hash.slice(1) || '/';
  let m;
  if (path === '/' || path === '') return { key: 'home', view: homeView(), title: '' };
  if (path === '/oxunub') return { key: 'read', view: readView(), title: 'Oxuduğum kitablar' };
  if (path === '/oxuyuram') return { key: 'reading', view: readingView(), title: 'Hazırda oxuduğum' };
  if (path === '/oxumaq') return { key: 'want', view: wantView(), title: 'Oxumaq istədiyim' };
  if (path === '/sitatlar') return { key: 'quotes', view: quotesView(), title: 'Seçilmiş sitatlar' };
  if (path === '/qeydler') return { key: 'notes', view: notesView(), title: 'Şəxsi ədəbi qeydlərim' };
  if (path === '/muellifler') return { key: 'authors', view: authorsView(), title: 'Müəlliflər' };
  if ((m = path.match(/^\/muellif\/(\d+)$/))) { const a = S.maps.authors.get(+m[1]); return { key: 'author', view: authorView(+m[1]), title: a ? a.name : 'Müəllif' }; }
  if ((m = path.match(/^\/kitab\/(\d+)$/))) { const b = S.maps.books.get(+m[1]); return { key: 'book', view: bookView(+m[1]), title: b ? b.title : 'Kitab' }; }
  return { key: 'none', view: notFound(), title: 'Tapılmadı' };
}

function render({ keepScroll = false } = {}) {
  if (!S.data) return;
  const r = resolve();
  if (r.key !== lastKey && ['home', 'read', 'want'].includes(r.key) && !['book', 'author'].includes(lastKey)) S.filters = { q: '', status: '', shelf: '', category: '', sort: '' };
  if (r.key !== lastKey && ['read', 'want', 'reading'].includes(r.key)) S.filters.sort = '';
  route = r; lastKey = r.key;
  $('main').innerHTML = r.view.s;
  document.title = r.title ? `${r.title} · Mənim Klassik Kitabxanam` : 'Mənim Klassik Kitabxanam';
  renderNav(); renderFooter();
  if (!keepScroll) { window.scrollTo(0, 0); $('main').focus({ preventScroll: true }); }
}
S.rerender = () => render({ keepScroll: true });

/* ---------- menyu və altlıq ---------- */
function ownerTools(cls = '') {
  return S.owner
    ? html`<button class="btn gold sm ${cls}" data-act="add-book" type="button">${ic('plus')} Kitab</button><button class="icon-btn ${cls}" data-act="manage-shelves" type="button" aria-label="Rəflər" title="Rəflər və kateqoriyalar">${ic('grid')}</button><button class="icon-btn ${cls}" data-act="settings" type="button" aria-label="Parametrlər" title="Parametrlər">${ic('sliders')}</button>`
    : html`<button class="icon-btn ${cls}" data-act="login" type="button" aria-label="Sahib girişi" title="Sahib girişi">${ic('lock')}</button>`;
}
function renderNav() {
  const cur = route.key;
  const link = (p, l, k) => html`<a href="#${p}" class="${cur === k ? 'on' : ''}" ${cur === k ? raw('aria-current="page"') : ''}>${l}</a>`;
  $('nav').innerHTML = html`<div class="nav-in"><a class="crest" href="#/" aria-label="Ana səhifə">${crest}<span class="crest-t">Mənim Klassik Kitabxanam</span></a>
    <ul class="nav-links">${NAV.map(([p, l, k]) => html`<li>${link(p, l, k)}</li>`)}</ul>
    <div class="nav-tools">${ownerTools('hide-sm')}<button class="icon-btn burger" data-act="menu" type="button" aria-label="Menyu" aria-expanded="false">${ic('menu')}</button></div></div>`.s;
  $('drawer-root').innerHTML = html`<div class="drawer-back" data-act="close-menu"></div><aside class="drawer" aria-label="Menyu"><div class="drawer-head"><span>Menyu</span><button class="icon-btn" data-act="close-menu" type="button" aria-label="Bağla">${ic('close')}</button></div>
    <ul>${NAV.map(([p, l, k]) => html`<li>${link(p, l, k)}</li>`)}</ul>
    <div class="drawer-tools">${S.owner ? html`<button class="btn gold" data-act="add-book" type="button">${ic('plus')} Yeni kitab</button><button class="btn ghost" data-act="manage-shelves" type="button">Rəflər və kateqoriyalar</button><button class="btn ghost" data-act="settings" type="button">${ic('sliders')} Parametrlər və ehtiyat nüsxə</button>` : html`<button class="btn ghost" data-act="login" type="button">${ic('lock')} Sahib girişi</button>`}</div></aside>`.s;
}
function renderFooter() {
  $('footer').innerHTML = html`<div class="foot-in"><div class="orn">❦</div><p class="f-title">Mənim Klassik Kitabxanam</p><p class="f-sub">Şəxsi rəqəmsal kitabxana</p>
    <p class="f-own">${S.owner ? html`Sahib rejimi aktivdir · <button class="linkish" data-act="logout" type="button">Çıxış</button>` : html`<button class="linkish" data-act="login" type="button">Sahib girişi</button>`}</p></div>`.s;
}

/* ---------- hərəkətlər ---------- */
const quoteBody = (q, over = {}) => ({ book_id: q.book_id, text: q.text, page: q.page, comment: q.comment, featured: !!q.featured, ...over });
const safe = (fn) => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message || 'Xəta baş verdi.', 'err'); } };
const book = (el) => S.maps.books.get(Number(el.dataset.id));

const ACTIONS = {
  reload() { location.reload(); },
  menu() { const o = document.body.classList.toggle('drawer-open'); document.querySelector('.burger')?.setAttribute('aria-expanded', o); },
  'close-menu'() { document.body.classList.remove('drawer-open'); },
  login() { document.body.classList.remove('drawer-open'); openLogin(); },
  logout: safe(async () => { await api.logout(); await reload(); toast('Sahib rejimindən çıxdınız.'); }),
  settings() { document.body.classList.remove('drawer-open'); openSettings(); },
  'manage-shelves'() { document.body.classList.remove('drawer-open'); openShelvesManager(); },
  'add-book'() { document.body.classList.remove('drawer-open'); openBookForm(null); },
  'edit-book'(el) { openBookForm(book(el)); },
  'delete-book': safe(async (el) => {
    const b = book(el);
    if (!(await confirmDialog({ title: 'Kitabı sil', message: `"${b.title}" kitabı, onun sitatları və üz qabığı həmişəlik silinsin?`, confirm: 'Sil', danger: true }))) return;
    await api.delBook(b.id); location.hash = '#/'; await reload(); toast('Kitab silindi.');
  }),
  'set-status': safe(async (el) => {
    const r = await api.progress(Number(el.dataset.id), { status: el.dataset.status, today: todayISO() });
    await reload(); toast(r.status === 'read' ? 'Kitab "oxunub" kimi işarələndi.' : 'Status yeniləndi.');
  }),
  'set-rating': safe(async (el) => { await api.progress(Number(el.dataset.id), { rating: Number(el.dataset.rating) }); await reload(); }),
  'add-quote'(el) { openQuoteForm(null, el.dataset.book ? Number(el.dataset.book) : null); },
  'edit-quote'(el) { openQuoteForm(S.data.quotes.find((q) => q.id === Number(el.dataset.id))); },
  'delete-quote': safe(async (el) => {
    if (!(await confirmDialog({ title: 'Sitatı sil', message: 'Bu sitat silinsin?', confirm: 'Sil', danger: true }))) return;
    await api.delQuote(Number(el.dataset.id)); await reload(); toast('Sitat silindi.');
  }),
  'toggle-featured': safe(async (el) => {
    const q = S.data.quotes.find((x) => x.id === Number(el.dataset.id));
    await api.saveQuote(q.id, quoteBody(q, { featured: !q.featured })); await reload();
  }),
  'add-note'() { openNoteForm(null); },
  'view-note'(el) { openNoteView(S.data.notes.find((n) => n.id === Number(el.dataset.id))); },
  'edit-author'(el) { openAuthorForm(S.maps.authors.get(Number(el.dataset.id))); },
  'set-mode'(el) { S.mode = el.dataset.v; store.set('kk_mode', S.mode); render({ keepScroll: true }); },
  'status-chip'(el) { S.filters.status = el.dataset.v; render({ keepScroll: true }); },
  'clear-filters'() { S.filters = { q: '', status: '', shelf: '', category: '', sort: '' }; render({ keepScroll: true }); },
  'q-feat'(el) { quoteFilters.featured = el.dataset.v === '1'; render({ keepScroll: true }); },
  'scroll-shelves'() { $('shelves')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); },
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || !ACTIONS[el.dataset.act]) return;
  e.preventDefault();
  ACTIONS[el.dataset.act](el, e);
});

const refreshArea = debounce(() => updateArea(), 120);
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.filter === 'q') { S.filters.q = t.value; refreshArea(); }
  else if (t.dataset.qfilter) { quoteFilters.q = t.value; updateQuotes(); }
  else if (t.dataset.nfilter) { noteFilters.q = t.value; updateNotes(); }
  else if (t.dataset.afilter) { authorFilters.q = t.value; updateAuthors(); }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.filter && t.dataset.filter !== 'q') { S.filters[t.dataset.filter] = t.value; updateArea(); }
});
document.addEventListener('submit', safe(async (e) => {
  const f = e.target.closest('form[data-form="progress"]');
  if (!f) return;
  e.preventDefault();
  const r = await api.progress(Number(f.dataset.id), { current_page: Number(f.elements.current_page.value) || 0, today: todayISO() });
  await reload();
  toast(r.status === 'read' ? 'Təbrik edirik, kitabı bitirdiniz! 🎉' : 'Səhifə yeniləndi.');
}));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') ACTIONS['close-menu'](); });
window.addEventListener('hashchange', () => {
  document.body.classList.remove('drawer-open');
  if (location.hash === '#/giris') { history.replaceState(null, '', '#/'); render(); openLogin(); return; }
  render();
});

/* ---------- başlanğıc ---------- */
(async function boot() {
  try { await load(); }
  catch (e) {
    $('main').innerHTML = `<div class="wrap"><div class="empty"><div class="empty-orn">❦</div><p class="empty-t">Kitabxana açıla bilmədi</p><p class="empty-s">${e.message || 'Naməlum xəta.'}</p><button class="btn gold" data-act="reload" type="button">Yenidən cəhd et</button></div></div>`;
    return;
  }
  if (location.hash === '#/giris') history.replaceState(null, '', '#/');
  render();
  if (!S.owner && S.needsSetup && location.hash === '') { /* ilk qurulum: sahib "Sahib girişi" düyməsini basanda parol yaradır */ }
})();
