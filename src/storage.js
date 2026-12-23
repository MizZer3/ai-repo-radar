import { cloud } from './telegram.js';

// Обране зберігаємо в Telegram CloudStorage (синхронізується між пристроями),
// а поза Telegram — у localStorage. Значення CloudStorage обмежене 4096 символами,
// тому довгий список ділимо на кілька ключів.
const FAV_KEYS = Array.from({ length: 10 }, (_, i) => `fav_${i}`);
const CHUNK = 4000;
const LS_FAV = 'repo-catalog:favorites';
const LS_LANG = 'repo-catalog:lang';

export async function loadFavorites() {
  let ids = [];
  try {
    if (cloud.available) {
      const values = await cloud.get(FAV_KEYS);
      ids = FAV_KEYS.map((k) => values[k] || '').join('').split(',').filter(Boolean);
    } else {
      ids = JSON.parse(localStorage.getItem(LS_FAV) || '[]');
    }
  } catch { ids = []; }
  return new Set(ids);
}

export async function saveFavorites(set) {
  const joined = [...set].join(',');
  try {
    if (cloud.available) {
      const chunks = [];
      for (let i = 0; i < joined.length; i += CHUNK) chunks.push(joined.slice(i, i + CHUNK));
      await Promise.all(FAV_KEYS.map((k, i) => (chunks[i] ? cloud.set(k, chunks[i]) : cloud.set(k, ''))));
    } else {
      localStorage.setItem(LS_FAV, JSON.stringify([...set]));
    }
  } catch { /* storage full or blocked */ }
}

const LS_THEME = 'repo-catalog:theme';
const LS_IMAGES = 'repo-catalog:images';

export function loadTheme() {
  try { return localStorage.getItem(LS_THEME); } catch { return null; }
}
export function saveTheme(v) {
  try { localStorage.setItem(LS_THEME, v); } catch { /* ignore */ }
}
export function loadShowImages() {
  try { return localStorage.getItem(LS_IMAGES) !== '0'; } catch { return true; }
}
export function saveShowImages(v) {
  try { localStorage.setItem(LS_IMAGES, v ? '1' : '0'); } catch { /* ignore */ }
}

export function loadLang() {
  try { return localStorage.getItem(LS_LANG); } catch { return null; }
}
export function saveLang(lang) {
  try { localStorage.setItem(LS_LANG, lang); } catch { /* ignore */ }
}
