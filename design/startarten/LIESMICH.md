# Wellenstart und Einzelstart (Version 1)

Stand: 15.12.2026 · **ENTWURF.** Michi hat am 15.12. entschieden, dass beides in Version 1 kommt, und die Grundzüge festgelegt (siehe unten). Die Einzelheiten in den Bildern sind Vorschläge des Planungs-Chats; erst nach Michis „passt“ wandern sie nach `design/AENDERUNGEN.md`. Bis dahin nichts davon bauen.

Die Bilder sind aus den Ansichten der App (Stand 15.12., Classic Race) abgeleitet.

## Von Michi entschieden (15.12.2026)

- Neben dem gemeinsamen Start gibt es **Wellenstart** und **Einzelstart**.
- **Wellen** starten **von Hand (Voreinstellung)** oder **automatisch** nach Plan.
- **Einzelstart:** Jede Person wird **einzeln angetippt**, damit ihre Uhr startet.
- Race Control muss Start und Zieleinlauf gleichzeitig können (Michi: „Split Screen oder andere Lösung“), weil die Ersten schon ankommen, während andere noch starten.

## Bilder

| Datei | Zeigt |
| --- | --- |
| `ipad_anlegen`, `phone_anlegen` | „Strecke & Regeln“: neue Frage **„Wie wird gestartet?“** mit „Alle gemeinsam“ (Voreinstellung) · „In Wellen“ · „Einzeln“. Bei „In Wellen“ darunter „Wellen starten: Von Hand · Automatisch“ und „Abstand“ (nur automatisch, Minuten). Im iPad-Bild ist der Abschnitt „Event“ zusammengeklappt, damit die neue Frage zu sehen ist. |
| `ipad_teilnehmer`, `phone_teilnehmer` | Teilnehmer: Spalte **„Welle“** (1, 2, 3 …); ohne Angabe Welle 1. Karte „Wellen“ an der Seite. |
| `ipad_welle_hand`, `phone_welle_hand` | Wellen von Hand: Uhr der laufenden Welle, im Zeit-Kasten „2 Personen“ und der große Knopf **„▸ Welle 2 starten“** (startet mit Countdown). Wer noch wartet, ist gedimmt („Welle 2 · wartet“) und lässt sich nicht als Zieleinlauf antippen. Filter „Wartet“. In „Zuletzt“ steht auch „Welle 1 · Start“ zum Zurücknehmen. |
| `ipad_welle_auto`, `phone_welle_auto` | Wellen automatisch: „Welle 3 startet in 0:32“ mit **„Jetzt starten“** und **„Anhalten“**; daneben die Zeit der früheren Welle. Kacheln zeigen die Welle („W1“, „W2“). |
| `ipad_einzel` | Einzelstart iPad: **geteilte Ansicht.** Links die Spalte **„Am Start“** mit allen, die noch nicht gestartet sind (die nächste Person groß mit „▸ Start“, die übrigen kleiner; Reihenfolge frei). Rechts die Kacheln der Gestarteten mit eigener Laufzeit; ein Tipp dort ist der Zieleinlauf. Im Zeit-Kasten „3 von 6“ gestartet, „1 im Ziel · 2 unterwegs · 3 am Start“. |
| `phone_einzel` | Einzelstart Smartphone: eine Liste; wer wartet, hat eine **orange umrandete Kachel „▸ Start antippen“**. Darüber eine feste Leiste **„Als Nächstes · 04 Paul · ▸ Start“**, die immer sichtbar bleibt. Filter „Am Start“. |

## Vorgeschlagene Regeln (zur Entscheidung)

1. Startarten nur bei **Classic Race, Schätzlauf und Spendenlauf**. Pace Up, Pace Race und Last One Standing bleiben beim gemeinsamen Start; die Freie Zeitmessung hat „Neuer Durchgang“.
2. **Gewertet wird die Netto-Zeit:** ab dem Start der eigenen Welle bzw. dem eigenen Start bis ins Ziel. Eine gemeinsame Wertung für alle; über die Auswahl der Wertung lässt sich jede Welle einzeln zeigen.
3. **Alle Wellen haben dieselbe Strecke.** Verschiedene Strecken je Welle (5 km und 10 km) bleiben bei „Mehrere Läufe pro Event“ (später).
4. **Ein Gerät** für Start und Ziel. Ein zweites Gerät am Start braucht den Mehrgerätebetrieb (später).
5. **Einzelstart in Version 1 nur von Hand.** Ein automatischer Start im Takt (z. B. alle 30 s) kommt auf die Liste „später“.
6. Ein Start lässt sich wie ein Zieleinlauf zurücknehmen („Zuletzt“) und im Korrekturmodus ändern. Scan oder Startnummer bei einer wartenden Person ist ein Start, bei einer gestarteten ein Zieleinlauf; der Hinweis bei zu schnellen Zeiten fängt Verwechslungen kurz nach dem Start ab.
7. Wer beim Beenden nie gestartet wurde, gilt als „nicht angetreten“ (wie 2.17 Nr. 14).
8. Bei Wellen automatisch: Der Abstand zählt ab dem Start der vorigen Welle; „Anhalten“ stoppt den Plan, „Jetzt starten“ startet sofort. Wie bei Last One Standing gilt bei gesperrtem Gerät der geplante Zeitpunkt.

Noch nicht gezeichnet: Leaderboard mit Netto-Zeiten, Urkunde (Netto-Zeit, Welle), heller Modus.
