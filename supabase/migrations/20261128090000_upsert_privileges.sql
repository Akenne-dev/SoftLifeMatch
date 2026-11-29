-- =============================================================================
-- Fix: upserts need UPDATE rights.
--
-- PostgreSQL requires the UPDATE privilege (and an UPDATE policy) for any
-- INSERT … ON CONFLICT DO UPDATE, even when no conflict happens. Answering the
-- Vibe Check, passing a profile and voting in a poll all use upserts, so each
-- failed with "permission denied". Owners may now update only their own rows,
-- and only the columns the upsert changes.
-- Found by tests/integration/feature-sweep.test.ts.
-- =============================================================================

grant update (choice) on public.vibe_answers to authenticated;
create policy vibe_answers_update on public.vibe_answers for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant update (created_at, expires_at) on public.passes to authenticated;
create policy passes_update on public.passes for update to authenticated
  using (from_user = auth.uid()) with check (from_user = auth.uid());

grant update (option_index) on public.moment_poll_votes to authenticated;
create policy poll_votes_update on public.moment_poll_votes for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.can_view_moment(auth.uid(), moment_id));
