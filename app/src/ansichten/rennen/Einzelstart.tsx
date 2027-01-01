/*
  Einzelstart in Race Control (design/AENDERUNGEN.md, „Wellenstart und Einzelstart“; Vorlagen „einzel“ in design/startarten).
  Start und Zieleinlauf laufen gleichzeitig: Breite Ansicht mit der Spalte „Am Start“ links (die nächste Person groß mit
  „▸ Start“, die übrigen kleiner, jede direkt startbar) – rechts die Kacheln der Gestarteten. Smartphone: eine Liste, dazu
  die feste Leiste „Als Nächstes“. Automatisch im Takt: „startet in 0:12“ mit „▸ Jetzt“ und „Überspringen“.
  Start von Hand mit Countdown („Countdown beim Einzelstart von Hand“): Die Zeile der Person zählt 3, 2, 1 („startet in 3“)
  und bietet „Abbrechen“ – alles andere bleibt währenddessen bedienbar.
*/
import { kachelName } from '../../daten';
import type { Teilnehmer } from '../../rennlogik';
import { t } from '../../texte/de';
import { restzeit } from '../../texte/de/startarten';
import './einzelstart.css';

const te = t.startarten.rennen.einzeln;
const tx = te.spalte;

export interface AmStart {
  /** wer noch wartet, in Startreihenfolge */
  reihe: Teilnehmer[];
  /** automatisch im Takt: Abstand in Sekunden, sonst null (von Hand) */
  taktSek: number | null;
  /** Sekunden bis zum nächsten geplanten Start; null: von Hand oder angehalten */
  inSek: number | null;
  angehalten: boolean;
  /** Start von Hand mit Countdown: wessen Countdown läuft, mit den Sekunden bis zum Startsignal (3, 2, 1) */
  startet: Record<string, number>;
  /** Zählt ein Start von Hand herunter (Countdown im Event eingeschaltet)? */
  countdown: boolean;
  /** sofort: ohne Countdown („▸ Jetzt“ im laufenden Takt) */
  onStart: (id: string, sofort?: boolean) => void;
  onAbbrechen: (id: string) => void;
  onUeberspringen: (id: string) => void;
  onAnhalten: () => void;
  /** Stoppuhr: Die Spalte bzw. Leiste bleibt stehen, auch wenn gerade niemand wartet – mit diesem Satz. */
  leer?: string;
}

const nr = (p: Teilnehmer) => p.startnummer.padStart(2, '0');
const Pfeil = () => <span aria-hidden="true">▸ </span>;

/** Breite Ansicht: die Spalte „Am Start“ links neben den Kacheln der Gestarteten. */
export function AmStartSpalte({ reihe, taktSek, inSek, angehalten, startet, countdown, onStart, onAbbrechen, onUeberspringen, onAnhalten, leer }: AmStart) {
  const [erste, ...rest] = reihe;
  // Im Takt ist die erste Person, die noch wartet, die nächste – wer gerade herunterzählt, zählt dafür nicht mit.
  const wartend = reihe.filter(p => startet[p.id] === undefined);
  const abbrechen = (p: Teilnehmer, klein = false) => <button type="button" className={'ez-neben' + (klein ? ' klein' : '')} aria-label={tx.abbrechenVon(p.name)} onClick={() => onAbbrechen(p.id)}>{tx.abbrechen}</button>;
  if (!erste) {
    return leer ? (
      <aside className="ez-spalte" aria-label={tx.liste}>
        <div className="ez-kopf"><span>{tx.titel}</span></div>
        <p className="ez-hinweis ez-leer">{leer}</p>
      </aside>
    ) : null;
  }
  const imTakt = inSek !== null;
  const zaehlt = startet[erste.id];
  return (
    <aside className="ez-spalte" aria-label={tx.liste}>
      <div className="ez-kopf"><span>{angehalten ? tx.titelHalt : taktSek !== null ? tx.titelAuto(taktSek) : tx.titel}</span><b>{tx.warten(reihe.length)}</b></div>
      <div className="ez-liste" role="list" aria-label={tx.liste}>
        <div role="listitem" className={'ez-naechste' + (zaehlt !== undefined ? ' zaehlt' : (imTakt ? ' takt' : '') + (imTakt && inSek <= 3 ? ' gleich' : ''))}>
          <span className="nr">{nr(erste)}</span>
          <span className="wer"><b>{kachelName(erste)}</b>{!imTakt && zaehlt === undefined && <span>{tx.naechstes}</span>}</span>
          {zaehlt !== undefined ? (
            <>
              <span className="ez-plan"><span>{tx.startetIn}</span><b role="timer" aria-label={tx.startetIn}>{zaehlt}</b></span>
              <span className="ez-knoepfe">{abbrechen(erste)}</span>
            </>
          ) : imTakt ? (
            <>
              <span className="ez-plan"><span>{tx.startetIn}</span><b role="timer" aria-label={tx.startetIn}>{restzeit(inSek)}</b></span>
              <span className="ez-knoepfe">
                <button type="button" className="ez-start" aria-label={tx.jetztVon(erste.name)} onClick={() => onStart(erste.id, true)}><Pfeil />{tx.jetzt}</button>
                <button type="button" className="ez-neben" aria-label={tx.ueberspringenVon(erste.name)} disabled={rest.length === 0} onClick={() => onUeberspringen(erste.id)}>{tx.ueberspringen}</button>
              </span>
            </>
          ) : <button type="button" className="ez-start" aria-label={tx.startVon(erste.name)} onClick={() => onStart(erste.id)}><Pfeil />{tx.start}</button>}
        </div>
        {rest.map(p => (startet[p.id] !== undefined ? (
          <div key={p.id} role="listitem" className="ez-wartet zaehlt">
            <span className="nr">{nr(p)}</span>
            <span className="wer"><b>{kachelName(p)}</b><span role="timer">{te.kachel.zaehlt(startet[p.id]!)}</span></span>
            {abbrechen(p, true)}
          </div>
        ) : (
          <div key={p.id} role="listitem" className="ez-wartet">
            <span className="nr">{nr(p)}</span>
            <span className="wer"><b>{kachelName(p)}</b></span>
            {imTakt && taktSek !== null
              ? <span className="ez-in">{te.kachel.in(restzeit(inSek + wartend.indexOf(p) * taktSek))}</span>
              : <button type="button" className="ez-start klein" aria-label={tx.startVon(p.name)} onClick={() => onStart(p.id)}><Pfeil />{tx.start}</button>}
          </div>
        )))}
      </div>
      <p className="ez-hinweis">{angehalten ? tx.hinweisHalt : imTakt ? tx.hinweisAuto : countdown ? tx.hinweisCountdown : tx.hinweis}</p>
      {imTakt && <button type="button" className="ez-anhalten" onClick={onAnhalten}>{tx.anhalten}</button>}
    </aside>
  );
}

/** Smartphone: die feste Leiste über „Zuletzt“ – „Als Nächstes · 04 Paul · ▸ Start“ bzw. „Startet in 0:12 · … · Überspringen · Jetzt“. */
export function NaechstesLeiste({ reihe, inSek, startet, onStart, onAbbrechen, onUeberspringen, leer }: AmStart) {
  const erste = reihe[0];
  if (!erste) return leer ? <div className="ez-leiste ez-leer" role="group" aria-label={tx.leisteNaechstes}><span className="wer"><span>{tx.leisteNaechstes}</span><b>{leer}</b></span></div> : null;
  const imTakt = inSek !== null;
  const zaehlt = startet[erste.id];
  if (zaehlt !== undefined) {
    return (
      <div className="ez-leiste zaehlt" role="group" aria-label={tx.leisteNaechstes}>
        <span className="wer">
          <span>{tx.startetIn} <b role="timer" aria-label={tx.startetIn}>{zaehlt}</b></span>
          <b>{nr(erste)} {kachelName(erste)}</b>
        </span>
        <button type="button" className="ez-neben" aria-label={tx.abbrechenVon(erste.name)} onClick={() => onAbbrechen(erste.id)}>{tx.abbrechen}</button>
      </div>
    );
  }
  return (
    <div className={'ez-leiste' + (imTakt && inSek <= 3 ? ' gleich' : '')} role="group" aria-label={tx.leisteNaechstes}>
      <span className="wer">
        <span>{imTakt ? <>{tx.startetIn} <b role="timer" aria-label={tx.startetIn}>{restzeit(inSek)}</b></> : tx.leisteNaechstes}</span>
        <b>{nr(erste)} {kachelName(erste)}</b>
      </span>
      {imTakt && <button type="button" className="ez-neben" aria-label={tx.ueberspringenVon(erste.name)} disabled={reihe.length < 2} onClick={() => onUeberspringen(erste.id)}>{tx.ueberspringen}</button>}
      <button type="button" className="ez-start" aria-label={imTakt ? tx.jetztVon(erste.name) : tx.startVon(erste.name)} onClick={() => onStart(erste.id, imTakt)}>{imTakt ? tx.jetzt : <><Pfeil />{tx.start}</>}</button>
    </div>
  );
}
