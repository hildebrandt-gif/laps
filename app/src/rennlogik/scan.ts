/*
  Scan-Codes (QR auf Startnummer, Karte oder Armband)
    AR016     Startnummer 16 (seit der Umbenennung in AnyRace: zwei Buchstaben und die Nummer, nur Buchstaben und Ziffern)
    ARTEST    Testcode aus dem Testlauf („Test-QR-Code zeigen“): prüft nur den Scanner, zählt nie als Teilnehmer
  Weiter gelesen werden, weil sie auf gedruckten Startnummern stehen:
    LAPS016   Startnummer 16 (vor der Umbenennung)
    LAPSTEST  Testcode vor der Umbenennung
    PP07      Startnummer 7 (Codes aus App 2.1)
    PPSTART   Start-Karte der Rennleitung (aus App 2.1)
    PAP003    interne Kennung aus App 2.1 – enthält keine Startnummer und lässt sich nicht mehr zuordnen
  Groß-/Kleinschreibung, Leer- und Sonderzeichen werden ignoriert, damit es auch bei falscher
  Tastaturbelegung des Scanners klappt.
*/
export type ScanCode =
  | { art: 'startnummer'; nummer: number }
  | { art: 'start' }
  | { art: 'test' }
  | { art: 'alte-kennung'; kennung: string };

/** Inhalt des Test-QR-Codes im Testlauf. */
export const TESTCODE = 'ARTEST';
/** Testcodes, die weiter gelesen werden (vor der Umbenennung gedruckt oder gezeigt). */
const TESTCODES_ALT = ['LAPSTEST'];

export function leseScan(roh: string | null | undefined): ScanCode | null {
  const c = String(roh ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (c === 'PPSTART') return { art: 'start' };
  if (c === TESTCODE || TESTCODES_ALT.includes(c)) return { art: 'test' };
  if (/^PAP\d{3,}$/.test(c)) return { art: 'alte-kennung', kennung: c };
  const m = /^(?:AR|LAPS|PP)(\d{1,4})$/.exec(c);
  if (m) return { art: 'startnummer', nummer: parseInt(m[1]!, 10) };
  return null;
}

/** Inhalt des QR-Codes für eine Startnummer: AR + mindestens dreistellige Nummer. */
export function scanCodeFuer(startnummer: string): string | null {
  return /^\d{1,4}$/.test(startnummer) ? 'AR' + startnummer.padStart(3, '0') : null;
}
