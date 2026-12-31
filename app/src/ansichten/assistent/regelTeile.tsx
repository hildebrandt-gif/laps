/*
  Strecke, Wertung und Optionen eines Events bearbeiten – gemeinsam für den Assistenten (Schritt 2) und die
  Event-Einstellungen: dieselben Felder, dieselben Grenzen, dieselben Schalter. Jede Eingabe wird sofort gespeichert.
*/
import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { useApp } from '../../app/kontext';
import { optionenVon } from '../../daten';
import type { EventDaten, Optionen } from '../../daten';
import { useMeldung } from '../../design/bausteine';
import { ABSTAND_EINZELN, ABSTAND_WELLEN, fmtLimit, fmtPace, hatStartarten, KUERZESTES_LIMIT, limitFuer, parseZeit, SPENDENZIEL_EURO_MAX, stoppuhrEinzeln, wertungsart } from '../../rennlogik';
import type { Einheit, FormatId, Gleichstand, Regeln, Schaetzung, Startart, Wertungsart } from '../../rennlogik';
import { t } from '../../texte/de';

const tx = t.assistent.strecke;

/* ---------- Werte dieses Schritts ---------- */

/** Was hier eingestellt wird. Längen in ganzen Metern, damit beim Umrechnen keine Rundungsfehler entstehen. */
interface Stand {
  art: Wertungsart;
  /** Classic Race über eine Strecke */
  streckeM: number;
  rundeM: number;
  anzahl: number;
  /** Classic Race mit fester Zeit */
  minuten: number;
  /** Pace Race: Zeitlimit in Runde 1 und Verkürzung je Runde, in Sekunden */
  limitSek: number;
  kuerzerSek: number;
  /** Schätzlauf: eigene Prognose oder gleiche Zielzeit für alle, und diese Zielzeit in Sekunden */
  schaetzung: Schaetzung;
  zielzeitSek: number;
  /** Spendenlauf: feste Laufzeit oder „Bis ich beende“, und das Spendenziel in ganzen Euro (0 = keines) */
  dauer: Dauer;
  zielEuro: number;
  /**
   * Wie gestartet wird (Classic Race, Schätzlauf, Spendenlauf): die Startart, von Hand oder automatisch, und der
   * Abstand – für Wellen in Minuten, für den Einzelstart in Sekunden. Beide Abstände bleiben beim Umschalten stehen.
   */
  startart: Startart;
  startAuto: boolean;
  wellenMin: number;
  einzelnSek: number;
  /** die Startart steht schon in den Regeln oder wurde hier gewählt (sonst bleibt ein Event ohne diese Angabe, wie es ist) */
  startGewaehlt: boolean;
  /** Stoppuhr: was gezählt wird (nur die Beschriftung). Die Länge ist dort freiwillig: rundeM 0 = keine. */
  einheit: Einheit;
}
/** Spendenlauf, „Wie lange wird gelaufen?“ */
export type Dauer = 'fest' | 'offen';

/** Startwerte, solange noch nichts eingestellt ist (design/AENDERUNGEN.md: „Die Startwerte in den Screens sind ein Entwurf“). */
const START = { streckeM: 5000, rundeM: 400, anzahl: 12, minuten: 30, paceUpRundeM: 1000, paceRaceRundeM: 1000, limitSek: 480, kuerzerSek: 30, zielzeitSek: 27 * 60 };

/** Grenzen der Eingaben. ab = kleinster Wert, den − noch erreicht (wie im Entwurf); min/max gelten fürs Eintippen. */
const GRENZEN = {
  strecke: { ab: 100, min: 10, max: 999_000 },
  runde: { weite: 50, ab: 50, min: 50, max: 99_000 },
  anzahl: { weite: 1, max: 999 },
  minuten: { weite: 5, ab: 5, min: 1, max: 1440 },
  // Pace Race: Limit in Schritten von 0:30, mindestens 1:00; Verkürzung in Schritten von 5 s, mindestens 5 s
  limit: { weite: 30, ab: KUERZESTES_LIMIT, min: KUERZESTES_LIMIT, max: 4 * 3600 },
  // Last One Standing: Startabstand in ganzen Minuten, − bis 2 Minuten (design/screens/AssistentStrecke); eintippen lässt sich auch „7:30“
  takt: { weite: 60, ab: 120, min: KUERZESTES_LIMIT, max: 4 * 3600 },
  kuerzer: { weite: 5, ab: 5, min: 5, max: 600 },
  // Schätzlauf: gemeinsame Zielzeit in Schritten von 0:30; eintippen lässt sich jede Zeit ab 0:10
  zielzeit: { weite: 30, ab: 60, min: 10, max: 24 * 3600 - 1 },
  // Spendenlauf: Spendenziel in Schritten von 50 €; 0 heißt „kein Ziel“
  ziel: { weite: 50, max: SPENDENZIEL_EURO_MAX }
};

/** Ohne Einzelstart: feste Zeit (jede Person hätte ihr eigenes Ende und ihr eigenes Schlusssignal). */
const mitFesterZeit = (s: Pick<Stand, 'art' | 'dauer'>, format: FormatId): boolean => (format === 'spendenlauf' ? s.dauer === 'fest' : format === 'klassisch' && s.art === 'zeit');

function standAus(regeln: Regeln): Stand {
  const meter = Math.round(regeln.rundenKm * 1000);
  const abstand = regeln.startAbstandSek ?? 0;
  const limit = {
    startart: (hatStartarten(regeln) ? regeln.startart ?? 'gemeinsam' : stoppuhrEinzeln(regeln) ? 'einzeln' : 'gemeinsam') as Startart, startAuto: regeln.startAuto === true, startGewaehlt: regeln.startart !== undefined,
    wellenMin: regeln.startart === 'wellen' && abstand > 0 ? Math.max(1, Math.round(abstand / 60)) : ABSTAND_WELLEN.vorschlag / 60,
    einzelnSek: regeln.startart === 'einzeln' && abstand > 0 ? abstand : ABSTAND_EINZELN.vorschlag,
    limitSek: START.limitSek, kuerzerSek: START.kuerzerSek, schaetzung: regeln.schaetzung ?? ('eigene' as const), zielzeitSek: (regeln.zielzeitSek ?? 0) > 0 ? regeln.zielzeitSek! : START.zielzeitSek,
    dauer: (regeln.format === 'spendenlauf' && !((regeln.dauerSek ?? 0) > 0) ? 'offen' : 'fest') as Dauer, zielEuro: Math.round((regeln.spendenzielCent ?? 0) / 100),
    einheit: regeln.einheit ?? ('runden' as const)
  };
  // Stoppuhr: Die Länge ist freiwillig – ohne Eintrag bleibt sie leer (kein Startwert)
  if (regeln.format === 'stoppuhr') return { ...limit, art: 'zeit', streckeM: START.streckeM, rundeM: Math.max(0, meter), anzahl: START.anzahl, minuten: START.minuten };
  if (regeln.format === 'pace-up') {
    return { art: 'runden', streckeM: START.streckeM, rundeM: meter > 0 ? meter : START.paceUpRundeM, anzahl: Math.max(2, regeln.runden), minuten: START.minuten, ...limit };
  }
  if (regeln.format === 'pace-race' || regeln.format === 'last-one-standing') {
    return {
      art: 'runden', streckeM: START.streckeM, rundeM: meter > 0 ? meter : START.paceRaceRundeM, anzahl: START.anzahl, minuten: START.minuten,
      limitSek: Math.max(KUERZESTES_LIMIT, regeln.limitSek), kuerzerSek: regeln.format === 'pace-race' ? Math.max(GRENZEN.kuerzer.min, regeln.limitSchritt) : regeln.limitSchritt,
      schaetzung: limit.schaetzung, zielzeitSek: limit.zielzeitSek, dauer: limit.dauer, zielEuro: limit.zielEuro,
      startart: limit.startart, startAuto: limit.startAuto, startGewaehlt: limit.startGewaehlt, wellenMin: limit.wellenMin, einzelnSek: limit.einzelnSek, einheit: limit.einheit
    };
  }
  const art = regeln.format === 'schaetzlauf' ? 'strecke' : regeln.format === 'spendenlauf' ? 'zeit' : wertungsart(regeln);
  return {
    ...limit,
    art,
    streckeM: art === 'strecke' && meter > 0 ? meter : START.streckeM,
    rundeM: art !== 'strecke' && meter > 0 ? meter : START.rundeM,
    anzahl: art === 'runden' || regeln.runden > 1 ? regeln.runden : START.anzahl,
    minuten: regeln.dauerSek ? Math.max(1, Math.round(regeln.dauerSek / 60)) : START.minuten
  };
}

/** Die Startart in den Regeln. Solange niemand etwas gewählt hat, steht dort nichts (Events ohne Angabe starten gemeinsam). */
function startAus(s: Stand): Partial<Regeln> {
  if (!s.startGewaehlt) return {};
  if (s.startart === 'gemeinsam') return { startart: 'gemeinsam' };
  return { startart: s.startart, startAuto: s.startAuto, startAbstandSek: s.startart === 'wellen' ? s.wellenMin * 60 : s.einzelnSek };
}

function regelnAus(s: Stand, format: FormatId): Partial<Regeln> {
  if (format === 'klassisch' || format === 'schaetzlauf' || format === 'spendenlauf') return { ...wertungAus(s, format), ...startAus(s) };
  // Stoppuhr: nur „Alle gemeinsam“ oder „Einzeln“ – keine Wellen, keine Automatik
  if (format === 'stoppuhr' && s.startGewaehlt) return { ...wertungAus(s, format), startart: s.startart === 'einzeln' ? 'einzeln' : 'gemeinsam' };
  return wertungAus(s, format);
}

function wertungAus(s: Stand, format: FormatId): Partial<Regeln> {
  // Stoppuhr: Zeiten zählen, bis beendet wird; die Zähleinheit ist nur die Beschriftung, die Länge freiwillig (0 = keine)
  if (format === 'stoppuhr') return { wertungsart: 'zeit', runden: 1, rundenKm: s.rundeM / 1000, einheit: s.einheit };
  if (format === 'pace-up') return { rundenKm: s.rundeM / 1000, runden: s.anzahl };
  if (format === 'pace-race' || format === 'last-one-standing') return { rundenKm: s.rundeM / 1000, limitSek: s.limitSek, limitSchritt: s.kuerzerSek };
  // Schätzlauf: immer eine Strecke mit einem Zieleinlauf; die Zielzeit steht nur bei „Gleiche Zielzeit für alle“ in den Regeln
  if (format === 'schaetzlauf') return { wertungsart: 'strecke', runden: 1, rundenKm: s.streckeM / 1000, schaetzung: s.schaetzung, ...(s.schaetzung === 'gemeinsam' ? { zielzeitSek: s.zielzeitSek } : {}) };
  // Spendenlauf: Runden zählen über eine feste Zeit oder, mit Laufzeit 0, bis die Rennleitung beendet
  if (format === 'spendenlauf') return { wertungsart: 'zeit', runden: 1, rundenKm: s.rundeM / 1000, dauerSek: s.dauer === 'fest' ? s.minuten * 60 : 0, spendenzielCent: s.zielEuro * 100 };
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
/** Liest ein Zeitlimit in Sekunden: „8:30“, „8,30“, „830“; eine oder zwei Ziffern allein sind Minuten („8“ = 8:00). */
function leseLimit(text: string): number | null {
  const s = text.trim().replace(/\s*min$/i, '');
  return /^\d{1,2}$/.test(s) ? Number(s) * 60 : parseZeit(s);
}
const leseGanz = (text: string): number | null => (/^\d{1,6}$/.test(text.trim()) ? Number(text.trim()) : null);
const zwischen = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));

/* ---------- Bausteine dieses Screens ---------- */

/** Beschriftetes Feld der Karte „Event“. Gespeichert wird beim Verlassen oder mit Enter, Datum und Uhrzeit schon bei der Auswahl. */
export function EventFeld({ titel, wert, art = 'text', klasse, platzhalter, onSpeichern, onTippen }: {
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
export function ZahlFeld({ titel, text, einheit, hinweis, dezimal, weniger, mehr, onEingabe }: {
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
const STARTARTEN: Startart[] = ['gemeinsam', 'wellen', 'einzeln'];
const STARTARTEN_OHNE_EINZELN: Startart[] = ['gemeinsam', 'wellen'];
const STARTARTEN_STOPPUHR: Startart[] = ['gemeinsam', 'einzeln'];
const HAND_AUTO = ['hand', 'auto'] as const;
const SCHAETZUNGEN: Schaetzung[] = ['eigene', 'gemeinsam'];
const DAUERN: Dauer[] = ['fest', 'offen'];
const EINHEITEN: Einheit[] = ['runden', 'bahnen', 'zeiten'];

/** Auswahl aus wenigen Möglichkeiten mit einer Frage davor und einem Satz Erklärung darunter. Pfeiltasten wechseln wie bei Auswahlknöpfen. */
function Auswahl<T extends string>({ frage, werte, namen, erklaerung, wert, gesperrt, onWahl }: { frage: string; werte: readonly T[]; namen: Record<T, string>; erklaerung: string; wert: T; /** nur noch zu sehen */ gesperrt?: boolean; onWahl: (wert: T) => void }) {
  const taste = (e: KeyboardEvent<HTMLDivElement>) => {
    const weiter = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!weiter) return;
    e.preventDefault();
    const neu = werte[(werte.indexOf(wert) + weiter + werte.length) % werte.length] ?? wert;
    onWahl(neu);
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-art="${neu}"]`)?.focus();
  };
  return (
    <div className="sr-wahl">
      <span className="sr-wahl-frage">{frage}</span>
      <div className="sr-wahl-knoepfe" role="radiogroup" aria-label={frage} onKeyDown={taste}>
        {werte.map(a => (
          <button key={a} type="button" role="radio" data-art={a} aria-checked={a === wert} tabIndex={a === wert ? 0 : -1} disabled={gesperrt} onClick={() => onWahl(a)}>
            {namen[a]}
          </button>
        ))}
      </div>
      <span className="sr-wahl-text">{erklaerung}</span>
    </div>
  );
}

/** Umschalter „Wie wird gewertet?“ (Classic Race). */
export function Umschalter({ wert, onWahl }: { wert: Wertungsart; onWahl: (art: Wertungsart) => void }) {
  return <Auswahl frage={tx.wertung.frage} werte={ARTEN} namen={tx.wertung.art} erklaerung={tx.wertung.erklaerung[wert]} wert={wert} onWahl={onWahl} />;
}

/** Schätzlauf: „Was wird geschätzt?“ – die eigene Prognose oder dieselbe Zielzeit für alle. */
export function SchaetzungWahl({ wert, zielzeitSek, onWahl }: { wert: Schaetzung; zielzeitSek: number; onWahl: (wert: Schaetzung) => void }) {
  const s = tx.wertung.schaetzung;
  return <Auswahl frage={s.frage} werte={SCHAETZUNGEN} namen={s.art} erklaerung={wert === 'eigene' ? s.erklaerung.eigene : s.erklaerung.gemeinsam(fmtLimit(zielzeitSek))} wert={wert} onWahl={onWahl} />;
}

/** Spendenlauf: „Wie lange wird gelaufen?“ – eine feste Zeit oder bis die Rennleitung beendet. */
export function DauerWahl({ wert, onWahl }: { wert: Dauer; onWahl: (wert: Dauer) => void }) {
  const a = t.spendenlauf.anlegen;
  return <Auswahl frage={a.frage} werte={DAUERN} namen={a.art} erklaerung={a.erklaerung[wert]} wert={wert} onWahl={onWahl} />;
}

/** Stoppuhr: „Was wird gezählt?“ – Runden, Bahnen oder Zeiten. Nur die Beschriftung; gewertet wird nichts. */
export function EinheitWahl({ wert, gesperrt, onWahl }: { wert: Einheit; gesperrt?: boolean; onWahl: (wert: Einheit) => void }) {
  const a = t.stoppuhr.anlegen;
  return <Auswahl frage={a.frage} werte={EINHEITEN} namen={a.art} erklaerung={a.erklaerung} wert={wert} gesperrt={gesperrt} onWahl={onWahl} />;
}

/** Stoppuhr: „Wie wird gestartet?“ – eine Uhr für alle oder jeder Versuch mit eigenem Start und Stopp. Keine Wellen, keine Automatik. */
export function StoppuhrStartWahl({ wert, gesperrt, onWahl }: { wert: Startart; gesperrt?: boolean; onWahl: (wert: Startart) => void }) {
  const art = wert === 'einzeln' ? 'einzeln' : 'gemeinsam';
  return (
    <Auswahl
      frage={tx.start.frage} werte={STARTARTEN_STOPPUHR} namen={tx.start.art} erklaerung={t.stoppuhr.anlegen.start[art]} wert={art} gesperrt={gesperrt}
      onWahl={neu => { if (!gesperrt && neu !== art) onWahl(neu); }}
    />
  );
}

/**
 * „Wie wird gestartet?“ – Alle gemeinsam · In Wellen · Einzeln; darunter „Von Hand · Automatisch“ und der Abstand
 * (design/startarten/ipad_anlegen). Bei fester Zeit gibt es keinen Einzelstart.
 */
export function StartWahl({ stand, ohneEinzeln, gesperrt, onWahl }: {
  stand: Pick<Stand, 'startart' | 'startAuto' | 'wellenMin' | 'einzelnSek'>;
  ohneEinzeln: boolean;
  /** nach dem Start: nur noch zu sehen */
  gesperrt?: boolean;
  onWahl: (aenderung: Partial<Pick<Stand, 'startart' | 'startAuto' | 'wellenMin' | 'einzelnSek'>>) => void;
}) {
  const s = tx.start;
  const art = stand.startart;
  const [entwurf, setEntwurf] = useState<string | null>(null);
  const wellen = art === 'wellen';
  const wert = wellen ? stand.wellenMin : stand.einzelnSek;
  const fertig = () => {
    const n = entwurf === null ? null : leseGanz(entwurf.replace(/\s*(min|s)$/i, ''));
    if (n !== null && n !== wert) onWahl(wellen ? { wellenMin: zwischen(n, ABSTAND_WELLEN.min / 60, ABSTAND_WELLEN.max / 60) } : { einzelnSek: zwischen(n, ABSTAND_EINZELN.min, ABSTAND_EINZELN.max) });
    setEntwurf(null);
  };
  return (
    <div className={'sr-start' + (gesperrt ? ' gesperrt' : '')}>
      <Auswahl
        frage={s.frage} werte={ohneEinzeln ? STARTARTEN_OHNE_EINZELN : STARTARTEN} namen={s.art} wert={art} gesperrt={gesperrt}
        erklaerung={ohneEinzeln && art === 'gemeinsam' ? `${s.erklaerung.gemeinsam} ${s.ohneEinzeln}` : s.erklaerung[art]}
        onWahl={neu => { if (!gesperrt && neu !== art) onWahl({ startart: neu }); }}
      />
      {art !== 'gemeinsam' && (
        <div className="sr-start-wie">
          <div className="sr-start-teil">
            <span className="sr-start-titel" id="sr-start-wie">{s.wie[art]}</span>
            <div className="sr-wahl-knoepfe" role="radiogroup" aria-labelledby="sr-start-wie">
              {HAND_AUTO.map(a => (
                <button key={a} type="button" role="radio" aria-checked={(a === 'auto') === stand.startAuto} disabled={gesperrt} onClick={() => { if ((a === 'auto') !== stand.startAuto) onWahl({ startAuto: a === 'auto' }); }}>
                  {s[a]}
                </button>
              ))}
            </div>
          </div>
          <label className={'sr-start-teil' + (stand.startAuto ? '' : ' aus')}>
            <span className="sr-start-titel">{s.abstand}</span>
            <span className="sr-start-feld">
              <input
                value={entwurf ?? String(wert)} inputMode="numeric" autoComplete="off" enterKeyHint="done" disabled={gesperrt || !stand.startAuto}
                onChange={e => setEntwurf(e.target.value)} onFocus={e => e.currentTarget.select()} onBlur={fertig}
                onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
              />
              <span>{s.einheit[art]}</span>
            </span>
          </label>
        </div>
      )}
    </div>
  );
}

export type SchalterName = keyof typeof tx.optionen.schalter;
export interface Schalter { name: SchalterName; an: boolean; schalte: () => void }


/**
 * „Bei Gleichstand“ einzeilig wie die festen Regeln: rechts der aktuelle Wert, ein Tipp öffnet ein kleines
 * Auswahlmenü (design/AENDERUNGEN.md, „Rückmeldungen nach Teilpaket 2.5“).
 */
export function GleichstandZeile({ gleichstand, onGleichstand }: { gleichstand: Gleichstand; onGleichstand: (g: Gleichstand) => void }) {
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

/**
 * Pace Race: „So wird das Limit kürzer“ – Runde 1 bis 8, je Runde das Limit und darunter das nötige Tempo in min/km.
 * Die Zeilen sind links beschriftet („Limit“, „Pace“); die Pace-Zeile ist grau und kleiner (design/screens/StreckePaceRace).
 */
export function LimitVerlauf({ rundeM, limitSek, kuerzerSek }: { rundeM: number; limitSek: number; kuerzerSek: number }) {
  const v = tx.verlauf;
  const runden = Array.from({ length: 8 }, (_, r) => {
    const limit = limitFuer({ limitSek, limitSchritt: kuerzerSek }, r);
    return { r: r + 1, limit, text: fmtLimit(limit), pace: fmtPace(limit, rundeM / 1000) };
  });
  return (
    <div className="sr-verlauf">
      <span className="sr-zahl-titel" id="sr-verlauf-titel">{v.titel}</span>
      <ol className="sr-verlauf-raster" aria-labelledby="sr-verlauf-titel">
        <li className="sr-verlauf-namen" aria-hidden="true"><span>{v.limit}</span><span /><span /><span>{v.pace}</span></li>
        {runden.map(x => (
          <li key={x.r} aria-label={v.zeile(x.r, x.text, x.pace)}>
            <span className="sr-verlauf-limit" aria-hidden="true">{x.text}</span>
            <span className="sr-verlauf-balken" aria-hidden="true"><span className={x.r === 1 ? 'erste' : undefined} style={{ height: Math.round(6 + (12 * x.limit) / limitSek) }} /></span>
            <span className="sr-verlauf-runde" aria-hidden="true">{v.runde(x.r)}</span>
            <span className="sr-verlauf-pace" aria-hidden="true">{x.pace}</span>
          </li>
        ))}
      </ol>
      <span className="sr-zahl-hinweis">{v.hinweis}</span>
    </div>
  );
}

/* ---------- Bearbeiten ---------- */

/** Alles, was „Strecke & Wertung“ und „Optionen“ brauchen: Felder, Kennzahl mit Regel in einem Satz und die Schalter. */
export function useRegelnBearbeiten(daten: EventDaten, neuLaden: () => Promise<void>) {
  const { speicher } = useApp();
  const melde = useMeldung();
  const { lauf } = daten;
  const id = daten.event.id;
  const format = lauf.regeln.format;
  const paceUp = format === 'pace-up';

  // Die Werte stehen sofort in der Anzeige und werden gleich danach gespeichert; so geht auch bei schnellem Tippen auf + kein Schritt verloren.
  const [stand, setStand] = useState(() => standAus(lauf.regeln));
  const aktuell = useRef(stand);

  const speichere = async (aktion: () => Promise<unknown>) => {
    try { await aktion(); } catch { melde(tx.nichtGespeichert, true); }
    await neuLaden();
  };
  const setze = (aenderung: Partial<Stand>) => {
    const neu = { ...aktuell.current, ...aenderung };
    if ('startart' in aenderung || 'startAuto' in aenderung || 'wellenMin' in aenderung || 'einzelnSek' in aenderung) neu.startGewaehlt = true;
    // feste Zeit: kein Einzelstart – die Auswahl fällt auf „Alle gemeinsam“ zurück
    if (neu.startart === 'einzeln' && mitFesterZeit(neu, format)) neu.startart = 'gemeinsam';
    aktuell.current = neu;
    setStand(neu);
    void speichere(() => speicher.regelnAendern(id, regelnAus(neu, format)));
  };

  // Ein neues Event hat noch keine Streckenlänge: Die Startwerte gelten, sobald der Schritt zum ersten Mal erscheint.
  // (Stoppuhr: Die Länge ist freiwillig und bleibt leer.)
  const ohneStrecke = !(lauf.regeln.rundenKm > 0) && format !== 'stoppuhr';
  useEffect(() => {
    if (ohneStrecke) void speichere(() => speicher.regelnAendern(id, regelnAus(aktuell.current, format)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ohneStrecke, id]);

  /* Felder von „Strecke & Wertung“ */
  const g = GRENZEN;
  const anzahlMin = paceUp ? 2 : 1;
  const anders = (neu: number, alt: number, setzen: () => void) => (neu !== alt ? setzen : undefined);
  const inKm = stand.streckeM >= 1000;
  const feldStrecke = (
    <ZahlFeld
      titel={tx.feld.strecke.titel} hinweis={format === 'schaetzlauf' ? tx.feld.strecke.hinweisSchaetzlauf : tx.feld.strecke.hinweis} dezimal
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
  // Stoppuhr: freiwillige Länge. Leer heißt „keine“; + beginnt bei 400 m, − geht von 50 m auf „keine“.
  const tl = t.stoppuhr.anlegen.laenge;
  const leseFreiwillig = (text: string): number | null => { const s = text.trim().replace(/\s*m$/i, ''); return s === '' || s === tl.ohne || s === '0' ? 0 : leseLaenge(s, 'm'); };
  const laengeMehr = (m: number) => (m > 0 ? stufe(m, g.runde.weite, 1, g.runde.ab, g.runde.max) : START.rundeM);
  const laengeWeniger = (m: number) => (m > g.runde.ab ? stufe(m, g.runde.weite, -1, g.runde.ab, g.runde.max) : 0);
  const setzeLaenge = (text: string) => { const n = leseFreiwillig(text); if (n !== null) setze({ rundeM: n > 0 ? zwischen(n, 1, g.runde.max) : 0 }); };
  const feldLaenge = (
    <ZahlFeld
      titel={tl.titel[stand.einheit]} text={stand.rundeM > 0 ? String(stand.rundeM) : tl.ohne} einheit={tx.feld.einheit.m} hinweis={tl.hinweis} dezimal
      weniger={stand.rundeM > 0 ? () => setze({ rundeM: laengeWeniger(aktuell.current.rundeM) }) : undefined}
      mehr={anders(laengeMehr(stand.rundeM), stand.rundeM, () => setze({ rundeM: laengeMehr(aktuell.current.rundeM) }))}
      onEingabe={setzeLaenge}
    />
  );
  const spendenlauf = format === 'spendenlauf';
  // Spendenlauf: Die Erklärung zur Laufzeit steht schon unter der Auswahl „Wie lange wird gelaufen?“
  const laufzeitHinweis = spendenlauf ? undefined : tx.feld.laufzeit.hinweis;
  const feldMinuten = (
    <ZahlFeld
      titel={tx.feld.laufzeit.titel} text={String(stand.minuten)} einheit={tx.feld.einheit.min} hinweis={laufzeitHinweis}
      weniger={anders(stufe(stand.minuten, g.minuten.weite, -1, g.minuten.ab, g.minuten.max), stand.minuten, () => setze({ minuten: stufe(aktuell.current.minuten, g.minuten.weite, -1, g.minuten.ab, g.minuten.max) }))}
      mehr={anders(stufe(stand.minuten, g.minuten.weite, 1, g.minuten.ab, g.minuten.max), stand.minuten, () => setze({ minuten: stufe(aktuell.current.minuten, g.minuten.weite, 1, g.minuten.ab, g.minuten.max) }))}
      onEingabe={text => { const n = leseGanz(text); if (n !== null) setze({ minuten: zwischen(n, g.minuten.min, g.minuten.max) }); }}
    />
  );
  const feldLimit = (
    <ZahlFeld
      titel={tx.feld.limit.titel} text={fmtLimit(stand.limitSek)} einheit={tx.feld.einheit.min} hinweis={tx.feld.limit.hinweis} dezimal
      weniger={anders(stufe(stand.limitSek, g.limit.weite, -1, g.limit.ab, g.limit.max), stand.limitSek, () => setze({ limitSek: stufe(aktuell.current.limitSek, g.limit.weite, -1, g.limit.ab, g.limit.max) }))}
      mehr={anders(stufe(stand.limitSek, g.limit.weite, 1, g.limit.ab, g.limit.max), stand.limitSek, () => setze({ limitSek: stufe(aktuell.current.limitSek, g.limit.weite, 1, g.limit.ab, g.limit.max) }))}
      onEingabe={text => { const n = leseLimit(text); if (n !== null) setze({ limitSek: zwischen(n, g.limit.min, g.limit.max) }); }}
    />
  );
  // Last One Standing: Der Startabstand ist das Zeitlimit jeder Runde. Volle Minuten stehen als Zahl da („8“), sonst „7:30“.
  const taktText = stand.limitSek % 60 ? fmtLimit(stand.limitSek) : String(stand.limitSek / 60);
  const feldTakt = (
    <ZahlFeld
      titel={tx.feld.takt.titel} text={taktText} einheit={tx.feld.einheit.min} hinweis={tx.feld.takt.hinweis(stand.limitSek)} dezimal
      weniger={anders(stufe(stand.limitSek, g.takt.weite, -1, g.takt.ab, g.takt.max), stand.limitSek, () => setze({ limitSek: stufe(aktuell.current.limitSek, g.takt.weite, -1, g.takt.ab, g.takt.max) }))}
      mehr={anders(stufe(stand.limitSek, g.takt.weite, 1, g.takt.ab, g.takt.max), stand.limitSek, () => setze({ limitSek: stufe(aktuell.current.limitSek, g.takt.weite, 1, g.takt.ab, g.takt.max) }))}
      onEingabe={text => { const n = leseLimit(text); if (n !== null) setze({ limitSek: zwischen(n, g.takt.min, g.takt.max) }); }}
    />
  );
  const feldKuerzer = (
    <ZahlFeld
      titel={tx.feld.kuerzer.titel} text={String(stand.kuerzerSek)} einheit={tx.feld.einheit.s} hinweis={tx.feld.kuerzer.hinweis}
      weniger={anders(stufe(stand.kuerzerSek, g.kuerzer.weite, -1, g.kuerzer.ab, g.kuerzer.max), stand.kuerzerSek, () => setze({ kuerzerSek: stufe(aktuell.current.kuerzerSek, g.kuerzer.weite, -1, g.kuerzer.ab, g.kuerzer.max) }))}
      mehr={anders(stufe(stand.kuerzerSek, g.kuerzer.weite, 1, g.kuerzer.ab, g.kuerzer.max), stand.kuerzerSek, () => setze({ kuerzerSek: stufe(aktuell.current.kuerzerSek, g.kuerzer.weite, 1, g.kuerzer.ab, g.kuerzer.max) }))}
      onEingabe={text => { const n = leseGanz(text.replace(/\s*s$/i, '')); if (n !== null) setze({ kuerzerSek: zwischen(n, g.kuerzer.min, g.kuerzer.max) }); }}
    />
  );
  // Schätzlauf mit „Gleiche Zielzeit für alle“: die Zielzeit in Minuten und Sekunden
  const zz = g.zielzeit;
  const leseZielzeit = (text: string): number | null => parseZeit(text.trim().replace(/\s*min(:sek)?$/i, ''));
  const feldZielzeit = (
    <ZahlFeld
      titel={tx.feld.zielzeit.titel} text={fmtLimit(stand.zielzeitSek)} einheit={tx.feld.einheit.minSek} hinweis={tx.feld.zielzeit.hinweis} dezimal
      weniger={anders(stufe(stand.zielzeitSek, zz.weite, -1, zz.ab, zz.max), stand.zielzeitSek, () => setze({ zielzeitSek: stufe(aktuell.current.zielzeitSek, zz.weite, -1, zz.ab, zz.max) }))}
      mehr={anders(stufe(stand.zielzeitSek, zz.weite, 1, zz.ab, zz.max), stand.zielzeitSek, () => setze({ zielzeitSek: stufe(aktuell.current.zielzeitSek, zz.weite, 1, zz.ab, zz.max) }))}
      onEingabe={text => { const n = leseZielzeit(text); if (n !== null) setze({ zielzeitSek: zwischen(n, zz.min, zz.max) }); }}
    />
  );

  // Spendenlauf: freiwilliges Spendenziel in ganzen Euro; leer oder 0 heißt „kein Ziel“
  const tz = t.spendenlauf.anlegen.ziel;
  const leseZiel = (text: string): number | null => { const s = text.trim().replace(/\s*€$/, '').replace(/\./g, ''); return s === '' || s === tz.ohne ? 0 : leseGanz(s); };
  const zielText = stand.zielEuro > 0 ? String(stand.zielEuro) : tz.ohne;
  const feldZiel = (
    <ZahlFeld
      titel={tz.titel} text={zielText} einheit={tz.einheit} hinweis={tz.hinweis}
      weniger={stand.zielEuro > 0 ? () => setze({ zielEuro: Math.max(0, stufe(aktuell.current.zielEuro, g.ziel.weite, -1, 0, g.ziel.max)) }) : undefined}
      mehr={stand.zielEuro < g.ziel.max ? () => setze({ zielEuro: stufe(aktuell.current.zielEuro, g.ziel.weite, 1, 0, g.ziel.max) }) : undefined}
      onEingabe={text => { const n = leseZiel(text); if (n !== null) setze({ zielEuro: zwischen(n, 0, g.ziel.max) }); }}
    />
  );

  /* Dieselben Angaben als schlichte Felder mit Einheit (Event-Einstellungen: ohne − und +) */
  const eingaben = {
    zielzeit: {
      titel: tx.feld.zielzeit.titel, hinweis: tx.feld.zielzeit.hinweis as string | undefined, text: fmtLimit(stand.zielzeitSek), einheit: tx.feld.einheit.minSek,
      onEingabe: (text: string) => { const n = leseZielzeit(text); if (n !== null) setze({ zielzeitSek: zwischen(n, zz.min, zz.max) }); }
    },
    strecke: {
      titel: tx.feld.strecke.titel, hinweis: (format === 'schaetzlauf' ? tx.feld.strecke.hinweisSchaetzlauf : tx.feld.strecke.hinweis) as string | undefined,
      text: inKm ? tx.feld.kilometer(stand.streckeM / 1000) : String(stand.streckeM), einheit: inKm ? tx.feld.einheit.km : tx.feld.einheit.m,
      onEingabe: (text: string) => { const n = leseLaenge(text, inKm ? 'km' : 'm'); if (n !== null) setze({ streckeM: zwischen(n, g.strecke.min, g.strecke.max) }); }
    },
    runde: {
      titel: tx.feld.runde.titel, hinweis: undefined as string | undefined, text: String(stand.rundeM), einheit: tx.feld.einheit.m,
      onEingabe: (text: string) => { const n = leseLaenge(text, 'm'); if (n !== null) setze({ rundeM: zwischen(n, g.runde.min, g.runde.max) }); }
    },
    anzahl: {
      titel: tx.feld.anzahl.titel, hinweis: (paceUp ? tx.feld.anzahl.hinweisPaceUp : undefined) as string | undefined, text: String(stand.anzahl), einheit: tx.feld.einheit.runden(stand.anzahl),
      onEingabe: (text: string) => { const n = leseGanz(text); if (n !== null) setze({ anzahl: zwischen(n, anzahlMin, g.anzahl.max) }); }
    },
    ziel: {
      titel: tz.titel, hinweis: tz.hinweis as string | undefined, text: stand.zielEuro > 0 ? String(stand.zielEuro) : '', einheit: tz.einheit,
      onEingabe: (text: string) => { const n = leseZiel(text); if (n !== null) setze({ zielEuro: zwischen(n, 0, g.ziel.max) }); }
    },
    minuten: {
      titel: tx.feld.laufzeit.titel, hinweis: laufzeitHinweis as string | undefined, text: String(stand.minuten), einheit: tx.feld.einheit.min,
      onEingabe: (text: string) => { const n = leseGanz(text); if (n !== null) setze({ minuten: zwischen(n, g.minuten.min, g.minuten.max) }); }
    },
    limit: {
      titel: tx.feld.limit.titel, hinweis: tx.feld.limit.hinweis as string | undefined, text: fmtLimit(stand.limitSek), einheit: tx.feld.einheit.min,
      onEingabe: (text: string) => { const n = leseLimit(text); if (n !== null) setze({ limitSek: zwischen(n, g.limit.min, g.limit.max) }); }
    },
    takt: {
      titel: tx.feld.takt.titel, hinweis: tx.feld.takt.hinweis(stand.limitSek) as string | undefined, text: taktText, einheit: tx.feld.einheit.min,
      onEingabe: (text: string) => { const n = leseLimit(text); if (n !== null) setze({ limitSek: zwischen(n, g.takt.min, g.takt.max) }); }
    },
    laenge: { titel: tl.titel[stand.einheit], hinweis: tl.hinweis as string | undefined, text: stand.rundeM > 0 ? String(stand.rundeM) : '', einheit: tx.feld.einheit.m, onEingabe: setzeLaenge },
    kuerzer: {
      titel: tx.feld.kuerzer.titel, hinweis: tx.feld.kuerzer.hinweis as string | undefined, text: String(stand.kuerzerSek), einheit: tx.feld.einheit.s,
      onEingabe: (text: string) => { const n = leseGanz(text.replace(/\s*s$/i, '')); if (n !== null) setze({ kuerzerSek: zwischen(n, g.kuerzer.min, g.kuerzer.max) }); }
    }
  };

  /* Kennzahl und Regel in einem Satz */
  const paceRace = format === 'pace-race';
  const klassisch = format === 'klassisch';
  const los = format === 'last-one-standing';
  const schaetzlauf = format === 'schaetzlauf';
  const stoppuhr = format === 'stoppuhr';
  const sp = t.spendenlauf.anlegen.regel;
  const regelOhneStart: { kennzahl: string; name: string; text: string; zusatz?: string } = stoppuhr
    ? (stand.startart === 'einzeln' ? t.stoppuhr.anlegen.regelEinzeln : t.stoppuhr.anlegen.regel)
    : spendenlauf
    ? (stand.dauer === 'fest'
        ? { kennzahl: sp.fest.kennzahl(stand.minuten), name: sp.fest.name, text: sp.text(stand.rundeM) }
        : { kennzahl: sp.offen.kennzahl, name: sp.offen.name, text: sp.text(stand.rundeM) })
    : schaetzlauf
    ? (stand.schaetzung === 'gemeinsam'
        ? { kennzahl: tx.regel.schaetzlauf.gemeinsam.kennzahl(fmtLimit(stand.zielzeitSek)), name: tx.regel.schaetzlauf.gemeinsam.name, text: tx.regel.schaetzlauf.gemeinsam.text(stand.streckeM, fmtLimit(stand.zielzeitSek)) }
        : { kennzahl: tx.regel.schaetzlauf.eigene.kennzahl(stand.streckeM), name: tx.regel.schaetzlauf.eigene.name, text: tx.regel.schaetzlauf.eigene.text })
    : los
    ? {
        kennzahl: tx.regel.los.kennzahl(fmtLimit(stand.limitSek)), name: tx.regel.los.name, text: tx.regel.los.text(stand.rundeM, stand.limitSek),
        zusatz: tx.regel.los.tempo(fmtPace(stand.limitSek, stand.rundeM / 1000))
      }
    : paceRace
    ? {
        kennzahl: tx.regel.paceRace.kennzahl(fmtLimit(stand.limitSek)), name: tx.regel.paceRace.name, text: tx.regel.paceRace.text(stand.rundeM, fmtLimit(stand.limitSek), stand.kuerzerSek),
        zusatz: tx.regel.paceRace.tempo(fmtPace(stand.limitSek, stand.rundeM / 1000))
      }
    : paceUp
    ? { kennzahl: tx.regel.paceUp.kennzahl(stand.rundeM, stand.anzahl), name: tx.regel.paceUp.name, text: tx.regel.paceUp.text(stand.rundeM, stand.anzahl) }
    : stand.art === 'strecke'
      ? { kennzahl: tx.regel.strecke.kennzahl(stand.streckeM), name: tx.regel.strecke.name, text: tx.regel.strecke.text }
      : stand.art === 'runden'
        ? { kennzahl: tx.regel.runden.kennzahl(stand.rundeM, stand.anzahl), name: tx.regel.runden.name, text: tx.regel.runden.text(stand.rundeM, stand.anzahl) }
        : { kennzahl: tx.regel.zeit.kennzahl(stand.minuten), name: tx.regel.zeit.name, text: tx.regel.zeit.text(stand.rundeM) };
  // Wellen- und Einzelstart: wie gestartet und was gewertet wird. Bei einer Strecke ersetzt das „Alle starten gemeinsam …“.
  const mitStart = klassisch || schaetzlauf || spendenlauf;
  const ohneEinzeln = mitFesterZeit(stand, format);
  const startart: Startart = mitStart ? stand.startart : 'gemeinsam';
  const abstandSek = startart === 'wellen' ? stand.wellenMin * 60 : stand.einzelnSek;
  const startRegel = startart === 'gemeinsam' ? null
    : startart === 'einzeln' ? tx.start.regel.einzeln(stand.startAuto, abstandSek)
    : ohneEinzeln ? tx.start.regel.wellenZeit(stand.startAuto, abstandSek) : tx.start.regel.wellen(stand.startAuto, abstandSek);
  const regel = !startRegel ? regelOhneStart
    : klassisch && stand.art === 'strecke' ? { ...regelOhneStart, text: startRegel }
    : klassisch && stand.art === 'runden' ? { ...regelOhneStart, text: `${tx.regel.runden.kurz(stand.rundeM, stand.anzahl)} ${startRegel}` }
    : { ...regelOhneStart, text: `${regelOhneStart.text} ${startRegel}` };
  const startWahl = (gesperrt?: boolean) => mitStart
    ? <StartWahl stand={stand} ohneEinzeln={ohneEinzeln} gesperrt={gesperrt} onWahl={setze} />
    : stoppuhr ? <StoppuhrStartWahl wert={stand.startart} gesperrt={gesperrt} onWahl={neu => setze({ startart: neu })} />
    : null;

  /* Optionen: zuerst die Extras des Formats, dann die allgemeinen */
  const optionen = optionenVon(lauf);
  const option = (name: keyof Optionen & SchalterName): Schalter => ({ name, an: optionen[name], schalte: () => void speichere(() => speicher.optionenAendern(id, { [name]: !optionen[name] })) });
  // Scansperre und Sicherheitsnachfrage erscheinen als ein Schalter; die Grenzwerte bleiben je Erfassungsart verschieden.
  const hinweiseAn = lauf.regeln.nachfrage || lauf.regeln.scansperre;
  const hinweise: Schalter = { name: 'hinweise', an: hinweiseAn, schalte: () => void speichere(() => speicher.regelnAendern(id, { nachfrage: !hinweiseAn, scansperre: !hinweiseAn })) };
  const gleichstand: Gleichstand = lauf.regeln.gleichstand ?? 'ueberspringen';
  // Last One Standing: „Nächste Runde automatisch starten“ gehört zu den Regeln des Laufs, steht aber bei den Schaltern
  const autoStart: Schalter = { name: 'autoStart', an: lauf.regeln.autoStart, schalte: () => void speichere(() => speicher.regelnAendern(id, { autoStart: !lauf.regeln.autoStart })) };
  const schalter: Schalter[] = [
    ...(los ? [autoStart] : []),
    ...(paceUp ? [option('vorlaeufig')] : klassisch && stand.art === 'runden' ? [option('glocke')] : []),
    // Stoppuhr: kein „Hinweis bei zu schnellen Zeiten“ – die Grenzwerte sind fürs Laufen gemacht (Michi, 30.12.2026)
    option('countdown'), option('toene'), ...(stoppuhr ? [] : [hinweise]),
    option('scanner')
  ];

  return {
    stand, aktuell, setze, speichere, paceUp, paceRace, klassisch, los, schaetzlauf, spendenlauf, stoppuhr, format, regel, schalter, gleichstand,
    /** ohne Plätze gibt es keine Regel für Gleichstände (Spendenlauf, Stoppuhr) */
    ohnePlaetze: spendenlauf || stoppuhr,
    /** „Wie wird gestartet?“ (Classic Race, Schätzlauf, Spendenlauf; Stoppuhr: nur gemeinsam oder einzeln; sonst nichts) */
    startWahl, startart,
    /** feste Regeln des Formats als Zeilen (Name, Wert), nicht einstellbar */
    fest: (paceRace ? tx.optionen.fest['pace-race'] : paceUp ? tx.optionen.fest['pace-up'] : los ? tx.optionen.fest['last-one-standing'] : []) as readonly (readonly [string, string])[],
    /** Pace Race: Limit und nötiges Tempo der ersten acht Runden */
    verlauf: paceRace ? <LimitVerlauf rundeM={stand.rundeM} limitSek={stand.limitSek} kuerzerSek={stand.kuerzerSek} /> : null,
    setzeGleichstand: (g: Gleichstand) => void speichere(() => speicher.regelnAendern(id, { gleichstand: g })),
    felder: { strecke: feldStrecke, runde: feldRunde, anzahl: feldAnzahl, minuten: feldMinuten, limit: feldLimit, takt: feldTakt, kuerzer: feldKuerzer, zielzeit: feldZielzeit, ziel: feldZiel, laenge: feldLaenge }, eingaben
  };
}
