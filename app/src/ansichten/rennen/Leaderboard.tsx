/*
  Reiter „Leaderboard“ (design/screens: LiveNormal, LivePizza, PizzaErgebnis, Siegerehrung, LaeuferDetail;
  design/AENDERUNGEN.md Nr. 3, 11 und Design-Check 2).
  Während des Rennens die Live-Tabelle des Formats – beim Klassischen Rennen mit der Ziel-Leiste, bei Pace Up mit
  dem Schalter „Vorläufige Plätze“. Nach dem Ende die Siegerehrung und, mit einem Tipp, der ganze Endstand.
  Antippen einer Zeile öffnet die Läufer-Details. Alle Zahlen kommen aus derselben Rennlogik wie Race Control.
*/
import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { dateiName, speichereBlob } from '../../app/datei';
import { leseDatum } from '../../app/datum';
import { bildDaten, detail, ehrung, karten, tabelle, zielLeiste } from '../../app/ergebnis';
import type { Platzierte, Tabelle } from '../../app/ergebnis';
import { erzeugeErgebnisBild } from '../../app/ergebnisBild';
import { useApp } from '../../app/kontext';
import { wegZu } from '../../app/weg';
import { useMeldung } from '../../design/bausteine';
import { fmtZeit, kannRausZurueck, parseZeit, rundenSoll } from '../../rennlogik';
import { t } from '../../texte/de';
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
  const tab = tabelle(s);

  async function teile() {
    try {
      const tag = leseDatum(s.daten.event.datum);
      const wann = tag ? tag.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
      const bild = await erzeugeErgebnisBild(bildDaten(s, [wann, s.daten.event.ort.trim()].filter(Boolean).join(' · ')));
      await speichereBlob(dateiName(tx.bild.datei, s.daten.event.name, new Date(), 'png'), bild);
      melde(tx.ende.geteilt);
    } catch { melde(tx.ende.teilenFehler, true); }
  }

  const fenster = gewaehlt && <LaeuferDetail leit={leit} id={gewaehlt} onSchliessen={() => setGewaehlt(null)} />;

  if (beendet && ehrungAn) return <><Siegerehrung leit={leit} mitKids={mitKids} onEndstand={() => setEhrung(false)} onTeilen={() => void teile()} />{fenster}</>;

  if (beendet) {
    const k = karten(s, mitKids);
    return (
      <main className="lb ende">
        <div className="lb-spalten">
          <Tafel tab={tab} endstand onZeile={setGewaehlt} />
          <aside className="lb-seite">
            <section className={'lb-sieg' + (k.sieg ? '' : ' ohne')}>
              <div className="lb-marke">{k.sieg ? tx.ende.sieg : tx.ende.keinSieg}</div>
              <div className="lb-sieg-name">{k.sieg ? k.sieg.namen.join(' · ') : ''}</div>
              <div className="lb-sieg-text">{k.sieg ? k.sieg.text : tx.ende.keinSiegText}</div>
            </section>
            {k.praezision && (
              <section className="lb-karte">
                <div className="lb-marke">{tx.ende.praezisionspreis}</div>
                <div className="lb-karte-name">{k.praezision.namen.join(' · ')}</div>
                <div className="lb-karte-text">{k.praezision.text}</div>
              </section>
            )}
            {k.kids.length > 0 && <KidsKarte kids={k.kids} />}
            <div className="lb-knoepfe">
              <button type="button" className="lb-haupt" onClick={() => setEhrung(true)}>{tx.ende.siegerehrung}</button>
              <button type="button" className="rl-knopf" onClick={() => void teile()}>{tx.ende.teilen}</button>
            </div>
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

/** Die Tabelle. Beim Querscrollen bleiben Platz, Name und Startnummer stehen. */
function Tafel({ tab, endstand, onZeile }: { tab: Tabelle; endstand?: boolean; onZeile: (id: string) => void }) {
  const spalten = `${endstand ? '48px' : '60px'} minmax(150px, 1fr) ${tab.spalten.map(sp => sp.breite).join(' ')}`;
  return (
    <section className={'lb-tafel' + (endstand ? ' endstand' : '')} aria-label={tx.liste}>
      <div className="lb-rollen">
        <div className="lb-kopfzeile" style={{ gridTemplateColumns: spalten }}>
          <span className="lb-fest eins">{endstand ? tx.spalten.platzEnde : tx.spalten.platz}</span>
          <span className="lb-fest zwei">{tx.spalten.name}</span>
          {tab.spalten.map(sp => <span key={sp.titel} className={sp.rechts ? 'rechts' : ''}>{sp.titel}</span>)}
        </div>
        {tab.zeilen.map(z => (
          <button key={z.id} type="button" className={'lb-zeile ' + z.rang + (z.hervor ? ' hervor' : '') + (z.matt ? ' matt' : '')} style={{ gridTemplateColumns: spalten }} onClick={() => onZeile(z.id)}>
            <b className="lb-platz lb-fest eins">{z.platz}</b>
            <span className="lb-name lb-fest zwei"><b>{z.name}</b><span>{z.nr}</span></span>
            {z.zellen.map((c, i) => <span key={i} className={'lb-zelle ' + (c.art ?? '')}>{c.text}</span>)}
          </button>
        ))}
      </div>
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
        <div className="se-knoepfe">
          <button type="button" className="rl-knopf" onClick={onTeilen}>{tx.ende.teilen}</button>
          <a className="rl-knopf" href={wegZu.events}>{tx.ende.uebersicht}</a>
        </div>
      </aside>
    </main>
  );
}

/** Läufer-Details: alle Runden einer Person, bestätigte und die vorläufige klar unterschieden; kleine Korrektur der letzten Zeit. */
function LaeuferDetail({ leit, id, onSchliessen }: { leit: Leitstand; id: string; onSchliessen: () => void }) {
  const { s } = leit;
  const melde = useMeldung();
  const titelId = useId();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const taste = (e: KeyboardEvent) => { if (e.key === 'Escape') onSchliessen(); };
    document.addEventListener('keydown', taste);
    ref.current?.focus();
    return () => document.removeEventListener('keydown', taste);
  }, [onSchliessen]);
  const d = detail(s, id);
  const x = tx.detail;
  const k = t.rennen.korrektur;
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

  async function speichern(ev: FormEvent) {
    ev.preventDefault();
    if (!d?.letzte) return;
    const sekunden = parseZeit(zeit ?? '');
    if (sekunden === null) { melde(k.zeitUngueltig, true); return; }
    const a = await s.eingabe({ art: 'zeit', teilnehmer: p.id, runde: d.letzte.runde, sek: sekunden });
    if (a.ok) { setZeit(null); melde(x.gespeichert); } else melde(fehlerText(a.grund), true);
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
          {d.runden.map(r => (
            <div key={r.runde}>
              <span className="ld-runde">{x.runde(r.runde)}</span>
              <b>{r.zeit}</b>
              <span className="ld-pace">{r.pace && x.proKm(r.pace)}</span>
              <span className={'ld-note ' + r.art}>{r.hinweis}</span>
            </div>
          ))}
        </div>
        <div className="ld-werte">
          {d.werte.map(w => <div key={w.titel}><div>{w.titel}</div><div>{w.wert}</div></div>)}
        </div>
        {(d.letzte || kannAufgeben || (raus && kannRausZurueck(s.rennen, p.id))) && (
          <div className="ld-korrektur">
            <span className="rl-marke">{x.korrektur}</span>
            {d.letzte && (
              <form onSubmit={ev => void speichern(ev)}>
                <label htmlFor={titelId + 'zeit'}>{strecke ? x.zielzeit : x.runde(d.letzte.runde + 1)}</label>
                <input id={titelId + 'zeit'} aria-label={strecke ? x.zielzeit : x.zeitRunde(d.letzte.runde + 1)} inputMode="decimal" autoComplete="off"
                  value={zeit ?? fmtZeit(d.letzte.sek)} onChange={ev => setZeit(ev.target.value)} />
                <button type="submit" className="rl-knopf">{x.speichern}</button>
              </form>
            )}
            <div className="ld-knoepfe">
              {kannAufgeben && <button type="button" className="rc-beenden" onClick={() => void schalteRaus(true)}>{paceUp ? x.aufgebenPaceUp : x.aufgeben}</button>}
              {raus && kannRausZurueck(s.rennen, p.id) && <button type="button" className="rl-knopf" onClick={() => void schalteRaus(false)}>{x.zurueck}</button>}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
