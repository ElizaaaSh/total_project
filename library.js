import { normalizeText, statuses } from './validation.js';

export function matchesBook(book, query) {
  const term = normalizeText(query);
  return normalizeText(book.title).includes(term) || normalizeText(book.author).includes(term);
}

export function isDuplicate(books, candidate, ignoredId) {
  return books.some(book =>
    book.id !== ignoredId &&
    normalizeText(book.title) === normalizeText(candidate.title) &&
    normalizeText(book.author) === normalizeText(candidate.author)
  );
}

export function collectionView(books, query, status, order) {
  const list = books.filter(book => matchesBook(book, query) && (status === 'all' || book.status === status));
  if (order === 'title') return list.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
  if (order === 'rating') return list.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

export function readingStatistics(books) {
  const completed = books.filter(book => book.status === 'completed');
  const rated = books.filter(book => book.rating !== null);
  const byGenre = new Map();
  const byStatus = Object.fromEntries(Object.keys(statuses).map(key => [key, 0]));

  for (const book of books) {
    const genre = book.genre || 'Без жанра';
    byGenre.set(genre, (byGenre.get(genre) ?? 0) + 1);
    byStatus[book.status] += 1;
  }

  return {
    total: books.length,
    completed: completed.length,
    pages: completed.reduce((sum, book) => sum + (book.pages ?? 0), 0),
    rating: rated.length ? rated.reduce((sum, book) => sum + book.rating, 0) / rated.length : null,
    byGenre,
    byStatus,
  };
}
