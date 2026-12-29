-- "Give feedback" on Home, in Settings and in the demo. It needs no login.

-- Nobody can read this through the app or its public key. It has no user and
-- no time of day, so feedback without a contact stays anonymous.
create table private.feedback (
  id bigint generated always as identity primary key,
  sent_on date not null default private.today(),
  rating text not null check (rating in ('easy', 'okay', 'confusing')),
  message text check (char_length(message) between 1 and 1000),
  contact text check (char_length(contact) between 1 and 100),
  from_demo boolean not null
);

create index feedback_sent_on_idx on private.feedback (sent_on);
alter table private.feedback enable row level security;
revoke all on private.feedback from public, anon, authenticated;

create function private.send_feedback(p_rating text, p_message text, p_contact text, p_from_demo boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- One at a time, so many calls at once can't get past the limit.
  perform pg_advisory_xact_lock(hashtext('send_feedback'));
  -- Anyone can send feedback, so this keeps a spammer from filling the database.
  if (select count(*) from private.feedback
      where sent_on = private.today()) >= 200 then
    raise exception 'feedback_limit';
  end if;
  insert into private.feedback (rating, message, contact, from_demo)
  values (p_rating, nullif(btrim(p_message), ''), nullif(btrim(p_contact), ''), p_from_demo);
end;
$$;

create function public.send_feedback(
  p_rating text,
  p_message text default null,
  p_contact text default null,
  p_from_demo boolean default false
)
returns void
language sql
set search_path = ''
as $$
  select private.send_feedback(p_rating, p_message, p_contact, p_from_demo);
$$;

revoke execute on function private.send_feedback from public;
revoke execute on function public.send_feedback from public;
-- The backend always sends it as a visitor, never as a user.
grant usage on schema private to anon;
grant execute on function private.send_feedback, public.send_feedback to anon;
