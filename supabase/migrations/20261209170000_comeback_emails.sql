-- When we last sent someone a "we miss you" email, so nobody is nagged. A fresh visit starts a new count.
alter table public.users add column if not exists comeback_emailed_at timestamptz;
alter table public.users add column if not exists comeback_pushed_at timestamptz;
