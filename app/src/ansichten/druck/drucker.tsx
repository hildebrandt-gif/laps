/*
  Drucken über das Druckfenster des Geräts: gemeinsame Bausteine für die Druckseiten und für „Startnummer mit QR-Code
  gleich drucken“ in der Nachmeldung. Jede Seite ist A4 hoch – was quer steht, dreht die App selbst.
*/
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { speichereBlob } from '../../app/datei';
import { BLATT } from '../../app/druck';
import type { BlattFormat, StartnummerDaten, StartnummernKopf } from '../../app/druck';
import { druckeUndPruefe, kannDrucken } from '../../app/drucken';
import { useMeldung } from '../../design/bausteine';
import { t } from '../../texte/de';
import { ENTWURF, mm, Skaliert, StartnummerBlatt } from './Vorlagen';
import './druck.css';

/**
 * Dasselbe als PDF fürs Teilen-Menü – für Browser, die nicht drucken können.
 * stand: was außer dem Namen den Inhalt bestimmt (Format, Auswahl) – eine schon erzeugte PDF gilt nur für denselben Stand.
 */
export interface DruckErsatz { name: string; stand: string; pdf: () => Promise<Blob> }

/** Die Schriften der Druckvorlagen stehen bereit, bevor getippt wird: Im Tipp selbst bleibt keine Zeit zum Laden. */
function ladeDruckSchriften() {
  const probe = 'AÄ09 ŠŁĞ';
  for (const schrift of ['900 40px "Barlow Condensed"', '800 40px "Barlow Condensed"', '700 40px "Barlow Condensed"', '500 10px Inter', '600 10px Inter', '700 10px Inter', '800 10px Inter']) {
    void document.fonts?.load(schrift, probe).catch(() => undefined);
  }
}

/**
 * Druckt die Bögen: Sie stehen außerhalb der App im Dokument und erscheinen nur auf dem Papier.
 * Die Bögen bleiben stehen, bis neu gedruckt wird – manche Geräte holen sie erst nach dem Aufruf ab.
 *
 * Das Druckfenster wird direkt im Tipp geöffnet (Smartphones öffnen es sonst nicht). Druckt der Browser nicht
 * (eingebettete Browser, teils die App auf dem Home-Bildschirm), bleibt der Knopf nicht stumm: Dann entsteht dasselbe
 * als PDF und geht ins Teilen-Menü, von dort lässt es sich drucken (design/AENDERUNGEN.md, „Drucken auf dem iPhone“).
 */
export function useDruck(): { drucke: (boegen: ReactNode, ersatz: DruckErsatz) => void; bereich: ReactNode; direkt: boolean; beschaeftigt: boolean } {
  const melde = useMeldung();
  const [auftrag, setAuftrag] = useState<{ nr: number; boegen: ReactNode } | null>(null);
  const [direkt, setDirekt] = useState(kannDrucken);
  const [beschaeftigt, setBeschaeftigt] = useState(false);
  const laeuft = useRef(false);
  const bereit = useRef<{ wofuer: string; blob: Blob } | null>(null);
  useEffect(ladeDruckSchriften, []);
  const drucke = useCallback((boegen: ReactNode, ersatz: DruckErsatz) => {
    if (laeuft.current) return;
    laeuft.current = true;
    const alsPdf = async () => {
      setBeschaeftigt(true);
      try {
        const wofuer = `${ersatz.name}|${ersatz.stand}`;
        const blob = bereit.current?.wofuer === wofuer ? bereit.current.blob : await ersatz.pdf();
        bereit.current = null;
        // Das Teilen-Menü öffnet sich nur kurz nach einem Tipp. Hat das Erzeugen (viele Seiten) länger gedauert,
        // bleibt die PDF liegen und der nächste Tipp öffnet es sofort.
        const teilbar = !!navigator.canShare?.({ files: [new File([blob], ersatz.name, { type: blob.type })] });
        if (teilbar && navigator.userActivation && !navigator.userActivation.isActive) { bereit.current = { wofuer, blob }; melde(t.druck.pdfBereit); }
        else await speichereBlob(ersatz.name, blob);
      } catch { melde(t.druck.pdfFehler, true); }
      setBeschaeftigt(false);
    };
    const fertig = () => { laeuft.current = false; };
    if (!kannDrucken()) { void alsPdf().finally(fertig); return; }
    flushSync(() => setAuftrag(a => ({ nr: (a?.nr ?? 0) + 1, boegen })));
    void druckeUndPruefe().then(async druckt => {
      if (druckt) return;
      setDirekt(false);
      melde(t.druck.ohneDruck);
      await alsPdf();
    }).finally(fertig);
  }, [melde]);
  const bereich = auftrag && createPortal(
    <div className="dr-druck">
      <style>{'@page { size: A4 portrait; margin: 0; }'}</style>
      {auftrag.boegen}
    </div>, document.body);
  return { drucke, bereich, direkt, beschaeftigt };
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
