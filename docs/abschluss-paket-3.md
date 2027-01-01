# Abschlussbericht Paket 3 · Übrige V1-Formate und Wertungsgruppen

Stand: 01.01.2027 · zu Prüfpunkt L (Teilpaket 3.6). Der Bericht hat drei Teile: der große Offline-Test mit jedem Format aus
Paket 3, der Abgleich jedes „V1“-Punkts aus `design/AENDERUNGEN.md`, den Paket 3 berührt, und das Aufräumen. Der Abgleich
ist ein unabhängiger Durchgang der ganzen Datei gegen Code und Tests vom 01.01.2027; was er an kleinen Lücken fand, ist
behoben (Abschnitt „Im Abgleich gefunden und behoben“). Drei Punkte brauchen eine Entscheidung von Michi (Abschnitt
„Offene Fragen“).

Tests: `tests/` = Regeltests (`npm test`, 1.433), `e2e/` = Browser-Tests (`npm run e2e`, 1.324: die App auf iPad quer,
iPad hoch, Smartphone und Desktop, dazu Webseite und Reichweitenmessung; 42 davon laufen bewusst nur auf einem Teil der Geräte). „✔“ = gebaut und automatisch getestet ·
„✔ Regeltest“ = gebaut, geprüft ist die Berechnung, nicht die Ansicht im Browser · „entschieden“ = bewusste, festgehaltene
Abweichung vom Entwurf.

## Teil 1 · Großer Offline-Test

`e2e/abschluss-paket-3.spec.ts`, auf allen vier Gerätegrößen. Jeder Durchlauf wartet auf „Offline bereit ✓“, trennt das
Netz und lädt neu; danach läuft das ganze Rennen ohne Verbindung, vom Anlegen bis zur Sicherung. Die Sicherung wird
jeweils gespeichert, das Event zurückgesetzt, die Sicherung geladen und das Ergebnis verglichen.

| Durchlauf | Was dabei geprüft wird | Ergebnis |
| --- | --- | --- |
| Pace Race mit Wertungsgruppen und Geschlecht | Startnummern drucken · Antippen, Nummer, Kamera · Neuladen in Runde 2 · Aufgabe im Korrekturmodus · Zielschluss · Siegerehrung je Wertung · Urkunden, Urkunde teilen · Ergebnis teilen · Excel · Sicherung | ✔ |
| Last One Standing | Start im Takt · Neuladen in der Runde und in der Wartezeit · Aufgabe · geteilter Platz · Urkunden · Excel · Sicherung | ✔ |
| Schätzlauf mit Wellenstart von Hand | Prognosen · verdeckte Uhren · Neuladen · Prognose im Korrekturmodus · Excel vor der Auflösung gesperrt · Auflösung mit Neuladen · Urkunden · Sicherung samt Stand der Auflösung | ✔ |
| Spendenlauf mit Gruppen, Sponsoren, Spendenziel und Spendenlink | Runde löschen · Schlusssignal · Abschluss mit QR-Code · Abrechnung (Druck, PDF, Excel) · Aushang (Druck, Bild) · Dankes-Urkunden · Sicherung | ✔ |
| Stoppuhr, gemeinsam gestartet | Zeiten in Zehnteln · Nummer, Kamera · Neuladen · „Neuer Durchgang“ · Zeit in der Karte der Person korrigieren · Excel · Sicherung | ✔ |
| Stoppuhr „Einzeln“ mit Start-Countdown | Start und Stopp je Person mit Antippen, Nummer und Kamera · Neuladen, während jemand unterwegs ist · Zeit korrigieren · Excel · Sicherung | ✔ |
| Proberennen ohne Netz | alle sieben Formate über `?probe=…` und über „Proberennen starten“ in den App-Einstellungen | ✔ |
| Sonnenmodus | alle neuen Ansichten der vier Formate, dazu Wellen- und Einzelstart: hell, kein sandfarbener Rest, Tippflächen groß genug, kein seitliches Scrollen | ✔ |

Der Test hat in der App keinen Fehler gefunden.

## Teil 2 · Abgleich mit `design/AENDERUNGEN.md`

### Tabelle „Pro Screen“ (V1-Punkte)

| Punkt | Stand | Test |
| --- | --- | --- |
| Nr. 3 Leaderboard: Auswahl „Wertung“ (Gesamt, Kids, Damen, Herren, Divers, Gruppen); „Gesamt“ zeigt alle | ✔ · entschieden: „Kids“ statt „Kinder“; bis drei Einträge als Knopfreihe, darüber als Liste (`docs/05`) | `tests/neu/wertungsgruppen.test.ts`, `e2e/wertungsgruppen.spec.ts` |
| Nr. 4 Teilnehmer: Schalter „Wertungsgruppen“, eine frei benannte Gruppe je Person (als Liste gespeichert), Geschlecht; Ausschalten blendet aus und löscht nichts | ✔ · dazu der Kasten zum Umbenennen und Löschen (`docs/05`) | `tests/neu/wertungsgruppen.test.ts`, `e2e/wertungsgruppen.spec.ts` |
| Wertungsgruppen und Geschlecht in **jedem** Format mit Rangliste: Auswahl, Podest, Urkunde, Ergebnisbild, Excel | ✔ · bis 3.6 nur im Classic Race vollständig geprüft; Pace Up, Pace Race und Schätzlauf ergänzt | `tests/neu/wertungsgruppen.test.ts` („In jedem Format mit Rangliste“), `e2e/abschluss-paket-3.spec.ts` (Pace Race) |
| Nr. 5 Strecke & Regeln für Last One Standing, Schätzlauf, Spendenlauf im Aufbau der Beta-Formate | ✔ | `e2e/last-one-standing.spec.ts`, `e2e/schaetzlauf.spec.ts`, `e2e/spendenlauf.spec.ts` |
| Nr. 7 Teilnehmer mit Prognose: Prognose erst nach Strecke & Regeln | ✔ · entschieden: Spalte heißt „Prognose“ mit „min:sek“ (Nachtrag 15.12.) | `e2e/schaetzlauf.spec.ts` |
| Nr. 7 „Ändert sich danach die Strecke, Prognosen neu bestätigen lassen“ | **nicht gebaut** → Frage 1 | – |
| Nr. 9 Urkunden: Wertungsgruppen auf der Urkunde (je eine Zeile für Platz 1 bis 3 der eigenen Wertungen) | ✔ | `tests/neu/wertungsgruppen.test.ts`, `e2e/wertungsgruppen.spec.ts` |
| Nachmelden: Geschlecht, Kids-Wertung und Wertungsgruppe im Fenster | ✔ | `e2e/wertungsgruppen.spec.ts`, `e2e/abschluss-paket-3.spec.ts` („Aus dem Abgleich“) |
| Nachmelden bei Last One Standing nach dem ersten Start gesperrt, mit Hinweis | ✔ | `tests/neu/nachmeldung.test.ts`, `e2e/abschluss-paket-3.spec.ts` („Aus dem Abgleich“) |
| Nr. 12 Einstellungen: Optionen des Formats („Nächste Runde automatisch starten“) | ✔ | `e2e/last-one-standing.spec.ts`, `tests/neu/last-one-standing.test.ts` |
| Nr. 12 Zeitauflösung | ✔ · entschieden: Schalter „Zeiten in Zehnteln“ (Classic Race bis 1 km, Stoppuhr; `docs/05`) | `tests/neu/zehntel.test.ts`, `e2e/zehntel.spec.ts` |

### Tabelle „Design-Check 2“ (V1-Punkte)

| Punkt | Stand | Test |
| --- | --- | --- |
| Meine Events: Karte eines Spendenlaufs zeigt die Spendensumme statt eines Siegers | ✔ | `e2e/spendenlauf.spec.ts` |
| Leaderboard: Gleichstand bei Last One Standing, auch je Wertungsgruppe | ✔ Regeltest | `tests/neu/wertungsgruppen.test.ts`, `tests/neu/gleichstand.test.ts` |
| Pace Up Endergebnis und Siegerehrung: Wertungsgruppen über die Auswahl | ✔ · im Browser mit der Kids-Wertung, alle übrigen Wertungen als Regeltest | `tests/neu/wertungsgruppen.test.ts`, `e2e/ergebnis.spec.ts` |
| Siegerehrung Spendenlauf: Summe, Runden und Teilnehmende statt Podest | ✔ | `e2e/spendenlauf.spec.ts`, `tests/neu/spendenlauf-ansichten.test.ts` |
| Schätzlauf: Die laufende Zeit ist nirgends unbeabsichtigt sichtbar | ✔ | `e2e/schaetzlauf.spec.ts`, `tests/neu/schaetzlauf-ansichten.test.ts`, `tests/neu/startarten-anzeige.test.ts` |
| Race Control Last One Standing: Ausgeschiedene | ✔ · entschieden am 17.12.: Filter „Ausgeschieden n“ statt Ausblenden | `e2e/last-one-standing.spec.ts`, `e2e/pace-race.spec.ts` |
| Pause zwischen den Runden: „Automatischer Start angehalten“ mit Knopf zum Fortsetzen | ✔ · „Wieder automatisch starten“ gibt es, solange der geplante Start noch bevorsteht (`docs/05`) | `e2e/last-one-standing.spec.ts`, `tests/neu/last-one-standing.test.ts` |
| Läufer-Details Last One Standing: Platz nach Gleichstandsregel, gültige Runden bleiben | ✔ Regeltest | `tests/last-one-standing.test.js`, `tests/neu/pace-race-ergebnis.test.ts` |
| Korrekturmodus: Status „Pausiert“ | nicht gebaut, wie entschieden | – |

### Last One Standing und Pace Race (Rückmeldungen nach Prüfpunkt D bis F, Urkunden)

| Punkt | Stand | Test |
| --- | --- | --- |
| Filter „Ausgeschieden n“ ab dem ersten Ausscheiden; Suche, Startnummer und Kamera bleiben stehen | ✔ | `e2e/last-one-standing.spec.ts`, `e2e/pace-race.spec.ts` |
| Urkunde: Rundenzahl groß statt „FINISHER“, Wert „Strecke“, Platz nicht doppelt, Erklärtext der Auswahl | ✔ | `tests/neu/pace-race-ergebnis.test.ts`, `e2e/pace-race.spec.ts` |
| Urkunde Last One Standing | ✔ Regeltest · entschieden: Aufbau wie Pace Race, mit „Startabstand“ statt „Letztes Limit“ (`docs/05`) | `tests/neu/pace-race-ergebnis.test.ts` |
| „Wer keine Runde geschafft hat, bekommt DABEI“ | gebaut für alle mit einer erfassten Zeit; wer nie erfasst wurde, bekommt keine Urkunde → Frage 2 | `tests/neu/pace-race-ergebnis.test.ts` |

### Schätzlauf

| Punkt | Stand | Test |
| --- | --- | --- |
| Wertung nach dem Betrag der Abweichung; schnellste Zeit als Auszeichnung | ✔ | `tests/neu/schaetzlauf.test.ts` |
| Prognosen ab dem Start gesperrt, Korrektur nur im Korrekturmodus | ✔ | `tests/neu/schaetzlauf-speicher.test.ts`, `e2e/schaetzlauf.spec.ts` |
| Ohne Prognose: außer Wertung, „Finisher · ohne Prognose gelaufen“; Fenster „Eine Prognose fehlt“ | ✔ | `tests/neu/schaetzlauf-ansichten.test.ts`, `e2e/schaetzlauf.spec.ts` |
| Alles verdeckt („••:••“, „Zuletzt“ ohne Zeit); „Zeiten zeigen“ gilt für Race Control und Leaderboard gemeinsam | ✔ | `e2e/schaetzlauf.spec.ts`, `tests/neu/schaetzlauf-ansichten.test.ts` |
| „Gleiche Zielzeit für alle“ in der Kopfzeile | ✔ | `e2e/schaetzlauf.spec.ts` |
| Auflösung von hinten, „Einen Platz zurück“, „Alle auf einmal zeigen“ | ✔ | `e2e/schaetzlauf.spec.ts`, `tests/neu/schaetzlauf-ansichten.test.ts` |
| Rückfrage vor „Alle im Ziel“ | entschieden (Prüfpunkt F): Die Auflösung beginnt erst nach dem Rennende, es bleibt die Rückfrage von „Rennen beenden“ | `tests/neu/schaetzlauf-ansichten.test.ts` |
| Siegerehrung „… gewinnt!“, Endstand, Smartphone „29:00 → 28:56“ | ✔ | `e2e/schaetzlauf.spec.ts` |
| Urkunde mit Abweichung und zwei Balken; Urkunden, Ergebnisbild und Excel erst nach der Auflösung | ✔ | `tests/neu/schaetzlauf-ansichten.test.ts`, `e2e/schaetzlauf.spec.ts`, `e2e/abschluss-paket-3.spec.ts` |
| Ergebnisbild mit eigenem Aufbau | ✔ Regeltest (Inhalt; Farben nur am Gerät) | `tests/neu/schaetzlauf-ansichten.test.ts` |

### Spendenlauf

| Punkt | Stand | Test |
| --- | --- | --- |
| „Feste Zeit“ voreingestellt, „Bis ich beende“, Schlusssignal | ✔ | `e2e/spendenlauf.spec.ts`, `tests/neu/spendenlauf.test.ts` |
| Sponsoren: pro Runde mit Höchstbetrag oder fest, auf den Cent, keine Kontaktdaten, jederzeit änderbar | ✔ | `tests/neu/spendenlauf.test.ts`, `tests/neu/spendenlauf-speicher.test.ts`, `e2e/spendenlauf.spec.ts` |
| Spendenziel mit Balken und „Ziel erreicht“ | ✔ · im Browser bis 3.6 nur „Noch … bis zum Ziel“ geprüft, ergänzt | `e2e/abschluss-paket-3.spec.ts` („Aus dem Abgleich“), `tests/neu/spendenlauf-ansichten.test.ts` |
| Keine Plätze; Leaderboard nach Startnummer; Abschluss statt Siegerehrung | ✔ | `e2e/spendenlauf.spec.ts`, `tests/neu/spendenlauf-ansichten.test.ts` |
| Beträge einzelner Personen nur in Sponsorenliste und Abrechnung, nicht im Leaderboard, auf der Urkunde oder im Ergebnisbild | ✔ · das Ergebnisbild wird über seinen Inhalt geprüft, aus dem allein es gezeichnet wird | `tests/neu/spendenlauf-ansichten.test.ts`, `e2e/spendenlauf.spec.ts` |
| Summen je Gruppe, Auswahl der Gruppe, keine Spalte „Kind“ | ✔ | `tests/neu/spendenlauf-ansichten.test.ts`, `e2e/spendenlauf.spec.ts` |
| Druck: Spendenliste, Abrechnung je Person, Dankes-Urkunde, Ergebnisbild; Fußzeile „Nur für den Veranstalter. Nicht aushängen.“ | ✔ | `tests/neu/spendenlauf-ansichten.test.ts`, `e2e/spendenlauf.spec.ts`, `e2e/abschluss-paket-3.spec.ts` |
| Spendenlink: QR-Code auf Aushang, im Abschluss und im Ergebnisbild; AnyRace ruft den Link nicht auf | ✔ · auf dem Aushang steht der Link ohne „https://“ | `e2e/spendenlauf.spec.ts`, `tests/neu/spendenlauf-ansichten.test.ts` |
| Nachträge 24.12.: „Teilnehmende“ und „Gruppe“, Festbetrag ab der ersten Runde, Excel neben „Abrechnung drucken“, Kachel „Weitere Wettkampfformate folgen“ entfällt | ✔ | `tests/neu/spendenlauf.test.ts`, `tests/neu/spendenlauf-ansichten.test.ts`, `e2e/spendenlauf.spec.ts`, `e2e/app.spec.ts` |
| Status „Pausiert“ | nicht gebaut, wie entschieden | – |

### Wellenstart und Einzelstart

| Punkt | Stand | Test |
| --- | --- | --- |
| „Wie wird gestartet?“ nur bei Classic Race, Schätzlauf und Spendenlauf | ✔ · im Browser ergänzt | `tests/neu/startarten.test.ts`, `e2e/abschluss-paket-3.spec.ts` („Aus dem Abgleich“) |
| Kein Einzelstart bei fester Zeit | ✔ · entschieden am 25.12. | wie oben |
| Spalte „Welle“; Einzelstart in der Reihenfolge der Liste | ✔ | `e2e/startarten.spec.ts`, `tests/neu/startarten.test.ts`, `tests/neu/startarten-speicher.test.ts` |
| Netto-Zeit ab dem eigenen Start, eine Wertung, Auswahl „Welle 1 · Welle 2“ | ✔ | `tests/neu/startarten.test.ts`, `e2e/startarten.spec.ts` |
| Wellen von Hand: Uhr der letzten Welle groß, wartende Kacheln zählen nicht, Filter „Wartet“ | ✔ | `e2e/startarten.spec.ts`, `tests/neu/startarten-anzeige.test.ts` |
| Countdown nach „Welle 2 starten“ | ✔ · entschieden: im Zeit-Kasten mit „Abbrechen“; bis 3.6 ohne Test, ergänzt | `e2e/abschluss-paket-3.spec.ts` („Aus dem Abgleich“) |
| Wellen automatisch: „startet in …“, „Jetzt starten“, „Anhalten“, geplanter Zeitpunkt | ✔ | `e2e/startarten.spec.ts`, `tests/neu/startarten.test.ts` |
| Einzeln von Hand und automatisch („▸ Jetzt“, „Überspringen“, „Takt anhalten“) | ✔ · entschieden: am Smartphone unter „⋯“; am iPad heißt der Filter „Gestartet n“ (Prüfpunkt I) | `e2e/startarten.spec.ts`, `tests/neu/startarten.test.ts` |
| Scan und Nummer: wartend = Start, gestartet = Zieleinlauf | ✔ | `tests/neu/startarten.test.ts`, `e2e/startarten.spec.ts`, `e2e/abschluss-paket-3.spec.ts` (Kamera) |
| Starts stehen in „Zuletzt“ und lassen sich zurücknehmen; Startzeit im Korrekturmodus | ✔ | `e2e/startarten.spec.ts`, `tests/neu/startarten.test.ts` |
| Nie gestartet = „nicht angetreten“ | ✔ Regeltest | `tests/neu/startarten.test.ts` |
| Endstand mit Spalte „Welle“; Urkunde mit „Welle 2“; Ergebnisbild und Excel mit Netto-Zeit, Excel mit Startzeit | ✔ | `e2e/startarten.spec.ts`, `tests/neu/startarten-anzeige.test.ts` |
| Spendenlauf mit fester Zeit: Laufzeit je Welle ab ihrem Start | ✔ Regeltest | `tests/neu/startarten.test.ts` |
| Schätzlauf: Uhren je Welle verdeckt; Prognosen ab dem ersten Start gesperrt | ✔ | `e2e/startarten.spec.ts`, `tests/neu/startarten-speicher.test.ts`, `e2e/abschluss-paket-3.spec.ts` |

### Countdown beim Einzelstart von Hand

| Punkt | Stand | Test |
| --- | --- | --- |
| Mit Start-Countdown zählen ▸ Start, Antippen, Nummer und Scan 3-2-1; ohne starten sie sofort | ✔ | `e2e/start-countdown.spec.ts`, `tests/neu/start-countdown.test.ts`, `e2e/abschluss-paket-3.spec.ts` (Scan) |
| Gilt für Classic Race, Schätzlauf, Spendenlauf „Bis ich beende“ und Stoppuhr „Einzeln“ | ✔ · Spendenlauf als Regeltest | `e2e/start-countdown.spec.ts`, `tests/neu/start-countdown.test.ts` |
| Nicht bildschirmfüllend: „startet in 3“ in Zeile oder Kachel, die anderen bleiben bedienbar | ✔ | `e2e/start-countdown.spec.ts` |
| Ein Tipp bricht ab; gespeichert wird das Startsignal, auch nach Neuladen | ✔ · entschieden: Nummer und Scan brechen nicht ab | `e2e/start-countdown.spec.ts`, `tests/neu/start-countdown.test.ts` |

### Stoppuhr

| Punkt | Stand | Test |
| --- | --- | --- |
| Name „Stoppuhr“, Farbe Türkis; siebte Kachel; eigene Zeile auf „Erster Start“ und Webseite | ✔ | `e2e/stoppuhr.spec.ts`, `e2e/app.spec.ts`, `tests/neu/webseite.test.ts` |
| Eine Uhr für alle; „Neuer Durchgang“ mit Rückfrage und Countdown, zurücknehmbar | ✔ | `e2e/stoppuhr.spec.ts`, `tests/neu/stoppuhr.test.ts` |
| „Runden · Bahnen · Zeiten“, Länge freiwillig; mit Länge Distanz und Tempo | ✔ · die Distanz stand bisher nur in der Excel-Datei, jetzt auch in der Karte der Person | `e2e/stoppuhr.spec.ts`, `tests/neu/stoppuhr-anzeige.test.ts`, `tests/neu/stoppuhr-export.test.ts` |
| Ohne Wertung: keine Plätze, kein Podest, keine Siegerehrung, keine Urkunden | ✔ · die Urkunden-Seite war über ihre Adresse erreichbar, behoben | `e2e/stoppuhr.spec.ts`, `tests/neu/stoppuhr-anzeige.test.ts`, `e2e/abschluss-paket-3.spec.ts` („Aus dem Abgleich“) |
| Wertungsgruppen, Geschlecht, Gleichstand und „aufgegeben“ erscheinen nicht | ✔ (im Assistenten und in Race Control geprüft) | `e2e/stoppuhr.spec.ts` |
| Reiter „Übersicht“ mit Auswahl des Durchgangs; Karte der Person mit Bestzeit | ✔ | `e2e/stoppuhr.spec.ts`, `tests/neu/stoppuhr-anzeige.test.ts` |
| Kein Hinweis bei zu schnellen Zeiten; Schutz vor Doppelerfassung bleibt | ✔ | `e2e/stoppuhr.spec.ts`, `tests/neu/stoppuhr.test.ts` |
| Excel mit den Blättern „Übersicht“ und „Alle Zeiten“ | ✔ | `tests/neu/stoppuhr-export.test.ts`, `e2e/stoppuhr.spec.ts` |
| „Einzeln“ (3.5b): Start und Stopp je Versuch, 2 Sekunden Schutz vor Doppeltipp, kein „Neuer Durchgang“ | ✔ | `e2e/stoppuhr.spec.ts`, `tests/neu/stoppuhr-einzeln.test.ts` |

## Im Abgleich gefunden und behoben (01.01.2027)

- **Nachmelden im Spendenlauf:** Mit eingeschalteten Wertungsgruppen fragte das Fenster auch nach Geschlecht und
  Kids-Wertung, obwohl die Teilnehmerliste des Spendenlaufs beides bewusst nicht zeigt. Jetzt fragt es dort nur nach der
  Gruppe.
- **Stoppuhr, Urkunden:** Die Links zu den Urkunden waren ausgeblendet, die Seite selbst ließ sich aber über ihre Adresse
  öffnen und hätte Urkunden gezeigt. Die Stoppuhr hat jetzt keine Urkunden mehr.
- **Stoppuhr, Distanz:** Der Hinweis im Assistenten sagt „Mit Länge zeigt die App auch Distanz und Tempo.“, in der App
  stand aber nur das Tempo, die Distanz nur in der Excel-Datei. Die Karte der Person nennt jetzt auch die Distanz
  („Stoppuhr · 3 Runden · 1,2 km · ohne Wertung“).
- **Tests ergänzt:** Wertungsgruppen und Geschlecht in Pace Up, Pace Race und Schätzlauf (Auswahl, Podest, Urkunde,
  Ergebnisbild, Excel) · Nachmelden mit „Kind“ · Sperre des Nachmeldens bei Last One Standing · „Wie wird gestartet?“ nur
  bei drei Formaten, ohne „Einzeln“ bei fester Zeit · „Ziel erreicht“ im Spendenlauf · Countdown nach „Welle 2 starten“.
- **Alte Texte:** Kommentare und Verweise mit dem Arbeitstitel „Freie Zeitmessung“ und mit überholten Formatzahlen
  berichtigt; `PLAN.md` führte die Zehntel noch unter „später“. Der Satz „Alle sechs Formate kannst du im Proberennen
  ausprobieren.“ bleibt, wie von Michi entschieden.
- **Prüflauf auf GitHub:** Das Zeitlimit steht auf 30 statt 20 Minuten. Mit den Offline-Durchläufen aller Formate dauert
  der Lauf rund 22 Minuten und hätte die alte Grenze überschritten.

## Nur als Regel geprüft oder nur am Gerät prüfbar

Gebaut, aber ohne eigenen Browser-Test (die Berechnung dahinter ist getestet): Töne in den letzten drei Sekunden vor
einem automatischen Start · Rückfrage „n Personen sind noch nicht gestartet“ beim Beenden · Spendenlauf mit Wellen ·
Abstandsfeld für automatische Starts · Startart in den Event-Einstellungen vor dem Start ändern · „nicht angetreten“ in
Spendenliste und Excel · der Spendenlink als Text beim Teilen des Ergebnisbilds · die halbe Sekunde Sperre nach dem
Start-Tipp. Farben und Satz von Urkunden, Ergebnisbildern und Aushang prüft kein Test; das gehört zu Prüfpunkt L.

## V1-Punkte, die nicht zu Paket 3 gehören

Nicht in der App und weiter für „3b“ im Ausblick von `PLAN.md` vorgesehen: eigene Vorlagen und Eventideen, „Aus Event
übernehmen“, Excel-/CSV-Import, Stammliste, „Vorname und Nachname getrennt“, „Nur neue drucken“, Einladung teilen,
Logo & Farbe, QR-Karten und Etiketten, „Laufrichtung nach Startnummer“. Check-in kommt nicht in Version 1. Konto, Kauf
und Upgrade gehören zu „Konto und Zahlung“; daran ist nichts begonnen.

## Datenschutzerklärung und gebauter Stand

Die Erklärung (`design/rechtstexte/impressum-datenschutz.md`, Nachtrag vom 01.01.2027) passt zum gebauten Stand:

| Zusage | Stand | Test |
| --- | --- | --- |
| Alles bleibt auf dem Gerät; die App ruft keine fremde Adresse auf | ✔ | jeder Browser-Test schlägt fehl, sobald die App eine fremde Adresse aufruft (`e2e/hilfen.ts`) |
| Freiwillige Angaben: „Kind“, Geschlecht, Wertungsgruppe, Welle, Prognose, Sponsoren mit Namen und Betrag | ✔ · mehr speichert Paket 3 zu Personen nicht | `tests/neu/wertungsgruppen.test.ts`, `tests/neu/spendenlauf-speicher.test.ts` |
| Kontaktdaten von Sponsoren lassen sich nicht eintragen | ✔ | `tests/neu/spendenlauf.test.ts`, `tests/neu/spendenlauf-speicher.test.ts` |
| Mit dem Namen einer Person werden die Namen ihrer Sponsoren entfernt | ✔ | `tests/neu/spendenlauf-speicher.test.ts` |
| AnyRace ruft den Spendenlink nicht auf | ✔ | `e2e/spendenlauf.spec.ts` |
| Reichweitenmessung: drei Zählpunkte, jeweils nur mit dem Format | ✔ | `tests/neu/messung.test.ts`, `e2e/messung/` |
| Wortlaut in App und Webseite wie in der freigegebenen Vorlage | ✔ | `tests/neu/rechtliches.test.ts`, `tests/neu/webseite.test.ts` |

## Offene Fragen an Michi

1. **Schätzlauf, Strecke nachträglich geändert.** Der Entwurf verlangt: „Ändert sich danach die Strecke, Prognosen neu
   bestätigen lassen.“ Das ist nicht gebaut: Wer die Strecke vor dem Start ändert, behält die eingetragenen Prognosen.
   Vorschlag: kein Bestätigen jeder einzelnen Prognose, sondern ein Hinweis beim Ändern der Strecke („Die Strecke ist
   jetzt 3 km. 5 Prognosen gelten noch für die alte Strecke.“) mit dem Weg zur Teilnehmerliste. Oder den Punkt streichen.
2. **Last One Standing und Pace Race, Urkunde ohne geschaffte Runde.** Wer in Runde 1 nicht zurückkommt, steht mit
   0 Runden in der Wertung (im Test mit vier Personen sogar auf Platz 3 des Podests), bekommt aber keine Urkunde, weil
   von ihm keine Zeit erfasst ist. Der Nachtrag vom 17.12. sagt „Wer keine Runde geschafft hat, bekommt DABEI“. Vorschlag:
   In diesen beiden Formaten bekommt jede gestartete Person eine Urkunde, ohne Runde mit „DABEI“; „nicht angetreten“
   weiterhin keine.
3. **Stoppuhr, Distanz in der Karte der Person.** Die Ergänzung oben ist klein, ändert aber eine Zeile, die du bei
   Prüfpunkt H gesehen hast. Wenn sie dir nicht gefällt, nehme ich sie zurück und passe stattdessen den Hinweistext an.

## Prüfpunkt L (Michi am Gerät)

1. App mit Internet öffnen und auf „Offline bereit ✓“ warten, dann Flugmodus.
2. Zwei ganze Rennen im Flugmodus, am besten Spendenlauf oder Schätzlauf und die Stoppuhr „Einzeln“: anlegen, starten,
   erfassen, etwas korrigieren, beenden, Ergebnis ansehen.
3. Aus Safari drucken: Startnummern, eine Urkunde, beim Spendenlauf Abrechnung und Aushang.
4. Töne: Countdown, Startsignal, Schlusssignal; beim Einzelstart mit Countdown die drei Töne vor dem Start.
