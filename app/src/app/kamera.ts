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

/*
  Gelesen wird in zwei Durchgängen (design/AENDERUNGEN.md, „Rückmeldungen nach Teilpaket 2.5“: gedrehte und schräge
  Codes müssen gelesen werden):
    1. das ganze Bild, verkleinert – findet Codes, die groß im Bild sind, überall;
    2. findet der erste nichts: die Bildmitte (dort, wo die Eckmarken stehen) aus dem vollen HD-Bild, vergrößert.
  Der QR-Leser braucht für gedrehte, schräge oder leicht unscharfe Codes deutlich mehr Bildpunkte je Kästchen als für
  gerade; gemessen las er sie verkleinert erst ab etwa 5 Bildpunkten sicher, vergrößert schon ab 3. Die Kamera
  liefert deshalb volle HD-Auflösung (vorher 1280 × 720).
*/
const KANTE_GANZ = 1280;
/** Anteil von Breite und Höhe, den der zweite Durchgang aus der Bildmitte liest, und seine größte Kante nach dem Vergrößern */
const MITTE = 0.62, KANTE_MITTE = 1920, KANTE_MITTE_KLEIN = 1280, VERGROESSERN = 2;
const TAKT_MS = 100;
/** Dauern beide Durchgänge mehrfach länger als das, wird die Mitte weniger stark vergrößert. */
const ZU_LANGSAM_MS = 260;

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
          navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } }),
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

        const stift = flaeche.getContext('2d', { willReadFrequently: true });
        /** Liest einen Ausschnitt des Kamerabilds (x, y, b, h im Bild der Kamera), auf die Zielgröße gebracht. */
        const liesAusschnitt = (x: number, y: number, b: number, h: number, mass: number): string | null => {
          if (!stift) return null;
          const zb = Math.round(b * mass), zh = Math.round(h * mass);
          if (flaeche.width !== zb || flaeche.height !== zh) { flaeche.width = zb; flaeche.height = zh; }
          stift.imageSmoothingEnabled = true;
          stift.drawImage(v, x, y, b, h, 0, 0, zb, zh);
          return jsQR(stift.getImageData(0, 0, zb, zh).data, zb, zh, { inversionAttempts: 'dontInvert' })?.data || null;
        };
        let kanteMitte = KANTE_MITTE, langsam = 0;
        const lies = () => {
          if (ende) return;
          if (v.readyState >= 2 && v.videoWidth && document.visibilityState === 'visible') {
            const beginn = performance.now();
            const vb = v.videoWidth, vh = v.videoHeight, lang = Math.max(vb, vh);
            let code = liesAusschnitt(0, 0, vb, vh, Math.min(1, KANTE_GANZ / lang));
            if (!code) {
              const mb = vb * MITTE, mh = vh * MITTE;
              code = liesAusschnitt((vb - mb) / 2, (vh - mh) / 2, mb, mh, Math.min(VERGROESSERN, kanteMitte / (lang * MITTE)));
            }
            if (code && filter(code, Date.now())) aktuell.current(code);
            if (kanteMitte > KANTE_MITTE_KLEIN && performance.now() - beginn > ZU_LANGSAM_MS && ++langsam >= 3) kanteMitte = KANTE_MITTE_KLEIN;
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
