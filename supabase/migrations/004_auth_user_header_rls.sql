create or replace function public.auth_user_id()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.headers', true)::json ->> 'x-user-id', '')::uuid;
$$;

comment on function public.auth_user_id is 'Returns user id from x-user-id request header for RLS.';

drop policy if exists "properties_select_own" on public.properties;
drop policy if exists "properties_insert_own" on public.properties;
drop policy if exists "properties_update_own" on public.properties;
drop policy if exists "properties_delete_own" on public.properties;

create policy "properties_select_by_header_user" on public.properties
for select
using (user_id = public.auth_user_id());

create policy "properties_insert_by_header_user" on public.properties
for insert
with check (user_id = public.auth_user_id());

create policy "properties_update_by_header_user" on public.properties
for update
using (user_id = public.auth_user_id())
with check (user_id = public.auth_user_id());

create policy "properties_delete_by_header_user" on public.properties
for delete
using (user_id = public.auth_user_id());

drop policy if exists "user_quests_select_own" on public.user_quests;
drop policy if exists "user_quests_insert_own" on public.user_quests;
drop policy if exists "user_quests_update_own" on public.user_quests;
drop policy if exists "user_quests_delete_own" on public.user_quests;

create policy "user_quests_select_by_header_user" on public.user_quests
for select
using (
  exists (
    select 1
    from public.properties p
    where p.id = user_quests.property_id
      and p.user_id = public.auth_user_id()
  )
);

create policy "user_quests_insert_by_header_user" on public.user_quests
for insert
with check (
  exists (
    select 1
    from public.properties p
    where p.id = user_quests.property_id
      and p.user_id = public.auth_user_id()
  )
);

create policy "user_quests_update_by_header_user" on public.user_quests
for update
using (
  exists (
    select 1
    from public.properties p
    where p.id = user_quests.property_id
      and p.user_id = public.auth_user_id()
  )
)
with check (
  exists (
    select 1
    from public.properties p
    where p.id = user_quests.property_id
      and p.user_id = public.auth_user_id()
  )
);

create policy "user_quests_delete_by_header_user" on public.user_quests
for delete
using (
  exists (
    select 1
    from public.properties p
    where p.id = user_quests.property_id
      and p.user_id = public.auth_user_id()
  )
);

drop policy if exists "quest_photos_select_own" on public.quest_photos;
drop policy if exists "quest_photos_insert_own" on public.quest_photos;
drop policy if exists "quest_photos_update_own" on public.quest_photos;
drop policy if exists "quest_photos_delete_own" on public.quest_photos;

create policy "quest_photos_select_by_header_user" on public.quest_photos
for select
using (
  exists (
    select 1
    from public.user_quests uq
    join public.properties p on p.id = uq.property_id
    where uq.id = quest_photos.user_quest_id
      and p.user_id = public.auth_user_id()
  )
);

create policy "quest_photos_insert_by_header_user" on public.quest_photos
for insert
with check (
  exists (
    select 1
    from public.user_quests uq
    join public.properties p on p.id = uq.property_id
    where uq.id = quest_photos.user_quest_id
      and p.user_id = public.auth_user_id()
  )
);

create policy "quest_photos_update_by_header_user" on public.quest_photos
for update
using (
  exists (
    select 1
    from public.user_quests uq
    join public.properties p on p.id = uq.property_id
    where uq.id = quest_photos.user_quest_id
      and p.user_id = public.auth_user_id()
  )
)
with check (
  exists (
    select 1
    from public.user_quests uq
    join public.properties p on p.id = uq.property_id
    where uq.id = quest_photos.user_quest_id
      and p.user_id = public.auth_user_id()
  )
);

create policy "quest_photos_delete_by_header_user" on public.quest_photos
for delete
using (
  exists (
    select 1
    from public.user_quests uq
    join public.properties p on p.id = uq.property_id
    where uq.id = quest_photos.user_quest_id
      and p.user_id = public.auth_user_id()
  )
);

drop policy if exists "receipts_select_own" on public.receipts;
drop policy if exists "receipts_insert_own" on public.receipts;
drop policy if exists "receipts_update_own" on public.receipts;
drop policy if exists "receipts_delete_own" on public.receipts;

create policy "receipts_select_by_header_user" on public.receipts
for select
using (
  exists (
    select 1
    from public.properties p
    where p.id = receipts.property_id
      and p.user_id = public.auth_user_id()
  )
);

create policy "receipts_insert_by_header_user" on public.receipts
for insert
with check (
  exists (
    select 1
    from public.properties p
    where p.id = receipts.property_id
      and p.user_id = public.auth_user_id()
  )
);

create policy "receipts_update_by_header_user" on public.receipts
for update
using (
  exists (
    select 1
    from public.properties p
    where p.id = receipts.property_id
      and p.user_id = public.auth_user_id()
  )
)
with check (
  exists (
    select 1
    from public.properties p
    where p.id = receipts.property_id
      and p.user_id = public.auth_user_id()
  )
);

create policy "receipts_delete_by_header_user" on public.receipts
for delete
using (
  exists (
    select 1
    from public.properties p
    where p.id = receipts.property_id
      and p.user_id = public.auth_user_id()
  )
);

drop policy if exists "inspection_documents_select_own" on public.inspection_documents;
drop policy if exists "inspection_documents_insert_own" on public.inspection_documents;
drop policy if exists "inspection_documents_update_own" on public.inspection_documents;
drop policy if exists "inspection_documents_delete_own" on public.inspection_documents;

create policy "inspection_documents_select_by_header_user" on public.inspection_documents
for select
using (
  exists (
    select 1
    from public.properties p
    where p.id = inspection_documents.property_id
      and p.user_id = public.auth_user_id()
  )
);

create policy "inspection_documents_insert_by_header_user" on public.inspection_documents
for insert
with check (
  exists (
    select 1
    from public.properties p
    where p.id = inspection_documents.property_id
      and p.user_id = public.auth_user_id()
  )
);

create policy "inspection_documents_update_by_header_user" on public.inspection_documents
for update
using (
  exists (
    select 1
    from public.properties p
    where p.id = inspection_documents.property_id
      and p.user_id = public.auth_user_id()
  )
)
with check (
  exists (
    select 1
    from public.properties p
    where p.id = inspection_documents.property_id
      and p.user_id = public.auth_user_id()
  )
);

create policy "inspection_documents_delete_by_header_user" on public.inspection_documents
for delete
using (
  exists (
    select 1
    from public.properties p
    where p.id = inspection_documents.property_id
      and p.user_id = public.auth_user_id()
  )
);

drop policy if exists "user_achievements_select_own" on public.user_achievements;
drop policy if exists "user_achievements_insert_own" on public.user_achievements;
drop policy if exists "user_achievements_update_own" on public.user_achievements;
drop policy if exists "user_achievements_delete_own" on public.user_achievements;

create policy "user_achievements_select_by_header_user" on public.user_achievements
for select
using (user_id = public.auth_user_id());

create policy "user_achievements_insert_by_header_user" on public.user_achievements
for insert
with check (user_id = public.auth_user_id());

create policy "user_achievements_update_by_header_user" on public.user_achievements
for update
using (user_id = public.auth_user_id())
with check (user_id = public.auth_user_id());

create policy "user_achievements_delete_by_header_user" on public.user_achievements
for delete
using (user_id = public.auth_user_id());
