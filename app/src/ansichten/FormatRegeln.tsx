/*
  Fenster „So funktioniert’s“ (design/screens/Assistent): die Anleitung eines Formats in vier kurzen Abschnitten.
  Derselbe Inhalt an allen Stellen: auf der Formatkachel (mit „Dieses Format wählen“), in „Strecke & Regeln“
  und hinter „Regeln zeigen“ in „Rennen bereit“.
*/
import { useEffect, useId, useRef } from 'react';
import type { FormatId } from '../rennlogik';
import { t } from '../texte/de';
import './format-regeln.css';

const tx = t.formatRegeln;

export function FormatRegeln({ format, onSchliessen, onWaehlen }: { format: FormatId; onSchliessen: () => void; /** nur bei der Formatwahl */ onWaehlen?: () => void }) {
  const id = useId();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const taste = (e: KeyboardEvent) => { if (e.key === 'Escape') onSchliessen(); };
    document.addEventListener('keydown', taste);
    ref.current?.focus();
    return () => document.removeEventListener('keydown', taste);
  }, [onSchliessen]);
  const a = tx.formate[format];
  return (
    <div className="fr-grund" onClick={e => { if (e.target === e.currentTarget) onSchliessen(); }}>
      <section className="fr" role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={ref}>
        <button type="button" className="fr-zu" aria-label={tx.schliessen} onClick={onSchliessen}>✕</button>
        <div className="fr-kopf">
          <span className="fr-marke"><span style={{ background: `var(--format-${format})` }} aria-hidden="true" />{tx.marke}</span>
          <h2 id={id}>{t.formate[format].name}</h2>
          <p>{a.kurz}</p>
        </div>
        <dl className="fr-abschnitte">
          {a.abschnitte.map(x => <div key={x.titel}><dt>{x.titel}</dt><dd>{x.text}</dd></div>)}
        </dl>
        <div className="fr-fuss">
          {onWaehlen ? <span>{tx.spaeter}</span> : <span />}
          {onWaehlen
            ? <button type="button" className="fr-waehlen" onClick={onWaehlen}>{tx.waehlen}</button>
            : <button type="button" className="fr-schliessen" onClick={onSchliessen}>{tx.schliessen}</button>}
        </div>
      </section>
    </div>
  );
}

/** Der unauffällige Knopf „ⓘ Regeln“. */
export function RegelnKnopf({ format, onClick, className }: { format: FormatId; onClick: () => void; className?: string }) {
  return (
    <button type="button" className={'fr-knopf' + (className ? ' ' + className : '')} aria-label={tx.knopfZu(t.formate[format].name)} aria-haspopup="dialog" onClick={onClick}>
      <span aria-hidden="true">i</span>{tx.knopf}
    </button>
  );
}
