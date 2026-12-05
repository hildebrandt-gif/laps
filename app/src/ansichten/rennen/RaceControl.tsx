/*
  Race Control (design/screens/RaceControl, design/AENDERUNGEN.md Nr. 8 und Design-Check 2).
  Oben fest: Uhr und Stand des Rennens, daneben die Zieleingabe. Darunter die Läufer als Kacheln in fester
  Reihenfolge nach Startnummer: Antippen erfasst den Zieleinlauf im Moment des Tipps. Wer im Ziel ist, ändert
  das Aussehen, springt aber nicht. Unten „Zuletzt im Ziel“ zum direkten Zurücknehmen und „Rennen beenden“.
  Gezeichnet ist der Screen für Last One Standing; für Klassisches Rennen und Pace Up gilt derselbe Aufbau mit
  den Angaben des jeweiligen Formats (kein Zielschluss).

  Pace Race (design/screens/LivePaceRace, design/AENDERUNGEN.md „Pace Race für die Beta“): Groß steht die Zeit bis
  zum Zielschluss, daneben der Kasten „Das Limit wird kürzer“; die Knöpfe der Zieleingabe sitzen in der Filterzeile.
  Die Pause zwischen zwei Runden steht in derselben Ansicht: Abschluss der Runde, „Runde n starten“ mit Limit und Tempo.
*/
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { kachelStand, kopfZeile, limitTeile, paceRacePause, zuletztImZiel } from '../../app/rennanzeige';
import type { ZuletztImZiel } from '../../app/rennanzeige';
import { uhrzeit } from '../../app/useRennen';
import { Dialog, Knopf, useMeldung } from '../../design/bausteine';
import { fmtLimit, fmtPace, fmtZeit, kannStartZurueck, limitFuer, mitAusscheiden, nachStartnummer, rundenSoll, sek, wertungsart } from '../../rennlogik';
import type { Regeln } from '../../rennlogik';
import { t } from '../../texte/de';
import { BeendenFrage } from './Beenden';
import { Nachmeldung } from './Nachmeldung';
import type { Leitstand } from './Rennleitung';

const tx = t.rennen.control;
const pr = t.rennen.paceRace;
type Filter = 'alle' | 'unterwegs' | 'im-ziel' | 'weiter' | 'raus';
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
function ZuletztLeiste({ zuletzt, nimmZurueck }: { zuletzt: ZuletztImZiel[]; nimmZurueck: (teilnehmer: string, name: string) => Promise<void> }) {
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
      <span className="rl-marke">{tx.zuletzt.kurz}<span className="rc-zusatz">{tx.zuletzt.zusatz}</span></span>
      <div ref={leiste} role="group" aria-label={tx.zuletztLeiste} onScroll={merke} onPointerDown={beruehrt} onPointerMove={e => { if (e.buttons || e.pointerType === 'touch') beruehrt(); }} onTouchMove={beruehrt} onWheel={beruehrt}>
        {zuletzt.map((c, i) => (
          <button key={c.erfassung} data-erfassung={c.erfassung} type="button" className={i === 0 ? 'neu' : ''} aria-label={tx.zuruecknehmen(c.name)}
            onClick={() => void nimmZurueck(c.teilnehmer, c.name).then(zumAnfang)}>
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

export function RaceControl({ leit }: { leit: Leitstand }) {
  const { s, jetzt, erfasse, starte, oeffneNummer, oeffneKamera } = leit;
  const melde = useMeldung();
  const { z, st } = s;
  const regeln = s.rennen.regeln;
  const [suche, setSuche] = useState('');
  const [filter, setFilter] = useState<Filter>('alle');
  const [beenden, setBeenden] = useState(false);
  const [nachmeldung, setNachmeldung] = useState(false);
  const [startFrage, setStartFrage] = useState(false);

  const klassisch = regeln.format === 'klassisch';
  const paceRace = mitAusscheiden(regeln.format);
  /** Pace Race: Die Runde ist abgeschlossen, die nächste startet von Hand. */
  const ruht = paceRace ? paceRacePause(s) : null;
  const art = klassisch ? wertungsart(regeln) : null;
  const runde = z.runden[z.runden.length - 1];
  const beginn = klassisch ? z.start ?? jetzt : runde?.start ?? jetzt;
  const laufzeit = Math.max(0, sek(jetzt - beginn));

  // Feste Reihenfolge nach Startnummer: Kacheln behalten während der Erfassung ihren Platz.
  const laeufer = useMemo(() => [...s.rennen.teilnehmer].sort(nachStartnummer).map(p => ({ p, stand: kachelStand(s, p) })), [s]);
  const zahl = (wie: Filter) => (wie === 'alle' ? laeufer.length : laeufer.filter(l => l.stand.art === wie).length);
  // Pace Race in der Pause: „Alle · Im Rennen · Ausgeschieden“, sonst „Alle · Unterwegs · Im Ziel“
  const filterWahl: [Filter, string][] = ruht
    ? [['alle', tx.filter.alle(zahl('alle'))], ['weiter', pr.filter.imRennen(zahl('weiter'))], ['raus', pr.filter.ausgeschieden(zahl('raus'))]]
    : [['alle', tx.filter.alle(zahl('alle'))], ['unterwegs', tx.filter.unterwegs(zahl('unterwegs'))], ...(art !== 'zeit' ? [['im-ziel', tx.filter.imZiel(zahl('im-ziel'))] as [Filter, string]] : [])];
  // Wechselt die Ansicht zwischen Runde und Pause, gilt wieder „Alle“.
  const gewaehlt: Filter = filterWahl.some(([f]) => f === filter) ? filter : 'alle';
  const q = suche.trim().toLowerCase();
  const sichtbar = laeufer.filter(l => (gewaehlt === 'alle' || l.stand.art === gewaehlt) && (!q || l.p.name.toLowerCase().includes(q) || l.p.startnummer.padStart(2, '0').includes(q)));
  const zuletzt = zuletztImZiel(s, ZULETZT_ANZAHL);
  const letzte = zuletzt[0]?.teilnehmer;

  // Fortschritt: bei fester Zeit die abgelaufene Laufzeit, sonst der Anteil derer, die im Ziel sind
  const aktive = st.aktive?.length ?? 0;
  const imZiel = st.imZiel?.length ?? 0;
  const dauerMs = st.endeUm !== undefined && z.start !== null ? st.endeUm - z.start : 0;
  const anteil = art === 'zeit' ? (dauerMs ? Math.min(1, (jetzt - (z.start ?? jetzt)) / dauerMs) : 0) : aktive ? imZiel / aktive : 0;
  const rest = st.endeUm !== undefined ? Math.max(0, Math.ceil((st.endeUm - jetzt) / 1000)) : null;
  const soll = rundenSoll(regeln);
  const fuehrung = klassisch && art === 'runden' ? Math.min(soll, Math.max(0, ...Object.values(z.durchfahrten).map(sp => sp.length)) + 1) : null;
  const imZielText = art === 'zeit' ? null : tx.imZiel(imZiel, aktive);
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

  // „Start zurücknehmen“: nur in den ersten 30 Sekunden und solange niemand erfasst ist (Rückmeldungen nach Prüfpunkt C)
  const startZurueck = kannStartZurueck(s.rennen, jetzt);
  async function nimmStartZurueck() {
    setStartFrage(false);
    const a = await s.eingabe({ art: 'start-zurueck' });
    melde(a.ok ? tx.startZurueck.erledigt : tx.startZurueck.zuSpaet, !a.ok);
  }

  const aktionen = (wo: 'breit' | 'schmal') => (
    <div className={'rc-aktionen ' + wo}>
      <button type="button" className="rl-knopf rc-plus" aria-label={tx.nachmelden} onClick={() => setNachmeldung(true)}><span aria-hidden="true">+</span></button>
      <button type="button" className="rl-knopf" onClick={leit.oeffneKorrektur}>{tx.korrekturAus}</button>
      <button type="button" className="rc-beenden" onClick={() => setBeenden(true)}>{tx.beenden}</button>
    </div>
  );

  return (
    <main className="rc">
      {paceRace ? (
        <div className="rc-oben pr">
          {ruht ? (
            <section className="rc-uhr pr-ruht">
              <div className="pr-ruht-text">
                <div className="rl-zeile">{pr.pause.abgeschlossen(ruht.runde + 1)}</div>
                <div className="pr-bilanz">{pr.pause.bilanz(ruht.weiter, ruht.raus)}</div>
                <p>
                  {[ruht.nichtZurueck.length || !ruht.aufgegeben.length ? pr.pause.nichtZurueck(ruht.nichtZurueck) : '', ruht.aufgegeben.length ? pr.pause.aufgegeben(ruht.aufgegeben) : ''].filter(Boolean).join(' ')}
                  {' '}{pr.pause.pauseSeit.vor}<b role="timer">{fmtZeit(Math.max(0, sek(jetzt - ruht.seit)))}</b>{pr.pause.pauseSeit.nach}
                </p>
              </div>
              <div className="pr-start">
                <button type="button" className="pr-starten" onClick={starte}>{pr.pause.starten((st.naechste ?? ruht.runde + 1) + 1)}</button>
                <LimitAngabe regeln={regeln} limitSek={st.naechstesLimit ?? limit} schneller />
              </div>
            </section>
          ) : (
            <section className={'rc-uhr pr-uhr' + (restSchluss <= 10 ? ' knapp' : '')}>
              {/* nur im Querformat sichtbar: stellt die angedockte Zieleingabe nach links bzw. rechts */}
              <button type="button" className="rc-seite" aria-label={tx.seiteWechseln} onClick={leit.wechsleSeite}><span aria-hidden="true">⇄</span></button>
              {startZurueck && (
                <button type="button" className="rc-start-zurueck" aria-label={tx.startZurueck.knopf} title={tx.startZurueck.knopf} onClick={() => setStartFrage(true)}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5v5h5" /><path d="M5.2 14.5A7.5 7.5 0 1 0 6.6 7.2L4 10" /></svg>
                </button>
              )}
              <div className="rl-zeile">{kopfZeile(regeln, st.runde)}</div>
              <div className="rc-uhr-zeile">
                <div className="pr-zeit">
                  <div className="rc-zeit" role="timer" aria-label={pr.zielschluss}>{fmtZeit(restSchluss)}</div>
                  <div className="pr-neben">
                    <span className="pr-bis">{restSchluss === 0 && st.offen.length > 0 ? pr.wartet : pr.bis}</span>
                    <LimitAngabe regeln={regeln} limitSek={limit} />
                    <span>{pr.rundenzeit} <b>{fmtZeit(Math.min(laufzeit, limit))}</b></span>
                  </div>
                </div>
                <div className="rc-stand">
                  {imZielText && <span><b>{imZielText.zahl}</b> {imZielText.rest}</span>}
                  <span className="klein">{pr.nochImRennen(aktive, imRennen)}</span>
                </div>
              </div>
              <div className="rc-balken" aria-hidden="true"><div style={{ width: `${limit ? Math.min(100, (bisSchluss / (limit * 1000)) * 100) : 0}%` }} /></div>
            </section>
          )}
          <LimitKasten regeln={regeln} runde={ruht ? st.naechste ?? ruht.runde + 1 : st.runde ?? 0} />
        </div>
      ) : (
        <div className="rc-oben">
          <section className="rc-uhr">
            {/* nur im Querformat sichtbar: stellt die angedockte Zieleingabe nach links bzw. rechts */}
            <button type="button" className="rc-seite" aria-label={tx.seiteWechseln} onClick={leit.wechsleSeite}><span aria-hidden="true">⇄</span></button>
            {startZurueck && (
              <button type="button" className="rc-start-zurueck" aria-label={tx.startZurueck.knopf} title={tx.startZurueck.knopf} onClick={() => setStartFrage(true)}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5v5h5" /><path d="M5.2 14.5A7.5 7.5 0 1 0 6.6 7.2L4 10" /></svg>
              </button>
            )}
            <div className="rl-zeile">{kopfZeile(regeln, st.runde)}</div>
            <div className="rc-uhr-zeile">
              <div className="rc-zeit" role="timer" aria-label={tx.rennzeit}>{fmtZeit(laufzeit)}</div>
              <div className="rc-stand">
                {imZielText && <span><b>{imZielText.zahl}</b> {imZielText.rest}</span>}
                {fuehrung !== null && <span className="klein">{tx.fuehrung(fuehrung, soll)}</span>}
              </div>
            </div>
            <div className="rc-balken" aria-hidden="true"><div style={{ width: `${Math.round(anteil * 100)}%` }} /></div>
          </section>
          <section className="rc-eingabe">
            {rest !== null ? (
              <div className="rc-rest">
                <div><div className="rl-marke">{rest > 0 ? tx.noch : tx.abgelaufen}</div><div className="rc-rest-zeit">{fmtZeit(rest)}</div></div>
                <span>{tx.bis(uhrzeit(st.endeUm!))}</span>
              </div>
            ) : (
              <div className="rc-rest">
                <div><div className="rl-marke">{tx.zieleingabe}</div><div className="rc-eingabe-text">{tx.zieleingabeText}</div></div>
              </div>
            )}
            <div className="rc-eingabe-knoepfe">
              <button type="button" className="rc-nummer" onClick={oeffneNummer}><span>123</span>{tx.startnummer}</button>
              <button type="button" className="rc-kamera" onClick={oeffneKamera}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" /><path d="M7 12h10" /></svg>
                {tx.kamera}
              </button>
            </div>
          </section>
        </div>
      )}

      <div className={'rc-filter' + (paceRace ? ' pr' : '')}>
        <label className="rl-suche">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input aria-label={tx.suchen} placeholder={tx.suchen} value={suche} onChange={ev => setSuche(ev.target.value)} autoComplete="off" />
        </label>
        {filterWahl.map(([f, text]) => <button key={f} type="button" className="rc-filterknopf" aria-pressed={gewaehlt === f} onClick={() => setFilter(f)}>{text}</button>)}
        {/* Pace Race: Die Zieleingabe sitzt in der Filterzeile – der Platz daneben gehört dem Limit (auf dem Smartphone unten). */}
        {paceRace && !ruht && (
          <div className="rc-filter-eingabe">
            <button type="button" className="rc-nummer" onClick={oeffneNummer}><span>123</span>{tx.startnummer}</button>
            <button type="button" className="rc-kamera" onClick={oeffneKamera}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" /><path d="M7 12h10" /></svg>
              {tx.kamera}
            </button>
          </div>
        )}
      </div>

      <div className="rc-liste" role="list" aria-label={tx.liste}>
        {sichtbar.map(({ p, stand }) => (
          <div key={p.id} role="listitem">
            {ruht ? (
              // in der Pause läuft keine Runde: Die Kacheln zeigen den Stand, erfassen lässt sich nichts
              <div className={'rc-kachel ' + stand.art + (stand.frisch ? ' frisch' : '')}>
                <span className="nr">{p.startnummer.padStart(2, '0')}</span>
                <span className="wer"><span className="name">{p.name}</span><span className="stand">{stand.text}</span></span>
              </div>
            ) : (
              <button type="button" className={'rc-kachel ' + stand.art + (letzte === p.id ? ' zuletzt' : '') + (stand.offen ? ' offen' : '') + (stand.nichtSchneller ? ' langsamer' : '')}
                onClick={() => void erfasse(p.id, 'tippen')}>
                <span className="nr">{p.startnummer.padStart(2, '0')}</span>
                <span className="wer"><span className="name">{p.name}</span><span className="stand">{stand.text}</span></span>
              </button>
            )}
          </div>
        ))}
        {sichtbar.length === 0 && <p className="rc-leer">{tx.nichtsGefunden}</p>}
      </div>

      {/* Smartphone: die seltenen Aktionen stehen unter der Liste, damit unten nur liegt, was man im Zieleinlauf mit dem Daumen braucht */}
      {aktionen('schmal')}

      <div className={'rc-unten' + (ruht ? ' ruht' : '')}>
        {/* Pace Race in der Pause: Es läuft keine Runde, also gibt es nichts zurückzunehmen. */}
        {ruht ? <span className="rc-luecke" /> : <ZuletztLeiste zuletzt={zuletzt} nimmZurueck={nimmZurueck} />}
        {aktionen('breit')}
        {/* Smartphone: Zieleingabe unten, mit einer Hand erreichbar (design/screens/iPhoneRaceControl) */}
        {!ruht && <div className="rc-eingabe-unten">
          <button type="button" className="rc-kamera" onClick={oeffneKamera}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" /><path d="M7 12h10" /></svg>
            {tx.kamera}
          </button>
          <button type="button" className="rc-nummer" onClick={oeffneNummer}><span>123</span>{tx.startnummer}</button>
        </div>}
      </div>

      {beenden && <BeendenFrage leit={leit} onZu={() => setBeenden(false)} />}
      {nachmeldung && <Nachmeldung leit={leit} onSchliessen={() => setNachmeldung(false)} />}
      {startFrage && (
        <Dialog titel={tx.startZurueck.frage.titel} onSchliessen={() => setStartFrage(false)} knoepfe={
          <>
            <Knopf art="neben" onClick={() => setStartFrage(false)}>{t.app.abbrechen}</Knopf>
            <Knopf onClick={() => void nimmStartZurueck()}>{tx.startZurueck.frage.ja}</Knopf>
          </>
        }>{tx.startZurueck.frage.text}</Dialog>
      )}
    </main>
  );
}
