-- DOTBIT families: a parent (auth.users) and their children's nightly progress.
--
-- What we keep about a child, and nothing more (COPPA: the least we can):
--   a first name or nickname, the buddy they picked, an optional birth year,
--   what the tutor has learned about their skills, which nights they played,
--   and the short notes written for the parent.
-- No birth dates, photos, voice, location or contact details. No child logs in.
--
-- Every row carries parent_id, and the composite foreign keys make sure a child's
-- rows always belong to that child's parent. RLS: a parent sees and changes only
-- their own rows. The anon role gets nothing.
--
-- Safe to run more than once.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.children (
  -- The device makes the id, so a child created offline keeps the same id once synced.
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  buddy text not null default 'pip' check (buddy in ('pip', 'mochi', 'bibo', 'lumi')),
  birth_year smallint check (birth_year between 2000 and 2100),
  created_at timestamptz not null default now(),
  -- Set by the device that made the change; newest profile edit wins.
  updated_at timestamptz not null default now(),
  unique (id, parent_id)
);
create index if not exists children_parent_idx on public.children (parent_id);

create table if not exists public.child_progress (
  child_id uuid primary key,
  parent_id uuid not null default auth.uid(),
  -- The tutor's Progress object: per skill, recent evidence, level, review step, due day.
  progress jsonb not null default '{}'::jsonb check (jsonb_typeof(progress) = 'object'),
  updated_at timestamptz not null default now(),
  foreign key (child_id, parent_id) references public.children (id, parent_id) on delete cascade
);
create index if not exists child_progress_parent_idx on public.child_progress (parent_id);

create table if not exists public.child_nights (
  child_id uuid not null,
  parent_id uuid not null default auth.uid(),
  -- Whole local days since 1970 (engine.ts dayNumber).
  day integer not null check (day > 0),
  created_at timestamptz not null default now(),
  primary key (child_id, day),
  foreign key (child_id, parent_id) references public.children (id, parent_id) on delete cascade
);
create index if not exists child_nights_parent_idx on public.child_nights (parent_id);

create table if not exists public.child_notes (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null,
  parent_id uuid not null default auth.uid(),
  day integer not null check (day > 0),
  -- When the session ended. One note per session, so this is the note's identity across devices.
  ended_at timestamptz not null,
  headline text not null check (char_length(headline) <= 400),
  points jsonb not null default '[]'::jsonb check (jsonb_typeof(points) = 'array'),
  created_at timestamptz not null default now(),
  unique (child_id, ended_at),
  foreign key (child_id, parent_id) references public.children (id, parent_id) on delete cascade
);
create index if not exists child_notes_parent_idx on public.child_notes (parent_id);

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.children enable row level security;
alter table public.child_progress enable row level security;
alter table public.child_nights enable row level security;
alter table public.child_notes enable row level security;

revoke all on public.children, public.child_progress, public.child_nights, public.child_notes from anon;
revoke all on public.children, public.child_progress, public.child_nights, public.child_notes from public;
grant select, insert, update, delete
  on public.children, public.child_progress, public.child_nights, public.child_notes
  to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['children', 'child_progress', 'child_nights', 'child_notes'] loop
    execute format('drop policy if exists "%1$s: parent reads own" on public.%1$I', t);
    execute format('drop policy if exists "%1$s: parent adds own" on public.%1$I', t);
    execute format('drop policy if exists "%1$s: parent changes own" on public.%1$I', t);
    execute format('drop policy if exists "%1$s: parent deletes own" on public.%1$I', t);

    execute format(
      'create policy "%1$s: parent reads own" on public.%1$I for select to authenticated
         using (parent_id = (select auth.uid()))', t);
    execute format(
      'create policy "%1$s: parent adds own" on public.%1$I for insert to authenticated
         with check (parent_id = (select auth.uid()))', t);
    execute format(
      'create policy "%1$s: parent changes own" on public.%1$I for update to authenticated
         using (parent_id = (select auth.uid()))
         with check (parent_id = (select auth.uid()))', t);
    execute format(
      'create policy "%1$s: parent deletes own" on public.%1$I for delete to authenticated
         using (parent_id = (select auth.uid()))', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- A parent can wipe everything we keep about their family in one call.
-- (Deleting the sign-in itself, auth.users, also removes all of this by cascade.)
-- ---------------------------------------------------------------------------

create or replace function public.delete_my_family_data()
returns void
language sql
security invoker
set search_path = ''
as $$
  delete from public.children where parent_id = (select auth.uid());
$$;

revoke all on function public.delete_my_family_data() from public, anon;
grant execute on function public.delete_my_family_data() to authenticated;
