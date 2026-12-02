/*
  Offline-Status für die Anzeige „Offline bereit“ (design/AENDERUNGEN.md, „Offline-Status“; docs/05).
  Drei Stufen: „Wird für den Offline-Betrieb vorbereitet …“ · „Offline bereit ✓“ · „Offline noch nicht bereit“.
  „Bereit“ heißt: Die App ist vollständig auf dem Gerät abgelegt und geprüft – der Service Worker ist aktiv
  (er wird nur aktiv, wenn wirklich alle Dateien gespeichert wurden) und die abgelegten Dateien sind da:
  App, Stile, Schriften, QR-Leser. Nach einem App-Update gilt dasselbe für die neue Fassung; bis dahin bleibt die
  bisherige vollständig auf dem Gerät.
*/
import { useEffect, useState } from 'react';

export type OfflineStand = 'bereit' | 'vorbereitung' | 'fehler';

/** So lange darf die Vorbereitung dauern, bevor „noch nicht bereit“ erscheint. */
const GEDULD_MS = 45_000;

/** Sind die Dateien der App wirklich auf dem Gerät abgelegt? */
async function dateienDa(): Promise<boolean> {
  for (const name of (await caches.keys()).filter(n => n.includes('precache'))) {
    const pfade = (await (await caches.open(name)).keys()).map(anfrage => new URL(anfrage.url).pathname);
    const hat = (ende: RegExp, mindestens = 1) => pfade.filter(p => ende.test(p)).length >= mindestens;
    if (hat(/\/index\.html$/) && hat(/\.js$/, 2) && hat(/jsQR[^/]*\.js$/) && hat(/\.css$/) && hat(/\.woff2$/, 2)) return true;
  }
  return false;
}

export async function pruefeOffline(): Promise<OfflineStand> {
  if (!('serviceWorker' in navigator) || !('caches' in window)) return 'fehler';
  try {
    const anmeldung = await navigator.serviceWorker.getRegistration();
    if (!anmeldung) return 'vorbereitung';
    if (!anmeldung.active) return anmeldung.installing || anmeldung.waiting ? 'vorbereitung' : 'fehler';
    return (await dateienDa()) ? 'bereit' : 'vorbereitung';
  } catch { return 'fehler'; }
}

export function useOfflineStand(): OfflineStand {
  const [stand, setStand] = useState<OfflineStand>('vorbereitung');
  useEffect(() => {
    let aktiv = true;
    const beginn = Date.now();
    let uhr: ReturnType<typeof setTimeout> | undefined;
    const pruefe = async () => {
      const jetzt = await pruefeOffline();
      if (!aktiv) return;
      // Dauert die Vorbereitung zu lange (kein Netz beim ersten Öffnen, Speicher voll), steht dort „noch nicht bereit“.
      const zuLange = jetzt === 'vorbereitung' && Date.now() - beginn > GEDULD_MS;
      setStand(zuLange ? 'fehler' : jetzt);
      if (jetzt !== 'bereit') uhr = setTimeout(() => void pruefe(), jetzt === 'fehler' || zuLange ? 5000 : 1000);
    };
    void pruefe();
    return () => { aktiv = false; clearTimeout(uhr); };
  }, []);
  return stand;
}
