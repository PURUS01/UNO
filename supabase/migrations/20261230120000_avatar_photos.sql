-- Player photos: an uploaded picture a player can use instead of a color or buddy.
-- The image lives in the public `avatars` bucket at `<user id>/<file>.jpg`; this table
-- says which file is each player's current photo, so others can show it by user id.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Each player can only add, change or remove files in their own folder.
-- (Anyone can view them: the bucket is public, so no select policy is needed.)
create policy "avatars: upload own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "avatars: update own" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "avatars: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create table public.avatar_photos (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  path text not null check (split_part(path, '/', 1) = user_id::text and length(path) < 200),
  updated_at timestamptz not null default now()
);

alter table public.avatar_photos enable row level security;

create policy "avatar_photos: read" on public.avatar_photos
  for select to authenticated using (true);

create policy "avatar_photos: insert own" on public.avatar_photos
  for insert to authenticated with check (user_id = (select auth.uid()));

create policy "avatar_photos: update own" on public.avatar_photos
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "avatar_photos: delete own" on public.avatar_photos
  for delete to authenticated using (user_id = (select auth.uid()));

