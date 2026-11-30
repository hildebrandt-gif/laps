# LAPS | Entscheidungen zur technischen Grundlage

Stand: 30.11.2026 · von Michi bestätigt, Abgleich mit App 2.1 entschieden (siehe Ende). Formatnamen: „Pace Up“ (früher Pace & Pizza), „Klassisches Rennen“ (früher Normales Rennen). Kurzfassung im Projektsteckbrief (Revision 2.4); dieses Dokument enthält die Details für das Übergabe-Paket an Claude Code (dort als `docs/05_Entscheidungen_technische_Grundlage.md`).

## 1. Mehrere Läufe pro Event

Ja, die Datenstruktur soll von Anfang an zwischen Event und Lauf unterscheiden.

**Event:** Name, Datum, Veranstaltungsort, Teilnehmerliste und eindeutige Startnummern innerhalb des Events.

**Lauf:** Wettkampfformat, Strecke, Regeln, teilnehmende Personen, Wettkampfstatus, Zeitmessung, Ergebnisse und Siegerehrung.

Eine Person kann perspektivisch an mehreren Läufen desselben Events teilnehmen und behält dabei ihre Startnummer.

In V1 gibt es jedoch nur einen Lauf pro Event. Der Button „+ Lauf“ und die vollständige Verwaltung mehrerer Läufe kommen auf die Liste für später. Auch laufübergreifende Spendenabrechnungen, Einladungen und Vorlagen werden erst dann entsprechend erweitert.

Der Nutzer soll in V1 nichts von der zusätzlichen technischen Ebene bemerken.

## 2. Personen über Events hinweg

Ja, dauerhaft gespeicherte Personen sollen technisch von ihrer jeweiligen Wettkampfteilnahme getrennt werden.

Damit schaffen wir die Grundlage für spätere Stammlisten, wiederkehrende Teilnehmer und Serienwertungen.

Historische Ergebnisse und Urkunden dürfen sich durch nachträgliche Änderungen der Stammdaten nicht verändern. Deshalb werden die für das jeweilige Rennen relevanten Angaben separat gespeichert.

Eine Stammlistenverwaltung ist nicht verpflichtend. Teilnehmer müssen weiterhin direkt und unkompliziert innerhalb eines Events angelegt werden können.

Das Löschen und Anonymisieren personenbezogener Daten muss berücksichtigt werden. Die konkreten rechtlichen Anforderungen werden mit der Kanzlei geklärt.

## 3. Startnummern und QR-Codes

Startnummern werden grundsätzlich pro Event vergeben. Perspektivisch können Teilnehmer eine feste Startnummer aus der Stammliste übernehmen.

Folgende Regeln gelten:

* Automatisch vergebene Startnummern können beim Verschieben angepasst werden.
* Fest zugewiesene Startnummern bleiben unverändert.
* Bereits gedruckte Startnummern werden nur nach ausdrücklicher Bestätigung geändert.
* QR-Codes erhalten eine eindeutige LAPS-Kennzeichnung: `LAPS016` (nur Buchstaben und Ziffern, ohne Doppelpunkt, weil Bluetooth-Scanner wie eine US-Tastatur tippen und Sonderzeichen auf deutschen Tastaturen falsch ankommen können).
* Die Nummer muss einem Teilnehmer des aktuell ausgewählten Events und Laufs zugeordnet sein.

Gedruckte Startnummern und QR-Armbänder sollen wiederverwendbar bleiben. Das Risiko einer falschen Zuordnung alter Startnummern muss bei der Bedienung berücksichtigt werden. Bei wiederverwendbaren QR-Codes kann die App nicht automatisch erkennen, für welches Event sie ursprünglich ausgegeben wurden.

Die bestehenden QR-Codes aus App 2.1 sollen weiterhin unterstützt werden, sofern dies zuverlässig und ohne größeren Zusatzaufwand möglich ist. Bitte zunächst das bisherige Format prüfen.

## 4. Teilnehmerdaten

### Allgemeine Angaben

| Feld | Vorgabe |
|---|---|
| Vorname | Pflicht |
| Nachname | Optional |
| Startnummer | Automatisch, manuell änderbar |
| Geschlecht | Optional |
| Kind | Optionale Checkbox |
| Wertungsgruppe | Optional, maximal eine pro Teilnehmer |

Geschlecht, Kind und Wertungsgruppe sind voneinander unabhängig.

Wertungsgruppen können vom Veranstalter frei definiert werden. Innerhalb eines Events können mehrere Gruppen existieren, jeder Teilnehmer gehört jedoch maximal einer davon an.

Die Gesamtwertung umfasst grundsätzlich alle regulär gewerteten Teilnehmer. Weitere Wertungen werden über ein Dropdown im Leaderboard ausgewählt. Nicht verwendete Wertungskategorien werden ausgeblendet.

Eine gemeinsame Teamwertung mit zusammengefassten Leistungen mehrerer Teilnehmer bleibt auf der Liste für später.

### Kinderwertung

Kinder sind grundsätzlich reguläre Teilnehmer und erscheinen zusätzlich in einer Kinderwertung, sofern das Wettkampfformat eine Rangliste vorsieht.

Bei Pace Up erhalten Kinder eigene Strafzeiten, beeinflussen durch ihre Zeiten jedoch nicht die Strafzeiten anderer Teilnehmer. Die Strafe der Kinder misst sich an der langsamsten Kinderzeit der Runde, die der Erwachsenen an der langsamsten Erwachsenenzeit.

Bei den übrigen V1-Formaten gelten für Kinder dieselben Wettkampfregeln wie für alle anderen Teilnehmer.

Die bisherige Kinderlogik aus App 2.1 soll geprüft und entsprechend übernommen werden.

### Speicherung

Dauerhafte Stammdaten können als Vorschläge für zukünftige Events verwendet werden. Die wettkampfrelevanten Angaben werden jedoch für die jeweilige Teilnahme gespeichert, damit historische Ergebnisse unverändert bleiben.

Das gilt insbesondere für Startnummer, Geschlecht, Kind und Wertungsgruppe.

Formatspezifische Daten wie die Prognose beim Schätzlauf werden der jeweiligen Laufteilnahme zugeordnet.

### Spendenlauf

Mehrere Sponsoren pro Teilnehmer sollen möglich sein.

Je Sponsor können folgende Angaben gespeichert werden:

* Sponsorname (optional)
* Betrag pro Runde
* Alternativ ein Festbetrag
* Optionaler Höchstbetrag

Keine Adressen oder Kontaktdaten der Sponsoren. Die individuelle Spendenabrechnung ist ein wichtiger Bestandteil des Spendenlaufs und soll erhalten bleiben.

### Datenschutz und zukünftige Onlineanmeldung

In V1 werden keine E-Mail-Adressen, Telefonnummern, Geburtsdaten, Adressen oder freien Notizen von Teilnehmern erfasst.

Langfristig soll der Veranstalter einen Einladungslink teilen können, über den Teilnehmer ohne eigenes Konto direkt zu- oder absagen können. Bei einer Zusage wird die Person automatisch in die Teilnehmerliste übernommen.

Für diese spätere Onlineanmeldung sind folgende Möglichkeiten vorgesehen:

| Kontaktinformation | Standardeinstellung |
|---|---|
| E-Mail-Adresse | Optional |
| Telefonnummer | Ausgeblendet, bei Bedarf aktivierbar |
| Notfallkontakt | Ausgeblendet, bei Bedarf aktivierbar |

Der Veranstalter soll die benötigten Kontaktfelder später konfigurieren können.

Die E-Mail-Adresse kann für folgende Zwecke verwendet werden:

* Anmeldebestätigungen
* Erinnerungen an Veranstaltungen
* Änderungen von Startzeit, Treffpunkt oder Veranstaltungsablauf
* Zusendung der Startnummer und des QR-Codes
* Zusendung persönlicher Ergebnisse und Urkunden
* Nachträgliche Änderung einer Zusage oder Absage

Eine Verwendung für Werbung erfolgt nicht automatisch. Kontaktinformationen erscheinen nicht in öffentlichen Ergebnislisten.

Bei Kindern können gegebenenfalls die Kontaktdaten eines Erziehungsberechtigten verwendet werden.

Die Onlineanmeldung, Kontaktverwaltung und der Nachrichtenversand kommen auf die Liste für später. Jetzt wird dafür noch kein technisches Gerüst entwickelt.

## 5. Teilnehmerstatus

Folgende Status sollen berücksichtigt werden:

| Status | Ermittlung | Platzierung |
|---|---|---|
| Bereit | Automatisch | Noch keine |
| Im Rennen | Automatisch | Vorläufig, sofern sinnvoll |
| Pausiert | Manuell, formatspezifisch | Vorläufig gemäß Wettkampfregeln |
| Im Ziel | Automatisch | Regulär gewertet |
| Ausgeschieden | Durch Wettkampfregeln | Gemäß Wettkampfformat |
| Aufgegeben (DNF) | Manuell | Keine Platzierung |
| Nicht angetreten (DNS) | Manuell | Keine Platzierung |
| Disqualifiziert (DSQ) | Manuell | Keine Platzierung |
| Außer Wertung (a. W.) | Nur Pace Up: nach ausgesetzter Runde | Keine Platzierung, Zeiten sichtbar |

Die Status gelten pro Lauf und müssen nachvollziehbar korrigierbar sein.

Aufgegebene, nicht angetretene und disqualifizierte Teilnehmer bleiben in der vollständigen Ergebnisübersicht und im Export nachvollziehbar, erscheinen aber nicht in der Siegerehrung.

Der Grund einer Disqualifikation ist ausschließlich für die Rennleitung sichtbar.

### Status „Pausiert“

Der Status „Pausiert“ kennzeichnet eine vorübergehende Unterbrechung der Aktivität eines einzelnen Teilnehmers, ohne dass dieser den Wettkampf endgültig aufgibt.

* Die Wettkampfzeit läuft während einer individuellen Pause normal weiter.
* Der Teilnehmer kann den Wettkampf anschließend fortsetzen.
* Bereits erfasste Zeiten und Runden bleiben vollständig erhalten.
* Eine Pause darf keinen sportlichen Vorteil erzeugen.
* Der Status wird nur bei Wettkampfformaten angeboten, bei denen er einen konkreten organisatorischen Mehrwert bietet, beispielsweise bei einem Spendenlauf oder einem Rennen mit fester Dauer.

Bei Last One Standing und klassischen Distanzrennen ist keine individuelle Pausenfunktion vorgesehen. Ausnahme Pace Up (wie in 2.1): Eine Person kann Runden aussetzen und wieder einsteigen; sie steht danach „außer Wertung“ (a. W.), ihre Zeiten bleiben sichtbar. Die Funktion liegt unauffällig im Menü der Person. Reguläre Erholungspausen zwischen Runden ergeben sich aus dem jeweiligen Wettkampfablauf.

Der Status soll technisch berücksichtigt werden, aber nicht pauschal in jedem Wettkampfformat sichtbar sein. Die konkrete Bedienung wird erst umgesetzt, wenn sie im jeweiligen Arbeitspaket benötigt wird.

### Abgrenzung zur Rennpause

Eine individuelle Teilnehmerpause ist von der Pause des gesamten Rennens zu unterscheiden.

Bei einer Rennpause unterbricht die Rennleitung den gesamten Wettkampf. Die Auswirkungen auf die Zeitmessung richten sich nach den festgelegten Regeln des jeweiligen Wettkampfformats.

Beide Zustände dürfen technisch und in der Benutzeroberfläche nicht miteinander verwechselt werden.

## 6. Gleichstand und Zeitgenauigkeit

Bei einem tatsächlichen Gleichstand erhalten Teilnehmer denselben Platz. Der folgende Platz wird entsprechend übersprungen (1, 1, 3, 4).

Intern werden Zeitstempel mit der verfügbaren Auflösung in Millisekunden gespeichert. Das bedeutet nicht, dass die tatsächliche Messgenauigkeit einer Millisekunde entspricht.

Standardmäßig erfolgen Anzeige und Wertung auf ganze Sekunden. Entschieden am 30.11.2026: Zeitauflösung je Event: Beim Klassischen Rennen wählt LAPS die Vorauswahl selbst nach der Streckenlänge – bis 1 km Gesamtstrecke Zehntelsekunden (z. B. Sprints), darüber ganze Sekunden; bei der Wertung „Feste Zeit“ immer Sekunden. In den Event-Einstellungen unter „Optionen“ umstellbar; die Auswahl gilt für Anzeige, Wertung, Urkunden und Export gleichermaßen, mit dem Hinweis, dass die tatsächliche Messgenauigkeit von der Erfassungsmethode abhängt. Keine Abfrage beim Anlegen. Alle anderen Formate werten in ganzen Sekunden. Keine Hundertstel. Version 1; die Beta wertet überall in ganzen Sekunden wie 2.1.

Die Gleichstandsregeln richten sich nach dem jeweiligen Wettkampfformat:

* **Klassisches Rennen:** Gleiche gewertete Zeit ergibt gleichen Platz.
* **Rennen mit fester Dauer:** Zuerst Rundenzahl, bei gleicher Rundenzahl zählt der frühere Abschluss der letzten gültigen Runde.
* **Schätzlauf:** Gleiche absolute Abweichung von der Prognose ergibt gleichen Platz.
* **Pace Up:** Gleiche Wertungszeit einschließlich Strafzeiten ergibt gleichen Platz.
* **Last One Standing:** Bestehende Wertungslogik aus App 2.1 prüfen und übernehmen.

Die bisherigen Regeln aus App 2.1 sollen durch automatisierte Tests dokumentiert werden. Bei Widersprüchen zu diesen Vorgaben bitte vor einer Änderung nachfragen.

Keine zusätzliche Einstellung für unterschiedliche Gleichstandsverfahren.

## 7. Mehrsprachigkeit

Alle nutzerseitigen Texte werden von Anfang an zentral verwaltet. Dazu gehören auch Fehlermeldungen, Urkunden, Startnummern, Einladungen und Hinweise.

Datumsformate, Zahlenformate und Einheiten sollen später sprachabhängig dargestellt werden können.

Eigennamen wie Pace Up bleiben unverändert.

Die technische Grundlage wird jetzt geschaffen. Die englische Übersetzung selbst bleibt zunächst auf der Liste für später.

## 8. Übergeordnetes Produktprinzip: Einfachheit

**Maximale Einfachheit bei optionaler Flexibilität.**

Der einfachste Anwendungsfall muss ohne zusätzliche Konfiguration funktionieren. Erweiterte Funktionen und Einstellungen werden nur angezeigt, wenn sie relevant sind oder ausdrücklich aktiviert wurden.

Konkret bedeutet das:

* Keine Wertungsgruppen vorhanden: keine Gruppenauswahl im Leaderboard.
* Keine Kinder vorhanden: keine Kinderwertung.
* Keine Geschlechtsangaben vorhanden: keine Geschlechterwertung.
* Nur formatspezifisch relevante Einstellungen und Teilnehmerstatus anzeigen.
* Optionale Teilnehmerangaben sollen die schnelle Eingabe von Namen nicht erschweren.
* Keine verpflichtende Stammlistenverwaltung.
* Keine verpflichtenden Teilnehmerkonten.
* Keine vorzeitige Implementierung späterer Funktionen.
* Keine unnötigen Konfigurationsmöglichkeiten für Entscheidungen, die LAPS sinnvoll selbst treffen kann.

Ein einfaches Rennen unter Freunden soll weiterhin allein durch die Eingabe der Teilnehmernamen und der notwendigen Rennregeln organisiert werden können.

Bei zusätzlichen Funktionen ist stets zu prüfen:

1. Welchen konkreten Mehrwert bietet die Funktion?
2. Kann sie für andere Nutzer vollständig ausgeblendet bleiben?
3. Rechtfertigt ihr Mehrwert die zusätzliche Komplexität?

LAPS soll langfristig umfangreiche Sportveranstaltungen unterstützen können, ohne dass sich die Organisation eines einfachen Rennens kompliziert anfühlt.

**Einfachheit als Standard. Flexibilität bei Bedarf.**

## Abgleich mit App 2.1 (entschieden am 30.11.2026)

| Punkt | App 2.1 | Entscheidung |
| --- | --- | --- |
| Kinder bei Pace Up | Kinder zählen bei der langsamsten Zeit der Runde mit und erhöhen so die Strafen aller. | Getrennt: Kinder an der langsamsten Kinderzeit, Erwachsene an der langsamsten Erwachsenenzeit. Bewusste Abweichung. |
| Aussetzen bei Pace Up | Runde aussetzen, wieder einsteigen, danach „außer Wertung“. | Bleibt wie in 2.1, unauffällig im Menü der Person. |
| QR-Inhalt | `PP07` (Startnummer), `PAP003` (interne ID), `PPSTART`. | Neu `LAPS016`; die alten Codes werden weiter gelesen. |
| Gleichstand | Gleiche Wertung = gleicher Platz (1, 1, 3). | Wie 2.1. |
| Zeit | Wertung und Anzeige in ganzen Sekunden (abgerundet). | Wie 2.1, intern Millisekunden. |
| Geschlecht | Kein Feld. | Optionales Feld; Spalte erscheint, sobald „Wertungsgruppen“ eingeschaltet ist (weiblich, männlich, divers, keine Angabe). |
| Last One Standing | Wertung nach gelaufenen Runden und Ausscheidezeitpunkt. | Per Tests aus 2.1 festhalten und übernehmen. |

## Weiteres Vorgehen

Bitte diese Entscheidungen in den bestehenden Projektunterlagen berücksichtigen und insbesondere den Projektsteckbrief, das Produktkonzept, die CLAUDE.md sowie die Liste „Ideen für später“ bei Bedarf aktualisieren.

Widersprüche zur bestehenden App 2.1 oder zu bereits bestätigten Wettkampfregeln bitte kennzeichnen und vor wesentlichen Änderungen klären.

Die technische Erweiterbarkeit soll berücksichtigt werden, ohne Funktionen für spätere Versionen vorzeitig zu implementieren.

Der geplante Marktstart mit der kostenlosen Beta im Januar 2027 und der ersten Bezahlversion im Februar 2027 soll dadurch nicht verzögert werden.
