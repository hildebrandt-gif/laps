# LAPS by THISDAY – Projekt-Steckbrief

Stand: 30.11.2026 · Revision 2.4 · Neuaufbau, Geräte, Design-Check, LAPS-Stil, Einstellungen getrennt, Datengrundlage, Formatnamen

Grundlage: bisheriger Projektsteckbrief vom 24.11.2026, ergänzt um die neue Positionierung. Technische Entscheidungen und V1-Umfang bleiben bestehen.

## Kurzfassung

LAPS by THISDAY ist eine offline nutzbare Anwendung für **Zeitmessung und Wettkampfmanagement (Race Timing & Management)**. Sie ermöglicht kleinen Sportveranstaltern, eigene Wettkämpfe zu planen, durchzuführen und auszuwerten, ohne teure Spezialhardware oder einen externen Zeitmessdienstleister zu benötigen. Klassische Rennen und besondere Wettkampfformate wie Pace Up, Last One Standing, Schätzlauf und Spendenlauf sind gleichwertige Bestandteile der Produktidee.

**Vision:** Die Durchführung eigener Sportwettkämpfe für jeden zugänglich machen.

**Mission:** Menschen, Vereine, Schulen und Gemeinschaften befähigen, eigenständig Sportwettkämpfe zu veranstalten, mit intuitiver Organisation, unkomplizierter Zeitmessung und inspirierenden Wettkampfformaten.

**Markenversprechen:** Auch kleine Veranstaltungen können sich wie ein echter Wettkampftag anfühlen. LAPS ist kein Ersatz für zertifizierte professionelle Zeitmesssysteme.

**Claim (Arbeitsvorschlag):** Race day for everyone.

**Vier Produktsäulen:** Race Management (Planung und Durchführung), Race Timing (Zeitmessung und Rundenzählung), Race Formats (klassische und innovative Formate), Race Experience (Ergebnisse und Wettkampferlebnis). Siehe separate Marken- und Wachstumsstrategie. Die Neupositionierung verändert den beschlossenen Umfang von Version 1 nicht.

- **Für wen:** Lauftreffs, Vereine, Schulen (Spendenlauf), Firmen, private Feste – Leute ohne Technik-Wissen.
- **Kern:** läuft offline, Antippen, Startnummer eintippen oder QR-Scan, Urkunden und Startnummern zum Drucken.
- **Ursprung:** Die App lief beim PACE & PIZZA RUN 2026 (7.11.2026) mit 16 Läufern.
- **Geschäft:** Freemium als Web-App, später zusätzlich App Store. Langfristig unter dem Dach von THISDAY, technisch getrennt.
- **Inhaber:** Michi, kein Informatiker – jede Einrichtung wird Schritt für Schritt erklärt.

## Stand und Links

Es gibt eine funktionierende App (Version 2.1), einen klickbaren Prototyp der nächsten Version, eine Webseite und das Konzept. Alle Links sind privat, bis sie über „Teilen“ freigegeben werden.

| Was | Stand | Link |
| --- | --- | --- |
| App Version 2.1 | Offline-Web-App fürs iPad (Vanilla JS, Speicherung im Browser, läuft ohne Netz). Modi: Pace & Pizza (neu: Pace Up), Normales Rennen (neu: Klassisches Rennen), Last One Standing, Pace Race. Urkunden als PDF (Pizzeria-Design), QR-Karten (8 pro A4), QR-Etiketten 30 × 20 mm, Bluetooth-Scanner, Töne, Sonnenmodus, Backup, CSV. Veröffentlicht über Netlify Drop. | [Test-Version](https://claude.ai/artifact/8frwYUQU9Sut5vtS93XnHA) |
| Prototyp | 65 Screens iPad und iPhone, klickbar; „Mini-Rennen“ echt interaktiv. Screens für Version 1 sind mit „V1“ markiert, der Kernablauf mit „V1 ★“. | [Design iPad & iPhone](https://claude.ai/artifact/Qiu7TyPdjP1HqiqpW9ePTV) |
| Webseite | Startseite (Desktop + Smartphone) und optionale Anmeldung, Look wie die App, Name noch „Pace & Pizza“. | [Webseite](https://claude.ai/artifact/85QoBkVdkAoXCx6bd8k12p) |
| Konzept | Alle Funktionen mit Stufe, Freemium, Fahrplan, Aufwand, Web-App vs. App Store. | [Konzept für die Bezahl-Version](https://claude.ai/artifact/4T1vpbSkP6MT6nkmFnt8q2) |

**Design-Grundwerte:** dunkel #0B0B0C, Flächen #141416 / #1C1C20 / #26262B, Linien #222226, Text #F4F2ED, gedämpft #8D8C93, Akzent #FF5A2C, Erfolg #7ED3A2, Gold #F1C54E, Gefahr #FF4D5E. Schrift Barlow Condensed (Titel, Zahlen) und Inter (Text). iPad 1180 × 820, iPhone 390 × 844; die App passt sich zusätzlich an Desktop an. Sonnenmodus hell mit starkem Kontrast.

## Entscheidungen bisher

Diese Punkte sind festgelegt und gelten, bis Michi sie ändert.

| Thema | Entscheidung |
| --- | --- |
| Grundprinzip | Maximale Einfachheit bei optionaler Flexibilität. Der einfachste Fall funktioniert ohne Einstellungen; erweiterte Funktionen erscheinen nur, wenn sie relevant sind oder eingeschaltet wurden. Jede neue Funktion muss drei Fragen bestehen: Braucht der Veranstalter sie wirklich? Kann sie für andere vollständig ausgeblendet bleiben? Rechtfertigt ihr Mehrwert die zusätzliche Komplexität? LAPS darf im Hintergrund komplex sein, aber sich nie komplex anfühlen. |
| Name und Positionierung | Arbeitstitel „LAPS by THISDAY“, Produktkategorie „Race Timing & Management“ (Zeitmessung und Wettkampfmanagement). Das Signature-Format heißt „Pace Up“ (früher „Pace & Pizza“); der PACE & PIZZA RUN bleibt der Name des Ursprungs-Events. Das bisherige „Normale Rennen“ heißt „Klassisches Rennen“. Claim-Vorschlag: „Race day for everyone.“ Markenprüfung und endgültiger Claim offen. |
| Marke und Technik | Unter dem Dach von THISDAY, aber technisch getrennt: eigenes GitHub-Projekt, eigene Datenbank, eigene Konten. |
| Plattform | Zuerst Web-App (offline nutzbar), später dieselbe App per Capacitor zusätzlich im App Store. |
| Konten | Optional. Kostenlos und offline ohne Konto. Konto nur für Kauf, Sicherung und Online-Funktionen. Anmeldung per 6-stelligem E-Mail-Code, kein Passwort. Teilnehmer, vor allem Kinder, haben nie ein Konto. |
| Zahlung | Paddle (tritt als Verkäufer auf, übernimmt Mehrwertsteuer und Rechnungen). Lemon Squeezy schließt im März 2027. |
| Preise | Bisherige Annahme: Kostenlos 0 € · Event 9 € einmalig · Verein 39 € pro Jahr. V1 weiterhin mit einem Bezahl-Paket; endgültige Preise und Aufteilung offen. Konzept und Prototyp enthalten abweichende Annahmen. Neue langfristige Preishypothese (19 €/Event, 79 €/Club/Jahr, 149 €/Organisation/Jahr) nur nach Tests diskutieren; keine Freigabe zur Umsetzung. |
| Technischer Aufbau | Neuaufbau mit zukunftsfähiger Struktur statt Ausbau von App 2.1. Die Mess- und Wertungslogik aus 2.1 wird übernommen: erst Tests, die das Verhalten von 2.1 festhalten, dann neues Grundgerüst, dann Logik übertragen, bis dieselben Tests bestehen. App 2.1 bleibt als Referenz und Ausweich-App für Testrennen. Technikwahl schlägt Claude Code im Plan vor, Michi gibt frei. |
| Geräte | Responsive: Die App passt sich an iPad, Smartphone und Desktop an. iPad ist das Hauptgerät der Rennleitung; fehlende Ansichten werden aus dem Design-System und den vorhandenen iPhone-Screens abgeleitet. |
| Design-System | Alle Farben, Schriften, Abstände zentral; Farben nach Bedeutung benannt; Sonnenmodus und Vereinsfarbe als Themen. Keine festen Farbwerte im Code. Eigener LAPS-Stil: tiefes Schwarz, Orange als Akzent, je Format eine Kennfarbe, Barlow Condensed für Titel und Zahlen, Inter für Text, Startnummer als Motiv (siehe design/AENDERUNGEN.md). |
| Einstellungen | Zwei Ebenen: App-Einstellungen nur über das Zahnrad in „Meine Events“ (Standards für neue Events, Scanner, Sonnenmodus, Konto, Abo). Event-Einstellungen in der Event-Leiste betreffen nur dieses Event (Format, Eventdaten, Logo & Farbe, Teilnehmer, Zieleingabe, Optionen inkl. Sonnenmodus, als Vorlage speichern, zurücksetzen, löschen; kein Duplizieren, dafür Vorlage plus „Aus Event übernehmen“). Vorlagen enthalten Format, Strecke und Optionen ohne Teilnehmer und erscheinen im Assistenten unter „Aus Vorlage starten“ (Version 1). |
| Logo und Farbe pro Event | In den Event-Einstellungen: Logo hochladen und eine von 6 Eventfarben wählen (Standard: LAPS-Orange, kein Logo). Gilt für Startnummern, Urkunden, Einladung und Siegerehrung; Race Control bleibt in LAPS-Farben. Ein Vereinsprofil für alle Events kommt später. Version 1. |
| Einladung teilen | Nach dem Anlegen und in den Event-Einstellungen: ein Bild mit Eventname, Datum, Ort, Format und Regel in einem Satz, offline erzeugt, über das Teilen-Menü (WhatsApp & Co.). Ohne QR-Code. Version 1. |
| Strecke | Rundenlänge wird abgefragt. Keine GPX-Strecke. |
| Datengrundlage | Entschieden am 30.11.2026, Details in `docs/05_Entscheidungen_technische_Grundlage.md`: Event und Lauf getrennt (V1: ein Lauf pro Event, unsichtbar); Personen getrennt von ihrer Teilnahme, wettkampfrelevante Angaben pro Teilnahme gespeichert; Startnummern pro Event, QR-Codes mit LAPS-Kennung; Teilnehmerfelder Vorname (Pflicht), Nachname, Startnummer, Geschlecht, Kind, eine Wertungsgruppe; keine Kontaktdaten in V1; Status pro Lauf (bereit, im Rennen, pausiert, im Ziel, ausgeschieden, DNF, DNS, DSQ); gleicher Platz bei Gleichstand (1, 1, 3), Wertung in ganzen Sekunden; alle Texte zentral für spätere Übersetzung. Offene Abgleiche mit App 2.1 stehen am Ende der Datei. |
| Zeitplan | Kostenlose Beta im Januar 2027, erste Bezahlversion im Februar 2027. |
| Startnummer eintippen | Ziffernblock in Race Control und am iPhone. Die Zeit zählt beim Tipp auf den grünen Bestätigungsknopf: Nummer schon eintippen, wenn der Läufer kommt, an der Linie bestätigen. Kostenlos. |
| Nachfrage bei zu schnellen Runden | „Wirklich im Ziel?“ wenn schneller als 2:30 min/km (aus der Rundenlänge berechnet: 2,19 km → 5:28). Nur einmal pro Runde, danach werden frühe Einläufe direkt erfasst. In allen Modi standardmäßig an, abschaltbar. Es zählt der Moment der Erfassung (Antippen der Person, Scan oder grüner Knopf bei der Nummerneingabe), nicht das spätere „Ja“ auf die Nachfrage. Unmöglich frühe QR-Scans werden immer gesperrt. |
| Pace Up | Option „vorläufiger Platz“ während der Runde (grau, „Strafen folgen“). Endgültig erst nach Rundenende, weil die Strafe von der langsamsten Zeit abhängt. |
| Schätzlauf | Eigene Prognose pro Person (Standard) oder gleiche Zielzeit für alle. Uhr während des Laufs verdeckt. |
| Teilnehmerliste | Reihenfolge per Griff verschiebbar, Startnummern passen sich an. Sind Startnummern schon gedruckt, fragt die App vorher. Hinzufügen einzeln, per Namensliste, Excel-/CSV-Datei, Stammliste oder „Aus Event übernehmen“ (Teilnehmer eines früheren Events 1 : 1 mit Startnummern, Wertungsgruppen und „Kind“; Excel/CSV, Stammliste und Übernahme ab Version 1, nicht in der Beta). |
| Assistent | Reihenfolge: Format → Strecke & Regeln → Teilnehmer → Testlauf. In „Strecke & Regeln“ nur Fragen und Optionen des gewählten Formats, mit Vorschlagswerten und Live-Zusammenfassung. Countdown, Töne, Nachfrage und Check-in sind Standards in den App-Einstellungen und im Screen über den Knopf „Optionen“ pro Event änderbar. „Wettkampfformat“ statt „Spiel“. |
| Wertungsgruppen | Pro Event an- und ausschaltbar. Vorerst höchstens eine Gruppe pro Person (frei definierbar, z. B. Jugend, Altersklasse, Schulklasse), jede mit eigener Wertung; Auswahl im Leaderboard, „Gesamt“ zeigt immer alle. Der Knopf „Kind“ (Kids-Wertung) bleibt zusätzlich. Geschlecht ist ein eigenes, optionales Feld (unabhängig von Kind und Gruppe); eine Geschlechterwertung erscheint nur, wenn Angaben vorhanden sind. Version 1, nicht in der Beta. |
| Check-in | Option „Check-in vor dem Start“: jeder einmal antippen, Nummer oder QR. Wer fehlt, gilt als nicht angetreten und blockiert keine Runde. Version 1, nicht in der Beta; dort Knopf „nicht angetreten“. |
| Freischaltung | Beta ohne Bezahlschranke und ohne „PRO“-Hinweise. Eine zentrale Freischalt-Liste legt später fest, was kostenpflichtig ist; Entscheidung über Preise und Umfang nach der Beta. |
| Urkunden und Startnummern | Designs als austauschbare Vorlagen, beim Drucken wählbar. Die aktuellen Designs sind nicht final. |
| Startnummern | A5 quer (2 pro A4), A6 für Kinder, A4. QR-Code 5 × 5 cm, hohe Fehlerkorrektur, mattes Papier. |
| Weitere Geräte | Helfer-Handys statt mehrerer Bluetooth-Scanner (später, Verein). |
| Bewusst nicht | Handicap-Lauf, Verfolgungsrennen, reine Zufallsspiele, Pflicht-Konten, Online-Anmeldung mit Bezahlung, Profi-Chip-Zeitmessung. |
| In der Hinterhand | Zeitmessung für jede Sportart (Schwimmen, Ski, MTB) – erst nach den Tests entscheiden. |
| Testcodes | Zusätzlich zum Kauf: „Code einlösen“ in den Einstellungen schaltet das Vereins-Paket für eine feste Zeit frei (z. B. 60 Tage). Ohne Konto nur für dieses Gerät, mit Konto auf allen Geräten. Pro Gruppe ein eigener Code mit Ablaufdatum und Geräte-Limit, jederzeit sperrbar, Nutzung sichtbar. Für Testgruppen, Partner, Aktionen und THISDAY-Bundles. Teil von Version 1. |

## Umfang Version 1

Version 1 übernimmt die bewährte Rennlogik aus App 2.1 in eine neu aufgebaute App und bringt Konto und Zahlung dazu; alles Weitere kommt erst, wenn die Tests zeigen, dass es gebraucht wird.

| Bereich | In Version 1 | Später |
| --- | --- | --- |
| Wettkampfformate | Pace Up, Last One Standing, Schätzlauf, Spendenlauf, Klassisches Rennen (Strecke, feste Rundenzahl oder feste Zeit) | Pace Race, Ausscheidungsrennen, Team-Staffel, Etappen/Triathlon |
| Zeiterfassung | Antippen, Startnummer eintippen, QR-Scan (Kamera und Bluetooth), Korrekturmodus, Nachmeldung, Nachfrage bei zu schnellen Runden | Helfer-Handys, Einzelstart, Durchgänge, Schwimmbahnen |
| Ablauf | Erster Start mit Mini-Rennen, Assistent in 4 Schritten, Rennen bereit mit Check-in, Countdown, Pause zwischen Runden, Siegerehrung | – |
| Wertung | Gesamtwertung, Sonderwertungen der Formate, Wertungsgruppen | – |
| Druck | Urkunden, Startnummern A5, QR-Karten und Etiketten, mit Logo und Farbe des Events | Regelkarte, weitere Designs, Vereinsprofil (Logo und Farben für alle Events) |
| Konto und Zahlung | Anmeldung per E-Mail-Code, ein Bezahl-Paket, Konto mit Sicherung, Testcodes für Testgruppen | Event-Pass und Abo-Varianten nach Testergebnis |
| Online | Sicherung | Live-Link für Zuschauer, Serienwertung |
| Darstellung | Dunkel und Sonnenmodus; Logo und Farbe pro Event (Startnummern, Urkunden, Einladung, Siegerehrung) | Vereinsprofil |

Im Prototyp sind 38 Screens als „V1“ markiert, 20 davon als Kernablauf „V1 ★“. Elemente für später auf V1-Screens (Live-Link, Helfer, Offline-Punkt, weitere Spiele) werden in der V1-Fassung ausgeblendet.

**Aufwand:** etwa 2–4 Wochen programmieren, 6–8 Wochen bis zum Verkaufsstart, weil Rechtstexte, Zahlungsanbieter und Tests bei echten Läufen parallel laufen.

## Technik und Einrichtung

LAPS nutzt die Konten, die es für THISDAY schon gibt, aber jeweils mit einem eigenen, getrennten Projekt darin.

| Dienst | Wofür | Einrichtung | Kosten (Stand 11/2026) |
| --- | --- | --- | --- |
| GitHub | Code und Versionen | Neues privates Repository „laps“ im bestehenden Konto | 0 € |
| Supabase | Konten, Datenbank, Sicherung | Neues Projekt in der THISDAY-Organisation | ca. 10 $ / Monat zusätzlich |
| Vercel | Web-App und Webseite veröffentlichen | Neues Projekt im bestehenden Pro-Team | 0 € zusätzlich |
| Paddle | Zahlung und Rechnungen | Eigenes Verkäuferkonto, Prüfung dauert einige Tage | ca. 5 % + 0,50 $ pro Verkauf |
| Domain | z. B. laps… | Nach Markenprüfung registrieren | ca. 10–30 € / Jahr |
| E-Mail-Versand | Anmelde-Codes | In Supabase einstellen | anfangs meist 0 € |
| Claude Code | Bauen, testen, veröffentlichen | Dasselbe Claude-Konto, eigener Ordner für LAPS | im Tarif |

**Nicht nötig:** Docker, Visual Studio Code.

**Später:** Apple-Entwicklerkonto (ca. 99 € / Jahr) für den App Store, einmalig Kanzlei für die Rechtstexte.

## Arbeitsweise

Im Claude-Projekt wird geplant, in Claude Code gebaut; für alles, was gebaut wird, gelten die Dateien im GitHub-Projekt.

| Wo | Wofür |
| --- | --- |
| Claude-Projekt „LAPS by THISDAY“ | Planung, Konzeption, Design und Vorbereitung der technischen Umsetzung. Steckbrief, Konzept und Markenstrategie als gemeinsame Grundlage. |
| ChatGPT-Projekt „LAPS“ | Unabhängiger strategischer Berater und Sparringspartner für Produkt, Geschäftsmodell, UX/UI, Positionierung, Preise, Marketing, Wachstum und kritische Reviews. Keine parallele Code-Implementierung. |
| Claude Code + GitHub-Projekt | Bauen, testen, veröffentlichen. Liest bei jeder Sitzung die CLAUDE.md. |
| Konzept-Dokument | Lebendes Dokument mit allen Funktionen und Stufen. |

**Übergabe-Paket für Claude Code** (wird nach dem Design-Check erstellt):

- Code der App 2.1 als Referenz für die Mess- und Wertungslogik
- CLAUDE.md mit Regeln und Entscheidungen (aus diesem Steckbrief)
- die Design-Dateien des Prototyps (HTML mit genauen Farben, Größen, Texten) und die Liste der V1-Screens
- das Konzept als Textdatei
- PLAN.md mit Arbeitspaketen in Reihenfolge, jedes mit „fertig, wenn …“

**Bauen in Paketen mit Prüfpunkten:** 0. App 2.1 als Referenz ins Repository und auf Vercel, Tests auf ihre Rennlogik → 1. Neues Grundgerüst mit Design-System (responsive), Rennlogik übertragen → 2. Spiele und Druck → 3. Konto und Zahlung → 4. Webseite. Nach jedem Paket testet Michi auf dem iPad.

**Regeln für die Zusammenarbeit:**

- Michi ist kein Informatiker: Bei jeder Einrichtung genau sagen, was wo anzuklicken oder einzutragen ist.
- Nach jedem größeren Schritt Steckbrief und Konzept aktualisieren und neu ins Claude-Projekt laden.
- Neue Ideen erst in die Liste „später“, nicht sofort in Version 1.
- Strategische Vorschläge von ChatGPT sind keine technischen Arbeitsaufträge. Michi entscheidet; bestätigte Änderungen werden in beide Projekte und bei Bedarf in die GitHub-Planungsdateien übernommen.
- Bei Widersprüchen gilt für den geplanten Produktumfang der aktuelle Steckbrief; für die Code-Umsetzung gelten die Dateien im GitHub-Projekt. Widersprüche vor der Umsetzung klären, nicht eigenmächtig auflösen.

## Offene Punkte und nächste Schritte

Als Nächstes steht der Design-Check der V1-Screens an; alles mit Wartezeit läuft parallel.

- [x] Design-Check der 20 Screens „V1 ★“ (26.11.2026), eingearbeitet; Änderungsliste in `design/AENDERUNGEN.md`
- [ ] Design-Check der übrigen V1-Screens (Schätzlauf, Spendenlauf, Konto, Druck)
- [ ] Prototyp von 2–3 Leuten aus dem Lauftreff auf dem iPad testen lassen, vor allem das Mini-Rennen
- [ ] Preise mit Testgruppen prüfen und Konzept, Upgrade-Screen, Einstellungen und Webseite angleichen
- [ ] Prototyp-Texte auf Wettkampfformate, Zeitmessung und Wettkampfmanagement umstellen; bestehendes Design beibehalten
- [ ] Abweichungen zwischen PDF, Konzept und Steckbrief klären (Teilnehmerlimits, Zahlungsweg, Pace-&-Pizza-Strafregel, Umfang des Bezahl-Pakets)
- [ ] Belastbarkeit der Zeitmessung unter realistischen Zielankünften, Scanfehlern, Offline-Betrieb und App-Neustart testen
- [ ] Markenprüfung „LAPS“ (DPMA, EUIPO), Domain und App-Store-Name prüfen
- [ ] Kanzlei für Impressum, Datenschutz, AGB, Widerrufsbelehrung und Kinderdaten anfragen
- [ ] Verkäuferkonto bei Paddle anlegen und Gebühren auf der Paddle-Seite prüfen
- [ ] GitHub-Repository, Supabase-Projekt und Vercel-Projekt anlegen (mit Anleitung)
- [ ] Testgruppen anfragen: Running Wörishofen, eine Schule, ein Verein; insgesamt 3 bis 5 unabhängige Gruppen anstreben, Selbstbedienung und Zahlungsbereitschaft dokumentieren
- [ ] Übergabe-Paket für Claude Code erstellen, sobald die Kommentare eingearbeitet sind
- [ ] Webseite und Prototyp auf „LAPS by THISDAY“ umstellen, sobald der Name geprüft ist

## Anweisung für das Claude-Projekt

Diesen Text in die Anweisungen des Claude-Projekts „LAPS by THISDAY“ kopieren:

> In diesem Projekt geht es um LAPS by THISDAY, eine offline nutzbare Web-App für Zeitmessung und Wettkampfmanagement mit klassischen und innovativen Wettkampfformaten. Die Vision ist, die Durchführung eigener Sportwettkämpfe für jeden zugänglich zu machen. Kleine Veranstalter sollen ihre Wettkämpfe eigenständig planen, messen und auswerten können, ohne teure Spezialhardware oder externe Zeitmessdienstleister. Grundlage sind der aktuelle Projektsteckbrief, das Produktkonzept und die Markenstrategie im Projektwissen. Bestätigte Entscheidungen gelten, bis ich sie ändere. Der Steckbrief bestimmt den V1-Umfang; für den Code gelten die Dateien im eigenen GitHub-Projekt, getrennt von THISDAY. Ich bin kein Informatiker: Erkläre technische Schritte ohne Vorwissen und sag mir genau, was ich wo anklicken oder eintragen muss. Neue Ideen kommen zuerst auf die Liste „später“, nicht in Version 1, außer ich sage es ausdrücklich. Claude und Claude Code übernehmen Planung und Umsetzung; ChatGPT dient mir als strategischer Berater und unabhängiger Sparringspartner. Vorschläge sind keine Freigabe zur Umsetzung. Wenn sich etwas Wichtiges ändert, erinnere mich daran, Steckbrief, Konzept und gegebenenfalls Markenstrategie zu aktualisieren. Antworte auf Deutsch.

**Hochladen:** Die aktualisierten Markdown-Dateien in beiden Projekten hinterlegen. Den vorhandenen Designprototyp als PDF unverändert behalten. Alte Fassungen aus dem aktiven Projektwissen entfernen oder eindeutig als Archiv kennzeichnen.
