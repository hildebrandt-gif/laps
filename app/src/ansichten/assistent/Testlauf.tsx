/*
  Assistent, Schritt 4: Testlauf (design/screens/AssistentTest, AENDERUNGEN Nr. 6).
  Links die Prüfungen als Liste (Antippen, Bluetooth-Scanner, Ton), rechts die Zusammenfassung des Events.
  Nichts ist Pflicht, und die Ergebnisse der Prüfungen gelten nur für diesen Besuch der Seite.
*/
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useApp } from '../../app/kontext';
import { spieleTon } from '../../app/ton';
import { geheZu, wegZu } from '../../app/weg';
import { anzeigeName } from '../../daten';
import type { EventDaten } from '../../daten';
import { useMeldung } from '../../design/bausteine';
import { leseScan, wertungsart } from '../../rennlogik';
import type { Regeln } from '../../rennlogik';
import { t } from '../../texte/de';
import { AssistentRahmen } from './Rahmen';
import type { SchrittProps } from './typen';
import './testlauf.css';

const tt = t.assistent.testlauf;

/**
 * Bluetooth-Scanner melden sich als Tastatur an: Ein Scan ist eine schnelle Zeichenfolge, meist mit Enter am Ende.
 * Erkennung wie in App 2.1: Pause über 300 ms beginnt neu; ohne Enter gilt der Scan nach 250 ms als beendet.
 */
function useScanner(beiScan: (roh: string) => void) {
  const aktuell = useRef(beiScan);
  aktuell.current = beiScan;
  useEffect(() => {
    let puffer = '', zuletzt = 0;
    let uhr: ReturnType<typeof setTimeout> | undefined;
    const fertig = () => {
      clearTimeout(uhr);
      const roh = puffer;
      puffer = '';
      if (roh) aktuell.current(roh);
    };
    const taste = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const jetzt = Date.now();
      if (jetzt - zuletzt > 300) puffer = '';
      zuletzt = jetzt;
      if (e.key === 'Enter' || e.key === 'Tab') {
        if (!puffer) return; // gewöhnliche Bedienung mit der Tastatur
        e.preventDefault(); // das Enter des Scanners darf keinen Knopf auslösen (z. B. „Event speichern“)
        fertig();
      } else if (e.key.length === 1) {
        puffer += e.key;
        clearTimeout(uhr);
        uhr = setTimeout(fertig, 250);
      }
    };
    document.addEventListener('keydown', taste, true);
    return () => { document.removeEventListener('keydown', taste, true); clearTimeout(uhr); };
  }, []);
}

/** Eine Prüfung der Liste. Weitere Prüfungen (z. B. Kamera) kommen als weiterer Eintrag dazu. */
interface Pruefung {
  id: string;
  name: string;
  text: string;
  erledigt: boolean;
  /** rechts in der Zeile: Knopf oder Anzeige */
  aktion: ReactNode;
}

function streckenZeilen(regeln: Regeln): [string, string][] {
  const laenge = tt.laenge(regeln.rundenKm);
  if (regeln.format === 'klassisch') {
    const art = wertungsart(regeln);
    if (art === 'strecke') return [[tt.zeile.strecke, laenge]];
    if (art === 'zeit') return [[tt.zeile.laufzeit, tt.dauer(regeln.dauerSek ?? 0)], [tt.zeile.runde, laenge]];
  }
  return [[tt.zeile.strecke, tt.rundenA(regeln.runden, laenge)]];
}

function startText(datum: string, startzeit?: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datum);
  let text: string = tt.datumOffen;
  if (m) {
    const d = new Date(+m[1]!, +m[2]! - 1, +m[3]!);
    text = tt.datum(tt.wochentage[d.getDay()]!, d.getDate(), tt.monate[d.getMonth()]!);
  }
  return startzeit ? `${text} · ${startzeit}` : text;
}

function zusammenfassung({ event, lauf, teilnahmen }: EventDaten): [string, string][] {
  return [
    [tt.zeile.format, t.formate[lauf.regeln.format].name],
    ...streckenZeilen(lauf.regeln),
    [tt.zeile.start, startText(event.datum, event.startzeit)],
    [tt.zeile.teilnehmer, tt.teilnehmer(teilnahmen.length, teilnahmen.filter(x => x.kind).length)]
  ];
}

export function AssistentTestlauf({ daten }: SchrittProps) {
  const { speicher } = useApp();
  const melde = useMeldung();
  const id = daten.event.id;

  const [getippt, setGetippt] = useState(false);
  const [scan, setScan] = useState<{ code: string; nummer: number; name?: string } | null>(null);
  const [unbekannt, setUnbekannt] = useState<string | null>(null);
  const [ton, setTon] = useState<'offen' | 'gespielt' | 'stumm'>('offen');

  useScanner(roh => {
    const code = leseScan(roh);
    if (code?.art === 'startnummer') {
      const wer = daten.teilnahmen.find(x => parseInt(x.startnummer, 10) === code.nummer);
      setScan({ code: roh.toUpperCase().replace(/[^A-Z0-9]/g, ''), nummer: code.nummer, name: wer ? anzeigeName(wer) : undefined });
      setUnbekannt(null);
    } else if (roh.trim().length >= 3) {
      // einzelne Tasten sind kein Scan
      setUnbekannt(roh.trim().slice(0, 24));
    }
  });

  const pruefungen: Pruefung[] = [
    {
      id: 'antippen',
      name: tt.antippen.name,
      text: getippt ? tt.antippen.erledigt : tt.antippen.offen,
      erledigt: getippt,
      aktion: (
        <button type="button" className={'test-laeufer' + (getippt ? ' im-ziel' : '')} aria-label={tt.antippen.knopf(tt.antippen.nummer, tt.antippen.laeufer)} onClick={() => setGetippt(true)}>
          <span className="nr">{tt.antippen.nummer}</span>
          <span className="wer">
            <span className="name">{tt.antippen.laeufer}</span>
            <span className="stand">{getippt ? tt.antippen.imZiel : tt.antippen.unterwegs}</span>
          </span>
        </button>
      )
    },
    {
      id: 'scanner',
      name: tt.scanner.name,
      text: unbekannt !== null ? tt.scanner.unbekannt(unbekannt) : scan ? tt.scanner.erkannt(scan.code, scan.nummer, scan.name) : tt.scanner.offen,
      erledigt: scan !== null && unbekannt === null,
      aktion: <span className={'test-anzeige' + (scan ? ' erkannt' : '')}>{scan ? tt.scanner.nummer(scan.nummer) : tt.scanner.wartet}</span>
    },
    {
      id: 'ton',
      name: tt.ton.name,
      text: ton === 'gespielt' ? tt.ton.erledigt : ton === 'stumm' ? tt.ton.stumm : tt.ton.offen,
      erledigt: ton === 'gespielt',
      aktion: (
        <button type="button" className="test-aktion" onClick={() => setTon(spieleTon('test') ? 'gespielt' : 'stumm')}>
          {ton === 'gespielt' ? tt.ton.nochmal : tt.ton.abspielen}
        </button>
      )
    }
  ];

  // Sperre gegen doppeltes Tippen auf „Event speichern“
  const laeuft = useRef(false);
  const [gesperrt, setGesperrt] = useState(false);
  async function speichern() {
    if (laeuft.current) return;
    laeuft.current = true;
    setGesperrt(true);
    try {
      await speicher.eventAendern(id, { vorbereitung: null });
      geheZu(wegZu.fertig(id));
    } catch {
      melde(tt.fehler, true);
      laeuft.current = false;
      setGesperrt(false);
    }
  }

  return (
    <AssistentRahmen schritt={4} zurueck={wegZu.anlegen(id, 3)} hinweis={tt.freiwillig} weiter={{ text: tt.speichern, onClick: () => void speichern(), gesperrt }}>
      <div className="test">
        <section className="test-links">
          <div className="test-kopf">
            <span className="schritt-marke">{tt.marke}</span>
            <h1 className="schritt-titel">{tt.titel}</h1>
            <p className="test-text">{tt.text}</p>
          </div>
          <ul className="test-liste" aria-label={tt.liste}>
            {pruefungen.map(p => (
              <li key={p.id} className={'test-punkt' + (p.erledigt ? ' erledigt' : '')}>
                <span className="test-kreis" aria-hidden="true" />
                <span className="test-punkt-text">
                  <span className="test-name">{p.name}<span className="nur-vorlesen"> ({p.erledigt ? tt.erledigt : tt.offen})</span></span>
                  <span className="test-sub" aria-live="polite">{p.text}</span>
                </span>
                {p.aktion}
              </li>
            ))}
          </ul>
        </section>

        <aside className="test-zusammenfassung" aria-labelledby="test-zusammenfassung-titel">
          <div className="test-zusammenfassung-marke">{tt.zusammenfassung}</div>
          <h2 id="test-zusammenfassung-titel">{daten.event.name}</h2>
          <dl className="test-zeilen">
            {zusammenfassung(daten).map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
          <p>{tt.hinweis}</p>
        </aside>
      </div>
    </AssistentRahmen>
  );
}
