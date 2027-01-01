/*
  Rennen bereit (design/screens/RennenBereit, design/AENDERUNGEN.md Nr. 22 und Design-Check 2).
  In der Beta ohne Check-in: Der Check-in-Bereich entfällt; jede Person ist eine Kachel, die sich als
  „nicht angetreten“ markieren lässt. Wer nicht angetreten ist, blockiert keine Runde. Dazu der Startknopf,
  „+ Nachmeldung“ und „Regeln zeigen“ (der Kasten „Ansage vor dem Start“ entfällt, Entscheidung vom 02.12.2026).
*/
import { useState } from 'react';
import { kopfZeile, limitText } from '../../app/rennanzeige';
import { eigenePrognosen, prognosenStand, zeitText, zielzeitFuerAlle } from '../../app/schaetzlauf';
import { istOhneNamen, kachelName } from '../../daten';
import type { Speicher } from '../../daten';
import { mitDurchfahrten, startAbstandSek, startartVon, startAutomatisch, welleDer } from '../../rennlogik';
import { t } from '../../texte/de';
import { startabstand } from '../../texte/de/assistentStrecke';
import { FormatRegeln } from '../FormatRegeln';
import { Nachmeldung } from './Nachmeldung';
import type { Leitstand } from './Rennleitung';
import { PrognosenFenster, StartFrage } from './Schaetzlauf';

const tx = t.rennen.bereit;
const ts = t.schaetzlauf.bereit;
/** Ab so vielen Teilnehmern erscheint die Suche. */
const SUCHE_AB = 15;

export function RennenBereit({ leit }: { leit: Leitstand; speicher: Speicher }) {
  const { s, starte } = leit;
  const regeln = s.rennen.regeln;
  const [suche, setSuche] = useState('');
  const [regelnOffen, setRegelnOffen] = useState(false);
  const [nachmeldung, setNachmeldung] = useState(false);
  const [prognosenOffen, setPrognosenOffen] = useState(false);
  const [startFrage, setStartFrage] = useState(false);
  // Schätzlauf: Die Prognosen bleiben verdeckt – die Kachel sagt nur, ob es eine gibt (design/paket3/schaetzlauf, Vorlage „bereit“).
  const schaetzlauf = regeln.format === 'schaetzlauf';
  const eigene = eigenePrognosen(regeln);
  const prognosen = prognosenStand(s);
  const zielzeit = zielzeitFuerAlle(s);

  const alle = s.rennen.teilnehmer;
  const fehlen = alle.filter(p => s.z.dns[p.id]).length;
  const dabei = alle.length - fehlen;
  const q = suche.trim().toLowerCase();
  const sichtbar = q ? alle.filter(p => p.name.toLowerCase().includes(q) || p.startnummer.padStart(2, '0').includes(q)) : alle;
  const { countdown, toene, scanner } = s.optionen;
  const st = tx.start;
  // Wellenstart: „Starten“ startet die erste Welle; die Kacheln nennen die Welle jeder Person
  const startart = startartVon(regeln);
  const tb = t.startarten.bereit;
  const wellen = [...new Set(alle.filter(p => !s.z.dns[p.id]).map(p => welleDer(s.rennen, p.id)))].sort((a, b) => a - b);
  const ersteWelle = wellen[0] ?? 1;
  const auto = startAutomatisch(regeln), abstand = startAbstandSek(regeln);
  // Einzelstart von Hand: Der Knopf öffnet Race Control ohne Countdown – die erste Uhr läuft mit dem ersten „▸ Start“.
  const einzelnHand = startart === 'einzeln' && !auto;
  const erstePerson = alle.find(p => !s.z.dns[p.id]);
  // Stoppuhr: Niemand gilt als „nicht angetreten“ – wer fehlt, bekommt einfach keine Zeit. Die Kacheln zeigen nur, wer dabei ist.
  const stoppuhr = regeln.format === 'stoppuhr';
  const tsu = t.stoppuhr.rennen.bereit;
  // Stoppuhr, einzeln gestartet: Der Hinweis der Stoppuhr sagt schon alles
  const startHinweis = dabei === 0 || stoppuhr ? null
    : startart === 'wellen' ? (auto ? tb.hinweis.wellenAuto : tb.hinweis.wellen)(ersteWelle, alle.filter(p => !s.z.dns[p.id] && welleDer(s.rennen, p.id) === ersteWelle).length, startabstand(abstand))
    : startart === 'einzeln' ? (auto ? tb.hinweis.einzelnAuto(erstePerson?.name ?? '', abstand) : tb.hinweis.einzeln(countdown)) : null;

  return (
    <main className="rb">
      <div className="rb-oben">
        <section className="rb-stand">
          <div className="rl-zeile">{kopfZeile(regeln, 0)}</div>
          <div className="rb-titel"><span>{tx.titel}</span><span className={fehlen ? 'gold' : 'gruen'}>{tx.dabei(dabei)}</span></div>
          <div className="rb-marken">
            {fehlen > 0 && <span className="gold">{tx.fehlen(fehlen)}</span>}
            <span className={toene ? 'gruen' : 'leise'}>{toene ? tx.toeneAn : tx.toeneAus}</span>
            {scanner && <span className="gruen">{tx.scannerBereit}</span>}
            {eigene && prognosen.von > 0 && <span className={prognosen.fehlend.length ? 'gold' : 'gruen'}>{t.schaetzlauf.prognosen(prognosen.mit, prognosen.von)}</span>}
            {zielzeit !== null && <span className="leise">{ts.zielzeit(zeitText(zielzeit))}</span>}
            {schaetzlauf && <span className="leise">{ts.zeitenVerdeckt}</span>}
            {startart === 'wellen' && <span className="leise">{tb.marke.wellen(wellen.length, auto, startabstand(abstand))}</span>}
            {startart === 'einzeln' && <span className="leise">{stoppuhr ? t.stoppuhr.rennen.einzeln.marke : tb.marke.einzeln(auto, abstand)}</span>}
            {s.st.naechstesLimit !== undefined && <span className="leise">{limitText(regeln, s.st.naechstesLimit, true)}</span>}
          </div>
        </section>
        <button type="button" className="rb-start" onClick={() => (eigene && prognosen.fehlend.length ? setStartFrage(true) : starte())} disabled={dabei === 0}>
          <span className="rb-start-oben">{startart === 'wellen' ? tb.starten.wellen(ersteWelle) : stoppuhr ? tsu.start : einzelnHand ? tb.starten.einzeln : mitDurchfahrten(regeln.format) ? st.rennen : st.runde(1)}</span>
          <span className="rb-start-wort">{einzelnHand ? tb.starten.oeffnen : st.starten}</span>
          <span className="rb-start-unten">{einzelnHand ? tb.starten.einzelnUnten(countdown) : countdown ? (toene ? st.mitCountdown : st.mitCountdownStumm) : st.sofort}</span>
        </button>
      </div>

      <div className="rb-hinweis">
        <span>{!alle.length ? tx.niemand : stoppuhr ? (startart === 'einzeln' ? t.stoppuhr.rennen.einzeln.hinweis(countdown) : tsu.hinweis) : eigene ? ts.hinweis : tx.hinweis}{startHinweis && ' ' + startHinweis}</span>
        {alle.length >= SUCHE_AB && (
          <label className="rl-suche">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            <input aria-label={tx.suchen} placeholder={tx.suchen} value={suche} onChange={e => setSuche(e.target.value)} autoComplete="off" />
          </label>
        )}
      </div>

      <div className={'rb-kacheln' + (q ? ' treffer' : '')}>
        {sichtbar.map(p => {
          const fehlt = !!s.z.dns[p.id];
          const ohnePrognose = eigene && !fehlt && !((p.prognoseSek ?? 0) > 0);
          if (stoppuhr) return (
            <div key={p.id} className="rb-kachel">
              <span className="nr">{p.startnummer.padStart(2, '0')}</span>
              <span className="name">{q && !istOhneNamen(p) ? p.name : kachelName(p)}</span>
              <span className="stand">{tsu.kachel}</span>
            </div>
          );
          return (
            <button key={p.id} type="button" className={'rb-kachel' + (fehlt ? ' fehlt' : '') + (ohnePrognose ? ' ohne-prognose' : '')} aria-pressed={fehlt} aria-label={eigene && !fehlt ? ts.kachel(p.name, !ohnePrognose) : tx.kachel(p.name, fehlt)}
              onClick={() => void s.eingabe({ art: 'nicht-angetreten', teilnehmer: p.id, an: !fehlt })}>
              <span className="nr">{p.startnummer.padStart(2, '0')}</span>
              <span className="name">{q && !istOhneNamen(p) ? p.name : kachelName(p)}</span>
              <span className="stand">{fehlt ? tx.nichtAngetreten : !eigene ? (startart === 'wellen' ? tb.kachel(welleDer(s.rennen, p.id)) : tx.amStart) : ohnePrognose ? ts.ohnePrognose : ts.mitPrognose}</span>
            </button>
          );
        })}
      </div>

      <div className="rb-unten">
        {eigene && alle.length > 0 && <button type="button" className="rl-knopf" onClick={() => setPrognosenOffen(true)}>{ts.knopf(prognosen.mit, prognosen.von)}</button>}
        <button type="button" className="rl-knopf" onClick={() => setNachmeldung(true)}>{tx.nachmeldung}</button>
        <button type="button" className="rl-knopf" onClick={() => setRegelnOffen(true)}>{tx.regelnZeigen}</button>
      </div>

      {regelnOffen && <FormatRegeln format={regeln.format} onSchliessen={() => setRegelnOffen(false)} />}
      {nachmeldung && <Nachmeldung leit={leit} onSchliessen={() => setNachmeldung(false)} />}
      {prognosenOffen && <PrognosenFenster leit={leit} onZu={() => setPrognosenOffen(false)} />}
      {startFrage && <StartFrage leit={leit} onZu={() => setStartFrage(false)} onStart={() => { setStartFrage(false); starte(); }} />}
    </main>
  );
}
