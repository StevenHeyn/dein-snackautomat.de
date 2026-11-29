# Mitgliederbereich

Der Mitgliederbereich verwendet das Projekt dein-snackautomat-mitglieder für Anmeldung, E-Mail-Bestätigung und geschützte Inhalte. Hinterlege nur den Publishable Key in `mitglieder-config.js`. Die Vending Academy hat ihre eigene Website-Konfiguration.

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

In Supabase unter **Authentication → URL Configuration** die Site URL auf `https://dein-snackautomat.de/mitglieder.html` setzen und dieselbe Adresse als zulässige Redirect-URL eintragen. Die E-Mail-Bestätigung muss aktiv bleiben.

Für die Registrierung externer Adressen unter **Authentication → Emails → SMTP Settings** einen eigenen Mailversand einrichten. Den Versand und die Rückleitung mit einer externen Testadresse prüfen, bevor die Website auf das neue Projekt umgestellt wird.
