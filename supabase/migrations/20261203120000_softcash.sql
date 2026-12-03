-- SoftCash: pretend money for fun. Not real money, can't be bought or cashed out.
-- Everyone starts with 10,000,000 naira of SoftCash and it tops back up every week.
-- Server only: RLS is on and there is no policy; the API reads and writes these tables.
create table public.softcash_wallets (
  user_id uuid primary key references public.users (id) on delete cascade,
  balance bigint not null default 10000000 check (balance >= 0),
  total_sent bigint not null default 0 check (total_sent >= 0),
  total_received bigint not null default 0 check (total_received >= 0),
  last_refill_period text not null,
  updated_at timestamptz not null default now()
);
alter table public.softcash_wallets enable row level security;
grant all on public.softcash_wallets to service_role;

create table public.softcash_transfers (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.users (id) on delete cascade,
  recipient_id uuid not null references public.users (id) on delete cascade,
  amount bigint not null check (amount >= 1000),
  style text not null default 'DASH' check (style in ('DASH', 'SPRAY', 'SHOWER')),
  note text check (char_length(note) <= 80),
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);
create index softcash_sent_idx on public.softcash_transfers (sender_id, created_at desc);
create index softcash_received_idx on public.softcash_transfers (recipient_id, created_at desc);
create index softcash_time_idx on public.softcash_transfers (created_at);
alter table public.softcash_transfers enable row level security;
grant all on public.softcash_transfers to service_role;
