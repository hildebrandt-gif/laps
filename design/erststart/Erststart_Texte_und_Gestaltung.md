# AnyRace: finale Text- und Gestaltungsvorlage für die App-Startseite

Stand: 08.12.2026. Finale Fassung für die Übergabe an Claude Code, einschließlich des ausgewählten Beschreibungstextes von der Webseite. Die App wurde in dieser Arbeit nicht verändert.

> **Nachtrag vom 08.12.2026 (Abgleich mit dem Repository, geht dieser Vorlage vor):**
> 1. Das Format heißt seit dem 07.12.2026 **Classic Race**. Wo unten „Klassisches Rennen“ steht, gilt „Classic Race“; die Startnummer in der Vorschau bleibt also bei „Classic Race“ bzw. dem Format des Beispielrennens.
> 2. Die Vorschauen zeigen **dasselbe Beispielrennen wie die Webseite** („Lauftreff-Abend“, Pace Up, 3 Runden à 1 km, sechs Personen; Zeiten wie in `webseite/`), die Wertung als „Stand nach Runde 3“. So erkennt man die App von der Webseite wieder.
> 3. „Proberennen starten“ öffnet die vorhandene Auswahl des Proberennens (wie der Direktlink `?probe`).
> Verbindliche Vorgaben: `design/AENDERUNGEN.md`, Abschnitt „Erster Start überarbeitet (Teilpaket 2.14)“.

## Ziel und Grundlage

Die Webseite hat das Produkt bereits erklärt und zum Ausprobieren eingeladen. Die erste App-Seite soll dieses Versprechen einlösen: sofort das Proberennen finden oder direkt ein eigenes Event anlegen. Ein Einstieg über einen geteilten App-Link soll ebenfalls verständlich bleiben.

Grundlagen: die fünf bereitgestellten Screenshots, das Dokument „AnyRace_Webseitenkonzept_und_Texte.md“, Projektsteckbrief Revision 2.16 und der Übergabestand vom 07.12.2026. Dieser Stand nennt drei veröffentlichte Formate: Klassisches Rennen, Pace Up und Pace Race. Die Screenshots zeigen zusätzlich noch nicht veröffentlichte Formate. Vor Umsetzung mit dem aktuellen Repository abgleichen. Geplante Funktionen nicht aufgrund ihrer Darstellung in den Screenshots als verfügbar behandeln.

Diese Vorlage ändert keine Rennregeln, Preise oder Produktfunktionen. Sie überarbeitet Texte, Gewichtung, Vorschau und Anordnung des vorhandenen Einstiegs. Die Umsetzung erfolgt im bestehenden GitHub-Projekt über Claude Code.

## 1. Was bleiben soll

Die dunkle Oberfläche, das bestehende Logo, die Schriften Barlow Condensed und Inter sowie Orange als Handlungsfarbe bleiben. Ebenso die Grundidee mit Einstieg links und großer Produktvorschau rechts. Die Bilder vermitteln die Anwendung bereits gut. Insbesondere Startnummer und Urkunde zeigen ein greifbares Ergebnis.

Die Änderung entsteht durch weniger Text, klarere Handlungen, passendere Vorschauinhalte und eine kompaktere Anordnung. Neue Sportfotos oder generierte Bilder sind dafür nicht nötig.

## 2. Linker Bereich: finale Texte

Logo mit bestehender Beta-Kennzeichnung.

Dezenter Claim beim ersten Start:

**Race day for everyone.**

Hauptüberschrift:

**Euer Rennen beginnt hier.**

Auf breiten Ansichten möglichst zwei Zeilen:

Euer Rennen  
beginnt hier.

Beschreibung:

Organisiere euren eigenen Wettkampf. AnyRace verbindet Zeitmessung und automatische Wertung mit klassischen und besonderen Rennformaten. Startnummern, Ergebnisse und Urkunden gehören dazu.

Diesen Absatz wortgleich von der Webseite übernehmen. In der App als normalen Fließtext setzen. Er schafft Wiedererkennung und erklärt die Anwendung auch Personen, die direkt über einen App-Link einsteigen.

Primärer Button, orange:

**Proberennen starten**

Sekundärer Button, zurückhaltend:

**Event anlegen**

Direkt unter den Buttons:

**Im Proberennen sind sechs Beispielteilnehmer schon dabei.**

Danach eine dezente kurze Zeile:

**Kostenlose Beta · Ohne Konto**

Die beiden Buttons führen in die bereits vorhandenen Abläufe. Keine zusätzliche vorgeschaltete Erklärung oder Auswahl bauen. Das Proberennen öffnet wie bisher die Formatwahl und anschließend die echten Rennansichten mit Beispieldaten.

### Begründung der Gewichtung

Die Webseite lädt zum kostenlosen Ausprobieren ein. Der orange Button macht den dazu passenden nächsten Schritt sofort sichtbar. Ein eigenes Event bleibt ohne Umweg erreichbar. „Event anlegen“ ist kürzer und eindeutiger als „Erstes Event anlegen“.

Die bisherige Liste mit drei Einrichtungsschritten entfällt. Sie wiederholt den Erklärungstext und die Vorschau. Die eigentliche Einrichtung erklärt der vorhandene Assistent im passenden Moment.

Kein weiteres Versprechen wie „in 60 Sekunden“, „unbegrenzte Teilnehmer“ oder „vollautomatische Zeitmessung“ ergänzen.

## 3. Rechter Bereich: vorhandene Vorschau überarbeiten

Kleine gemeinsame Bezeichnung:

**Ein Blick in die App**

Die vorhandenen fünf Vorschauen bleiben als manuell bedienbare Galerie erhalten. Zuerst wird die Zeiterfassung gezeigt. Das erklärt die zentrale Handlung besser als eine Liste von Formatnamen.

Reihenfolge und direkt anwählbare Bezeichnungen:

1. Zeiten
2. Wertung
3. Startnummern
4. Urkunden
5. Formate

Beschriftete Navigation ersetzt die alleinstehenden Punkte. Die bestehende Weiter-Schaltfläche kann ergänzend bleiben; eine Navigationsebene darf dabei nicht unnötig doppelt wirken. Auf kleinen Displays die Bezeichnungen in einer horizontal scrollbar erreichbaren Leiste darstellen. Die aktive Auswahl muss deutlich erkennbar sein. Keine automatische Rotation. Die Galerie muss nicht vollständig angesehen werden, um fortzufahren.

Die Bedienelemente in den Vorschaubildern sind Anschauung. Keine echten Erfassungen auf dieser Seite auslösen. Zum Ausprobieren führt der Hauptbutton in das vorhandene Proberennen.

### Vorschau 1: Zeiten

Rubrik: **ZEITERFASSUNG**

Überschrift: **Zeiten erfassen. Direkt am Ziel.**

Begleittext: **Erfasse Runden und Zieleinläufe per Antippen, Startnummer oder QR-Scan.**

Vorhandene Darstellung mit Rennzeit und Teilnehmerkacheln weiterverwenden. Personen, Startnummern und sichtbarer Rennstand müssen mit den übrigen Beispielansichten zusammenpassen. Die Vorschau zeigt eine klar erkennbare Erfassungssituation auf einem Gerät.

Die drei Erfassungsarten unter dem Bild kurz bezeichnen:

**Antippen · Startnummer · QR-Scan**

Keine Behauptung, dass die App Personen selbstständig beim Überqueren der Ziellinie erkennt.

### Vorschau 2: Wertung

Rubrik: **WERTUNG**

Überschrift: **Den Rennstand im Blick.**

Begleittext: **AnyRace berechnet Zeiten, Runden und Platzierungen nach den Regeln eures Formats.**

Den Stil der vorhandenen Tabelle erhalten. Das dargestellte „Last One Standing“ durch ein aktuell verfügbares Format ersetzen. Am einfachsten verständlich ist ein abgeschlossenes Klassisches Rennen. Die tatsächliche Ansicht dieses Formats verwenden, nicht nur den Formatnamen über einer unpassenden Tabelle ändern.

Wenn stattdessen Pace Up gezeigt wird: einen abgeschlossenen Rundenstand eindeutig bezeichnen. Eine endgültige Rundenwertung wird dort erst nach Rundenende berechnet. Kein allgemeines Versprechen, dass mit jedem Zieleinlauf sofort der endgültige Platz feststeht.

Keine öffentliche Live-Anzeige auf weiteren Geräten suggerieren.

### Vorschau 3: Startnummern

Rubrik: **STARTNUMMERN**

Überschrift: **Eure Namen. Eure Startnummern.**

Begleittext: **Drucke eure Startnummern mit Namen und QR-Code direkt aus der App.**

Die schräge Darstellung der Startnummer behalten. Sie bringt eine gute Abwechslung zu den Bildschirmansichten. Beispielname, Startnummer und Eventname mit der Wertung und Urkunde abgleichen.

Kurze Merkmale unter dem Bild:

**A5 oder A4 · QR-Code inklusive**

„Auf jedem Drucker“ entfällt als unnötige absolute Aussage. „Classic Race“ in der Darstellung an den bestätigten Namen „Klassisches Rennen“ anpassen, sofern im aktuellen Projekt keine neuere ausdrückliche Namensentscheidung vorliegt.

### Vorschau 4: Urkunden

Rubrik: **URKUNDEN**

Überschrift: **Ein Ergebnis zum Mitnehmen.**

Begleittext: **Drucke persönliche Urkunden mit den Ergebnissen eures Rennens.**

Den Stil der vorhandenen Urkunde weiterverwenden. Inhalt und Aufbau müssen jedoch zum gewählten, bereits verfügbaren Format passen. Eine Urkunde für ein Klassisches Rennen braucht dessen Ergebnisdarstellung; die sieben Runden aus Last One Standing dürfen nicht als unpassender Rest bestehen bleiben.

Für die Vorschauen ein zusammenhängendes Beispielrennen verwenden. Gleiche Namen, Nummern, Zeiten und Platzierungen in Wertung und Urkunde. Keine erfundenen Zusatzfunktionen in der Illustration.

### Vorschau 5: Formate

Rubrik: **RENNFORMATE**

Überschrift: **Welches Rennen passt zu euch?**

Drei ruhige Einträge im Stil der bisherigen Formatkarten:

**Klassisches Rennen**  
Eine feste Strecke, eine Rundenzahl oder möglichst viele Runden in einer vorgegebenen Zeit.

**Pace Up**  
Jede Runde schneller. Sonst kann eine Zeitstrafe dazukommen.

**Pace Race**  
Das Zeitlimit wird jede Runde kürzer. Wer es verpasst, scheidet aus.

**Last One Standing** (Nachtrag vom 15.12.2026: seit Teilpaket 3.1 verfügbar, von Michi entschieden; Text von Claude vorgeschlagen und von Michi bestätigt)  
Jede Runde startet im festen Takt. Wer zu spät kommt, scheidet aus.

**Schätzlauf** (Nachtrag vom 16.12.2026: seit Teilpaket 3.3 verfügbar; Text von Michi)  
Alle laufen ohne Uhr. Wer seiner eigenen Prognose am nächsten kommt, gewinnt.

**Spendenlauf** (Nachtrag vom 25.12.2026: seit Teilpaket 3.4 verfügbar; Text von Claude vorgeschlagen und von Michi am 25.12.2026 bestätigt)  
Jede Runde bringt Spenden. Am Ende steht die gemeinsame Summe.

Abschlusszeile (seit 15.12.2026 „vier“ statt „drei“, seit 16.12.2026 „fünf“, seit 25.12.2026 „sechs“):

**Alle sechs Formate kannst du im Proberennen ausprobieren.**

Die Zeile „Bald dabei“ darunter ist seit 25.12.2026 entfallen (kein Format ist mehr nur angekündigt) · Bildbeschreibung: „Beispielansicht: die sechs Rennformate“

Keine zusätzlichen Formatwahl-Buttons in dieser Vorschau. Die Auswahl erfolgt im bestehenden Proberennen beziehungsweise im Event-Assistenten.

Last One Standing, Schätzlauf und Spendenlauf hier erst zeigen, wenn sie im aktuellen Produkt tatsächlich verfügbar sind. Der Einstieg muss nicht mit zukünftigen Funktionen erklären, was später möglich sein wird.

## 4. Offline und Speicherung

Die bisherigen Hinweise bleiben erhalten, werden aber kompakter und direkt unter dem Hauptbereich angeordnet. Sie dürfen auf hohen Bildschirmen nicht durch eine sehr große Leerfläche vom Einstieg getrennt werden.

### Hinweis 1

Titel: **Auch ohne Netz startklar.**

Text: **Öffne die App vor eurem Rennen mit Internet. Sobald „Offline bereit“ erscheint, funktionieren Zeiterfassung und Auswertung auch ohne Netz.**

Den vorhandenen tatsächlichen Offline-Status daneben oder darunter anzeigen. „Offline bereit“ niemals als fest eingebautes grünes Erfolgsschild darstellen. Die vorhandenen Zustände für Vorbereitung und Fehler bleiben erhalten und verständlich sichtbar.

Der Installationshinweis darf nachgeordnet stehen, beispielsweise als kleinere Zusatzzeile, falls er bereits vorhanden ist:

**Auf dem Home-Bildschirm ist AnyRace schneller zur Hand.**

Keine neue Installationsstrecke allein für diese Überarbeitung bauen.

### Hinweis 2

Titel: **Auf diesem Gerät gespeichert.**

Text: **Deine Eingaben werden automatisch im Browser gespeichert. Für eine zusätzliche Kopie nutze „Sicherung speichern“ in der App.**

Bestehender Link: **Sicherung laden**

Das automatische Speichern nicht als geräteübergreifende oder dauerhafte Datensicherung beschreiben. Die vorhandene Wiederherstellung bleibt auf der Erststartseite auffindbar. Einen neuen Export-Button ohne vorhandene Events braucht diese Seite nicht.

Darunter die vorhandenen Links zu Impressum und Datenschutz.

## 5. Anordnung und Gestaltung

### Desktop und iPad quer

Zentrierter Inhaltsbereich, als Richtwert etwa 1.120 bis 1.180 Pixel maximale Breite. Die bestehende Zweispaltigkeit bleibt. Links etwa 44 Prozent, rechts etwa 50 Prozent, der Rest ist Abstand. Werte an die bestehende Anwendung anpassen, nicht als starres Raster erzwingen.

Links: Logo und dezenter Claim, kurze Hauptüberschrift, der vollständige Beschreibungstext aus Abschnitt 2, zwei Handlungen, Beispielhinweis und Beta-Zeile. Rechts: große Vorschau mit eigener Navigation. Den Beschreibungstext nicht um weitere Schritte oder Funktionslisten ergänzen.

Die Hauptüberschrift kann weiterhin kräftig und in Barlow Condensed stehen. Sie bekommt eine kompakte Form mit ungefähr zwei Zeilen. Normale Groß- und Kleinschreibung für erklärende Texte. Orange vor allem für die Hauptaktion und den aktiven Vorschauzustand.

Unter dem Hauptbereich folgen die beiden Servicehinweise mit ungefähr 40 bis 64 Pixeln Abstand, abhängig von der Bildschirmgröße. Keine künstliche Mindesthöhe zwischen Inhalt und Hinweisen. Der Footer folgt danach im normalen Seitenfluss.

Die Vorschau soll beim Wechsel möglichst ruhig bleiben. Eine einheitliche Bildfläche verwenden, ohne auf kleinen Displays Text abzuschneiden oder riesige feste Kartenhöhen zu erzwingen.

### Smartphone und iPad hoch

Reihenfolge:

1. Logo und dezenter Claim.
2. Hauptüberschrift und Beschreibung.
3. Proberennen starten, danach Event anlegen.
4. Beispielhinweis und Beta-Zeile.
5. Produktvorschau mit anwählbaren Bezeichnungen.
6. Offline- und Speicherhinweis.
7. Rechtliche Links.

Buttons auf schmalen Geräten untereinander und gut mit dem Daumen erreichbar. Das Proberennen darf nicht erst unter der Galerie auftauchen. Keine horizontale Seitenscrollfläche; nur die Vorschau-Navigation darf bei Bedarf innerhalb ihrer eigenen Zeile scrollen. Texte und Schaltflächen dürfen bei größeren Schriftgrößen umbrechen.

### Wiederkehrende Nutzer

Die bestehende Weiterleitung zu „Meine Events“ beibehalten, wenn bereits entsprechende Daten vorhanden sind. Diese Überarbeitung betrifft die Erststartansicht. Kein erneutes verpflichtendes Onboarding und keine zusätzliche Bestätigung vor einem vorhandenen Rennen einführen.

## 6. Übergabe an Claude Code

Diese Datei zusammen mit folgendem Auftrag an Claude Code übergeben:

> Überarbeite ausschließlich die Erststartansicht der AnyRace-App anhand dieser Vorlage. Lies zuerst die geltenden Repository-Anweisungen und die relevante bestehende Umsetzung. Behalte das Designsystem, das Logo und den Stil der fünf vorhandenen Vorschauen bei. Übernimm die finalen Texte aus Abschnitt 2 einschließlich des vollständigen Beschreibungstextes von der Webseite wortgleich. Gewichte „Proberennen starten“ als Hauptaktion. „Event anlegen“ bleibt direkt erreichbar. Entferne die wiederholende Drei-Schritte-Liste. Zeige zuerst die Zeiterfassung und mache die Vorschauthemen direkt anwählbar. Stelle nur aktuell nutzbare Formate dar und bringe die Beispieldaten von Zeiterfassung, Wertung, Startnummer und Urkunde in Einklang. Verwende die tatsächlichen Ansichten des gewählten Formats. Ordne Offline- und Speicherhinweise kompakt unter dem Hauptbereich an. Behalte den echten Offline-Status, die vorhandenen Buttonziele, Sicherung laden und den Einstieg für wiederkehrende Nutzer bei. Ändere keine Rennlogik, Datenspeicherung, Formatregeln oder Funktionen. Prüfe die Darstellung auf Smartphone, iPad hoch und quer sowie Desktop und die vorhandenen Einstiegswege. Halte die geltenden Vorschau- und Veröffentlichungsregeln des Repositorys ein und liefere eine Vorschau zur Prüfung.

## 7. Prüfung und Dokumentation

Bei der Abnahme prüfen: Beide Hauptaktionen führen in die bestehenden Abläufe; die Galerie ist per Berührung und Tastatur erreichbar; die Seite bleibt bei größerer Schrift vollständig bedienbar; Sicherung laden ist erreichbar; Offline-Status und lokale Speicherung werden korrekt beschrieben; wiederkehrende Nutzer gelangen wie bisher zu ihren Events; Illustrationen und aktuelle Funktionen passen zusammen.

Dies ist eine Text- und Gestaltungsvorlage, kein Nachweis eines Tests der laufenden App. In dieser Arbeit wurden keine Repository-Dateien und keine veröffentlichten Seiten geändert.

Bei Umsetzung die geänderte Erststartansicht und die Gewichtung des Proberennens in der bestehenden Design-Änderungsliste festhalten. Die Beschreibung des Einstiegs in Steckbrief und Produktkonzept bei Bedarf nachführen. Der Funktionsumfang von Version 1 bleibt unverändert.
