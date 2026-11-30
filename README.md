# Naruto RP — Manga Edition

Сайт Garry's Mod Naruto RP в тёмной манга-эстетике с красными акцентами.

## Стек
- Static frontend (GitHub Pages compatible)
- Supabase Auth + PostgreSQL + Row Level Security
- Supabase SQL migration: `supabase/migrations/001_initial_schema.sql`

## Настройка
1. Создайте проект в Supabase.
2. Выполните SQL из `supabase/migrations/001_initial_schema.sql` в SQL Editor.
3. Скопируйте `config.example.js` в `config.js` и укажите Project URL и anon/publishable key.
4. В Supabase Auth включите Email provider и настройте Site URL / Redirect URLs.
5. Первый владелец назначается вручную в SQL Editor после регистрации — см. раздел Owner bootstrap ниже.

## Важно
- В браузере разрешено использовать только Supabase publishable/anon key.
- Никогда не помещайте service_role key в frontend или GitHub Pages.
- Роли и разрешения читаются из БД и защищены RLS; пользователь не может повысить себе роль.
- Для выдачи привилегий используйте только SQL Editor / защищённую серверную функцию, не клиентский JS.

## Назначение первого владельца
После регистрации владельца найдите его UUID в Authentication → Users и выполните:
```sql
insert into public.user_roles (user_id, role)
values ('ВАШ-AUTH-USER-UUID', 'owner');
```
