/*
  Zeiten: Wertung, Anzeige, Eingabe
  ---------------------------------
  Gespeichert wird in Millisekunden. Gewertet und angezeigt wird in ganzen Sekunden, immer abgerundet
  (wie App 2.1: 9:40,999 gilt als 9:40). Diese eine Stelle bestimmt die Wertungsauflösung.
*/

/** Millisekunden → gewertete Zeit in ganzen Sekunden (abgerundet). */
export const sek = (ms: number): number => Math.floor(ms / 1000);

/** 580 → „09:40“, 3750 → „1:02:30“. */
export function fmtZeit(s: number | null | undefined): string {
  if (s == null || Number.isNaN(s)) return '';
  s = Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  const mm = h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0');
  return mm + ':' + String(x).padStart(2, '0');
}

/** Zeitlimit ohne führende Null: 480 → „8:00“, 90 → „1:30“, 3750 → „1:02:30“. */
export const fmtLimit = (s: number): string => fmtZeit(s).replace(/^0(?=\d:)/, '');

/** Pace in min/km aus Rundenzeit (Sekunden) und Rundenlänge: 580 s auf 2,1 km → „4:36“. */
export function fmtPace(s: number | null | undefined, km: number): string {
  if (!s || !(km > 0)) return '–';
  const p = Math.round(s / km);
  return Math.floor(p / 60) + ':' + String(p % 60).padStart(2, '0');
}

/** Eingabe einer Zeit: „9:42“, „09:42“, „9.42“, „942“, „1:02:30“ → Sekunden; sonst null. */
export function parseZeit(eingabe: string | null | undefined): number | null {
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
