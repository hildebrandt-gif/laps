# Spendenlauf: Screens für Teilpaket 3.4

Stand: 24.12.2026 · **Von Michi am 24.12.2026 ohne Änderung freigegeben.** Die Regeln stehen verbindlich in `design/AENDERUNGEN.md` (Abschnitt „Spendenlauf: Regeln und Screens“). Dort steht auch der Vorschlag für einen Spenden-QR-Code für Zuschauer; er ist nicht gezeichnet und wird nur gebaut, wenn Michis Auftrag ihn nennt.

Die Bilder ersetzen die alten Prototyp-Screens `StreckeSpende`, `Spendenlauf` und `Sponsoren` in `design/screens/`. Sie sind aus den Ansichten der App (Stand `main`, 15.12.) abgeleitet: Classic Race mit fester Zeit als Grundlage. Formatfarbe Grün `--format-spendenlauf`.

Beispiel: „Sponsorenlauf Grundschule“, 400 m pro Runde, 30 Minuten, Spendenziel 100 €, sechs Kinder aus 3a und 3b, neun Sponsoren, am Ende 73 Runden und 113,50 €.

| Datei | Zeigt | Bausteine der App |
| --- | --- | --- |
| `ipad_anlegen` | Assistent, Schritt 2: „Wie lange wird gelaufen?“ mit „Feste Zeit“ (Voreinstellung) und „Bis ich beende“; Felder Länge einer Runde, Laufzeit, Spendenziel (freiwillig). | Strecke & Regeln (`sr`) |
| `ipad_teilnehmer`, `phone_teilnehmer` | Schritt 3: Spalten Klasse (Wertungsgruppe) und Sponsoren („2 Sponsoren ›“, ohne Sponsor gelb gestrichelt „+ Sponsor“). Keine Spalte „Kind“. Auf dem Smartphone steht die Klasse klein neben dem Namen. | Teilnehmer (`tn`) |
| `ipad_sponsoren`, `phone_sponsoren` | Sponsoren eines Kindes: je Zeile Name (freiwillig), Art „pro Runde“ oder „fest“, Betrag, Höchstbetrag; darunter „So viel kommt zusammen“ für 10 und 20 Runden; „+ Sponsor hinzufügen“, „Fertig“. | Fenster wie Läufer-Details (`ld`) |
| `ipad_live`, `phone_live` | Race Control: Uhr mit Restzeit, darunter zwei Kacheln „Runden 43 = 17,2 km“ und „Erlaufen 87,50 €“ mit Balken zum Ziel. Jede Erfassung ist eine Runde. | Race Control (`rc`) |
| `ipad_stand`, `phone_stand` | Leaderboard ohne Plätze: sortiert nach Startnummer, Spalten Klasse, Runden, Distanz; oben Runden und Summe; Auswahl „Alle · 3a · 3b“. **Keine Beträge einzelner Kinder.** | Leaderboard (`lb`) |
| `ipad_abschluss`, `phone_abschluss` | Abschluss statt Siegerehrung: Summe groß mit „Ziel erreicht“, Kacheln Runden, Distanz, Kinder; rechts „Je Klasse“, Hauptknopf „Abrechnung drucken“, dazu „Dankes-Urkunden“ und „Ergebnis teilen“. | Siegerehrung (`se`) |
| `abrechnung` | Druck: Blatt 1 „Spendenliste“ für die Schule (alle Kinder mit Runden, Sponsoren, Betrag, Summen je Klasse); Blatt 2 Abrechnung je Kind, zwei pro A4, mit Sponsor, Vereinbarung und Betrag. | Druck |
| `urkunde` | Dankes-Urkunde: eigene Runden und Distanz, dazu die gemeinsame Summe. Nicht der Betrag des einzelnen Kindes. | Urkunde |
| `ergebnisbild` | Ergebnisbild zum Teilen: gemeinsame Summe, Ziel, Runden, Distanz, Sponsoren. Keine Namen. | Ergebnisbild |

## Regeln (entschieden am 24.12.2026)

1. Jede Erfassung zählt eine Runde. Nach dem Schlusssignal zählen keine Runden mehr; genau zum Signal zählt noch (wie „Feste Zeit“). Alternativ „Bis ich beende“ ohne feste Laufzeit.
2. Sponsoren: beliebig viele je Kind; je Sponsor Betrag pro Runde oder Festbetrag, optional Höchstbetrag, Name freiwillig, keine Kontaktdaten. Der Festbetrag gilt unabhängig von der Rundenzahl. Rechnung auf Cent. Eintragbar vor, während und nach dem Lauf.
3. Spendenziel: freiwilliges Feld in Schritt 2, gehört zu Version 1; der Stand wird im Lauf und am Ende gezeigt.
4. Keine Plätze. Das Leaderboard ist nach Startnummer sortiert.
5. Beträge einzelner Kinder stehen nur in der Sponsorenliste und auf den Abrechnungen, nicht im Leaderboard, nicht auf der Urkunde und nicht im Ergebnisbild.
6. Klassen laufen über die Wertungsgruppen (Teilpaket 3.2): Summe an Runden und Spenden je Klasse.
7. Status „Pausiert“ wird nicht gebaut.

Noch nicht gezeichnet: heller Modus; Sponsorenliste nach dem Lauf in den Event-Einstellungen (dieselbe Liste wie in Schritt 3, mit Betrag je Kind); Karte in „Meine Events“.
