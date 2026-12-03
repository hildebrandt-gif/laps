# Abschlussbericht Paket 2 · Beta-Punkte aus `design/AENDERUNGEN.md`

Stand: 03.12.2026 · zu Prüfpunkt C. Jeder Punkt mit Umfang „Beta“ aus `design/AENDERUNGEN.md`, einzeln mit Stand und Test.
Grundlage ist ein unabhängiger Abgleich der ganzen Datei gegen Code und Tests am 03.12.2026; was er an Lücken fand, ist
behoben (Abschnitt „Im Abgleich gefunden und behoben“). Michis Antworten auf die offenen Fragen stehen am Ende.

Tests: `tests/` = Regeltests (`npm test`, 700), `e2e/` = Browser-Tests (`npm run e2e`, 432 auf iPad quer, iPad hoch,
Smartphone und Desktop; 12 laufen bewusst nur auf einem Teil der Geräte). „✔“ = umgesetzt und automatisch getestet.

## Grundsätzliches

| Punkt | Stand | Test |
| --- | --- | --- |
| „Wettkampfformat“ statt „Spiel“; Formatnamen Pace Up und Klassisches Rennen überall | ✔ | `e2e/app.spec.ts` (Format), `tests/neu/rahmen.test.ts`, `tests/neu/csv.test.ts` |
| Keine Bezahlhinweise; zentrale Freischalt-Liste, in der Beta alles frei | ✔ | `tests/neu/rahmen.test.ts`, `e2e/app.spec.ts` |
| „Beta“ sichtbar, „Feedback senden“ öffnet E-Mail an team@thisdaylab.com mit der App-Version im Betreff | ✔ (Version und Stand im Betreff seit 03.12.) | `e2e/einstellungen.spec.ts` (App-Einstellungen), `e2e/app.spec.ts` |
| Ergebnis als CSV, Sicherung, „Rennen läuft weiter“ nach Neuladen | ✔ | `tests/neu/csv.test.ts`, `tests/neu/speicher.test.ts`, `e2e/einstellungen.spec.ts`, `e2e/rennen.spec.ts` |
| Kurze Regeln zu jedem Format | ✔ | `e2e/app.spec.ts`, `e2e/rennen.spec.ts` |
| Verworfene Erfassungen bleiben im Protokoll und lassen sich nachträglich werten | ✔ | `tests/neu/schutz.test.ts`, `e2e/rennen.spec.ts` (Korrekturmodus) |
| Startnummer-Vorschau immer mit QR-Code und Name | ✔ | `e2e/app.spec.ts` |
| Hinweis statt Fenster bei zu schnellen Zeiten, „Trotzdem zählen“ / „Verwerfen“, Zähler nur bei offenen Erfassungen | ✔ | `tests/neu/schutz.test.ts`, `e2e/rennen.spec.ts`, `e2e/kamera.spec.ts` |

## Pro Screen (Tabelle Nr. 1–63)

| Nr. | Punkt | Stand | Test |
| --- | --- | --- | --- |
| 1 | Meine Events: nächstes Event groß, „Alle Events“, Status, passender Knopf | ✔ | `tests/neu/meine-events.test.ts`, `e2e/app.spec.ts` |
| 2 | Format wählen: nur die Grundregel | ✔ | `e2e/app.spec.ts` |
| – | Reihenfolge Format → Strecke & Regeln → Teilnehmer → Testlauf | ✔ | `e2e/app.spec.ts` |
| 3 | Rundenzahl erst nach gültigem Zieleinlauf | ✔ | `tests/neu/rennanzeige.test.ts`, `tests/neu/schutz.test.ts` |
| 4 | Teilnehmer: Kind, Namensliste einfügen, einzelne Person | ✔ | `e2e/app.spec.ts` |
| 5 | Strecke & Regeln für Klassisch und Pace Up | ✔ | `e2e/app.spec.ts` |
| 6 | Testlauf: Antippen, Bluetooth-Scanner, Ton | ✔ · Kamera-Prüfung bewusst nicht im Testlauf (Design-Check 2 nennt sie nicht mehr; Kamera wird in Race Control geöffnet) | `e2e/app.spec.ts` (Testlauf) |
| 8 | Race Control: Zieleingabe als Fenster, Wechsel Nummer/Kamera, Scanner standardmäßig aus, Suche, „Rennen beenden“ mit Rückfrage | ✔ | `e2e/rennen.spec.ts`, `e2e/kamera.spec.ts` |
| 9 | Urkunde in der Vorlage „LAPS“ | ✔ | `tests/neu/druck.test.ts`, `e2e/druck.spec.ts` |
| – | Nachmeldung: Name, Startnummer, Kind, „Hinzufügen & nächste Person“ | ✔ · mit „Startnummer mit QR-Code gleich drucken“ (standardmäßig aus) | `tests/neu/nachmeldung.test.ts`, `e2e/rennen.spec.ts`, `e2e/druck.spec.ts` |
| 11 | Siegerehrung und Leaderboard wechselbar | ✔ | `e2e/ergebnis.spec.ts` |
| 12 | Event-Einstellungen als eine Seite mit Abschnitten; App-Einstellungen getrennt; drei Reiter | ✔ · „Laufrichtung nach Startnummer“ bleibt Version 1 | `e2e/einstellungen.spec.ts` |
| 14 | Startnummern in der Vorlage „LAPS“ | ✔ | `tests/neu/druck.test.ts`, `e2e/druck.spec.ts` |
| 22 | Rennen bereit: „nicht angetreten“, „Regeln zeigen“ | ✔ | `e2e/rennen.spec.ts`, `tests/neu/nicht-angetreten.test.ts` |
| 23 | Countdown | ✔ überholt: zählt ab 3 | `e2e/rennen.spec.ts` |
| 29 | Nummerneingabe: Zeit zählt beim Bestätigen, „Eingabe löschen“ | ✔ | `e2e/rennen.spec.ts` |
| 30 | Erster Start | ✔ | `e2e/app.spec.ts` |
| 33 | Automatischen Start anhalten | betrifft kein Beta-Format (Pace Up startet von Hand) | – |
| 38 | Korrekturmodus: Uhr sichtbar, Erfassung läuft weiter | ✔ | `e2e/rennen.spec.ts` |
| 57 | Mini-Rennen entfällt, Proberennen ersetzt es | ✔ | `e2e/einstellungen.spec.ts` |

## Design-Check 2 (01.12.2026)

| Screen | Stand | Test |
| --- | --- | --- |
| Erster Start: fünf Tafeln, wischbar, Offline-Status in drei Stufen | ✔ | `e2e/app.spec.ts` |
| Proberennen: Format wählen, sofort starten, gelbe Leiste, „Neu starten“, „Beenden“ | ✔ | `e2e/einstellungen.spec.ts`, `tests/neu/speicher.test.ts` |
| Meine Events: laufende Rennen zuerst, berechnete Datumsangaben, Proberennen | ✔ | `tests/neu/meine-events.test.ts`, `tests/neu/datum.test.ts`, `e2e/app.spec.ts` |
| App-Einstellungen: Beta, Standards, „Daten auf diesem Gerät“, Proberennen, Version | ✔ (ohne Impressum und Datenschutz, von Michi so entschieden) | `e2e/einstellungen.spec.ts` |
| Rennen bereit: Suche bei langen Listen, „Scanner bereit“ | ✔ | `e2e/abschluss.spec.ts` (Rennen bereit bei langen Listen) |
| Nachmeldung | ✔ (siehe oben) | `e2e/rennen.spec.ts` |
| Countdown: ohne Töne nutzbar, „LOS!“, maßgeblich ist der Startzeitpunkt | ✔ | `e2e/rennen.spec.ts` |
| Race Control: Länge der Nummerneingabe nach höchster Nummer, Status der Nummer, Kacheln behalten ihren Platz, passende Angaben je Format | ✔ | `tests/neu/nachmeldung.test.ts`, `e2e/rennen.spec.ts` |
| Startnummer eingeben: leer beim Öffnen, Status, „Eingabe löschen“, schließt nur über ✕ | ✔ | `e2e/rennen.spec.ts` |
| Zieleingabe mit Kamera: bleibt aktiv, ohne Erlaubnis Erklärung und Weg zur Nummer | ✔ | `e2e/kamera.spec.ts` |
| Hinweise beim Scannen: Kamera bleibt immer aktiv, unbekannter Code, Alltagssprache | ✔ | `e2e/kamera.spec.ts`, `tests/neu/schutz.test.ts` |
| Hinweis „zu früh im Ziel“: Karte verdeckt nie die Zieleingabe, kein automatisches Ausblenden, offene Erfassungen einzeln | ✔ | `e2e/rennen.spec.ts`, `e2e/abschluss.spec.ts` |
| Pause zwischen den Runden: „Runde abgeschlossen“ | ✔ (automatischer Start: kein Beta-Format) | `e2e/rennen.spec.ts` |
| Korrekturmodus: Stand sichtbar, Nummerneingabe erreichbar, Umbuchen mit Rückfrage | ✔ (Zehntel: V1) | `e2e/rennen.spec.ts`, `tests/neu/umbuchen.test.ts` |
| Läufer-Details: bestätigte und vorläufige Runde, „Urkunde“ erst nach Rennende | ✔ | `tests/neu/ergebnis.test.ts`, `e2e/ergebnis.spec.ts` |
| Leaderboard: Platz, Name und Nummer bleiben beim Querscrollen stehen, „Kids-Wertung“ | ✔ | `e2e/ergebnis.spec.ts` (Pace Up, vorläufige Plätze) |
| Klassisches Rennen live: Spalten je Wertungsart, vorläufige Plätze, „schon im Ziel“ | ✔ | `tests/neu/ergebnis.test.ts`, `e2e/ergebnis.spec.ts` |
| Pace Up live: Pace neben der Rundenzeit, Strafen, „Strafen bisher“ | ✔ | `tests/neu/ergebnis.test.ts`, `e2e/ergebnis.spec.ts` |
| Pace Up Endergebnis: „Ergebnis teilen“, Kids-Wertung, Präzisionswertung nur wenn an | ✔ | `tests/neu/ergebnis.test.ts`, `tests/neu/kids-wertung.test.ts`, `e2e/ergebnis.spec.ts` |
| Siegerehrung: Gleichstände auf dem Podest | ✔ | `tests/neu/ergebnis.test.ts`, `e2e/ergebnis.spec.ts` |
| Urkunden: Plätze mit Gleichständen, kein Platzhalter-Logo, lange Namen, keine Regelkarte | ✔ | `tests/neu/druck.test.ts`, `e2e/druck.spec.ts` (Lange Namen im Druck) |
| Startnummern drucken: echte QR-Codes, Ruhezone von vier Kästchen, Datum und Schriftzug überlappen nie | ✔ | `tests/neu/druck.test.ts`, `e2e/druck.spec.ts` |
| Strecke & Regeln: „Dein Rennen“, zweizeilig, Meter unter 1 km, Strafen getrennt | ✔ | `e2e/app.spec.ts` |
| Testlauf: Töne, Zieleingabe (Antippen und Startnummer), „iPad vorbereiten“, Scanner nur wenn eingeschaltet | ✔ (Startnummer seit 03.12.) | `e2e/app.spec.ts` (Testlauf) |
| Event fertig: kein „Abbrechen“, Ton nur wenn Töne an | ✔ | `e2e/app.spec.ts` |
| Event-Einstellungen: nach dem Start gesperrt, was die Wertung ändert; Namen frei, Nummern mit Rückfrage | ✔ | `e2e/einstellungen.spec.ts` |
| iPhone-Ansichten: alte Namen ersetzt, kein „iPad verbunden“, Zeitnahme wie auf dem iPad | ✔ | alle Browser-Tests laufen auch als „Smartphone“; `e2e/abschluss.spec.ts` (mit einer Hand) |
| Assistent: Zeile „SCHRITT x“ auf allen Geräten | ✔ | `e2e/app.spec.ts` |
| Übergreifend: alles offline, „Offline bereit“ erst nach Prüfung, Update unterbricht kein Rennen | ✔ | `e2e/abschluss.spec.ts` (großer Offline-Test), `e2e/app.spec.ts`, `e2e/rennen.spec.ts` (Neue Version) |

## Rückmeldungen nach Teilpaket 2.3

| Punkt | Stand | Test |
| --- | --- | --- |
| Erster Start: Tafel „Leaderboard“ als Endstand mit den Plätzen 1 bis 7 | ✔ | `e2e/app.spec.ts` (fünf Bildtafeln) |
| Bluetooth-Scanner unter „Optionen“ | ✔ | `e2e/app.spec.ts` |
| Testlauf: „Verstanden“ hakt „iPad vorbereiten“ ab | ✔ | `e2e/app.spec.ts` |
| Kachel „Weitere Wettkampfformate folgen“ | ✔ | `e2e/app.spec.ts` |
| „ⓘ Regeln“ mit „So funktioniert’s“, eine Quelle | ✔ | `e2e/app.spec.ts`, `e2e/rennen.spec.ts` |
| Neue Töne, ohne spürbare Verzögerung | ✔ (hörbare Verzögerung nur auf dem Gerät prüfbar) | `e2e/rennen.spec.ts` (Töne), `e2e/einstellungen.spec.ts` |
| Hinweiskarten mit Auswahlfeld | ✔ | `e2e/rennen.spec.ts` |
| Nummerneingabe und Kamera docken im Querformat rechts an | ✔ | `e2e/rennen.spec.ts`, `e2e/kamera.spec.ts` |
| Suchfeld im Korrekturmodus | ✔ | `e2e/rennen.spec.ts` |
| Hinweis „Neue Version“ erscheint zuverlässig | ✔ | `e2e/rennen.spec.ts`, `tests/neu/meine-events.test.ts` |

## Rückmeldungen nach Prüfpunkt B

| Punkt | Stand | Test |
| --- | --- | --- |
| Eventname „Mein Event“ nur als Platzhalter | ✔ | `e2e/app.spec.ts` |
| Teilnehmerliste scrollt im eigenen Bereich, Suche ab etwa 15 Personen | ✔ im Assistenten · in den Event-Einstellungen scrollt die ganze Seite (wie gezeichnet), Suche ab 15 | `e2e/app.spec.ts`, `e2e/einstellungen.spec.ts` |
| Event fertig: Startnummer zeigt das angelegte Event | ✔ | `e2e/app.spec.ts` |
| Alle Runden einer Person korrigierbar (Zeit ändern, löschen, umbuchen) | ✔ (Löschen jeder Runde beim Klassischen Rennen seit 03.12.) | `tests/klassisches-rennen.test.js`, `tests/neu/ergebnis.test.ts`, `e2e/ergebnis.spec.ts`, `e2e/rennen.spec.ts` |
| Doppelt Angetipptes nicht in der normalen Korrekturliste | ✔ | `tests/neu/rennanzeige.test.ts`, `e2e/rennen.spec.ts` |
| Event-Leiste mit drei Reitern auf allen drei Seiten | ✔ | `e2e/einstellungen.spec.ts` |
| Ton „Nicht schneller“ (Posaune, zwei Töne) | ✔ | `e2e/rennen.spec.ts`, `e2e/einstellungen.spec.ts` |
| Nachmelden während der laufenden Runde, „außer Wertung“ | ✔ | `tests/neu/nachmeldung.test.ts`, `e2e/rennen.spec.ts` |
| „Endstand“ und „Alle Runden“ | ✔ | `tests/neu/ergebnis.test.ts`, `e2e/ergebnis.spec.ts` |
| Ergebnisbild mit allen Teilnehmern, mehrere Seiten | ✔ | `tests/neu/ergebnis.test.ts` |
| Gleichstand wählbar (1, 1, 3 oder 1, 1, 2), eine Stelle für alle Ansichten | ✔ | `tests/neu/gleichstand.test.ts`, `tests/neu/csv.test.ts`, `e2e/ergebnis.spec.ts`, `e2e/einstellungen.spec.ts` |
| Ein Schalter „Hinweis bei zu schnellen Zeiten“ | ✔ | `e2e/einstellungen.spec.ts` |
| Kasten „Ansage vor dem Start“ entfällt | ✔ | `e2e/rennen.spec.ts` |

## Rückmeldungen nach Teilpaket 2.5 und Smartphone

| Punkt | Stand | Test |
| --- | --- | --- |
| Namen direkt in der Zeile bearbeitbar | ✔ | `e2e/app.spec.ts` (Namen bearbeiten) |
| Teilnehmerliste im Assistenten nutzt die volle Höhe | ✔ | `e2e/app.spec.ts` |
| „Bei Gleichstand“ einzeilig mit Auswahlmenü | ✔ | `e2e/einstellungen.spec.ts` |
| „Test-QR-Code zeigen“ | ✔ | `e2e/app.spec.ts`, `e2e/einstellungen.spec.ts`, `tests/neu/rahmen.test.ts` |
| Ton-Prüfung wird nur grün, wenn der Ton wirklich gestartet ist | ✔ | `e2e/app.spec.ts` |
| Countdown ab 3 | ✔ | `e2e/rennen.spec.ts` |
| Startnummern A5 (QR 5 cm) und A4 (QR 6 cm), nichts unter dem Code | ✔ | `tests/neu/druck.test.ts`, `e2e/druck.spec.ts` |
| Druck immer als A4 hoch, Hinweis „In 100 % drucken“ | ✔ | `e2e/druck.spec.ts` (Maße der PDF) |
| Ergebnisseite: Aktionen im Kopf, Sieger-Karte nur bei „Endstand“ | ✔ | `e2e/ergebnis.spec.ts` |
| „Urkunde teilen“ und „Alle teilen“ | ✔ | `e2e/druck.spec.ts`, `tests/neu/pdf.test.ts` |
| Kamera liest gedrehte und schräge Codes; Eckmarken; „Kamera nur auf die Ziellinie richten.“ | ✔ | `e2e/kamera.spec.ts`, `tests/neu/kamera.test.ts` |
| Seite der Zieleingabe umschaltbar (⇄) | ✔ | `e2e/rennen.spec.ts` |
| Leiste der letzten Zieleinläufe wischbar, bis 20 zurück, bleibt nach dem Wischen stehen | ✔ | `e2e/rennen.spec.ts` |
| Knöpfe „Korrekturmodus“ und „+“ | ✔ (ist der Modus an, steht statt Race Control die Korrektur-Ansicht mit deutlicher Leiste „Korrekturmodus“ und „Korrekturmodus beenden“) | `e2e/rennen.spec.ts` |
| Gleiche Grenzwerte für Scans wie für Antippen | ✔ | `tests/neu/schutz.test.ts` |
| Smartphone: Abläufe wie auf dem iPad, Race Control mit einer Hand | ✔ | `e2e/abschluss.spec.ts` |

## Im Abgleich gefunden und behoben (03.12.2026)

- „Feedback senden“: Version und Stand der App stehen jetzt im Betreff; der Stand steht auch unten in den App-Einstellungen.
- Testlauf: „Zieleingabe testen“ prüft Antippen und Startnummer (Nummer 16 des Probe-Läufers eintippen, „Im Ziel“).
- Klassisches Rennen: Jede Runde lässt sich löschen, nicht nur die letzte (`docs/05`, „Klassisches Rennen: jede Runde löschbar“).
- Urkunde: Sehr lange Namen ragten über ihre Spalte. Sie werden jetzt ausgewogen auf zwei Zeilen verteilt und kleiner gesetzt, gleich in Vorschau, Druck und geteiltem Bild.
- Meldungen („Anna · im Ziel“) lassen Tipps durch; sie sperren im Querformat nicht mehr kurz „Korrekturmodus“ und „+“.
- Alte Texte: Erster Start zeigte unter dem QR-Code noch „LAPS001“ und „Im Ziel scannen“ · das leere Nummernfeld zeigte die Entwurfsnotiz „das Feld ist beim Öffnen leer“ (jetzt „An der Ziellinie bestätigen“) · der Ton hieß „Finale“ statt „Rennende“.
- Tests ergänzt: Suche und „Scanner bereit“ in „Rennen bereit“, feste Spalten beim Querscrollen, lange Namen im Druck, Ruhezone des QR-Codes, Inhalt der Leaderboard-Tafel, „Vorbereitung fortsetzen“.

## Antworten von Michi (03.12.2026, am selben Tag korrigiert)

Maßgeblich ist `design/AENDERUNGEN.md`, Abschnitt „Nach Teilpaket 2.7“.

1. **Nachmeldung, „Startnummer mit QR-Code gleich drucken“:** kommt schon in die Beta, als Auswahlfeld wie im Entwurf, standardmäßig aus (umgesetzt, `e2e/druck.spec.ts`). Angehakt öffnet sich nach dem Hinzufügen das Druckfenster mit der Startnummer dieser Person (A5 quer auf A4 hoch), vor dem Start und im laufenden Rennen; der Haken bleibt, solange das Fenster offen ist.
2. **Pace Up, „Laufrichtung nach Startnummer“:** bleibt Version 1.
3. **Erster Start** (umgesetzt, `e2e/app.spec.ts`, „fünf Bildtafeln“): Tafel 1 zeigt alle sechs für Version 1 geplanten Formate, Überschrift „Sechs Formate, vom Sprint bis zum Spendenlauf.“; Einleitungstext und Tafel „Leaderboard“ unverändert; Tafel Startnummern „A5 oder A4“ · „QR-Code inklusive“ · „Auf jedem Drucker“. Die Regelzeile zu Pace Race („Das Limit wird jede Runde kürzer.“) ist vorläufig, bis die geprüften Texte für 2.8 da sind.
4. **Leeres Nummernfeld:** oben „Nummer eintippen“, Unterzeile „An der Ziellinie bestätigen“ (umgesetzt, `e2e/rennen.spec.ts`).
