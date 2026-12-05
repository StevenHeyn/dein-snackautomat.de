begin;
create extension if not exists pg_cron;
create extension if not exists pg_net;

create schema if not exists status_private;
revoke all on schema status_private from public, anon, authenticated;

create table status_private.senvend_state (
  singleton boolean primary key default true check (singleton),
  active_incident uuid,
  checked_at timestamptz,
  observation text
);
insert into status_private.senvend_state(singleton) values(true);

create table status_private.senvend_deliveries (
  incident uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  claimed_at timestamptz not null default now(),
  state text not null default 'claimed' check(state in ('claimed','accepted','failed')),
  primary key (incident, user_id)
);

create function public.senvend_record_check(observed text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare episode uuid;
begin
  if observed not in ('affected','healthy','unknown') then
    raise exception 'Invalid status';
  end if;
  update status_private.senvend_state
  set checked_at=now(), observation=observed, active_incident=case
    when observed='healthy' then null
    when observed='affected' then coalesce(active_incident, gen_random_uuid())
    else active_incident end
  where singleton
  returning active_incident into episode;
  return episode;
end;
$$;

create function public.senvend_claim_alerts(episode uuid)
returns table(user_id uuid, email text, unsubscribe_token uuid)
language sql security definer set search_path = '' as $$
  with eligible as materialized (
    select consent.user_id, consent.email, consent.unsubscribe_token
    from public.member_newsletter_consents consent
    join auth.users account on account.id=consent.user_id
    join public.site_members member on member.user_id=consent.user_id
    join status_private.senvend_state current on current.active_incident=episode
    where consent.confirmed_at is not null and consent.revoked_at is null
      and account.email_confirmed_at is not null and lower(account.email)=consent.email
  ), claims as (
    insert into status_private.senvend_deliveries(incident,user_id)
    select episode, eligible.user_id from eligible
    on conflict do nothing returning senvend_deliveries.user_id
  )
  select eligible.user_id, eligible.email, eligible.unsubscribe_token
  from eligible join claims using(user_id);
$$;

create function public.senvend_finish_alert(episode uuid, account_id uuid, outcome text)
returns void language sql security definer set search_path = '' as $$
  update status_private.senvend_deliveries set state=outcome
  where incident=episode and user_id=account_id and state='claimed'
    and outcome in ('accepted','failed');
$$;
revoke all on function public.senvend_record_check(text), public.senvend_claim_alerts(uuid),
  public.senvend_finish_alert(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.senvend_record_check(text), public.senvend_claim_alerts(uuid),
  public.senvend_finish_alert(uuid,uuid,text) to service_role;
commit;
