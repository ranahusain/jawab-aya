-- Reply scores. Everything is rolled back, so no data stays behind.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
create temp table results (line text);
grant all on results to anon, authenticated;
insert into results select plan(30);

insert into auth.users (id, email)
  select ('00000000-0000-4000-8000-0000000000' || n)::uuid, 'test' || n || '@example.com'
  from generate_series(10, 21) n;
insert into profiles (user_id, display_name)
  select id, 'Test' from auth.users where id::text like '00000000-0000-4000-8000-0000000000%';
insert into companies (id, name, city, status)
  select ('00000000-0000-4000-9000-00000000000' || n)::uuid, 'Zztest ' || n, 'Zzcity', 'approved'
  from generate_series(1, 8) n;

-- Student s applied to company c, and maybe got a reply after some days.
create function pg_temp.apply(c integer, s integer, days_ago integer, reply_after integer default null,
  p_type application_type default null, p_pay pay_type default null, p_reply application_status default 'replied')
returns uuid language plpgsql as $$
declare v uuid;
begin
  insert into public.applications (user_id, company_id, role, date_applied, type, pay)
  values (('00000000-0000-4000-8000-0000000000' || (s + 9))::uuid,
    ('00000000-0000-4000-9000-00000000000' || c)::uuid, 'Tester', private.today() - days_ago, p_type, p_pay)
  returning id into v;
  if reply_after is not null then
    insert into public.status_events (application_id, status, happened_on)
    values (v, p_reply, private.today() - days_ago + reply_after);
  end if;
  return v;
end $$;
create function pg_temp.score(c integer) returns private.company_scores language sql as
  $$ select s from private.company_scores s where company_id = ('00000000-0000-4000-9000-00000000000' || c)::uuid $$;

-- 1: the example. 4 of 10, waits 9, 11, 13 and 60 days, 3 of 5 internships paid.
select pg_temp.apply(1, 1, 90, 9, 'internship', 'paid'), pg_temp.apply(1, 2, 90, 11, 'internship', 'paid', 'rejected'),
  pg_temp.apply(1, 3, 90, 13, 'internship', 'paid', 'interview'), pg_temp.apply(1, 4, 90, 60, 'internship', 'unpaid', 'offer'),
  pg_temp.apply(1, 5, 90, null, 'internship', 'unpaid'), pg_temp.apply(1, 6, 90, null, 'internship', 'not_sure'),
  pg_temp.apply(1, 7, 90, null, 'job', 'paid'), pg_temp.apply(1, 8, 90), pg_temp.apply(1, 9, 90), pg_temp.apply(1, 10, 90);
-- 2: only 4 students.
select pg_temp.apply(2, s, 40, 5) from generate_series(1, 4) s;
-- 3: 5 students, one of them exactly 30 days ago. A sixth is one day too new.
select pg_temp.apply(3, s, 40, 5) from generate_series(1, 4) s;
select pg_temp.apply(3, 5, 30), pg_temp.apply(3, 6, 29, 2);
-- 4: the same student twice (the later one without a reply counts), and one who withdrew.
select pg_temp.apply(4, s, 60, 10) from generate_series(2, 5) s;
select pg_temp.apply(4, 1, 80, 3), pg_temp.apply(4, 1, 50);
select pg_temp.apply(4, 6, 60, 4, null, null, 'withdrawn');
-- 5: an undone reply, and a reply that was corrected with a later "applied".
select pg_temp.apply(5, s, 60, 7) from generate_series(1, 5) s;
update status_events e set cancelled = true from applications a
  where a.id = e.application_id and e.status = 'replied'
    and a.company_id = '00000000-0000-4000-9000-000000000005' and a.user_id = '00000000-0000-4000-8000-000000000010';
insert into status_events (application_id, status, happened_on)
  select id, 'applied', private.today() - 40 from applications
  where company_id = '00000000-0000-4000-9000-000000000005' and user_id = '00000000-0000-4000-8000-000000000011';
-- 6: only two replies, so no waiting time.
select pg_temp.apply(6, s, 60, case when s < 3 then 7 end) from generate_series(1, 6) s;
-- 7: 4 students from the app and 2 collected records, one of them too new.
select pg_temp.apply(7, s, 60, 7) from generate_series(1, 4) s;
insert into private.collected_records (company_id, person_code, date_applied, replied_on) values
  ('00000000-0000-4000-9000-000000000007', 'P1', private.today() - 45, private.today() - 5),
  ('00000000-0000-4000-9000-000000000007', 'P2', private.today() - 3, null);
-- 8: nobody.

select private.refresh_scores();
insert into results select is((pg_temp.score(1)).students, 10, 'example: 10 students');
insert into results select is((pg_temp.score(1)).replied, 4, 'example: 4 got a reply, a rejection counts');
insert into results select is((pg_temp.score(1)).median_days, 12, 'example: 12 days, one late reply changes nothing');
insert into results select is((pg_temp.score(1)).internships_paid, 3, 'example: 3 paid');
insert into results select is((pg_temp.score(1)).internships_total, 5, 'example: of 5, without "Not sure" and jobs');
insert into results select is((pg_temp.score(2)).students, 4, '4 students: only the number is saved');
insert into results select is((pg_temp.score(2)).replied, null, '4 students: no result is saved');
insert into results select is((pg_temp.score(3)).students, 5, 'day 30 counts and day 29 does not');
insert into results select is((pg_temp.score(3)).replied, 4, '5 students: open');
insert into results select is((pg_temp.score(3)).internships_total, null, 'no internships: nothing about pay');
insert into results select is((pg_temp.score(4)).students, 5, 'the same student counts once, withdrawn not at all');
insert into results select is((pg_temp.score(4)).replied, 4, 'and the latest application is the one that counts');
insert into results select is((pg_temp.score(5)).replied, 3, 'undone and corrected replies don''t count');
insert into results select is((pg_temp.score(5)).median_days, 7, 'an odd number of replies');
insert into results select is((pg_temp.score(6)).replied, 2, 'two replies are shown');
insert into results select is((pg_temp.score(6)).median_days, null, 'but not how long two people waited');
insert into results select is((pg_temp.score(7)).students, 5, 'a collected record counts as one student');
insert into results select is((pg_temp.score(7)).replied, 5, 'with its reply');
insert into results select throws_ok($$insert into private.collected_records (company_id, person_code, date_applied)
  values ('00000000-0000-4000-9000-000000000007', 'P1', private.today() - 45)$$, '23505', null, 'the same code can''t count twice');
insert into results select is((pg_temp.score(8)).students, null, 'nobody applied: no score row');

update companies set score_paused = true where name = 'Zztest 3';
set local role anon;
insert into results select throws_ok($$select * from list_companies()$$, '42501', null, 'a visitor sees nothing');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000010","role":"authenticated"}';
insert into results select throws_ok($$select * from private.company_scores$$, '42501', null, 'the table is closed');
insert into results select throws_ok($$select * from private.collected_records$$, '42501', null, 'so are the collected records');
insert into results select throws_ok($$select * from private.countable_applications$$, '42501', null, 'and the applications behind the scores');
insert into results select throws_ok($$select private.refresh_scores()$$, '42501', null, 'a user can''t start the calculation');
insert into results select is((select string_agg(name || ' ' || replied || '/' || students, ', ')
  from list_companies('zztest', p_scored => true, p_sort => 'fastest')),
  'Zztest 5 3/5, Zztest 7 5/5, Zztest 4 4/5, Zztest 1 4/10, Zztest 6 2/6', 'filter and sort');
insert into results select is((select state || coalesce(students::text, '') || coalesce(replied::text, '')
  from list_companies('zztest 3') where name = 'Zztest 3'), 'paused', 'a paused score has no numbers');
insert into results select is((select concat_ws(' ', name, applied, total)
  from list_companies('zztest', p_city => 'Zzcity', p_limit => 1, p_offset => 7)),
  'Zztest 8 f 8', 'pages, and where the user applied');
insert into results select is(get_company('00000000-0000-4000-9000-000000000004') #>> '{own,date_applied}',
  (private.today() - 50)::text, 'the page shows the user''s own latest application');
insert into results select is(get_company('00000000-0000-4000-9000-000000000002') ->> 'state', 'locked', 'the page of a locked score');
reset role;
insert into results select finish();
select coalesce(string_agg(line, E'\n') filter (where line !~ '^(ok|1\.\.)'), 'ALL PASSED') as result from results;
rollback;
