const STRINGS = {
  uk: {
    title: 'Каталог репо для AI-агентів',
    searchPlaceholder: 'Пошук: назва, опис, тег…',
    filters: 'Фільтри',
    all: 'Усі',
    categories: 'Тема',
    type: 'Тип',
    compat: 'Працює з',
    quality: 'Оцінка',
    language: 'Мова коду',
    added: 'Додано',
    period_all: 'Будь-коли',
    period_7: 'За 7 днів',
    period_30: 'За 30 днів',
    sort: 'Сортування',
    sort_added: 'Нові в каталозі',
    sort_stars: 'Більше зірок',
    sort_growth: 'Швидше ростуть',
    sort_updated: 'Свіжі коміти',
    sort_relevance: 'Найкращий збіг',
    favorites: 'Обране',
    onlyFavorites: 'Лише обране',
    hideSuspicious: 'Сховати підозрілі',
    reset: 'Скинути',
    found: (n) => `${n} ${plural(n, ['репо', 'репо', 'репо'])}`,
    empty: 'Нічого не знайдено. Спробуй інші слова або скинь фільтри.',
    emptyFav: 'В обраному поки порожньо. Натисни ☆ на картці, щоб зберегти репо.',
    showMore: 'Показати ще',
    openGithub: 'Відкрити на GitHub',
    share: 'Поділитися',
    copyLink: 'Копіювати посилання',
    copied: 'Посилання скопійовано',
    addFav: 'В обране',
    removeFav: 'Прибрати з обраного',
    stars: 'Зірки',
    growth: 'Приріст',
    perDay: 'за день',
    perWeek: 'за тиждень',
    license: 'Ліцензія',
    lastCommit: 'Останній коміт',
    addedAt: 'У каталозі з',
    tags: 'Теги',
    whyScore: 'Чому така оцінка',
    archived: 'Архівовано автором',
    unknown: 'невідомо',
    updated: (d) => `Дані від ${d}`,
    channel: 'Наш канал',
    back: 'Назад',
    loadError: 'Не вдалося завантажити каталог. Перевір інтернет і спробуй ще раз.',
    retry: 'Спробувати ще',
    theme_dark: 'Темна тема',
    theme_light: 'Світла тема',
    theme_auto: 'Тема як у Telegram',
    themeFollowTg: 'Повернути тему як у Telegram',
    switchLang: 'Switch to English',
    favHint: 'Збережено в обране. Відкрити список: кнопка «Обране» вгорі.',
    showImages: 'Показувати картинки',
    scoreDisclaimer: 'Оцінка зроблена за сторінкою репо: коміти, релізи, issues, ліцензія, README. Це не аудит коду.',
  },
  en: {
    title: 'Repo catalog for AI agents',
    searchPlaceholder: 'Search: name, description, tag…',
    filters: 'Filters',
    all: 'All',
    categories: 'Topic',
    type: 'Type',
    compat: 'Works with',
    quality: 'Rating',
    language: 'Code language',
    added: 'Added',
    period_all: 'Any time',
    period_7: 'Last 7 days',
    period_30: 'Last 30 days',
    sort: 'Sort',
    sort_added: 'Newest in catalog',
    sort_stars: 'Most stars',
    sort_growth: 'Fastest growing',
    sort_updated: 'Recent commits',
    sort_relevance: 'Best match',
    favorites: 'Saved',
    onlyFavorites: 'Saved only',
    hideSuspicious: 'Hide suspicious',
    reset: 'Reset',
    found: (n) => `${n} ${n === 1 ? 'repo' : 'repos'}`,
    empty: 'Nothing found. Try other words or reset the filters.',
    emptyFav: 'Nothing saved yet. Tap ☆ on a card to save a repo.',
    showMore: 'Show more',
    openGithub: 'Open on GitHub',
    share: 'Share',
    copyLink: 'Copy link',
    copied: 'Link copied',
    addFav: 'Save',
    removeFav: 'Remove from saved',
    stars: 'Stars',
    growth: 'Growth',
    perDay: 'per day',
    perWeek: 'per week',
    license: 'License',
    lastCommit: 'Last commit',
    addedAt: 'In catalog since',
    tags: 'Tags',
    whyScore: 'Why this rating',
    archived: 'Archived by the author',
    unknown: 'unknown',
    updated: (d) => `Data from ${d}`,
    channel: 'Our channel',
    back: 'Back',
    loadError: "Couldn't load the catalog. Check your connection and try again.",
    retry: 'Try again',
    theme_dark: 'Dark theme',
    theme_light: 'Light theme',
    theme_auto: 'Theme from Telegram',
    themeFollowTg: 'Use the Telegram theme again',
    switchLang: 'Перейти на українську',
    favHint: 'Saved. Open your list with the Saved button at the top.',
    showImages: 'Show images',
    scoreDisclaimer: 'Rated from the repo page: commits, releases, issues, license, README. This is not a code audit.',
  },
};

function plural(n, forms) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b > 1 && b < 5) return forms[1];
  if (b === 1) return forms[0];
  return forms[2];
}

export const LANGS = ['uk', 'en'];

export function detectLang(tgLangCode) {
  const fromUrl = new URLSearchParams(location.search).get('lang');
  if (LANGS.includes(fromUrl)) return fromUrl;
  const code = (tgLangCode || navigator.language || 'en').toLowerCase();
  return code.startsWith('uk') ? 'uk' : 'en';
}

export function t(lang, key, ...args) {
  const v = (STRINGS[lang] || STRINGS.en)[key];
  return typeof v === 'function' ? v(...args) : v ?? key;
}

export function formatNumber(n, lang) {
  if (n == null) return '—';
  const loc = lang === 'uk' ? 'uk-UA' : 'en-US';
  if (Math.abs(n) >= 1000) {
    return new Intl.NumberFormat(loc, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
  }
  return new Intl.NumberFormat(loc).format(n);
}

export function formatDate(iso, lang) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat(lang === 'uk' ? 'uk-UA' : 'en-US', {
    day: 'numeric', month: 'short', year: 'numeric',
  }).format(d);
}
