-- "Give feedback". Everything is rolled back, so no data stays behind.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(13);
create temp table before_test as select count(*) as rows from private.feedback;
grant select on before_test to anon;
set local role anon;
select lives_ok($$select send_feedback('easy')$$, 'a choice alone is enough');
select lives_ok($$select send_feedback('confusing', '  Where is Undo?  ', ' ', true)$$, 'a visitor can write a message');
select throws_ok($$select send_feedback('great')$$, '23514', null, 'the choice must be one of three');
select throws_ok($$select send_feedback(null)$$, '23502', null, 'the choice is needed');
select throws_ok($$select send_feedback('easy', repeat('a', 1001))$$, '23514', null, 'a very long message is refused');
select throws_ok($$select send_feedback('easy', null, repeat('a', 101))$$, '23514', null, 'a very long contact is refused');
select throws_ok($$select * from private.feedback$$, '42501', null, 'a visitor can''t read feedback');
select throws_ok($$insert into private.feedback (rating, from_demo) values ('easy', false)$$, '42501', null, 'or skip the function');
select throws_ok($$select private.delete_account()$$, '42501', null, 'or use the other private functions');
set local role authenticated;
select throws_ok($$select * from private.feedback$$, '42501', null, 'a signed-in user can''t read it either');
reset role;
select is((select count(*) from private.feedback), (select rows + 2 from before_test), 'two were saved');
select results_eq(
  $$select message, contact, from_demo from private.feedback order by id desc limit 1$$,
  $$values ('Where is Undo?'::text, null::text, true)$$, 'the text is trimmed and an empty contact stays empty');
insert into private.feedback (rating, from_demo) select 'easy', false from generate_series(1, 200);
set local role anon;
select throws_ok($$select send_feedback('easy')$$, 'feedback_limit', 'there is a daily limit');
reset role;
select coalesce(string_agg(line, E'\n'), 'ALL PASSED') as result from finish() line;
rollback;
