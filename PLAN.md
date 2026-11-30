# PLAN.md · LAPS by THISDAY

Stand: 30.11.2026 · Aktuelles Paket: **0 – umgesetzt, wartet auf Michis Prüfpunkt** (Antworten auf die Fragen in `docs/rennlogik-2.1.md`, Freigabe von `docs/technikvorschlag.md`)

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

**Offen bei Michi:** 14 Fragen am Ende von `docs/rennlogik-2.1.md` (8 davon vor Paket 1 nötig) · Freigabe der Technikwahl und Entscheidung „zweites Vercel-Projekt“ in `docs/technikvorschlag.md`.

**Bekannte, gewollte Unterschiede zur neuen App (nicht in 2.1 ändern):** In der neuen App gilt die „Nachfrage bei zu schnellen Runden“ laut Steckbrief (schneller als 2:30 min/km, aus der Rundenlänge berechnet, nur einmal pro Runde, Zeit vom ersten Antippen). 2.1 fragt beim Normalen (künftig Klassischen) Rennen bei erneuter Durchfahrt innerhalb von 2 Minuten nach. Ebenso entschieden (siehe `docs/05`, „Abgleich mit App 2.1“): Kinder-Strafen bei Pace Up getrennt von den Erwachsenen (in 2.1 zählen Kinder bei der langsamsten Zeit mit), QR-Inhalt `LAPS016` statt `PP07` (alte Codes weiter lesen). Die Tests halten das Verhalten von 2.1 fest; die neuen Regeln bekommen in Paket 1 eigene Tests.

## Ausblick (Design-Check der ★-Screens erledigt, Änderungen in `design/AENDERUNGEN.md`)

1. **Neues Grundgerüst:** Vercel-Projekt „laps“ (Root Directory derzeit `app-2.1`). App 2.1 muss als Ausweich-App erreichbar bleiben, wenn die neue App übernimmt: als Unterseite (z. B. `/2.1`) oder als zweites Vercel-Projekt (kostet keine festen Gebühren; Michi kurz informieren). Freigegebene Technik, Datenmodell nach `docs/05_Entscheidungen_technische_Grundlage.md` (Event/Lauf, Person/Teilnahme, zentrale Texte, ohne Code für spätere Funktionen), Design-System (responsive), mehrere Events, lokaler Speicher, Offline; Rennlogik aus 2.1 übertragen, bis dieselben Tests bestehen. Zentrale Freischalt-Liste anlegen (in der Beta ist alles frei, keine „PRO“-Hinweise).
2. **Kernablauf als Beta:** Erster Start mit Mini-Rennen, Assistent (Format → Strecke & Regeln → Teilnehmer → Testlauf), Rennen bereit mit „nicht angetreten“ und „Regeln zeigen“, Race Control mit Nummer/Kamera-Fenster, QR-Scan, Korrektur, Nachmeldung, Countdown, Pause, Siegerehrung, Urkunden und Startnummern drucken (austauschbare Vorlagen), Export, Sicherung und Wiederherstellung, Beta-Kennzeichnung und „Feedback senden“, Sonnenmodus; Formate zunächst Klassisches Rennen und Pace Up. Alle Punkte aus `design/AENDERUNGEN.md` mit „Beta“.
3. **Weitere V1-Formate und Funktionen:** Last One Standing, Schätzlauf, Spendenlauf, Check-in vor dem Start, Wertungsgruppen, QR-Karten und Etiketten. Alle Punkte aus `design/AENDERUNGEN.md` mit „V1“.
4. **Konto und Zahlung:** Anmeldung per E-Mail-Code, Paddle, Sicherung, Testcodes (Supabase erst hier einrichten).
5. **Webseite.**
