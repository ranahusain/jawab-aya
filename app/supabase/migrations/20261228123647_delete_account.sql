-- "Delete my account" in Settings.

-- Removes the login of the signed-in user. The profile, applications and
-- history go with it, and so do new companies that nobody else uses.
create function private.delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

-- The user types DELETE, so one wrong call can't remove everything.
create function public.delete_account(p_confirm text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_confirm is distinct from 'DELETE' then
    raise exception 'not_confirmed';
  end if;
  perform private.delete_account();
end;
$$;

revoke execute on function private.delete_account from public;
revoke execute on function public.delete_account from public, anon;
grant execute on function private.delete_account, public.delete_account to authenticated;
