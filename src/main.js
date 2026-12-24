import './style.css';
import { CONFIG, miniAppLink } from './config.js';
import { t, detectLang, formatNumber, formatDate, LANGS } from './i18n.js';
import {
  isTelegram, initTelegram, tgLanguageCode, startParam, openLink, openTelegramLink,
  haptic, showBack, hideBack, paintTelegramChrome, telegramScheme, onTelegramThemeChanged,
} from './telegram.js';
import {
  loadFavorites, saveFavorites, loadLang, saveLang,
  loadTheme, saveTheme, loadShowImages, saveShowImages,
} from './storage.js';
import { buildIndex, searchIds } from './search.js';

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

// use — «для чого» (чипи вгорі); categories — технологія (у фільтрах).
const GROUPS = ['use', 'categories', 'types', 'compat', 'quality'];
const DAY = 86400000;

const state = {
  lang: 'uk',
  query: '',
  use: new Set(),
  categories: new Set(),
  types: new Set(),
  compat: new Set(),
  quality: new Set(),
  period: 'all',
  sort: 'added',
  onlyFav: false,
  hideSuspicious: false,
  filtersOpen: false,
  shown: CONFIG.pageSize,
  openId: null,
  theme: 'auto', // auto (як у Telegram) | dark | light
  showImages: true,
};

const THEMES = ['dark', 'light', 'auto'];
// Кольори системної шапки Telegram для примусових тем (збігаються з style.css).
const CHROME = {
  dark: { header: '#141b23', background: '#0d1218' },
  light: { header: '#ffffff', background: '#f1f2f6' },
};

let data = { repos: [], updated_at: null };
let taxonomy = { use: {}, categories: {}, types: {}, compat: {}, quality: {} };
let byId = new Map();
let index = null;
let favorites = new Set();

// ---------- дані ----------

async function loadData() {
  const v = Date.now().toString(36).slice(0, -3); // кеш живе ~1 хв
  const [reposRes, taxRes] = await Promise.all([
    fetch(`./data/repos.json?v=${v}`),
    fetch(`./data/taxonomy.json?v=${v}`),
  ]);
  if (!reposRes.ok || !taxRes.ok) throw new Error('load failed');
  data = await reposRes.json();
  taxonomy = await taxRes.json();
  taxonomy.use = taxonomy.use || {};
  for (const r of data.repos) {
    // «Для чого»: з поля use, а для старих записів — з тем, що збігаються з ключами use.
    r._use = [...new Set([...(r.use || []), ...(r.categories || [])])].filter((k) => taxonomy.use[k]);
    r._cats = (r.categories || []).filter((k) => taxonomy.categories[k]);
    r._growth = dailyGrowth(r);
    r._added = Date.parse(r.added_at) || 0;
    r._pushed = Date.parse(r.pushed_at) || 0;
  }
  byId = new Map(data.repos.map((r) => [r.id, r]));
  index = buildIndex(data.repos, taxonomy);
}

// Середній приріст зірок за день за останні ~7 днів історії; інакше — денний приріст з добірки.
function dailyGrowth(r) {
  const h = (r.stars_history || []).filter((p) => p && p.date && p.stars != null)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (h.length >= 2) {
    const last = h[h.length - 1];
    const lastT = Date.parse(last.date);
    const base = h.find((p) => lastT - Date.parse(p.date) <= 7 * DAY) || h[0];
    const days = (lastT - Date.parse(base.date)) / DAY;
    if (days >= 1) return Math.round((last.stars - base.stars) / days);
  }
  return r.stars_gain_day ?? null;
}

function label(group, key) {
  return taxonomy[group]?.[key]?.[state.lang] || key;
}

// ---------- тема ----------

function effectiveScheme() {
  if (state.theme !== 'auto') return state.theme;
  return telegramScheme()
    || (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}

function applyTheme() {
  const root = document.documentElement;
  root.dataset.mode = state.theme;
  root.dataset.theme = effectiveScheme();
  paintTelegramChrome(state.theme === 'auto' ? null : CHROME[state.theme]);
}

// Тумблер: ліворуч світла, праворуч темна. Показує тему, яка зараз на екрані.
function renderThemeToggle() {
  const b = $('#themeToggle');
  const dark = effectiveScheme() === 'dark';
  b.setAttribute('aria-checked', String(dark));
  b.classList.toggle('on', dark);
  const label = t(state.lang, dark ? 'theme_dark' : 'theme_light');
  b.title = label;
  b.setAttribute('aria-label', label);
}

const FLAGS = {
  uk: '<svg viewBox="0 0 30 20" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="30" height="10" fill="#0057B7"/><rect y="10" width="30" height="10" fill="#FFD700"/></svg>',
  en: '<svg viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><clipPath id="fgb"><path d="M0,0 v30 h60 v-30 z"/></clipPath><clipPath id="fgt"><path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z"/></clipPath><g clip-path="url(#fgb)"><path d="M0,0 v30 h60 v-30 z" fill="#012169"/><path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" stroke-width="6"/><path d="M0,0 L60,30 M60,0 L0,30" clip-path="url(#fgt)" stroke="#C8102E" stroke-width="4"/><path d="M30,0 v30 M0,15 h60" stroke="#fff" stroke-width="10"/><path d="M30,0 v30 M0,15 h60" stroke="#C8102E" stroke-width="6"/></g></svg>',
};

// ---------- картинки ----------

// Власна обкладинка репо (з щоденного оновлення) або картка соцмереж, яку GitHub генерує сам.
function repoImage(r) {
  if (r.image) return r.image;
  const key = (data.updated_at || '1').replace(/[^0-9]/g, '') || '1';
  return `https://opengraph.githubassets.com/${key}/${r.full_name}`;
}

function avatar(owner, size = 40) {
  return `https://github.com/${encodeURIComponent(owner)}.png?size=${size * 2}`;
}

function thumb(r, cls = 'thumb') {
  if (!state.showImages) return '';
  return `<div class="${cls}"><img src="${esc(repoImage(r))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" /></div>`;
}

// ---------- фільтрація ----------

function matches(r, skipGroup) {
  if (state.onlyFav && !favorites.has(r.id)) return false;
  if (state.hideSuspicious && r.quality?.level === 'suspicious') return false;
  if (state.period !== 'all') {
    const days = Number(state.period);
    if (!r._added || Date.now() - r._added > days * DAY) return false;
  }
  const test = (group, values) => {
    if (skipGroup === group) return true;
    const set = state[group];
    if (set.size === 0) return true;
    return values.some((v) => set.has(v));
  };
  return test('use', r._use)
    && test('categories', r._cats)
    && test('types', [r.type])
    && test('compat', r.compat || [])
    && test('quality', [r.quality?.level]);
}

function computeResults() {
  const hits = searchIds(index, state.query);
  let list = data.repos.filter((r) => (!hits || hits.has(r.id)) && matches(r));
  const sort = hits && state.sort === 'relevance' ? 'relevance' : state.sort;
  const cmp = {
    relevance: (a, b) => hits.get(a.id) - hits.get(b.id),
    added: (a, b) => b._added - a._added || (b._growth ?? 0) - (a._growth ?? 0) || (b.stars ?? 0) - (a.stars ?? 0),
    stars: (a, b) => (b.stars ?? 0) - (a.stars ?? 0),
    growth: (a, b) => (b._growth ?? -1) - (a._growth ?? -1),
    updated: (a, b) => b._pushed - a._pushed || b._added - a._added,
  }[sort] || (() => 0);
  list = list.slice().sort(cmp);
  return { list, hits };
}

function facetCounts(group, getValues) {
  const hits = searchIds(index, state.query);
  const counts = new Map();
  for (const r of data.repos) {
    if (hits && !hits.has(r.id)) continue;
    if (!matches(r, group)) continue;
    for (const v of getValues(r)) counts.set(v, (counts.get(v) || 0) + 1);
  }
  return counts;
}

function activeFilterCount() {
  let n = 0;
  for (const g of GROUPS) if (g !== 'use') n += state[g].size;
  if (state.period !== 'all') n++;
  if (state.hideSuspicious) n++;
  return n;
}

// ---------- рендер ----------

function renderStatic() {
  document.documentElement.lang = state.lang;
  document.title = t(state.lang, 'title');
  $('#title').textContent = t(state.lang, 'title');
  $('#search').placeholder = t(state.lang, 'searchPlaceholder');
  // Прапор і код мови, яка зараз увімкнена; натискання перемикає на іншу.
  // Два прапори поруч, вибраний підсвічений; натискання на інший перемикає мову.
  const names = { uk: 'Українська', en: 'English' };
  $('#langToggle').innerHTML = LANGS.map((l) => {
    const on = l === state.lang;
    return `<button type="button" class="lang-opt${on ? ' on' : ''}" data-lang="${l}" role="radio" aria-checked="${on}" title="${names[l]}" aria-label="${names[l]}"><span class="flag">${FLAGS[l]}</span></button>`;
  }).join('');
  $('#sortLabel').textContent = t(state.lang, 'sort');
  const sorts = ['added', 'stars', 'growth', 'updated'];
  if (state.query.trim()) sorts.unshift('relevance');
  $('#sort').innerHTML = sorts
    .map((s) => `<option value="${s}" ${s === state.sort ? 'selected' : ''}>${esc(t(state.lang, 'sort_' + s))}</option>`)
    .join('');
  renderFooter();
}

function renderFavToggle() {
  const b = $('#favToggle');
  const n = favorites.size;
  b.innerHTML = `<span class="fav-star">${state.onlyFav ? '★' : '☆'}</span> ${esc(t(state.lang, 'favorites'))}${n ? ` <span class="badge">${n}</span>` : ''}`;
  b.setAttribute('aria-pressed', String(state.onlyFav));
  b.title = t(state.lang, 'onlyFavorites');
  b.setAttribute('aria-label', t(state.lang, 'onlyFavorites'));
  b.classList.toggle('on', state.onlyFav);
}

function chip(group, value, text, count, active) {
  const disabled = !active && count === 0;
  return `<button type="button" class="chip${active ? ' on' : ''}" data-group="${group}" data-value="${esc(value)}" ${disabled ? 'disabled' : ''} aria-pressed="${active}">${esc(text)}${count != null ? `<span class="count">${count}</span>` : ''}</button>`;
}

function renderCategoryChips() {
  const counts = facetCounts('use', (r) => r._use);
  const keys = Object.keys(taxonomy.use).filter((k) => data.repos.some((r) => r._use.includes(k)));
  const allOn = state.use.size === 0;
  $('#catChips').setAttribute('aria-label', t(state.lang, 'use'));
  $('#catChips').innerHTML =
    `<button type="button" class="chip${allOn ? ' on' : ''}" data-group="use" data-value="" aria-pressed="${allOn}">${esc(t(state.lang, 'all'))}</button>` +
    keys.map((k) => chip('use', k, label('use', k), counts.get(k) || 0, state.use.has(k))).join('');
}

function renderFiltersPanel() {
  const btn = $('#filtersBtn');
  const n = activeFilterCount();
  btn.innerHTML = `${esc(t(state.lang, 'filters'))}${n ? ` <span class="badge">${n}</span>` : ''} <span class="caret">${state.filtersOpen ? '▴' : '▾'}</span>`;
  btn.setAttribute('aria-expanded', String(state.filtersOpen));
  const panel = $('#filtersPanel');
  panel.hidden = !state.filtersOpen;
  if (!state.filtersOpen) return;

  const section = (title, html) => `<section class="f-group"><h3>${esc(title)}</h3><div class="chip-wrap">${html}</div></section>`;
  const used = (field) => new Set(data.repos.flatMap((r) => [].concat(field(r) ?? [])));

  const typeCounts = facetCounts('types', (r) => [r.type]);
  const compatCounts = facetCounts('compat', (r) => r.compat || []);
  const qualCounts = facetCounts('quality', (r) => [r.quality?.level]);
  const techCounts = facetCounts('categories', (r) => r._cats);
  const usedTypes = used((r) => r.type);
  const usedCompat = used((r) => r.compat);
  const usedQual = used((r) => r.quality?.level);
  const usedTech = used((r) => r._cats);

  panel.innerHTML = [
    section(t(state.lang, 'type'), Object.keys(taxonomy.types).filter((k) => usedTypes.has(k))
      .map((k) => chip('types', k, label('types', k), typeCounts.get(k) || 0, state.types.has(k))).join('')),
    section(t(state.lang, 'compat'), Object.keys(taxonomy.compat).filter((k) => usedCompat.has(k))
      .map((k) => chip('compat', k, label('compat', k), compatCounts.get(k) || 0, state.compat.has(k))).join('')),
    section(t(state.lang, 'quality'), Object.keys(taxonomy.quality).filter((k) => usedQual.has(k))
      .map((k) => chip('quality', k, label('quality', k), qualCounts.get(k) || 0, state.quality.has(k))).join('')),
    section(t(state.lang, 'categories'), Object.keys(taxonomy.categories).filter((k) => usedTech.has(k))
      .map((k) => chip('categories', k, label('categories', k), techCounts.get(k) || 0, state.categories.has(k))).join('')),
    section(t(state.lang, 'added'), ['all', '7', '30']
      .map((p) => `<button type="button" class="chip${state.period === p ? ' on' : ''}" data-period="${p}" aria-pressed="${state.period === p}">${esc(t(state.lang, 'period_' + p))}</button>`).join('')),
    `<section class="f-group f-row">
       <label class="switch"><input type="checkbox" id="hideSusp" ${state.hideSuspicious ? 'checked' : ''}/> <span>${esc(t(state.lang, 'hideSuspicious'))}</span></label>
       <label class="switch"><input type="checkbox" id="showImages" ${state.showImages ? 'checked' : ''}/> <span>${esc(t(state.lang, 'showImages'))}</span></label>
       ${state.theme !== 'auto' ? `<button type="button" class="link-btn" id="themeAuto">${esc(t(state.lang, 'themeFollowTg'))}</button>` : ''}
       <button type="button" class="link-btn" id="resetBtn">${esc(t(state.lang, 'reset'))}</button>
     </section>`,
  ].join('');
}

function qualityBadge(r) {
  const lvl = r.quality?.level;
  if (!lvl) return '';
  const tone = taxonomy.quality[lvl]?.tone || 'mid';
  return `<span class="q q-${tone}">${esc(label('quality', lvl))}</span>`;
}

function growthText(r) {
  if (r._growth == null || r._growth <= 0) return '';
  return `<span class="growth">+${formatNumber(r._growth, state.lang)} ${esc(t(state.lang, 'perDay'))}</span>`;
}

function card(r) {
  const fav = favorites.has(r.id);
  const [owner, name] = r.full_name.split('/');
  const desc = r.description?.[state.lang] || r.description?.en || '';
  return `<article class="card${r.quality?.level === 'suspicious' ? ' warn' : ''}" data-id="${esc(r.id)}" tabindex="0">
    ${thumb(r)}
    <div class="card-head">
      <div class="card-title">${state.showImages ? `<img class="ava" src="${esc(avatar(owner))}" alt="" loading="lazy" decoding="async" />` : ''}<span><span class="owner">${esc(owner)}/</span><span class="name">${esc(name)}</span></span></div>
      <button type="button" class="fav-btn${fav ? ' on' : ''}" data-fav="${esc(r.id)}" aria-pressed="${fav}" title="${esc(t(state.lang, fav ? 'removeFav' : 'addFav'))}" aria-label="${esc(t(state.lang, fav ? 'removeFav' : 'addFav'))}">${fav ? '★' : '☆'}</button>
    </div>
    <p class="desc">${esc(desc)}</p>
    <div class="meta">
      <span class="stars">⭐ ${formatNumber(r.stars, state.lang)}</span>
      ${growthText(r)}
      ${qualityBadge(r)}
      <span class="tag">${esc(label('types', r.type))}</span>
      ${r._use.slice(0, 2).map((c) => `<span class="tag use">${esc(label('use', c))}</span>`).join('')}
      ${r._cats.slice(0, 2).map((c) => `<span class="tag soft">${esc(label('categories', c))}</span>`).join('')}
    </div>
  </article>`;
}

function renderList() {
  const { list } = computeResults();
  const visible = list.slice(0, state.shown);
  $('#summary').innerHTML = `<span>${esc(t(state.lang, 'found', list.length))}</span>${
    (state.query || state.use.size || activeFilterCount() || state.onlyFav)
      ? `<button type="button" class="link-btn" id="resetAll">${esc(t(state.lang, 'reset'))}</button>` : ''}`;
  if (list.length === 0) {
    $('#list').innerHTML = `<div class="empty">${esc(t(state.lang, state.onlyFav && favorites.size === 0 ? 'emptyFav' : 'empty'))}</div>`;
  } else {
    $('#list').innerHTML = visible.map(card).join('');
  }
  $('#more').innerHTML = list.length > visible.length
    ? `<button type="button" class="more-btn" id="moreBtn">${esc(t(state.lang, 'showMore'))} (${list.length - visible.length})</button>` : '';
}

function renderFooter() {
  const ch = CONFIG.channels[state.lang];
  const date = formatDate(data.updated_at, state.lang);
  $('#footer').innerHTML = `
    ${date ? `<span>${esc(t(state.lang, 'updated', date))}</span>` : ''}
    ${ch ? `<a href="https://t.me/${esc(ch)}" data-tg-link="https://t.me/${esc(ch)}">${esc(t(state.lang, 'channel'))}: @${esc(ch)}</a>` : ''}`;
}

function renderAll() {
  renderStatic();
  renderThemeToggle();
  renderFavToggle();
  renderCategoryChips();
  renderFiltersPanel();
  renderList();
  if (state.openId) renderDetail(state.openId);
}

function refresh({ resetPaging = true } = {}) {
  if (resetPaging) state.shown = CONFIG.pageSize;
  renderCategoryChips();
  renderFiltersPanel();
  renderList();
  syncUrl();
}

// ---------- картка репо ----------

function fact(name, value) {
  return `<div class="fact"><dt>${esc(name)}</dt><dd>${value}</dd></div>`;
}

function renderDetail(id) {
  const r = byId.get(id);
  const el = $('#detail');
  if (!r) { closeDetail(); return; }
  const fav = favorites.has(r.id);
  const L = state.lang;
  const unknown = esc(t(L, 'unknown'));
  el.innerHTML = `
    <div class="sheet">
      <div class="sheet-top">
        <button type="button" class="icon-btn" id="closeDetail" aria-label="${esc(t(L, 'back'))}">←</button>
        <button type="button" class="fav-text${fav ? ' on' : ''}" data-fav="${esc(r.id)}" aria-pressed="${fav}">${fav ? '★' : '☆'} ${esc(t(L, fav ? 'removeFav' : 'addFav'))}</button>
      </div>
      ${thumb(r, 'thumb big')}
      <h2>${state.showImages ? `<img class="ava" src="${esc(avatar(r.full_name.split('/')[0], 56))}" alt="" />` : ''}<span><span class="owner">${esc(r.full_name.split('/')[0])}/</span>${esc(r.full_name.split('/')[1])}</span></h2>
      <div class="meta">${qualityBadge(r)}<span class="tag">${esc(label('types', r.type))}</span>${r.archived ? `<span class="q q-bad">${esc(t(L, 'archived'))}</span>` : ''}</div>
      <p class="lead">${esc(r.description?.[L] || r.description?.en || '')}</p>
      ${r.quality?.note ? `<div class="note q-box-${esc(taxonomy.quality[r.quality.level]?.tone || 'mid')}"><b>${esc(t(L, 'whyScore'))}</b><p>${esc(r.quality.note[L] || r.quality.note.en || '')}</p><small>${esc(t(L, 'scoreDisclaimer'))}</small></div>` : ''}
      <dl class="facts">
        ${fact(t(L, 'stars'), `⭐ ${formatNumber(r.stars, L)}`)}
        ${fact(t(L, 'growth'), r._growth != null ? `+${formatNumber(r._growth, L)} ${esc(t(L, 'perDay'))}` : unknown)}
        ${fact(t(L, 'language'), esc(r.language || t(L, 'unknown')))}
        ${fact(t(L, 'license'), esc(r.license || t(L, 'unknown')))}
        ${fact(t(L, 'lastCommit'), esc(formatDate(r.pushed_at, L) || t(L, 'unknown')))}
        ${fact(t(L, 'addedAt'), esc(formatDate(r.added_at, L) || t(L, 'unknown')))}
      </dl>
      ${r._use.length ? `<h3>${esc(t(L, 'use'))}</h3>
      <div class="chip-wrap">${r._use.map((c) => `<button type="button" class="chip" data-jump-group="use" data-jump-key="${esc(c)}">${esc(label('use', c))}</button>`).join('')}</div>` : ''}
      ${r._cats.length ? `<h3>${esc(t(L, 'categories'))}</h3>
      <div class="chip-wrap">${r._cats.map((c) => `<button type="button" class="chip" data-jump-group="categories" data-jump-key="${esc(c)}">${esc(label('categories', c))}</button>`).join('')}</div>` : ''}
      ${(r.compat || []).length ? `<h3>${esc(t(L, 'compat'))}</h3><div class="chip-wrap">${r.compat.map((c) => `<span class="tag">${esc(label('compat', c))}</span>`).join('')}</div>` : ''}
      ${(r.tags || []).length ? `<h3>${esc(t(L, 'tags'))}</h3><div class="chip-wrap">${r.tags.map((x) => `<button type="button" class="tag soft" data-jump-q="${esc(x)}">#${esc(x)}</button>`).join('')}</div>` : ''}
      <div class="actions">
        <button type="button" class="primary" id="openGh">${esc(t(L, 'openGithub'))}</button>
        <button type="button" class="secondary" id="shareBtn">${esc(t(L, isTelegram ? 'share' : 'copyLink'))}</button>
      </div>
    </div>`;
  el.hidden = false;
  document.body.classList.add('locked');
  el.scrollTop = 0;
  showBack(closeDetail);
  $('#openGh').onclick = () => openLink(r.url);
  $('#shareBtn').onclick = () => shareRepo(r);
}

function openDetail(id, { push = true } = {}) {
  if (!byId.has(id)) return;
  state.openId = id;
  renderDetail(id);
  if (push && !isTelegram) {
    try { history.pushState({ repo: id }, '', urlFor({ repo: id })); } catch { /* sandboxed frame */ }
  }
}

function closeDetail() {
  if (!state.openId) return;
  state.openId = null;
  $('#detail').hidden = true;
  document.body.classList.remove('locked');
  hideBack();
  syncUrl();
}

function shareRepo(r) {
  const link = CONFIG.botUsername && CONFIG.botUsername !== 'your_bot'
    ? miniAppLink(r.id)
    : urlFor({ repo: r.id }, true);
  const text = `${r.full_name}: ${r.description?.[state.lang] || ''}`;
  if (isTelegram) {
    openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`);
  } else if (navigator.share) {
    navigator.share({ title: r.full_name, text, url: link }).catch(() => {});
  } else {
    navigator.clipboard?.writeText(link).then(() => toast(t(state.lang, 'copied')));
  }
}

let toastTimer;
function toast(msg, ms = 1800) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

// ---------- URL (для браузера й посилань) ----------

function urlFor(extra = {}, absolute = false) {
  const p = new URLSearchParams();
  if (state.lang) p.set('lang', state.lang);
  if (extra.repo) p.set('repo', extra.repo);
  const rel = `${location.pathname}?${p.toString()}`;
  return absolute ? `${location.origin}${rel}` : rel;
}

function syncUrl() {
  if (isTelegram) return;
  const p = new URLSearchParams();
  p.set('lang', state.lang);
  if (state.query) p.set('q', state.query);
  if (state.use.size) p.set('cat', [...state.use].join(','));
  if (state.categories.size) p.set('tech', [...state.categories].join(','));
  if (state.openId) p.set('repo', state.openId);
  try { history.replaceState(history.state, '', `${location.pathname}?${p.toString()}`); } catch { /* sandboxed frame */ }
}

function applyStartParam() {
  const qs = new URLSearchParams(location.search);
  if (qs.get('q')) state.query = qs.get('q');
  const addKey = (k) => {
    if (taxonomy.use[k]) state.use.add(k);
    else if (taxonomy.categories[k]) state.categories.add(k);
  };
  if (qs.get('cat')) qs.get('cat').split(',').forEach(addKey);
  if (qs.get('tech')) qs.get('tech').split(',').forEach(addKey);
  const sp = startParam();
  if (!sp) return;
  if (byId.has(sp)) { state.openId = sp; return; }
  // Формати: cat-mcp, fav, q-blender
  if (sp.startsWith('cat-')) addKey(sp.slice(4));
  else if (sp === 'fav') state.onlyFav = true;
  else if (sp.startsWith('q-')) state.query = sp.slice(2).replace(/_/g, ' ');
}

// ---------- події ----------

let favHintShown = false;
function toggleFav(id) {
  const adding = !favorites.has(id);
  if (adding) favorites.add(id); else favorites.delete(id);
  haptic('light');
  saveFavorites(favorites);
  if (adding && !favHintShown) { favHintShown = true; toast(t(state.lang, 'favHint'), 3500); }
  renderFavToggle();
  renderList();
  if (state.openId) renderDetail(state.openId);
}

function bindEvents() {
  let timer;
  $('#search').addEventListener('input', (e) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const hadQuery = !!state.query.trim();
      state.query = e.target.value;
      const hasQuery = !!state.query.trim();
      if (hasQuery && !hadQuery && state.sort === 'added') state.sort = 'relevance';
      if (!hasQuery && state.sort === 'relevance') state.sort = 'added';
      renderStatic();
      refresh();
    }, 120);
  });
  $('#search').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });

  $('#sort').addEventListener('change', (e) => { state.sort = e.target.value; refresh(); });

  $('#langToggle').addEventListener('click', (e) => {
    const opt = e.target.closest('[data-lang]');
    if (!opt || opt.dataset.lang === state.lang) return;
    state.lang = opt.dataset.lang;
    saveLang(state.lang);
    haptic();
    renderAll();
    syncUrl();
  });

  $('#themeToggle').addEventListener('click', () => {
    state.theme = effectiveScheme() === 'dark' ? 'light' : 'dark';
    saveTheme(state.theme);
    haptic();
    applyTheme();
    renderThemeToggle();
    renderFiltersPanel();
  });
  onTelegramThemeChanged(() => { if (state.theme === 'auto') { applyTheme(); renderThemeToggle(); } });
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (state.theme === 'auto') { applyTheme(); renderThemeToggle(); }
  });

  // Картинка не завантажилась — ховаємо її, щоб не було порожньої рамки.
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement)) return;
    if (img.parentElement?.classList.contains('thumb')) img.parentElement.remove();
    else if (img.classList.contains('ava')) img.remove();
  }, true);

  $('#favToggle').addEventListener('click', () => {
    state.onlyFav = !state.onlyFav;
    haptic();
    renderFavToggle();
    refresh();
  });

  $('#filtersBtn').addEventListener('click', () => {
    state.filtersOpen = !state.filtersOpen;
    renderFiltersPanel();
  });

  document.addEventListener('click', (e) => {
    const favBtn = e.target.closest('[data-fav]');
    if (favBtn) { e.stopPropagation(); toggleFav(favBtn.dataset.fav); return; }

    const chipBtn = e.target.closest('.chip[data-group]');
    if (chipBtn) {
      const { group, value } = chipBtn.dataset;
      if (group === 'use' && value === '') state.use.clear();
      else if (state[group].has(value)) state[group].delete(value);
      else state[group].add(value);
      haptic();
      refresh();
      return;
    }
    const periodBtn = e.target.closest('[data-period]');
    if (periodBtn) { state.period = periodBtn.dataset.period; haptic(); refresh(); return; }

    if (e.target.closest('#themeAuto')) {
      state.theme = 'auto';
      saveTheme('auto');
      applyTheme();
      renderThemeToggle();
      renderFiltersPanel();
      return;
    }
    if (e.target.closest('#resetBtn') || e.target.closest('#resetAll')) { resetFilters(); return; }
    if (e.target.closest('#moreBtn')) { state.shown += CONFIG.pageSize; renderList(); return; }
    if (e.target.closest('#closeDetail')) { if (!isTelegram && history.state?.repo) history.back(); else closeDetail(); return; }

    const jump = e.target.closest('[data-jump-group]');
    if (jump) {
      resetFilters(false);
      state[jump.dataset.jumpGroup].add(jump.dataset.jumpKey);
      closeDetail();
      refresh();
      return;
    }
    const jumpQ = e.target.closest('[data-jump-q]');
    if (jumpQ) {
      resetFilters(false);
      state.query = jumpQ.dataset.jumpQ;
      $('#search').value = state.query;
      state.sort = 'relevance';
      closeDetail();
      renderStatic();
      refresh();
      return;
    }
    const tgLink = e.target.closest('[data-tg-link]');
    if (tgLink) { e.preventDefault(); openTelegramLink(tgLink.dataset.tgLink); return; }

    const cardEl = e.target.closest('.card[data-id]');
    if (cardEl) openDetail(cardEl.dataset.id);
  });

  document.addEventListener('change', (e) => {
    if (e.target.id === 'hideSusp') { state.hideSuspicious = e.target.checked; refresh(); }
    if (e.target.id === 'showImages') {
      state.showImages = e.target.checked;
      saveShowImages(state.showImages);
      renderList();
      if (state.openId) renderDetail(state.openId);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.openId) closeDetail();
    if (e.key === 'Enter' && e.target.matches?.('.card[data-id]')) openDetail(e.target.dataset.id);
  });

  window.addEventListener('popstate', () => {
    const repo = new URLSearchParams(location.search).get('repo');
    if (repo && byId.has(repo)) openDetail(repo, { push: false });
    else closeDetail();
  });
}

function resetFilters(render = true) {
  for (const g of GROUPS) state[g].clear();
  state.period = 'all';
  state.hideSuspicious = false;
  state.onlyFav = false;
  state.query = '';
  $('#search').value = '';
  if (state.sort === 'relevance') state.sort = 'added';
  if (render) { renderStatic(); renderFavToggle(); refresh(); }
}

// ---------- старт ----------

async function start() {
  initTelegram();
  const savedTheme = loadTheme();
  state.theme = THEMES.includes(savedTheme) ? savedTheme : 'auto';
  state.showImages = loadShowImages();
  applyTheme();
  renderThemeToggle();
  const saved = loadLang();
  state.lang = new URLSearchParams(location.search).get('lang') && LANGS.includes(new URLSearchParams(location.search).get('lang'))
    ? new URLSearchParams(location.search).get('lang')
    : (LANGS.includes(saved) ? saved : detectLang(tgLanguageCode()));
  renderStatic();
  $('#list').innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
  try {
    [favorites] = await Promise.all([loadFavorites(), loadData()]);
  } catch (err) {
    console.error(err);
    $('#list').innerHTML = `<div class="empty">${esc(t(state.lang, 'loadError'))}<br><button type="button" class="more-btn" onclick="location.reload()">${esc(t(state.lang, 'retry'))}</button></div>`;
    return;
  }
  applyStartParam();
  if (state.query) { $('#search').value = state.query; state.sort = 'relevance'; }
  bindEvents();
  renderAll();
  syncUrl();
}

start();
