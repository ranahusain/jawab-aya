-- "Delete my account" also removes sign-in records. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(5);
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'ayesha@example.com'),
  ('00000000-0000-4000-8000-00000000000b', 'bilal@example.com');
insert into auth.flow_state (id, user_id, provider_type, authentication_method) values
  (gen_random_uuid(), '00000000-0000-4000-8000-00000000000a', 'google', 'oauth'),
  (gen_random_uuid(), '00000000-0000-4000-8000-00000000000b', 'google', 'oauth');
set local role authenticated;
select throws_ok($$select private.delete_account()$$, 'not_signed_in', 'it still needs a user');
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}';
select lives_ok($$select delete_account('DELETE')$$, 'Ayesha deletes her account');
reset role;
select is_empty($$select 1 from auth.users where email = 'ayesha@example.com'$$, 'her login is gone');
select is_empty($$select 1 from auth.flow_state where user_id = '00000000-0000-4000-8000-00000000000a'$$, 'her sign-in records are gone');
select isnt_empty($$select 1 from auth.flow_state where user_id = '00000000-0000-4000-8000-00000000000b'$$, 'Bilal''s stay');
select coalesce(string_agg(line, E'\n'), 'ALL PASSED') as result from finish() line;
rollback;
