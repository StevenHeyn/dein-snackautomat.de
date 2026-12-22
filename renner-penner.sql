-- Renner-/Penner-Ranking für den Mitgliederbereich.
-- Die wöchentliche Aktualisierung ruft ranking_private.publish(payload) mit der
-- Service-Rolle auf. Die Funktion speichert nur Platzierungen und Einstufungen
-- (keine Umsätze, keine Stückzahlen) und schreibt die fertige Seite nach
-- public.member_pages unter /renner-penner.html.
--
-- Payload:
-- {"stand":"2026-12-07","automaten":[{"name":"SMX Barmstedt","produkte":[
--   {"produkt":"RED BULL 0,25l Dose","einstufung":"Renner","platz":1}, ...
--   {"produkt":"FUMOT Liquid Dr. Blue","einstufung":"Neu","platz":null}]}]}
-- einstufung: Renner | Mittelfeld | Penner | Neu

create schema if not exists ranking_private;
revoke all on schema ranking_private from public, anon, authenticated;

create table if not exists ranking_private.machine_rankings (
  stand date not null,
  machine text not null,
  machine_order int not null,
  product text not null,
  category text not null check (category in ('Renner', 'Mittelfeld', 'Penner', 'Neu')),
  position int check (position > 0),
  primary key (stand, machine, product)
);
alter table ranking_private.machine_rankings enable row level security;
revoke all on ranking_private.machine_rankings from public, anon, authenticated;

create or replace function ranking_private.esc(value text)
returns text language sql immutable set search_path = '' as $$
  select replace(replace(replace(replace(replace(coalesce(value, ''),
    '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;'), '''', '&#39;')
$$;

create or replace function ranking_private.render_page()
returns text language plpgsql set search_path = '' as $$
declare
  current_stand date;
  previous_stand date;
  machines text := '';
  machine_row record;
  item record;
  rows_html text;
  trend text;
  german_months text[] := array['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
  stand_text text;
begin
  select max(stand) into current_stand from ranking_private.machine_rankings;
  if current_stand is null then raise exception 'Kein Ranking vorhanden'; end if;
  select max(stand) into previous_stand from ranking_private.machine_rankings where stand < current_stand;
  stand_text := extract(day from current_stand)::int || '. ' || german_months[extract(month from current_stand)::int] || ' ' || extract(year from current_stand)::int;

  for machine_row in
    select machine, min(machine_order) as machine_order from ranking_private.machine_rankings
    where stand = current_stand group by machine order by 2
  loop
    rows_html := '';
    for item in
      select r.product, r.category, r.position, p.position as previous_position, (p.product is not null) as was_listed
      from ranking_private.machine_rankings r
      left join ranking_private.machine_rankings p
        on p.stand = previous_stand and p.machine = r.machine and p.product = r.product
      where r.stand = current_stand and r.machine = machine_row.machine
      order by r.position is null, r.position, r.product
    loop
      trend := case
        when item.position is null then '<span class="trend" aria-label="noch nicht eingestuft">–</span>'
        when previous_stand is null then '<span class="trend">–</span>'
        when not item.was_listed or item.previous_position is null then '<span class="trend new">neu im Ranking</span>'
        when item.position < item.previous_position then '<span class="trend up" aria-label="aufgestiegen">▲</span>'
        when item.position > item.previous_position then '<span class="trend down" aria-label="abgestiegen">▼</span>'
        else '<span class="trend same" aria-label="unverändert">●</span>'
      end;
      rows_html := rows_html || '<tr class="cat-' || lower(item.category) || '"><td class="pos">'
        || coalesce(item.position::text || '.', '–') || '</td><td>' || ranking_private.esc(item.product)
        || '</td><td><span class="badge ' || lower(item.category) || '">'
        || case item.category when 'Neu' then 'Neu im Sortiment' else item.category end
        || '</span></td><td>' || trend || '</td></tr>';
    end loop;
    machines := machines || '<section class="section machine"><div class="wrap"><h2>' || ranking_private.esc(machine_row.machine)
      || '</h2><div class="table-wrap"><table><thead><tr><th scope="col">Platz</th><th scope="col">Produkt</th><th scope="col">Einstufung</th><th scope="col">Trend</th></tr></thead><tbody>'
      || rows_html || '</tbody></table></div></div></section>';
  end loop;

  return '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    || '<meta name="robots" content="noindex,nofollow"><title>Renner &amp; Penner | Mitgliederbereich dein-snackautomat.de</title>'
    || '<link rel="stylesheet" href="/wissen.css"><style>'
    || '.table-wrap{overflow-x:auto;border:1px solid var(--border);border-radius:14px;background:var(--surface)}'
    || 'table{width:100%;border-collapse:collapse;font-size:15px}th,td{padding:11px 14px;text-align:left;border-bottom:1px solid #3e2f27;vertical-align:middle}'
    || 'th{font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:#e6ae76;background:var(--surface2)}tbody tr:last-child td{border-bottom:0}'
    || 'td.pos{font-weight:850;width:4.5rem;color:var(--text)}.badge{display:inline-block;padding:3px 10px;border-radius:999px;font-size:13px;font-weight:750;white-space:nowrap}'
    || '.badge.renner{background:#244a2c;color:#c9f0cf}.badge.mittelfeld{background:#3a312b;color:#e3d3c5}.badge.penner{background:#5a2620;color:#ffd0c7}.badge.neu{background:#1f3a52;color:#cfe6ff}'
    || '.trend{font-size:13px;color:var(--muted);white-space:nowrap}.trend.up{color:#8fdc9c}.trend.down{color:#ff9d8c}.trend.new{color:#9fcdf5}'
    || '.legend{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}.machine h2{margin-top:0}'
    || '</style></head><body>'
    || '<a style="display:block;padding:.55rem 1rem;background:#2d1a12;color:#fff;font:1rem system-ui" href="/mitglieder.html">Mitgliederbereich</a>'
    || '<header><div class="wrap"><a href="/index.html"><img src="/assets/dein-snackautomat-logo-neu.svg" alt="dein-snackautomat.de" width="215" height="72"></a>'
    || '<nav><a href="/wissen.html">Wissensdatenbank</a><a href="/spiralkonfigurator.html">Spiralkonfigurator</a><a href="/vorlagen.html">Vorlagen</a></nav></div></header>'
    || '<main><section class="hero"><div class="wrap"><span class="eyebrow">Sortiment &amp; Abverkauf</span><h1>Renner &amp; Penner</h1>'
    || '<p class="lead">Welche Produkte in unseren Automaten am besten laufen und welche kaum gekauft werden. Die Reihenfolge ergibt sich aus dem Abverkauf der letzten 90 Tage.</p>'
    || '<p class="count">Stand: ' || stand_text || ' · wird jeden Montag aktualisiert</p>'
    || '<div class="legend"><span class="badge renner">Renner</span><span class="badge mittelfeld">Mittelfeld</span><span class="badge penner">Penner</span><span class="badge neu">Neu im Sortiment</span></div></div></section>'
    || machines
    || '<section class="section alt"><div class="wrap article"><h2>So entsteht das Ranking</h2><ul>'
    || '<li>Gewertet wird das aktuelle Sortiment jedes Automaten. Ausgelistete Produkte erscheinen nicht.</li>'
    || '<li>Platz 1 ist das Produkt, das sich im Wochenschnitt am häufigsten verkauft. Neu aufgenommene Produkte werden ab ihrem ersten Verkauf gemessen.</li>'
    || '<li>Renner sind die oberen 20 %, Penner die unteren 20 % je Automat. Produkte, die kürzer als drei Wochen im Automaten sind, stehen als „Neu im Sortiment“ ohne Platz am Ende.</li>'
    || '<li>Der Trend vergleicht mit dem Ranking der Vorwoche.</li>'
    || '<li>Die Liste zeigt bewusst keine Umsätze und keine Stückzahlen. Sie gilt für die jeweiligen Standorte und lässt sich nicht ohne Weiteres auf andere Standorte übertragen.</li>'
    || '</ul></div></section></main>'
    || '<footer><div class="wrap"><a href="/kontakt.html">Kontakt</a><a href="/impressum.html">Impressum</a><a href="/datenschutz.html">Datenschutz</a></div></footer></body></html>';
end;
$$;

create or replace function ranking_private.publish(payload jsonb)
returns text language plpgsql set search_path = '' as $$
declare
  new_stand date := (payload->>'stand')::date;
  machine jsonb;
  machine_no int;
  page text;
begin
  if new_stand is null or jsonb_typeof(payload->'automaten') <> 'array' then
    raise exception 'Payload braucht stand und automaten';
  end if;
  delete from ranking_private.machine_rankings where stand = new_stand;
  for machine, machine_no in select value, ordinality from jsonb_array_elements(payload->'automaten') with ordinality loop
    insert into ranking_private.machine_rankings (stand, machine, machine_order, product, category, position)
    select new_stand, machine->>'name', machine_no, p->>'produkt', p->>'einstufung', nullif(p->>'platz', '')::int
    from jsonb_array_elements(machine->'produkte') as p;
  end loop;
  page := ranking_private.render_page();
  insert into public.member_pages (path, html) values ('/renner-penner.html', page)
  on conflict (path) do update set html = excluded.html;
  return 'Ranking ' || new_stand || ' veröffentlicht';
end;
$$;

revoke all on function ranking_private.esc(text), ranking_private.render_page(), ranking_private.publish(jsonb) from public, anon, authenticated;
