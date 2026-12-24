import MiniSearch from 'minisearch';

// Повнотекстовий пошук прямо в браузері. Індексуємо обидві мови одразу,
// щоб «відео» і «video» знаходили те саме.
export function buildIndex(repos, taxonomy) {
  const label = (group, key) => {
    const v = taxonomy[group]?.[key];
    return v ? `${v.uk} ${v.en}` : key;
  };
  const docs = repos.map((r) => ({
    id: r.id,
    name: r.full_name.replace('/', ' ') + ' ' + r.full_name.split('/')[1].replace(/[-_.]/g, ' '),
    description: `${r.description?.uk || ''} ${r.description?.en || ''}`,
    tags: [
      ...(r.tags || []),
      ...(r.use || []).map((c) => label('use', c)),
      ...(r.categories || []).map((c) => label(taxonomy.use?.[c] ? 'use' : 'categories', c)),
      label('types', r.type),
      ...(r.compat || []).map((c) => label('compat', c)),
      r.language || '',
    ].join(' '),
  }));
  const ms = new MiniSearch({
    fields: ['name', 'description', 'tags'],
    storeFields: [],
    searchOptions: {
      boost: { name: 3, tags: 2 },
      prefix: true,
      fuzzy: (term) => (term.length > 4 ? 0.2 : false),
      combineWith: 'AND',
    },
  });
  ms.addAll(docs);
  return ms;
}

export function searchIds(index, query) {
  const q = query.trim();
  if (!q) return null;
  let res = index.search(q);
  if (res.length === 0) res = index.search(q, { combineWith: 'OR' });
  return new Map(res.map((r, i) => [r.id, i]));
}
