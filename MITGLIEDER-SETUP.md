# Mitgliederbereich

Der Mitgliederbereich verwendet das Projekt dein-snackautomat-mitglieder für Anmeldung, E-Mail-Bestätigung und geschützte Inhalte. Hinterlege nur den Publishable Key in `mitglieder-config.js`. Die Vending Academy hat ihre eigene Website-Konfiguration.

## Registrierung und Geschäftsprofil

Das Grundschema steht in `mitglieder-schema.sql`. Danach `mitglieder-gemeinsamer-code.sql` ausführen. Nach der E-Mail-Bestätigung schaltet die Datenbank neue Mitglieder erst frei, wenn Einladung und vollständiges Geschäftsprofil vorliegen. Kontaktdaten stehen in `member_private.profiles`. Die Freischaltung und das Profil werden gemeinsam gespeichert. Der Zeitpunkt in `site_members.joined_at` zählt damit für die tägliche Anmeldeauswertung. Vor der Umstellung freigeschaltete Mitglieder behalten ihren Zugang.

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

## Einkaufskontakte

Die Kontaktseite wird unter `/einkaufskontakte.html` in `public.member_pages` gepflegt. Persönliche Kontaktdaten gehören nicht in die öffentlichen Dateien oder die Git-Historie.

## Newsletter für Mitglieder

Das Datenbankschema steht in `mitglieder-newsletter.sql`. Die Edge Function
`supabase/functions/member-newsletter/index.ts` wird im Mitgliederprojekt als
`member-newsletter` mit deaktivierter JWT-Prüfung am Gateway veröffentlicht.
Sie prüft die Sitzung und Mitgliedschaft bei Kontovorgängen selbst. Links aus
E-Mails funktionieren mit einem eigenen Token ohne Mitgliedersitzung.

Hinterlege im Supabase-Projekt unter **Edge Functions → Secrets** das Secret
`NEWSLETTER_SMTP_URL` für den Absender `noreply@dein-snackautomat.de`. Es hat das
Format `smtps://BENUTZER:PASSWORT@SMTP-HOST:465`. Kodiere Sonderzeichen in
Benutzername und Passwort für die URL. Das Secret gehört ausschließlich in
Supabase. Die Newsletter-Anmeldung und die Hinweise erscheinen erst, wenn
eine passende SMTP-Konfiguration erkannt wird. Prüfe danach mit einem
Testkonto die Zustellung, Bestätigung und Abmeldung.

Für Newsletter-Ausgaben gilt ebenfalls `noreply@dein-snackautomat.de` als Absender.
Für eine Newsletter-Ausgabe liest die Datenbankadministration die Empfänger
unmittelbar vor dem Versand aus `public.member_newsletter_recipients`.
Jede Ausgabe benötigt den zugehörigen individuellen `unsubscribe_url`.
Führe Empfänger nicht als dauerhafte Kopie außerhalb dieser Auswahl, damit
jeder Versand aktuelle Abmeldungen berücksichtigt.

## SenVend-Störungsbenachrichtigungen

`senvend-status.sql` legt die Status- und Versandtabellen an. Die Edge Function
unter `supabase/functions/senvend-status/` nutzt die öffentlichen Statusdaten
von SenVend und den vorhandenen Newsletter-SMTP-Zugang. Beim Deployment
`__SENVEND_TIMER_HASH__` durch den SHA-256-Hash des Cron-Bearer-Tokens ersetzen.
Das Token selbst liegt im Supabase Vault unter `senvend_status_cron_bearer`.
Die Funktion prüft dessen Hash selbst.

Der Cron-Job `senvend-terminal-status-3x` löst die Funktionsaufrufe um 08:00,
14:00 und 20:00 Uhr in der Zeitzone Europe/Berlin aus. Prüfergebnis und
Versandausgänge stehen in `status_private.senvend_state` und
`status_private.senvend_deliveries`. Technisch nicht eindeutige Versandversuche
werden protokolliert und nicht automatisch erneut zugestellt.

Der gleiche Job prüft Nayax. `nayax-status.sql` legt dafür eigene Status- und
Versandtabellen in `status_private` an. Die Nayax-Auswahl umfasst Transaktionen
und Mobilfunk für Deutschland und die Statusgruppe „Rest of Europe“. Quelle
ist https://status.nayax.com/. Die Statusmeldungen der beiden Anbieter werden
unabhängig verarbeitet.

CCV veröffentlicht unter https://onlinepayments.ccvlab.eu/status/ Meldungen
zum E-Commerce. Für CCV-Zahlungsterminals sowie Televend und Vendon wurde
keine geeignete öffentliche Terminal-Statusquelle gefunden.

## Renner & Penner

`renner-penner.sql` legt das Schema `ranking_private` mit der Tabelle
`machine_rankings` und der Funktion `ranking_private.publish(payload jsonb)` an.
Die Funktion speichert pro Woche nur Platz und Einstufung je Produkt und Automat
(keine Umsätze, keine Stückzahlen) und schreibt die fertige Seite nach
`public.member_pages` unter `/renner-penner.html`. Der Trend vergleicht mit der
Vorwoche. Die Funktion ist nur für die Service-Rolle aufrufbar.

Eine geplante Aufgabe wertet jeden Montag die SenVend-Verkäufe der letzten
90 Tage aus und ruft die Funktion mit dem neuen Ranking auf.
