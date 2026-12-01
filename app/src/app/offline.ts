/*
  Offline-Status für die Anzeige „Offline bereit“.
  Vorläufige Fassung: „bereit“, sobald der Service Worker die App auf dem Gerät abgelegt hat und sie steuert.
  Die vollständige Prüfung aller nötigen Dateien (docs/05, „Offline-Status“) kommt mit Teilpaket 2.6.
*/
import { useEffect, useState } from 'react';

export type OfflineStand = 'bereit' | 'vorbereitung' | 'fehler';

export function useOfflineStand(): OfflineStand {
  const [stand, setStand] = useState<OfflineStand>('vorbereitung');
  useEffect(() => {
    let aktiv = true;
    if (!('serviceWorker' in navigator)) { setStand('fehler'); return; }
    navigator.serviceWorker.ready.then(() => { if (aktiv) setStand('bereit'); }).catch(() => { if (aktiv) setStand('fehler'); });
    return () => { aktiv = false; };
  }, []);
  return stand;
}
