-- =============================================================================
-- * Two people are connected in one way only: dating OR friends.
-- * Members can like each other's profiles.
-- =============================================================================

-- Pairs already connected both ways keep the one used most recently.
with ranked as (
  select m.id,
         row_number() over (
           partition by m.user_a, m.user_b
           order by coalesce(c.last_message_at, m.created_at) desc, (m.mode = 'DATING') desc
         ) as place
  from public.matches m
  left join public.conversations c on c.id = m.conversation_id
  where m.ended_at is null
)
update public.matches set ended_at = now(), end_reason = 'merged'
where id in (select id from ranked where place > 1);

create unique index matches_one_active_per_pair on public.matches (user_a, user_b) where ended_at is null;

-- The pair lock now covers both modes, so simultaneous likes can't create two.
create or replace function public.lock_like_pair() returns trigger
language plpgsql as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(
    least(new.from_user, new.to_user)::text || greatest(new.from_user, new.to_user)::text, 0));
  return new;
end
$$;

-- A like is a choice of one kind of connection. It replaces an earlier choice of
-- the other kind, and isn't possible once the two are connected the other way.
-- (Fires after likes_lock_pair: triggers run in name order.)
create or replace function public.enforce_one_connection() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_mode text;
begin
  select m.mode into v_mode from public.matches m
  where m.user_a = least(new.from_user, new.to_user) and m.user_b = greatest(new.from_user, new.to_user)
    and m.ended_at is null and m.mode <> new.mode;
  if v_mode is not null then
    raise exception 'You''re already connected with this person as %', case when v_mode = 'DATING' then 'a dating match' else 'friends' end
      using errcode = '42501';
  end if;
  delete from public.likes where from_user = new.from_user and to_user = new.to_user and mode <> new.mode;
  return new;
end
$$;
create trigger likes_one_connection before insert on public.likes
  for each row execute function public.enforce_one_connection();

-- Once connected, any unanswered request of the other kind is cleared.
create or replace function public.clear_other_requests() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.ended_at is null then
    delete from public.likes
    where mode <> new.mode
      and ((from_user = new.user_a and to_user = new.user_b) or (from_user = new.user_b and to_user = new.user_a));
  end if;
  return new;
end
$$;
create trigger matches_clear_other_requests after insert or update of ended_at on public.matches
  for each row execute function public.clear_other_requests();

-- -----------------------------------------------------------------------------
-- Profile likes
-- -----------------------------------------------------------------------------
create table public.profile_likes (
  liker_id uuid not null references public.users (id) on delete cascade,
  profile_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (liker_id, profile_id),
  check (liker_id <> profile_id)
);
create index profile_likes_profile_idx on public.profile_likes (profile_id);
alter table public.profile_likes enable row level security;
grant select, insert, delete on public.profile_likes to authenticated;
grant all on public.profile_likes to service_role;
create policy profile_likes_read on public.profile_likes for select to authenticated using (liker_id = auth.uid());
create policy profile_likes_add on public.profile_likes for insert to authenticated
  with check (liker_id = auth.uid() and public.can_view_profile(auth.uid(), profile_id));
create policy profile_likes_remove on public.profile_likes for delete to authenticated using (liker_id = auth.uid());
