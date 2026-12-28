-- The Home page.

-- Everything on Home in one answer, only about the user's own applications.
create function public.home_page()
returns jsonb
language sql
stable
set search_path = ''
as $$
  with apps as (
    select a.id, a.role, c.name as company_name, a.date_applied, a.source, a.status,
      a.interview_at, a.ask_again_on,
      -- A reply still counts after the user withdraws.
      a.status in ('replied', 'interview', 'offer', 'rejected') or (
        a.status = 'withdrawn' and exists (
          select 1 from public.status_events e
          where e.application_id = a.id and not e.cancelled
            and e.status in ('replied', 'interview', 'offer', 'rejected')
        )
      ) as has_reply,
      -- An interview still counts after its result.
      a.status = 'interview' or (
        a.status in ('offer', 'rejected', 'withdrawn') and exists (
          select 1 from public.status_events e
          where e.application_id = a.id and not e.cancelled and e.status = 'interview'
        )
      ) as had_interview
    from public.applications a
    join public.companies c on c.id = a.company_id
  ),
  -- Quiet for the reminder days, or for as long again after "Not yet".
  questions as (
    select a.* from apps a
    cross join public.profiles p
    where a.status = 'applied'
      and coalesce(a.ask_again_on, a.date_applied + p.reminder_days) <= private.today()
  ),
  sources as (
    select a.source, count(*) as sent, count(*) filter (where a.has_reply) as replies
    from apps a
    where a.source is not null
    group by a.source
  )
  select jsonb_build_object(
    'sent', (select count(*) from apps),
    'replies', (select count(*) from apps where has_reply),
    'interviews', (select count(*) from apps where had_interview),
    'waiting', (select count(*) from apps where status = 'applied'),
    'sources', (
      select coalesce(
        jsonb_agg(to_jsonb(s) order by s.sent desc, s.replies desc, s.source), '[]'::jsonb
      ) from sources s
    ),
    -- It stays for an hour after the start.
    'next_interview', (
      select jsonb_build_object('id', a.id, 'role', a.role, 'company_name', a.company_name,
        'interview_at', a.interview_at)
      from apps a
      where a.status = 'interview' and a.interview_at > now() - interval '1 hour'
      order by a.interview_at, a.id
      limit 1
    ),
    'questions', (select count(*) from questions),
    -- The longest wait comes first.
    'question', (
      select jsonb_build_object('id', q.id, 'role', q.role, 'company_name', q.company_name,
        'date_applied', q.date_applied, 'source', q.source)
      from questions q
      order by q.date_applied, q.id
      limit 1
    ),
    'latest', (
      select coalesce(jsonb_agg(to_jsonb(l) order by l.place), '[]'::jsonb)
      from public.list_applications(p_limit => 3) with ordinality as l (id, role, company_name,
        company_city, date_applied, source, status, status_on, interview_at, total, place)
    )
  )
$$;

-- "Not yet". Asks again after the same number of days, and returns that date.
create function public.ask_again_later(p_application_id uuid)
returns date
language plpgsql
set search_path = ''
as $$
declare
  v_date date;
begin
  update public.applications a
  set ask_again_on = private.today() + p.reminder_days
  from public.profiles p
  where a.id = p_application_id and p.user_id = a.user_id
  returning a.ask_again_on into v_date;
  if v_date is null then
    raise exception 'application_not_found';
  end if;
  return v_date;
end;
$$;

revoke execute on function public.home_page, public.ask_again_later from public, anon;
grant execute on function public.home_page, public.ask_again_later to authenticated;
