/*
  Direktlink ins Proberennen (design/AENDERUNGEN.md, „Direktlink ins Proberennen (App)“): Die Webseite verweist mit
  „?probe“ auf die Auswahl des Proberennens und mit „?probe=classic-race“, „?probe=pace-up“, „?probe=pace-race“,
  „?probe=last-one-standing“, „?probe=schaetzlauf“, „?probe=spendenlauf“ und „?probe=stoppuhr“ direkt auf ein Format. Der Zusatz wird beim Laden der App einmal gelesen und sofort aus der Adresse genommen:
  Ein Neuladen startet nicht erneut, und das Icon auf dem Home-Bildschirm behält die normale Adresse.
*/
import type { FormatId } from '../rennlogik';
import { keinNeustart } from './neustart';

/** Was der Link verlangt: die Auswahl öffnen oder ein Format sofort starten */
export type Direktlink = { art: 'wahl' } | { art: 'format'; format: FormatId };

/** Namen der Formate in der Adresse (wie auf der Webseite), nicht die internen Kennungen */
const FORMATE: Record<string, FormatId> = { 'classic-race': 'klassisch', 'pace-up': 'pace-up', 'pace-race': 'pace-race', 'last-one-standing': 'last-one-standing', schaetzlauf: 'schaetzlauf', spendenlauf: 'spendenlauf', stoppuhr: 'stoppuhr' };

/** Liest den Zusatz der Adresse („?probe“, „?probe=pace-up“). Ohne „probe“ oder mit unbekanntem Wert: nichts. */
export function leseDirektlink(zusatz: string): Direktlink | null {
  const werte = new URLSearchParams(zusatz).getAll('probe');
  if (!werte.length) return null;
  const wert = werte[0]!.trim().toLowerCase();
  if (wert === '') return { art: 'wahl' };
  const format = Object.hasOwn(FORMATE, wert) ? FORMATE[wert] : undefined;
  return format ? { art: 'format', format } : null;
}

/** Der Zusatz, wie ihn die Webseite schreibt: „?probe“ für die Auswahl, „?probe=pace-up“ für ein Format. */
export function schreibeDirektlink(link: Direktlink): string {
  if (link.art === 'wahl') return '?probe';
  return '?probe=' + Object.keys(FORMATE).find(name => FORMATE[name] === link.format);
}

/** Die Adresse ohne den Zusatz „probe“; alles andere bleibt, wie es ist. */
export function ohneDirektlink(adresse: string): string {
  const u = new URL(adresse);
  u.searchParams.delete('probe');
  return u.pathname + u.search + u.hash;
}

// Beim Laden der App: lesen, merken und die Adresse bereinigen (auch bei unbekanntem Wert).
let offen: Direktlink | null = null;
let zusatz = '';
if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('probe')) {
  offen = leseDirektlink(window.location.search);
  window.history.replaceState(window.history.state, '', ohneDirektlink(window.location.href));
  // Der Link ist eine ausdrückliche Wahl: Die App springt dann nicht von selbst in ein laufendes eigenes Rennen.
  if (offen) { keinNeustart(); zusatz = schreibeDirektlink(offen); }
}

/**
 * Mit welchem Direktlink die App geladen wurde („?probe=pace-up“), sonst ''. Nur für die Reichweitenmessung
 * (app/messung.ts): Der Aufruf der App wird mit diesem Zusatz gezählt, obwohl er sofort aus der Adresse genommen wird.
 */
export const direktlinkZusatz = (): string => zusatz;

/** Der Auftrag aus der Adresse – genau einmal; danach ist er erledigt. */
export function nimmDirektlink(): Direktlink | null {
  const auftrag = offen;
  offen = null;
  return auftrag;
}
