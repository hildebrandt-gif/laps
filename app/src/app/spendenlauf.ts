/*
  Spendenlauf (Teilpaket 3.4): was die Ansichten zeigen – Runden, Distanz, die gemeinsame Summe, der Stand zum Ziel und
  die Summen je Wertungsgruppe. Reine Funktionen über der Rennlogik (rennlogik/spenden.ts), mit Tests abgesichert.
  Beträge einzelner Personen gibt hier nur `spendenstand` her; Leaderboard, Urkunde und Ergebnisbild nutzen sie nicht.
*/
import { bisIchBeende, fmtEuro, spendenstand, zielStand } from '../rennlogik';
import type { Regeln, Spendenstand, Zeile } from '../rennlogik';
import type { RennenSicht } from './useRennen';
import { laengeText } from './zahl';

export const istSpendenlauf = (s: RennenSicht): boolean => s.rennen.regeln.format === 'spendenlauf';

/** Laufzeit in ganzen Minuten; null bei „Bis ich beende“. */
export const laufMinuten = (regeln: Regeln): number | null => (bisIchBeende(regeln) ? null : Math.round((regeln.dauerSek ?? 0) / 60));

export interface SpendeSicht {
  stand: Spendenstand;
  /** gemeinsame Summe als Text: „87,50 €“ */
  betrag: string;
  /** Distanz aller Runden zusammen: „17,2 km“; leer ohne Rundenlänge */
  distanz: string;
  /** Spendenziel: Text („100 €“), Anteil von 0 bis 1, erreicht – oder null ohne Ziel */
  ziel: { text: string; cent: number; anteil: number; erreicht: boolean; fehlt: string } | null;
  /** Wer angetreten ist (nicht „nicht angetreten“) */
  amStart: number;
}

/** Stand des Spendenlaufs für die gezeigten Zeilen (alle oder eine Wertungsgruppe). Das Ziel gilt nur für alle zusammen. */
export function spendeSicht(s: RennenSicht, zeilen: Zeile[] = s.W.zeilen, mitZiel = true): SpendeSicht {
  const regeln = s.rennen.regeln;
  const stand = spendenstand(zeilen);
  const z = mitZiel ? zielStand(stand.cent, regeln.spendenzielCent) : null;
  const zielCent = regeln.spendenzielCent ?? 0;
  return {
    stand,
    betrag: fmtEuro(stand.cent),
    distanz: laengeText(stand.runden * regeln.rundenKm),
    ziel: z ? { text: fmtEuro(zielCent, true), cent: zielCent, anteil: z.anteil, erreicht: z.erreicht, fehlt: fmtEuro(Math.max(0, zielCent - stand.cent)) } : null,
    amStart: zeilen.filter(x => x.status !== 'nicht-angetreten' && !s.z.dns[x.teilnehmer.id]).length
  };
}

export interface GruppenSumme { id: string; name: string; personen: number; runden: number; cent: number; betrag: string }

/**
 * Summe an Runden und Spenden je Wertungsgruppe, in der Reihenfolge, in der die Gruppen angelegt wurden – nur Gruppen
 * mit Personen. Ohne Wertungsgruppen: leer. `mitRest`: wer in keiner Gruppe steht, als eigene Zeile (id '').
 */
export function gruppenSummen(s: RennenSicht, mitRest = false): GruppenSumme[] {
  if (!s.daten.event.wertungsgruppen) return [];
  const gruppen = s.daten.event.gruppen ?? [];
  const summe = (id: string, name: string, zeilen: Zeile[]): GruppenSumme => {
    const st = spendenstand(zeilen);
    return { id, name, personen: zeilen.length, runden: st.runden, cent: st.cent, betrag: fmtEuro(st.cent) };
  };
  const liste = gruppen.map(g => summe(g.id, g.name, s.W.zeilen.filter(z => z.teilnehmer.gruppen?.includes(g.id)))).filter(g => g.personen > 0);
  if (!liste.length) return [];
  const rest = s.W.zeilen.filter(z => !z.teilnehmer.gruppen?.some(id => gruppen.some(g => g.id === id)));
  return mitRest && rest.length ? [...liste, summe('', '', rest)] : liste;
}

/** Name der Wertungsgruppe einer Person, leer ohne. */
export function gruppeVon(s: RennenSicht, gruppenIds: string[] | undefined): string {
  if (!s.daten.event.wertungsgruppen) return '';
  return (s.daten.event.gruppen ?? []).filter(g => gruppenIds?.includes(g.id)).map(g => g.name).join(', ');
}
