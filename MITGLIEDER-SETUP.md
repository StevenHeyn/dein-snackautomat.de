# Mitgliederbereich

Die Website verwendet das Supabase-Projekt der Vending Academy für Anmeldung und E-Mail-Bestätigung. Die Mitgliedschaft ist eine eigene Berechtigung. Bestehende Academy-Konten können einen Einladungscode im Mitgliederbereich einlösen. Die Academy-Kursberechtigungen werden unabhängig verwaltet.

## Gemeinsamen Einladungscode wechseln

Im Supabase SQL Editor ausführen. Die Abfrage ersetzt den bisherigen gemeinsamen Code. Der neue Code gilt für beliebig viele Registrierungen, bis er erneut gewechselt wird. Bestehende Mitgliedschaften bleiben gültig.

```sql
with retired as (
  update member_private.invites set expires_at = now()
  where expires_at = 'infinity'::timestamptz
), invitation as materialized (
  select replace(gen_random_uuid()::text, '-', '') as code
), saved as (
  insert into member_private.invites (code_hash, expires_at)
  select encode(sha256(convert_to(code, 'UTF8')), 'hex'), 'infinity'::timestamptz
  from invitation
  returning code_hash
)
select invitation.code from invitation cross join saved;
```

Mitgliedschaften lassen sich über `public.site_members` verwalten. Durch das Entfernen einer Zeile endet der Zugriff auf die Inhalte beim nächsten Abruf.

## Inhalte pflegen

Die öffentlichen HTML-Dateien für die Werkzeuge und Wissensartikel prüfen die Sitzung. Die vollständigen Seiten werden unter ihrem jeweiligen URL-Pfad in `public.member_pages` gepflegt und über Row Level Security an Mitglieder ausgeliefert. Neue geschützte Seiten benötigen eine öffentliche Anmeldeseite am gewünschten Pfad sowie den Inhaltseintrag in Supabase. Veröffentlichte Quelltexte aus früheren GitHub-Versionen bleiben in der öffentlichen Historie auffindbar.

In Supabase unter **Authentication → URL Configuration** muss `https://dein-snackautomat.de/mitglieder.html` als Redirect-URL zulässig sein. Die E-Mail-Bestätigung muss aktiv bleiben.
