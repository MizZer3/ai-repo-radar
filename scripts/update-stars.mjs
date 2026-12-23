// Щодня оновлює зірки, мову, ліцензію й дату останнього коміту з api.github.com.
// У GitHub Actions токен береться з GITHUB_TOKEN автоматично; у браузер він не потрапляє.
import { readJson, writeJson, REPOS_PATH, gh, ghGraphql, today } from './lib.mjs';

const OG_QUERY = 'query($o:String!,$n:String!){repository(owner:$o,name:$n){openGraphImageUrl usesCustomOpenGraphImage}}';

const data = await readJson(REPOS_PATH);
const day = today();
let updated = 0;
const failed = [];

for (const r of data.repos) {
  try {
    const info = await gh(`/repos/${r.full_name}`);
    if (info.full_name && info.full_name !== r.full_name) {
      console.log(`renamed: ${r.full_name} -> ${info.full_name}`);
      r.full_name = info.full_name;
      r.url = `https://github.com/${info.full_name}`;
    }
    r.stars = info.stargazers_count;
    r.forks = info.forks_count;
    r.language = info.language ?? r.language ?? null;
    if (info.license?.spdx_id && info.license.spdx_id !== 'NOASSERTION') r.license = info.license.spdx_id;
    r.pushed_at = info.pushed_at ?? r.pushed_at ?? null;
    r.archived = Boolean(info.archived);
    r.open_issues = info.open_issues_count;

    // Власна обкладинка, якщо автор її завантажив; інакше застосунок покаже картку, яку генерує GitHub.
    try {
      const [o, n] = r.full_name.split('/');
      const g = await ghGraphql(OG_QUERY, { o, n });
      if (g?.repository) r.image = g.repository.usesCustomOpenGraphImage ? g.repository.openGraphImageUrl : null;
    } catch { /* залишаємо як було */ }

    const hist = (r.stars_history || []).filter((p) => p.date !== day);
    hist.push({ date: day, stars: r.stars });
    hist.sort((a, b) => a.date.localeCompare(b.date));
    r.stars_history = hist.slice(-60);
    const prev = r.stars_history.at(-2);
    if (prev) {
      const days = (Date.parse(day) - Date.parse(prev.date)) / 86400000;
      if (days >= 1) r.stars_gain_day = Math.round((r.stars - prev.stars) / days);
    }
    updated++;
  } catch (err) {
    failed.push(`${r.full_name}: ${err.message}`);
    if (err.status === 403 || err.status === 429) {
      console.warn('Rate limit reached, stopping early.');
      break;
    }
  }
  await new Promise((res) => setTimeout(res, 150));
}

data.updated_at = day;
await writeJson(REPOS_PATH, data);
console.log(`Updated ${updated}/${data.repos.length} repos.`);
if (failed.length) console.warn('Failed:\n' + failed.join('\n'));
