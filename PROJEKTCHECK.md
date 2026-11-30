# Projektcheck und Anfragen

Die Projektcheck-Links öffnen das bestehende Kontaktformular im geführten Modus. Web3Forms übermittelt die Anfrage weiterhin. Bei übernommenen Konfigurationen lassen sich die Angaben vor dem Absenden ergänzen. Der öffentliche Kiosk-Planer exportiert JSON, das im Projektcheck eingelesen und mit Raummaßen, Positionen und Geräten als Textfeld an Web3Forms übergeben wird.

## Anfragen auswerten

Im SQL-Editor des Supabase-Projekts **dein-snackautomat-mitglieder**:

```sql
select *
from lead_private.project_report
where tag >= current_date - 28
order by tag desc, entry_source, category;
```

Bei Kontaktanfragen ist „gesendet“ die technische Annahme durch Web3Forms. Bei der Kategorie `academy` ist es eine angenommene neue Registrierung, deren E-Mail-Bestätigung separat erfolgt. Die Auswertung enthält keine Kontaktdaten. Die Referenz steht in der per E-Mail übermittelten Anfrage.

Nach Prüfung einer Anfrage den tatsächlichen Vertriebsstatus anhand dieser Referenz eintragen. Ein Verkaufsangebot setzt die Qualifizierung voraus. Ein Auftrag setzt ein Angebot voraus. Bestehende Zeitpunkte bleiben bei Wiederholung erhalten.

```sql
-- Qualifiziert
update lead_private.project_requests
set qualified_at = coalesce(qualified_at, now())
where reference = '<Projekt-Referenz>'::uuid and sent_at is not null and category <> 'academy';

-- Angebot erstellt
update lead_private.project_requests
set quoted_at = coalesce(quoted_at, now())
where reference = '<Projekt-Referenz>'::uuid and qualified_at is not null;

-- Auftrag gewonnen
update lead_private.project_requests
set won_at = coalesce(won_at, now())
where reference = '<Projekt-Referenz>'::uuid and quoted_at is not null;
```

## Google-Ads-Pilot

Für den ersten Test zwei Suchanzeigengruppen getrennt auswerten. Die Zielseiten geben einen direkten Einstieg in den Projektcheck und zeigen keine Angebotspreise.

| Anzeigengruppe | Eingrenzung für den Start | Ziel |
|---|---|---|
| Outdoor-Snackautomat | „outdoor snackautomat kaufen“, „snackautomat outdoor kaufen“, „sandenvendo outdoor snackautomat“ | `https://dein-snackautomat.de/snackautomat-outdoor.html?utm_source=google&utm_medium=cpc` |
| Verkaufscontainer | „verkaufscontainer mit automaten“, „automatencontainer kaufen“, „automatencontainer bäckerei“ | `https://dein-snackautomat.de/verkaufscontainer.html?utm_source=google&utm_medium=cpc` |

**Anzeigentexte für den Start**

- Outdoor: „Outdoor-Snackautomaten“ · „Modell und Aufstellung klären“ · „Unverbindlicher Projektcheck“. Beschreibung: „Plane deinen Outdoor-Automaten für Gewerbestandorte. Wir prüfen Modell, Kartenzahlung und Aufstellung für dein Vorhaben.“
- Container: „Verkaufscontainer planen“ · „STX mit Locker 18 anfragen“ · „Ausstattung für deinen Standort“. Beschreibung: „Stelle deinen Verkaufscontainer für Snacks, Getränke oder Backwaren zusammen. Sende uns deine Konfiguration zur Prüfung.“

Marktgebiet auf tatsächlich betreute Regionen beschränken. Suchanfragen zu Eigenbau, Privatkauf und Reparaturanleitungen prüfen und bei Bedarf ausschließen. Den Erfolg über qualifizierte Anfragen und Angebote auswerten. Ein Google-Ads-Konto und ein freigegebenes Budget sind zur Veröffentlichung erforderlich.
