# Rennlogik von App 2.1

Stand: 30.11.2026 · Paket 0 · beschreibt, was App 2.1 **tatsächlich tut**, nicht was sie tun sollte. Jede Regel ist durch automatisierte Tests festgehalten (`npm test`). Die Tests laden die unveränderten Dateien aus `app-2.1/` in einen simulierten Browser, mit festen Zeitpunkten statt echter Uhr.

Namen: Pace Up heißt in 2.1 „Pace & Pizza“ (Modus `pizza`), Klassisches Rennen „Normales Rennen“ (Modus `race`). Pace Race ist in 2.1 enthalten und getestet, gehört aber laut Steckbrief nicht zur neuen V1.

| Testdatei in `tests/` | Inhalt |
| --- | --- |
| `pace-up.test.js` | Pace Up |
| `klassisches-rennen.test.js` | Klassisches Rennen |
| `last-one-standing.test.js` | Last One Standing |
| `pace-race.test.js` | Pace Race |
| `allgemein.test.js` | Doppelerfassung, Rückgängig, Scan-Codes, CSV, Prüfen gespeicherter Daten |
| `bedienung.test.js` | Antippen mit Rückfrage, Scanner, Start, Speichern, Neustart, Backup, Zurücksetzen |
| `ganze-sekunden.test.js` | Wo überall auf ganze Sekunden abgerundet wird |
| `urkunden-kids.test.js` | Kids-Wertung auf den Urkunden (`print.js`) |
| `app-2.1-unveraendert.test.js` | `app-2.1/` ist unverändert (Prüfsummen) |

Die Tests sprechen mit der App über einen Treiber (`tests/treiber/app21.js`). Für die neue App wird ein zweiter Treiber geschrieben, dann laufen dieselben Testfälle gegen die neue Rennlogik.

## 1. Grundsätze

- **Rohdaten:** Gespeichert werden nur Startzeitpunkte und Zeiten in Millisekunden, dazu „Fertig“, „Pause“ und „aufgegeben“. Strafen, Gesamtzeiten und Plätze werden bei jeder Anzeige neu berechnet. Nach einer Korrektur stimmt deshalb alles wieder. → `bedienung` „Speichern und Neustart“
- **Ganze Sekunden, abgerundet:** Gewertet und angezeigt wird in ganzen Sekunden, immer abgerundet (9:40,999 = 9:40). Gerundet wird jede einzelne Rundenzeit, nicht erst die Summe. → `ganze-sekunden`
- **Gleichstand:** Gleiche Wertung = gleicher Platz, der folgende Platz wird übersprungen (1, 1, 3). Bei Gleichstand steht die kleinere Startnummer weiter oben. → in jeder Modus-Datei
- **Zeitpunkt der Erfassung:** Es zählt der Moment des Antippens bzw. das erste Zeichen des Scans, auch wenn danach noch eine Rückfrage beantwortet wird. → `bedienung`, `klassisches-rennen` „Rückfrage und Sperre“

## 2. Pace Up (`pace-up.test.js`)

**Ablauf**
- Alle starten jede Runde gemeinsam. Phasen: bereit → Runde läuft → Pause → … → beendet nach der eingestellten Rundenzahl.
- Eine Runde ist vollständig, wenn alle, die in dieser Runde mitlaufen, im Ziel sind. Erst dann kann die nächste starten.
- Zieleinlauf = Zeit seit dem Rundenstart. Ohne laufende Runde, für Unbekannte oder zum Startzeitpunkt selbst wird er abgelehnt.

**Strafe und Gesamtzeit**
- Runde 1 ist die Ausgangsrunde, ohne Vergleich.
- Ab Runde 2: schneller als die eigene Vorrunde → keine Strafe. Gleich schnell oder langsamer → Strafe = langsamste Zeit der Runde − eigene Zeit.
- Verglichen wird mit der tatsächlichen Vorrundenzeit, nie mit Zeit plus Strafe.
- Wer selbst die langsamste Zeit der Runde läuft, bekommt dadurch nie eine Strafe (Differenz 0).
- Gesamtzeit = Summe der Rundenzeiten + Summe der Strafen. Kleinste Gesamtzeit gewinnt.
- Solange jemand unterwegs ist, ist die Runde vorläufig: Der Vergleich ist sichtbar, aber es gibt noch keine Strafe, und die Runde zählt weder zur Gesamtzeit noch zum Platz.

**Fertig, Pause, Wiedereinstieg**
- „Fertig“: Die Person wird nicht mehr erwartet. Gilt ab der laufenden Runde; war sie darin schon im Ziel, ab der nächsten. Sie hat keinen Platz und steht am Ende der Liste, ihre Zeiten bleiben sichtbar.
- „Fertig“ lässt sich als Versehen zurücknehmen, solange die betroffene Runde läuft und keine Zeit darin steht.
- „Weiterlaufen“ vor einer verpassten Runde: bleibt regulär gewertet.
- „Weiterlaufen“ nach mindestens einer ausgesetzten Runde: Die Person ist „außer Wertung“ (a. W.), ohne Platz, hinter den Gewerteten und vor „Fertig“. Verglichen wird mit der letzten tatsächlich gelaufenen Runde.
- Wer außer Wertung mitläuft, zählt bei der langsamsten Zeit der Runde mit und bekommt selbst Strafen.
- Wiedereinstieg ist nicht mehr möglich, wenn keine Runde mehr übrig ist.

**Kinder**
- „Kind“ ist in der Wertung von 2.1 ohne Wirkung: Kinder stehen in der Gesamtwertung, zählen bei der langsamsten Zeit mit und erhöhen so die Strafen aller. Eine Kids-Wertung gibt es nur auf den Urkunden (Abschnitt 7).

**Präzisionswertung**
- Zuerst die wenigsten Regelverstöße (Runde nicht schneller als die vorige), dann die kleinste Differenz zwischen Runde 1 und der letzten vollständigen Runde. Strafzeiten spielen keine Rolle.
- Erst ab zwei vollständigen Runden. „Fertig“ und „außer Wertung“ sind nicht dabei.

**Korrektur**
- Eine geänderte Rundenzeit ändert Vergleich, Strafen (auch die der anderen), Gesamtzeit und Plätze. Die Eingabe wird als volle Sekunde gespeichert.
- Eine gelöschte Zeit in der letzten Runde öffnet diese Runde wieder.

**Außerdem:** Laufrichtung nach Startnummer (ungerade beginnt im Uhrzeigersinn, gerade dagegen, Wechsel nach jeder Runde), Platzierungspfeile gegenüber der vorherigen Runde.

## 3. Klassisches Rennen (`klassisches-rennen.test.js`)

- Ein gemeinsamer Start. Jede Zieldurchfahrt zählt eine Runde; gespeichert wird die Zeit seit dem Start.
- Wer alle Runden hat, ist im Ziel und wird nicht weiter gezählt. Das Rennen endet, wenn alle im Ziel sind oder aufgegeben haben, oder von Hand über „Rennen beenden“.
- **Platzierung während des Rennens:** mehr Runden liegt vorne, bei gleich vielen Runden die frühere Durchfahrt. Wer noch keine Durchfahrt hat, hat keinen Platz.
- **Platzierung nach dem Rennen:** nach Gesamtzeit, mit Rückstand auf Platz 1. Nach „Rennen beenden“ zählen gelaufene Runden und Zeit.
- **Rundenzeit** = Differenz der abgerundeten Zwischenzeiten. Die Rundenzeiten ergeben zusammen genau die Gesamtzeit.
- **Rückfrage beim Antippen:** weniger als 2:00 Minuten seit der letzten eigenen Durchfahrt (bzw. dem Start) → „Wirklich eine Runde?“. Bei „Ja“ zählt die Zeit des Antippens. Ab genau 2:00 ohne Rückfrage.
- **Sperre beim Scannen:** weniger als 1:00 Minute → abgelehnt, ohne Rückfrage. Zwischen 1:00 und 2:00 wird ein Scan ohne Rückfrage gezählt.
- Solange eine Rückfrage offen ist, nimmt die App keine anderen Knöpfe an. Scans gehen weiter.
- **Korrektur:** Wird eine Rundenzeit geändert, verschieben sich diese und alle späteren Zwischenzeiten der Person um ganze Sekunden.
- **Nachtragen:** Eine vergessene Durchfahrt kann nur am Ende der eigenen Runden angehängt werden, höchstens bis zur eingestellten Rundenzahl. Sie kann das Rennen beenden. Löschen lässt sich nur die letzte Runde.
- **Aufgeben:** kein Platz, am Ende der Liste, gelaufene Runden bleiben sichtbar. Zurücknehmen geht, solange das Rennen nicht von Hand beendet wurde.

## 4. Last One Standing und Pace Race (`last-one-standing.test.js`, `pace-race.test.js`)

- **Zeitlimit:** Last One Standing hat jede Runde dasselbe Limit. Beim Pace Race gilt Startlimit − (Runde − 1) × Verkürzung, nie kürzer als 1:00. Jede Runde speichert beim Start ihr Limit; spätere Änderungen gelten nur für neue Runden.
- **Im Limit:** Genau im Limit zählt noch. Darüber wird der Zieleinlauf abgelehnt und nicht gespeichert.
- **Zielschluss:** Zum Zeitpunkt Rundenstart + Limit scheidet aus, wer noch unterwegs ist. Die App prüft das alle 250 ms. Sind alle vorher zurück, ist die Runde sofort vollständig.
- **Nach dem Zielschluss:** Antippen und Scans werden abgelehnt („bereits ausgeschieden“ bzw. „gerade läuft keine Runde“).
- **Start im Takt:** Bei Last One Standing startet die nächste Runde voreingestellt automatisch genau zum Zielschluss, mit Countdown; von Hand lässt sie sich davor nicht starten. Beim Pace Race startet sie voreingestellt von Hand.
- **App war zu:** Unter 1 Minute Verspätung wird der Zielschluss nachgeholt und die nächste Runde rückwirkend zum geplanten Zeitpunkt gestartet. Über 1 Minute wird nur der Zielschluss nachgeholt, der Start bleibt von Hand.
- **Rennende:** sobald höchstens eine Person übrig ist, oder über „Rennen beenden“ (während einer Runde = sofortiger Zielschluss).
- **Wertung:** mehr geschaffte Runden liegt vorne. Bei gleich vielen Runden liegt vorne, wer länger dabei war, danach die kleinere Gesamtzeit der geschafften Runden. Gleichstand teilt den Platz.
- Alle haben einen Platz, auch Ausgeschiedene und Aufgegebene, sobald eine Runde abgeschlossen ist.
- **Aufgeben:** unterwegs zählt die laufende Runde nicht; nach dem eigenen Zieleinlauf zählt sie noch. Zurücknehmen geht, bis die betroffene Runde abgeschlossen ist.
- **Korrektur:** Eine Zeit über dem Limit lässt die Person in dieser Runde ausscheiden; eine nachgetragene Zeit im Limit bringt sie zurück ins Rennen.

## 5. Erfassen, Scanner, Start (`allgemein.test.js`, `bedienung.test.js`)

- **Doppelerfassung (Runden-Modi):** Wer in der Runde schon erfasst ist, wird nicht noch einmal erfasst; die erste Zeit bleibt. Beim Antippen kommt eine Fehlermeldung, beim Scan der Hinweis „Schon im Ziel“.
- **Rückfrage und Sperre (Runden-Modi):** wie beim Klassischen Rennen, gerechnet ab dem Rundenstart: Antippen unter 2:00 mit Rückfrage, Scan unter 1:00 abgelehnt.
- **Rückgängig:** „Letzten Zieleinlauf zurücknehmen“ oder einen bestimmten der aktuellen Runde. Der Zieleinlauf einer vollständigen Runde öffnet die Runde wieder. Frühere Runden nur per Korrektur.
- **Scan-Codes:** `PP07` = Startnummer 7 (führende Nullen egal, bis 4 Ziffern), `PAP003` = interne ID, `PPSTART` = Start-Karte. Groß- und Kleinschreibung, Leer- und Sonderzeichen werden ignoriert. Alles andere ist „Unbekannter Code“, auch `LAPS016`.
- **Scanner als Tastatur:** Ein Code endet mit Enter oder nach 0,25 s Pause. Mehr als 0,3 s zwischen zwei Zeichen ergibt keinen Scan. Eingaben in Textfeldern zählen nicht.
- **Doppelte Startnummern** sind in 2.1 möglich; ein Scan trifft dann die erste Person in der Liste.
- **Start:** Mit Countdown (voreingestellt) startet die Runde genau 3 Sekunden nach dem Antippen oder dem Scan der Start-Karte. Ohne Countdown im Moment des Antippens. Der Countdown lässt sich abbrechen.

## 6. Speichern, Backup, Export (`bedienung.test.js`, `allgemein.test.js`)

- Nach jeder Eingabe steht der vollständige Stand im Gerätespeicher. Nach Schließen und Öffnen mitten in der Runde läuft die Rundenzeit weiter.
- Schlägt das Speichern fehl, erscheint ein Warnhinweis; die Erfassung läuft im Arbeitsspeicher weiter.
- Ist der Gerätespeicher unlesbar oder ungültig, startet 2.1 ohne Meldung mit den Demo-Teilnehmern.
- **Backup:** „Backup speichern“ schreibt den vollständigen Stand als Datei. „Backup laden“ ersetzt nach Rückfrage den Stand; die Ergebnisse sind danach identisch.
- **Prüfung beim Laden:** nur die Grundstruktur (Datenversion, Einstellungen, Teilnehmerliste, Rundenliste). Ob Zeiten, Runden und Teilnehmer zusammenpassen, wird nicht geprüft.
- **CSV:** eine Zeile je Person in der Reihenfolge des Leaderboards, für Excel (Semikolon, Windows-Zeilenenden). Pace Up mit Strafen und Präzisionswertung, aber ohne Startnummer. Die anderen Modi mit Startnummer, geschafften Runden, schnellster Runde und bei Last One Standing/Pace Race dem Grund des Ausscheidens. „Kind“ steht in keinem Export.
- **Event zurücksetzen:** nur nach Eintippen von RESET, wahlweise mit oder ohne Teilnehmer.

## 7. Kids-Wertung auf den Urkunden (`urkunden-kids.test.js`)

- Die Kids-Wertung ist die Reihenfolge der Gesamtwertung, nur unter den Kindern. Bei Pace Up also Gesamtzeit inklusive Strafen, sonst Runden und Zeit.
- Auf der Urkunde steht ein Platz nur bei Platz 1–3: Gesamtwertung, Kids-Wertung und bei Pace Up Präzisionswertung. Ein Kind kann mehrere Plätze haben.
- Gleiche Wertung = gleicher Kids-Platz (1, 1, 3).
- In der Kids-Wertung stehen alle Kinder mit mindestens einer gewerteten Runde, auch „Fertig“, „außer Wertung“ und „aufgegeben“. Sie liegen hinter Kindern mit mehr Runden.
- Gruß: „Campione!“ für Gesamtplatz 1, „Bravissimo!“ für jeden anderen Podestplatz, „Bravo!“ für Kinder ohne Podest, sonst „Grande!“.

## Fragen an Michi

**Beantwortet am 30.11.2026:** Michis Entscheidungen stehen in `docs/05_Entscheidungen_technische_Grundlage.md`, Abschnitt „Entscheidungen nach Paket 0“, mit denselben Nummern. Die Fragen bleiben hier als Begründung stehen. Die Tests halten weiter das Verhalten von 2.1 fest.

**A. Bitte vor Paket 1 beantworten**

1. **Pace Up, ganze Sekunden beim Vergleich.** Wer 9:40,9 und danach 9:40,0 läuft, ist 0,9 s schneller, gilt aber als „nicht schneller“ und bekommt eine Strafe, weil beide Zeiten als 9:40 zählen. Das folgt aus „Wertung in ganzen Sekunden wie in 2.1“. Soll das so bleiben?
2. **Pace Up, Kinder getrennt (neue Regel).** Wer die langsamste Zeit seiner Gruppe läuft, bekommt keine Strafe. Mit der Trennung gilt das je Gruppe: Ist nur ein Kind dabei, bekommt es nie eine Strafe; bei zwei Kindern kann nur das schnellere eine bekommen. Ist das so gewollt?
3. **Pace Up, „außer Wertung“.** Wer außer Wertung mitläuft, zählt in 2.1 bei der langsamsten Zeit mit und erhöht so die Strafen der Gewerteten. Übernehmen, oder sollen nur gewertete Personen die langsamste Zeit bestimmen?
4. **Kids-Wertung.** In 2.1 stehen Kinder mit „Fertig“, „außer Wertung“ oder „aufgegeben“ in der Kids-Wertung und können dort Platz 1–3 bekommen, während sie in der Gesamtwertung keinen Platz haben. `docs/05` sagt: Aufgegeben und außer Wertung ohne Platz. Soll die Kids-Wertung der neuen App dieselben Regeln haben wie die Gesamtwertung?
5. **Last One Standing, „aufgegeben“.** In 2.1 hat jeder einen Platz nach geschafften Runden, auch wer aufgibt. `docs/05` sagt allgemein „Aufgegeben (DNF): keine Platzierung“, zugleich „Last One Standing wie in 2.1“. Ich würde bei Last One Standing wie 2.1 werten, weil Aufhören zwischen zwei Runden dort der normale Weg ist. Bitte bestätigen.
6. **Last One Standing, gleich viele Runden.** Wer vor Runde 6 aufgibt und wer in Runde 6 am Limit scheitert, gilt als gleich lange dabei; es entscheidet die kleinere Gesamtzeit der geschafften Runden. Schafft in der letzten Runde niemand das Limit, gewinnt ebenfalls die kleinere Gesamtzeit. Soll die Gesamtzeit so entscheiden, oder teilen sich Personen mit gleich vielen Runden den Platz?
7. **Sperre früher Scans.** 2.1 lehnt Scans in der ersten Minute ab. Der Steckbrief sagt für die neue App „unmöglich frühe QR-Scans werden immer gesperrt“, nennt aber keine Grenze. Feste 1:00 Minute wie in 2.1, oder aus der Rundenlänge berechnet?
8. **Laufrichtung bei Pace Up.** 2.1 zeigt je Runde die Laufrichtung nach Startnummer. In Steckbrief und Konzept steht dazu nichts. In die neue App übernehmen, weglassen, oder auf die Liste „später“?

**B. Auffälligkeiten in 2.1 – mein Vorschlag, bitte kurz bestätigen**

9. **Rückfrage blockiert andere Knöpfe.** Solange „Wirklich im Ziel?“ offen ist, wird niemand anderes per Antippen erfasst. Vorschlag: Die Rückfrage der neuen App hält die Erfassung anderer nicht auf.
10. **Gelöschte Zeit in einer früheren Runde (Pace Up).** Diese Runde zählt dann für niemanden mehr, die Gesamtzeiten aller sinken, und die Präzisionswertung nimmt eine falsche „letzte Runde“. Vorschlag: Die neue App zeigt die Runde deutlich als unvollständig und weist auf die fehlende Zeit hin.
11. **Beschädigter Gerätespeicher.** 2.1 startet ohne Meldung mit Demo-Daten; die nächste Eingabe überschreibt den alten Stand. Vorschlag: Die neue App meldet das, bewahrt die alten Daten auf und bietet die Wiederherstellung an.
12. **Backup-Prüfung.** 2.1 prüft nur die Grundstruktur. Vorschlag: Die neue App prüft Backups vollständig und lehnt widersprüchliche Dateien mit verständlicher Meldung ab.
13. **Nachgetragene Durchfahrt (Klassisches Rennen).** Sie steht nicht im Protokoll der Durchfahrten; „letzte Erfassung zurücknehmen“ trifft danach eine andere Person als erwartet. Vorschlag: In der neuen App ist jede Erfassung und jede Korrektur ein eigener Eintrag mit Zeitpunkt und Quelle, wie in CLAUDE.md vorgesehen.
14. **Bis 0,999 s über dem Limit.** Bei Last One Standing und Pace Race zählt 15:00,999 noch als 15:00, wenn der Zielschluss in diesem Moment noch nicht ausgelöst wurde (höchstens 0,25 s Fenster). Vorschlag: Die neue App nimmt nach Rundenstart + Limit keinen Zieleinlauf mehr an.
