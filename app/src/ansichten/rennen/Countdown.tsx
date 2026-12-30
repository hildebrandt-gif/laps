/*
  Start-Countdown (design/screens/Countdown, design/AENDERUNGEN.md Nr. 23 und Design-Check 2):
  Countdown ab 3 (3, 2, 1, Start – „Rückmeldungen nach Teilpaket 2.5“, vorher ab 10), zu jeder Zahl ein Ton, bei 0 kurz groß „LOS!“.
  Er funktioniert auch ohne Töne.
  Maßgeblich ist der von der App festgehaltene Startzeitpunkt, nicht der Ton.
*/
import { useEffect, useRef, useState } from 'react';
import { mitDurchfahrten } from '../../rennlogik';
import { t } from '../../texte/de';
import type { Leitstand } from './Rennleitung';

const SEKUNDEN = 3;
const tx = t.rennen.countdown;

export function Countdown({ leit, onStart, onEnde }: { leit: Leitstand; onStart: () => void; onEnde: () => void }) {
  const { s, ton } = leit;
  const ziel = useRef(Date.now() + SEKUNDEN * 1000);
  const [rest, setRest] = useState(SEKUNDEN);
  const gestartet = useRef(false);
  const start = useRef(onStart);
  start.current = onStart;
  const ende = useRef(onEnde);
  ende.current = onEnde;

  useEffect(() => {
    let zuletzt = SEKUNDEN;
    ton('countdown'); // die 3 steht sofort da
    const takt = setInterval(() => {
      const n = Math.max(0, Math.ceil((ziel.current - Date.now()) / 1000));
      if (n === zuletzt) return;
      zuletzt = n;
      setRest(n);
      if (n > 0) ton('countdown');
      if (n === 0 && !gestartet.current) {
        gestartet.current = true;
        start.current(); // jetzt wird der Startzeitpunkt festgehalten
        setTimeout(() => ende.current(), 1200);
      }
    }, 20);
    return () => clearInterval(takt);
  }, [ton]);

  const regeln = s.rennen.regeln;
  // Stoppuhr: Jeder weitere Start ist ein neuer Durchgang
  const durchgaenge = s.st.durchgaenge?.length ?? 0;
  const titel = !mitDurchfahrten(regeln.format) ? tx.runde((s.st.naechste ?? 0) + 1) : regeln.format === 'stoppuhr' && durchgaenge > 0 ? t.stoppuhr.rennen.countdown.durchgang(durchgaenge + 1) : tx.rennen;
  const los = rest === 0;
  return (
    <div className="cd" role="dialog" aria-modal="true" aria-label={titel}>
      <span className="cd-titel">{titel}</span>
      <span className={'cd-zahl' + (los ? ' los' : '')} aria-live="assertive">{los ? tx.los : rest}</span>
      <div className="cd-punkte">
        {[3, 2, 1].map(n => <span key={n} className={rest <= n ? 'an' : ''} />)}
        <span className="cd-text">{tx.text}</span>
      </div>
      {!los && <button type="button" className="cd-abbrechen" onClick={onEnde}>{tx.abbrechen}</button>}
    </div>
  );
}
