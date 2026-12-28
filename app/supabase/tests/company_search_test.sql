-- Company search and repeat checks. Everything is rolled back, so no data stays behind.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(20);
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'ayesha@example.com'),
  ('00000000-0000-4000-8000-00000000000b', 'bilal@example.com');
insert into companies (id, name, city, status) values
  ('00000000-0000-4000-8000-0000000000c1', 'Zztest Systems Limited', 'Lahore', 'approved'),
  ('00000000-0000-4000-8000-0000000000c2', 'Zztest Company B', 'Karachi', 'approved'),
  ('00000000-0000-4000-8000-0000000000c3', 'Zztest Refused', null, 'rejected');
insert into company_aliases (company_id, other_name) values
  ('00000000-0000-4000-8000-0000000000c1', 'Qwk Labs');
set local role anon;
select throws_ok($$select * from search_companies('zztest')$$, '42501', null, 'a visitor can''t search');
select throws_ok($$select * from find_repeat('Dev', p_company_name => 'X')$$, '42501', null, 'a visitor can''t check repeats');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}';
insert into profiles (display_name) values ('Ayesha');
select results_eq($$select name from search_companies('ZZTEST  sys')$$, array['Zztest Systems Limited', 'Zztest Company B'], 'the start of a name comes first');
select results_eq($$select name from search_companies('systems lim')$$, array['Zztest Systems Limited'], 'finds the middle of a name');
select results_eq($$select name from search_companies('Zztest Compny B') limit 1$$, array['Zztest Company B'], 'finds a name with a spelling mistake');
select results_eq($$select name from search_companies('qwk labs')$$, array['Zztest Systems Limited'], 'finds another name');
select is_empty($$select * from search_companies('z')$$, 'one letter finds nothing');
select is_empty($$select * from search_companies('  ')$$, 'spaces find nothing');
select is_empty($$select * from search_companies(null)$$, 'nothing finds nothing');
select is_empty($$select * from search_companies('%%')$$, 'a percent sign is only text');
select is_empty($$select * from search_companies('zztest') where name = 'Zztest Refused'$$, 'a refused company is not shown');
select create_application('Junior developer', p_company_id => '00000000-0000-4000-8000-0000000000c2', p_date_applied => private.today() - 22);
select create_application('Tester', p_company_name => 'Zztest Ayesha New');
select results_eq($$select name from search_companies('zztest ayesha') limit 1$$, array['Zztest Ayesha New'], 'she finds her own new company');
select results_eq($$select company_name, date_applied from find_repeat(' junior  Developer ', '00000000-0000-4000-8000-0000000000c2')$$, $$select 'Zztest Company B'::text, private.today() - 22$$, 'finds the same role');
select results_eq($$select role from find_repeat('Junior web developer', p_company_name => 'zztest  company b')$$, array['Junior developer'], 'finds a similar role by company name');
select is_empty($$select * from find_repeat('QA intern', '00000000-0000-4000-8000-0000000000c2')$$, 'another role is not a repeat');
select is_empty($$select * from find_repeat('Junior developer', '00000000-0000-4000-8000-0000000000c1')$$, 'another company is not a repeat');
select is_empty($$select * from find_repeat('Junior developer')$$, 'no company means no repeat');
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}';
insert into profiles (display_name) values ('Bilal');
select is_empty($$select * from search_companies('zztest ayesha') where name = 'Zztest Ayesha New'$$, 'Bilal can''t find her new company');
select is_empty($$select * from find_repeat('Junior developer', '00000000-0000-4000-8000-0000000000c2')$$, 'Bilal doesn''t see her application');
select is_empty($$select * from find_repeat('Tester', p_company_name => 'Zztest Ayesha New')$$, 'Bilal doesn''t see it by name');
reset role;
select coalesce(string_agg(line, E'\n'), 'ALL PASSED') as result from finish() line;
rollback;
