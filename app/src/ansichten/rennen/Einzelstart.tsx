/*
  Einzelstart in Race Control (design/AENDERUNGEN.md, „Wellenstart und Einzelstart“; Vorlagen „einzel“ in design/startarten).
  Start und Zieleinlauf laufen gleichzeitig: Breite Ansicht mit der Spalte „Am Start“ links (die nächste Person groß mit
  „▸ Start“, die übrigen kleiner, jede direkt startbar) – rechts die Kacheln der Gestarteten. Smartphone: eine Liste, dazu
  die feste Leiste „Als Nächstes“. Automatisch im Takt: „startet in 0:12“ mit „▸ Jetzt“ und „Überspringen“.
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
  onStart: (id: string) => void;
  onUeberspringen: (id: string) => void;
  onAnhalten: () => void;
  /** Stoppuhr: Die Spalte bzw. Leiste bleibt stehen, auch wenn gerade niemand wartet – mit diesem Satz. */
  leer?: string;
}

const nr = (p: Teilnehmer) => p.startnummer.padStart(2, '0');
const Pfeil = () => <span aria-hidden="true">▸ </span>;

/** Breite Ansicht: die Spalte „Am Start“ links neben den Kacheln der Gestarteten. */
export function AmStartSpalte({ reihe, taktSek, inSek, angehalten, onStart, onUeberspringen, onAnhalten, leer }: AmStart) {
  const [erste, ...rest] = reihe;
  if (!erste) {
    return leer ? (
      <aside className="ez-spalte" aria-label={tx.liste}>
        <div className="ez-kopf"><span>{tx.titel}</span></div>
        <p className="ez-hinweis ez-leer">{leer}</p>
      </aside>
    ) : null;
  }
  const imTakt = inSek !== null;
  return (
    <aside className="ez-spalte" aria-label={tx.liste}>
      <div className="ez-kopf"><span>{angehalten ? tx.titelHalt : taktSek !== null ? tx.titelAuto(taktSek) : tx.titel}</span><b>{tx.warten(reihe.length)}</b></div>
      <div className="ez-liste" role="list" aria-label={tx.liste}>
        <div role="listitem" className={'ez-naechste' + (imTakt ? ' takt' : '') + (imTakt && inSek <= 3 ? ' gleich' : '')}>
          <span className="nr">{nr(erste)}</span>
          <span className="wer"><b>{kachelName(erste)}</b>{!imTakt && <span>{tx.naechstes}</span>}</span>
          {imTakt ? (
            <>
              <span className="ez-plan"><span>{tx.startetIn}</span><b role="timer" aria-label={tx.startetIn}>{restzeit(inSek)}</b></span>
              <span className="ez-knoepfe">
                <button type="button" className="ez-start" aria-label={tx.jetztVon(erste.name)} onClick={() => onStart(erste.id)}><Pfeil />{tx.jetzt}</button>
                <button type="button" className="ez-neben" aria-label={tx.ueberspringenVon(erste.name)} disabled={rest.length === 0} onClick={() => onUeberspringen(erste.id)}>{tx.ueberspringen}</button>
              </span>
            </>
          ) : <button type="button" className="ez-start" aria-label={tx.startVon(erste.name)} onClick={() => onStart(erste.id)}><Pfeil />{tx.start}</button>}
        </div>
        {rest.map((p, i) => (
          <div key={p.id} role="listitem" className="ez-wartet">
            <span className="nr">{nr(p)}</span>
            <span className="wer"><b>{kachelName(p)}</b></span>
            {imTakt && taktSek !== null
              ? <span className="ez-in">{te.kachel.in(restzeit(inSek + (i + 1) * taktSek))}</span>
              : <button type="button" className="ez-start klein" aria-label={tx.startVon(p.name)} onClick={() => onStart(p.id)}><Pfeil />{tx.start}</button>}
          </div>
        ))}
      </div>
      <p className="ez-hinweis">{angehalten ? tx.hinweisHalt : imTakt ? tx.hinweisAuto : tx.hinweis}</p>
      {imTakt && <button type="button" className="ez-anhalten" onClick={onAnhalten}>{tx.anhalten}</button>}
    </aside>
  );
}

/** Smartphone: die feste Leiste über „Zuletzt“ – „Als Nächstes · 04 Paul · ▸ Start“ bzw. „Startet in 0:12 · … · Überspringen · Jetzt“. */
export function NaechstesLeiste({ reihe, inSek, onStart, onUeberspringen, leer }: AmStart) {
  const erste = reihe[0];
  if (!erste) return leer ? <div className="ez-leiste ez-leer" role="group" aria-label={tx.leisteNaechstes}><span className="wer"><span>{tx.leisteNaechstes}</span><b>{leer}</b></span></div> : null;
  const imTakt = inSek !== null;
  return (
    <div className={'ez-leiste' + (imTakt && inSek <= 3 ? ' gleich' : '')} role="group" aria-label={tx.leisteNaechstes}>
      <span className="wer">
        <span>{imTakt ? <>{tx.startetIn} <b role="timer" aria-label={tx.startetIn}>{restzeit(inSek)}</b></> : tx.leisteNaechstes}</span>
        <b>{nr(erste)} {kachelName(erste)}</b>
      </span>
      {imTakt && <button type="button" className="ez-neben" aria-label={tx.ueberspringenVon(erste.name)} disabled={reihe.length < 2} onClick={() => onUeberspringen(erste.id)}>{tx.ueberspringen}</button>}
      <button type="button" className="ez-start" aria-label={imTakt ? tx.jetztVon(erste.name) : tx.startVon(erste.name)} onClick={() => onStart(erste.id)}>{imTakt ? tx.jetzt : <><Pfeil />{tx.start}</>}</button>
    </div>
  );
}
