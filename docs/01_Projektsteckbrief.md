# AnyRace – Projekt-Steckbrief

Stand: 11.12.2026 · Revision 2.25 · Beta von Michi am 11.12. getestet; Rückmeldungen als Teilpaket 2.17 entschieden (u. a. Gleichstand 1, 1, 2 als Voreinstellung für neue Events, „nicht angetreten“ automatisch beim Beenden, Auswahl der Wertung „Gesamt · Kids“), Regeln für den Schätzlauf entschieden (Teilpaket 3.3) · Revision 2.24: Teilpakete 2.15 (heller Modus in Papierweiß, neue Signaltöne) und 2.16 (Urkunden je Format, Auswahl „Platzierung“, Drucken auf dem iPhone, lange Startnummern) gebaut und in `main` · Revision 2.23: Markenfarbe bleibt Orange (Volt geprüft, nicht umgesetzt), heller Modus wird Papierweiß mit kräftigem Orange (Teilpaket 2.15), Gestaltungsregeln für neue Ansichten, Signaltöne in Überarbeitung · Revision 2.20: Erster Start überarbeitet (zeigt nur die verfügbaren Formate, Proberennen als Hauptaktion), App-Icon schwarz, Datum auf der Startnummer in der Fußzeile; als Teilpaket 2.14 gebaut, von Michi freigegeben und seit dem 08.12.2026 live · Revision 2.19: Beta technisch fertig, Webseite unter anyrace.app · Revision 2.18: Format „Klassisches Rennen“ heißt jetzt „Classic Race“ · Revision 2.17: öffentliche Kommunikation der Beta („Deine Leute. Euer Rennen.“), Impressum und Datenschutz freigegeben · Revision 2.16: alter Name aus dem Text entfernt, QR-Kennung `AR016`, Entwurf der Webseite · Revision 2.15: App unter go.anyrace.app, Umbenennung umgesetzt, Logo-Regeln · Revision 2.14: Name AnyRace, Domain anyrace.app · Revision 2.13: Check-in kommt nicht in Version 1 · Revision 2.12: Freie Zeitmessung (Arbeitstitel) kommt in Version 1 · Revision 2.11: Pace Race kommt als drittes Format in die Beta und damit in Version 1 · Revision 2.10: Startnummern in der Beta A5 und A4 mit festem QR-Code, Last One Standing nicht in der Beta, gleiche Grenzwerte für Scans und Antippen, Countdown ab 3 · Revision 2.9: Gleichstand wählbar (1, 1, 3 oder 1, 1, 2), ein Schalter „Hinweis bei zu schnellen Zeiten“, Rückmeldungen aus Prüfpunkt B · Revision 2.8: Proberennen statt Mini-Rennen, sechs Eventideen in Version 1, zweiter Design-Check der Beta-Screens · Revision 2.7: Namensfeld (ein Feld „Name“, optional getrennt), Nachmeldung · Revision 2.6: Entscheidungen nach Paket 0 (Strafen, Sicherheitsmechanismen, Zeitauflösung) · Formatnamen Pace Up und Klassisches Rennen, Abgleich mit App 2.1 entschieden · Technische Grundlage (Event und Lauf, Personen, Startnummern, Teilnehmerdaten, Status, Gleichstand, Texte), Zeitplan

Grundlage: bisheriger Projektsteckbrief vom 24.11.2026, ergänzt um die neue Positionierung und die Entscheidungen zur technischen Grundlage vom 30.11.2026 (Details in `05_LAPS_Entscheidungen_technische_Grundlage.md`). Technische Entscheidungen und V1-Umfang bleiben bestehen.

## Kurzfassung

AnyRace (früher Arbeitstitel „LAPS by THISDAY“) ist eine offline nutzbare Anwendung für **Zeitmessung und Wettkampfmanagement (Race Timing & Management)**. Sie ermöglicht kleinen Sportveranstaltern, eigene Wettkämpfe zu planen, durchzuführen und auszuwerten, ohne teure Spezialhardware oder einen externen Zeitmessdienstleister zu benötigen. Klassische Rennen und besondere Wettkampfformate wie Pace Up, Last One Standing, Schätzlauf und Spendenlauf sind gleichwertige Bestandteile der Produktidee.

**Vision:** Die Durchführung eigener Sportwettkämpfe für jeden zugänglich machen.

**Mission:** Menschen, Vereine, Schulen und Gemeinschaften befähigen, eigenständig Sportwettkämpfe zu veranstalten, mit intuitiver Organisation, unkomplizierter Zeitmessung und inspirierenden Wettkampfformaten.

**Markenversprechen:** Auch kleine Veranstaltungen können sich wie ein echter Wettkampftag anfühlen. AnyRace ist kein Ersatz für zertifizierte professionelle Zeitmesssysteme.

**Claim (Arbeitsvorschlag):** Race day for everyone.

**Vier Produktsäulen:** Race Management (Planung und Durchführung), Race Timing (Zeitmessung und Rundenzählung), Race Formats (klassische und innovative Formate), Race Experience (Ergebnisse und Wettkampferlebnis). Siehe separate Marken- und Wachstumsstrategie. Die Neupositionierung verändert den beschlossenen Umfang von Version 1 nicht.

- **Für wen:** Lauftreffs, Vereine, Schulen (Spendenlauf), Firmen, private Feste – Leute ohne Technik-Wissen.
- **Kern:** läuft offline, Antippen, Startnummer eintippen oder QR-Scan, Urkunden und Startnummern zum Drucken.
- **Ursprung:** Die App lief beim PACE & PIZZA RUN 2026 (7.11.2026) mit 16 Läufern.
- **Geschäft:** Freemium als Web-App, später zusätzlich App Store. Langfristig unter dem Dach von THISDAY, technisch getrennt.
- **Zeitplan:** kostenlose Beta im Januar 2027, erste Bezahlversion im Februar 2027.
- **Inhaber:** Michi, kein Informatiker – jede Einrichtung wird Schritt für Schritt erklärt.

## Stand und Links

Es gibt eine funktionierende App (Version 2.1), einen klickbaren Prototyp der nächsten Version, eine Webseite und das Konzept. Alle Links sind privat, bis sie über „Teilen“ freigegeben werden.

| Was | Stand | Link |
| --- | --- | --- |
| App Version 2.1 | Offline-Web-App fürs iPad (Vanilla JS, Speicherung im Browser, läuft ohne Netz). Modi: Pace & Pizza (heute Pace Up), Normales Rennen (heute Classic Race), Last One Standing, Pace Race. Urkunden als PDF (Pizzeria-Design), QR-Karten (8 pro A4), QR-Etiketten 30 × 20 mm, Bluetooth-Scanner, Töne, Sonnenmodus, Backup, CSV. Veröffentlicht über Netlify Drop. | [Test-Version](https://claude.ai/artifact/8frwYUQU9Sut5vtS93XnHA) |
| Prototyp | 65 Screens iPad und iPhone, klickbar; viele Screens zum Ausprobieren (z. B. Startnummer eingeben, Proberennen). Screens für Version 1 sind mit „V1“ markiert, der Kernablauf mit „V1 ★“. | [Design iPad & iPhone](https://claude.ai/artifact/Qiu7TyPdjP1HqiqpW9ePTV) |
| Webseite | Entwurf der Beta-Startseite für `anyrace.app` (Desktop und Smartphone) nach dem Webseitenkonzept vom 07.12.2026, von Michi für gut befunden: Einstieg „Deine Leute. Euer Rennen.“ mit drei Vorteilen, Formate, Ablauf in vier Schritten, Ursprung und Beta, häufige Fragen, Abschluss. Texte und Aufbau in `design/webseite/Webseitenkonzept_und_Texte.md`; die Anmeldeseite folgt mit Konto und Zahlung. | [Webseite](https://claude.ai/artifact/85QoBkVdkAoXCx6bd8k12p) |
| Konzept | Alle Funktionen mit Stufe, Freemium, Fahrplan, Aufwand, Web-App vs. App Store. | [Konzept für die Bezahl-Version](https://claude.ai/artifact/4T1vpbSkP6MT6nkmFnt8q2) |

**Design-Grundwerte:** dunkel #0B0B0C, Flächen #141416 / #1C1C20 / #26262B, Linien #222226, Text #F4F2ED, gedämpft #8D8C93, Akzent Orange #FF5A2C (Volt #D4F53C am 08./09.12.2026 geprüft, nicht umgesetzt), Erfolg #7ED3A2, Gold #F1C54E, Gefahr #FF4D5E. Schrift Barlow Condensed (Titel, Zahlen) und Inter (Text). iPad 1180 × 820, iPhone 390 × 844; die App passt sich zusätzlich an Desktop an. Sonnenmodus hell mit starkem Kontrast, seit 09.12.2026 in Papierweiß (#FAFAF8, Karten weiß) mit demselben Orange wie im dunklen Modus.

## Entscheidungen bisher

Diese Punkte sind festgelegt und gelten, bis Michi sie ändert.

| Thema | Entscheidung |
| --- | --- |
| Grundprinzip | Maximale Einfachheit bei optionaler Flexibilität. Der einfachste Fall funktioniert ohne Einstellungen; erweiterte Funktionen erscheinen nur, wenn sie relevant sind oder eingeschaltet wurden. Jede neue Funktion muss drei Fragen bestehen: Braucht der Veranstalter sie wirklich? Kann sie für andere vollständig ausgeblendet bleiben? Rechtfertigt ihr Mehrwert die zusätzliche Komplexität? AnyRace darf im Hintergrund komplex sein, aber sich nie komplex anfühlen. Konkret: ohne Wertungsgruppen, Kinder oder Geschlechtsangaben keine entsprechende Auswahl oder Wertung; nur formatspezifisch relevante Einstellungen und Status; keine Pflicht-Stammliste; keine Einstellung für Entscheidungen, die AnyRace sinnvoll selbst treffen kann. Ein Rennen unter Freunden braucht nur Namen und Rennregeln. Einfachheit als Standard, Flexibilität bei Bedarf. |
| Name und Positionierung | **Name: AnyRace** (entschieden am 06.12.2026, Domain `anyrace.app` gekauft; ersetzt den Arbeitstitel „LAPS by THISDAY“). Kein Zusatz „by THISDAY“. Im Fließtext „AnyRace“, im Logo klein „anyrace“. Die App ist seit Teilpaket 2.10 (06.12.) umbenannt; Repository, Vercel-Projekt und Ordner heißen intern weiter `laps`. Neue Startnummern tragen den QR-Code `AR016`, alte `LAPS…`-Codes werden weiter gelesen. Logo: Stoppuhr mit orangem Haken (Dateien in `design/logo/`); in der App mit orangem Haken, auf Startnummern, Urkunden und im Ergebnisbild immer einfarbig hell oder dunkel. Die Schriften der App bleiben. Produktkategorie „Race Timing & Management“ (Zeitmessung und Wettkampfmanagement). Das Signature-Format heißt „Pace Up“ (früher „Pace & Pizza“); der PACE & PIZZA RUN bleibt Name des Ursprungs-Events. Das „Normale Rennen“ heißt seit dem 07.12.2026 „Classic Race“ (davor „Klassisches Rennen“); so passen die drei Beta-Formate im Namen zusammen: Classic Race, Pace Up, Pace Race. Claim „Race day for everyone.“, in der App nur beim ersten Start, auf der Webseite im Fuß. Markenprüfung offen. **Öffentliche Kommunikation der Beta (07.12.2026):** Im Mittelpunkt steht die Gruppe, die selbst ein Rennen veranstaltet („Deine Leute. Euer Rennen.“, darüber „Laufwettkämpfe selbst organisieren“). Der Mehrwert liegt in der Verbindung aus einfacher Durchführung, besonderen Formaten und dem vollständigen Ablauf von der Startnummer bis zur Urkunde; eine technische Alleinstellung wird nicht behauptet. Beworben wird nur, was die Beta kann. Anrede: „du“ für die organisierende Person, „ihr“ für die Gruppe. |
| Marke und Technik | Unter dem Dach von THISDAY, aber technisch getrennt: eigenes GitHub-Projekt, eigene Datenbank, eigene Konten. |
| Plattform | Zuerst Web-App (offline nutzbar), später dieselbe App per Capacitor zusätzlich im App Store. |
| Konten | Optional. Kostenlos und offline ohne Konto. Konto nur für Kauf, Sicherung und Online-Funktionen. Anmeldung per 6-stelligem E-Mail-Code, kein Passwort. Teilnehmer, vor allem Kinder, haben nie ein Konto. |
| Zahlung | Paddle (tritt als Verkäufer auf, übernimmt Mehrwertsteuer und Rechnungen). Lemon Squeezy schließt im März 2027. |
| Preise | Bisherige Annahme: Kostenlos 0 € · Event 9 € einmalig · Verein 39 € pro Jahr. V1 weiterhin mit einem Bezahl-Paket; endgültige Preise und Aufteilung offen. Konzept und Prototyp enthalten abweichende Annahmen. Neue langfristige Preishypothese (19 €/Event, 79 €/Club/Jahr, 149 €/Organisation/Jahr) nur nach Tests diskutieren; keine Freigabe zur Umsetzung. |
| Zeitplan | Kostenlose Beta im Januar 2027, erste Bezahlversion im Februar 2027. Die technische Grundlage (Event und Lauf, Personen, zentrale Texte) darf diesen Plan nicht verzögern. |
| Technischer Aufbau | Neuaufbau mit zukunftsfähiger Struktur statt Ausbau von App 2.1. Die Mess- und Wertungslogik aus 2.1 wird übernommen: erst Tests, die das Verhalten von 2.1 festhalten, dann neues Grundgerüst, dann Logik übertragen, bis dieselben Tests bestehen. App 2.1 bleibt als Referenz und Ausweich-App für Testrennen. Technikwahl schlägt Claude Code im Plan vor, Michi gibt frei. |
| Events und Läufe | Die Datenstruktur trennt von Anfang an Event (Name, Datum, Ort, Teilnehmerliste, eindeutige Startnummern) und Lauf (Format, Strecke, Regeln, Teilnehmer, Status, Zeitmessung, Ergebnisse, Siegerehrung). Eine Person kann später an mehreren Läufen eines Events teilnehmen und behält ihre Startnummer. In Version 1 genau ein Lauf pro Event; der Nutzer merkt von der zusätzlichen Ebene nichts. „+ Lauf“, Verwaltung mehrerer Läufe und laufübergreifende Spendenabrechnung, Einladung und Vorlagen kommen später. |
| Personen und Teilnahme | Dauerhaft gespeicherte Personen sind technisch getrennt von ihrer Teilnahme. Wettkampfrelevante Angaben (Startnummer, Geschlecht, Kind, Wertungsgruppe; formatspezifisch z. B. die Prognose im Schätzlauf) werden pro Teilnahme gespeichert, damit alte Ergebnisse und Urkunden unverändert bleiben. Stammdaten dienen nur als Vorschlag. Eine Stammliste ist nicht verpflichtend; Teilnehmer lassen sich direkt im Event anlegen. Löschen und Anonymisieren wird berücksichtigt; die rechtlichen Anforderungen klärt die Kanzlei. |
| Teilnehmerdaten | Name (Pflicht, standardmäßig ein einziges Feld; über den Schalter „Vorname und Nachname getrennt“ in den Event-Einstellungen als Vorname und Nachname, dann beide Pflicht), Startnummer (automatisch, von Hand änderbar), Geschlecht, Kind, Wertungsgruppe (höchstens eine). Alles außer dem Namen ist optional; Geschlecht, Kind und Wertungsgruppe sind voneinander unabhängig. Optionale Angaben dürfen die schnelle Eingabe von Namen nicht bremsen. In Version 1 keine E-Mail-Adressen, Telefonnummern, Geburtsdaten, Adressen oder freien Notizen. Kontaktdaten erst mit einer späteren Online-Anmeldung (Liste „später“). |
| Proberennen | Ersetzt das Mini-Rennen (entschieden am 01.12.2026): Format wählen, sofort starten, sechs Beispiel-Läufer antippen, Leaderboard und Einstellungen ansehen. Es nutzt die echten Rennansichten, ist durch eine Leiste „Proberennen“ oben in jeder Rennansicht eindeutig gekennzeichnet, mit einem Tipp wiederholbar und verbraucht nie ein Eventkontingent. Beta. |
| Offline-Status | „Offline bereit“ erscheint erst, wenn wirklich alle nötigen Dateien auf dem Gerät gespeichert sind; vorher und bei Fehlern sagt die App das klar. Automatisiert getestet. |
| Eventideen | Sechs fertige AnyRace-Vorlagen (Progressive 5, The Last Runner, Perfect Timing, Run for Good, The 100, Club Challenge), jeweils Format, Strecke, Regeln und Optionen, frei anpassbar. Eigene Vorlagen erscheinen erst, wenn welche gespeichert sind; vorher zeigt „Meine Events“ die Eventideen und das Proberennen. Version 1; Bibliothek, saisonale Ideen und Teilen später. |
| Einstellungen | Zwei Ebenen: App-Einstellungen nur über das Zahnrad in „Meine Events“ (Standards für neue Events, Scanner, Sonnenmodus, Konto, Abo). Event-Einstellungen in der Event-Leiste betreffen nur dieses Event und sind wie in 2.1 eine einzige scrollbare Seite; die Event-Leiste hat nur drei Reiter (Leaderboard, Race Control, Einstellungen), Drucken liegt in den Einstellungen und als Abkürzung in Siegerehrung und Teilnehmerliste (Format, Eventdaten, Logo & Farbe, Teilnehmer, Zieleingabe, Optionen inkl. Sonnenmodus, als Vorlage speichern, zurücksetzen, löschen; kein Duplizieren, dafür Vorlage plus „Aus Event übernehmen“). Vorlagen enthalten Format, Strecke und Optionen ohne Teilnehmer und erscheinen im Assistenten unter „Aus Vorlage starten“ (Version 1). Technisch gehören Format, Strecke und Regeln zum Lauf; in Version 1 erscheinen sie trotzdem in den Event-Einstellungen, weil jedes Event genau einen Lauf hat. |
| Logo und Farbe pro Event | In den Event-Einstellungen: Logo hochladen und eine von 6 Eventfarben wählen (Standard: Farbe des Formats, kein Logo). Gilt für Startnummern, Urkunden, Einladung und Siegerehrung; Race Control bleibt in AnyRace-Farben. Ein Vereinsprofil für alle Events kommt später. Version 1. |
| Einladung teilen | Nach dem Anlegen und in den Event-Einstellungen: ein Bild mit Eventname, Datum, Ort, Format und Regel in einem Satz, offline erzeugt, über das Teilen-Menü (WhatsApp & Co.). Ohne QR-Code. Version 1. |
| Strecke | Rundenlänge wird abgefragt. Keine GPX-Strecke. |
| Startnummer eintippen | Ziffernblock in Race Control und am iPhone. Die Zeit zählt beim Tipp auf den grünen Bestätigungsknopf: Nummer schon eintippen, wenn der Läufer kommt, an der Linie bestätigen. Kostenlos. |
| Schutz vor Fehlerfassungen | Drei unabhängige Mechanismen, Grenzwerte immer automatisch berechnet (Details in `docs/05`): **Doppelscanschutz** (5 Sekunden pro Teilnehmer, immer an). **Scansperre** bei zu frühen Rundenerfassungen (seit 02.12.2026 dieselben Grenzwerte wie bei der Sicherheitsnachfrage, vorher 1:00 min/km; nur bei Formaten mit mehreren Runden, standardmäßig an, abschaltbar). **Sicherheitsnachfrage** „Wirklich im Ziel?“ nur bei manueller Erfassung (bis 400 m unter 1:30 min/km, bis 1.000 m unter 1:45, darüber unter 2:00; standardmäßig an, abschaltbar); beim einmaligen Zieleinlauf Scans ohne Nachfrage (ein Code wird nur gelesen, wenn er aktiv vor die Kamera gehalten wird). Scansperre und Nachfrage arbeiten gleich: Fehlerton und nicht blockierender Hinweis, Bestätigung gilt nur für die eine Erfassung, mehrere offene Erfassungen einzeln bestätigen oder verwerfen, Ausschalten direkt im Hinweis möglich, keine automatische Deaktivierung. Es zählt der Moment der Erfassung. Gesperrte Erfassungen bleiben mit Zeitstempel erhalten und lassen sich nachträglich bestätigen; die Erfassung anderer wird nie aufgehalten. Grundprinzip: lieber nachträglich korrigieren als einen gültigen Zieleinlauf verlieren. Geändert am 02.12.2026: In der Oberfläche sind Scansperre und Sicherheitsnachfrage ein gemeinsamer Schalter „Hinweis bei zu schnellen Zeiten“; für Scans gelten dieselben Grenzwerte wie für Antippen und Nummerneingabe (statt 1:00 min/km). |
| Pace Up | Option „vorläufiger Platz“ während der Runde (grau, „Strafen folgen“). Endgültig erst nach Rundenende, weil die Strafe von der langsamsten Zeit abhängt. Kinder bekommen eigene Strafzeiten: Ihre Strafe misst sich an der langsamsten Kinderzeit der Runde, die der Erwachsenen an der langsamsten Erwachsenenzeit; Kinder beeinflussen die Strafen der anderen nicht (bewusste Abweichung von 2.1, entschieden am 30.11.2026). Ausnahme Pace Up (wie in 2.1): Eine Person kann Runden aussetzen und wieder einsteigen; sie steht danach „außer Wertung“ (a. W.), ihre Zeiten bleiben sichtbar. Die Funktion liegt unauffällig im Menü der Person. Bei nur einer gewerteten Person in einer Gruppe gilt eine Ersatzstrafe von 30 Sekunden pro Kilometer Rundenlänge. Personen außer Wertung beeinflussen keine Strafen. Die Laufrichtung nach Startnummer (ungerade/gerade im Wechsel) bleibt als Option, standardmäßig aus. |
| Schätzlauf | Eigene Prognose pro Person (Standard) oder gleiche Zielzeit für alle. Uhr während des Laufs verdeckt. Die Prognose gehört zur Laufteilnahme. |
| Spendenlauf | Mehrere Sponsoren pro Teilnehmer, je Sponsor: Name (optional), Betrag pro Runde oder Festbetrag, optionaler Höchstbetrag. Keine Adressen oder Kontaktdaten der Sponsoren. Die Spendenabrechnung pro Kind bleibt Kern des Formats. |
| Teilnehmerliste | Reihenfolge per Griff verschiebbar. Automatisch vergebene Startnummern passen sich an, fest zugewiesene bleiben unverändert, bereits gedruckte werden nur nach ausdrücklicher Bestätigung geändert. Hinzufügen einzeln, per Namensliste, Excel-/CSV-Datei, Stammliste oder „Aus Event übernehmen“ (Teilnehmer eines früheren Events 1 : 1 mit Startnummern, Wertungsgruppen und „Kind“; Excel/CSV, Stammliste und Übernahme ab Version 1, nicht in der Beta). |
| Assistent | Reihenfolge: Format → Strecke & Regeln → Teilnehmer → Testlauf. In „Strecke & Regeln“ nur Fragen und Optionen des gewählten Formats, mit Vorschlagswerten und Live-Zusammenfassung. Countdown, Töne und Nachfrage sind Standards in den App-Einstellungen und im Screen über den Knopf „Optionen“ pro Event änderbar. „Wettkampfformat“ statt „Spiel“. |
| Wertungsgruppen | Pro Event an- und ausschaltbar, vom Veranstalter frei benannt. Höchstens eine Gruppe pro Person (z. B. Altersklasse, Schulklasse), jede mit eigener Wertung. Auswahl im Leaderboard per Dropdown, „Gesamt“ zeigt alle regulär gewerteten Teilnehmer. „Kind“ (Kids-Wertung) und Geschlecht kommen unabhängig davon dazu; jede Wertung erscheint nur, wenn es Angaben dafür gibt. Kinder sind reguläre Teilnehmer und erscheinen zusätzlich in der Kids-Wertung, wenn das Format eine Rangliste hat. Teamwertung (zusammengefasste Leistungen) später. Version 1, nicht in der Beta. Am 30.11.2026 geändert: Statt „kein eigenes Geschlechtsfeld“ gibt es jetzt ein optionales Geschlecht. Geschlecht im Teilnehmer-Schritt als Spalte, sobald „Wertungsgruppen“ eingeschaltet ist (weiblich, männlich, divers, keine Angabe); im Leaderboard erscheinen „Damen“, „Herren“ bzw. „Divers“ nur, wenn es Angaben gibt. |
| Teilnehmerstatus | Bereit, Im Rennen und Im Ziel automatisch; Ausgeschieden durch die Formatregeln (Platz gemäß Format); Aufgegeben (DNF), Nicht angetreten (DNS) und Disqualifiziert (DSQ) von Hand und ohne Platz – sie bleiben in der vollständigen Ergebnisübersicht und im Export sichtbar, aber nicht in der Siegerehrung. Der DSQ-Grund ist nur für die Rennleitung sichtbar. Status gelten pro Lauf und sind nachvollziehbar korrigierbar. „Pausiert“ (einzelner Teilnehmer, Zeit läuft weiter, kein Vorteil) nur in Formaten mit echtem Nutzen wie Spendenlauf oder fester Dauer, nicht bei Pace Up (dort gilt „außer Wertung“ wie in 2.1), Last One Standing und Distanzrennen; technisch vorgesehen, Bedienung erst im passenden Arbeitspaket. Die Pause eines einzelnen Teilnehmers wird nie mit der Rennpause der Rennleitung verwechselt. |
| Gleichstand und Zeitgenauigkeit | Gleicher Wert, gleicher Platz. Pro Event wählbar: „Plätze fortlaufend (1, 1, 2)“ oder „Nächster Platz wird übersprungen (1, 1, 3)“. Voreinstellung für neu angelegte Events seit Teilpaket 2.17 (11.12.2026): 1, 1, 2; bestehende Events behalten 1, 1, 3. Zeitstempel intern in Millisekunden, das ist nicht die Messgenauigkeit. Anzeige und Wertung standardmäßig auf ganze Sekunden, immer in derselben Genauigkeit. Zeitauflösung je Event: Beim Classic Race wählt AnyRace die Vorauswahl selbst nach der Streckenlänge – bis 1 km Gesamtstrecke Zehntelsekunden (z. B. Sprints), darüber ganze Sekunden; bei der Wertung „Feste Zeit“ immer Sekunden. In den Event-Einstellungen unter „Optionen“ umstellbar; die Auswahl gilt für Anzeige, Wertung, Urkunden und Export gleichermaßen, mit dem Hinweis, dass die tatsächliche Messgenauigkeit von der Erfassungsmethode abhängt. Keine Abfrage beim Anlegen. Alle anderen Formate werten in ganzen Sekunden. Keine Hundertstel. Version 1; die Beta wertet überall in ganzen Sekunden wie 2.1. Je Format: Classic Race gleiche Zeit; feste Dauer zuerst Runden, dann früherer Abschluss der letzten gültigen Runde; Schätzlauf gleiche Abweichung von der Prognose; Pace Up gleiche Wertungszeit inklusive Strafen; Last One Standing: Wer als Letzte oder Letzter übrig bleibt, gewinnt allein; unter allen anderen zählt nur die Rundenzahl, bei gleicher Rundenzahl derselbe Platz (auch wer aufgibt, wird nach seinen Runden gewertet). Geändert am 02.12.2026: Unter den Optionen des Events lässt sich wählen, ob nach einem Gleichstand der nächste Platz übersprungen wird (1, 1, 3, Standard) oder die Plätze fortlaufend vergeben werden (1, 1, 2, z. B. für Schulen). Die Auswahl gilt für alle Ansichten, Urkunden und den Export. |
| Texte und Sprache | Alle Texte zentral an einer Stelle, auch Fehlermeldungen, Urkunden, Startnummern, Einladung und Hinweise. Datums-, Zahlen- und Einheitenformat später sprachabhängig darstellbar. Eigennamen wie Pace Up bleiben. Die englische Übersetzung selbst kommt später. |
| Anwesenheit vor dem Start | Seit Teilpaket 2.17 (11.12.2026): Wer beim Beenden des Rennens keine einzige Erfassung hat, gilt automatisch als „nicht angetreten“; das Abwählen vor dem Start ist bei großen Feldern nicht mehr nötig. Kein Check-in in Version 1 (entschieden am 05.12.2026). Es bleibt beim Knopf „nicht angetreten“ auf der Person: Wer fehlt, wird vor dem Start abgewählt und blockiert keine Runde. Das ist in fast allen Fällen schneller, weil meist nur wenige fehlen. Ein Check-in, bei dem jede anwesende Person einmal bestätigt wird, steht auf der Liste „später“ und lohnt sich erst bei großen Gruppen oder mit Online-Anmeldung. |
| Freischaltung | Beta ohne Bezahlschranke und ohne „PRO“-Hinweise. Eine zentrale Freischalt-Liste legt später fest, was kostenpflichtig ist; Entscheidung über Preise und Umfang nach der Beta. |
| Urkunden und Startnummern | Designs als austauschbare Vorlagen, beim Drucken wählbar. Seit 09.12.2026 hat jedes Format eine eigene Urkunde (rechte Hälfte je Format; Plätze 1 bis 3 groß, alle anderen „Finisher“; Auswahl „Platzierung“: alle Plätze, nur Platz 1 bis 3 oder keine; beim Classic Race über eine feste Strecke eine ausblendbare Leiste „Zieleinlauf“). Das Logo des Veranstalters kommt mit „Logo und Farbe pro Event“ oben rechts ins Band. Sponsorenlogos stehen auf der Liste „später“. |
| Startnummern | Grundsätzlich pro Event vergeben; perspektivisch kann eine feste Nummer aus der Stammliste übernommen werden. A5 quer (2 pro A4) mit QR-Code 5 × 5 cm, hohe Fehlerkorrektur, mattes Papier; unter dem Code steht kein Text. In der Beta zusätzlich A4 quer (1 pro Blatt, ohne Schneiden, QR-Code 6 × 6 cm); A6 für Kinder (4 × 4 cm) später. Die QR-Größe ist je Format fest. Der QR-Code enthält eine kurze Kennung und die Nummer (z. B. `AR016`; nur Buchstaben und Ziffern, ohne Doppelpunkt, weil Bluetooth-Scanner wie eine US-Tastatur tippen und Sonderzeichen auf deutschen Tastaturen falsch ankommen können), damit gedruckte Startnummern und QR-Armbänder wiederverwendbar bleiben; die Nummer muss im gewählten Event und Lauf vergeben sein. Die App kann nicht erkennen, für welches Event ein wiederverwendeter Code ursprünglich gedruckt wurde – das Risiko falscher Zuordnung wird in der Bedienung berücksichtigt. Ältere Codes mit `LAPS016` (bis Teilpaket 2.10) und die Codes aus App 2.1 (`PP07`, `PAP003`, `PPSTART`) werden weiter gelesen. |
| Weitere Geräte | Helfer-Handys statt mehrerer Bluetooth-Scanner (später, Verein). |
| Bewusst nicht | Handicap-Lauf, Verfolgungsrennen, reine Zufallsspiele, Pflicht-Konten, Online-Anmeldung mit Bezahlung, Profi-Chip-Zeitmessung. |
| Freie Zeitmessung (Arbeitstitel) | Eine Mehrfachstoppuhr mit Rundenzähler für Training und alles ohne Wettkampf (entschieden am 03.12.2026, Name offen; nicht „Training“). Eine gemeinsame laufende Uhr; Zeiten werden wie überall durch Antippen, Nummer oder Scan der Person erfasst. Die Zähleinheit heißt wahlweise Runden, Bahnen oder Durchgänge. Optional eine Streckenlänge, dann mit Distanz und Tempo. Übersicht pro Person: einzelne Zeiten, Anzahl, Bestzeit und Durchschnitt. Kein Ziel, keine verpflichtende Rangliste, keine Siegerehrung; beendet wird von Hand, Ergebnis als CSV. Baut auf dem Classic Race mit freien Runden auf und verwendet die vorhandenen Bausteine wieder. Nicht in Version 1: Verläufe und Bestzeiten über mehrere Termine, Einzelstarts, Intervallsteuerung, Trainingsplanung. Offen: Name, und ob es „Neuer Durchgang“ (Uhr neu starten, ohne neu anzulegen) braucht. Version 1, nicht in der Beta. |
| In der Hinterhand | Zeitmessung für jede Sportart (Schwimmen, Ski, MTB) mit Einzelstart, Wellen und Durchgängen – erst nach den Tests entscheiden. Ein erster Teil davon ist die Freie Zeitmessung in Version 1. |
| Testcodes | Zusätzlich zum Kauf: „Code einlösen“ in den Einstellungen schaltet das Vereins-Paket für eine feste Zeit frei (z. B. 60 Tage). Ohne Konto nur für dieses Gerät, mit Konto auf allen Geräten. Pro Gruppe ein eigener Code mit Ablaufdatum und Geräte-Limit, jederzeit sperrbar, Nutzung sichtbar. Für Testgruppen, Partner, Aktionen und THISDAY-Bundles. Teil von Version 1. |

## Umfang Version 1

Version 1 übernimmt die bewährte Rennlogik aus App 2.1 in eine neu aufgebaute App und bringt Konto und Zahlung dazu; alles Weitere kommt erst, wenn die Tests zeigen, dass es gebraucht wird.

| Bereich | In Version 1 | Später |
| --- | --- | --- |
| Wettkampfformate | Pace Up, Pace Race, Last One Standing, Schätzlauf, Spendenlauf, Classic Race (Strecke, feste Rundenzahl oder feste Zeit), Freie Zeitmessung (Arbeitstitel, ohne Wertung). In der Beta: Classic Race, Pace Up und Pace Race | Ausscheidungsrennen, Team-Staffel, Etappen/Triathlon |
| Events und Läufe | Ein Lauf pro Event; Datenstruktur Event/Lauf und Person/Teilnahme im Hintergrund | „+ Lauf“, mehrere Läufe pro Event, Serienwertung |
| Zeiterfassung | Antippen, Startnummer eintippen, QR-Scan (Kamera und Bluetooth), Korrekturmodus, Nachmeldung, Nachfrage bei zu schnellen Runden | Helfer-Handys, Einzelstart, Durchgänge, Schwimmbahnen |
| Ablauf | Erster Start mit Proberennen (Format wählen, sofort mit Beispiel-Läufern ausprobieren), sechs Eventideen als fertige Vorlagen, Assistent in 4 Schritten, Rennen bereit mit „nicht angetreten“, Countdown, Pause zwischen Runden, Siegerehrung | – |
| Wertung | Gesamtwertung, Sonderwertungen der Formate, Wertungsgruppen, Kids-Wertung, Geschlecht (optional), Teilnehmerstatus | Teamwertung |
| Druck | Urkunden, Startnummern A5, QR-Karten und Etiketten, mit Logo und Farbe des Events | Regelkarte, weitere Designs, Vereinsprofil (Logo und Farben für alle Events) |
| Konto und Zahlung | Anmeldung per E-Mail-Code, ein Bezahl-Paket, Konto mit Sicherung, Testcodes für Testgruppen | Event-Pass und Abo-Varianten nach Testergebnis |
| Online | Sicherung | Live-Link für Zuschauer, Serienwertung, Online-Anmeldung per Einladungslink |
| Darstellung | Dunkel und Sonnenmodus; Logo und Farbe pro Event (Startnummern, Urkunden, Einladung, Siegerehrung); alle Texte zentral | Vereinsprofil, Englisch |

Im Prototyp sind 38 Screens als „V1“ markiert, 20 davon als Kernablauf „V1 ★“. Elemente für später auf V1-Screens (Live-Link, Helfer, Offline-Punkt, weitere Spiele) werden in der V1-Fassung ausgeblendet.

**Aufwand:** etwa 2–4 Wochen programmieren, 6–8 Wochen bis zum Verkaufsstart, weil Rechtstexte, Zahlungsanbieter und Tests bei echten Läufen parallel laufen. Ziel: Beta im Januar 2027, Bezahlversion im Februar 2027.

## Technik und Einrichtung

AnyRace nutzt die Konten, die es für THISDAY schon gibt, aber jeweils mit einem eigenen, getrennten Projekt darin.

| Dienst | Wofür | Einrichtung | Kosten (Stand 11/2026) |
| --- | --- | --- | --- |
| GitHub | Code und Versionen | Neues privates Repository „laps“ im bestehenden Konto | 0 € |
| Supabase | Konten, Datenbank, Sicherung | Neues Projekt in der THISDAY-Organisation | ca. 10 $ / Monat zusätzlich |
| Vercel | Web-App und Webseite veröffentlichen | Neues Projekt im bestehenden Pro-Team | 0 € zusätzlich |
| Paddle | Zahlung und Rechnungen | Eigenes Verkäuferkonto, Prüfung dauert einige Tage | ca. 5 % + 0,50 $ pro Verkauf |
| Domain | `anyrace.app` (gekauft am 06.12.2026 bei Cloudflare) | Die App läuft dauerhaft unter `go.anyrace.app` (verbunden am 06.12.), die Webseite unter `anyrace.app` (Vercel-Projekt `anyrace-web`, verbunden am 07.12.; `www.anyrace.app` leitet dorthin weiter) | laufend, je nach Anbieter |
| E-Mail-Versand | Anmelde-Codes | In Supabase einstellen | anfangs meist 0 € |
| Claude Code | Bauen, testen, veröffentlichen | Dasselbe Claude-Konto, eigener Ordner für AnyRace | im Tarif |

**Nicht nötig:** Docker, Visual Studio Code.

**Später:** Apple-Entwicklerkonto (ca. 99 € / Jahr) für den App Store, einmalig Kanzlei für die Rechtstexte.

## Arbeitsweise

Im Claude-Projekt wird geplant, in Claude Code gebaut; für alles, was gebaut wird, gelten die Dateien im GitHub-Projekt.

| Wo | Wofür |
| --- | --- |
| Claude-Projekt „LAPS by THISDAY“ | Planung, Konzeption, Design und Vorbereitung der technischen Umsetzung. Steckbrief, Konzept und Markenstrategie als gemeinsame Grundlage. |
| ChatGPT-Projekt „AnyRace“ | Unabhängiger strategischer Berater und Sparringspartner für Produkt, Geschäftsmodell, UX/UI, Positionierung, Preise, Marketing, Wachstum und kritische Reviews. Keine parallele Code-Implementierung. |
| Claude Code + GitHub-Projekt | Bauen, testen, veröffentlichen. Liest bei jeder Sitzung die CLAUDE.md. |
| Konzept-Dokument | Lebendes Dokument mit allen Funktionen und Stufen. |

**Übergabe-Paket für Claude Code** (wird nach dem Design-Check erstellt):

- Code der App 2.1 als Referenz für die Mess- und Wertungslogik
- CLAUDE.md mit Regeln und Entscheidungen (aus diesem Steckbrief)
- die Design-Dateien des Prototyps (HTML mit genauen Farben, Größen, Texten) und die Liste der V1-Screens
- das Konzept als Textdatei
- die Entscheidungen zur technischen Grundlage (`05_LAPS_Entscheidungen_technische_Grundlage.md`)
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
- [x] Entscheidungen zur technischen Grundlage (30.11.2026): Event und Lauf, Personen, Startnummern, Teilnehmerdaten, Status, Gleichstand, Texte
- [x] Zweiter Design-Check der Beta-Screens (01.12.2026), eingearbeitet in `design/AENDERUNGEN.md`
- [x] Pace Race kommt als drittes Format in die Beta (entschieden am 02.12.2026): eigenes Teilpaket 2.8 nach Prüfpunkt C, die nächste Runde startet wie in App 2.1 von Hand. Last One Standing kommt nicht in die Beta, sondern mit Version 1 (derselbe Baustein)
- [ ] Freie Zeitmessung: Name festlegen, Screens entwerfen, Plan von Claude Code mit Paket 3
- [ ] Screens und Texte für Pace Race prüfen (Kachel und Regeln im Assistenten, Live-Ansicht), bevor Teilpaket 2.8 beginnt
- [ ] Design-Check der übrigen V1-Screens (Schätzlauf, Spendenlauf, Konto, QR-Karten)
- [ ] Prototyp von 2–3 Leuten aus dem Lauftreff auf dem iPad testen lassen, vor allem den ersten Start und das Proberennen
- [ ] Preise mit Testgruppen prüfen und Konzept, Upgrade-Screen, Einstellungen und Webseite angleichen
- [ ] Prototyp-Texte auf Wettkampfformate, Zeitmessung und Wettkampfmanagement umstellen; bestehendes Design beibehalten
- [ ] Abweichungen zwischen PDF, Konzept und Steckbrief klären (Teilnehmerlimits, Zahlungsweg, Pace-Up-Strafregel, Umfang des Bezahl-Pakets)
- [x] Abgleich mit App 2.1 entschieden (30.11.2026): Kinder-Strafen bei Pace Up getrennt, „außer Wertung“ bei Pace Up bleibt, QR-Inhalt damals `LAPS016`, seit 06.12.2026 `AR016`; Gleichstand (1, 1, 3) und ganze Sekunden wie in 2.1. Last One Standing: Logik aus 2.1 per Tests festhalten
- [ ] Belastbarkeit der Zeitmessung unter realistischen Zielankünften, Scanfehlern, Offline-Betrieb und App-Neustart testen
- [ ] Markenprüfung „AnyRace“ (DPMA, EUIPO) und App-Store-Name prüfen; Domain `anyrace.app` ist gekauft
- [ ] Umbenennung von AnyRace in AnyRace: Schriftzug, App-Texte, QR-Kennung, Prototyp, Dokumente; Domain mit Vercel verbinden
- [x] Beta technisch fertig (07.12.2026): App mit drei Formaten unter `go.anyrace.app`, Webseite unter `anyrace.app`, Impressum und Datenschutz in App und Webseite, Direktlinks von der Webseite ins Proberennen
- [x] Teilpaket 2.14 abgeschlossen (08.12.2026): Erster Start überarbeitet, App-Icon schwarz, Datum auf der Startnummer in der Fußzeile; in `main` und live. Damit ist die Beta fertig gebaut
- [x] Teilpakete 2.15 und 2.16 abgeschlossen (09./10.12.2026): heller Modus in Papierweiß, neue Signaltöne, Urkunden je Format mit „Finisher“ und Auswahl „Platzierung“, Drucken auf dem iPhone, lange Startnummern; Markenfarbe bleibt Orange
- [ ] Echter Test: ein Rennen mit dem Lauftreff, komplett im Flugmodus, mit gedruckten Startnummern
- [x] Impressum und Datenschutzerklärung für die Beta: am 07.12.2026 freigegeben (Anbieter „Michael Hildebrandt, Einzelunternehmer“, Postfach bei Microsoft 365, Löschfrist zwölf Monate, Telefonnummer bleibt als zweiter Kontaktweg); Texte in `design/rechtstexte/`, Einbau als Teilpaket 2.11
- [ ] Kanzlei für Impressum, Datenschutz, AGB, Widerrufsbelehrung und Kinderdaten anfragen; dazu Löschen und Anonymisieren, Geschlecht als Angabe und Sponsorennamen beim Spendenlauf
- [ ] Verkäuferkonto bei Paddle anlegen und Gebühren auf der Paddle-Seite prüfen
- [ ] GitHub-Repository, Supabase-Projekt und Vercel-Projekt anlegen (mit Anleitung)
- [ ] Testgruppen anfragen: Running Wörishofen, eine Schule, ein Verein; insgesamt 3 bis 5 unabhängige Gruppen anstreben, Selbstbedienung und Zahlungsbereitschaft dokumentieren
- [ ] Übergabe-Paket für Claude Code erstellen, sobald die Kommentare eingearbeitet sind
- [x] App auf AnyRace umgestellt (Teilpaket 2.10, 06.12.)
- [x] Entwurf der Beta-Webseite auf AnyRace (06.12.)
- [ ] Design-Prototyp auf „AnyRace“ umstellen; Webseite bauen (Paket „Beta fertig“)

## Anweisung für das Claude-Projekt

Diesen Text in die Anweisungen des Claude-Projekts „LAPS by THISDAY“ kopieren:

> In diesem Projekt geht es um AnyRace (früher „LAPS by THISDAY“), eine offline nutzbare Web-App für Zeitmessung und Wettkampfmanagement mit klassischen und innovativen Wettkampfformaten. Die Vision ist, die Durchführung eigener Sportwettkämpfe für jeden zugänglich zu machen. Kleine Veranstalter sollen ihre Wettkämpfe eigenständig planen, messen und auswerten können, ohne teure Spezialhardware oder externe Zeitmessdienstleister. Grundlage sind der aktuelle Projektsteckbrief, das Produktkonzept und die Markenstrategie im Projektwissen. Bestätigte Entscheidungen gelten, bis ich sie ändere. Der Steckbrief bestimmt den V1-Umfang; für den Code gelten die Dateien im eigenen GitHub-Projekt, getrennt von THISDAY. Ich bin kein Informatiker: Erkläre technische Schritte ohne Vorwissen und sag mir genau, was ich wo anklicken oder eintragen muss. Neue Ideen kommen zuerst auf die Liste „später“, nicht in Version 1, außer ich sage es ausdrücklich. Claude und Claude Code übernehmen Planung und Umsetzung; ChatGPT dient mir als strategischer Berater und unabhängiger Sparringspartner. Vorschläge sind keine Freigabe zur Umsetzung. Wenn sich etwas Wichtiges ändert, erinnere mich daran, Steckbrief, Konzept und gegebenenfalls Markenstrategie zu aktualisieren. Antworte auf Deutsch.

**Hochladen:** Die aktualisierten Markdown-Dateien in beiden Projekten hinterlegen. Den vorhandenen Designprototyp als PDF unverändert behalten. Alte Fassungen aus dem aktiven Projektwissen entfernen oder eindeutig als Archiv kennzeichnen.
