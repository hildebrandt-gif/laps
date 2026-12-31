/*
  Assistent, Schritt 2 „Strecke & Regeln“ (design/screens/StreckeNormal, StreckePizza und StreckePaceRace, design/AENDERUNGEN.md Nr. 5):
  links die Karte mit Event (zweizeilig) und „Strecke & Wertung“, rechts die Startnummer als Vorschau mit Kennzahl
  und einem Satz Regel, darunter der Knopf „Optionen“, der ein Seitenfenster öffnet.
  Jede Eingabe wird sofort gespeichert (Textfelder beim Verlassen oder mit Enter).
*/
import { useEffect, useId, useRef, useState } from 'react';
import { useApp } from '../../app/kontext';
import { geheZu, wegZu } from '../../app/weg';
import { anzeigeName } from '../../daten';
import { useMeldung } from '../../design/bausteine';
import { StartnummerKarte } from '../../design/StartnummerKarte';
import type { Gleichstand } from '../../rennlogik';
import { t } from '../../texte/de';
import { FormatRegeln } from '../FormatRegeln';
import { DauerWahl, EinheitWahl, EventFeld, GleichstandZeile, SchaetzungWahl, Umschalter, useRegelnBearbeiten } from './regelTeile';
import type { Schalter } from './regelTeile';
import { AssistentRahmen } from './Rahmen';
import type { SchrittProps } from './typen';
import { SpendenlinkFeld } from '../Spendenlink';
import './strecke.css';

const tx = t.assistent.strecke;

/** Seitenfenster mit allen Optionen dieses Events. Schließt über ✕, Tippen daneben und Escape. */
function OptionenFenster({ schalter, fest, gleichstand, onGleichstand, onSchliessen }: { schalter: Schalter[]; /** feste Regeln des Formats (Name, Wert) */ fest: readonly (readonly [string, string])[]; /** null: Das Format kennt keine Plätze (Spendenlauf) */ gleichstand: Gleichstand | null; onGleichstand: (g: Gleichstand) => void; onSchliessen: () => void }) {
  const id = useId();
  const zu = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const vorher = document.activeElement as HTMLElement | null;
    const taste = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') onSchliessen(); };
    document.addEventListener('keydown', taste);
    const scrollen = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    zu.current?.focus();
    return () => {
      document.removeEventListener('keydown', taste);
      document.body.style.overflow = scrollen;
      vorher?.focus();
    };
  }, [onSchliessen]);
  return (
    <div className="sr-fenster-grund">
      <button type="button" className="sr-schleier" aria-label={t.app.schliessen} tabIndex={-1} onClick={onSchliessen} />
      <section className="sr-fenster" role="dialog" aria-modal="true" aria-labelledby={id}>
        <div className="sr-fenster-kopf">
          <h2 id={id}>{tx.optionen.titel}</h2>
          <button type="button" ref={zu} aria-label={t.app.schliessen} onClick={onSchliessen}>✕</button>
        </div>
        <p className="sr-fenster-text">{tx.optionen.einleitung}</p>
        {schalter.map(s => (
          <div key={s.name} className="sr-option">
            <span className="sr-option-text">
              <span>{tx.optionen.schalter[s.name].name}</span>
              <span>{tx.optionen.schalter[s.name].text}</span>
            </span>
            <button type="button" className="sr-schalter" role="switch" aria-checked={s.an} aria-label={tx.optionen.schalter[s.name].name} onClick={s.schalte}><span /></button>
          </div>
        ))}
        {fest.map(([name, wert]) => <div key={name} className="sr-info"><span>{name}</span><span>{wert}</span></div>)}
        {gleichstand && <GleichstandZeile gleichstand={gleichstand} onGleichstand={onGleichstand} />}
      </section>
    </div>
  );
}

/* ---------- Der Screen ---------- */

export function StreckeRegeln({ daten, neuLaden }: SchrittProps) {
  const { speicher } = useApp();
  const melde = useMeldung();
  const { event, lauf } = daten;
  const id = event.id;
  const format = lauf.regeln.format;
  const paceUp = format === 'pace-up';

  const { stand, aktuell, setze, speichere, regel, schalter, fest, verlauf, klassisch, los, schaetzlauf, spendenlauf, stoppuhr, ohnePlaetze, gleichstand, setzeGleichstand, felder, startWahl } = useRegelnBearbeiten(daten, neuLaden);
  const { strecke: feldStrecke, runde: feldRunde, anzahl: feldAnzahl, minuten: feldMinuten, limit: feldLimit, takt: feldTakt, kuerzer: feldKuerzer, zielzeit: feldZielzeit, ziel: feldZiel, laenge: feldLaenge } = felder;
  const [nameLive, setNameLive] = useState<string | null>(null);
  const [optionenOffen, setOptionenOffen] = useState(false);
  const [regelnOffen, setRegelnOffen] = useState(false);
  const schliesseOptionen = useRef(() => setOptionenOffen(false)).current;

  /* Startnummer der Vorschau: die erste Person der Liste, sonst das Beispiel */
  const erste = [...daten.teilnahmen].sort((a, b) => a.reihenfolge - b.reihenfolge)[0];
  const eventName = nameLive?.trim() || event.name;

  const kurz = (s: Schalter) => (s.an ? tx.optionen.an : tx.optionen.aus)(tx.optionen.schalter[s.name].kurz);
  const vorschau = [...schalter.slice(0, 2).map(kurz), ...(schalter.length > 2 ? [tx.optionen.weitere(schalter.length - 2 + fest.length + (ohnePlaetze ? 0 : 1))] : [])].join(' · ');

  const weiter = async () => {
    // Ein Feld, in dem noch getippt wird, speichert beim Verlassen – auch wenn das Tippen auf „Weiter“ es nicht verlässt (iPad).
    (document.activeElement as HTMLElement | null)?.blur();
    try {
      // Nur erhöhen: Wer schon beim Testlauf war, bleibt dort.
      if (event.vorbereitung !== undefined && event.vorbereitung < 3) await speicher.eventAendern(id, { vorbereitung: 3 });
    } catch { melde(tx.nichtGespeichert, true); return; }
    geheZu(wegZu.anlegen(id, 3));
  };

  // Kein Knopf neben dem Titel: Die Regeln öffnet ein Textlink rechts in „Dein Rennen“, am Ende des Textes (design/AENDERUNGEN.md, 05.12.2026).
  const regelnLink = <button type="button" className="sr-regeln-link" aria-haspopup="dialog" onClick={() => setRegelnOffen(true)}>{tx.regelnAnzeigen}</button>;

  return (
    <AssistentRahmen schritt={2} zurueck={wegZu.anlegen(id, 1)} weiter={{ text: t.assistent.weiter(t.assistent.schritte.namen[2]), onClick: () => void weiter() }}>
      <div className="sr">
        <div className="sr-links">
          <div className="sr-kopf">
            <span className="schritt-marke">{tx.marke}</span>
            <div className="sr-titelzeile">
              <h1 className="schritt-titel"><span className="sr-punkt" style={{ background: `var(--format-${format})` }} aria-hidden="true" />{t.formate[format].name}</h1>
              <a href={wegZu.anlegen(id, 1)}>{tx.formatAendern}</a>
            </div>
          </div>

          <section className="sr-karte">
            <h2 className="sr-abschnitt">{tx.event.titel}</h2>
            <div className="sr-event">
              <EventFeld
                titel={tx.event.name} wert={event.name} klasse="sr-name" platzhalter={t.assistent.ohneName} onTippen={setNameLive}
                onSpeichern={async v => {
                  // „Mein Event“ ist nur der Vorschlag im leeren Feld: Bleibt es leer, heißt das Event so.
                  const name = v.trim() || t.assistent.ohneName;
                  if (name !== event.name) await speichere(() => speicher.eventAendern(id, { name }));
                }}
              />
              <EventFeld titel={tx.event.datum} wert={event.datum} art="date" klasse="sr-datum" onSpeichern={datum => speichere(() => speicher.eventAendern(id, { datum }))} />
              <EventFeld titel={tx.event.ort} wert={event.ort} klasse="sr-ort" onSpeichern={v => speichere(() => speicher.eventAendern(id, { ort: v.trim() }))} />
              <EventFeld titel={tx.event.start} wert={event.startzeit ?? ''} art="time" klasse="sr-start" onSpeichern={startzeit => speichere(() => speicher.eventAendern(id, { startzeit }))} />
            </div>

            <div className="sr-linie" />

            <h2 className="sr-abschnitt">{tx.wertung.titel}</h2>
            {paceUp ? (
              <>
                <div className="sr-felder">{feldRunde}{feldAnzahl}</div>
                <p className="sr-hinweis">{tx.wertung.paceUpHinweis}</p>
              </>
            ) : los ? (
              <>
                {/* Last One Standing: Rundenlänge und Startabstand (design/screens/AssistentStrecke) */}
                <div className="sr-felder">{feldRunde}{feldTakt}</div>
                <p className="sr-hinweis">{tx.wertung.losHinweis}</p>
              </>
            ) : schaetzlauf ? (
              <>
                {/* Schätzlauf: eine Strecke; bei „Gleiche Zielzeit für alle“ dazu die Zielzeit (design/paket3/schaetzlauf) */}
                <SchaetzungWahl wert={stand.schaetzung} zielzeitSek={stand.zielzeitSek} onWahl={schaetzung => { if (schaetzung !== aktuell.current.schaetzung) setze({ schaetzung }); }} />
                <div className="sr-felder">{feldStrecke}{stand.schaetzung === 'gemeinsam' && feldZielzeit}</div>
                {startWahl()}
              </>
            ) : spendenlauf ? (
              <>
                {/* Spendenlauf: feste Zeit oder „Bis ich beende“; Länge einer Runde, Laufzeit, Spendenziel (design/paket3/spendenlauf/ipad_anlegen) */}
                <DauerWahl wert={stand.dauer} onWahl={dauer => { if (dauer !== aktuell.current.dauer) setze({ dauer }); }} />
                <div className="sr-felder drei">{feldRunde}{stand.dauer === 'fest' && feldMinuten}{feldZiel}</div>
                {startWahl()}
                {/* freiwillig: der Spendenlink für den QR-Code auf Aushang, Abschluss und Ergebnisbild */}
                <SpendenlinkFeld event={event} nachAenderung={neuLaden} />
              </>
            ) : stoppuhr ? (
              <>
                {/* Stoppuhr: nur was gezählt wird und die freiwillige Länge (design/paket3/freie-zeitmessung/ipad_anlegen) */}
                <EinheitWahl wert={stand.einheit} onWahl={einheit => { if (einheit !== aktuell.current.einheit) setze({ einheit }); }} />
                <div className="sr-felder">{feldLaenge}</div>
                {/* „Wie wird gestartet?“ – Alle gemeinsam oder Einzeln (Teilpaket 3.5b) */}
                {startWahl()}
              </>
            ) : !klassisch ? (
              <>
                {/* Pace Race: Rundenlänge und Limit, darunter die Verkürzung und die Vorschau der Limits mit dem nötigen Tempo */}
                <div className="sr-felder">{feldRunde}{feldLimit}</div>
                <div className="sr-felder">{feldKuerzer}{verlauf}</div>
                <p className="sr-hinweis">{tx.wertung.paceRaceHinweis}</p>
              </>
            ) : (
              <>
                <Umschalter wert={stand.art} onWahl={art => { if (art !== aktuell.current.art) setze({ art }); }} />
                <div className="sr-felder">
                  {stand.art === 'strecke' ? feldStrecke : <>{feldRunde}{stand.art === 'runden' ? feldAnzahl : feldMinuten}</>}
                </div>
                {startWahl()}
              </>
            )}
          </section>
        </div>

        <aside className="sr-rechts">
          <h2 className="sr-abschnitt">{tx.vorschau.titel}</h2>
          <div className="sr-startnummer">
            <StartnummerKarte
              titel={tx.vorschau.startnummer} event={eventName} farbe={`var(--format-${format})`}
              nummer={erste?.startnummer ?? tx.vorschau.beispielNummer} name={(erste && anzeigeName(erste)) || tx.vorschau.beispielName}
              zeile={(spendenlauf && stand.dauer === 'offen') || (stoppuhr && !(stand.rundeM > 0)) ? t.formate[format].name : stoppuhr ? tx.vorschau.zeile(t.formate[format].name, tx.regel.strecke.kennzahl(stand.rundeM)) : tx.vorschau.zeile(t.formate[format].name, schaetzlauf ? tx.regel.schaetzlauf.eigene.kennzahl(stand.streckeM) : regel.kennzahl)}
            />
          </div>
          <div className="sr-regel">
            <span className="sr-kennzahl">{regel.kennzahl} <span>{regel.name}</span></span>
            <p>{regel.text}</p>
            {regel.zusatz && <span className="sr-zusatz">{regel.zusatz}</span>}
            {regelnLink}
          </div>
          <button type="button" className="sr-optionen" aria-haspopup="dialog" onClick={() => setOptionenOffen(true)}>
            <span><b>{tx.optionen.titel}</b><span>{vorschau}</span></span>
            <span aria-hidden="true">›</span>
          </button>
        </aside>
      </div>
      {optionenOffen && <OptionenFenster schalter={schalter} fest={fest} gleichstand={ohnePlaetze ? null : gleichstand} onGleichstand={setzeGleichstand} onSchliessen={schliesseOptionen} />}
      {regelnOffen && <FormatRegeln format={format} onSchliessen={() => setRegelnOffen(false)} />}
    </AssistentRahmen>
  );
}
