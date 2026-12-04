-- SoftCash now starts at 25,000,000. Everyone's wallet is reset to that, the history and totals start
-- fresh, and each member sees the welcome message once ("25,000,000 has been credited").
alter table public.softcash_wallets add column welcome_seen boolean not null default false;
alter table public.softcash_wallets alter column balance set default 25000000;
update public.softcash_wallets set balance = 25000000, total_sent = 0, total_received = 0, welcome_seen = false, updated_at = now();
delete from public.softcash_transfers;
