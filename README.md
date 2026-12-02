# SHINOBI RP — портал проекта

Многостраничный сайт Naruto Roleplay для Garry's Mod. Интерфейс полностью переработан в тёмной эстетике Modern Anime: атмосферные изображения, сдержанная типографика, минималистичная навигация и адаптивная вёрстка.

## Разделы
- Главная — презентация проекта и навигация.
- Правила — регламент с возможностью подгрузки категорий и пунктов из Supabase.
- О проекте — информация о мире, ролевой системе и прогрессе.
- Помощь — FAQ.
- Тикеты — создание обращения и просмотр своих обращений.
- Аккаунт — регистрация и вход по email/паролю.

## Запуск локально
Откройте репозиторий через любой статический сервер (например, VS Code Live Server). Для корректной работы авторизации и тикетов требуется Supabase.

## Подключение Supabase
1. Создайте проект в Supabase.
2. Откройте SQL Editor и выполните `supabase/migrations/001_initial_schema.sql`.
3. Скопируйте `config.example.js` в новый файл `config.js`.
4. В `config.js` укажите Project URL и Publishable key (или legacy anon key) из Supabase → Project Settings → API:
   ```js
   window.NARUTO_RP_CONFIG = {
     supabaseUrl: "https://YOUR-PROJECT.supabase.co",
     supabaseAnonKey: "YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY"
   };
   ```
5. Включите Email provider в Authentication → Providers. При необходимости настройте URL сайта и Redirect URLs в Authentication → URL Configuration.
6. Добавьте `config.js` в корень проекта рядом с HTML-файлами. Он исключён из Git через `.gitignore`.

**Важно:** в браузерный конфиг можно помещать только Publishable/anon key. Никогда не добавляйте `service_role` key. Роли выдаются только через защищённую серверную функцию владельца; не добавляйте клиентскую возможность самостоятельно назначать себе права.

## Публикация на GitHub Pages
В Settings → Pages выберите Deploy from a branch, ветку `main` и папку `/ (root)`. После публикации укажите URL сайта в Supabase Authentication → URL Configuration.

## Перед открытием сервера
Замените стартовые тексты и заполнители фактическими данными: названием проекта, IP:PORT, картой, Workshop-коллекцией, расписанием, правилами и контактами. Тексты на страницах — стартовый контент, а не утверждённый регламент сервера.

## Технологии
HTML, CSS, vanilla JavaScript, Supabase Auth и PostgreSQL с Row Level Security.
