\set ON_ERROR_STOP 1
\set A '11111111-1111-1111-1111-111111111111'
\set B '22222222-2222-2222-2222-222222222222'
create or replace function pg_temp.expect_fail(q text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'OK  % (refused: %)', label, sqlerrm; return; end;
  raise exception 'FAIL % (was allowed)', label;
end $$;
create or replace function pg_temp.expect_count(q text, n int, label text) returns void language plpgsql as $$
declare got int;
begin execute q into got;
  if got is distinct from n then raise exception 'FAIL %: got %, want %', label, got, n; end if;
  raise notice 'OK  % (%)', label, got;
end $$;

-- Parent A adds a child and data, with ids made on the device and parent_id from the default.
set role authenticated;
select set_config('request.jwt.claim.sub', :'A', false);
insert into public.children (id, name, buddy) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Mina', 'mochi');
insert into public.child_progress (child_id, progress) values ('aaaaaaaa-0000-0000-0000-000000000001', '{"count":{"recent":[],"level":1,"step":-1,"due":null}}');
insert into public.child_nights (child_id, day) values ('aaaaaaaa-0000-0000-0000-000000000001', 20811), ('aaaaaaaa-0000-0000-0000-000000000001', 20812);
insert into public.child_notes (child_id, day, ended_at, headline, points) values ('aaaaaaaa-0000-0000-0000-000000000001', 20812, '2026-12-24T20:10:00Z', 'Mina counted to 7.', '[{"label":"Good","text":"x"}]');
-- Upserts the client uses: re-sending a night or note is a no-op, progress replaces.
insert into public.child_nights (child_id, day) values ('aaaaaaaa-0000-0000-0000-000000000001', 20812) on conflict do nothing;
insert into public.child_notes (child_id, day, ended_at, headline) values ('aaaaaaaa-0000-0000-0000-000000000001', 20812, '2026-12-24T20:10:00Z', 'dup') on conflict (child_id, ended_at) do nothing;
insert into public.child_progress (child_id, progress) values ('aaaaaaaa-0000-0000-0000-000000000001', '{}') on conflict (child_id) do update set progress = excluded.progress, updated_at = now();
select pg_temp.expect_count('select count(*) from public.child_nights', 2, 'A sees own 2 nights');
select pg_temp.expect_count('select count(*) from public.child_notes', 1, 'A sees own 1 note');
select pg_temp.expect_fail($$insert into public.children (name, parent_id) values ('Spoof', '22222222-2222-2222-2222-222222222222')$$, 'A cannot make a child for B');
select pg_temp.expect_fail($$insert into public.children (name) values ('   ')$$, 'blank name refused');
select pg_temp.expect_fail($$insert into public.children (name, buddy) values ('X', 'dragon')$$, 'unknown buddy refused');

-- Parent B
select set_config('request.jwt.claim.sub', :'B', false);
insert into public.children (id, name) values ('bbbbbbbb-0000-0000-0000-000000000001', 'Leo');
select pg_temp.expect_count('select count(*) from public.children', 1, 'B sees only own child');
select pg_temp.expect_count('select count(*) from public.child_notes', 0, 'B sees none of A''s notes');
select pg_temp.expect_count('select count(*) from public.child_progress', 0, 'B sees none of A''s progress');
select pg_temp.expect_fail($$insert into public.child_nights (child_id, day) values ('aaaaaaaa-0000-0000-0000-000000000001', 20900)$$, 'B cannot add a night to A''s child');
select pg_temp.expect_fail($$insert into public.child_nights (child_id, parent_id, day) values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 20900)$$, 'B cannot add a night claiming A');
select pg_temp.expect_fail($$insert into public.child_progress (child_id, progress) values ('aaaaaaaa-0000-0000-0000-000000000001', '{}') on conflict (child_id) do update set progress = excluded.progress$$, 'B cannot overwrite A''s progress by upsert');
select pg_temp.expect_fail($$insert into public.children (id, name) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Hijack') on conflict (id) do update set name = excluded.name$$, 'B cannot rename A''s child by upsert');
select pg_temp.expect_count($q$with u as (update public.children set name = 'Hijack' where id = 'aaaaaaaa-0000-0000-0000-000000000001' returning 1) select count(*) from u$q$, 0, 'B update of A child touches 0 rows');
select pg_temp.expect_count($q$with d as (delete from public.child_notes returning 1) select count(*) from d$q$, 0, 'B delete-all of notes touches 0 of A');
select pg_temp.expect_fail($q$update public.children set parent_id = '11111111-1111-1111-1111-111111111111' where id = 'bbbbbbbb-0000-0000-0000-000000000001'$q$, 'B cannot hand own child to A');
select public.delete_my_family_data();
select pg_temp.expect_count('select count(*) from public.children', 0, 'B wiped own family');

reset role;
set role anon;
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.expect_fail('select count(*) from public.children', 'anon cannot read children');
select pg_temp.expect_fail($q$insert into public.child_notes (child_id, day, ended_at, headline) values ('aaaaaaaa-0000-0000-0000-000000000001', 1, now(), 'x')$q$, 'anon cannot write notes');
select pg_temp.expect_fail('select public.delete_my_family_data()', 'anon cannot call wipe');

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', :'A', false);
select pg_temp.expect_count($q$select count(*) from public.children where name = 'Mina'$q$, 1, 'A child untouched by B');
select pg_temp.expect_count('select count(*) from public.child_notes', 1, 'A note untouched by B');
select public.delete_my_family_data();
reset role;
select pg_temp.expect_count('select (select count(*) from public.children) + (select count(*) from public.child_progress) + (select count(*) from public.child_nights) + (select count(*) from public.child_notes)', 0, 'A wipe cascaded to every table');
select 'ALL RLS CHECKS PASSED' as result;
