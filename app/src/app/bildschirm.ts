/*
  Smartphone im Querformat: zu niedrig für Nummerneingabe und Kamera. Dort erscheint der Hinweis „hochkant halten“
  statt eines eigenen Layouts (design/AENDERUNGEN.md, „Rückmeldungen nach Prüfpunkt C“). iPads sind höher und nicht gemeint.
*/
import { useEffect, useState } from 'react';

export const HANDY_QUER = '(orientation: landscape) and (max-height: 500px)';

export function useHandyQuer(): boolean {
  const [quer, setQuer] = useState(() => window.matchMedia(HANDY_QUER).matches);
  useEffect(() => {
    const m = window.matchMedia(HANDY_QUER);
    const lies = () => setQuer(m.matches);
    lies();
    m.addEventListener('change', lies);
    return () => m.removeEventListener('change', lies);
  }, []);
  return quer;
}
