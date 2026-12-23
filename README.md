# Каталог репо для AI-агентів — Telegram Mini App

Застосунок для Telegram, де всі репо з твоїх каналів зібрані в одному місці з пошуком і фільтрами.
Працює як статичний сайт на GitHub Pages, без сервера і без бази даних: усі дані лежать у `public/data/repos.json`.

**Що вміє**

- Пошук прямо на телефоні за назвою, описом і тегами, з підказками й поблажливістю до помилок («decompilr» знайде Zword). Шукає обома мовами одразу.
- Фільтри-чипи: тема (MCP, Skills, 3D, Геймдев, Відео…), тип (MCP-сервер, скіл, плагін, фреймворк…), з чим працює (Claude Code, Cursor, Codex, Gemini CLI, Copilot), оцінка якості, мова коду, коли додано. Біля кожного чипа число, скільки репо залишиться.
- Сортування: нові в каталозі, більше зірок, швидше ростуть, свіжі коміти, найкращий збіг.
- Картка репо: опис, чому така оцінка, зірки й приріст, ліцензія, останній коміт, кнопки «Відкрити на GitHub» і «Поділитися».
- Обране (☆): зберігається в хмарі Telegram і синхронізується між твоїми пристроями. Поза Telegram — у браузері.
- Дві мови інтерфейсу. Мова береться з Telegram користувача, перемикач UA/EN угорі.
- Тема Telegram (світла/темна) підхоплюється сама, системна кнопка «Назад» закриває картку.
- Глибокі посилання: кнопка під постом відкриває одразу картку потрібного репо.
- Щодня GitHub Action оновлює зірки, мову, ліцензію й дату останнього коміту і перевикладає сайт.

Відкривається і в звичайному браузері, тож посилання на каталог можна давати й поза Telegram.

---

## Що зробити тобі (≈30–40 хвилин)

### 1. Створити репозиторій на GitHub

1. На github.com натисни **New repository**. Назва, наприклад, `repo-catalog`. Видимість **Public** (на безкоштовному плані Pages працює лише з публічними репо).
2. Залий туди вміст цієї папки разом із прихованою папкою `.github`. Найпростіше з терміналу:
   ```bash
   cd telegram-catalog
   git init -b main
   git add .
   git commit -m "Initial catalog"
   git remote add origin https://github.com/<твій-логін>/repo-catalog.git
   git push -u origin main
   ```
   Через вебінтерфейс теж можна (Add file → Upload files), але перевір, що папка `.github/workflows` теж завантажилась: macOS і Windows ховають папки з крапкою.

### 2. Увімкнути GitHub Pages

1. У репозиторії: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. **Actions** → `Deploy catalog to GitHub Pages` → **Run workflow**. За 1–2 хвилини сайт буде на `https://<твій-логін>.github.io/repo-catalog/`.
3. Відкрий цю адресу в браузері й перевір, що каталог працює. Цей запуск заодно оновить зірки з GitHub і заповнить мови та дати комітів.

Якщо крок «Commit changes» падає з помилкою доступу: **Settings → Actions → General → Workflow permissions → Read and write permissions**.

### 3. Створити бота й Mini App у @BotFather

1. `/newbot` → назва (напр. «AI Repo Radar») → username, що закінчується на `bot` (напр. `ai_repo_radar_bot`). Збережи токен у надійному місці й нікому не показуй.
2. `/newapp` → вибери цього бота → назва, короткий опис, картинка 640×360 (можна взяти кадр з обкладинки відео) → GIF пропусти командою `/empty` → **URL** = адреса з кроку 2 → **short name**, напр. `catalog`.
3. BotFather дасть посилання виду `https://t.me/ai_repo_radar_bot/catalog` — це вхід у застосунок.
4. Щоб у чаті з ботом теж була кнопка: **/mybots → бот → Bot Settings → Menu Button** → URL з кроку 2, текст «Каталог» / «Catalog».

### 4. Вписати бота й канали в застосунок

Відкрий `src/config.js` і заміни заглушки:

```js
botUsername: 'ai_repo_radar_bot',   // без @
appShortName: 'catalog',           // short name з /newapp
channels: { uk: 'ai_repo_radar_ua', en: 'ai_repo_radar' },  // без @
```

Закоміть зміну. Сайт перевикладеться сам, і кнопка «Поділитися» почне давати посилання на Mini App, а в підвалі з'явиться посилання на канал потрібною мовою.

### 5. Два канали і кнопки під постами

1. Створи два публічні канали: український і англійський.
2. Додай бота **адміністратором** у кожен канал з правом «Публікувати повідомлення».
3. Кнопку під постом можна додати лише постом від бота. Для цього є скрипт (потрібен Node.js 20+):
   ```bash
   npm install
   # пост про репо з кнопками «Відкрити в каталозі» і «GitHub»
   BOT_TOKEN=<токен> node scripts/post-to-channel.mjs --repo sai2fast__zword --lang uk --channel @ai_repo_radar_ua
   BOT_TOKEN=<токен> node scripts/post-to-channel.mjs --repo sai2fast__zword --lang en --channel @ai_repo_radar
   # пост з кнопкою на весь каталог — його закріпи
   BOT_TOKEN=<токен> node scripts/post-to-channel.mjs --catalog --lang uk --channel @ai_repo_radar_ua
   ```
   Додай `--dry`, щоб спершу подивитись текст без відправки. На Windows замість `BOT_TOKEN=... node …` пиши `set BOT_TOKEN=...` окремим рядком (cmd) або `$env:BOT_TOKEN="..."` (PowerShell).
4. Закріпи пост «Каталог» у кожному каналі.
5. Якщо постиш вручну з телефона, кнопки не буде, тож просто встав у текст посилання на картку: `https://t.me/<бот>/<short_name>?startapp=<id репо>`.

Чому кнопка-посилання, а не кнопка Web App: у каналах Telegram дозволяє лише URL-кнопки. Посилання `t.me/<бот>/<app>?startapp=…` все одно відкриває Mini App одразу на потрібній картці.

### 6. Підключити GitHub до Claude

Коли підключиш GitHub у Claude Duet і даси доступ до цього репозиторію, я зможу сам дописувати нові репо з щоденних добірок у `repos.json` і пушити їх. Сайт оновиться автоматично.

### 7. Відео

У фіналі шортсів зараз макет застосунку. Коли каталог запрацює, запиши 5–7 секунд екрана телефона (пошук → тап на чип MCP → відкриття картки), і я поставлю цей запис замість макета.

---

## Як влаштовані дані

`public/data/repos.json`:

```jsonc
{
  "updated_at": "2026-12-15",
  "repos": [
    {
      "id": "sai2fast__zword",            // owner__name; лише A-Z a-z 0-9 _ - (так вимагає startapp)
      "full_name": "sai2fast/zword",
      "url": "https://github.com/sai2fast/zword",
      "description": { "uk": "…", "en": "…" },
      "categories": ["reverse-engineering", "security", "mcp"],   // ключі з taxonomy.json
      "type": "tool",                       // mcp-server | skill | plugin | framework | app | engine | tool
      "compat": ["claude-code", "cursor", "any-mcp"],
      "language": "Rust",
      "license": "Apache-2.0",
      "stars": 3000,
      "stars_gain_day": null,               // приріст за день; Action рахує сам
      "stars_history": [{ "date": "2026-12-15", "stars": 3000 }],
      "quality": {
        "level": "raw",                     // ready | raw | demo | suspicious
        "note": { "uk": "…", "en": "…" }    // чому така оцінка
      },
      "tags": ["decompiler", "firmware"],
      "added_at": "2026-12-15",
      "pushed_at": null,                    // останній коміт; Action заповнить
      "archived": false
    }
  ]
}
```

`public/data/taxonomy.json` — назви тем, типів, сумісності й оцінок обома мовами. Нова тема (наприклад, «Audio») додається туди одним рядком, і вона одразу з'явиться чипом у застосунку.

Перед кожною збіркою `scripts/validate-data.mjs` перевіряє файл. Якщо щось не так (немає опису англійською, невідома тема, дубль), деплой зупиниться і в логах Actions буде написано, що виправити.

Швидко додати заготовку репо: `node scripts/add-repo.mjs owner/name mcp,skills skill`, потім дописати опис і оцінку.

### Про оцінку якості

Оцінка ставиться за сторінкою репо: кількість комітів, релізи, issues, ліцензія, README, ознаки накрутки зірок. Це не аудит коду, і в картці про це сказано.

---

## Розробка

```bash
npm install
npm run dev        # локально на http://localhost:5173
npm run build      # перевірка даних + збірка в dist/
npm run update-stars   # оновити зірки (без токена GitHub дає ~60 запитів на годину)
```

Стек: Vite, чистий JavaScript, MiniSearch для пошуку. Збірка важить близько 15 КБ у gzip, тож на телефоні відкривається миттєво. Для тисяч репо пошук теж працює в браузері; список показується порціями по 30.

Щоденне оновлення використовує вбудований `GITHUB_TOKEN` (1 000 запитів на годину), тож упирається в ліміт лише після ~1 000 репо. Жодних секретів у фронтенді немає.
