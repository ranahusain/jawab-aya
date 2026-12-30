-- Version 2: how many students got a reply from each company.
-- The tables are in the private schema, so nobody can read them directly.
-- The functions below decide what a user may see.

-- Records the admin collected by asking students in person. One row is one
-- student at one company. It has a code such as P1 instead of a name.
create table private.collected_records (
  id bigint generated always as identity primary key,
  company_id uuid not null references public.companies (id),
  person_code text not null
    check (person_code = upper(btrim(person_code)) and char_length(person_code) between 1 and 12),
  date_applied date not null check (date_applied >= date '2000-01-01'),
  replied_on date check (replied_on >= date_applied),
  type public.application_type,
  pay public.pay_type,
  created_at timestamptz not null default now(),
  -- The same student can't count twice for one company.
  unique (company_id, person_code)
);

-- With fewer than 5 students only the number of students is saved.
create table private.company_scores (
  company_id uuid primary key references public.companies (id) on delete cascade,
  students integer not null check (students > 0),
  replied integer check (replied between 0 and students),
  median_days integer check (median_days >= 0),
  internships_paid integer check (internships_paid between 0 and internships_total),
  internships_total integer check (internships_total >= 5),
  refreshed_on date not null default private.today(),
  check (students >= 5 or (replied is null and median_days is null and internships_total is null)),
  check (students < 5 or replied is not null)
);

alter table private.collected_records enable row level security;
alter table private.company_scores enable row level security;
revoke all on private.collected_records, private.company_scores from public, anon, authenticated;

-- Every application that is old enough to count, with the day of the first reply.
create view private.countable_applications as
  select a.company_id, 'user ' || a.user_id as student, a.date_applied, a.created_at,
    a.type, a.pay, reply.happened_on as replied_on
  from public.applications a
  -- A reply before a later "applied" was a mistake that the user corrected.
  left join lateral (
    select e.happened_on, e.id from public.status_events e
    where e.application_id = a.id and not e.cancelled and e.status = 'applied'
    order by e.happened_on desc, e.id desc
    limit 1
  ) applied on true
  left join lateral (
    select e.happened_on from public.status_events e
    where e.application_id = a.id and not e.cancelled
      and e.status in ('replied', 'interview', 'offer', 'rejected')
      and (e.happened_on, e.id) > (applied.happened_on, applied.id)
    order by e.happened_on, e.id
    limit 1
  ) reply on true
  where a.date_applied <= private.today() - 30 and a.status <> 'withdrawn'
  union all
  select r.company_id, 'code ' || r.person_code, r.date_applied, r.created_at,
    r.type, r.pay, r.replied_on
  from private.collected_records r
  where r.date_applied <= private.today() - 30;

revoke all on private.countable_applications from public, anon, authenticated;

create function private.refresh_scores()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('refresh_scores'));
  delete from private.company_scores;

  insert into private.company_scores
    (company_id, students, replied, median_days, internships_paid, internships_total)
  with latest as (
    -- One count for each student: their latest application there.
    select distinct on (v.company_id, v.student) v.*
    from private.countable_applications v
    join public.companies c on c.id = v.company_id and c.status = 'approved'
    order by v.company_id, v.student, v.date_applied desc, v.created_at desc
  ),
  replies as (
    select company_id, count(*) as students, count(replied_on) as replied,
      round((percentile_cont(0.5) within group (order by replied_on - date_applied)
        filter (where replied_on is not null))::numeric)::integer as median_days
    from latest group by company_id
  ),
  answers as (
    -- One answer about pay for each student, "Not sure" left out.
    select distinct on (v.company_id, v.student) v.company_id, v.pay
    from private.countable_applications v
    where v.type = 'internship' and v.pay in ('paid', 'unpaid')
    order by v.company_id, v.student, v.date_applied desc, v.created_at desc
  ),
  internships as (
    select company_id, count(*) filter (where pay = 'paid') as paid, count(*) as total
    from answers group by company_id having count(*) >= 5
  )
  select r.company_id, r.students,
    case when r.students >= 5 then r.replied end,
    -- With one or two replies the wait would point to a person.
    case when r.students >= 5 and r.replied >= 3 then r.median_days end,
    i.paid, i.total
  from replies r left join internships i using (company_id);
end;
$$;

-- What a user may see. A paused score has no numbers at all.
create function private.visible_scores()
returns table (company_id uuid, state text, students integer, replied integer, median_days integer,
  internships_paid integer, internships_total integer, refreshed_on date)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, 'paused', null::integer, null::integer, null::integer, null::integer, null::integer, null::date
  from public.companies c where c.status = 'approved' and c.score_paused
  union all
  select c.id, case when s.students >= 5 then 'open' else 'locked' end, coalesce(s.students, 0),
    s.replied, s.median_days, s.internships_paid, s.internships_total, s.refreshed_on
  from public.companies c left join private.company_scores s on s.company_id = c.id
  where c.status = 'approved' and not c.score_paused
$$;

-- The Companies page.
create function public.list_companies(
  p_search text default null,
  p_city text default null,
  p_paid boolean default false,
  p_scored boolean default false,
  p_sort text default 'name',
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (id uuid, name text, city text, state text, students integer, replied integer,
  median_days integer, internships_paid integer, internships_total integer, applied boolean, total bigint)
language sql
stable
set search_path = ''
as $$
  with input as (
    select nullif(lower(btrim(regexp_replace(left(p_search, 120), '\s+', ' ', 'g'))), '') as text
  )
  select c.id, c.name, c.city, s.state, s.students, s.replied, s.median_days,
    s.internships_paid, s.internships_total,
    exists (select 1 from public.applications a where a.company_id = c.id),
    count(*) over ()
  from public.companies c
  join private.visible_scores() s on s.company_id = c.id
  cross join input i
  where (i.text is null or strpos(lower(c.name), i.text) > 0
      or (char_length(i.text) >= 3 and extensions.word_similarity(i.text, lower(c.name)) >= 0.6)
      or exists (
        select 1 from public.company_aliases x
        where x.company_id = c.id and strpos(lower(x.other_name), i.text) > 0
      ))
    and (p_city is null or c.city = p_city)
    and (not p_paid or s.internships_paid > 0)
    and (not p_scored or s.state = 'open')
  order by
    case when p_sort = 'reply_rate' then s.replied::numeric / s.students end desc nulls last,
    case when p_sort = 'fastest' then s.median_days end asc nulls last,
    lower(c.name), c.city, c.id
  limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0)
$$;

-- For the City filter.
create function public.list_company_cities()
returns setof text
language sql
stable
set search_path = ''
as $$
  select distinct c.city from public.companies c
  where c.status = 'approved' and c.city is not null order by 1
$$;

-- One company, its score, and the user's own latest application there.
create function public.get_company(p_company_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', c.id, 'name', c.name, 'city', c.city, 'website', c.website,
    'state', coalesce(s.state, 'unlisted'), 'students', s.students, 'replied', s.replied,
    'median_days', s.median_days, 'internships_paid', s.internships_paid,
    'internships_total', s.internships_total, 'refreshed_on', s.refreshed_on,
    'own', (
      select jsonb_build_object('id', a.id, 'role', a.role, 'status', a.status, 'date_applied', a.date_applied)
      from public.applications a where a.company_id = c.id
      order by a.date_applied desc, a.created_at desc limit 1
    )
  )
  from public.companies c left join private.visible_scores() s on s.company_id = c.id
  where c.id = p_company_id
$$;

revoke execute on function private.refresh_scores, private.visible_scores from public;
revoke execute on function public.list_companies, public.list_company_cities, public.get_company
  from public, anon;
grant execute on function private.visible_scores, public.list_companies, public.list_company_cities,
  public.get_company to authenticated;

-- Every Monday at 5 minutes past midnight in Pakistan.
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('refresh-scores', '5 19 * * 0', 'select private.refresh_scores()');
select private.refresh_scores();
