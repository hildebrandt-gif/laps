/*
  Pause zwischen den Runden bei Pace Up (design/screens/RundenPause, design/AENDERUNGEN.md Design-Check 2).
  Gezeichnet ist der Screen für Last One Standing mit automatischem Start; bei Pace Up startet die nächste Runde
  von Hand, wenn alle bereit sind. Derselbe Aufbau: links der Abschluss der Runde und wer am Start steht,
  rechts die Strafen der Runde und der Stand.
*/
import { useState } from 'react';
import { zeileVon } from '../../app/rennanzeige';
import { fmtZeit, nachStartnummer, sek } from '../../rennlogik';
import { t } from '../../texte/de';
import { BeendenFrage } from './Beenden';
import { Nachmeldung } from './Nachmeldung';
import type { Leitstand } from './Rennleitung';

const tx = t.rennen.pause;

export function RundenPause({ leit }: { leit: Leitstand }) {
  const { s, jetzt, starte, oeffneKorrektur } = leit;
  const [beenden, setBeenden] = useState(false);
  const [nachmeldung, setNachmeldung] = useState(false);
  const { st, z } = s;
  const r = st.runde ?? 0;              // abgeschlossene Runde (0 = erste)
  const naechste = (st.naechste ?? r + 1) + 1;
  const runde = z.runden[r];
  const letzterEinlauf = runde ? runde.start + Math.max(0, ...Object.values(runde.zeiten)) : jetzt;
  const pause = Math.max(0, sek(jetzt - letzterEinlauf));
  const amStart = [...s.rennen.teilnehmer].sort(nachStartnummer).filter(p => !z.dns[p.id] && !(z.raus[p.id] !== undefined && z.raus[p.id]! <= r + 1));
  const strafen = s.W.zeilen.map(zeile => ({ zeile, a: zeile.abschnitte[r] })).filter(x => (x.a?.strafe ?? 0) > 0);
  const langsamste = Math.max(st.langsamste?.erwachsene ?? 0, st.langsamste?.kinder ?? 0);
  const b = t.rennen.bereit.start;
  const { countdown, toene } = s.optionen;

  return (
    <main className="rp">
      <section className="rp-links">
        <div className="rp-karte">
          <div className="rp-abschluss">
            <span className="rp-marke">{tx.abgeschlossen(r + 1)}</span>
            <span className="rp-text">{tx.vonHand(naechste)}</span>
            <span className="rl-marke">{tx.pauseSeit}</span>
            <span className="rp-zeit" role="timer">{fmtZeit(pause)}</span>
          </div>
          <div className="rp-rechts">
            <button type="button" className="rb-start" onClick={starte}>
              <span className="rb-start-oben">{b.runde(naechste)}</span>
              <span className="rb-start-wort">{b.starten}</span>
              <span className="rb-start-unten">{countdown ? (toene ? b.mitCountdown : b.mitCountdownStumm) : b.sofort}</span>
            </button>
            <div className="rp-fakt"><span>{tx.fakten.langsamste}</span><b>{langsamste ? fmtZeit(langsamste) : '–'}</b></div>
            <div className="rp-fakt"><span>{tx.fakten.strafen}</span><b>{strafen.length || tx.fakten.keine}</b></div>
            <div className="rp-fakt"><span>{tx.fakten.dabei}</span><b>{amStart.length}</b></div>
          </div>
        </div>
        <span className="rl-marke">{tx.amStart(naechste)}</span>
        <div className="rp-kacheln">
          {amStart.map(p => {
            const a = zeileVon(s, p.id)?.abschnitte[r];
            const urteil = !a || a.sek === undefined ? '' : a.vergleich === 'schneller' ? tx.schneller : a.vergleich === 'nicht-schneller' ? (a.strafe ? tx.strafe(fmtZeit(a.strafe)) : tx.nichtSchneller) : tx.erste;
            return (
              <div key={p.id} className={'rp-kachel' + (a?.vergleich === 'nicht-schneller' ? ' langsamer' : '')}>
                <span className="nr">{p.startnummer.padStart(2, '0')}</span>
                <b>{p.name}</b>
                <span className="stand">{a?.sek !== undefined ? `${tx.zeit(r + 1, fmtZeit(a.sek))} ${urteil}` : ''}</span>
              </div>
            );
          })}
        </div>
        <div className="rp-knoepfe">
          <button type="button" className="rl-knopf" onClick={() => setNachmeldung(true)}>{t.rennen.bereit.nachmeldung}</button>
          <button type="button" className="rl-knopf" onClick={oeffneKorrektur}>{t.rennen.korrektur.oeffnen}</button>
          <button type="button" className="rc-beenden" onClick={() => setBeenden(true)}>{t.rennen.control.beenden}</button>
        </div>
      </section>

      <aside className="rp-seite">
        <section className={'rp-strafen' + (strafen.length ? '' : ' keine')}>
          <div className="rl-marke">{tx.strafenTitel(r + 1)}</div>
          {strafen.length === 0 ? <p>{r === 0 ? tx.ersteRunde : tx.alleSchneller}</p> : strafen.map(({ zeile, a }) => (
            <div key={zeile.teilnehmer.id}><b>{zeile.teilnehmer.name}</b><span>+{fmtZeit(a!.strafe)}</span></div>
          ))}
        </section>
        <section className="rp-stand">
          <div className="rl-marke">{tx.stand(r + 1)}</div>
          {s.W.zeilen.filter(zeile => zeile.status !== 'nicht-angetreten').map(zeile => (
            <div key={zeile.teilnehmer.id} className={zeile.platz === null ? 'ohne' : ''}>
              <span><b>{zeile.platz ?? '–'}</b>{zeile.teilnehmer.name}</span>
              <span>{zeile.status === 'ausser-wertung' ? tx.ausserWertung : zeile.status === 'raus' && zeile.gesamt === null ? '' : tx.standZeile(fmtZeit(zeile.gesamt ?? 0), zeile.strafen ? fmtZeit(zeile.strafen) : null)}</span>
            </div>
          ))}
        </section>
      </aside>
      {beenden && <BeendenFrage leit={leit} onZu={() => setBeenden(false)} />}
      {nachmeldung && <Nachmeldung leit={leit} onSchliessen={() => setNachmeldung(false)} />}
    </main>
  );
}
