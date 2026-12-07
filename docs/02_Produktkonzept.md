# AnyRace · Produktkonzept und Geschäftsmodell

Stand: 07.12.2026 · Revision 2.10 (Format „Klassisches Rennen“ heißt jetzt „Classic Race“) · Revision 2.9 (Name AnyRace statt LAPS by THISDAY, QR-Kennung `AR016`; inhaltlich unverändert) · Revision 2.8 (Check-in kommt nicht in Version 1) · Revision 2.7 (Freie Zeitmessung kommt in Version 1) · Revision 2.6 (Pace Race kommt als drittes Format in die Beta und damit in Version 1) · Revision 2.5 (Proberennen statt Mini-Rennen, Eventideen, Namensfeld mit optional getrennten Namen, Nachmeldung; Details in `05_LAPS_Entscheidungen_technische_Grundlage.md` und `design/AENDERUNGEN.md`) · Revision 2.4 (Formatnamen Pace Up und Klassisches Rennen; Abgleich mit App 2.1 entschieden) · Revision 2.3 (technische Grundlage: Event und Lauf, Person und Teilnahme, Teilnehmerdaten mit optionalem Geschlecht, Status, Gleichstand, Spendenlauf-Sponsoren, zentrale Texte; Details in `05_LAPS_Entscheidungen_technische_Grundlage.md`) · Revision 2.2 (Design-Check: Assistent-Reihenfolge, Check-in, Wertungsgruppen; Event-Einstellungen, Vorlagen, Logo und Farbe pro Event, Einladung teilen)

Basis: Konzept für die Bezahl-Version vom 20.11.2026. Die neue Positionierung ergänzt die bisherige Funktionsplanung. Die Funktions- und Paketzuordnungen in den folgenden Tabellen sind langfristige Planungsannahmen, keine zusätzlichen V1-Aufträge. Für Version 1 gilt der aktuelle Projektsteckbrief; die technische Umsetzung erfolgt in Claude Code anhand der GitHub-Dateien.

## Kurzfassung

AnyRace ist eine Anwendung für **Zeitmessung und Wettkampfmanagement (Race Timing & Management)** mit klassischen und innovativen Wettkampfformaten. Sie macht es kleinen Veranstaltern möglich, eigene Sportwettkämpfe ohne teure Spezialhardware oder externe Zeitmessdienstleister zu planen, durchzuführen und auszuwerten. Zeitmessung ist ein zentraler Kundennutzen; die besonderen Wettkampfformate sind zugleich ein zentraler Differenzierungsfaktor. AnyRace ersetzt keine zertifizierte Profi-Zeitmessung.

**Vision:** Die Durchführung eigener Sportwettkämpfe für jeden zugänglich machen.

**Produktlogik:** Race Management, Race Timing, Race Formats und Race Experience. Das Produkt soll sowohl bestehende Veranstaltungen vereinfachen als auch zur Durchführung neuer Wettkämpfe inspirieren. Details zur Positionierung und zum Wachstum stehen in der separaten Markenstrategie.

- **Offline bleibt der Kern:** ein geeignetes Smartphone oder Tablet genügt für die lokale Erfassung und Auswertung; die Zeitmessung funktioniert offline. Optionale Online-Funktionen benötigen Internet. Ein Konto ist optional und nur für Kauf, Sicherung und Online-Funktionen nötig; Teilnehmer haben nie ein Konto.
- **Freemium:** kostenlos ausprobieren, bezahlen für alle Modi, eigenes Branding, Live-Link und Vereinsfunktionen.
- **Bezahl-Gründe:** eigenständige Zeitmessung und Organisation, weniger manueller Aufwand sowie besondere Wettkampfformate; Spendenlauf und Abrechnung sind eine besonders interessante, noch zu validierende Zahlungshypothese.
- **Erst testen, dann bauen:** 3 bis 5 Gruppen nutzen das heutige Paket, bevor Bezahlfunktionen entstehen.
- **Zeitplan:** kostenlose Beta im Januar 2027, erste Bezahlversion im Februar 2027.

## Zielgruppen und Bezahl-Gründe

Am ehesten zahlen Gruppen, die Sportwettkämpfe veranstalten und dabei keine Technik-Profis sind. Die erste Markthypothese: Lauftreffs fördern Reichweite und wiederkehrende Nutzung, Schulen und Vereine bieten konkrete zahlungsrelevante Anwendungsfälle. Welche Zielgruppen tatsächlich am besten konvertieren, wird getestet.

| Zielgruppe | Typischer Anlass | Warum sie zahlen würden |
| --- | --- | --- |
| Schulen | Spendenlauf, Sporttag, Klassenwettkampf | Rundenzählung und Spenden-Abrechnung pro Kind, Urkunden für alle |
| Vereine | Vereinslauf, Jugendtraining, Sommerfest | Serienwertung, Altersklassen, eigenes Logo |
| Lauftreffs | Monatliche Spaß-Rennen | Abwechslung durch Spielmodi, Saisonwertung |
| Firmen | Teamevent, Gesundheitstag | Team-Staffel, Live-Link für Kolleginnen und Kollegen |
| Privat | Kindergeburtstag, Familienfest | Event-Pass für einen Tag, Urkunden zum Mitnehmen |

## Was die App heute schon kann (Version 2.1)

Die Grundlage für ein Bezahlprodukt steht schon und hat ein echtes Rennen mit 16 Läufern überstanden.

- **Vier Wettkampfformate:** Pace & Pizza (heute Pace Up), Normales Rennen (heute Classic Race), Last One Standing (Auto-Start im Takt), Pace Race (schrumpfendes Limit)
- **Zieleingabe:** Antippen, Ziel-Leiste im Leaderboard, Bluetooth-QR-Scanner, Korrektur, Aufgeben, Schutz vor Doppelerfassung
- **Wertung live:** Leaderboard, Präzisionswertung, Kids-Wertung
- **Töne:** Countdown, Schiffshorn, Kasse, Trompete, Glocke, Tarantella
- **Drucken:** Urkunden als PDF (Pizzeria-Design), QR-Karten und QR-Etiketten 30 × 20 mm
- **Sicherheit:** Speicherung nach jeder Eingabe, Backup, CSV-Export, Sonnenmodus, läuft komplett offline

## Verbesserungen an der Basis

Ziel: Eine fremde Person richtet ein Event in 3 Minuten ein und führt es ohne Hilfe durch.

| Verbesserung | Was sich ändert | Stufe |
| --- | --- | --- |
| Einrichtungs-Assistent | Format, Strecke & Regeln, Teilnehmer, Testlauf in Schritten; kurze Regel-Erklärung und Regelkarte zum Aushängen | Kostenlos |
| Proberennen | Zum Ausprobieren ohne Vorbereitung: Format wählen, sofort starten, sechs Beispiel-Läufer antippen, Leaderboard und Einstellungen ansehen. Nutzt die echten Rennansichten, ist eindeutig als Probe gekennzeichnet, beliebig wiederholbar und verbraucht kein Eventkontingent. Ersetzt das Mini-Rennen | Kostenlos |
| Eventideen | Sechs fertige Vorlagen von AnyRace, je eine vorkonfigurierte Kombination aus Format, Strecke, Regeln und Optionen (Progressive 5, The Last Runner, Perfect Timing, Run for Good, The 100, Club Challenge), frei anpassbar. Wer noch keine eigenen Vorlagen hat, sieht in „Meine Events“ die Eventideen | V1 |
| Namen der Teilnehmer | Standardmäßig ein Pflichtfeld „Name“. Über den Schalter „Vorname und Nachname getrennt“ in den Event-Einstellungen zwei Pflichtfelder für neue Einträge; vorhandene Teilnehmer bleiben gültig | V1 (Schalter) |
| Check-in vor dem Start | Jeder Teilnehmer wird vor dem Start einmal eingecheckt (antippen, Nummer oder QR). Am 05.12.2026 aus Version 1 gestrichen: Es bleibt beim Abwählen der Fehlenden über „nicht angetreten“ | später |
| Eigenes Branding | Eventname, Logo und Eventfarbe pro Event (Event-Einstellungen) auf Startnummern, Urkunden, Einladung und Siegerehrung statt fest „PACE & PIZZA“; Race Control bleibt in AnyRace-Farben. Vereinsprofil für alle Events später | Pro |
| Event-Archiv | Mehrere Events speichern, später öffnen; „Als Vorlage speichern“ (Format, Strecke, Optionen ohne Teilnehmer) und im Assistenten „Aus Vorlage starten“. Kein „Event duplizieren“ | Pro |
| Datensicherheit | Backup-Erinnerung nach dem Rennen, ausführlicher Rückgängig-Verlauf | Kostenlos |
| Wertungsgruppen zusätzlich zu „Kind“ und Geschlecht | Pro Event an- und ausschaltbar, vom Veranstalter frei benannt; höchstens eine Gruppe pro Person (Altersklasse, Schulklasse), jede mit eigener Wertung; Auswahl im Leaderboard per Dropdown, Gesamtwertung immer mit allen regulär gewerteten. Geschlecht ist eine optionale, unabhängige Angabe; Kids-, Geschlechter- und Gruppenwertung erscheinen nur, wenn es Angaben dafür gibt. Mehrere Gruppen pro Person später, falls gewünscht | V1 |
| Teilnehmer-Import | Aus Excel, CSV oder Forms; feste Liste für wiederkehrende Gruppen; „Aus Event übernehmen“ (Teilnehmer eines früheren Events 1 : 1 mit Startnummern, Wertungsgruppen und „Kind“) | Pro |
| QR-Scan mit der iPad-Kamera | Kein Bluetooth-Scanner nötig | Pro |
| Startnummer eintippen | Großer Ziffernblock in Race Control: Nummer tippen, die App zeigt „16 · Michi“ zur Kontrolle, Vertipper mit Rückgängig korrigieren; die Zeit zählt beim Tipp auf den grünen Bestätigungsknopf, damit man die Nummer schon eintippen kann, wenn der Läufer kommt, und an der Linie bestätigt. Auch am iPhone. Für alle, die Namen nicht kennen, ohne Scanner und QR-Karten | Kostenlos |
| Vorläufiger Platz bei Pace Up | Option: Schon während der Runde wird nach jedem Scan ein vorläufiger Platz angezeigt, grau und mit Hinweis „Strafen folgen“. Endgültig wird er erst, wenn die Runde abgeschlossen ist, weil die Strafe von der langsamsten Zeit der Runde abhängt | Kostenlos |
| Schutz vor Fehlerfassungen | Doppelscanschutz (5 Sekunden pro Teilnehmer, immer an), Scansperre bei zu frühen Runden (nur bei Formaten mit mehreren Runden) und Sicherheitsnachfrage „Wirklich im Ziel?“ bei manueller Erfassung; für beide gelten seit dem 02.12.2026 dieselben Grenzwerte (je nach Rundenlänge unter 1:30, 1:45 oder 2:00 min/km). Grenzwerte automatisch, Scansperre und Nachfrage einzeln abschaltbar. Details in den Entscheidungen zur technischen Grundlage | Kostenlos |
| Englisch | Zweite Sprache für einen größeren Markt. Alle Texte liegen ab Version 1 zentral an einer Stelle; die Übersetzung selbst kommt später | Kostenlos |
| Rechtliches | Impressum, Datenschutzhinweis, Hinweis zu Kinderdaten – von Fachleuten prüfen lassen | – |

## Neue Funktionen

Der Spendenlauf ist eine besonders interessante Zahlungshypothese; die weiteren Funktionen machen AnyRace perspektivisch für Vereine und Lauftreffs zum festen Werkzeug. Die folgende Tabelle beschreibt die Produktvision, nicht den vollständigen Umfang von Version 1.

| Funktion | So funktioniert es | Stufe |
| --- | --- | --- |
| Spendenlauf | Kinder laufen Runden; pro Kind mehrere Sponsoren, je Sponsor Betrag pro Runde oder Festbetrag und optional ein Höchstbetrag (Sponsorname optional, keine Adressen oder Kontaktdaten). Die App zählt mit und erstellt eine Abrechnung pro Kind und eine Dankes-Urkunde | Verein/Schule |
| In der Hinterhand: Zeitmessung für jede Sportart | „Classic Race“ wird zu „Zeitmessung“ mit drei Fragen: Start (gemeinsam, einzeln mit Startabstand, in Wellen) · Wertung (schnellste Zeit für X Runden/Bahnen, meiste Runden/Bahnen in fester Zeit, nur eine Zeit Start–Ziel) · Zähleinheit (Runden, Bahnen, Durchgänge). Strecke optional, ohne Strecke keine Pace. Mehrere Durchgänge mit Summe oder Bestzeit (Ski, MTB-Abfahrt). Schwimmen mit einer Kachel pro Bahn zum Antippen bei jeder Wende. Zeiten auf Zehntel – für Vereinsrennen, kein Ersatz für Lichtschranken. Einzelstart mit Start und Ziel an verschiedenen Orten nutzt ein Helfer-Handy am Start. Positionierung: Zeitmessung und Wettkampfmanagement bilden gemeinsam den Kern, besondere Wettkampfformate bleiben das Aushängeschild. Eine kostenlose allgemeine Zeitmessung könnte später als Türöffner für Vereine aller Sportarten dienen (Preismodell offen) | noch nicht eingeplant – erst nach den Tests entscheiden |
| Freie Zeitmessung (Arbeitstitel) | Eine Mehrfachstoppuhr mit Rundenzähler für Training und alles ohne Wettkampf (entschieden am 03.12.2026, Name offen; nicht „Training“). Eine gemeinsame laufende Uhr; Zeiten werden wie überall durch Antippen, Nummer oder Scan der Person erfasst. Die Zähleinheit heißt wahlweise Runden, Bahnen oder Durchgänge. Optional eine Streckenlänge, dann mit Distanz und Tempo. Übersicht pro Person: einzelne Zeiten, Anzahl, Bestzeit und Durchschnitt. Kein Ziel, keine verpflichtende Rangliste, keine Siegerehrung; beendet wird von Hand, Ergebnis als CSV. Baut auf dem Classic Race mit freien Runden auf und verwendet die vorhandenen Bausteine wieder. Nicht in Version 1: Verläufe und Bestzeiten über mehrere Termine, Einzelstarts, Intervallsteuerung, Trainingsplanung. Offen: Name, und ob es „Neuer Durchgang“ (Uhr neu starten, ohne neu anzulegen) braucht. Strategischer Wert: regelmäßige Nutzung im Trainingsalltag von Vereinen, Trainern und Lauftreffs, nicht nur bei gelegentlichen Wettkämpfen | V1 |
| Team-Staffel | Teams laufen abwechselnd Runden innerhalb einer Gesamtzeit, jede Runde muss in Zeit X geschafft sein; Wertung pro Team | Pro |
| Schätzlauf (Prognoselauf) | Alle geben vorher ihre Zielzeit ab und laufen ohne Uhr; während des Laufs ist die Zeit auf dem iPad verdeckt. Bei der Auflösung gewinnt, wer am nächsten an der eigenen Prognose liegt – auch Langsame und Kinder haben echte Chancen. Zwei Varianten: eigene Prognose pro Person (Standard, wird im Teilnehmer-Schritt eingetragen) oder gleiche Zielzeit für alle („Punktlandung“, z. B. für Schulklassen); gewertet wird immer der Abstand zur Zielzeit | Pro |
| Ausscheidungsrennen („Letzter fliegt raus“) | Wer am Ende einer Runde als Letzter ankommt, scheidet aus; kein Zeitlimit, nur die Reihenfolge. Optional eine Schonrunde zum Einlaufen. Sehr spannend für Zuschauer, eher für fitte Gruppen | Pro |
| Zusatz-Optionen für bestehende Modi | Sprinterkönig: Sonderpreis und Urkunde für die schnellste Einzelrunde, in jedem Modus. Strafrunde mit Station: z. B. Wurfstation, daneben = eine Strafrunde (für Kinder). Feste Zeit statt fester Rundenzahl: „meiste Runden in 30 Minuten“ – beim Classic Race und bei der Team-Staffel | Kostenlos (Sprinterkönig), sonst Pro |
| Zeitlimit mit Auto-Start für alle Rundenmodi | Optional auch bei Pace Up und Classic Race: Start alle X Minuten, festes oder schrumpfendes Limit, wer zu langsam ist, scheidet automatisch aus | Pro |
| Serien- und Saisonwertung | Punkte über mehrere Termine, z. B. für einen monatlichen Lauftreff. Grundlage ist die Trennung von Person und Teilnahme ab Version 1 | Verein/Schule |
| Zuschauer-Ansicht und Ansagen | Großes Leaderboard für Fernseher oder Beamer (AirPlay); Sprachansagen wie „Noch 1 Minute bis zum Start“ | Pro |
| Live-Leaderboard per Link | Alle sehen den Stand live auf dem Smartphone (Details im nächsten Abschnitt) | Pro |
| Helfer-Handys als Scanner | Bei größeren Events scannen Helfer mit der eigenen Handykamera oder tippen Startnummern ein; Zugang per QR-Code am iPad, kein Kauf von Scannern nötig. Braucht Internet und den Server vom Live-Link, daher zusammen mit „Etappen mit mehreren Geräten“ in Phase 4 | Verein/Schule |
| Einladung teilen | Nach dem Anlegen und in den Event-Einstellungen: Bild mit Eventname, Datum, Ort, Format und Regel in einem Satz, offline erzeugt, über das Teilen-Menü; ohne QR-Code | V1 |
| Zwischenstand teilen | Ergebnisbild nach jeder Runde und pro Person für WhatsApp oder Instagram, offline erzeugt | Kostenlos |
| Mehr Druck | Mehrere Urkunden-Designs, Startnummern mit QR-Code, Aufkleber, Armbänder | Pro |
| Startnummern zum Anstecken | Wie bei echten Läufen: Eventname und Datum, große Startnummer, Vorname und QR-Code, mit Markierungen für die Sicherheitsnadeln. Format A5 quer (2 pro A4), A6 für Kinder oder A4. QR-Code standardmäßig 5 × 5 cm (wählbar 4–6 cm) mit hoher Fehlerkorrektur, damit er auch geknittert und im Vorbeilaufen lesbar bleibt. Der QR-Code enthält nur eine kurze Kennung und die Nummer (z. B. `AR016`; ältere Codes mit `LAPS016` und die Codes aus 2.1 werden weiter gelesen), damit Startnummern wiederverwendbar bleiben. Papier-Tipp: matt, ab 160 g/m², bei Regen wetterfest oder matt laminiert | Kostenlos (schlicht), Pro (Pizzeria-Design, Logo, Sponsor) |
| Verbindung zu THISDAY | Aus dem Ergebnis entsteht mit einem Tipp eine Memory Page oder ein Clip-Gutschein | alle Stufen |
| Strecke als GPX-Datei (später) | GPX-Import liest Rundenlänge und Höhenmeter aus; Streckenlinie auf Urkunde (offline) und Live-Link; bei Etappen jede Teilstrecke einzeln. FIT optional. Für den Start reicht die eingetippte Rundenlänge. Aufwand ca. 2–3 Arbeitsblöcke, mit Karte im Live-Link mehr | Pro |

Der Handicap-Lauf ist bewusst gestrichen.

Im Assistenten werden die Modi in zwei Gruppen gezeigt – „Für alle“ (Pace Up, Classic Race, Schätzlauf, Spendenlauf) und „Wettkampf“ (Last One Standing, Pace Race, Ausscheidungsrennen, Team-Staffel, Etappen) –, damit die Auswahl trotz weiterer Wettkampfformate übersichtlich bleibt. Verfolgungsrennen mit versetztem Start und reine Zufallsspiele kommen bewusst nicht in die App.

## Etappen-Modus (Triathlon)

Ein allgemeiner Etappen-Modus deckt Triathlon, Duathlon, Swim & Run und Schul-Mehrkämpfe ab – zuerst mit einem Gerät, später mit mehreren.

- **Etappen frei einstellbar:** z. B. Schwimmen → Wechsel 1 → Rad → Wechsel 2 → Lauf, jede Etappe mit eigener Rundenzahl
- **Wellenstart:** Startgruppen nacheinander, z. B. nach Altersklassen
- **Wertung:** Gesamtzeit, Platz pro Disziplin, Altersklassen; Staffel-Variante mit drei Personen
- **Urkunde:** mit Zwischenzeiten pro Disziplin und Wechselzeiten
- **Passt zu THISDAY:** Triathlon ist dort eine Startkategorie, die Memory Page zum ersten Triathlon liegt nahe

| Variante | So wird erfasst | Phase | Aufwand (Schätzung) |
| --- | --- | --- | --- |
| Ein Gerät | iPad im Wechselbereich scannt Schwimmausstieg, Rad-Rückkehr und Ziel; Schwimmzeiten aus dem Hallenbad werden nachgetragen | 3 | 4–6 Arbeitsblöcke |
| Mehrere Geräte | Je ein Gerät am Becken, im Wechselbereich und im Ziel; die Zeiten laufen über den Server des Live-Links zusammen | 4 | 3–5 Arbeitsblöcke zusätzlich |

Testen mit einem Triathlonverein oder einer Schule.

## Live-Leaderboard per Link

Der Live-Link kommt als optionaler Zusatz in die Pro-Stufe; die Zeitmessung bleibt offline und hängt nie vom Netz ab.

**So funktioniert es**

1. Das iPad misst wie heute offline und schickt zusätzlich alle paar Sekunden nur den fertigen Zwischenstand an einen kleinen Server.
2. Zuschauer öffnen einen geheimen Link oder scannen einen QR-Code am Start und sehen das Leaderboard live, nur zum Anschauen.
3. Fällt das Netz aus, läuft das Rennen normal weiter; der Link holt automatisch auf, sobald wieder Verbindung besteht.

**Voraussetzungen**

- Internet am iPad während des Rennens, z. B. über den Hotspot eines Handys
- Ein eigener Server-Dienst für AnyRace, z. B. ein eigenes Supabase-Projekt – technisch und bei den Konten getrennt von THISDAY, eigenes GitHub-Projekt
- Datenschutzerklärung und Vertrag zur Auftragsverarbeitung (AVV) mit dem Server-Anbieter

**Datenschutz eingebaut**

- Pro Event ein zufälliger, nicht auffindbarer Link
- Namen wahlweise abgekürzt („Anna H.“) oder nur Startnummer, für Kinder als Vorgabe
- Der Link löscht sich nach einer einstellbaren Frist, z. B. 7 Tage nach dem Event
- Vor dem Verkauf rechtlich prüfen lassen

**Gratis-Alternative:** Zwischenstand als Bild nach jeder Runde in die WhatsApp-Gruppe teilen – offline, ohne Server. Ein Live-Link nur im eigenen WLAN ohne Internet ist mit einer Web-App nicht möglich, dafür bräuchte es eine App aus dem App Store.

## Freemium-Modell und Preisstufen

Die folgende Tabelle enthält die ursprüngliche langfristige Paketstruktur als Planungsgrundlage. Die Preise sind Annahmen, die in der Testphase geprüft werden. Der aktuelle Steckbrief sieht für V1 zunächst nur ein Bezahl-Paket vor; 9 € pro Event und 39 € pro Jahr sind bisherige Preisannahmen, keine endgültige Freigabe für mehrere Tarife. Die unten genannten Funktionszuordnungen sind daher nicht als V1-Paywall-Spezifikation zu verwenden.

| Stufe | Inhalt | Preis (Annahme) |
| --- | --- | --- |
| Kostenlos | Classic Race bis ca. 12 Teilnehmer, Antippen, Urkunde mit kleinem App-Hinweis, Zwischenstand teilen, CSV | 0 € |
| Event-Pass | Alle Modi für ein Event, unbegrenzte Teilnehmer, QR, Urkunden ohne Hinweis | 5–9 € pro Event |
| Pro | Alles dauerhaft, eigenes Logo, Archiv, Altersklassen, Live-Link, Kamera-Scan | 29–49 € pro Jahr |
| Verein/Schule | Pro plus Spendenlauf-Abrechnung, Serienwertung, mehrere Geräte | 79–149 € pro Jahr |
| Physisch | QR-Armbänder, Startnummern, gravierte Plaketten (eigener Laser) | pro Stück |

**Freischaltung mit optionalem Konto:** Wer kauft, meldet sich per 6-stelligem E-Mail-Code an, ohne Passwort. Bezahlt wird über Paddle, das als Verkäufer auftritt und Mehrwertsteuer und Rechnungen übernimmt (Lemon Squeezy nimmt seit November 2026 keine neuen Kunden mehr an und schließt im März 2027). Der Kauf hängt am Konto und gilt auf allen Geräten; einmal freigeschaltet, läuft die App auch offline. Datenbank und Konten liegen in einem eigenen Supabase-Projekt, getrennt von THISDAY. Ohne Konto bleibt die kostenlose Version voll nutzbar. Zusätzlich gibt es Testcodes (Version 1): „Code einlösen“ schaltet das Vereins-Paket für eine feste Zeit frei, ohne Konto für ein Gerät, mit Konto für alle – pro Gruppe ein Code mit Ablaufdatum und Geräte-Limit, sperrbar, für Testgruppen, Partner und Aktionen. Eine App-Store-Version ist später möglich; dann gelten Apples Regeln und Gebühren.

### Neue langfristige Preishypothese (nicht beschlossen)

| Tarifidee | Preisannahme | Nutzen |
| --- | ---: | --- |
| Free | 0 € | Basiszeitmessung, ausgewählte Formate, begrenzte Teilnehmerzahl |
| Event | 19 € pro Event | Einzelne Veranstaltungen mit erweitertem Umfang |
| Club | 79 € pro Jahr | Regelmäßige Veranstaltungen, später Archiv, Branding und Serienwertung |
| Organization | 149 € pro Jahr | Schulen und Organisationen, später erweiterte Verwaltung und Mehrgerätebetrieb |

Diese Alternative wird erst anhand realer Kaufentscheidungen, Verlängerungsbereitschaft und Supportaufwand bewertet. Teilnehmergrenzen und genaue Paketleistungen bleiben offen. Keine zusätzlichen Funktionen für V1 ableiten. Die Markenstrategie enthält rein rechnerische Wachstumsszenarien.

## Web-App oder App Store

In der Testphase bleibt es die Web-App; später kommt dieselbe App per Capacitor zusätzlich in den App Store, ohne Neubau.

|  | Web-App (heute) | App Store |
| --- | --- | --- |
| Kosten | Hosting bei Netlify, quasi gratis | Apple-Entwicklerkonto ca. 99 € pro Jahr, Google Play einmalig ca. 25 $ |
| Verkauf | Über Paddle mit Konto, kein Anteil für Apple | In-App-Kauf, Apple behält in der Regel 15–30 % |
| Updates | Hochladen, fertig | Jedes Update durch Apples Prüfung, meist 1–3 Tage |
| Geräte | iPad, iPhone, Android, Laptop | Je Plattform eigener Einreichungsprozess |
| Gefunden werden | Nur über Link und eigene Werbung | Suche im App Store |
| Vertrauen | Für Schulen und Vereine eher ungewohnt | Wirkt wie eine „ganz normale App“ |
| Technik | Kein Live-Leaderboard ohne Internet, Timer pausieren bei ausgeschaltetem Bildschirm | Live-Leaderboard im WLAN ohne Internet, zuverlässiger im Hintergrund, Kamera-Scan einfacher |

- **Verkauf in beiden Welten:** Web-Version über Paddle mit Konto, App-Store-Version mit In-App-Kauf.
- **Voraussetzung:** ein Mac mit Xcode und das Apple-Entwicklerkonto.
- **Prüfung durch Apple:** reine Webseiten-Hüllen werden abgelehnt; Offline-Betrieb, Töne, Scanner und Druck sind genug eigene App-Funktionen.
- Gebühren und Regeln von Apple vor dem Einreichen aktuell prüfen.

## Bewusst nicht machen

Diese Punkte bringen viel Haftung, Support und Wettbewerb mit Spezialisten, aber wenig zusätzlichen Umsatz.

- Pflicht-Konten oder Cloud-Zwang
- Online-Anmeldung mit Bezahlung für Events (eine reine Zu-/Absage per Einladungslink ohne Bezahlung steht auf der Liste „später“)
- Profi-Chip-Zeitmessung für offizielle Wettkämpfe
- Handicap-Lauf

## Verbindlicher V1-Umfang laut aktuellem Projektsteckbrief

| Bereich | V1 | Später |
| --- | --- | --- |
| Wettkampfformate | Pace Up, Pace Race, Last One Standing, Schätzlauf, Spendenlauf, Classic Race (Strecke, feste Rundenzahl oder feste Zeit), Freie Zeitmessung (Arbeitstitel, ohne Wertung). In der Beta: Classic Race, Pace Up und Pace Race | Ausscheidungsrennen, Team-Staffel, Etappen/Triathlon |
| Events und Läufe | Ein Lauf pro Event; Datenstruktur Event/Lauf und Person/Teilnahme im Hintergrund | „+ Lauf“, mehrere Läufe pro Event, Serienwertung |
| Zeiterfassung | Antippen, Startnummer eintippen, QR-Scan (Kamera und Bluetooth), Korrekturmodus, Nachmeldung, Nachfrage bei zu schnellen Runden | Helfer-Handys, Einzelstart, Durchgänge, Schwimmbahnen |
| Ablauf | Proberennen, Assistent in 4 Schritten, Rennen bereit, Countdown, Pause zwischen Runden, Siegerehrung | Weitere Verbesserungen nur nach Bedarf |
| Druck | Urkunden, Startnummern A5, QR-Karten und Etiketten, mit Logo und Farbe des Events | Regelkarte, weitere Designs, Vereinsprofil (Logo und Farben für alle Events) |
| Konto und Zahlung | E-Mail-Code, ein Bezahl-Paket, Konto mit Sicherung, Testcodes | Weitere Tarifvarianten nach Tests |
| Online | Sicherung | Live-Link für Zuschauer, Serienwertung, Online-Anmeldung per Einladungslink |
| Darstellung | Dunkel und Sonnenmodus; Logo und Farbe pro Event; alle Texte zentral | Vereinsprofil, Englisch |

Die bestehende App 2.1 enthält bereits Pace Race. Seit dem 02.12.2026 gehört das Format zur Beta und damit zu Version 1 (Runden starten von Hand); Last One Standing folgt mit Version 1. Die allgemeine sportartübergreifende Zeitmessung bleibt eine Option für später.

Die Regeln zu Teilnehmerdaten, Status, Gleichstand und Zeitgenauigkeit stehen im Steckbrief und ausführlich in `05_LAPS_Entscheidungen_technische_Grundlage.md`.

## Fahrplan und offene Fragen

Die folgenden Phasen und Aufwandsannahmen stammen aus der ursprünglichen Planung. Sie sind als historische Schätzung zu verstehen, nicht als verbindlicher neuer Zeitplan; der aktuelle Steckbrief und die GitHub-Planungsdateien bestimmen die Umsetzung. Jeder Ausbau soll von der Validierung abhängen. Aktuelles Ziel: kostenlose Beta im Januar 2027, erste Bezahlversion im Februar 2027.

(Der ursprüngliche eingebettete Fahrplan ist im Markdown-Export nicht enthalten; die Phasenübersicht unten ist erhalten.)

Phase 1 kostet kaum Aufwand und zeigt, ob sich die weiteren Phasen lohnen.

| Phase | Bauzeit (Schätzung, Arbeitsblöcke à 1–2 h) |
| --- | --- |
| 1 · Testen | 1–2 |
| 2 · Verkaufsfertig | 7–10 |
| 3 · Bezahl-Grund (inkl. Etappen mit einem Gerät) | 9–13 |
| 4 · Ausbau (inkl. Etappen mit mehreren Geräten) | 12–17 |
| App Store | 4–6 |

Zusammen etwa 33–48 Arbeitsblöcke. Im Kalender: Phase 2 und 3 rund 2–4 Monate, alles mit Live-Link und App Store eher 6–9 Monate. Das Tempo bestimmen Tests bei echten Läufen, Rechtstexte und Apples Prüfung, weniger die Bauzeit.

**Offene Fragen**

- Welche Gruppen testen zuerst: Running Wörishofen, eine Schule, ein Verein?
- Event-Pass oder Jahresabo – was wählen die Testgruppen lieber?
- Marke: Die App läuft langfristig unter dem Dach von THISDAY, aber mit eigenem Namen. Name seit dem 06.12.2026: „AnyRace“ (ohne Zusatz „by THISDAY“, Domain `anyrace.app`, App unter `go.anyrace.app`); das Signature-Format heißt „Pace Up“ (früher „Pace & Pizza“), der PACE & PIZZA RUN bleibt Name des Ursprungs-Events. Offen: Markenprüfung „AnyRace“ (DPMA, EUIPO) und App-Store-Name.
- Wer prüft Datenschutz, Impressum und Nutzungsbedingungen? Dazu: Löschen und Anonymisieren von Personen, Geschlecht als Angabe, Sponsorennamen beim Spendenlauf.
- Abweichungen zwischen Prototyp, Konzept und Steckbrief klären: Teilnehmerlimits (12 bzw. 20 in unterschiedlichen Screens/Dokumenten), Tarife, Paddle statt App-Store-Zahlung in V1, Netlify als bisheriges Hosting und Vercel als geplantes Ziel.
- Pace Up: Es gilt die Strafregel aus App 2.1 (langsamste Zeit der Runde − eigene Zeit, wenn man nicht schneller war als in der eigenen Vorrunde); die pauschalen 30 Sekunden aus dem Design-PDF und einem alten Prototyp-Screen sind überholt. Kinder werden getrennt gerechnet: Kinder bekommen eigene Strafzeiten: Ihre Strafe misst sich an der langsamsten Kinderzeit der Runde, die der Erwachsenen an der langsamsten Erwachsenenzeit; Kinder beeinflussen die Strafen der anderen nicht (bewusste Abweichung von 2.1, entschieden am 30.11.2026).
- Genauigkeit, Erfassungsdurchsatz und unterstützte Teilnehmerzahl bei dichten Zieleinläufen unter realen Bedingungen bestimmen. Anzeige von Zehntelsekunden nicht mit Messgenauigkeit gleichsetzen; Standard für Anzeige und Wertung sind ganze Sekunden.
- Testgruppen sollen einfache Rennen ohne persönliche Betreuung einrichten und durchführen. Beobachten: Einrichtungszeit, Fehler, Datenverlust, Hilfebedarf, tatsächliche Kaufentscheidungen und Wiederholungsabsicht.
- Technische und rechtliche Aussagen zu Plattformen, Anbietern, Gebühren und Zahlungen stammen aus dem bisherigen Konzept und wurden in dieser strategischen Revision nicht neu verifiziert.
