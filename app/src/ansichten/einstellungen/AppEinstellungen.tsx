/*
  App-Einstellungen (design/screens/Einstellungen, design/AENDERUNGEN.md): erreichbar über das Zahnrad in „Meine
  Events“, gelten für alle Events. Stand der Beta: kein Tarifbereich, kein Konto, keine Sprache. Links „Kostenlose
  Beta“ mit „Feedback senden“, „Daten auf diesem Gerät“ (Sicherung aller Events, Offline-Status) und das Proberennen;
  rechts die Standards für neue Events, Scanner und Darstellung, am Ende „Rechtliches“ mit der Kurzfassung und den
  Zeilen „Impressum“ und „Datenschutz“ (Teilpaket 2.11).
*/
import { useEffect, useState } from 'react';
import { dateiName, speichereDatei } from '../../app/datei';
import { useApp } from '../../app/kontext';
import { useOfflineStand } from '../../app/offline';
import { useProberennen } from '../../app/proberennen';
import { useScanner } from '../../app/scanner';
import { useSicherungLaden } from '../../app/sicherungLaden';
import { kannWachHalten } from '../../app/wachhalten';
import { wegZu } from '../../app/weg';
import { STANDARDS } from '../../daten';
import type { Standards } from '../../daten';
import { Dialog, Knopf, useMeldung, ZurueckOben } from '../../design/bausteine';
import { QrCode } from '../../design/QrCode';
import { leseScan, TESTCODE } from '../../rennlogik';
import { STAND } from '../../app/version';
import { t } from '../../texte/de';
import { Auszeichnung } from '../Rechtstext';
import './app-einstellungen.css';

const tx = t.appEinstellungen;
export const FEEDBACK_ADRESSE = 'team@thisdaylab.com'; // vorläufig, bis der Name feststeht (design/AENDERUNGEN.md)
export const feedbackLink = () => `mailto:${FEEDBACK_ADRESSE}?subject=${encodeURIComponent(tx.beta.betreff(tx.version, STAND))}`;

function Zeile({ name, text, an, onSchalte }: { name: string; text: string; an: boolean; onSchalte: () => void }) {
  return (
    <div className="ae-zeile">
      <span><b>{name}</b><span>{text}</span></span>
      <button type="button" role="switch" aria-checked={an} aria-label={name} className={'ae-schalter' + (an ? ' an' : '')} onClick={onSchalte}>{an ? tx.an : tx.aus}</button>
    </div>
  );
}

export function AppEinstellungen() {
  const { speicher, thema, setThema } = useApp();
  const melde = useMeldung();
  const offline = useOfflineStand();
  const probe = useProberennen();
  const sicherung = useSicherungLaden(() => undefined);
  const [standards, setStandards] = useState<Standards>(STANDARDS);
  const [scannerTest, setScannerTest] = useState(false);
  useEffect(() => { void speicher.einstellung<Partial<Standards>>('standards', {}).then(s => setStandards({ ...STANDARDS, ...s })); }, [speicher]);

  const setze = (aenderung: Partial<Standards>) => {
    const neu = { ...standards, ...aenderung };
    setStandards(neu);
    void speicher.einstellungSetzen('standards', neu);
  };
  async function sichere() {
    const { datei, nichtLesbar } = await speicher.sicherungAlle();
    if (!datei.events.length) { melde(tx.daten.keine, true); return; }
    await speichereDatei(dateiName(tx.daten.datei, tx.daten.dateiName), JSON.stringify(datei, null, 1));
    melde(tx.daten.gespeichert(datei.events.length) + (nichtLesbar ? tx.daten.nichtLesbar(nichtLesbar) : ''), nichtLesbar > 0);
  }
  const sonne = thema === 'sonne';
  // ein Schalter für Scansperre und Sicherheitsnachfrage (Entscheidung vom 02.12.2026)
  const hinweise = standards.nachfrage || standards.scansperre;
  const wach = kannWachHalten();

  return (
    <div className="ae">
      <header className="ae-kopf">
        <ZurueckOben href={wegZu.events} label={tx.zurueckLang}>‹ {tx.zurueck}</ZurueckOben>
        <h1><b>{tx.titel}</b> <span>{tx.untertitel}</span></h1>
        <span className="ae-version">{tx.version}</span>
      </header>

      <main className="ae-inhalt">
        <div className="ae-spalte">
          <section className="ae-beta">
            <div>
              <span className="ae-marke">{tx.beta.marke}</span>
              <h2>{tx.beta.titel}</h2>
              <p>{tx.beta.text}</p>
            </div>
            <a className="ae-hell" href={feedbackLink()}>{tx.beta.feedback}</a>
          </section>

          <section className="ae-karte">
            <h2 className="ae-titel">{tx.daten.titel}</h2>
            <div className="ae-zeile">
              <span><b>{tx.daten.sichern.name}</b><span>{tx.daten.sichern.text}</span></span>
              <button type="button" className="ae-knopf" aria-label={tx.daten.sichern.name} onClick={() => void sichere()}>{tx.daten.sichern.knopf}</button>
            </div>
            <div className="ae-zeile">
              <span><b>{tx.daten.laden.name}</b><span>{tx.daten.laden.text}</span></span>
              <button type="button" className="ae-knopf" aria-label={tx.daten.laden.name} onClick={sicherung.oeffnen}>{tx.daten.laden.knopf}</button>
            </div>
            <div className="ae-offline">
              <span className={'ae-stand ' + offline} role="status">{offline === 'bereit' && <span aria-hidden="true">✓ </span>}{tx.daten.offline[offline]}</span>
              <span>{tx.daten.offlineText[offline]}</span>
            </div>
          </section>

          <section className="ae-karte ae-probe">
            <span><b>{tx.probe.name}</b><span>{tx.probe.text}</span></span>
            <button type="button" className="ae-knopf" onClick={probe.oeffnen}>{tx.probe.knopf}</button>
          </section>

          <span className="ae-fuss">{tx.version} · {tx.stand(STAND)}</span>
        </div>

        <div className="ae-spalte">
          <section className="ae-karte">
            <h2 className="ae-titel">{tx.standards.titel}</h2>
            <Zeile name={tx.standards.countdown.name} text={tx.standards.countdown.text} an={standards.countdown} onSchalte={() => setze({ countdown: !standards.countdown })} />
            <Zeile name={tx.standards.toene.name} text={tx.standards.toene.text} an={standards.toene} onSchalte={() => setze({ toene: !standards.toene })} />
            <Zeile name={tx.standards.hinweise.name} text={tx.standards.hinweise.text} an={hinweise} onSchalte={() => setze({ nachfrage: !hinweise, scansperre: !hinweise })} />
          </section>

          <section className="ae-karte">
            <h2 className="ae-titel">{tx.geraet.titel}</h2>
            <div className="ae-zeile">
              <span><b>{tx.geraet.scanner.name}</b><span>{tx.geraet.scanner.text}</span></span>
              <button type="button" className="ae-knopf klein" aria-label={`${tx.geraet.scanner.name}: ${tx.geraet.scanner.knopf}`} onClick={() => setScannerTest(true)}>{tx.geraet.scanner.knopf}</button>
            </div>
            {/* nur, wenn das Gerät den Bildschirm nicht selbst wach halten kann: dann hilft der Hinweis (Teilpaket 2.17 Nr. 5) */}
            {!wach && (
              <div className="ae-zeile">
                <span><b>{tx.geraet.wach.name}</b><span>{tx.geraet.wach.aus}</span></span>
                <span className="ae-wert">{tx.geraet.wachAus}</span>
              </div>
            )}
          </section>

          <section className="ae-karte">
            <h2 className="ae-titel">{tx.darstellung.titel}</h2>
            <Zeile name={tx.darstellung.sonne.name} text={tx.darstellung.sonne.text} an={sonne} onSchalte={() => setThema(sonne ? 'dunkel' : 'sonne')} />
          </section>

          <p className="ae-hinweis">{tx.hinweis}</p>

          <section className="ae-karte">
            <h2 className="ae-titel">{t.rechtliches.abschnitt}</h2>
            <p className="ae-recht-kurz"><Auszeichnung text={t.rechtliches.kurzfassung} /></p>
            <a className="ae-zeile ae-recht" href={wegZu.impressum}><b>{t.rechtliches.impressum.name}</b><span aria-hidden="true">›</span></a>
            <a className="ae-zeile ae-recht" href={wegZu.datenschutz}><b>{t.rechtliches.datenschutz.name}</b><span aria-hidden="true">›</span></a>
          </section>
        </div>
      </main>

      {sicherung.teile}
      {probe.teile}
      {scannerTest && <ScannerPruefung onSchliessen={() => setScannerTest(false)} />}
    </div>
  );
}

/** Bluetooth-Scanner testen, ohne ein Event zu öffnen: zeigt den zuletzt gelesenen Code und den Test-QR-Code. */
function ScannerPruefung({ onSchliessen }: { onSchliessen: () => void }) {
  const z = t.eventEinstellungen.zieleingabe.test;
  const ts = t.assistent.testlauf.scanner;
  const [meldung, setMeldung] = useState<{ gut: boolean; text: string } | null>(null);
  useScanner(true, roh => {
    const code = leseScan(roh);
    if (code?.art === 'startnummer') setMeldung({ gut: true, text: ts.erkannt(roh.toUpperCase().replace(/[^A-Z0-9]/g, ''), code.nummer) });
    else if (code?.art === 'test') setMeldung({ gut: true, text: ts.testErkannt });
    else if (roh.trim().length >= 3) setMeldung({ gut: false, text: ts.unbekannt(roh.trim().slice(0, 24)) });
  });
  return (
    <Dialog titel={z.titel} onSchliessen={onSchliessen} knoepfe={<Knopf art="neben" onClick={onSchliessen}>{z.schliessen}</Knopf>}>
      <p>{z.text}</p>
      <p className={'ae-scan' + (meldung ? (meldung.gut ? ' gut' : ' schlecht') : '')} role="status">{meldung?.text ?? z.wartet}</p>
      <div className="ae-testcode"><QrCode inhalt={TESTCODE} groesse="100%" ruhezone={4} titel={ts.testBild} /></div>
    </Dialog>
  );
}
