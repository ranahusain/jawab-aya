-- The list on "My applications".

-- One page of the user's own applications, with search, filters and sorting.
-- total is the number that match, on every row.
create function public.list_applications(
  p_search text default null,
  p_status public.application_status default null,
  p_source public.application_source default null,
  p_from date default null,
  p_until date default null,
  p_oldest_first boolean default false,
  p_offset integer default 0,
  p_limit integer default 20
)
returns table (
  id uuid,
  role text,
  company_name text,
  company_city text,
  date_applied date,
  source public.application_source,
  status public.application_status,
  status_on date,
  interview_at timestamptz,
  total bigint
)
language sql
stable
set search_path = ''
as $$
  with input as (
    select lower(btrim(regexp_replace(left(p_search, 120), '\s+', ' ', 'g'))) as text
  )
  select a.id, a.role, c.name, c.city, a.date_applied, a.source, a.status,
    (
      select e.happened_on from public.status_events e
      where e.application_id = a.id and not e.cancelled
      order by e.happened_on desc, e.id desc
      limit 1
    ),
    a.interview_at,
    count(*) over ()
  from public.applications a
  join public.companies c on c.id = a.company_id
  cross join input i
  where (
      coalesce(i.text, '') = ''
      or strpos(lower(c.name), i.text) > 0
      or strpos(lower(a.role), i.text) > 0
    )
    and (p_status is null or a.status = p_status)
    and (p_source is null or a.source = p_source)
    and (p_from is null or a.date_applied >= p_from)
    and (p_until is null or a.date_applied <= p_until)
  order by
    case when p_oldest_first then a.date_applied end,
    case when p_oldest_first then a.created_at end,
    a.date_applied desc, a.created_at desc, a.id
  limit least(greatest(p_limit, 1), 100)
  offset greatest(p_offset, 0)
$$;

revoke execute on function public.list_applications from public, anon;
grant execute on function public.list_applications to authenticated;
