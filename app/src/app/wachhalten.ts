/*
  Bildschirm wach halten (von Michi am 01.12.2026 freigegeben): Solange ein Rennen läuft, bittet die App das Gerät,
  den Bildschirm nicht zu sperren (Screen Wake Lock). Im Browser ab iPadOS 16.4, als App auf dem Home-Bildschirm ab
  iPadOS 18.4. Wo das Gerät es nicht unterstützt oder ablehnt (z. B. Stromsparmodus), bleibt der Hinweis
  „Automatische Sperre: Nie“ aus dem Testlauf nötig – die Zeitmessung hängt nie davon ab.
  Das Gerät gibt die Sperre frei, sobald die App in den Hintergrund geht; beim Zurückkommen wird neu gebeten.
*/
import { useEffect, useState } from 'react';

interface Wachhalter { release: () => Promise<void>; addEventListener: (art: 'release', fn: () => void) => void }
type MitWakeLock = Navigator & { wakeLock?: { request: (art: 'screen') => Promise<Wachhalter> } };

export const kannWachHalten = (): boolean => typeof navigator !== 'undefined' && !!(navigator as MitWakeLock).wakeLock;

/** @returns ob der Bildschirm gerade wach gehalten wird */
export function useWachhalten(aktiv: boolean): boolean {
  const [haelt, setHaelt] = useState(false);
  useEffect(() => {
    const sperre = (navigator as MitWakeLock).wakeLock;
    if (!aktiv || !sperre) return;
    let ende = false;
    let halter: Wachhalter | null = null;
    const bitte = async () => {
      if (ende || halter || document.visibilityState !== 'visible') return;
      try {
        const neu = await sperre.request('screen');
        if (ende) { void neu.release().catch(() => undefined); return; }
        halter = neu;
        setHaelt(true);
        neu.addEventListener('release', () => { if (halter === neu) { halter = null; setHaelt(false); } });
      } catch { /* abgelehnt (Stromsparmodus, kein Fokus): Die App läuft ganz normal weiter */ }
    };
    void bitte();
    const sichtbar = () => { if (document.visibilityState === 'visible') void bitte(); };
    document.addEventListener('visibilitychange', sichtbar);
    return () => {
      ende = true;
      document.removeEventListener('visibilitychange', sichtbar);
      const alt = halter;
      halter = null;
      setHaelt(false);
      void alt?.release().catch(() => undefined);
    };
  }, [aktiv]);
  return haelt;
}
