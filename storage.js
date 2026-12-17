import { fields, validateBook } from './validation.js';

export const keys = {
  books: 'library_books',
  status: 'library_filter',
  sort: 'library_sort',
  draft: 'library_draft',
};

export function loadCollection() {
  try {
    const raw = localStorage.getItem(keys.books);
    if (raw === null) return { books: [], warning: '' };
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error('Некорректный формат');

    const books = [];
    const ids = new Set();
    for (const record of parsed) {
      try {
        const id = String(record.id ?? '');
        if (!id || ids.has(id)) throw new Error('Некорректный идентификатор');
        const createdAt = Number(record.createdAt) || Date.parse(record.createdAt) || 0;
        books.push({ ...validateBook(record), id, createdAt });
        ids.add(id);
      } catch {
        continue;
      }
    }
    const warning = books.length === parsed.length ? '' : 'Некоторые повреждённые записи пропущены.';
    return { books, warning };
  } catch {
    return { books: [], warning: 'Не удалось загрузить сохранённую коллекцию. Отображается пустой список.' };
  }
}

export function saveCollection(books) {
  localStorage.setItem(keys.books, JSON.stringify(books));
}

export function readPreference(key, allowed) {
  try {
    const raw = localStorage.getItem(key);
    if (allowed.includes(raw)) return raw;
    const value = JSON.parse(raw);
    return allowed.includes(value) ? value : allowed[0];
  } catch {
    return allowed[0];
  }
}

export function savePreference(key, value) {
  localStorage.setItem(key, value);
}

export function readDraft() {
  try {
    const draft = JSON.parse(sessionStorage.getItem(keys.draft));
    if (!draft || Array.isArray(draft) || typeof draft !== 'object') return {};
    return Object.fromEntries(fields.filter(key => ['string', 'number'].includes(typeof draft[key])).map(key => [key, draft[key]]));
  } catch {
    return {};
  }
}

export function saveDraft(draft) {
  sessionStorage.setItem(keys.draft, JSON.stringify(draft));
}

export function clearDraft() {
  sessionStorage.removeItem(keys.draft);
}
