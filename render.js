import { statuses } from './validation.js';

export function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function message(node, text = '', error = false) {
  node.textContent = text;
  node.hidden = !text;
  node.classList.toggle('error', error);
}

function button(text, handle, className) {
  const item = element('button', className, text);
  item.type = 'button';
  item.addEventListener('click', handle);
  return item;
}

function bookCard(book) {
  const card = element('article', 'card');
  const top = element('div', 'card-top');
  const mark = element('div', 'book-mark', Array.from(book.title)[0].toLocaleUpperCase());
  mark.setAttribute('aria-hidden', 'true');
  const heading = element('div');
  heading.append(element('h3', '', book.title), element('p', 'author', book.author));
  top.append(mark, heading);
  card.append(top);
  const data = [book.year, book.genre, book.pages && `${book.pages} стр.`, book.rating && `Оценка ${book.rating}/5`].filter(Boolean);
  if (data.length) card.append(element('p', 'metadata', data.join(' · ')));
  return card;
}

export function renderCollection(container, books, hasBooks, callbacks) {
  container.replaceChildren();
  if (!books.length) {
    container.append(element('p', 'empty', hasBooks ? 'По выбранным условиям книг нет.' : 'Коллекция пока пуста. Добавьте книгу вручную или найдите её в поиске.'));
    return;
  }
  for (const book of books) {
    const card = bookCard(book);
    if (book.notes) card.append(element('p', 'note', book.notes));
    const label = element('label', '', 'Статус');
    const selector = element('select');
    selector.setAttribute('aria-label', `Статус книги «${book.title}»`);
    for (const [key, name] of Object.entries(statuses)) selector.add(new Option(name, key, false, key === book.status));
    selector.addEventListener('change', () => {
      if (!callbacks.changeStatus(book, selector.value)) selector.value = book.status;
    });
    label.append(selector);
    const actions = element('div', 'actions');
    actions.append(button('Редактировать', () => callbacks.edit(book)), button('Удалить', () => callbacks.remove(book)));
    card.append(label, actions);
    container.append(card);
  }
}

export function renderSearchResults(container, books, callbacks) {
  container.replaceChildren();
  if (!books.length) {
    container.append(element('p', 'empty', 'По этому запросу книг нет.'));
    return;
  }
  for (const book of books) {
    const card = bookCard(book);
    const actions = element('div', 'actions');
    actions.append(button('Подробнее', () => callbacks.details(book)), button('В коллекцию', () => callbacks.add(book), 'primary'));
    card.append(actions);
    container.append(card);
  }
}

function chart(title, entries, total) {
  const panel = element('article', 'card');
  panel.append(element('h3', '', title));
  if (!entries.length) panel.append(element('p', 'metadata', 'Пока нет данных.'));
  for (const [name, count] of entries) {
    const row = element('div', 'chart-row');
    const bar = element('progress');
    bar.setAttribute('aria-label', name);
    bar.max = Math.max(1, total);
    bar.value = count;
    row.append(element('span', '', name), bar, element('span', '', count));
    panel.append(row);
  }
  return panel;
}

export function renderStatistics(container, stats) {
  const metrics = element('div', 'metrics');
  const values = [
    ['Всего книг', stats.total],
    ['Прочитано', stats.completed],
    ['Прочитано страниц', stats.pages],
    ['Средняя оценка', stats.rating?.toLocaleString('ru', { maximumFractionDigits: 1 }) ?? '—'],
  ];
  for (const [label, value] of values) {
    const card = element('div', 'card metric');
    card.append(element('strong', '', value), element('span', '', label));
    metrics.append(card);
  }
  const charts = element('div', 'chart-grid');
  charts.append(
    chart('По статусам', Object.entries(stats.byStatus).map(([key, count]) => [statuses[key], count]), stats.total),
    chart('По жанрам', [...stats.byGenre].sort((a, b) => b[1] - a[1]), stats.total),
  );
  container.replaceChildren(metrics, charts);
}
