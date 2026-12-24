/*
  Spendenlauf: die Beträge
  ------------------------
  Regeln (design/AENDERUNGEN.md, „Spendenlauf: Regeln und Screens“; docs/05, „Spendenlauf (Teilpaket 3.4)“):
    – Je Sponsor ein Betrag pro Runde (auf Wunsch mit Höchstbetrag) oder ein Festbetrag.
    – Der Festbetrag gilt unabhängig von der Rundenzahl, zählt aber erst ab der ersten Runde: Wer keine Runde läuft
      (also auch, wer nicht angetreten ist), bringt nichts ein.
    – Gerechnet wird in ganzen Cent, ohne Runden.
  Beträge einzelner Personen stehen nur in der Sponsorenliste, der Spendenliste und auf den Abrechnungen – nie im
  Leaderboard, auf der Urkunde oder im Ergebnisbild. Deshalb stehen sie nicht in der Wertung, sondern hier.
*/
import type { Sponsor, Teilnehmer, Zeile } from './typen';

/** Grenzen der Eingabe: Betrag je Sponsor von 0,01 € bis 9.999,99 €, Name höchstens 40 Zeichen. */
export const SPONSOR_CENT_MAX = 999_999;
export const SPONSOR_NAME_MAX = 40;
/** Spendenziel: ganze Euro, höchstens eine Million. */
export const SPENDENZIEL_EURO_MAX = 1_000_000;

/** Was dieser Sponsor bei so vielen Runden zahlt, in Cent. */
export function sponsorBetrag(s: Sponsor, runden: number): number {
  if (!(runden > 0) || !(s.cent > 0)) return 0;
  if (s.art === 'fest') return s.cent;
  const betrag = s.cent * runden;
  return s.hoechstCent !== undefined && s.hoechstCent > 0 ? Math.min(betrag, s.hoechstCent) : betrag;
}

/** Was alle Sponsoren einer Person zusammen bei so vielen Runden zahlen, in Cent. */
export const spendeBei = (sponsoren: Sponsor[] | undefined, runden: number): number => (sponsoren ?? []).reduce((summe, s) => summe + sponsorBetrag(s, runden), 0);

/** Zählt ein Sponsor? Zeilen ohne Betrag sind leer und werden nicht gespeichert. */
export const sponsorGilt = (s: Sponsor): boolean => s.cent > 0;

/** Sponsoren, wie sie gespeichert werden: ohne leere Zeilen, Name gekürzt, Höchstbetrag nur bei „pro Runde“. */
export function sponsorenBereinigt(liste: Sponsor[]): Sponsor[] {
  return liste.filter(sponsorGilt).map(s => ({
    id: s.id, name: s.name.trim().slice(0, SPONSOR_NAME_MAX), art: s.art, cent: Math.min(Math.round(s.cent), SPONSOR_CENT_MAX),
    ...(s.art === 'runde' && s.hoechstCent !== undefined && s.hoechstCent > 0 ? { hoechstCent: Math.min(Math.round(s.hoechstCent), SPONSOR_CENT_MAX) } : {})
  }));
}

export interface SpendenPosten { sponsor: Sponsor; cent: number }
export interface SpendenPerson {
  teilnehmer: Teilnehmer;
  status: Zeile['status'];
  runden: number;
  cent: number;
  posten: SpendenPosten[];
}
export interface Spendenstand {
  personen: SpendenPerson[];
  runden: number;
  cent: number;
  /** Zahl der Sponsoren-Einträge (derselbe Sponsor bei zwei Personen zählt zweimal). */
  sponsoren: number;
  /** Wie viele Personen mindestens einen Sponsor haben. */
  mitSponsor: number;
}

/** Runden und Beträge für die Zeilen einer Wertung (alle oder eine Gruppe), in deren Reihenfolge. */
export function spendenstand(zeilen: Zeile[]): Spendenstand {
  const personen: SpendenPerson[] = zeilen.map(z => {
    const posten = (z.teilnehmer.sponsoren ?? []).filter(sponsorGilt).map(sponsor => ({ sponsor, cent: sponsorBetrag(sponsor, z.runden) }));
    return { teilnehmer: z.teilnehmer, status: z.status, runden: z.runden, cent: posten.reduce((n, p) => n + p.cent, 0), posten };
  });
  return {
    personen,
    runden: personen.reduce((n, p) => n + p.runden, 0),
    cent: personen.reduce((n, p) => n + p.cent, 0),
    sponsoren: personen.reduce((n, p) => n + p.posten.length, 0),
    mitSponsor: personen.filter(p => p.posten.length > 0).length
  };
}

/** Stand zum Spendenziel: Anteil von 0 bis 1 und ob es erreicht ist. Ohne Ziel null. */
export function zielStand(cent: number, zielCent: number | undefined): { anteil: number; erreicht: boolean } | null {
  if (!zielCent || !(zielCent > 0)) return null;
  return { anteil: Math.max(0, Math.min(1, cent / zielCent)), erreicht: cent >= zielCent };
}

/* ---------- Beträge lesen und schreiben ---------- */

/** „113,50 €“, „1.250,00 €“. ganz: ohne Nachkommastellen, wenn es keine gibt („100 €“). */
export function fmtEuro(cent: number, ganz = false): string {
  const c = Math.round(Math.abs(cent));
  const euro = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const rest = c % 100;
  return (cent < 0 ? '−' : '') + euro + (ganz && rest === 0 ? '' : ',' + String(rest).padStart(2, '0')) + ' €';
}

/** Betrag ohne Währungszeichen, für Eingabefelder: „0,50“. */
export const fmtBetrag = (cent: number): string => fmtEuro(cent).replace(/\.| €/g, '');

/**
 * Liest einen eingetippten Betrag in Cent: „0,5“, „0.50“, „1,50 €“, „20“. Leer ist null; alles andere, was kein
 * Betrag von 0 bis 9.999,99 € mit höchstens zwei Nachkommastellen ist, NaN.
 */
export function parseEuro(text: string): number | null {
  const roh = text.replace(/€|\s/g, '');
  if (!roh) return null;
  const m = /^(\d{1,4})(?:[.,](\d{1,2}))?$/.exec(roh);
  if (!m) return NaN;
  return Number(m[1]) * 100 + (m[2] ? Number(m[2].padEnd(2, '0')) : 0);
}
