/*
  Rahmen eines Events mit der Event-Leiste (design/screens/RaceControl, design/AENDERUNGEN.md Nr. 12):
  links LAPS und der Eventname (führt zu „Meine Events“), in der Mitte die drei Reiter
  Leaderboard · Race Control · Einstellungen, rechts die Statusanzeigen der jeweiligen Ansicht.
*/
import type { ReactNode } from 'react';
import { wegZu } from '../../app/weg';
import { t } from '../../texte/de';
import './rennen.css';

export type Reiter = 'leaderboard' | 'race-control' | 'einstellungen';

export function EventRahmen({ id, name, reiter, rechts, children }: { id: string; name: string; reiter: Reiter; rechts?: ReactNode; children: ReactNode }) {
  const l = t.rennen.leiste;
  const ziele: [Reiter, string, string][] = [
    ['leaderboard', l.leaderboard, wegZu.eventStand(id)],
    ['race-control', l.raceControl, wegZu.event(id)],
    ['einstellungen', l.einstellungen, wegZu.eventEinstellungen(id)]
  ];
  return (
    <div className="el">
      <header className="el-kopf">
        <a className="el-logo" href={wegZu.events} aria-label={l.zurueck}>
          <span className="el-logo-name">{t.app.name}</span>
          <span className="el-logo-event">‹ {name}</span>
        </a>
        <nav className="el-reiter" aria-label={l.titel}>
          {ziele.map(([r, text, ziel]) => (r === reiter
            ? <span key={r} className="aktiv" aria-current="page">{text}</span>
            : <a key={r} href={ziel}>{text}</a>))}
        </nav>
        <div className="el-rechts">{rechts}</div>
      </header>
      {children}
    </div>
  );
}
