export const statuses = Object.freeze({
  planned: 'Хочу прочитать',
  reading: 'Читаю',
  completed: 'Прочитано',
});

export const fields = ['title', 'author', 'year', 'genre', 'pages', 'rating', 'status', 'notes'];
export const normalizeText = value => String(value ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('ru');

export function validateBook(values) {
  const title = String(values.title ?? '').trim();
  const author = String(values.author ?? '').trim();
  const genre = String(values.genre ?? '').trim();
  const notes = String(values.notes ?? '').trim();

  if (!title || !author) throw new Error('Укажите название и автора книги.');
  if (title.length > 150 || author.length > 150 || genre.length > 60 || notes.length > 1000) {
    throw new Error('Сократите текст в форме до допустимой длины.');
  }
  if (!Object.hasOwn(statuses, values.status)) throw new Error('Выберите статус чтения.');

  return {
    title, author,
    year: optionalInteger(values.year, new Date().getFullYear(), 'Год издания'),
    genre,
    pages: optionalInteger(values.pages, 100000, 'Количество страниц'),
    rating: optionalInteger(values.rating, 5, 'Оценка'),
    status: values.status, notes,
  };
}

function optionalInteger(value, max, label) {
  if (value === '' || value == null) return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1 || number > max) {
    throw new Error(`${label}: укажите целое число от 1 до ${max}.`);
  }
  return number;
}
