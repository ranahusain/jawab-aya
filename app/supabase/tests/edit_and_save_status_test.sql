-- Editing and "Update status". Everything is rolled back, so no data stays behind.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(24);
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'ayesha@example.com'),
  ('00000000-0000-4000-8000-00000000000b', 'bilal@example.com');
insert into companies (id, name, status) values ('00000000-0000-4000-8000-0000000000c1', 'Zztest Approved', 'approved');
create temp table made (name text, id uuid);
grant all on made to authenticated;
set local role anon;
select throws_ok($$select update_application(gen_random_uuid(), 'x', '2026-01-01')$$, '42501', null, 'a visitor can''t edit');
select throws_ok($$select save_status(gen_random_uuid(), 'offer')$$, '42501', null, 'a visitor can''t change a status');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}';
insert into profiles (display_name) values ('Ayesha');
insert into made select 'one', create_application('React intern', p_company_name => 'zztest one', p_date_applied => private.today() - 20, p_notes => 'old', p_type => 'job');
create temp view one as select a.*, c.name as company from applications a join companies c on c.id = a.company_id where a.id = (select id from made where name = 'one');

select update_application((select id from made), ' React developer ', private.today() - 21, null, 'Zztest One', p_source => 'email', p_cv_label => 'CV v2');
select results_eq($$select role, date_applied, source::text, cv_label from one$$, $$select 'React developer', private.today() - 21, 'email', 'CV v2'$$, 'saves the new values');
select results_eq($$select notes, type::text from one$$, $$select null::text, null::text$$, 'empty values clear the old ones');
select results_eq($$select company from one$$, array['Zztest One'], 'capital letters can be fixed');
select results_eq($$select happened_on from status_events where application_id = (select id from made)$$, $$select private.today() - 21$$, 'the first entry follows the date');
select update_application((select id from made), 'React developer', private.today() - 21, null, 'Zztest Two');
select results_eq($$select company from one$$, array['Zztest Two'], 'the company can change');
select is_empty($$select 1 from companies where name = 'Zztest One'$$, 'the old unused company is gone');
select update_application((select id from made), 'React developer', private.today() - 21, null, 'ZZTEST approved');
select results_eq($$select company from one$$, array['Zztest Approved'], 'an approved name keeps its own letters');
select throws_ok($$select update_application((select id from made), 'x', private.today() + 1, null, 'Zztest Two')$$, 'date_in_future');
select throws_ok($$select update_application((select id from made), 'x', private.today(), null, '  ')$$, 'company_required');

select results_eq($$select event_id is not null, current_status::text from save_status((select id from made), 'interview', private.today() - 5, '2026-12-29 11:00+05', true)$$, $$select true, 'interview'$$, 'adds a status');
select results_eq($$select interview_at from one$$, array['2026-12-29 06:00+00'::timestamptz], 'keeps the exact interview time');
select results_eq($$select event_id is null, current_status::text from save_status((select id from made), 'interview', private.today() - 5, '2026-12-30 09:30+05', true)$$, $$select true, 'interview'$$, 'a new time adds no entry');
select results_eq($$select interview_at from one$$, array['2026-12-30 04:30+00'::timestamptz], 'but the time is new');
select results_eq($$select current_status::text from save_status((select id from made), 'replied', private.today() - 9)$$, array['interview'], 'an older status doesn''t replace the current one');
select results_eq($$select count(*) from status_events where application_id = (select id from made)$$, array[3::bigint], 'but it is in the history');
select throws_ok($$select update_application((select id from made), 'x', private.today() - 6, null, 'Zztest Two')$$, 'date_after_status');
select throws_ok($$select save_status((select id from made), 'offer', private.today() - 30)$$, 'status_before_application');
select results_eq($$select current_status::text from save_status((select id from made), 'offer')$$, array['offer'], 'uses today without a date');
select results_eq($$select interview_at from one$$, array['2026-12-30 04:30+00'::timestamptz], 'another status keeps the interview time');

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}';
insert into profiles (display_name) values ('Bilal');
select throws_ok($$select update_application((select id from made), 'x', private.today(), null, 'X')$$, 'application_not_found');
select throws_ok($$select save_status((select id from made), 'offer')$$, 'application_not_found');
select private.fix_company_letters('00000000-0000-4000-8000-0000000000c1', 'ZZTEST APPROVED');
select results_eq($$select name from companies where id = '00000000-0000-4000-8000-0000000000c1'$$, array['Zztest Approved'], 'nobody can change an approved name');
reset role;
select coalesce(string_agg(line, E'\n'), 'ALL PASSED') as result from finish() line;
rollback;
