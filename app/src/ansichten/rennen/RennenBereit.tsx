/*
  Rennen bereit (design/screens/RennenBereit, design/AENDERUNGEN.md Nr. 22 und Design-Check 2).
  In der Beta ohne Check-in: Der Check-in-Bereich entfällt; jede Person ist eine Kachel, die sich als
  „nicht angetreten“ markieren lässt. Wer nicht angetreten ist, blockiert keine Runde. Dazu der Startknopf,
  die Ansage vor dem Start, „+ Nachmeldung“ und „Regeln zeigen“.
*/
import { useState } from 'react';
import { kopfZeile } from '../../app/rennanzeige';
import type { Speicher } from '../../daten';
import { Dialog, Knopf } from '../../design/bausteine';
import { wertungsart } from '../../rennlogik';
import type { Regeln } from '../../rennlogik';
import { t } from '../../texte/de';
import { Nachmeldung } from './Nachmeldung';
import type { Leitstand } from './Rennleitung';

const tx = t.rennen.bereit;
const tr = t.rennen.regeln;
/** Ab so vielen Teilnehmern erscheint die Suche. */
const SUCHE_AB = 15;

export function ansage(regeln: Regeln): string {
  if (regeln.format === 'pace-up') return tr.ansage.paceUp(regeln.runden);
  const art = wertungsart(regeln);
  return art === 'zeit' ? tr.ansage.zeit(Math.round((regeln.dauerSek ?? 0) / 60)) : art === 'runden' ? tr.ansage.runden(regeln.runden) : tr.ansage.strecke;
}
export function regelPunkte(regeln: Regeln): readonly string[] {
  if (regeln.format === 'pace-up') return tr.punkte.paceUp(regeln.runden);
  const art = wertungsart(regeln);
  return art === 'zeit' ? tr.punkte.zeit(Math.round((regeln.dauerSek ?? 0) / 60)) : art === 'runden' ? tr.punkte.runden(regeln.runden) : tr.punkte.strecke;
}

export function RegelnFenster({ regeln, onSchliessen }: { regeln: Regeln; onSchliessen: () => void }) {
  return (
    <Dialog titel={tr.titel(t.formate[regeln.format].name)} onSchliessen={onSchliessen} knoepfe={<Knopf onClick={onSchliessen}>{tr.verstanden}</Knopf>}>
      <ul className="rb-regeln">{regelPunkte(regeln).map(p => <li key={p}>{p}</li>)}</ul>
    </Dialog>
  );
}

export function RennenBereit({ leit }: { leit: Leitstand; speicher: Speicher }) {
  const { s, starte } = leit;
  const regeln = s.rennen.regeln;
  const [suche, setSuche] = useState('');
  const [regelnOffen, setRegelnOffen] = useState(false);
  const [nachmeldung, setNachmeldung] = useState(false);

  const alle = s.rennen.teilnehmer;
  const fehlen = alle.filter(p => s.z.dns[p.id]).length;
  const dabei = alle.length - fehlen;
  const q = suche.trim().toLowerCase();
  const sichtbar = q ? alle.filter(p => p.name.toLowerCase().includes(q) || p.startnummer.padStart(2, '0').includes(q)) : alle;
  const { countdown, toene, scanner } = s.optionen;
  const st = tx.start;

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
          </div>
        </section>
        <button type="button" className="rb-start" onClick={starte} disabled={dabei === 0}>
          <span className="rb-start-oben">{regeln.format === 'pace-up' ? st.runde(1) : st.rennen}</span>
          <span className="rb-start-wort">{st.starten}</span>
          <span className="rb-start-unten">{countdown ? (toene ? st.mitCountdown : st.mitCountdownStumm) : st.sofort}</span>
        </button>
      </div>

      <div className="rb-hinweis">
        <span>{alle.length ? tx.hinweis : tx.niemand}</span>
        {alle.length >= SUCHE_AB && (
          <label className="rl-suche">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            <input aria-label={tx.suchen} placeholder={tx.suchen} value={suche} onChange={e => setSuche(e.target.value)} autoComplete="off" />
          </label>
        )}
      </div>

      <div className="rb-kacheln">
        {sichtbar.map(p => {
          const fehlt = !!s.z.dns[p.id];
          return (
            <button key={p.id} type="button" className={'rb-kachel' + (fehlt ? ' fehlt' : '')} aria-pressed={fehlt} aria-label={tx.kachel(p.name, fehlt)}
              onClick={() => void s.eingabe({ art: 'nicht-angetreten', teilnehmer: p.id, an: !fehlt })}>
              <span className="nr">{p.startnummer.padStart(2, '0')}</span>
              <span className="name">{p.name}</span>
              <span className="stand">{fehlt ? tx.nichtAngetreten : tx.amStart}</span>
            </button>
          );
        })}
      </div>

      <div className="rb-unten">
        <section className="rb-ansage">
          <span className="rl-marke">{tx.ansage}</span>
          <span>{ansage(regeln)}</span>
        </section>
        <button type="button" className="rl-knopf" onClick={() => setNachmeldung(true)}>{tx.nachmeldung}</button>
        <button type="button" className="rl-knopf" onClick={() => setRegelnOffen(true)}>{tx.regelnZeigen}</button>
      </div>

      {regelnOffen && <RegelnFenster regeln={regeln} onSchliessen={() => setRegelnOffen(false)} />}
      {nachmeldung && <Nachmeldung leit={leit} onSchliessen={() => setNachmeldung(false)} />}
    </main>
  );
}
