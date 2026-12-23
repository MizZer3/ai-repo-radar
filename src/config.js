// Налаштування, які треба заповнити після створення бота й каналів.
// Settings to fill in once the bot and channels exist.
export const CONFIG = {
  // Ім'я бота без @, напр. 'repo_catalog_bot'
  botUsername: 'ai_repo_radar_bot',
  // Short name застосунку з @BotFather (/newapp), напр. 'catalog'
  appShortName: 'catalog',
  // Канали без @ для кожної мови
  channels: {
    uk: 'ai_repo_radar_ua',
    en: 'ai_repo_radar',
  },
  // Скільки карток показувати за раз
  pageSize: 30,
};

// Посилання, що відкриває Mini App у Telegram (з параметром або без).
export function miniAppLink(startParam) {
  const base = `https://t.me/${CONFIG.botUsername}/${CONFIG.appShortName}`;
  return startParam ? `${base}?startapp=${encodeURIComponent(startParam)}` : base;
}
