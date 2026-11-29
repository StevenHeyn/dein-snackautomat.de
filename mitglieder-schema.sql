create schema if not exists member_private;

create table if not exists member_private.invites (
  code_hash text primary key,
  expires_at timestamptz not null,
  used_at timestamptz
);

create table if not exists public.site_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now()
);

create table if not exists public.member_pages (
  path text primary key,
  html text not null
);

alter table member_private.invites enable row level security;
alter table public.site_members enable row level security;
alter table public.member_pages enable row level security;

revoke all on public.site_members, public.member_pages from public, anon, authenticated;
grant select on public.site_members, public.member_pages to authenticated;

create policy "Read own membership" on public.site_members for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Members can read protected pages" on public.member_pages for select to authenticated
using (exists (select 1 from public.site_members where user_id = (select auth.uid())));

-- Called by the registration form before creating a shared Auth account.
create or replace function public.member_invite_available(code text)
returns boolean
language sql security definer
set search_path = ''
as $$
  select case when lower(btrim(code)) ~ '^[a-z0-9][a-z0-9-]{18,62}[a-z0-9]$' then exists (
    select 1 from member_private.invites
    where code_hash = encode(sha256(convert_to(lower(btrim(code)), 'UTF8')), 'hex')
      and used_at is null and expires_at > now()
  ) else false end
$$;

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
  if code is null or code !~ '^[a-f0-9]{32}$' then
    return false;
  end if;

  update member_private.invites
    set used_at = now()
    where code_hash = encode(sha256(convert_to(lower(btrim(code)), 'UTF8')), 'hex')
      and used_at is null and expires_at > now();
  if not found then
    return false;
  end if;

  insert into public.site_members (user_id) values (account_id);
  return true;
end;
$$;

revoke all on function public.member_invite_available(text), public.redeem_member_invite(text)
from public, anon, authenticated;
grant execute on function public.member_invite_available(text) to anon, authenticated;
grant execute on function public.redeem_member_invite(text) to authenticated;
