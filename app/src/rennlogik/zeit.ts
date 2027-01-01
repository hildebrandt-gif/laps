/*
  Zeiten: Wertung, Anzeige, Eingabe
  ---------------------------------
  Gespeichert wird in Millisekunden. Gewertet und angezeigt wird in ganzen Sekunden, immer abgerundet
  (wie App 2.1: 9:40,999 gilt als 9:40) – oder, je Event, in Zehntelsekunden, genauso abgerundet (9:40,99 gilt als
  9:40,9; docs/05, Abschnitt 6 und „Zeitauflösung in Zehnteln“). Diese eine Stelle bestimmt die Wertungsauflösung:
  Gewertete Zeiten sind Zahlen in Sekunden, in Zehntel-Events mit einer Nachkommastelle.
*/
import type { Regeln } from './typen';

/** Wertungsauflösung eines Events. */
export type Zeitaufloesung = 'sekunden' | 'zehntel';

/** Zehntel gibt es nur beim Classic Race (Strecke oder Runden, nicht „Feste Zeit“) und bei der Stoppuhr. */
export const kannZehntel = (regeln: Regeln): boolean =>
  regeln.format === 'stoppuhr' || (regeln.format === 'klassisch' && regeln.wertungsart !== 'zeit');

/**
 * Vorauswahl nach der Strecke (docs/05): Classic Race bis 1 km Gesamtstrecke Zehntel, darüber Sekunden;
 * Stoppuhr ohne Länge oder mit Runden bis 1 km Zehntel, darüber Sekunden. Alles andere: Sekunden.
 */
export function aufloesungVorschlag(regeln: Regeln): Zeitaufloesung {
  if (!kannZehntel(regeln)) return 'sekunden';
  if (regeln.format === 'stoppuhr') return regeln.rundenKm <= 1 ? 'zehntel' : 'sekunden';
  const km = Math.round((regeln.wertungsart === 'strecke' ? 1 : regeln.runden) * regeln.rundenKm * 1000) / 1000;
  return km > 0 && km <= 1 ? 'zehntel' : 'sekunden';
}

/**
 * Die Auflösung, die für dieses Event gilt. Ohne Angabe Sekunden – so bleiben alle Events von vor der Einführung
 * und die Tests zu App 2.1 unverändert. 'auto' (neu angelegte Events) folgt der Vorauswahl nach der Strecke.
 */
export function aufloesungVon(regeln: Regeln): Zeitaufloesung {
  if (!kannZehntel(regeln)) return 'sekunden';
  const wahl = regeln.zeitaufloesung;
  return wahl === 'auto' ? aufloesungVorschlag(regeln) : wahl ?? 'sekunden';
}

/** Millisekunden → gewertete Zeit in Sekunden, abgerundet auf ganze Sekunden oder auf Zehntel. */
export const sek = (ms: number, a: Zeitaufloesung = 'sekunden'): number => (a === 'zehntel' ? Math.floor(ms / 100) / 10 : Math.floor(ms / 1000));

/** Ergebnis einer Rechnung mit gewerteten Zeiten (Differenz, Summe) ohne Rundungsreste: 24,6 − 12,3 = 12,3. */
export const glatt = (s: number): number => Math.round(s * 10) / 10;

/** Eine eingegebene Zeit in der Auflösung des Events: In Sekunden-Events zählen nur ganze Sekunden (abgerundet). */
export const inAufloesung = (s: number, a: Zeitaufloesung): number => (a === 'zehntel' ? glatt(s) : Math.floor(glatt(s)));

/** 580 → „09:40“, 3750 → „1:02:30“; in Zehnteln ohne führende Null, überall gleich: 12,3 → „0:12,3“, 12 → „0:12,0“, 81,5 → „1:21,5“. */
export function fmtZeit(s: number | null | undefined, a: Zeitaufloesung = 'sekunden'): string {
  if (s == null || Number.isNaN(s)) return '';
  const zehntel = a === 'zehntel' ? Math.max(0, Math.round(s * 10)) : null;
  s = zehntel !== null ? Math.floor(zehntel / 10) : Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  const mm = h ? h + ':' + String(m).padStart(2, '0') : zehntel !== null ? String(m) : String(m).padStart(2, '0');
  return mm + ':' + String(x).padStart(2, '0') + (zehntel !== null ? ',' + (zehntel % 10) : '');
}

/** Zeitlimit ohne führende Null: 480 → „8:00“, 90 → „1:30“, 3750 → „1:02:30“. */
export const fmtLimit = (s: number, a: Zeitaufloesung = 'sekunden'): string => fmtZeit(s, a).replace(/^0(?=\d:)/, '');

/** Pace in min/km aus Rundenzeit (Sekunden) und Rundenlänge: 580 s auf 2,1 km → „4:36“. */
export function fmtPace(s: number | null | undefined, km: number): string {
  if (!s || !(km > 0)) return '–';
  const p = Math.round(s / km);
  return Math.floor(p / 60) + ':' + String(p % 60).padStart(2, '0');
}

/**
 * Eingabe einer Zeit: „9:42“, „09:42“, „9.42“, „942“, „1:02:30“ → Sekunden; sonst null.
 * In Zehntel-Events ist eine einzelne Ziffer hinter dem letzten Komma oder Punkt das Zehntel: „12,3“ → 12,3 ·
 * „1:02,3“ → 62,3 · „0,4“ → 0,4. Ohne ein solches Zehntel gilt die Eingabe wie sonst („1:02“ → 62, „942“ → 582).
 */
export function parseZeit(eingabe: string | null | undefined, a: Zeitaufloesung = 'sekunden'): number | null {
  if (a === 'zehntel') {
    const m = /^(.*\d)\s*[.,](\d)$/.exec(String(eingabe ?? '').trim());
    if (m) {
      // der Teil davor wie jede Eingabe in Sekunden; „0“ und „0:00“ sind hier erlaubt (0,4 Sekunden)
      const ganze = /^[0:.,\s]+$/.test(m[1]!) ? 0 : parseZeit(m[1]);
      if (ganze === null) return null;
      const s = glatt(ganze + Number(m[2]) / 10);
      return s > 0 ? s : null;
    }
  }
  const str = String(eingabe ?? '').trim().replace(/[.,]/g, ':');
  if (!str) return null;
  let teile: number[];
  if (str.includes(':')) teile = str.split(':').map(x => (x === '' ? NaN : Number(x)));
  else {
    const d = str.replace(/\D/g, '');
    if (!d) return null;
    teile = d.length < 3 ? [0, Number(d)] : [Number(d.slice(0, -2)), Number(d.slice(-2))];
  }
  if (teile.some(Number.isNaN) || teile.length > 3) return null;
  if (teile.slice(1).some(p => p >= 60)) return null;
  const summe = teile.reduce((acc, p) => acc * 60 + p, 0);
  return summe > 0 ? Math.round(summe) : null;
}
