alter table public.properties enable row level security;
alter table public.quest_templates enable row level security;
alter table public.quest_template_materials enable row level security;
alter table public.quest_template_steps enable row level security;
alter table public.user_quests enable row level security;
alter table public.quest_photos enable row level security;
alter table public.receipts enable row level security;
alter table public.inspection_documents enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;

create policy "properties_select_own" on public.properties
for select
using (user_id = auth.uid());

create policy "properties_insert_own" on public.properties
for insert
with check (user_id = auth.uid());

create policy "properties_update_own" on public.properties
for update
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "properties_delete_own" on public.properties
for delete
using (user_id = auth.uid());

create policy "quest_templates_select_all" on public.quest_templates
for select
using (true);

create policy "quest_template_materials_select_all" on public.quest_template_materials
for select
using (true);

create policy "quest_template_steps_select_all" on public.quest_template_steps
for select
using (true);

create policy "user_quests_select_own" on public.user_quests
for select
using (
  exists (
    select 1
    from public.properties p
    where p.id = user_quests.property_id
      and p.user_id = auth.uid()
  )
);

create policy "user_quests_insert_own" on public.user_quests
for insert
with check (
  exists (
    select 1
    from public.properties p
    where p.id = user_quests.property_id
      and p.user_id = auth.uid()
  )
);

create policy "user_quests_update_own" on public.user_quests
for update
using (
  exists (
    select 1
    from public.properties p
    where p.id = user_quests.property_id
      and p.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.properties p
    where p.id = user_quests.property_id
      and p.user_id = auth.uid()
  )
);

create policy "user_quests_delete_own" on public.user_quests
for delete
using (
  exists (
    select 1
    from public.properties p
    where p.id = user_quests.property_id
      and p.user_id = auth.uid()
  )
);

create policy "quest_photos_select_own" on public.quest_photos
for select
using (
  exists (
    select 1
    from public.user_quests uq
    join public.properties p on p.id = uq.property_id
    where uq.id = quest_photos.user_quest_id
      and p.user_id = auth.uid()
  )
);

create policy "quest_photos_insert_own" on public.quest_photos
for insert
with check (
  exists (
    select 1
    from public.user_quests uq
    join public.properties p on p.id = uq.property_id
    where uq.id = quest_photos.user_quest_id
      and p.user_id = auth.uid()
  )
);

create policy "quest_photos_update_own" on public.quest_photos
for update
using (
  exists (
    select 1
    from public.user_quests uq
    join public.properties p on p.id = uq.property_id
    where uq.id = quest_photos.user_quest_id
      and p.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.user_quests uq
    join public.properties p on p.id = uq.property_id
    where uq.id = quest_photos.user_quest_id
      and p.user_id = auth.uid()
  )
);

create policy "quest_photos_delete_own" on public.quest_photos
for delete
using (
  exists (
    select 1
    from public.user_quests uq
    join public.properties p on p.id = uq.property_id
    where uq.id = quest_photos.user_quest_id
      and p.user_id = auth.uid()
  )
);

create policy "receipts_select_own" on public.receipts
for select
using (
  exists (
    select 1
    from public.properties p
    where p.id = receipts.property_id
      and p.user_id = auth.uid()
  )
);

create policy "receipts_insert_own" on public.receipts
for insert
with check (
  exists (
    select 1
    from public.properties p
    where p.id = receipts.property_id
      and p.user_id = auth.uid()
  )
);

create policy "receipts_update_own" on public.receipts
for update
using (
  exists (
    select 1
    from public.properties p
    where p.id = receipts.property_id
      and p.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.properties p
    where p.id = receipts.property_id
      and p.user_id = auth.uid()
  )
);

create policy "receipts_delete_own" on public.receipts
for delete
using (
  exists (
    select 1
    from public.properties p
    where p.id = receipts.property_id
      and p.user_id = auth.uid()
  )
);

create policy "inspection_documents_select_own" on public.inspection_documents
for select
using (
  exists (
    select 1
    from public.properties p
    where p.id = inspection_documents.property_id
      and p.user_id = auth.uid()
  )
);

create policy "inspection_documents_insert_own" on public.inspection_documents
for insert
with check (
  exists (
    select 1
    from public.properties p
    where p.id = inspection_documents.property_id
      and p.user_id = auth.uid()
  )
);

create policy "inspection_documents_update_own" on public.inspection_documents
for update
using (
  exists (
    select 1
    from public.properties p
    where p.id = inspection_documents.property_id
      and p.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.properties p
    where p.id = inspection_documents.property_id
      and p.user_id = auth.uid()
  )
);

create policy "inspection_documents_delete_own" on public.inspection_documents
for delete
using (
  exists (
    select 1
    from public.properties p
    where p.id = inspection_documents.property_id
      and p.user_id = auth.uid()
  )
);

create policy "achievements_select_all" on public.achievements
for select
using (true);

create policy "user_achievements_select_own" on public.user_achievements
for select
using (user_id = auth.uid());

create policy "user_achievements_insert_own" on public.user_achievements
for insert
with check (user_id = auth.uid());

create policy "user_achievements_update_own" on public.user_achievements
for update
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "user_achievements_delete_own" on public.user_achievements
for delete
using (user_id = auth.uid());
