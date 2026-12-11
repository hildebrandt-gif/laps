/*
  Rahmen eines Events mit der Event-Leiste (design/screens/RaceControl, design/AENDERUNGEN.md Nr. 12):
  links das Logo und der Eventname (führt zu „Meine Events“), in der Mitte die drei Reiter
  Leaderboard · Race Control · Einstellungen, rechts die Statusanzeigen der jeweiligen Ansicht.
*/
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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

/**
 * Sonnenmodus im Rennen (design/AENDERUNGEN.md, Teilpaket 2.17 Nr. 4): Das Symbol steht in der Kopfzeile rechts neben
 * der Statusmarke – in allen drei Reitern des Events an derselben Stelle. Passt es auf dem Smartphone nicht ohne Umbruch und gibt es in der Ansicht ein „⋯“-Menü, wandert
 * es dorthin als erster Eintrag. Das Menü meldet sich dafür an und fragt, ob es den Eintrag zeigen soll.
 */
const SonneOrt = createContext<{ imMenue: boolean; melde: (da: boolean) => void }>({ imMenue: false, melde: () => undefined });

/** Für das „⋯“-Menü: Soll es den Eintrag zum Sonnenmodus zeigen? Meldet das Menü zugleich beim Rahmen an. */
export function useSonneImMenue(): boolean {
  const { imMenue, melde } = useContext(SonneOrt);
  useEffect(() => { melde(true); return () => melde(false); }, [melde]);
  return imMenue;
}

/** Sonne (zum Sonnenmodus) oder Mond (zurück zur dunklen Ansicht) */
export function SonneZeichen({ sonne }: { sonne: boolean }) {
  return sonne
    ? <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>
    : <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" /></svg>;
}

export function EventRahmen({ id, name, reiter, rechts, probe, children }: { id: string; name: string; reiter: Reiter; rechts?: ReactNode; /** nur bei einem Proberennen */ probe?: Probe; children: ReactNode }) {
  const l = t.rennen.leiste;
  const { thema, setThema } = useApp();
  const sonne = thema === 'sonne';
  const kopf = useRef<HTMLElement>(null), marken = useRef<HTMLDivElement>(null);
  const [eng, setEng] = useState(false);
  const [menueDa, setMenueDa] = useState(false);
  useLayoutEffect(() => {
    const k = kopf.current, m = marken.current;
    if (!k || !m) return;
    const pruefe = () => {
      // Eng wird es nur auf dem Smartphone: Logo, Marken und Symbol teilen sich dort eine Zeile.
      const logo = k.querySelector('.logo-bild')?.getBoundingClientRect().width ?? 34;
      const stil = getComputedStyle(k);
      const platz = k.clientWidth - parseFloat(stil.paddingLeft) - parseFloat(stil.paddingRight) - logo - parseFloat(stil.columnGap || '0');
      setEng(window.innerWidth <= 640 && m.getBoundingClientRect().width + 8 + 44 > platz);
    };
    pruefe();
    const waechter = new ResizeObserver(pruefe);
    waechter.observe(k); waechter.observe(m);
    return () => waechter.disconnect();
  }, []);
  const ort = useMemo(() => ({ imMenue: eng && menueDa, melde: setMenueDa }), [eng, menueDa]);
  const ziele: [Reiter, string, string][] = [
    ['leaderboard', l.leaderboard, wegZu.eventStand(id)],
    ['race-control', l.raceControl, wegZu.event(id)],
    ['einstellungen', l.einstellungen, wegZu.eventEinstellungen(id)]
  ];
  return (
    <div className="el">
      <header className="el-kopf" ref={kopf}>
        <a className="el-logo" href={wegZu.events} aria-label={l.zurueck}>
          <LogoBild schmal />
          <span className="el-logo-event">‹ {name}</span>
        </a>
        <nav className="el-reiter" aria-label={l.titel}>
          {ziele.map(([r, text, ziel]) => (r === reiter
            ? <span key={r} className="aktiv" aria-current="page">{text}</span>
            : <a key={r} href={ziel}>{text}</a>))}
        </nav>
        <div className="el-rechts">
          <div className="el-marken" ref={marken}>{rechts}</div>
          {!ort.imMenue && (
            <button type="button" className="el-sonne" aria-pressed={sonne} aria-label={l.sonne} title={sonne ? l.sonneAus : l.sonneAn} onClick={() => setThema(sonne ? 'dunkel' : 'sonne')}><SonneZeichen sonne={sonne} /></button>
          )}
        </div>
      </header>
      {probe && <ProbeLeiste id={id} format={probe.format} nachNeustart={probe.nachNeustart} />}
      <SonneOrt.Provider value={ort}>{children}</SonneOrt.Provider>
    </div>
  );
}
