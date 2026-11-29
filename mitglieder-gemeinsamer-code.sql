-- Membership is granted only to the authenticated, confirmed user.
create or replace function public.redeem_member_invite(code text)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
begin
  if account_id is null or not exists (
    select 1 from auth.users where id = account_id and email_confirmed_at is not null
  ) then
    return false;
  end if;

  -- Serialize concurrent redemptions for the same account.
  perform 1 from auth.users where id = account_id for update;
  if exists (select 1 from public.site_members where user_id = account_id) then
    return true;
  end if;
  if not public.member_invite_available(code) then
    return false;
  end if;

  insert into public.site_members (user_id) values (account_id);
  return true;
end;
$$;

