/*
  Bausteine von Race Control (design/AENDERUNGEN.md, „Race Control neu gestaltet“), die auch die Pause zwischen
  den Runden verwendet: das Kachelfeld, das die Fläche füllt, und die seltenen Aktionen der unteren Leiste.
*/
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import { useHandyQuer } from '../../app/bildschirm';
import { KACHEL, kachelRaster, kachelSchrift, rasterDerRunde } from '../../app/kachelraster';
import { t } from '../../texte/de';

const tx = t.rennen.control;

export interface Groesse { b: number; h: number }

/** Misst eine Fläche und folgt ihr, wenn sie sich ändert (Fenster geöffnet, Gerät gedreht). */
export function useGroesse(): [RefObject<HTMLDivElement | null>, Groesse | null] {
  const ref = useRef<HTMLDivElement>(null);
  const [groesse, setGroesse] = useState<Groesse | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const miss = () => {
      const b = Math.round(el.clientWidth), h = Math.round(el.clientHeight);
      setGroesse(alt => (alt && alt.b === b && alt.h === h ? alt : { b, h }));
    };
    miss();
    const beobachter = new ResizeObserver(miss);
    beobachter.observe(el);
    return () => beobachter.disconnect();
  }, []);
  return [ref, groesse];
}

/** groß: Nummer groß oben, voller Text · kompakt: Nummer und Name nebeneinander, nur die Zeit · handy: Kurztext */
export type Stufe = 'gross' | 'kompakt' | 'handy';

/**
 * Kachelfeld: Die Kacheln füllen die Fläche. Spalten, Zeilen und Größe ergeben sich aus dem Platz und der Zahl der
 * angezeigten Teilnehmer (`anzahl`); passen nicht alle hinein, wischt die Liste, mit Verlauf und Hinweis am unteren Rand.
 * `fest`: Das Raster bleibt innerhalb der Runde stehen (Filter „Alle“) – so ändert keine Kachel während der Runde Platz oder Größe.
 */
export function Kachelfeld({ feld, groesse, event, runde, anzahl, fest, variante = '', frei: ohneHoehe = false, label, children }: {
  feld: RefObject<HTMLDivElement | null>; groesse: Groesse | null; event: string; runde: string; anzahl: number; fest: boolean;
  /** Dieselbe Runde in einer anderen Zusammenstellung (Last One Standing: Ausgeschiedene eingeblendet) – mit eigenem festem Raster. */
  variante?: string;
  /** Die Fläche hat keine feste Höhe, die Seite wischt als Ganzes (Pause auf dem Smartphone). */
  frei?: boolean; label: string;
  children: (stufe: Stufe) => ReactNode;
}) {
  // Smartphone im Querformat: Die Seite wischt als Ganzes, die Fläche hat keine feste Höhe.
  const quer = useHandyQuer();
  const frei = quer || ohneHoehe;
  const liste = useRef<HTMLDivElement>(null);
  const [mehr, setMehr] = useState(false);
  // vor der ersten Messung: geschätzt aus der Größe des Fensters, damit nichts springt
  const b = groesse?.b ?? Math.max(300, window.innerWidth - 48), h = groesse?.h ?? Math.max(120, window.innerHeight - 330);
  const raster = fest && groesse ? rasterDerRunde(event, runde, anzahl, b, h, frei, variante) : kachelRaster(anzahl, b, h, frei);
  const schrift = kachelSchrift(raster);
  const stufe: Stufe = b < KACHEL.handyBis ? 'handy' : raster.art === 'gross' ? 'gross' : 'kompakt';

  const pruefe = useCallback(() => {
    const el = liste.current;
    setMehr(!!el && !frei && el.scrollHeight - el.clientHeight - el.scrollTop > 8);
  }, [frei]);
  // nach jedem Aufbau: Gibt es unterhalb noch Kacheln?
  useEffect(pruefe);
  // neue Runde oder Pause: Die Liste beginnt wieder oben (zwischen den Runden wird ohnehin neu einsortiert)
  useEffect(() => { if (liste.current) liste.current.scrollTop = 0; }, [runde]);

  return (
    <div className={'rc-feld' + (frei ? ' frei' : '')} ref={feld}>
      <div ref={liste} className={'rc-liste ' + stufe + (frei ? ' frei' : '')} role="list" aria-label={label} onScroll={pruefe}
        style={{ gridTemplateColumns: `repeat(${raster.spalten}, minmax(0, 1fr))`, gridAutoRows: `${raster.hoehe}px`, gap: `${raster.abstand}px`, '--k-nr': `${schrift.nummer}px`, '--k-name': `${schrift.name}px`, '--k-stand': `${schrift.stand}px`, '--k-rand': `${schrift.rand}px` } as CSSProperties}>
        {children(stufe)}
      </div>
      {mehr && <span className="rc-weitere" aria-hidden="true">{tx.weitere}</span>}
    </div>
  );
}

interface AktionenProps {
  onNachmelden: () => void; onKorrektur: () => void; onBeenden: () => void;
  /** Last One Standing, solange die Runde läuft: den automatischen Start der nächsten Runde anhalten bzw. wieder freigeben */
  halt?: { text: string; onClick: () => void };
}

/** Rechts in der unteren Leiste: „+“ zum Nachmelden, „Korrekturmodus“ und – unauffällig als Textlink – „Rennen beenden“. */
export function Aktionen({ onNachmelden, onKorrektur, onBeenden, halt }: AktionenProps) {
  return (
    <div className="rc-aktionen">
      <button type="button" className="rc-leise rc-plus" aria-label={tx.nachmelden} onClick={onNachmelden}><span aria-hidden="true">+</span></button>
      {halt && <button type="button" className="rc-leise" onClick={halt.onClick}>{halt.text}</button>}
      <button type="button" className="rc-leise" onClick={onKorrektur}>{tx.korrekturAus}</button>
      <button type="button" className="rc-beenden" onClick={onBeenden}>{tx.beenden}</button>
    </div>
  );
}

/** Smartphone: „⋯“ fasst Nachmelden, Korrekturmodus und Rennen beenden zusammen – unten liegt, was der Daumen im Zieleinlauf braucht. */
export function Mehr({ onNachmelden, onKorrektur, onBeenden, halt }: AktionenProps) {
  const [offen, setOffen] = useState(false);
  useEffect(() => {
    if (!offen) return;
    const taste = (e: KeyboardEvent) => { if (e.key === 'Escape') setOffen(false); };
    document.addEventListener('keydown', taste);
    return () => document.removeEventListener('keydown', taste);
  }, [offen]);
  const waehle = (was: () => void) => () => { setOffen(false); was(); };
  return (
    <div className="rc-mehr">
      <button type="button" className="rc-mehr-knopf" aria-label={tx.mehr} aria-expanded={offen} onClick={() => setOffen(v => !v)}><span aria-hidden="true">⋯</span></button>
      {offen && (
        <>
          <div className="rc-mehr-grund" onClick={() => setOffen(false)} />
          <div className="rc-mehr-blatt" role="group" aria-label={tx.mehrTitel}>
            <button type="button" onClick={waehle(onNachmelden)}><span aria-hidden="true">+</span>{tx.nachmelden}</button>
            {halt && <button type="button" onClick={waehle(halt.onClick)}>{halt.text}</button>}
            <button type="button" onClick={waehle(onKorrektur)}>{tx.korrekturAus}</button>
            <button type="button" className="beenden" onClick={waehle(onBeenden)}>{tx.beenden}</button>
          </div>
        </>
      )}
    </div>
  );
}
