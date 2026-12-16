/*
  Schätzlauf (Teilpaket 3.3, design/AENDERUNGEN.md „Schätzlauf: Regeln und Screens“): was die Ansichten über die
  gemeinsame Rennlogik hinaus brauchen – der Knopf „Zeiten zeigen“, der Stand der Prognosen, die Auflösung Platz für
  Platz und die Auszeichnung „Schnellste Zeit“. Reine Funktionen, mit Tests abgesichert; gerechnet wird in der Rennlogik.
*/
import { useSyncExternalStore } from 'react';
import { fmtLimit, nachStartnummer, zielzeitVon } from '../rennlogik';
import type { Regeln, Teilnehmer, Zeile } from '../rennlogik';
import type { RennenSicht } from './useRennen';

export const istSchaetzlauf = (s: RennenSicht): boolean => s.rennen.regeln.format === 'schaetzlauf';
/** Schätzt jede Person ihre eigene Zeit? (sonst: dieselbe Zielzeit für alle) */
export const eigenePrognosen = (regeln: Regeln): boolean => regeln.format === 'schaetzlauf' && regeln.schaetzung !== 'gemeinsam';
/** Die gemeinsame Zielzeit in Sekunden, wenn es sie gibt (nach dem Start gilt eine Korrektur). */
export const zielzeitFuerAlle = (s: RennenSicht): number | null => (istSchaetzlauf(s) && !eigenePrognosen(s.rennen.regeln) ? zielzeitVon(s.z, s.rennen.regeln) : null);

/** Abweichung von der Prognose: „−0:04“ schneller als geschätzt, „+0:41“ langsamer, „±0:00“ genau getroffen. */
export const abweichungText = (sek: number): string => (sek > 0 ? '+' : sek < 0 ? '−' : '±') + fmtLimit(Math.abs(sek));
/** Zeit oder Prognose ohne führende Null („27:30“, „1:15:00“). */
export const zeitText = (sek: number): string => fmtLimit(sek);

/* ---------- „Zeiten zeigen“ ---------- */

// Reiner Anzeige-Zustand je Event, gemeinsam für Race Control und Leaderboard. Er wird nicht gespeichert:
// Nach dem Neuladen und bei jedem Start sind die Zeiten wieder verdeckt.
const sichtbar = new Set<string>();
const hoerer = new Set<() => void>();
const abonniere = (fn: () => void) => { hoerer.add(fn); return () => { hoerer.delete(fn); }; };

export function setzeZeitenSichtbar(eventId: string, an: boolean): void {
  if (sichtbar.has(eventId) === an) return;
  if (an) sichtbar.add(eventId); else sichtbar.delete(eventId);
  hoerer.forEach(fn => fn());
}
/** Sind die Zeiten dieses Events gerade eingeblendet? */
export function useZeitenSichtbar(eventId: string): boolean {
  return useSyncExternalStore(abonniere, () => sichtbar.has(eventId));
}

/* ---------- Prognosen vor dem Start ---------- */

export interface PrognosenStand { mit: number; von: number; fehlend: Teilnehmer[] }
/** Wie viele derer, die am Start stehen, haben eine Prognose – und wem fehlt sie? (nach Startnummer) */
export function prognosenStand(s: RennenSicht): PrognosenStand {
  const dabei = s.rennen.teilnehmer.filter(p => !s.z.dns[p.id]);
  // nur bei „Eigene Prognose“ kann eine fehlen – bei „Gleiche Zielzeit für alle“ gilt die Zielzeit für jede Person
  const fehlend = eigenePrognosen(s.rennen.regeln) ? dabei.filter(p => !((p.prognoseSek ?? 0) > 0)).sort(nachStartnummer) : [];
  return { mit: dabei.length - fehlend.length, von: dabei.length, fehlend };
}

/* ---------- Auflösung ---------- */

/**
 * Stand der Auflösung. Aufgedeckt sind alle Plätze ab `bisPlatz` (also die hinteren); bei 1 ist alles aufgelöst.
 * Wer keinen Platz hat (ohne Prognose, aufgegeben, nicht angetreten), steht von Beginn an da.
 */
export interface Aufloesung {
  /** 'vor': noch nicht gestartet · 'laeuft': Platz für Platz · 'fertig': alles aufgedeckt (auch: kein Schätzlauf) */
  stand: 'vor' | 'laeuft' | 'fertig';
  bisPlatz: number;
  /** der Platz, den der nächste Tipp aufdeckt (bei Gleichstand mehrere Personen); null, wenn nichts mehr verdeckt ist */
  naechster: number | null;
  /** wohin „Einen Platz zurück“ führt (neuer Wert für bisPlatz); null, wenn noch nichts aufgedeckt ist */
  zurueck: number | null;
  /** Wert für bisPlatz, mit dem die Auflösung beginnt: hinter dem letzten Platz */
  anfang: number;
}

/** Die vergebenen Plätze der Gesamtwertung, von hinten nach vorn (z. B. 5, 4, 3, 2, 1 oder bei Gleichstand 3, 1). */
const plaetzeVonHinten = (zeilen: Zeile[]): number[] => [...new Set(zeilen.map(z => z.platz).filter((p): p is number => p !== null))].sort((a, b) => b - a);

export function aufloesung(s: RennenSicht): Aufloesung {
  const plaetze = plaetzeVonHinten(s.W.zeilen);
  const anfang = (plaetze[0] ?? 0) + 1;
  if (!istSchaetzlauf(s)) return { stand: 'fertig', bisPlatz: 1, naechster: null, zurueck: null, anfang };
  const gespeichert = s.daten.lauf.aufloesung?.bisPlatz;
  // Aufgelöst wird erst nach dem Ende. Läuft das Rennen (wieder), ist alles verdeckt.
  if (s.st.phase !== 'beendet' || gespeichert === undefined) return { stand: 'vor', bisPlatz: anfang, naechster: plaetze[0] ?? null, zurueck: null, anfang };
  const bisPlatz = Math.max(1, Math.min(gespeichert, anfang));
  const naechster = plaetze.find(p => p < bisPlatz) ?? null;
  const dahinter = plaetze.filter(p => p >= bisPlatz);
  // „zurück“ verdeckt den zuletzt aufgedeckten Platz wieder
  const zurueck = dahinter.length ? (dahinter.length > 1 ? dahinter[dahinter.length - 2]! : anfang) : null;
  return { stand: naechster === null ? 'fertig' : 'laeuft', bisPlatz, naechster, zurueck, anfang };
}

/** Ist der Platz dieser Zeile schon aufgedeckt? (ohne Platz: immer) */
export const aufgedeckt = (a: Aufloesung, z: Zeile): boolean => a.stand === 'fertig' || (a.stand === 'laeuft' && (z.platz === null || z.platz >= a.bisPlatz));

/* ---------- Schnellste Zeit ---------- */

export interface SchnellsteZeit { namen: string[]; sek: number; /** Platz in der Schätzwertung; null = ohne Platz. Bei mehreren Namen der der ersten Person. */ platz: number | null; ids: string[] }
/** Die schnellste gelaufene Zeit unter allen im Ziel, auch ohne Prognose – eine Auszeichnung, kein Platz. Teilen sich mehrere die Zeit, stehen alle da. */
export function schnellsteZeit(s: RennenSicht): SchnellsteZeit | null {
  const imZiel = s.W.zeilen.filter(z => z.imZiel && z.gesamt !== null && z.status !== 'nicht-angetreten');
  if (!imZiel.length) return null;
  const sek = Math.min(...imZiel.map(z => z.gesamt!));
  const beste = imZiel.filter(z => z.gesamt === sek).sort((a, b) => nachStartnummer(a.teilnehmer, b.teilnehmer));
  return { namen: beste.map(z => z.teilnehmer.name), sek, platz: beste[0]!.platz, ids: beste.map(z => z.teilnehmer.id) };
}
