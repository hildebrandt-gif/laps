# Schätzlauf: Screens für Teilpaket 3.3

Stand: 10.12.2026 · Regeln von Michi am 10.12. entschieden; verbindlich steht alles in `design/AENDERUNGEN.md` (Abschnitt „Schätzlauf“). Gebaut wird erst, wenn Michi Teilpaket 3.3 freigibt.

Die Bilder ersetzen die alten Prototyp-Screens `SchaetzlaufLive`, `Schaetzlauf`, `StreckeSchaetz` und `AssistentPrognose` in `design/screens/`. Sie sind aus den echten Ansichten der App (Stand `main`, 10.12.) abgeleitet: gleiche Bausteine, gleiche Abstände, nur die Inhalte des Schätzlaufs sind neu. Formatfarbe ist Lila `--format-schaetzlauf`.

## Ansichten

| Datei | Zeigt | Bausteine der App |
| --- | --- | --- |
| `ipad_bereit`, `phone_bereit` | Startbereit. Jede Kachel zeigt nur „✓ Prognose“, nicht den Wert; fehlt sie, ist die Kachel gelb („Prognose fehlt“). Marke „5 von 6 Prognosen“, Marke „Zeiten verdeckt“, Knopf „Prognosen · 5 von 6“ unten. | Startbereit-Ansicht (`rb`) |
| `ipad_laeuft`, `phone_laeuft` | Race Control mit verdeckter Uhr („••:••“). Kacheln zeigen „unterwegs“ oder „✓ im Ziel“, keine Prognose und keine Zeit, auch nicht in der Leiste „Zuletzt“. Neuer Knopf „Zeiten zeigen“ (Auge). | Race Control (`rc`) |
| `ipad_gemeinsam` | Variante „Gleiche Zielzeit für alle“: Die Zielzeit steht einmal in der Kopfzeile („Zielzeit für alle 27:00“), die Kacheln zeigen wie gewohnt „unterwegs“. | Race Control (`rc`) |
| `ipad_gezeigt`, `phone_gezeigt` | Dieselbe Ansicht mit eingeschaltetem Knopf (jetzt „Zeiten verbergen“): Uhr in Lila, Prognosen und gelaufene Zeiten auf den Kacheln, Zeiten in „Zuletzt“, Kopfzeile „Zeiten sichtbar“. Bleibt so, bis man den Knopf wieder antippt. | Race Control (`rc`) |
| `ipad_alle`, `phone_alle` | Alle im Ziel. Großer Knopf „Auflösung starten · Platz für Platz aufdecken“, daneben „Alle auf einmal zeigen“ und „Korrekturmodus“. | Startbereit-Ansicht (`rb`) |
| `ipad_aufdecken`, `phone_aufdecken` | Auflösung läuft: Plätze 5 und 4 sind aufgedeckt, das Podest zeigt „?“. Hauptknopf „Platz 3 aufdecken“, dazu „Alle zeigen“ und „Einen Platz zurück“. | Siegerehrung (`se`) |
| `ipad_aufloesung`, `phone_aufloesung` | Aufgelöst: Podest nach Abweichung, groß die Abweichung, klein „geschätzt … · gelaufen …“. Eigene Karte „Schnellste Zeit“. | Siegerehrung (`se`) |
| `ipad_endstand`, `phone_endstand` | Ganzer Endstand mit Prognose, gelaufener Zeit und Abweichung. Auf dem Smartphone stehen Prognose und Zeit in einer Spalte („29:00 → 28:56“), damit nichts seitlich verschwindet. | Leaderboard Endstand (`lb`) |
| `urkunden` | Drei Urkunden: Podest, ohne Podest mit Auszeichnung „Schnellste Zeit“, ohne Prognose. Aufbau wie die Urkunden aus 2.16. | Urkunde |

## Regeln

Stehen verbindlich in `design/AENDERUNGEN.md`, Abschnitt „Schätzlauf: Regeln und Screens“.

Noch nicht gezeichnet: Prognosen eintragen (Anlegen des Events), Ergebnisbild zum Teilen, heller Modus.
