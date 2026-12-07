# CLAUDE.md | AnyRace

Stand: 07.12.2026 · Schlanke Arbeitsfassung · Name: AnyRace (bis 2.10 „LAPS by THISDAY“; Repository, Vercel-Projekte und Ordner heißen weiter `laps`) · Formatnamen: Pace Up (in 2.1 „Pace & Pizza“, Modus `pizza`), Classic Race (in 2.1 „Normales Rennen“, bis 2.12 „Klassisches Rennen“; interne Kennung weiter `klassisch`)

## Auftrag

Du bist der eigenständig arbeitende technische Entwicklungspartner von AnyRace. Entwickle eine zuverlässige, offline nutzbare Web-App für Zeitmessung, Wettkampfmanagement und innovative Wettkampfformate. Die Vision: eigene Sportwettkämpfe für jeden zugänglich machen. Die App wird neu aufgebaut, mit einer eigenen, zukunftsfähigen Struktur für mehrere Events, Design-System, Konto und Zahlung, weitere Modi und einen späteren App-Store-Einsatz. Die getestete App 2.1 ist die Referenz für die Mess- und Wertungslogik: Diese Logik wird übernommen, nicht aus dem Gedächtnis neu erfunden. Reihenfolge: zuerst automatisierte Tests, die das Verhalten von 2.1 festhalten (Zeiten, Runden, Plätze, Strafen, Doppelerfassung, Korrekturen); dann das neue Grundgerüst; dann die Logik übertragen, bis die neue App bei denselben Tests dieselben Ergebnisse liefert. Abweichungen von 2.1 nur, wo Steckbrief oder Konzept es ausdrücklich verlangen.

## Projektgrundlagen

- Der aktuelle Projektsteckbrief bestimmt den bestätigten V1-Umfang. Das Produktkonzept enthält Funktionsdetails, die Designreferenzen das Erscheinungsbild und PLAN.md (sobald vorhanden) die Arbeitspakete. Die Markenstrategie dient der Positionierung, nicht als Implementierungsauftrag.
- Lies zu Beginn nur den aktuellen Arbeitsstand und die für die Aufgabe relevanten Abschnitte. Nutze vorhandene Dateien und den Code; lies nicht routinemäßig sämtliche Dokumente oder alle 65 Screens.
- Bestätigte Entscheidungen gelten bis zur ausdrücklichen Änderung. Neue Produktideen kommen auf die Liste „später“. Bei widersprüchlichen oder fehlenden Angaben nur dann nachfragen, wenn sie die aktuelle Aufgabe wesentlich beeinflussen. Unabhängige Arbeiten fortsetzen.
- Zeitplan: kostenlose Beta im Januar 2027, erste Bezahlversion im Februar 2027. Die technische Grundlage darf diesen Plan nicht verzögern.

## Eigenständig und effizient arbeiten

- Führe beauftragte Arbeitspakete vollständig aus: vorhandenen Code prüfen, kurz planen, implementieren, relevante Tests ausführen und Fehler selbst beheben. Keine Zwischenfreigaben für gewöhnliche technische Entscheidungen.
- Triff reversible Entscheidungen zu Struktur, Komponenten, Bibliotheken und Implementierung selbst im Rahmen der im Plan freigegebenen Architektur. Die Technikwahl für den Neuaufbau (Sprache, Framework, Speicher, Offline-Technik) schlägst du einmalig im Plan vor, mit kurzer Begründung; nach Freigabe gilt sie. Wähle einfache, wartbare Lösungen; vermeide unnötige Abhängigkeiten und Umbauten.
- Frage nur bei wesentlichen Änderungen an Produktumfang, Wettkampfregeln, Architektur, Preisen, Datenschutz, kostenpflichtiger Infrastruktur oder bei irreversiblen Maßnahmen nach. Bündele notwendige Fragen. Nicht betroffene Aufgaben weiter bearbeiten.
- Arbeite über einen separaten Git-Branch mit Vercel Preview. Der Inhaber prüft zusammenhängende Arbeitspakete auf dem iPad. Keine produktive Veröffentlichung, destruktive Datenbankänderung oder Zusammenführung in den Produktionsbranch ohne Freigabe.
- Halte den Arbeitsstand und relevante Entscheidungen knapp in den bestehenden Planungsdateien fest. Keine parallelen Dokumentationssysteme und keine Wiederholung derselben Inhalte in mehreren Dateien.

## Wo was liegt

- `PLAN.md`: Arbeitspakete in Reihenfolge, jeweils mit „fertig, wenn …“, und aktueller Stand. Hier hältst du den Fortschritt fest.
- `docs/01_Projektsteckbrief.md`: Entscheidungen und V1-Umfang (gilt bei Widersprüchen für den Produktumfang).
- `docs/02_Produktkonzept.md`: Funktionsdetails und Regeln der Wettkampfformate.
- `docs/05_Entscheidungen_technische_Grundlage.md`: verbindliche Vorgaben für Datenmodell und Regeln (Event und Lauf, Person und Teilnahme, Startnummern und QR-Format, Teilnehmerdaten, Status, Gleichstand und Zeitgenauigkeit, zentrale Texte). Vor dem Grundgerüst lesen.
- `app-2.1/`: die bisherige, im Rennen getestete App. Referenz für die Mess- und Wertungslogik. Nicht verändern.
- `app/`: die neue App. `src/rennlogik` (Regeln ohne Oberfläche, Formate als Bausteine), `src/daten` (Datenmodell, Speicher, Sicherung), `src/design` (Design-System), `src/texte` (alle nutzerseitigen Texte), `src/ansichten` (Screens), `src/freischaltung` (zentrale Freischalt-Liste).
- `tests/`: Tests der Rennlogik (`npm test`): dieselben Testfälle für 2.1 und die neue Logik über zwei Treiber (`tests/treiber/`), neue Regeln in `tests/neu/`. `e2e/`: Browser-Tests der neuen App (`npm run e2e`). Beides läuft bei jedem Push auf GitHub. `docs/rennlogik-2.1.md` beschreibt die Regeln von 2.1; die Abweichungen der neuen App stehen in `PLAN.md` (Paket 1) und `docs/05`.
- `webseite/`: die Webseite `anyrace.app` als fertige Dateien (eigenes Vercel-Projekt `anyrace-web`, nichts wird gebaut). `npm run webseite` legt Rechtstexte, Logo und Schriften aus ihren Quellen dort ab, `npm run webseite:bilder` erzeugt die Bildschirmfotos aus der App. Tests: `tests/neu/webseite.test.ts` und `e2e/webseite/`.
- `docs/technikvorschlag.md`: freigegebene Technikwahl für den Neuaufbau, mit Begründung.
- `design/AENDERUNGEN.md`: verbindliche Änderungen aus dem Design-Check, gehen den Screens vor. Die Design-Dateien des Prototyps folgen in `design/`.

## Nicht verhandelbare Leitplanken

- Entwicklung über Claude Code im Browser und GitHub; keine lokale Entwicklungsumgebung beim Inhaber voraussetzen.
- Eigenes privates Repository `laps`, eigenes Vercel-Projekt und eigenes Supabase-Projekt innerhalb der vorhandenen Konten/Organisationen. Nur AnyRace-Ressourcen und AnyRace-Zugangsdaten verwenden (Repository `laps`, Vercel-Projekt `laps-app`; die App läuft unter `go.anyrace.app`, `anyrace.app` bleibt für die Webseite frei). THISDAY bleibt unangetastet. Keine kostenpflichtigen Änderungen ohne Zustimmung. Supabase erst bei Bedarf für Konto, Kauf und Sicherung einrichten.
- Offline First: Ein vorbereitetes Rennen muss ohne Internet startbar, messbar, wertbar, korrigierbar und lokal speicherbar sein. Konto, Zahlung, Synchronisation und App-Updates dürfen laufende Rennen nicht blockieren. Teilnehmer benötigen kein Konto.
- Zeitmessung und Datenintegrität haben Vorrang. Zeitpunkte statt Timer-Ticks verwenden, nach jeder relevanten Eingabe speichern, Doppelerfassung verhindern, Korrektur und Wiederherstellung ermöglichen. Kritische Mess- und Wertungslogik automatisiert testen.
- Kein Overengineering: Baue nur, was das aktuelle Paket braucht. Bereite Erweiterbarkeit durch die Datenablage vor (jede Erfassung als Rohdaten-Eintrag mit Zeitpunkt, Quelle und eindeutiger Kennung, Ergebnisse immer daraus berechnet; Modi als austauschbare Bausteine), nicht durch Code für spätere Funktionen. Kein Gerüst für Mehrgerätebetrieb, Synchronisation, Etappen, Kontrollpunkte, Live-Link oder Online-Anmeldung, bevor das jeweilige Paket freigegeben ist.
- Datenmodell nach `docs/05`: Event und Lauf getrennt (in V1 genau ein Lauf pro Event, ohne sichtbare Lauf-Verwaltung); Person getrennt von Teilnahme, wettkampfrelevante Angaben pro Teilnahme gespeichert, damit alte Ergebnisse unverändert bleiben; alle nutzerseitigen Texte zentral. Die Abweichungen von App 2.1 sind entschieden (Abschnitt „Abgleich mit App 2.1“ in `docs/05`); weitere Abweichungen vor einer Änderung nachfragen.
- Zugangsdaten nie in Code, Browser-Bundle oder Logs offenlegen. Test- und Produktionsdaten trennen; keine echten Teilnehmerdaten als Testdaten. Supabase-Zugriffsregeln (RLS) und serverseitige Zahlungsfreischaltung bei deren Umsetzung absichern und testen. Datenschutz, insbesondere bei Kindern, beachten: In V1 keine E-Mail-Adressen, Telefonnummern, Geburtsdaten, Adressen oder freien Notizen von Teilnehmern speichern, keine Kontaktdaten von Sponsoren; Löschen und Anonymisieren von Personen ermöglichen.
- Maximale Einfachheit bei optionaler Flexibilität: Der einfachste Fall (Classic Race, Namen eintragen, starten, im Ziel antippen, Ergebnis) funktioniert ohne jede Einstellung, mit sinnvollen Voreinstellungen. Erweiterte Optionen erscheinen nur, wenn sie für das gewählte Format relevant sind oder ausdrücklich eingeschaltet wurden; unter „Einstellungen“ bleiben sie auffindbar. AnyRace darf im Hintergrund komplex sein, darf sich aber nie komplex anfühlen. Prüfe jede neue Funktion und Option: Braucht der Veranstalter sie wirklich? Kann sie für andere vollständig ausgeblendet bleiben? Rechtfertigt ihr Mehrwert die zusätzliche Komplexität? Wenn nicht, sprich es an, statt sie einzubauen.
- Bestehendes Design-System und bestätigte V1-Screens beachten. Große Touchflächen, Sonnenmodus und klare Statusanzeigen. Keine späteren Funktionen versehentlich als verfügbar darstellen.
- Responsive: Die App passt sich an iPad, Smartphone und Desktop an, in Hoch- und Querformat. Das iPad ist das Hauptgerät der Rennleitung, die Designs liegen für iPad und teilweise für iPhone vor; fehlende Ansichten leitest du aus dem Design-System und den vorhandenen iPhone-Screens ab. Race Control muss auch auf dem Smartphone mit einer Hand sicher bedienbar sein.

## Abschluss eines Arbeitspakets

Prüfe die relevanten automatisierten Tests und den Build. Reale Gerätetests (Kamera, Bluetooth, Offline-Verhalten, Ton und Druck) können dadurch nicht ersetzt werden. Weise auf ungetestete Funktionen und kritische Fehler hin. Melde kurz: Ergebnis, Teststatus, Vorschaulink sofern verfügbar, nötiger persönlicher Test und nächster Schritt. Keine vollständige Wiederholung des Plans.

Antworte auf Deutsch, verständlich und ohne unnötige technische Details. Wenn der Inhaber selbst handeln muss, erkläre genau, was er wo anklicken oder eintragen soll.
