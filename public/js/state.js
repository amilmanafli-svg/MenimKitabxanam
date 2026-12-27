import { api } from './api.js';
import { fold, storage } from './util.js';

export const S = {
  data: null, owner: false, needsSetup: false, maps: {},
  filters: { q: '', status: '', shelf: '', category: '', sort: '' },
  mode: storage().get('kk_mode', 'covers'),
  rerender() {},
};

function index() {
  const d = S.data;
  const by = (arr) => new Map(arr.map((x) => [x.id, x]));
  S.maps = { books: by(d.books), authors: by(d.authors), shelves: by(d.shelves), categories: by(d.categories) };
  for (const b of d.books) {
    b.authorName = S.maps.authors.get(b.author_id)?.name || 'Naməlum müəllif';
    b.shelfName = S.maps.shelves.get(b.shelf_id)?.name || '';
    b.categoryName = S.maps.categories.get(b.category_id)?.name || '';
    b.hay = fold(`${b.title} ${b.authorName} ${b.categoryName} ${b.shelfName} ${b.summary}`);
  }
  for (const q of d.quotes) {
    const b = S.maps.books.get(q.book_id);
    q.hay = fold(`${q.text} ${q.comment} ${b ? b.title + ' ' + b.authorName : ''}`);
  }
  for (const n of d.notes) n.hay = fold(`${n.title} ${n.body}`);
}

export async function load() {
  const [s, d] = await Promise.all([api.session(), api.data()]);
  S.owner = s.owner; S.needsSetup = s.needsSetup; S.setupToken = !!s.setupToken; S.data = d;
  index();
}
export async function reload() { await load(); S.rerender(); }

export function stats() {
  const b = S.data.books;
  const read = b.filter((x) => x.status === 'read');
  const reading = b.filter((x) => x.status === 'reading');
  return {
    total: b.length, read: read.length, reading: reading.length, want: b.filter((x) => x.status === 'want').length,
    quotes: S.data.quotes.length, authors: new Set(b.map((x) => x.author_id)).size,
    pages: read.reduce((s, x) => s + (x.pages || 0), 0) + reading.reduce((s, x) => s + (x.current_page || 0), 0),
  };
}
