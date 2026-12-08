-- A cover picture above the profile, set by the owner like the profile picture.
alter table public.profiles add column if not exists cover_path text;
