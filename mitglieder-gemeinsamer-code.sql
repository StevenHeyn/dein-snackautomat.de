-- Run after mitglieder-schema.sql in the members project.
create table if not exists member_private.profiles (
  user_id uuid primary key references public.site_members(user_id) on delete cascade,
  full_name text not null check (full_name ~ '[^[:space:]]' and char_length(full_name) <= 160),
  company_name text not null check (company_name ~ '[^[:space:]]' and char_length(company_name) <= 200),
  street_address text not null check (street_address ~ '[^[:space:]]' and char_length(street_address) <= 240),
  postal_code text not null check (postal_code ~ '[^[:space:]]' and char_length(postal_code) <= 16),
  city text not null check (city ~ '[^[:space:]]' and char_length(city) <= 120),
  phone text not null check (char_length(phone) <= 40 and phone ~ '^[+0-9() ./-]+$'
    and char_length(regexp_replace(phone, '[^0-9]', '', 'g')) between 6 and 20)
);
alter table member_private.profiles enable row level security;
revoke all on member_private.profiles from public, anon, authenticated;

-- Only already admitted members may use the former invitation-only client.
create or replace function public.redeem_member_invite(code text) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.site_members where user_id = (select auth.uid()));
$$;
revoke all on function public.redeem_member_invite(text) from public, anon, authenticated;
grant execute on function public.redeem_member_invite(text) to authenticated;

create or replace function member_private.finish_registration(
  invite_code text, full_name text, company_name text, street_address text, postal_code text, city text, phone text
) returns text language plpgsql security definer set search_path = '' as $$
declare
  account_id uuid := auth.uid();
  verified_email text;
  invite_receipt text;
begin
  if account_id is null then return 'unconfirmed'; end if;
  select lower(btrim(email)), raw_user_meta_data->>'member_invite_receipt' into verified_email, invite_receipt
    from auth.users where id = account_id and email_confirmed_at is not null for update;
  if not found then return 'unconfirmed'; end if;

  if exists (select 1 from public.site_members where user_id = account_id) then return 'member'; end if;
  -- Verify the email-bound receipt independently against an active invitation.
  -- An account's editable metadata alone cannot grant membership.
  if not (public.member_invite_available(invite_code) or exists (
    select 1 from member_private.invites where used_at is null and expires_at > now()
      and invite_receipt = encode(extensions.hmac(convert_to(verified_email, 'UTF8'), decode(code_hash, 'hex'), 'sha256'), 'hex')
  )) then return 'invite_required'; end if;

  -- Both rows commit together. Invalid details roll back the membership as well.
  insert into public.site_members (user_id) values (account_id);
  insert into member_private.profiles (user_id, full_name, company_name, street_address, postal_code, city, phone)
    values (account_id, btrim(full_name), btrim(company_name), btrim(street_address), btrim(postal_code), btrim(city), btrim(phone));
  if invite_receipt is not null then
    update auth.users set raw_user_meta_data = raw_user_meta_data - 'member_invite_receipt' where id = account_id;
  end if;
  return 'member';
end;
$$;
revoke all on function member_private.finish_registration(text,text,text,text,text,text,text) from public, anon, authenticated;
grant usage on schema member_private to authenticated;
grant execute on function member_private.finish_registration(text,text,text,text,text,text,text) to authenticated;

create or replace function public.complete_member_registration(
  invite_code text, full_name text, company_name text, street_address text, postal_code text, city text, phone text
) returns text language sql security invoker set search_path = '' as $$
  select member_private.finish_registration(invite_code, full_name, company_name, street_address, postal_code, city, phone);
$$;
revoke all on function public.complete_member_registration(text,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.complete_member_registration(text,text,text,text,text,text,text) to authenticated;
