/*
  Rennleitung eines Events (Reiter „Race Control“): je nach Stand „Rennen bereit“, Race Control, Pause zwischen
  den Runden oder Rennende. Hier laufen alle Eingaben zusammen: Jede Erfassung wird sofort gespeichert, Töne und
  Hinweise folgen aus dem Ergebnis der Rennlogik.
*/
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { useApp } from '../../app/kontext';
import { zaehlePunkt } from '../../app/messung';
import { istNeustart } from '../../app/neustart';
import { useScanner } from '../../app/scanner';
import { aufloesung, setzeZeitenSichtbar, useZeitenSichtbar } from '../../app/schaetzlauf';
import { mitStartCountdown, wartet as wartetNoch, wellenAnzeige, welleFuer } from '../../app/startanzeige';
import { spieleTon } from '../../app/ton';
import type { Ton } from '../../app/ton';
import { useEvent } from '../../app/useEvent';
import { uhrzeit, useRennenSicht, useUhr } from '../../app/useRennen';
import { useWachhalten } from '../../app/wachhalten';
import type { RennenSicht } from '../../app/useRennen';
import { wegZu } from '../../app/weg';
import type { Schritt } from '../../app/weg';
import { dateiName } from '../../app/datei';
import { startnummern, startnummerVon } from '../../app/druck';
import { startnummernPdf } from '../../app/startnummerBild';
import { formatFarbeJetzt } from '../../app/urkundeBild';
import type { EventDaten, Teilnahme } from '../../daten';
import { KnopfLink, useMeldung } from '../../design/bausteine';
import { aufloesungVon, ausfuehren, eingabeFuer, findeNummer, fmtLimit, fmtZeit, leseScan, mitAusscheiden, naechsteAutomatik, rundenSoll, sek, startartVon, startAutomatisch, startetUm, takt, wartetAmStart, wertung, wertungsart, zustand, mitDurchfahrten } from '../../rennlogik';
import type { Ausgang, Quelle } from '../../rennlogik';
import { t } from '../../texte/de';
import { startnummernBoegen, useDruck } from '../druck/drucker';
import { Countdown } from './Countdown';
import { EventRahmen } from './EventRahmen';
import { Hinweiskarte } from './Hinweiskarte';
import { Korrektur } from './Korrektur';
import { Leaderboard } from './Leaderboard';
import { Zieleingabe } from './Nummernfenster';
import type { Eingabeart } from './Nummernfenster';
import { RaceControl } from './RaceControl';
import { RennenBeendet } from './RennenBeendet';
import { StoppuhrUebersicht } from './StoppuhrUebersicht';
import { RennenBereit } from './RennenBereit';
import { RundenPause } from './RundenPause';
import { AlleImZiel } from './Schaetzlauf';

const tx = t.rennen;
const tw = t.startarten.rennen;
/** Wellenstart von Hand: So lange zählt der Zeit-Kasten herunter, bevor die Welle startet (wie der Rennstart: 3, 2, 1). */
const WELLEN_COUNTDOWN_MS = 3000;
/** Schutz vor Doppeltipp: So lange nach dem Start einer Welle startet der Knopf (jetzt „Welle 3 starten“) nicht schon die nächste. */
const WELLEN_SPERRE_MS = 2000;
/** Einzelstart: So lange nach einem „▸ Start“ nimmt der Knopf der nachgerückten Person keinen Tipp an. */
const PERSON_SPERRE_MS = 1000;
/** Start im Takt: Bis zu dieser Verspätung erklingt noch das Startsignal; später wäre es irreführend (die Runde läuft schon). */
const START_SIGNAL_BIS_MS = 2000;
/** Einzelstart mit Countdown: Ein Ton (3, 2, 1), der so viel zu spät käme (Gerät war gesperrt, Seite neu geladen), entfällt. */
const TICK_BIS_MS = 300;
/** Einzelstart mit Countdown: So lange nach dem Tipp, der den Countdown startet, bricht ein weiterer Tipp ihn nicht ab (Doppeltipp). */
const ABBRUCH_SPERRE_MS = 500;

export function Rennleitung({ id, reiter = 'race-control' }: { id: string; reiter?: 'race-control' | 'leaderboard' }) {
  const { stand, neuLaden } = useEvent(id);
  // Ein Event, das noch im Assistenten steckt, geht dort weiter.
  const schritt = stand.art === 'da' && !stand.daten.protokoll.length ? stand.daten.event.vorbereitung : undefined;
  useEffect(() => { if (schritt) window.location.replace(wegZu.anlegen(id, schritt as Schritt)); }, [schritt, id]);
  useEffect(() => { if (stand.art === 'nicht-lesbar') window.location.replace(wegZu.eventEinstellungen(id)); }, [stand.art, id]);

  if (stand.art === 'laedt' || schritt || stand.art === 'nicht-lesbar') return null;
  if (stand.art === 'fehlt') {
    return (
      <main className="seite schmal">
        <h1 className="t-titel">{t.event.nichtGefunden.titel}</h1>
        <p className="t-text">{t.event.nichtGefunden.text}</p>
        <div><KnopfLink href={wegZu.events}>{t.app.zurueck}</KnopfLink></div>
      </main>
    );
  }
  return <Leitung daten={stand.daten} neuLaden={neuLaden} reiter={reiter} />;
}

/** Was die Ansichten der Rennleitung gemeinsam brauchen. */
export interface Leitstand {
  s: RennenSicht;
  jetzt: number;
  /**
   * Zieleinlauf erfassen (Antippen, Nummer, Scan). Der Zeitpunkt ist der Moment des Aufrufs.
   * Einzelstart: Für eine wartende Person ist es ihr Start – mit Countdown, wenn er im Event eingeschaltet ist
   * (`sofort`: ohne); ein Tipp während des Countdowns bricht ihn ab.
   */
  erfasse: (teilnehmer: string, quelle: Quelle, sofort?: boolean) => Promise<Ausgang>;
  /** Rennen bzw. nächste Runde starten – mit Countdown, wenn er für das Event eingeschaltet ist. */
  starte: () => void;
  ton: (ton: Ton) => void;
  oeffneNummer: () => void;
  /** Zieleingabe mit der Kamera öffnen (QR-Code der Startnummer). */
  oeffneKamera: () => void;
  /** Korrekturmodus einschalten: Zeiten ändern, umbuchen, löschen – das Rennen läuft dabei weiter. */
  oeffneKorrektur: () => void;
  /** Seite, an der Nummerneingabe und Kamera im Querformat andocken; die Wahl merkt sich das Gerät. */
  wechsleSeite: () => void;
  /** Druckt die Startnummer einer Person (A5 quer auf A4 hoch) – für „gleich drucken“ in der Nachmeldung. */
  druckeStartnummer: (person: Teilnahme) => void;
  /** Dürfen Uhr und gelaufene Zeiten gezeigt werden? Nur beim Schätzlauf je nach Knopf „Zeiten zeigen“, sonst immer. */
  zeiten: boolean;
  /**
   * Wellenstart: die nächste Welle von Hand starten. Mit eingeschaltetem Countdown zählt der Zeit-Kasten 3, 2, 1
   * (die Kacheln bleiben bedienbar); `sofort` startet ohne Countdown („Jetzt starten“).
   */
  starteWelle: (welle: number, sofort?: boolean) => void;
  /** der laufende Countdown einer Welle im Zeit-Kasten: welche Welle und wann sie startet */
  wellenStart: { welle: number; um: number } | null;
  brichWellenStartAb: () => void;
  /**
   * Einzelstart: Diese Person startet („▸ Start“ mit Countdown, wenn er eingeschaltet ist; „▸ Jetzt“ im Takt sofort).
   * Antippen, Nummer und Scan gehen über `erfasse`.
   */
  startePerson: (teilnehmer: string, sofort?: boolean) => void;
  /** Einzelstart mit Countdown: den laufenden Countdown dieser Person abbrechen – sie steht wieder am Start. */
  brichStartAb: (teilnehmer: string) => void;
  /** Einzelstart im Takt: Die Person ist nicht da und rückt ans Ende. */
  ueberspringe: (teilnehmer: string) => void;
}

function Leitung({ daten, neuLaden, reiter }: { daten: EventDaten; neuLaden: () => Promise<void>; reiter: 'race-control' | 'leaderboard' }) {
  const { speicher } = useApp();
  const melde = useMeldung();
  const sicht = useRennenSicht(daten, neuLaden);
  const laeuft = sicht.st.phase === 'laeuft';
  const jetzt = useUhr(laeuft || sicht.st.phase === 'pause');
  // Einzelstart von Hand mit Countdown: Wessen Startsignal noch bevorsteht, steht für alle Ansichten weiter am Start.
  // (Die Sicht wechselt nur, wenn ein Countdown beginnt oder endet – nicht mit jedem Blick auf die Uhr.)
  const zaehlend = laeuft ? Object.entries(sicht.st.gestartet ?? {}).filter(([, um]) => um > jetzt) : [];
  const zaehlMarke = zaehlend.map(([wer, um]) => `${wer}@${um}`).join(' ');
  const s = useMemo(() => (zaehlMarke ? mitStartCountdown(sicht, Math.min(...zaehlMarke.split(' ').map(x => Number(x.slice(x.lastIndexOf('@') + 1)))) - 1) : sicht), [sicht, zaehlMarke]);
  const { st, optionen } = s;
  const regeln = s.rennen.regeln;
  const [countdown, setCountdown] = useState(false);
  const [eingabe, setEingabe] = useState<Eingabeart | null>(null);
  const nummer = eingabe !== null && optionen[eingabe];
  const [korrekturAn, setKorrektur] = useState(false);
  // Schätzlauf: Uhr und Zeiten sind verdeckt, bis „Zeiten zeigen“ eingeschaltet wird (gilt für Race Control und Leaderboard).
  const schaetzlauf = regeln.format === 'schaetzlauf';
  const zeitenAn = useZeitenSichtbar(daten.event.id);
  const zeiten = !schaetzlauf || zeitenAn;
  // Läuft das Rennen nach einer Korrektur wieder, ist die Auflösung hinfällig: Sie beginnt nach dem Ende von vorn.
  const aufgeloest = daten.lauf.aufloesung !== undefined;
  useEffect(() => {
    if (aufgeloest && st.phase !== 'beendet') void speicher.aufloesungSetzen(daten.event.id, null).then(neuLaden).catch(() => undefined);
  }, [aufgeloest, st.phase, speicher, daten.event.id, neuLaden]);
  // Solange das Rennen läuft (auch in der Pause zwischen zwei Runden und im Countdown), bleibt der Bildschirm an.
  useWachhalten(laeuft || st.phase === 'pause' || countdown);
  // Je nach iPad und Haltung sitzt die Kamera links oder rechts: Die Seite der Zieleingabe ist umschaltbar (Standard rechts).
  const [seite, setSeite] = useState<'rechts' | 'links'>('rechts');
  useEffect(() => { void speicher.einstellung<'rechts' | 'links'>('eingabeSeite', 'rechts').then(setSeite).catch(() => undefined); }, [speicher]);
  useEffect(() => {
    if (seite === 'links') document.documentElement.dataset.eingabe = 'links'; else delete document.documentElement.dataset.eingabe;
    return () => { delete document.documentElement.dataset.eingabe; };
  }, [seite]);
  const wechsleSeite = useCallback(() => {
    const neu = seite === 'rechts' ? 'links' : 'rechts';
    setSeite(neu);
    void speicher.einstellungSetzen('eingabeSeite', neu).catch(() => undefined);
  }, [seite, speicher]);
  const stand = reiter === 'leaderboard';
  const korrektur = korrekturAn && st.phase !== 'bereit' && !stand;
  // Nach einem Absturz oder Neuladen mitten im Rennen: deutlicher Hinweis, dass nichts verloren ist
  const [weiter, setWeiter] = useState(() => istNeustart() && (st.phase === 'laeuft' || st.phase === 'pause'));
  useEffect(() => {
    if (!weiter) return;
    const zeit = setTimeout(() => setWeiter(false), 15000);
    return () => clearTimeout(zeit);
  }, [weiter]);

  // Die Bögen stehen hier und nicht im Fenster „Nachmelden“: Sie müssen bleiben, auch wenn das Fenster schon zu ist.
  const { drucke, bereich: druckBereich } = useDruck();
  const druckeStartnummer = useCallback((person: Teilnahme) => {
    const kopf = startnummern(daten).kopf, nummer = startnummerVon(person);
    if (!daten.event.startnummernGedruckt) void speicher.eventAendern(daten.event.id, { startnummernGedruckt: true }).then(neuLaden).catch(() => undefined);
    drucke(startnummernBoegen(kopf, [nummer], 'a5'), {
      name: dateiName(t.druck.startnummern.dateiEine, `${nummer.nummer} ${daten.event.name}`, new Date(), 'pdf'), stand: nummer.id,
      pdf: () => startnummernPdf(kopf, [nummer], 'a5', formatFarbeJetzt(kopf.format))
    });
  }, [drucke, daten, speicher, neuLaden]);

  const ton = useCallback((name: Ton) => { if (optionen.toene) spieleTon(name); }, [optionen.toene]);
  /** Ton nach einem Zieleinlauf, der unmittelbar davor erklang: kurz warten, damit sich die Töne nicht überlagern. */
  const letzterZielton = useRef(0);
  // („Nicht schneller“ dauert etwa eine Sekunde – der Ton zum Rundenende wartet entsprechend länger.)
  // „spaeter“ hängt einen zweiten Ton hinter den ersten (Millisekunden).
  const tonDanach = useCallback((name: Ton, abstand: number, spaeter = 0) => {
    const warte = Math.max(0, abstand - (performance.now() - letzterZielton.current)) + spaeter;
    if (warte) setTimeout(() => ton(name), warte); else ton(name);
  }, [ton]);

  const startart = startartVon(regeln);
  // Einzelstart mit Countdown: wann welcher Ton schon erklungen ist (3, 2, 1, Startsignal) und wann zuletzt ein Countdown angetippt wurde
  const gespielt = useRef(new Set<string>());
  const startGetippt = useRef(new Map<string, number>());
  const signale = useRef<number[]>([]);
  const erfasse = useCallback(async (teilnehmer: string, quelle: Quelle, sofort = false): Promise<Ausgang> => {
    const zeit = Date.now();
    // Wellenstart: Ein Tipp auf eine wartende Kachel zählt nicht und hinterlässt nichts. (Scan und Nummer gehen den
    // gewohnten Weg: Sie werden abgelehnt, stehen aber im Verlauf – so geht auch hier keine Erfassung verloren.)
    if (startart === 'wellen' && quelle === 'tippen' && wartetNoch(s, teilnehmer)) {
      ton('hinweis');
      melde(tw.wartetNoch(s.rennen.teilnehmer.find(x => x.id === teilnehmer)?.name ?? '', welleFuer(s, teilnehmer) ?? 1), true);
      return ausfuehren(s.rennen, { art: 'erfassung', teilnehmer, quelle, zeit }, () => 'vorab');
    }
    // Einzelstart: Für eine wartende Person ist Antippen, Nummer oder Scan ihr Start (design/AENDERUNGEN.md, „Scan und Nummer“).
    // Ist der Countdown im Event eingeschaltet, zählt jeder Start von Hand 3, 2, 1 herunter („Countdown beim Einzelstart
    // von Hand“): Gespeichert wird sofort, mit dem Zeitpunkt des Startsignals – ab dort läuft die Uhr der Person.
    if (quelle === 'tippen' || quelle === 'nummer' || quelle === 'scan') {
      const name = s.rennen.teilnehmer.find(x => x.id === teilnehmer)?.name ?? '';
      // Doppeltipp auf den Start: Der zweite Tipp bricht den gerade begonnenen Countdown nicht gleich wieder ab.
      if (quelle === 'tippen' && zeit - (startGetippt.current.get(teilnehmer) ?? 0) < ABBRUCH_SPERRE_MS) return ausfuehren(s.rennen, { art: 'erfassung', teilnehmer, quelle, zeit }, () => 'vorab');
      if (wartetAmStart(s.rennen, teilnehmer)) {
        const k = eingabeFuer(s.rennen, teilnehmer, zeit, quelle, optionen.countdown && !sofort);
        // (Stoppuhr: Ein Doppeltipp beim Stoppen startet nicht gleich den nächsten Versuch – dann gibt es kein Startsignal.)
        const geht = ausfuehren(s.rennen, k, () => 'vorab').ok;
        const zaehlt = geht && k.art === 'start' && k.getippt !== undefined;
        if (zaehlt) {
          // Der erste Ton („3“) kommt sofort zum Tipp; 2, 1 und das Startsignal folgen aus dem gespeicherten Zeitpunkt.
          startGetippt.current.set(teilnehmer, zeit);
          signale.current = [...signale.current.filter(um => um > zeit - PERSON_SPERRE_MS), k.zeit];
          gespielt.current.add(`${teilnehmer}@${k.zeit}/3`);
          ton('countdown');
        } else ton(geht ? 'start' : 'hinweis');
        const a = await s.eingabe(k);
        if (!a.ok) melde(tx.nichtGezaehlt(name, tx.grund[a.grund] ?? tx.grundSonst), true);
        else if (!zaehlt) melde(tw.einzeln.gestartet(name));
        return a;
      }
      // Ein Tipp während des Countdowns bricht ab: Die Person steht wieder am Start. (Nummer und Scan gehen den
      // gewohnten Weg: nicht gezählt, aber im Verlauf.)
      const um = startetUm(s.rennen, teilnehmer, zeit);
      if (um !== null && quelle === 'tippen') {
        for (const n of [2, 1, 0]) gespielt.current.add(`${teilnehmer}@${um}/${n}`);
        const a = await s.eingabe(eingabeFuer(s.rennen, teilnehmer, zeit, quelle));
        melde(a.ok ? tw.einzeln.abgebrochen(name) : tx.grund[a.grund] ?? tx.grundSonst, !a.ok);
        return a;
      }
    }
    // Der Ton kommt sofort zur Eingabe, nicht erst nach dem Speichern: Was die Erfassung ergibt, steht mit
    // derselben Rechnung und demselben Zeitpunkt schon vorher fest.
    const vorab = ausfuehren(s.rennen, { art: 'erfassung', teilnehmer, quelle, zeit }, () => 'vorab');
    // Pace Up: war die Runde nicht schneller als die eigene davor, erklingt „Nicht schneller“ statt „Im Ziel“.
    const nichtSchneller = vorab.ok && regeln.format === 'pace-up'
      && wertung(vorab.rennen).zeilen.find(r => r.teilnehmer.id === teilnehmer)?.abschnitte[vorab.runde ?? 0]?.vergleich === 'nicht-schneller';
    ton(!vorab.ok ? 'hinweis' : nichtSchneller ? 'langsamer' : 'ziel');
    if (vorab.ok) letzterZielton.current = performance.now() + (nichtSchneller ? 650 : 0);
    const a = await s.eingabe({ art: 'erfassung', teilnehmer, quelle, zeit });
    const p = s.rennen.teilnehmer.find(x => x.id === teilnehmer);
    const name = p?.name ?? '';
    if (a.ok) {
      const c = tx.control;
      if (regeln.format === 'stoppuhr') {
        // Stoppuhr: „Mia · Runde 3 · 1:40“ – gezählt im laufenden Durchgang
        const zeiten = wertung(a.rennen).zeilen.find(r => r.teilnehmer.id === teilnehmer)?.abschnitte ?? [];
        const d = zeiten[a.runde ?? 0]?.durchgang;
        melde(c.erfasst(name, t.stoppuhr.rennen.erfasst(regeln.einheit ?? 'runden', zeiten.filter(x => x?.durchgang === d).length, fmtLimit(a.sek ?? 0, aufloesungVon(regeln)))));
      } else if (!mitDurchfahrten(regeln.format)) {
        melde(c.erfasst(name, c.erfasstRunde((a.runde ?? 0) + 1, fmtZeit(a.sek))));
      } else if (!zeiten) {
        // Schätzlauf mit verdeckten Zeiten: Die Meldung nennt keine Zeit.
        melde(c.erfasst(name, t.schaetzlauf.control.imZielOhneZeit));
      } else {
        const soll = rundenSoll(regeln);
        // Glocke, wenn die führende Person in die letzte Runde geht (wie in App 2.1)
        const anderswo = Object.entries(zustand(a.rennen).durchfahrten).some(([wer, sp]) => wer !== teilnehmer && sp.length >= soll - 1);
        const letzteRunde = Number.isFinite(soll) && soll > 1 && a.runde === soll - 2;
        if (letzteRunde && !anderswo && optionen.glocke) tonDanach('glocke', 450);
        const aufl = aufloesungVon(regeln);
        const text = a.imZiel ? c.erfasstZiel(fmtZeit(a.gesamt, aufl)) : wertungsart(regeln) === 'strecke' ? c.erfasstZiel(fmtZeit(a.gesamt, aufl)) : c.erfasstRunde((a.runde ?? 0) + 1, fmtZeit(a.sek, aufl)) + (letzteRunde ? ' · ' + c.letzteRunde : '');
        melde(c.erfasst(name, text));
      }
    } else if (!a.offen && a.grund !== 'schon-offen') { // noch einmal zu früh erfasst: Der offene Hinweis der Person zählt mit
      // Offene Erfassungen zeigt die Hinweiskarte; alles andere wird kurz gemeldet. Nichts geht verloren: Der Eintrag steht im Verlauf.
      melde(tx.nichtGezaehlt(name || tx.nummer.unbekannt, tx.grund[a.grund] ?? tx.grundSonst), true);
    }
    return a;
  }, [s, regeln, startart, optionen.glocke, optionen.countdown, ton, tonDanach, melde, zeiten]);

  // Start: Der Zeitpunkt ist der Moment, in dem der Countdown bei 0 ankommt (bzw. der Tipp ohne Countdown).
  // Das Startsignal erklingt in diesem Moment, gespeichert wird gleich danach.
  const starteJetzt = useCallback(async () => {
    const zeit = Date.now();
    ton('start');
    // Schätzlauf: Jedes Rennen startet mit verdeckten Zeiten.
    setzeZeitenSichtbar(s.id, false);
    welleGesperrtBis.current = zeit + WELLEN_SPERRE_MS;
    const a = await s.eingabe({ art: 'start', zeit });
    if (!a.ok) melde(a.grund === 'keine-teilnehmer' || a.grund === 'keine-aktiven' ? tx.bereit.keinStart : tx.grund[a.grund] ?? tx.grundSonst, true);
    // Stoppuhr: Jeder weitere Start ist ein neuer Durchgang
    else if (s.rennen.regeln.format === 'stoppuhr' && (a.runde ?? 0) > 0) melde(t.stoppuhr.rennen.neuerDurchgang.gestartet((a.runde ?? 0) + 1));
  }, [s, ton, melde]);
  // Einzelstart von Hand: „Start öffnen“ eröffnet das Rennen ohne Countdown und ohne Signal – noch läuft keine Uhr,
  // die erste startet mit dem ersten „▸ Start“.
  const oeffneStart = useCallback(async () => {
    setzeZeitenSichtbar(s.id, false);
    const a = await s.eingabe({ art: 'start', zeit: Date.now() });
    if (!a.ok) melde(a.grund === 'keine-teilnehmer' || a.grund === 'keine-aktiven' ? tx.bereit.keinStart : tx.grund[a.grund] ?? tx.grundSonst, true);
  }, [s, melde]);
  const starte = useCallback(() => {
    if (!s.rennen.teilnehmer.some(p => !s.z.dns[p.id])) { melde(tx.bereit.keinStart, true); return; }
    if (startart === 'einzeln' && !startAutomatisch(regeln)) void oeffneStart();
    else if (optionen.countdown) setCountdown(true); else void starteJetzt();
  }, [s, regeln, startart, optionen.countdown, starteJetzt, oeffneStart, melde]);
  // „▸ Start“ in der Spalte „Am Start“: Nach einem Start rückt die nächste Person unter den Finger – ein Doppeltipp startet sie nicht mit.
  const personGesperrtBis = useRef(0);
  // (Mit Countdown rückt sie erst mit dem Startsignal nach: Die Sperre gilt dann in der Sekunde danach.)
  const startePerson = useCallback((teilnehmer: string, sofort = false) => {
    const nun = Date.now();
    if (nun < personGesperrtBis.current || signale.current.some(um => nun >= um && nun < um + PERSON_SPERRE_MS)) return;
    if (!optionen.countdown || sofort) personGesperrtBis.current = nun + PERSON_SPERRE_MS;
    void erfasse(teilnehmer, 'tippen', sofort);
  }, [erfasse, optionen.countdown]);
  // „Abbrechen“ in der Zeile der Person: derselbe Weg wie ein Tipp auf ihre Kachel.
  const brichStartAb = useCallback((teilnehmer: string) => {
    if (startetUm(s.rennen, teilnehmer, Date.now()) !== null) void erfasse(teilnehmer, 'tippen');
  }, [s, erfasse]);
  // Einzelstart mit Countdown: 2, 1 und das Startsignal – aus dem gespeicherten Zeitpunkt, also auch nach dem Neuladen
  // und für mehrere Personen nebeneinander. Was zu spät käme (Gerät gesperrt), entfällt.
  const spiele = useRef((_wer: string, _um: number, _n: number) => {});
  spiele.current = (wer, um, n) => {
    const marke = `${wer}@${um}/${n}`;
    // (abgebrochen oder zurückgenommen: Der Start gilt nicht mehr)
    if (gespielt.current.has(marke) || !laeuft || sicht.st.gestartet?.[wer] !== um) return;
    gespielt.current.add(marke);
    const spaet = Date.now() - (um - n * 1000);
    if (n > 0) { if (spaet < TICK_BIS_MS) ton('countdown'); return; }
    if (spaet >= START_SIGNAL_BIS_MS) return;
    ton('start');
    melde(tw.einzeln.gestartet(sicht.rennen.teilnehmer.find(x => x.id === wer)?.name ?? ''));
  };
  // Die Töne hängen am gespeicherten Start, nicht an der Anzeige: Schaltet sie im Moment des Startsignals um, erklingt
  // es trotzdem. Nur ein abgebrochener oder zurückgenommener Start nimmt seine ausstehenden Töne mit.
  const tonUhren = useRef(new Map<string, { wer: string; um: number; uhr: ReturnType<typeof setTimeout> }>());
  useEffect(() => {
    const gilt = laeuft ? sicht.st.gestartet ?? {} : {};
    for (const [marke, x] of tonUhren.current) if (gilt[x.wer] !== x.um) { clearTimeout(x.uhr); tonUhren.current.delete(marke); }
    for (const [wer, um] of Object.entries(gilt)) {
      for (const n of [3, 2, 1, 0]) {
        const marke = `${wer}@${um}/${n}`, bis = um - n * 1000 - Date.now();
        if (tonUhren.current.has(marke) || gespielt.current.has(marke) || bis < (n > 0 ? -TICK_BIS_MS : 0)) continue;
        tonUhren.current.set(marke, { wer, um, uhr: setTimeout(() => { tonUhren.current.delete(marke); spiele.current(wer, um, n); }, bis) });
      }
    }
  }, [sicht, laeuft, zaehlMarke]);
  useEffect(() => {
    const uhren = tonUhren.current;
    return () => { for (const x of uhren.values()) clearTimeout(x.uhr); uhren.clear(); };
  }, []);
  const ueberspringe = useCallback(async (teilnehmer: string) => {
    const a = await s.eingabe({ art: 'ueberspringen', teilnehmer });
    const name = s.rennen.teilnehmer.find(x => x.id === teilnehmer)?.name ?? '';
    melde(a.ok ? tw.einzeln.uebersprungen(name) : tx.grund[a.grund] ?? tx.grundSonst, !a.ok);
  }, [s, melde]);

  // Wellenstart von Hand: Der Zeit-Kasten zählt 3, 2, 1 – der Startzeitpunkt ist der geplante Moment, nicht der Tick der Uhr.
  const [wellenStart, setWellenStart] = useState<{ welle: number; um: number } | null>(null);
  const welleGesperrtBis = useRef(0);
  const starteWelleJetzt = useCallback(async (welle: number, zeit: number) => {
    welleGesperrtBis.current = Date.now() + WELLEN_SPERRE_MS;
    ton('start');
    const personen = s.st.wellen?.find(w => w.nr === welle)?.personen.filter(wer => !s.z.dns[wer] && s.z.raus[wer] === undefined).length ?? 0;
    const a = await s.eingabe({ art: 'start', welle, zeit });
    melde(a.ok ? tw.gestartet(welle, personen) : tx.grund[a.grund] ?? tx.grundSonst, !a.ok);
  }, [s, ton, melde]);
  const welleJetzt = useRef(starteWelleJetzt);
  welleJetzt.current = starteWelleJetzt;
  const starteWelle = useCallback((welle: number, sofort = false) => {
    if (Date.now() < welleGesperrtBis.current) return;
    if (optionen.countdown && !sofort) setWellenStart({ welle, um: Date.now() + WELLEN_COUNTDOWN_MS });
    else { setWellenStart(null); void welleJetzt.current(welle, Date.now()); }
  }, [optionen.countdown]);
  useEffect(() => {
    if (!wellenStart) return;
    const uhr = setTimeout(() => { setWellenStart(null); void welleJetzt.current(wellenStart.welle, wellenStart.um); }, Math.max(0, wellenStart.um - Date.now()));
    return () => clearTimeout(uhr);
  }, [wellenStart]);
  // Startet die Welle inzwischen anders (automatisch) oder endet das Rennen, ist der Countdown hinfällig.
  const wartetNochWelle = wellenStart !== null && laeuft && st.wellen?.find(w => w.nr === wellenStart.welle)?.start === null;
  useEffect(() => { if (wellenStart && !wartetNochWelle) setWellenStart(null); }, [wellenStart, wartetNochWelle]);

  // Was die App von selbst auslöst (rennlogik/automatik.ts): Rennende bei fester Zeit, Zielschluss (Pace Race, Last One
  // Standing) und bei Last One Standing der Start der nächsten Runde im Takt – alles nach der Uhr der App. Im Protokoll
  // steht der geplante Zeitpunkt, nicht der Moment, in dem die App es bemerkt: Nach einer Bildschirmsperre oder einem
  // Neuladen wird Schritt für Schritt nachgeholt. Solange eine zurückgehaltene Erfassung offen ist, wartet die Automatik
  // auf die Entscheidung (sie kann die Runde noch retten); neue Erfassungen lehnt die Rennlogik nach dem Limit ohnehin ab.
  const paceRace = mitAusscheiden(regeln.format);
  const tk = takt(s.rennen, jetzt);
  const unterwegs = useRef(false);
  useEffect(() => {
    if (unterwegs.current) return;
    const k = naechsteAutomatik(s.rennen, jetzt);
    if (!k) return;
    unterwegs.current = true;
    const naechste = (st.naechste ?? 0) + 1;
    // Schlägt das Speichern fehl, versucht es der nächste Blick auf die Uhr wieder.
    void s.eingabe(k).then(a => {
      // Startsignal im Moment des Starts. Wird der Start nachgeholt, gibt es keinen Ton, sondern eine Meldung.
      // (Nicht gezählt wird er nur, wenn im selben Moment „Start anhalten“ getippt wurde.)
      if (k.art !== 'start' || !a.ok) return;
      if (jetzt - k.zeit < START_SIGNAL_BIS_MS) ton('start');
      else melde(k.welle !== undefined ? tw.nachgeholt(k.welle, uhrzeit(k.zeit)) : k.teilnehmer !== undefined ? tw.einzeln.nachgeholt(s.rennen.teilnehmer.find(x => x.id === k.teilnehmer)?.name ?? '', uhrzeit(k.zeit)) : tx.los.nachgeholt(naechste, uhrzeit(k.zeit)));
    }).catch(() => undefined).finally(() => { unterwegs.current = false; });
  }, [s, jetzt, st.naechste, ton, melde]);
  // In den letzten 3 Sekunden vor dem Zielschluss tickt der Countdown (design/AENDERUNGEN.md, „Pace Race für die Beta“) –
  // bei Last One Standing genauso vor dem Start im Takt, wenn alle schon zurück sind.
  // Wellen- und Einzelstart: derselbe Countdown vor dem nächsten Start, von Hand (Zeit-Kasten) wie automatisch.
  const tickZiel = paceRace && laeuft ? st.zielschlussUm : st.phase === 'pause' && tk.art === 'geplant' ? tk.um
    : wellenStart ? wellenStart.um : startart !== 'gemeinsam' && laeuft ? st.naechsterStartUm ?? undefined : undefined;
  const getickt = useRef('');
  useEffect(() => {
    if (tickZiel === undefined) return;
    const rest = Math.ceil((tickZiel - jetzt) / 1000);
    if (rest < 1 || rest > 3) return;
    const marke = tickZiel + '/' + rest;
    if (getickt.current === marke) return;
    getickt.current = marke;
    ton('countdown');
  }, [tickZiel, jetzt, ton]);

  // Feste Zeit mit Wellen: Jede Welle hat ihr eigenes Schlusssignal. Das Rennen endet mit dem Schluss der letzten –
  // deren Signal ist der Ton zum Rennende (unten).
  const abgelaufen = laeuft ? (st.wellen ?? []).filter(w => w.endeUm !== undefined && jetzt >= w.endeUm).map(w => w.nr).join(',') : '';
  const abgelaufenVorher = useRef(abgelaufen);
  useEffect(() => {
    const war = abgelaufenVorher.current.split(',');
    abgelaufenVorher.current = abgelaufen;
    const neu = abgelaufen.split(',').filter(nr => nr && !war.includes(nr));
    if (!neu.length) return;
    ton('ende');
    melde(tw.schluss(Number(neu[neu.length - 1])));
  }, [abgelaufen, ton, melde]);

  // Runde abgeschlossen (Pace Up, Pace Race) und Rennende: Der Ton folgt dem Stand des Rennens, gleich aus welchem Grund er wechselt.
  // Pace Race: Scheidet mit der Runde jemand aus, folgt auf „Runde abgeschlossen“ der Ton „Hinweis“.
  const vorher = useRef(st.phase);
  const istProbe = !!daten.event.probe;
  const ausgeschieden = paceRace && st.phase === 'pause' ? s.W.zeilen.some(zeile => zeile.aus?.grund === 'zeit' && zeile.aus.runde === st.runde) : false;
  const startetGleich = st.phase === 'pause' && tk.art === 'faellig';
  useEffect(() => {
    const war = vorher.current;
    vorher.current = st.phase;
    if (war === st.phase || war === 'bereit') return;
    if (st.phase === 'beendet') {
      tonDanach('ende', 450);
      // Reichweitenmessung: ein beendetes Rennen eines eigenen Events; das Proberennen zählt nur beim Start
      if (!istProbe) zaehlePunkt('rennen-beendet', regeln.format);
    } else if (st.phase === 'pause' && war === 'laeuft') {
      // Last One Standing: Startet die nächste Runde im selben Moment, erklingt nur das Startsignal – weder „Runde abgeschlossen“
      // noch der Hinweis „ausgeschieden“ (sonst hinge es vom Tempo des Geräts ab, ob er noch zu hören ist).
      if (startetGleich) return;
      tonDanach('runde', 450);
      if (ausgeschieden) tonDanach('hinweis', 450, 900);
    }
  }, [st.phase, ausgeschieden, startetGleich, tonDanach, istProbe, regeln.format]);

  // Bluetooth-Scanner: nur wenn für das Event eingeschaltet und das Rennen läuft
  useScanner(optionen.scanner && laeuft, roh => {
    const code = leseScan(roh);
    const p = code?.art === 'startnummer' ? findeNummer(s.rennen.teilnehmer, code.nummer) : undefined;
    if (p) void erfasse(p.id, 'scan');
    else { ton('hinweis'); melde(tx.nichtGezaehlt(tx.nummer.unbekannt, tx.nummer.unbekanntText), true); }
  });

  // Eine abgeschaltete Eingabe (Event-Einstellungen → Zieleingabe) gibt es auch im Fenster nicht.
  const fensterOffen = laeuft && eingabe !== null && optionen[eingabe];
  const leit: Leitstand = { s, jetzt, erfasse, starte, ton, oeffneNummer: () => setEingabe('nummer'), oeffneKamera: () => setEingabe('kamera'), oeffneKorrektur: () => setKorrektur(true), wechsleSeite, druckeStartnummer, zeiten,
    starteWelle, wellenStart: wartetNochWelle ? wellenStart : null, brichWellenStartAb: () => setWellenStart(null), startePerson, brichStartAb, ueberspringe: id => void ueberspringe(id) };
  const zieleingabe = fensterOffen && eingabe ? <Zieleingabe leit={leit} art={eingabe} onArt={setEingabe} onSchliessen={() => setEingabe(null)} /> : null;
  const m = tx.marke;
  // Im Korrekturmodus bleiben Stand und Uhr in der oberen Leiste sichtbar (eine Zeile).
  // (Wellenstart: die Uhr der zuletzt gestarteten Welle, wie groß in Race Control)
  // (Stoppuhr: die Uhr des laufenden Durchgangs)
  const stoppuhr = regeln.format === 'stoppuhr';
  const tsu = t.stoppuhr.rennen.marke;
  const beginn = stoppuhr ? st.durchgaenge?.at(-1) ?? s.z.start : mitDurchfahrten(regeln.format) ? wellenAnzeige(s, jetzt)?.aktuell?.start ?? s.z.start : s.z.runden[s.z.runden.length - 1]?.start;
  const laufzeit = fmtZeit(Math.max(0, sek(jetzt - (beginn ?? jetzt))));
  const u = tx.korrektur.uhr;
  const uhrOben = laeuft && (korrektur || (stand && !mitDurchfahrten(regeln.format)));
  // Schätzlauf nach dem Ende: „Alle im Ziel“, solange noch alles verdeckt ist, dann „Auflösung“
  const stufe = schaetzlauf ? aufloesung(s).stand : 'fertig';
  const alleImZiel = (st.aktive?.length ?? 0) > 0 && (st.aktive ?? []).every(wer => (st.imZiel ?? []).includes(wer));
  const endeMarke = stoppuhr ? tsu.beendet : stufe === 'laeuft' ? t.schaetzlauf.ende.marke.aufloesung : stufe === 'vor' && alleImZiel ? t.schaetzlauf.ende.marke.alle : m.beendet;
  const rechts = (
    <>
      {st.offen.length > 0 && <span className="el-marke gold">{m.offen(st.offen.length)}</span>}
      {optionen.scanner && laeuft && !korrektur && <span className="el-marke gruen"><span />{m.scannerAktiv}</span>}
      {st.phase === 'bereit' && <span className="el-marke">{daten.event.startzeit ? m.geplant(daten.event.startzeit) : m.startbereit}</span>}
      {laeuft && !uhrOben && <span className={'el-marke akzent' + (stand ? ' format' : '')} style={stand ? { '--kennfarbe': `var(--format-${regeln.format})` } as CSSProperties : undefined}><span />{!mitDurchfahrten(regeln.format) ? m.runde((st.runde ?? 0) + 1) : stoppuhr ? tsu.laeuft : m.laeuft}</span>}
      {/* Im Leaderboard und im Korrekturmodus läuft die Uhr in der oberen Leiste mit – außer im Leaderboard des Classic Race: Dort steht sie groß über der Tabelle. */}
      {uhrOben && <span className={'el-marke akzent' + (stand ? ' format' : '')} style={stand ? { '--kennfarbe': `var(--format-${regeln.format})` } as CSSProperties : undefined} role="timer"><span />{!mitDurchfahrten(regeln.format) ? u.runde((st.runde ?? 0) + 1, laufzeit) : stoppuhr ? tsu.uhr(laufzeit) : u.laeuft(laufzeit)}</span>}
      {st.phase === 'pause' && <span className="el-marke">{m.pause}</span>}
      {st.phase === 'beendet' && <span className="el-marke">{endeMarke}</span>}
      {/* Die Leiste fasst zwei Marken: Bei offenen Erfassungen weicht „Korrekturmodus“ – der Hinweis darunter nennt den Modus ohnehin. */}
      {korrektur && st.offen.length === 0 && <span className="el-marke kr-marke-oben">{tx.korrektur.marke}</span>}
    </>
  );

  return (
    <EventRahmen id={s.id} name={daten.event.name} reiter={reiter} rechts={rechts} format={regeln.format} probe={daten.event.probe ? { format: regeln.format, nachNeustart: neuLaden } : undefined}>
      {st.phase === 'bereit' && !stand && <RennenBereit leit={leit} speicher={speicher} />}
      {weiter && (
        <div className="rl-weiter" role="status">
          <span><b>{tx.weiter.titel}</b> {tx.weiter.text}</span>
          <button type="button" aria-label={tx.weiter.schliessen} onClick={() => setWeiter(false)}>✕</button>
        </div>
      )}
      {korrektur && <Korrektur leit={leit} onEnde={() => setKorrektur(false)} />}
      {stand && (stoppuhr ? <StoppuhrUebersicht leit={leit} /> : <Leaderboard leit={leit} />)}
      {/* Pace Race: Die Pause zwischen zwei Runden steht in derselben Ansicht (design/screens/LivePaceRace). */}
      {(laeuft || (paceRace && st.phase === 'pause')) && !korrektur && !stand && <RaceControl leit={leit} fenster={zieleingabe} />}
      {st.phase === 'pause' && !paceRace && !korrektur && !stand && <RundenPause leit={leit} />}
      {st.phase === 'beendet' && !korrektur && !stand && (stufe === 'fertig' ? <RennenBeendet leit={leit} /> : <AlleImZiel leit={leit} />)}
      {/* Im Korrekturmodus stehen offene Erfassungen im Verlauf (und oben als Zahl); die Karte würde die Korrektur verdecken. */}
      {laeuft && !korrektur && st.offen.length > 0 && <Hinweiskarte leit={leit} links={nummer} />}
      {/* In Race Control dockt das Fenster in der Ansicht selbst an (neben Zeit-Kasten und Kacheln, über der unteren Leiste). */}
      {(korrektur || stand) && zieleingabe}
      {countdown && <Countdown leit={leit} onStart={() => void starteJetzt()} onEnde={() => setCountdown(false)} />}
      {druckBereich}
    </EventRahmen>
  );
}
