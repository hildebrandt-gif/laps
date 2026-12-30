/*
  „Meine Events“: Reihenfolge der Events, Auswahl des Events für den großen Bereich oben und die
  Angabe von Strecke und Regeln in einer Zeile. Reine Funktionen, mit Tests abgesichert.
*/
import type { EventUebersicht } from '../daten';
import { bisIchBeende, wertungsart, mitDurchfahrten } from '../rennlogik';
import type { Regeln } from '../rennlogik';
import { t } from '../texte/de';
import { tageBis } from './datum';
import { laengeText } from './zahl';

/** Strecke und Regeln in einer Zeile, z. B. „5 km“, „12 × 400 m“, „30 min · 400 m“, „Runden à 1 km“. */
export function streckeText(r: Regeln): string {
  const laenge = laengeText(r.rundenKm);
  // Stoppuhr: was gezählt wird, mit der Länge, wenn eine eingetragen ist („Runden à 400 m“, „Bahnen“)
  if (r.format === 'stoppuhr') return t.stoppuhr.strecke(r.einheit ?? 'runden', laenge);
  if (mitDurchfahrten(r.format)) {
    // Spendenlauf ohne feste Zeit: nur die Rundenlänge
    if (bisIchBeende(r)) return laenge ? t.meineEvents.rundenA(laenge) : '';
    const art = wertungsart(r);
    if (art === 'zeit') return t.meineEvents.minuten(Math.round((r.dauerSek ?? 0) / 60), laenge);
    return art === 'runden' && laenge ? t.meineEvents.mal(r.runden, laenge) : laenge;
  }
  if (r.format === 'pace-up') return laenge ? t.meineEvents.mal(r.runden, laenge) : '';
  return laenge ? t.meineEvents.rundenA(laenge) : '';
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

/** Ein Rennen gilt als „wird gerade bedient“, wenn es gestartet und nicht beendet ist und zuletzt vor höchstens so vielen Stunden etwas eingegeben wurde. */
export const AKTIV_STUNDEN = 12;

/**
 * Rennen, die gerade wirklich laufen. Ein vor Tagen gestartetes und nie beendetes (Test-)Rennen zählt nicht dazu:
 * Es hält weder den Hinweis „Neue Version“ zurück, noch führt die App beim Öffnen dorthin.
 */
export function aktiveRennen(liste: EventUebersicht[], jetzt: number): EventUebersicht[] {
  return liste.filter(u => u.stand === 'laeuft' && jetzt - u.event.geaendertAm < AKTIV_STUNDEN * 3_600_000);
}
