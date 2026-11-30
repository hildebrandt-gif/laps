# Technikvorschlag für den Neuaufbau

Stand: 30.11.2026 · Paket 0.4 · **Vorschlag, noch kein Code.** Gilt erst nach Freigabe durch Michi. Danach steht die Kurzfassung in `PLAN.md`.

Leitgedanke: bewährte, weit verbreitete Bausteine ohne laufende Kosten, die offline zuverlässig sind und den Zeitplan (Beta Januar 2027) nicht gefährden. Die Rennlogik ist ein eigener Baustein ohne Oberfläche, damit dieselben Tests wie für 2.1 dagegen laufen.

## Empfehlung auf einen Blick

| Thema | Empfehlung | Warum |
| --- | --- | --- |
| Sprache | TypeScript (strenge Einstellung) | Fehler im Datenmodell und in der Rennlogik fallen schon beim Bauen auf, nicht erst am iPad |
| Framework | React mit Vite | Am weitesten verbreitet, sehr gut dokumentiert, passt zu Capacitor; schnelle Vorschau-Builds |
| Gestaltung | Eigene CSS-Variablen („Farben als Bedeutungen“) und kleine eigene Bausteine | Genaue Kontrolle nach den Design-Dateien, Sonnenmodus und Eventfarbe ohne Zusatzbibliothek |
| Lokaler Speicher | IndexedDB (Datenbank im Browser), über die kleine Hilfsbibliothek `idb` | Mehrere Events, Logos und ein Erfassungs-Protokoll passen nicht mehr sinnvoll in den Speicher von 2.1 |
| Offline | Installierbare Web-App mit Service Worker, erzeugt vom Vite-PWA-Baustein (Workbox) | Alle Dateien liegen nach dem ersten Öffnen auf dem Gerät; Updates nie mitten im Rennen |
| Tests | Vitest für die Rennlogik (wie jetzt), Playwright für wenige Abläufe im Browser, GitHub bei jedem Push | Sicherheitsnetz aus Paket 0 bleibt bestehen und wächst mit |
| Auslieferung | Vercel; App 2.1 bleibt unverändert erreichbar | siehe „Vercel und App 2.1“ |

Alles ist kostenlos und quelloffen. Es entstehen keine neuen laufenden Kosten.

## Sprache und Framework

**TypeScript** statt reinem JavaScript wie in 2.1. Mit mehreren Events, fünf Formaten, Konto und Zahlung wird die App deutlich größer als 2.1. TypeScript prüft automatisch, ob Daten überall dieselbe Form haben. Der Preis ist ein Build-Schritt, den Vercel und GitHub ohnehin ausführen.

**React mit Vite.** Für diese App wären mehrere Frameworks geeignet. Für React spricht: größte Verbreitung, langfristig gepflegt, alle späteren Bausteine (Capacitor, Supabase, Paddle) sind dafür dokumentiert.

| Alternative | Einschätzung |
| --- | --- |
| Svelte | Schlanker und etwas schneller, aber kleinere Verbreitung. Wäre die zweite Wahl. |
| Ohne Framework wie 2.1 | Kein Build, aber bei rund 65 Screens und mehreren Events schwer wartbar und fehleranfällig. |
| Next.js | Für Webseiten mit Server gedacht. LAPS läuft offline im Browser und braucht das nicht. Für die spätere Webseite (Paket 5) erneut prüfen. |

Bewusst weggelassen zum Start: zusätzliche Bibliotheken für Zustand, Formulare oder Komponenten. Ergänzt wird nur, was ein Paket wirklich braucht.

## Aufbau des Codes

```
app/                    neue App
  src/
    rennlogik/          reine Logik ohne Oberfläche und ohne Speicher
      formate/          je Format ein austauschbarer Baustein (pace-up, klassisch, last-one-standing …)
    daten/              Datenmodell nach docs/05, Speicher, Backup, Export
    texte/              alle nutzerseitigen Texte an einer Stelle
    design/             Farben, Themen, Grundbausteine
    ansichten/          Screens
    druck/              Urkunden und Startnummern als austauschbare Vorlagen
    freischaltung/      zentrale Freischalt-Liste (in der Beta alles frei)
app-2.1/                unverändert
tests/                  Tests; ein zweiter Treiber richtet dieselben Testfälle auf die neue Rennlogik
```

- **Rohdaten statt Ergebnisse:** Jede Erfassung ist ein eigener Eintrag mit Zeitpunkt, Quelle (Antippen, Scan, Korrektur …) und eindeutiger Kennung. Einträge werden nie überschrieben, nur ergänzt oder als zurückgenommen markiert. Ergebnisse werden immer daraus berechnet. So lassen sich auch verworfene Erfassungen wiederherstellen (`design/AENDERUNGEN.md`).
- **Formate als Bausteine:** Jedes Format beantwortet dieselben Fragen (Was darf jetzt erfasst werden? Wie ist der Stand? Wer hat welchen Platz?). Ein neues Format ist ein neuer Baustein, ohne Änderung am Rest.
- **Datenmodell nach `docs/05`:** Event und Lauf getrennt, Person und Teilnahme getrennt, wettkampfrelevante Angaben pro Teilnahme. Kein Code für Mehrgerätebetrieb, Synchronisation oder mehrere Läufe.
- **Zeit:** Zeitpunkte in Millisekunden, nie gezählte Ticks. Die App erkennt, wenn sich die Geräteuhr während eines Rennens verstellt, und warnt (2.1 empfiehlt dafür den Flugmodus).
- **Texte:** eine Datei je Sprache mit Schlüsseln, dazu Helfer für Datum, Zahl und Einheit. Eine Übersetzungsbibliothek erst, wenn Englisch kommt.

## Lokaler Speicher

**IndexedDB.** 2.1 schreibt bei jeder Eingabe den gesamten Stand neu in einen kleinen Speicher (etwa 5 MB). Das genügt für ein Event, nicht für viele Events mit Logos und Protokoll. IndexedDB ist die im Browser eingebaute Datenbank: groß, schreibt einzelne Einträge sicher weg, und läuft im späteren App-Store-Einsatz genauso.

- Jede Erfassung wird sofort als einzelner Eintrag gespeichert.
- Die App bittet das Gerät, den Speicher dauerhaft zu behalten, und erinnert nach dem Rennen an das Backup.
- Der Speicher liegt hinter einer schmalen Schnittstelle. Sollte der App Store später eine andere Ablage brauchen, wird nur diese Schicht getauscht.
- Daten haben eine Versionsnummer; ältere Stände werden beim Öffnen umgestellt.

| Alternative | Einschätzung |
| --- | --- |
| Speicher wie 2.1 (`localStorage`) | Am einfachsten, aber zu klein und ohne Schutz gegen halb geschriebene Stände. |
| Dexie statt `idb` | Bequemer, aber größer. Sinnvoll, falls die Abfragen später komplexer werden. |
| SQLite im Browser | Sehr mächtig, aber schwerer und auf dem iPad noch mit Eigenheiten. Für diese Datenmenge nicht nötig. |

## Offline

- Installierbare Web-App (Home-Bildschirm) mit Service Worker. Alle Dateien der App, auch Schriften und Töne, liegen nach dem ersten Öffnen auf dem Gerät.
- Die Dateiliste und Versionsnummer entstehen automatisch beim Bauen. In 2.1 muss die Version von Hand erhöht werden.
- **Updates:** Eine neue Version wird im Hintergrund geladen, aber erst übernommen, wenn kein Rennen läuft, und nie mit automatischem Neuladen mitten im Rennen.
- Konto, Zahlung und Sicherung werden erst geladen, wenn sie gebraucht werden. Der Kern der App hängt nicht davon ab.

## Design-System

- **Farben als Bedeutungen:** Der Code verwendet Namen wie „Fläche“, „Text“, „Akzent“, „Erfolg“, „Gefahr“, „Formatfarbe“, nie feste Farbwerte. Die Werte stehen an einer Stelle (aus `design/AENDERUNGEN.md` und dem Steckbrief).
- **Sonnenmodus:** ein zweiter Satz derselben Namen. Umschalten ändert nur die Werte, nicht die Screens.
- **Eventfarbe und Logo:** eine eigene Variable, die nur Startnummern, Urkunden, Einladung und Siegerehrung nutzen. Race Control bleibt in LAPS-Farben. Ein Vereinsprofil kann später denselben Mechanismus verwenden.
- **Schriften:** Barlow Condensed und Inter liegen in der App, nicht bei einem fremden Dienst (offline, Datenschutz).
- **Bausteine:** wenige eigene Grundelemente (Knopf, Karte, Feld, Dialog, Meldung, Reiter, Schrittleiste), nach den Design-Dateien gebaut.

| Alternative | Einschätzung |
| --- | --- |
| Tailwind | Schnell beim Bauen, aber eine zusätzliche Schicht. Die Design-Dateien liefern bereits genaue Werte. |
| Fertige Komponenten-Bibliothek | Passt nicht zum eigenen LAPS-Stil und bringt viel Unnötiges mit. |

## Responsive: iPad, Smartphone, Desktop

- Ein Layout, das sich an den verfügbaren Platz anpasst, statt getrennter Versionen. Feste Stufen für Smartphone, Tablet und Desktop, jeweils hoch und quer.
- Touchflächen mindestens 48 px, in Race Control größer.
- Race Control auf dem Smartphone: Hauptaktionen im unteren Bereich, mit einer Hand erreichbar.
- Fehlende Ansichten leite ich aus dem Design-System und den vorhandenen iPhone-Screens ab.
- Die Browser-Tests laufen in iPad- und Smartphone-Größe.

## Tests

- **Rennlogik:** Vitest wie in Paket 0. Die Testfälle aus `tests/` laufen über einen zweiten Treiber gegen die neue Logik. Die bewusst geänderten Regeln (Kinder getrennt, `LAPS016`, Nachfrage nach 2:30 min/km) bekommen eigene Tests.
- **Abläufe im Browser:** Playwright für wenige Kernabläufe (Event anlegen, starten, erfassen, Ergebnis, Neuladen mitten im Rennen, offline).
- **Bei jedem Push:** GitHub führt alles aus, wie jetzt.
- Kamera, Bluetooth-Scanner, Ton und Druck bleiben Gerätetests am iPad.

## Vercel und App 2.1

App 2.1 muss als Ausweich-App erreichbar bleiben. Ich empfehle ein **zweites Vercel-Projekt für die neue App** (keine festen Zusatzkosten):

- Das bestehende Projekt liefert 2.1 unverändert unter der bisherigen Adresse aus. Installierte Home-Bildschirm-Symbole und gespeicherte Daten von 2.1 bleiben gültig.
- Als Unterseite `/2.1` würde 2.1 dieselbe Adresse mit der neuen App teilen. Dann müssten sich zwei Service Worker und zwei Datenbestände vertragen, und bestehende Installationen von 2.1 öffneten plötzlich die neue App.

## Später: Supabase, Paddle, App Store

Jetzt wird dafür nichts gebaut. Der Aufbau hält nur die Türen offen.

- **Supabase (Paket 4):** Anmeldung per E-Mail-Code, Datenbank mit Zugriffsregeln pro Konto (RLS), Sicherung als Kopie ganzer Events. Im Browser steht nur der öffentliche Schlüssel; geheime Schlüssel liegen ausschließlich auf dem Server. Die Zugriffsregeln werden getestet.
- **Paddle (Paket 4):** Kauf im Paddle-Fenster. Paddle meldet die Zahlung an eine Server-Funktion bei Supabase; nur diese schaltet frei. Die App fragt die zentrale Freischalt-Liste und merkt sich die Freischaltung für die Offline-Nutzung.
- **App Store per Capacitor:** Dieselbe gebaute Web-App wird in eine iOS-Hülle gelegt. Kamera, Teilen und Drucken laufen dann über Capacitor-Bausteine hinter derselben Schnittstelle wie im Browser.
- **Früh zu klären, kein Thema für die Beta:** Apple verlangt für digitale Käufe in iOS-Apps in der Regel den Kauf über Apple. Wie sich das mit Paddle verträgt, sollte vor dem App-Store-Paket geprüft werden.

## Offene Punkte für Paket 2, hier nur vorgemerkt

- **QR-Scan mit der Kamera:** Safari bringt keinen eingebauten QR-Leser mit. Dafür ist eine kleine Bibliothek nötig, die offline in der App liegt.
- **Drucken:** 2.1 erzeugt PDFs selbst. Für austauschbare Vorlagen prüfe ich in Paket 2, ob Vorlagen als Seiten mit Druck-Layout einfacher und flexibler sind.

## Was ich von Michi brauche

1. Freigabe der Technikwahl (TypeScript, React mit Vite, IndexedDB, Service Worker, Vitest und Playwright) oder Änderungswünsche.
2. Zweites Vercel-Projekt für die neue App: einverstanden?
