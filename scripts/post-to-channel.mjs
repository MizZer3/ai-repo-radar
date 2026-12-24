// Публікує пост про репо в канал з кнопкою «Відкрити в каталозі».
// Запускай на своєму комп'ютері; токен бота береться зі змінної середовища і нікуди не зберігається.
//
//   BOT_TOKEN=123:ABC node scripts/post-to-channel.mjs --repo sai2fast__zword --lang uk --channel @my_channel_ua
//   BOT_TOKEN=123:ABC node scripts/post-to-channel.mjs --catalog --lang en --channel @my_channel_en
//   Додай --dry, щоб лише побачити текст без відправки.
//
// Бот має бути адміністратором каналу з правом публікації.
import { readJson, REPOS_PATH, TAXONOMY_PATH } from './lib.mjs';
import { CONFIG, miniAppLink } from '../src/config.js';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => {
  if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]);
  return acc;
}, []));
const lang = args.lang === 'en' ? 'en' : 'uk';
const channel = args.channel;
if (!channel || (!args.repo && !args.catalog)) {
  console.error('Usage: --channel @name --lang uk|en (--repo <id> | --catalog) [--dry]');
  process.exit(1);
}

const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const fmt = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}${lang === 'uk' ? ' тис.' : 'k'}` : String(n));
const T = {
  uk: { open: '🔎 Відкрити в каталозі', gh: 'GitHub', catalog: '📚 Відкрити каталог', rating: 'Оцінка',
    catalogText: '📚 <b>Каталог репо для AI-агентів</b>\n\nУсі репо з каналу в одному місці: пошук, фільтри за темою (MCP, Skills, 3D, геймдев, відео…), сумісністю з Claude Code, Cursor і Codex, оцінкою якості та приростом зірок. Зберігай цікаве в обране.' },
  en: { open: '🔎 Open in catalog', gh: 'GitHub', catalog: '📚 Open catalog', rating: 'Rating',
    catalogText: '📚 <b>Repo catalog for AI agents</b>\n\nEvery repo from this channel in one place: search, filters by topic (MCP, Skills, 3D, gamedev, video…), compatibility with Claude Code, Cursor and Codex, quality rating and star growth. Save the ones you like.' },
}[lang];

let text;
let keyboard;
if (args.catalog) {
  text = T.catalogText;
  keyboard = [[{ text: T.catalog, url: miniAppLink() }]];
} else {
  const data = await readJson(REPOS_PATH);
  const tax = await readJson(TAXONOMY_PATH);
  const r = data.repos.find((x) => x.id === args.repo || x.full_name === args.repo);
  if (!r) { console.error(`Repo ${args.repo} not found in repos.json`); process.exit(1); }
  const cats = [...(r.use || []), ...(r.categories || [])].map((c) => '#' + c.replace(/-/g, '_')).join(' ');
  const growth = r.stars_gain_day ? ` · +${fmt(r.stars_gain_day)}/${lang === 'uk' ? 'день' : 'day'}` : '';
  text = [
    `<b>${esc(r.full_name)}</b>`,
    '',
    esc(r.description[lang]),
    '',
    `⭐ ${fmt(r.stars)}${growth}`,
    `${T.rating}: ${esc(tax.quality[r.quality.level][lang])}. ${esc(r.quality.note[lang])}`,
    '',
    cats,
  ].join('\n');
  keyboard = [[{ text: T.open, url: miniAppLink(r.id) }, { text: T.gh, url: r.url }]];
}

console.log(text + '\n\nButtons: ' + JSON.stringify(keyboard));
if (CONFIG.botUsername === 'your_bot') console.warn('\n! Fill botUsername and appShortName in src/config.js first.');
if (args.dry) process.exit(0);
if (!process.env.BOT_TOKEN) { console.error('Set BOT_TOKEN env variable'); process.exit(1); }

const res = await fetch(`https://api.telegram.org/bot${process.env.BOT_TOKEN}/sendMessage`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    chat_id: channel,
    text,
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
    reply_markup: { inline_keyboard: keyboard },
  }),
});
const json = await res.json();
if (!json.ok) { console.error('Telegram error:', json.description); process.exit(1); }
console.log(`\nPosted: message ${json.result.message_id} in ${channel}`);
