-- DOTBIT families: a parent (auth.users) and their children's nightly progress.
--
-- What we keep about a child, and nothing more (COPPA: the least we can):
--   a first name or nickname, the buddy they picked, what the tutor has learned about their
--   skills, which nights they played, and the short notes written for the parent.
-- No birth dates or ages, photos, voice, location or contact details. No child logs in.
--
-- Every row carries parent_id, and the composite foreign keys make sure a child's rows always
-- belong to that child's parent. RLS: a parent sees and changes only their own rows. The anon role
-- gets nothing. Times are set by the server. Sizes are capped.
--
-- Conflicts between devices are settled by stamps that only move forward (`profile_rev`, and one
-- stamp per skill in `child_progress.revs`): the server keeps the larger one, so a device pushing an
-- older copy can't undo a newer change, and two devices pushing at once can't erase each other.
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
  -- When the name or buddy last changed, by the device's forward-only clock. Larger wins.
  profile_rev bigint not null default 0 check (profile_rev >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, parent_id)
);
create index if not exists children_parent_idx on public.children (parent_id);

create table if not exists public.child_progress (
  child_id uuid primary key,
  parent_id uuid not null default auth.uid(),
  -- The tutor's Progress object: per skill, recent evidence, level, review step, due day.
  progress jsonb not null default '{}'::jsonb
    check (jsonb_typeof(progress) = 'object' and pg_column_size(progress) <= 65536),
  -- Per skill, the stamp of the copy in `progress`.
  revs jsonb not null default '{}'::jsonb
    check (jsonb_typeof(revs) = 'object' and pg_column_size(revs) <= 8192),
  updated_at timestamptz not null default now(),
  foreign key (child_id, parent_id) references public.children (id, parent_id) on delete cascade
);
create index if not exists child_progress_parent_idx on public.child_progress (parent_id);

create table if not exists public.child_nights (
  child_id uuid not null,
  parent_id uuid not null default auth.uid(),
  -- Whole local days since 1970 (engine.ts dayNumber).
  day integer not null check (day between 1 and 99999),
  created_at timestamptz not null default now(),
  primary key (child_id, day),
  foreign key (child_id, parent_id) references public.children (id, parent_id) on delete cascade
);
create index if not exists child_nights_parent_idx on public.child_nights (parent_id);

create table if not exists public.child_notes (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null,
  parent_id uuid not null default auth.uid(),
  day integer not null check (day between 1 and 99999),
  -- When the session ended. One note per session, so this is the note's identity across devices.
  ended_at timestamptz not null,
  headline text not null check (char_length(headline) <= 400),
  points jsonb not null default '[]'::jsonb
    check (jsonb_typeof(points) = 'array' and jsonb_array_length(points) <= 8 and pg_column_size(points) <= 4096),
  created_at timestamptz not null default now(),
  unique (child_id, ended_at),
  foreign key (child_id, parent_id) references public.children (id, parent_id) on delete cascade
);
create index if not exists child_notes_parent_idx on public.child_notes (parent_id);

-- ---------------------------------------------------------------------------
-- Server-set times, forward-only profile edits, and limits
-- ---------------------------------------------------------------------------

create or replace function public.dotbit_children_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.children c where c.parent_id = new.parent_id) >= 10 then
      raise exception 'A family can have at most 10 children.' using errcode = 'check_violation';
    end if;
    new.created_at := now();
  else
    -- An older edit arriving late keeps what is there.
    if new.profile_rev < old.profile_rev then
      new.name := old.name;
      new.buddy := old.buddy;
      new.profile_rev := old.profile_rev;
    end if;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists dotbit_children_before_write on public.children;
create trigger dotbit_children_before_write
  before insert or update on public.children
  for each row execute function public.dotbit_children_before_write();

create or replace function public.dotbit_rows_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_table_name = 'child_progress' then
    new.updated_at := now();
  else
    new.created_at := case when tg_op = 'INSERT' then now() else old.created_at end;
  end if;
  if tg_table_name = 'child_notes' then
    if new.ended_at > now() + interval '1 day' then
      raise exception 'A note can''t end in the future.' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists dotbit_rows_before_write on public.child_progress;
create trigger dotbit_rows_before_write before insert or update on public.child_progress
  for each row execute function public.dotbit_rows_before_write();
drop trigger if exists dotbit_rows_before_write on public.child_nights;
create trigger dotbit_rows_before_write before insert or update on public.child_nights
  for each row execute function public.dotbit_rows_before_write();
drop trigger if exists dotbit_rows_before_write on public.child_notes;
create trigger dotbit_rows_before_write before insert or update on public.child_notes
  for each row execute function public.dotbit_rows_before_write();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.children enable row level security;
alter table public.child_progress enable row level security;
alter table public.child_nights enable row level security;
alter table public.child_notes enable row level security;

-- Supabase's default privileges give anon and authenticated everything (TRUNCATE ignores RLS).
-- Take it all away, then give back only what the app uses.
revoke all on public.children, public.child_progress, public.child_nights, public.child_notes
  from public, anon, authenticated;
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
-- Progress is merged on the server, skill by skill: the larger stamp wins.
-- Runs as the caller, so RLS still decides which child it can touch.
-- ---------------------------------------------------------------------------

create or replace function public.merge_child_progress(p_child_id uuid, p_progress jsonb, p_revs jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  cur_progress jsonb;
  cur_revs jsonb;
  k text;
  incoming bigint;
begin
  if jsonb_typeof(p_progress) <> 'object' or jsonb_typeof(p_revs) <> 'object' then
    raise exception 'progress and revs must be objects' using errcode = 'check_violation';
  end if;
  insert into public.child_progress (child_id, parent_id)
    values (p_child_id, (select auth.uid()))
    on conflict (child_id) do nothing;
  select progress, revs into cur_progress, cur_revs
    from public.child_progress where child_id = p_child_id
    for update;
  if not found then
    raise exception 'no such child' using errcode = 'no_data_found';
  end if;
  for k in select jsonb_object_keys(p_progress) loop
    incoming := coalesce((p_revs ->> k)::bigint, 0);
    if incoming > coalesce((cur_revs ->> k)::bigint, -1) then
      cur_progress := jsonb_set(cur_progress, array[k], p_progress -> k);
      cur_revs := jsonb_set(cur_revs, array[k], to_jsonb(incoming));
    end if;
  end loop;
  update public.child_progress set progress = cur_progress, revs = cur_revs where child_id = p_child_id;
end $$;

-- ---------------------------------------------------------------------------
-- A parent can wipe everything we keep about their family, or their whole account.
-- ---------------------------------------------------------------------------

create or replace function public.delete_my_family_data()
returns void
language sql
security invoker
set search_path = ''
as $$
  delete from public.children where parent_id = (select auth.uid());
$$;

-- Deletes the caller's own sign-in (their email) and, by cascade, every row above.
-- security definer because only the database owner may delete from auth.users; it takes no
-- arguments and can only ever reach the caller's own id.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'not signed in' using errcode = 'insufficient_privilege';
  end if;
  delete from public.children where parent_id = me;
  delete from auth.users where id = me;
end $$;

revoke all on function public.dotbit_children_before_write() from public, anon, authenticated;
revoke all on function public.dotbit_rows_before_write() from public, anon, authenticated;
revoke all on function public.merge_child_progress(uuid, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.delete_my_family_data() from public, anon, authenticated;
revoke all on function public.delete_my_account() from public, anon, authenticated;
grant execute on function public.merge_child_progress(uuid, jsonb, jsonb) to authenticated;
grant execute on function public.delete_my_family_data() to authenticated;
grant execute on function public.delete_my_account() to authenticated;
