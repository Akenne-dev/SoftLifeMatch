-- =============================================================================
-- Fix: INSERT … RETURNING on activities and moments.
--
-- RETURNING is checked against the SELECT policy. Those policies called a
-- helper that looks the row up by id, but a statement cannot see the row it is
-- inserting, so a host/author could not create (and read back) their own row.
-- The owner now matches directly; everyone else still goes through the helper.
-- Found by the integration test suite (tests/integration/activities-*).
-- =============================================================================

drop policy if exists activities_read on public.activities;
create policy activities_read on public.activities for select to authenticated
  using (host_id = auth.uid() or public.can_view_activity(auth.uid(), id));

drop policy if exists moments_read on public.moments;
create policy moments_read on public.moments for select to authenticated
  using (author_id = auth.uid() or public.can_view_moment(auth.uid(), id));
