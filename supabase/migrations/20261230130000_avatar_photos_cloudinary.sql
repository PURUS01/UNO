-- Player photos moved to Cloudinary: uploads are signed, saved and looked up by the
-- `avatar` Edge Function (which holds the Cloudinary secret and uses the service key).
-- So the app no longer touches Supabase Storage or the avatar_photos table directly.

drop policy if exists "avatars: upload own" on storage.objects;
drop policy if exists "avatars: update own" on storage.objects;
drop policy if exists "avatars: delete own" on storage.objects;

revoke all on public.avatar_photos from anon, authenticated;
-- The function's server key (service_role) is the only one that reads and writes it.
grant select, insert, update, delete on public.avatar_photos to service_role;

-- The empty `avatars` bucket can be deleted in the dashboard (Storage > avatars > Delete).
