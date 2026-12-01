/*
  Bluetooth-Scanner
  -----------------
  Ein Bluetooth-Scanner meldet sich als Tastatur an: Ein Scan ist eine schnelle Zeichenfolge, meist mit Enter am Ende.
  Erkennung wie in App 2.1: Eine Pause über 300 ms beginnt neu; ohne Enter gilt der Scan nach 250 ms als beendet.

  Der Scanner ist standardmäßig aus und wird pro Event unter „Zieleingabe“ eingeschaltet (design/AENDERUNGEN.md).
  Nur dann hört die App auf Scanner-Eingaben.
*/
import { useEffect, useRef } from 'react';

export function useScanner(aktiv: boolean, beiScan: (roh: string) => void): void {
  const aktuell = useRef(beiScan);
  aktuell.current = beiScan;
  useEffect(() => {
    if (!aktiv) return;
    let puffer = '', zuletzt = 0;
    let uhr: ReturnType<typeof setTimeout> | undefined;
    const fertig = () => {
      clearTimeout(uhr);
      const roh = puffer;
      puffer = '';
      if (roh) aktuell.current(roh);
    };
    const taste = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // Wer gerade in ein Feld tippt, scannt nicht.
      const ziel = e.target as HTMLElement | null;
      if (ziel && (ziel.tagName === 'INPUT' || ziel.tagName === 'TEXTAREA' || ziel.isContentEditable)) return;
      const jetzt = Date.now();
      if (jetzt - zuletzt > 300) puffer = '';
      zuletzt = jetzt;
      if (e.key === 'Enter' || e.key === 'Tab') {
        if (!puffer) return; // gewöhnliche Bedienung mit der Tastatur
        e.preventDefault(); // das Enter des Scanners darf keinen Knopf auslösen
        fertig();
      } else if (e.key.length === 1) {
        puffer += e.key;
        clearTimeout(uhr);
        uhr = setTimeout(fertig, 250);
      }
    };
    document.addEventListener('keydown', taste, true);
    return () => { document.removeEventListener('keydown', taste, true); clearTimeout(uhr); };
  }, [aktiv]);
}
