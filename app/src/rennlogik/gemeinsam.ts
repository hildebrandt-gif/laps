import type { FormatId, Regeln, Teilnehmer, Zustand } from './typen';

export function leererZustand(): Zustand {
  return { runden: [], raus: {}, pausen: {}, start: null, durchfahrten: {}, folge: [], beendet: false, erfassungen: [], letzte: {}, dns: {}, spaeter: {} };
}

export const finde = (teilnehmer: Teilnehmer[], id: string): Teilnehmer | undefined => teilnehmer.find(p => p.id === id);

/** Reihenfolge bei Gleichstand: kleinere Startnummer zuerst, ohne Nummer ans Ende, sonst nach Name. */
export function nachStartnummer(a: Teilnehmer, b: Teilnehmer): number {
  const na = parseInt(a.startnummer, 10), nb = parseInt(b.startnummer, 10);
  if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb;
  if (Number.isNaN(na) !== Number.isNaN(nb)) return Number.isNaN(na) ? 1 : -1;
  return a.name.localeCompare(b.name, 'de');
}

/** Formate, in denen ausscheidet, wer das Zeitlimit nicht schafft (Pace Race, Last One Standing). */
export const mitAusscheiden = (format: FormatId): boolean => format === 'pace-race' || format === 'last-one-standing';

/** Pace Race, Last One Standing: Zeitlimit für Runde r (0 = erste). Nie kürzer als 1:00; ohne gültige Einstellung 15:00. */
export const KUERZESTES_LIMIT = 60;
export function limitFuer(regeln: { limitSek: number; limitSchritt: number }, r: number): number {
  const basis = regeln.limitSek > 0 ? regeln.limitSek : 900;
  const schritt = regeln.limitSchritt > 0 ? regeln.limitSchritt : 0;
  return Math.max(KUERZESTES_LIMIT, basis - r * schritt);
}

/**
 * Formate mit einem gemeinsamen Start und Durchfahrten statt einzeln gestarteter Runden: Classic Race, der Schätzlauf,
 * der Spendenlauf und die Stoppuhr, die ihre Zeiten über denselben Baustein messen.
 */
export const mitDurchfahrten = (format: FormatId): boolean => format === 'klassisch' || format === 'schaetzlauf' || format === 'spendenlauf' || format === 'stoppuhr';

/** Die Stoppuhr wertet nichts: keine Plätze, kein Ziel, keine Laufzeit – gezählt wird, bis von Hand beendet wird. */
export const ohneWertung = (format: FormatId): boolean => format === 'stoppuhr';

/** Spendenlauf ohne feste Laufzeit („Bis ich beende“) und Stoppuhr: Die Runden zählen, bis die Rennleitung beendet. */
export const bisIchBeende = (regeln: Regeln): boolean => regeln.format === 'stoppuhr' || (regeln.format === 'spendenlauf' && !((regeln.dauerSek ?? 0) > 0));

/** Schätzlauf mit „Gleiche Zielzeit für alle“: die geltende Zielzeit in Sekunden (nach dem Start korrigiert, sonst aus den Regeln); null = keine. */
export function zielzeitVon(z: Zustand, regeln: Regeln): number | null {
  const sek = z.zielzeit ?? regeln.zielzeitSek ?? 0;
  return sek > 0 ? sek : null;
}

/** Schätzlauf: die geltende Prognose einer Person in Sekunden – die gemeinsame Zielzeit, sonst die eigene; null = keine. */
export function prognoseVon(z: Zustand, regeln: Regeln, p: Teilnehmer): number | null {
  if (regeln.schaetzung === 'gemeinsam') return zielzeitVon(z, regeln);
  const korrigiert = z.prognosen?.[p.id];
  if (korrigiert !== undefined) return korrigiert;
  return (p.prognoseSek ?? 0) > 0 ? p.prognoseSek! : null;
}

/** Classic Race: Wertungsart. Ohne Angabe (Events aus Paket 1) entscheidet die Rundenzahl. */
export function wertungsart(regeln: Regeln): 'strecke' | 'runden' | 'zeit' {
  return regeln.wertungsart ?? (regeln.runden > 1 ? 'runden' : 'strecke');
}

/** Classic Race: Zahl der Runden bis ins Ziel. Bei fester Zeit gibt es kein Ziel nach Runden. */
export const rundenSoll = (regeln: Regeln): number => (regeln.wertungsart === 'zeit' || ohneWertung(regeln.format) ? Infinity : regeln.runden);

/** Classic Race und Spendenlauf mit fester Zeit: Laufzeit in Millisekunden, sonst null (auch beim Spendenlauf „Bis ich beende“). */
export const laufzeitMs = (regeln: Regeln): number | null => (regeln.wertungsart === 'zeit' && !bisIchBeende(regeln) ? Math.max(0, regeln.dauerSek ?? 0) * 1000 : null);
