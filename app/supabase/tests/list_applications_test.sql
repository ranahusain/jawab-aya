-- The list on "My applications". Everything is rolled back, so no data stays behind.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(18);
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'ayesha@example.com'),
  ('00000000-0000-4000-8000-00000000000b', 'bilal@example.com');
set local role anon;
select throws_ok($$select * from list_applications()$$, '42501', null, 'a visitor can''t list');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}';
insert into profiles (display_name) values ('Ayesha');
select is_empty($$select * from list_applications()$$, 'a new user has nothing');
select create_application('Backend developer', p_company_name => 'Zztest E', p_date_applied => private.today() - 5, p_source => 'company_website');
select create_application('QA intern', p_company_name => 'Zztest C', p_date_applied => private.today() - 17, p_source => 'email');
select create_application('Junior developer', p_company_name => 'Zztest B', p_date_applied => private.today() - 22, p_source => 'rozee');
select create_application('100% remote tester', p_company_name => 'Zztest D', p_date_applied => private.today() - 37);
select add_status((select id from applications where role = 'QA intern'), 'rejected', private.today() - 3);

select results_eq($$select company_name from list_applications()$$, array['Zztest E','Zztest C','Zztest B','Zztest D'], 'newest first');
select results_eq($$select company_name from list_applications(p_oldest_first => true)$$, array['Zztest D','Zztest B','Zztest C','Zztest E'], 'oldest first');
select results_eq($$select distinct total from list_applications(p_limit => 2)$$, array[4::bigint], 'the total counts every match');
select results_eq($$select company_name from list_applications(p_limit => 2, p_offset => 2)$$, array['Zztest B','Zztest D'], 'the second page');
select results_eq($$select company_name from list_applications('DEVELOPER')$$, array['Zztest E','Zztest B'], 'finds a role');
select results_eq($$select company_name from list_applications(' zztest   b ')$$, array['Zztest B'], 'finds a company');
select results_eq($$select company_name from list_applications('%')$$, array['Zztest D'], 'a percent sign is only text');
select results_eq($$select count(*) from list_applications('  ')$$, array[4::bigint], 'an empty search shows everything');
select results_eq($$select company_name from list_applications(p_status => 'rejected')$$, array['Zztest C'], 'filters by status');
select results_eq($$select status_on from list_applications(p_status => 'rejected')$$, $$select private.today() - 3$$, 'has the date of the status');
select results_eq($$select company_name from list_applications(p_source => 'rozee')$$, array['Zztest B'], 'filters by source');
select results_eq($$select company_name from list_applications(p_from => private.today() - 17)$$, array['Zztest E','Zztest C'], 'filters by a first date');
select results_eq($$select company_name from list_applications(p_until => private.today() - 22)$$, array['Zztest B','Zztest D'], 'filters by a last date');
select is_empty($$select * from list_applications('developer', 'rejected')$$, 'filters work together');
select undo_status((select max(e.id) from status_events e join applications a on a.id = e.application_id where a.role = 'QA intern'));
select results_eq($$select status::text, status_on from list_applications('qa')$$, $$select 'applied', private.today() - 17$$, 'undo brings back the old status and date');

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}';
insert into profiles (display_name) values ('Bilal');
select is_empty($$select * from list_applications()$$, 'Bilal doesn''t see her applications');
reset role;
select coalesce(string_agg(line, E'\n'), 'ALL PASSED') as result from finish() line;
rollback;
