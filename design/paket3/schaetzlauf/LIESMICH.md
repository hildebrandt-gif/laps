# Schätzlauf: Screens für Teilpaket 3.3

Stand: 10.12.2026 · **ENTWURF, von Michi noch nicht freigegeben.** Erst nach seiner Freigabe wandern die Regeln nach `design/AENDERUNGEN.md` und gelten verbindlich. Bis dahin nichts davon bauen.

Die Bilder ersetzen die alten Prototyp-Screens `SchaetzlaufLive`, `Schaetzlauf`, `StreckeSchaetz` und `AssistentPrognose` in `design/screens/`. Sie sind aus den echten Ansichten der App (Stand `main`, 10.12.) abgeleitet: gleiche Bausteine, gleiche Abstände, nur die Inhalte des Schätzlaufs sind neu. Formatfarbe ist Lila `--format-schaetzlauf`.

## Ansichten

| Datei | Zeigt | Bausteine der App |
| --- | --- | --- |
| `ipad_bereit`, `phone_bereit` | Startbereit. Jede Kachel zeigt die Prognose; fehlt sie, ist die Kachel gelb („Prognose fehlt“). Marke „5 von 6 Prognosen“, Marke „Uhr läuft verdeckt“, Knopf „Prognosen · 5 von 6“ unten. | Startbereit-Ansicht (`rb`) |
| `ipad_laeuft`, `phone_laeuft` | Race Control mit verdeckter Uhr („••:••“). Wer unterwegs ist, zeigt auf der Kachel die eigene Prognose („Prognose 29:00“, sonst „ohne Prognose“). Im Ziel steht „✓ im Ziel“ ohne Zeit, auch in der Leiste „Zuletzt“. Neuer Knopf „Zeit zeigen“ (Auge). | Race Control (`rc`) |
| `ipad_gemeinsam` | Variante „Gleiche Zielzeit für alle“: Die Zielzeit steht einmal in der Kopfzeile („Zielzeit für alle 27:00“), die Kacheln zeigen wie gewohnt „unterwegs“. | Race Control (`rc`) |
| `ipad_gezeigt` | Dieselbe Ansicht, solange „Zeit zeigen“ gedrückt ist: Uhr in Lila, Zeile „nur solange du drückst“. | Race Control (`rc`) |
| `ipad_alle`, `phone_alle` | Alle im Ziel. Großer Knopf „Auflösung starten · Platz für Platz aufdecken“, daneben „Alle auf einmal zeigen“ und „Korrekturmodus“. | Startbereit-Ansicht (`rb`) |
| `ipad_aufdecken`, `phone_aufdecken` | Auflösung läuft: Plätze 5 und 4 sind aufgedeckt, das Podest zeigt „?“. Hauptknopf „Platz 3 aufdecken“, dazu „Alle zeigen“ und „Einen Platz zurück“. | Siegerehrung (`se`) |
| `ipad_aufloesung`, `phone_aufloesung` | Aufgelöst: Podest nach Abweichung, groß die Abweichung, klein „geschätzt … · gelaufen …“. Eigene Karte „Schnellste Zeit“. | Siegerehrung (`se`) |
| `ipad_endstand`, `phone_endstand` | Ganzer Endstand mit Prognose, gelaufener Zeit und Abweichung. Auf dem Smartphone stehen Prognose und Zeit in einer Spalte („29:00 → 28:56“), damit nichts seitlich verschwindet. | Leaderboard Endstand (`lb`) |
| `urkunden` | Drei Urkunden: Podest, ohne Podest mit Auszeichnung „Schnellste Zeit“, ohne Prognose. Aufbau wie die Urkunden aus 2.16. | Urkunde |

## Regeln, die die Screens zeigen (Vorschlag)

1. Gewertet wird die kleinste Abweichung zwischen eigener Prognose und gelaufener Zeit. Minus heißt schneller als geschätzt, Plus langsamer; für den Platz zählt nur der Betrag.
2. Prognosen lassen sich bis zum Start eintragen und ändern, danach sind sie gesperrt. Tippfehler nur über den Korrekturmodus.
3. Wer keine Prognose hat, läuft außer Wertung mit: Zeit und Urkunde ja, Platz nein („a. W.“).
4. Die Uhr und alle Zeiten bleiben bis zur Auflösung verdeckt, auch im Leaderboard. Sichtbar nur, solange die Rennleitung „Zeit zeigen“ gedrückt hält, und im Korrekturmodus.
4a. Prognosen sind nicht geheim: Die Rennleitung sieht sie vor dem Start und während des Rennens (einzeln auf der Kachel, eine gemeinsame Zielzeit einmal in der Kopfzeile). Verdeckt sind nur Uhr und gelaufene Zeiten.
5. Auflösung Platz für Platz von hinten nach vorn, das Podest zum Schluss; „Alle auf einmal zeigen“ als Abkürzung. Vor „Alle im Ziel“ ist die Auflösung nur mit Rückfrage möglich.
6. Die schnellste Zeit ist eine Auszeichnung, kein Platz.
7. Urkunde: groß die Abweichung, darunter Prognose und gelaufene Zeit als zwei Balken. Die Einstellungen „Platzierung“ und die Regel „Finisher“ aus 2.16 gelten unverändert.

Noch nicht gezeichnet: Prognosen eintragen (Anlegen des Events), „Gleiche Zielzeit für alle“, Ergebnisbild zum Teilen, heller Modus.
