-- The Home page. Everything is rolled back, so no data stays behind.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(22);
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'ayesha@example.com'),
  ('00000000-0000-4000-8000-00000000000b', 'bilal@example.com');
create function pg_temp.app(p_role text) returns uuid language sql as $$ select id from public.applications where role = p_role $$;
set local role anon;
select throws_ok($$select home_page()$$, '42501', null, 'a visitor can''t open Home');
select throws_ok($$select ask_again_later('00000000-0000-4000-8000-000000000001')$$, '42501', null, 'a visitor can''t answer');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}';
insert into profiles (display_name) values ('Ayesha');
select is(home_page(), '{"sent":0,"replies":0,"interviews":0,"waiting":0,"sources":[],"next_interview":null,"questions":0,"question":null,"latest":[]}'::jsonb, 'a new user has nothing');
-- The same five applications as in the design.
select create_application('Backend developer', p_company_name => 'Zztest E', p_date_applied => private.today() - 5, p_source => 'company_website');
select create_application('QA intern', p_company_name => 'Zztest C', p_date_applied => private.today() - 17, p_source => 'email');
select create_application('Junior developer', p_company_name => 'Zztest B', p_date_applied => private.today() - 22, p_source => 'rozee');
select create_application('React intern', p_company_name => 'Zztest A', p_date_applied => private.today() - 24, p_source => 'linkedin');
select create_application('Frontend intern', p_company_name => 'Zztest D', p_date_applied => private.today() - 37, p_source => 'linkedin');
select save_status(pg_temp.app('QA intern'), 'rejected', private.today() - 3);
select save_status(pg_temp.app('React intern'), 'interview', private.today() - 11, now() + interval '2 days', true);
select save_status(pg_temp.app('Frontend intern'), 'no_reply', private.today() - 7);

select is(home_page() - array['sources','next_interview','question','latest'], '{"sent":5,"replies":2,"interviews":1,"waiting":2,"questions":1}'::jsonb, 'the totals of the design');
select is(home_page() -> 'sources', '[{"source":"linkedin","sent":2,"replies":1},{"source":"email","sent":1,"replies":1},{"source":"rozee","sent":1,"replies":0},{"source":"company_website","sent":1,"replies":0}]'::jsonb, 'the chart of the design');
select is((home_page() ->> 'waiting')::bigint, (select count(*) from list_applications(p_status => 'applied')), 'waiting matches the list');
select is((home_page() ->> 'sent')::bigint, (select max(total) from list_applications()), 'sent matches the list');
select is(home_page() #>> '{next_interview,company_name}', 'Zztest A', 'the next interview');
select is(home_page() #>> '{question,company_name}', 'Zztest B', 'asks after 14 quiet days');
select is((home_page() #>> '{latest,0,company_name}') || (home_page() #>> '{latest,2,company_name}'), 'Zztest EZztest B', 'the latest first');
select is(jsonb_array_length(home_page() -> 'latest'), 3, 'only three of them');

select is(ask_again_later(pg_temp.app('Junior developer')), private.today() + 14, '"Not yet" waits 14 days more');
select is(home_page() ->> 'questions', '0', 'and the question is gone');
update applications set ask_again_on = private.today() where id = pg_temp.app('Junior developer');
select is(home_page() ->> 'questions', '1', 'it comes back on that day');
update profiles set reminder_days = 7;
select create_application('Tester', p_company_name => 'Zztest F', p_date_applied => private.today() - 30);
select is((home_page() ->> 'questions') || (home_page() #>> '{question,company_name}'), '2Zztest F', 'the longest wait comes first');
select is(ask_again_later(pg_temp.app('Tester')), private.today() + 7, 'uses the user''s own reminder days');

select save_status(pg_temp.app('React intern'), 'interview', private.today() - 11, now() - interval '2 hours', true);
select is(home_page() -> 'next_interview', 'null'::jsonb, 'an old interview is not next');
select save_status(pg_temp.app('React intern'), 'rejected');
select is(home_page() ->> 'interviews', '1', 'an interview counts after a rejection');
select save_status(pg_temp.app('QA intern'), 'withdrawn');
select save_status(pg_temp.app('Tester'), 'withdrawn');
select is(home_page() ->> 'replies', '2', 'a reply counts after withdrawing, but only a real one');

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}';
insert into profiles (display_name) values ('Bilal');
select is(home_page() ->> 'sent', '0', 'Bilal doesn''t see her applications');
reset role;
select set_config('test.id', (select a.id::text from applications a join companies c on c.id = a.company_id where c.name = 'Zztest B'), true);
set local role authenticated;
select throws_ok($$select ask_again_later(current_setting('test.id')::uuid)$$, 'application_not_found', 'Bilal can''t answer for her');
select throws_ok($$select ask_again_later('00000000-0000-4000-8000-000000000001')$$, 'application_not_found', 'an unknown application');
reset role;
select coalesce(string_agg(line, E'\n'), 'ALL PASSED') as result from finish() line;
rollback;
