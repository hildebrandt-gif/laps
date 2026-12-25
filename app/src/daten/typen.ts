/*
  Datenmodell (docs/05)
  ---------------------
  Event      Name, Datum, Ort; Teilnehmerliste und Startnummern gelten innerhalb des Events.
  Lauf       Format und Regeln, Zeitmessung, Ergebnisse. In V1 genau ein Lauf pro Event, ohne sichtbare Verwaltung.
  Person     dauerhaft gespeicherte Stammdaten (nur Name).
  Teilnahme  eine Person in einem Lauf, mit allen wettkampfrelevanten Angaben als eigene Kopie –
             so bleiben alte Ergebnisse und Urkunden unverändert, wenn sich Stammdaten später ändern.
  Protokoll  alle Eingaben des Laufs als Rohdaten-Einträge (siehe rennlogik/typen.ts).

  Datenschutz: keine E-Mail-Adressen, Telefonnummern, Geburtsdaten, Adressen oder freien Notizen.
  Geschlecht und Wertungsgruppe kommen mit dem Paket „Wertungsgruppen“ als weitere Felder der Teilnahme dazu.
*/
import type { Eintrag, Geschlecht, Regeln, Sponsor } from '../rennlogik';
import { t } from '../texte/de';

/** Version des Datenformats. Ältere Stände werden beim Öffnen umgestellt. */
export const DATEN_VERSION = 1;

/** Eine frei benannte Wertungsgruppe, z. B. „Jugend“ oder „Team Nord“. Jede bekommt ihre eigene Wertung. */
export interface Wertungsgruppe {
  id: string;
  name: string;
}
/** Längster Name einer Wertungsgruppe. */
export const GRUPPENNAME_MAX = 24;

/**
 * Darf eine Wertungsgruppe so heißen? Nicht leer, nicht zu lang, und kein Name, den es als Wertung schon gibt
 * (eine andere Gruppe oder „Gesamt“, „Kids“, „Damen“, „Herren“, „Divers“) – sonst stünde er doppelt in der Auswahl.
 * `ausser`: die Gruppe, die gerade umbenannt wird.
 */
export function gruppenNameFehler(name: string, vorhandene: Wertungsgruppe[], ausser?: string): 'name-fehlt' | 'name-zu-lang' | 'gruppe-vorhanden' | null {
  const neu = name.trim().toLocaleLowerCase('de');
  if (!neu) return 'name-fehlt';
  if (name.trim().length > GRUPPENNAME_MAX) return 'name-zu-lang';
  const w = t.ergebnis.wertung;
  const vergeben = [w.gesamt, w.kids, w.damen, w.herren, w.divers, ...vorhandene.filter(g => g.id !== ausser).map(g => g.name)];
  return vergeben.some(v => v.trim().toLocaleLowerCase('de') === neu) ? 'gruppe-vorhanden' : null;
}

export interface Event {
  id: string;
  name: string;
  /** Datum als JJJJ-MM-TT oder leer. */
  datum: string;
  ort: string;
  /** Geplante Startzeit als HH:MM oder leer. Nur zur Anzeige; gemessen wird ab dem tatsächlichen Start. */
  startzeit?: string;
  /** Solange das Event im Assistenten angelegt wird: der Schritt, bei dem es weitergeht (2–4). Fehlt nach dem Speichern. */
  vorbereitung?: number;
  /** Schalter „Wertungsgruppen“ in der Teilnehmerliste: blendet Geschlecht, Wertungsgruppe und „Kind“ ein. Standard: aus. */
  wertungsgruppen?: boolean;
  /** Die frei benannten Wertungsgruppen dieses Events, in der Reihenfolge, in der sie angelegt wurden (Teilpaket 3.2). */
  gruppen?: Wertungsgruppe[];
  /** Schalter „Startnummern beim Verschieben anpassen“. Standard: an. */
  nummernAnpassen?: boolean;
  /**
   * Für dieses Event wurden schon Startnummern gedruckt oder als PDF geteilt. Nur dann warnt die Teilnehmerliste,
   * bevor sich Startnummern durch Verschieben ändern (design/AENDERUNGEN.md, Teilpaket 2.17 Nr. 11).
   */
  startnummernGedruckt?: boolean;
  /** Proberennen: ein normales Event mit Beispiel-Teilnehmern, das nie als Event zählt und nicht in „Meine Events“ steht. */
  probe?: boolean;
  /**
   * Spendenlauf: freiwilliger Link zur eigenen Spendenseite des Veranstalters (beginnt mit https://). Daraus entsteht
   * der Spenden-QR-Code für Zuschauer. AnyRace nimmt kein Geld an; Spenden über den Link zählen nicht in die Summe.
   */
  spendenlink?: string;
  erstelltAm: number;
  geaendertAm: number;
}

/**
 * Optionen eines Laufs, die den Ablauf betreffen, nicht die Wertung (die steht in den Regeln).
 * Voreingestellt nach den Standards der App-Einstellungen, änderbar pro Event.
 */
export interface Optionen {
  /** Start-Countdown ab 3 Sekunden. */
  countdown: boolean;
  toene: boolean;
  /** Pace Up: vorläufiger Platz während der Runde. */
  vorlaeufig: boolean;
  /** Classic Race: Glocke zur letzten Runde. */
  glocke: boolean;
  /** Zieleingabe mit Bluetooth-Scanner. Standard: aus; nur eingeschaltet hört die App auf Scanner-Eingaben. */
  scanner: boolean;
  /** Zieleingabe „Startnummer eintippen“ anbieten. Standard: an; aus verschwindet der Knopf (Antippen bleibt immer). */
  nummer: boolean;
  /** Zieleingabe „Kamera-Scan“ anbieten. Standard: an. */
  kamera: boolean;
  /** Urkunden: Platzierung zeigen. Aus: alle bekommen „Finisher“, nirgends ein Platz (Auswahl „Keine“). */
  urkundePlatz: boolean;
  /** Urkunden: nur Platz 1 bis 3 zeigen, alle anderen „Finisher“ ohne Platz (Auswahl „Nur Platz 1 bis 3“; gilt nur mit urkundePlatz). */
  urkundeNurPodest: boolean;
  /** Urkunden im Classic Race über eine feste Strecke: die Leiste „Zieleinlauf“ zeigen. */
  urkundeZieleinlauf: boolean;
  /** Ziel-Leiste im Leaderboard (Classic Race, Pace Race): Antippen erfasst dort den Zieleinlauf. Aus: reine Anzeige. */
  zielLeiste: boolean;
}

export const STANDARD_OPTIONEN: Optionen = { countdown: true, toene: true, vorlaeufig: true, glocke: true, scanner: false, nummer: true, kamera: true, urkundePlatz: true, urkundeNurPodest: false, urkundeZieleinlauf: true, zielLeiste: true };

export interface Lauf {
  id: string;
  eventId: string;
  regeln: Regeln;
  /** Fehlt bei Events aus Paket 1: dann gelten die Standards. */
  optionen?: Optionen;
  /**
   * Schätzlauf: Stand der Auflösung (design/AENDERUNGEN.md, „Schätzlauf“). Fehlt, solange die Auflösung nicht begonnen hat.
   * Aufgedeckt sind alle Plätze ab bisPlatz (Platz für Platz von hinten nach vorn); bei 1 ist alles aufgelöst.
   * Gespeichert, damit es nach dem Neuladen beim selben Platz weitergeht.
   */
  aufloesung?: { bisPlatz: number };
}

export const optionenVon = (lauf: Lauf): Optionen => ({ ...STANDARD_OPTIONEN, ...lauf.optionen });

/**
 * Urkunden, Auswahl „Platzierung“ (design/AENDERUNGEN.md): alle Plätze, nur Platz 1 bis 3 oder keine. Gespeichert als zwei
 * Schalter – so gilt die Einstellung aus dem früheren Schalter „Platzierung zeigen“ weiter (an = alle, aus = keine).
 */
export type UrkundenPlaetze = 'alle' | 'podest' | 'keine';
export const urkundenPlaetze = (o: Optionen): UrkundenPlaetze => (!o.urkundePlatz ? 'keine' : o.urkundeNurPodest ? 'podest' : 'alle');
export const mitUrkundenPlaetzen = (wahl: UrkundenPlaetze): Pick<Optionen, 'urkundePlatz' | 'urkundeNurPodest'> => ({ urkundePlatz: wahl !== 'keine', urkundeNurPodest: wahl === 'podest' });

export interface Person {
  id: string;
  vorname: string;
  nachname: string;
  anonymisiert?: boolean;
}

export interface Teilnahme {
  id: string;
  eventId: string;
  laufId: string;
  personId: string;
  /** Position in der Teilnehmerliste. */
  reihenfolge: number;
  startnummer: string;
  /** Die Startnummer wurde von Hand festgelegt und passt sich beim Verschieben nicht an. */
  nummerFest?: boolean;
  vorname: string;
  nachname: string;
  kind: boolean;
  /** Optional; ohne Angabe steht die Person in keiner Geschlechterwertung. Unabhängig von „Kind“ und Wertungsgruppe. */
  geschlecht?: Geschlecht;
  /**
   * Kennungen der Wertungsgruppen (Event.gruppen). Als Liste gespeichert, damit mehrere Gruppen pro Person später
   * ohne Datenumbau möglich sind; die Bedienung erlaubt vorerst höchstens eine (design/AENDERUNGEN.md Nr. 4).
   */
  gruppen?: string[];
  /**
   * Schätzlauf: die eigene Prognose in ganzen Sekunden, wie sie vor dem Start eingetragen wurde (docs/05: Die Prognose
   * gehört zur Teilnahme). Ab dem Start gesperrt; Korrekturen stehen dann im Protokoll (Kommando „prognose“).
   */
  prognoseSek?: number;
  /**
   * Spendenlauf: die Sponsoren dieser Person (Name freiwillig, Betrag pro Runde oder fest, Höchstbetrag). Keine Adressen
   * und Kontaktdaten. Nie gesperrt: eintragbar vor, während und nach dem Lauf (design/AENDERUNGEN.md, „Spendenlauf“).
   */
  sponsoren?: Sponsor[];
  /**
   * Wellenstart: die Welle (1, 2, 3 …), wie sie vor dem Start eingetragen wurde; ohne Angabe Welle 1. Nach dem Start
   * wird nur über das Protokoll umgesetzt (Kommando „welle“). Bei anderen Startarten bleibt sie gespeichert, zählt aber nicht.
   */
  welle?: number;
}

/** Längster Spendenlink. Längere Links ergäben einen QR-Code, der sich auf einem Aushang schlecht scannen lässt. */
export const SPENDENLINK_MAX = 300;

/** Darf der Spendenlink so lauten? Leer ist erlaubt (kein Link). Sonst: eine Adresse, die mit https:// beginnt. */
export function spendenlinkFehler(text: string): 'kein-https' | 'ungueltig' | 'zu-lang' | null {
  const link = text.trim();
  if (!link) return null;
  if (!/^https:\/\//i.test(link)) return 'kein-https';
  if (link.length > SPENDENLINK_MAX) return 'zu-lang';
  if (/\s/.test(link)) return 'ungueltig';
  try { const u = new URL(link); return u.protocol === 'https:' && u.hostname.includes('.') ? null : 'ungueltig'; } catch { return 'ungueltig'; }
}

export type ProtokollEintrag = Eintrag & { laufId: string; nr: number };

/** Alles, was zu einem Event gehört. */
export interface EventDaten {
  event: Event;
  lauf: Lauf;
  personen: Person[];
  teilnahmen: Teilnahme[];
  protokoll: ProtokollEintrag[];
}

/** Sicherungsdatei eines Events. */
export interface Sicherung extends EventDaten {
  /** Kennung in der Datei. Bleibt nach der Umbenennung in AnyRace bewusst so: Alte und neue Sicherungen werden gleich gelesen. */
  art: 'laps-sicherung';
  version: number;
  erstelltAm: number;
}

/** Sicherung aller Events in einer Datei (App-Einstellungen → „Daten auf diesem Gerät“), z. B. vor einem Gerätewechsel. */
export interface SicherungAlle {
  art: 'laps-sicherung-alle';
  version: number;
  erstelltAm: number;
  events: Sicherung[];
}

/** Der gespeicherte Name. Leer, wenn der Name entfernt wurde („Namen entfernen“). */
export const anzeigeName = (p: { vorname: string; nachname: string }): string => [p.vorname, p.nachname].filter(Boolean).join(' ');
/** Was statt eines Namens dasteht: der Name – oder „Startnummer 07“, wenn er entfernt wurde. */
export const nameOderNummer = (p: { vorname: string; nachname: string; startnummer: string }): string => anzeigeName(p) || t.rennen.ohneNamen(p.startnummer.padStart(2, '0'));
/** Wurde der Name entfernt? (für Ansichten, die nur den fertigen Namen aus `alsRennen` kennen) */
export const istOhneNamen = (p: { name: string; startnummer: string }): boolean => p.name === t.rennen.ohneNamen(p.startnummer.padStart(2, '0'));
/** Auf den Kacheln steht die Nummer schon groß: dort „ohne Namen“ statt „Startnummer 07“. */
export const kachelName = (p: { name: string; startnummer: string }): string => (istOhneNamen(p) ? t.rennen.kachelOhneNamen : p.name);
