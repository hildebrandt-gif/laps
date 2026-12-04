/*
  Smartphone im Querformat: zu niedrig für Nummerneingabe und Kamera. Dort erscheint der Hinweis „hochkant halten“
  statt eines eigenen Layouts (design/AENDERUNGEN.md, „Rückmeldungen nach Prüfpunkt C“). iPads sind höher und nicht gemeint.
*/
import { useEffect, useState } from 'react';

export const HANDY_QUER = '(orientation: landscape) and (max-height: 500px)';
/** Smartphone hochkant (gleiche Grenze wie in den Stylesheets) */
export const SCHMAL = '(max-width: 640px)';

/** Trifft die Medienabfrage zu? Folgt dem Drehen des Geräts. */
export function useMedium(abfrage: string): boolean {
  const [trifft, setTrifft] = useState(() => window.matchMedia(abfrage).matches);
  useEffect(() => {
    const m = window.matchMedia(abfrage);
    const lies = () => setTrifft(m.matches);
    lies();
    m.addEventListener('change', lies);
    return () => m.removeEventListener('change', lies);
  }, [abfrage]);
  return trifft;
}

export const useHandyQuer = (): boolean => useMedium(HANDY_QUER);
