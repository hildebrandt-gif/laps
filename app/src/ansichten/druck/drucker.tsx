/*
  Drucken über das Druckfenster des Geräts: gemeinsame Bausteine für die Druckseiten und für „Startnummer mit QR-Code
  gleich drucken“ in der Nachmeldung. Jede Seite ist A4 hoch – was quer steht, dreht die App selbst.
*/
import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BLATT } from '../../app/druck';
import type { BlattFormat, StartnummerDaten, StartnummernKopf } from '../../app/druck';
import { ENTWURF, mm, Skaliert, StartnummerBlatt } from './Vorlagen';
import './druck.css';

/**
 * Druckt die Bögen: Sie stehen außerhalb der App im Dokument und erscheinen nur auf dem Papier.
 * Die Bögen bleiben stehen, bis neu gedruckt wird – manche Geräte holen sie erst nach dem Aufruf ab.
 */
export function useDruck(): { drucke: (boegen: ReactNode) => void; bereich: ReactNode } {
  const [auftrag, setAuftrag] = useState<{ nr: number; boegen: ReactNode } | null>(null);
  useEffect(() => {
    if (!auftrag) return;
    let abgebrochen = false;
    void document.fonts.ready.then(() => setTimeout(() => { if (!abgebrochen) window.print(); }, 60));
    return () => { abgebrochen = true; };
  }, [auftrag?.nr]); // eslint-disable-line react-hooks/exhaustive-deps
  const drucke = useCallback((boegen: ReactNode) => setAuftrag(a => ({ nr: (a?.nr ?? 0) + 1, boegen })), []);
  const bereich = auftrag && createPortal(
    <div className="dr-druck">
      <style>{'@page { size: A4 portrait; margin: 0; }'}</style>
      {auftrag.boegen}
    </div>, document.body);
  return { drucke, bereich };
}

/** Startnummern als Bögen in A4 hoch: A5 quer zwei untereinander, A4 quer um 90° gedreht seitenfüllend. */
export function startnummernBoegen(kopf: StartnummernKopf, auswahl: StartnummerDaten[], format: BlattFormat): ReactNode[] {
  const blatt = BLATT[format];
  const k = mm(blatt.breite) / ENTWURF.breite;
  const seiten: StartnummerDaten[][] = [];
  for (let i = 0; i < auswahl.length; i += blatt.proSeite) seiten.push(auswahl.slice(i, i + blatt.proSeite));
  return seiten.map((seite, i) => {
    const blaetter = seite.map(x => <Skaliert key={x.id} k={k} hoehe={ENTWURF.startnummer}><StartnummerBlatt kopf={kopf} p={x} blattMm={blatt.breite} qrCm={blatt.qrCm} /></Skaliert>);
    return <div key={i} className="dr-bogen">{blatt.gedreht ? <div className="dr-gedreht">{blaetter}</div> : blaetter}</div>;
  });
}
