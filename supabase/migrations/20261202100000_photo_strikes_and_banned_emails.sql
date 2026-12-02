-- Photo strikes: a moderator who removes a photo for breaking the rules can give
-- the member a strike. Three strikes ban the account. Server only: RLS is on and
-- no policy exists, members read their own strikes through the API.
create table public.photo_strikes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  moderator_id uuid references public.users (id) on delete set null,
  category text not null,
  note text,
  created_at timestamptz not null default now()
);
create index photo_strikes_user_idx on public.photo_strikes (user_id, created_at);
alter table public.photo_strikes enable row level security;
grant all on public.photo_strikes to service_role;

-- Emails of banned accounts. It stays after the account is deleted, so a banned
-- person cannot come back with the same address. Lower case, server only.
create table public.banned_emails (
  email text primary key check (email = lower(email)),
  reason text,
  banned_at timestamptz not null default now()
);
alter table public.banned_emails enable row level security;
grant all on public.banned_emails to service_role;

insert into public.banned_emails (email, reason)
select lower(email), status_reason from public.users where status = 'BANNED'
on conflict do nothing;

-- Replying to a specific chat message. If the original is ever removed, the reply stays.
alter table public.messages add column reply_to uuid references public.messages (id) on delete set null;
grant insert (reply_to) on public.messages to authenticated;
