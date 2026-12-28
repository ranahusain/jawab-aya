-- Version 1 of the database: the private application tracker.
-- Every rule that matters is here, because a signed-in user can call Supabase
-- directly and skip the backend.

-- 1. Nothing new is open by default ------------------------------------------

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
-- PostgreSQL still lets everyone run a new function, so each one is locked below.

-- Helper functions live here. The Supabase API does not expose this schema.
create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- "Today" always means the date in Pakistan.
create function private.today()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'Asia/Karachi')::date $$;

-- 2. Fixed choices ------------------------------------------------------------

create type public.application_status as enum
  ('applied', 'replied', 'interview', 'offer', 'rejected', 'no_reply', 'withdrawn');
create type public.application_type as enum ('job', 'internship');
create type public.application_source as enum
  ('linkedin', 'rozee', 'email', 'company_website', 'referral', 'other');
create type public.pay_type as enum ('paid', 'unpaid', 'not_sure');
create type public.company_status as enum ('pending', 'approved', 'rejected');

-- 3. Tables -------------------------------------------------------------------

-- A profile is created only when the user gives consent, so consented_at is
-- never empty. Applications need a profile, so they need consent too.
create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  display_name text not null
    check (display_name = btrim(display_name) and char_length(display_name) between 1 and 50),
  reminder_days smallint not null default 14 check (reminder_days in (7, 14, 21)),
  consented_at timestamptz not null default now()
);

-- A new company is pending, and only its own student sees it, until an admin
-- approves it. We do not save who suggested it.
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 120),
  city text check (city = btrim(city) and char_length(city) between 1 and 60),
  website text check (website ~ '^https?://' and char_length(website) <= 300),
  status public.company_status not null default 'pending',
  score_paused boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index companies_approved_name_city_key
  on public.companies (lower(name), lower(coalesce(city, '')))
  where status = 'approved';

create table public.company_aliases (
  id bigint generated always as identity primary key,
  company_id uuid not null references public.companies (id) on delete cascade,
  other_name text not null
    check (other_name = btrim(other_name) and char_length(other_name) between 1 and 120)
);

create unique index company_aliases_name_company_key
  on public.company_aliases (lower(other_name), company_id);
create index company_aliases_company_id_idx on public.company_aliases (company_id);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references public.profiles (user_id) on delete cascade,
  company_id uuid not null references public.companies (id),
  role text not null check (role = btrim(role) and char_length(role) between 1 and 120),
  date_applied date not null check (date_applied >= date '2000-01-01'),
  type public.application_type,
  source public.application_source,
  pay public.pay_type,
  monthly_amount integer check (monthly_amount between 0 and 10000000),
  job_link text check (job_link ~ '^https?://' and char_length(job_link) <= 2000),
  job_description text check (char_length(job_description) <= 20000),
  cv_label text check (char_length(cv_label) <= 60),
  contact text check (char_length(contact) <= 120),
  notes text check (char_length(notes) <= 5000),
  -- Kept up to date from status_events. Users can't write it directly.
  status public.application_status not null default 'applied',
  interview_at timestamptz,
  ask_again_on date,
  created_at timestamptz not null default now()
);

create index applications_user_date_idx on public.applications (user_id, date_applied desc);
create index applications_company_id_idx on public.applications (company_id);

-- The history of each application. Entries are never overwritten. An undo
-- marks the entry as cancelled.
create table public.status_events (
  id bigint generated always as identity primary key,
  application_id uuid not null references public.applications (id) on delete cascade,
  status public.application_status not null,
  happened_on date not null,
  cancelled boolean not null default false,
  created_at timestamptz not null default now()
);

create index status_events_application_id_idx on public.status_events (application_id);

-- 4. Rules that run on every change --------------------------------------------

create function private.check_application()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.date_applied > private.today() then
    raise exception 'date_in_future';
  end if;

  if tg_op = 'INSERT' then
    -- One at a time for each user, so two quick requests can't pass the limit.
    perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
    if (
      select count(*) from public.applications a
      where a.user_id = new.user_id and a.created_at > now() - interval '1 day'
    ) >= 30 then
      raise exception 'daily_limit';
    end if;
  elsif new.date_applied is distinct from old.date_applied and exists (
    select 1 from public.status_events e
    where e.application_id = new.id
      and not e.cancelled
      and e.happened_on < new.date_applied
      and e.id <> (select min(f.id) from public.status_events f where f.application_id = new.id)
  ) then
    raise exception 'date_after_status';
  end if;

  return new;
end;
$$;

create trigger check_application
  before insert or update on public.applications
  for each row execute function private.check_application();

-- The first history entry is always "applied", on the application date.
create function private.sync_first_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.status_events (application_id, status, happened_on)
    values (new.id, 'applied', new.date_applied);
  else
    update public.status_events
    set happened_on = new.date_applied
    where id = (select min(id) from public.status_events where application_id = new.id);
  end if;
  return null;
end;
$$;

create trigger add_first_event
  after insert on public.applications
  for each row execute function private.sync_first_event();

create trigger move_first_event
  after update of date_applied on public.applications
  for each row when (new.date_applied is distinct from old.date_applied)
  execute function private.sync_first_event();

create function private.check_status_event()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.happened_on > private.today() then
    raise exception 'date_in_future';
  end if;
  if exists (
    select 1 from public.applications a
    where a.id = new.application_id and a.date_applied > new.happened_on
  ) then
    raise exception 'status_before_application';
  end if;
  if (
    select count(*) from public.status_events e where e.application_id = new.application_id
  ) >= 50 then
    raise exception 'too_many_status_changes';
  end if;
  return new;
end;
$$;

create trigger check_status_event
  before insert on public.status_events
  for each row execute function private.check_status_event();

-- The current status is the latest entry that was not cancelled.
create function private.refresh_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.applications a
  set status = (
    select e.status from public.status_events e
    where e.application_id = new.application_id and not e.cancelled
    order by e.happened_on desc, e.id desc
    limit 1
  )
  where a.id = new.application_id;
  return null;
end;
$$;

create trigger refresh_status
  after insert or update on public.status_events
  for each row execute function private.refresh_status();

-- A pending company that no application uses any more is removed.
create function private.remove_unused_company()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.companies c
  where c.id = old.company_id
    and c.status = 'pending'
    and not exists (select 1 from public.applications a where a.company_id = c.id);
  return null;
end;
$$;

create trigger remove_unused_company_after_delete
  after delete on public.applications
  for each row execute function private.remove_unused_company();

create trigger remove_unused_company_after_change
  after update of company_id on public.applications
  for each row when (new.company_id is distinct from old.company_id)
  execute function private.remove_unused_company();

-- 5. Who can do what ------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.companies enable row level security;
alter table public.company_aliases enable row level security;
alter table public.applications enable row level security;
alter table public.status_events enable row level security;

revoke all on public.profiles, public.companies, public.company_aliases,
  public.applications, public.status_events from anon, authenticated;

grant select on public.profiles, public.companies, public.company_aliases,
  public.applications, public.status_events to authenticated;

-- Only these columns can be written. The rest are set by the database.
grant insert (display_name, reminder_days), update (display_name, reminder_days)
  on public.profiles to authenticated;

grant insert (company_id, role, date_applied, type, source, pay, monthly_amount, job_link,
    job_description, cv_label, contact, notes, interview_at),
  update (company_id, role, date_applied, type, source, pay, monthly_amount, job_link,
    job_description, cv_label, contact, notes, interview_at, ask_again_on),
  delete
  on public.applications to authenticated;

grant insert (application_id, status, happened_on) on public.status_events to authenticated;

create policy "Users read their own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create their own profile" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users change their own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Users read their own applications" on public.applications
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users add their own applications" on public.applications
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users change their own applications" on public.applications
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users delete their own applications" on public.applications
  for delete to authenticated using ((select auth.uid()) = user_id);

-- The rules of the applications table also apply inside these checks, so
-- "exists" finds only the user's own applications.
create policy "Users read the history of their applications" on public.status_events
  for select to authenticated
  using (exists (select 1 from public.applications a where a.id = application_id));
create policy "Users add to the history of their applications" on public.status_events
  for insert to authenticated
  with check (exists (select 1 from public.applications a where a.id = application_id));

create policy "Users read approved companies and their own" on public.companies
  for select to authenticated
  using (
    status = 'approved'
    or exists (select 1 from public.applications a where a.company_id = companies.id)
  );

create policy "Users read other names of approved companies" on public.company_aliases
  for select to authenticated
  using (exists (
    select 1 from public.companies c where c.id = company_id and c.status = 'approved'
  ));

-- 6. Actions --------------------------------------------------------------------

-- Finds the company the user means, or adds it as pending.
create function private.resolve_company(p_company_id uuid, p_name text, p_city text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_name text := btrim(regexp_replace(p_name, '\s+', ' ', 'g'));
  v_city text := nullif(btrim(regexp_replace(p_city, '\s+', ' ', 'g')), '');
  v_ids uuid[];
  v_id uuid;
begin
  if v_user is null then
    raise exception 'not_signed_in';
  end if;

  if p_company_id is not null then
    select c.id into v_id from public.companies c
    where c.id = p_company_id
      and (c.status = 'approved' or exists (
        select 1 from public.applications a where a.company_id = c.id and a.user_id = v_user
      ));
    if v_id is null then
      raise exception 'company_not_found';
    end if;
    return v_id;
  end if;

  if coalesce(v_name, '') = '' then
    raise exception 'company_required';
  end if;

  -- An approved company with this name or other name. If several cities match
  -- and no city was given, we don't guess.
  select array_agg(c.id) into v_ids from public.companies c
  where c.status = 'approved'
    and (v_city is null or c.city is null or lower(c.city) = lower(v_city))
    and (lower(c.name) = lower(v_name) or exists (
      select 1 from public.company_aliases s
      where s.company_id = c.id and lower(s.other_name) = lower(v_name)
    ));
  if cardinality(v_ids) = 1 then
    return v_ids[1];
  end if;

  -- A company this user already added.
  select c.id into v_id from public.companies c
  join public.applications a on a.company_id = c.id and a.user_id = v_user
  where c.status <> 'approved'
    and lower(c.name) = lower(v_name)
    and (v_city is null or c.city is null or lower(c.city) = lower(v_city))
  limit 1;
  if v_id is not null then
    return v_id;
  end if;

  insert into public.companies (name, city) values (v_name, v_city) returning id into v_id;
  return v_id;
end;
$$;

-- Saves an application, and its company if it is new, in one step.
create function public.create_application(
  p_role text,
  p_company_id uuid default null,
  p_company_name text default null,
  p_company_city text default null,
  p_date_applied date default null,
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
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not exists (select 1 from public.profiles) then
    raise exception 'setup_needed';
  end if;

  insert into public.applications (company_id, role, date_applied, type, source, pay,
    monthly_amount, job_link, job_description, cv_label, contact, notes)
  values (
    private.resolve_company(p_company_id, p_company_name, p_company_city),
    btrim(p_role), coalesce(p_date_applied, private.today()), p_type, p_source, p_pay,
    p_monthly_amount, p_job_link, p_job_description, p_cv_label, p_contact, p_notes
  )
  returning id into v_id;
  return v_id;
end;
$$;

create function public.change_company(
  p_application_id uuid,
  p_company_id uuid default null,
  p_company_name text default null,
  p_company_city text default null
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_company uuid;
begin
  if not exists (select 1 from public.applications where id = p_application_id) then
    raise exception 'application_not_found';
  end if;
  v_company := private.resolve_company(p_company_id, p_company_name, p_company_city);
  update public.applications set company_id = v_company where id = p_application_id;
  return v_company;
end;
$$;

-- Returns the id of the new entry, so the app can offer Undo.
create function public.add_status(
  p_application_id uuid,
  p_status public.application_status,
  p_happened_on date default null,
  p_interview_at timestamptz default null
)
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_event bigint;
begin
  if not exists (select 1 from public.applications where id = p_application_id) then
    raise exception 'application_not_found';
  end if;
  insert into public.status_events (application_id, status, happened_on)
  values (p_application_id, p_status, coalesce(p_happened_on, private.today()))
  returning id into v_event;
  if p_status = 'interview' and p_interview_at is not null then
    update public.applications set interview_at = p_interview_at where id = p_application_id;
  end if;
  return v_event;
end;
$$;

create function private.cancel_status(p_event_id bigint)
returns public.application_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_application uuid;
begin
  select a.id into v_application
  from public.status_events e
  join public.applications a on a.id = e.application_id
  where e.id = p_event_id and not e.cancelled and a.user_id = auth.uid()
  for update of a;
  if v_application is null then
    raise exception 'status_not_found';
  end if;
  if p_event_id = (
    select min(id) from public.status_events where application_id = v_application
  ) then
    raise exception 'first_status_stays';
  end if;
  update public.status_events set cancelled = true where id = p_event_id;
  return (select status from public.applications where id = v_application);
end;
$$;

-- Undo. Returns the status the application has now.
create function public.undo_status(p_event_id bigint)
returns public.application_status
language sql
set search_path = ''
as $$ select private.cancel_status(p_event_id) $$;

revoke execute on all functions in schema private from public;
grant execute on function
  private.today(),
  private.resolve_company(uuid, text, text),
  private.cancel_status(bigint)
  to authenticated;

revoke execute on function
  public.create_application, public.change_company, public.add_status, public.undo_status
  from public, anon;
grant execute on function
  public.create_application, public.change_company, public.add_status, public.undo_status
  to authenticated;
