-- Optional: show your birthday as a day and month (never the year) on your profile. Off unless you turn it on.
alter table public.privacy_settings add column if not exists show_birthday boolean not null default false;
grant select (show_birthday), update (show_birthday) on public.privacy_settings to authenticated;
