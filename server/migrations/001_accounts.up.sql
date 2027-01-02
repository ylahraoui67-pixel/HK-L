-- HK-L accounts: users from OpenID Connect, solved challenges, imports and saved runs.
-- Every user-owned table has row-level security keyed on app.user_id, which the service
-- sets per transaction from the signed-in session. Queries also filter by user_id.

create table users (
  id uuid primary key default gen_random_uuid(),
  issuer text not null,
  subject text not null,
  display_name text check (char_length(display_name) <= 120),
  created_at timestamptz not null default now(),
  last_sign_in_at timestamptz not null default now(),
  unique (issuer, subject)
);

create table solved_challenges (
  user_id uuid not null references users (id) on delete cascade,
  challenge_id text not null check (challenge_id ~ '^[a-z0-9-]{1,64}$'),
  -- null when the browser did not record the solve time (progress from before accounts).
  solved_at timestamptz,
  recorded_at timestamptz not null default now(),
  source text not null check (source in ('guest-import', 'signed-in')),
  self_reported boolean not null default true check (self_reported),
  primary key (user_id, challenge_id)
);

-- One row per import request. The client sends the same import_id on retry, so a
-- repeated request returns the stored outcome instead of importing twice.
create table progress_imports (
  user_id uuid not null references users (id) on delete cascade,
  import_id uuid not null,
  submitted integer not null check (submitted between 0 and 500),
  added integer not null,
  already_saved integer not null,
  created_at timestamptz not null default now(),
  primary key (user_id, import_id)
);

create table experiment_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  client_run_id uuid not null,
  kind text not null check (kind in ('dot-benchmark')),
  title text not null check (char_length(title) between 1 and 120),
  config jsonb not null,
  results jsonb not null,
  environment jsonb not null,
  seed bigint not null,
  units jsonb not null,
  runtime text not null check (char_length(runtime) <= 200),
  measured_at timestamptz not null,
  created_at timestamptz not null default now(),
  self_reported boolean not null default true check (self_reported),
  unique (user_id, client_run_id),
  check (pg_column_size(config) + pg_column_size(results) + pg_column_size(environment) < 60000)
);
create index experiment_runs_user_created on experiment_runs (user_id, created_at desc);

-- Session store for express-session (connect-pg-simple layout).
create table sessions (
  sid varchar primary key,
  sess json not null,
  expire timestamp(6) not null
);
create index sessions_expire on sessions (expire);

alter table solved_challenges enable row level security;
alter table solved_challenges force row level security;
alter table progress_imports enable row level security;
alter table progress_imports force row level security;
alter table experiment_runs enable row level security;
alter table experiment_runs force row level security;

create policy owner_only on solved_challenges
  using (user_id = nullif(current_setting('app.user_id', true), '')::uuid)
  with check (user_id = nullif(current_setting('app.user_id', true), '')::uuid);
create policy owner_only on progress_imports
  using (user_id = nullif(current_setting('app.user_id', true), '')::uuid)
  with check (user_id = nullif(current_setting('app.user_id', true), '')::uuid);
create policy owner_only on experiment_runs
  using (user_id = nullif(current_setting('app.user_id', true), '')::uuid)
  with check (user_id = nullif(current_setting('app.user_id', true), '')::uuid);

-- The service connects as hkl_app, a role without superuser or BYPASSRLS, so the
-- policies above apply to it. Migrations run as the owner role.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'hkl_app') then
    grant select, insert, update, delete on users, solved_challenges, progress_imports,
      experiment_runs, sessions to hkl_app;
  end if;
end $$;
