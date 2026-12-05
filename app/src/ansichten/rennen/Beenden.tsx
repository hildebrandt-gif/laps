/*
  Rückfrage vor „Rennen beenden“ (Race Control und Pause zwischen den Runden).
  Klassisches Rennen: wer noch unterwegs ist, wird mit den bis dahin erfassten Runden gewertet.
  Pace Up (docs/05, Entscheidungen vom 01.12.2026): Gewertet werden nur die abgeschlossenen Runden; eine laufende Runde zählt nicht.
  Pace Race: Beenden während einer Runde ist ein sofortiger Zielschluss – wer unterwegs ist, wird für diese Runde nicht gewertet.
*/
import { nochUnterwegs } from '../../app/rennanzeige';
import { useMeldung } from '../../design/bausteine';
import { mitAusscheiden } from '../../rennlogik';
import { t } from '../../texte/de';
import type { Leitstand } from './Rennleitung';

export function BeendenFrage({ leit, onZu }: { leit: Leitstand; onZu: () => void }) {
  const { s } = leit;
  const melde = useMeldung();
  const { st } = s;
  const e = t.rennen.ende;
  const paceUp = s.rennen.regeln.format === 'pace-up';
  const unterwegs = nochUnterwegs(s);
  const offen = st.offen.length > 0;

  async function beende() {
    const a = await s.eingabe({ art: 'ende' });
    onZu();
    if (!a.ok) melde(a.grund === 'offene-erfassungen' ? e.offen : t.rennen.grund[a.grund] ?? t.rennen.grundSonst, true);
  }

  let text;
  if (offen) text = e.offen;
  else if (paceUp) {
    const laeuft = st.phase === 'laeuft';
    const fertig = s.z.runden.length - (laeuft ? 1 : 0);
    const rest = s.rennen.regeln.runden - s.z.runden.length;
    text = laeuft
      ? <><b>{e.rundeLaeuft((st.runde ?? 0) + 1)}</b> {e.rundeLaeuftText} {e.gewertet(fertig)}</>
      : <>{e.gewertet(fertig)} {rest > 0 ? e.entfallen(rest) : ''}</>;
  } else if (mitAusscheiden(s.rennen.regeln.format)) {
    const namen = unterwegs.slice(0, 6).map(p => `${p.name} (${p.startnummer.padStart(2, '0')})`).join(', ') + (unterwegs.length > 6 ? ' …' : '');
    text = st.phase === 'laeuft' && unterwegs.length
      ? <><b>{e.paceRace.unterwegs(unterwegs.length)}</b> {namen}. {e.paceRace.folge((st.runde ?? 0) + 1)}</>
      : e.paceRace.alleDa;
  } else if (unterwegs.length === 0) text = e.alleDa;
  else text = <><b>{e.unterwegs(unterwegs.length)}</b> {unterwegs.slice(0, 6).map(p => `${p.name} (${p.startnummer.padStart(2, '0')})`).join(', ')}{unterwegs.length > 6 ? ' …' : ''}. {e.folge}</>;

  return (
    <div className="rl-schleier">
      <section className="rc-frage" role="alertdialog" aria-modal="true" aria-labelledby="rc-frage-titel">
        <h2 id="rc-frage-titel">{e.titel}</h2>
        <p>{text}</p>
        <div>
          <button type="button" className="rl-knopf" onClick={onZu}>{paceUp ? e.weiterPace : e.weiter}</button>
          <button type="button" className="rc-frage-ja" disabled={offen} onClick={() => void beende()}>{e.beenden}</button>
        </div>
      </section>
    </div>
  );
}
