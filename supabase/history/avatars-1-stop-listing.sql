-- Avatars, step 1 of 2: nobody can list or read the files through the database any more.
-- Safe to run before the new app is deployed. Run the whole file in the Supabase SQL Editor.
--
-- The bucket is still public, so an image can be opened by whoever knows its exact link;
-- step 2 (avatars-2-make-private.sql) closes that. This step removes the two
-- "anyone can read" policies, which are what allowed the file list to be fetched, and
-- keeps a person's own folder readable for them (needed to replace their own picture).

begin;

drop policy if exists "Avatar public read" on storage.objects;
drop policy if exists "Public can read avatars" on storage.objects;

drop policy if exists "Users can read own avatar" on storage.objects;
create policy "Users can read own avatar"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Users can delete own avatar" on storage.objects;
create policy "Users can delete own avatar"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

commit;

-- Check (should list no row that reads avatars for everyone):
select policyname, cmd, roles
from pg_policies
where schemaname = 'storage' and tablename = 'objects' and cmd = 'SELECT';
