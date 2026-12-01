-- Avatars, step 2 of 2: make the bucket private and limit what can be uploaded.
--
-- ORDER MATTERS: run this only AFTER the app version that signs avatar links has been
-- deployed. Before that, the old app still opens pictures through their public link,
-- and they would disappear for their owners.
--
-- Only the owner ever sees an avatar, and the app now asks for a short-lived link.
-- New uploads are limited to JPEG, PNG and WebP up to 2 MB. Files already stored are not
-- changed (an old HEIC file stays, unreadable by browsers, until its owner replaces it).

update storage.buckets
set
  public = false,
  file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'avatars';

-- Check:
select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'avatars';
