# Design-Änderungen nach dem Design-Check

Stand: 26.11.2026 · Quelle: Design-Check von Michi (Tabelle „LAPS Design-Check“) und Abstimmung mit Claude.

Diese Liste ist verbindlich und geht den Screens vor (Prototyp-Stand: Version 47 vom 26.11.2026): Wo ein Screen im Prototyp etwas anderes zeigt, gilt diese Liste. Neu gezeichnet wurden nur die Screens mit großen Änderungen (mit ✎ markiert); alle anderen Punkte setzt du beim Bauen direkt um.

Zuordnung: **Beta** = gehört in die kostenlose Beta · **V1** = kommt mit der ersten Bezahlversion, nicht in die Beta.

## Grundsätzliches

- **Positionierung in Texten:** „Wettkampfformat“ statt „Spiel“ oder „Spielmodus“. (Beta)
- **Keine Bezahlhinweise in der Beta:** Kein „PRO“, kein „Upgrade“, nichts gesperrt. Stattdessen eine zentrale Freischalt-Liste: Jede Funktion, die später kostenpflichtig sein könnte, fragt eine einzige Stelle, ob sie frei ist. In der Beta ist alles frei. Hinweise wie „PRO“ erscheinen später automatisch dort, wo die Liste es sagt. (Beta: Liste anlegen, alles frei)
- **Beta-Kennzeichnung und Feedback:** Sichtbares „Beta“ und ein Knopf „Feedback senden“ (z. B. in Meine Events und Einstellungen). Kein Tracking ohne Einwilligung. (Beta)
- **Sicherung und Wiederherstellung:** Export (CSV), Backup speichern und laden. Nach Absturz oder Neuladen während eines Rennens: deutlicher Hinweis „Rennen läuft weiter“ und direkt zurück in Race Control. (Beta)
- **Kurze Regeln pro Format,** die man vor dem Start den Läufern zeigen kann (z. B. Knopf „Regeln zeigen“ in „Rennen bereit“). (Beta für die Beta-Formate)
- **Verworfene Erfassungen nie unbemerkt verlieren:** Jede verworfene oder abgelehnte Erfassung landet in einem Protokoll und lässt sich wiederherstellen. (Beta)

## Pro Screen

| Nr | Screen (Datei) | Änderung | Umfang |
| --- | --- | --- | --- |
| 1 | Meine Events (`Main`) | „Alle Events“ statt „Vergangene Events“: geplante, laufende und abgeschlossene Events. Status direkt auf der Karte: „In Vorbereitung“, „Startbereit“, „Läuft“, „Abgeschlossen“. Knopf passend: „Vorbereitung fortsetzen“, „Zum Start“, „Zur Rennleitung“, „Ergebnis“. Event duplizieren („wie letztes Mal“) über das Menü der Karte. | Beta |
| 2 | Neues Event – Format (`Assistent`) ✎ | Titel „Welches Wettkampfformat?“. Gruppen „Für alle/Wettkampf“ entfernen. Nur die Grundregel des Formats erklären; Takt, automatischer Start und alle Einstellungen erst in „Strecke & Regeln“. „So sieht ein laufendes Rennen aus“ bleibt. | Beta |
| – | Reihenfolge des Assistenten ✎ | Neu für alle Formate: **1 Format → 2 Strecke & Regeln → 3 Teilnehmer → 4 Testlauf.** Grund: Prognosen beim Schätzlauf brauchen die feststehende Strecke. | Beta |
| 3 | Leaderboard live (`Leaderboard`) ✎ | Rundenzahl erst nach einem gültigen Zieleinlauf erhöhen (nicht während einer offenen Rückfrage). Auswahlmenü „Wertung“: Gesamt, Kinder und die Wertungsgruppen (siehe Nr. 4); „Gesamt“ zeigt immer alle. | Beta (Rundenzahl) · V1 (Gruppen-Menü) |
| 4 | Neues Event – Teilnehmer (`AssistentTeilnehmer`) ✎ | Hinweise „vorher Nr. …“ und „verschoben“ entfernen. Verschieben per Griff bleibt. Der Knopf **„Kind“ bleibt** (Kids-Wertung wie in 2.1). Rechts ein Schalter **„Wertungsgruppen“** (Kinder zählen als Wertungsgruppe), standardmäßig aus: Aus = nur Nummer und Name, nur Gesamtwertung. An = Spalten „Wertungsgruppe“ und „Kind“. Ausschalten löscht keine Markierungen, sie werden nur ausgeblendet. In der Beta blendet der Schalter nur „Kind“ ein. **Datenablage:** Gruppen pro Person von Anfang an als Liste speichern und nur in der Bedienung auf eine Gruppe begrenzen, damit mehrere Gruppen pro Person später ohne Datenumbau möglich sind. Vorerst **höchstens eine Gruppe pro Person** (z. B. „Damen“, „Herren“, „Jugend“), frei benennbar. Jede Gruppe hat eine eigene Wertung; die Gesamtwertung enthält immer alle. Kein eigenes Geschlechtsfeld. Hinzufügen: Einzelne Person direkt unten in der Liste über „+“ und Namen eintippen (Enter = nächste Person). Rechts ein Knopf „+ Mehrere hinzufügen“, der eine Auswahl öffnet: Namensliste einfügen, Excel-/CSV-Datei (mit Spalten für Gruppe und Kind), Stammliste (gespeicherte Personen für wiederkehrende Events). | Beta (Kind, Namensliste, einzelne Person) · V1 (Gruppen, Excel/CSV, Stammliste) |
| 5 | Neues Event – Strecke & Regeln (`AssistentStrecke`) | Gewähltes Format oben anzeigen; nur dessen Einstellungen zeigen. „Takt“ heißt „Startabstand zwischen den Runden“, mit kurzer Erklärung. Neue Option **„Check-in vor dem Start“** (siehe Nr. 22). Nicht in V1 und daher entfernt: Vereinslogo, Akzentfarbe, Sprinterkönig, Strafrunde, Live-Link. | Beta · V1 (Check-in) |
| 6 | Neues Event – Testlauf (`AssistentTest`) | Testeingabe auch per Antippen. Prüfungen als erweiterbare Liste je nach Format und Gerät: Antippen, Bluetooth-Scanner, Kamera, Ton. Kein Internet-Test. | Beta |
| 7 | Teilnehmer mit Prognose (`AssistentPrognose`) | Prognose erst nach „Strecke & Regeln“ (folgt aus der neuen Reihenfolge). Ändert sich danach die Strecke, Prognosen neu bestätigen lassen. Spalte „Geschätzte Gesamtzeit (min:sek)“ statt „Prognose / min“. | V1 |
| 8 | Race Control (`RaceControl`) ✎ | Startnummer-Eingabe als überlagerndes Fenster, nicht als eigener Screen; im Fenster mit einem Tipp zwischen Ziffernblock und Kamera wechseln, Läuferliste bleibt im Hintergrund sichtbar. Bluetooth-Scanner ist immer automatisch aktiv (Statusanzeige). Oberer Bereich fest, Läuferliste darunter scrollbar, mit Suche nach Name und Nummer. „Rennen beenden“ mit Rückfrage und Hinweis, wie viele Läufer noch unterwegs sind. Rückgängig bleibt wie bisher unten in „Zuletzt im Ziel“. | Beta |
| 9 | Urkunden & Druck (`Druck`) | Urkunden-Designs als austauschbare Vorlagen; Auswahl des Designs beim Drucken. Neue Designs kommen als neue Vorlage dazu, ohne die App sonst zu ändern. Die aktuellen Designs sind nicht final. Auf der Urkunde auch Sonderwertungen (z. B. Präzisionswertung bei Pace & Pizza) und, ab V1, Wertungsgruppen. | Beta · V1 (Gruppen) |
| 11 | Siegerehrung (`Siegerehrung`) | Mit einem Tipp zwischen Siegerehrung und Leaderboard hin- und herwechseln. | Beta |
| 12 | Einstellungen (`Einstellungen`) | Alle Event-Einstellungen aus dem Assistenten nachträglich bearbeitbar (Strecke, Check-in, Optionen). Das Format nur ändern, solange das Rennen nicht gestartet ist (wie in 2.1). | Beta |
| 14 | Startnummern drucken (`DruckStartnummern`) | Dieselben austauschbaren Vorlagen wie bei Nr. 9, Design wählbar. Aktuelle Designs nicht final. | Beta |
| 22 | Rennen bereit (`RennenBereit`) ✎ | Wenn Check-in aktiviert ist: Jeder Teilnehmer wird vor dem Start einmal eingecheckt, per Antippen, Startnummer oder QR-Scan. Anzeige „9 von 14 eingecheckt“. Start trotzdem möglich; wer nicht eingecheckt ist, gilt als „nicht angetreten“ und blockiert keine Runde. Ohne Check-in (und in der Beta): Knopf „nicht angetreten“ pro Teilnehmer. Knopf „Regeln zeigen“. | Beta (nicht angetreten, Regeln) · V1 (Check-in) |
| 23 | Start-Countdown (`Countdown`) | Countdown ab 10, Töne ab 3. | Beta |
| 25 | Upgrade (`Upgrade`) | Ansicht gefällt; Inhalte und Preise erst nach der Preisentscheidung. Nicht in der Beta. | V1 |
| 29 | Startnummer eingeben (`Startnummer`) | Wird zum überlagernden Fenster aus Nr. 8. **Die Zeit zählt beim Tipp auf den grünen Bestätigungsknopf**, nicht beim ersten Ziffern-Tipp (geändert am 27.11.2026): So kann man die Nummer schon eintippen, wenn der Läufer kommt, und an der Linie bestätigen. Die Nachfrage bei zu schnellen Runden bezieht sich ebenfalls auf diesen Zeitpunkt. Rücktaste löscht eine Ziffer. Knopf „Erfassung verwerfen“ wirft die Eingabe weg; Schließen ohne Bestätigen ebenso. Verworfene Eingaben ins Protokoll (siehe Grundsätzliches). | Beta |
| 30 | Erster Start (`ErsterStart`) ✎ | „In wenigen Schritten“ statt „In drei Schritten“. Zwei bis drei überspringbare Bildtafeln, die Lust machen (laufendes Rennen, Siegerehrung, Urkunde). Tipp positiv: „Für Rennen ohne Netz: zum Home-Bildschirm hinzufügen“ (mit Internet funktioniert die App ohnehin). | Beta |
| 33 | Pause zwischen den Runden (`RundenPause`) | Knopf, um den automatischen Start der nächsten Runde anzuhalten und von Hand fortzusetzen. | Beta |
| 38 | Korrekturmodus (`Korrektur`) | Rennzeit und Zielschluss bleiben einzeilig in der oberen Leiste sichtbar. Scans und Eingaben werden während einer Korrektur weiter erfasst; keine Zielzeit darf unbemerkt verloren gehen. | Beta |
| 42 | Vereins-Paket bezahlen (`Kauf`) | Design gut. An den tatsächlichen Paddle-Kauf anpassen: Preis, Laufzeit, gegebenenfalls Verlängerung klar nennen; Zustimmung nicht vorausgewählt. | V1 |
| 57 | Mini-Rennen (`MiniRennen`) | Bleibt als Einstieg für neue Nutzer. In der Beta Normales Rennen und Pace & Pizza; weitere Formate später. | Beta |

## Smartphone-Ansichten

Die iPhone-Screens Nr. 28 und 58–62 (`iPhoneRaceControl`, `iPhoneEvents`, `iPhoneNeuesEvent`, `iPhoneTeilnehmer`, `iPhoneNummer`, `iPhoneStand`) sind die Vorlage für die Smartphone-Ansicht derselben Abläufe (responsive, siehe CLAUDE.md). Die Änderungen oben gelten dort sinngemäß.
