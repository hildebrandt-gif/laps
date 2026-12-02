/*
  Assistent, Schritt 2 „Strecke & Regeln“ (design/screens/StreckeNormal und StreckePizza, design/AENDERUNGEN.md Nr. 5):
  links die Karte mit Event (zweizeilig) und „Strecke & Wertung“, rechts die Startnummer als Vorschau mit Kennzahl
  und einem Satz Regel, darunter der Knopf „Optionen“, der ein Seitenfenster öffnet.
  Jede Eingabe wird sofort gespeichert (Textfelder beim Verlassen oder mit Enter).
*/
import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useApp } from '../../app/kontext';
import { geheZu, wegZu } from '../../app/weg';
import { anzeigeName, optionenVon } from '../../daten';
import type { Optionen } from '../../daten';
import { useMeldung } from '../../design/bausteine';
import { StartnummerKarte } from '../../design/StartnummerKarte';
import { wertungsart } from '../../rennlogik';
import type { Gleichstand, Regeln, Wertungsart } from '../../rennlogik';
import { t } from '../../texte/de';
import { FormatRegeln, RegelnKnopf } from '../FormatRegeln';
import { AssistentRahmen } from './Rahmen';
import type { SchrittProps } from './typen';
import './strecke.css';

const tx = t.assistent.strecke;

/* ---------- Werte dieses Schritts ---------- */

/** Was hier eingestellt wird. Längen in ganzen Metern, damit beim Umrechnen keine Rundungsfehler entstehen. */
interface Stand {
  art: Wertungsart;
  /** Klassisches Rennen über eine Strecke */
  streckeM: number;
  rundeM: number;
  anzahl: number;
  /** Klassisches Rennen mit fester Zeit */
  minuten: number;
}

/** Startwerte, solange noch nichts eingestellt ist (design/AENDERUNGEN.md: „Die Startwerte in den Screens sind ein Entwurf“). */
const START = { streckeM: 5000, rundeM: 400, anzahl: 12, minuten: 30, paceUpRundeM: 1000 };

/** Grenzen der Eingaben. ab = kleinster Wert, den − noch erreicht (wie im Entwurf); min/max gelten fürs Eintippen. */
const GRENZEN = {
  strecke: { ab: 100, min: 10, max: 999_000 },
  runde: { weite: 50, ab: 50, min: 50, max: 99_000 },
  anzahl: { weite: 1, max: 999 },
  minuten: { weite: 5, ab: 5, min: 1, max: 1440 }
};

function standAus(regeln: Regeln): Stand {
  const meter = Math.round(regeln.rundenKm * 1000);
  if (regeln.format === 'pace-up') {
    return { art: 'runden', streckeM: START.streckeM, rundeM: meter > 0 ? meter : START.paceUpRundeM, anzahl: Math.max(2, regeln.runden), minuten: START.minuten };
  }
  const art = wertungsart(regeln);
  return {
    art,
    streckeM: art === 'strecke' && meter > 0 ? meter : START.streckeM,
    rundeM: art !== 'strecke' && meter > 0 ? meter : START.rundeM,
    anzahl: art === 'runden' || regeln.runden > 1 ? regeln.runden : START.anzahl,
    minuten: regeln.dauerSek ? Math.max(1, Math.round(regeln.dauerSek / 60)) : START.minuten
  };
}

function regelnAus(s: Stand, paceUp: boolean): Partial<Regeln> {
  if (paceUp) return { rundenKm: s.rundeM / 1000, runden: s.anzahl };
  if (s.art === 'strecke') return { wertungsart: 'strecke', runden: 1, rundenKm: s.streckeM / 1000 };
  if (s.art === 'runden') return { wertungsart: 'runden', rundenKm: s.rundeM / 1000, runden: s.anzahl };
  return { wertungsart: 'zeit', rundenKm: s.rundeM / 1000, dauerSek: s.minuten * 60 };
}

/** Nächster Wert im Raster der Schrittweite. Unter „ab“ geht − nicht; ein kleinerer eingetippter Wert bleibt stehen. */
function stufe(wert: number, weite: number, richtung: -1 | 1, ab: number, max: number): number {
  const n = richtung < 0 ? Math.ceil(wert / weite - 1) * weite : Math.floor(wert / weite + 1) * weite;
  return Math.min(max, Math.max(Math.min(wert, ab), n));
}
/** Streckenlänge: unter 1 km in Schritten von 100 m, darüber in halben Kilometern. */
function stufeStrecke(meter: number, richtung: -1 | 1): number {
  const kurz = richtung < 0 ? meter <= 1000 : meter < 1000;
  const g = GRENZEN.strecke;
  return stufe(meter, kurz ? 100 : 500, richtung, kurz ? g.ab : 1000, g.max);
}

/** Liest eine Länge in Meter: „400“, „2,5“, auch mit Einheit („100 m“, „1,5 km“). Ohne Einheit gilt die angezeigte. */
function leseLaenge(text: string, einheit: 'm' | 'km'): number | null {
  const m = /^(\d+(?:[.,]\d+)?|\d{1,3}(?:\.\d{3})+)\s*(km|m)?$/i.exec(text.trim());
  if (!m) return null;
  const ziffern = m[1] ?? '';
  const e = (m[2]?.toLowerCase() ?? einheit) as 'm' | 'km';
  // In Metern ist ein Punkt ein Tausenderpunkt (1.500 m), in Kilometern ein Komma (1.5 km).
  const n = Number(e === 'm' ? ziffern.replace(/\./g, '').replace(',', '.') : ziffern.replace(',', '.'));
  return Number.isFinite(n) ? Math.round(e === 'km' ? n * 1000 : n) : null;
}
const leseGanz = (text: string): number | null => (/^\d{1,6}$/.test(text.trim()) ? Number(text.trim()) : null);
const zwischen = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));

/* ---------- Bausteine dieses Screens ---------- */

/** Beschriftetes Feld der Karte „Event“. Gespeichert wird beim Verlassen oder mit Enter, Datum und Uhrzeit schon bei der Auswahl. */
function EventFeld({ titel, wert, art = 'text', klasse, platzhalter, onSpeichern, onTippen }: {
  titel: string;
  wert: string;
  /** Vorschlag im leeren Feld. Steht genau dieser Text als Wert da, bleibt das Feld leer – er muss nicht erst gelöscht werden. */
  platzhalter?: string;
  art?: 'text' | 'date' | 'time';
  klasse?: string;
  onSpeichern: (wert: string) => Promise<void>;
  /** meldet jede Änderung während des Tippens (null = fertig), für die Vorschau */
  onTippen?: (wert: string | null) => void;
}) {
  const [entwurf, setEntwurf] = useState<string | null>(null);
  const fertig = async () => {
    const getippt = entwurf;
    if (getippt !== null && getippt !== wert) await onSpeichern(getippt);
    // Wurde während des Speicherns schon weitergetippt, bleibt die neue Eingabe stehen.
    setEntwurf(jetzt => (jetzt === getippt ? null : jetzt));
    onTippen?.(null);
  };
  return (
    <label className={'feld' + (klasse ? ' ' + klasse : '')}>
      {titel}
      <input
        type={art} value={entwurf ?? (wert === platzhalter ? '' : wert)} placeholder={platzhalter} autoComplete="off" autoCorrect="off" enterKeyHint="done"
        onChange={e => {
          const v = e.target.value;
          setEntwurf(v);
          onTippen?.(v);
          if (art !== 'text' && v) void onSpeichern(v);
        }}
        onBlur={() => void fertig()}
        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      />
    </label>
  );
}

/** Zahl als Eingabefeld mit − / + und Einheit. Der Wert lässt sich auch eintippen. */
function ZahlFeld({ titel, text, einheit, hinweis, dezimal, weniger, mehr, onEingabe }: {
  titel: string;
  text: string;
  einheit: string;
  hinweis?: string;
  dezimal?: boolean;
  /** fehlt, wenn es in dieser Richtung nicht weitergeht */
  weniger?: () => void;
  mehr?: () => void;
  onEingabe: (text: string) => void;
}) {
  const [entwurf, setEntwurf] = useState<string | null>(null);
  const fertig = () => {
    if (entwurf !== null && entwurf.trim() !== text) onEingabe(entwurf);
    setEntwurf(null);
  };
  return (
    <div className="sr-zahl">
      <span className="sr-zahl-titel">{titel}</span>
      <div className="sr-zahl-feld">
        <button type="button" aria-label={tx.feld.verringern(titel)} disabled={!weniger} onClick={weniger}>−</button>
        <span className="sr-zahl-wert">
          <input
            aria-label={titel} value={entwurf ?? text} inputMode={dezimal ? 'decimal' : 'numeric'} autoComplete="off" enterKeyHint="done"
            onChange={e => setEntwurf(e.target.value)}
            onFocus={e => e.currentTarget.select()}
            onBlur={fertig}
            onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
          />
          <span className="sr-zahl-einheit">{einheit}</span>
        </span>
        <button type="button" aria-label={tx.feld.erhoehen(titel)} disabled={!mehr} onClick={mehr}>+</button>
      </div>
      {hinweis && <span className="sr-zahl-hinweis">{hinweis}</span>}
    </div>
  );
}

const ARTEN: Wertungsart[] = ['strecke', 'runden', 'zeit'];

/** Umschalter „Wie wird gewertet?“ mit einem Satz Erklärung. Pfeiltasten wechseln wie bei Auswahlknöpfen. */
function Umschalter({ wert, onWahl }: { wert: Wertungsart; onWahl: (art: Wertungsart) => void }) {
  const taste = (e: KeyboardEvent<HTMLDivElement>) => {
    const weiter = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!weiter) return;
    e.preventDefault();
    const neu = ARTEN[(ARTEN.indexOf(wert) + weiter + ARTEN.length) % ARTEN.length] ?? wert;
    onWahl(neu);
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-art="${neu}"]`)?.focus();
  };
  return (
    <div className="sr-wahl">
      <span className="sr-wahl-frage">{tx.wertung.frage}</span>
      <div className="sr-wahl-knoepfe" role="radiogroup" aria-label={tx.wertung.frage} onKeyDown={taste}>
        {ARTEN.map(a => (
          <button key={a} type="button" role="radio" data-art={a} aria-checked={a === wert} tabIndex={a === wert ? 0 : -1} onClick={() => onWahl(a)}>
            {tx.wertung.art[a]}
          </button>
        ))}
      </div>
      <span className="sr-wahl-text">{tx.wertung.erklaerung[wert]}</span>
    </div>
  );
}

type SchalterName = keyof typeof tx.optionen.schalter;
interface Schalter { name: SchalterName; an: boolean; schalte: () => void }

/** Seitenfenster mit allen Optionen dieses Events. Schließt über ✕, Tippen daneben und Escape. */
function OptionenFenster({ schalter, gleichstand, onGleichstand, onSchliessen }: { schalter: Schalter[]; gleichstand: Gleichstand; onGleichstand: (g: Gleichstand) => void; onSchliessen: () => void }) {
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
        <GleichstandZeile gleichstand={gleichstand} onGleichstand={onGleichstand} />
      </section>
    </div>
  );
}

/**
 * „Bei Gleichstand“ einzeilig wie die festen Regeln: rechts der aktuelle Wert, ein Tipp öffnet ein kleines
 * Auswahlmenü (design/AENDERUNGEN.md, „Rückmeldungen nach Teilpaket 2.5“).
 */
function GleichstandZeile({ gleichstand, onGleichstand }: { gleichstand: Gleichstand; onGleichstand: (g: Gleichstand) => void }) {
  const g = tx.optionen.gleichstand;
  const [offen, setOffen] = useState<'unten' | 'oben' | null>(null);
  const zeile = useRef<HTMLDivElement>(null);
  const knopf = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!offen) return;
    const daneben = (e: PointerEvent) => { if (!zeile.current?.contains(e.target as Node)) setOffen(null); };
    document.addEventListener('pointerdown', daneben);
    return () => document.removeEventListener('pointerdown', daneben);
  }, [offen]);
  const oeffne = () => {
    if (offen) { setOffen(null); return; }
    // unten kein Platz mehr (letzte Zeile im Fenster): Das Menü klappt nach oben auf
    const unten = zeile.current?.getBoundingClientRect().bottom ?? 0;
    setOffen(unten + 130 > window.innerHeight ? 'oben' : 'unten');
  };
  return (
    <div className="sr-info sr-gleichstand" ref={zeile} onKeyDown={e => { if (e.key === 'Escape' && offen) { e.stopPropagation(); setOffen(null); knopf.current?.focus(); } }}>
      <span>{g.titel}</span>
      <button type="button" ref={knopf} className="sr-wert" aria-haspopup="listbox" aria-expanded={!!offen} aria-label={`${g.titel}: ${g.wert[gleichstand]}`} onClick={oeffne}>
        {g.wert[gleichstand]} <span aria-hidden="true">▾</span>
      </button>
      {offen && (
        <div className={'sr-menue ' + offen} role="listbox" aria-label={g.titel}>
          {(['ueberspringen', 'fortlaufend'] as const).map(wahl => (
            <button key={wahl} type="button" role="option" aria-selected={gleichstand === wahl} onClick={() => { onGleichstand(wahl); setOffen(null); knopf.current?.focus(); }}>{g.wahl[wahl]}</button>
          ))}
        </div>
      )}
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

  // Die Werte stehen sofort in der Anzeige und werden gleich danach gespeichert; so geht auch bei schnellem Tippen auf + kein Schritt verloren.
  const [stand, setStand] = useState(() => standAus(lauf.regeln));
  const aktuell = useRef(stand);
  const [nameLive, setNameLive] = useState<string | null>(null);
  const [optionenOffen, setOptionenOffen] = useState(false);
  const [regelnOffen, setRegelnOffen] = useState(false);
  const schliesseOptionen = useRef(() => setOptionenOffen(false)).current;

  const speichere = async (aktion: () => Promise<unknown>) => {
    try { await aktion(); } catch { melde(tx.nichtGespeichert, true); }
    await neuLaden();
  };
  const setze = (aenderung: Partial<Stand>) => {
    const neu = { ...aktuell.current, ...aenderung };
    aktuell.current = neu;
    setStand(neu);
    void speichere(() => speicher.regelnAendern(id, regelnAus(neu, paceUp)));
  };

  // Ein neues Event hat noch keine Streckenlänge: Die Startwerte gelten, sobald der Schritt zum ersten Mal erscheint.
  const ohneStrecke = !(lauf.regeln.rundenKm > 0);
  useEffect(() => {
    if (ohneStrecke) void speichere(() => speicher.regelnAendern(id, regelnAus(aktuell.current, paceUp)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ohneStrecke, id]);

  /* Felder von „Strecke & Wertung“ */
  const g = GRENZEN;
  const anzahlMin = paceUp ? 2 : 1;
  const anders = (neu: number, alt: number, setzen: () => void) => (neu !== alt ? setzen : undefined);
  const inKm = stand.streckeM >= 1000;
  const feldStrecke = (
    <ZahlFeld
      titel={tx.feld.strecke.titel} hinweis={tx.feld.strecke.hinweis} dezimal
      text={inKm ? tx.feld.kilometer(stand.streckeM / 1000) : String(stand.streckeM)} einheit={inKm ? tx.feld.einheit.km : tx.feld.einheit.m}
      weniger={anders(stufeStrecke(stand.streckeM, -1), stand.streckeM, () => setze({ streckeM: stufeStrecke(aktuell.current.streckeM, -1) }))}
      mehr={anders(stufeStrecke(stand.streckeM, 1), stand.streckeM, () => setze({ streckeM: stufeStrecke(aktuell.current.streckeM, 1) }))}
      onEingabe={text => { const n = leseLaenge(text, inKm ? 'km' : 'm'); if (n !== null) setze({ streckeM: zwischen(n, g.strecke.min, g.strecke.max) }); }}
    />
  );
  const feldRunde = (
    <ZahlFeld
      titel={tx.feld.runde.titel} text={String(stand.rundeM)} einheit={tx.feld.einheit.m} dezimal
      weniger={anders(stufe(stand.rundeM, g.runde.weite, -1, g.runde.ab, g.runde.max), stand.rundeM, () => setze({ rundeM: stufe(aktuell.current.rundeM, g.runde.weite, -1, g.runde.ab, g.runde.max) }))}
      mehr={anders(stufe(stand.rundeM, g.runde.weite, 1, g.runde.ab, g.runde.max), stand.rundeM, () => setze({ rundeM: stufe(aktuell.current.rundeM, g.runde.weite, 1, g.runde.ab, g.runde.max) }))}
      onEingabe={text => { const n = leseLaenge(text, 'm'); if (n !== null) setze({ rundeM: zwischen(n, g.runde.min, g.runde.max) }); }}
    />
  );
  const feldAnzahl = (
    <ZahlFeld
      titel={tx.feld.anzahl.titel} text={String(stand.anzahl)} einheit={tx.feld.einheit.runden(stand.anzahl)} hinweis={paceUp ? tx.feld.anzahl.hinweisPaceUp : undefined}
      weniger={anders(stufe(stand.anzahl, 1, -1, anzahlMin, g.anzahl.max), stand.anzahl, () => setze({ anzahl: stufe(aktuell.current.anzahl, 1, -1, anzahlMin, g.anzahl.max) }))}
      mehr={anders(stufe(stand.anzahl, 1, 1, anzahlMin, g.anzahl.max), stand.anzahl, () => setze({ anzahl: stufe(aktuell.current.anzahl, 1, 1, anzahlMin, g.anzahl.max) }))}
      onEingabe={text => { const n = leseGanz(text); if (n !== null) setze({ anzahl: zwischen(n, anzahlMin, g.anzahl.max) }); }}
    />
  );
  const feldMinuten = (
    <ZahlFeld
      titel={tx.feld.laufzeit.titel} text={String(stand.minuten)} einheit={tx.feld.einheit.min} hinweis={tx.feld.laufzeit.hinweis}
      weniger={anders(stufe(stand.minuten, g.minuten.weite, -1, g.minuten.ab, g.minuten.max), stand.minuten, () => setze({ minuten: stufe(aktuell.current.minuten, g.minuten.weite, -1, g.minuten.ab, g.minuten.max) }))}
      mehr={anders(stufe(stand.minuten, g.minuten.weite, 1, g.minuten.ab, g.minuten.max), stand.minuten, () => setze({ minuten: stufe(aktuell.current.minuten, g.minuten.weite, 1, g.minuten.ab, g.minuten.max) }))}
      onEingabe={text => { const n = leseGanz(text); if (n !== null) setze({ minuten: zwischen(n, g.minuten.min, g.minuten.max) }); }}
    />
  );

  /* Kennzahl und Regel in einem Satz */
  const regel = paceUp
    ? { kennzahl: tx.regel.paceUp.kennzahl(stand.rundeM, stand.anzahl), name: tx.regel.paceUp.name, text: tx.regel.paceUp.text(stand.rundeM, stand.anzahl) }
    : stand.art === 'strecke'
      ? { kennzahl: tx.regel.strecke.kennzahl(stand.streckeM), name: tx.regel.strecke.name, text: tx.regel.strecke.text }
      : stand.art === 'runden'
        ? { kennzahl: tx.regel.runden.kennzahl(stand.rundeM, stand.anzahl), name: tx.regel.runden.name, text: tx.regel.runden.text(stand.rundeM, stand.anzahl) }
        : { kennzahl: tx.regel.zeit.kennzahl(stand.minuten), name: tx.regel.zeit.name, text: tx.regel.zeit.text(stand.rundeM) };

  /* Startnummer der Vorschau: die erste Person der Liste, sonst das Beispiel */
  const erste = [...daten.teilnahmen].sort((a, b) => a.reihenfolge - b.reihenfolge)[0];
  const eventName = nameLive?.trim() || event.name;

  /* Optionen: zuerst die Extras des Formats, dann die allgemeinen */
  const regelnJetzt: Regeln = { ...lauf.regeln, ...regelnAus(stand, paceUp) };
  const optionen = optionenVon(lauf);
  const option = (name: keyof Optionen & SchalterName): Schalter => ({ name, an: optionen[name], schalte: () => void speichere(() => speicher.optionenAendern(id, { [name]: !optionen[name] })) });
  // Scansperre und Sicherheitsnachfrage erscheinen als ein Schalter; die Grenzwerte bleiben je Erfassungsart verschieden.
  const hinweiseAn = lauf.regeln.nachfrage || lauf.regeln.scansperre;
  const hinweise: Schalter = { name: 'hinweise', an: hinweiseAn, schalte: () => void speichere(() => speicher.regelnAendern(id, { nachfrage: !hinweiseAn, scansperre: !hinweiseAn })) };
  const gleichstand: Gleichstand = lauf.regeln.gleichstand ?? 'ueberspringen';
  const schalter: Schalter[] = [
    ...(paceUp ? [option('vorlaeufig'), option('praezision')] : stand.art === 'runden' ? [option('glocke')] : []),
    option('countdown'), option('toene'), hinweise,
    option('scanner')
  ];
  const kurz = (s: Schalter) => (s.an ? tx.optionen.an : tx.optionen.aus)(tx.optionen.schalter[s.name].kurz);
  const vorschau = [...schalter.slice(0, 2).map(kurz), ...(schalter.length > 2 ? [tx.optionen.weitere(schalter.length - 2 + 1)] : [])].join(' · ');

  const weiter = async () => {
    // Ein Feld, in dem noch getippt wird, speichert beim Verlassen – auch wenn das Tippen auf „Weiter“ es nicht verlässt (iPad).
    (document.activeElement as HTMLElement | null)?.blur();
    try {
      // Nur erhöhen: Wer schon beim Testlauf war, bleibt dort.
      if (event.vorbereitung !== undefined && event.vorbereitung < 3) await speicher.eventAendern(id, { vorbereitung: 3 });
    } catch { melde(tx.nichtGespeichert, true); return; }
    geheZu(wegZu.anlegen(id, 3));
  };

  return (
    <AssistentRahmen schritt={2} zurueck={wegZu.anlegen(id, 1)} weiter={{ text: t.assistent.weiter(t.assistent.schritte.namen[2]), onClick: () => void weiter() }}>
      <div className="sr">
        <div className="sr-links">
          <div className="sr-kopf">
            <span className="schritt-marke">{tx.marke}</span>
            <div className="sr-titelzeile">
              <h1 className="schritt-titel"><span className="sr-punkt" style={{ background: `var(--format-${format})` }} aria-hidden="true" />{t.formate[format].name}</h1>
              <a href={wegZu.anlegen(id, 1)}>{tx.formatAendern}</a>
              <RegelnKnopf format={format} onClick={() => setRegelnOffen(true)} />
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
            ) : (
              <>
                <Umschalter wert={stand.art} onWahl={art => { if (art !== aktuell.current.art) setze({ art }); }} />
                <div className="sr-felder">
                  {stand.art === 'strecke' ? feldStrecke : <>{feldRunde}{stand.art === 'runden' ? feldAnzahl : feldMinuten}</>}
                </div>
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
              zeile={tx.vorschau.zeile(t.formate[format].name, regel.kennzahl)}
            />
          </div>
          <div className="sr-regel">
            <span className="sr-kennzahl">{regel.kennzahl} <span>{regel.name}</span></span>
            <p>{regel.text}</p>
          </div>
          <button type="button" className="sr-optionen" aria-haspopup="dialog" onClick={() => setOptionenOffen(true)}>
            <span><b>{tx.optionen.titel}</b><span>{vorschau}</span></span>
            <span aria-hidden="true">›</span>
          </button>
        </aside>
      </div>
      {optionenOffen && <OptionenFenster schalter={schalter} gleichstand={gleichstand} onGleichstand={g => void speichere(() => speicher.regelnAendern(id, { gleichstand: g }))} onSchliessen={schliesseOptionen} />}
      {regelnOffen && <FormatRegeln format={format} onSchliessen={() => setRegelnOffen(false)} />}
    </AssistentRahmen>
  );
}
