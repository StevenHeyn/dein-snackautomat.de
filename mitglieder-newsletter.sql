begin;

create table public.member_newsletter_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  source text not null check (source in ('registration', 'profile')),
  consent_version text not null,
  requested_at timestamptz not null default now(),
  sent_at timestamptz not null default now(),
  confirmation_hash text unique,
  confirmation_expires_at timestamptz not null,
  unsubscribe_token uuid not null unique default gen_random_uuid(),
  confirmed_at timestamptz,
  revoked_at timestamptz
);

create index member_newsletter_user_history on public.member_newsletter_consents (user_id);
create unique index member_newsletter_open_consent
  on public.member_newsletter_consents (user_id) where revoked_at is null;

alter table public.member_newsletter_consents enable row level security;
revoke all on public.member_newsletter_consents from public, anon, authenticated;
grant select, insert, update on public.member_newsletter_consents to service_role;

-- Resolve recipients at send time, including account address changes and withdrawals.
create view public.member_newsletter_recipients with (security_invoker = true) as
select consent.email, consent.confirmed_at,
       'https://dein-snackautomat.de/newsletter.html#abmelden=' || consent.unsubscribe_token as unsubscribe_url
from public.member_newsletter_consents as consent
join auth.users as account on account.id = consent.user_id
join public.site_members as member on member.user_id = consent.user_id
where consent.confirmed_at is not null and consent.revoked_at is null
  and account.email_confirmed_at is not null and lower(account.email) = consent.email;

revoke all on public.member_newsletter_recipients from public, anon, authenticated;
-- Access the recipient view via the database administrator. Auth schema privileges stay intact.

commit;
