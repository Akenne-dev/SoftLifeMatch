-- =============================================================================
-- Fix: two people liking each other at the same instant produced no match.
--
-- Under READ COMMITTED, each transaction inserted its like and then looked for
-- the other's, which wasn't committed yet. A per-pair transaction lock taken
-- before the insert makes the second transaction wait, so it sees the first
-- like and creates the match.
-- Found by tests/integration/concurrency.test.ts on real PostgreSQL.
-- =============================================================================

create or replace function public.lock_like_pair() returns trigger
language plpgsql as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(
    least(new.from_user, new.to_user)::text || greatest(new.from_user, new.to_user)::text || new.mode, 0));
  return new;
end
$$;

create trigger likes_lock_pair before insert on public.likes
  for each row execute function public.lock_like_pair();
