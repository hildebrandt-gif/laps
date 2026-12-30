/*
  Rahmen eines Events mit der Event-Leiste (design/screens/RaceControl, design/AENDERUNGEN.md Nr. 12):
  links das Logo und der Eventname (führt zu „Meine Events“), in der Mitte die drei Reiter
  Leaderboard · Race Control · Einstellungen, rechts die Statusanzeigen der jeweiligen Ansicht.
*/
import type { ReactNode } from 'react';
import { useApp } from '../../app/kontext';
import { geheZu, wegZu } from '../../app/weg';
import { useMeldung } from '../../design/bausteine';
import type { FormatId } from '../../rennlogik';
import { t } from '../../texte/de';
import './rennen.css';
import { LogoBild } from '../../design/LogoBild';

export type Reiter = 'leaderboard' | 'race-control' | 'einstellungen';

/**
 * Proberennen sind eindeutig gekennzeichnet (design/AENDERUNGEN.md): In jeder Ansicht des Events steht oben eine
 * gestrichelte gelbe Leiste mit „PROBERENNEN“, dem Format und den Knöpfen „Neu starten“ (setzt die Probe zurück)
 * und „Beenden“ (löscht sie).
 */
export function ProbeLeiste({ id, format, nachNeustart }: { id: string; format: FormatId; nachNeustart: () => void | Promise<void> }) {
  const { speicher } = useApp();
  const melde = useMeldung();
  const p = t.proberennen;
  return (
    <div className="el-probe" role="region" aria-label={p.leiste}>
      <span><b>{p.leiste}</b> · {t.formate[format].name}</span>
      <button type="button" onClick={() => void speicher.eventZuruecksetzen(id).then(async () => { await nachNeustart(); melde(p.neuGestartet); geheZu(wegZu.event(id)); })}>{p.neuStarten}</button>
      <button type="button" onClick={() => void speicher.eventLoeschen(id).then(() => { melde(p.beendet); geheZu(wegZu.events); })}>{p.beenden}</button>
    </div>
  );
}

export interface Probe { format: FormatId; nachNeustart: () => void | Promise<void> }

export function EventRahmen({ id, name, reiter, rechts, probe, format, children }: { id: string; name: string; reiter: Reiter; rechts?: ReactNode; /** Stoppuhr: Der erste Reiter heißt „Übersicht“ */ format?: FormatId; /** nur bei einem Proberennen */ probe?: Probe; children: ReactNode }) {
  const l = t.rennen.leiste;
  const ziele: [Reiter, string, string][] = [
    ['leaderboard', format === 'stoppuhr' ? t.stoppuhr.reiter : l.leaderboard, wegZu.eventStand(id)],
    ['race-control', l.raceControl, wegZu.event(id)],
    ['einstellungen', l.einstellungen, wegZu.eventEinstellungen(id)]
  ];
  return (
    <div className="el">
      <header className="el-kopf">
        <a className="el-logo" href={wegZu.events} aria-label={l.zurueck}>
          <LogoBild schmal />
          <span className="el-logo-event">‹ {name}</span>
        </a>
        <nav className="el-reiter" aria-label={l.titel}>
          {ziele.map(([r, text, ziel]) => (r === reiter
            ? <span key={r} className="aktiv" aria-current="page">{text}</span>
            : <a key={r} href={ziel}>{text}</a>))}
        </nav>
        <div className="el-rechts">{rechts}</div>
      </header>
      {probe && <ProbeLeiste id={id} format={probe.format} nachNeustart={probe.nachNeustart} />}
      {children}
    </div>
  );
}
