-- Reports and Admin. Everything is rolled back, so no data stays behind.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
create temp table results (line text);
grant all on results to anon, authenticated;
insert into results select no_plan();

-- Users 10 to 19 are students, and user 20 is the admin.
insert into auth.users (id, email)
  select ('00000000-0000-4000-8000-0000000000' || n)::uuid, 'test' || n || '@example.com'
  from generate_series(10, 20) n;
insert into profiles (user_id, display_name)
  select id, 'Test' from auth.users where id::text like '00000000-0000-4000-8000-0000000000%';
insert into private.admins values ('00000000-0000-4000-8000-000000000020');
insert into companies (id, name, city, website, status, created_at) values
  ('00000000-0000-4000-9000-000000000001', 'Zzqx Example', 'Lahore', null, 'approved', now()),
  ('00000000-0000-4000-9000-000000000002', 'Zzqx Example (Pvt) Ltd.', 'Lahore', 'https://zzqx.example', 'approved', now()),
  ('00000000-0000-4000-9000-000000000003', 'zzqx example pvt', null, null, 'pending', now()),
  ('00000000-0000-4000-9000-000000000004', 'Wwvk Other', 'Karachi', null, 'pending', now()),
  ('00000000-0000-4000-9000-000000000005', 'Zzqx Example', 'Karachi', null, 'approved', now());
create function pg_temp.c(n integer) returns uuid language sql as
  $$ select ('00000000-0000-4000-9000-00000000000' || n)::uuid $$;
create function pg_temp.sign_in(n integer) returns text language sql as
  $$ select set_config('request.jwt.claims', format('{"sub":"00000000-0000-4000-8000-0000000000%s","role":"authenticated"}', n), true) $$;
insert into applications (user_id, company_id, role, date_applied)
  select ('00000000-0000-4000-8000-0000000000' || (9 + s))::uuid, pg_temp.c(co), 'Tester', private.today() - 40
  from (values (1, 1), (2, 1), (3, 1), (1, 2), (4, 2), (5, 2), (6, 2), (7, 3), (8, 4)) v(s, co);

-- A normal user.
set local role authenticated;
select pg_temp.sign_in(10);
insert into results select ok(not is_admin(), 'a student is not an admin');
insert into results select throws_ok(q, 'P0001', 'not_admin', 'refused: ' || q) from unnest(array[
  'select admin_page()', 'select admin_history(array[pg_temp.c(1)])',
  $$select admin_save_company(pg_temp.c(1), 'X')$$, 'select admin_reject_company(pg_temp.c(3))',
  'select admin_merge(pg_temp.c(1), pg_temp.c(2))', 'select admin_not_duplicate(pg_temp.c(1), pg_temp.c(2))',
  'select admin_pause(pg_temp.c(1), true)', 'select admin_check_report(1)', 'select admin_refresh_scores()',
  $$select admin_add_record('P1', current_date, pg_temp.c(1))$$, 'select admin_delete_record(1)']) q;
insert into results select throws_ok(q, '42501', null, 'closed: ' || q) from unnest(array[
  'select * from private.admins', $$insert into private.admins values ('00000000-0000-4000-8000-000000000010')$$,
  'select * from private.reports', 'select * from private.admin_actions', 'select * from private.not_duplicates',
  $$select private.log_action('checked')$$, 'select private.require_admin()']) q;
insert into results select lives_ok($$select report_company(pg_temp.c(1), 'works_here', '  Hello  ')$$, 'a student can report');
insert into results select throws_ok($$select report_company(pg_temp.c(1), 'many_entries')$$, 'P0001', 'reason_required', 'but not raise the automatic flag');
insert into results select throws_ok($$select report_company(pg_temp.c(4), 'score_wrong')$$, 'P0001', 'company_not_found', 'or report a hidden company');
select report_company(pg_temp.c(2), 'score_wrong') from generate_series(1, 4);
insert into results select throws_ok($$select report_company(pg_temp.c(1), 'score_wrong')$$, 'P0001', 'report_limit', '5 reports a day');
set local role anon;
insert into results select throws_ok(q, '42501', null, 'visitor: ' || q) from unnest(array[
  'select admin_page()', 'select is_admin()', $$select report_company(pg_temp.c(1), 'score_wrong')$$]) q;
reset role;

-- The flag: 7 students in an hour are fine, and 8 are not.
insert into applications (user_id, company_id, role, date_applied)
  select ('00000000-0000-4000-8000-0000000000' || n)::uuid, pg_temp.c(5), 'T', private.today() from generate_series(10, 16) n;
insert into applications (user_id, company_id, role, date_applied)
  select '00000000-0000-4000-8000-000000000010', pg_temp.c(5), 'T', private.today() from generate_series(1, 3) n;
insert into results select is((select count(*)::int from private.reports where company_id = pg_temp.c(5)), 0, '7 students: no flag');
insert into applications (user_id, company_id, role, date_applied)
  select '00000000-0000-4000-8000-000000000017', pg_temp.c(5), 'T', private.today();
insert into applications (user_id, company_id, role, date_applied)
  select '00000000-0000-4000-8000-000000000018', pg_temp.c(5), 'T', private.today();
insert into results select is((select string_agg(reason || entries::text, ',') from private.reports where company_id = pg_temp.c(5)), 'many_entries9', 'one flag that counts on');

-- The admin.
set local role authenticated;
select pg_temp.sign_in(20);
insert into results select ok(is_admin(), 'the admin is an admin');
insert into results select is((select x -> 'similar' ->> 'name' from jsonb_array_elements(admin_page() -> 'pending') x where x ->> 'id' = pg_temp.c(3)::text), 'Zzqx Example', 'a similar company is found');
insert into results select is((select x -> 'similar' from jsonb_array_elements(admin_page() -> 'pending') x where x ->> 'id' = pg_temp.c(4)::text), 'null'::jsonb, 'or none');
insert into results select is((select count(*)::int from jsonb_array_elements(admin_page() -> 'duplicates') x where x::text ilike '%zzqx%'), 1, 'one duplicate pair, and another city is not one');
insert into results select is((select x ->> 'message' from jsonb_array_elements(admin_page() -> 'reports') x where x ->> 'reason' = 'works_here' and x -> 'company' ->> 'name' = 'Zzqx Example'), 'Hello', 'reports are listed');
insert into results select ok(admin_page()::text !~ '00000000-0000-4000-8000|example\.com|Tester', 'no student, email or role on the page');
select admin_not_duplicate(pg_temp.c(2), pg_temp.c(1));
insert into results select is((select count(*)::int from jsonb_array_elements(admin_page() -> 'duplicates') x where x::text ilike '%zzqx%'), 0, 'not a duplicate: gone');
insert into results select throws_ok($$select admin_save_company(pg_temp.c(3), 'ZZQX example', 'Lahore')$$, 'P0001', 'company_exists', 'can''t approve the same name and city twice');
select admin_save_company(pg_temp.c(4), ' Wwvk  Better ', 'Karachi', 'https://wwvk.example');
insert into results select is((select name || status::text from companies where id = pg_temp.c(4)), 'Wwvk Betterapproved', 'approve with a better name');
select admin_pause(pg_temp.c(1), true);
insert into results select is(get_company(pg_temp.c(1)) ->> 'state', 'paused', 'paused');

-- Records. P1 is in both companies, and P2 only in the second.
select admin_add_record(' p1 ', private.today() - 50, pg_temp.c(1), p_replied_on => private.today() - 45, p_type => 'internship', p_pay => 'paid');
select admin_add_record('P1', private.today() - 45, pg_temp.c(2));
select admin_add_record('P2', private.today() - 45, p_company_name => 'zzqx example (pvt) ltd.');
insert into results select throws_ok($$select admin_add_record('p1', private.today(), pg_temp.c(1))$$, 'P0001', 'record_exists', 'the same person twice');
insert into results select throws_ok($$select admin_add_record('P3', private.today() + 1, pg_temp.c(1))$$, 'P0001', 'date_in_future', 'a future date');
insert into results select throws_ok($$select admin_add_record('P3', private.today(), pg_temp.c(1), p_replied_on => private.today() - 1)$$, 'P0001', 'status_before_application', 'a reply before the application');
insert into results select throws_ok($$select admin_add_record('P3', private.today(), p_company_name => 'Zzqx Example')$$, 'P0001', 'company_not_found', 'two cities: no guessing');
select admin_add_record('P3', private.today() - 45, p_company_name => 'Yyjk New', p_company_city => 'Quetta');
insert into results select is((select status::text from companies where name = 'Yyjk New'), 'approved', 'a new company is listed at once');
insert into results select is((select count(*)::int from jsonb_array_elements(admin_page() -> 'records') x where x::text ~* 'zzqx|yyjk'), 4, 'records are listed');
select admin_delete_record((x ->> 'id')::bigint) from jsonb_array_elements(admin_page() -> 'records') x where x ->> 'company_name' = 'Yyjk New';
insert into results select throws_ok($$select admin_delete_record(-1)$$, 'P0001', 'record_not_found', 'a wrong record');

-- Merge company 2 into 1, and then the pending one.
select admin_merge(pg_temp.c(1), pg_temp.c(2));
select admin_merge(pg_temp.c(1), pg_temp.c(3));
insert into results select throws_ok($$select admin_merge(pg_temp.c(1), pg_temp.c(1))$$, 'P0001', 'company_not_found', 'not with itself');
reset role;
insert into results select is((select count(*)::int from applications where company_id = pg_temp.c(1)), 8, 'a merge loses no application');
insert into results select is((select count(*)::int from status_events e join applications a on a.id = e.application_id where a.company_id = pg_temp.c(1)), 8, 'and no history');
insert into results select is((select count(*)::int from companies where id in (pg_temp.c(2), pg_temp.c(3))), 0, 'the other companies are gone');
insert into results select is((select string_agg(other_name, ', ' order by other_name like '%Ltd%' desc) from company_aliases where company_id = pg_temp.c(1)), 'Zzqx Example (Pvt) Ltd., zzqx example pvt', 'their names still work');
insert into results select is((select website || score_paused::text from companies where id = pg_temp.c(1)), 'https://zzqx.exampletrue', 'the website is kept, and so is the pause');
insert into results select is((select count(*)::int from private.reports where company_id = pg_temp.c(1)), 5, 'the reports moved');
insert into results select is((select string_agg(person_code || (private.today() - date_applied)::text, ',' order by person_code) from private.collected_records where company_id = pg_temp.c(1)), 'P145,P245', 'one record for each person');
set local role authenticated;
select admin_pause(pg_temp.c(1), false);
select admin_refresh_scores();
insert into results select is(get_company(pg_temp.c(1)) ->> 'students', '9', '7 students and 2 records, each counted once');
insert into results select is((select string_agg(x ->> 'action', ',') from jsonb_array_elements(admin_history(array[pg_temp.c(1)])) x where x ->> 'action' in ('merged', 'resumed')), 'resumed,merged,merged', 'history');
select admin_check_report((x ->> 'id')::bigint) from jsonb_array_elements(admin_page() -> 'reports') x where x -> 'company' ->> 'name' ~ 'Zzqx';
insert into results select is((select count(*)::int from jsonb_array_elements(admin_page() -> 'reports') x where x::text ~ 'Zzqx'), 0, 'checked reports are gone');
select pg_temp.sign_in(17);
insert into results select is((select count(*)::int from search_companies('zzqx example pvt') where id = pg_temp.c(1)), 1, 'a student finds it by the old name');
insert into results select is((select count(*)::int from applications where company_id = pg_temp.c(4)), 1, 'and still has their own application');
reset role;
insert into companies (id, name) values (pg_temp.c(6), 'Vvpl Rejected');
insert into applications (user_id, company_id, role, date_applied) values ('00000000-0000-4000-8000-000000000017', pg_temp.c(6), 'T', private.today());
set local role authenticated;
select pg_temp.sign_in(20);
select admin_reject_company(pg_temp.c(6));
insert into results select throws_ok('select admin_reject_company(pg_temp.c(1))', 'P0001', 'company_not_found', 'only a new company can be rejected');
insert into results select is(get_company(pg_temp.c(6)), null, 'the admin does not see it');
select pg_temp.sign_in(17);
insert into results select is(get_company(pg_temp.c(6)) ->> 'state', 'rejected', 'the student still does');
reset role;
insert into results select is((select confdeltype::text from pg_constraint where conrelid = 'private.reports'::regclass and confrelid = 'auth.users'::regclass), 'n', 'a deleted account is cleared from its reports');
insert into results select finish();
select coalesce(string_agg(line, E'\n') filter (where line !~ '^(ok|1\.\.)'), 'ALL PASSED') as result, count(*) from results;
rollback;
