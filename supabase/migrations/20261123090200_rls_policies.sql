-- =============================================================================
-- SoftLifeMatch — privileges and Row Level Security
--
-- Defence in depth: the GraphQL resolvers authorise every operation, and the
-- database independently enforces the same rules for the `authenticated` role.
--
-- 1. Start from zero: revoke everything from anon/authenticated (Supabase's
--    default privileges would otherwise grant ALL on new tables).
-- 2. Grant only the tables / COLUMNS each role needs. Column grants keep
--    verification flags, moderation fields, coordinates and anonymous senders
--    out of reach even on rows the user is allowed to see.
-- 3. Enable RLS on every table; policies decide which ROWS are visible.
-- =============================================================================

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Enable RLS everywhere.
do $$
declare
  t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end
$$;

-- Functions callable by signed-in users (predicates are needed by policies).
grant execute on function
  public.is_active_user(uuid),
  public.has_role(uuid, text),
  public.is_blocked_between(uuid, uuid),
  public.are_connected(uuid, uuid),
  public.has_relationship(uuid, uuid),
  public.can_view_profile(uuid, uuid),
  public.can_view_section(uuid, uuid, text),
  public.has_answered_chemistry(uuid, text, uuid),
  public.is_double_date_member(uuid, uuid, boolean),
  public.is_double_date_group_active(uuid),
  public.is_conversation_member(uuid, uuid),
  public.is_match_member(uuid, uuid),
  public.can_send_message(uuid, uuid),
  public.can_view_activity(uuid, uuid),
  public.can_view_moment(uuid, uuid),
  public.record_like(uuid, text, text, jsonb),
  public.unmatch(uuid, text),
  public.claim_weekly_gift_allowance(),
  public.send_gift(uuid, uuid, text, text)
to authenticated;

-- -----------------------------------------------------------------------------
-- Public catalogues (readable without signing in)
-- -----------------------------------------------------------------------------
grant select on public.interests, public.activity_categories, public.gifts, public.subscription_plans
  to anon, authenticated;
grant select on public.love_dna_questions, public.vibe_questions, public.challenges, public.communities
  to authenticated;

create policy catalogue_read on public.interests for select to anon, authenticated using (true);
create policy catalogue_read on public.activity_categories for select to anon, authenticated using (true);
create policy catalogue_read on public.gifts for select to anon, authenticated using (active);
create policy catalogue_read on public.subscription_plans for select to anon, authenticated using (active);
create policy catalogue_read on public.love_dna_questions for select to authenticated using (active);
create policy catalogue_read on public.vibe_questions for select to authenticated using (active);
create policy catalogue_read on public.challenges for select to authenticated using (active);
create policy catalogue_read on public.communities for select to authenticated using (true);

-- -----------------------------------------------------------------------------
-- Accounts & profiles
-- -----------------------------------------------------------------------------
grant select on public.users to authenticated;
grant update (locale, timezone) on public.users to authenticated;
create policy users_self_read on public.users for select to authenticated using (id = auth.uid());
create policy users_self_update on public.users for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Coordinates are writable by the owner but never selectable through RLS roles.
grant select (
  user_id, display_name, bio, gender, gender_label, pronouns, city, region, country_code,
  occupation, education, energy_levels, dating_enabled, friendship_enabled, current_mode,
  communication_style, love_languages, lifestyle, core_values, favourite_activities,
  voice_intro_path, video_intro_path, is_photo_verified, photo_verified_at, created_at, updated_at
) on public.profiles to authenticated;
grant insert (
  user_id, display_name, bio, gender, gender_label, pronouns, city, region, country_code,
  approx_lat, approx_lng, occupation, education, energy_levels, dating_enabled, friendship_enabled,
  current_mode, communication_style, love_languages, lifestyle, core_values, favourite_activities
) on public.profiles to authenticated;
grant update (
  display_name, bio, gender, gender_label, pronouns, city, region, country_code, approx_lat, approx_lng,
  occupation, education, energy_levels, dating_enabled, friendship_enabled, current_mode,
  communication_style, love_languages, lifestyle, core_values, favourite_activities,
  voice_intro_path, video_intro_path
) on public.profiles to authenticated;
create policy profiles_read on public.profiles for select to authenticated
  using (public.can_view_profile(auth.uid(), user_id));
create policy profiles_insert_self on public.profiles for insert to authenticated
  with check (user_id = auth.uid());
create policy profiles_update_self on public.profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, update (
  profile_visibility, show_age, show_city, show_received_gifts, vibe_answers_visibility,
  love_dna_visibility, allow_gifts_from, allow_compliments, streaks_enabled, read_receipts,
  show_online_status, share_love_dna_publicly, analytics_consent
) on public.privacy_settings to authenticated;
create policy privacy_self on public.privacy_settings for select to authenticated using (user_id = auth.uid());
create policy privacy_self_update on public.privacy_settings for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update on public.user_preferences to authenticated;
create policy prefs_self_read on public.user_preferences for select to authenticated using (user_id = auth.uid());
create policy prefs_self_insert on public.user_preferences for insert to authenticated with check (user_id = auth.uid());
create policy prefs_self_update on public.user_preferences for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Intentions are shown on profiles so people know what others want up front.
grant select, insert, delete on public.dating_intentions to authenticated;
create policy intentions_read on public.dating_intentions for select to authenticated
  using (public.can_view_profile(auth.uid(), user_id));
create policy intentions_insert on public.dating_intentions for insert to authenticated with check (user_id = auth.uid());
create policy intentions_delete on public.dating_intentions for delete to authenticated using (user_id = auth.uid());

grant select, insert, delete on public.user_interests to authenticated;
create policy user_interests_read on public.user_interests for select to authenticated
  using (public.can_view_profile(auth.uid(), user_id));
create policy user_interests_insert on public.user_interests for insert to authenticated with check (user_id = auth.uid());
create policy user_interests_delete on public.user_interests for delete to authenticated using (user_id = auth.uid());

grant select on public.profile_photos to authenticated;
grant insert (user_id, storage_path, position, width, height) on public.profile_photos to authenticated;
grant update (position, deleted_at) on public.profile_photos to authenticated;
create policy photos_read on public.profile_photos for select to authenticated
  using (
    user_id = auth.uid()
    or (deleted_at is null and moderation_status = 'APPROVED' and public.can_view_profile(auth.uid(), user_id))
  );
create policy photos_insert on public.profile_photos for insert to authenticated with check (user_id = auth.uid());
create policy photos_update on public.profile_photos for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on public.profile_prompts to authenticated;
create policy prompts_read on public.profile_prompts for select to authenticated
  using (public.can_view_profile(auth.uid(), user_id));
create policy prompts_write on public.profile_prompts for insert to authenticated with check (user_id = auth.uid());
create policy prompts_update on public.profile_prompts for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy prompts_delete on public.profile_prompts for delete to authenticated using (user_id = auth.uid());

grant select on public.user_badges to authenticated;
create policy badges_read on public.user_badges for select to authenticated
  using (public.can_view_profile(auth.uid(), user_id));

grant select on public.referrals to authenticated;
create policy referrals_self on public.referrals for select to authenticated using (referrer_id = auth.uid());

-- -----------------------------------------------------------------------------
-- Love DNA & Vibe Check
-- -----------------------------------------------------------------------------
grant select, insert, update, delete on public.love_dna_answers to authenticated;
create policy dna_answers_self on public.love_dna_answers for select to authenticated using (user_id = auth.uid());
create policy dna_answers_insert on public.love_dna_answers for insert to authenticated with check (user_id = auth.uid());
create policy dna_answers_update on public.love_dna_answers for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy dna_answers_delete on public.love_dna_answers for delete to authenticated using (user_id = auth.uid());

grant select on public.love_dna_results to authenticated;
create policy dna_results_read on public.love_dna_results for select to authenticated
  using (public.can_view_section(auth.uid(), user_id, 'LOVE_DNA'));

grant select, insert on public.vibe_answers to authenticated;
create policy vibe_answers_read on public.vibe_answers for select to authenticated
  using (public.can_view_section(auth.uid(), user_id, 'VIBE_ANSWERS'));
create policy vibe_answers_insert on public.vibe_answers for insert to authenticated with check (user_id = auth.uid());

-- -----------------------------------------------------------------------------
-- Matching. Likes are created only through record_like() (no INSERT grant).
-- -----------------------------------------------------------------------------
grant select, delete on public.likes to authenticated;
create policy likes_read on public.likes for select to authenticated
  using (from_user = auth.uid() or (to_user = auth.uid() and not public.is_blocked_between(from_user, to_user)));
create policy likes_undo on public.likes for delete to authenticated using (from_user = auth.uid());

grant select, insert, delete on public.passes to authenticated;
create policy passes_self on public.passes for select to authenticated using (from_user = auth.uid());
create policy passes_insert on public.passes for insert to authenticated with check (from_user = auth.uid());
create policy passes_delete on public.passes for delete to authenticated using (from_user = auth.uid());

grant select on public.matches to authenticated;
create policy matches_member on public.matches for select to authenticated
  using (user_a = auth.uid() or user_b = auth.uid());

-- -----------------------------------------------------------------------------
-- Activities & communities
-- -----------------------------------------------------------------------------
grant select on public.activities to authenticated;
grant insert (host_id, category_id, title, description, starts_at, ends_at, area_label, city, country_code, max_participants, intention)
  on public.activities to authenticated;
create policy activities_read on public.activities for select to authenticated
  using (public.can_view_activity(auth.uid(), id));
create policy activities_insert on public.activities for insert to authenticated
  with check (host_id = auth.uid() and public.is_active_user(auth.uid()));

grant select, insert on public.activity_requests to authenticated;
create policy activity_requests_read on public.activity_requests for select to authenticated
  using (
    user_id = auth.uid()
    or exists (select 1 from public.activities a where a.id = activity_id and a.host_id = auth.uid())
  );
create policy activity_requests_insert on public.activity_requests for insert to authenticated
  with check (user_id = auth.uid() and public.can_view_activity(auth.uid(), activity_id));

grant select on public.activity_participants to authenticated;
create policy activity_participants_read on public.activity_participants for select to authenticated
  using (public.can_view_activity(auth.uid(), activity_id));

grant select, insert, delete on public.community_members to authenticated;
create policy community_members_read on public.community_members for select to authenticated using (true);
create policy community_members_join on public.community_members for insert to authenticated with check (user_id = auth.uid());
create policy community_members_leave on public.community_members for delete to authenticated using (user_id = auth.uid());

grant select on public.double_date_groups, public.double_date_members, public.double_date_matches to authenticated;
create policy dd_groups_read on public.double_date_groups for select to authenticated
  using (status = 'ACTIVE' or public.is_double_date_member(id, auth.uid()));
create policy dd_members_read on public.double_date_members for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_double_date_group_active(group_id)
    or public.is_double_date_member(group_id, auth.uid())
  );
create policy dd_matches_read on public.double_date_matches for select to authenticated
  using (
    public.is_double_date_member(group_a, auth.uid(), true)
    or public.is_double_date_member(group_b, auth.uid(), true)
  );

-- -----------------------------------------------------------------------------
-- Messaging: only conversation members, and only while sending is allowed.
-- -----------------------------------------------------------------------------
grant select on public.conversations to authenticated;
create policy conversations_member on public.conversations for select to authenticated
  using (public.is_conversation_member(id, auth.uid()));

grant select, update (muted, last_read_at) on public.conversation_members to authenticated;
create policy conversation_members_read on public.conversation_members for select to authenticated
  using (public.is_conversation_member(conversation_id, auth.uid()));
create policy conversation_members_self_update on public.conversation_members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select on public.messages to authenticated;
grant insert (conversation_id, sender_id, kind, body, media_path, metadata, client_id) on public.messages to authenticated;
grant update (body, edited_at, deleted_at) on public.messages to authenticated;
create policy messages_read on public.messages for select to authenticated
  using (public.is_conversation_member(conversation_id, auth.uid()));
create policy messages_send on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and kind in ('TEXT', 'VOICE', 'IMAGE')
    and public.can_send_message(conversation_id, auth.uid())
  );
create policy messages_edit_own on public.messages for update to authenticated
  using (sender_id = auth.uid()) with check (sender_id = auth.uid());

grant select, insert on public.message_receipts to authenticated;
create policy receipts_read on public.message_receipts for select to authenticated
  using (exists (
    select 1 from public.messages m
    where m.id = message_id and public.is_conversation_member(m.conversation_id, auth.uid())
  ));
create policy receipts_insert on public.message_receipts for insert to authenticated
  with check (user_id = auth.uid() and exists (
    select 1 from public.messages m
    where m.id = message_id and public.is_conversation_member(m.conversation_id, auth.uid())
  ));

-- -----------------------------------------------------------------------------
-- Moments
-- -----------------------------------------------------------------------------
grant select on public.moments to authenticated;
grant insert (author_id, kind, body, media_path, poll_options, activity_id, visibility, is_story, expires_at)
  on public.moments to authenticated;
grant update (body, visibility, deleted_at) on public.moments to authenticated;
create policy moments_read on public.moments for select to authenticated
  using (public.can_view_moment(auth.uid(), id));
create policy moments_insert on public.moments for insert to authenticated
  with check (author_id = auth.uid() and public.is_active_user(auth.uid()));
create policy moments_update_own on public.moments for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());

grant select, insert, update, delete on public.moment_reactions to authenticated;
create policy reactions_read on public.moment_reactions for select to authenticated
  using (public.can_view_moment(auth.uid(), moment_id));
create policy reactions_insert on public.moment_reactions for insert to authenticated
  with check (user_id = auth.uid() and public.can_view_moment(auth.uid(), moment_id));
create policy reactions_update on public.moment_reactions for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy reactions_delete on public.moment_reactions for delete to authenticated using (user_id = auth.uid());

grant select on public.moment_comments to authenticated;
grant insert (moment_id, author_id, parent_id, body) on public.moment_comments to authenticated;
grant update (deleted_at) on public.moment_comments to authenticated;
create policy comments_read on public.moment_comments for select to authenticated
  using (
    public.can_view_moment(auth.uid(), moment_id)
    and (author_id = auth.uid() or (moderation_status = 'VISIBLE' and deleted_at is null
         and not public.is_blocked_between(auth.uid(), author_id)))
  );
create policy comments_insert on public.moment_comments for insert to authenticated
  with check (author_id = auth.uid() and public.can_view_moment(auth.uid(), moment_id));
create policy comments_delete_own on public.moment_comments for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());

grant select, insert on public.moment_poll_votes to authenticated;
create policy poll_votes_read on public.moment_poll_votes for select to authenticated
  using (public.can_view_moment(auth.uid(), moment_id));
create policy poll_votes_insert on public.moment_poll_votes for insert to authenticated
  with check (user_id = auth.uid() and public.can_view_moment(auth.uid(), moment_id));

-- -----------------------------------------------------------------------------
-- Chemistry (writes go through the service layer, which enforces consent)
-- -----------------------------------------------------------------------------
grant select on public.chemistry_sessions to authenticated;
create policy chemistry_sessions_read on public.chemistry_sessions for select to authenticated
  using (user_a = auth.uid() or user_b = auth.uid());

grant select on public.chemistry_answers to authenticated;
-- Your own answers, or your partner's answer once you've answered the same question.
create policy chemistry_answers_read on public.chemistry_answers for select to authenticated
  using (
    user_id = auth.uid()
    or public.has_answered_chemistry(session_id, question_key, auth.uid())
  );

-- -----------------------------------------------------------------------------
-- Gifts: inventory changes only through claim_weekly_gift_allowance()/send_gift().
-- -----------------------------------------------------------------------------
grant select on public.gift_inventory, public.gift_allowance_claims to authenticated;
create policy inventory_self on public.gift_inventory for select to authenticated using (user_id = auth.uid());
create policy allowance_self on public.gift_allowance_claims for select to authenticated using (user_id = auth.uid());

grant select on public.gift_transactions to authenticated;
grant update (show_on_profile, status) on public.gift_transactions to authenticated;
create policy gift_tx_read on public.gift_transactions for select to authenticated
  using (sender_id = auth.uid() or recipient_id = auth.uid());
create policy gift_tx_recipient_update on public.gift_transactions for update to authenticated
  using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());

-- -----------------------------------------------------------------------------
-- Journey, streaks, challenges
-- -----------------------------------------------------------------------------
grant select on public.connection_progress, public.connection_milestones to authenticated;
create policy progress_member on public.connection_progress for select to authenticated
  using (public.is_match_member(match_id, auth.uid()));
create policy milestones_member on public.connection_milestones for select to authenticated
  using (public.is_match_member(match_id, auth.uid()));

grant select on public.streaks to authenticated;
create policy streaks_self on public.streaks for select to authenticated using (user_id = auth.uid());

grant select on public.challenge_runs, public.challenge_participants to authenticated;
create policy challenge_runs_member on public.challenge_runs for select to authenticated
  using (
    (match_id is not null and public.is_match_member(match_id, auth.uid()))
    or (activity_id is not null and exists (
      select 1 from public.activity_participants p
      where p.activity_id = challenge_runs.activity_id and p.user_id = auth.uid() and p.left_at is null
    ))
  );
create policy challenge_participants_member on public.challenge_participants for select to authenticated
  using (exists (select 1 from public.challenge_runs r where r.id = run_id));

-- -----------------------------------------------------------------------------
-- Notifications & compliments
-- -----------------------------------------------------------------------------
grant select, update (read_at) on public.notifications to authenticated;
create policy notifications_self on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_self_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- The sender column is deliberately not granted: compliments stay anonymous.
grant select (id, to_user, body, status, created_at) on public.compliments to authenticated;
grant update (status) on public.compliments to authenticated;
create policy compliments_recipient on public.compliments for select to authenticated using (to_user = auth.uid());
create policy compliments_recipient_update on public.compliments for update to authenticated
  using (to_user = auth.uid()) with check (to_user = auth.uid());

-- -----------------------------------------------------------------------------
-- Safety & verification
-- -----------------------------------------------------------------------------
grant select on public.blocks to authenticated;
create policy blocks_self on public.blocks for select to authenticated using (blocker_id = auth.uid());

grant select (id, reporter_id, target_kind, target_id, reason, status, created_at) on public.reports to authenticated;
grant insert (reporter_id, target_user_id, target_kind, target_id, reason, details) on public.reports to authenticated;
create policy reports_own_read on public.reports for select to authenticated using (reporter_id = auth.uid());
create policy reports_insert on public.reports for insert to authenticated with check (reporter_id = auth.uid());

-- Secret hashes and evidence paths are never selectable by users.
grant select (id, user_id, kind, status, target, pose_hint, expires_at, reviewed_at, review_note, created_at)
  on public.verification_records to authenticated;
create policy verification_self on public.verification_records for select to authenticated using (user_id = auth.uid());

grant select, insert, update on public.safety_checkins to authenticated;
create policy checkins_self on public.safety_checkins for select to authenticated using (user_id = auth.uid());
create policy checkins_insert on public.safety_checkins for insert to authenticated with check (user_id = auth.uid());
create policy checkins_update on public.safety_checkins for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- -----------------------------------------------------------------------------
-- Billing: users may read their own records; only verified webhooks write.
-- -----------------------------------------------------------------------------
grant select on public.subscriptions, public.payments to authenticated;
create policy subscriptions_self on public.subscriptions for select to authenticated using (user_id = auth.uid());
create policy payments_self on public.payments for select to authenticated using (user_id = auth.uid());

-- payment_events, audit_logs, moderation_actions, profile_impressions and
-- chemistry_queue have RLS enabled and no policies: service role only.
