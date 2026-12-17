const baseURL = 'https://openlibrary.org';
const detailsCache = new Map();

async function requestJSON(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    let response;
    try {
      response = await fetch(url, { signal: controller.signal });
    } catch (error) {
      if (error.name === 'AbortError') throw new Error('Open Library не ответила вовремя. Повторите запрос.');
      throw new Error('Не удалось подключиться к Open Library. Проверьте сеть и повторите запрос.');
    }

    if (!response.ok) throw new Error(`Open Library вернула ошибку HTTP ${response.status}. Повторите запрос позже.`);
    try {
      return await response.json();
    } catch (error) {
      if (error.name === 'AbortError') throw new Error('Загрузка заняла слишком много времени. Повторите запрос.');
      throw new Error('Open Library вернула ответ в неожиданном формате.');
    }
  } finally {
    clearTimeout(timeout);
  }
}

function workId(key) {
  return typeof key === 'string' ? /^(?:\/works\/)?(OL\d+W)$/.exec(key)?.[1] : undefined;
}

export async function searchBooks(query) {
  const parameters = new URLSearchParams({
    q: query,
    limit: '20',
    fields: 'key,title,author_name,first_publish_year',
  });
  const data = await requestJSON(`${baseURL}/search.json?${parameters}`);
  if (!Array.isArray(data?.docs)) throw new Error('Open Library не вернула список книг.');

  const unique = new Map();
  for (const item of data.docs.slice(0, 20)) {
    const id = workId(item?.key);
    if (!id || unique.has(id) || typeof item.title !== 'string' || !item.title.trim()) continue;
    const authors = Array.isArray(item.author_name) ? item.author_name.filter(name => typeof name === 'string' && name.trim()) : [];
    const year = item.first_publish_year;
    unique.set(id, {
      id,
      title: item.title.trim(),
      author: authors.join(', ') || 'Автор не указан',
      year: Number.isInteger(year) && year > 0 && year <= new Date().getFullYear() ? year : null,
    });
  }
  return [...unique.values()];
}

export function workLink(id) {
  if (typeof id !== 'string' || id !== workId(id)) throw new Error('Некорректный идентификатор произведения.');
  return `${baseURL}/works/${id}`;
}

export async function getBookDetails(id) {
  if (detailsCache.has(id)) return detailsCache.get(id);
  const data = await requestJSON(`${workLink(id)}.json`);
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Не удалось прочитать сведения о книге.');
  const description = typeof data.description === 'string' ? data.description : data.description?.value;
  const details = {
    description: typeof description === 'string' ? description : '',
    subjects: Array.isArray(data.subjects) ? data.subjects.filter(subject => typeof subject === 'string').slice(0, 6) : [],
  };
  detailsCache.set(id, details);
  return details;
}
