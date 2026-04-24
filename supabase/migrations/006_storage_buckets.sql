-- Ensure storage buckets exist for app media uploads.
-- Idempotent: safe to run multiple times.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'inspection-reports',
    'inspection-reports',
    false,
    52428800,
    array['application/pdf']::text[]
  ),
  (
    'receipts',
    'receipts',
    false,
    20971520,
    array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']::text[]
  ),
  (
    'quest-photos',
    'quest-photos',
    false,
    20971520,
    array['image/jpeg', 'image/png', 'image/webp']::text[]
  )
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage policies for current no-auth-header architecture.
-- These allow app clients using anon key to read/write only specific buckets.

drop policy if exists "inspection_reports_select_anon" on storage.objects;
drop policy if exists "inspection_reports_insert_anon" on storage.objects;
drop policy if exists "inspection_reports_update_anon" on storage.objects;
drop policy if exists "inspection_reports_delete_anon" on storage.objects;

drop policy if exists "receipts_select_anon" on storage.objects;
drop policy if exists "receipts_insert_anon" on storage.objects;
drop policy if exists "receipts_update_anon" on storage.objects;
drop policy if exists "receipts_delete_anon" on storage.objects;

drop policy if exists "quest_photos_select_anon" on storage.objects;
drop policy if exists "quest_photos_insert_anon" on storage.objects;
drop policy if exists "quest_photos_update_anon" on storage.objects;
drop policy if exists "quest_photos_delete_anon" on storage.objects;

create policy "inspection_reports_select_anon" on storage.objects
for select
using (bucket_id = 'inspection-reports');

create policy "inspection_reports_insert_anon" on storage.objects
for insert
with check (bucket_id = 'inspection-reports');

create policy "inspection_reports_update_anon" on storage.objects
for update
using (bucket_id = 'inspection-reports')
with check (bucket_id = 'inspection-reports');

create policy "inspection_reports_delete_anon" on storage.objects
for delete
using (bucket_id = 'inspection-reports');

create policy "receipts_select_anon" on storage.objects
for select
using (bucket_id = 'receipts');

create policy "receipts_insert_anon" on storage.objects
for insert
with check (bucket_id = 'receipts');

create policy "receipts_update_anon" on storage.objects
for update
using (bucket_id = 'receipts')
with check (bucket_id = 'receipts');

create policy "receipts_delete_anon" on storage.objects
for delete
using (bucket_id = 'receipts');

create policy "quest_photos_select_anon" on storage.objects
for select
using (bucket_id = 'quest-photos');

create policy "quest_photos_insert_anon" on storage.objects
for insert
with check (bucket_id = 'quest-photos');

create policy "quest_photos_update_anon" on storage.objects
for update
using (bucket_id = 'quest-photos')
with check (bucket_id = 'quest-photos');

create policy "quest_photos_delete_anon" on storage.objects
for delete
using (bucket_id = 'quest-photos');
