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

export function loadLang() {
  try { return localStorage.getItem(LS_LANG); } catch { return null; }
}
export function saveLang(lang) {
  try { localStorage.setItem(LS_LANG, lang); } catch { /* ignore */ }
}
