-- =============================================================================
-- Everyone can be browsed. Friendship is open for every member, so any two
-- people can find and connect with each other. (Anyone can still hide their
-- profile, or switch a mode off again, in Settings.)
-- =============================================================================
update public.profiles set friendship_enabled = true
where not friendship_enabled
  and user_id in (select id from public.users where onboarding_completed_at is not null);

update public.user_preferences set discoverable = true
where mode = 'FRIENDSHIP' and not discoverable
  and user_id in (
    select u.id from public.users u
    left join public.privacy_settings ps on ps.user_id = u.id
    where u.onboarding_completed_at is not null and u.status = 'ACTIVE'
      and coalesce(ps.profile_visibility, 'EVERYONE') = 'EVERYONE'
  );
