/*
  Scan-Codes (QR auf Startnummer, Karte oder Armband)
    LAPS016   Startnummer 16 (neues Format: nur Buchstaben und Ziffern)
    PP07      Startnummer 7 (Codes aus App 2.1, werden weiter gelesen)
    PPSTART   Start-Karte der Rennleitung (aus App 2.1)
    PAP003    interne Kennung aus App 2.1 – enthält keine Startnummer und lässt sich nicht mehr zuordnen
    LAPSTEST  Testcode aus dem Testlauf („Test-QR-Code zeigen“): prüft nur den Scanner, zählt nie als Teilnehmer
  Groß-/Kleinschreibung, Leer- und Sonderzeichen werden ignoriert, damit es auch bei falscher
  Tastaturbelegung des Scanners klappt.
*/
export type ScanCode =
  | { art: 'startnummer'; nummer: number }
  | { art: 'start' }
  | { art: 'test' }
  | { art: 'alte-kennung'; kennung: string };

/** Inhalt des Test-QR-Codes im Testlauf. */
export const TESTCODE = 'LAPSTEST';

export function leseScan(roh: string | null | undefined): ScanCode | null {
  const c = String(roh ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (c === 'PPSTART') return { art: 'start' };
  if (c === TESTCODE) return { art: 'test' };
  if (/^PAP\d{3,}$/.test(c)) return { art: 'alte-kennung', kennung: c };
  const m = /^(?:PP|LAPS)(\d{1,4})$/.exec(c);
  if (m) return { art: 'startnummer', nummer: parseInt(m[1]!, 10) };
  return null;
}

/** Inhalt des QR-Codes für eine Startnummer: LAPS + mindestens dreistellige Nummer. */
export function scanCodeFuer(startnummer: string): string | null {
  return /^\d{1,4}$/.test(startnummer) ? 'LAPS' + startnummer.padStart(3, '0') : null;
}
