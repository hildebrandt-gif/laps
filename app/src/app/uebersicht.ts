/*
  „Meine Events“: Reihenfolge der Events, Auswahl des Events für den großen Bereich oben und die
  Angabe von Strecke und Regeln in einer Zeile. Reine Funktionen, mit Tests abgesichert.
*/
import type { EventUebersicht } from '../daten';
import { wertungsart } from '../rennlogik';
import type { Regeln } from '../rennlogik';
import { t } from '../texte/de';
import { tageBis } from './datum';
import { laengeText } from './zahl';

/** Strecke und Regeln in einer Zeile, z. B. „5 km“, „12 × 400 m“, „30 min · 400 m“. */
export function streckeText(r: Regeln): string {
  const laenge = laengeText(r.rundenKm);
  if (r.format === 'klassisch') {
    const art = wertungsart(r);
    if (art === 'zeit') return t.meineEvents.minuten(Math.round((r.dauerSek ?? 0) / 60), laenge);
    return art === 'runden' && laenge ? t.meineEvents.mal(r.runden, laenge) : laenge;
  }
  if (r.format === 'pace-up') return laenge ? t.meineEvents.mal(r.runden, laenge) : '';
  return laenge;
}

const RANG = { laeuft: 0, startbereit: 1, 'in-vorbereitung': 1, 'nicht-lesbar': 2, abgeschlossen: 3 } as const;

/** Reihenfolge: laufende Rennen zuerst, dann die geplanten (das nächste zuerst, ohne Datum ans Ende), dann die abgeschlossenen (das jüngste zuerst). */
export function sortiere(liste: EventUebersicht[]): EventUebersicht[] {
  const tag = (u: EventUebersicht) => u.event.datum || '';
  return [...liste].sort((a, b) => {
    const r = RANG[a.stand] - RANG[b.stand];
    if (r) return r;
    if (a.stand === 'abgeschlossen') return tag(b).localeCompare(tag(a)) || b.event.geaendertAm - a.event.geaendertAm;
    if (!tag(a) !== !tag(b)) return tag(a) ? -1 : 1;
    return tag(a).localeCompare(tag(b)) || b.event.geaendertAm - a.event.geaendertAm;
  });
}

/** Das Event für den großen Bereich oben: ein laufendes Rennen, sonst das nächste geplante. */
export function waehleHeld(sortiert: EventUebersicht[], jetzt: Date): EventUebersicht | undefined {
  const offen = sortiert.filter(u => u.stand === 'laeuft' || u.stand === 'startbereit' || u.stand === 'in-vorbereitung');
  if (!offen.length || offen[0]!.stand === 'laeuft') return offen[0];
  // Geplante Events, deren Datum schon vorbei ist, rücken hinter die kommenden.
  return offen.find(u => (tageBis(u.event.datum, jetzt) ?? 0) >= 0) ?? offen[0];
}
