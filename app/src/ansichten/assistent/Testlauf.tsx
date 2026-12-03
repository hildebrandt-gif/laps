/*
  Assistent, Schritt 4: Testlauf (design/screens/AssistentTest, AENDERUNGEN Nr. 6).
  Links die Prüfungen als Liste (Töne, Zieleingabe, Bluetooth-Scanner nur wenn eingeschaltet, Hinweis „iPad vorbereiten“),
  rechts die Zusammenfassung des Events.
  Nichts ist Pflicht, und die Ergebnisse der Prüfungen gelten nur für diesen Besuch der Seite.
*/
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useApp } from '../../app/kontext';
import { useScanner } from '../../app/scanner';
import { spieleTon, spieleTonGeprueft } from '../../app/ton';
import { geheZu, wegZu } from '../../app/weg';
import { anzeigeName, optionenVon } from '../../daten';
import type { EventDaten } from '../../daten';
import { Dialog, Knopf, useMeldung } from '../../design/bausteine';
import { QrCode } from '../../design/QrCode';
import { leseScan, TESTCODE, wertungsart } from '../../rennlogik';
import type { Regeln } from '../../rennlogik';
import { t } from '../../texte/de';
import { AssistentRahmen } from './Rahmen';
import type { SchrittProps } from './typen';
import './testlauf.css';

const tt = t.assistent.testlauf;

interface Pruefung {
  id: string;
  name: string;
  text: string;
  erledigt: boolean;
  /** rechts in der Zeile: Knopf oder Anzeige */
  aktion: ReactNode;
  /** reiner Hinweis, keine Prüfung zum Abhaken */
  hinweis?: boolean;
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

/**
 * Hörprobe im Testlauf: Countdown (3, 2, 1) und Startsignal, etwas schneller als im Rennen.
 * Meldet erst dann Erfolg, wenn der erste Ton wirklich gestartet ist.
 */
async function spieleProbe(): Promise<boolean> {
  if (!await spieleTonGeprueft('countdown')) return false;
  spieleTon('countdown', 0.35);
  spieleTon('countdown', 0.85);
  spieleTon('start', 1.35);
  return true;
}

export function AssistentTestlauf({ daten }: SchrittProps) {
  const { speicher } = useApp();
  const melde = useMeldung();
  const id = daten.event.id;

  const [getippt, setGetippt] = useState(false);
  // Zieleingabe per Startnummer: die Nummer des Probe-Läufers eintippen und bestätigen
  const [eingabe, setEingabe] = useState('');
  const [nummerOk, setNummerOk] = useState(false);
  const [falsch, setFalsch] = useState(false);
  const pruefeNummer = () => {
    if (!eingabe) return;
    const passt = parseInt(eingabe, 10) === parseInt(tt.antippen.nummer, 10);
    setNummerOk(ok => ok || passt);
    setFalsch(!passt);
    setEingabe('');
  };
  const [scan, setScan] = useState<{ code: string; nummer: number; name?: string } | null>(null);
  const [unbekannt, setUnbekannt] = useState<string | null>(null);
  const [testGelesen, setTestGelesen] = useState(false);
  const [testCode, setTestCode] = useState(false);
  const [ton, setTon] = useState<'offen' | 'laeuft' | 'gespielt' | 'stumm'>('offen');

  const [anleitung, setAnleitung] = useState(false);
  const [vorbereitet, setVorbereitet] = useState(false);
  // Der Bluetooth-Scanner ist standardmäßig aus; nur wenn er für das Event eingeschaltet ist, hört die App auf ihn.
  const mitScanner = optionenVon(daten.lauf).scanner;

  useScanner(mitScanner, roh => {
    const code = leseScan(roh);
    if (code?.art === 'startnummer') {
      const wer = daten.teilnahmen.find(x => parseInt(x.startnummer, 10) === code.nummer);
      setScan({ code: roh.toUpperCase().replace(/[^A-Z0-9]/g, ''), nummer: code.nummer, name: wer ? anzeigeName(wer) : undefined });
      setUnbekannt(null);
      setTestGelesen(false);
    } else if (code?.art === 'test') {
      // der Testcode vom Bildschirm: Der Scanner funktioniert, niemand wird erfasst
      setTestGelesen(true);
      setUnbekannt(null);
      setTestCode(false);
    } else if (roh.trim().length >= 3) {
      // einzelne Tasten sind kein Scan
      setUnbekannt(roh.trim().slice(0, 24));
    }
  });

  const pruefungen: Pruefung[] = [
    {
      id: 'ton',
      name: tt.ton.name,
      text: ton === 'gespielt' ? tt.ton.erledigt : ton === 'stumm' ? tt.ton.stumm : ton === 'laeuft' ? tt.ton.laeuft : tt.ton.offen,
      erledigt: ton === 'gespielt',
      aktion: (
        <button type="button" className="test-aktion" disabled={ton === 'laeuft'} onClick={() => { setTon('laeuft'); void spieleProbe().then(geht => setTon(geht ? 'gespielt' : 'stumm')); }}>
          {ton === 'gespielt' ? tt.ton.nochmal : tt.ton.abspielen}
        </button>
      )
    },
    {
      id: 'antippen',
      name: tt.antippen.name,
      text: falsch ? tt.antippen.falsch(tt.antippen.nummer) : getippt || nummerOk ? tt.antippen.stand(getippt, nummerOk) : tt.antippen.offen,
      erledigt: getippt && nummerOk,
      aktion: (
        <span className="test-scanner test-eingabe">
          <button type="button" className={'test-laeufer' + (getippt ? ' im-ziel' : '')} aria-label={tt.antippen.knopf(tt.antippen.nummer, tt.antippen.laeufer)} onClick={() => setGetippt(true)}>
            <span className="nr">{tt.antippen.nummer}</span>
            <span className="wer">
              <span className="name">{tt.antippen.laeufer}</span>
              <span className="stand">{getippt ? tt.antippen.imZiel : tt.antippen.unterwegs}</span>
            </span>
          </button>
          <form className={'test-nummer' + (nummerOk ? ' im-ziel' : '')} onSubmit={e => { e.preventDefault(); pruefeNummer(); }}>
            <input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={4} autoComplete="off" aria-label={tt.antippen.feld} placeholder={tt.antippen.platzhalter}
              value={eingabe} onChange={e => { setEingabe(e.target.value.replace(/\D/g, '')); setFalsch(false); }} />
            <button type="submit" className="test-aktion" disabled={!eingabe}>{tt.antippen.bestaetigen}</button>
          </form>
        </span>
      )
    },
    ...(mitScanner ? [
    {
      id: 'scanner',
      name: tt.scanner.name,
      text: unbekannt !== null ? tt.scanner.unbekannt(unbekannt) : testGelesen ? tt.scanner.testErkannt : scan ? tt.scanner.erkannt(scan.code, scan.nummer, scan.name) : tt.scanner.offen,
      erledigt: (scan !== null || testGelesen) && unbekannt === null,
      aktion: (
        <span className="test-scanner">
          {scan && !testGelesen && <span className="test-anzeige erkannt">{tt.scanner.nummer(scan.nummer)}</span>}
          <button type="button" className="test-aktion" onClick={() => setTestCode(true)}>{tt.scanner.testKnopf}</button>
        </span>
      )
    }
    ] : []),
    {
      id: 'geraet',
      name: tt.geraet.name,
      text: vorbereitet ? tt.geraet.erledigt : tt.geraet.text,
      erledigt: vorbereitet,
      aktion: <button type="button" className="test-aktion" onClick={() => setAnleitung(true)}>{tt.geraet.knopf}</button>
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
                  <span className="test-name">{p.name}{!p.hinweis && <span className="nur-vorlesen"> ({p.erledigt ? tt.erledigt : tt.offen})</span>}</span>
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
      {testCode && (
        <Dialog titel={tt.scanner.testTitel} onSchliessen={() => setTestCode(false)} knoepfe={<Knopf art="neben" onClick={() => setTestCode(false)}>{tt.scanner.testZu}</Knopf>}>
          <p className="test-code-text">{tt.scanner.testText}</p>
          <div className="test-code"><QrCode inhalt={TESTCODE} groesse="100%" ruhezone={4} titel={tt.scanner.testBild} /></div>
        </Dialog>
      )}
      {anleitung && (
        <Dialog titel={tt.geraet.name} onSchliessen={() => setAnleitung(false)} knoepfe={<Knopf onClick={() => { setVorbereitet(true); setAnleitung(false); }}>{tt.geraet.verstanden}</Knopf>}>
          <ol className="test-anleitung">{tt.geraet.schritte.map(schritt => <li key={schritt}>{schritt}</li>)}</ol>
        </Dialog>
      )}
    </AssistentRahmen>
  );
}
