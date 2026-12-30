# Freie Zeitmessung: Screens für Teilpaket 3.5

Stand: 30.12.2026 · **Von Michi am 30.12.2026 entschieden** (Name „Stoppuhr“, „Neuer Durchgang“, Türkis). Abweichend von den Bildern: Die Zähleinheiten heißen „Runden · Bahnen · Zeiten“ (nicht „Durchgänge“). Plan und Stand: `PLAN.md`, Teilpaket 3.5; Regeln: `docs/05`.

In den Bildern steht der Arbeitsname **„Stoppuhr“** und die Farbe Türkis `#6FD6E0`; beides sind Vorschläge. Die Bilder sind aus den Ansichten der App (Stand `main`, 15.12.) abgeleitet: Classic Race mit freien Runden als Grundlage.

Beispiel: „Bahntraining Dienstag“, Runden à 400 m, Durchgang 1 mit je drei Runden, Durchgang 2 läuft.

| Datei | Zeigt | Bausteine der App |
| --- | --- | --- |
| `ipad_anlegen` | Assistent, Schritt 2: „Was wird gezählt?“ mit Runden, Bahnen, Durchgänge; „Länge einer Runde (freiwillig)“. Keine weiteren Regeln. | Strecke & Regeln (`sr`) |
| `ipad_live`, `phone_live` | Race Control: eine Uhr, Kacheln mit „5 Runden · zuletzt 1:53“, Knopf „Neuer Durchgang“ im Zeit-Kasten, Marke „Uhr läuft“, unten „Beenden“. Keine Filter „Unterwegs/Im Ziel“. | Race Control (`rc`) |
| `ipad_uebersicht`, `phone_uebersicht` | Übersicht statt Leaderboard: sortiert nach Startnummer, Spalten Runden, Beste, Durchschnitt, Letzte, bestes Tempo (nur mit Länge); Auswahl „Alle · Durchgang 1 · Durchgang 2“. Keine Plätze. | Leaderboard (`lb`) |
| `ipad_person`, `phone_person` | Eine Person: alle Zeiten mit Durchgang („D2 · Runde 1“), Tempo, Markierung „Bestzeit“; Kacheln Runden, Beste, Durchschnitt; Korrektur wie überall. | Läufer-Details (`ld`) |

## Vorschläge (zur Entscheidung)

1. Name „Stoppuhr“ (statt „Freie Zeitmessung“).
2. „Neuer Durchgang“ gehört dazu: Die Uhr beginnt bei null, das Event bleibt dasselbe, alle Zeiten zählen für Anzahl, Bestzeit und Durchschnitt; die Übersicht lässt sich je Durchgang filtern.
3. Eigene Formatfarbe Türkis.
4. Einstieg als Kachel im Assistenten wie die anderen Formate. Keine Siegerehrung, keine Urkunden; am Ende die Übersicht und der Export als Excel.

Noch nicht gezeichnet: Schritt 3 (unverändert wie Classic Race), Ansicht nach „Beenden“, heller Modus.
