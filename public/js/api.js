export class ApiError extends Error { constructor(msg, status) { super(msg); this.status = status; } }

async function req(method, url, body, rawType) {
  const headers = { 'X-Requested-With': 'kitabxana' };
  let payload;
  if (body !== undefined) {
    if (rawType) { headers['Content-Type'] = rawType; payload = body; }
    else { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  }
  let res;
  try { res = await fetch(url, { method, headers, body: payload, credentials: 'same-origin' }); }
  catch { throw new ApiError('Serverə qoşulmaq alınmadı. İnternet bağlantısını yoxlayın.', 0); }
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new ApiError(j.error || 'Xəta baş verdi.', res.status);
  }
  return res.status === 204 ? null : res.json();
}

export const api = {
  session: () => req('GET', '/api/session'),
  data: () => req('GET', '/api/data'),
  login: (password) => req('POST', '/api/login', { password }),
  setup: (password, token) => req('POST', '/api/setup', { password, token }),
  logout: () => req('POST', '/api/logout', {}),
  addBook: (b) => req('POST', '/api/books', b),
  saveBook: (id, b) => req('PUT', `/api/books/${id}`, b),
  progress: (id, p) => req('PATCH', `/api/books/${id}/progress`, p),
  delBook: (id) => req('DELETE', `/api/books/${id}`),
  putCover: (id, blob) => req('PUT', `/api/books/${id}/cover`, blob, blob.type),
  delCover: (id) => req('DELETE', `/api/books/${id}/cover`),
  addShelf: (s) => req('POST', '/api/shelves', s),
  saveShelf: (id, s) => req('PUT', `/api/shelves/${id}`, s),
  delShelf: (id) => req('DELETE', `/api/shelves/${id}`),
  orderShelves: (ids) => req('PUT', '/api/shelves-order', { ids }),
  addCategory: (c) => req('POST', '/api/categories', c),
  saveCategory: (id, c) => req('PUT', `/api/categories/${id}`, c),
  delCategory: (id) => req('DELETE', `/api/categories/${id}`),
  orderCategories: (ids) => req('PUT', '/api/categories-order', { ids }),
  saveAuthor: (id, a) => req('PUT', `/api/authors/${id}`, a),
  addQuote: (q) => req('POST', '/api/quotes', q),
  saveQuote: (id, q) => req('PUT', `/api/quotes/${id}`, q),
  delQuote: (id) => req('DELETE', `/api/quotes/${id}`),
  addNote: (n) => req('POST', '/api/notes', n),
  saveNote: (id, n) => req('PUT', `/api/notes/${id}`, n),
  delNote: (id) => req('DELETE', `/api/notes/${id}`),
  importBackup: (obj) => req('POST', '/api/import', obj),
};
