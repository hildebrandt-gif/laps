/*
  Rennende in der Rennleitung: Hinweis „Rennen beendet“ mit den Wegen zu Siegerehrung, Leaderboard und Korrektur.
*/
import { kopfZeile } from '../../app/rennanzeige';
import { wegZu } from '../../app/weg';
import { t } from '../../texte/de';
import type { Leitstand } from './Rennleitung';

export function RennenBeendet({ leit }: { leit: Leitstand }) {
  const { s } = leit;
  // Spendenlauf: Es gibt keine Siegerehrung – der Abschluss zeigt die gemeinsame Summe.
  const tx = s.rennen.regeln.format === 'spendenlauf' ? { ...t.rennen.beendet, ...t.spendenlauf.beendet } : t.rennen.beendet;
  return (
    <main className="rb">
      <section className="rb-stand">
        <div className="rl-zeile">{kopfZeile(s.rennen.regeln, s.st.runde)}</div>
        <div className="rb-titel"><span>{tx.titel}</span></div>
        <p className="rb-text">{tx.text}</p>
        <div className="rb-knoepfe">
          <a className="rl-knopf" href={wegZu.eventStand(s.id)}>{tx.zumStand}</a>
          <button type="button" className="rl-knopf" onClick={leit.oeffneKorrektur}>{t.rennen.korrektur.oeffnen}</button>
        </div>
      </section>
    </main>
  );
}
