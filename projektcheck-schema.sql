create schema if not exists lead_private;
revoke all on schema lead_private from public, anon, authenticated;

create table lead_private.project_requests (
  reference uuid primary key,
  entry_source text not null,
  channel text not null,
  category text not null,
  started_at timestamptz,
  sent_at timestamptz,
  qualified_at timestamptz,
  quoted_at timestamptz,
  won_at timestamptz
);

alter table lead_private.project_requests enable row level security;
revoke all on table lead_private.project_requests from public, anon, authenticated;

-- The public endpoint accepts fixed event categories only. It has no access
-- to the form data and cannot move a contact to a sales stage.
create function public.record_project_event(
  reference uuid, event_name text, entry_source text, channel text, category text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if reference is null
    or event_name is null or event_name not in ('started', 'sent')
    or entry_source is null or entry_source not in ('home', 'outdoor', 'container', 'kiosk', 'advisor', 'calculator', 'product', 'reference', 'catalog', 'direct', 'academy')
    or channel is null or channel not in ('paid-search', 'organic-search', 'email', 'social', 'unknown')
    or category is null or category not in ('purchase', 'kiosk', 'service', 'support', 'academy', 'unspecified')
  then
    raise exception 'Unsupported project event' using errcode = '22023';
  end if;

  insert into lead_private.project_requests as project
    (reference, entry_source, channel, category, started_at, sent_at)
  values (
    $1, $3, $4, $5,
    case when $2 = 'started' then clock_timestamp() end,
    case when $2 = 'sent' then clock_timestamp() end
  )
  on conflict on constraint project_requests_pkey do update
    set started_at = coalesce(project.started_at, excluded.started_at),
        sent_at = coalesce(project.sent_at, excluded.sent_at),
        category = case when project.sent_at is null and excluded.sent_at is not null
          then excluded.category else project.category end
    where project.entry_source = excluded.entry_source and project.channel = excluded.channel;
end;
$$;

revoke all on function public.record_project_event(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.record_project_event(uuid, text, text, text, text) to anon, authenticated;

create view lead_private.project_report as
select
  (coalesce(started_at, sent_at) at time zone 'Europe/Berlin')::date as tag,
  entry_source, channel, category,
  count(started_at) as gestartet,
  count(sent_at) as gesendet,
  count(qualified_at) as qualifiziert,
  count(quoted_at) as angeboten,
  count(won_at) as gewonnen
from lead_private.project_requests
group by 1, 2, 3, 4;
