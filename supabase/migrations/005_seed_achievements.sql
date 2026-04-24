insert into public.achievements (id, slug, name, description, icon, check_fn)
values
  ('a3f6d2dc-8a67-4f8e-9f8d-741f2e9c9141', 'first-step', 'First Step', 'Complete your first quest.', '✨', 'static:first-step'),
  ('f018a7d8-907a-4ff7-b8fe-4d4d970f8b6b', 'handy', 'Handy', 'Complete 10 quests.', '🛠️', 'static:handy'),
  ('7f5831f9-c34d-4bcf-b75c-01d4f29bcbbe', 'veteran', 'Veteran', 'Complete 50 quests.', '🏅', 'static:veteran'),
  ('2a4adbb7-1f61-4ed6-b280-1dfa3fdb5d36', 'saver', 'Saver', 'Save $500 total.', '💵', 'static:saver'),
  ('6d743fce-6fb1-4db5-9d36-51e1247f7287', 'big-saver', 'Big Saver', 'Save $2000 total.', '💰', 'static:big-saver'),
  ('511966f6-a344-4e06-b212-319b4ce63ea7', 'investigator', 'Investigator', 'Complete 5 investigations.', '🕵️', 'static:investigator'),
  ('5f0b89d5-df6a-46aa-b12f-cfb10413fef3', 'season-ready', 'Season Ready', 'Complete all pool OR all yard quests.', '🌤️', 'static:season-ready'),
  ('b455fdf7-7eb3-49f7-91f5-fa46cfbf97ef', 'on-schedule', 'On Schedule', 'Complete 10 recurring tasks on time.', '📅', 'static:on-schedule'),
  ('a2d2b7bf-c3ef-4692-8507-89813de530e2', 'documented', 'Documented', 'Upload 20 photos.', '📸', 'static:documented'),
  ('f7482a7d-e973-4785-92a2-d4d4e960ef8e', 'flip-survivor', 'Flip Survivor', 'Complete 15 tasks within first 6 months.', '🏠', 'static:flip-survivor')
on conflict (id) do update
set
  slug = excluded.slug,
  name = excluded.name,
  description = excluded.description,
  icon = excluded.icon,
  check_fn = excluded.check_fn;
