-- Editing an application, and "Update status" on its page.

-- A user can fix capital letters in a company that only they use.
create function private.fix_company_letters(p_company_id uuid, p_name text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.companies c
  set name = btrim(regexp_replace(p_name, '\s+', ' ', 'g'))
  where c.id = p_company_id
    and c.status = 'pending'
    and lower(c.name) = lower(btrim(regexp_replace(p_name, '\s+', ' ', 'g')))
    and exists (
      select 1 from public.applications a where a.company_id = c.id and a.user_id = auth.uid()
    )
    and not exists (
      select 1 from public.applications a where a.company_id = c.id and a.user_id <> auth.uid()
    )
$$;

-- Saves the whole form. Empty values clear the old ones.
create function public.update_application(
  p_application_id uuid,
  p_role text,
  p_date_applied date,
  p_company_id uuid default null,
  p_company_name text default null,
  p_type public.application_type default null,
  p_source public.application_source default null,
  p_pay public.pay_type default null,
  p_monthly_amount integer default null,
  p_job_link text default null,
  p_job_description text default null,
  p_cv_label text default null,
  p_contact text default null,
  p_notes text default null
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_company uuid;
begin
  if not exists (select 1 from public.applications where id = p_application_id) then
    raise exception 'application_not_found';
  end if;
  v_company := private.resolve_company(p_company_id, p_company_name, null);
  update public.applications set
    company_id = v_company,
    role = btrim(p_role),
    date_applied = p_date_applied,
    type = p_type,
    source = p_source,
    pay = p_pay,
    monthly_amount = p_monthly_amount,
    job_link = p_job_link,
    job_description = p_job_description,
    cv_label = p_cv_label,
    contact = p_contact,
    notes = p_notes
  where id = p_application_id;
  perform private.fix_company_letters(v_company, p_company_name);
end;
$$;

-- Adds a status with its date. The same status on the same day is not added
-- again, so a new interview time doesn't fill the history. event_id is for Undo
-- and is empty when nothing was added.
create function public.save_status(
  p_application_id uuid,
  p_status public.application_status,
  p_happened_on date default null,
  p_interview_at timestamptz default null,
  p_change_interview boolean default false
)
returns table (event_id bigint, current_status public.application_status)
language plpgsql
set search_path = ''
as $$
declare
  v_date date := coalesce(p_happened_on, private.today());
  v_last public.status_events;
  v_event bigint;
begin
  if not exists (select 1 from public.applications a where a.id = p_application_id) then
    raise exception 'application_not_found';
  end if;
  select e.* into v_last from public.status_events e
  where e.application_id = p_application_id and not e.cancelled
  order by e.happened_on desc, e.id desc
  limit 1;
  if v_last.status is distinct from p_status or v_last.happened_on is distinct from v_date then
    insert into public.status_events (application_id, status, happened_on)
    values (p_application_id, p_status, v_date)
    returning id into v_event;
  end if;
  if p_status = 'interview' and p_change_interview then
    update public.applications a set interview_at = p_interview_at where a.id = p_application_id;
  end if;
  return query
    select v_event, a.status from public.applications a where a.id = p_application_id;
end;
$$;

revoke execute on function private.fix_company_letters from public;
revoke execute on function public.update_application, public.save_status from public, anon;
grant execute on function private.fix_company_letters, public.update_application,
  public.save_status to authenticated;
