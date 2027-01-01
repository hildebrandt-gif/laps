/*
  Teilnehmer nachmelden (design/screens/Nachmeldung, design/AENDERUNGEN.md, docs/05 „Teilnehmer nachmelden“).
  Das Fenster zeigt nur, was im Event eingeschaltet ist: „Name“ und die Startnummer; mit „Wertungsgruppen“ zusätzlich
  Geschlecht, Wertungsgruppe und Kids-Wertung. „Startnummer mit QR-Code gleich drucken“ ist standardmäßig aus; angehakt öffnet sich nach dem
  Hinzufügen das Druckfenster mit der Startnummer dieser Person (A5 quer). Zweiter Knopf „Hinzufügen & nächste Person“. Ob und wie jemand im laufenden Rennen einsteigt,
  regelt die Rennlogik (Klassisch: Zeit ab gemeinsamem Start · Pace Up: außer Wertung ab der nächsten Runde).
*/
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useApp } from '../../app/kontext';
import { eigenePrognosen } from '../../app/schaetzlauf';
import { SpeicherProblem } from '../../daten';
import { useMeldung } from '../../design/bausteine';
import { mitAusscheiden, nachmeldenMoeglich, startartVon, WELLEN_MAX } from '../../rennlogik';
import type { Geschlecht, Grund } from '../../rennlogik';
import { t } from '../../texte/de';
import { lesePrognose } from '../Prognose';
import { GeschlechtWahl, GruppenWahl } from '../Wertungsangaben';
import type { Leitstand } from './Rennleitung';

const tx = t.rennen.nachmeldung;
const SICHTBAR = 9;

export function Nachmeldung({ leit, onSchliessen }: { leit: Leitstand; onSchliessen: () => void }) {
  const { speicher } = useApp();
  const melde = useMeldung();
  const { s } = leit;
  const event = s.daten.event;
  const regeln = s.rennen.regeln;
  // Stoppuhr: ohne Wertung gibt es keine Wertungsgruppen, kein Geschlecht und keine Kids-Wertung
  const mitGruppen = !!event.wertungsgruppen && regeln.format !== 'stoppuhr';
  // Spendenlauf: wie in der Teilnehmerliste nur die Gruppe – ohne Rangliste gibt es weder Geschlechter- noch Kids-Wertung
  const mitWertungen = mitGruppen && regeln.format !== 'spendenlauf';
  const [name, setName] = useState('');
  const [kind, setKind] = useState(false);
  const [geschlecht, setGeschlecht] = useState<Geschlecht | null>(null);
  const [gruppe, setGruppe] = useState<string | null>(null);
  const [nummer, setNummer] = useState<string | null>(null); // null = automatisch die nächste freie
  const [drucken, setDrucken] = useState(false);
  // Schätzlauf mit eigener Prognose: bis zum Start gleich mit eintragen; danach läuft die Person außer Wertung mit,
  // bis die Prognose im Korrekturmodus nachgetragen ist.
  const [prognose, setPrognose] = useState('');
  // Wellenstart: die Welle der neuen Person – vorgeschlagen ist die nächste, die noch wartet (sonst die letzte)
  const mitWellen = startartVon(regeln) === 'wellen';
  const wellen = s.st.wellen ?? [];
  const hoechste = Math.max(1, ...wellen.map(w => w.nr));
  const [welleWahl, setWelleWahl] = useState<number | null>(null);
  const welle = welleWahl ?? s.st.naechsteWelle ?? (s.st.phase === 'bereit' ? 1 : hoechste);
  const tw = t.startarten.rennen.nachmeldung;
  const [suche, setSuche] = useState('');
  const [alleZeigen, setAlleZeigen] = useState(false);
  const [bearbeite, setBearbeite] = useState<{ id: string; name: string } | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const nameFeld = useRef<HTMLInputElement>(null);
  useEffect(() => { nameFeld.current?.focus(); }, []);
  useEffect(() => {
    const taste = (e: KeyboardEvent) => { if (e.key === 'Escape') onSchliessen(); };
    document.addEventListener('keydown', taste);
    return () => document.removeEventListener('keydown', taste);
  }, [onSchliessen]);

  const teilnahmen = s.daten.teilnahmen;
  const naechste = String(Math.max(0, ...teilnahmen.map(x => parseInt(x.startnummer, 10)).filter(n => !Number.isNaN(n))) + 1);
  const moeglich = nachmeldenMoeglich(s.rennen);
  const gestartet = s.st.phase !== 'bereit';
  // Pace Race: Nachmelden nur bis zum Start der ersten Runde (docs/05, Entscheidungen vom 05.12.2026)
  const formatName = t.formate[regeln.format].name;
  const gesperrt = (grund: Grund): string => (grund === 'zu-spaet' ? tx.gesperrtAusscheiden(formatName) : tx.gesperrt[grund] ?? tx.fehler.sonst);
  const hinweis = !moeglich.ok ? gesperrt(moeglich.grund)
    : mitAusscheiden(regeln.format) ? tx.hinweis.ausscheiden(formatName)
    : !gestartet ? null
    : regeln.format === 'pace-up' ? tx.hinweis.paceUp(s.z.runden.length + 1)
    : mitWellen ? (wellen.find(w => w.nr === welle)?.start != null ? tw.hinweis.laeuft(welle) : tw.hinweis.wartet(welle))
    : regeln.format === 'stoppuhr' && startartVon(regeln) === 'einzeln' ? t.stoppuhr.rennen.einzeln.nachmeldung
    : startartVon(regeln) === 'einzeln' ? tw.hinweis.einzeln
    : regeln.format === 'spendenlauf' ? t.spendenlauf.nachmeldung
    : regeln.format === 'stoppuhr' ? t.stoppuhr.rennen.nachmeldung
    : regeln.format === 'schaetzlauf' ? (eigenePrognosen(regeln) ? t.schaetzlauf.nachmeldung.hinweisEigene : t.schaetzlauf.nachmeldung.hinweisGemeinsam)
    : tx.hinweis.klassisch;
  const mitPrognose = eigenePrognosen(regeln) && !gestartet;

  async function hinzufuegen(e: FormEvent | null, weiter: boolean) {
    e?.preventDefault();
    if (laeuft || !moeglich.ok) return;
    if (!name.trim()) { melde(tx.fehler['name-fehlt'], true); nameFeld.current?.focus(); return; }
    const prognoseSek = mitPrognose ? lesePrognose(prognose) : null;
    if (prognoseSek === undefined) { melde(t.schaetzlauf.feld.ungueltig, true); return; }
    setLaeuft(true);
    try {
      const a = await speicher.nachmelden(event.id, { name, kind, ...(mitGruppen ? { geschlecht, gruppe } : {}), ...(nummer !== null ? { startnummer: nummer } : {}), ...(prognoseSek ? { prognoseSek } : {}), ...(mitWellen ? { welle } : {}) });
      if (!a.ok) { melde(gesperrt(a.grund), true); return; }
      await s.neuLaden();
      melde(tx.hinzugefuegt(a.teilnahme!.vorname, a.teilnahme!.startnummer));
      if (drucken) leit.druckeStartnummer(a.teilnahme!);
      if (weiter) { setName(''); setKind(false); setGeschlecht(null); setGruppe(null); setNummer(null); setPrognose(''); nameFeld.current?.focus(); } else onSchliessen();
    } catch (fehler) {
      const grund = fehler instanceof SpeicherProblem ? fehler.grund : '';
      melde(grund in tx.fehler ? tx.fehler[grund as keyof typeof tx.fehler] : tx.fehler.sonst, true);
    } finally { setLaeuft(false); }
  }

  async function benenne() {
    if (!bearbeite) return;
    const neu = bearbeite.name.trim();
    const alt = teilnahmen.find(x => x.id === bearbeite.id);
    setBearbeite(null);
    if (!neu || !alt || neu === alt.vorname) return;
    await speicher.teilnehmerAendern(bearbeite.id, { name: neu });
    await s.neuLaden();
  }

  const q = suche.trim().toLowerCase();
  const gefiltert = q ? s.rennen.teilnehmer.filter(p => p.name.toLowerCase().includes(q) || p.startnummer.padStart(2, '0').includes(q)) : s.rennen.teilnehmer;
  const liste = alleZeigen || q ? gefiltert : gefiltert.slice(0, SICHTBAR);

  return (
    <div className="nm-grund" onClick={e => { if (e.target === e.currentTarget) onSchliessen(); }}>
      <section className="nm" role="dialog" aria-modal="true" aria-labelledby="nm-titel">
        <button type="button" className="nm-zu" aria-label={t.app.schliessen} onClick={onSchliessen}>✕</button>
        <form className="nm-links" onSubmit={e => void hinzufuegen(e, false)}>
          <span className="rl-marke">{tx.marke}</span>
          <h2 id="nm-titel">{tx.titel}</h2>
          <label className="nm-feld">{tx.name}
            <input ref={nameFeld} value={name} onChange={e => setName(e.target.value)} autoComplete="off" autoCorrect="off" enterKeyHint="done" disabled={!moeglich.ok} />
          </label>
          {mitPrognose && (
            <label className="nm-feld nm-prognose">{t.schaetzlauf.nachmeldung.feld}
              <input value={prognose} onChange={e => setPrognose(e.target.value)} placeholder={t.schaetzlauf.feld.platzhalter} inputMode="decimal" autoComplete="off" autoCorrect="off" enterKeyHint="done" maxLength={8} disabled={!moeglich.ok} />
            </label>
          )}
          <div className="nm-nummer">
            <span>
              <span className="nm-nummer-titel">{tx.startnummer}</span>
              {nummer === null
                ? <b>{naechste}</b>
                : <input aria-label={tx.nummerFeld} value={nummer} inputMode="numeric" maxLength={4} autoFocus onChange={e => setNummer(e.target.value.replace(/\D/g, ''))} />}
            </span>
            {nummer === null && <button type="button" onClick={() => setNummer(naechste)}>{tx.aendern}</button>}
          </div>
          {mitWellen && (
            <label className="nm-feld nm-welle">{tw.titel}
              <select className="wa-wahl gewaehlt" value={welle} disabled={!moeglich.ok} onChange={e => setWelleWahl(Number(e.target.value))}>
                {Array.from({ length: Math.min(WELLEN_MAX, hoechste + 1) }, (_, i) => i + 1).map(nr => {
                  const w = wellen.find(x => x.nr === nr);
                  return <option key={nr} value={nr}>{!w ? tw.neu(nr) : w.start !== null ? tw.gestartet(nr) : tw.wartet(nr)}</option>;
                })}
              </select>
            </label>
          )}
          {/* mit „Wertungsgruppen“: Geschlecht, Wertungsgruppe (wenn es welche gibt) und Kids-Wertung */}
          {mitGruppen && (mitWertungen || !!event.gruppen?.length) && (
            <div className="nm-angaben">
              {mitWertungen && (
                <label className="nm-feld">{t.wertungsgruppen.spalten.geschlecht}
                  <GeschlechtWahl wert={geschlecht ?? undefined} label={t.wertungsgruppen.spalten.geschlecht} onWahl={setGeschlecht} />
                </label>
              )}
              {!!event.gruppen?.length && (
                <label className="nm-feld">{t.wertungsgruppen.spalten.gruppe}
                  <GruppenWahl gruppen={event.gruppen} wert={gruppe ?? undefined} label={t.wertungsgruppen.spalten.gruppe} onWahl={setGruppe} />
                </label>
              )}
            </div>
          )}
          {mitWertungen && (
            <div className="nm-wahl" role="group" aria-label={tx.kids}>
              <span>{tx.kids}</span>
              <div>
                <button type="button" aria-pressed={!kind} onClick={() => setKind(false)}>{tx.keinKind}</button>
                <button type="button" aria-pressed={kind} onClick={() => setKind(true)}>{tx.kind}</button>
              </div>
            </div>
          )}
          <label className="nm-drucken">
            <input type="checkbox" checked={drucken} disabled={!moeglich.ok} onChange={e => setDrucken(e.target.checked)} />
            {tx.drucken}
          </label>
          <div className="nm-knoepfe">
            <button type="submit" className="nm-haupt" disabled={laeuft || !moeglich.ok}>{tx.hinzufuegen(name.trim())}</button>
            <button type="button" className="rl-knopf" disabled={laeuft || !moeglich.ok} onClick={() => void hinzufuegen(null, true)}>{tx.naechste}</button>
          </div>
          {hinweis && <p className="nm-hinweis">{hinweis}</p>}
        </form>

        <div className="nm-rechts">
          <span className="rl-marke">{tx.angemeldet(s.rennen.teilnehmer.length)}</span>
          <label className="rl-suche dunkel">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            <input aria-label={tx.suchen} placeholder={tx.suchen} value={suche} onChange={e => setSuche(e.target.value)} autoComplete="off" />
          </label>
          <ul className="nm-liste">
            {liste.map(p => (
              <li key={p.id}>
                <span className="nr">{p.startnummer.padStart(2, '0')}</span>
                {bearbeite?.id === p.id
                  ? <input aria-label={tx.nameVon(p.name)} value={bearbeite.name} autoFocus onChange={e => setBearbeite({ id: p.id, name: e.target.value })}
                      onBlur={() => void benenne()} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.stopPropagation(); setBearbeite(null); } }} />
                  : <b>{p.name}</b>}
                <button type="button" aria-label={tx.bearbeiten(p.name)} onClick={() => setBearbeite({ id: p.id, name: p.name })}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 3l4 4L8 20H4v-4L17 3z" /></svg>
                </button>
              </li>
            ))}
          </ul>
          {!alleZeigen && !q && gefiltert.length > SICHTBAR && <button type="button" className="nm-mehr" onClick={() => setAlleZeigen(true)}>{tx.weitere(gefiltert.length - SICHTBAR)}</button>}
        </div>
      </section>
    </div>
  );
}
