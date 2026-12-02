/*
  Zieleingabe mit der Kamera (design/AENDERUNGEN.md „Zieleingabe mit Kamera“, „Hinweise beim Scannen“)
  ----------------------------------------------------------------------------------------------------
  Die Kamera bleibt offen und liest einen QR-Code nach dem anderen. Safari bringt keinen eingebauten QR-Leser mit;
  die kleine Bibliothek dafür liegt in der App und funktioniert ohne Internet (docs/technikvorschlag.md).

  Solange ein Code im Bild bleibt, wird er nur einmal gemeldet. Erst wenn er 5 Sekunden lang nicht zu sehen war,
  gilt er wieder als neu – so lange wie der Doppelscanschutz der Rennlogik.
*/
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

export const SCAN_PAUSE_MS = 5000;

/** Meldet, ob ein gelesener Code neu ist: beim ersten Mal und wieder, nachdem er `pause` ms nicht im Bild war. */
export function scanFilter(pause = SCAN_PAUSE_MS): (code: string, jetzt: number) => boolean {
  const gesehen = new Map<string, number>();
  return (code, jetzt) => {
    const zuletzt = gesehen.get(code);
    gesehen.set(code, jetzt);
    return zuletzt === undefined || jetzt - zuletzt >= pause;
  };
}

export type KameraStand = 'startet' | 'laeuft' | 'keine-erlaubnis' | 'keine-kamera';

/** Längste Bildkante beim Lesen: groß genug für einen 4-cm-Code auf Armlänge, klein genug für ein flüssiges Bild. */
const KANTE = 1280;
const TAKT_MS = 100;

/**
 * Öffnet die rückseitige Kamera im übergebenen Video-Element und meldet jeden neu gelesenen QR-Code.
 * `neu()` versucht es erneut (z. B. nachdem der Zugriff erlaubt wurde).
 */
export function useKamera(aktiv: boolean, beiCode: (roh: string) => void): { video: RefObject<HTMLVideoElement | null>; stand: KameraStand; neu: () => void } {
  const video = useRef<HTMLVideoElement | null>(null);
  const [stand, setStand] = useState<KameraStand>('startet');
  const [versuch, setVersuch] = useState(0);
  const aktuell = useRef(beiCode);
  aktuell.current = beiCode;
  const neu = useCallback(() => setVersuch(n => n + 1), []);

  useEffect(() => {
    if (!aktiv) return;
    let ende = false;
    let strom: MediaStream | null = null;
    let uhr: ReturnType<typeof setTimeout> | undefined;
    const filter = scanFilter();
    const flaeche = document.createElement('canvas');
    setStand('startet');

    // iPadOS beendet die Kamera, wenn die App in den Hintergrund geht: beim Zurückkommen neu öffnen.
    const sichtbar = () => {
      if (document.visibilityState !== 'visible' || !strom) return;
      if (strom.getVideoTracks().some(spur => spur.readyState === 'ended')) neu();
      else void video.current?.play().catch(() => undefined);
    };
    document.addEventListener('visibilitychange', sichtbar);

    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('keine Kamera', 'NotFoundError');
        const [s, { default: jsQR }] = await Promise.all([
          navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } }),
          import('jsqr')
        ]);
        if (ende) { s.getTracks().forEach(spur => spur.stop()); return; }
        strom = s;
        const v = video.current;
        if (!v) return;
        v.srcObject = s;
        await v.play().catch(() => undefined);
        if (ende) return;
        setStand('laeuft');
        s.getVideoTracks()[0]?.addEventListener('ended', () => { if (!ende && document.visibilityState === 'visible') neu(); });

        const lies = () => {
          if (ende) return;
          if (v.readyState >= 2 && v.videoWidth && document.visibilityState === 'visible') {
            const mass = Math.min(1, KANTE / Math.max(v.videoWidth, v.videoHeight));
            const b = Math.round(v.videoWidth * mass), h = Math.round(v.videoHeight * mass);
            if (flaeche.width !== b || flaeche.height !== h) { flaeche.width = b; flaeche.height = h; }
            const stift = flaeche.getContext('2d', { willReadFrequently: true });
            if (stift) {
              stift.drawImage(v, 0, 0, b, h);
              const code = jsQR(stift.getImageData(0, 0, b, h).data, b, h, { inversionAttempts: 'dontInvert' });
              if (code?.data && filter(code.data, Date.now())) aktuell.current(code.data);
            }
          }
          uhr = setTimeout(lies, TAKT_MS);
        };
        lies();
      } catch (fehler) {
        if (ende) return;
        const name = (fehler as { name?: string } | null)?.name;
        setStand(name === 'NotAllowedError' || name === 'SecurityError' ? 'keine-erlaubnis' : 'keine-kamera');
      }
    })();

    return () => {
      ende = true;
      clearTimeout(uhr);
      document.removeEventListener('visibilitychange', sichtbar);
      strom?.getTracks().forEach(spur => spur.stop());
      if (video.current) video.current.srcObject = null;
    };
  }, [aktiv, versuch, neu]);

  return { video, stand, neu };
}
