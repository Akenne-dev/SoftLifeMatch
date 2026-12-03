-- Everyone now starts with 15,000,000 pretend naira. Reset all wallets, history and totals
-- so the leaderboard starts fresh for everybody.
alter table public.softcash_wallets alter column balance set default 15000000;
update public.softcash_wallets set balance = 15000000, total_sent = 0, total_received = 0, updated_at = now();
delete from public.softcash_transfers;

-- "Abeg" requests: ask someone for pretend money. They can dash it or ignore it.
create table public.softcash_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.users (id) on delete cascade,
  target_id uuid not null references public.users (id) on delete cascade,
  amount bigint not null check (amount >= 1000),
  note text check (char_length(note) <= 80),
  status text not null default 'PENDING' check (status in ('PENDING', 'ACCEPTED', 'DECLINED')),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  check (requester_id <> target_id)
);
create unique index softcash_one_pending_idx on public.softcash_requests (requester_id, target_id) where status = 'PENDING';
create index softcash_requests_target_idx on public.softcash_requests (target_id, status, created_at desc);
alter table public.softcash_requests enable row level security;
grant all on public.softcash_requests to service_role;
