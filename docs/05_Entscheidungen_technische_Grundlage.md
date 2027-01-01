# AnyRace | Entscheidungen zur technischen Grundlage

Stand: 15.12.2026 (Reichweitenmessung mit Vercel Web Analytics; siehe „Entscheidungen vom 15.12.2026“) · davor 11.12.2026 (Gleichstand „Plätze fortlaufend“ als Voreinstellung für neue Events, „nicht angetreten“ beim Beenden; siehe „Entscheidungen vom 11.12.2026“) · davor 02.12.2026 (Gleichstand wählbar, ein Schalter für Hinweise, Kind-Markierung; siehe „Entscheidungen vom 02.12.2026“ · davor: Namensfeld, Nachmeldung, Proberennen, Eventideen; siehe „Entscheidungen vom 01.12.2026“) · von Michi bestätigt, Abgleich mit App 2.1 entschieden (siehe Ende). Formatnamen: „Pace Up“ (früher Pace & Pizza), „Classic Race“ (früher Normales Rennen). Kurzfassung im Projektsteckbrief (Revision 2.4); dieses Dokument enthält die Details für das Übergabe-Paket an Claude Code (dort als `docs/05_Entscheidungen_technische_Grundlage.md`).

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
* QR-Codes erhalten eine eindeutige AnyRace-Kennzeichnung: `AR016` (bis Teilpaket 2.10 `LAPS016`; beide werden gelesen, siehe „Umbenennung in AnyRace“; nur Buchstaben und Ziffern, ohne Doppelpunkt, weil Bluetooth-Scanner wie eine US-Tastatur tippen und Sonderzeichen auf deutschen Tastaturen falsch ankommen können).
* Die Nummer muss einem Teilnehmer des aktuell ausgewählten Events und Laufs zugeordnet sein.

Gedruckte Startnummern und QR-Armbänder sollen wiederverwendbar bleiben. Das Risiko einer falschen Zuordnung alter Startnummern muss bei der Bedienung berücksichtigt werden. Bei wiederverwendbaren QR-Codes kann die App nicht automatisch erkennen, für welches Event sie ursprünglich ausgegeben wurden.

Die bestehenden QR-Codes aus App 2.1 sollen weiterhin unterstützt werden, sofern dies zuverlässig und ohne größeren Zusatzaufwand möglich ist. Bitte zunächst das bisherige Format prüfen.

## 4. Teilnehmerdaten

### Allgemeine Angaben

| Feld | Vorgabe |
|---|---|
| Vorname | Pflicht. Standardmäßig als ein einziges Feld „Name“ angezeigt (siehe „Entscheidungen vom 01.12.2026“) |
| Nachname | Nur sichtbar, wenn im Event „Vorname und Nachname getrennt“ eingeschaltet ist; dann Pflicht für neue Einträge. Sonst leer |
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

Bei Pace Up erhalten Kinder eigene Strafzeiten, beeinflussen durch ihre Zeiten jedoch nicht die Strafzeiten anderer Teilnehmer. Die Strafe der Kinder misst sich an der langsamsten Kinderzeit der Runde, die der Erwachsenen an der langsamsten Erwachsenenzeit (Ersatzstrafe bei nur einer Person je Gruppe: siehe „Entscheidungen nach Paket 0“).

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
| Aufgegeben (DNF) | Manuell | Keine Platzierung. Ausnahme Last One Standing: Wertung nach den gültig absolvierten Runden. |
| Nicht angetreten (DNS) | Manuell; seit 11.12.2026 außerdem automatisch beim Beenden des Rennens für alle ohne jede Erfassung (siehe „Entscheidungen vom 11.12.2026“) | Keine Platzierung |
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

Bei einem tatsächlichen Gleichstand erhalten Teilnehmer denselben Platz. Der folgende Platz wird entsprechend übersprungen (1, 1, 3, 4). Seit 02.12.2026 pro Event wählbar; seit 11.12.2026 ist für neu angelegte Events „Plätze fortlaufend (1, 1, 2)“ voreingestellt (siehe „Entscheidungen vom 11.12.2026“).

Intern werden Zeitstempel mit der verfügbaren Auflösung in Millisekunden gespeichert. Das bedeutet nicht, dass die tatsächliche Messgenauigkeit einer Millisekunde entspricht.

Standardmäßig erfolgen Anzeige und Wertung auf ganze Sekunden. Entschieden am 30.11.2026: Zeitauflösung je Event: Beim Classic Race wählt AnyRace die Vorauswahl selbst nach der Streckenlänge – bis 1 km Gesamtstrecke Zehntelsekunden (z. B. Sprints), darüber ganze Sekunden; bei der Wertung „Feste Zeit“ immer Sekunden. In den Event-Einstellungen unter „Optionen“ umstellbar; die Auswahl gilt für Anzeige, Wertung, Urkunden und Export gleichermaßen, mit dem Hinweis, dass die tatsächliche Messgenauigkeit von der Erfassungsmethode abhängt. Keine Abfrage beim Anlegen. Alle anderen Formate werten in ganzen Sekunden. Keine Hundertstel. Version 1; die Beta wertet überall in ganzen Sekunden wie 2.1. Gebaut mit Teilpaket 3.5c, einschließlich der Stoppuhr: siehe „Entscheidungen vom 01.01.2027“.

Die Gleichstandsregeln richten sich nach dem jeweiligen Wettkampfformat:

* **Classic Race:** Gleiche gewertete Zeit ergibt gleichen Platz.
* **Rennen mit fester Dauer:** Zuerst Rundenzahl, bei gleicher Rundenzahl zählt der frühere Abschluss der letzten gültigen Runde.
* **Schätzlauf:** Gleiche absolute Abweichung von der Prognose ergibt gleichen Platz.
* **Pace Up:** Gleiche Wertungszeit einschließlich Strafzeiten ergibt gleichen Platz.
* **Last One Standing:** Wer als Letzte oder Letzter übrig bleibt, gewinnt allein. Unter allen anderen entscheidet nur die Zahl gültig absolvierter Runden; bei gleicher Rundenzahl derselbe Platz.

Die bisherigen Regeln aus App 2.1 sollen durch automatisierte Tests dokumentiert werden. Bei Widersprüchen zu diesen Vorgaben bitte vor einer Änderung nachfragen.

~~Keine zusätzliche Einstellung für unterschiedliche Gleichstandsverfahren.~~ Ersetzt am 02.12.2026: Der Gleichstand ist pro Event wählbar, siehe „Entscheidungen vom 02.12.2026“.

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
* Keine unnötigen Konfigurationsmöglichkeiten für Entscheidungen, die AnyRace sinnvoll selbst treffen kann.

Ein einfaches Rennen unter Freunden soll weiterhin allein durch die Eingabe der Teilnehmernamen und der notwendigen Rennregeln organisiert werden können.

Bei zusätzlichen Funktionen ist stets zu prüfen:

1. Welchen konkreten Mehrwert bietet die Funktion?
2. Kann sie für andere Nutzer vollständig ausgeblendet bleiben?
3. Rechtfertigt ihr Mehrwert die zusätzliche Komplexität?

AnyRace soll langfristig umfangreiche Sportveranstaltungen unterstützen können, ohne dass sich die Organisation eines einfachen Rennens kompliziert anfühlt.

**Einfachheit als Standard. Flexibilität bei Bedarf.**

## Abgleich mit App 2.1 (entschieden am 30.11.2026)

| Punkt | App 2.1 | Entscheidung |
| --- | --- | --- |
| Kinder bei Pace Up | Kinder zählen bei der langsamsten Zeit der Runde mit und erhöhen so die Strafen aller. | Getrennt: Kinder an der langsamsten Kinderzeit, Erwachsene an der langsamsten Erwachsenenzeit. Bewusste Abweichung. |
| Aussetzen bei Pace Up | Runde aussetzen, wieder einsteigen, danach „außer Wertung“. | Bleibt wie in 2.1, unauffällig im Menü der Person. |
| QR-Inhalt | `PP07` (Startnummer), `PAP003` (interne ID), `PPSTART`. | Neu `AR016` (bis 2.10 `LAPS016`); `LAPS016` und die Codes aus 2.1 werden weiter gelesen. |
| Gleichstand | Gleiche Wertung = gleicher Platz (1, 1, 3). | Wie 2.1. |
| Zeit | Wertung und Anzeige in ganzen Sekunden (abgerundet). | Wie 2.1, intern Millisekunden. |
| Geschlecht | Kein Feld. | Optionales Feld; Spalte erscheint, sobald „Wertungsgruppen“ eingeschaltet ist (weiblich, männlich, divers, keine Angabe). |
| Last One Standing | Wertung nach gelaufenen Runden, bei Gleichstand kleinere Gesamtzeit. | Nur Runden zählen, bei Gleichstand derselbe Platz. |

## Entscheidungen nach Paket 0 (30.11.2026)

Antworten auf die „Fragen an Michi“ aus `docs/rennlogik-2.1.md`. Wo sie von App 2.1 abweichen, ist das gewollt; die neuen Regeln bekommen in Paket 1 eigene Tests.

**1 · Wertungsauflösung.** Es zählt die eingestellte Wertungsauflösung (Sekunden oder Zehntelsekunden). Anzeige und Wertungsberechnung verwenden dieselbe Rundungslogik. Pace Up wertet in ganzen Sekunden: 9:40,9 und 9:40,0 gelten als gleich, also „nicht schneller“. Zehntelsekunden werden wie Sekunden abgerundet (bestätigt am 30.11.2026).

**2 · Strafzeit bei Pace Up.** Die dynamische Strafzeit (langsamste Zeit der Runde minus eigene Zeit) bleibt in V1 die Standardregel. Kinder und Erwachsene werden bei der Strafzeit getrennt betrachtet. Ist in einer der beiden Gruppen nur eine gewertete Person mit gültigen Vergleichszeiten vorhanden, gilt bei einer nicht gesteigerten Runde eine feste Ersatzstrafe von 30 Sekunden pro Kilometer Rundenlänge (auf ganze Sekunden gerundet; 2,19 km → 66 s). Eine frei einstellbare feste Strafzeit als Variante für alle steht auf der Liste „später“. Ergänzt am 30.11.2026: Für jede Runde zählen die Zeiten aller, die in dieser Runde regulär gewertet waren. Spätere Statuswechsel (später aufgegeben, später außer Wertung) ändern die Strafen bereits abgeschlossener Runden nicht.

**3 · Außer Wertung.** Teilnehmer außer Wertung beeinflussen keine Strafzeiten gewerteter Teilnehmer und erhalten selbst keine offizielle Platzierung. Zeiten und Runden werden trotzdem erfasst. (Abweichung von 2.1.) Ergänzt am 30.11.2026: Ab dem Wiedereinstieg bleiben Zeiten und der Vergleich „schneller / nicht schneller“ sichtbar; die Person bekommt keine Strafzeit und keine Gesamtzeit.

**4 · Kinderwertung.** Dieselben Wertungskriterien wie die Gesamtwertung, einschließlich formatspezifischer Ausnahmen. (Abweichung von 2.1.)

**5 · Last One Standing, Aufgabe.** Wie in 2.1: Auch bei freiwilliger Aufgabe werden die gültig absolvierten Runden gewertet.

**6 · Last One Standing, Gleichstand.** Ausschließlich die Anzahl gültig absolvierter Runden entscheidet. Bei gleicher Rundenzahl derselbe Platz (1, 1, 3). Die reine Laufzeit erzeugt keinen Vorteil. (Abweichung von 2.1, dort entscheidet die kleinere Gesamtzeit.) Ergänzt am 30.11.2026: Wer als Letzte oder Letzter übrig bleibt, gewinnt allein, auch wenn die vorletzte Person in der Pause aufgibt und beide gleich viele Runden haben. Der Gleichstand nach Runden gilt unter allen anderen. Wird das Rennen von Hand beendet, während noch mehrere im Rennen sind, teilen sich Personen mit gleich vielen Runden den Platz.

**7 · Drei unabhängige Sicherheitsmechanismen.**

*Doppelscanschutz:* feste Sperre von 5 Sekunden pro Teilnehmer gegen versehentliche Mehrfacherfassung. Immer aktiv, nicht abschaltbar, unabhängig von Strecke und Format. Andere Teilnehmer können währenddessen erfasst werden. Gilt für jede Erfassungsart, also auch für Antippen und Nummerneingabe.

*Scansperre bei zu frühen Rundenerfassungen:* nur bei Formaten mit wiederholter Rundenerfassung.

| Wettkampfformat | Zusätzliche Scansperre |
|---|---|
| Classic Race mit einmaligem Zieleinlauf | Nein |
| Classic Race mit mehreren Runden | Ja |
| Pace Up | Ja |
| Last One Standing | Ja, wie bei Pace Up; zusätzlich höchstens eine gültige Erfassung pro vorgegebener Runde |
| Schätzlauf | Nur bei mehreren Runden |
| Spendenlauf | Ja |

Die Sperre greift seit dem 02.12.2026 bei denselben Grenzwerten wie die Sicherheitsnachfrage (Tabelle unten; 100 m: unter 9 s · 200 m: unter 18 s · 400 m: unter 36 s · 500 m: unter 52,5 s · 1.000 m: unter 1:45), vorher bei einem rechnerischen Tempo unter 1:00 min/km. Standardmäßig an, unabhängig von Doppelscanschutz und Sicherheitsnachfrage abschaltbar (wichtig bei ungenau vermessenen Strecken). Die Scansperre betrifft nur Scans, die Sicherheitsnachfrage nur manuelle Erfassungen: Ein sehr frühes Antippen wird nachgefragt, nie gesperrt.

*Sicherheitsnachfrage bei manueller Zeiterfassung* (Antippen, Nummer eintippen):

| Strecken- bzw. Rundenlänge | Nachfrage bei Tempo unter |
|---|---|
| Bis einschließlich 400 m | 1:30 min/km |
| Über 400 bis einschließlich 1.000 m | 1:45 min/km |
| Über 1.000 m | 2:00 min/km |

Standardmäßig an, unabhängig abschaltbar. Automatische Scans erfolgen grundsätzlich ohne Sicherheitsnachfrage. Diese Grenzen ersetzen die frühere Regel „schneller als 2:30 min/km“. Wie bisher zählt der Moment der Erfassung, nicht das spätere „Ja“.

*Gemeinsame Bedienlogik von Scansperre und Sicherheitsnachfrage* (möglichst gleiche Bedienung und Gestaltung):

* Fehlerton und ein nicht blockierender Hinweis; kein Fenster, das die Erfassung aufhält. Andere Teilnehmer können jederzeit weiter erfasst werden.
* Der ursprüngliche Erfassungszeitpunkt bleibt gespeichert.
* Im Hinweis: „Trotzdem zählen“ bzw. bestätigen oder verwerfen. Eine Bestätigung gilt ausschließlich für die betreffende Erfassung; weitere zu frühe Scans werden weiterhin gesperrt, weitere ungewöhnlich schnelle manuelle Erfassungen lösen weiterhin eine Nachfrage aus (kein „nur einmal pro Runde“ mehr).
* Mehrere offene Erfassungen lassen sich nachträglich einzeln bestätigen oder verwerfen.
* Offene Erfassungen zählen noch nicht: Die Person bleibt „unterwegs“, bis bestätigt oder verworfen wird. Bei Bestätigung gilt der ursprüngliche Erfassungszeitpunkt.
* Offene Erfassungen sind immer sichtbar: Race Control zeigt einen deutlichen Zähler (z. B. „2 offen“), der zur Liste führt.
* Eine Runde oder ein Rennen lässt sich nicht abschließen, solange Erfassungen offen sind; die App fragt nach, statt ohne diese Zeiten zu werten.
* Der Hinweis bietet direkt an, den jeweiligen Mechanismus bewusst auszuschalten (z. B. bei ungenau vermessener Strecke), ohne Umweg über die Einstellungen. Keine automatische Deaktivierung nach einer einzelnen Bestätigung.
* Scansperre und Sicherheitsnachfrage bleiben unabhängig voneinander einstellbar. Der Doppelscanschutz von 5 Sekunden bleibt immer aktiv.
* Das Verhalten wird durch automatisierte Tests abgesichert.

*Einfach halten* (Ergänzung 30.11.2026): Die Anforderungen oben gelten, umgesetzt nach „Einfachheit als Standard. Flexibilität bei Bedarf.“ Scansperre und Sicherheitsnachfrage nutzen eine gemeinsame technische Grundlage und den bestehenden Erfassungsverlauf; keine zusätzlichen Verwaltungsseiten, keine unnötigen Bedienelemente. Der Zähler offener Erfassungen ist nur sichtbar, wenn es tatsächlich offene Erfassungen gibt. Verursacht die beschriebene Lösung unverhältnismäßig hohen Aufwand, vor der Umsetzung eine einfachere Alternative vorschlagen. Zuverlässige Zeitmessung und Schutz vor Datenverlust haben dabei Vorrang.

*Übergeordnet:* Alle Grenzwerte werden automatisch berechnet, keine einstellbaren Tempogrenzen. Nur für das Format relevante Einstellungen anzeigen. Fehlerhafte Erfassungen können sofort zurückgenommen und nachträglich korrigiert werden. Gesperrte Erfassungen bleiben mit ihrem ursprünglichen Zeitstempel nachvollziehbar und können nachträglich bestätigt werden. Sicherheitsmechanismen unterbrechen nie die Erfassung anderer Teilnehmer. Die Grenzwerte werden durch automatisierte Tests abgesichert und in Praxistests überprüft. **Grundprinzip: Lieber eine fehlerhafte Erfassung nachträglich korrigieren, als einen gültigen Zieleinlauf unwiederbringlich verlieren.**

**8 · Laufrichtung bei Pace Up.** Die Laufrichtung nach geraden und ungeraden Startnummern bleibt in V1 als optionale Einstellung für Pace Up erhalten, sofern sie ohne größeren Zusatzaufwand aus 2.1 übernommen werden kann (dort: ungerade beginnt im Uhrzeigersinn, gerade dagegen, nach jeder Runde Wechsel). Standardmäßig laufen alle in dieselbe Richtung; die alternative Laufrichtung muss ausdrücklich eingeschaltet werden.

**9–14 · Auffälligkeiten in 2.1.** Die sechs Vorschläge aus `docs/rennlogik-2.1.md` sind bestätigt.

## Entscheidungen vom 01.12.2026

**Name: ein Feld oder getrennt.** Die Datenablage bleibt bei zwei Feldern (Vorname, Nachname); entschieden ist, was sichtbar und was Pflicht ist.

* Standard ist ein einziges Pflichtfeld **„Name“**. Was dort eingetippt wird, steht vollständig im Feld Vorname; der Nachname bleibt leer.
* In den Event-Einstellungen unter „Teilnehmer“ gibt es den Schalter **„Vorname und Nachname getrennt“**, standardmäßig aus. Er gilt für dieses Event und wird mit „Als Vorlage speichern“ übernommen. Kein Standard in den App-Einstellungen (Liste „später“), keine Frage im Assistenten.
* Ist der Schalter an, zeigen Teilnehmerliste, Nachmeldung, Import und Stammliste zwei Felder: „Vorname“ und „Nachname“, **beide Pflicht** für neue Einträge von Hand (bestätigt am 01.12.2026). Teilnehmer, die schon vorher angelegt oder ohne Nachnamen importiert wurden, bleiben gültig; ihr Nachname lässt sich ergänzen, blockiert aber nichts.
* Leaderboard, Race Control, Urkunden, Startnummern, Einladung und Siegerehrung zeigen immer den vollen Namen (Vorname und Nachname zusammengesetzt). Diese Ansichten kennen den Schalter nicht.
* Export: bei ausgeschaltetem Schalter eine Spalte „Name“, bei eingeschaltetem „Vorname“ und „Nachname“. Import: eine Namensspalte landet in „Name“; hat die Datei getrennte Spalten, werden beide Felder gefüllt und der Schalter schaltet sich mit einem Hinweis ein.
* Wechsel ohne Verlust: Beim Einschalten wird nichts automatisch aufgeteilt; vorhandene Namen bleiben vollständig im Feld Vorname und gültig, auch ohne Nachnamen; der Nachname lässt sich von Hand ergänzen. Beim Ausschalten werden, falls Nachnamen eingetragen sind, nach einer Rückfrage Vorname und Nachname zu einem Namen zusammengefügt. Abgeschlossene Events bleiben unverändert.
* Einordnung: ein Feld „Name“ in der Beta, der Schalter in V1. Wird der Aufwand deutlich größer als ein Arbeitsblock, vor der Umsetzung melden.

**Teilnehmer nachmelden.** Das Fenster zeigt nur, was im Event eingeschaltet ist: standardmäßig „Name“ und die Startnummer; mit „Vorname und Nachname getrennt“ beide Namensfelder; mit „Wertungsgruppen“ zusätzlich Geschlecht, Kind und Wertungsgruppe. Teilnehmer, die vor dem Einschalten einer Option angelegt wurden, bleiben gültig. „Startnummer mit QR-Code gleich drucken“ ist standardmäßig aus. Der zweite Knopf heißt „Hinzufügen & nächste Person“.

**Nachmelden bei Last One Standing.** Nachmelden ist nur bis zum Start der ersten Runde möglich. Danach ist „Nachmelden“ bei diesem Format gesperrt, mit dem Hinweis „Bei Last One Standing ist Nachmelden nur bis zum Start der ersten Runde möglich.“ Es gibt bei Last One Standing kein Mitlaufen „außer Wertung“ (der Status bleibt auf Pace Up beschränkt). Von Michi bestätigt am 01.12.2026.

**Classic Race, Wertungsart „Feste Zeit“.** Die meisten Runden gewinnen. Bei gleicher Rundenzahl liegt vorn, wer die letzte gültige Runde früher abgeschlossen hat; bei gleicher Rundenzahl und gleichem Zeitpunkt (in der Wertungsauflösung) gilt derselbe Platz (1, 1, 3). Eine Runde zählt nur, wenn sie vor Ablauf der Laufzeit erfasst wird; genau zum Ablauf zählt sie noch. Erfassungen nach Zeitablauf zählen nicht, stehen aber mit ihrem Zeitpunkt im Erfassungsverlauf; „Trotzdem zählen“ hebt den Zeitablauf nicht auf. Wurde eine Runde versehentlich zu spät erfasst, lässt sie sich im Korrekturmodus nachträglich werten, indem der tatsächliche Erfassungszeitpunkt richtiggestellt wird; liegt er vor dem Ablauf, zählt die Runde, auch nach dem Rennende. Der ursprünglich erfasste Zeitpunkt bleibt nachvollziehbar. Tatsächlich nach Zeitablauf absolvierte Runden bleiben ungültig. Auch eine korrigierte oder nachgetragene Rundenzeit darf die Laufzeit nicht überschreiten. Von Michi bestätigt am 01.12.2026; Tests in `tests/neu/feste-zeit.test.ts`.

**Nachmelden im laufenden Rennen.** Classic Race: jederzeit bis zum Rennende; die Zeit zählt ab dem gemeinsamen Start. Pace Up: regulär bis zum Start der ersten Runde; danach läuft die Person ab der nächsten Runde „außer Wertung“ mit (Zeiten sichtbar, keine Strafe, keine Gesamtzeit, kein Platz, kein Einfluss auf die Strafen der anderen); läuft schon die letzte Runde, ist keine Nachmeldung mehr möglich. Last One Standing: siehe oben. Dieselben Regeln gelten, wenn „nicht angetreten“ nach dem Start zurückgenommen wird. Von Michi bestätigt am 01.12.2026; Tests in `tests/neu/nachmeldung.test.ts` und `tests/neu/nicht-angetreten.test.ts`.

**Pace Up von Hand beenden.** „Rennen beenden“ gibt es mit Rückfrage auch bei Pace Up (Abweichung von App 2.1, dort ließ sich Pace Up nicht vorzeitig beenden). Gewertet werden nur die abgeschlossenen Runden; eine laufende Runde zählt nicht, auch nicht für Personen, die in dieser Runde schon im Ziel waren. Die Erfassungen der entfallenen Runde bleiben im Protokoll und stehen im Erfassungsverlauf als „nicht gezählt“. Wer erst in der entfallenen Runde aufgehört oder ausgesetzt hat, wird mit allen gewerteten Runden gewertet. Wird in der ersten Runde beendet, gibt es keine Wertung. Nach dem Beenden startet keine Runde mehr; Korrekturen der gewerteten Runden bleiben möglich. Solange Erfassungen offen sind, lässt sich nicht beenden. Von Michi entschieden am 01.12.2026; Tests in `tests/neu/pace-up-beenden.test.ts`.

**Proberennen (ersetzt das Mini-Rennen).** Ein Proberennen ist ein normales Event mit dem Kennzeichen „Probe“ und sechs Beispiel-Teilnehmern; es nutzt dieselben Ansichten und dieselbe Rennlogik wie ein echtes Rennen, keine eigene Mini-Logik. Der Nutzer wählt nur das Format und startet. Scansperre und Sicherheitsnachfrage sind im Proberennen aus, der Doppelscanschutz bleibt. Proberennen sind in jeder Rennansicht eindeutig gekennzeichnet, lassen sich mit einem Tipp neu starten oder beenden (Beenden löscht die Daten), erscheinen nicht in „Alle Events“ und **verbrauchen nie ein Eventkontingent**, auch nicht in späteren Bezahlversionen. Beta.

**Eventideen.** Sechs fertige AnyRace-Vorlagen in Version 1 (Progressive 5, The Last Runner, Perfect Timing, Run for Good, The 100, Club Challenge). Technisch sind es Voreinstellungen im Code in derselben Form wie eigene Vorlagen (Format, Strecke, Regeln, Optionen, ohne Teilnehmer); nach dem Übernehmen ist alles änderbar. Keine Bibliothek, keine Online-Funktion.

**Nummerneingabe.** Die Länge der Eingabe richtet sich nach der höchsten Startnummer des Events (bis vier Stellen). Gezählt wird nur, wer „im Rennen“ ist; bei „schon im Ziel“, „ausgeschieden“, „nicht angetreten“ oder unbekannter Nummer erscheint ein Hinweis und nichts wird gezählt. Eine getippte, noch nicht bestätigte Nummer hat keinen Zeitpunkt; „Eingabe löschen“ leert nur das Feld, das Fenster bleibt offen und schließt nur über das ✕. Nach einer erfolgreichen Erfassung bleibt es ebenfalls offen und das Feld wird geleert.

**Offline-Status.** „Offline bereit“ erscheint erst, wenn wirklich alle nötigen Dateien auf dem Gerät gespeichert und geprüft sind (App, Schriften, Symbole, Töne, QR-Erzeugung, Druckvorlagen). Vorher steht dort „Wird für den Offline-Betrieb vorbereitet …“, bei einem Fehler „Offline noch nicht bereit“ mit dem Hinweis, die App mit Internet noch einmal zu öffnen. Nach einem App-Update gilt dasselbe für die neue Fassung; ein laufendes Rennen wird durch ein Update nie unterbrochen. Das ist für die Positionierung als zuverlässig offline nutzbare App wesentlich und wird mit einem automatisierten Test abgesichert (App laden, Netz trennen, Rennen anlegen, messen, werten, drucken).

**Status „Pausiert“.** Unverändert wie in Abschnitt 5: für Spendenlauf und Rennen mit fester Dauer vorgesehen, sofern er dort echten Nutzen hat; die Bedienung wird erst im passenden Arbeitspaket gestaltet. Jetzt keine zusätzlichen Screens.

## Entscheidungen vom 02.12.2026

Von Michi nach Prüfpunkt B entschieden (siehe auch `design/AENDERUNGEN.md`, „Rückmeldungen nach Prüfpunkt B“).

**Gleichstand wählbar.** Pro Event unter „Optionen“: **„Nächster Platz wird übersprungen (1, 1, 3)“** (gilt für Events ohne Angabe; bis 11.12.2026 auch der Standard für neue Events, seitdem ist dort „Plätze fortlaufend“ voreingestellt, siehe „Entscheidungen vom 11.12.2026“) oder **„Plätze fortlaufend (1, 1, 2)“**. Gleiche Leistung ist in beiden Fällen derselbe Platz; die Reihenfolge ändert sich nicht. Die Auswahl sitzt an genau einer Stelle der Wertung (`wertung()` in `app/src/rennlogik/rennen.ts`, `plaetzeFortlaufend`) und gilt damit einheitlich für Leaderboard, vorläufige Plätze, Siegerehrung, Ergebnisbild, Urkunden und Export sowie für alle Wertungen des Events (Gesamt, Kids, später Gruppen). Keine Frage im Assistenten, kein Standard in den App-Einstellungen. Bei Last One Standing gewinnt weiterhin allein, wer als Letzte oder Letzter übrig bleibt. Gespeichert in den Regeln des Laufs (`gleichstand`). Tests in `tests/neu/gleichstand.test.ts`.

**Ein Schalter „Hinweis bei zu schnellen Zeiten“.** Scansperre und Sicherheitsnachfrage erscheinen in der Oberfläche als ein Schalter (Optionen im Assistenten, Event-Einstellungen, Standards in den App-Einstellungen). Er schaltet beide gemeinsam; ersetzt „einzeln abschaltbar“ aus der Entscheidung vom 30.11.2026. Die Grenzwerte sind seit der Entscheidung „Gleiche Grenzwerte für Scans“ (unten) für alle Erfassungsarten gleich: je nach Strecke unter 1:30, 1:45 oder 2:00 min/km. Der Doppelscanschutz von 5 Sekunden bleibt immer an. Das Auswahlfeld in der Hinweiskarte heißt einheitlich „Bei diesem Rennen keine Hinweise mehr“ und schaltet beides aus, wirksam ab dem Schließen der Karte. In den Daten bleiben es zwei Angaben (`scansperre`, `nachfrage`); bei älteren Events mit unterschiedlichen Werten zeigt der Schalter „an“, sobald eine von beiden an ist.

**Gleiche Grenzwerte für Scans (nach Teilpaket 2.5).** Für Scans (Kamera, Bluetooth-Scanner) gelten dieselben Grenzwerte wie für Antippen und Nummerneingabe: bis 400 m unter 1:30 min/km, bis 1.000 m unter 1:45, darüber unter 2:00. Das ersetzt die Grenze von 1:00 min/km für Scans vom 30.11.2026. Grund: Bei kurzen Runden bleibt jemand im Zielbereich stehen und kommt nach 30 bis 40 Sekunden erneut ins Kamerabild; mit der alten Grenze wäre das bei 400 m ab 24 Sekunden als Runde gezählt worden. Jetzt bleibt ein solcher Scan offen (bei 400 m bis unter 36 Sekunden, bei 500 m bis unter 52,5 Sekunden, bei 1.000 m bis unter 1:45). Unverändert: Die Sperre für Scans gibt es nur bei Formaten mit wiederholter Rundenerfassung (Tabelle in Entscheidung 7), ein zu früher Scan heißt weiter „Scan zurückgehalten“, der Doppelscanschutz von 5 Sekunden bleibt immer an. Umgesetzt in `app/src/rennlogik/schutz.ts`; Tests in `tests/neu/schutz.test.ts` („kurze Runde: Wer im Zielbereich stehen bleibt …“).

**Event zurücksetzen (Teilpaket 2.6).** „Event zurücksetzen“ in den Event-Einstellungen setzt den ganzen Rennstand zurück auf „vor dem Start“: Zeiten, Runden, Korrekturen, „nicht angetreten“, „aufgegeben“ und außer Wertung. Teilnehmer (auch nachgemeldete, sie laufen danach normal in der Wertung mit), Startnummern, Regeln und Optionen bleiben. Technisch wird das Protokoll des Laufs geleert; der Rennstand steht vollständig dort. Nur nach Rückfrage, die den Eventnamen und die Folgen nennt und vorher „Sicherung speichern“ anbietet; läuft das Rennen, warnt sie ausdrücklich. „Event löschen“ genauso. Auch „Neu starten“ beim Proberennen ist ein Zurücksetzen. Tests in `tests/neu/speicher.test.ts` und `e2e/einstellungen.spec.ts`.

**Sicherung laden und Sicherung aller Events (Teilpaket 2.6, ergänzt am 03.12.2026).** Die App-Einstellungen speichern alle Events dieses Geräts als eine Datei (Art `laps-sicherung-alle`, ohne das Proberennen); die Event-Einstellungen und die Rückfragen vor „Zurücksetzen“ und „Löschen“ speichern ein einzelnes Event. Beim Laden wird jedes Event vollständig geprüft; passt eines nicht, wird die ganze Datei abgelehnt. Was es auf dem Gerät noch nicht gibt, wird sofort geladen. Gibt es ein Event schon, fragt die App **pro Event** nach: „Vorhandenen Stand ersetzen“ oder „Überspringen“ (Schließen ohne Entscheidung überspringt). Am Ende steht, was passiert ist: neu geladen, ersetzt, übersprungen. So lässt sich ein versehentlich zurückgesetztes Event aus seiner Sicherung wiederherstellen. Tests in `e2e/einstellungen.spec.ts`.

**Classic Race: jede Runde löschbar (Teilpaket 2.7, aus „Rückmeldungen nach Prüfpunkt B“).** „Alle Runden einer Person sind korrigierbar, nicht nur die letzte“ gilt auch für das Löschen. App 2.1 erlaubte beim Classic Race nur das Löschen der letzten gelaufenen Runde. Jetzt lässt sich jeder erfasste Zieleinlauf löschen; die Runde davor und die danach werden dadurch zu einer Runde, die Person hat eine Runde weniger und gilt bei fester Rundenzahl wieder als unterwegs. Zeit ändern und Umbuchen gingen schon für jede Runde. Tests: `tests/klassisches-rennen.test.js` (2.1 und neu getrennt), `e2e/ergebnis.spec.ts`.

**Ergebnis als CSV (Teilpaket 2.6; seit 04.12.2026 als Excel-Datei, siehe dort).** Aufbau wie in App 2.1 (dieselben Tests laufen gegen beide Apps): eine Zeile je Person in der Reihenfolge des Leaderboards, für Excel. Neu: Die Plätze folgen der Gleichstands-Auswahl des Events, „Nicht angetreten“ steht in der Spalte Platz, das Classic Race heißt in der ersten Zeile „Classic Race“. „Kind“ steht in keinem Export.

**Kasten „Ansage vor dem Start“ entfällt** in „Rennen bereit“; „Regeln zeigen“ bleibt. Eigene Notizen zum Event stehen auf der Liste „später“.

**Markierung „Kind“ nur mit „Wertungsgruppen“.** Ist der Schalter „Wertungsgruppen“ aus, hat die Markierung „Kind“ keine Wirkung: keine Kids-Wertung und bei Pace Up kein getrennter Vergleich von Kindern und Erwachsenen bei den Strafen. Die Markierungen bleiben gespeichert und gelten wieder, sobald der Schalter eingeschaltet wird. Bei Pace Up ist der Schalter nach dem Start gesperrt, weil er die Strafen bestimmt; bei den übrigen Formaten bleibt er frei. Umgesetzt an einer Stelle (`alsRennen` in `app/src/daten/pruefung.ts`); Tests in `tests/neu/speicher.test.ts`.

## Entscheidungen vom 04.12.2026

Von Michi nach Prüfpunkt C entschieden (siehe `design/AENDERUNGEN.md`, „Rückmeldungen nach Prüfpunkt C“).

**Höchstens ein offener Hinweis pro Person.** Wird jemand erneut erfasst, solange für sie oder ihn schon ein Hinweis offen ist („noch nicht gezählt“ oder die Sicherheitsnachfrage), entsteht kein zweiter Hinweis. Der vorhandene zählt mit („2× erfasst“) und behält die Zeit der ersten Erfassung; „Trotzdem zählen“ wertet diese erste Zeit. Gilt für Antippen, Nummer, Kamera und Bluetooth-Scanner. Der Doppelscanschutz von 5 Sekunden bleibt davor. In der Rennlogik meldet die Erfassung dafür `schon-offen` (`app/src/rennlogik/rennen.ts`); Tests in `tests/neu/schutz.test.ts`. Der Hinweis steht bei offener Kamera oder Nummerneingabe im Fenster selbst.

**„Start zurücknehmen“ nur in den ersten 30 Sekunden.** In der Oberfläche gibt es „Start zurücknehmen“ nur als kleines Symbol im Zeit-Kasten, nur in den ersten 30 Sekunden nach dem Start (bei Pace Up: nach dem Start der Runde) und nur, solange noch niemand erfasst ist und kein Hinweis offen ist; mit kurzer Rückfrage. Danach bleibt „Event zurücksetzen“ in den Event-Einstellungen. App 2.1 kannte keine Frist. Die Regel steht an einer Stelle (`kannStartZurueck`, `START_ZURUECK_MS`); Tests in `tests/neu/start-zurueck.test.ts`.

**Teilnehmer in den Event-Einstellungen vor dem Start wie im Assistenten.** Verschieben am Griff (auch mit den Pfeiltasten), Schalter „Startnummern beim Verschieben anpassen“, Hinzufügen, Entfernen, Namensliste; die Startnummer bleibt von Hand änderbar. Beim Einschalten des Schalters und vor jeder Änderung, die schon vergebene Startnummern verschiebt, fragt die App: „Startnummern ändern sich. Schon gedruckte Startnummern müssen neu gedruckt werden.“ („Ändern“ / „Abbrechen“). Nach dem Start bleibt es wie gebaut (Namen frei, neue Startnummer mit Rückfrage, kein Verschieben, Entfernen oder Hinzufügen).

**Ergebnisliste als Excel-Datei statt CSV.** Grund: Numbers auf dem iPad zeigte die CSV in einer einzigen Spalte; eine einzige CSV öffnet nicht belegbar in Excel (deutsch), Numbers und Google Tabellen gleich. Ein Knopf „Ergebnisliste exportieren“ („Excel-Datei · öffnet auch in Numbers und Google Tabellen“) speichert eine echte .xlsx, Dateiname aus Eventname und Datum des Events (ohne Datum: heute), z. B. „Lauftreff-Abend 2026-12-04.xlsx“. Inhalt wie bisher (`ergebnisTabelle` in `app/src/rennlogik/csv.ts`, gleiche Gleichstands-Auswahl): eine Spalte pro Wert, fette Kopfzeile, die beim Scrollen stehen bleibt, Zeiten als Text im angezeigten Format, Plätze, Runden und Startnummern als Zahlen. Die Datei entsteht ohne fremde Bibliothek auf dem Gerät (`app/src/app/xlsx.ts`), also auch offline. Die CSV entfällt in der Oberfläche; ihre Fassung bleibt für die gemeinsamen Tests mit App 2.1. Tests lesen die Datei mit einem unabhängigen Programm wieder ein (`tests/neu/xlsx.test.ts`, `e2e/einstellungen.spec.ts`).

**Leaderboard während des Rennens wie in App 2.1.** Die Platznummern 1, 2 und 3 stehen schon live in Gold, Silber und Bronze, ebenso im Endstand und in „Alle Runden“ (alle Formate, wo der Platz fest ist; Gleichstand = dieselbe Farbe; vorläufige Plätze mit ~ bleiben wie bisher). Bei Pace Up steht ab der zweiten abgeschlossenen Runde „▲2“ grün oder „▼1“ rot bei der Platznummer: Platz nach der letzten abgeschlossenen Runde gegenüber dem nach der Runde davor (`platzwechsel`, übertragen aus 2.1), nicht nach jedem Zieleinlauf; auch während der nächsten Runde und bei eingeschalteten vorläufigen Plätzen, nicht mehr nach dem Ende. Im Sonnenmodus sind die Farben dunkler (Kontrast mindestens 4,5:1). Nach Michis iPhone-Test: Silber als Zahl ist kühler (#A9B4C2), Bronze bleibt (#D9A273); eine zarte Fläche hat nur Platz 1 (Gold), Platz 2 und 3 nur die farbige Zahl (Michi, 04.12.2026, nach einem Versuch mit Flächen auch für Silber und Bronze). Tests in `tests/neu/ergebnis.test.ts` und `e2e/pruefpunkt-c.spec.ts`.

**Ergebnistabelle auf dem Smartphone.** Der Endstand passt ohne seitliches Wischen: rechts die Hauptzahl (Wertung, Gesamt, Runden …), die übrigen Werte klein unter dem Namen („Zeit 2:45 · Strafe – · Präzision 0:10“). Tabellen, die breiter sind als der Bildschirm („Alle Runden“, Live-Tabellen), zeigen rechts einen Verlauf und „Wischen für mehr ›“, bis man ans Ende gewischt hat.

## Entscheidungen vom 05.12.2026

Von Michi für Teilpaket 2.8 freigegeben (siehe `design/AENDERUNGEN.md`, „Pace Race für die Beta“).

**Pace Race ist das dritte Format der Beta.** Die Regeln stammen aus App 2.1 und sind dort getestet (`tests/pace-race.test.js`, läuft für beide Apps): Limit in Runde r = Startlimit − (r − 1) × Verkürzung, nie unter 1:00; genau im Limit zählt noch; beim Zielschluss scheidet aus, wer noch unterwegs ist; sind alle vorher zurück, ist die Runde sofort abgeschlossen; nach dem Zielschluss werden Erfassungen abgelehnt. Technisch ist Pace Race ein eigenes Format (`pace-race`) auf demselben Regel-Baustein wie Last One Standing (`app/src/rennlogik/formate/lastOneStanding.ts`). Last One Standing bleibt in der Beta unsichtbar.

**Drei Abweichungen von App 2.1** (`tests/neu/pace-race.test.ts`):

1. **Wertung nur nach der Rundenzahl.** Wer als Letzte oder Letzter übrig bleibt, gewinnt allein. Dahinter zählt nur die Zahl der geschafften Runden; gleiche Rundenzahl ist derselbe Platz, mit der Gleichstands-Auswahl des Events (1, 1, 3 oder 1, 1, 2). Scheiden die letzten Verbliebenen in derselben Runde aus, teilen sie sich Platz 1. In 2.1 entschied bei gleicher Rundenzahl die Summe der Rundenzeiten. Es gibt deshalb keine Gesamtzeit, auch nicht im Export.
2. **Die nächste Runde startet nur von Hand.** Kein automatischer Start im Takt in der Beta, keine Einstellung dafür.
3. **Nachmelden nur bis zum Start der ersten Runde.** Danach ist es gesperrt, mit Hinweis (wie für Last One Standing am 01.12.2026 entschieden).

**Vorschlagswerte:** Rundenlänge 1.000 m, Limit in Runde 1 8:00 (Schritte 0:30, mindestens 1:00), jede Runde 30 s kürzer (Schritte 5 s, mindestens 5 s). Proberennen: 400 m, Limit 2:00, jede Runde 0:30 kürzer.

**Zielschluss nach der Uhr der App.** Ist das Limit einer Runde abgelaufen, schließt die App die Runde von selbst. Ins Protokoll kommt der Zielschluss mit seinem eigenen Zeitpunkt (Rundenstart + Limit), nicht mit dem Moment, in dem die App ihn bemerkt: War der Bildschirm gesperrt, die App geschlossen oder eine andere Ansicht offen, wird er beim nächsten Öffnen von Race Control oder Leaderboard sofort nachgeholt, mit demselben Ergebnis. Erfassungen nach dem Limit lehnt die Rennlogik in jedem Fall ab. Ist beim Zielschluss noch eine zurückgehaltene Erfassung offen („ungewöhnlich schnell“, Scansperre), wartet der Zielschluss, bis sie bestätigt oder verworfen ist – sie zählt mit ihrem ursprünglichen Zeitpunkt und kann die Runde der Person noch retten (wie beim Ablauf der festen Zeit im Classic Race).

**Tempo zum Limit.** Überall, wo ein Limit steht, steht das nötige Tempo in min/km dabei, berechnet aus Rundenlänge und Limit. Ohne Rundenlänge entfällt es.

**Ergebnisse ohne Gesamtzeit.** Leaderboard, Siegerehrung, Endstand, Läufer-Details, Urkunde und Ergebnisbild zeigen beim Pace Race die Zahl der geschafften Runden, je Runde die Zeit mit dem Abstand zum Limit und die beste Runde – nirgends eine Gesamtzeit. Die Excel-Liste hat für Pace Race keine Spalte „Gesamtzeit“ (von Michi am 05.12.2026 entschieden); Rundenzahl, „Ausgeschieden in Runde“, Grund, je Runde Zeit und Pace und die schnellste Runde bleiben. Der CSV-Aufbau aus App 2.1 (nur noch für die gemeinsamen Tests) behält die Spalte.

**Live-Tabelle zählt die laufende Runde mit.** Im Leaderboard gilt eine Runde als geschafft, sobald die Person im Limit zurück ist – Platz und Rundenzahl ändern sich sofort, nicht erst beim Zielschluss. Die endgültige Wertung der Rennlogik (nur abgeschlossene Runden) bleibt davon unberührt; nach dem Zielschluss stimmen beide überein.

**Zieleingabe abschaltbar (alle Formate).** Pro Event zwei Schalter unter „Zieleingabe“, beide standardmäßig an: „Startnummer eintippen“ und „Kamera-Scan“ (`Optionen.nummer`, `Optionen.kamera`). Ist einer aus, fehlt der Knopf in Race Control, im Leaderboard („123“), im Korrekturmodus und im Fenster „Zieleingabe“; sind beide aus, entfällt der Kasten ganz. Antippen und der Bluetooth-Scanner sind davon unabhängig. Umschalten geht auch im laufenden Rennen; im Assistenten gibt es dazu keine Frage.

**Platz 1 ohne eingefärbte Zeile (alle Formate).** Gold, Silber und Bronze zeigen sich nur an der Platznummer – live, im Endstand und in „Alle Runden“. Die Sieger-Karte im Endstand bleibt.

**Präzisionspreis bei Pace Up immer dabei.** Die Präzisionswertung ist keine Option mehr: Es gibt keinen Schalter (`Optionen.praezision` entfällt), die Wertung erscheint in Endstand, Siegerehrung und auf der Urkunde immer. Ein gespeicherter Wert aus früheren Events oder Sicherungen wird nicht mehr gelesen – auch dort erscheint die Wertung. Die Berechnung bleibt wie in App 2.1.

### Race Control neu gestaltet (Teilpaket 2.9, von Michi am 05.12.2026 freigegeben)

Vorgabe: `design/AENDERUNGEN.md`, „Race Control neu gestaltet“. Bedienung, Regeln und Texte bleiben; die Rennlogik ist nicht berührt. Was beim Umsetzen festgelegt wurde:

**Raster aus dem Platz, nicht aus festen Zahlen.** Die App misst die Fläche der Kacheln und wählt die größte Stufe, bei der alle angezeigten Teilnehmer hineinpassen (`app/src/app/kachelraster.ts`, `tests/neu/kachelraster.test.ts`): groß (mindestens 140 × 108 px, Nummer über dem Namen), kompakt (mindestens 120 × 54 px, Nummer neben dem Namen), sonst feste 54 px Höhe und die Liste wischt. Eine Kachel ist nie schmaler als 120 px und nie höher als 220 px; bei wenigen Teilnehmern bleiben es mindestens drei Spalten. Auf dem iPad quer heißt das etwa: bis 28 groß, bis 64 kompakt; mit offenem Fenster bis 16 groß, bis 40 kompakt. Smartphone: immer zwei Spalten mit 64 px Höhe.

**Kacheln springen nie während einer Runde.** Reihenfolge nach Startnummer, wer nicht mehr im Rennen ist (ausgeschieden, aufgegeben, „läuft nicht mehr mit“, nicht angetreten), am Ende. Die Reihenfolge und – beim Filter „Alle“ – das Raster werden mit dem Start einer Runde bzw. einer Pause festgelegt und bleiben bis zu deren Ende stehen, auch über den Wechsel ins Leaderboard oder in den Korrekturmodus. Wer nachgemeldet wird, kommt ans Ende; passt die neue Kachel nicht mehr in die Fläche, wischt die Liste, statt dass alle Kacheln kleiner werden. Nur die Größe der Fläche (Fenster öffnen, Gerät drehen) baut das Raster neu. Die Festlegung lebt im Arbeitsspeicher: Nach dem Neuladen der App wird einmal neu einsortiert. Bewusste Ausnahmen: die Filter „Unterwegs“ und „Im Ziel“ (Kacheln rücken zusammen) und die Suche.

**Tippflächen bleiben bei 44 px.** Wo der Entwurf 38–42 px zeichnet (Filter, Suche, Einträge in „Zuletzt“), bleibt es bei mindestens 44 px.

**Sonnenmodus.** Flächen und Linien wie in `RaceControlNeuSonne` (unterwegs weiß mit Linie #BDB7AA, im Ziel im warmen Grund mit Linie #E3DFD6 und Nummer #B4AFA4). Die Texte bleiben bei den bisherigen Farben mit Kontrast ≥ 7 : 1, wo der Entwurf schwächere Grautöne zeigt; allein die Nummer einer Im-Ziel-Kachel ist bewusst leise.

**Kurztext auf der Smartphone-Kachel (Pace Up).** Während der Runde steht bei „nicht schneller“ nur „nicht schneller“ in Orange (von Michi am 06.12.2026 entschieden, umgesetzt mit 2.10; vorher „03:53 · Strafe“). Die Höhe der Strafe steht erst mit dem Ende der Runde fest (Regel unverändert); wer selbst die langsamste Zeit läuft, bekommt keine. In der Pause steht „03:53 · Strafe“ nur bei denen, die wirklich eine bekommen haben.

**Smartphone.** „⋯“ fasst Nachmelden, Korrekturmodus und Rennen beenden zusammen. In der Pause (Pace Up und Pace Race) liegt an der Stelle der Zieleingabe der Knopf für die nächste Runde. Sind „Startnummer eintippen“ und „Kamera-Scan“ beide aus, stehen die drei Aktionen direkt unten. Im Querformat wischt die Seite als Ganzes (kein eigenes Layout, wie bisher).

**Pause in der neuen Form** (nicht gezeichnet, aus der gebauten Pause abgeleitet). Pace Up: Kasten „Runde n abgeschlossen“ mit Pausenzeit und dem Start der nächsten Runde, darunter die Kacheln derer, die am Start stehen (Zeit der Runde in Grün, mit Strafe in Orange), daneben „Strafen in Runde n“ und „Stand nach Runde n“ (iPad hoch: darunter; Smartphone: darunter, der Kasten bleibt oben stehen), unten die Leiste mit den seltenen Aktionen. Pace Race: wie in 2.8, im neuen Raster; der Kasten „Das Limit wird kürzer“ steht in Race Control nur noch hier.

**Zieleingabe-Fenster.** Ab 1001 px Breite dockt es in Race Control neben Zeit-Kasten und Kacheln an und endet über der unteren Leiste; schmaler (iPad hoch) überlagert es wie bisher und endet ebenfalls über der Leiste; auf dem Smartphone bleibt es das Blatt von unten.

## Entscheidungen vom 06.12.2026

### Umbenennung in AnyRace (Teilpaket 2.10, von Michi am 06.12.2026 freigegeben)

Vorgabe: `design/AENDERUNGEN.md`, „Umbenennung in AnyRace (Teilpaket 2.10)“. Schriften, Farben, Bedienung und Rennlogik bleiben.

**Name an einer Stelle.** `app/src/texte/name.ts` enthält den Namen („AnyRace“), den Anfang neuer Dateinamen („anyrace“) und den Claim. Alle Texte, der Seitentitel, das Manifest und die Dateinamen beziehen ihn von dort. Kein Zusatz „by THISDAY“. Der Claim „Race day for everyone.“ steht genau einmal: beim ersten Start unter dem Logo. `tests/neu/umbenennung.test.ts` verhindert neue Fundstellen von „LAPS“ in Texten und Code (Ausnahme: das Lesen alter QR-Codes).

**Gespeicherte Daten bleiben, wo sie sind.** Kein Speichername wurde geändert: Die Datenbank im Browser heißt weiter `laps`, die Kennung in Sicherungsdateien weiter `laps-sicherung`. Neue Sicherungs- und Exportdateien heißen „anyrace-…“, alte Dateien mit „laps-…“ werden weiter gelesen. `tests/daten/stand-vor-umbenennung.json` ist ein mit dem Stand vor der Umbenennung erzeugter Datenbestand (vier Events: zwei abgeschlossen, eines startbereit, ein Pace-Up-Rennen in der Pause; erfundene Namen); Logik- und Browser-Test laden ihn und vergleichen Liste, Ergebnisse, Einstellungen des Geräts und Sicherung. Diese Datei wird nicht neu erzeugt.

**QR-Codes.** Neu gedruckt wird `AR016` (mindestens drei Ziffern), der Testcode heißt `ARTEST`. Gelesen werden weiter `LAPS016`, `LAPSTEST` und die Codes aus App 2.1 (`PP07`, `PAP003`, `PPSTART`), mit Kamera und Bluetooth-Scanner. Bereits gedruckte Startnummern bleiben damit gültig; wer ein bestehendes Event neu druckt, erhält `AR…`-Codes.

**Logo.** Die SVG-Dateien aus `design/logo/` liegen unverändert in `app/src/design/logo/` (ein Test vergleicht sie) und werden als Bild eingebunden, nicht nachgesetzt. Kopfzeile der Event-Ansichten: 34 px hoch, darunter wie bisher die Zeile mit dem Eventnamen; im Sonnenmodus die Positiv-Variante; bis 640 px Breite nur das Zeichen, der Eventname steht daneben. Erster Start: 40 px mit dem Claim darunter. Der Abstand von 8 px zur Zeile mit dem Eventnamen bleibt (von Michi am 06.12.2026 bestätigt). Das Logo mit orangem Haken steht nur in der App, und dort nur auf den Hauptansichten (nächster Absatz).

**Logo nur auf Hauptansichten** (Teilpaket 2.10a; `design/AENDERUNGEN.md`, „Logo nur auf Hauptansichten“, von Michi am 06.12.2026 entschieden). Das Logo steht nur auf Ansichten ohne Weg zurück: beim ersten Start, in „Meine Events“ und in der Kopfzeile der Event-Ansichten (Rennen bereit, Race Control, Leaderboard, Event-Einstellungen, Rennen beendet). Dort sitzt das Zeichen links bündig auf derselben Kante wie die Inhalte darunter; der Freiraum, den die SVG-Datei links mitbringt, wird dafür ausgeglichen (die Datei bleibt unverändert). Immer das ganze Logo, auch auf dem Smartphone in „Meine Events“ (dort 30 px hoch; die Marke „BETA“ und die Unterzeile entfallen im Kopf, die Beta-Kachel steht direkt darunter) und beim ersten Start; nur das Zeichen allein in der Kopfzeile der Event-Ansichten auf dem Smartphone, weil daneben der Eventname steht. Alle Ansichten mit Weg zurück zeigen kein Logo, sondern links bündig „‹ Ziel“ in einer einheitlichen Form (Baustein `ZurueckOben`) und rechts die Aktion: Assistent und „Event fertig“ („‹ Neues Event“), App-Einstellungen („‹ Meine Events“), Startnummern und Urkunden drucken („‹ Zurück“ bzw. „‹ Race Control“, „‹ Leaderboard“, „‹ Einstellungen“, je nach Herkunft; rechts steht, was die Vorschau zeigt). Die Druckseiten haben deshalb keine Event-Kopfzeile und keine Reiter mehr; der Hinweis „Proberennen“ bleibt. Fenster wie die Proberennen-Auswahl hatten nie ein Logo. Der Name steht in keiner Kopfzeile als getippter Text (Test). Bewusst belassen: Race Control auf dem Smartphone hat nach dem Entwurf von 2.9 seitlich 14 px, die Kopfzeile 16 px. Test: `e2e/umbenennung.spec.ts`, „Logo nur auf Hauptansichten“.

**Logo auf Startnummern, Urkunden und im Ergebnisbild** (`design/AENDERUNGEN.md`, „Logo auf Startnummern und Urkunden“, von Michi am 06.12.2026 entschieden). Dort steht das Logo immer einfarbig, ohne orangen Haken (`anyrace-logo-einfarbig-hell.svg`, `anyrace-logo-einfarbig-dunkel.svg`), in der Farbe der Schrift auf demselben Untergrund: auf den Bändern von Startnummer und Urkunde dunkel (die Schrift auf dem Band ist bei jeder Formatfarbe dunkel), im Ergebnisbild hell. Das gilt für Vorschau, Druck und gespeicherte Bilder und auch für die gezeichneten Startnummern und Urkunden in der App (Erster Start, Baustein „Startnummer“). Die drei orangen Streifen neben dem alten Schriftzug entfallen.

**Symbole.** `favicon.svg`, `icon-192.png`, `icon-512.png` und `apple-touch-icon-180.png` aus `design/logo/`; das maskierbare Symbol ist `anyrace-app-icon.svg` ohne runde Ecken in 512 px. Seit dem 08.12.2026 mit schwarzem Grund (siehe „Entscheidungen vom 08.12.2026“).

**Adresse.** Die App läuft unter `go.anyrace.app`; `anyrace.app` bleibt für die Webseite. Im Code, im Manifest und in den Texten steht keine feste Adresse (Test), `start_url` und `scope` sind relativ. Es gibt keinen automatischen Umzug: Der Browser speichert je Adresse getrennt; Events von der alten Vercel-Adresse lassen sich dort über „Sicherung speichern“ sichern und unter der neuen Adresse laden.

## Entscheidungen vom 07.12.2026

### Impressum und Datenschutz in der App (Teilpaket 2.11)

Vorgabe: `design/AENDERUNGEN.md`, „Impressum und Datenschutz in der App (Teilpaket 2.11)“; Texte von Michi am 07.12.2026 freigegeben (`design/rechtstexte/impressum-datenschutz.md`).

**Texte.** Impressum, Datenschutzerklärung und Kurzfassung stehen wörtlich in `app/src/texte/de/rechtliches.ts`, in der Schreibweise der Vorlage (Überschriften, fett, zwei Leerzeichen am Zeilenende für eine neue Zeile). Ein Test vergleicht sie Zeichen für Zeichen mit der Vorlage (`tests/neu/rechtliches.test.ts`). Ändert sich ein Text, wird zuerst die Vorlage geändert und freigegeben, dann die Datei in der App. Die Kontaktadresse `team@thisdaylab.com` ist die einzige Stelle der Texte, an der „thisday“ stehen darf.

**Seiten.** `#/impressum` und `#/datenschutz` sind eigene Ansichten ohne Logo. Rückweg oben links: „‹ App-Einstellungen“; wer vom Ersten Start kommt, sieht „‹ Zurück“ und landet wieder dort. Lesbarkeit: Inter 16,5 px (Smartphone 16 px), Zeilenhöhe 1,6, Textspalte höchstens 590 px (rund 70 Zeichen), Rückweg bündig über dem Text; Anschrift und Kontakt zeilenweise; E-Mail-Adresse und Telefonnummer sind Links (`mailto:`, `tel:`); dunkel und Sonnenmodus über die Farb-Tokens. Die Seiten sind Teil der App und damit offline verfügbar.

**Einstiege.** App-Einstellungen: Abschnitt „Rechtliches“ als letzter Abschnitt (auf dem iPad am Ende der rechten Spalte) mit der Kurzfassung und den Zeilen „Impressum“ und „Datenschutz“. Erster Start: unten mittig zwei kleine Textlinks.

**Zusagen der Datenschutzerklärung, geprüft am 07.12.2026.** *Seit dem 15.12.2026 (Teilpaket 2.19) misst die App die Reichweite mit Vercel Web Analytics; was davon unten abweicht, steht unter „Entscheidungen vom 15.12.2026“. Alles andere gilt weiter.* Die App enthält kein Paket für Analyse, Statistik, Werbung oder Fehlermeldungen an Dritte, auch nicht Vercel Web Analytics oder Speed Insights. Sie ruft von sich aus keine Adresse auf, weder eine fremde noch die eigene über das Laden der App hinaus; Schriften liegen in der App; der QR-Code wird auf dem Gerät gelesen; sie setzt keine Cookies. Weitergegeben wird nur, was die Rennleitung selbst über das Teilen-Menü oder als Datei weitergibt. „Feedback senden“ öffnet das Mailprogramm mit einem Betreff, der nur Version und Stand der App enthält. Abgesichert durch:
- **Wächter in jedem Browser-Test** (`e2e/hilfen.ts`, `fremdeAdressen`): Alle Tests beziehen `test` von dort. Ruft die App in irgendeinem Test eine Adresse außerhalb der eigenen auf, scheitert dieser Test. `e2e/rechtliches.spec.ts` beweist, dass der Wächter anschlägt (Abruf, Bild, Skript, Zählpixel).
- **Durchsuchen der gebauten App** (`e2e/rechtliches.spec.ts`): In `app/dist` dürfen nur die Namen `www.w3.org`, `schemas.openxmlformats.org` (Namensräume in SVG- und Excel-Dateien), `react.dev` und `bit.ly` (Verweise in Fehlertexten der Bibliotheken) vorkommen; nichts davon wird aufgerufen.
- **Quelltext** (`tests/neu/rechtliches.test.ts`): keine Analyse-Pakete, keine fremde Adresse, kein Abruf, kein Cookie, Teilen nur in `app/src/app/datei.ts`.

Kommt etwas hinzu, das diese Zusagen berührt (Konto, Sicherung im Internet, Zahlung, Statistik, Live-Link), schlagen diese Tests an. Dann zuerst Michi melden, damit die Texte angepasst werden; die Tests erst mit den neuen Texten anpassen.

**Stand der Texte.** Seit dem 07.12.2026 gilt die Erklärung für die Webseite `anyrace.app` und die App unter `go.anyrace.app`. Diese beiden Namen stehen deshalb in der Zeile „Stand“ des Textes, als Text, nicht als Verweis; der Test „keine feste Adresse“ (`tests/neu/umbenennung.test.ts`) nimmt genau diesen einen Satz aus. Ob Web Analytics und Speed Insights im Vercel-Projekt ausgeschaltet sind, prüft Michi selbst im Vercel-Konto; die Verträge sind geklärt.

### Namen entfernen (Teilpaket 2.11, von Michi am 07.12.2026 entschieden)

Vorgabe: `design/AENDERUNGEN.md`, „Impressum und Datenschutz in der App“, Zeile „Namen entfernen“. Sie löst die Zusage der Datenschutzerklärung ein: „nach dem Start kannst du ihren Namen entfernen, Zeiten und Plätze bleiben dann ohne Namen erhalten“.

- **Bedienung.** Korrekturmodus, Läufer-Details, letzte Zeile „Namen entfernen“ (unauffällig, Tippfläche 44 px), mit Rückfrage im Wortlaut der Vorgabe. Erreichbar im laufenden Rennen und nach dem Rennende. Vor dem Start bleibt es beim Entfernen der ganzen Person. Hat die Person keinen Namen mehr, fehlt die Zeile.
- **Speicher** (`speicher.nameEntfernen`): Vorname und Nachname der Teilnahme werden geleert. Die Teilnahme hängt danach an einer neuen, leeren Person (`anonymisiert`); die bisherige Person wird gelöscht, wenn keine andere Teilnahme auf sie zeigt. Damit ist die Zuordnung zur Stammliste weg. Erfassungen, Korrekturen und Startnummer bleiben unverändert.
- **Anzeige.** Statt des Namens steht „Startnummer 07“ (`nameOderNummer` in `daten/typen.ts`, Text in `texte/de/rennen.ts`). Weil `alsRennen` diesen Namen liefert, gilt das ohne weitere Sonderfälle in Race Control, Leaderboard, Läufer-Details, Siegerehrung, Urkunde, Ergebnisbild und Ergebnisliste. Auf der Urkunde entfällt die doppelte Zeile „Startnummer 07 · Format“, dort steht nur das Format. Eine neu gedruckte Startnummer zeigt die Nummer ohne Namen. In den Event-Einstellungen ist das Namensfeld leer (Platzhalter „Startnummer 07“). Auf den Kacheln (Race Control, Rundenpause, Rennen bereit) steht „ohne Namen“, weil die Nummer dort schon groß steht (`kachelName`).
- **Markierung „Kind“.** Sie wird mitgelöscht. Ausnahme: Hat das Event Wertungsgruppen, bleibt sie, weil sonst Kids-Wertung, Platz und (bei Pace Up) Strafen der Person kippen würden und die Rückfrage „Zeiten und Plätze bleiben erhalten“ zusagt. Ohne Wertungsgruppen wirkt die Markierung auf nichts (Entscheidung vom 02.12.2026). Von Michi am 07.12.2026 bestätigt.
- **Nicht geändert** werden Sicherungsdateien und Ausdrucke, die vorher erzeugt wurden.
- Tests: `tests/neu/speicher.test.ts` („Namen entfernen …“), `e2e/rechtliches.spec.ts` („Zusage der Datenschutzerklärung: Namen entfernen nach dem Start“).

### Format heißt „Classic Race“ (Teilpaket 2.13, von Michi am 07.12.2026 entschieden)

Vorgabe: `design/AENDERUNGEN.md`, „Format heißt Classic Race“. Nur der angezeigte Name ändert sich: bis 2.12 „Klassisches Rennen“, in App 2.1 „Normales Rennen“. Die interne Kennung bleibt `klassisch`, Regeln und gespeicherte Events bleiben unverändert; der Name wird beim Anzeigen aus der Kennung gebildet und steht in keiner Sicherungsdatei. Der Name wird nicht gebeugt („das Classic Race“, „beim Classic Race“, kein „Classic Races“). Wo der Name allein nicht reicht (Kachel im Assistenten, erster Start), steht darunter eine deutsche Erklärzeile. Tests: `tests/neu/umbenennung.test.ts` (kein alter Name in `app/src`, Datenbestand von vor der Umbenennung) und `e2e/umbenennung.spec.ts` (alle Ansichten, Startnummer, Urkunde, Ergebnisliste).

### Webseite für die Beta (Teilpaket 2.12, Plan von Michi am 07.12.2026 freigegeben)

Die drei Abweichungen vom Entwurf (Rundenzeiten des Beispielrennens, kleine Wertung unten links, Bildschirmfotos in Smartphone-Größe) hat Michi am 07.12.2026 bestätigt.

Vorgabe: `design/AENDERUNGEN.md`, „Webseite für die Beta“; Worte aus `design/webseite/Webseitenkonzept_und_Texte.md`, Aussehen aus `design/webseite/Main.dc.html`.

- **Technik:** fertige Dateien im Ordner `webseite/` (HTML, eine Stildatei, ein kleines Skript), kein Rahmenwerk, bei Vercel wird nichts gebaut. Eigenes Vercel-Projekt `anyrace-web` mit Root Directory `webseite`. Die App bleibt unter `go.anyrace.app`, die Webseite kommt unter `anyrace.app`.
- **Nichts von fremden Adressen:** `webseite/vercel.json` gibt dem Browser vor, nur Inhalte der eigenen Adresse zu laden (darum auch kein Stil und kein Skript direkt in der Seite). Schriften liegen als Dateien im Ordner. Keine Cookies, kein Speicher im Browser; bis Teilpaket 2.19 auch keine Statistik (seit dem 15.12.2026 zählt Vercel Web Analytics die Seitenaufrufe, siehe „Entscheidungen vom 15.12.2026“). Kommt später etwas dazu (weitere Statistik, eingebettete Inhalte, Formular), müssen zuerst die Rechtstexte angepasst werden; die Tests schlagen dann an.
- **Was aus anderen Quellen stammt,** legt `npm run webseite` ab: `/impressum` und `/datenschutz` aus `design/rechtstexte/` (dieselbe Vorlage und dieselbe Auszeichnung wie in der App), Logo, Symbole, Schriften. Ein Test vergleicht den eingecheckten Stand mit der Quelle.
- **Bilder der App:** `npm run webseite:bilder` spielt das Beispielrennen „Lauftreff-Abend“ in der echten App durch (gestellte Uhr) und speichert die Bildschirmfotos nach `webseite/bilder/`. Aufgenommen wird in Smartphone-Größe, weil das in den Bildflächen der Seite lesbar bleibt; Schritt 3 zeigt die Endstand-Tabelle mit allen sechs Gesamtzeiten.
- **Rundenzeiten des Beispielrennens** (`e2e/webseite/beispielrennen.ts`): Vorgegeben sind Andis Runden und die sechs Gesamtzeiten. Die Rundenzeiten des Entwurfs für Lena und Stefan gehen mit diesen Gesamtzeiten nach den Regeln von Pace Up nicht auf. Gewählt sind deshalb eigene Rundenzeiten, mit denen die vorgegebenen Gesamtzeiten herauskommen: Nur Clara ist in Runde 3 langsamer und bekommt 0:07 Strafe (Entwurf: 0:11); der Stand nach Runde 2 zeigt Lena mit 9:13 (Entwurf: 9:06). `tests/neu/webseite.test.ts` rechnet das mit der Rennlogik nach.
- **Kleine Wertung im Einstieg:** steht unten links am Gerät statt unten rechts, damit die gerade angetippte Kachel (Michi, 4:25) sichtbar bleibt.
- **Ablauf:** Ohne Skript und auf dem Smartphone stehen die vier Schritte mit Bild untereinander. Am Desktop macht das Skript daraus die Auswahl mit einer großen Ansicht; jeder Schritt ist dann ein echter Knopf.

### Direktlink ins Proberennen (Ergänzung zu 2.12, von Michi am 07.12.2026 entschieden)

Vorgabe: `design/AENDERUNGEN.md`, Zeilen „Schaltflächen“ und „Direktlink ins Proberennen (App)“.

- **Adressen:** `?probe` öffnet die Auswahl des Proberennens, `?probe=classic-race`, `?probe=pace-up` und `?probe=pace-race` starten sofort. In der Adresse stehen die Namen der Formate, nicht die internen Kennungen (`klassisch` gilt als unbekannt). Ein unbekannter Wert öffnet die App wie immer.
- **Einmal lesen, dann entfernen** (`app/src/app/direktlink.ts`): Der Zusatz wird beim Laden gelesen und sofort aus der Adresse genommen. Neuladen startet nicht erneut, das Icon auf dem Home-Bildschirm behält die normale Adresse.
- **Rückfrage:** Nur wenn schon ein Proberennen läuft (gestartet und nicht beendet), fragt die App „Proberennen neu starten?“ mit „Neu starten“ und „Laufendes fortsetzen“; Schließen des Fensters behält das laufende. Ein Proberennen, das noch nicht gestartet oder schon beendet ist, wird ohne Rückfrage ersetzt. Die Auswahl (`?probe`) verhält sich wie der Knopf „Proberennen starten“ in der App und fragt nicht. Der Wortlaut der Rückfrage ist von mir gewählt (`app/src/texte/de/appEinstellungen.ts`).
- **Eigene Events bleiben unberührt.** Läuft gerade ein eigenes Rennen, führt der Link trotzdem ins Proberennen und nicht von selbst zurück ins laufende Rennen; das eigene Rennen läuft weiter und steht in „Meine Events“.
- **Webseite:** „Proberennen starten“ ersetzt „Formate entdecken“; jede Formatkarte hat unten den Link in der Farbe des Formats. Das Konzept ist nachgetragen (Abschnitte 3 und 9). Dabei berichtigt: Die Formatnamen über den Karten stehen jetzt in der Farbe des Formats, wie im Entwurf (vorher grau).

## Entscheidungen vom 08.12.2026

### Erster Start überarbeitet (Teilpaket 2.14, Vorlage von Michi am 08.12.2026)

Vorgabe: `design/AENDERUNGEN.md`, „Erster Start überarbeitet (Teilpaket 2.14)“, und `design/erststart/Erststart_Texte_und_Gestaltung.md`. Nur die Erststartansicht ist geändert (`app/src/ansichten/ErsterStart.tsx`, `erster-start.css`, `app/src/texte/de/ersterStart.ts`); Rennlogik, Speicherung, Knopfziele, Direktlinks und der Einstieg für wiederkehrende Nutzer sind unverändert.

- **Texte:** wörtlich aus der Vorlage. Der Beschreibungstext ist derselbe wie auf der Webseite und beginnt seit dem Nachtrag vom 08.12.2026 in App und Webseite mit „Organisiere euren eigenen Wettkampf.“ (ohne „Lauf“ und ohne Geräte; Seitentitel und Beschreibung für Suchmaschinen der Webseite bleiben); `tests/neu/erststart.test.ts` vergleicht ihn mit `webseite/index.html` und alle Texte mit der Vorlage.
- **Vorschauen:** fünf Bezeichnungen als Reiter in der Reihenfolge Formate, Zeiten, Wertung, Startnummern, Urkunden (`design/AENDERUNGEN.md`, „Nachtrag 08.12.“; „Formate“ ist beim Öffnen gewählt), direkt anwählbar, mit Pfeiltasten, Pos1 und Ende bedienbar; Wischen auf der Karte wechselt weiter zur Nachbarvorschau. „Weiter“, die Punkte und der Zähler „1 / 5“ entfallen, weil die Reiter dasselbe leisten. Kein automatischer Wechsel. Die Karte ist in allen fünf Vorschauen gleich hoch, damit beim Wechseln nichts springt. Auf schmalen Displays scrollt nur die Reiterzeile, die gewählte Bezeichnung bleibt sichtbar.
- **Beispielrennen:** Die Bilder sind wie bisher gezeichnet (keine Bildschirmfotos), zeigen aber den Lauftreff-Abend der Webseite. Die Werte stehen in `ersterStart.ts`; der Test rechnet das Rennen mit der Rennlogik nach (Kacheln, Wertung mit Strafe für Clara) und vergleicht Startnummer (Lena, 06) und Urkunde (Andi, drei Runden) mit den Daten, die der echte Druck liefert. Wer das Beispielrennen ändert, muss beide Stellen ändern, sonst schlägt der Test an.
- **Wertung:** Spalten Runde 1 bis 3, Strafe und Gesamt, wie im Live-Leaderboard von Pace Up. Unter 330 px Kartenbreite entfällt die Spalte Runde 2, damit die Namen lesbar bleiben.
- **Startnummer und Urkunde:** Das Band trägt die Formatfarbe von Pace Up (Orange), wie der echte Druck; Gold stand für Last One Standing und entfällt. Das frei erfundene Vereinszeichen ist entfernt, weil es diese Funktion nicht gibt.
- **Hinweise:** Offline-Status mit allen drei Zuständen wie bisher (bereit, wird vorbereitet, noch nicht bereit), „Sicherung laden“ öffnet wie bisher die Dateiauswahl. Auf iPad quer und Desktop passt alles ohne Scrollen auf eine Seite.

- **Formate, geplante Formate** (`design/AENDERUNGEN.md`, „Nachtrag 08.12. (geplante Formate)“): Unter den drei Formaten und der Zeile zum Proberennen steht eine einzige gedämpfte Zeile „Bald dabei: Last One Standing, Schätzlauf, Spendenlauf.“, ohne Karten und Punkte, nicht anwählbar. Die Freie Zeitmessung wird nicht genannt. Sobald ein Format nutzbar ist, wandert es aus der Zeile nach oben. Die Webseite nennt weiterhin keine geplanten Formate. Bei 320 px Breite richten sich die drei Karten nach der Höhe ihres Textes, damit nichts angeschnitten wird.

### Startnummer: Datum in der Fußzeile (von Michi am 08.12.2026 entschieden)

Vorgabe: `design/AENDERUNGEN.md`, „Startnummer: Datum in die Fußzeile“. Das Datum steht nicht mehr im Band hinter dem Eventtitel, sondern in der dunklen Fußzeile rechtsbündig, in derselben Zeile und Schrift wie die Angabe links (Format, Strecke, Ort). Der Eventtitel hat den Platz bis zum Logo: bis etwa 23 Zeichen in voller Größe, längere Titel werden kleiner gesetzt, ab etwa 43 Zeichen am Ende mit „…“ gekürzt (vorher ab etwa 30; von Michi am 08.12.2026 so bestätigt). Wird die Fußzeile eng, kürzt sich die linke Angabe, das Datum bleibt ganz. Ohne Datum bleibt die rechte Seite leer. Das gilt für die eine Vorlage `StartnummerBlatt` (Druck in A5 und A4, Vorschau, Nachmeldung), für die gezeichnete Startnummer beim ersten Start und für das Bild der Webseite (neu erzeugt mit `npm run webseite:bilder`; die übrigen Bilder sind unverändert). Die kleine Startnummer im Assistenten und in „Event fertig“ zeigt kein Datum und bleibt, wie sie ist. Tests: `e2e/druck.spec.ts`, „Startnummer: Datum in der Fußzeile“.

### App-Icon und Favicon schwarz (Ergänzung zu 2.14, von Michi am 08.12.2026 entschieden)

Vorgabe: `design/AENDERUNGEN.md`, Zeile „App-Icon, Favicon, Home-Bildschirm“. Schwarzer Grund (`#0B0B0C`), helle Stoppuhr, oranger Haken. `node scripts/icons.mjs` legt die Dateien aus `design/logo/` unverändert in `app/public/` ab und erzeugt das maskierbare Symbol (512 px, Fläche bis in die Ecken) aus `anyrace-app-icon.svg`; das Skript erzeugte vorher noch das alte LAPS-Symbol und ist ersetzt. Die Webseite bekommt Favicon und Apple-Symbol über `npm run webseite`. Themenfarbe und Hintergrund im Manifest sowie `theme-color` in App und Webseite standen schon auf `#0B0B0C`; der Browser-Test prüft das jetzt mit. Das Vorschaubild der Webseite (`vorschau.png`) zeigt das Logo, nicht das Icon, und bleibt.

Hinweis: Wer AnyRace schon auf dem Home-Bildschirm hat, behält dort das alte Symbol, bis er das Icon entfernt und neu hinzufügt; das legt das Gerät fest.

## Entscheidungen vom 11.12.2026

Von Michi nach seinem Beta-Test entschieden (`design/AENDERUNGEN.md`, „Rückmeldungen aus dem Beta-Test (Teilpaket 2.17)“). Zwei der 14 Punkte ändern Regeln; die übrigen betreffen Bedienung und Darstellung und stehen in `PLAN.md`.

### Gleichstand: „Plätze fortlaufend (1, 1, 2)“ ist die Voreinstellung für neue Events (Nr. 3)

- **Neu angelegte Events** (auch Proberennen) bekommen „Plätze fortlaufend (1, 1, 2)“. Die Auswahl unter „Optionen“ bleibt; wer 1, 1, 3 möchte, stellt es dort um.
- **Bestehende Events und Events ohne Angabe behalten 1, 1, 3.** Alte Ergebnisse ändern sich dadurch nicht. Umgesetzt, indem der Wert beim Anlegen ausdrücklich in den Regeln des Laufs gespeichert wird (`gleichstand: 'fortlaufend'`, `GLEICHSTAND_NEU` in `app/src/rennlogik/rennen.ts`); die Wertung selbst liest weiter „ohne Angabe = 1, 1, 3“.
- Ein Formatwechsel im Event behält die getroffene Auswahl.
- Gilt wie bisher einheitlich für Leaderboard, vorläufige Plätze, Siegerehrung, Ergebnisbild, Urkunden, Export und alle Wertungen des Events (Gesamt, Kids, später Gruppen).
- Tests: `tests/neu/speicher.test.ts` („Gleichstand: Voreinstellung für neue Events“), `tests/neu/gleichstand.test.ts`.

### Wer beim Beenden keine Erfassung hat, gilt als „nicht angetreten“ (Nr. 14)

- **Regel.** Wird das Rennen beendet, gilt automatisch als „nicht angetreten“, wer keine einzige Erfassung hat. Wer mindestens eine Erfassung hat, wird gewertet wie bisher. Der Dialog „Rennen wirklich beenden?“ nennt die Zahl („12 ohne Erfassung gelten als nicht angetreten.“). Gilt auch, wenn das Rennen bei „feste Zeit“ von selbst endet.
- **Bleibt, wie es ist:** Wer vorher von Hand „aufgegeben“ („läuft nicht mehr mit“) oder „nicht angetreten“ gesetzt wurde, behält diesen Status. Abwählen vor dem Start bleibt möglich.
- **Formate mit Ausscheiden durch die Regeln (Pace Race, später Last One Standing):** Die Formatregeln gehen vor. Dort wird niemand nachträglich „nicht angetreten“; wer in Runde 1 nicht im Limit zurück war, ist nach den Regeln ausgeschieden.
- **Pace Up:** Wird in einer laufenden Runde beendet, zählt diese Runde nicht (wie bisher). Wer in ihr schon erfasst war, gilt trotzdem als angetreten.
- **Korrektur danach.** Im Korrekturmodus lässt sich der Status ändern: „Doch angetreten“ (danach z. B. eine Zielzeit nachtragen) und, im Classic Race, „aufgegeben“ für jemanden ohne Erfassung – und wieder zurück. Für alle mit Erfassung bleibt nach dem Ende alles wie bisher.
- **Alte Ergebnisse bleiben unverändert.** Die Regel hängt am Eintrag „Rennen beendet“ im Protokoll (`nichtAngetreten: true`). Rennen, die vor Teilpaket 2.17 beendet wurden, tragen dieses Kennzeichen nicht und werden gewertet wie damals. Die gemeinsamen Tests mit App 2.1 (dort gibt es die Regel nicht) laufen weiter unverändert.
- Tests: `tests/neu/nicht-angetreten.test.ts` („Nicht angetreten · beim Beenden des Rennens“), Browser-Tests in `e2e/rennen.spec.ts`.

### Auswahl der Wertung (Nr. 10, Vorbereitung für die Wertungsgruppen aus 3.2)

Leaderboard und Siegerehrung zeigen immer genau eine Wertung, voreingestellt „Gesamt“. Welche es gibt, liefert eine Liste (`wertungen` in `app/src/app/ergebnis.ts`); bis 3.2 „Gesamt“ und, mit Kids-Wertung, „Kids“; seit 3.2 auch Damen, Herren, Divers und jede Gruppe (siehe „Wertungsgruppen und Geschlecht“). Jede weitere Wertungsgruppe ist dort ein weiterer Eintrag mit ihrer Auswahl der Teilnehmer; Tabelle, Podest, Ergebnisbild und die Urkunden-Auswahl folgen ohne weitere Änderung. Gerechnet wird wie bisher (docs/05, Entscheidung 4): dieselben Kriterien und dieselbe Reihenfolge wie die Gesamtwertung, Plätze neu gezählt unter den Ausgewählten. Bis drei Einträge als Knopfreihe, darüber als Auswahlliste.

## Entscheidungen vom 15.12.2026

### Reichweitenmessung (Teilpaket 2.19, von Michi am 15.12.2026 entschieden)

Vorgabe: `design/AENDERUNGEN.md`, „Reichweitenmessung (Teilpaket 2.19)“; Text: Datenschutzerklärung Nr. 5 in `design/rechtstexte/impressum-datenschutz.md`. Werkzeug ist **Vercel Web Analytics**, ohne Cookies; kein anderer Dienst, kein Speed Insights. Einschalten in Vercel (beide Projekte) macht Michi.

**App** (`app/src/app/messung.ts`, die einzige Stelle, die das Paket `@vercel/analytics` kennt; Version fest eingetragen):
- **Nur die veröffentlichte Fassung misst.** Der Schalter wird beim Bauen gesetzt (`vite.config.ts`: `VERCEL_ENV === 'production'`). In Vorschau-Versionen, in der Entwicklung und in den Tests lädt und sendet die App nichts. Die App kennt weiterhin keine feste Adresse.
- **Aufruf der App:** einmal je Laden, automatisch. Übertragen wird als Adresse immer nur die App selbst (`…/`): Alles hinter `#` (Kennungen von Events und Personen, Wertungen) und alle Zusätze hinter `?` fallen vor dem Senden weg (`beforeSend`). Einzige Ausnahme ist der Direktlink der Webseite (`?probe`, `?probe=pace-up` …): Die App nimmt ihn zwar sofort aus der Adresse, der Aufruf wird aber mit ihm gezählt. Die einzelnen Ansichten der App werden nicht gezählt; für Vercel ist die App eine Seite.
- **Genau drei Zählpunkte, jeweils nur mit dem Format** (`classic-race`, `pace-up`, `pace-race`; Schreibweise wie in den Adressen der Webseite):
  - „Proberennen gestartet“: sobald ein Proberennen angelegt ist (Auswahl in der App oder Direktlink).
  - „Event angelegt“: sobald der Assistent das Event anlegt (Schritt 1, „Weiter“), mit dem dort gewählten Format. Ein späterer Formatwechsel, ein Abbruch oder eine geladene Sicherung zählen nicht.
  - „Rennen beendet“: sobald das Rennen eines eigenen Events endet, von Hand oder von selbst. **Ein beendetes Proberennen zählt nicht** (es wurde beim Start gezählt), damit die Zahl echte Rennen zeigt.
- **Offline:** Ohne Netz wird nichts gesendet, nichts gesammelt und nichts nachgereicht. Wird die App ohne Netz geöffnet, fragt sie das Mess-Skript gar nicht erst an; kommt das Netz in derselben Sitzung zurück, beginnt die Messung mit dem Aufruf.
- **Stört nie:** Gezählt wird nach dem Speichern, ohne Warten; jeder Fehler wird verschluckt, es gibt keinen Hinweis.
- **Was das Mess-Skript von Vercel tut** (gelesen am 15.12.2026): Es kommt von der eigenen Adresse (`/_vercel/insights/script.js`) und sendet nur dorthin. Es setzt kein Cookie und schreibt nichts auf das Gerät, solange die App niemanden zuordnet (`identify`, `group`, `enableCookie` ruft die App nie auf). In ferngesteuerten Browsern schaltet es sich selbst ab; im Test läuft deshalb ein Nachbau (`e2e/messSkript.ts`).
- Im fertigen Programm stehen durch das Paket zwei fremde Namen, die nie aufgerufen werden: `vercel.com` (Verweis in einem Fehlertext) und `va.vercel-scripts.com` (Entwickler-Skript; die App stellt das Paket fest auf „senden“). Der Wächter in jedem Browser-Test schlüge an, würde eine der beiden je aufgerufen.

**Webseite** (`webseite/messung.js`, auf allen drei Seiten eingebunden): misst nur unter `anyrace.app` und `www.anyrace.app`, sonst lädt und sendet sie nichts. Gezählt werden nur Seitenaufrufe; übertragen wird die Seite ohne Zusätze hinter `?` oder `#`. Die Vorgabe der Seite (`webseite/vercel.json`) erlaubt dafür zusätzlich `connect-src 'self'`: Senden nur an die eigene Adresse.

**Texte:** Datenschutzerklärung und Kurzfassung in der Fassung vom 15.12.2026 stehen wörtlich in App und Webseite. Andere Stellen, die „keine Auswertung“ zusagen, gibt es nicht (geprüft: Webseite mit den häufigen Fragen, Erster Start, Meine Events, App-Einstellungen); „Ohne Konto“ und „Die Renndaten bleiben auf deinem Gerät“ stimmen weiter.

**Abgesichert durch:** `tests/neu/messung.test.ts` (Schalter, drei Zählpunkte nur mit Format und nur an drei Stellen im Code, Adresse, offline, stört nie) · `tests/neu/rechtliches.test.ts` und `tests/neu/webseite.test.ts` (Texte wörtlich; genau ein Analyse-Paket; unter welchen Adressen die Webseite misst) · `e2e/messung/` (die App, gebaut wie die veröffentlichte Fassung: was bei eigenem Event, Proberennen, Direktlink, offline und bei fehlendem Mess-Skript übertragen wird) · `e2e/webseite/messung.spec.ts` · der Wächter in `e2e/hilfen.ts` lässt jeden anderen Browser-Test scheitern, wenn die Test-Fassung misst.

Kommt ein weiterer Zählpunkt, eine weitere Angabe oder ein anderer Dienst dazu, zuerst Michi melden: Die Datenschutzerklärung nennt genau diese drei Zählpunkte „jeweils nur mit dem Wettkampfformat“.

### Last One Standing (Teilpaket 3.1, Paket 3 von Michi am 15.12.2026 freigegeben)

Die Wertungsregeln stehen oben (Abschnitt 6, „Entscheidungen nach Paket 0“ Nr. 5 und 6, Nachmelden vom 01.12.2026) und sind seit Paket 1 getestet; der Baustein ist derselbe wie beim Pace Race, nur mit festem Limit. **Die Formatregeln gehen vor:** Niemand wird beim Beenden nachträglich „nicht angetreten“, und bei gleicher Rundenzahl gilt derselbe Platz, gleich welche Einstellung „Bei Gleichstand“ hat. Neu in 3.1:

- **Vorschlagswerte (von Michi entschieden):** neues Event 1.000 m, alle 8 Minuten; Proberennen 400 m, alle 3 Minuten. Die „Zeit pro Runde (Startabstand)“ ist das Limit jeder Runde, mindestens 1:00.
- **Start im Takt** (Option „Nächste Runde automatisch starten“, Standard an; aus: Start von Hand wie beim Pace Race). Der Zielschluss einer Runde ist zugleich der Start der nächsten. Beides kommt nach der Uhr der App und wird mit dem **geplanten Zeitpunkt** eingetragen, nicht mit dem Moment, in dem die App es bemerkt (von Michi entschieden: gilt auch bei gesperrtem Gerät, wie beim Zielschluss). Die Regel steht als reine Funktion in `rennlogik/automatik.ts`; die Oberfläche führt nur aus, was sie nennt.
- **Nachholen (eigene Entscheidung):** War die App beim geplanten Start gesperrt oder geschlossen, wird der Start rückwirkend nachgeholt, solange die geplante Runde noch läuft. Ist schon eine ganze Runde verstrichen, startet nichts von selbst; die Rennleitung startet von Hand und sieht den Hinweis dazu. (App 2.1 holte nur bis zu einer Minute nach.) Eine zurückgehaltene Erfassung hält Zielschluss und Start auf, bis sie entschieden ist.
- **„Start anhalten“ (eigene Entscheidung):** hält nur den Start der nächsten Runde an und steht als Eintrag `start-halt` im Protokoll (bleibt also nach Neuladen und in der Sicherung erhalten). „Wieder automatisch starten“ geht, solange der geplante Zeitpunkt noch bevorsteht. Danach startet die Rennleitung von Hand; die folgende Runde kommt wieder von selbst. „Start zurücknehmen“ hält den Start ebenfalls an, damit die Runde nicht sofort wieder startet. Ein angehaltener Start bleibt angehalten, auch wenn Halt und Start der Uhr im selben Moment eintreffen.
- **Kein Start von Hand vor dem Takt** (wie App 2.1): Solange der automatische Start bevorsteht, gibt es statt „Runde n starten“ den Knopf „Start anhalten“.
- **Signale (eigene Entscheidung):** kein bildschirmfüllender Countdown beim Start im Takt (die Erfassung muss bis zum Zielschluss bedienbar bleiben). Die große Uhr zählt herunter, die letzten 3 Sekunden ticken, dann das Startsignal. Wird der Start mehr als 2 Sekunden später nachgeholt, bleibt der Ton aus und es erscheint „Runde n läuft seit … · Start nachgeholt“.
- **Ausgeschiedene:** Wer vor der laufenden Runde ausgeschieden ist (oder nicht angetreten), steht in Race Control nicht mehr bei den Kacheln („Alle“ sind die Kacheln der Runde). Wer in der eben beendeten Runde ausschied, bleibt bis zum nächsten Start sichtbar. **Von Michi am 17.12.2026 geändert (Prüfpunkt D), gilt genauso für Pace Race:** Sobald jemand ausgeschieden ist, steht „Ausgeschieden n“ als vierter Filter neben „Im Ziel“ (Alle · Unterwegs · Im Ziel · Ausgeschieden) und zeigt alle, die nicht mehr im Rennen sind – auch aus früheren Runden; der frühere Knopf „Ausgeschiedene einblenden (n)“ entfällt. Passt die Filterreihe nicht in die Breite (Smartphone, iPad hoch), lässt sie sich seitlich wischen; Suche, „Startnummer“ und „Kamera“ bleiben stehen, der angetippte Filter rückt ganz ins Bild.
- **Ergebnis:** wie beim Pace Race nach Rundenzahl. Weil das Limit gleich bleibt, entfällt „Limit in der letzten Runde“; auf der Urkunde steht stattdessen der Startabstand.
- **Erster Start, Webseite, Direktlink (von Michi am 15.12.2026 entschieden):** Last One Standing steht als viertes Format in der Vorschau „Formate“ und auf der Webseite; „Bald dabei“ nennt nur noch Schätzlauf und Spendenlauf. `?probe=last-one-standing` startet das Proberennen. Texte in `design/AENDERUNGEN.md` (Nachträge 15.12.) und in den beiden Vorlagen.
- **Reichweitenmessung:** Die drei Zählpunkte nennen das Format als `last-one-standing` (von Michi am 15.12.2026 entschieden: jedes neue Format mit seiner Kennung).

**Abgesichert durch:** `tests/neu/last-one-standing.test.ts` (Takt, Nachholen, Anhalten, Formatregeln) · die gemeinsamen Tests aus App 2.1 für beide Apps · `e2e/last-one-standing.spec.ts` (Anlegen, Proberennen, ganzes Rennen, Bildschirmsperre, Neuladen ohne Netz, Option aus).

### Wertungsgruppen und Geschlecht (Teilpaket 3.2, Paket 3 von Michi am 15.12.2026 freigegeben)

Grundlage: Abschnitt 4 oben (höchstens eine Gruppe pro Person, als Liste gespeichert), `design/AENDERUNGEN.md` Nr. 3 und 4, „Auswahl der Wertung“ vom 11.12.2026. Alles hängt am Schalter „Wertungsgruppen“: Ist er aus, wirken Geschlecht, Gruppe und „Kind“ nicht und stehen nirgends, bleiben aber gespeichert.

- **Daten:** Die Gruppen stehen am Event (`gruppen`: Kennung und Name), in der Reihenfolge, in der sie angelegt wurden. An der Teilnahme stehen `geschlecht` (`w`, `m`, `d` oder keine Angabe) und `gruppen` (Liste von Kennungen; die Bedienung vergibt höchstens eine). Umbenennen ändert deshalb keine Teilnahme. Beides ist optional und unabhängig von „Kind“; Strafen bei Pace Up richten sich weiter nur nach „Kind“.
- **Eintragen:** im Assistenten (Spalten „Geschlecht“, „Wertungsgruppe“, „Kids“), in den Event-Einstellungen (zweite Zeile je Person) und bei der Nachmeldung. Auch während und nach dem Rennen änderbar; die Wertungen rechnen sofort neu (eigene Entscheidung, wie beim Namen).
- **Kasten „Wertungsgruppen“** (von Michi entschieden: umbenennen und löschen dort): „+ Neue Gruppe“, Name antippen zum Umbenennen, „✕“ löscht nach Rückfrage und setzt die Personen auf „keine“. In der Zeile einer Person legt „+ Neue Gruppe …“ eine Gruppe an und trägt die Person gleich ein.
- **Gruppenname (eigene Entscheidung):** höchstens 24 Zeichen; nicht leer und nicht gleich einer vorhandenen Wertung des Events (andere Gruppe, „Gesamt“, „Kids“, „Damen“, „Herren“, „Divers“; Groß- und Kleinschreibung egal), damit in der Auswahl nie zwei Wertungen gleich heißen.
- **Auswahl der Wertung:** Gesamt, Kids, Damen, Herren, Divers, dann die Gruppen in ihrer Reihenfolge; nur, wozu es mindestens eine Person gibt. Die Kids-Wertung steht deshalb erst da, wenn ein Kind markiert ist (vorher: sobald der Schalter an war). Jede Wertung zählt ihre Plätze neu, mit denselben Kriterien und derselben Gleichstands-Regel wie die Gesamtwertung, und hat darüber ihr eigenes Podest in der Siegerehrung; Ergebnisbild und Urkunden-Auswahl gelten für die gewählte Wertung.
- **Urkunde (von Michi entschieden):** Gesamtplatz wie bisher; darunter je eine Zeile für Platz 1 bis 3 in Kids-, Geschlechter- und Gruppenwertung („Damen-Wertung: 2. Platz“, „Wertung Jugend: 1. Platz“). Wer in der Gesamtwertung nicht auf dem Podest steht, bekommt den ersten Podestplatz einer eigenen Wertung groß, die übrigen als Zeile (wie bisher bei der Kids-Wertung). Mit „Platzierung: Keine“ entfallen die Zeilen.
- **Excel-Datei:** hinter „Name“ die Spalten „Geschlecht“ und „Wertungsgruppe“, am Ende je Wertung „Platz <Wertung>“; jeweils nur, wenn es Angaben gibt. Ohne Angaben bleibt die Datei, wie sie war.
- **Sicherung und Löschen:** Die Sicherung enthält Gruppen und Angaben; unbekannte Werte werden beim Einlesen abgelehnt. „Namen entfernen“ lässt Geschlecht und Gruppe stehen, wenn das Event Wertungsgruppen hat (wie bei „Kind“), weil sonst Plätze und Wertungen alter Ergebnisse kippen würden; „Person löschen“ entfernt alles.

**Abgesichert durch:** `tests/neu/wertungsgruppen.test.ts` (Gruppen, Angaben, Schalter, Sicherung, Auswahl, Podest, Urkunde, Excel) · `e2e/wertungsgruppen.spec.ts` (Assistent, Kasten, Event-Einstellungen, Nachmeldung, Siegerehrung je Wertung, Urkunde, Excel-Datei).

## Entscheidungen vom 16.12.2026

### Schätzlauf (Teilpaket 3.3, Plan von Michi am 16.12.2026 freigegeben)

Grundlage: `design/AENDERUNGEN.md` („Schätzlauf: Regeln und Screens“ mit den Nachträgen vom 15.12.), Vorlagen in `design/paket3/schaetzlauf/`, Abschnitt 6 oben. Kein Format aus App 2.1; gemessen wird über den Baustein des Classic Race (eine Strecke, ein gemeinsamer Start, ein Zieleinlauf), gewertet wird die Abweichung.

- **Regeln:** Abweichung = gelaufene Zeit minus Prognose, in der Wertungsauflösung (ganze Sekunden). Für den Platz zählt der Betrag: −0:04 und +0:04 sind gleich gut und teilen sich den Platz; wie danach weitergezählt wird, bestimmt die Gleichstands-Einstellung des Events (neue Events 1, 1, 2; mit „Platz überspringen“ 1, 1, 3; von Michi am 16.12.2026 bestätigt, das „1, 1, 3“ in der Freigabe war veraltet). Wer keine Prognose hat, läuft außer Wertung („a. W.“): mit Zeit, ohne Platz. Die „Schnellste Zeit“ ist eine Auszeichnung unter allen im Ziel, auch ohne Prognose; teilen sich mehrere die Zeit, stehen alle Namen da.
- **Zwei Arten** (`regeln.schaetzung`): „Eigene Prognose“ (Voreinstellung) oder „Gleiche Zielzeit für alle“ (`regeln.zielzeitSek`); dann gibt es keine Prognosen je Person.
- **Daten:** Die Prognose steht an der Teilnahme (`prognoseSek`) und ist bis zum Start frei änderbar (Assistent, Event-Einstellungen, Fenster „Prognosen“, Nachmeldung). Ab dem Start ist sie gesperrt; eine Korrektur ist dann ein Protokoll-Eintrag (`prognose`, für die gemeinsame Zielzeit `zielzeit`), damit nachvollziehbar bleibt, was wann geändert wurde. Eingabe als Minuten und Sekunden („27:30“), ab einer Stunde als „75:00“, gezeigt als „1:15:00“.
- **Start mit fehlender Prognose:** Fenster „Eine Prognose fehlt“: nachtragen, „nicht angetreten“ setzen oder ohne Prognose (außer Wertung) starten.
- **Verdeckt:** Im Rennen zeigen Race Control und Leaderboard keine Uhr und keine Zeit, auch nicht in „Zuletzt“, in Meldungen und in den Läufer-Details; das Leaderboard ist eine Liste nach Startnummer mit „unterwegs“ / „✓ im Ziel“. Der Knopf „Zeiten zeigen“ blendet Uhr, Prognose und gelaufene Zeit ein, Abweichung und Plätze nie. Er ist ein reiner Anzeige-Zustand und wird nicht gespeichert: Nach dem Neuladen und bei jedem neuen Rennen ist wieder alles verdeckt. **Ausnahme Korrekturmodus:** Dort stehen die Zeiten immer, sonst ließe sich nichts korrigieren.
- **Nachmeldung nach dem Start (von Michi entschieden):** bei „Gleiche Zielzeit für alle“ normal gewertet, die Zeit zählt ab dem gemeinsamen Start; bei „Eigene Prognose“ außer Wertung, bis eine Prognose im Korrekturmodus nachgetragen ist.
- **Rennende:** wie beim Classic Race beendet, sobald alle im Ziel sind oder „Rennen beenden“ bestätigt wurde (Zählpunkt, „nicht angetreten“ wie in 2.17). Die Auflösung ist ein eigener Schritt danach. (Der Plan nannte „Auflösung starten“ als Rennende; so bleibt das Beenden in allen Formaten gleich, und vor der Auflösung sind Korrekturen möglich.)
- **Auflösung:** Der Stand steht am Lauf (`aufloesung.bisPlatz`: aufgedeckt sind alle Plätze ab diesem; 1 = aufgelöst) und übersteht das Neuladen: Es geht beim selben Platz weiter. Aufgedeckt wird von hinten nach vorn, Platz für Platz, geteilte Plätze zusammen; „Einen Platz zurück“ und „Alle zeigen“ gibt es jederzeit, „Alle auf einmal zeigen“ überspringt das Aufdecken. Wer keinen Platz hat, steht von Beginn an da. Platz für Platz gilt für die Gesamtwertung; die übrigen Wertungen stehen danach über die Auswahl „Wertung“ bereit.
- **Erst nach der Auflösung:** Sieg in „Meine Events“, Urkunden, Ergebnisbild und Excel-Datei; vorher würden sie Zeiten und Plätze verraten. „Rennen zurücksetzen“ löscht auch den Stand der Auflösung.
- **Ergebnis:** Überschrift „… gewinnt!“, Podest mit Abweichung, Karte „Schnellste Zeit“; Endstand mit Prognose, Gelaufen, Abweichung (Smartphone: „29:00 → 28:56“ in einer Spalte). Abweichung null: „±0:00“, Urkunde „Punktlandung“. Drei Urkunden-Arten (mit Platz, ohne Prognose, bei gemeinsamer Zielzeit), eigenes Ergebnisbild, Excel-Datei mit Prognose bzw. Zielzeit, Gelaufen und Abweichung.
- **Smartphone und iPad hoch (eigene Entscheidung, von Michi bestätigt):** Der Knopf „Platz n aufdecken“ steht fest am unteren Rand, damit er ohne Scrollen mit einer Hand erreichbar ist (in der Vorlage rutscht er unter den sichtbaren Bereich). Mit dem letzten „Platz aufdecken“ und mit „Alle zeigen“ springt die Seite nach oben, damit „… gewinnt!“ zu sehen ist.
- **Proberennen (von Michi am 16.12.2026 entschieden):** 200 m mit kurzen Prognosen (Mia 0:30, Noah 0:20, Lina 0:45, Paul 0:35, Ella 0:25, Finn ohne), damit man beim Ausprobieren wirklich schätzen kann. Das Ergebnis der Vorlage (Lina −0:04 …) bleibt in Tests und Bildschirmfotos, mit vorgegebenen Zeiten.
- **Erster Start und Webseite (Texte von Michi, 16.12.2026):** Der Schätzlauf steht als fünftes Format in der Vorschau „Formate“ und als fünfte Formatkarte (Lila) auf der Webseite, mit Link `?probe=schaetzlauf`; „Bald dabei“ nennt nur noch den Spendenlauf. Anordnung ohne Lücke: auf der Webseite ab zwei Spalten Classic Race über die ganze Breite, darunter zwei mal zwei (eigene Entscheidung zur Umsetzung); in der App eine Liste, alle fünf Vorschauen dafür etwas höher. Wortlaut in `design/AENDERUNGEN.md` (Nachträge 16.12.).
- **Sicherung:** enthält Prognosen, Art, Zielzeit und den Stand der Auflösung; unsinnige Werte werden beim Einlesen abgelehnt.

**Abgesichert durch:** `tests/neu/schaetzlauf.test.ts` (Regeln, Gleichstand, Korrekturen im Protokoll) · `tests/neu/schaetzlauf-ansichten.test.ts` (verdeckt und gezeigt, Auflösung Platz für Platz, Gleichstand −0:04 / +0:04, Endstand, Urkunden, Excel) · `tests/neu/schaetzlauf-speicher.test.ts` (Prognosen, Nachmeldung, Neuladen während der Auflösung, Sicherung) · `e2e/schaetzlauf.spec.ts` (ganzes Rennen auf allen vier Geräten, Proberennen, Sprung nach oben) · `tests/neu/webseite.test.ts`, `tests/neu/erststart.test.ts`, `e2e/webseite/seite.spec.ts` (fünf Formate, Karten ohne Lücke).

## Entscheidungen vom 24.12.2026

### Spendenlauf (Teilpaket 3.4, Plan von Michi am 24.12.2026 freigegeben)

Grundlage: `design/AENDERUNGEN.md` („Spendenlauf: Regeln und Screens“ mit den Nachträgen vom 24.12.), Vorlagen in `design/paket3/spendenlauf/`. Kein Format aus App 2.1; gemessen wird über den Baustein des Classic Race mit fester Zeit (jede Erfassung eine Runde, Schlusssignal, Schutz gegen doppelte Erfassung, Korrekturmodus, Nachmeldung).

- **Regeln:** Jede Erfassung zählt eine Runde. „Feste Zeit“ (Voreinstellung, 30 Minuten): Nach dem Schlusssignal zählt nichts mehr, genau zum Signal zählt noch. „Bis ich beende“ (`dauerSek` 0): Die Uhr zählt hoch, es gibt kein Schlusssignal, Ende über „Rennen beenden“. Es gibt keine Plätze und keinen Gleichstand; die Reihenfolge ist überall die der Startnummern. Wer aufgibt, behält Runden und Betrag.
- **Sponsoren:** stehen an der Teilnahme (`sponsoren`: Kennung, Name, Art, Betrag in Cent, bei „pro Runde“ auf Wunsch ein Höchstbetrag), beliebig viele je Person. Der Name ist freiwillig und höchstens 40 Zeichen lang; ein Sponsor ohne Namen heißt auf der Abrechnung „Sponsor 1“. Beträge von 0,01 € bis 9.999,99 €; Zeilen ohne Betrag werden nicht gespeichert. Sponsoren sind nie gesperrt: eintragen und ändern geht vor, während und nach dem Lauf, jede Änderung wirkt sofort auf alle Summen. Gespeichert werden nur die Vereinbarungen; Summen werden immer aus Sponsoren und Runden berechnet.
- **Rechnung auf Cent:** „pro Runde“ = Betrag × Runden, höchstens der Höchstbetrag; „fest“ = der Betrag, unabhängig von der Rundenzahl. **Der Festbetrag zählt ab der ersten Runde** (von Michi mit dem Plan bestätigt): Wer keine Runde hat, bringt 0 € und gilt beim Beenden wie überall als „nicht angetreten“; eine nachgetragene Runde im Korrekturmodus korrigiert das. „9 Sponsoren“ zählt die Einträge (derselbe Opa bei zwei Personen zählt zweimal); nicht Angetretene zählen nicht mit.
- **Spendenziel:** freiwillig, in ganzen Euro (`regeln.spendenzielCent`). Ohne Ziel gibt es keinen Balken; über dem Ziel bleibt der Balken voll.
- **Keine Beträge einzelner außerhalb der Abrechnung:** Was eine Person erlaufen hat und wer ihre Sponsoren sind, steht nur im Sponsoren-Fenster, in der Sponsorenliste der Event-Einstellungen, in Spendenliste und Abrechnung und in der Excel-Datei. Race Control, Leaderboard, Läufer-Details, Abschluss, Dankes-Urkunde, Ergebnisbild und „Meine Events“ zeigen nur gemeinsame Summen (gesamt und je Gruppe). Mit Tests abgesichert.
- **Gruppen:** Klassen oder Teams sind Wertungsgruppen; je Gruppe gibt es die Summe an Runden und Spenden. Beim Spendenlauf gibt es in der Teilnehmerliste nur die Gruppe, kein „Kind“ und kein Geschlecht; ohne Wertungsgruppen entfallen der Kasten „Je Gruppe“ und die Auswahl im Leaderboard.
- **Wortwahl (von Michi mit dem Plan bestätigt):** überall neutral „Teilnehmende“ und „Gruppe“ statt „Kinder“ und „Klasse“, weil das Format auch für Vereine und Firmen gedacht ist. Die Fußzeile der Spendenliste heißt deshalb „Nur für den Veranstalter. Nicht aushängen.“
- **Abschluss statt Siegerehrung:** „Gemeinsam erlaufen“ mit Summe, Stand zum Ziel, Runden, Distanz, Teilnehmenden und den Summen je Gruppe; von dort „Abrechnung drucken“, „Dankes-Urkunden“ und „Ergebnis teilen“.
- **Abrechnung:** zuerst die Spendenliste (alle nach Startnummer mit Runden, Zahl der Sponsoren und Betrag, Summe, Kästen je Gruppe; so viele Seiten wie nötig), danach je Person mit Sponsor ein Blatt, zwei pro A4 mit Schnittlinie (Sponsor, Vereinbarung, Betrag, Summe). Wer mehr als fünf Sponsoren hat, bekommt ein ganzes A4; diese Blätter stehen am Ende. Ohne Sponsor und für nicht Angetretene gibt es kein Blatt. Als Druck, als PDF und als Excel-Datei (eine Zeile je Sponsor, Beträge als Zahlen). Verfügbar nach dem Ende des Laufs.
- **Technik der Blätter (eigene Entscheidung zur Umsetzung):** Spendenliste, Abrechnung und Aushang werden einmal als Liste gesetzter Teile berechnet (`app/src/app/blatt.ts`, `abrechnung.ts`) und von zwei schlanken Zeichnern dargestellt: als SVG für Vorschau und Druck, als Bild für PDF und Teilen. So gibt es ein Layout statt zwei, und es lässt sich ohne Browser testen.
- **Dankes-Urkunde:** für alle gleich aufgebaut: eigene Runden und Distanz, die gemeinsame Summe und „Danke!“. Kein Platz, kein Betrag der Person; die Auswahl „Platzierung“ entfällt. Bei „Bis ich beende“ steht statt der festen Laufzeit die eigene Zeit bis zur letzten Runde.
- **Ergebnisbild:** Summe, Ziel, Runden, Distanz, Zahl der Sponsoren; ohne Namen.
- **Spendenlink (Zusatz, von Michi am 24.12.2026 beauftragt):** freiwilliges Feld am Event (`spendenlink`), in Schritt 2 und in den Event-Einstellungen, jederzeit änderbar. Er muss mit `https://` beginnen und darf höchstens 300 Zeichen lang sein; wer nur „www.…“ tippt, bekommt das `https://` ergänzt (eigene Entscheidung zur Eingabe), `http://` wird abgelehnt. AnyRace nimmt kein Geld an und ruft den Link nie selbst auf: Spenden über den Link laufen direkt an den Veranstalter und erscheinen nicht in der Summe. Der QR-Code entsteht offline auf dem Gerät und steht auf dem Aushang A4 „Jetzt mitspenden“ (drucken oder als Bild teilen, schon vor dem Lauf), im Abschluss neben der Summe und klein im Ergebnisbild; beim Teilen des Ergebnisbilds geht der Link als Text mit. Ohne Link erscheint nichts davon.
- **Datenschutz:** keine Kontaktdaten von Sponsoren. Ein Sponsor hat genau die Felder Kennung, Name, Art, Betrag und Höchstbetrag; eine Sicherung mit weiteren Feldern wird beim Einlesen abgelehnt. „Name entfernen“ und „Person anonymisieren“ leeren auch die Namen der Sponsoren dieser Person; Beträge und Runden bleiben, damit die Summe stimmt.
- **Proberennen:** das Beispiel der Vorlage (sechs Personen aus 3a und 3b, neun Sponsoren, Ziel 100 €) mit 3 Minuten Laufzeit; Direktlink `?probe=spendenlauf`.
- **Sicherung:** enthält Sponsoren, Spendenziel und Spendenlink; unsinnige Werte werden beim Einlesen abgelehnt.
- **Assistent:** Mit dem sechsten Format entfällt in Schritt 1 die Kachel „Weitere Wettkampfformate folgen“.
- **Erster Start und Webseite (Texte von Claude vorgeschlagen, von Michi am 25.12.2026 bestätigt):** Der Spendenlauf steht als sechstes Format in der Vorschau „Formate“ und als sechste Formatkarte (Grün) auf der Webseite, mit Link `?probe=spendenlauf`; die Zeile „Bald dabei“ entfällt. Anordnung ohne Lücke: auf der Webseite ab zwei Spalten Classic Race oben und Spendenlauf unten über die ganze Breite, dazwischen zwei mal zwei. Die Spendensumme im Beispiel der Karte ist das einzige „€“ der Seite (kein Preis; mit Test abgegrenzt). Wortlaut in `design/AENDERUNGEN.md` (Nachträge 25.12.).
- **Nicht gebaut:** Status „Pausiert“; Zahlungen oder ein Abgleich mit Spenden über den Link; Spendenquittungen; Sponsoren aus Excel; ein Sponsor für alle (Liste „später“); QR-Code im laufenden Leaderboard.
- **Offen (bei Michi):** Die Datenschutzerklärung nennt Sponsorennamen bisher nicht. Der Wortlaut dafür kommt von Michi bzw. der Kanzlei; an den Rechtstexten wurde nichts geändert.

**Abgesichert durch:** `tests/neu/spendenlauf.test.ts` (Regeln, Beträge auf Cent, Höchstbetrag, Ziel, Schlusssignal) · `tests/neu/spendenlauf-ansichten.test.ts` (Leaderboard, Urkunde und Ergebnisbild ohne Beträge einzelner; Spendenliste, Abrechnung, Excel, Aushang) · `tests/neu/spendenlauf-speicher.test.ts` (Sponsoren nie gesperrt, Name entfernen und Anonymisieren, Spendenlink, Sicherung, „Meine Events“) · `e2e/spendenlauf.spec.ts` (Anlegen, Lauf, Abschluss, Abrechnung, Urkunde, Spendenlink und Aushang, „Bis ich beende“ auf allen vier Geräten).

## Entscheidungen vom 25.12.2026

### Wellenstart und Einzelstart (Teilpaket 3.4b, Plan von Michi am 25.12.2026 freigegeben)

Grundlage: `design/AENDERUNGEN.md` („Wellenstart und Einzelstart“), Vorlagen in `design/startarten/`. Kein Verhalten aus App 2.1: Dort gibt es nur den gemeinsamen Start, und der rechnet unverändert. Regeln als Tests in `tests/neu/startarten.test.ts`; der Baustein ist `app/src/rennlogik/startarten.ts`.

- **Wo:** nur Classic Race, Schätzlauf und Spendenlauf. „Alle gemeinsam“ ist Voreinstellung; ein Lauf ohne Angabe (alle Events von vor 3.4b) startet gemeinsam. **Bei fester Zeit gibt es keinen Einzelstart** (Classic Race „Feste Zeit“, Spendenlauf mit Laufzeit; von Michi am 25.12. bestätigt): Jede Person hätte ihr eigenes Ende und ihr eigenes Schlusssignal. Welche Startart gilt, sagt eine Stelle (`startartVon`).
- **Daten:** in den Regeln des Laufs `startart` (gemeinsam, wellen, einzeln), `startAuto` und `startAbstandSek`; an der Teilnahme `welle` (1 bis 20, ohne Angabe 1). Im Protokoll nennt der Start-Eintrag die Welle bzw. die Person; neu sind „Startzeit richtigstellen“, „Überspringen“ und „Welle wechseln“. Vorhandene Events und Sicherungen bleiben unverändert lesbar.
- **Netto-Zeit:** Jede Person hat eine Startzeit, die ihrer Welle bzw. ihre eigene. Runden- und Zwischenzeiten, Doppelschutz, Scansperre und „Ungewöhnlich schnell“ zählen ab ihr. Eine gemeinsame Wertung nach Netto-Zeit; Gleichstand, ganze Sekunden und Status wie bisher. Jede Welle lässt sich auch einzeln werten (dieselbe Reihenfolge, Plätze neu gezählt).
- **Wellen:** Jeder Start startet eine Welle, der erste zugleich das Rennen. Gestartet wird aufsteigend; Wellen ohne Personen werden übersprungen; Lücken (1 und 3) sind erlaubt. Der Start-Eintrag hält fest, welche Welle es war.
- **Einzelstart:** „Rennen starten“ eröffnet das Rennen, noch läuft niemand. Danach startet jede Person für sich. Reihenfolge ist die der Teilnehmerliste; jede wartende Person lässt sich direkt starten. „Überspringen“ setzt eine Person ans Ende; wer nach dem Start nachgemeldet wird, steht ebenfalls am Ende.
- **Wer wartet, kann nicht ins Ziel kommen:** Eine Erfassung zählt nicht, steht aber wie jede abgelehnte Erfassung im Protokoll. Beim Einzelstart ist Antippen, Nummer oder Scan einer wartenden Person ihr Start, bei einer gestarteten ein Zieleinlauf. Ein zweiter Tipp auf dieselbe Person in den ersten 5 Sekunden nach ihrem Start zählt nicht.
- **Automatisch:** Der nächste Start ist für „letzter Start + Abstand“ geplant (Wellen 1 bis 60 Minuten, Vorschlag 5; Einzelstart 5 bis 600 Sekunden, Vorschlag 30). Beim Einzelstart startet die erste Person mit dem Rennen. **Es gilt der geplante Zeitpunkt, auch bei gesperrtem Gerät** (für Wellen und Einzelstart, wie bei Last One Standing); verpasste Starts werden Schritt für Schritt nachgeholt. „Anhalten“ bzw. „Takt anhalten“: Der nächste Start kommt von Hand, danach geht es im Abstand weiter; wieder automatisch geht nur, solange der geplante Zeitpunkt noch bevorsteht. Ein zurückgenommener Start hält den Plan an. Kommt nach dem geplanten Zeitpunkt jemand dazu, obwohl niemand mehr wartete (Nachmeldung, neue Welle), startet nichts rückwirkend von selbst. Offene Erfassungen halten einen Start nicht auf.
- **Start zurücknehmen:** für eine Welle bzw. Person, solange danach noch niemand aus dieser Welle (bzw. diese Person noch nicht) erfasst wurde, auch nicht als offener Hinweis. Wird der einzige Start einer Welle zurückgenommen, ist das Rennen wieder „bereit“. „Start zurücknehmen“ für das ganze Rennen gilt wie bisher in den ersten 30 Sekunden ohne Erfassung.
- **Startzeit korrigieren:** Die Zeitpunkte der Erfassungen bleiben, die Netto-Zeiten verschieben sich. Kein Start nach der ersten Erfassung; bei fester Zeit keine Runde nach Ablauf.
- **Zieleinlauf umbuchen:** Der Zeitpunkt bleibt, die Netto-Zeit zählt ab dem Start der anderen Person; nicht zu jemandem, der noch wartet.
- **Feste Zeit mit Wellen:** Die Laufzeit gilt je Welle ab ihrem Start, mit eigenem Schlusssignal; danach zählt für diese Welle nichts mehr. Das Rennen endet mit dem Schluss der letzten Welle; solange eine Welle wartet, endet es nicht von selbst.
- **Welle wechseln nach dem Start (Start verpasst):** ohne Erfassung in eine noch wartende Welle, als Protokoll-Eintrag. Vor dem Start steht die Welle an der Teilnahme. Wer sonst zu spät kommt, läuft mit der Uhr seiner Welle, wie beim gemeinsamen Start.
- **Nachmelden nach dem Start:** bei Wellen mit Wahl der Welle; ist sie schon gestartet, zählt die Zeit ab deren Start.
- **Rennende:** erst, wenn niemand mehr wartet und alle im Ziel sind, oder von Hand. Wer beim Beenden nie gestartet wurde, gilt wie jede Person ohne Erfassung als „nicht angetreten“.
- **Schätzlauf:** Die Abweichung zählt von der Netto-Zeit. **Prognosen und die gemeinsame Zielzeit sind ab dem ersten Start des Rennens für alle gesperrt**, nicht erst ab dem eigenen Start (von Michi am 25.12. ergänzt); beim Einzelstart ist das der Moment, in dem das Rennen eröffnet wird. Korrektur wie bisher nur über den Korrekturmodus; sie übersteht die Starts weiterer Wellen und Personen. **Verdeckte Uhr** (von Michi am 25.12. ergänzt): Auch die Uhren der Wellen und die eigene Laufzeit beim Einzelstart bleiben verdeckt, bis „Zeiten zeigen“ an ist; der Countdown bis zum nächsten Start bleibt sichtbar.
- **Spendenlauf:** Runden zählen ab dem eigenen Start; die Summen rechnen unverändert.
- **Oberfläche, Wellen (Teil 2):** Startart und Abstand lassen sich bis zum ersten Start ändern, danach nicht mehr. Ein Tipp auf eine wartende Kachel wird nur gemeldet und nicht gespeichert (Scan und Nummer stehen wie oben im Protokoll). „▸ Welle n starten“ zählt bei eingeschaltetem Start-Countdown 3, 2, 1 im Zeit-Kasten (die Kacheln bleiben bedienbar, „Abbrechen“ möglich); Startzeit ist der geplante Moment. In den 2 Sekunden nach einem Wellenstart nimmt der Knopf keinen weiteren Start an (Doppeltipp). „Start verpasst“ steht in den Läufer-Details und den Einstellungen; wartet keine Welle mehr, geht es in eine neue Welle. Schätzlauf: Auch die Uhren der einzelnen Wellen und die eigene Laufzeit bleiben verdeckt, der Countdown zum nächsten Start bleibt sichtbar (Tests in `tests/neu/startarten-anzeige.test.ts`).
- **Oberfläche, Einzelstart (Teil 3):** „▸ Start“, Antippen, Nummer und Scan einer wartenden Person sind derselbe Eintrag (`start` mit Person). Von Hand öffnet „Einzelstart · Öffnen“ Race Control ohne Countdown und ohne Signal; der Eintrag `start` ohne Person eröffnet nur das Rennen. Nach einem „▸ Start“ nimmt der Knopf der nachgerückten Person eine Sekunde lang keinen Tipp an (Doppeltipp). Die Kacheln rechts sind so groß, als wären schon alle gestartet, damit beim Start nichts springt. Korrekturmodus: Die Startzeit einer Welle bzw. Person wird als Uhrzeit richtiggestellt (`startzeit`), sie muss vor der ersten Erfassung liegen; beim gemeinsamen Start gibt es das wie bisher nicht.
- **Ergebnis (Teil 4):** Die Spalte „Welle“ steht erst im Endstand (im laufenden Rennen sagt die Zeile „Welle 3 · wartet“); auf dem Smartphone nur beim Classic Race über eine Strecke (#, Name, Welle, Zeit), bei den übrigen Tabellen bleibt dort die Auswahl der Welle. Die Auswahl „Welle n“ gibt es ab zwei Wellen und nur in der Ansicht: Sie wählt Tabelle, Podest, Ergebnisbild und die gezeigten Urkunden – auf der Urkunde selbst und in der Excel-Datei steht kein „Platz in der Welle“. Urkunde: hinter „Startnummer 05 · Classic Race“ klein „· Welle 2“. Excel: hinter dem Namen „Welle“ und „Startzeit“ (Uhrzeit des eigenen Starts), beim Einzelstart nur „Startzeit“. Ergebnisbild: im Kopf „Netto-Zeit“. Der Fuß des Endstands nennt die Netto-Wertung statt „Wer zuerst im Ziel ist, gewinnt“.
- **Nicht in 3.4b:** verschiedene Strecken je Welle, ein zweites Gerät am Start, Startarten bei Pace Up, Pace Race und Last One Standing, Startzeiten nach Uhrzeit.

## Entscheidungen vom 30.12.2026

### Stoppuhr (Teilpaket 3.5, Plan von Michi am 30.12.2026 freigegeben)

Grundlage: `design/paket3/freie-zeitmessung/` (Arbeitstitel bis 30.12.2026: „Freie Zeitmessung“; der Ordner behält den Namen). Kein Verhalten aus App 2.1. Regeln als Tests in `tests/neu/stoppuhr.test.ts`; der Baustein ist `app/src/rennlogik/formate/stoppuhr.ts` (interne Kennung `stoppuhr`).

- **Was es ist:** eine Mehrfachstoppuhr ohne Wertung. Eine Uhr für alle; jede Erfassung (Antippen, Nummer, Scan) hält für die Person eine Zeit fest. Es gibt kein Ziel, keine Laufzeit, keine Plätze, keinen Gleichstand, kein „aufgegeben“ und kein „nicht angetreten“: Wer keine Zeit hat, steht mit null Zeiten in der Übersicht. Beendet wird von Hand.
- **Zeiten:** Die erste Zeit einer Person in einem Durchgang zählt ab dessen Start, jede weitere ab ihrer vorigen. Ganze Sekunden, abgerundet; die Rundenzeit ist wie im Classic Race die Differenz der abgerundeten Zeiten seit dem Start (des Durchgangs).
- **Neuer Durchgang:** Die Uhr beginnt bei null, das Event bleibt dasselbe. Im Protokoll ist das ein weiterer Start-Eintrag mit Zeitpunkt; die Durchfahrten bleiben wie im Classic Race Millisekunden seit dem ersten Start. Zu welchem Durchgang eine Zeit gehört, sagt ihr Zeitpunkt. Ein Durchgang beginnt nach allem, was schon gezählt ist. Zurücknehmen lässt er sich in den ersten 30 Sekunden, solange darin noch keine Zeit erfasst ist; dann läuft die Uhr des vorigen weiter. Eine Pause gibt es nicht.
- **Übersicht je Person:** Anzahl, Bestzeit, Durchschnitt (auf ganze Sekunden gerundet) und letzte Zeit, über alle Durchgänge oder für einen. Reihenfolge nach Startnummer; auf Wunsch nach Bestzeit (schnellste zuerst, ohne Zeit am Ende, bei gleicher Bestzeit die Startnummer). Platznummern gibt es in keinem Fall.
- **Zähleinheit und Länge:** `einheit` in den Regeln (Runden, Bahnen, Zeiten) ist nur die Beschriftung. Die Länge ist freiwillig (`rundenKm` 0 = keine); mit Länge zeigt die App Distanz und Tempo (min/km).
- **Schutz:** Der Doppelscanschutz (5 Sekunden je Person) gilt, auch über den Start eines Durchgangs hinweg. **Der „Hinweis bei zu schnellen Zeiten“ (Scansperre und Sicherheitsnachfrage) ist aus und nicht einstellbar** (von Michi am 30.12. ergänzt): Die Grenzwerte sind fürs Laufen gemacht, die Stoppuhr soll auch für Rad, Ski oder Schwimmen funktionieren.
- **Korrekturen:** Zeit ändern (die späteren Zeiten desselben Durchgangs behalten ihre Rundenzeit; die Zeit bleibt vor dem Start des nächsten Durchgangs), löschen (die Runde davor und danach werden eine), am Ende eines Durchgangs nachtragen, auf eine andere Person umbuchen (Zeitpunkt und Durchgang bleiben).
- **Excel:** eine Datei mit zwei Blättern. „Übersicht“: je Person Anzahl, Beste, Durchschnitt, Letzte und Summe, mit Länge auch Distanz und bestes Tempo, bei mehreren Durchgängen zusätzlich Anzahl, Beste und Durchschnitt je Durchgang. „Alle Zeiten“: jede Zeit in einer Zeile mit Durchgang und Nummer, als Text wie in der App und in Sekunden zum Weiterrechnen. Tests: `tests/neu/stoppuhr-export.test.ts`.
- **Nicht dabei:** Wertungsgruppen, Geschlecht, Wellen und Start im Takt, Siegerehrung, Urkunden, Ergebnisbild.

## Entscheidungen vom 31.12.2026

### Stoppuhr, einzeln gestartet (Teilpaket 3.5b, von Michi am 31.12.2026 beauftragt)

Grundlage: `design/AENDERUNGEN.md`, Abschnitt „Stoppuhr“, Zeile „Einzelstart in der Stoppuhr“. Regeln als Tests in `tests/neu/stoppuhr-einzeln.test.ts`. Die Regeln der anderen Formate und der gemeinsam gestarteten Stoppuhr bleiben unverändert.

- **Einstellung:** „Wie wird gestartet?“ mit „Alle gemeinsam“ (Voreinstellung) und „Einzeln“ (`startart: 'einzeln'` in den Regeln). Keine Wellen, kein Start im Takt, keine Startreihenfolge.
- **Ablauf:** Die Stoppuhr wird einmal geöffnet (ohne Countdown, es läuft keine Uhr). Für eine Person, die am Start steht, ist jede Eingabe (Antippen, Nummer, Scan) ihr Start; für eine Person, die unterwegs ist, hält sie die Zeit fest. Danach steht die Person wieder am Start, hinten in der Reihe. Beliebig viele können gleichzeitig unterwegs sein. „Neuer Durchgang“ und die Auswahl nach Durchgang gibt es in diesem Modus nicht.
- **Ablage:** Jeder Start und jeder Stopp ist ein Protokolleintrag mit Zeitpunkt. Berechnet wird je Versuch die Dauer in Millisekunden (nicht aufaddiert) und der Zeitpunkt des Stopps; angezeigt werden ganze Sekunden, abgerundet (seit 3.5c in der Zeitauflösung des Events, siehe „Entscheidungen vom 01.01.2027“).
- **Schutz vor Doppeltipp:** 2 Sekunden nach dem eigenen Start (statt 5, damit kurze Sprints zählen); 5 Sekunden nach dem Stopp startet dieselbe Eingabe nicht gleich den nächsten Versuch. Der „Hinweis bei zu schnellen Zeiten“ bleibt wie bei der Stoppuhr aus.
- **Zurücknehmen:** Ein Start lässt sich zurücknehmen, solange der Versuch läuft. Wird die zuletzt festgehaltene Zeit zurückgenommen, ist die Person wieder unterwegs – ihre Uhr läuft seit ihrem Start weiter. Läuft schon ihr nächster Versuch, lässt sich die Zeit davor nur im Korrekturmodus löschen.
- **Korrekturen:** Start des laufenden Versuchs ändern (nicht in die Zukunft), jede Zeit ändern oder löschen, eine Zeit nachtragen (ohne eigenen Start, auch nach dem Beenden). **Kein Umbuchen** auf eine andere Person: Jede Zeit gehört zu ihrem eigenen Start.
- **Beenden:** Wer noch unterwegs ist, bekommt für diesen Versuch keine Zeit; die Rückfrage nennt diese Personen.
- **Excel:** ohne Spalte „Durchgang“ und ohne Spalten je Durchgang; statt „Uhr im Durchgang“ steht „Gestoppt um“ (Uhrzeit).

## Entscheidungen vom 01.01.2027

### Zeitauflösung in Zehnteln (Teilpaket 3.5c, Plan von Michi am 01.01.2027 freigegeben)

Grundlage: Abschnitt 6 („Gleichstand und Zeitgenauigkeit“). Regeln als Tests in `tests/neu/zehntel.test.ts`, Anzeige und Exporte in `tests/neu/zehntel-anzeige.test.ts`. Die Tests zu App 2.1 bleiben unberührt.

- **Wo:** Je Event „Sekunden“ oder „Zehntel“, überall gleich (Anzeige, Wertung, Urkunden, Ergebnisbild, Excel und CSV). Zehntel gibt es nur beim Classic Race über eine Strecke oder Runden und bei der Stoppuhr. Classic Race mit fester Zeit, Pace Up, Pace Race, Last One Standing, Schätzlauf (auch unter 1 km) und Spendenlauf bleiben bei ganzen Sekunden.
- **Ablage:** Gespeichert wird weiter jeder Zeitpunkt in Millisekunden; die Auflösung ist eine Angabe in den Regeln des Events (`zeitaufloesung`). Zehntel werden wie Sekunden abgerundet (12,39 s → 0:12,3). Umstellen ändert keine Messdaten, nur Anzeige und Wertung.
- **Vorauswahl für neu angelegte Events** (`'auto'`): Classic Race bis 1 km Gesamtstrecke Zehntel, darüber Sekunden; Stoppuhr ohne Länge und mit Runden bis 1 km Zehntel, mit längeren Runden Sekunden. Keine Abfrage beim Anlegen. Ändert man vor dem Start die Strecke, folgt die Vorauswahl, solange nicht selbst umgestellt wurde. Die Proberennen Classic Race (1 km) und Stoppuhr (400 m) zeigen Zehntel.
- **Bestehende Events** (ohne die Angabe) bleiben bei Sekunden, auch kurze; sie lassen sich umstellen.
- **Umstellen:** Schalter „Zeiten in Zehnteln“ unter „Einstellungen“ → „Optionen“, mit dem Hinweis, dass die Genauigkeit von der Erfassung abhängt. Jederzeit erlaubt, auch nach dem Rennen. Sobald es erfasste Zeiten gibt, fragt die App vorher: „Zeitauflösung ändern? Plätze können sich dadurch ändern, gedruckte Urkunden stimmen dann nicht mehr.“ mit „Abbrechen“ und „Umstellen“. Vor dem Start ohne Rückfrage.
- **Wertung:** Gleiche Zeit im selben Zehntel ist derselbe Platz. Rückstand, Rundenzeiten und Bestzeit in Zehnteln; bei Wellen- und Einzelstart gilt die Zeit ab dem eigenen Start in Zehnteln. Stoppuhr: Zeiten, Bestzeit und Durchschnitt in Zehnteln. Tempo (min/km) wie bisher.
- **Anzeige:** „0:12,3“ mit Komma und ohne führende Null, überall gleich (Kachel, „Zuletzt“, Leaderboard, Korrekturmodus, Urkunde, Excel und CSV; von Michi am 01.01.2027 zu Prüfpunkt J so gewünscht), Rückstand „+0:00,4“. Die laufende Uhr zählt weiter in ganzen Sekunden; Zehntel stehen nur bei festgehaltenen Zeiten. Im Korrekturmodus gibt man in Zehntel-Events „12,3“ oder „1:02,3“ ein; in Sekunden-Events bleibt die Eingabe wie bisher („9,42“ = 9:42).
- **Unverändert:** Doppeltipp-Schutz und „Hinweis bei zu schnellen Zeiten“. Nicht dabei: Hundertstel und Zehntel für andere Formate.

Eigene Setzungen beim Bauen (am Prüfpunkt genannt):

- **Rundenzeiten beim Classic Race über Runden** sind der Unterschied der abgerundeten Durchgangszeiten (wie bisher in Sekunden): Die Runden ergeben zusammen genau die Gesamtzeit.
- **Durchschnitt der Stoppuhr** wird kaufmännisch auf Zehntel gerundet (wie bisher auf Sekunden).
- **Eingabe im Korrekturmodus:** Genau eine Ziffer hinter dem letzten Komma oder Punkt ist das Zehntel („12,3“, „1:02,3“); zwei Ziffern bleiben wie bisher Sekunden („12,34“ = 12:34). Ohne Zehntel eingegeben gilt „,0“.
- **Nach dem Start** steht die Vorauswahl fest: Wird danach die Strecke berichtigt, stellt das die Zeitauflösung nicht still um. Ein Wechsel des Formats setzt wieder die Vorauswahl.
- **Classic Race ohne Streckenangabe** (Länge 0) bleibt bei Sekunden.
- **Excel der Stoppuhr:** Die Spalte „Sekunden“ hat in Zehntel-Events eine Nachkommastelle.

### Countdown beim Einzelstart von Hand (Korrektur, von Michi am 01.01.2027 beauftragt)

Vorgabe: `design/AENDERUNGEN.md`, „Countdown beim Einzelstart von Hand“. Gilt für Classic Race, Schätzlauf, Spendenlauf („Bis ich beende“) und die Stoppuhr „Einzeln“. Ändert die Entscheidungen zu 3.4b und 3.5b, nach denen die Uhr einer Person sofort mit dem Tipp startete.

- **Wann:** Ist der Start-Countdown im Event eingeschaltet, zählt jeder Start von Hand (▸ Start, Antippen, Nummer, Scan einer wartenden Person) 3, 2, 1 mit den Tönen des Rennstarts. Ausgeschaltet: wie bisher sofort. „Öffnen“, der automatische Einzelstart und Wellen bleiben, wie sie sind.
- **Zeitpunkt und Ablage:** Gespeichert wird sofort bei der Eingabe, als Start-Eintrag mit dem Zeitpunkt des Startsignals (Eingabe plus 3 Sekunden) und zusätzlich dem Moment der Eingabe (`getippt`). Ab dem Startsignal läuft die Uhr; nach dem Entsperren oder Neuladen gilt dieser Zeitpunkt.
- **Während des Countdowns** steht die Person weiter am Start, an ihrem Platz („startet in 3“ in Zeile bzw. Kachel), zählt noch nicht als gestartet und steht noch nicht in „Zuletzt“. Alles andere bleibt bedienbar, mehrere Countdowns können nebeneinander laufen.
- **Abbrechen:** Ein Tipp (Kachel, „Abbrechen“ in der Zeile) nimmt den Start zurück, die Person steht wieder am Start. Nach dem Startsignal wie bisher über „Zuletzt“.
- **Doppeltipp-Schutz** gilt ab dem Startsignal.

Eigene Setzungen beim Bauen (am Prüfpunkt genannt):

- **Nummer und Scan während des Countdowns** brechen nicht ab und zählen nicht: „noch nicht gestartet · wird nicht gezählt“, der Eintrag steht im Verlauf (wie beim Wellenstart). Sonst würde eine Kamera, die denselben Code zweimal sieht, den Start gleich wieder abbrechen.
- **„▸ Jetzt“ im laufenden Takt** (automatischer Einzelstart) startet weiter sofort, wie „Jetzt starten“ bei Wellen. Antippen, Nummer und Scan zählen auch dort herunter; der nächste automatische Start folgt im Abstand auf das Startsignal.
- **Doppeltipp auf den Start:** In der ersten halben Sekunde bricht ein zweiter Tipp den gerade begonnenen Countdown nicht ab.
- **Rennen beenden während eines Countdowns:** Dieser Start hat nicht stattgefunden.
- **Stoppuhr:** Die 5 Sekunden Schutz nach dem Stopp rechnen ab der Eingabe, nicht ab dem späteren Startsignal.
- **Platz in der Reihe:** Wer übersprungen wurde oder (Stoppuhr) schon gelaufen ist, steht hinten und bleibt dort, auch während des Countdowns und nach einem zurückgenommenen Start (vorher rückte die Person dann an ihren Platz laut Teilnehmerliste).
- **Töne nach einer Sperre:** Ein Ton, der zu spät käme (Gerät gesperrt, Seite neu geladen), entfällt; der Startzeitpunkt bleibt der geplante.

### Abschluss von Paket 3 (Teilpaket 3.6, Plan von Michi am 01.01.2027 freigegeben)

Der Abgleich mit `design/AENDERUNGEN.md` steht in `docs/abschluss-paket-3.md`. Drei kleine Lücken sind dabei behoben (eigene Entscheidungen im Rahmen von Michis Freigabe „kleine Fehler gleich beheben“):

- **Nachmelden im Spendenlauf:** Mit eingeschalteten Wertungsgruppen fragt das Fenster nur nach der Gruppe, nicht nach Geschlecht und Kids-Wertung: wie die Teilnehmerliste des Spendenlaufs, denn ohne Rangliste gibt es diese Wertungen dort nicht. Test: `e2e/abschluss-paket-3.spec.ts`, „Aus dem Abgleich“.
- **Stoppuhr ohne Urkunden:** Nicht nur die Links fehlen; auch die Urkunden-Seite zeigt für eine Stoppuhr nichts, wenn jemand ihre Adresse direkt öffnet. Tests: `tests/neu/stoppuhr-anzeige.test.ts`, `e2e/abschluss-paket-3.spec.ts`.
- **Stoppuhr, Distanz:** Mit Länge nennt die Karte der Person die Distanz („Stoppuhr · 3 Runden · 1,2 km · ohne Wertung“). Bisher stand sie nur in der Excel-Datei, obwohl der Hinweis im Assistenten „Distanz und Tempo“ verspricht. Michi entscheidet bei Prüfpunkt L, ob das bleibt.

Noch offen (Fragen an Michi im Bericht): Prognosen nach geänderter Strecke neu bestätigen lassen (Nr. 7 der Tabelle „Pro Screen“, nicht gebaut) · Urkunde „DABEI“ bei Last One Standing und Pace Race für Gestartete ohne erfasste Zeit (heute bekommt nur eine Urkunde, von wem eine Zeit erfasst ist).

## Weiteres Vorgehen

Bitte diese Entscheidungen in den bestehenden Projektunterlagen berücksichtigen und insbesondere den Projektsteckbrief, das Produktkonzept, die CLAUDE.md sowie die Liste „Ideen für später“ bei Bedarf aktualisieren.

Widersprüche zur bestehenden App 2.1 oder zu bereits bestätigten Wettkampfregeln bitte kennzeichnen und vor wesentlichen Änderungen klären.

Die technische Erweiterbarkeit soll berücksichtigt werden, ohne Funktionen für spätere Versionen vorzeitig zu implementieren.

Der geplante Marktstart mit der kostenlosen Beta im Januar 2027 und der ersten Bezahlversion im Februar 2027 soll dadurch nicht verzögert werden.
