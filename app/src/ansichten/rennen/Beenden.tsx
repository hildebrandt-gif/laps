/*
  Rückfrage vor „Rennen beenden“ (Race Control und Pause zwischen den Runden).
  Classic Race: wer noch unterwegs ist, wird mit den bis dahin erfassten Runden gewertet.
  Pace Up (docs/05, Entscheidungen vom 01.12.2026): Gewertet werden nur die abgeschlossenen Runden; eine laufende Runde zählt nicht.
  Pace Race: Beenden während einer Runde ist ein sofortiger Zielschluss – wer unterwegs ist, wird für diese Runde nicht gewertet.
  Seit Teilpaket 2.17 (design/AENDERUNGEN.md, Nr. 14): Wer beim Beenden keine einzige Erfassung hat, gilt als „nicht
  angetreten“; die Rückfrage nennt die Zahl. Bei Pace Race gehen die Regeln des Formats vor.
*/
import { nochUnterwegs } from '../../app/rennanzeige';
import { wartet } from '../../app/startanzeige';
import { useMeldung } from '../../design/bausteine';
import { mitAusscheiden, ohneErfassung } from '../../rennlogik';
import { t } from '../../texte/de';
import type { Leitstand } from './Rennleitung';

export function BeendenFrage({ leit, onZu }: { leit: Leitstand; onZu: () => void }) {
  const { s } = leit;
  const melde = useMeldung();
  const { st } = s;
  const e = t.rennen.ende;
  const paceUp = s.rennen.regeln.format === 'pace-up';
  // Wellen- und Einzelstart: Wer noch nicht gestartet ist, ist nicht „unterwegs“ – die Rückfrage nennt beide getrennt.
  const alleOffen = nochUnterwegs(s);
  const wartende = alleOffen.filter(p => wartet(s, p.id));
  const unterwegs = alleOffen.filter(p => !wartende.includes(p));
  const offen = st.offen.length > 0;
  const ohne = ohneErfassung(s.rennen).length;
  const namen = (liste: typeof unterwegs) => liste.slice(0, 6).map(p => `${p.name} (${p.startnummer.padStart(2, '0')})`).join(', ') + (liste.length > 6 ? ' …' : '');

  async function beende() {
    const a = await s.eingabe({ art: 'ende', nichtAngetreten: true });
    onZu();
    if (!a.ok) melde(a.grund === 'offene-erfassungen' ? e.offen : t.rennen.grund[a.grund] ?? t.rennen.grundSonst, true);
  }

  // Stoppuhr: Niemand ist „unterwegs“ oder „nicht angetreten“ – es endet nur die Messung.
  const su = s.rennen.regeln.format === 'stoppuhr' ? t.stoppuhr.rennen.beenden : null;
  let text;
  if (offen) text = e.offen;
  else if (su) {
    // einzeln gestartet: Wer noch unterwegs ist, bekommt für diesen Versuch keine Zeit – das sagt die Rückfrage vorher
    const laufen = s.rennen.teilnehmer.filter(p => s.st.gestartet?.[p.id] !== undefined);
    text = laufen.length ? <>{t.stoppuhr.rennen.einzeln.beenden(namen(laufen), laufen.length)} {su.text}</> : su.text;
  }
  else if (paceUp) {
    const laeuft = st.phase === 'laeuft';
    const fertig = s.z.runden.length - (laeuft ? 1 : 0);
    const rest = s.rennen.regeln.runden - s.z.runden.length;
    text = laeuft
      ? <><b>{e.rundeLaeuft((st.runde ?? 0) + 1)}</b> {e.rundeLaeuftText} {e.gewertet(fertig)}</>
      : <>{e.gewertet(fertig)} {rest > 0 ? e.entfallen(rest) : ''}</>;
  } else if (mitAusscheiden(s.rennen.regeln.format)) {
    text = st.phase === 'laeuft' && unterwegs.length
      ? <><b>{e.paceRace.unterwegs(unterwegs.length)}</b> {namen(unterwegs)}. {e.paceRace.folge((st.runde ?? 0) + 1)}</>
      : e.paceRace.alleDa;
  } else if (alleOffen.length === 0) text = e.alleDa;
  else if (unterwegs.length === 0) text = null;
  // alle, die noch unterwegs sind, haben keine Erfassung: Dann sagt die Zeile darunter schon alles
  else if (ohne === alleOffen.length) text = <><b>{e.unterwegs(unterwegs.length)}</b> {namen(unterwegs)}.</>;
  else text = <><b>{e.unterwegs(unterwegs.length)}</b> {namen(unterwegs)}. {e.folge}</>;

  return (
    <div className="rl-schleier">
      <section className="rc-frage" role="alertdialog" aria-modal="true" aria-labelledby="rc-frage-titel">
        <h2 id="rc-frage-titel">{su ? su.titel : e.titel}</h2>
        {text && <p>{text}</p>}
        {!offen && !su && wartende.length > 0 && <p><b>{t.startarten.rennen.ende.wartet(wartende.length)}</b> {namen(wartende)}.</p>}
        {!offen && ohne > 0 && <p className="rc-frage-dns">{e.ohneErfassung(ohne)}</p>}
        <div>
          <button type="button" className="rl-knopf" onClick={onZu}>{su ? su.weiter : paceUp ? e.weiterPace : e.weiter}</button>
          <button type="button" className="rc-frage-ja" disabled={offen} onClick={() => void beende()}>{su ? su.ja : e.beenden}</button>
        </div>
      </section>
    </div>
  );
}
