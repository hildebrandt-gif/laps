# PLAN.md · LAPS by THISDAY

Stand: 01.12.2026 · Paket 0 und Paket 1 abgenommen und in `main` · Aktuelles Paket: **2 (Plan in Abstimmung)**

Arbeitspakete in Reihenfolge. Jedes Paket endet mit einem Prüfpunkt: Michi testet auf dem iPad und gibt das nächste Paket frei. Den Fortschritt hier knapp nachtragen (Häkchen, Datum, offene Punkte).

## Paket 0 · Sicherheitsnetz für die Rennlogik

Ziel: Das Verhalten der bewährten App 2.1 wird durch automatisierte Tests festgehalten, bevor irgendetwas neu gebaut wird. Dazu ein Technikvorschlag für den Neuaufbau.

**Wichtig:** `app-2.1/` bleibt unverändert. Tests laufen gegen den bestehenden Code (z. B. `app-2.1/app.js` in einer simulierten Browser-Umgebung laden oder die Funktionen ohne Verhaltensänderung einbinden). Keine echten Teilnehmerdaten als Testdaten.

- [x] **0.1 Repository einrichten:** Testumgebung im Repository-Stamm (z. B. `package.json`, Testordner), ein Befehl führt alle Tests aus. `app-2.1/` wird von Vercel unverändert ausgeliefert.
- [x] **0.2 Tests der Rennlogik von 2.1** mit festen Zeitpunkten (keine echte Uhr), mindestens:
  - Pace Up (in 2.1 „Pace & Pizza“): Rundenstart, Zieleinlauf (Zeit im Moment des Antippens), Vergleich mit der eigenen Vorrunde, Strafe = langsamste Zeit der Runde − eigene Zeit, Strafen erst final bei vollständiger Runde, Gesamtzeit, gleiche Zeit = gleicher Platz, Pause/Aussteigen/Wiedereinstieg („außer Wertung“), Kinder bei der langsamsten Zeit und in der Kids-Wertung, Präzisionswertung
  - Klassisches Rennen (in 2.1 „Normales Rennen“): Rundenzählung, Platzierung während und nach dem Rennen, Rückfrage bzw. Sperre bei erneuter Durchfahrt kurz nacheinander, Korrektur einer Rundenzeit (spätere Zwischenzeiten verschieben sich), nachgetragene Durchfahrt
  - Last One Standing und Pace Race: Zeitlimit je Runde (beim Pace Race kürzer werdend), automatisches Ausscheiden beim Zielschluss, Ablehnung von Scans nach Zielschluss, Rennende bei höchstens einer Person, Wertungsreihenfolge
  - Allgemein: Doppelerfassung, Rückgängig, Aufgeben, Scan-Erkennung (`PP07`, `PAP003`, `PPSTART`), CSV-Export, Laden und Prüfen gespeicherter Daten (Backup)
- [x] **0.3 Regeln dokumentieren:** `docs/rennlogik-2.1.md` beschreibt kurz und eindeutig, was 2.1 tatsächlich tut, mit Verweis auf die Tests. Unklare oder überraschende Stellen als Liste „Fragen an Michi“ sammeln, nicht selbst entscheiden.
- [x] **0.4 Technikvorschlag für den Neuaufbau** (nur Vorschlag, noch kein Code): Sprache, Framework, lokaler Speicher, Offline-Technik, Tests, Struktur des Design-Systems (Farben als Bedeutungen, Sonnenmodus, Vereinsfarbe), responsive für iPad, Smartphone und Desktop, spätere Anbindung von Supabase und Paddle, späterer App Store per Capacitor. Kurz begründet, mit Alternativen, wo es eine echte Wahl gibt.

**Fertig, wenn:** alle Tests mit einem Befehl grün laufen und alle vier Modi abdecken · `app-2.1/` unverändert ist · `docs/rennlogik-2.1.md` und der Technikvorschlag vorliegen · Michi eine kurze Zusammenfassung mit den offenen Fragen bekommen hat.

**Stand 30.11.2026:** `npm test` führt 237 Tests in 9 Dateien aus, alle grün; GitHub führt sie bei jedem Push aus (`.github/workflows/tests.yml`). Zusätzlich zu 0.2 festgehalten: Wertung in ganzen Sekunden (abgerundet) und die Kids-Wertung der Urkunden (`print.js`). Ein Prüfsummen-Test stellt sicher, dass `app-2.1/` unverändert ist. Die Tests laufen über einen Treiber (`tests/treiber/app21.js`); für die neue App kommt ein zweiter Treiber, dann laufen dieselben Testfälle gegen die neue Logik.

**Entschieden am 30.11.2026:** Michis Antworten auf die 14 Fragen stehen in `docs/05`, Abschnitt „Entscheidungen nach Paket 0“. Technikwahl freigegeben: TypeScript, React mit Vite, IndexedDB (`idb`), Service Worker (Vite-PWA-Baustein), Vitest und Playwright; Begründung in `docs/technikvorschlag.md`. Die neue App bekommt ein zweites Vercel-Projekt; das bestehende Projekt liefert weiter nur `app-2.1/` aus.

**Bekannte, gewollte Unterschiede zur neuen App (nicht in 2.1 ändern):** Sie stehen vollständig in `docs/05` („Abgleich mit App 2.1“ und „Entscheidungen nach Paket 0“): Kinder-Strafen bei Pace Up getrennt mit Ersatzstrafe, außer Wertung ohne Einfluss auf Strafen, Kids-Wertung wie Gesamtwertung, Last One Standing nur nach Runden, drei Sicherheitsmechanismen statt der festen Grenzen von 2.1 (2 Minuten Rückfrage, 1 Minute Scansperre), QR-Inhalt `LAPS016` (alte Codes weiter lesen), Laufrichtung nur als Option. Die Tests in `tests/` halten das Verhalten von 2.1 fest; die neuen Regeln bekommen in Paket 1 eigene Tests.

## Paket 1 · Neues Grundgerüst

Ziel: die neue App als tragfähiges Gerüst – Rennlogik, Speicher, Design-System und App-Rahmen –, noch ohne Rennleitung. Plan am 30.11.2026 freigegeben.

- [x] **1.1 Gerüst und Auslieferung:** neue App in `app/` (TypeScript, React, Vite), eine `package.json` im Stamm, `app/vercel.json` für das zweite Vercel-Projekt (Root Directory `app`; eine `vercel.json` im Stamm hatte die Builds des Projekts „laps“ von App 2.1 fehlschlagen lassen und wurde am 30.11. dorthin verlegt, auch in `main`). GitHub prüft bei jedem Push Typen, Tests, Build und Browser-Tests. Das leere Gerüst ist in `main`. Vercel-Projekt `laps-app` am 30.11. angelegt (laps-app.vercel.app, Root Directory `app`); im Projekt „laps“ steht als Root Directory `app-2.1`, App 2.1 startet wie gewohnt.
- [x] **1.2 Datenmodell und Speicher** (`app/src/daten/`): Event und Lauf, Person und Teilnahme, Protokoll nach `docs/05`; IndexedDB; alle Schreibvorgänge strikt nacheinander; Sicherung mit vollständiger Prüfung; beschädigte Daten werden gemeldet und bleiben unangetastet; Löschen und Anonymisieren.
- [x] **1.3 Rennlogik** (`app/src/rennlogik/`): Pace Up, Klassisches Rennen, Last One Standing als austauschbare Bausteine ohne Oberfläche. Stand und Wertung werden immer aus dem Protokoll berechnet (jede Eingabe ein Eintrag mit Zeitpunkt, Quelle, Kennung). Schutz vor Fehlerfassungen nach `docs/05` (Doppelscanschutz, Scansperre, Sicherheitsnachfrage, offene Erfassungen).
- [x] **1.4 Design-System** (`app/src/design/`): Farben als Bedeutungen, dunkel und Sonnenmodus, Formatfarben, Eventfarbe, Schriften in der App, Grundbausteine, Seite „Bausteine“.
- [x] **1.5 App-Rahmen und Offline:** „Meine Events“ (anlegen, öffnen, löschen), einfache Event-Seite (Name, Datum, Ort, Format, Teilnehmer, Sicherung), zentrale Texte (`app/src/texte/`), Freischalt-Liste (alles frei), installierbar und offline; eine neue Version wird nie von selbst mitten in der Nutzung übernommen.

**Fertig, wenn:** alle übernommenen Testfälle bei der neuen Logik dieselben Ergebnisse liefern · die Abweichungen von 2.1 vollständig aufgelistet und getestet sind · die App im Flugmodus startet und ein angelegtes Event nach dem Schließen wieder da ist · Michi auf iPad und Smartphone geprüft hat.

**Abgenommen am 01.12.2026:** Michi hat auf iPad und Smartphone geprüft (Teilnehmer über das Feld „Name“ eingetragen, Event nach dem Schließen wieder da, Start im Flugmodus). Paket 1 ist in `main` zusammengeführt.

**Stand 30.11.2026:** `npm test` führt 489 Tests aus, `npm run e2e` 68 Browser-Tests (iPad quer und hoch, Smartphone, Desktop; auch offline), alle grün.

- **Dieselben Testfälle für beide Apps:** 129 Testfälle aus Paket 0 laufen unverändert gegen 2.1 und gegen die neue Logik (`tests/treiber/alle.js`, zweiter Treiber `tests/treiber/neu.ts`). 54 Fälle gelten nur für 2.1: die Bedienoberfläche von 2.1 und die bewussten Abweichungen unten.
- **Neue Regeln mit eigenen Tests** (`itNeu` in den gemeinsamen Dateien, `tests/neu/`):

| Abweichung von 2.1 | Entscheidung in `docs/05` | Test |
| --- | --- | --- |
| Kinder und Erwachsene bei der Strafe getrennt; Ersatzstrafe 30 s/km bei nur einer gewerteten Person je Gruppe | Abgleich, Nr. 2 | `pace-up.test.js` „neue Regeln“ |
| Außer Wertung: kein Einfluss auf Strafen, keine Strafe, keine Gesamtzeit; spätere Statuswechsel ändern alte Runden nicht | Nr. 2, 3 | `pace-up.test.js` „neue Regeln“ |
| Fehlende Zeit in früherer Runde wird gemeldet; Präzisionswertung nimmt die wirklich letzte Runde | Nr. 10 | `pace-up.test.js` „neue Regeln“ |
| Kids-Wertung mit denselben Kriterien wie die Gesamtwertung | Nr. 4 | `neu/kids-wertung.test.ts` |
| Last One Standing: nur Runden zählen, Gleichstand teilt den Platz, die Letzte gewinnt allein | Nr. 5, 6 | `last-one-standing.test.js` |
| Last One Standing: nach Rundenstart + Limit kein Zieleinlauf mehr | Nr. 14 | `ganze-sekunden.test.js` |
| Doppelscanschutz, Scansperre, Sicherheitsnachfrage, offene Erfassungen statt 2 Minuten / 1 Minute | Nr. 7, 9 | `neu/schutz.test.ts` |
| QR-Inhalt `LAPS016`, alte Codes weiter lesbar | Abgleich | `allgemein.test.js` |
| Nachgetragene Durchfahrt steht im Protokoll; jede Eingabe ist ein Eintrag | Nr. 13 | `klassisches-rennen.test.js`, `neu/protokoll.test.ts` |
| Beschädigter Speicher und Sicherungen: melden, vollständig prüfen, nichts überschreiben | Nr. 11, 12 | `neu/speicher.test.ts` |

- **Noch nicht übertragen, kommt mit der jeweiligen Oberfläche:** Start mit Countdown und Start im Takt (Uhr der App), Namensliste einfügen, CSV-Export, Urkunden. Pace Race läuft technisch als Last One Standing mit kürzer werdendem Limit mit, wird aber nicht angeboten.
- **Bewusst nicht gebaut:** Zehntelsekunden (V1), Geschlecht und Wertungsgruppen (Paket 3), Laufrichtung als sichtbare Option (die Regel ist übertragen, Standard aus).
- **Bekannt:** `npm audit` meldet vier mittlere Hinweise in Bau-Werkzeugen des Offline-Bausteins (`workbox-build`). Sie laufen nur beim Bauen, nicht in der ausgelieferten App.

**Abgleich mit den Entscheidungen vom 01.12.2026** (`docs/05`, „Entscheidungen vom 01.12.2026“; `design/AENDERUNGEN.md`, „Design-Check 2“):

- **Passt bereits:** Name in zwei Feldern gespeichert (Vorname, Nachname), Anzeige überall als voller Name · Schriften liegen in der App · eine neue Version unterbricht nie ein laufendes Rennen · Freischalt-Liste an einer Stelle · die Rennlogik zählt nur, wer im Rennen ist (unbekannt, schon im Ziel, ausgeschieden, aufgegeben werden abgelehnt und stehen im Protokoll).
- [x] **1.6 Nacharbeit (01.12.2026):** Die Event-Seite hat ein Pflichtfeld „Name“ statt „Vorname“ und „Nachname (optional)“. Der Name landet vollständig im Feld Vorname, der Nachname bleibt leer; die Datenablage ist unverändert. Browser-Tests angepasst (genau ein Namensfeld, ohne Namen wird niemand eingetragen).
- **Kommt mit Paket 2, nicht vorab:** Kennzeichen „Probe“ am Event und Proberennen fest als frei in der Freischalt-Liste · „nicht angetreten“ · Anzeige des Offline-Status (heute nur eine einmalige Meldung „LAPS ist jetzt auch ohne Internet nutzbar.“).

## Ausblick (Design-Check 1 und 2 erledigt; verbindlich sind `design/AENDERUNGEN.md` und `docs/05`)

Der Plan für jedes Paket wird vor dem Start gezeigt und freigegeben. **Für Paket 2 gilt (Michi, 01.12.2026):** Die Screens werden genau nach `design/screens` gebaut (Aufbau, Abstände, Texte), nicht frei abgeleitet. `design/AENDERUNGEN.md` geht den Screens vor, einschließlich „Design-Check 2“; Punkte mit „Text“ sind genauso verbindlich. Leisten mit der Aufschrift „Nur im Entwurf“ gehören nicht zur App. Wird etwas deutlich aufwendiger als gedacht: vor der Umsetzung melden und eine einfachere Lösung vorschlagen. Einzelheiten stehen nur in `design/AENDERUNGEN.md` und `docs/05`; hier nur Umfang und Zuordnung.

2. **Kernablauf als Beta:** Erster Start, Assistent (Format → Strecke & Regeln → Teilnehmer → Testlauf), Rennen bereit mit „nicht angetreten“ und „Regeln zeigen“, Race Control mit Nummer/Kamera-Fenster, QR-Scan, Korrektur, Nachmeldung, Countdown, Pause, Siegerehrung, Urkunden und Startnummern drucken (austauschbare Vorlagen), Export, Sicherung und Wiederherstellung, Beta-Kennzeichnung und „Feedback senden“, Sonnenmodus; Formate zunächst Klassisches Rennen und Pace Up. Alle Punkte aus `design/AENDERUNGEN.md` mit „Beta“, einschließlich „Design-Check 2 vom 01.12.2026“. Neu am 01.12.:
   - **Proberennen statt Mini-Rennen:** ein normales Event mit Kennzeichen „Probe“ und sechs Beispiel-Läufern, dieselben Ansichten und dieselbe Rennlogik, keine eigene Mini-Logik. Format wählen und starten; gelbe Leiste „PROBERENNEN“ mit „Neu starten“ und „Beenden“ in jeder Rennansicht; Scansperre und Sicherheitsnachfrage aus, Doppelscanschutz an; nicht in „Alle Events“; verbraucht nie ein Eventkontingent. Start von Erster Start, Meine Events und App-Einstellungen. Vorher melden, falls es deutlich aufwendiger wird als das frühere Mini-Rennen.
   - **Erster Start:** fünf Bildtafeln mit echten Ansichten, „Proberennen starten“, „Sicherung laden“.
   - **Offline-Status:** „Offline bereit“ erst, wenn alle nötigen Dateien gespeichert und geprüft sind (App, Schriften, Symbole, Töne, QR-Erzeugung, Druckvorlagen), sonst „Wird für den Offline-Betrieb vorbereitet …“ bzw. „Offline noch nicht bereit“; gilt auch nach einem Update. Automatisierter Test: App laden, Netz trennen, Rennen anlegen, messen, werten, drucken.
   - **Name:** ein Pflichtfeld „Name“ in Teilnehmerliste und Nachmeldung (gespeichert im Feld Vorname).
   - **Nachmeldung:** zeigt nur, was im Event eingeschaltet ist; „Hinzufügen & nächste Person“; „Startnummer mit QR-Code gleich drucken“ standardmäßig aus.
   - **Nummerneingabe:** Länge nach der höchsten Startnummer (bis vier Stellen); gezählt wird nur, wer „im Rennen“ ist, sonst Hinweis; Zeit zählt beim Bestätigen; „Eingabe löschen“ leert nur das Feld, das Fenster schließt nur über ✕.
   - **Meine Events:** laufende Rennen zuerst, berechnete Datumsangaben („heute“, „in 3 Tagen“), Proberennen neben dem nächsten Event.
   - **Punkte mit „Text“** sind so verbindlich wie gezeichnete Screens (ausdrücklich Korrekturmodus, Hinweise von Scansperre und Sicherheitsnachfrage, iPhone-Ansichten): einzeln umsetzen, Logik mit Tests absichern, im Abschlussbericht einzeln als umgesetzt und getestet aufführen, mit Hinweis, was Michi auf dem Gerät prüft.
3. **Weitere V1-Formate und Funktionen:** Last One Standing (Nachmelden nur bis zum Start der ersten Runde, kein Mitlaufen „außer Wertung“), Schätzlauf, Spendenlauf, Check-in vor dem Start, Wertungsgruppen mit Geschlecht, Schalter „Vorname und Nachname getrennt“ (mit Export, Import und Wechsel ohne Verlust; vorher melden, falls deutlich mehr als ein Arbeitsblock), eigene Vorlagen und die sechs **Eventideen** (Voreinstellungen im Code in derselben Form wie eigene Vorlagen, keine Bibliothek, keine Online-Funktion), Zeitauflösung in Zehntelsekunden, „Nur neue drucken“, Einladung teilen, Logo & Farbe, QR-Karten und Etiketten. Alle Punkte aus `design/AENDERUNGEN.md` mit „V1“.
4. **Konto und Zahlung:** Anmeldung per E-Mail-Code, Paddle, Sicherung, Testcodes (Supabase erst hier einrichten). Proberennen bleiben auch dann frei und zählen nie als Event.
5. **Webseite.**
