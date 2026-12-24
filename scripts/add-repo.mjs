// Додає заготовку репо в repos.json за owner/name. Описи й оцінку треба дописати вручну.
// Використання: node scripts/add-repo.mjs owner/name [tech,tech] [type] [use,use]
import { readJson, writeJson, REPOS_PATH, gh, today, makeId } from './lib.mjs';

const [fullNameArg, cats = '', type = 'tool', uses = ''] = process.argv.slice(2);
if (!fullNameArg || !/^[\w.-]+\/[\w.-]+$/.test(fullNameArg)) {
  console.error('Usage: node scripts/add-repo.mjs owner/name [tech1,tech2] [type] [use1,use2]');
  process.exit(1);
}
const data = await readJson(REPOS_PATH);
if (data.repos.some((r) => r.full_name.toLowerCase() === fullNameArg.toLowerCase())) {
  console.error(`${fullNameArg} is already in the catalog`);
  process.exit(1);
}
let info = {};
try { info = await gh(`/repos/${fullNameArg}`); } catch (e) { console.warn(`No API data: ${e.message}`); }
const full_name = info.full_name || fullNameArg;
const stars = info.stargazers_count ?? null;
data.repos.unshift({
  id: makeId(full_name),
  full_name,
  url: `https://github.com/${full_name}`,
  description: { uk: 'TODO', en: 'TODO' },
  use: uses ? uses.split(',') : [],
  categories: cats ? cats.split(',') : [],
  type,
  compat: [],
  language: info.language ?? null,
  license: info.license?.spdx_id && info.license.spdx_id !== 'NOASSERTION' ? info.license.spdx_id : null,
  stars,
  stars_gain_day: null,
  stars_history: stars != null ? [{ date: today(), stars }] : [],
  quality: { level: 'raw', note: { uk: 'TODO', en: 'TODO' } },
  tags: info.topics?.slice(0, 6) || [],
  added_at: today(),
  pushed_at: info.pushed_at ?? null,
  archived: Boolean(info.archived),
});
await writeJson(REPOS_PATH, data);
console.log(`Added ${full_name}. Now fill in description, compat and quality in public/data/repos.json.`);
