-- Step 14. Students can report a problem with a company. Admins keep the
-- company list tidy and add records that they checked with a student.
-- Every admin function checks the admin again here, not only in the website.

-- 1. Tables -------------------------------------------------------------------

-- Admins are added by hand in the database. No screen can add one.
create table private.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create type private.report_reason as enum
  ('details_wrong', 'score_wrong', 'listed_twice', 'works_here', 'many_entries');

-- The sender is saved only for the daily limit. Admins never see it.
create table private.reports (
  id bigint generated always as identity primary key,
  company_id uuid not null references public.companies (id) on delete cascade,
  reason private.report_reason not null,
  message text check (message = btrim(message) and char_length(message) between 1 and 1000),
  -- Only for "many_entries", which the database adds by itself.
  entries integer,
  sender uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  checked_at timestamptz,
  check ((reason = 'many_entries') = (entries is not null))
);
create index reports_company_id_idx on private.reports (company_id);
create index reports_sender_idx on private.reports (sender);
create unique index reports_open_flag_key on private.reports (company_id)
  where reason = 'many_entries' and checked_at is null;

-- The names are copied, so the list still makes sense after a merge.
create table private.admin_actions (
  id bigint generated always as identity primary key,
  admin_id uuid references auth.users (id) on delete set null,
  action text not null check (action in ('approved', 'rejected', 'edited', 'added', 'merged',
    'not_duplicate', 'paused', 'resumed', 'checked', 'record_added', 'record_deleted', 'refreshed')),
  company_id uuid references public.companies (id) on delete set null,
  company_name text,
  other_name text,
  created_at timestamptz not null default now()
);
create index admin_actions_company_id_idx on private.admin_actions (company_id);
create index admin_actions_admin_id_idx on private.admin_actions (admin_id);

-- Pairs that an admin looked at and that are really two companies.
create table private.not_duplicates (
  first_id uuid not null references public.companies (id) on delete cascade,
  second_id uuid not null references public.companies (id) on delete cascade,
  primary key (first_id, second_id),
  check (first_id < second_id)
);
create index not_duplicates_second_id_idx on private.not_duplicates (second_id);

alter table private.admins enable row level security;
alter table private.reports enable row level security;
alter table private.admin_actions enable row level security;
alter table private.not_duplicates enable row level security;
revoke all on private.admins, private.reports, private.admin_actions, private.not_duplicates
  from public, anon, authenticated;

-- 2. Reports ------------------------------------------------------------------

create function private.report_company(p_company_id uuid, p_reason text, p_message text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if not exists (select 1 from public.profiles where user_id = v_user) then
    raise exception 'setup_needed';
  end if;
  if p_reason is null or p_reason not in ('details_wrong', 'score_wrong', 'listed_twice', 'works_here') then
    raise exception 'reason_required';
  end if;
  if not exists (select 1 from public.companies where id = p_company_id and status = 'approved') then
    raise exception 'company_not_found';
  end if;
  -- One at a time for each user, so quick requests can't pass the limit.
  perform pg_advisory_xact_lock(hashtextextended('report' || v_user::text, 0));
  if (select count(*) from private.reports
      where sender = v_user and created_at > now() - interval '1 day') >= 5 then
    raise exception 'report_limit';
  end if;
  insert into private.reports (company_id, reason, message, sender)
  values (p_company_id, p_reason::private.report_reason, nullif(btrim(p_message), ''), v_user);
end;
$$;

-- Someone could make many accounts to change a score. 8 different students
-- for one company in one hour raises a flag, and an admin takes a look.
create function private.flag_many_entries()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entries integer;
begin
  select count(distinct user_id) into v_entries from public.applications
  where company_id = new.company_id and created_at > now() - interval '1 hour';
  if v_entries >= 8 and not exists (
    select 1 from private.reports r
    where r.company_id = new.company_id and r.reason = 'many_entries'
      and r.checked_at > now() - interval '1 hour'
  ) then
    insert into private.reports (company_id, reason, entries)
    values (new.company_id, 'many_entries', v_entries)
    on conflict (company_id) where reason = 'many_entries' and checked_at is null
    do update set entries = greatest(reports.entries, excluded.entries);
  end if;
  return null;
end;
$$;

create trigger flag_many_entries
  after insert on public.applications
  for each row execute function private.flag_many_entries();

-- 3. Helpers for admins --------------------------------------------------------

create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.admins where user_id = auth.uid())
$$;

create function private.require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'not_admin';
  end if;
end;
$$;

create function private.log_action(p_action text, p_company_id uuid default null, p_other_name text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.admin_actions (admin_id, action, company_id, company_name, other_name)
  values (auth.uid(), p_action, p_company_id,
    (select name from public.companies where id = p_company_id), p_other_name)
$$;

-- "Example (Pvt) Ltd." and "example" are the same plain name.
create function private.plain_name(p_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(nullif(btrim(regexp_replace(regexp_replace(
    regexp_replace(lower(p_name), '[^[:alnum:]]+', ' ', 'g'),
    '\m(pvt|private|ltd|limited|smc|inc|llc|co|corp|pakistan|pk)\M', ' ', 'g'),
    '\s+', ' ', 'g')), ''), lower(p_name))
$$;

create function private.tidy(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(btrim(regexp_replace(p_text, '\s+', ' ', 'g')), '')
$$;

-- 4. The Admin page ------------------------------------------------------------

create function private.admin_page()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'pending', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'name', c.name, 'city', c.city, 'website', c.website,
        'suggested_on', (c.created_at at time zone 'Asia/Karachi')::date,
        'similar', (
          select jsonb_build_object('id', o.id, 'name', o.name, 'city', o.city)
          from public.companies o
          where o.status = 'approved'
            and extensions.similarity(private.plain_name(o.name), private.plain_name(c.name)) >= 0.5
          order by extensions.similarity(private.plain_name(o.name), private.plain_name(c.name)) desc,
            (lower(o.city) = lower(c.city)) desc nulls last, o.name
          limit 1
        )
      ) order by c.created_at, c.id), '[]')
      from public.companies c where c.status = 'pending'
    ),
    'duplicates', (
      select coalesce(jsonb_agg(d.pair order by d.score desc, d.name), '[]') from (
        select a.name, extensions.similarity(private.plain_name(a.name), private.plain_name(b.name)) as score,
          jsonb_build_array(
            jsonb_build_object('id', a.id, 'name', a.name, 'city', a.city, 'website', a.website, 'state', sa.state),
            jsonb_build_object('id', b.id, 'name', b.name, 'city', b.city, 'website', b.website, 'state', sb.state)
          ) as pair
        from public.companies a
        join public.companies b on a.id < b.id and b.status = 'approved'
          and (a.city is null or b.city is null or lower(a.city) = lower(b.city))
        join private.visible_scores() sa on sa.company_id = a.id
        join private.visible_scores() sb on sb.company_id = b.id
        where a.status = 'approved'
          and extensions.similarity(private.plain_name(a.name), private.plain_name(b.name)) >= 0.6
          and not exists (
            select 1 from private.not_duplicates n where n.first_id = a.id and n.second_id = b.id
          )
        order by score desc, a.name limit 20
      ) d
    ),
    'reports', (
      select coalesce(jsonb_agg(r.report order by r.id desc), '[]') from (
        select r.id, jsonb_build_object(
          'id', r.id, 'reason', r.reason, 'message', r.message, 'entries', r.entries,
          'sent_on', (r.created_at at time zone 'Asia/Karachi')::date,
          'company', jsonb_build_object('id', c.id, 'name', c.name, 'city', c.city,
            'website', c.website, 'paused', c.score_paused)
        ) as report
        from private.reports r join public.companies c on c.id = r.company_id
        where r.checked_at is null order by r.id desc limit 100
      ) r
    ),
    'records', (
      select coalesce(jsonb_agg(r.record order by r.id desc), '[]') from (
        select r.id, jsonb_build_object(
          'id', r.id, 'company_name', c.name, 'city', c.city, 'person_code', r.person_code,
          'date_applied', r.date_applied, 'replied_on', r.replied_on, 'type', r.type, 'pay', r.pay
        ) as record
        from private.collected_records r join public.companies c on c.id = r.company_id
        order by r.id desc limit 500
      ) r
    ),
    'actions', (
      select coalesce(jsonb_agg(a.line order by a.id desc), '[]') from (
        select id, jsonb_build_object('id', id, 'action', action, 'company_name', company_name,
          'other_name', other_name, 'done_on', (created_at at time zone 'Asia/Karachi')::date) as line
        from private.admin_actions order by id desc limit 10
      ) a
    )
  );
end;
$$;

-- What happened to one or two companies before, for the confirm pop-ups.
create function private.admin_history(p_company_ids uuid[])
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  return (
    select coalesce(jsonb_agg(h.line order by h.done_on desc, h.id desc), '[]') from (
      select * from (
        select a.id, (a.created_at at time zone 'Asia/Karachi')::date as done_on,
          jsonb_build_object('id', a.id, 'action', a.action, 'company_name', a.company_name,
            'other_name', a.other_name, 'done_on', (a.created_at at time zone 'Asia/Karachi')::date) as line
        from private.admin_actions a where a.company_id = any (p_company_ids)
        union all
        select 0, s.refreshed_on, jsonb_build_object('id', 0, 'action', 'score_updated',
          'company_name', c.name, 'other_name', null, 'done_on', s.refreshed_on)
        from private.company_scores s join public.companies c on c.id = s.company_id
        where s.company_id = any (p_company_ids)
      ) x order by done_on desc, id desc limit 6
    ) h
  );
end;
$$;

-- 5. What admins can do ---------------------------------------------------------

-- Approves a new company, or corrects one that is already listed.
create function private.admin_save_company(p_company_id uuid, p_name text, p_city text, p_website text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.company_status;
begin
  perform private.require_admin();
  if private.tidy(p_name) is null then
    raise exception 'company_required';
  end if;
  select status into v_status from public.companies where id = p_company_id for update;
  if v_status is null then
    raise exception 'company_not_found';
  end if;
  update public.companies set name = private.tidy(p_name), city = private.tidy(p_city),
    website = private.tidy(p_website), status = 'approved'
  where id = p_company_id;
  perform private.log_action(case v_status when 'approved' then 'edited' else 'approved' end, p_company_id);
exception when unique_violation then
  raise exception 'company_exists';
end;
$$;

-- The student keeps their application. Only they see the company.
create function private.admin_reject_company(p_company_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.companies set status = 'rejected' where id = p_company_id and status = 'pending';
  if not found then
    raise exception 'company_not_found';
  end if;
  perform private.log_action('rejected', p_company_id);
end;
$$;

-- Everything moves to the company that stays. The other name still finds it.
create function private.admin_merge(p_keep_id uuid, p_other_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_keep public.companies;
  v_other public.companies;
begin
  perform private.require_admin();
  -- Always in the same order, so two merges can't wait for each other.
  perform 1 from public.companies where id in (p_keep_id, p_other_id) order by id for update;
  select * into v_keep from public.companies where id = p_keep_id;
  select * into v_other from public.companies where id = p_other_id;
  if v_keep.id is null or v_other.id is null or v_keep.id = v_other.id then
    raise exception 'company_not_found';
  end if;

  insert into public.company_aliases (company_id, other_name)
  select v_keep.id, n.name from (
    select v_other.name
    union select other_name from public.company_aliases where company_id = v_other.id
  ) n(name)
  where lower(n.name) <> lower(v_keep.name)
  on conflict do nothing;
  delete from public.company_aliases where company_id = v_other.id;

  -- One open flag for each company, and one record for each person: the latest.
  delete from private.reports r where r.company_id = v_other.id
    and r.reason = 'many_entries' and r.checked_at is null and exists (
      select 1 from private.reports k where k.company_id = v_keep.id
        and k.reason = 'many_entries' and k.checked_at is null);
  update private.reports set company_id = v_keep.id where company_id = v_other.id;

  delete from private.collected_records r using private.collected_records s
  where r.company_id in (v_keep.id, v_other.id) and s.company_id in (v_keep.id, v_other.id)
    and r.company_id <> s.company_id and r.person_code = s.person_code
    and (r.date_applied, r.id) < (s.date_applied, s.id);
  update private.collected_records set company_id = v_keep.id where company_id = v_other.id;

  update private.admin_actions set company_id = v_keep.id where company_id = v_other.id;
  update public.applications set company_id = v_keep.id where company_id = v_other.id;
  delete from public.companies where id = v_other.id;

  update public.companies set status = 'approved', city = coalesce(v_keep.city, v_other.city),
    website = coalesce(v_keep.website, v_other.website),
    score_paused = v_keep.score_paused or v_other.score_paused
  where id = v_keep.id;
  perform private.log_action('merged', v_keep.id, v_other.name);
exception when unique_violation then
  raise exception 'company_exists';
end;
$$;

create function private.admin_not_duplicate(p_first_id uuid, p_second_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_first_id = p_second_id
    or (select count(*) from public.companies where id in (p_first_id, p_second_id)) <> 2 then
    raise exception 'company_not_found';
  end if;
  insert into private.not_duplicates (first_id, second_id)
  values (least(p_first_id, p_second_id), greatest(p_first_id, p_second_id))
  on conflict do nothing;
  perform private.log_action('not_duplicate', p_first_id,
    (select name from public.companies where id = p_second_id));
end;
$$;

create function private.admin_pause(p_company_id uuid, p_paused boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.companies set score_paused = p_paused where id = p_company_id and status = 'approved';
  if not found then
    raise exception 'company_not_found';
  end if;
  perform private.log_action(case when p_paused then 'paused' else 'resumed' end, p_company_id);
end;
$$;

create function private.admin_check_report(p_report_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid;
begin
  perform private.require_admin();
  update private.reports set checked_at = now()
  where id = p_report_id and checked_at is null returning company_id into v_company;
  if v_company is null then
    raise exception 'report_not_found';
  end if;
  perform private.log_action('checked', v_company);
end;
$$;

create function private.admin_refresh_scores()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  perform private.refresh_scores();
  perform private.log_action('refreshed');
end;
$$;

-- A record that an admin checked with a student who agreed. The code, such as
-- P1, stands for one person. We never save a name.
create function private.admin_add_record(
  p_company_id uuid, p_company_name text, p_company_city text, p_person_code text,
  p_date_applied date, p_replied_on date, p_type text, p_pay text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := private.tidy(p_company_name);
  v_city text := private.tidy(p_company_city);
  v_ids uuid[];
  v_id uuid;
begin
  perform private.require_admin();
  if greatest(p_date_applied, p_replied_on) > private.today() then
    raise exception 'date_in_future';
  elsif p_replied_on < p_date_applied then
    raise exception 'status_before_application';
  end if;

  if p_company_id is not null then
    select id into v_id from public.companies where id = p_company_id and status = 'approved';
    if v_id is null then
      raise exception 'company_not_found';
    end if;
  elsif v_name is null then
    raise exception 'company_required';
  else
    select array_agg(c.id) into v_ids from public.companies c
    where c.status = 'approved'
      and (v_city is null or c.city is null or lower(c.city) = lower(v_city))
      and (lower(c.name) = lower(v_name) or exists (
        select 1 from public.company_aliases s
        where s.company_id = c.id and lower(s.other_name) = lower(v_name)));
    if cardinality(v_ids) = 1 then
      v_id := v_ids[1];
    elsif cardinality(v_ids) > 1 then
      -- The same name in several cities. We don't guess.
      raise exception 'company_not_found';
    else
      insert into public.companies (name, city, status) values (v_name, v_city, 'approved') returning id into v_id;
      perform private.log_action('added', v_id);
    end if;
  end if;

  begin
    insert into private.collected_records (company_id, person_code, date_applied, replied_on, type, pay)
    values (v_id, upper(private.tidy(p_person_code)), p_date_applied, p_replied_on,
      p_type::public.application_type, p_pay::public.pay_type);
  exception when unique_violation then
    raise exception 'record_exists';
  end;
  perform private.log_action('record_added', v_id);
end;
$$;

create function private.admin_delete_record(p_record_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid;
begin
  perform private.require_admin();
  delete from private.collected_records where id = p_record_id returning company_id into v_company;
  if v_company is null then
    raise exception 'record_not_found';
  end if;
  perform private.log_action('record_deleted', v_company);
end;
$$;

-- 6. The functions that our API can call ------------------------------------------

create function public.is_admin() returns boolean language sql stable set search_path = ''
  as $$ select private.is_admin() $$;
create function public.report_company(p_company_id uuid, p_reason text, p_message text default null)
  returns void language sql set search_path = ''
  as $$ select private.report_company(p_company_id, p_reason, p_message) $$;
create function public.admin_page() returns jsonb language sql stable set search_path = ''
  as $$ select private.admin_page() $$;
create function public.admin_history(p_company_ids uuid[]) returns jsonb language sql stable set search_path = ''
  as $$ select private.admin_history(p_company_ids) $$;
create function public.admin_save_company(p_company_id uuid, p_name text, p_city text default null, p_website text default null)
  returns void language sql set search_path = ''
  as $$ select private.admin_save_company(p_company_id, p_name, p_city, p_website) $$;
create function public.admin_reject_company(p_company_id uuid) returns void language sql set search_path = ''
  as $$ select private.admin_reject_company(p_company_id) $$;
create function public.admin_merge(p_keep_id uuid, p_other_id uuid) returns void language sql set search_path = ''
  as $$ select private.admin_merge(p_keep_id, p_other_id) $$;
create function public.admin_not_duplicate(p_first_id uuid, p_second_id uuid)
  returns void language sql set search_path = ''
  as $$ select private.admin_not_duplicate(p_first_id, p_second_id) $$;
create function public.admin_pause(p_company_id uuid, p_paused boolean) returns void language sql set search_path = ''
  as $$ select private.admin_pause(p_company_id, p_paused) $$;
create function public.admin_check_report(p_report_id bigint) returns void language sql set search_path = ''
  as $$ select private.admin_check_report(p_report_id) $$;
create function public.admin_refresh_scores() returns void language sql set search_path = ''
  as $$ select private.admin_refresh_scores() $$;
create function public.admin_add_record(
  p_person_code text, p_date_applied date, p_company_id uuid default null, p_company_name text default null,
  p_company_city text default null, p_replied_on date default null, p_type text default null, p_pay text default null
) returns void language sql set search_path = ''
  as $$ select private.admin_add_record(p_company_id, p_company_name, p_company_city, p_person_code,
    p_date_applied, p_replied_on, p_type, p_pay) $$;
create function public.admin_delete_record(p_record_id bigint) returns void language sql set search_path = ''
  as $$ select private.admin_delete_record(p_record_id) $$;

-- A rejected company says so, instead of "we're checking it" for ever.
create or replace function public.get_company(p_company_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', c.id, 'name', c.name, 'city', c.city, 'website', c.website,
    'state', coalesce(s.state, case c.status when 'rejected' then 'rejected' else 'unlisted' end),
    'students', s.students, 'replied', s.replied,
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

revoke execute on function
  private.report_company, private.flag_many_entries, private.is_admin, private.require_admin,
  private.log_action, private.plain_name, private.tidy, private.admin_page, private.admin_history,
  private.admin_save_company, private.admin_reject_company, private.admin_merge,
  private.admin_not_duplicate, private.admin_pause, private.admin_check_report,
  private.admin_refresh_scores, private.admin_add_record, private.admin_delete_record,
  public.is_admin, public.report_company, public.admin_page, public.admin_history,
  public.admin_save_company, public.admin_reject_company, public.admin_merge,
  public.admin_not_duplicate, public.admin_pause, public.admin_check_report,
  public.admin_refresh_scores, public.admin_add_record, public.admin_delete_record
  from public, anon, authenticated;

grant execute on function
  private.report_company, private.is_admin, private.admin_page, private.admin_history,
  private.admin_save_company, private.admin_reject_company, private.admin_merge,
  private.admin_not_duplicate, private.admin_pause, private.admin_check_report,
  private.admin_refresh_scores, private.admin_add_record, private.admin_delete_record,
  public.is_admin, public.report_company, public.admin_page, public.admin_history,
  public.admin_save_company, public.admin_reject_company, public.admin_merge,
  public.admin_not_duplicate, public.admin_pause, public.admin_check_report,
  public.admin_refresh_scores, public.admin_add_record, public.admin_delete_record
  to authenticated;
