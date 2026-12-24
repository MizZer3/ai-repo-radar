// Перевіряє repos.json перед збіркою: якщо щось не так, деплой зупиниться з поясненням.
import { readJson, REPOS_PATH, TAXONOMY_PATH } from './lib.mjs';

const tax = await readJson(TAXONOMY_PATH);
const data = await readJson(REPOS_PATH);
const errors = [];
const warnings = [];
const ids = new Set();
const names = new Set();
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s) && !Number.isNaN(Date.parse(s));

if (!Array.isArray(data.repos)) errors.push('repos must be an array');
for (const [i, r] of (data.repos || []).entries()) {
  const at = `repos[${i}] (${r.full_name || r.id || '?'})`;
  const need = (cond, msg) => { if (!cond) errors.push(`${at}: ${msg}`); };
  need(typeof r.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(r.id), 'id: only A-Z a-z 0-9 _ - and up to 64 chars');
  need(!ids.has(r.id), `duplicate id ${r.id}`); ids.add(r.id);
  need(typeof r.full_name === 'string' && /^[\w.-]+\/[\w.-]+$/.test(r.full_name), 'full_name must be owner/name');
  need(!names.has(r.full_name?.toLowerCase()), `duplicate repo ${r.full_name}`); names.add(r.full_name?.toLowerCase());
  need(r.url === `https://github.com/${r.full_name}`, 'url must be https://github.com/<full_name>');
  need(r.description?.uk && r.description?.en, 'description.uk and description.en are required');
  // use («для чого») необов'язкове: старі записи без нього теж проходять, але без нього репо не з'явиться в чипах угорі.
  need(r.use == null || Array.isArray(r.use), 'use must be an array if present');
  for (const u of r.use || []) need(tax.use?.[u], `unknown use "${u}" (add it to taxonomy.json → use)`);
  need(Array.isArray(r.categories), 'categories must be an array (can be empty)');
  for (const c of r.categories || []) need(tax.categories[c] || tax.use?.[c], `unknown category "${c}" (add it to taxonomy.json)`);
  need((r.use || []).length + (r.categories || []).length > 0, 'needs at least one use or category');
  if (!(r.use || []).length) warnings.push(`${at}: no "use" yet`);
  need(tax.types[r.type], `unknown type "${r.type}"`);
  need(Array.isArray(r.compat), 'compat must be an array (can be empty)');
  for (const c of r.compat || []) need(tax.compat[c], `unknown compat "${c}"`);
  need(tax.quality[r.quality?.level], `unknown quality.level "${r.quality?.level}"`);
  need(r.quality?.note?.uk && r.quality?.note?.en, 'quality.note.uk and quality.note.en are required');
  need(r.stars == null || Number.isInteger(r.stars), 'stars must be an integer');
  need(isDate(r.added_at), 'added_at must be YYYY-MM-DD');
  need(r.pushed_at == null || isDate(r.pushed_at), 'pushed_at must be a date or null');
  need(r.image == null || (typeof r.image === 'string' && r.image.startsWith('https://')), 'image must be an https URL or null');
}

if (errors.length) {
  console.error(`repos.json has ${errors.length} problem(s):\n- ` + errors.join('\n- '));
  process.exit(1);
}
if (warnings.length) console.warn(`Warnings:\n- ` + warnings.join('\n- '));
console.log(`repos.json OK: ${data.repos.length} repos`);
