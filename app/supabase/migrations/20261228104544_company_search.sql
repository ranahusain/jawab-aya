-- Company search and the "you already applied" check.

-- Compares groups of three letters, so "Compny B" still finds "Company B".
create extension if not exists pg_trgm with schema extensions;

-- Suggestions while the user types a company name. The rules of the companies
-- table apply, so other students' new companies are never shown.
create function public.search_companies(p_text text)
returns table (id uuid, name text, city text)
language sql
stable
set search_path = ''
as $$
  with input as (
    select lower(btrim(regexp_replace(left(p_text, 120), '\s+', ' ', 'g'))) as text
  ),
  names as (
    select c.id, lower(c.name) as name from public.companies c where c.status <> 'rejected'
    union all
    select a.company_id, lower(a.other_name) from public.company_aliases a
  ),
  matches as (
    select n.id, max(
      case
        when n.name = i.text then 4
        when starts_with(n.name, i.text) then 3
        when strpos(n.name, i.text) > 0 then 2
        else extensions.word_similarity(i.text, n.name)
      end
    ) as score
    from names n cross join input i
    where char_length(i.text) >= 2
    group by n.id
  )
  select c.id, c.name, c.city
  from matches m join public.companies c on c.id = m.id
  where m.score >= 0.45
  order by m.score desc, c.name, c.city
  limit 5
$$;

-- The user's latest application at the same company for the same or a very
-- similar role. Empty if there is none.
create function public.find_repeat(
  p_role text,
  p_company_id uuid default null,
  p_company_name text default null
)
returns table (id uuid, role text, company_name text, date_applied date)
language sql
stable
set search_path = ''
as $$
  select a.id, a.role, c.name, a.date_applied
  from public.applications a join public.companies c on c.id = a.company_id
  where (
      c.id = p_company_id
      or (p_company_id is null and (
        lower(c.name) = lower(btrim(regexp_replace(p_company_name, '\s+', ' ', 'g')))
        or exists (
          select 1 from public.company_aliases s
          where s.company_id = c.id
            and lower(s.other_name) = lower(btrim(regexp_replace(p_company_name, '\s+', ' ', 'g')))
        )
      ))
    )
    and extensions.similarity(lower(a.role), lower(btrim(p_role))) >= 0.6
  order by a.date_applied desc, a.created_at desc
  limit 1
$$;

revoke execute on function public.search_companies, public.find_repeat from public, anon;
grant execute on function public.search_companies, public.find_repeat to authenticated;
