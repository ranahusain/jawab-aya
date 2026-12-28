-- "Delete my account". Everything is rolled back, so no data stays behind.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(14);
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'ayesha@example.com'),
  ('00000000-0000-4000-8000-00000000000b', 'bilal@example.com');
set local role anon;
select throws_ok($$select delete_account('DELETE')$$, '42501', null, 'a visitor can''t use it');
set local role authenticated;
select throws_ok($$select private.delete_account()$$, 'not_signed_in', 'it needs a user');
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}';
insert into profiles (display_name) values ('Bilal');
select create_application('Tester', p_company_name => 'Zztest Bilal');
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}';
insert into profiles (display_name) values ('Ayesha');
select create_application('React intern', p_company_name => 'Zztest Ayesha');
select create_application('QA intern', p_company_name => 'Zztest Ayesha');
select save_status((select id from applications where role = 'QA intern'), 'replied');
reset role;
create temp table before_test as
  select (select count(*) from auth.users) as users, (select count(*) from profiles) as profiles,
    (select count(*) from applications) as applications, (select count(*) from status_events) as events,
    (select count(*) from companies) as companies;
set local role authenticated;
select throws_ok($$select delete_account('delete')$$, 'not_confirmed', 'the word must be exact');
select throws_ok($$select delete_account(null)$$, 'not_confirmed', 'the word can''t be empty');
select is((select count(*) from applications), 2::bigint, 'nothing is gone yet');
select lives_ok($$select delete_account('DELETE')$$, 'Ayesha deletes her account');
select is((select count(*) from profiles), 0::bigint, 'she sees no profile');
select throws_ok($$insert into profiles (display_name) values ('Again')$$, '23503', null, 'her old login can''t start again');
reset role;
select is((select count(*) from auth.users), (select users - 1 from before_test), 'only her login is gone');
select is((select count(*) from profiles), (select profiles - 1 from before_test), 'only her profile');
select is((select count(*) from applications), (select applications - 2 from before_test), 'only her two applications');
select is((select count(*) from status_events), (select events - 3 from before_test), 'only their history');
select is((select count(*) from companies), (select companies - 1 from before_test), 'and the company only she used');
select isnt_empty($$select 1 from applications a join companies c on c.id = a.company_id where c.name = 'Zztest Bilal'$$, 'Bilal keeps his list');
select coalesce(string_agg(line, E'\n'), 'ALL PASSED') as result from finish() line;
rollback;
