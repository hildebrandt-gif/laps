/*
  Rennlogik – Grundbegriffe
  -------------------------
  Die Rennlogik kennt keine Oberfläche und keinen Speicher. Sie bekommt:
    Regeln      Format und Einstellungen des Laufs
    Teilnehmer  wer mitläuft (Name, Startnummer, Kind)
    Protokoll   alle Eingaben als Rohdaten-Einträge: Zeitpunkt, Quelle, eindeutige Kennung
  und berechnet daraus bei jedem Aufruf den Stand und die Wertung. Gespeichert wird nur das Protokoll.

  Übernommen aus App 2.1 (dort getestet). Abweichungen nur, wo docs/05 sie verlangt.
*/

/**
 * 'pace-race' und 'last-one-standing' teilen sich einen Baustein (formate/lastOneStanding.ts): Wer das Zeitlimit nicht
 * schafft, scheidet aus. Pace Race: Das Limit wird jede Runde kürzer, die nächste Runde startet von Hand.
 * 'stoppuhr' (Teilpaket 3.5): Mehrfachstoppuhr ohne Wertung – eine Uhr für alle, jede Erfassung eine Zeit, „Neuer Durchgang“.
 */
export type FormatId = 'pace-up' | 'klassisch' | 'last-one-standing' | 'pace-race' | 'schaetzlauf' | 'spendenlauf' | 'stoppuhr';

export interface Regeln {
  format: FormatId;
  /** Rundenzahl (Pace Up, Classic Race). */
  runden: number;
  /** Rundenlänge in Kilometern. */
  rundenKm: number;
  /** Pace Race, Last One Standing: Zeitlimit in Runde 1 in Sekunden. */
  limitSek: number;
  /** Pace Race: Verkürzung des Limits je Runde in Sekunden (Last One Standing: 0 = festes Limit). */
  limitSchritt: number;
  /** Last One Standing: nächste Runde startet automatisch zum Zielschluss. Pace Race: immer von Hand (false). */
  autoStart: boolean;
  /** Scansperre bei zu frühen Rundenerfassungen (docs/05, Entscheidung 7). */
  scansperre: boolean;
  /** Sicherheitsnachfrage bei manueller Erfassung (docs/05, Entscheidung 7). */
  nachfrage: boolean;
  /** Pace Up: Laufrichtung nach Startnummer anzeigen (docs/05, Entscheidung 8). */
  laufrichtung: boolean;
  /**
   * Classic Race: Wertungsart. 'strecke' = eine Distanz, einmal im Ziel erfassen (runden = 1) ·
   * 'runden' = feste Rundenzahl · 'zeit' = feste Zeit, die meisten Runden gewinnen. Fehlt die Angabe,
   * gilt die Rundenzahl (Events aus Paket 1).
   */
  wertungsart?: Wertungsart;
  /** Classic Race mit fester Zeit: Laufzeit in Sekunden. */
  dauerSek?: number;
  /**
   * Plätze bei Gleichstand (docs/05, Entscheidung vom 02.12.2026): gleiche Leistung ist immer derselbe Platz.
   * 'ueberspringen' (gilt auch ohne Angabe, also für alle Events von vor Teilpaket 2.17): der nächste Platz wird
   * übersprungen (1, 1, 3) · 'fortlaufend': die Plätze laufen weiter (1, 1, 2) – seit 2.17 die Voreinstellung für
   * neu angelegte Events (GLEICHSTAND_NEU in rennen.ts; design/AENDERUNGEN.md, 2.17 Nr. 3).
   */
  gleichstand?: Gleichstand;
  /**
   * Schätzlauf: Was wird geschätzt? 'eigene' (gilt auch ohne Angabe): jede Person ihre eigene Zeit (Teilnehmer.prognoseSek) ·
   * 'gemeinsam': dieselbe Zielzeit für alle (zielzeitSek).
   */
  schaetzung?: Schaetzung;
  /** Schätzlauf mit „Gleiche Zielzeit für alle“: die Zielzeit in Sekunden. */
  zielzeitSek?: number;
  /** Spendenlauf: freiwilliges Spendenziel in Cent. Fehlt es (oder ist es 0), gibt es keinen Balken und kein „Ziel erreicht“. */
  spendenzielCent?: number;
  /**
   * Classic Race, Schätzlauf, Spendenlauf: Wie wird gestartet? (design/AENDERUNGEN.md, „Wellenstart und Einzelstart“)
   * Fehlt die Angabe, starten alle gemeinsam – wie in allen Events von vor Teilpaket 3.4b. Welche Startart gilt,
   * sagt startartVon() in startarten.ts (andere Formate und Einzelstart mit fester Zeit: immer gemeinsam).
   */
  startart?: Startart;
  /** Wellenstart, Einzelstart: Die nächste Welle bzw. Person startet von selbst nach dem Abstand (sonst von Hand). */
  startAuto?: boolean;
  /** Abstand zwischen zwei automatischen Starts in Sekunden (Wellen: Minuten × 60). */
  startAbstandSek?: number;
  /** Stoppuhr: wie die gezählten Zeiten heißen (nur Wortwahl in App und Export). Ohne Angabe „Runden“. */
  einheit?: Einheit;
  /**
   * Classic Race (Strecke, Runden) und Stoppuhr: Zeitauflösung für Anzeige, Wertung, Urkunden und Export (docs/05,
   * „Zeitauflösung in Zehnteln“). Fehlt die Angabe, gelten ganze Sekunden – wie in allen Events von vor der
   * Einführung. 'auto' (neu angelegte Events): die Vorauswahl nach der Strecke. Was gilt, sagt aufloesungVon() in zeit.ts.
   */
  zeitaufloesung?: 'auto' | 'sekunden' | 'zehntel';
}

/** Stoppuhr: Zähleinheit – Runden, Bahnen oder schlicht Zeiten. */
export type Einheit = 'runden' | 'bahnen' | 'zeiten';

export type Startart = 'gemeinsam' | 'wellen' | 'einzeln';

/**
 * Spendenlauf: ein Sponsor einer Person (design/AENDERUNGEN.md, „Spendenlauf: Regeln und Screens“). Der Name ist
 * freiwillig; Adressen und Kontaktdaten werden nicht gespeichert. Beträge in ganzen Cent.
 *   'runde'  Betrag je gelaufener Runde, auf Wunsch mit Höchstbetrag
 *   'fest'   fester Betrag, unabhängig von der Rundenzahl (zählt ab der ersten Runde)
 */
export interface Sponsor {
  id: string;
  name: string;
  art: SponsorArt;
  cent: number;
  /** Nur bei 'runde': mehr zahlt dieser Sponsor nicht. */
  hoechstCent?: number;
}
export type SponsorArt = 'runde' | 'fest';

export type Schaetzung = 'eigene' | 'gemeinsam';

export type Gleichstand = 'ueberspringen' | 'fortlaufend';

export type Wertungsart = 'strecke' | 'runden' | 'zeit';

/** Geschlecht für die Wertungen „Damen“, „Herren“, „Divers“. Fehlt die Angabe, steht die Person nur in der Gesamtwertung. */
export type Geschlecht = 'w' | 'm' | 'd';

export interface Teilnehmer {
  id: string;
  name: string;
  startnummer: string;
  kind: boolean;
  /** Nur für die Auswahl der Wertung; die Regeln der Formate kennen beides nicht. */
  geschlecht?: Geschlecht;
  /** Kennungen der Wertungsgruppen dieser Person. */
  gruppen?: string[];
  /** Schätzlauf: die eigene Prognose in Sekunden, wie sie beim Start feststand. Fehlt sie, läuft die Person außer Wertung. */
  prognoseSek?: number;
  /** Spendenlauf: die Sponsoren dieser Person. Eintragbar vor, während und nach dem Lauf. */
  sponsoren?: Sponsor[];
  /** Wellenstart: die Welle dieser Person (1, 2, 3 …). Ohne Angabe Welle 1. */
  welle?: number;
}

export interface Kontext {
  regeln: Regeln;
  teilnehmer: Teilnehmer[];
}

/* ---------- Protokoll: die Rohdaten ---------- */

/** Woher eine Eingabe kommt. */
export type Quelle = 'tippen' | 'nummer' | 'scan' | 'rennleitung' | 'automatik';

export type ErfassungsZustand = 'gueltig' | 'offen' | 'abgelehnt';

export type Kommando =
  /**
   * Rennen bzw. nächste Runde starten. zeit = Startzeitpunkt.
   * Wellenstart: startet die genannte Welle (ohne Angabe die nächste wartende; der Eintrag hält fest, welche es war).
   * Einzelstart: ohne Angabe wird das Rennen eröffnet (noch niemand läuft), mit teilnehmer startet diese Person.
   */
  | {
      art: 'start'; welle?: number; teilnehmer?: string; zeit: number; quelle?: Quelle;
      /**
       * Einzelstart von Hand mit Countdown: der Moment der Eingabe. zeit ist dann der Zeitpunkt des Startsignals
       * (Eingabe plus Countdown) – ab dort läuft die Uhr der Person. Fehlt die Angabe, ist zeit der Moment der Eingabe.
       */
      getippt?: number;
    }
  /** Start zurücknehmen: ohne Angabe das ganze Rennen (zurück auf „bereit“), sonst den Start dieser Welle bzw. Person. */
  | { art: 'start-zurueck'; welle?: number; teilnehmer?: string; zeit: number; quelle?: Quelle }
  /**
   * Wellenstart, Einzelstart, Korrektur: den Startzeitpunkt einer Welle bzw. Person richtigstellen (neueZeit).
   * Die Zeitpunkte der Erfassungen bleiben, die Netto-Zeiten ändern sich entsprechend.
   */
  | { art: 'startzeit'; welle?: number; teilnehmer?: string; neueZeit: number; zeit: number; quelle?: Quelle }
  /** Einzelstart: Die Person ist nicht da und rückt ans Ende der Startreihenfolge. */
  | { art: 'ueberspringen'; teilnehmer: string; zeit: number; quelle?: Quelle }
  /**
   * Wellenstart, nach dem Start: eine Person ohne Erfassung in eine andere, noch wartende Welle umsetzen (Start verpasst).
   * Vor dem Start steht die Welle an der Teilnahme und braucht keinen Eintrag.
   */
  | { art: 'welle'; teilnehmer: string; welle: number; zeit: number; quelle?: Quelle }
  /** Zieleinlauf bzw. Zieldurchfahrt. zeit = Moment der Erfassung. */
  | { art: 'erfassung'; teilnehmer: string; zeit: number; quelle: Quelle }
  /** Offene oder abgelehnte Erfassung nachträglich bestätigen oder verwerfen. */
  | { art: 'entscheidung'; erfassung: string; ergebnis: 'bestaetigt' | 'verworfen'; zeit: number; quelle?: Quelle }
  /** Zuletzt gezählte Erfassung zurücknehmen. */
  | { art: 'letzte-zurueck'; zeit: number; quelle?: Quelle }
  /** Letzte gezählte Erfassung einer bestimmten Person zurücknehmen. */
  | { art: 'zurueck'; teilnehmer: string; zeit: number; quelle?: Quelle }
  /**
   * Korrektur: Rundenzeit setzen (Sekunden) oder löschen (null). runde ist 0 für die erste Runde.
   * Stoppuhr: runde zählt über alle Durchgänge; eine Zeit am Ende nachtragen (runde = Zahl der Zeiten) kommt ans Ende
   * des genannten Durchgangs (0 = erster), ohne Angabe ans Ende des laufenden.
   */
  | { art: 'zeit'; teilnehmer: string; runde: number; sek: number | null; durchgang?: number; zeit: number; quelle?: Quelle }
  /** Pace Up: „Fertig“ (an) / „Weiterlaufen“ (aus) / Versehen. Übrige Formate: aufgeben / zurücknehmen. */
  | { art: 'raus'; teilnehmer: string; an: boolean; versehen?: boolean; zeit: number; quelle?: Quelle }
  /** Last One Standing: Zielschluss der laufenden Runde. */
  | { art: 'zielschluss'; zeit: number; quelle?: Quelle }
  /**
   * Last One Standing mit automatischem Start: den Start der nächsten Runde anhalten (an) oder wieder der Uhr
   * überlassen (aus, nur vor dem geplanten Zeitpunkt). Angehalten startet die Runde von Hand; danach geht es
   * wieder automatisch weiter (design/AENDERUNGEN.md Nr. 33).
   * Wellenstart und Einzelstart mit automatischem Start: genauso für die nächste Welle bzw. Person („Anhalten“, „Takt anhalten“).
   */
  | { art: 'start-halt'; an: boolean; zeit: number; quelle?: Quelle }
  /**
   * Rennen von Hand beenden (oder mit Ablauf der Laufzeit). nichtAngetreten (design/AENDERUNGEN.md, Teilpaket 2.17 Nr. 14):
   * Wer bis dahin keine einzige Erfassung hat, gilt als „nicht angetreten“. Die App setzt das Kennzeichen bei jedem
   * Beenden; Einträge ohne es (Rennen vor 2.17) werden gewertet wie damals.
   */
  | { art: 'ende'; nichtAngetreten?: boolean; zeit: number; quelle?: Quelle }
  /** „Nicht angetreten“ setzen (an) oder zurücknehmen (aus). */
  | { art: 'nicht-angetreten'; teilnehmer: string; an: boolean; zeit: number; quelle?: Quelle }
  /** Eine Person wurde nach dem Start nachgemeldet (wird von nachmelden() geschrieben). */
  | { art: 'nachmeldung'; teilnehmer: string; zeit: number; quelle?: Quelle }
  /**
   * Korrektur: Der tatsächliche Zeitpunkt einer nicht gezählten Erfassung wird richtiggestellt (neueZeit),
   * danach wird sie gewertet, wenn sie damit gültig ist. Der ursprüngliche Zeitpunkt bleibt im Protokoll.
   */
  | { art: 'erfassung-zeit'; erfassung: string; neueZeit: number; zeit: number; quelle?: Quelle }
  /**
   * Korrektur: Ein gezählter Zieleinlauf gehört zu einer anderen Person (z. B. Kachel daneben erwischt).
   * runde ist 0 für die erste Runde bzw. Durchfahrt. Hat die Zielperson dort schon eine Zeit, braucht es ersetzen.
   */
  | { art: 'umbuchen'; von: string; nach: string; runde: number; ersetzen?: boolean; zeit: number; quelle?: Quelle }
  /**
   * Schätzlauf, Korrektur nach dem Start: die Prognose einer Person richtigstellen, nachtragen oder entfernen (null).
   * Vor dem Start steht die Prognose an der Teilnahme und braucht keinen Eintrag; ab dem Start ist sie gesperrt und
   * jede Änderung steht hier im Protokoll (design/AENDERUNGEN.md, „Schätzlauf: Regeln und Screens“).
   */
  | { art: 'prognose'; teilnehmer: string; sek: number | null; zeit: number; quelle?: Quelle }
  /** Schätzlauf mit „Gleiche Zielzeit für alle“, Korrektur nach dem Start: die gemeinsame Zielzeit richtigstellen (ab dem Start ist sie gesperrt). */
  | { art: 'zielzeit'; sek: number; zeit: number; quelle?: Quelle };

/** Ein gespeicherter Protokoll-Eintrag: das Kommando mit Kennung, Quelle und dem, was bei der Eingabe feststand. */
export type Eintrag = Kommando & {
  id: string;
  quelle: Quelle;
  /** Erfassung: Ergebnis der Prüfung im Moment der Erfassung. */
  zustand?: ErfassungsZustand;
  grund?: Grund;
  /** Start bei Last One Standing: das Limit dieser Runde, wie es beim Start galt. */
  limit?: number;
  /** Start beim Wellenstart: die Welle, die damit gestartet ist (auch wenn das Kommando keine nannte). */
  welle?: number;
};

/* ---------- Zustand: aus dem Protokoll berechnet ---------- */

export interface Runde {
  start: number;
  /** Last One Standing: Zeitlimit dieser Runde in Sekunden. */
  limit?: number;
  /** Last One Standing: Zielschluss erreicht. */
  geschlossen?: boolean;
  /** Rundenzeit je Teilnehmer in Millisekunden seit dem Rundenstart. */
  zeiten: Record<string, number>;
  /** Teilnehmer in der Reihenfolge der Erfassung. */
  reihenfolge: string[];
}

export interface ErfassungsStand {
  id: string;
  teilnehmer: string;
  zeit: number;
  quelle: Quelle;
  zustand: ErfassungsZustand | 'bestaetigt' | 'verworfen' | 'zurueckgenommen';
  grund?: Grund;
  /** Der ursprünglich erfasste Zeitpunkt, falls er im Korrekturmodus richtiggestellt wurde. */
  urspruenglich?: number;
  /** Für wen ursprünglich erfasst wurde, falls der Zieleinlauf umgebucht wurde. */
  umgebuchtVon?: string;
  /** Offene Erfassung: wie oft die Person danach noch einmal zu früh erfasst wurde (pro Person gibt es nur einen offenen Hinweis). */
  weitere?: number;
}

export interface Zustand {
  /** Runden-Formate (Pace Up, Last One Standing). */
  runden: Runde[];
  /**
   * Pace Up: Runde, ab der die Person „Fertig“ ist. Last One Standing: Runde, ab der sie aufgegeben hat.
   * Classic Race: Zahl der gelaufenen Runden beim Aufgeben.
   */
  raus: Record<string, number>;
  /** Pace Up: ausgesetzte Runden nach einem Wiedereinstieg. */
  pausen: Record<string, number[]>;
  /** Classic Race: Startzeitpunkt des Rennens (bei Wellen- und Einzelstart: siehe wellen und starts). */
  start: number | null;
  /** Classic Race: Zwischenzeiten je Teilnehmer in Millisekunden seit dem Start – bei Wellen- und Einzelstart seit dem eigenen Start (Netto-Zeit). */
  durchfahrten: Record<string, number[]>;
  /** Classic Race: Teilnehmer in der Reihenfolge der gezählten Durchfahrten. */
  folge: string[];
  /** Rennen wurde von Hand beendet. */
  beendet: boolean;
  /** Alle Erfassungen mit ihrem aktuellen Zustand (für „offen“ und den Erfassungsverlauf). */
  erfassungen: ErfassungsStand[];
  /** Zeitpunkt der letzten angenommenen oder offenen Erfassung je Teilnehmer (Doppelscanschutz). */
  letzte: Record<string, number>;
  /** Nicht angetreten: Diese Personen laufen nicht mit und blockieren keine Runde. */
  dns: Record<string, true>;
  /** Nachgemeldete Personen, deren Nachmeldung im Protokoll noch nicht erreicht ist (nur beim Nachrechnen). */
  spaeter: Record<string, true>;
  /** Last One Standing: Runde (0 = erste), deren automatischer Start angehalten ist – sie startet von Hand. */
  halt?: number;
  /** Schätzlauf: nach dem Start korrigierte Prognosen in Sekunden (null = entfernt). Sie gehen der Angabe an der Person vor. */
  prognosen?: Record<string, number | null>;
  /** Schätzlauf: nach dem Start korrigierte gemeinsame Zielzeit in Sekunden. Sie geht der Angabe in den Regeln vor. */
  zielzeit?: number;
  /** Wellenstart: Startzeitpunkt je gestarteter Welle. start ist dann der früheste davon. */
  wellen?: Record<number, number>;
  /** Einzelstart: Startzeitpunkt je gestarteter Person. start ist dann der Moment, in dem das Rennen eröffnet wurde. */
  starts?: Record<string, number>;
  /** Wellenstart: nach dem Start umgesetzte Personen und ihre neue Welle. Sie geht der Angabe an der Person vor. */
  wellenwechsel?: Record<string, number>;
  /** Einzelstart: wer ans Ende der Startreihenfolge gerückt ist (übersprungen oder nachgemeldet), in dieser Reihenfolge. */
  hinten?: string[];
  /** Automatischer Start von Wellen bzw. Personen: geplanter Zeitpunkt des nächsten Starts. */
  takt?: number;
  /** Automatischer Start von Wellen bzw. Personen ist angehalten: Der nächste Start kommt von Hand, danach geht es im Abstand weiter. */
  taktHalt?: boolean;
  /**
   * Stoppuhr: Startzeitpunkt jedes Durchgangs (der erste ist start). Die Durchfahrten bleiben Millisekunden seit dem
   * ersten Start; zu welchem Durchgang eine Zeit gehört, sagt ihr Zeitpunkt (formate/stoppuhr.ts).
   */
  durchgaenge?: number[];
  /**
   * Stoppuhr, einzeln gestartet: Zeitpunkt, an dem jeder Versuch der Person gestoppt wurde – passend zu durchfahrten,
   * wo in diesem Modus die Dauer jedes Versuchs in Millisekunden steht. Der laufende Versuch steht in starts.
   */
  stopps?: Record<string, number[]>;
}

export type Phase = 'bereit' | 'laeuft' | 'pause' | 'beendet';

export interface Status {
  phase: Phase;
  /** Laufende bzw. zuletzt gelaufene Runde (0 = erste). */
  runde?: number;
  /** Runde, die als Nächstes startet. */
  naechste?: number;
  /** Wer in der laufenden bzw. letzten Runde mitläuft. */
  aktive?: string[];
  imZiel?: string[];
  /** Runde vollständig. */
  vollstaendig?: boolean;
  /** Last One Standing: wer die Runde im Limit geschafft hat. */
  uebrig?: string[];
  limit?: number;
  zielschlussUm?: number;
  naechstesLimit?: number;
  /**
   * Last One Standing mit automatischem Start: geplanter Start der nächsten Runde (null: startet von Hand).
   * Wellenstart, Einzelstart: geplanter Start der nächsten Welle bzw. Person (null: von Hand oder niemand wartet).
   */
  naechsterStartUm?: number | null;
  /** Der automatische Start der nächsten Runde, Welle bzw. Person ist angehalten. */
  startAngehalten?: boolean;
  /** Pace Up: langsamste gewertete Zeit der Runde je Gruppe (Sekunden). */
  langsamste?: { erwachsene: number | null; kinder: number | null };
  /** Classic Race mit fester Zeit: Zeitpunkt, an dem die Laufzeit abläuft (Wellenstart: die der letzten Welle; fehlt, solange eine Welle wartet). */
  endeUm?: number;
  /** Wellenstart: alle Wellen, in denen jemand mitläuft, aufsteigend. endeUm: Ablauf der Laufzeit dieser Welle (feste Zeit). */
  wellen?: WellenStand[];
  /** Wellenstart: die Welle, die als Nächstes startet (null: keine wartet mehr). */
  naechsteWelle?: number | null;
  /** Einzelstart: wer noch am Start wartet, in der Startreihenfolge. */
  amStart?: string[];
  /** Einzelstart: Startzeitpunkt je gestarteter Person. */
  gestartet?: Record<string, number>;
  /**
   * Einzelstart von Hand mit Countdown (nur wenn der Stand für einen Zeitpunkt gefragt wird): wessen Startsignal noch
   * bevorsteht, mit dessen Zeitpunkt. Diese Personen stehen weiter in amStart und noch nicht in gestartet.
   */
  startet?: Record<string, number>;
  /** Stoppuhr: Startzeitpunkt jedes Durchgangs; der letzte ist der laufende – ab ihm zählt die Uhr. */
  durchgaenge?: number[];
}

export interface WellenStand {
  nr: number;
  /** Startzeitpunkt; null, solange die Welle wartet. */
  start: number | null;
  endeUm?: number;
  /** Wer in dieser Welle mitläuft. */
  personen: string[];
}

/* ---------- Wertung ---------- */

export interface Abschnitt {
  zustand: 'final' | 'vorlaeufig' | 'wartet' | 'pause' | 'gestoppt' | 'raus' | 'zu-spaet';
  /** Rundenzeit in ganzen Sekunden. */
  sek?: number;
  /** Classic Race: Zwischenzeit seit dem Start. */
  kumuliert?: number;
  /** Pace Up: schneller als die eigene Vorrunde? */
  vergleich?: 'schneller' | 'nicht-schneller' | null;
  strafe?: number;
  /** Pace Up: die Person lief in dieser Runde außer Wertung. */
  ausserWertung?: boolean;
  /** Last One Standing: im Limit geschafft. */
  imLimit?: boolean;
  puffer?: number;
  limit?: number;
  /** Stoppuhr: der Durchgang dieser Zeit (0 = erster). kumuliert zählt dann ab dem Start dieses Durchgangs. */
  durchgang?: number;
  /** Stoppuhr, einzeln gestartet: Zeitpunkt, an dem dieser Versuch gestoppt wurde. */
  um?: number;
}

export interface Zeile {
  teilnehmer: Teilnehmer;
  platz: number | null;
  status: 'gewertet' | 'ausser-wertung' | 'raus' | 'nicht-angetreten';
  /** Gewertete (abgeschlossene) Runden. */
  runden: number;
  /** Gesamtzeit in Sekunden; null, wenn es keine gibt (außer Wertung). */
  gesamt: number | null;
  strafen: number;
  rueckstand: number;
  abschnitte: (Abschnitt | null)[];
  /** Classic Race: alle Runden geschafft. */
  imZiel?: boolean;
  beste?: number | null;
  /** Last One Standing: ausgeschieden in Runde … (0 = erste), wegen Zeitlimit oder Aufgabe. */
  aus?: { runde: number; grund: 'zeit' | 'aufgabe' } | null;
  /** Schätzlauf: die geltende Prognose bzw. die gemeinsame Zielzeit in Sekunden; null = ohne Prognose. */
  prognose?: number | null;
  /** Schätzlauf: gelaufene Zeit minus Prognose in Sekunden (Minus = schneller); null, solange nicht im Ziel oder ohne Prognose. */
  abweichung?: number | null;
  /** Wellenstart: die Welle der Person. */
  welle?: number;
  /** Wellenstart, Einzelstart: Startzeitpunkt der Person; null, solange sie wartet. */
  start?: number | null;
}

export interface Wertung {
  zeilen: Zeile[];
  /** Plätze fortlaufend (1, 1, 2) – gilt dann auch für Teilwertungen wie die Kids-Wertung. */
  fortlaufend?: boolean;
  /** Zahl der vollständig gewerteten Runden. */
  abgeschlossen: number;
  /** Pace Up: Runden, in denen eine Zeit fehlt, obwohl schon eine spätere Runde läuft oder gelaufen ist. */
  lueckenhaft?: number[];
}

/* ---------- Ergebnisse von Kommandos ---------- */

export type Grund =
  | 'laeuft-bereits' | 'beendet' | 'keine-teilnehmer' | 'keine-aktiven' | 'nicht-gestartet' | 'schon-erfassungen'
  | 'unbekannt' | 'keine-runde' | 'aufgegeben' | 'ausgeschieden' | 'fertig' | 'schon-erfasst' | 'ungueltige-zeit'
  | 'limit-ueberschritten' | 'nichts-zurueckzunehmen' | 'nicht-in-runde' | 'runde-nicht-gestartet' | 'nicht-mitgelaufen'
  | 'schon-raus' | 'im-ziel' | 'nicht-raus' | 'zu-spaet' | 'keine-runde-uebrig' | 'reihenfolge'
  | 'falsches-format' | 'noch-nicht' | 'nicht-angetreten' | 'zeit-abgelaufen' | 'unveraendert' | 'angehalten'
  /* Wellenstart, Einzelstart: die Person wartet noch auf ihren Start · die Welle bzw. Person ist schon gestartet */
  | 'wartet' | 'schon-gestartet'
  /* Schutz vor Fehlerfassungen */
  | 'doppelt' | 'scansperre' | 'nachfrage' | 'schon-offen' | 'offene-erfassungen' | 'schon-entschieden';

export type Fehler = { ok: false; grund: Grund };
export type Erfolg<T = unknown> = { ok: true } & T;
export type Ergebnis<T = unknown> = Erfolg<T> | Fehler;

export const fehler = (grund: Grund): Fehler => ({ ok: false, grund });

/** Wen ein Start (oder das Zurücknehmen) meint: eine Welle oder eine Person. Ohne Angabe das Rennen. */
export interface StartZiel { welle?: number; teilnehmer?: string; quelle?: Quelle; getippt?: number }

/** Was ein Format können muss. Jedes Format ist ein eigener, austauschbarer Baustein. */
export interface Format {
  status(z: Zustand, k: Kontext): Status;
  /** ziel: beim Wellenstart die Welle, beim Einzelstart die Person. */
  starten(z: Zustand, k: Kontext, zeit: number, limit?: number, ziel?: StartZiel): Ergebnis<{ runde: number; limit?: number; welle?: number }>;
  startZurueck(z: Zustand, k: Kontext, ziel?: StartZiel): Ergebnis;
  /** Erfassung zählen. nachtraeglich: eine früher gesperrte Erfassung wird mit ihrem ursprünglichen Zeitpunkt gezählt. */
  zaehlen(z: Zustand, k: Kontext, id: string, zeit: number, nachtraeglich?: boolean): Ergebnis<{ runde: number; sek: number; gesamt?: number; imZiel?: boolean }>;
  letzteZurueck(z: Zustand, k: Kontext): Ergebnis<{ teilnehmer: string }>;
  zurueck(z: Zustand, k: Kontext, id: string): Ergebnis<{ teilnehmer: string }>;
  /** durchgang: nur Stoppuhr, beim Nachtragen am Ende (siehe Kommando „zeit“). */
  zeitSetzen(z: Zustand, k: Kontext, id: string, runde: number, sek: number | null, durchgang?: number, jetzt?: number): Ergebnis;
  raus(z: Zustand, k: Kontext, id: string, an: boolean, versehen?: boolean): Ergebnis<{ runde: number; versehen?: boolean }>;
  kannRausZurueck(z: Zustand, k: Kontext, id: string): boolean;
  zielschluss(z: Zustand, k: Kontext, zeit: number): Ergebnis<{ ausgeschieden: string[] }>;
  beenden(z: Zustand, k: Kontext): Ergebnis;
  wertung(z: Zustand, k: Kontext): Wertung;
  /** Zeitpunkt, ab dem die laufende Runde dieser Person zählt (für Scansperre und Sicherheitsnachfrage); null = keine laufende Runde. */
  bezug(z: Zustand, k: Kontext, id: string): number | null;
}
