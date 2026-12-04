/*
  Verschieben am Griff (Assistent „Teilnehmer“ und Event-Einstellungen): Die Zeile wandert mit Finger oder Maus mit,
  die anderen weichen aus. Wer beim Ziehen an den oberen oder unteren Rand kommt, lässt die Liste mitlaufen.
*/
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent } from 'react';

export interface Zug {
  id: string;
  /** Stelle beim Anfassen und Stelle, an der die Zeile beim Loslassen landet */
  von: number;
  nach: number;
  /** Verschiebung der gezogenen Zeile in px */
  dy: number;
  hoehe: number;
}

interface Stand { id: string; von: number; nach: number; anzahl: number; hoehe: number; startY: number; zeigerY: number; rolle: HTMLElement | null }

export function useZiehen({ zeile, gesperrt = false, rolle, onAblegen }: {
  /** CSS-Auswahl der Zeile, in der der Griff sitzt */
  zeile: string;
  gesperrt?: boolean;
  /** Bereich, der beim Ziehen mitläuft; ohne Angabe (oder null) die ganze Seite */
  rolle?: (zeile: HTMLElement) => HTMLElement | null;
  onAblegen: (id: string, von: number, nach: number) => void;
}) {
  const [zug, setZug] = useState<Zug | null>(null);
  const stand = useRef<Stand | null>(null);

  const lage = useCallback(() => {
    const z = stand.current;
    if (!z) return;
    const gerollt = z.rolle ? z.rolle.scrollTop : window.scrollY;
    const dy = Math.max(-z.von * z.hoehe, Math.min((z.anzahl - 1 - z.von) * z.hoehe, z.zeigerY + gerollt - z.startY));
    z.nach = z.von + Math.round(dy / z.hoehe);
    setZug({ id: z.id, von: z.von, nach: z.nach, dy, hoehe: z.hoehe });
  }, []);

  const ende = (ablegen: boolean) => {
    const z = stand.current;
    if (!z) return;
    stand.current = null;
    setZug(null);
    if (ablegen && z.nach !== z.von) onAblegen(z.id, z.von, z.nach);
  };

  /** Ereignisse für den Griff einer Zeile; anzahl = Zeilen der Liste */
  const griff = (id: string, von: number, anzahl: number) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const z = e.currentTarget.closest<HTMLElement>(zeile);
      if (!z || stand.current || gesperrt) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const r = rolle?.(z) ?? null;
      stand.current = { id, von, nach: von, anzahl, hoehe: z.getBoundingClientRect().height, startY: e.clientY + (r ? r.scrollTop : window.scrollY), zeigerY: e.clientY, rolle: r };
      lage();
    },
    onPointerMove: (e: PointerEvent) => {
      if (!stand.current) return;
      stand.current.zeigerY = e.clientY;
      lage();
    },
    onPointerUp: () => ende(true),
    onPointerCancel: () => ende(false)
  });

  const zieht = zug !== null;
  useEffect(() => {
    if (!zieht) return;
    let bild = 0;
    const schritt = () => {
      const z = stand.current;
      if (z) {
        const rand = z.rolle?.getBoundingClientRect();
        const oben = rand ? Math.max(0, rand.top) + 60 : 90;
        const unten = rand ? Math.min(window.innerHeight, rand.bottom) - 60 : window.innerHeight - 130;
        const weg = z.zeigerY < oben ? -Math.min(16, (oben - z.zeigerY) / 4 + 2) : z.zeigerY > unten ? Math.min(16, (z.zeigerY - unten) / 4 + 2) : 0;
        if (weg) {
          const vorher = z.rolle ? z.rolle.scrollTop : window.scrollY;
          if (z.rolle) z.rolle.scrollTop += weg; else window.scrollBy(0, weg);
          if ((z.rolle ? z.rolle.scrollTop : window.scrollY) !== vorher) lage();
        }
      }
      bild = requestAnimationFrame(schritt);
    };
    bild = requestAnimationFrame(schritt);
    return () => cancelAnimationFrame(bild);
  }, [zieht, lage]);

  /** Wie weit eine Zeile ausweicht, solange eine andere über sie gezogen wird */
  const versatz = (stelle: number): CSSProperties | undefined => {
    if (!zug) return undefined;
    if (stelle === zug.von) return { transform: `translateY(${zug.dy}px)` };
    if (stelle > zug.von && stelle <= zug.nach) return { transform: `translateY(${-zug.hoehe}px)` };
    if (stelle < zug.von && stelle >= zug.nach) return { transform: `translateY(${zug.hoehe}px)` };
    return undefined;
  };

  return { zug, zieht, griff, versatz };
}
