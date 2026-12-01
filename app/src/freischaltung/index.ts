/*
  Zentrale Freischalt-Liste (design/AENDERUNGEN.md)
  -------------------------------------------------
  Jede Funktion, die später kostenpflichtig sein könnte, fragt nur diese eine Stelle, ob sie frei ist.
  In der Beta ist alles frei: keine „PRO“-Hinweise, nichts gesperrt. Welche Funktionen später zu einem
  Paket gehören, wird nach der Beta entschieden und dann nur hier eingetragen.
*/
export type Stufe = 'frei' | 'bezahlt';

/** Funktionen, die nicht frei sind. Leer = alles frei. */
const LISTE: Record<string, Stufe> = {};

/** Welche Pakete dieses Gerät freigeschaltet hat (kommt mit Konto und Zahlung). */
let freigeschaltet = false;

export function istFrei(funktion: string): boolean {
  return (LISTE[funktion] ?? 'frei') === 'frei' || freigeschaltet;
}

/** Nur für Tests und die spätere Zahlungsanbindung. */
export function setzeFreischaltung(liste: Record<string, Stufe>, bezahlt: boolean): void {
  for (const k of Object.keys(LISTE)) delete LISTE[k];
  Object.assign(LISTE, liste);
  freigeschaltet = bezahlt;
}
