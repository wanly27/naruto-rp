# SnS Project - NarutoRP — официальный портал

Многостраничный сайт SnS Project - NarutoRP для Garry's Mod. Визуальный стиль: японская editorial-эстетика — бумажный фон, графитовая типографика, красные акценты и скруглённые панели.

## Страницы
- `index.html` — главная.
- `rules.html` — правила из Supabase.
- `info.html` — информация о проекте.
- `help.html` — FAQ.
- `tickets.html` — обращения и чат.
- `account.html` — авторизация и панели персонала.

## Основные файлы
- `style.css` — все стили сайта.
- `app.js` — авторизация, правила, тикеты, чат и панели персонала.
- `config.js` — URL Supabase и публичный Publishable/anon key.
- `config.example.js` — шаблон конфигурации для локальной копии.
- `logo-sns.png` — логотип.
- `supabase/migrations/` — SQL-миграции базы данных.
- `supabase/seed_full_rules.sql` — заполнение категорий и полного списка правил.

## Локальный запуск
Откройте репозиторий через статический сервер, например VS Code Live Server. Для авторизации, правил и тикетов нужен настроенный Supabase.

## Supabase
Файлы SQL не запускаются автоматически. В SQL Editor проекта выполните миграции по порядку:
1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_ticket_chat.sql`
3. `supabase/migrations/002_ticket_chat_workspace.sql`
4. `supabase/migrations/003_ticket_privacy.sql`
5. `supabase/migrations/004_staff_roles.sql`

Если проект уже настроен, не запускайте миграции повторно без необходимости. `supabase/seed_full_rules.sql` — отдельный скрипт для загрузки категорий и правил; запускайте его отдельно после миграций.

В `config.js` указываются Project URL и только публичный Publishable/anon key. Такой ключ предназначен для браузера; безопасность данных обеспечивается RLS-политиками. Никогда не добавляйте в сайт или репозиторий `service_role` key, секреты или пароли.

## GitHub Pages
В Settings → Pages выберите Deploy from a branch, ветку `main` и папку `/ (root)`. После публикации проверьте Site URL и Redirect URLs в Supabase Authentication → URL Configuration.

## Технологии
HTML, CSS, vanilla JavaScript, Supabase Auth, PostgreSQL и Row Level Security.
