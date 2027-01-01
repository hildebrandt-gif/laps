/*
  Event-Einstellungen (design/screens/EventEinstellungen, design/AENDERUNGEN.md Nr. 12): eine einzige scrollbare
  Seite je Event mit Abschnitts-Navigation links (schmal: oben als Leiste). Abschnitte der Beta: Event · Format &
  Regeln · Teilnehmer · Zieleingabe · Optionen · Drucken & Teilen · Daten · Zurücksetzen. Jede Eingabe wird sofort
  gespeichert. Später: Einladung, Logo & Farbe, Check-in, Vorlagen, QR-Karten, getrennte Namen.
  Die App-Einstellungen (Standards für neue Events) stehen getrennt hinter dem Zahnrad in „Meine Events“.
*/
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, FormEvent, KeyboardEvent, ReactNode } from 'react';
import { spendenTabelle } from '../../app/abrechnung';
import { dateiName, eventDateiName, speichereBlob, speichereDatei } from '../../app/datei';
import { exportZusatz } from '../../app/ergebnis';
import { speichereStoppuhrExcel } from '../../app/stoppuhrExport';
import { XLSX_TYP, xlsxDatei } from '../../app/xlsx';
import { useApp } from '../../app/kontext';
import { kachelStand } from '../../app/rennanzeige';
import { aufloesung, eigenePrognosen } from '../../app/schaetzlauf';
import { useScanner } from '../../app/scanner';
import { useSicherungLaden } from '../../app/sicherungLaden';
import { spieleTonGeprueft } from '../../app/ton';
import type { Ton } from '../../app/ton';
import { useEvent } from '../../app/useEvent';
import { useRennenSicht } from '../../app/useRennen';
import type { RennenSicht } from '../../app/useRennen';
import { geheZu, wegZu } from '../../app/weg';
import { anzeigeName, nameOderNummer, nummeriere, optionenVon, SpeicherProblem } from '../../daten';
import type { EventDaten, Teilnahme } from '../../daten';
import { Dialog, Knopf, KnopfLink, useMeldung } from '../../design/bausteine';
import { QrCode } from '../../design/QrCode';
import { aufloesungVon, ergebnisTabelle, fmtEuro, kannZehntel, leseScan, scanCodeFuer, spendenstand, startAbstandSek, startartVon, startAutomatisch, TESTCODE, welleDer } from '../../rennlogik';
import { startabstand } from '../../texte/de/assistentStrecke';
import type { FormatId } from '../../rennlogik';
import { t } from '../../texte/de';
import { DauerWahl, EinheitWahl, GleichstandZeile, useRegelnBearbeiten } from '../assistent/regelTeile';
import { NamenslisteFenster, SUCHE_AB } from '../assistent/Teilnehmer';
import { PrognoseFeld } from '../Prognose';
import { SpendenlinkFeld } from '../Spendenlink';
import { useSponsoren } from '../Sponsoren';
import { welleAn, wellenVon, WelleWahl } from '../Welle';
import { useWertungsangaben } from '../Wertungsangaben';
import { useZiehen } from '../assistent/ziehen';
import { FormatRegeln, RegelnKnopf } from '../FormatRegeln';
import { EventRahmen } from '../rennen/EventRahmen';
import '../assistent/strecke.css';
import './event-einstellungen.css';

const tx = t.eventEinstellungen;
// Formate der Beta. Ein Event in einem anderen Format (aus einer Sicherung) behält es und wird mit angezeigt.
const BETA_FORMATE: FormatId[] = ['pace-up', 'klassisch', 'pace-race', 'last-one-standing', 'schaetzlauf', 'spendenlauf', 'stoppuhr'];
const ABSCHNITTE = ['event', 'format', 'teilnehmer', 'zieleingabe', 'optionen', 'druck', 'daten', 'reset'] as const;
type AbschnittId = typeof ABSCHNITTE[number];
const TOENE: Ton[] = ['countdown', 'start', 'ziel', 'langsamer', 'hinweis', 'runde', 'glocke', 'ende'];

export function EventEinstellungen({ id }: { id: string }) {
  const { stand, neuLaden } = useEvent(id);
  if (stand.art === 'laedt') return null;
  if (stand.art === 'fehlt') {
    return (
      <main className="seite schmal">
        <h1 className="t-titel">{t.event.nichtGefunden.titel}</h1>
        <p className="t-text">{t.event.nichtGefunden.text}</p>
        <div><KnopfLink href={wegZu.events}>{t.app.zurueck}</KnopfLink></div>
      </main>
    );
  }
  if (stand.art === 'nicht-lesbar') {
    // Beschädigte Daten: nichts verändern, Rohdaten zum Sichern anbieten (docs/05, Entscheidung 11)
    const roh = JSON.stringify(stand.roh, null, 1);
    return (
      <main className="seite schmal">
        <h1 className="t-titel">{t.event.nichtLesbar.titel}</h1>
        <p className="t-text">{t.event.nichtLesbar.text}</p>
        <div className="zeile">
          <Knopf onClick={() => void speichereDatei(dateiName(t.app.datei.rohdaten, 'event'), roh)}>{t.event.nichtLesbar.knopf}</Knopf>
          <KnopfLink art="neben" href={wegZu.events}>{t.app.zurueck}</KnopfLink>
        </div>
      </main>
    );
  }
  return <Seite daten={stand.daten} neuLaden={neuLaden} />;
}

/* ---------- Bausteine ---------- */

function Abschnitt({ id, titel, neben, children }: { id: AbschnittId; titel: ReactNode; neben?: string; children: ReactNode }) {
  return (
    <section className="ee-abschnitt" id={'ee-' + id} aria-labelledby={'ee-titel-' + id}>
      <div className="ee-kopf"><h2 id={'ee-titel-' + id}>{titel}</h2>{neben && <span>{neben}</span>}</div>
      {children}
    </section>
  );
}

/** Feld, das beim Verlassen oder mit Enter speichert; Datum und Uhrzeit schon bei der Auswahl. */
function Feld({ titel, wert, art = 'text', einheit, hinweis, gesperrt, zahl, onSpeichern }: {
  titel: string; wert: string; art?: 'text' | 'date' | 'time'; einheit?: string; hinweis?: string; gesperrt?: boolean; zahl?: boolean; onSpeichern: (wert: string) => void;
}) {
  const [entwurf, setEntwurf] = useState<string | null>(null);
  const fertig = () => { if (entwurf !== null && entwurf !== wert) onSpeichern(entwurf); setEntwurf(null); };
  return (
    <label className="ee-feld">
      {titel}
      <span>
        <input
          type={art} value={entwurf ?? wert} disabled={gesperrt} inputMode={zahl ? 'decimal' : undefined} autoComplete="off" autoCorrect="off" enterKeyHint="done" className={einheit ? 'mit-einheit' : undefined}
          onChange={e => { const v = e.target.value; setEntwurf(v); if (art !== 'text' && v) onSpeichern(v); }}
          onFocus={e => { if (zahl) e.currentTarget.select(); }}
          onBlur={fertig}
          onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
        />
        {einheit && <span className="ee-einheit">{einheit}</span>}
      </span>
      {hinweis && <span className="ee-feld-hinweis">{hinweis}</span>}
    </label>
  );
}

function Schalterzeile({ name, text, an, gesperrt, onSchalte }: { name: string; text: string; an: boolean; gesperrt?: boolean; onSchalte: () => void }) {
  return (
    <div className="ee-option">
      <span><span>{name}</span><span>{text}</span></span>
      <button type="button" className="sr-schalter" role="switch" aria-checked={an} aria-label={name} disabled={gesperrt} onClick={onSchalte}><span /></button>
    </div>
  );
}

/** Stand einer Person in Worten – vor dem Start „bereit“, danach wie in Race Control. */
function statusText(s: RennenSicht, p: { id: string; name: string; startnummer: string; kind: boolean }): string {
  const st = tx.teilnehmer.status;
  if (s.z.dns[p.id]) return st.nichtAngetreten;
  if (s.st.phase === 'bereit') return st.bereit;
  const k = t.rennen.control.kachel;
  const stand = kachelStand(s, p);
  const aw = s.W.zeilen.find(z => z.teilnehmer.id === p.id)?.status === 'ausser-wertung' ? ' · ' + st.ausserWertung : '';
  if (stand.art === 'im-ziel') return st.imZiel + aw;
  if (stand.art === 'raus') return (stand.text === k.fertig ? st.fertig : stand.text === k.setztAus ? st.setztAus : st.aufgegeben) + aw;
  // Spendenlauf: Nach dem Ende ist niemand mehr „unterwegs“ – wer Runden hat, ist fertig
  if (s.st.phase === 'beendet' && (s.rennen.regeln.format === 'spendenlauf' || s.rennen.regeln.format === 'stoppuhr')) return st.fertig;
  return st.unterwegs + aw;
}

/* ---------- Die Seite ---------- */

function Seite({ daten, neuLaden }: { daten: EventDaten; neuLaden: () => Promise<void> }) {
  const { speicher, thema, setThema } = useApp();
  const melde = useMeldung();
  const s = useRennenSicht(daten, neuLaden);
  const { event, lauf } = daten;
  const id = event.id;
  const format = lauf.regeln.format;
  const gestartet = daten.protokoll.length > 0;
  const phase = s.st.phase;
  const r = useRegelnBearbeiten(daten, neuLaden);
  const [regelnOffen, setRegelnOffen] = useState(false);
  const [scannerTest, setScannerTest] = useState(false);
  const [frage, setFrage] = useState<'zurueck' | 'loeschen' | null>(null);
  const [zehntelFrage, setZehntelFrage] = useState(false);
  const sicherung = useSicherungLaden(() => void neuLaden());
  const inhalt = useRef<HTMLElement>(null);

  const speichere = async (tun: () => Promise<unknown>) => {
    try { await tun(); } catch { melde(tx.nichtGespeichert, true); }
    await neuLaden();
  };
  const zu = (abschnitt: AbschnittId) => document.getElementById('ee-' + abschnitt)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  // Zeitauflösung: umstellbar, auch nach dem Rennen. Gibt es schon erfasste Zeiten, fragt die App vorher nach.
  const zehntel = aufloesungVon(lauf.regeln) === 'zehntel';
  const hatZeiten = s.W.zeilen.some(z => z.abschnitte.some(a => a?.sek !== undefined));
  async function stelleUm() {
    setZehntelFrage(false);
    const neu = zehntel ? 'sekunden' : 'zehntel';
    try { await speicher.regelnAendern(id, { zeitaufloesung: neu }); melde(tx.optionen.zehntel.getan[neu]); } catch { melde(tx.nichtGespeichert, true); }
    await neuLaden();
  }

  async function sichere() {
    await speichereDatei(dateiName(t.app.datei.sicherung, event.name), JSON.stringify(await speicher.sicherung(id), null, 1));
    melde(t.event.sicherungGespeichert);
  }
  // Schätzlauf: Die Excel-Datei würde Zeiten und Plätze verraten – es gibt sie erst nach der Auflösung.
  const verdeckt = aufloesung(s).stand !== 'fertig';
  async function exportiere() {
    if (verdeckt) { melde(t.schaetzlauf.aufloesung.erstNachAufloesung.text, true); return; }
    if (format === 'spendenlauf') {
      // Spendenlauf: die Spendenliste mit Beträgen je Person und Sponsor (dieselbe Datei wie bei „Abrechnung drucken“)
      const a = t.spendenlauf.abrechnung.tabelle, tabelle = spendenTabelle(s);
      await speichereBlob(eventDateiName(event.name, event.datum, 'xlsx', a.blatt), new Blob([xlsxDatei(tabelle.zeilen, { blatt: a.blatt, kopfzeile: tabelle.kopfzeile })], { type: XLSX_TYP }));
      melde(tx.daten.export.gespeichert);
      return;
    }
    if (format === 'stoppuhr') {
      // Stoppuhr: zwei Blätter – die Übersicht je Person und alle Zeiten einzeln
      await speichereStoppuhrExcel(s);
      melde(t.stoppuhr.export.gespeichert);
      return;
    }
    const zeilen = ergebnisTabelle(s.rennen, t.formate[format].name, false, exportZusatz(s));
    const datei = xlsxDatei(zeilen, { blatt: tx.daten.export.blatt, kopfzeile: Math.max(0, zeilen.findIndex(z => z[0] === 'Platz')) });
    await speichereBlob(eventDateiName(event.name, event.datum, 'xlsx', tx.daten.export.blatt), new Blob([datei], { type: XLSX_TYP }));
    melde(tx.daten.export.gespeichert);
  }
  async function setzeZurueck() {
    setFrage(null);
    await speichere(() => speicher.eventZuruecksetzen(id));
    melde(tx.reset.zurueckgesetzt(event.name));
  }
  async function loesche() {
    setFrage(null);
    await speicher.eventLoeschen(id);
    melde(t.event.geloescht(event.name));
    geheZu(wegZu.events);
  }

  const rechts = (
    <>
      {phase === 'laeuft' && <span className="el-marke akzent"><span />{tx.stand.laeuft}</span>}
      {phase === 'pause' && <span className="el-marke">{tx.stand.pause}</span>}
      {phase === 'beendet' && <span className="el-marke">{tx.stand.beendet}</span>}
    </>
  );
  const formate = [...new Set([...BETA_FORMATE, format])];
  const e = r.eingaben;
  const felder = r.stoppuhr ? [e.laenge] : r.spendenlauf ? [e.runde, ...(r.stand.dauer === 'fest' ? [e.minuten] : []), e.ziel]
    : r.schaetzlauf ? [e.strecke, ...(r.stand.schaetzung === 'gemeinsam' ? [e.zielzeit] : [])] : r.paceUp ? [e.runde, e.anzahl] : r.los ? [e.runde, e.takt] : !r.klassisch ? [e.runde, e.limit, e.kuerzer] : r.stand.art === 'strecke' ? [e.strecke] : r.stand.art === 'runden' ? [e.runde, e.anzahl] : [e.runde, e.minuten];
  const sonne = thema === 'sonne';
  const scannerAn = r.schalter.find(x => x.name === 'scanner');
  const frageText = frage === 'zurueck' ? tx.reset.frageZurueck : tx.reset.frageLoeschen;

  return (
    <EventRahmen id={id} name={event.name} reiter="einstellungen" rechts={rechts} format={format} probe={event.probe ? { format, nachNeustart: neuLaden } : undefined}>
      <div className="ee">
        <nav className="ee-nav" aria-label={tx.abschnitte}>
          <span className="ee-nav-marke">{tx.marke}</span>
          <h1>{tx.titel}</h1>
          <div className="ee-nav-liste">
            {ABSCHNITTE.map(a => <button key={a} type="button" onClick={() => zu(a)}>{tx.nav[a]}</button>)}
          </div>
          <a className="ee-nav-app" href={wegZu.einstellungen}>{tx.appEinstellungen.vor}<span>{tx.appEinstellungen.link}</span></a>
        </nav>

        <main className="ee-inhalt" ref={inhalt}>
          <Abschnitt id="event" titel={tx.nav.event}>
            <div className="ee-event">
              <Feld titel={tx.event.name} wert={event.name} onSpeichern={v => { if (!v.trim()) { melde(tx.event.nameFehlt, true); return; } void speichere(() => speicher.eventAendern(id, { name: v.trim() })); }} />
              <Feld titel={tx.event.datum} wert={event.datum} art="date" onSpeichern={datum => void speichere(() => speicher.eventAendern(id, { datum }))} />
              <Feld titel={tx.event.ort} wert={event.ort} onSpeichern={v => void speichere(() => speicher.eventAendern(id, { ort: v.trim() }))} />
              <Feld titel={tx.event.start} wert={event.startzeit ?? ''} art="time" onSpeichern={startzeit => void speichere(() => speicher.eventAendern(id, { startzeit }))} />
            </div>
            {/* Spendenlauf: der freiwillige Spendenlink – lässt sich jederzeit eintragen und ändern */}
            {r.spendenlauf && <SpendenlinkFeld event={event} nachAenderung={neuLaden} />}
          </Abschnitt>

          <Abschnitt id="format" titel={tx.nav.format} neben={gestartet ? tx.format.gesperrt : tx.format.hinweis}>
            <div className="ee-formate" role="radiogroup" aria-label={tx.format.gruppe}>
              {formate.map(f => (
                <button key={f} type="button" role="radio" aria-checked={f === format} disabled={gestartet && f !== format} style={{ '--ee-farbe': `var(--format-${f})` } as CSSProperties}
                  onClick={() => { if (f !== format) void speichere(() => speicher.formatWechseln(id, f)); }}>
                  <span aria-hidden="true" /><b>{t.formate[f].name}</b>
                </button>
              ))}
            </div>
            <div className="ee-claim"><span>{t.formate[format].regel}</span><RegelnKnopf format={format} onClick={() => setRegelnOffen(true)} /></div>
            {r.klassisch && (
              <div className="ee-regelzeile">
                <span className="ee-regel-titel">{t.assistent.strecke.wertung.frage}</span>
                <div className="ee-wahl" role="radiogroup" aria-label={t.assistent.strecke.wertung.frage}>
                  {(['strecke', 'runden', 'zeit'] as const).map(a => (
                    <button key={a} type="button" role="radio" aria-checked={a === r.stand.art} disabled={gestartet && a !== r.stand.art} onClick={() => { if (a !== r.aktuell.current.art) r.setze({ art: a }); }}>{t.assistent.strecke.wertung.art[a]}</button>
                  ))}
                </div>
                <span className="ee-klein">{t.assistent.strecke.wertung.erklaerung[r.stand.art]}</span>
              </div>
            )}
            {/* Spendenlauf: feste Zeit oder „Bis ich beende“ – ab dem Start gesperrt wie die übrigen Regeln */}
            {r.spendenlauf && !gestartet && <DauerWahl wert={r.stand.dauer} onWahl={dauer => { if (dauer !== r.aktuell.current.dauer) r.setze({ dauer }); }} />}
            {/* Stoppuhr: „Was wird gezählt?“ – ab dem Start gesperrt wie die übrigen Regeln */}
            {r.stoppuhr && <EinheitWahl wert={r.stand.einheit} gesperrt={gestartet} onWahl={einheit => { if (einheit !== r.aktuell.current.einheit) r.setze({ einheit }); }} />}
            {/* Schätzlauf: „Was wird geschätzt?“ – wie alles hier ab dem Start gesperrt (Korrekturen im Korrekturmodus) */}
            {r.schaetzlauf && (
              <div className="ee-regelzeile">
                <span className="ee-regel-titel">{t.assistent.strecke.wertung.schaetzung.frage}</span>
                <div className="ee-wahl" role="radiogroup" aria-label={t.assistent.strecke.wertung.schaetzung.frage}>
                  {(['eigene', 'gemeinsam'] as const).map(a => (
                    <button key={a} type="button" role="radio" aria-checked={a === r.stand.schaetzung} disabled={gestartet && a !== r.stand.schaetzung} onClick={() => { if (a !== r.aktuell.current.schaetzung) r.setze({ schaetzung: a }); }}>{t.assistent.strecke.wertung.schaetzung.art[a]}</button>
                  ))}
                </div>
                <span className="ee-klein">{r.stand.schaetzung === 'eigene' ? t.assistent.strecke.wertung.schaetzung.erklaerung.eigene : t.assistent.strecke.wertung.schaetzung.erklaerung.gemeinsam(e.zielzeit.text)}</span>
              </div>
            )}
            <div className="ee-felder">
              {felder.map(f => <Feld key={f.titel} titel={f.titel} wert={f.text} einheit={f.einheit} hinweis={f.hinweis} gesperrt={gestartet} zahl onSpeichern={f.onEingabe} />)}
            </div>
            {/* „Wie wird gestartet?“ – änderbar, solange das Rennen nicht gestartet ist */}
            {r.startWahl(gestartet)}
            {r.paceUp && <span className="ee-klein">{t.assistent.strecke.wertung.paceUpHinweis}</span>}
            {r.verlauf && <div className="ee-verlauf">{r.verlauf}</div>}
            {r.paceRace && <span className="ee-klein">{t.assistent.strecke.wertung.paceRaceHinweis}</span>}
            {r.los && <span className="ee-klein">{t.assistent.strecke.wertung.losHinweis}</span>}
            <div className="ee-summe" aria-label={tx.format.soLaeuft}>
              <span><span>{r.regel.name}</span><b>{r.regel.kennzahl}</b></span>
              <span>{r.regel.text}{r.regel.zusatz && <> <span className="ee-zusatz">{r.regel.zusatz}</span></>}</span>
            </div>
          </Abschnitt>

          <TeilnehmerAbschnitt daten={daten} s={s} gestartet={gestartet} speichere={speichere} />

          <Abschnitt id="zieleingabe" titel={tx.nav.zieleingabe} neben={tx.zieleingabe.hinweis}>
            <div className="ee-eingaben" role="group" aria-label={tx.zieleingabe.gruppe}>
              <div className="ee-eingabe an"><b>✓ {tx.zieleingabe.antippen.name}</b><span>{tx.zieleingabe.antippen.text}</span></div>
              {/* „Startnummer eintippen“ und „Kamera-Scan“ lassen sich abschalten – auch im laufenden Rennen */}
              {(['nummer', 'kamera'] as const).map(art => {
                const an = s.optionen[art], z = tx.zieleingabe[art];
                return (
                  <button key={art} type="button" className={'ee-eingabe' + (an ? ' an' : '')} aria-pressed={an} aria-label={z.name} onClick={() => void speichere(() => speicher.optionenAendern(id, { [art]: !an }))}>
                    <b>{an ? '✓ ' : ''}{z.name}</b><span>{an ? z.an : z.aus}</span>
                  </button>
                );
              })}
              {scannerAn && (
                <button type="button" className={'ee-eingabe' + (scannerAn.an ? ' an' : '')} aria-pressed={scannerAn.an} aria-label={tx.zieleingabe.scanner.name} onClick={scannerAn.schalte}>
                  <b>{scannerAn.an ? '✓ ' : ''}{tx.zieleingabe.scanner.name}</b><span>{scannerAn.an ? tx.zieleingabe.scanner.an : tx.zieleingabe.scanner.aus}</span>
                </button>
              )}
            </div>
            <div className="ee-zwischen"><span className="ee-klein">{tx.zieleingabe.text}</span><button type="button" className="ee-knopf" onClick={() => setScannerTest(true)}>{tx.zieleingabe.testen}</button></div>
          </Abschnitt>

          <Abschnitt id="optionen" titel={tx.nav.optionen} neben={tx.optionen.hinweis}>
            <div className="ee-optionen">
              {r.schalter.filter(x => x.name !== 'scanner').map(x => (
                <Schalterzeile key={x.name} name={t.assistent.strecke.optionen.schalter[x.name].name} text={t.assistent.strecke.optionen.schalter[x.name].text} an={x.an} onSchalte={x.schalte} />
              ))}
              <Schalterzeile name={tx.optionen.sonne.name} text={tx.optionen.sonne.text} an={sonne} onSchalte={() => setThema(sonne ? 'dunkel' : 'sonne')} />
              {/* Die Ziel-Leiste gibt es nur, wo im Leaderboard erfasst wird (nicht im Pace Up). */}
              {format !== 'pace-up' && <Schalterzeile name={format === 'stoppuhr' ? t.stoppuhr.optionen.zielLeiste.name : tx.optionen.zielLeiste.name} text={format === 'stoppuhr' ? t.stoppuhr.optionen.zielLeiste.text : tx.optionen.zielLeiste.text} an={optionenVon(lauf).zielLeiste} onSchalte={() => void speichere(() => speicher.optionenAendern(id, { zielLeiste: !optionenVon(lauf).zielLeiste }))} />}
              {/* Zeitauflösung: nur, wo es Zehntel gibt (Classic Race über eine Strecke oder Runden, Stoppuhr) */}
              {kannZehntel(lauf.regeln) && <Schalterzeile name={tx.optionen.zehntel.name} text={format === 'stoppuhr' ? tx.optionen.zehntel.textStoppuhr : tx.optionen.zehntel.text} an={zehntel} onSchalte={() => (hatZeiten ? setZehntelFrage(true) : void stelleUm())} />}
              {r.fest.map(([name, wert]) => <div key={name} className="sr-info"><span>{name}</span><span>{wert}</span></div>)}
              {/* Spendenlauf und Stoppuhr: Es gibt keine Plätze, also auch keine Regel für Gleichstände */}
              {!r.ohnePlaetze && <GleichstandZeile gleichstand={r.gleichstand} onGleichstand={r.setzeGleichstand} />}
            </div>
            <ToeneTesten />
          </Abschnitt>

          <Abschnitt id="druck" titel={tx.nav.druck} neben={tx.druck.hinweis}>
            <div className="ee-druck" style={{ '--ee-farbe': `var(--format-${format})` } as CSSProperties}>
              <a href={wegZu.eventStartnummern(id)}>
                <span className="ee-bild"><MiniStartnummer event={event.name} erste={[...daten.teilnahmen].sort((a, b) => a.reihenfolge - b.reihenfolge)[0]} /></span>
                <span className="ee-druck-text"><b>{tx.druck.startnummern.titel}</b><span>{tx.druck.startnummern.text}</span></span>
              </a>
              {/* Stoppuhr: ohne Wertung gibt es keine Urkunden */}
              {!r.stoppuhr && <a href={wegZu.eventUrkunden(id)}>
                <span className="ee-bild"><span className="ee-mini-ur" aria-hidden="true"><span>{tx.druck.urkunden.marke}</span><b>{tx.druck.urkunden.beispiel}</b><span>{tx.druck.urkunden.platz(event.name)}</span><i>★</i></span></span>
                <span className="ee-druck-text"><b>{r.spendenlauf ? t.spendenlauf.urkunde.titel : tx.druck.urkunden.titel}</b><span>{r.spendenlauf ? t.spendenlauf.druck.urkunden : tx.druck.urkunden.text}</span></span>
              </a>}
            </div>
            {/* Spendenlauf: Abrechnung (nach dem Lauf) und der Aushang mit dem Spenden-QR-Code (mit Spendenlink, schon vor dem Lauf) */}
            {r.spendenlauf && (
              <div className="ee-zwei">
                <a className="ee-knopf" href={wegZu.eventAbrechnung(id)}>{t.spendenlauf.abschluss.abrechnung}</a>
                {event.spendenlink && <a className="ee-knopf" href={wegZu.eventAushang(id)}>{t.spendenlauf.qr.aushang.knopf}</a>}
              </div>
            )}
          </Abschnitt>

          <Abschnitt id="daten" titel={tx.nav.daten} neben={tx.daten.hinweis}>
            <button type="button" className="ee-export" onClick={() => void exportiere()}><b>{format === 'stoppuhr' ? t.stoppuhr.export.titel : tx.daten.export.titel}</b><span>{r.spendenlauf ? t.spendenlauf.druck.excel : tx.daten.export.text}</span></button>
            <div className="ee-zwei">
              <button type="button" className="ee-knopf" onClick={() => void sichere()}>{tx.daten.sichern}</button>
              <button type="button" className="ee-knopf" onClick={sicherung.oeffnen}>{tx.daten.laden}</button>
            </div>
            <span className="ee-klein">{tx.daten.text}</span>
          </Abschnitt>

          <Abschnitt id="reset" titel={tx.nav.reset} neben={tx.reset.hinweis}>
            <div className="ee-zwei">
              <button type="button" className="ee-gefahr" onClick={() => (gestartet ? setFrage('zurueck') : melde(tx.reset.nichtLeer))}><b>{tx.reset.zuruecksetzen.titel}</b><span>{tx.reset.zuruecksetzen.text}</span></button>
              <button type="button" className="ee-gefahr" onClick={() => setFrage('loeschen')}><b>{tx.reset.loeschen.titel}</b><span>{tx.reset.loeschen.text}</span></button>
            </div>
          </Abschnitt>
        </main>
      </div>

      {sicherung.teile}
      {regelnOffen && <FormatRegeln format={format} onSchliessen={() => setRegelnOffen(false)} />}
      {scannerTest && <ScannerTest daten={daten} onSchliessen={() => setScannerTest(false)} />}
      {zehntelFrage && (
        <Dialog titel={tx.optionen.zehntel.frage.titel} onSchliessen={() => setZehntelFrage(false)} knoepfe={
          <>
            <Knopf art="neben" onClick={() => setZehntelFrage(false)}>{t.app.abbrechen}</Knopf>
            <Knopf onClick={() => void stelleUm()}>{tx.optionen.zehntel.frage.ja}</Knopf>
          </>
        }>
          <p>{format === 'stoppuhr' ? tx.optionen.zehntel.frage.textStoppuhr : tx.optionen.zehntel.frage.text}</p>
        </Dialog>
      )}
      {frage && (
        <Dialog titel={frageText.titel} onSchliessen={() => setFrage(null)} knoepfe={
          <>
            <Knopf art="neben" onClick={() => setFrage(null)}>{t.app.abbrechen}</Knopf>
            <Knopf art="neben" onClick={() => void sichere()}>{tx.reset.sichern}</Knopf>
            <Knopf art="gefahr" onClick={() => void (frage === 'zurueck' ? setzeZurueck() : loesche())}>{frageText.ja}</Knopf>
          </>
        }>
          <p>{frageText.text(event.name)}</p>
          {frage === 'zurueck' && <p>{tx.reset.frageZurueck.bleibt}</p>}
          {(phase === 'laeuft' || phase === 'pause') && <p><b>{frageText.laeuft}</b></p>}
          <p>{frageText.endgueltig}</p>
        </Dialog>
      )}
    </EventRahmen>
  );
}

/* ---------- Teilnehmer ---------- */

function TeilnehmerAbschnitt({ daten, s, gestartet, speichere }: { daten: EventDaten; s: RennenSicht; gestartet: boolean; speichere: (tun: () => Promise<unknown>) => Promise<void> }) {
  const { speicher } = useApp();
  const melde = useMeldung();
  const tt = tx.teilnehmer;
  const { event, teilnahmen } = daten;
  // Stoppuhr: ohne Wertung gibt es keine Wertungsgruppen, kein Geschlecht und keine Kids-Wertung
  const stoppuhr = daten.lauf.regeln.format === 'stoppuhr';
  const gruppen = !!event.wertungsgruppen && !stoppuhr;
  const gruppenGesperrt = daten.lauf.regeln.format === 'pace-up' && gestartet;
  // Schätzlauf mit eigener Prognose: je Person ein Feld, ab dem Start gesperrt (dann gilt, was im Korrekturmodus korrigiert wurde)
  const prognosen = eigenePrognosen(daten.lauf.regeln);
  // Wellenstart: je Person die Welle. Nach dem Start lässt sich nur noch umsetzen, wer nicht erfasst ist – in eine Welle, die noch wartet.
  const startart = startartVon(daten.lauf.regeln);
  const mitWellen = startart === 'wellen';
  const tw = t.startarten.teilnehmer;
  const wellen = wellenVon(gestartet ? s.rennen.teilnehmer.map(x => ({ welle: welleDer(s.rennen, x.id) })) : teilnahmen);
  const gestarteteWellen = (s.st.wellen ?? []).filter(w => w.start !== null).map(w => w.nr);
  const setzeWelle = (p: Teilnahme, nr: number) => speichere(async () => {
    if (!gestartet) { await speicher.welleSetzen(p.id, nr); return; }
    const a = await speicher.eingabe(event.id, { art: 'welle', teilnehmer: p.id, welle: nr, zeit: Date.now() });
    if (!a.ok) melde(tx.nichtGespeichert, true);
  });
  const [suche, setSuche] = useState('');
  const [name, setName] = useState('');
  const [fenster, setFenster] = useState(false);
  const [nummerFrage, setNummerFrage] = useState<{ p: Teilnahme; neu: string } | null>(null);
  /** Rückfrage, bevor sich vorhandene Startnummern ändern: beim Einschalten des Schalters und vor dem Verschieben */
  const [aendernFrage, setAendernFrage] = useState<{ tun: () => void; verschieben?: boolean } | null>(null);
  // Gewarnt wird nur, wenn schon Startnummern gedruckt oder geteilt wurden – beim Verschieben einmal je Besuch der Liste.
  const gedruckt = !!event.startnummernGedruckt;
  const verschiebenBestaetigt = useRef(false);
  /** „Alle Teilnehmer entfernen“: erst die Rückfrage mit der Zahl, dann eine zweite Bestätigung */
  const [alleWeg, setAlleWeg] = useState<null | 'frage' | 'sicher'>(null);
  /** Reihenfolge direkt nach dem Loslassen, bis der Speicher sie bestätigt hat */
  const [vorlaeufig, setVorlaeufig] = useState<string[] | null>(null);
  const [ansage, setAnsage] = useState('');
  const feld = useRef<HTMLInputElement>(null);
  const tabelle = useRef<HTMLDivElement>(null);
  const fokusNach = useRef<string | null>(null);
  const hilfeId = useId();
  const anpassen = event.nummernAnpassen !== false;

  const sortiert = [...teilnahmen].sort((a, b) => a.reihenfolge - b.reihenfolge);
  const liste = vorlaeufig ? vorlaeufig.flatMap(id => sortiert.filter(x => x.id === id)) : sortiert;
  const mitSuche = liste.length >= SUCHE_AB;
  const q = mitSuche ? suche.trim().toLowerCase() : '';
  const sichtbar = q ? liste.filter(p => anzeigeName(p).toLowerCase().includes(q) || p.startnummer.padStart(3, '0').includes(q)) : liste;
  const naechste = Math.max(0, ...teilnahmen.map(x => parseInt(x.startnummer, 10)).filter(n => !Number.isNaN(n))) + 1;
  const sicht = new Map(s.rennen.teilnehmer.map(p => [p.id, p]));

  const aendereNummer = async (p: Teilnahme, neu: string) => {
    try { await speicher.teilnehmerAendern(p.id, { startnummer: neu }); }
    catch (e) { melde(e instanceof SpeicherProblem && e.grund === 'nummer-vergeben' ? tt.nummer.vergeben : tt.nummer.ungueltig, true); }
    await speichere(async () => undefined);
  };
  const nummerEingabe = (p: Teilnahme, text: string) => {
    const neu = text.trim().replace(/^0+(?=\d)/, '');
    if (!neu || neu === p.startnummer) return;
    if (gestartet) setNummerFrage({ p, neu }); else void aendereNummer(p, neu);
  };
  const nameEingabe = (p: Teilnahme, text: string) => {
    const neu = text.trim();
    if (!neu && !anzeigeName(p)) return; // Name entfernt: Das Feld bleibt leer
    if (!neu) { melde(tt.nameLeer, true); return; }
    if (neu !== anzeigeName(p)) void speichere(() => speicher.teilnehmerAendern(p.id, { name: neu }));
  };
  /* Verschieben am Griff (nur vor dem Start, wie im Assistenten). Ändern sich dadurch vorhandene Nummern, fragt die App vorher nach. */
  const verschiebe = (id: string, nach: number, danach?: () => void) => {
    const ids = liste.filter(x => x.id !== id);
    ids.splice(nach, 0, liste.find(x => x.id === id)!);
    const tun = () => {
      setVorlaeufig(ids.map(x => x.id));
      void speichere(() => speicher.teilnehmerVerschieben(id, nach)).then(() => { setVorlaeufig(null); danach?.(); });
    };
    const aendertNummern = anpassen && nummeriere(ids).some((x, i) => x.startnummer !== ids[i]!.startnummer);
    if (aendertNummern && gedruckt && !verschiebenBestaetigt.current) setAendernFrage({ tun: () => { verschiebenBestaetigt.current = true; tun(); }, verschieben: true });
    else tun();
  };
  const verschiebbar = !gestartet && !q;
  const { zug, zieht, griff, versatz } = useZiehen({
    zeile: '.ee-zeile', gesperrt: !!vorlaeufig,
    // breite Ansicht: Der Inhalt rollt in seinem eigenen Bereich, sonst die ganze Seite
    rolle: zeile => { const el = zeile.closest<HTMLElement>('.ee-inhalt'); return el && getComputedStyle(el).overflowY === 'auto' ? el : null; },
    onAblegen: (id, _von, nach) => verschiebe(id, nach)
  });
  const griffTaste = (e: KeyboardEvent, id: string, stelle: number, wer: string) => {
    const richtung = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!richtung) return;
    e.preventDefault();
    const ziel = stelle + richtung;
    if (ziel < 0 || ziel >= liste.length) return;
    verschiebe(id, ziel, () => { fokusNach.current = id; setAnsage(tt.verschoben(wer, ziel + 1, liste.length)); });
  };
  useEffect(() => {
    if (!fokusNach.current) return;
    tabelle.current?.querySelector<HTMLElement>(`[data-griff="${fokusNach.current}"]`)?.focus();
    fokusNach.current = null;
  }, [ansage]);
  const schalteAnpassen = () => {
    const tun = () => void speichere(() => speicher.eventAendern(event.id, { nummernAnpassen: !anpassen }));
    if (!anpassen && liste.length && gedruckt) setAendernFrage({ tun }); else tun();
  };

  const spendenlauf = daten.lauf.regeln.format === 'spendenlauf';
  const wa = useWertungsangaben({ event, teilnahmen, nachAenderung: () => speichere(async () => undefined), hinweis: spendenlauf ? t.spendenlauf.sponsorenListe.gruppenText : undefined });
  // Spendenlauf: je Person die Sponsoren – vor, während und nach dem Lauf; nach dem Start mit Runden und Betrag der Person.
  // Statt „Kind“ und Geschlecht gibt es nur die Gruppen (design/AENDERUNGEN.md, „Spendenlauf: Regeln und Screens“).
  const spenden = useMemo(() => new Map(spendenlauf ? spendenstand(s.W.zeilen).personen.map(x => [x.teilnehmer.id, x]) : []), [spendenlauf, s.W.zeilen]);
  const sp = useSponsoren({ event, teilnahmen, nachAenderung: () => speichere(async () => undefined), runden: pid => (gestartet ? spenden.get(pid)?.runden : undefined), beendet: s.st.phase === 'beendet' });

  const hinzufuegen = (e: FormEvent) => {
    e.preventDefault();
    const neu = name.trim();
    if (!neu) return;
    setName(''); setSuche('');
    feld.current?.focus();
    void speichere(() => speicher.teilnehmerHinzufuegen(event.id, { vorname: neu, kind: false }));
  };

  return (
    <Abschnitt id="teilnehmer" titel={<>{tt.titel} <span>{liste.length}</span></>} neben={tt.hinweis}>
      <div className="ee-karten">
        {!stoppuhr && <div className="ee-schalterkarte">
          <span><b>{tt.gruppen.titel}</b><span>{spendenlauf ? t.spendenlauf.sponsorenListe.gruppenUnter : gruppenGesperrt ? tt.gruppen.gesperrt : gruppen ? tt.gruppen.an : tt.gruppen.aus}</span></span>
          <button type="button" className="sr-schalter" role="switch" aria-checked={gruppen} aria-label={tt.gruppen.titel} disabled={gruppenGesperrt}
            onClick={() => void speichere(() => speicher.eventAendern(event.id, { wertungsgruppen: !gruppen }))}><span /></button>
        </div>}
        {!gestartet && (
          <div className="ee-schalterkarte">
            <span><b>{tt.nummern.titel}</b><span>{anpassen ? tt.nummern.an : tt.nummern.aus}</span></span>
            <button type="button" className="sr-schalter" role="switch" aria-checked={anpassen} aria-label={tt.nummern.titel} onClick={schalteAnpassen}><span /></button>
          </div>
        )}
        {mitWellen && (
          <div className="ee-schalterkarte ee-wellenkarte">
            <span><b>{tw.karte.titel}</b><span>{tw.karte.stand(wellen.length, startAutomatisch(daten.lauf.regeln), startabstand(startAbstandSek(daten.lauf.regeln)))}</span>
              <span>{wellen.length > 0 && tw.karte.aufteilung(wellen) + ' '}{gestartet ? tw.karte.gesperrt : tw.karte.text}</span></span>
          </div>
        )}
        {startart === 'einzeln' && daten.lauf.regeln.format !== 'stoppuhr' && (
          <div className="ee-schalterkarte ee-wellenkarte">
            <span><b>{tw.einzeln.titel}</b><span>{tw.einzeln.stand(startAutomatisch(daten.lauf.regeln), startAbstandSek(daten.lauf.regeln))}</span><span>{tw.einzeln.text}</span></span>
          </div>
        )}
        {gruppen && <div className="ee-gruppenkarte">{wa.kasten}</div>}
        {mitSuche && (
          <label className="ee-suche">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
            <input aria-label={tt.suchen} placeholder={tt.suchen} value={suche} onChange={e => setSuche(e.target.value)} autoComplete="off" />
          </label>
        )}
      </div>

      <div className={'ee-tabelle' + (gruppen || spendenlauf ? ' mit-kind' : '') + (gestartet ? '' : ' mit-griff') + (zieht ? ' zieht' : '')}>
        <div className="ee-spalten" aria-hidden="true">{!gestartet && <span />}<span>{tt.spalten.nr}</span><span>{tt.spalten.name}</span><span>{tt.spalten.status}</span><span /></div>
        <div role="list" aria-label={tt.liste} ref={tabelle}>
          {sichtbar.map((p, stelle) => {
            const wer = nameOderNummer(p); // ohne Namen: „Startnummer 07“
            const person = sicht.get(p.id);
            return (
              <div key={p.id} role="listitem" className={'ee-zeile' + (zug?.id === p.id ? ' gezogen' : '')} style={versatz(stelle)}>
                {!gestartet && (
                  <button type="button" className="ee-griff" data-griff={p.id} aria-label={tt.griff(wer)} aria-describedby={hilfeId} disabled={!verschiebbar}
                    {...griff(p.id, stelle, sichtbar.length)} onKeyDown={e => griffTaste(e, p.id, stelle, wer)}><span aria-hidden="true">⋮⋮</span></button>
                )}
                <Zelle klasse="ee-nr" wert={p.startnummer.padStart(3, '0')} label={tt.nummerVon(wer)} zahl onFertig={v => nummerEingabe(p, v)} />
                <Zelle klasse="ee-name" wert={anzeigeName(p)} leer={wer} label={tt.nameVon(wer)} onFertig={v => nameEingabe(p, v)} />
                <span className="ee-status">{person ? statusText(s, person) : ''}</span>
                <button type="button" className="ee-weg" aria-label={tt.entfernen(wer)} disabled={gestartet}
                  onClick={() => void speichere(async () => { await speicher.teilnehmerEntfernen(p.id); melde(tt.entfernt(wer)); })}>✕</button>
                {prognosen && (
                  <label className="ee-prognose">
                    <span>{t.schaetzlauf.feld.spalte}</span>
                    <PrognoseFeld wert={gestartet ? s.W.zeilen.find(zeile => zeile.teilnehmer.id === p.id)?.prognose : p.prognoseSek} wer={wer} gesperrt={gestartet}
                      onSpeichern={sek => speichere(() => speicher.prognoseSetzen(p.id, sek))} />
                  </label>
                )}
                {mitWellen && (
                  <label className="ee-prognose ee-welle">
                    <span>{tw.spalte}</span>
                    <WelleWahl wert={gestartet ? welleDer(s.rennen, p.id) : welleAn(p)} hoechste={wellen.at(-1)?.nr ?? 1} wer={wer} nichtWaehlbar={gestartet ? gestarteteWellen : undefined}
                      gesperrt={gestartet && (s.st.phase !== 'laeuft' || (s.z.durchfahrten[p.id]?.length ?? 0) > 0 || s.z.raus[p.id] !== undefined || !!s.z.dns[p.id] || s.st.offen.some(e => e.teilnehmer === p.id))} onWahl={nr => void setzeWelle(p, nr)} />
                  </label>
                )}
                {/* Spendenlauf: zweite Zeile mit der Gruppe (wenn eingeschaltet), den Sponsoren und – nach dem Start – Runden und Betrag */}
                {spendenlauf ? (
                  <span className={'ee-angaben ee-sponsoren' + (gruppen ? '' : ' ohne-gruppe')}>
                    {gruppen && wa.gruppe(p, wer)}
                    {sp.knopf(p, wer)}
                    {gestartet && spenden.get(p.id) && <span className="ee-spende">{t.spendenlauf.sponsorenListe.stand(spenden.get(p.id)!.runden, fmtEuro(spenden.get(p.id)!.cent))}</span>}
                  </span>
                ) : gruppen && (
                  /* mit „Wertungsgruppen“: zweite Zeile mit Geschlecht, Wertungsgruppe und „Kind“ */
                  <span className="ee-angaben">
                    {wa.geschlecht(p, wer)}
                    {wa.gruppe(p, wer)}
                    <button type="button" className="ee-kind" aria-pressed={p.kind} aria-label={tt.kindFuer(wer)} onClick={() => void speichere(() => speicher.teilnehmerAendern(p.id, { kind: !p.kind }))}>{tt.kind}</button>
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {liste.length === 0 && <p className="ee-leer">{tt.leer}</p>}
        {q && sichtbar.length === 0 && <p className="ee-leer">{tt.nichtsGefunden}</p>}
        {gestartet ? (
          <p className="ee-nachstart">{tt.nachStart.vor}<a href={wegZu.event(event.id)}>{tt.nachStart.link}</a>{tt.nachStart.nach}</p>
        ) : (
          <form className="ee-zeile ee-neu" onSubmit={hinzufuegen}>
            <span />
            <span className="ee-nr-neu">{String(naechste).padStart(3, '0')}</span>
            <input ref={feld} value={name} onChange={e => setName(e.target.value)} aria-label={tt.neu} placeholder={tt.neuPlatzhalter}
              autoComplete="off" autoCorrect="off" autoCapitalize="words" spellCheck={false} enterKeyHint="next" maxLength={80} />
          </form>
        )}
      </div>

      <div className="ee-knoepfe">
        {!gestartet && <button type="button" className="ee-knopf" aria-haspopup="dialog" onClick={() => setFenster(true)}>{tt.mehrere}</button>}
        <a className="ee-knopf" href={wegZu.eventStartnummern(event.id)}>{tt.drucken}</a>
      </div>

      {/* unauffällig am Ende der Liste, in Warnfarbe, kein Hauptknopf – und nur, solange das Rennen nicht gestartet ist */}
      {!gestartet && liste.length > 0 && <button type="button" className="ee-alle-weg" onClick={() => setAlleWeg('frage')}>{tt.alleEntfernen.knopf}</button>}
      {alleWeg === 'frage' && (
        <Dialog titel={tt.alleEntfernen.frage.titel(liste.length)} onSchliessen={() => setAlleWeg(null)} knoepfe={
          <>
            <Knopf art="neben" onClick={() => setAlleWeg(null)}>{t.app.abbrechen}</Knopf>
            <Knopf art="gefahr" onClick={() => setAlleWeg('sicher')}>{tt.alleEntfernen.frage.ja}</Knopf>
          </>
        }>{tt.alleEntfernen.frage.text}</Dialog>
      )}
      {alleWeg === 'sicher' && (
        <Dialog titel={tt.alleEntfernen.sicher.titel} onSchliessen={() => setAlleWeg(null)} knoepfe={
          <>
            <Knopf art="neben" onClick={() => setAlleWeg(null)}>{t.app.abbrechen}</Knopf>
            <Knopf art="gefahr" onClick={() => { setAlleWeg(null); setSuche(''); void speichere(async () => { melde(tt.alleEntfernen.getan(await speicher.teilnehmerAlleEntfernen(event.id))); }); }}>{tt.alleEntfernen.sicher.ja}</Knopf>
          </>
        }>{tt.alleEntfernen.sicher.text}</Dialog>
      )}
      {wa.fenster}
      {sp.fenster}
      {fenster && <NamenslisteFenster onSchliessen={() => setFenster(false)} onHinzufuegen={namen => { setFenster(false); void speichere(() => speicher.teilnehmerMehrere(event.id, namen.map(n => ({ name: n })))).then(() => melde(tt.hinzugefuegt(namen.length))); }} />}
      <span id={hilfeId} hidden>{tt.griffHilfe}</span>
      <span className="nur-vorlesen" role="status">{ansage}</span>
      {aendernFrage && (
        <Dialog titel={tt.nummern.frage.titel} onSchliessen={() => setAendernFrage(null)} knoepfe={
          <>
            <Knopf art="neben" onClick={() => setAendernFrage(null)}>{t.app.abbrechen}</Knopf>
            <Knopf onClick={() => { const f = aendernFrage; setAendernFrage(null); f.tun(); }}>{aendernFrage.verschieben ? tt.nummern.frage.verschieben : tt.nummern.frage.ja}</Knopf>
          </>
        }>{tt.nummern.frage.text}</Dialog>
      )}
      {nummerFrage && (
        <Dialog titel={tt.nummer.frage.titel} onSchliessen={() => setNummerFrage(null)} knoepfe={
          <>
            <Knopf art="neben" onClick={() => setNummerFrage(null)}>{t.app.abbrechen}</Knopf>
            <Knopf onClick={() => { const f = nummerFrage; setNummerFrage(null); void aendereNummer(f.p, f.neu); }}>{tt.nummer.frage.ja}</Knopf>
          </>
        }>{tt.nummer.frage.text(nameOderNummer(nummerFrage.p), nummerFrage.p.startnummer, nummerFrage.neu)}</Dialog>
      )}
    </Abschnitt>
  );
}

/** Feld in der Tabelle: zeigt den gespeicherten Wert, speichert beim Verlassen oder mit Enter, Escape verwirft. */
function Zelle({ klasse, wert, leer, label, zahl, onFertig }: { klasse: string; wert: string; /** steht im leeren Feld */ leer?: string; label: string; zahl?: boolean; onFertig: (wert: string) => void }) {
  const [entwurf, setEntwurf] = useState<string | null>(null);
  return (
    <input
      className={klasse} value={entwurf ?? wert} placeholder={leer} aria-label={label} inputMode={zahl ? 'numeric' : undefined} maxLength={zahl ? 4 : 80}
      autoComplete="off" autoCorrect="off" autoCapitalize="words" spellCheck={false} enterKeyHint="done"
      onChange={e => setEntwurf(zahl ? e.target.value.replace(/\D/g, '') : e.target.value)}
      onFocus={e => e.currentTarget.select()}
      onBlur={() => { if (entwurf !== null && entwurf !== wert) onFertig(entwurf); setEntwurf(null); }}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); else if (e.key === 'Escape') { setEntwurf(null); e.stopPropagation(); } }}
    />
  );
}

/* ---------- Kleinere Teile ---------- */

/** „Töne testen“ mit allen Tönen der App. Ein Ton zählt nur, wenn er wirklich gestartet ist. */
function ToeneTesten() {
  const melde = useMeldung();
  const o = tx.optionen.toene;
  return (
    <div className="ee-toene">
      <span>{o.titel}</span>
      {TOENE.map(ton => (
        <button key={ton} type="button" aria-label={o.abspielen(o.namen[ton])} onClick={() => void spieleTonGeprueft(ton).then(geht => { if (!geht) melde(o.keinTon, true); })}>
          <span aria-hidden="true">▶</span> {o.namen[ton]}
        </button>
      ))}
    </div>
  );
}

/** Kleine Startnummer als Vorschau für die Kachel „Startnummern“. */
function MiniStartnummer({ event, erste }: { event: string; erste?: Teilnahme }) {
  const nummer = (erste?.startnummer ?? '1').padStart(3, '0');
  const code = scanCodeFuer(erste?.startnummer ?? '1');
  return (
    <span className="ee-mini-sn" role="img" aria-label={tx.druck.startnummern.bild}>
      <i /><i /><i /><i />
      <span className="band"><span>{event}</span><span>{t.app.name}</span></span>
      <span className="mitte"><b>{nummer}</b>{code && <QrCode inhalt={code} groesse={30} ruhezone={1} />}</span>
      <span className="name">{erste ? anzeigeName(erste) : ''}</span>
    </span>
  );
}

/** Bluetooth-Scanner testen: zeigt, was zuletzt gescannt wurde, und den Test-QR-Code zum Abscannen vom Bildschirm. */
function ScannerTest({ daten, onSchliessen }: { daten: EventDaten; onSchliessen: () => void }) {
  const z = tx.zieleingabe.test;
  const ts = t.assistent.testlauf.scanner;
  const [meldung, setMeldung] = useState<{ gut: boolean; text: string } | null>(null);
  useScanner(true, roh => {
    const code = leseScan(roh);
    if (code?.art === 'startnummer') {
      const wer = daten.teilnahmen.find(x => parseInt(x.startnummer, 10) === code.nummer);
      setMeldung({ gut: true, text: ts.erkannt(roh.toUpperCase().replace(/[^A-Z0-9]/g, ''), code.nummer, wer ? anzeigeName(wer) : undefined) });
    } else if (code?.art === 'test') setMeldung({ gut: true, text: ts.testErkannt });
    else if (roh.trim().length >= 3) setMeldung({ gut: false, text: ts.unbekannt(roh.trim().slice(0, 24)) });
  });
  useEffect(() => { (document.activeElement as HTMLElement | null)?.blur(); }, []);
  return (
    <Dialog titel={z.titel} onSchliessen={onSchliessen} knoepfe={<Knopf art="neben" onClick={onSchliessen}>{z.schliessen}</Knopf>}>
      <p className="test-code-text">{z.text}</p>
      <p className={'ee-scan' + (meldung ? (meldung.gut ? ' gut' : ' schlecht') : '')} role="status">{meldung?.text ?? z.wartet}</p>
      <div className="ee-testcode"><QrCode inhalt={TESTCODE} groesse="100%" ruhezone={4} titel={ts.testBild} /></div>
    </Dialog>
  );
}
