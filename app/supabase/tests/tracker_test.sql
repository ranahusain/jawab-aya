-- Privacy and rule tests. Everything is rolled back, so no data stays behind.
-- Ayesha and Bilal are made-up students. Sana has not given consent.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(56);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'ayesha@example.com'),
  ('00000000-0000-4000-8000-00000000000b', 'bilal@example.com'),
  ('00000000-0000-4000-8000-00000000000c', 'sana@example.com');
insert into companies (id, name, city, status) values
  ('00000000-0000-4000-8000-0000000000c1', 'Test Approved', 'Lahore', 'approved');
insert into company_aliases (company_id, other_name) values
  ('00000000-0000-4000-8000-0000000000c1', 'Test Approved Ltd');

-- Every table is locked by default
select is(
  (select count(*)::int from pg_class where relnamespace = 'public'::regnamespace
    and relkind = 'r' and not relrowsecurity), 0, 'every table has row-level security');
select is(
  (select count(*)::int from information_schema.role_table_grants
    where table_schema = 'public' and grantee = 'anon'), 0, 'visitors have no table rights');

-- A visitor who is not signed in
set local role anon;
select throws_ok('select * from profiles', '42501', null, 'a visitor can''t read profiles');
select throws_ok('select * from applications', '42501', null, 'a visitor can''t read applications');
select throws_ok('select * from status_events', '42501', null, 'a visitor can''t read history');
select throws_ok('select * from companies', '42501', null, 'a visitor can''t read companies');
select throws_ok('select * from company_aliases', '42501', null, 'a visitor can''t read other names');
select throws_ok($$select create_application('Dev', p_company_name => 'X')$$, '42501', null,
  'a visitor can''t add an application');

-- Ayesha
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}';
select throws_ok($$select create_application('Dev', p_company_name => 'X')$$, 'setup_needed',
  'no application before consent');
select results_eq($$insert into profiles (display_name) values ('Ayesha') returning reminder_days::int$$,
  array[14], 'Ayesha gives consent and gets 14 days');
select ok((select consented_at is not null from profiles), 'the consent time is saved');
select throws_ok($$update profiles set consented_at = now()$$, '42501', null, 'consent time can''t be changed');
select throws_ok($$update profiles set reminder_days = 10$$, '23514', null, 'only 7, 14 or 21 days');
select throws_ok($$update profiles set display_name = '  '$$, '23514', null, 'the name can''t be empty');

create temp table t (k text primary key, v text);
grant all on t to authenticated;
insert into t select 'app', create_application('  React intern ', p_company_name => 'test approved  LTD',
  p_date_applied => private.today() - 20);
select is((select role from applications), 'React intern', 'the role is saved without extra spaces');
select is((select company_id::text from applications), '00000000-0000-4000-8000-0000000000c1',
  'another name finds the approved company');
select results_eq('select status::text, happened_on from status_events',
  $$values ('applied', private.today() - 20)$$, 'the history starts with applied');
insert into t select 'new', create_application('QA intern', p_company_name => 'Ayesha New Co');
select is((select c.status::text from companies c where name = 'Ayesha New Co'), 'pending',
  'a new company is pending');
select is((select date_applied from applications where role = 'QA intern'), private.today(),
  'the date starts as today');
insert into t select 'again', create_application('Tester', p_company_name => 'ayesha new co');
select is((select count(*)::int from companies where lower(name) = 'ayesha new co'), 1,
  'the same new company is not added twice');

-- Dates and values
select throws_ok($$select create_application('Dev', p_company_name => 'X', p_date_applied => private.today() + 1)$$,
  'date_in_future', 'no future application date');
select throws_ok($$select create_application(' ', p_company_name => 'X')$$, '23514', null, 'the role is required');
select throws_ok($$select create_application('Dev', p_company_name => ' ')$$, 'company_required', 'the company is required');
select throws_ok($$select create_application('Dev', p_company_name => 'X', p_job_link => 'javascript:alert(1)')$$,
  '23514', null, 'unsafe links are refused');
select throws_ok(format('select add_status(%L, ''replied'', private.today() + 1)', (select v from t where k = 'app')),
  'date_in_future', 'no future status date');
select throws_ok(format('select add_status(%L, ''replied'', private.today() - 21)', (select v from t where k = 'app')),
  'status_before_application', 'no status before the application');

-- Status, late entries and undo
insert into t select 'interview', add_status((select v::uuid from t where k = 'app'), 'interview',
  private.today() - 5, '2030-01-01 06:00+00');
select is((select status::text from applications where role = 'React intern'), 'interview', 'the status changes');
select is((select interview_at from applications where role = 'React intern'), '2030-01-01 06:00+00'::timestamptz,
  'the interview time is saved');
insert into t select 'replied', add_status((select v::uuid from t where k = 'app'), 'replied', private.today() - 8);
select is((select status::text from applications where role = 'React intern'), 'interview',
  'an older entry added later doesn''t replace the newer status');
select throws_ok($$update applications set date_applied = private.today() - 6 where role = 'React intern'$$,
  'date_after_status', 'the application date can''t pass a status');
update applications set date_applied = private.today() - 10 where role = 'React intern';
select is((select min(happened_on) from status_events where application_id = (select v::uuid from t where k = 'app')),
  private.today() - 10, 'the first entry moves with the application date');
select is(undo_status((select v::bigint from t where k = 'interview'))::text, 'replied', 'undo brings back the old status');
select throws_ok(format('select undo_status(%s)', (select v from t where k = 'interview')), 'status_not_found',
  'the same undo can''t run twice');
select throws_ok($$select undo_status((select min(id) from status_events))$$, 'first_status_stays',
  'the first entry can''t be undone');
select throws_ok($$update applications set status = 'offer'$$, '42501', null, 'the status can''t be written directly');
select throws_ok($$update status_events set cancelled = false$$, '42501', null, 'the history can''t be rewritten');
select throws_ok($$update companies set status = 'approved'$$, '42501', null, 'a student can''t approve a company');
select throws_ok($$insert into companies (name) values ('X')$$, '42501', null, 'a student can''t add a company directly');

-- Bilal tries to reach Ayesha's data
insert into t select 'newco', id::text from companies where name = 'Ayesha New Co';
insert into t select 'event', min(id)::text from status_events;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}';
insert into profiles (display_name) values ('Bilal');
select results_eq('select display_name from profiles', array['Bilal'], 'Bilal sees only his profile');
select is_empty('select * from applications', 'Bilal can''t read her applications');
select is_empty('select * from status_events', 'Bilal can''t read her history');
select results_eq('select name from companies', array['Test Approved'], 'Bilal can''t see her new company');
select is_empty($$update applications set notes = 'x' returning id$$, 'Bilal can''t change her applications');
select is_empty('delete from applications returning id', 'Bilal can''t delete her applications');
select throws_ok(format('select add_status(%L, ''offer'')', (select v from t where k = 'app')),
  'application_not_found', 'Bilal can''t change her status');
select throws_ok(format('insert into status_events (application_id, status, happened_on) values (%L, ''offer'', private.today())',
  (select v from t where k = 'app')), '42501', null, 'Bilal can''t add to her history directly');
select throws_ok(format('select undo_status(%s)', (select v from t where k = 'replied')), 'status_not_found',
  'Bilal can''t undo her status');
select throws_ok(format('select create_application(''Dev'', p_company_id => %L)', (select v from t where k = 'newco')),
  'company_not_found', 'Bilal can''t use her new company');
select throws_ok($$insert into applications (user_id, company_id, role, date_applied) values
  ('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-0000000000c1', 'Dev', private.today())$$,
  '42501', null, 'Bilal can''t add an application in her name');

-- Daily limit
select create_application('Role ' || n, p_company_id => '00000000-0000-4000-8000-0000000000c1')
  from generate_series(1, 30) n;
select throws_ok($$select create_application('Role 31', p_company_id => '00000000-0000-4000-8000-0000000000c1')$$,
  'daily_limit', 'no more than 30 a day');

-- Her data is still complete
reset role;
select is((select count(*)::int from applications where user_id = '00000000-0000-4000-8000-00000000000a'
  and notes is null), 3, 'her 3 applications are unchanged');

-- Moving away from a pending company, and deleting an account
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}';
delete from applications where role = 'Tester';
select change_company((select v::uuid from t where k = 'new'), p_company_name => 'Second New Co');
reset role;
select is((select array_agg(name order by name) from companies
  where name in ('Ayesha New Co', 'Second New Co')), array['Second New Co'], 'an unused pending company is removed');
delete from auth.users where id = '00000000-0000-4000-8000-00000000000a';
select is((select count(*)::int from profiles where display_name = 'Ayesha'), 0, 'the profile is deleted');
select is((select count(*)::int from applications where user_id = '00000000-0000-4000-8000-00000000000a'), 0,
  'the applications are deleted');
select is((select count(*)::int from status_events where application_id = (select v::uuid from t where k = 'app')), 0,
  'the history is deleted');
select is((select count(*)::int from companies where name = 'Second New Co'), 0, 'her pending company is deleted');

select coalesce(string_agg(line, E'\n'), 'ALL PASSED') as result from finish() line;
rollback;
