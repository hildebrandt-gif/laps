/*
  Reiter „Leaderboard“ (design/screens: LiveNormal, LivePizza, PizzaErgebnis, Siegerehrung, LaeuferDetail;
  design/AENDERUNGEN.md Nr. 3, 11 und Design-Check 2).
  Während des Rennens die Live-Tabelle des Formats – beim Klassischen Rennen mit der Ziel-Leiste, bei Pace Up mit
  dem Schalter „Vorläufige Plätze“. Nach dem Ende die Siegerehrung und, mit einem Tipp, der ganze Endstand.
  Antippen einer Zeile öffnet die Läufer-Details. Alle Zahlen kommen aus derselben Rennlogik wie Race Control.
*/
import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { dateiName, speichereDateien } from '../../app/datei';
import { leseDatum } from '../../app/datum';
import { bildSeiten, detail, ehrung, hatAlleRunden, karten, tabelle, zielLeiste } from '../../app/ergebnis';
import type { Platzierte, TabZeile, Tabelle } from '../../app/ergebnis';
import { SCHMAL, useMedium } from '../../app/bildschirm';
import { erzeugeErgebnisBild } from '../../app/ergebnisBild';
import { useApp } from '../../app/kontext';
import { wegZu } from '../../app/weg';
import { useMeldung } from '../../design/bausteine';
import { fmtZeit, kannRausZurueck, parseZeit, rundenSoll } from '../../rennlogik';
import { t } from '../../texte/de';
import { Umbuchen } from './Korrektur';
import type { Leitstand } from './Rennleitung';
import './leaderboard.css';

const tx = t.ergebnis;

export function Leaderboard({ leit }: { leit: Leitstand }) {
  const { s } = leit;
  const { speicher } = useApp();
  const melde = useMeldung();
  const phase = s.st.phase;
  const beendet = phase === 'beendet';
  const paceUp = s.rennen.regeln.format === 'pace-up';
  const mitKids = !!s.daten.event.wertungsgruppen;
  // Nach dem Ende zuerst die Siegerehrung; mit einem Tipp zum ganzen Endstand und zurück.
  const [ehrungAn, setEhrung] = useState(true);
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  // Ergebnisseite: „Endstand“ oder „Alle Runden“ (alle Rundenzeiten aller Personen)
  const [alleRunden, setAlleRunden] = useState(false);
  const tab = tabelle(s, beendet && alleRunden);

  async function teile() {
    try {
      const tag = leseDatum(s.daten.event.datum);
      const wann = tag ? tag.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
      // alle Teilnehmer: bei mehr als zehn Personen mehrere Bilder, die zusammen ins Teilen-Menü gehen
      const seiten = bildSeiten(s, [wann, s.daten.event.ort.trim()].filter(Boolean).join(' · '));
      const name = dateiName(tx.bild.datei, s.daten.event.name, new Date(), 'png');
      const dateien: { name: string; blob: Blob }[] = [];
      for (const seite of seiten) dateien.push({ name: seiten.length > 1 ? name.replace(/\.png$/, `-${seite.seite}.png`) : name, blob: await erzeugeErgebnisBild(seite) });
      await speichereDateien(dateien);
      melde(tx.ende.geteilt(dateien.length));
    } catch { melde(tx.ende.teilenFehler, true); }
  }

  const fenster = gewaehlt && <LaeuferDetail leit={leit} id={gewaehlt} onSchliessen={() => setGewaehlt(null)} />;

  if (beendet && ehrungAn) return <><Siegerehrung leit={leit} mitKids={mitKids} onEndstand={() => setEhrung(false)} onTeilen={() => void teile()} />{fenster}</>;

  if (beendet) {
    const k = karten(s, mitKids);
    const breit = alleRunden && hatAlleRunden(s);
    return (
      <main className="lb ende">
        {/* Kopf: links der Umschalter, rechts die Aktionen – einzeilig, nicht am Seitenende („Rückmeldungen nach Teilpaket 2.5“) */}
        <div className="lb-kopf-ende">
          <div className="lb-kopf-links">
            {/* oben links eine Ebene zurück: zur Siegerehrung, aus der man hierher kam („Zurück-Wege“) */}
            <button type="button" className="lb-zurueck" onClick={() => setEhrung(true)}>‹ {tx.ende.siegerehrung}</button>
            {hatAlleRunden(s) && (
              <div className="lb-umschalter" role="radiogroup" aria-label={tx.ende.ansicht.titel}>
                <button type="button" role="radio" aria-checked={!alleRunden} onClick={() => setAlleRunden(false)}>{tx.ende.ansicht.endstand}</button>
                <button type="button" role="radio" aria-checked={alleRunden} onClick={() => setAlleRunden(true)}>{tx.ende.ansicht.alleRunden}</button>
              </div>
            )}
          </div>
          <div className="lb-aktionen">
            <a className="lb-haupt" href={wegZu.eventUrkunden(s.id)}>{tx.ende.urkundenAlle}</a>
            <button type="button" className="rl-knopf" onClick={() => void teile()}>{tx.ende.teilen}</button>
          </div>
        </div>
        <div className={'lb-spalten' + (breit ? ' breit' : '')}>
          <div className="lb-haupt-spalte">
            <Tafel tab={tab} endstand kompakt={!alleRunden} onZeile={setGewaehlt} />
          </div>
          <aside className="lb-seite">
            {/* Die hervorgehobene Sieger-Karte gehört zum Endstand, nicht zu „Alle Runden“. */}
            {!breit && (
              <section className={'lb-sieg' + (k.sieg ? '' : ' ohne')}>
                <div className="lb-marke">{k.sieg ? tx.ende.sieg : tx.ende.keinSieg}</div>
                <div className="lb-sieg-name">{k.sieg ? k.sieg.namen.join(' · ') : ''}</div>
                <div className="lb-sieg-text">{k.sieg ? k.sieg.text : tx.ende.keinSiegText}</div>
              </section>
            )}
            {k.praezision && (
              <section className="lb-karte">
                <div className="lb-marke">{tx.ende.praezisionspreis}</div>
                <div className="lb-karte-name">{k.praezision.namen.join(' · ')}</div>
                <div className="lb-karte-text">{k.praezision.text}</div>
              </section>
            )}
            {k.kids.length > 0 && <KidsKarte kids={k.kids} />}
          </aside>
        </div>
        {fenster}
      </main>
    );
  }

  const laeuft = phase === 'laeuft';
  const leiste = zielLeiste(s);
  const v = tx.vorlaeufig;
  return (
    <main className="lb">
      {paceUp && phase !== 'bereit' ? (
        <div className="lb-hinweis">
          {laeuft && s.optionen.vorlaeufig && <span className="lb-hinweis-marke">{v.marke}</span>}
          <span className="lb-hinweis-text">{!laeuft ? v.textPause : s.optionen.vorlaeufig ? v.text((s.st.runde ?? 0) + 1) : v.textAus}</span>
          <span className="lb-schalter-feld">{v.schalter}
            <button type="button" className="lb-schalter" role="switch" aria-checked={s.optionen.vorlaeufig} aria-label={v.schalterLang}
              onClick={() => void speicher.optionenAendern(s.id, { vorlaeufig: !s.optionen.vorlaeufig }).then(s.neuLaden)}><span /></button>
          </span>
        </div>
      ) : (
        <div className="lb-info"><span>{tab.info} · <b>{tab.infoFett}</b></span></div>
      )}
      <Tafel tab={tab} onZeile={setGewaehlt} />
      {!paceUp && laeuft && (
        <div className="lb-leiste">
          <span className="rl-marke">{tx.zielLeiste.titel}</span>
          <div className="lb-leiste-knoepfe">
            {leiste.map(p => {
              const nummer = p.startnummer.padStart(2, '0');
              return <button key={p.id} type="button" aria-label={tx.zielLeiste.knopf(nummer, p.name)} onClick={() => void leit.erfasse(p.id, 'tippen')}><span>{nummer}</span> {p.name}</button>;
            })}
          </div>
          <button type="button" className="lb-123" aria-label={tx.zielLeiste.nummerLang} onClick={leit.oeffneNummer}>{tx.zielLeiste.nummer}</button>
        </div>
      )}
      {fenster}
    </main>
  );
}

/**
 * Die Tabelle. Beim Querscrollen bleiben Platz, Name und Startnummer stehen; ist sie breiter als der Bildschirm, zeigt
 * rechts ein Verlauf mit „Wischen für mehr ›“, dass es weitergeht. Der Endstand passt auf dem Smartphone ohne Wischen:
 * Die Hauptzahl (z. B. Wertung) steht rechts, die übrigen Werte klein unter dem Namen (design/AENDERUNGEN.md).
 */
function Tafel({ tab, endstand, kompakt, onZeile }: { tab: Tabelle; endstand?: boolean; kompakt?: boolean; onZeile: (id: string) => void }) {
  const schmal = useMedium(SCHMAL);
  const knapp = !!kompakt && schmal && tab.spalten.length > 1;
  const rollen = useRef<HTMLDivElement>(null);
  const [mehr, setMehr] = useState(false);
  useEffect(() => {
    const el = rollen.current;
    if (!el) return;
    const pruefe = () => setMehr(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
    pruefe();
    el.addEventListener('scroll', pruefe, { passive: true });
    const beobachter = new ResizeObserver(pruefe);
    beobachter.observe(el);
    if (el.firstElementChild) beobachter.observe(el.firstElementChild);
    return () => { el.removeEventListener('scroll', pruefe); beobachter.disconnect(); };
  }, [tab, knapp]);

  // die Hauptspalte: die mit der großen Zahl (Wertung, Gesamt, Runden …), sonst die letzte
  const gross = tab.zeilen.map(z => z.zellen.findIndex(c => c.art?.includes('gross'))).find(i => i >= 0);
  const haupt = gross ?? tab.spalten.length - 1;
  const spalten = knapp
    ? '30px minmax(0, 1fr) auto'
    : `${endstand ? '48px' : '60px'} minmax(150px, 1fr) ${tab.spalten.map(sp => sp.breite).join(' ')}`;
  const platz = (z: TabZeile) => (
    <b className="lb-platz lb-fest eins">
      {z.platz}
      {z.wechsel ? <span className={'lb-wechsel ' + (z.wechsel > 0 ? 'hoch' : 'runter')} role="img" aria-label={tx.wechsel.lang(z.wechsel)}>{tx.wechsel.kurz(z.wechsel)}</span> : null}
    </b>
  );
  return (
    <section className={'lb-tafel' + (endstand ? ' endstand' : '') + (knapp ? ' knapp' : '') + (mehr ? ' mehr' : '')} aria-label={tx.liste}>
      <div className="lb-rollen" ref={rollen}>
        <div className="lb-kopfzeile" style={{ gridTemplateColumns: spalten }}>
          <span className="lb-fest eins">{endstand ? tx.spalten.platzEnde : tx.spalten.platz}</span>
          <span className="lb-fest zwei">{tx.spalten.name}</span>
          {knapp
            ? <span className="rechts">{tab.spalten[haupt]?.titel}</span>
            : tab.spalten.map(sp => <span key={sp.titel} className={sp.rechts ? 'rechts' : ''}>{sp.titel}</span>)}
        </div>
        {tab.zeilen.map(z => {
          const klasse = 'lb-zeile ' + z.rang + (z.hervor ? ' hervor' : '') + (z.matt ? ' matt' : '');
          if (knapp) {
            const hauptZelle = z.zellen[haupt];
            const neben = z.zellen.map((c, i) => ({ c, sp: tab.spalten[i] })).filter(({ c }, i) => i !== haupt && c.text);
            return (
              <button key={z.id} type="button" className={klasse} style={{ gridTemplateColumns: spalten }} onClick={() => onZeile(z.id)}>
                {platz(z)}
                <span className="lb-name lb-fest zwei">
                  <span className="lb-name-zeile"><b>{z.name}</b><span>{z.nr}</span></span>
                  {neben.length > 0 && <span className="lb-neben">{neben.map(({ c, sp }, i) => <span key={i} className={c.art ?? ''}>{sp ? `${sp.titel} ` : ''}{c.text}</span>)}</span>}
                </span>
                {hauptZelle ? <span className={'lb-zelle ' + (hauptZelle.art ?? '')}>{hauptZelle.text}</span> : <span />}
              </button>
            );
          }
          return (
            <button key={z.id} type="button" className={klasse} style={{ gridTemplateColumns: spalten }} onClick={() => onZeile(z.id)}>
              {platz(z)}
              <span className="lb-name lb-fest zwei"><b>{z.name}</b><span>{z.nr}</span></span>
              {z.zellen.map((c, i) => <span key={i} className={'lb-zelle ' + (c.art ?? '')}>{c.text}</span>)}
            </button>
          );
        })}
      </div>
      {mehr && <span className="lb-wischen" aria-hidden="true">{tx.wischen}</span>}
      {endstand && tab.fuss && <div className="lb-fuss">{tab.fuss}</div>}
    </section>
  );
}

const stufenFarbe = (platz: number): string => (platz === 1 ? 'gold' : platz === 2 ? 'silber' : platz === 3 ? 'bronze' : 'sonst');

function KidsKarte({ kids, gross }: { kids: Platzierte[]; gross?: boolean }) {
  return (
    <section className={'lb-karte lb-kids' + (gross ? ' gross' : '')}>
      <h2 className="lb-marke">{tx.ende.kids}</h2>
      {kids.map(k => (
        <div key={k.name + k.platz}>
          <span className={'lb-kreis ' + stufenFarbe(k.platz)}>{k.platz}</span>
          <span className="name">{k.name}</span>
          <span className="wert">{k.text}</span>
        </div>
      ))}
    </section>
  );
}

/** Siegerehrung: Podest mit den Plätzen 1 bis 3 (Gleichstände gemeinsam auf einer Stufe), Kids-Wertung, weitere Plätze. */
function Siegerehrung({ leit, mitKids, onEndstand, onTeilen }: { leit: Leitstand; mitKids: boolean; onEndstand: () => void; onTeilen: () => void }) {
  const e = ehrung(leit.s, mitKids);
  const h = tx.ehrung;
  return (
    <main className="se">
      <section className="se-links">
        <div className="se-kopf">
          <div className="se-marke">{e.kopf}</div>
          <h1>{e.titel}</h1>
          <p>{e.zeile}</p>
        </div>
        <div className="se-podest" role="list" aria-label={h.podest} style={{ gridTemplateColumns: e.stufen.map(st => `minmax(0, ${1 + 0.35 * (st.personen.length - 1)}fr)`).join(' ') }}>
          {e.stufen.map(st => (
            <div key={st.platz} role="listitem" aria-label={h.platz(st.platz)} className={'se-stufe platz-' + Math.min(3, st.platz)}>
              <span className={'se-kreis ' + stufenFarbe(st.platz)}>{st.platz}</span>
              <div className="se-personen">
                {st.personen.map(p => <span key={p.name}><b>{p.name}</b>{p.text && <span>{p.text}</span>}</span>)}
              </div>
              <div className={'se-block ' + stufenFarbe(st.platz)}>
                <span className="se-gross">{st.gross}{st.einheit && <span> {st.einheit}</span>}</span>
                {st.hinweis && <span className="se-hinweis">{st.hinweis}</span>}
              </div>
            </div>
          ))}
        </div>
      </section>
      <aside className="se-seite">
        {e.kids.length > 0 && <KidsKarte kids={e.kids} gross />}
        <section className="lb-karte se-weitere">
          {e.weitere.length > 0 && <h2 className="lb-marke">{h.weitere}</h2>}
          {e.weitere.map(w => <div key={w.name + w.platz}><b>{w.platz}</b><span className="name">{w.name}</span><span className="wert">{w.text}</span></div>)}
          <button type="button" className="se-endstand" onClick={onEndstand}>{h.endstand}</button>
        </section>
        <a className="se-haupt" href={wegZu.eventUrkunden(leit.s.id)}>{tx.ende.urkunden}</a>
        <div className="se-knoepfe">
          <button type="button" className="rl-knopf" onClick={onTeilen}>{tx.ende.teilen}</button>
          <a className="rl-knopf" href={wegZu.events}>{tx.ende.uebersicht}</a>
        </div>
      </aside>
    </main>
  );
}

/**
 * Läufer-Details: alle Runden einer Person, bestätigte und die vorläufige klar unterschieden. Jede Runde lässt sich
 * antippen und korrigieren (Zeit ändern, löschen, umbuchen); alles Abhängige wird danach neu berechnet.
 */
function LaeuferDetail({ leit, id, onSchliessen }: { leit: Leitstand; id: string; onSchliessen: () => void }) {
  const { s } = leit;
  const melde = useMeldung();
  const titelId = useId();
  const ref = useRef<HTMLElement>(null);
  const [umbuchen, setUmbuchen] = useState(false);
  useEffect(() => {
    const taste = (e: KeyboardEvent) => { if (e.key === 'Escape' && !umbuchen) onSchliessen(); };
    document.addEventListener('keydown', taste);
    return () => document.removeEventListener('keydown', taste);
  }, [onSchliessen, umbuchen]);
  useEffect(() => { ref.current?.focus(); }, []);
  const d = detail(s, id);
  const x = tx.detail;
  const k = t.rennen.korrektur;
  // Welche Runde korrigiert wird (0 = erste); ohne Auswahl die zuletzt erfasste
  const [wahl, setWahl] = useState<number | null>(null);
  const [zeit, setZeit] = useState<string | null>(null);
  if (!d) return null;
  const p = d.teilnehmer;
  const regeln = s.rennen.regeln;
  const paceUp = regeln.format === 'pace-up';
  const strecke = !paceUp && rundenSoll(regeln) === 1;
  const raus = s.z.raus[p.id] !== undefined;
  const imZiel = !paceUp && (s.z.durchfahrten[p.id]?.length ?? 0) >= rundenSoll(regeln);
  const kannAufgeben = !raus && !s.z.dns[p.id] && s.st.phase !== 'beendet' && s.st.phase !== 'bereit' && !imZiel;
  const fehlerText = (grund: keyof typeof k.fehler) => k.fehler[grund] ?? t.rennen.grund[grund] ?? k.fehlerSonst;
  const mitZeit = d.runden.filter(r => r.sek !== undefined);
  const gewaehlt = mitZeit.find(r => r.runde - 1 === wahl) ?? mitZeit[mitZeit.length - 1];
  const waehle = (runde: number) => { setWahl(runde); setZeit(null); };

  async function speichern(ev: FormEvent) {
    ev.preventDefault();
    if (!gewaehlt) return;
    const sekunden = parseZeit(zeit ?? '');
    if (zeit === null) return;
    if (sekunden === null) { melde(k.zeitUngueltig, true); return; }
    const a = await s.eingabe({ art: 'zeit', teilnehmer: p.id, runde: gewaehlt.runde - 1, sek: sekunden });
    if (a.ok) { setZeit(null); melde(x.gespeichert); } else melde(fehlerText(a.grund), true);
  }
  async function loesche() {
    if (!gewaehlt) return;
    const a = await s.eingabe({ art: 'zeit', teilnehmer: p.id, runde: gewaehlt.runde - 1, sek: null });
    if (a.ok) { setWahl(null); setZeit(null); melde(x.geloescht); } else melde(fehlerText(a.grund), true);
  }
  async function schalteRaus(an: boolean) {
    const a = await s.eingabe({ art: 'raus', teilnehmer: p.id, an, ...(paceUp && !an ? { versehen: true } : {}) });
    if (!a.ok) melde(fehlerText(a.grund), true);
  }

  return (
    <div className="ld-grund" onClick={e => { if (e.target === e.currentTarget) onSchliessen(); }}>
      <section className="ld" role="dialog" aria-modal="true" aria-labelledby={titelId} tabIndex={-1} ref={ref}>
        <button type="button" className="ld-zu" aria-label={x.schliessen} onClick={onSchliessen}>✕</button>
        <div>
          <h2 id={titelId}>{p.name}</h2>
          <div className="ld-nr">{x.startnr(p.startnummer.padStart(2, '0'))}</div>
          {d.stand && <div className="ld-stand">{d.stand}</div>}
        </div>
        <div className="ld-runden">
          {d.runden.length === 0 && <p>{x.keineRunden}</p>}
          {d.runden.map(r => {
            const inhalt = (
              <>
                <span className="ld-runde">{x.runde(r.runde)}</span>
                <b>{r.zeit}</b>
                <span className="ld-pace">{r.pace && x.proKm(r.pace)}</span>
                <span className={'ld-note ' + r.art}>{r.hinweis}</span>
              </>
            );
            return r.sek === undefined
              ? <div key={r.runde} className="ld-zeile">{inhalt}</div>
              : <button key={r.runde} type="button" className={'ld-zeile' + (gewaehlt === r ? ' gewaehlt' : '')} aria-pressed={gewaehlt === r} aria-label={x.rundeWaehlen(r.runde, r.zeit)} onClick={() => waehle(r.runde - 1)}>{inhalt}</button>;
          })}
        </div>
        <div className="ld-werte">
          {d.werte.map(w => <div key={w.titel}><div>{w.titel}</div><div>{w.wert}</div></div>)}
        </div>
        {(gewaehlt || kannAufgeben || (raus && kannRausZurueck(s.rennen, p.id))) && (
          <div className="ld-korrektur">
            <span className="rl-marke">{gewaehlt && !strecke ? x.korrekturVon(gewaehlt.runde) : x.korrektur}</span>
            {gewaehlt && (
              <>
                {mitZeit.length > 1 && <span className="ld-klein">{x.antippen}</span>}
                <form onSubmit={ev => void speichern(ev)}>
                  <label htmlFor={titelId + 'zeit'}>{strecke ? x.zielzeit : x.runde(gewaehlt.runde)}</label>
                  <input id={titelId + 'zeit'} key={gewaehlt.runde} aria-label={strecke ? x.zielzeit : x.zeitRunde(gewaehlt.runde)} inputMode="decimal" autoComplete="off"
                    value={zeit ?? fmtZeit(gewaehlt.sek)} onChange={ev => setZeit(ev.target.value)} />
                  <button type="submit" className="rl-knopf">{x.speichern}</button>
                </form>
              </>
            )}
            <div className="ld-knoepfe">
              {gewaehlt && <button type="button" className="rl-knopf" onClick={() => void loesche()}>{x.loeschen}</button>}
              {gewaehlt && <button type="button" className="rl-knopf" onClick={() => setUmbuchen(true)}>{x.umbuchen}</button>}
              {kannAufgeben && <button type="button" className="rc-beenden" onClick={() => void schalteRaus(true)}>{paceUp ? x.aufgebenPaceUp : x.aufgeben}</button>}
              {raus && kannRausZurueck(s.rennen, p.id) && <button type="button" className="rl-knopf" onClick={() => void schalteRaus(false)}>{x.zurueck}</button>}
            </div>
          </div>
        )}
        {/* „Urkunde“ erst nach Rennende */}
        {s.st.phase === 'beendet' && mitZeit.length > 0 && <a className="rl-knopf ld-urkunde" href={wegZu.eventUrkunden(s.id, p.id)}>{x.urkunde}</a>}
      </section>
      {umbuchen && gewaehlt && (
        <Umbuchen leit={leit} von={p} runde={gewaehlt.runde - 1} onZu={() => setUmbuchen(false)} onFertig={() => { setUmbuchen(false); setWahl(null); setZeit(null); }} />
      )}
    </div>
  );
}
