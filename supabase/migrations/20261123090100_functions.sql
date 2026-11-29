-- =============================================================================
-- SoftLifeMatch — helper and business functions
--
-- Helper predicates are SECURITY DEFINER + STABLE so RLS policies can call them
-- without recursive policy evaluation. They take explicit user ids and reveal
-- only booleans.
--
-- Business functions (record_like, send_gift, claim_weekly_gift_allowance,
-- unmatch) derive the caller from auth.uid() — never from a parameter — and
-- perform their whole operation in one transaction with row locks.
-- =============================================================================

-- ----------------------------------------------------------------------------
-- Predicates
-- ----------------------------------------------------------------------------
create or replace function public.is_active_user(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.users u
    where u.id = p_user and u.status = 'ACTIVE' and u.deleted_at is null
  )
$$;

create or replace function public.has_role(p_user uuid, p_role text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.users u
    where u.id = p_user
      and u.status = 'ACTIVE'
      and case p_role
            when 'MODERATOR' then u.role in ('MODERATOR', 'ADMIN')
            when 'ADMIN' then u.role = 'ADMIN'
            else true
          end
  )
$$;

create or replace function public.is_blocked_between(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.blocks b
    where (b.blocker_id = p_a and b.blocked_id = p_b)
       or (b.blocker_id = p_b and b.blocked_id = p_a)
  )
$$;

create or replace function public.are_connected(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.matches m
    where m.user_a = least(p_a, p_b) and m.user_b = greatest(p_a, p_b) and m.ended_at is null
  )
$$;

-- Shared context that legitimately lets two people see each other's profile:
-- an active match, both approved in the same live activity, or a chemistry
-- session in which both chose to reveal.
create or replace function public.has_relationship(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.are_connected(p_a, p_b)
    or exists (
      select 1
      from public.activity_participants x
      join public.activity_participants y on y.activity_id = x.activity_id
      join public.activities a on a.id = x.activity_id
      where x.user_id = p_a and y.user_id = p_b
        and x.left_at is null and y.left_at is null
        and a.status in ('OPEN', 'FULL', 'COMPLETED')
    )
    or exists (
      select 1 from public.chemistry_sessions s
      where s.reveal_a and s.reveal_b
        and ((s.user_a = p_a and s.user_b = p_b) or (s.user_a = p_b and s.user_b = p_a))
    )
$$;

create or replace function public.can_view_profile(p_viewer uuid, p_owner uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_viewer = p_owner
    or public.has_role(p_viewer, 'MODERATOR')
    or (
      public.is_active_user(p_owner)
      and not public.is_blocked_between(p_viewer, p_owner)
      and (
        coalesce((select ps.profile_visibility from public.privacy_settings ps where ps.user_id = p_owner), 'EVERYONE') = 'EVERYONE'
        or public.has_relationship(p_viewer, p_owner)
      )
    )
$$;

-- Section-level privacy (LOVE_DNA, VIBE_ANSWERS). The owner's setting is read
-- inside this definer function: under the caller's RLS it would be invisible.
create or replace function public.can_view_section(p_viewer uuid, p_owner uuid, p_section text) returns boolean
language sql stable security definer set search_path = public as $$
  with setting as (
    select case p_section
             when 'LOVE_DNA' then ps.love_dna_visibility
             when 'VIBE_ANSWERS' then ps.vibe_answers_visibility
             else 'NOBODY'
           end as visibility
    from public.privacy_settings ps
    where ps.user_id = p_owner
  )
  select p_viewer = p_owner
    or (
      public.can_view_profile(p_viewer, p_owner)
      and coalesce((select visibility from setting), 'NOBODY') <> 'NOBODY'
      and (
        (select visibility from setting) = 'EVERYONE'
        or public.has_relationship(p_viewer, p_owner)
      )
    )
$$;

create or replace function public.has_answered_chemistry(p_session uuid, p_question text, p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.chemistry_answers a
    join public.chemistry_sessions s on s.id = a.session_id
    where a.session_id = p_session and a.question_key = p_question and a.user_id = p_user
      and (s.user_a = p_user or s.user_b = p_user)
  )
$$;

create or replace function public.is_double_date_member(p_group uuid, p_user uuid, p_accepted_only boolean default false)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.double_date_members m
    where m.group_id = p_group and m.user_id = p_user
      and (not p_accepted_only or m.status = 'ACCEPTED')
  )
$$;

create or replace function public.is_double_date_group_active(p_group uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.double_date_groups g where g.id = p_group and g.status = 'ACTIVE')
$$;

create or replace function public.is_conversation_member(p_conversation uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = p_conversation and cm.user_id = p_user and cm.left_at is null
  )
$$;

create or replace function public.is_match_member(p_match uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.matches m
    where m.id = p_match and (m.user_a = p_user or m.user_b = p_user)
  )
$$;

-- A member may post if the conversation is open, they're active, and in a
-- one-to-one conversation the match is live and nobody has blocked anybody.
create or replace function public.can_send_message(p_conversation uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_active_user(p_user)
    and exists (
      select 1 from public.conversations c
      where c.id = p_conversation and c.closed_at is null
    )
    and public.is_conversation_member(p_conversation, p_user)
    and not exists (
      select 1 from public.conversation_members other
      join public.conversations c on c.id = other.conversation_id
      where other.conversation_id = p_conversation
        and other.user_id <> p_user
        and other.left_at is null
        and c.kind in ('MATCH', 'CHEMISTRY')
        and public.is_blocked_between(p_user, other.user_id)
    )
    and not exists (
      select 1 from public.matches m
      where m.conversation_id = p_conversation and m.ended_at is not null
    )
$$;

create or replace function public.can_view_activity(p_viewer uuid, p_activity uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.activities a
    where a.id = p_activity
      and (
        a.host_id = p_viewer
        or public.has_role(p_viewer, 'MODERATOR')
        or (
          a.status <> 'REMOVED'
          and public.is_active_user(a.host_id)
          and not public.is_blocked_between(p_viewer, a.host_id)
        )
      )
  )
$$;

create or replace function public.can_view_moment(p_viewer uuid, p_moment uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.moments m
    where m.id = p_moment
      and (
        m.author_id = p_viewer
        or public.has_role(p_viewer, 'MODERATOR')
        or (
          m.deleted_at is null
          and m.moderation_status = 'VISIBLE'
          and (m.expires_at is null or m.expires_at > now())
          and public.is_active_user(m.author_id)
          and not public.is_blocked_between(p_viewer, m.author_id)
          and (
            (m.visibility = 'PUBLIC' and public.can_view_profile(p_viewer, m.author_id))
            or (m.visibility = 'CONNECTIONS' and public.has_relationship(p_viewer, m.author_id))
          )
        )
      )
  )
$$;

-- ----------------------------------------------------------------------------
-- New-account bootstrap: default privacy + per-mode preferences.
-- ----------------------------------------------------------------------------
create or replace function public.on_user_created() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.privacy_settings (user_id) values (new.id) on conflict do nothing;
  insert into public.user_preferences (user_id, mode) values (new.id, 'DATING'), (new.id, 'FRIENDSHIP')
    on conflict do nothing;
  return new;
end
$$;
create trigger users_bootstrap after insert on public.users
  for each row execute function public.on_user_created();

-- Keep conversations.last_message_at in sync.
create or replace function public.on_message_created() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end
$$;
create trigger messages_touch_conversation after insert on public.messages
  for each row execute function public.on_message_created();

-- Community safety net: three distinct open reports hide a moment pending review.
create or replace function public.on_report_created() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_open integer;
begin
  if new.target_kind in ('MOMENT', 'COMMENT') then
    select count(distinct reporter_id) into v_open
    from public.reports
    where target_kind = new.target_kind and target_id = new.target_id and status in ('OPEN', 'IN_REVIEW');
    if v_open >= 3 then
      if new.target_kind = 'MOMENT' then
        update public.moments set moderation_status = 'HIDDEN' where id = new.target_id and moderation_status = 'VISIBLE';
      else
        update public.moment_comments set moderation_status = 'HIDDEN' where id = new.target_id and moderation_status = 'VISIBLE';
      end if;
    end if;
  end if;
  return new;
end
$$;
create trigger reports_auto_hide after insert on public.reports
  for each row execute function public.on_report_created();

-- ----------------------------------------------------------------------------
-- record_like: like a profile in a mode; creates the match when mutual.
-- ----------------------------------------------------------------------------
create or replace function public.record_like(
  p_target uuid,
  p_mode text,
  p_comment text default null,
  p_context jsonb default '{}'::jsonb
) returns table (like_id uuid, match_id uuid, created_match boolean)
language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  v_like_id uuid;
  v_match_id uuid;
  v_ended timestamptz;
  v_created boolean := false;
  v_conv uuid;
  v_a uuid;
  v_b uuid;
  v_recent integer;
  v_existed boolean;
begin
  if v_me is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if p_mode not in ('DATING', 'FRIENDSHIP') then
    raise exception 'Invalid mode' using errcode = '22023';
  end if;
  if v_me = p_target then
    raise exception 'You cannot like your own profile' using errcode = '22023';
  end if;
  if not public.is_active_user(v_me) then
    raise exception 'Your account is not active' using errcode = '42501';
  end if;
  if not public.is_active_user(p_target) or public.is_blocked_between(v_me, p_target) then
    raise exception 'This profile is not available' using errcode = 'P0002';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.user_id = v_me
      and ((p_mode = 'DATING' and p.dating_enabled) or (p_mode = 'FRIENDSHIP' and p.friendship_enabled))
  ) then
    raise exception 'Turn on % mode in your profile before sending this kind of like', lower(p_mode)
      using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.profiles p
    join public.user_preferences up on up.user_id = p.user_id and up.mode = p_mode
    where p.user_id = p_target
      and up.discoverable
      and ((p_mode = 'DATING' and p.dating_enabled) or (p_mode = 'FRIENDSHIP' and p.friendship_enabled))
  ) then
    raise exception 'This person is not open to that kind of connection' using errcode = 'P0002';
  end if;

  select count(*) into v_recent from public.likes
  where from_user = v_me and created_at > now() - interval '24 hours';
  if v_recent >= 300 then
    raise exception 'Daily like limit reached. Take a breather and come back tomorrow.' using errcode = '54000';
  end if;

  select exists (
    select 1 from public.likes where from_user = v_me and to_user = p_target and mode = p_mode
  ) into v_existed;

  insert into public.likes (from_user, to_user, mode, comment, context)
  values (v_me, p_target, p_mode, nullif(trim(p_comment), ''), coalesce(p_context, '{}'::jsonb))
  on conflict (from_user, to_user, mode)
    do update set comment = coalesce(excluded.comment, public.likes.comment)
  returning id into v_like_id;

  delete from public.passes where from_user = v_me and to_user = p_target and mode = p_mode;

  if exists (select 1 from public.likes where from_user = p_target and to_user = v_me and mode = p_mode) then
    v_a := least(v_me, p_target);
    v_b := greatest(v_me, p_target);

    select m.id, m.ended_at into v_match_id, v_ended
    from public.matches m where m.user_a = v_a and m.user_b = v_b and m.mode = p_mode
    for update;

    if v_match_id is null then
      insert into public.conversations (kind) values ('MATCH') returning id into v_conv;
      insert into public.matches (user_a, user_b, mode, conversation_id)
      values (v_a, v_b, p_mode, v_conv)
      on conflict (user_a, user_b, mode) do nothing
      returning id into v_match_id;

      if v_match_id is null then
        -- Lost a race with the other person's like: the match already exists.
        delete from public.conversations where id = v_conv;
        select m.id into v_match_id from public.matches m
        where m.user_a = v_a and m.user_b = v_b and m.mode = p_mode;
      else
        v_created := true;
      end if;
    elsif v_ended is not null then
      -- Both people independently chose each other again after an unmatch.
      insert into public.conversations (kind) values ('MATCH') returning id into v_conv;
      update public.matches
        set ended_at = null, ended_by = null, end_reason = null, conversation_id = v_conv, created_at = now()
        where id = v_match_id;
      delete from public.connection_progress where connection_progress.match_id = v_match_id;
      delete from public.connection_milestones where connection_milestones.match_id = v_match_id;
      v_created := true;
    end if;

    if v_created then
      insert into public.conversation_members (conversation_id, user_id) values (v_conv, v_a), (v_conv, v_b);
      insert into public.connection_progress (match_id) values (v_match_id);
      insert into public.connection_milestones (match_id, key, kind, achieved_at)
        values (v_match_id, 'SPARK', 'SYSTEM', now());
      insert into public.notifications (user_id, kind, title, body, link, data)
      values
        (p_target, 'NEW_MATCH',
          case when p_mode = 'DATING' then 'It''s a match' else 'New friend connection' end,
          case when p_mode = 'DATING' then 'You both liked each other. Say hi when you''re ready.'
               else 'You both want to connect as friends.' end,
          '/app/matches/' || v_match_id, jsonb_build_object('matchId', v_match_id, 'mode', p_mode)),
        (v_me, 'NEW_MATCH',
          case when p_mode = 'DATING' then 'It''s a match' else 'New friend connection' end,
          case when p_mode = 'DATING' then 'You both liked each other. Say hi when you''re ready.'
               else 'You both want to connect as friends.' end,
          '/app/matches/' || v_match_id, jsonb_build_object('matchId', v_match_id, 'mode', p_mode));
    end if;
  elsif not v_existed then
    insert into public.notifications (user_id, kind, title, body, link, data)
    values (
      p_target, 'NEW_LIKE',
      case when p_mode = 'DATING' then 'Someone likes your vibe' else 'Someone wants to be friends' end,
      'Open your likes to see who.',
      '/app/matches?tab=likes',
      jsonb_build_object('mode', p_mode)
    );
  end if;

  return query select v_like_id, v_match_id, v_created;
end
$$;

-- ----------------------------------------------------------------------------
-- unmatch: either member can end a match. Silent for the other person.
-- ----------------------------------------------------------------------------
create or replace function public.unmatch(p_match uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  v_row public.matches%rowtype;
begin
  if v_me is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  select * into v_row from public.matches where id = p_match for update;
  if not found or (v_row.user_a <> v_me and v_row.user_b <> v_me) then
    raise exception 'Match not found' using errcode = 'P0002';
  end if;
  if v_row.ended_at is not null then
    return;
  end if;
  update public.matches
    set ended_at = now(), ended_by = v_me, end_reason = left(p_reason, 200)
    where id = p_match;
  update public.conversations set closed_at = now() where id = v_row.conversation_id;
  delete from public.likes
    where mode = v_row.mode
      and ((from_user = v_row.user_a and to_user = v_row.user_b) or (from_user = v_row.user_b and to_user = v_row.user_a));
end
$$;

-- ----------------------------------------------------------------------------
-- Gifts
-- ----------------------------------------------------------------------------
-- Weekly free allowance, idempotent per ISO week. Stockpiles are capped at
-- four weeks' worth so the free economy can't be farmed.
create or replace function public.claim_weekly_gift_allowance() returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  v_period text := to_char(now() at time zone 'UTC', 'IYYY-"W"IW');
  v_total integer := 0;
begin
  if v_me is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if not public.is_active_user(v_me) then
    raise exception 'Your account is not active' using errcode = '42501';
  end if;

  insert into public.gift_allowance_claims (user_id, period, granted)
  values (v_me, v_period, 0)
  on conflict do nothing;
  if not found then
    return 0;
  end if;

  insert into public.gift_inventory (user_id, gift_id, quantity)
  select v_me, g.id, g.weekly_allowance
  from public.gifts g
  where g.active and not g.is_premium and g.weekly_allowance > 0
  on conflict (user_id, gift_id) do update
    set quantity = least(
          public.gift_inventory.quantity + excluded.quantity,
          (select g2.weekly_allowance * 4 from public.gifts g2 where g2.id = excluded.gift_id)
        ),
        updated_at = now();

  select coalesce(sum(g.weekly_allowance), 0) into v_total
  from public.gifts g where g.active and not g.is_premium and g.weekly_allowance > 0;

  update public.gift_allowance_claims set granted = v_total where user_id = v_me and period = v_period;
  return v_total;
end
$$;

-- Send one gift from the caller's inventory. Transaction-safe: the inventory
-- row is locked, the balance can never go negative (CHECK constraint), and a
-- repeated idempotency key returns the original transaction instead of
-- spending twice.
create or replace function public.send_gift(
  p_recipient uuid,
  p_gift uuid,
  p_message text,
  p_idempotency_key text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  v_gift public.gifts%rowtype;
  v_existing uuid;
  v_tx uuid;
  v_qty integer;
  v_allow text;
  v_recent integer;
  v_conv uuid;
  v_sender_name text;
begin
  if v_me is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if p_idempotency_key is null or char_length(p_idempotency_key) < 8 then
    raise exception 'A valid idempotency key is required' using errcode = '22023';
  end if;

  select id into v_existing from public.gift_transactions
  where sender_id = v_me and idempotency_key = p_idempotency_key;
  if found then
    return v_existing;
  end if;

  if v_me = p_recipient then
    raise exception 'You cannot send a gift to yourself' using errcode = '22023';
  end if;
  select * into v_gift from public.gifts where id = p_gift and active;
  if not found then
    raise exception 'Gift not found' using errcode = 'P0002';
  end if;
  if not public.is_active_user(v_me) then
    raise exception 'Your account is not active' using errcode = '42501';
  end if;
  if not public.is_active_user(p_recipient) or public.is_blocked_between(v_me, p_recipient) then
    raise exception 'You can''t send gifts to this person' using errcode = '42501';
  end if;

  select allow_gifts_from into v_allow from public.privacy_settings where user_id = p_recipient;
  if coalesce(v_allow, 'CONNECTIONS') = 'NOBODY' then
    raise exception 'This person isn''t accepting gifts right now' using errcode = '42501';
  end if;

  if v_gift.romantic then
    if not exists (
      select 1 from public.matches m
      where m.user_a = least(v_me, p_recipient) and m.user_b = greatest(v_me, p_recipient)
        and m.mode = 'DATING' and m.ended_at is null
    ) then
      raise exception 'Romantic gifts can only be sent to dating matches' using errcode = '42501';
    end if;
  elsif not public.are_connected(v_me, p_recipient) then
    raise exception 'You can send gifts to your matches and friends' using errcode = '42501';
  end if;

  select count(*) into v_recent from public.gift_transactions
  where sender_id = v_me and created_at > now() - interval '24 hours';
  if v_recent >= 50 then
    raise exception 'Daily gift limit reached' using errcode = '54000';
  end if;

  begin
    select quantity into v_qty from public.gift_inventory
    where user_id = v_me and gift_id = p_gift
    for update;

    if v_qty is null or v_qty < 1 then
      raise exception 'You don''t have this gift right now' using errcode = 'P0001', hint = 'INSUFFICIENT_BALANCE';
    end if;

    update public.gift_inventory
      set quantity = quantity - 1, updated_at = now()
      where user_id = v_me and gift_id = p_gift;

    insert into public.gift_transactions (sender_id, recipient_id, gift_id, message, idempotency_key)
    values (v_me, p_recipient, p_gift, nullif(trim(p_message), ''), p_idempotency_key)
    returning id into v_tx;
  exception
    when unique_violation then
      -- A concurrent request with the same key won; nothing was spent here.
      select id into v_tx from public.gift_transactions
      where sender_id = v_me and idempotency_key = p_idempotency_key;
      return v_tx;
  end;

  select m.conversation_id into v_conv
  from public.matches m
  where m.user_a = least(v_me, p_recipient) and m.user_b = greatest(v_me, p_recipient)
    and m.ended_at is null and (not v_gift.romantic or m.mode = 'DATING')
  order by (m.mode = 'DATING') desc
  limit 1;

  if v_conv is not null then
    insert into public.messages (conversation_id, sender_id, kind, body, gift_transaction_id, metadata)
    values (v_conv, v_me, 'GIFT', nullif(trim(p_message), ''), v_tx,
            jsonb_build_object('giftSlug', v_gift.slug, 'giftName', v_gift.name));
  end if;

  select display_name into v_sender_name from public.profiles where user_id = v_me;
  insert into public.notifications (user_id, kind, title, body, link, data)
  values (p_recipient, 'GIFT_RECEIVED',
          coalesce(v_sender_name, 'Someone') || ' sent you ' || v_gift.name,
          nullif(trim(p_message), ''),
          '/app/gifts',
          jsonb_build_object('transactionId', v_tx, 'giftSlug', v_gift.slug));

  return v_tx;
end
$$;

-- ----------------------------------------------------------------------------
-- Data retention: hard-delete accounts whose deletion grace period has passed.
-- Intended for a scheduled job (Supabase cron / pg_cron) run as service role.
-- ----------------------------------------------------------------------------
create or replace function public.purge_deleted_accounts(p_grace interval default interval '30 days') returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_count integer;
begin
  with doomed as (
    select id from public.users
    where status = 'PENDING_DELETION' and deletion_requested_at < now() - p_grace
  ), gone as (
    delete from auth.users au using doomed where au.id = doomed.id returning au.id
  )
  select count(*) into v_count from gone;
  return v_count;
end
$$;
