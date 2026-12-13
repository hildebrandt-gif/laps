# Korrekturmodus: neuer Aufbau

Stand: 13.12.2026 · Von Michi am 13.12. freigegeben; verbindlich steht der Aufbau in `design/AENDERUNGEN.md` (Abschnitt „Korrekturmodus: Personen statt gemischter Liste“, Teilpaket 2.18).

Anlass: Michi findet die Liste im Korrekturmodus missverständlich, weil sie Zieleinläufe und Personen mischt („Ziel 04 Paul“ neben „01 Mia unterwegs“), dazu „Person wählen“ und „Auch nicht gezählte zeigen“. Ein erster Entwurf mit Umschalter „Personen | Erfassungen“ und je eigener Filterzeile war ihm zu viel (zwei Filter übereinander). Deshalb: **eine Ansicht, eine Filterzeile.**

| Datei | Zeigt |
| --- | --- |
| `ipad_personen`, `phone_personen` | **Personen** ist die Ansicht des Korrekturmodus: eine Zeile je Person in Startnummern-Reihenfolge, auch nicht Angetretene. Eine Zeile mit Suche und den Filtern „Alle · Unterwegs · Im Ziel · Raus“ wie in Race Control, daneben der kleine Knopf „Verlauf“. Kein „Person wählen“, kein Kästchen „Auch nicht gezählte zeigen“. |
| `ipad_personen` (rechte Seite), `phone_person` | Person angetippt: **alle Erfassungen dieser Person**, auch nicht gezählte (gelb, mit Grund). Eine Erfassung antippen öffnet sie: Zeit ändern, „Umbuchen“, „Löschen“. Darunter „Erfassung nachtragen“ und „Status ändern“ (aufgegeben, nicht angetreten), „Namen entfernen“. Auf dem Smartphone als Blatt über der Liste. |
| `ipad_verlauf`, `phone_verlauf` | **Verlauf** (über den Knopf): alle Erfassungen der Reihe nach, das Neueste oben, nicht gezählte immer sichtbar (gelb). **Kein Filter**, nur die Suche; „‹ Personen“ führt zurück. Antippen öffnet dieselbe Karte; bei nicht gezählten heißt der Hauptknopf „Doch zählen“. „Alle Erfassungen von Paul“ wechselt zur Person. |

Beispiel in den Bildern: Classic Race mit 3 Runden; Paul hat einen nicht gezählten Doppelscan, Finn ist nicht angetreten.

Die Bilder sind aus den Ansichten der App (Zweig mit Teilpaket 2.17) abgeleitet. Die Filter aus 2.17 Nr. 2 bleiben unverändert.
