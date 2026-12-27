// Səhifələr (görünüşlər). Hər biri HTML qaytarır; hadisələr main.js-də "data-act" ilə idarə olunur.
import { html, raw, fold, fmtDate, STATUS, pct } from './util.js';
import { S, stats } from './state.js';
import { ic, stars, coverHtml, bookLink, spineLink, emptyState } from './ui.js';
import { heroScene } from './hero.js';

export const NAV = [
  ['/', 'Əsas kitabxana', 'home'], ['/oxunub', 'Oxuduğum kitablar', 'read'], ['/oxuyuram', 'Hazırda oxuduğum', 'reading'],
  ['/oxumaq', 'Oxumaq istədiyim', 'want'], ['/sitatlar', 'Seçilmiş sitatlar', 'quotes'], ['/qeydler', 'Şəxsi ədəbi qeydlərim', 'notes'], ['/muellifler', 'Müəlliflər', 'authors'],
];

const coll = new Intl.Collator('az');
const SORTS = {
  title: (a, b) => coll.compare(a.title, b.title),
  author: (a, b) => coll.compare(a.authorName, b.authorName) || coll.compare(a.title, b.title),
  recent: (a, b) => b.id - a.id,
  rating: (a, b) => b.rating - a.rating || coll.compare(a.title, b.title),
  year: (a, b) => (a.year || 9999) - (b.year || 9999) || coll.compare(a.title, b.title),
  finished: (a, b) => (b.finished_at || '').localeCompare(a.finished_at || '') || b.id - a.id,
};
const SORT_LABELS = { title: 'Ada görə (A–Z)', author: 'Müəllifə görə', recent: 'Ən son əlavə edilən', rating: 'Qiymətə görə', year: 'Nəşr ilinə görə', finished: 'Bitirmə tarixinə görə' };

let ctx = { fixedStatus: null, defaultSort: 'title', flat: null, base: null };
const filtersActive = () => { const f = S.filters; return !!(f.q || f.shelf || f.category || (!ctx.fixedStatus && f.status)); };

const pageHead = (title, sub = '', actions = '') => html`<header class="page-head"><div class="wrap"><p class="kicker">❦</p><h1>${title}</h1>${sub ? html`<p class="sub">${sub}</p>` : ''}${actions ? html`<div class="head-actions">${actions}</div>` : ''}</div></header>`;
const addBookBtn = () => (S.owner ? html`<button class="btn gold" data-act="add-book" type="button">${ic('plus')} Yeni kitab</button>` : '');

/* ---------- rəflər və filtr paneli ---------- */
function filterBooks() {
  const f = S.filters;
  const toks = fold(f.q).split(/\s+/).filter(Boolean);
  const base = ctx.base ? ctx.base() : S.data.books;
  if (ctx.flat) return [...base].sort(SORTS[ctx.defaultSort]);
  const out = base.filter((b) =>
    (!ctx.fixedStatus || b.status === ctx.fixedStatus) && (ctx.fixedStatus || !f.status || b.status === f.status)
    && (!f.shelf || (f.shelf === 'none' ? !b.shelf_id : String(b.shelf_id) === f.shelf))
    && (!f.category || String(b.category_id) === f.category) && toks.every((t) => b.hay.includes(t)));
  return out.sort(SORTS[f.sort] || SORTS[ctx.defaultSort]);
}

function shelfHtml(name, desc, books) {
  const spines = S.mode === 'spines';
  return html`<section class="shelf"><header class="shelf-head"><h2 class="plaque"><span>${name}</span></h2>${desc ? html`<p class="shelf-desc">${desc}</p>` : ''}<span class="shelf-count">${books.length} kitab</span></header>
    <div class="shelf-case"><div class="shelf-books ${spines ? 'spines' : 'covers'} ${books.length ? '' : 'is-empty'}">${books.length ? books.map((b) => (spines ? spineLink(b) : bookLink(b))) : html`<p class="shelf-empty">Bu rəf hələ boşdur</p>`}</div></div></section>`;
}

export function areaHtml() {
  const all = S.data.books;
  if (!all.length && !ctx.flat) {
    return html`${shelfHtml('Birinci rəf', 'Kitablar buraya düzüləcək', [])}
      ${emptyState('Kitabxanada hələ kitab yoxdur', S.owner ? 'İlk kitabınızı əlavə edin — rəflər dolmağa başlayacaq.' : 'Kitabxana sahibi tezliklə kitab əlavə edəcək.', S.owner ? html`<button class="btn gold" data-act="add-book" type="button">${ic('plus')} İlk kitabı əlavə et</button>` : '')}`;
  }
  const books = filterBooks();
  if (ctx.flat) return books.length ? shelfHtml(ctx.flat, '', books) : emptyState('Burada hələ kitab yoxdur.');
  if (!books.length) {
    return emptyState('Heç nə tapılmadı', filtersActive() ? 'Axtarış və ya filtri dəyişin.' : (ctx.emptyMsg || 'Bu bölmədə hələ kitab yoxdur.'),
      filtersActive() ? html`<button class="btn ghost" data-act="clear-filters" type="button">Filtrləri təmizlə</button>` : '');
  }
  const groups = [];
  for (const sh of S.data.shelves) {
    const bs = books.filter((b) => b.shelf_id === sh.id);
    if (bs.length || (!filtersActive() && !ctx.fixedStatus)) groups.push(shelfHtml(sh.name, sh.description, bs));
  }
  const loose = books.filter((b) => !b.shelf_id);
  if (loose.length) groups.push(shelfHtml(S.data.shelves.length ? 'Rəfsiz kitablar' : 'Kitablarım', '', loose));
  return html`${groups}`;
}
export function updateArea() { const el = document.getElementById('area'); if (el) el.innerHTML = areaHtml().s; }

function toolbarHtml({ showStatus }) {
  const f = S.filters, d = S.data;
  const sorts = ctx.fixedStatus === 'read' ? ['finished', 'title', 'author', 'rating', 'year', 'recent'] : ['title', 'author', 'recent', 'rating', 'year'];
  const cur = f.sort || ctx.defaultSort;
  return html`<div class="toolbar">
    <label class="search">${ic('search')}<input id="f-q" type="search" data-filter="q" placeholder="Kitab, müəllif və ya mövzu axtar…" value="${f.q}" autocomplete="off" enterkeyhint="search"></label>
    ${showStatus ? html`<div class="chips" role="group" aria-label="Status">${[['', 'Hamısı'], ...Object.entries(STATUS).map(([k, v]) => [k, v.label])].map(([k, l]) => html`<button type="button" class="chip ${f.status === k ? 'on' : ''}" data-act="status-chip" data-v="${k}">${l}</button>`)}</div>` : ''}
    <div class="tb-row">
      <select data-filter="shelf" aria-label="Rəf"><option value="">Bütün rəflər</option>${d.shelves.map((s) => html`<option value="${s.id}" ${f.shelf === String(s.id) ? 'selected' : ''}>${s.name}</option>`)}<option value="none" ${f.shelf === 'none' ? 'selected' : ''}>Rəfsiz</option></select>
      <select data-filter="category" aria-label="Kateqoriya"><option value="">Bütün kateqoriyalar</option>${d.categories.map((s) => html`<option value="${s.id}" ${f.category === String(s.id) ? 'selected' : ''}>${s.name}</option>`)}</select>
      <select data-filter="sort" aria-label="Sıralama">${sorts.map((k) => html`<option value="${k}" ${cur === k ? 'selected' : ''}>${SORT_LABELS[k]}</option>`)}</select>
      <div class="view-toggle" role="group" aria-label="Görünüş"><button type="button" class="${S.mode === 'covers' ? 'on' : ''}" data-act="set-mode" data-v="covers" title="Üz qabıqları" aria-label="Üz qabıqları">${ic('grid')}</button><button type="button" class="${S.mode === 'spines' ? 'on' : ''}" data-act="set-mode" data-v="spines" title="Kitab qabırğaları" aria-label="Kitab qabırğaları">${ic('rows')}</button></div>
    </div></div>`;
}

/* ---------- ana səhifə ---------- */
function pickQuote() {
  const qs = S.data.quotes; if (!qs.length) return null;
  const feat = qs.filter((q) => q.featured);
  const pool = feat.length ? feat : qs;
  S.qr ??= Math.random();
  return pool[Math.floor(S.qr * pool.length) % pool.length];
}
export function homeView() {
  ctx = { fixedStatus: null, defaultSort: 'title', flat: null, base: null };
  const st = stats(), q = pickQuote(), qb = q && S.maps.books.get(q.book_id);
  return html`<section class="hero">${raw(heroScene())}<div class="hero-shade"></div>
    <div class="hero-inner"><p class="hero-kicker">Şəxsi rəqəmsal kitabxana</p><h1 class="hero-title">Mənim Klassik Kitabxanam</h1>
      <p class="hero-sub">Hər kitab bir qapıdır, hər rəf bir yol.</p>
      <ul class="hero-stats"><li><b>${st.total}</b><span>kitab</span></li><li><b>${st.read}</b><span>oxunub</span></li><li><b>${st.reading}</b><span>oxuyuram</span></li><li><b>${st.want}</b><span>oxunacaq</span></li><li><b>${st.quotes}</b><span>sitat</span></li></ul>
      <div class="hero-cta"><button class="btn gold lg" data-act="scroll-shelves" type="button">Rəflərə bax</button>${S.owner ? html`<button class="btn ghost lg" data-act="add-book" type="button">${ic('plus')} Yeni kitab</button>` : ''}</div></div></section>
    ${q && qb ? html`<section class="quote-band"><div class="wrap"><blockquote><p>${q.text}</p><footer>— <a href="#/muellif/${qb.author_id}">${qb.authorName}</a>, <a href="#/kitab/${qb.id}"><em>${qb.title}</em></a>${q.page ? `, səh. ${q.page}` : ''}</footer></blockquote></div></section>` : ''}
    <div class="wrap" id="shelves">${toolbarHtml({ showStatus: true })}<div id="area">${areaHtml()}</div></div>`;
}

/* ---------- oxunub / oxumaq ---------- */
function listView(status, title, sub, defaultSort, emptyMsg) {
  ctx = { fixedStatus: status, defaultSort, flat: null, base: null, emptyMsg };
  return html`${pageHead(title, sub, addBookBtn())}<div class="wrap">${toolbarHtml({ showStatus: false })}<div id="area">${areaHtml()}</div></div>`;
}
export const readView = () => listView('read', 'Oxuduğum kitablar', 'Bitirdiyim hər kitab rəfimin zinətidir.', 'finished', 'Hələ oxunmuş kitab qeyd edilməyib.');
export const wantView = () => listView('want', 'Oxumaq istədiyim kitablar', 'Növbə gözləyən kitablar.', 'title', 'Oxumaq istədiyiniz kitab siyahısı boşdur.');

/* ---------- hazırda oxuyuram ---------- */
export function readingView() {
  ctx = { fixedStatus: 'reading', defaultSort: 'recent', flat: null, base: null };
  const list = S.data.books.filter((b) => b.status === 'reading').sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
  return html`${pageHead('Hazırda oxuduğum kitablar', 'Oxuma masamın üstündəkilər.', addBookBtn())}
    <div class="wrap">${list.length ? html`<div class="read-list">${list.map((b) => {
    const p = pct(b);
    return html`<article class="read-card"><a class="read-cover" href="#/kitab/${b.id}">${coverHtml(b)}</a>
      <div class="read-body"><h3><a href="#/kitab/${b.id}">${b.title}</a></h3><p class="by"><a href="#/muellif/${b.author_id}">${b.authorName}</a></p>
        ${b.started_at ? html`<p class="meta">Başlama tarixi: ${fmtDate(b.started_at)}</p>` : ''}
        ${b.pages ? html`<div class="progress" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><span style="width:${p}%"></span></div><p class="prog-t">${b.current_page} / ${b.pages} səhifə · ${p}%</p>` : html`<p class="prog-t">Hazırkı səhifə: ${b.current_page}</p>`}
        ${S.owner ? html`<form class="inline-form" data-form="progress" data-id="${b.id}"><input type="number" name="current_page" min="0" max="${b.pages || 20000}" value="${b.current_page}" aria-label="Hazırkı səhifə" inputmode="numeric"><button class="btn gold sm" type="submit">Səhifəni yenilə</button><button type="button" class="btn ghost sm" data-act="set-status" data-id="${b.id}" data-status="read">${ic('check')} Oxunub</button></form>` : ''}</div></article>`;
  })}</div>` : emptyState('Hazırda oxuduğunuz kitab yoxdur', S.owner ? 'Bir kitabın statusunu "Hazırda oxuyuram" edin.' : '')}</div>`;
}

/* ---------- kitab səhifəsi ---------- */
export function bookView(id) {
  const b = S.maps.books.get(id);
  if (!b) return notFound('Belə kitab tapılmadı.');
  const quotes = S.data.quotes.filter((q) => q.book_id === id), notes = S.data.notes.filter((n) => n.book_id === id);
  const p = pct(b);
  const chips = [b.shelfName && ['Rəf', b.shelfName], b.categoryName && ['Kateqoriya', b.categoryName], b.year && ['Nəşr ili', b.year], b.pages && ['Səhifə', b.pages]].filter(Boolean);
  return html`<div class="wrap book-page"><a class="back" href="#/">← Kitabxanaya qayıt</a>
    <div class="book-grid">
      <aside class="book-side"><div class="big-cover">${coverHtml(b)}</div>
        ${S.owner ? html`<div class="side-actions"><button class="btn gold" data-act="edit-book" data-id="${b.id}" type="button">${ic('edit')} Redaktə et</button><button class="btn danger" data-act="delete-book" data-id="${b.id}" type="button">${ic('trash')} Sil</button></div>` : ''}</aside>
      <div class="book-main">
        <h1>${b.title}</h1><p class="byline"><a href="#/muellif/${b.author_id}">${b.authorName}</a></p>
        ${chips.length ? html`<ul class="meta-chips">${chips.map(([k, v]) => html`<li><span>${k}</span>${v}</li>`)}</ul>` : ''}
        <div class="status-row">${S.owner
    ? html`<div class="seg owner-seg" role="group" aria-label="Status">${Object.entries(STATUS).map(([k, v]) => html`<button type="button" class="${b.status === k ? 'on' : ''}" data-act="set-status" data-id="${b.id}" data-status="${k}">${v.label}</button>`)}</div>`
    : html`<span class="badge st-${b.status}">${STATUS[b.status].label}</span>`}
          <div class="rating-row">${stars(b.rating, { id: S.owner ? b.id : null, big: true })}</div></div>
        ${b.pages && b.status !== 'want' ? html`<div class="progress-box"><div class="progress" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><span style="width:${p}%"></span></div><p class="prog-t">${b.current_page} / ${b.pages} səhifə · ${p}%</p></div>` : ''}
        ${S.owner && b.status === 'reading' ? html`<form class="inline-form" data-form="progress" data-id="${b.id}"><input type="number" name="current_page" min="0" max="${b.pages || 20000}" value="${b.current_page}" aria-label="Hazırkı səhifə" inputmode="numeric"><button class="btn gold sm" type="submit">Səhifəni yenilə</button></form>` : ''}
        ${b.started_at || b.finished_at ? html`<p class="dates">${b.started_at ? html`<span>Başlama: <b>${fmtDate(b.started_at)}</b></span>` : ''}${b.finished_at ? html`<span>Bitirmə: <b>${fmtDate(b.finished_at)}</b></span>` : ''}</p>` : ''}
        ${b.summary ? html`<section class="sec"><h2>Qısa məzmun</h2><div class="prose">${b.summary}</div></section>` : ''}
        ${b.review ? html`<section class="sec"><h2>Mənim rəyim</h2><div class="prose review">${b.review}</div>${S.owner && !b.review_public ? html`<p class="hint">Bu rəyi yalnız siz görürsünüz.</p>` : ''}</section>` : ''}
        <section class="sec"><div class="sec-head"><h2>Sitatlar <small>${quotes.length}</small></h2>${S.owner ? html`<button class="btn ghost sm" data-act="add-quote" data-book="${b.id}" type="button">${ic('plus')} Sitat</button>` : ''}</div>
          ${quotes.length ? html`<div class="quotes tight">${quotes.map((q) => quoteCard(q, { hideSource: true }))}</div>` : html`<p class="muted">Bu kitabdan hələ sitat əlavə edilməyib.</p>`}</section>
        ${notes.length ? html`<section class="sec"><h2>Əlaqəli qeydlər</h2><ul class="note-links">${notes.map((n) => html`<li><button type="button" class="linkish" data-act="view-note" data-id="${n.id}">${n.title}</button> <small>${fmtDate(n.updated_at)}</small></li>`)}</ul></section>` : ''}
      </div></div></div>`;
}

/* ---------- sitatlar ---------- */
const qState = { q: '', featured: false };
export const quoteFilters = qState;
function quoteCard(q, { hideSource = false } = {}) {
  const b = S.maps.books.get(q.book_id);
  return html`<figure class="quote-card ${q.featured ? 'feat' : ''}"><span class="qmark" aria-hidden="true">“</span><blockquote><p>${q.text}</p></blockquote>
    ${q.comment ? html`<p class="q-comment">${q.comment}</p>` : ''}
    <figcaption>${!hideSource && b ? html`— <a href="#/muellif/${b.author_id}">${b.authorName}</a>, <a href="#/kitab/${b.id}"><em>${b.title}</em></a>` : ''}${q.page ? html`${!hideSource && b ? ', ' : '— '}səh. ${q.page}` : ''}</figcaption>
    ${S.owner ? html`<div class="card-tools"><button type="button" class="icon-btn ${q.featured ? 'on' : ''}" data-act="toggle-featured" data-id="${q.id}" aria-label="Seçilmiş et" title="Seçilmiş">${ic('star')}</button><button type="button" class="icon-btn" data-act="edit-quote" data-id="${q.id}" aria-label="Redaktə et">${ic('edit')}</button><button type="button" class="icon-btn danger" data-act="delete-quote" data-id="${q.id}" aria-label="Sil">${ic('trash')}</button></div>` : (q.featured ? html`<span class="feat-mark" title="Seçilmiş">${ic('star')}</span>` : '')}</figure>`;
}
function quotesList() {
  const toks = fold(qState.q).split(/\s+/).filter(Boolean);
  const list = S.data.quotes.filter((q) => (!qState.featured || q.featured) && toks.every((t) => q.hay.includes(t)));
  if (!S.data.quotes.length) return emptyState('Hələ sitat əlavə edilməyib', S.owner ? 'Bəyəndiyiniz sətirləri kitablardan seçib burada toplayın.' : '');
  if (!list.length) return emptyState('Heç nə tapılmadı', 'Axtarışı dəyişin.');
  return html`<div class="quotes">${list.map((q) => quoteCard(q))}</div>`;
}
export function updateQuotes() { const el = document.getElementById('qarea'); if (el) el.innerHTML = quotesList().s; }
export function quotesView() {
  return html`${pageHead('Seçilmiş sitatlar', 'Ürəyimdə iz qoyan sətirlər.', S.owner ? html`<button class="btn gold" data-act="add-quote" type="button">${ic('plus')} Yeni sitat</button>` : '')}
    <div class="wrap"><div class="toolbar"><label class="search">${ic('search')}<input type="search" data-qfilter="q" placeholder="Sitat, kitab və ya müəllif axtar…" value="${qState.q}" autocomplete="off"></label>
      <div class="chips"><button type="button" class="chip ${!qState.featured ? 'on' : ''}" data-act="q-feat" data-v="0">Hamısı</button><button type="button" class="chip ${qState.featured ? 'on' : ''}" data-act="q-feat" data-v="1">Yalnız seçilmişlər</button></div></div>
      <div id="qarea">${quotesList()}</div></div>`;
}

/* ---------- şəxsi ədəbi qeydlər ---------- */
const nState = { q: '' };
export const noteFilters = nState;
function notesList() {
  const toks = fold(nState.q).split(/\s+/).filter(Boolean);
  const list = S.data.notes.filter((n) => toks.every((t) => n.hay.includes(t)));
  if (!S.data.notes.length) return emptyState(S.owner ? 'Hələ qeyd yoxdur' : 'Hələlik ictimai qeyd yoxdur', S.owner ? 'Kitablar haqqında düşüncələrinizi, müşahidələrinizi yazın.' : '');
  if (!list.length) return emptyState('Heç nə tapılmadı');
  return html`<div class="notes">${list.map((n) => {
    const b = n.book_id && S.maps.books.get(n.book_id);
    return html`<article class="note-card"><button type="button" class="note-open" data-act="view-note" data-id="${n.id}"><h3>${n.title}</h3><p>${n.body.slice(0, 220)}${n.body.length > 220 ? '…' : ''}</p>
      <span class="note-foot">${fmtDate(n.updated_at)}${b ? html` · ${b.title}` : ''}${S.owner ? html` · <span class="pill">${n.is_public ? 'açıq' : 'gizli'}</span>` : ''}</span></button></article>`;
  })}</div>`;
}
export function updateNotes() { const el = document.getElementById('narea'); if (el) el.innerHTML = notesList().s; }
export function notesView() {
  return html`${pageHead('Şəxsi ədəbi qeydlərim', S.owner ? 'Düşüncələr, müşahidələr, təəssüratlar. "Gizli" qeydləri yalnız siz görürsünüz.' : 'Kitabxana sahibinin paylaşdığı ədəbi qeydlər.', S.owner ? html`<button class="btn gold" data-act="add-note" type="button">${ic('plus')} Yeni qeyd</button>` : '')}
    <div class="wrap"><div class="toolbar"><label class="search">${ic('search')}<input type="search" data-nfilter="q" placeholder="Qeydlərdə axtar…" value="${nState.q}" autocomplete="off"></label></div><div id="narea">${notesList()}</div></div>`;
}

/* ---------- müəlliflər ---------- */
const aState = { q: '' };
export const authorFilters = aState;
const initials = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toLocaleUpperCase('az')).join('');
function authorsList() {
  const toks = fold(aState.q).split(/\s+/).filter(Boolean);
  const counts = new Map();
  for (const b of S.data.books) { const c = counts.get(b.author_id) || { n: 0, r: 0 }; c.n++; if (b.status === 'read') c.r++; counts.set(b.author_id, c); }
  const list = S.data.authors.filter((a) => counts.has(a.id) && toks.every((t) => fold(a.name).includes(t)));
  if (!counts.size) return emptyState('Hələ müəllif yoxdur', 'Kitab əlavə etdikcə müəlliflər burada görünəcək.');
  if (!list.length) return emptyState('Heç nə tapılmadı');
  return html`<div class="authors">${list.map((a) => html`<a class="author-card" href="#/muellif/${a.id}"><span class="monogram">${initials(a.name)}</span><span class="a-name">${a.name}</span><span class="a-count">${counts.get(a.id).n} kitab${counts.get(a.id).r ? ` · ${counts.get(a.id).r} oxunub` : ''}</span></a>`)}</div>`;
}
export function updateAuthors() { const el = document.getElementById('aarea'); if (el) el.innerHTML = authorsList().s; }
export function authorsView() {
  return html`${pageHead('Müəlliflər', 'Rəflərimdə səsi olan yazıçılar və şairlər.')}<div class="wrap"><div class="toolbar"><label class="search">${ic('search')}<input type="search" data-afilter="q" placeholder="Müəllif axtar…" value="${aState.q}" autocomplete="off"></label></div><div id="aarea">${authorsList()}</div></div>`;
}
export function authorView(id) {
  const a = S.maps.authors.get(id);
  if (!a) return notFound('Belə müəllif tapılmadı.');
  ctx = { fixedStatus: null, defaultSort: 'year', flat: 'Kitabları', base: () => S.data.books.filter((b) => b.author_id === id) };
  const quotes = S.data.quotes.filter((q) => S.maps.books.get(q.book_id)?.author_id === id);
  return html`<div class="wrap author-page"><a class="back" href="#/muellifler">← Bütün müəlliflər</a>
    <header class="author-head"><span class="monogram big">${initials(a.name)}</span><div><h1>${a.name}</h1>${a.bio ? html`<div class="prose">${a.bio}</div>` : html`<p class="muted">${S.owner ? 'Müəllif haqqında məlumat əlavə edin.' : ''}</p>`}
      ${S.owner ? html`<button class="btn ghost sm" data-act="edit-author" data-id="${a.id}" type="button">${ic('edit')} Redaktə et</button>` : ''}</div></header>
    <div id="area">${areaHtml()}</div>
    ${quotes.length ? html`<section class="sec"><h2>Sitatlar <small>${quotes.length}</small></h2><div class="quotes">${quotes.map((q) => quoteCard(q))}</div></section>` : ''}</div>`;
}

export function notFound(msg = 'Səhifə tapılmadı.') {
  return html`<div class="wrap">${emptyState(msg, '', html`<a class="btn gold" href="#/">Kitabxanaya qayıt</a>`)}</div>`;
}
