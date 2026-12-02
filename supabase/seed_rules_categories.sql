-- SHINOBI RP: базовые категории для раздела правил
-- Выполнить один раз в Supabase SQL Editor.
INSERT INTO public.rules_categories (title, sort_order)
SELECT v.title, v.sort_order
FROM (VALUES
  ('Термины и наказания', 0),
  ('1. Общие положения', 10),
  ('Игровые зоны', 20),
  ('2. Взаимодействие игрока и персонажа', 30),
  ('3. Правила боевых действий', 40),
  ('4. Правила профессий и фракций', 50),
  ('5. Коммуникация и донаты', 60)
) AS v(title, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.rules_categories c WHERE lower(c.title) = lower(v.title)
);
