-- =============================================================================
-- LOCAL / DEMO ONLY — do NOT apply to a Supabase project.
--
-- Supabase already provides the `auth` schema, the `anon` / `authenticated` /
-- `service_role` roles and the `auth.uid()` function. This shim recreates the
-- minimal subset SoftLifeMatch relies on so the exact same migrations and RLS
-- policies run on PGlite (demo mode, tests) or any plain PostgreSQL server.
--
-- The migration runner applies this file only when DATABASE_PROVIDER != supabase.
-- =============================================================================

-- Roles are global to the server, so another database may be creating them at the
-- same moment: attempt each one and ignore "already exists".
do $$
begin
  begin
    create role anon nologin;
  exception when duplicate_object or unique_violation then null;
  end;
  begin
    create role authenticated nologin;
  exception when duplicate_object or unique_violation then null;
  end;
  begin
    create role service_role nologin bypassrls;
  exception
    when duplicate_object or unique_violation then null;
    -- Hosted databases may not allow BYPASSRLS. The app never switches to this
    -- role: server work runs as the table owner.
    when insufficient_privilege then
      begin
        create role service_role nologin;
      exception when duplicate_object or unique_violation then null;
      end;
  end;
  -- The app switches to `authenticated` for member requests. A database owner who
  -- is not a superuser has to be a member of the role to do that.
  if not (select rolsuper from pg_roles where rolname = current_user) then
    execute format('grant anon, authenticated to %I', current_user);
  end if;
end
$$;

create schema if not exists auth;

-- Minimal mirror of Supabase's auth.users. In local mode the LocalAuthProvider
-- stores a scrypt password hash in encrypted_password.
create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  encrypted_password text,
  email_confirmed_at timestamptz,
  phone text,
  phone_confirmed_at timestamptz,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists auth_users_email_key on auth.users (lower(email));

-- Same definition Supabase uses: reads the `sub` claim of the request JWT.
create or replace function auth.uid() returns uuid
language sql stable
as $$
  select nullif(
    coalesce(
      nullif(current_setting('request.jwt.claim.sub', true), ''),
      (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
    ),
    ''
  )::uuid
$$;

create or replace function auth.role() returns text
language sql stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role')
  )
$$;

grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant execute on function auth.role() to anon, authenticated, service_role;
