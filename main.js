import { searchBooks, getBookDetails, workLink } from './api.js';
import { collectionView, isDuplicate, matchesBook, readingStatistics } from './library.js';
import { element, message, renderCollection, renderSearchResults, renderStatistics } from './render.js';
import { keys, loadCollection, saveCollection, readPreference, savePreference, readDraft, saveDraft, clearDraft } from './storage.js';
import { fields, validateBook } from './validation.js';

const $ = selector => document.querySelector(selector);
const sections = [...document.querySelectorAll('main > section')];
const navLinks = [...document.querySelectorAll('nav a')];
const statusFilter = $('#status-filter');
const sort = $('#sort');
const bookForm = $('#book-form');
const bookDialog = $('#book-dialog');
const detailsDialog = $('#details-dialog');
const searchForm = $('#search-form');
const results = $('#search-results');
const resultFilter = $('#result-filter');
const searchMessage = $('#search-message');
const storageMessage = $('#storage-message');

const saved = loadCollection();
let books = saved.books;
let editingId = null;
let canSaveDraft = false;
let searchResults = [];
let detailsVersion = 0;

message(storageMessage, saved.warning, Boolean(saved.warning));
statusFilter.value = readPreference(keys.status, [...statusFilter.options].map(option => option.value));
sort.value = readPreference(keys.sort, [...sort.options].map(option => option.value));

function refreshCollection() {
  const filtered = collectionView(books, $('#local-query').value, statusFilter.value, sort.value);
  $('#collection-summary').textContent = `Показано: ${filtered.length} из ${books.length}`;
  renderCollection($('#book-list'), filtered, books.length > 0, {
    changeStatus: (book, status) => updateCollection(books.map(current => current.id === book.id ? { ...current, status } : current)),
    edit: book => openBookForm({ book, mode: 'edit' }),
    remove: book => {
      if (window.confirm(`Удалить книгу «${book.title}»?`)) {
        updateCollection(books.filter(current => current.id !== book.id));
      }
    },
  });
  renderStatistics($('#statistics-content'), readingStatistics(books));
}

function updateCollection(next, errorTarget = storageMessage) {
  try {
    saveCollection(next);
  } catch {
    message(errorTarget, 'Не удалось сохранить коллекцию. Проверьте, разрешено ли хранилище браузера.', true);
    return false;
  }
  books = next;
  message(storageMessage);
  refreshCollection();
  return true;
}

function showSection() {
  const requested = location.hash.slice(1);
  const active = sections.some(section => section.id === requested) ? requested : 'collection';
  for (const section of sections) section.hidden = section.id !== active;
  for (const link of navLinks) {
    if (link.hash === `#${active}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

function openBookForm({ mode = 'new', book = readDraft() } = {}) {
  bookForm.reset();
  editingId = mode === 'edit' ? book.id : null;
  canSaveDraft = mode !== 'edit';
  $('#book-dialog-title').textContent = editingId ? 'Редактирование книги' : 'Новая книга';
  message($('#form-message'));
  for (const field of fields) {
    if (book[field] != null) bookForm.elements.namedItem(field).value = book[field];
  }
  bookDialog.showModal();
}

function formValues() {
  return Object.fromEntries(new FormData(bookForm));
}

bookForm.addEventListener('input', () => {
  if (!canSaveDraft) return;
  try {
    saveDraft(formValues());
  } catch {
    message(storageMessage, 'Черновик не удалось сохранить в этой вкладке.', true);
  }
});

bookForm.addEventListener('submit', event => {
  event.preventDefault();
  const formMessage = $('#form-message');
  try {
    const badField = fields.find(field => bookForm.elements.namedItem(field).validity.badInput);
    if (badField) throw new Error('Проверьте, что год, страницы и оценка введены числами.');
    const validated = validateBook(formValues());
    if (isDuplicate(books, validated, editingId)) throw new Error('Книга с таким названием и автором уже есть в коллекции.');
    const previous = books.find(book => book.id === editingId);
    const updated = { ...validated, id: previous?.id ?? crypto.randomUUID(), createdAt: previous?.createdAt ?? Date.now() };
    const next = previous ? books.map(book => book.id === previous.id ? updated : book) : [...books, updated];
    if (!updateCollection(next, formMessage)) return;
    bookDialog.close();
    if (!previous) {
      try {
        clearDraft();
      } catch {
        message(storageMessage, 'Книга сохранена. Не удалось очистить черновик.', true);
      }
      location.hash = 'collection';
    }
  } catch (error) {
    message(formMessage, error.message, true);
  }
});

function showResults() {
  const filtered = searchResults.filter(book => matchesBook(book, resultFilter.value));
  renderSearchResults(results, filtered, {
    add: book => openBookForm({ book, mode: 'import' }),
    details: showDetails,
  });
}

searchForm.addEventListener('submit', async event => {
  event.preventDefault();
  const query = searchForm.elements.namedItem('query').value.trim();
  const submit = searchForm.querySelector('button');
  if (submit.disabled) return;
  if (query.length < 2) {
    message(searchMessage, 'Введите хотя бы два символа.', true);
    return;
  }
  $('#result-filter-label').hidden = true;
  resultFilter.value = '';
  results.replaceChildren();
  searchResults = [];
  message(searchMessage, 'Ищем книги в Open Library…');
  submit.disabled = true;
  try {
    searchResults = await searchBooks(query);
    $('#result-filter-label').hidden = !searchResults.length;
    message(searchMessage, searchResults.length ? `Найдено в выдаче: ${searchResults.length}` : '');
    showResults();
  } catch (error) {
    message(searchMessage, error.message, true);
  } finally {
    submit.disabled = false;
  }
});

async function showDetails(book) {
  const version = ++detailsVersion;
  const content = $('#details-content');
  $('#details-title').textContent = book.title;
  content.replaceChildren(element('p', 'author', book.author), element('p', 'message', 'Загружаем сведения…'));
  detailsDialog.showModal();
  try {
    const details = await getBookDetails(book.id);
    if (version !== detailsVersion || !detailsDialog.open) return;
    const link = element('a', '', 'Открыть карточку в Open Library');
    link.href = workLink(book.id);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    content.replaceChildren(element('p', 'author', book.author), element('p', '', details.description || 'В каталоге нет описания.'));
    if (details.subjects.length) content.append(element('p', 'metadata', `Темы: ${details.subjects.join(', ')}`));
    content.append(link);
  } catch (error) {
    if (version === detailsVersion && detailsDialog.open) {
      content.replaceChildren(element('p', 'message error', error.message));
    }
  }
}

for (const dialog of document.querySelectorAll('dialog')) {
  for (const control of dialog.querySelectorAll('[data-close]')) {
    control.addEventListener('click', () => dialog.close());
  }
}
$('#add-book').addEventListener('click', () => openBookForm());
$('#local-query').addEventListener('input', refreshCollection);
resultFilter.addEventListener('input', showResults);

for (const [control, key] of [[statusFilter, keys.status], [sort, keys.sort]]) {
  control.addEventListener('change', () => {
    try {
      savePreference(key, control.value);
    } catch {
      message(storageMessage, 'Настройка действует сейчас, но не сохранится после обновления страницы.', true);
    }
    refreshCollection();
  });
}

addEventListener('hashchange', showSection);
showSection();
refreshCollection();
