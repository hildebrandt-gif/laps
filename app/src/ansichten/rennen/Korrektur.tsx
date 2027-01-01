/*
  Korrekturmodus (design/AENDERUNGEN.md „Korrekturmodus: Personen statt gemischter Liste“, Teilpaket 2.18; Vorlagen in
  design/korrekturmodus/).
  Links eine Zeile je Person in Startnummern-Reihenfolge, auch nicht Angetretene, Aufgegebene und Ausgeschiedene. Darüber
  eine einzige Zeile: Suche, die vier Filter „Alle · Unterwegs · Im Ziel · Raus“ (2.17 Nr. 2) und der Knopf „Verlauf“.
  Ein Tipp auf eine Person zeigt rechts (Smartphone: als Blatt) alle ihre Erfassungen in zeitlicher Reihenfolge, auch die
  nicht gezählten. Eine Erfassung antippen öffnet sie an Ort und Stelle: Zeit ändern, umbuchen, löschen; nicht gezählte:
  „Trotzdem zählen“. Darunter „Erfassung nachtragen“, „Status ändern“ und „Namen entfernen“.
  „Verlauf“ zeigt alle Erfassungen der Reihe nach, das Neueste oben, ohne Filter – für den Fall, dass man nicht weiß, bei
  wem etwas falsch gelandet ist.
  Classic Race mit mehreren Runden: In der Karte steht die Rundenzeit (sie wird auch geändert), klein daneben die
  Rennzeit („bei 04:21“); im Verlauf ist die Rennzeit der Hauptwert.
  Nur die Darstellung ist neu: Die Korrekturen selbst sind dieselben wie zuvor. Das Rennen läuft im Hintergrund weiter;
  jede Korrektur ist ein eigener Eintrag im Protokoll, Plätze und Strafen werden danach neu berechnet.
*/
import { useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { kachelStand, korrekturStand, korrekturVerlauf } from '../../app/rennanzeige';
import type { VerlaufZeile } from '../../app/rennanzeige';
import { eigenePrognosen, zeitText, zielzeitFuerAlle } from '../../app/schaetzlauf';
import { uhrzeit } from '../../app/useRennen';
import type { Eingabe } from '../../app/useRennen';
import { useApp } from '../../app/kontext';
import { anzeigeName } from '../../daten';
import { Dialog, Knopf as Schalter, useMeldung } from '../../design/bausteine';
import { aufloesungVon, ausfuehren, fmtZeit, glatt, kannRausZurueck, nachStartnummer, parseZeit, rundenSoll, sek, startartVon, startzeitVon, stoppuhrEinzeln, welleDer, mitDurchfahrten } from '../../rennlogik';
import type { Ausgang, ErfassungsStand, Kommando, Teilnehmer, Zeitaufloesung } from '../../rennlogik';
import { t } from '../../texte/de';
import type { Leitstand } from './Rennleitung';

const tk = t.startarten.korrektur;
const tx = t.rennen.korrektur;
const sk = t.schaetzlauf.korrektur;

type Knopf = { text: { titel: string; text: string }; rot?: boolean; tun: () => void };
/** Filter wie in Race Control, dazu „Raus“: nicht angetreten, aufgegeben, ausgeschieden */
type Filter = 'alle' | 'unterwegs' | 'im-ziel' | 'raus';
type Tue = (k: Eingabe, erfolg: string) => Promise<boolean>;

const nr = (p: Teilnehmer): string => p.startnummer.padStart(2, '0');
const NACHTRAG = 'nachtrag';

/** Kurzer Grund, warum eine Erfassung nicht zählt – steht dort, wo sonst die Quelle steht. */
function grundKurz(e: ErfassungsStand): string {
  const g = tx.grundKurz;
  if (e.grund === 'doppelt') return e.quelle === 'scan' ? g.doppelscan : e.quelle === 'tippen' ? g.doppeltGetippt : g.doppelt;
  if (e.zustand === 'verworfen') return g.verworfen;
  if (e.zustand === 'zurueckgenommen') return g.zurueckgenommen;
  switch (e.grund) {
    case 'nachfrage': case 'scansperre': case 'schon-offen': return g.zuSchnell;
    case 'zeit-abgelaufen': return g.zuSpaet;
    case 'im-ziel': case 'schon-erfasst': return g.schonImZiel;
    case 'aufgegeben': return g.aufgegeben;
    case 'ausgeschieden': return g.ausgeschieden;
    case 'fertig': return g.laeuftNichtMit;
    case 'nicht-angetreten': return g.nichtAngetreten;
    case 'limit-ueberschritten': return g.nachZielschluss;
    case 'ungueltige-zeit': return g.zeitPasstNicht;
    default: return tx.quelle[e.quelle];
  }
}
/** „Runde 2“, bei einer einzelnen Strecke „Ziel“, in der letzten Runde eines Classic Race „Runde 3 · Ziel“ (kurz, für die schmale Spalte im Verlauf: „Runde 3“); nicht gezählt: „nicht gezählt“ oder „offen“. */
function zeilenName(leit: Leitstand, v: VerlaufZeile, kurz = false): string {
  if (v.art === 'erfassung') return v.erfassung.zustand === 'offen' ? tx.offenKurz : tx.nichtGezaehltKurz;
  const regeln = leit.s.rennen.regeln;
  if (regeln.format === 'stoppuhr') {
    // Stoppuhr: „D2 · Runde 1“ – gezählt je Durchgang; mit nur einem Durchgang „Runde 1“
    const zeiten = leit.s.W.zeilen.find(r => r.teilnehmer.id === v.teilnehmer.id)?.abschnitte ?? [];
    const dg = zeiten[v.runde]?.durchgang ?? 0;
    const n = zeiten.slice(0, v.runde + 1).filter(a => (a?.durchgang ?? 0) === dg).length;
    return t.stoppuhr.person.zeile(regeln.einheit ?? 'runden', (leit.s.st.durchgaenge?.length ?? 0) > 1 ? dg + 1 : null, n);
  }
  const soll = mitDurchfahrten(regeln.format) ? rundenSoll(regeln) : Infinity;
  return soll === 1 ? tx.ziel : v.runde + 1 === soll && !kurz ? tx.rundeZiel(v.runde + 1) : tx.runde(v.runde + 1);
}
const zeilenQuelle = (v: VerlaufZeile): string => (v.art === 'erfassung' ? grundKurz(v.erfassung) : tx.quelle[v.quelle ?? 'korrektur']);

export function Korrektur({ leit, onEnde }: { leit: Leitstand; onEnde: () => void }) {
  const { s, oeffneNummer } = leit;
  const melde = useMeldung();
  const { z, st } = s;
  const regeln = s.rennen.regeln;
  const aufl = aufloesungVon(regeln);
  const klassisch = mitDurchfahrten(regeln.format);
  const paceUp = regeln.format === 'pace-up';
  const strecke = klassisch && rundenSoll(regeln) === 1;
  // Stoppuhr: Niemand ist „unterwegs“, „im Ziel“ oder „raus“ – keine Filter, kein „Status ändern“; nachgetragen wird je Durchgang
  const stoppuhr = regeln.format === 'stoppuhr';
  const su = t.stoppuhr.korrektur;
  const durchgaenge = st.durchgaenge ?? [];
  const [nachtragIn, setNachtragIn] = useState<number | null>(null);
  const nachtragDurchgang = nachtragIn !== null && nachtragIn < durchgaenge.length ? nachtragIn : Math.max(0, durchgaenge.length - 1);
  const { speicher } = useApp();
  // Schätzlauf: Prognosen und die gemeinsame Zielzeit sind seit dem Start gesperrt – hier lassen sich Tippfehler korrigieren
  // und fehlende Prognosen nachtragen (jeweils ein Eintrag im Protokoll, die Plätze werden neu gerechnet).
  const mitPrognose = eigenePrognosen(regeln) && z.start !== null;
  const zielzeit = z.start !== null ? zielzeitFuerAlle(s) : null;
  // Wellen- und Einzelstart: Der Start einer Welle bzw. Person lässt sich richtigstellen (die Netto-Zeiten rechnen neu).
  const startart = startartVon(regeln);

  const [ansicht, setAnsicht] = useState<'personen' | 'verlauf'>('personen');
  /** Personen: die gewählte Person */
  const [personId, setPersonId] = useState<string | null>(null);
  /** welche Erfassung in der Karte der Person offen ist; undefined = von selbst (genau eine Erfassung: offen), null = keine */
  const [auf, setAuf] = useState<string | null | undefined>(undefined);
  /** Verlauf: die gewählte Erfassung */
  const [zeileId, setZeileId] = useState<string | null>(null);
  const [fenster, setFenster] = useState<null | 'name' | 'zielzeit' | { von: Teilnehmer; runde: number }>(null);
  const [suche, setSuche] = useState('');
  const [filter, setFilter] = useState<Filter>('alle');

  const verlauf = useMemo(() => korrekturVerlauf(s), [s]);
  const staende = useMemo(() => new Map(s.rennen.teilnehmer.map(p => [p.id, korrekturStand(s, p)])), [s]);
  const zahl = (f: Filter) => (f === 'alle' ? staende.size : [...staende.values()].filter(x => x.art === f).length);
  const filterWahl: [Filter, string][] = stoppuhr ? [] : [
    ['alle', t.rennen.control.filter.alle(zahl('alle'))], ['unterwegs', t.rennen.control.filter.unterwegs(zahl('unterwegs'))],
    ['im-ziel', t.rennen.control.filter.imZiel(zahl('im-ziel'))], ['raus', tx.filterRaus(zahl('raus'))]
  ];
  const q = suche.trim().toLowerCase();
  const gesucht = (p: Teilnehmer) => !q || p.name.toLowerCase().includes(q) || nr(p).includes(q);
  const personen = [...s.rennen.teilnehmer].sort(nachStartnummer).filter(p => (filter === 'alle' || staende.get(p.id)?.art === filter) && gesucht(p));
  const sichtbar = verlauf.filter(v => gesucht(v.teilnehmer));

  const person = ansicht === 'personen' && personId ? s.rennen.teilnehmer.find(p => p.id === personId) : undefined;
  // alle Erfassungen der Person in zeitlicher Reihenfolge, die älteste oben
  const erfassungen = person ? verlauf.filter(v => v.teilnehmer.id === person.id).reverse() : [];
  const gewaehlt = ansicht === 'verlauf' && zeileId ? verlauf.find(v => v.schluessel === zeileId) : undefined;

  const fehlerText = (a: Ausgang): string => (a.ok ? '' : tx.fehler[a.grund] ?? t.rennen.grund[a.grund] ?? tx.fehlerSonst);
  /** Korrektur ausführen und speichern; das Ergebnis wird kurz gemeldet. */
  const tue: Tue = async (k, erfolg) => {
    const a = await s.eingabe(k);
    melde(a.ok ? erfolg : fehlerText(a), !a.ok);
    return a.ok;
  };
  /** Ginge diese Korrektur gerade? (rechnet nur, speichert nichts) */
  const geht = (k: Eingabe): boolean => ausfuehren(s.rennen, { ...k, zeit: Date.now() } as Kommando, () => 'probe').ok;

  /* ---------- Was sich für die gewählte Person korrigieren lässt ---------- */
  const knoepfe: Knopf[] = []; // „Status ändern“
  let nachtrag: number | null = null; // Runde (0 = erste), für die sich eine Zeit nachtragen lässt
  if (person) {
    const id = person.id, name = person.name;
    if (klassisch) {
      const i = z.durchfahrten[id]?.length ?? 0;
      if (geht({ art: 'zeit', teilnehmer: id, runde: i, sek: 1 })) nachtrag = i;
    } else {
      for (let r = z.runden.length - 1; r >= 0 && nachtrag === null; r--) {
        if (z.runden[r]!.zeiten[id] === undefined && geht({ art: 'zeit', teilnehmer: id, runde: r, sek: 1 })) nachtrag = r;
      }
    }
    const raus = z.raus[id] !== undefined;
    if (stoppuhr) { /* ohne Wertung gibt es keinen Status zu ändern */ }
    else if (z.dns[id]) {
      if (geht({ art: 'nicht-angetreten', teilnehmer: id, an: false })) knoepfe.push({ text: tx.dnsZurueck, tun: () => void tue({ art: 'nicht-angetreten', teilnehmer: id, an: false }, tx.dnsZurueck.getan(name)) });
    } else if (raus) {
      if (paceUp && !kannRausZurueck(s.rennen, id)) {
        if (geht({ art: 'raus', teilnehmer: id, an: false })) knoepfe.push({ text: tx.wiederEin, tun: () => void s.eingabe({ art: 'raus', teilnehmer: id, an: false }).then(a => melde(a.ok ? tx.wiederEin.getan(name, (a.runde ?? 0) + 1) : fehlerText(a), !a.ok)) });
      } else if (kannRausZurueck(s.rennen, id)) {
        const text = paceUp ? tx.versehen : tx.wiederHolen;
        knoepfe.push({ text, tun: () => void tue({ art: 'raus', teilnehmer: id, an: false, ...(paceUp ? { versehen: true } : {}) }, text.getan(name)) });
      }
    } else {
      const fertig = klassisch && (z.durchfahrten[id]?.length ?? 0) >= rundenSoll(regeln);
      // nach dem Ende nur noch für jemanden ohne jede Erfassung (Status richtigstellen, Teilpaket 2.17 Nr. 14)
      if (!fertig && (st.phase !== 'beendet' || geht({ art: 'raus', teilnehmer: id, an: true }))) {
        const text = paceUp ? tx.fertig : tx.aufgabe;
        knoepfe.push({ text, rot: true, tun: () => void tue({ art: 'raus', teilnehmer: id, an: true }, text.getan(name)) });
      }
      if (geht({ art: 'nicht-angetreten', teilnehmer: id, an: true })) knoepfe.push({ text: tx.dns, tun: () => void tue({ art: 'nicht-angetreten', teilnehmer: id, an: true }, tx.dns.getan(name)) });
    }
  }
  const eigenerStart = person && !z.dns[person.id] ? startzeitVon(s.rennen, person.id) : null;
  const eigeneWelle = person ? welleDer(s.rennen, person.id) : 1;
  // Immer nur eine Erfassung offen. Von selbst offen: die einzige Erfassung – oder, wenn es noch keine gibt, das Nachtragen.
  const vonSelbst = erfassungen.length === 1 ? erfassungen[0]!.schluessel : erfassungen.length === 0 && nachtrag !== null ? NACHTRAG : null;
  const offeneZeile = auf === undefined || (auf !== null && auf !== NACHTRAG && !erfassungen.some(v => v.schluessel === auf)) ? vonSelbst : auf;

  /* „Namen entfernen“: nur solange die Person einen Namen hat. Kein Eintrag im Protokoll – am Rennen ändert sich nichts. */
  const teilnahme = person ? s.daten.teilnahmen.find(x => x.id === person.id) : undefined;
  const hatNamen = !!teilnahme && anzeigeName(teilnahme) !== '';
  async function entferneNamen() {
    setFenster(null);
    if (!teilnahme) return;
    try {
      await speicher.nameEntfernen(teilnahme.id);
      await s.neuLaden();
      melde(tx.nameEntfernen.getan(t.rennen.ohneNamen(teilnahme.startnummer.padStart(2, '0'))));
    } catch { melde(tx.nameEntfernen.fehler, true); }
  }

  const waehlePerson = (id: string, offen?: string) => { setPersonId(id); setAuf(offen); };
  const zeige = (neu: 'personen' | 'verlauf') => { setAnsicht(neu); setSuche(''); };
  /** Verlauf → „Alle Erfassungen von …“: zur Person wechseln, dieselbe Erfassung bleibt offen */
  const zurPerson = (v: VerlaufZeile) => { zeige('personen'); setFilter('alle'); waehlePerson(v.teilnehmer.id, v.schluessel); };
  const schliesse = () => { setPersonId(null); setZeileId(null); };

  const laeuft = st.phase === 'laeuft';
  const offen = person !== undefined || gewaehlt !== undefined;
  const lupe = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>;
  const sucheFeld = (
    <label className="kr-suche">
      {lupe}
      <input aria-label={tx.personSuchen} placeholder={tx.personSuchen} value={suche} onChange={ev => setSuche(ev.target.value)} autoComplete="off" />
    </label>
  );
  const inhalt = (v: VerlaufZeile) => (
    <ErfassungInhalt key={v.schluessel} leit={leit} v={v} tue={tue} onUmbuchen={() => v.art === 'einlauf' && setFenster({ von: v.teilnehmer, runde: v.runde })} />
  );

  return (
    <main className="kr">
      <div className="kr-banner">
        <span>{laeuft ? <>{tx.banner.vor}<b>{tx.banner.fett}</b>{stoppuhr ? su.bannerNach : tx.banner.nach}</> : stoppuhr ? su.bannerRuhe : tx.bannerRuhe}</span>
        {zielzeit !== null && <button type="button" className="rl-knopf" onClick={() => setFenster('zielzeit')}>{sk.zielzeit.knopf(zeitText(zielzeit))}</button>}
        {laeuft && s.optionen.nummer && <button type="button" className="rl-knopf kr-nummer" onClick={oeffneNummer}><b>123</b>{t.rennen.control.startnummer}</button>}
        <button type="button" className="kr-beenden" onClick={onEnde}>{tx.beenden}</button>
      </div>

      <div className="kr-spalten">
        {ansicht === 'personen' ? (
          <section className="kr-verlauf" aria-label={tx.personen}>
            <div className="kr-verlauf-kopf">
              {sucheFeld}
              {filterWahl.length > 0 && <div className="rc-filterknoepfe">
                {filterWahl.map(([f, text]) => <button key={f} type="button" className="rc-filterknopf" aria-pressed={filter === f} onClick={() => setFilter(f)}>{text}</button>)}
              </div>}
              <button type="button" className="kr-wechsel" onClick={() => { zeige('verlauf'); setPersonId(null); }}>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" /></svg>
                {tx.verlauf.knopf}
              </button>
            </div>
            <div className="kr-zeilen">
              {personen.length === 0 && <p className="kr-leer">{s.rennen.teilnehmer.length === 0 ? tx.keinePersonen : t.rennen.control.nichtsGefunden}</p>}
              {personen.map(p => {
                const stand = staende.get(p.id)!;
                const an = person?.id === p.id;
                return (
                  <button key={p.id} type="button" aria-pressed={an} className={'kr-zeile person ' + stand.art + (an ? ' gewaehlt' : '')} onClick={() => waehlePerson(p.id)}>
                    <b className="kr-nr">{nr(p)}</b>
                    <b className="kr-name">{p.name}</b>
                    <span className="kr-stand">{stand.text}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : (
          <section className="kr-verlauf" aria-label={tx.verlauf.titel}>
            <div className="kr-verlauf-kopf">
              <button type="button" className="kr-wechsel" onClick={() => { zeige('personen'); setZeileId(null); }}><span aria-hidden="true">‹</span>{tx.verlauf.zurueck}</button>
              <span className="kr-verlauf-titel"><b>{tx.verlauf.titel}</b> {tx.verlauf.anzahl(verlauf.length)}</span>
              {sucheFeld}
            </div>
            <div className="kr-zeilen">
              {sichtbar.length === 0 && <p className="kr-leer">{verlauf.length === 0 ? tx.verlauf.leer : t.rennen.control.nichtsGefunden}</p>}
              {sichtbar.map(v => (
                <button key={v.schluessel} type="button" aria-pressed={gewaehlt === v}
                  className={'kr-zeile' + (gewaehlt === v ? ' gewaehlt' : '') + (v.art === 'erfassung' ? ' ohne' : '')} onClick={() => setZeileId(v.schluessel)}>
                  <span className="kr-runde">{zeilenName(leit, v, true)}</span>
                  <b className="kr-nr">{nr(v.teilnehmer)}</b>
                  <b className="kr-name">{v.teilnehmer.name}</b>
                  {/* Classic Race mit mehreren Runden: Hauptwert ist die Rennzeit – nach ihr ist der Verlauf sortiert */}
                  <span className="kr-zeit">{fmtZeit(v.rennzeit ?? v.sek, aufl)}</span>
                  <span className="kr-quelle">{zeilenQuelle(v)}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        <aside className={'kr-seite' + (offen ? ' offen' : '')} aria-label={tx.ausgewaehlt}>
          {!offen && <p className="kr-nichts">{ansicht === 'personen' ? tx.nichtsGewaehlt : tx.nichtsGewaehltVerlauf}</p>}
          {person && (
            <>
              <section className="kr-karte">
                <Kopf onZu={schliesse} />
                <div className="kr-wer"><b>{person.name}</b><span>{nr(person)} · {staende.get(person.id)?.karte}</span></div>
                <span className="kr-marke leise">{tx.erfassungen(erfassungen.length)}</span>
                {erfassungen.length === 0 && <p className="kr-klein">{tx.keineErfassung}</p>}
                {(erfassungen.length > 0 || nachtrag !== null) && (
                  <div className="kr-erf">
                    {erfassungen.map(v => {
                      const an = offeneZeile === v.schluessel;
                      return (
                        <div key={v.schluessel} className={'kr-erf-zeile' + (an ? ' offen' : '') + (v.art === 'erfassung' ? ' ohne' : '')}>
                          <button type="button" aria-expanded={an} onClick={() => setAuf(an ? null : v.schluessel)}>
                            <b className="kr-erf-was">{zeilenName(leit, v)}</b>
                            <b className="kr-zeit">{fmtZeit(v.sek, aufl)}{v.rennzeit !== undefined && <small>{tx.bei(fmtZeit(v.rennzeit, aufl))}</small>}</b>
                            <span className="kr-quelle">{zeilenQuelle(v)}</span>
                            <span className="kr-erf-pfeil" aria-hidden="true">{an ? '▾' : '›'}</span>
                          </button>
                          {an && <div className="kr-erf-inhalt">{inhalt(v)}</div>}
                        </div>
                      );
                    })}
                    {nachtrag !== null && (
                      <div className={'kr-erf-zeile nachtrag' + (offeneZeile === NACHTRAG ? ' offen' : '')}>
                        <button type="button" aria-expanded={offeneZeile === NACHTRAG} onClick={() => setAuf(offeneZeile === NACHTRAG ? null : NACHTRAG)}>
                          <b className="kr-erf-was"><span aria-hidden="true">+ </span>{stoppuhr ? su.nachtragen.zeile : tx.nachtragen.zeile}</b>
                          <span className="kr-erf-pfeil" aria-hidden="true">{offeneZeile === NACHTRAG ? '▾' : '›'}</span>
                        </button>
                        {offeneZeile === NACHTRAG && stoppuhr && (
                          <div className="kr-erf-inhalt">
                            {durchgaenge.length > 1 && (
                              <div className="lb-umschalter su-wohin" role="radiogroup" aria-label={su.nachtragen.wohin}>
                                {durchgaenge.map((_, i) => <button key={i} type="button" role="radio" aria-checked={nachtragDurchgang === i} onClick={() => setNachtragIn(i)}>{t.stoppuhr.durchgang(i + 1)}</button>)}
                              </div>
                            )}
                            <ZeitFeld key={person.id + '/' + nachtrag + '/' + nachtragDurchgang} titel={su.nachtragen.feld(regeln.einheit ?? 'runden')} anfang="" knopf={tx.nachtragen.knopf} a={aufl}
                              hinweis={<span className="kr-klein">{su.nachtragen.hinweis}</span>}
                              onSpeichern={async sekunden => {
                                const ok = await tue({ art: 'zeit', teilnehmer: person.id, runde: nachtrag!, sek: sekunden, durchgang: nachtragDurchgang }, tx.nachtragen.getan(person.name));
                                if (ok) setAuf(null);
                                return ok;
                              }} />
                          </div>
                        )}
                        {offeneZeile === NACHTRAG && !stoppuhr && (
                          <div className="kr-erf-inhalt">
                            <ZeitFeld key={person.id + '/' + nachtrag} titel={strecke ? tx.nachtragen.ziel : klassisch ? tx.nachtragen.rennzeit(nachtrag + 1) : tx.nachtragen.runde(nachtrag + 1)} anfang="" knopf={tx.nachtragen.knopf} a={aufl}
                              onSpeichern={async sekunden => {
                                const runde = nachtrag!;
                                // Classic Race: Eingetragen wird die Rennzeit beim Zieleinlauf (die steht auf der Uhr), gespeichert die Rundenzeit.
                                const davor = klassisch ? sek(z.durchfahrten[person.id]?.[runde - 1] ?? 0, aufl) : 0;
                                if (sekunden <= davor) { melde(tx.fehler['ungueltige-zeit']!, true); return false; }
                                const ok = await tue({ art: 'zeit', teilnehmer: person.id, runde, sek: glatt(sekunden - davor) }, tx.nachtragen.getan(person.name));
                                if (ok) setAuf(`${person.id}/${runde}`);
                                return ok;
                              }} />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </section>
              {startart !== 'gemeinsam' && eigenerStart !== null && (
                <section className="kr-weitere kr-startzeit">
                  <span className="kr-marke">{tk.marke}</span>
                  <UhrzeitFeld key={person.id + '/' + eigenerStart} titel={startart === 'wellen' ? tk.titelWelle(eigeneWelle) : tk.titelPerson(person.name)} jetzt={eigenerStart} knopf={tk.knopf}
                    hinweis={<span className="kr-klein">{startart === 'wellen' ? tk.hinweisWelle(eigeneWelle) : stoppuhr ? t.stoppuhr.korrektur.start.hinweis : tk.hinweisPerson}</span>}
                    onSpeichern={async neueZeit => {
                      const a = await s.eingabe(startart === 'wellen' ? { art: 'startzeit', welle: eigeneWelle, neueZeit } : { art: 'startzeit', teilnehmer: person.id, neueZeit });
                      melde(a.ok ? (startart === 'wellen' ? tk.getanWelle(eigeneWelle) : tk.getanPerson(person.name)) : a.grund === 'ungueltige-zeit' ? (stoppuhr ? t.stoppuhr.korrektur.start.zuSpaet : tk.zuSpaet) : fehlerText(a), !a.ok);
                      return a.ok;
                    }} />
                </section>
              )}
              {mitPrognose && !z.dns[person.id] && (
                <section className="kr-weitere kr-prognose">
                  <span className="kr-marke">{sk.prognose}</span>
                  <ZeitFeld key={person.id + '/' + (s.W.zeilen.find(zeile => zeile.teilnehmer.id === person.id)?.prognose ?? '')} titel={t.schaetzlauf.feld.fuer(person.name)}
                    anfang={(() => { const p = s.W.zeilen.find(zeile => zeile.teilnehmer.id === person.id)?.prognose; return p != null ? zeitText(p) : ''; })()} knopf={sk.speichern}
                    hinweis={<span className="kr-klein">{sk.prognoseText}</span>}
                    onSpeichern={sekunden => tue({ art: 'prognose', teilnehmer: person.id, sek: sekunden }, sk.gespeichert(person.name))} />
                </section>
              )}
              {knoepfe.length > 0 && (
                <section className="kr-weitere">
                  <span className="kr-marke">{tx.status}</span>
                  {knoepfe.map(k => (
                    <button key={k.text.titel} type="button" className={k.rot ? 'rot' : ''} onClick={k.tun}><span>{k.text.titel}</span><span>{k.text.text}</span></button>
                  ))}
                </section>
              )}
              {hatNamen && <button type="button" className="kr-name-weg" onClick={() => setFenster('name')}>{tx.nameEntfernen.knopf}</button>}
            </>
          )}
          {gewaehlt && (
            <>
              <section className="kr-karte">
                <Kopf onZu={schliesse} />
                <div className="kr-wer">
                  <b>{gewaehlt.teilnehmer.name}</b>
                  <span>{[nr(gewaehlt.teilnehmer), zeilenName(leit, gewaehlt), ...(gewaehlt.rennzeit !== undefined ? [tx.bei(fmtZeit(gewaehlt.rennzeit, aufl))] : []), gewaehlt.art === 'einlauf' ? tx.per(zeilenQuelle(gewaehlt)) : zeilenQuelle(gewaehlt)].join(' · ')}</span>
                </div>
                {inhalt(gewaehlt)}
              </section>
              <section className="kr-weitere">
                <span className="kr-marke">{tx.weitere}</span>
                <button type="button" onClick={() => zurPerson(gewaehlt)}><span>{tx.verlauf.zurPerson.titel(gewaehlt.teilnehmer.name)}</span><span>{tx.verlauf.zurPerson.text}</span></button>
              </section>
            </>
          )}
        </aside>
      </div>

      {fenster === 'name' && person && (
        <Dialog titel={tx.nameEntfernen.titel} onSchliessen={() => setFenster(null)} knoepfe={
          <>
            <Schalter art="neben" onClick={() => setFenster(null)}>{t.app.abbrechen}</Schalter>
            <Schalter art="gefahr" onClick={() => void entferneNamen()}>{tx.nameEntfernen.ja}</Schalter>
          </>
        }><b>{person.name} · {nr(person)}</b><br />{tx.nameEntfernen.text}</Dialog>
      )}
      {fenster === 'zielzeit' && zielzeit !== null && (
        <div className="rl-schleier oben" onClick={e => { if (e.target === e.currentTarget) setFenster(null); }}>
          <section className="kr-wahl kr-zielzeit" role="dialog" aria-modal="true" aria-labelledby="kr-zielzeit-titel">
            <div className="kr-wahl-kopf">
              <h2 id="kr-zielzeit-titel">{sk.zielzeit.titel}</h2>
              <button type="button" className="kr-zu immer" aria-label={t.rennen.nummer.schliessen} onClick={() => setFenster(null)}>✕</button>
            </div>
            <p className="kr-klein">{sk.zielzeit.text}</p>
            <ZeitFeld titel={sk.zielzeit.feld} anfang={zeitText(zielzeit)} knopf={sk.zielzeit.speichern}
              onSpeichern={async sekunden => {
                const ok = await tue({ art: 'zielzeit', sek: sekunden }, sk.zielzeit.gespeichert(zeitText(sekunden)));
                if (ok) setFenster(null);
                return ok;
              }} />
          </section>
        </div>
      )}
      {fenster && fenster !== 'name' && fenster !== 'zielzeit' && (
        <Umbuchen leit={leit} von={fenster.von} runde={fenster.runde} onZu={() => setFenster(null)}
          onFertig={nach => {
            // weiter bei der Person, die den Zieleinlauf jetzt hat
            const neu = `${nach.id}/${fenster.runde}`;
            setFenster(null);
            if (ansicht === 'personen') waehlePerson(nach.id, neu); else setZeileId(neu);
          }} />
      )}
    </main>
  );
}

function Kopf({ onZu }: { onZu: () => void }) {
  return (
    <div className="kr-karte-kopf">
      <span className="kr-marke">{tx.ausgewaehlt}</span>
      <button type="button" className="kr-zu" aria-label={tx.schliessen} onClick={onZu}>✕</button>
    </div>
  );
}

/** Eingabe einer Zeit („8:47“, „08:47“, „847“; in Zehntel-Events auch „12,3“ und „1:02,3“). Gespeichert wird erst mit dem Knopf. */
function ZeitFeld({ titel, anfang, knopf, hinweis, a = 'sekunden', onSpeichern }: { titel: string; anfang: string; knopf: string; hinweis?: ReactNode; /** Auflösung des Events (Prognosen und Zielzeiten: immer Sekunden) */ a?: Zeitaufloesung; onSpeichern: (sek: number) => Promise<boolean> }) {
  const [text, setText] = useState(anfang);
  const [fehler, setFehler] = useState(false);
  async function speichern(ev: FormEvent) {
    ev.preventDefault();
    const sekunden = parseZeit(text, a);
    if (sekunden === null) { setFehler(true); return; }
    setFehler(false);
    await onSpeichern(sekunden);
  }
  return (
    <form className="kr-zeitfeld" onSubmit={ev => void speichern(ev)}>
      <label>{titel}
        <input value={text} inputMode="decimal" autoComplete="off" placeholder={a === 'zehntel' ? '00:00,0' : '00:00'} aria-invalid={fehler} onChange={ev => { setText(ev.target.value); setFehler(false); }} />
      </label>
      {fehler && <span className="kr-fehler" role="alert">{a === 'zehntel' ? tx.zeitUngueltigZehntel : tx.zeitUngueltig}</span>}
      {hinweis}
      <button type="submit" className="kr-speichern">{knopf}</button>
    </form>
  );
}

/** Startzeit als Uhrzeit („18:05:30“) am Tag des bisherigen Starts. */
function UhrzeitFeld({ titel, jetzt, knopf, hinweis, onSpeichern }: { titel: string; jetzt: number; knopf: string; hinweis?: ReactNode; onSpeichern: (zeitpunkt: number) => Promise<boolean> }) {
  const [text, setText] = useState(uhrzeit(jetzt));
  const [fehler, setFehler] = useState(false);
  async function speichern(ev: FormEvent) {
    ev.preventDefault();
    const m = /^(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?$/.exec(text.trim());
    const [h, min, s] = m ? [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)] : [99, 0, 0];
    if (h > 23 || min > 59 || s > 59) { setFehler(true); return; }
    setFehler(false);
    const d = new Date(jetzt);
    // die Bruchteile der Sekunde bleiben, wenn nur die Anzeige bestätigt wird – sonst gilt die volle Sekunde
    d.setHours(h, min, s, text.trim() === uhrzeit(jetzt) ? d.getMilliseconds() : 0);
    await onSpeichern(d.getTime());
  }
  return (
    <form className="kr-zeitfeld" onSubmit={ev => void speichern(ev)}>
      <label>{titel}
        <input value={text} inputMode="decimal" autoComplete="off" placeholder="00:00:00" aria-invalid={fehler} onChange={ev => { setText(ev.target.value); setFehler(false); }} />
      </label>
      {fehler && <span className="kr-fehler" role="alert">{tk.ungueltig}</span>}
      {hinweis}
      <button type="submit" className="kr-speichern">{knopf}</button>
    </form>
  );
}

/**
 * Was sich an einer Erfassung korrigieren lässt – in der Karte der Person unter der aufgeklappten Zeile, im Verlauf in der Karte.
 * Gezählter Zieleinlauf: Zeit ändern, umbuchen, löschen. Nicht gezählt: nachträglich werten („Trotzdem zählen“), eine offene
 * verwerfen oder – nach Ablauf der festen Laufzeit erfasst – den Zeitpunkt richtigstellen.
 */
function ErfassungInhalt({ leit, v, tue, onUmbuchen }: { leit: Leitstand; v: VerlaufZeile; tue: Tue; onUmbuchen: () => void }) {
  const { s } = leit;
  const p = v.teilnehmer;
  if (v.art === 'einlauf') {
    const regeln = s.rennen.regeln;
    const strecke = mitDurchfahrten(regeln.format) && rundenSoll(regeln) === 1;
    const stoppuhr = regeln.format === 'stoppuhr';
    const su = t.stoppuhr.korrektur;
    const aufl = aufloesungVon(regeln);
    return (
      <>
        <ZeitFeld key={v.sek} titel={stoppuhr ? su.zeit(regeln.einheit ?? 'runden') : strecke ? tx.zielzeit : tx.zeitRunde} anfang={fmtZeit(v.sek, aufl)} knopf={tx.zeitSpeichern} a={aufl}
          onSpeichern={sekunden => tue({ art: 'zeit', teilnehmer: p.id, runde: v.runde, sek: sekunden }, tx.zeitGespeichert(p.name))} />
        <div className="kr-zwei">
          {/* Stoppuhr, einzeln gestartet: Jede Zeit gehört zu ihrem eigenen Start – umbuchen gibt es dort nicht. */}
          {!stoppuhrEinzeln(regeln) && <button type="button" className="rl-knopf" aria-label={tx.umbuchen.titel} onClick={onUmbuchen}>{tx.umbuchen.kurz}</button>}
          <button type="button" className="rl-knopf" aria-label={stoppuhr ? su.loeschen.titel : tx.loeschen.titel} onClick={() => void tue({ art: 'zeit', teilnehmer: p.id, runde: v.runde, sek: null }, stoppuhr ? su.loeschen.getan(p.name) : tx.loeschen.getan(p.name))}>{tx.loeschen.kurz}</button>
        </div>
      </>
    );
  }
  const e = v.erfassung;
  const h = t.rennen.hinweis;
  const start = startzeitVon(s.rennen, p.id) ?? s.z.start; // Wellen- und Einzelstart: die eigene Uhr
  const zuSpaet = e.grund === 'zeit-abgelaufen' && start !== null;
  const aufl = aufloesungVon(s.rennen.regeln);
  const warum = e.zustand === 'offen' ? tx.offenText : e.grund === 'doppelt' ? tx.zustandLang.doppelt
    : e.zustand === 'abgelehnt' ? t.rennen.grund[e.grund ?? 'unbekannt'] ?? t.rennen.grundSonst : tx.zustandLang[e.zustand as 'verworfen' | 'zurueckgenommen'];
  return (
    <>
      <p className="kr-warum">{warum}<span className="kr-klein">{tx.erfasstUm(uhrzeit(e.zeit), tx.quelle[e.quelle])}</span></p>
      {zuSpaet ? (
        <ZeitFeld titel={tx.richtigstellen.feld} anfang={fmtZeit(sek(e.zeit - start, aufl), aufl)} knopf={tx.richtigstellen.knopf} a={aufl} hinweis={<span className="kr-klein">{tx.richtigstellen.hinweis}</span>}
          onSpeichern={sekunden => tue({ art: 'erfassung-zeit', erfassung: e.id, neueZeit: start + Math.round(sekunden * 1000) }, tx.richtigstellen.getan(p.name))} />
      ) : (
        <div className="kr-zwei">
          {e.zustand === 'offen' && <button type="button" className="rl-knopf" onClick={() => void tue({ art: 'entscheidung', erfassung: e.id, ergebnis: 'verworfen' }, h.verworfen(p.name))}>{tx.verwerfen}</button>}
          <button type="button" className="kr-speichern" onClick={() => void tue({ art: 'entscheidung', erfassung: e.id, ergebnis: 'bestaetigt' }, h.gezaehlt(p.name))}>{tx.zaehlen}</button>
        </div>
      )}
    </>
  );
}

/**
 * Zieleinlauf auf eine andere Person umbuchen (Korrekturmodus und Läufer-Details): Person wählen; hat sie für diese
 * Runde schon eine Erfassung, wird erst nachgefragt – keine doppelte Runde.
 */
export function Umbuchen({ leit, von, runde, onFertig, onZu }: { leit: Leitstand; von: Teilnehmer; /** 0 = erste Runde */ runde: number; onFertig: (nach: Teilnehmer) => void; onZu: () => void }) {
  const melde = useMeldung();
  const [ersetzen, setErsetzen] = useState<Teilnehmer | null>(null);
  // Stoppuhr: Es gibt keinen „Zieleinlauf“ – umgebucht wird eine Zeit
  const worte = leit.s.rennen.regeln.format === 'stoppuhr' ? t.stoppuhr.korrektur.umbuchen : tx.umbuchen;
  async function buche(nach: Teilnehmer, ja = false) {
    const a = await leit.s.eingabe({ art: 'umbuchen', von: von.id, nach: nach.id, runde, ...(ja ? { ersetzen: true } : {}) });
    if (a.ok) { melde(worte.getan(von.name, nach.name)); onFertig(nach); }
    else if (a.grund === 'schon-erfasst' && !ja) setErsetzen(nach);
    else { melde(tx.fehler[a.grund] ?? t.rennen.grund[a.grund] ?? tx.fehlerSonst, true); onZu(); }
  }
  if (!ersetzen) return <PersonenWahl leit={leit} titel={worte.wahl(von.name)} ohne={von.id} onZu={onZu} onWahl={p => void buche(p)} />;
  return (
    <div className="rl-schleier oben">
      <section className="rc-frage" role="alertdialog" aria-modal="true" aria-labelledby="kr-frage-titel">
        <h2 id="kr-frage-titel">{tx.umbuchen.frage.titel}</h2>
        <p>{tx.umbuchen.frage.text(ersetzen.name)}</p>
        <div>
          <button type="button" className="rl-knopf" onClick={onZu}>{tx.umbuchen.frage.nein}</button>
          <button type="button" className="rc-frage-ja" onClick={() => void buche(ersetzen, true)}>{tx.umbuchen.frage.ja}</button>
        </div>
      </section>
    </div>
  );
}

/** Person aus der Teilnehmerliste wählen (Ziel beim Umbuchen). */
function PersonenWahl({ leit, titel, ohne, onWahl, onZu }: { leit: Leitstand; titel: string; ohne?: string; onWahl: (p: Teilnehmer) => void; onZu: () => void }) {
  const { s } = leit;
  const [suche, setSuche] = useState('');
  const q = suche.trim().toLowerCase();
  const liste = [...s.rennen.teilnehmer].sort(nachStartnummer).filter(p => p.id !== ohne && (!q || p.name.toLowerCase().includes(q) || nr(p).includes(q)));
  return (
    <div className="rl-schleier oben">
      <section className="kr-wahl" role="dialog" aria-modal="true" aria-labelledby="kr-wahl-titel">
        <div className="kr-wahl-kopf">
          <h2 id="kr-wahl-titel">{titel}</h2>
          <button type="button" className="kr-zu immer" aria-label={t.rennen.nummer.schliessen} onClick={onZu}>✕</button>
        </div>
        <label className="rl-suche dunkel">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input aria-label={tx.personSuchen} placeholder={tx.personSuchen} value={suche} onChange={ev => setSuche(ev.target.value)} autoComplete="off" />
        </label>
        <div className="kr-wahl-liste">
          {liste.map(p => (
            <button key={p.id} type="button" onClick={() => onWahl(p)}>
              <b className="kr-nr">{nr(p)}</b><b className="kr-name">{p.name}</b><span>{kachelStand(s, p).text}</span>
            </button>
          ))}
          {liste.length === 0 && <p className="kr-leer">{t.rennen.control.nichtsGefunden}</p>}
        </div>
      </section>
    </div>
  );
}
