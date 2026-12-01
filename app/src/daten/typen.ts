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
import type { Eintrag, Regeln } from '../rennlogik';

/** Version des Datenformats. Ältere Stände werden beim Öffnen umgestellt. */
export const DATEN_VERSION = 1;

export interface Event {
  id: string;
  name: string;
  /** Datum als JJJJ-MM-TT oder leer. */
  datum: string;
  ort: string;
  erstelltAm: number;
  geaendertAm: number;
}

export interface Lauf {
  id: string;
  eventId: string;
  regeln: Regeln;
}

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
  vorname: string;
  nachname: string;
  kind: boolean;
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
  art: 'laps-sicherung';
  version: number;
  erstelltAm: number;
}

export const anzeigeName = (p: { vorname: string; nachname: string }): string => [p.vorname, p.nachname].filter(Boolean).join(' ');
