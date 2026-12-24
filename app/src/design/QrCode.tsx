/*
  QR-Code als Bild in der App (Startnummer-Vorschau, später Druck). Wird auf dem Gerät erzeugt, ohne Internet.
  Hohe Fehlerkorrektur, damit der Code auch zerknittert oder verschmutzt lesbar bleibt.
*/
import qrcode from 'qrcode-generator';
import { useMemo } from 'react';

/** Die Module des Codes als Matrix (true = dunkel). */
export function qrMatrix(inhalt: string, /** Fehlerkorrektur: 'H' für Startnummern; 'M' für lange Inhalte wie einen Link, damit der Code grob genug bleibt */ stufe: 'M' | 'H' = 'H'): boolean[][] {
  const q = qrcode(0, stufe);
  q.addData(inhalt);
  q.make();
  const n = q.getModuleCount();
  return Array.from({ length: n }, (_, z) => Array.from({ length: n }, (_, s) => q.isDark(z, s)));
}

/**
 * @param ruhezone Rand in Modulen um den Code (mindestens vier, damit Scanner ihn sicher finden)
 */
export function QrCode({ inhalt, groesse, ruhezone = 4, titel, stufe = 'H' }: { inhalt: string; groesse: number | string; ruhezone?: number; titel?: string; stufe?: 'M' | 'H' }) {
  const pfad = useMemo(() => {
    const m = qrMatrix(inhalt, stufe);
    let d = '';
    m.forEach((zeile, z) => zeile.forEach((dunkel, s) => { if (dunkel) d += `M${s + ruhezone} ${z + ruhezone}h1v1h-1z`; }));
    return { d, n: m.length + 2 * ruhezone };
  }, [inhalt, ruhezone, stufe]);
  return (
    <svg width={groesse} height={groesse} viewBox={`0 0 ${pfad.n} ${pfad.n}`} shapeRendering="crispEdges" role={titel ? 'img' : undefined} aria-label={titel} aria-hidden={titel ? undefined : true}>
      <rect width={pfad.n} height={pfad.n} fill="#FFFFFF" />
      <path d={pfad.d} fill="#000000" />
    </svg>
  );
}
