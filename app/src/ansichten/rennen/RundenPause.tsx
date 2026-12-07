/*
  Pause zwischen den Runden bei Pace Up, in der Form von Race Control (design/AENDERUNGEN.md, „Race Control neu
  gestaltet“; die Pause selbst ist dort nicht gezeichnet und aus der gebauten Pause abgeleitet): oben der Kasten
  „Runde n abgeschlossen“ mit der Pausenzeit und dem Start der nächsten Runde, darunter wer am Start steht – als
  Kacheln, die die Fläche füllen –, daneben die Strafen der Runde und der Stand, unten die seltenen Aktionen.
  Die nächste Runde startet von Hand, wenn alle bereit sind.
*/
import { useState } from 'react';
import { SCHMAL, useMedium } from '../../app/bildschirm';
import { zeileVon } from '../../app/rennanzeige';
import { kachelName } from '../../daten';
import { fmtZeit, nachStartnummer, sek } from '../../rennlogik';
import { t } from '../../texte/de';
import { BeendenFrage } from './Beenden';
import { Nachmeldung } from './Nachmeldung';
import { Aktionen, Kachelfeld, Mehr, useGroesse } from './rcTeile';
import type { Leitstand } from './Rennleitung';

const tx = t.rennen.pause;
const k = t.rennen.control.kachel;

export function RundenPause({ leit }: { leit: Leitstand }) {
  const { s, jetzt, starte, oeffneKorrektur } = leit;
  const [beenden, setBeenden] = useState(false);
  const [nachmeldung, setNachmeldung] = useState(false);
  const handy = useMedium(SCHMAL);
  const [feld, groesse] = useGroesse();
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
  const aktionen = { onNachmelden: () => setNachmeldung(true), onKorrektur: oeffneKorrektur, onBeenden: () => setBeenden(true) };
  const starten = (
    <button type="button" className="rb-start" onClick={starte}>
      <span className="rb-start-oben">{b.runde(naechste)}</span>
      <span className="rb-start-wort">{b.starten}</span>
      <span className="rb-start-unten">{countdown ? (toene ? b.mitCountdown : b.mitCountdownStumm) : b.sofort}</span>
    </button>
  );

  return (
    <main className="rc rp">
      <div className="rc-mitte rp-mitte">
        <section className="rc-uhr rp-uhr">
          <div className="rp-pause">
            <span className="rl-marke">{tx.pauseSeit}</span>
            <span className="rc-zeit" role="timer">{fmtZeit(pause)}</span>
          </div>
          <div className="rc-kopf">
            <div className="rl-zeile">{tx.abgeschlossen(r + 1)}</div>
            <div className="rp-text">{tx.vonHand(naechste)}</div>
          </div>
          {/* Smartphone: Der Knopf für die nächste Runde liegt unten beim Daumen. */}
          {!handy && starten}
        </section>

        <div className="rp-feld">
          <div className="rp-zeile">
            <span className="rl-marke">{tx.amStart(naechste)}</span>
            <span className="rp-fakten">
              <span>{tx.fakten.langsamste} <b>{langsamste ? fmtZeit(langsamste) : '–'}</b></span>
              <span>{tx.fakten.strafen} <b>{strafen.length || tx.fakten.keine}</b></span>
              <span>{tx.fakten.dabei} <b>{amStart.length}</b></span>
            </span>
          </div>
          {/* Es läuft keine Runde: Die Kacheln zeigen, wer am Start steht und wie die Runde war; erfassen lässt sich nichts. */}
          <Kachelfeld feld={feld} groesse={groesse} event={s.id} runde={`pause ${r}`} anzahl={amStart.length} fest={false} frei={handy} label={tx.amStart(naechste)}>
            {() => amStart.map(p => {
              const a = zeileVon(s, p.id)?.abschnitte[r];
              const langsamer = a?.vergleich === 'nicht-schneller';
              // wie in der Runde: die Zeit in Grün, nicht schneller in Orange – mit Strafe „03:53 · Strafe“ (wie viel, steht daneben)
              const text = a?.sek === undefined ? '' : langsamer && a.strafe ? k.strafeKurz(fmtZeit(a.sek)) : k.imZiel(fmtZeit(a.sek));
              return (
                <div key={p.id} role="listitem">
                  <div className={'rc-kachel weiter' + (langsamer ? ' langsamer' : '')}>
                    <span className="nr">{p.startnummer.padStart(2, '0')}</span>
                    <span className="wer"><span className="name">{kachelName(p)}</span><span className="stand">{text}</span></span>
                  </div>
                </div>
              );
            })}
          </Kachelfeld>
        </div>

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
      </div>

      {/* Untere Leiste wie in Race Control: rechts die seltenen Aktionen; auf dem Smartphone der Start der nächsten Runde und „⋯“. */}
      <div className="rc-unten ruht">
        {handy ? <div className="rc-daumen eine">{starten}<Mehr {...aktionen} /></div> : <Aktionen {...aktionen} />}
      </div>
      {beenden && <BeendenFrage leit={leit} onZu={() => setBeenden(false)} />}
      {nachmeldung && <Nachmeldung leit={leit} onSchliessen={() => setNachmeldung(false)} />}
    </main>
  );
}
