import type { Teilnehmer, Zustand } from './typen';

export function leererZustand(): Zustand {
  return { runden: [], raus: {}, pausen: {}, start: null, durchfahrten: {}, folge: [], beendet: false, erfassungen: [], letzte: {} };
}

export const finde = (teilnehmer: Teilnehmer[], id: string): Teilnehmer | undefined => teilnehmer.find(p => p.id === id);

/** Reihenfolge bei Gleichstand: kleinere Startnummer zuerst, ohne Nummer ans Ende, sonst nach Name. */
export function nachStartnummer(a: Teilnehmer, b: Teilnehmer): number {
  const na = parseInt(a.startnummer, 10), nb = parseInt(b.startnummer, 10);
  if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb;
  if (Number.isNaN(na) !== Number.isNaN(nb)) return Number.isNaN(na) ? 1 : -1;
  return a.name.localeCompare(b.name, 'de');
}

/** Last One Standing: Zeitlimit für Runde r (0 = erste). Nie kürzer als 1:00; ohne gültige Einstellung 15:00. */
export const KUERZESTES_LIMIT = 60;
export function limitFuer(regeln: { limitSek: number; limitSchritt: number }, r: number): number {
  const basis = regeln.limitSek > 0 ? regeln.limitSek : 900;
  const schritt = regeln.limitSchritt > 0 ? regeln.limitSchritt : 0;
  return Math.max(KUERZESTES_LIMIT, basis - r * schritt);
}
