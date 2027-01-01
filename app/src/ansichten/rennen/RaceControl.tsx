/*
  Race Control (design/screens/RaceControlNeu und iPhoneRaceControlNeu, design/AENDERUNGEN.md „Race Control neu gestaltet“).
  Oben der Zeit-Kasten in einer Zeile: groß die Uhr, daneben Format, Runde und Strecke, der Stand und ein Balken.
  Darunter Suche und Filter, dann die Läufer als Kacheln, die die Fläche füllen: Antippen erfasst den Zieleinlauf im
  Moment des Tipps. Wer im Ziel ist, tritt zurück, springt aber nicht – die Reihenfolge wird nur zwischen den Runden
  neu einsortiert. Unten über die ganze Breite „Zuletzt“ zum direkten Zurücknehmen und die seltenen Aktionen.
  Das Zieleingabe-Fenster dockt auf iPad und Desktop neben Zeit-Kasten und Kacheln an und endet über der unteren Leiste.

  Pace Race: Groß steht die Zeit bis zum Zielschluss, daneben Limit, Tempo und Rundenzeit. Die Pause zwischen zwei
  Runden steht in derselben Ansicht: Abschluss der Runde, „Runde n starten“ mit Limit und Tempo und daneben der Kasten
  „Das Limit wird kürzer“ (in Race Control nur noch hier, nicht mehr neben der laufenden Zeit).

  Last One Standing (Teilpaket 3.1): dieselbe Ansicht ohne den Kasten. Die nächste Runde startet im Takt von selbst:
  Sind alle früher zurück, zählt die Wartezeit groß bis zum Start herunter; „Start anhalten“ übergibt den nächsten Start
  an die Rennleitung (design/AENDERUNGEN.md Nr. 33). Wer schon vor der Runde ausgeschieden ist, ist ausgeblendet und
  lässt sich einblenden.
*/
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { SCHMAL, useMedium } from '../../app/bildschirm';
import { folgeDerRunde } from '../../app/kachelraster';
import { kachelStand, kopfZeile, limitTeile, paceRacePause, zuletztImZiel } from '../../app/rennanzeige';
import type { ZuletztImZiel } from '../../app/rennanzeige';
import { bisSek, eigeneLaufzeit, startsZuletzt, wellenAnzeige } from '../../app/startanzeige';
import type { StartZuletzt } from '../../app/startanzeige';
import { zeitText, zielzeitFuerAlle } from '../../app/schaetzlauf';
import { uhrzeit } from '../../app/useRennen';
import { kachelName } from '../../daten';
import { Dialog, Knopf, useMeldung } from '../../design/bausteine';
import { bisIchBeende, fmtLimit, fmtPace, fmtZeit, kannStartZurueck, limitFuer, mitAusscheiden, nachStartnummer, rundenSoll, sek, startAbstandSek, startartVon, startAutomatisch, takt, wertungsart, mitDurchfahrten } from '../../rennlogik';
import type { Regeln } from '../../rennlogik';
import { t } from '../../texte/de';
import { restzeit } from '../../texte/de/startarten';
import { AmStartSpalte, NaechstesLeiste } from './Einzelstart';
import type { AmStart } from './Einzelstart';
import { BeendenFrage } from './Beenden';
import { Nachmeldung } from './Nachmeldung';
import type { Leitstand } from './Rennleitung';
import { Aktionen, Kachelfeld, Mehr, useGroesse } from './rcTeile';
import { ZeitenKnopf } from './Schaetzlauf';
import { SpendenKacheln } from './Spendenlauf';
import './stoppuhr.css';

const tx = t.rennen.control;
const pr = t.rennen.paceRace;
const lt = t.rennen.los;
const sl = t.schaetzlauf.control;
const tw = t.startarten.rennen;
const te = tw.einzeln;
const su = t.stoppuhr.rennen;
type Filter = 'alle' | 'unterwegs' | 'im-ziel' | 'weiter' | 'raus' | 'wartet';
/** Ein Eintrag der Leiste „Zuletzt“: ein Zieleinlauf oder (Wellen- und Einzelstart) ein Start. */
type Zuletzt = ZuletztImZiel & { start?: StartZuletzt };
/** So viele Runden zeigt der Kasten „Das Limit wird kürzer“. */
const KASTEN_RUNDEN = 8;
/** So weit reicht die Leiste „Zuletzt im Ziel“ zurück. */
const ZULETZT_ANZAHL = 20;
/** Nach so langer Zeit ohne Berührung kehrt die Leiste an den Anfang zurück. */
const ZULETZT_ZURUECK_MS = 10_000;

/**
 * Leiste der letzten Zieleinläufe (design/AENDERUNGEN.md, „Rückmeldungen nach Teilpaket 2.5“): neueste zuerst, seitlich
 * wischbar bis zu den letzten 20. Steht sie am Anfang, rücken neue Zieleinläufe vorne nach. Hat man gewischt, bleibt
 * sie genau stehen – die sichtbaren Einträge verrutschen nicht, auch wenn neue kommen. Sie kehrt erst an den Anfang
 * zurück, wenn man etwa 10 Sekunden nichts berührt hat oder ein Eintrag zurückgenommen wurde.
 */
function ZuletztLeiste({ zuletzt, nimmZurueck, nimmStartZurueck }: { zuletzt: Zuletzt[]; nimmZurueck: (teilnehmer: string, name: string) => Promise<void>; nimmStartZurueck: (start: StartZuletzt) => Promise<void> }) {
  const leiste = useRef<HTMLDivElement>(null);
  /** der erste sichtbare Eintrag und wo er steht – daran wird die Leiste festgehalten */
  const anker = useRef<{ erfassung: string; lage: number } | null>(null);
  const uhr = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Die Leiste gleitet gerade an den Anfang zurück: Bis sie dort ist, wird sie nirgends festgehalten. */
  const kehrtZurueck = useRef(false);

  const merke = useCallback(() => {
    const el = leiste.current;
    if (!el) return;
    if (el.scrollLeft <= 4) { anker.current = null; kehrtZurueck.current = false; return; }
    if (kehrtZurueck.current) return;
    const erster = [...el.children].find(k => (k as HTMLElement).offsetLeft + (k as HTMLElement).offsetWidth > el.scrollLeft + 1) as HTMLElement | undefined;
    anker.current = erster ? { erfassung: erster.dataset.erfassung ?? '', lage: erster.offsetLeft - el.scrollLeft } : null;
  }, []);
  const zumAnfang = useCallback(() => {
    clearTimeout(uhr.current);
    anker.current = null;
    kehrtZurueck.current = (leiste.current?.scrollLeft ?? 0) > 4;
    leiste.current?.scrollTo({ left: 0, behavior: 'smooth' });
  }, []);
  /** Jede Berührung der Leiste verschiebt die Rückkehr zum Anfang um 10 Sekunden. */
  const beruehrt = useCallback(() => {
    kehrtZurueck.current = false;
    clearTimeout(uhr.current);
    uhr.current = setTimeout(zumAnfang, ZULETZT_ZURUECK_MS);
  }, [zumAnfang]);
  useEffect(() => () => clearTimeout(uhr.current), []);

  // Neue Zieleinläufe kommen vorne dazu: Wurde gewischt, bleibt der sichtbare Ausschnitt genau stehen.
  const folge = zuletzt.map(c => c.erfassung).join(' ');
  useLayoutEffect(() => {
    const el = leiste.current, a = anker.current;
    if (!el || !a) return;
    const eintrag = [...el.children].find(k => (k as HTMLElement).dataset.erfassung === a.erfassung) as HTMLElement | undefined;
    if (eintrag) el.scrollLeft = eintrag.offsetLeft - a.lage;
  }, [folge]);

  return (
    <div className="rc-zuletzt">
      <span className="rc-zuletzt-marke" aria-hidden="true">{tx.zuletzt}</span>
      <div ref={leiste} role="group" aria-label={tx.zuletztLeiste} onScroll={merke} onPointerDown={beruehrt} onPointerMove={e => { if (e.buttons || e.pointerType === 'touch') beruehrt(); }} onTouchMove={beruehrt} onWheel={beruehrt}>
        {zuletzt.map((c, i) => (
          <button key={c.erfassung} data-erfassung={c.erfassung} type="button" className={(i === 0 ? 'neu' : '') + (c.start ? ' start' : '')} aria-label={c.start ? tw.zuletzt.zuruecknehmen(c.name) : tx.zuruecknehmen(c.name)}
            onClick={() => void (c.start ? nimmStartZurueck(c.start) : nimmZurueck(c.teilnehmer, c.name)).then(zumAnfang)}>
            <b>{c.name}</b><span>{c.zeit}</span><span className="pfeil" aria-hidden="true">↶</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Limit mit dem nötigen Tempo, die Zahl des Limits hervorgehoben: „Limit 6:00 · 5:00 min/km“. */
function LimitAngabe({ regeln, limitSek, schneller }: { regeln: Regeln; limitSek: number; schneller?: boolean }) {
  const teile = limitTeile(regeln, limitSek, schneller);
  return <span>{teile.vor}<b>{teile.limit}</b>{teile.nach}</span>;
}

/**
 * Pace Race: „Das Limit wird kürzer“ – je Runde das Limit, ein Balken und darunter das nötige Tempo in min/km.
 * Die aktuelle Runde ist hervorgehoben, vergangene sind grau. Ab der sechsten Runde rückt der Ausschnitt mit.
 */
function LimitKasten({ regeln, runde }: { regeln: Regeln; runde: number }) {
  const k = pr.kasten;
  const erste = Math.max(0, runde - 4);
  const hoechstes = limitFuer(regeln, 0);
  const runden = Array.from({ length: KASTEN_RUNDEN }, (_, i) => {
    const r = erste + i;
    const limit = limitFuer(regeln, r);
    return { r, limit, text: fmtLimit(limit), pace: regeln.rundenKm > 0 ? fmtPace(limit, regeln.rundenKm) : '' };
  });
  return (
    <section className="pr-kasten" aria-labelledby="pr-kasten-titel">
      <div className="pr-kasten-kopf"><span className="rl-marke" id="pr-kasten-titel">{k.titel}</span><span>{k.jedeRunde(fmtLimit(regeln.limitSchritt))}</span></div>
      <ol className="pr-kasten-raster">
        <li className="pr-kasten-namen" aria-hidden="true"><span>{k.limit}</span><span /><span /><span>{regeln.rundenKm > 0 ? k.pace : ''}</span></li>
        {runden.map(x => (
          <li key={x.r} className={x.r === runde ? 'jetzt' : x.r < runde ? 'vorbei' : undefined} aria-label={k.zeile(x.r + 1, x.text, x.pace)} aria-current={x.r === runde ? 'step' : undefined}>
            <span className="pr-kasten-limit" aria-hidden="true">{x.text}</span>
            <span className="pr-kasten-balken" aria-hidden="true"><span style={{ height: `${Math.round(20 + (80 * x.limit) / hoechstes)}%` }} /></span>
            <span className="pr-kasten-runde" aria-hidden="true">{k.runde(x.r + 1)}</span>
            <span className="pr-kasten-pace" aria-hidden="true">{x.pace}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}


/** Unter dieser Breite steht der Zeit-Kasten in drei Zeilen (Kopfzeile, Uhr mit Stand, Balken) statt in einer. */
const GESTAPELT_UNTER = 600;
/** Wellenstart: Unter dieser Breite (iPad hoch) rückt der nächste Start im Zeit-Kasten in eine eigene Zeile. */
const START_UMBRUCH_UNTER = 1000;
/** Pace Race trägt mehr im Zeit-Kasten (Limit, Tempo, Rundenzeit): Die eine Zeile braucht mehr Platz. */
const GESTAPELT_UNTER_PACE_RACE = 900;

export function RaceControl({ leit, fenster }: { leit: Leitstand; /** das angedockte Zieleingabe-Fenster, solange es offen ist */ fenster?: ReactNode }) {
  const { s, jetzt, erfasse, starte, oeffneNummer, oeffneKamera } = leit;
  const melde = useMeldung();
  const { z, st } = s;
  const regeln = s.rennen.regeln;
  const [suche, setSuche] = useState('');
  const [filter, setFilter] = useState<Filter>('alle');
  const [beenden, setBeenden] = useState(false);
  const [nachmeldung, setNachmeldung] = useState(false);
  const [startFrage, setStartFrage] = useState(false);
  const [durchgangFrage, setDurchgangFrage] = useState(false);
  const handy = useMedium(SCHMAL);
  const [feld, groesse] = useGroesse();

  const klassisch = mitDurchfahrten(regeln.format);
  const paceRace = mitAusscheiden(regeln.format);
  const los = regeln.format === 'last-one-standing';
  // Schätzlauf: Uhr, Zeiten und Prognosen bleiben verdeckt, bis „Zeiten zeigen“ eingeschaltet ist.
  const schaetzlauf = regeln.format === 'schaetzlauf';
  const spendenlauf = regeln.format === 'spendenlauf';
  // Stoppuhr: eine Uhr je Durchgang, keine Wertung – niemand ist „im Ziel“, es gibt keine Filter (design/paket3/freie-zeitmessung)
  const stoppuhr = regeln.format === 'stoppuhr';
  const durchgaenge = st.durchgaenge ?? [];
  // Spendenlauf „Bis ich beende“: Die Uhr zählt hoch, es gibt keine Restzeit und keinen Balken.
  const offen = bisIchBeende(regeln);
  const zeiten = leit.zeiten;
  const zielzeit = zielzeitFuerAlle(s);
  // Zieleingabe: „Startnummer eintippen“ und „Kamera-Scan“ lassen sich pro Event abschalten; Antippen bleibt immer.
  const mitNummer = s.optionen.nummer, mitKamera = s.optionen.kamera;
  const mitEingabe = mitNummer || mitKamera;
  const nummerKnopf = mitNummer && <button type="button" className="rc-nummer" onClick={oeffneNummer}><span>123</span>{tx.startnummer}</button>;
  const kameraKnopf = mitKamera && (
    <button type="button" className="rc-kamera" onClick={oeffneKamera}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" /><path d="M7 12h10" /></svg>
      {tx.kamera}
    </button>
  );
  /** Pace Race: Die Runde ist abgeschlossen, die nächste startet von Hand. */
  const ruht = paceRace ? paceRacePause(s) : null;
  const art = klassisch ? wertungsart(regeln) : null;
  const runde = z.runden[z.runden.length - 1];
  // Wellenstart: groß die Uhr der zuletzt gestarteten Welle, ältere klein daneben; dazu der nächste Start
  const startart = startartVon(regeln);
  const wa = wellenAnzeige(s, jetzt, zeiten);
  // Einzelstart: Start und Zieleinlauf zugleich – breit mit der Spalte „Am Start“, auf dem Smartphone in einer Liste
  const einzeln = startart === 'einzeln';
  const geteilt = einzeln && !handy;
  const beginn = stoppuhr ? durchgaenge.at(-1) ?? z.start ?? jetzt : klassisch ? wa?.aktuell?.start ?? z.start ?? jetzt : runde?.start ?? jetzt;
  const laufzeit = Math.max(0, sek(jetzt - beginn));

  // Reihenfolge nach Startnummer, wer nicht mehr im Rennen ist, am Ende. Innerhalb einer Runde behält jede Kachel
  // ihren Platz; neu einsortiert wird nur zwischen den Runden (der Schlüssel wechselt mit jedem Start und jeder Pause).
  const rundenSchluessel = `${st.phase}|${klassisch ? z.start : `${z.runden.length}:${runde?.start}`}`;
  const alleLaeufer = useMemo(() => {
    // Last One Standing: Wer schon vor dieser Runde ausgeschieden ist (oder gar nicht angetreten), braucht keine Kachel mehr.
    // Wer in dieser Runde ausscheidet oder aufgibt, bleibt bis zum nächsten Start stehen – so springt nichts.
    const aus = new Map(s.W.zeilen.map(zeile => [zeile.teilnehmer.id, zeile.aus]));
    const frueher = (id: string) => los && (!!z.dns[id] || (aus.get(id)?.runde ?? Infinity) < (st.runde ?? 0));
    const nachNummer = [...s.rennen.teilnehmer].sort(nachStartnummer).map(p => ({ p, stand: kachelStand(s, p, zeiten), frueher: frueher(p.id) }));
    const wer = new Map(nachNummer.map(l => [l.p.id, l]));
    return folgeDerRunde(s.id, rundenSchluessel, nachNummer.map(l => ({ id: l.p.id, raus: l.stand.art === 'raus' }))).map(id => wer.get(id)!);
  }, [s, z, st.runde, los, rundenSchluessel, zeiten]);
  // „Alle“ sind die Kacheln der Runde. „Ausgeschieden“ zeigt jeden, der nicht mehr im Rennen ist – auch aus früheren Runden.
  // (Einzelstart, breite Ansicht: Wer noch wartet, steht in der Spalte „Am Start“, nicht bei den Kacheln)
  const kacheln = alleLaeufer.filter(l => !l.frueher);
  // (Stoppuhr, einzeln gestartet: Jede Person behält ihren Kachelplatz – wer am Start steht, ist dort blass zu sehen.
  //  Sonst rückten beim Stoppen die übrigen Kacheln nach, und der nächste Tipp träfe die falsche Person.)
  const suEinzeln = stoppuhr && einzeln;
  const laeufer = geteilt && !suEinzeln ? kacheln.filter(l => l.stand.art !== 'wartet') : kacheln;
  const rausAlle = alleLaeufer.filter(l => l.stand.art === 'raus');
  const fuer = (wie: Filter) => (wie === 'alle' ? laeufer : wie === 'raus' ? rausAlle : laeufer.filter(l => l.stand.art === wie));
  const zahl = (wie: Filter) => fuer(wie).length;
  // Pace Race in der Pause: „Alle · Im Rennen · Ausgeschieden“, sonst „Alle · Unterwegs · Im Ziel“.
  // Pace Race und Last One Standing: In der Runde kommt „Ausgeschieden“ als vierter Filter dazu, sobald jemand raus ist.
  const filterWahl: [Filter, string][] = suEinzeln && handy
    // Stoppuhr, einzeln gestartet, Smartphone: wer am Start steht und wer unterwegs ist
    ? [['alle', tx.filter.alle(zahl('alle'))], ['wartet', te.filter(zahl('wartet'))], ['unterwegs', tx.filter.unterwegs(zahl('unterwegs'))]]
    : stoppuhr ? [] : ruht
    ? [['alle', tx.filter.alle(zahl('alle'))], ['weiter', pr.filter.imRennen(zahl('weiter'))], ['raus', pr.filter.ausgeschieden(zahl('raus'))]]
    : [
        ['alle', geteilt ? te.filterGestartet(zahl('alle')) : tx.filter.alle(zahl('alle'))],
        ...(einzeln && zahl('wartet') ? [['wartet', te.filter(zahl('wartet'))] as [Filter, string]] : []),
        ['unterwegs', tx.filter.unterwegs(zahl('unterwegs'))],
        ...(art !== 'zeit' ? [['im-ziel', tx.filter.imZiel(zahl('im-ziel'))] as [Filter, string]] : []),
        ...(startart === 'wellen' && zahl('wartet') ? [['wartet', tw.filterText(zahl('wartet'))] as [Filter, string]] : []),
        ...(paceRace && rausAlle.length ? [['raus', pr.filter.ausgeschieden(rausAlle.length)] as [Filter, string]] : [])
      ];
  // Wechselt die Ansicht zwischen Runde und Pause, gilt wieder „Alle“.
  const gewaehlt: Filter = filterWahl.some(([f]) => f === filter) ? filter : 'alle';
  const q = suche.trim().toLowerCase();
  const sichtbar = fuer(gewaehlt).filter(l => (!q || l.p.name.toLowerCase().includes(q) || l.p.startnummer.padStart(2, '0').includes(q)));
  const einlaeufe: Zuletzt[] = zuletztImZiel(s, ZULETZT_ANZAHL).map(c => (zeiten ? c : { ...c, zeit: sl.imZielOhneZeit }));
  const letzte = einlaeufe[0]?.teilnehmer;
  // Wellen- und Einzelstart: Auch die Starts stehen in „Zuletzt“ („Welle 1 · Start“) und lassen sich dort zurücknehmen.
  const starts: Zuletzt[] = startsZuletzt(s).map(x => ({ erfassung: x.schluessel, teilnehmer: x.teilnehmer ?? '', name: x.name, zeit: tw.zuletzt.start, um: x.um, start: x }));
  const zuletzt = starts.length ? [...einlaeufe, ...starts].sort((a, b) => b.um - a.um).slice(0, ZULETZT_ANZAHL) : einlaeufe;

  // Fortschritt: bei fester Zeit die abgelaufene Laufzeit, sonst der Anteil derer, die im Ziel sind
  const aktive = st.aktive?.length ?? 0;
  const imZiel = st.imZiel?.length ?? 0;
  // Feste Zeit mit Wellen: Restzeit und Balken gelten für die zuletzt gestartete Welle (jede hat ihr eigenes Schlusssignal).
  const endeUm = wa ? wa.aktuell?.endeUm : st.endeUm;
  const dauerMs = endeUm !== undefined && z.start !== null ? endeUm - beginn : 0;
  const anteil = art === 'zeit' ? (dauerMs ? Math.min(1, (jetzt - beginn) / dauerMs) : 0) : aktive ? imZiel / aktive : 0;
  const rest = endeUm !== undefined ? Math.max(0, Math.ceil((endeUm - jetzt) / 1000)) : null;
  const soll = rundenSoll(regeln);
  const fuehrung = klassisch && art === 'runden' ? Math.min(soll, Math.max(0, ...Object.values(z.durchfahrten).map(sp => sp.length)) + 1) : null;
  // Wellenstart: „1 von 4 im Ziel“ zählt, wer schon gestartet ist
  const imZielText = art === 'zeit' ? null : tx.imZiel(imZiel, wa ? wa.gestartet : aktive);
  // Pace Race: Zeit bis zum Zielschluss (zählt herunter); in den letzten 10 Sekunden werden Zahl und Balken rot.
  const limit = st.limit ?? 0;
  const bisSchluss = st.zielschlussUm !== undefined ? Math.max(0, st.zielschlussUm - jetzt) : 0;
  const restSchluss = Math.ceil(bisSchluss / 1000);
  const imRennen = s.rennen.teilnehmer.filter(p => !z.dns[p.id]).length;

  async function nimmZurueck(teilnehmer: string, name: string) {
    const a = await s.eingabe({ art: 'zurueck', teilnehmer });
    if (a.ok) melde(tx.zurueckgenommen(name));
    else melde(t.rennen.nichtGezaehlt(name, t.rennen.grund[a.grund] ?? t.rennen.grundSonst), true);
  }

  async function nimmStartZurueckFuer(start: StartZuletzt) {
    const a = await s.eingabe({ art: 'start-zurueck', ...(start.welle !== undefined ? { welle: start.welle } : { teilnehmer: start.teilnehmer }) });
    if (a.ok) melde(start.welle !== undefined ? tw.zurueck(start.welle) : tw.einzeln.zurueck(start.name));
    else melde(start.welle !== undefined ? tw.nichtZurueck(start.welle) : tw.einzeln.nichtZurueck(start.name), true);
  }
  async function halteStart() {
    const a = await s.eingabe({ art: 'start-halt', an: true });
    if (!a.ok) melde(t.rennen.grund[a.grund] ?? t.rennen.grundSonst, true);
  }

  // „Start zurücknehmen“: nur in den ersten 30 Sekunden und solange niemand erfasst ist (Rückmeldungen nach Prüfpunkt C).
  // Wellen- und Einzelstart: Dort steht jeder Start in „Zuletzt“ und wird dort zurückgenommen.
  const startZurueck = startart === 'gemeinsam' && kannStartZurueck(s.rennen, jetzt);
  // Stoppuhr: Ab dem zweiten Durchgang nimmt derselbe Knopf den laufenden Durchgang zurück – die Uhr des vorigen läuft dann weiter.
  const durchgangZurueck = stoppuhr && durchgaenge.length > 1 ? su.neuerDurchgang.zurueck : null;
  const startZurueckText = durchgangZurueck
    ? { knopf: durchgangZurueck.knopf(durchgaenge.length), titel: durchgangZurueck.frage.titel(durchgaenge.length), text: durchgangZurueck.frage.text(durchgaenge.length - 1), ja: durchgangZurueck.frage.ja }
    : { knopf: tx.startZurueck.knopf, ...tx.startZurueck.frage };
  async function nimmStartZurueck() {
    setStartFrage(false);
    const a = await s.eingabe({ art: 'start-zurueck' });
    if (durchgangZurueck) melde(a.ok ? durchgangZurueck.erledigt(durchgaenge.length) : durchgangZurueck.zuSpaet, !a.ok);
    else melde(a.ok ? tx.startZurueck.erledigt : tx.startZurueck.zuSpaet, !a.ok);
  }
  // Stoppuhr: „Neuer Durchgang“ steht im Zeit-Kasten, wo beim Wellenstart der nächste Start steht
  const durchgangKnopf = stoppuhr && !einzeln && (
    <div className="rc-ws su-neu">
      <button type="button" className="rc-ws-neben" onClick={() => setDurchgangFrage(true)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 5v5h-5" /><path d="M18.8 14.5A7.5 7.5 0 1 1 17.4 7.2L20 10" /></svg>
        {su.neuerDurchgang.knopf}
      </button>
    </div>
  );
  const zeitenGesamt = stoppuhr ? Object.values(z.durchfahrten).reduce((n, sp) => n + sp.length, 0) : 0;

  // Zeit-Kasten: eine Zeile, solange der Platz reicht – sonst Kopfzeile, Uhr mit Stand und Balken untereinander
  const breite = groesse?.b ?? window.innerWidth - 48;
  const gestapelt = breite < (paceRace ? GESTAPELT_UNTER_PACE_RACE : GESTAPELT_UNTER);
  const naechste = (st.naechste ?? (ruht?.runde ?? 0) + 1) + 1;
  const starten = ruht && <button type="button" className="pr-starten" onClick={starte}>{pr.pause.starten(naechste)}</button>;
  // Last One Standing: Start der nächsten Runde im Takt. Solange er geplant ist, gibt es keinen Startknopf – nur „Start anhalten“.
  const tk = takt(s.rennen, jetzt);
  const imTakt = tk.art === 'geplant' || tk.art === 'faellig';
  const bisStart = imTakt ? Math.max(0, Math.ceil((tk.um - jetzt) / 1000)) : 0;
  async function halte(an: boolean) {
    const a = await s.eingabe({ art: 'start-halt', an });
    melde(a.ok ? (an ? lt.angehalten : lt.fortgesetzt) : lt.nichtMehr, !a.ok);
  }
  const haltKnopf = imTakt && <button type="button" className="los-halt" onClick={() => void halte(true)}>{lt.anhalten}</button>;
  // „Wieder automatisch“ geht nur, solange der geplante Start noch bevorsteht.
  const kannFortsetzen = tk.art === 'angehalten' && st.zielschlussUm !== undefined && jetzt < st.zielschlussUm;
  const pauseZusatz = tk.art === 'angehalten' ? lt.pause.angehalten(naechste) : tk.art === 'verpasst' ? lt.pause.verpasst(naechste, uhrzeit(tk.um)) : imTakt ? lt.pause.geplant(naechste, uhrzeit(tk.um)) : pr.pause.pauseSeit.nach;
  // Solange die Runde läuft, liegt „Start anhalten“ bei den seltenen Aktionen.
  // Wellenstart: der nächste Start im Zeit-Kasten – Countdown nach „Welle 2 starten“, der Plan (automatisch) oder der Knopf
  const naechsteWelle = wa?.naechste ?? null;
  const zaehlt = naechsteWelle && leit.wellenStart?.welle === naechsteWelle.nr ? Math.max(0, Math.ceil((leit.wellenStart.um - jetzt) / 1000)) : null;
  const wellenStart = naechsteWelle && (
    zaehlt !== null ? (
      <div className="rc-ws laeuft">
        <span className="rc-ws-plan"><span>{tw.countdown(naechsteWelle.nr)}</span><b role="timer">{zaehlt}</b></span>
        <button type="button" className="rc-ws-neben" onClick={leit.brichWellenStartAb}>{tw.abbrechen}</button>
      </div>
    ) : naechsteWelle.inSek !== null ? (
      <div className={'rc-ws' + (naechsteWelle.inSek <= 10 ? ' knapp' : '')}>
        <span className="rc-ws-plan"><span>{handy ? tw.startetInKurz(naechsteWelle.nr) : tw.startetIn(naechsteWelle.nr)}</span><b role="timer" aria-label={tw.startetIn(naechsteWelle.nr)}>{restzeit(naechsteWelle.inSek)}</b></span>
        <button type="button" className="rc-ws-neben" onClick={() => leit.starteWelle(naechsteWelle.nr, true)}>{tw.jetzt}</button>
        <button type="button" className="rc-ws-neben" onClick={() => void halteStart()}>{tw.anhalten}</button>
      </div>
    ) : (
      <div className="rc-ws">
        <span className="rc-ws-marke">{naechsteWelle.angehalten ? tw.angehalten(naechsteWelle.nr) : tw.warten(naechsteWelle.personen)}</span>
        <button type="button" className="rc-ws-haupt" onClick={() => leit.starteWelle(naechsteWelle.nr)}><span aria-hidden="true">▸ </span>{tw.starten(naechsteWelle.nr)}</button>
      </div>
    )
  );
  const umbruch = !!wellenStart && !gestapelt && breite < START_UMBRUCH_UNTER;
  // Einzelstart: wer am Start wartet (in Startreihenfolge) und – im Takt – wann die nächste Person startet
  const personen = new Map(s.rennen.teilnehmer.map(p => [p.id, p]));
  const reihe = einzeln ? (st.amStart ?? []).flatMap(id => personen.get(id) ?? []) : [];
  const taktSek = einzeln && startAutomatisch(regeln) ? startAbstandSek(regeln) : null;
  const startIn = einzeln && st.naechsterStartUm != null ? bisSek(st.naechsterStartUm, jetzt) : null;
  // Start von Hand mit Countdown: wessen Countdown läuft („startet in 3“) – im Takt zählt für die Reihenfolge nur, wer noch wartet
  const startet: Record<string, number> = Object.fromEntries(Object.entries(st.startet ?? {}).map(([wer, um]) => [wer, bisSek(um, jetzt)]));
  const wartend = reihe.filter(x => startet[x.id] === undefined);
  const amStart: AmStart = { reihe, taktSek, inSek: startIn, angehalten: !!st.startAngehalten, startet, countdown: s.optionen.countdown, onAbbrechen: leit.brichStartAb, onStart: leit.startePerson, onUeberspringen: leit.ueberspringe, onAnhalten: () => void halteStart(), ...(suEinzeln ? { leer: su.einzeln.alleUnterwegs } : {}) };
  const gestartetZahl = Math.max(0, aktive - reihe.length);
  const aktionen = { onNachmelden: () => setNachmeldung(true), onKorrektur: leit.oeffneKorrektur, onBeenden: () => setBeenden(true), ...(stoppuhr ? { beenden: su.beenden.knopf } : {}) };
  // (Wellenstart: „Anhalten“ steht im Zeit-Kasten neben dem nächsten Start)
  // (Einzelstart im Takt, Smartphone: „Takt anhalten“ liegt bei den seltenen Aktionen – breit steht es unter der Spalte „Am Start“)
  const haltAktion = einzeln ? (handy && startIn !== null ? { text: te.spalte.anhalten, onClick: () => void halteStart() } : undefined) : startart === 'gemeinsam' && st.phase === 'laeuft' && (tk.art === 'geplant' || kannFortsetzen) ? { text: kannFortsetzen ? lt.fortsetzen : lt.anhalten, onClick: () => void halte(!kannFortsetzen) } : undefined;

  const kachelfeld = (
          <Kachelfeld feld={feld} groesse={groesse} event={s.id} runde={rundenSchluessel + (geteilt && (reihe.length || suEinzeln) ? '|geteilt' : '')} anzahl={geteilt && gewaehlt === 'alle' ? kacheln.length : zahl(gewaehlt)} fest={gewaehlt === 'alle'} label={tx.liste}>
            {stufe => (
              <>
                {sichtbar.map(({ p, stand }) => {
                  // große Kacheln tragen den vollen Text, kompakte nur die Zeit, das Smartphone den Kurztext
                  // Wellenstart automatisch: Wer als Nächstes startet, sieht die Zeit bis dahin („Welle 3 · in 0:32“)
                  const bald = stand.art === 'wartet' && naechsteWelle?.inSek != null && stand.welle === naechsteWelle.nr ? tw.kachel.wartetIn(naechsteWelle.nr, restzeit(naechsteWelle.inSek)) : null;
                  // Einzelstart: Wer unterwegs ist, zeigt die eigene Laufzeit (Schätzlauf: verdeckt „••:••“, bis „Zeiten zeigen“ an ist); wer wartet,
                  // ist auf dem Smartphone orange umrandet – im Takt steht dort, wann die Person startet
                  // (Stoppuhr: Wer unterwegs ist, zeigt immer die laufende Uhr des Versuchs)
                  const eigene = einzeln && (suEinzeln ? stand.art === 'unterwegs' : stand.text === tx.kachel.unterwegs) ? eigeneLaufzeit(s, p.id, jetzt, zeiten) : null;
                  // (Schätzlauf mit eingeblendeten Zeiten: Die große Kachel nennt Laufzeit und Prognose)
                  const dazu = einzeln && schaetzlauf && zeiten && stufe === 'gross' && stand.art === 'unterwegs' && !stand.offen && stand.text !== tx.kachel.unterwegs ? eigeneLaufzeit(s, p.id, jetzt) : null;
                  // Start von Hand mit Countdown: Die Kachel zählt „startet in 3“, ein Tipp bricht ab
                  const zaehlt = einzeln ? startet[p.id] : undefined;
                  const platz = einzeln && stand.art === 'wartet' && zaehlt === undefined ? wartend.findIndex(x => x.id === p.id) : -1;
                  // Stoppuhr: Wer am Start steht, behält seine Zahlen – auf dem Smartphone mit „▸“ davor, breit steht der Start in der Spalte links
                  const standText = stufe === 'gross' ? stand.text : stufe === 'handy' ? stand.kurz ?? stand.text : stand.knapp ?? stand.text;
                  const suStart = suEinzeln && platz >= 0 ? (geteilt ? standText : stand.text === te.kachel.wartet ? '▸ ' + te.kachel.antippen : '▸ ' + standText) : null;
                  const amStartText = suStart ?? (platz < 0 ? null : startIn === null || taktSek === null ? '▸ ' + te.kachel.antippen : platz === 0 ? te.kachel.startetIn(restzeit(startIn)) : te.kachel.in(restzeit(startIn + platz * taktSek)));
                  const text = (zaehlt !== undefined ? (stufe === 'gross' ? te.kachel.zaehltLang(zaehlt) : te.kachel.zaehlt(zaehlt)) : null) ?? amStartText ?? (eigene ? (stufe === 'gross' ? te.kachel.unterwegs(eigene) : eigene) : null) ?? (dazu ? `${dazu} · ${stand.text}` : null) ?? bald ?? standText;
                  // kompakt: „unterwegs“ steht nicht da (die helle Kachel sagt es), wird aber weiter vorgelesen
                  const still = stufe === 'kompakt' && !eigene && stand.text === tx.kachel.unterwegs;
                  const orange = zaehlt !== undefined || (platz >= 0 && (startIn === null || platz === 0) && !(suEinzeln && geteilt));
                  const inhalt = <><span className="nr">{p.startnummer.padStart(2, '0')}</span><span className="wer"><span className="name">{kachelName(p)}</span><span className={'stand' + (still ? ' nur-vorlesen' : '')}>{text}</span></span></>;
                  return (
                    <div key={p.id} role="listitem">
                      {ruht ? (
                        // in der Pause läuft keine Runde: Die Kacheln zeigen den Stand, erfassen lässt sich nichts
                        <div className={'rc-kachel ' + stand.art + (stand.frisch ? ' frisch' : '')}>{inhalt}</div>
                      ) : (
                        <button type="button" className={'rc-kachel ' + stand.art + (orange ? ' am-start' : '') + (zaehlt !== undefined ? ' zaehlt' : '') + (letzte === p.id ? ' zuletzt' : '') + (stand.offen ? ' offen' : '') + (stand.nichtSchneller ? ' langsamer' : '')}
                          onClick={() => void erfasse(p.id, 'tippen')}>{inhalt}</button>
                      )}
                    </div>
                  );
                })}
                {sichtbar.length === 0 && <p className="rc-leer">{geteilt && !q && gewaehlt === 'alle' ? te.nochNiemand : tx.nichtsGefunden}</p>}
              </>
            )}
          </Kachelfeld>
  );
  return (
    <main className={'rc' + (fenster ? ' mit-fenster' : '')}>
      <div className="rc-mitte">
        <div className="rc-links">
          {ruht ? (
            <div className={'rc-ruht' + (regeln.limitSchritt > 0 ? '' : ' allein')}>
              <section className="rc-uhr pr-ruht">
                <div className="pr-ruht-text">
                  <div className="rl-zeile">{pr.pause.abgeschlossen(ruht.runde + 1)}</div>
                  <div className="pr-bilanz">{pr.pause.bilanz(ruht.weiter, ruht.raus)}</div>
                  <p>
                    {[ruht.nichtZurueck.length || !ruht.aufgegeben.length ? pr.pause.nichtZurueck(ruht.nichtZurueck) : '', ruht.aufgegeben.length ? pr.pause.aufgegeben(ruht.aufgegeben) : ''].filter(Boolean).join(' ')}
                    {' '}{pr.pause.pauseSeit.vor}<b role={imTakt ? undefined : 'timer'}>{fmtZeit(Math.max(0, sek(jetzt - ruht.seit)))}</b>{pauseZusatz}
                  </p>
                </div>
                {/* Smartphone: Der Knopf für die nächste Runde liegt unten beim Daumen, hier bleiben Limit und Tempo. */}
                {imTakt ? (
                  <div className={'pr-start los-wartet' + (bisStart <= 10 ? ' knapp' : '')}>
                    <span className="pr-bis">{lt.startetIn(naechste)}</span>
                    <b className="los-zeit" role="timer" aria-label={lt.startUhr}>{fmtZeit(bisStart)}</b>
                    <LimitAngabe regeln={regeln} limitSek={st.naechstesLimit ?? limit} schneller />
                    {!handy && haltKnopf}
                  </div>
                ) : (
                  <div className="pr-start">
                    {!handy && starten}
                    <LimitAngabe regeln={regeln} limitSek={st.naechstesLimit ?? limit} schneller />
                    {kannFortsetzen && <button type="button" className="los-halt" onClick={() => void halte(false)}>{lt.fortsetzen}</button>}
                  </div>
                )}
              </section>
              {/* „Das Limit wird kürzer“ gibt es nur, wo es kürzer wird (Pace Race). */}
              {regeln.limitSchritt > 0 && <LimitKasten regeln={regeln} runde={st.naechste ?? ruht.runde + 1} />}
            </div>
          ) : (
            <section className={'rc-uhr' + (paceRace ? ' pr-uhr' + (restSchluss <= 10 ? ' knapp' : '') : '') + (schaetzlauf ? ' sl-uhr' : '') + (gestapelt ? ' gestapelt' : '') + (handy ? ' eng' : '') + (wellenStart || durchgangKnopf ? ' mit-start' : '') + (stoppuhr ? ' su-uhr' : '') + (umbruch ? ' umbruch' : '') + (einzeln ? ' einzeln' : '')}>
              {einzeln
                // Einzelstart: keine gemeinsame Uhr – groß steht, wie viele schon gestartet sind
                // (Stoppuhr: wie viele gerade unterwegs sind)
                ? <div className="rc-zeit rc-von" role="status" aria-label={suEinzeln ? su.einzeln.vonLang(gestartetZahl, aktive) : te.vonLang(gestartetZahl, aktive)}>{handy ? te.vonKurz(gestartetZahl, aktive) : te.von(gestartetZahl, aktive)}</div>
                : schaetzlauf && !zeiten
                ? <div className="rc-zeit verdeckt" role="img" aria-label={sl.uhrVerdecktLang}>{sl.uhrVerdeckt}</div>
                : <div className={'rc-zeit' + (schaetzlauf ? ' sichtbar' : '')} role="timer" aria-label={paceRace ? pr.zielschluss : stoppuhr ? su.uhr : tx.rennzeit}>{fmtZeit(paceRace ? restSchluss : laufzeit)}</div>}
              {paceRace && (
                <div className="pr-neben">
                  <span className="pr-bis">{restSchluss === 0 && st.offen.length > 0 ? pr.wartet : tk.art === 'geplant' ? lt.bis((st.runde ?? 0) + 2) : tk.art === 'angehalten' ? lt.bisAngehalten : pr.bis}</span>
                  <LimitAngabe regeln={regeln} limitSek={limit} />
                  <span>{pr.rundenzeit} <b>{fmtZeit(Math.min(laufzeit, limit))}</b></span>
                </div>
              )}
              <div className="rc-kopf">
                <div className="rl-zeile">{kopfZeile(regeln, st.runde, gestapelt)}{wa?.aktuell && ' · ' + tw.kopf(wa.aktuell.nr)}{einzeln && ' · ' + (suEinzeln ? su.einzeln.kopf : taktSek !== null ? te.kopfAuto(taktSek) : te.kopf)}{schaetzlauf && [zielzeit !== null ? sl.zielzeit(zeitText(zielzeit)) : '', zeiten ? sl.kopfSichtbar : sl.kopfVerdeckt].filter(Boolean).map(teil => ' · ' + teil).join('')}</div>
                <div className="rc-stand">
                  {/* ältere Wellen klein neben der großen Uhr (beim Schätzlauf verdeckt wie sie) */}
                  {wa?.aeltere.slice(0, handy ? 1 : 3).map(w => <span key={w.nr} className="rc-welle-alt" role="timer" aria-label={zeiten ? tw.ansage.uhr(w.nr, w.uhr) : tw.ansage.verdeckt(w.nr)}>{tw.aeltere(w.nr)} <b>{w.uhr}</b></span>)}
                  {einzeln && art !== 'zeit' && <span><b>{imZiel}</b> {te.imZiel}</span>}
                  {einzeln && !suEinzeln && <span className="klein">{handy ? te.amStartZahl(reihe.length) : `${te.unterwegsZahl(Math.max(0, gestartetZahl - imZiel))} · ${te.amStartZahl(reihe.length)}`}</span>}
                  {suEinzeln && <span className="klein">{handy ? su.einzeln.unterwegs : `${su.einzeln.unterwegs} · ${te.amStartZahl(reihe.length)}`}</span>}
                  {imZielText && !einzeln && <span><b>{imZielText.zahl}</b> {imZielText.rest}</span>}
                  {/* feste Zeit: die Restzeit steht hier, wo sonst „x von y im Ziel“ steht */}
                  {rest !== null && <span className="rc-rest"><span className="rl-marke">{rest > 0 ? tx.noch : tx.abgelaufen}</span><b className="rc-rest-zeit">{fmtZeit(rest)}</b><span className="klein">{tx.bis(uhrzeit(endeUm!))}</span></span>}
                  {fuehrung !== null && <span className="klein">{tx.fuehrung(fuehrung, soll)}</span>}
                  {paceRace && <span className="klein">{pr.nochImRennen(aktive, imRennen)}</span>}
                  {offen && !stoppuhr && <span className="klein">{t.spendenlauf.live.offen}</span>}
                  {stoppuhr && !einzeln && <span className="su-durchgang"><span className="rl-marke">{su.durchgang}</span> <b>{Math.max(1, durchgaenge.length)}</b></span>}
                  {stoppuhr && !gestapelt && <span className="klein">{su.gesamt(regeln.einheit ?? 'runden', zeitenGesamt)}</span>}
                  {handy && imZielText && !einzeln && !paceRace && fuehrung === null && <span className="klein">{tx.nochUnterwegs(Math.max(0, (wa ? wa.gestartet : aktive) - imZiel))}</span>}
                </div>
              </div>
              <div className={'rc-balken' + (offen || wellenStart || einzeln ? ' leer' : '')} aria-hidden="true">
                <div style={{ width: paceRace ? `${limit ? Math.min(100, (bisSchluss / (limit * 1000)) * 100) : 0}%` : `${Math.round(anteil * 100)}%` }} />
              </div>
              {wellenStart}
              {durchgangKnopf}
              {schaetzlauf && <ZeitenKnopf eventId={s.id} an={zeiten} nurSymbol={gestapelt || (!!wellenStart && !umbruch)} />}
              {startZurueck && (
                <button type="button" className="rc-start-zurueck" aria-label={startZurueckText.knopf} title={startZurueckText.knopf} onClick={() => setStartFrage(true)}>
                  {/* Stoppuhr: derselbe Pfeil wie in der „Zuletzt“-Leiste – der Kreispfeil steht dort schon für „Neuer Durchgang“ */}
                  {stoppuhr ? <span className="su-zurueck" aria-hidden="true">↶</span>
                    : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5v5h5" /><path d="M5.2 14.5A7.5 7.5 0 1 0 6.6 7.2L4 10" /></svg>}
                </button>
              )}
              {/* nur im Querformat sichtbar: stellt die angedockte Zieleingabe nach links bzw. rechts */}
              <button type="button" className="rc-seite" aria-label={tx.seiteWechseln} onClick={leit.wechsleSeite}><span aria-hidden="true">⇄</span></button>
            </section>
          )}

          {spendenlauf && <SpendenKacheln s={s} />}

          <div className={'rc-filter' + (ruht ? ' ruht' : '')}>
            <label className="rl-suche">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              <input aria-label={tx.suchen} placeholder={tx.suchen} value={suche} onChange={ev => setSuche(ev.target.value)} autoComplete="off" />
            </label>
            {/* passt die Reihe nicht in die Breite, lässt sie sich seitlich wischen; Suche und Zieleingabe bleiben stehen */}
            {filterWahl.length > 0 && <div className={'rc-filterknoepfe' + (filterWahl.length > 3 ? ' viele' : '')}>
              {filterWahl.map(([f, text]) => (
                <button key={f} type="button" className="rc-filterknopf" aria-pressed={gewaehlt === f} onClick={ev => { setFilter(f); ev.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }}>{text}</button>
              ))}
            </div>}
            {/* iPad und Desktop: Solange das Zieleingabe-Fenster zu ist, stehen hier seine beiden Knöpfe (auf dem Smartphone unten). */}
            {!handy && !ruht && mitEingabe && !fenster && <div className="rc-filter-eingabe">{nummerKnopf}{kameraKnopf}</div>}
          </div>

          {/* „Alle“: Raster und Reihenfolge stehen für die Runde fest. Bei „Unterwegs“ und „Im Ziel“ rücken die Kacheln bewusst zusammen. */}
          {/* Einzelstart, breit: links „Am Start“, rechts die Gestarteten. Die Kacheln sind so groß, als stünden schon alle da – so springt nichts. */}
          {/* (Stoppuhr: Die Spalte bleibt stehen, auch wenn gerade alle unterwegs sind – gleich steht wieder jemand am Start.) */}
          {geteilt && (reihe.length || suEinzeln) ? <div className="rc-geteilt"><AmStartSpalte {...amStart} />{kachelfeld}</div> : kachelfeld}
        </div>
        {fenster}
      </div>

      {/* Untere Leiste über die ganze Breite, auch bei offenem Fenster: links „Zuletzt“, rechts die seltenen Aktionen. */}
      {einzeln && handy && <NaechstesLeiste {...amStart} />}
      <div className={'rc-unten' + (ruht ? ' ruht' : '')}>
        {/* Pace Race in der Pause: Es läuft keine Runde, also gibt es nichts zurückzunehmen. */}
        {!ruht && <ZuletztLeiste zuletzt={zuletzt} nimmZurueck={nimmZurueck} nimmStartZurueck={nimmStartZurueckFuer} />}
        {handy && (ruht || mitEingabe) ? (
          // Smartphone: unten liegt, was der Daumen braucht – die Zieleingabe bzw. der Start der nächsten Runde; „⋯“ für das Seltene
          <div className={'rc-daumen' + (ruht || mitNummer !== mitKamera ? ' eine' : '')}>
            {ruht ? (imTakt ? haltKnopf : starten) : <>{nummerKnopf}{kameraKnopf}</>}
            <Mehr {...aktionen} halt={haltAktion} />
          </div>
        ) : <Aktionen {...aktionen} halt={haltAktion} />}
      </div>

      {beenden && <BeendenFrage leit={leit} onZu={() => setBeenden(false)} />}
      {nachmeldung && <Nachmeldung leit={leit} onSchliessen={() => setNachmeldung(false)} />}
      {startFrage && (
        <Dialog titel={startZurueckText.titel} onSchliessen={() => setStartFrage(false)} knoepfe={
          <>
            <Knopf art="neben" onClick={() => setStartFrage(false)}>{t.app.abbrechen}</Knopf>
            <Knopf onClick={() => void nimmStartZurueck()}>{startZurueckText.ja}</Knopf>
          </>
        }>{startZurueckText.text}</Dialog>
      )}
      {durchgangFrage && (
        <Dialog titel={su.neuerDurchgang.frage.titel(durchgaenge.length + 1)} onSchliessen={() => setDurchgangFrage(false)} knoepfe={
          <>
            <Knopf art="neben" onClick={() => setDurchgangFrage(false)}>{t.app.abbrechen}</Knopf>
            <Knopf onClick={() => { setDurchgangFrage(false); starte(); }}>{su.neuerDurchgang.frage.ja(durchgaenge.length + 1)}</Knopf>
          </>
        }>{su.neuerDurchgang.frage.text}</Dialog>
      )}
    </main>
  );
}
