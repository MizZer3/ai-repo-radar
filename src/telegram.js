// Тонка обгортка над Telegram WebApp API. Поза Telegram усе працює як у звичайному браузері.
const tg = window.Telegram?.WebApp;

export const isTelegram = Boolean(tg && tg.initData);

export function initTelegram() {
  if (!isTelegram) {
    document.documentElement.classList.add('no-tg');
    return;
  }
  document.documentElement.classList.add('in-tg');
  tg.ready();
  tg.expand();
  applyTheme();
  tg.onEvent('themeChanged', applyTheme);
}

function applyTheme() {
  document.documentElement.dataset.scheme = tg.colorScheme || 'light';
  try {
    if (tg.isVersionAtLeast('6.1')) {
      tg.setHeaderColor('bg_color');
      tg.setBackgroundColor('bg_color');
    }
  } catch { /* старі клієнти */ }
}

export function tgLanguageCode() {
  return isTelegram ? tg.initDataUnsafe?.user?.language_code : undefined;
}

export function startParam() {
  const fromTg = isTelegram ? tg.initDataUnsafe?.start_param : undefined;
  const qs = new URLSearchParams(location.search);
  return fromTg || qs.get('startapp') || qs.get('tgWebAppStartParam') || qs.get('repo') || null;
}

export function openLink(url) {
  if (isTelegram) tg.openLink(url);
  else window.open(url, '_blank', 'noopener');
}

export function openTelegramLink(url) {
  if (isTelegram) tg.openTelegramLink(url);
  else window.open(url, '_blank', 'noopener');
}

export function haptic(kind = 'selection') {
  if (!isTelegram || !tg.HapticFeedback) return;
  try {
    if (kind === 'selection') tg.HapticFeedback.selectionChanged();
    else tg.HapticFeedback.impactOccurred(kind);
  } catch { /* ignore */ }
}

let backHandler = null;
export function showBack(onBack) {
  if (!isTelegram || !tg.isVersionAtLeast('6.1')) return;
  if (backHandler) tg.BackButton.offClick(backHandler);
  backHandler = onBack;
  tg.BackButton.onClick(backHandler);
  tg.BackButton.show();
}
export function hideBack() {
  if (!isTelegram || !tg.isVersionAtLeast('6.1')) return;
  if (backHandler) tg.BackButton.offClick(backHandler);
  backHandler = null;
  tg.BackButton.hide();
}

export function showAlert(text) {
  if (isTelegram && tg.isVersionAtLeast('6.2')) tg.showAlert(text);
}

// CloudStorage доступне з версії 6.9. Інакше — localStorage.
export const cloud = {
  available: isTelegram && !!tg.CloudStorage && tg.isVersionAtLeast('6.9'),
  get(keys) {
    return new Promise((resolve) => {
      tg.CloudStorage.getItems(keys, (err, values) => resolve(err ? {} : values || {}));
    });
  },
  set(key, value) {
    return new Promise((resolve) => {
      tg.CloudStorage.setItem(key, value, (err, ok) => resolve(!err && ok));
    });
  },
  remove(keys) {
    return new Promise((resolve) => {
      tg.CloudStorage.removeItems(keys, (err, ok) => resolve(!err && ok));
    });
  },
};
