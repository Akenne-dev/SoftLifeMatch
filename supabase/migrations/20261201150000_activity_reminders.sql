-- Which activity reminders have been sent, so each goes out once. The start time
-- is part of the key: moving an activity earns a fresh reminder. Server only: RLS
-- is on and no policy exists.
create table public.activity_reminders (
  activity_id uuid not null references public.activities (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  kind text not null check (kind in ('DAY', 'SOON')),
  starts_at timestamptz not null,
  sent_at timestamptz not null default now(),
  primary key (activity_id, user_id, kind, starts_at)
);
alter table public.activity_reminders enable row level security;
grant all on public.activity_reminders to service_role;
