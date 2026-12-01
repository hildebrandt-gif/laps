# Design-Dateien des Prototyps

Stand: 01.12.2026 · Kopie aus dem Design-Prototyp. Die Beta-Screens wurden am 01.12. gerendert und auf Überlappungen, abgeschnittene Texte und Abstände geprüft. Leisten mit der Aufschrift „Nur im Entwurf“ schalten Zustände zum Ansehen um und gehören nicht zur App. **`design/AENDERUNGEN.md` geht diesen Screens vor.**

- Jede Datei ist ein Screen als HTML mit Inline-Styles (genaue Farben, Größen, Abstände, Texte). Die Tags `<x-dc>`, `<sc-for>`, `<sc-if>` und `{{…}}` sind Platzhalter des Prototyp-Werkzeugs; die Beispieldaten und die Klick-Logik stehen im `<script type="text/x-dc">` am Ende jeder Datei. Die Dateien dienen als Vorlage zum Nachbauen, nicht als Code zum Übernehmen.
- Größe: iPad 1180 × 820, iPhone 390 × 844.
- **Neuer LAPS-Stil** (verbindlich für alle Screens; noch im alten Look sind nur Screens für Paket 3 und 4 sowie Screens ohne „V1“): `LapsStil`, `Assistent`, `StreckeNormal`, `StreckePizza` (= Pace Up), `AssistentStrecke` (= Last One Standing), `StreckeSchaetz`, `StreckeSpende`, `AssistentTeilnehmer`, `AssistentPrognose`, `AssistentTest`, `EventFertig`, `EventEinstellungen`, außerdem die Beta-Screens `LiveNormal`, `LivePizza`, `PizzaErgebnis`, `LaeuferDetail`, `Nachmeldung`, `Scan`, `ScanFehler` (Stand 30.11., Regeln nach `docs/05`) und die übrigen Beta-Screens `ErsterStart`, `Main`, `MiniRennen`, `RennenBereit`, `Countdown`, `RaceControl`, `Startnummer`, `FehlerZuFrueh`, `Korrektur`, `Leaderboard`, `RundenPause`, `Siegerehrung`, `Druck`, `DruckStartnummern`, `Einstellungen`. **Die App wird für diese Screens genau nach den Entwürfen gebaut** (Aufbau, Abstände, Texte), nicht frei abgeleitet. Die übrigen Screens zeigen noch den älteren Look (Schriftzug „PACE & PIZZA“, Schrift nur Inter); dort gelten Inhalt und Aufbau, das Aussehen folgt dem neuen Stil.
- Screens ohne „V1“ im Titel gehören nicht zu Version 1 und werden nicht gebaut.
- In älteren Screens können überholte Details stehen (z. B. Reiter „Druck“, 30-Sekunden-Strafe im Ergebnis-Screen, Nachfrage-Grenze im Mini-Rennen). Es gelten `docs/05`, der Steckbrief und `design/AENDERUNGEN.md`.

| Screen | Datei |
| --- | --- |
| V1 ★ iPad · Erster Start (leere App) | `screens/ErsterStart.dc.html` |
| V1 ★ iPad · Event-Einstellungen (nur dieses Event) | `screens/EventEinstellungen.dc.html` |
| V1 ★ iPad · Hinweis: zu früh im Ziel | `screens/FehlerZuFrueh.dc.html` |
| V1 ★ iPad · Korrekturmodus | `screens/Korrektur.dc.html` |
| V1 ★ iPad · Leaderboard live mit Wertungsgruppen | `screens/Leaderboard.dc.html` |
| V1 ★ iPad · Meine Events | `screens/Main.dc.html` |
| V1 ★ iPad · Proberennen (Format wählen, echte Rennansichten; Dateiname noch `MiniRennen`) | `screens/MiniRennen.dc.html` |
| V1 ★ iPad · Neues Event – 1 Wettkampfformat | `screens/Assistent.dc.html` |
| V1 ★ iPad · Neues Event – 2 Strecke & Regeln: Last One Standing | `screens/AssistentStrecke.dc.html` |
| V1 ★ iPad · Neues Event – 3 Teilnehmer mit Wertungsgruppen | `screens/AssistentTeilnehmer.dc.html` |
| V1 ★ iPad · Neues Event – 4 Testlauf | `screens/AssistentTest.dc.html` |
| V1 ★ iPad · Neues Event – fertig! | `screens/EventFertig.dc.html` |
| V1 ★ iPad · Pause zwischen den Runden | `screens/RundenPause.dc.html` |
| V1 ★ iPad · Race Control (Nummer/Kamera als Fenster, Rennen beenden mit Rückfrage) | `screens/RaceControl.dc.html` |
| V1 ★ iPad · Rennen bereit – mit Check-in | `screens/RennenBereit.dc.html` |
| V1 ★ iPad · Siegerehrung | `screens/Siegerehrung.dc.html` |
| V1 ★ iPad · Start-Countdown | `screens/Countdown.dc.html` |
| V1 ★ iPad · Startnummer eingeben | `screens/Startnummer.dc.html` |
| V1 ★ iPad · Startnummern drucken | `screens/DruckStartnummern.dc.html` |
| V1 ★ iPad · Strecke & Regeln: Klassisches Rennen | `screens/StreckeNormal.dc.html` |
| V1 ★ iPad · Strecke & Regeln: Pace Up | `screens/StreckePizza.dc.html` |
| V1 ★ iPad · Upgrade auf Event / Verein | `screens/Upgrade.dc.html` |
| V1 ★ iPad · Urkunden & Druck | `screens/Druck.dc.html` |
| V1 ★ iPad · Vereins-Paket bezahlen | `screens/Kauf.dc.html` |
| V1 · iPad · Anmelden per E-Mail-Code | `screens/AppAnmelden.dc.html` |
| V1 ★ iPad · App-Einstellungen (Zahnrad) | `screens/Einstellungen.dc.html` |
| V1 · iPad · Code eingeben | `screens/AnmeldeCode.dc.html` |
| V1 · iPad · Freigeschaltet | `screens/KaufErfolg.dc.html` |
| V1 · iPad · Klassisches Rennen live | `screens/LiveNormal.dc.html` |
| V1 · iPad · Konto & Sicherung | `screens/Konto.dc.html` |
| V1 · iPad · Läufer-Details & Korrektur | `screens/LaeuferDetail.dc.html` |
| V1 · iPad · Neues Event – 3 Teilnehmer mit Prognose (Schätzlauf) | `screens/AssistentPrognose.dc.html` |
| V1 · iPad · Pace Up live mit vorläufigen Plätzen | `screens/LivePizza.dc.html` |
| V1 · iPad · Pace Up – Endergebnis | `screens/PizzaErgebnis.dc.html` |
| V1 · iPad · QR-Karten & Etiketten | `screens/DruckQR.dc.html` |
| V1 · iPad · Schätzlauf live mit verdeckter Uhr | `screens/SchaetzlaufLive.dc.html` |
| V1 · iPad · Schätzlauf – Auflösung | `screens/Schaetzlauf.dc.html` |
| V1 · iPad · Spendenlauf | `screens/Spendenlauf.dc.html` |
| V1 · iPad · Spendenlauf – Sponsoren & Abrechnung | `screens/Sponsoren.dc.html` |
| V1 · iPad · Strecke & Regeln: Schätzlauf | `screens/StreckeSchaetz.dc.html` |
| V1 · iPad · Strecke & Regeln: Spendenlauf | `screens/StreckeSpende.dc.html` |
| V1 · iPad · Teilnehmer nachmelden | `screens/Nachmeldung.dc.html` |
| V1 · iPhone · Hinweise beim Scannen | `screens/ScanFehler.dc.html` |
| V1 · iPhone · Zieleingabe mit Kamera | `screens/Scan.dc.html` |
| LAPS-Stil · Farben, Schrift, Bausteine | `screens/LapsStil.dc.html` |
| iPad · Ausscheidungsrennen live | `screens/Ausscheidung.dc.html` |
| iPad · Einzelstart live (Ski, MTB) | `screens/LiveEinzelstart.dc.html` |
| iPad · Etappen / Triathlon live | `screens/Etappen.dc.html` |
| iPad · Etappen festlegen (Triathlon) | `screens/EtappenEinrichten.dc.html` |
| iPad · Helfer-Handys einladen | `screens/HelferEinladen.dc.html` |
| iPad · Leaderboard im Sonnenmodus | `screens/LiveNormalSonne.dc.html` |
| iPad · Pace Race live | `screens/LivePaceRace.dc.html` |
| iPad · Race Control im Sonnenmodus | `screens/RaceControlSonne.dc.html` |
| iPad · Regelkarte zum Aushängen | `screens/Regelkarte.dc.html` |
| iPad · Schwimmen live nach Bahnen | `screens/LiveBahnen.dc.html` |
| iPad · Serienwertung einrichten | `screens/SerieAnlegen.dc.html` |
| iPad · Serienwertung über das Jahr | `screens/Serienwertung.dc.html` |
| iPad · Team-Staffel live | `screens/Staffel.dc.html` |
| iPad · Teams zusammenstellen (Staffel) | `screens/TeamsEinrichten.dc.html` |
| iPad · Verbindung & Offline-Status | `screens/VerbindungStatus.dc.html` |
| iPad · Zeitmessung einstellen (zum Durchklicken) | `screens/AssistentZeitmessung.dc.html` |
| iPhone · Als Helfer beitreten | `screens/HelferBeitreten.dc.html` |
| iPhone · Ergebnis teilen | `screens/Ergebnis.dc.html` |
| iPhone · Helfer ohne Netz | `screens/HelferOffline.dc.html` |
| iPhone · Helfer scannt | `screens/HelferScan.dc.html` |
| iPhone · Live-Link für Zuschauer | `screens/LiveLink.dc.html` |
| iPhone · Meine Events | `screens/iPhoneEvents.dc.html` |
| iPhone · Neues Event – Spiel | `screens/iPhoneNeuesEvent.dc.html` |
| iPhone · Neues Event – Teilnehmer | `screens/iPhoneTeilnehmer.dc.html` |
| iPhone · Race Control ohne iPad | `screens/iPhoneRaceControl.dc.html` |
| iPhone · Stand & Urkunden | `screens/iPhoneStand.dc.html` |
| iPhone · Startnummer eingeben | `screens/iPhoneNummer.dc.html` |
