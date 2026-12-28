-- Supabase does not link its short-lived sign-in records to the user, so they
-- would stay behind. "Delete my account" now removes them too.
create or replace function private.delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in';
  end if;
  delete from auth.flow_state where user_id = auth.uid();
  delete from auth.users where id = auth.uid();
end;
$$;
