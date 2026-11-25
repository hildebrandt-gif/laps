# PACE & PIZZA RUN – iPad App (Version 2.1)

Kleine Offline-Web-App (HTML, CSS, JavaScript) für Zeitmessung und Wertung. Kein Server, keine Konten, keine Cloud. Alle Daten bleiben auf dem iPad.

## Dateien

| Datei | Zweck |
|---|---|
| `index.html` | Grundgerüst der App |
| `styles.css` | Design (Dark Mode, große Zahlen) |
| `app.js` | Zeitmessung, Wertungslogik, Speicherung, Oberfläche |
| `print.js`, `qrcode.js`, `fonts/` | Urkunden und QR-Codes als PDF (Schriften: SIL Open Font License, QR-Bibliothek: MIT) |
| `sw.js` | Service Worker: hält die App offline verfügbar |
| `manifest.webmanifest`, `*.png` | App-Name und Icon für den Home-Bildschirm |

## Einmalig aufs iPad bringen

Safari lässt Offline-Apps nur über eine **https-Adresse** zu. Deshalb einmal kostenlos hochladen, danach läuft alles ohne Internet:

1. Den Ordner bei einem Gratis-Hoster für statische Seiten hochladen, z. B. **Netlify** (kostenloses Konto, Ordner per Drag & Drop) oder **GitHub Pages**.
2. Die Adresse auf dem iPad in **Safari** öffnen.
3. **Teilen → Zum Home-Bildschirm**. Ab jetzt die App immer über dieses Icon starten.
4. Test: Flugmodus an, App schließen, wieder öffnen – sie muss normal starten.

Wichtig: Die App vom Home-Bildschirm hat einen eigenen Speicher, getrennt vom Safari-Tab. Teilnehmer also erst in der installierten App eintragen.

## Spielmodi

Einstellungen → **Spielmodus**. Wählbar, solange das Rennen noch nicht gestartet ist (sonst erst nach „Event zurücksetzen“). Teilnehmer, Scanner, Töne, Sonnenmodus, Korrektur und Export funktionieren in allen Modi gleich.

| Modus | So läuft es | Wer gewinnt |
|---|---|---|
| **Pace & Pizza** | Alle starten jede Runde gemeinsam. Jede Runde muss schneller sein als die eigene Runde davor, sonst Strafe. | Kleinste Gesamtzeit inkl. Strafen. Zweite Wertung: Präzision. |
| **Normales Rennen** | Ein Start, alle Runden am Stück. Bei jeder Zieldurchfahrt antippen oder scannen – die App zählt die Runden. | Wer zuerst alle Runden schafft. Während des Rennens zeigt das Leaderboard die aktuelle Position. |
| **Last One Standing** | Start im festen Takt (z. B. alle 15:00). Wer nicht vor dem nächsten Start zurück ist, scheidet aus. Die nächste Runde startet automatisch mit Countdown und Schiffshorn. | Wer zuletzt übrig ist. |
| **Pace Race** | Wie Last One Standing, aber das Zeitlimit wird jede Runde kürzer (z. B. 12:00, 11:30, 11:00 …). Nächste Runde standardmäßig von Hand starten. | Wer zuletzt übrig ist. |

Last One Standing und Pace Race:

- Einstellungen: Zeitlimit (Takt) bzw. Startlimit und „jede Runde kürzer um“. Die App zeigt darunter, welche Pace das bedeutet.
- **Nächste Runde automatisch starten** (an/aus): An = beim Zielschluss startet sofort die nächste Runde. Die Pause ist die Zeit, die vom Limit übrig bleibt. Dafür das iPad mit offener App und eingeschaltetem Bildschirm liegen lassen. War die App länger als eine Minute zu, startet die Runde nicht von selbst – dann in Race Control von Hand starten.
- Beim Zielschluss scheidet automatisch aus, wer noch unterwegs ist (traurige Trompete). Scans nach dem Zielschluss werden abgelehnt.
- Wertung: mehr geschaffte Runden vorne. Bei gleich vielen Runden liegt vorne, wer länger dabei war, danach die kleinere Gesamtzeit.
- Das Rennen endet, sobald höchstens eine Person übrig ist. Mit **Rennen beenden** (Race Control) lässt es sich jederzeit abschließen, z. B. wenn die Zeit um ist.

Normales Rennen:

- Wer in den ersten 2 Minuten nach der letzten eigenen Durchfahrt erneut angetippt wird, wird erst nach einer Rückfrage gezählt. Scans so kurz nacheinander werden abgelehnt.
- Glocke, sobald die führende Person in die letzte Runde geht.
- Korrektur in der Detailansicht: Rundenzeit ändern (spätere Zwischenzeiten verschieben sich mit) oder eine vergessene Durchfahrt nachtragen.

## Checkliste am Eventtag

- iPad laden, **Einstellungen → Anzeige → Automatische Sperre: Nie**
- Flugmodus an (verhindert, dass sich die Uhrzeit mitten im Rennen verstellt)
- Spielmodus prüfen (Einstellungen → Spielmodus)
- Testdaten löschen: Einstellungen → **Event zurücksetzen**, „Teilnehmer behalten“ angehakt
- Nach dem Rennen: **CSV exportieren** und **Backup speichern**

## Bedienung

- **Teilnehmer anlegen:** Einstellungen → „Namensliste einfügen“ (eine Person pro Zeile, z. B. aus Microsoft Forms kopiert) oder einzeln „+ Teilnehmer“. Vor dem Start geht das auch direkt in Race Control. Startnummern werden fortlaufend vergeben. „Alle Teilnehmer löschen“ entfernt z. B. die Demo-Teilnehmer.
- **Alle auf einen Blick:** Leaderboard und Race Control passen sich automatisch an Bildschirm und Teilnehmerzahl an, ohne Scrollen. Ab etwa 20 Teilnehmern ist das Leaderboard hochkant am besten lesbar.
- **Race Control → STARTEN** speichert sofort die gemeinsame Startzeit.
- Läufer im Ziel: Namen antippen. Doppelt erfassen ist nicht möglich.
- **Zuletzt im Ziel:** die letzten 5 Einläufe. Antippen nimmt genau diesen Einlauf zurück.
- Wer in den ersten 2 Minuten nach dem Start angetippt wird, wird erst nach einer Rückfrage erfasst (die Zeit zählt trotzdem ab dem Antippen).
- **Korrekturmodus** oder Tipp aufs Leaderboard: Zeiten von Hand ändern.
- Pace & Pizza: **Fertig / Pause** (Detailansicht oder Einstellungen → Teilnehmerliste): Die Person wird ab sofort nicht mehr erwartet, niemand wartet. Mit **Weiterlaufen** steigt sie vor einer späteren Runde wieder ein und läuft dann außer Wertung („a. W.“, z. B. für Kinder). Ausgelassene Runden stehen als „Pause“ im Leaderboard. **Versehen** nimmt ein falsch gesetztes „Fertig“ in derselben Runde zurück.
- Andere Modi: **Aufgeben** statt „Fertig / Pause“. **Versehen** nimmt es bis zum Ende der Runde zurück.
- **☀ Sonne / ☾ Dunkel** (oben rechts): schaltet auf hellen Sonnenmodus mit starkem Kontrast für draußen. Die Wahl bleibt gespeichert.
- **Test: … simulieren** (Einstellungen → Daten): füllt den gewählten Modus mit Zufallszeiten zum Ausprobieren. Danach „Event zurücksetzen“.

## Zielansicht und Scanner

- **Ziel-Leiste im Leaderboard** (Einstellungen → an/aus): In der Pause „Starten“, während der Runde ein Button pro Läufer nach Startnummer. Antippen = im Ziel, der Button bleibt an seinem Platz und bekommt ein ✓ (Normales Rennen: Rundenzähler, z. B. 2/5). Rechts oben in der Leiste: letzten Einlauf zurücknehmen.
- **Bluetooth-Scanner:** im Tastaturmodus (HID) mit dem iPad koppeln. Funktioniert auf jeder Seite der App. QR-Codes: `PP` + Startnummer (z. B. `PP07`), Start-Karte `PPSTART`.
- Scans in der ersten Minute nach dem Start werden abgelehnt, doppelte Scans werden angezeigt, aber nicht gezählt.
- Einstellungen → „Scanner testen“ zeigt den zuletzt empfangenen Code an.

## Urkunden & QR-Codes

Einstellungen → **Urkunden & QR-Codes**. Alles entsteht direkt auf dem iPad, auch ohne Internet.

- **Kinder markieren:** in der Teilnehmerliste den Knopf **Kind** antippen. Daraus entsteht die Kids-Wertung.
- **Ort** (Einstellungen → Event) erscheint unten auf der Urkunde, zusammen mit Datum und Strecke.
- Vorschau für jede Person, dann **Diese Urkunde**, **Alle Urkunden in einer PDF** oder **Alle als einzelne PDFs**. Es öffnet sich das Teilen-Menü: Drucken, In Dateien sichern, AirDrop, WhatsApp …
- Einzelne Urkunde auch über die Detailansicht (Tipp aufs Leaderboard) oder nach dem Rennen in Race Control → **Urkunden drucken**.
- Design „Pizzeria-Rennplakat“, A4 quer. Platzierungen nur für Platz 1–3 (Gesamt, Kids, bei Pace & Pizza auch Präzision). Alle anderen bekommen ihre Zeiten. Kinder ohne Podestplatz bekommen einen Finisher-Stempel. Inhalt passt sich dem Spielmodus an (bei vielen Runden als Säulen).
- **QR-Karten** (A4, 8 pro Seite, mit Start-Karte) und **QR-Etiketten 30 × 20 mm** (A4, 78 pro Seite). Codes: `PP` + Startnummer, Start-Karte `PPSTART`.
- Drucken immer in **Originalgröße / 100 %**, nicht „An Seite anpassen“ – sonst stimmen die Etikettenmaße nicht.

## Töne

- Kasse („Kling-Kling“): Zieleinlauf (bei Pace & Pizza nur, wenn schneller als die Vorrunde, und in Runde 1).
- Traurige Trompete: Pace & Pizza – nicht schneller. Last One Standing / Pace Race – Zielschluss mit Ausgeschiedenen.
- Start-Countdown „3 – 2 – 1 – Schiffshorn“: Die Zeit startet genau beim langen Ton. Abschaltbar in den Einstellungen (dann sofortiger Start mit Schiffshorn).
- Glocke: letzte Runde (Pace & Pizza) bzw. führende Person geht in die letzte Runde (Normales Rennen).
- Pizza-Finale: kurze Tarantella, sobald das Rennen beendet ist.
- Kurzer Fehlerton: Scanner-Code ungültig, zu früh oder schon erfasst.
- Einstellungen → Töne an/aus und Probehören. Das iPad spielt Töne erst nach der ersten Berührung ab – also vor dem Start einmal irgendwo tippen.

## Wertung Pace & Pizza

- Ab Runde 2: nicht schneller als die eigene **tatsächliche** Vorrundenzeit → Strafe = langsamste Zeit der Runde − eigene Zeit.
- Gesamt = Summe der Rundenzeiten + Summe der Strafen.
- Gewertet wird in ganzen Sekunden, so wie angezeigt. 09:40 und 09:40 gelten als gleich schnell.
- Laufrichtung: ungerade Startnummer Runde 1 im Uhrzeigersinn, gerade dagegen, nach jeder Runde getauscht.
- Präzisionswertung (Umschalter im Leaderboard): erst die wenigsten Regelverstöße, dann die kleinste Differenz zwischen Runde 1 und der letzten Runde.

## Updates

Nach Änderungen an den Dateien in `sw.js` die Versionsnummer (`pace-pizza-v14`) erhöhen, neu hochladen und die App einmal mit Internet öffnen.
