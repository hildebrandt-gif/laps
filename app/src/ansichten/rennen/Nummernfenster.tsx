/*
  Fenster „Zieleingabe“ (design/screens/Startnummer, RaceControl und Scan, design/AENDERUNGEN.md Nr. 8 und 29,
  „Zieleingabe mit Kamera“): mit einem Tipp zwischen Ziffernblock und Kamera wechseln. Im Querformat dockt das
  Fenster rechts an, die Läuferliste bleibt bedienbar; auf dem Smartphone ist es ein Blatt von unten.

  Nummer: Das Feld ist beim Öffnen leer. Die Anzeige nennt den Status der Nummer; gezählt wird nur, wer im Rennen
  ist. Die Zeit zählt beim Tipp auf den grünen Knopf. „Eingabe löschen“ leert nur das Feld; das Fenster schließt
  allein über ✕ und bleibt nach einer Erfassung bereit.
*/
import { useCallback, useEffect, useState } from 'react';
import { useHandyQuer } from '../../app/bildschirm';
import { kachelStand } from '../../app/rennanzeige';
import { aufloesungVon, fmtLimit, fmtZeit, nummernStellen, pruefeNummer, rundenSoll, sek, startartVon, startzeitVon, mitDurchfahrten } from '../../rennlogik';
import { bisSek, wellenAnzeige } from '../../app/startanzeige';
import { t } from '../../texte/de';
import { Hinweiskarte } from './Hinweiskarte';
import { KameraScan } from './KameraScan';
import type { Leitstand } from './Rennleitung';

const tx = t.rennen.nummer;
const TASTEN = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export type Eingabeart = 'nummer' | 'kamera';

export function Zieleingabe({ leit, art, onArt, onSchliessen }: { leit: Leitstand; art: Eingabeart; onArt: (art: Eingabeart) => void; onSchliessen: () => void }) {
  useEffect(() => {
    const taste = (e: KeyboardEvent) => { if (e.key === 'Escape') onSchliessen(); };
    document.addEventListener('keydown', taste);
    return () => document.removeEventListener('keydown', taste);
  }, [onSchliessen]);

  const { optionen } = leit.s;
  // Smartphone im Querformat: kein eigenes Layout, nur der Hinweis. Die Kamera ist solange aus; Kacheln und Zeit bleiben nutzbar.
  const quer = useHandyQuer();

  return (
    <section className={'nf ' + art + (quer ? ' quer' : '')} role="dialog" aria-label={tx.fenster}>
      <div className="nf-kopf">
        {/* nur die Eingaben, die für das Event eingeschaltet sind */}
        <div className={'nf-reiter' + (optionen.nummer && optionen.kamera ? '' : ' eine')} role="tablist" aria-label={tx.fenster}>
          {optionen.nummer && <button type="button" role="tab" aria-selected={art === 'nummer'} onClick={() => onArt('nummer')}>{tx.titel}</button>}
          {optionen.kamera && <button type="button" role="tab" aria-selected={art === 'kamera'} onClick={() => onArt('kamera')}>{t.rennen.kamera.reiter}</button>}
        </div>
        <button type="button" className="nf-zu" aria-label={tx.schliessen} onClick={onSchliessen}>✕</button>
      </div>
      {/* Offene Erfassung: Wo das Fenster die Karte verdecken würde (iPad hoch, Smartphone), steht der Hinweis hier im Fenster. */}
      {leit.s.st.offen.length > 0 && <Hinweiskarte leit={leit} imFenster />}
      {quer ? <p className="nf-hochkant" role="status"><b>{tx.hochkant}</b><span>{tx.hochkantText}</span></p>
        : art === 'nummer' ? <Nummer leit={leit} /> : <KameraScan leit={leit} zurNummer={optionen.nummer ? () => onArt('nummer') : undefined} />}
    </section>
  );
}

function Nummer({ leit }: { leit: Leitstand }) {
  const { s, jetzt, erfasse } = leit;
  const [nummer, setNummer] = useState('');
  const [zuletzt, setZuletzt] = useState<string | null>(null);
  const stellen = nummernStellen(s.rennen.teilnehmer);
  const regeln = s.rennen.regeln;

  const tippe = useCallback((ziffer: string) => { setNummer(n => (n + ziffer).slice(-stellen)); setZuletzt(null); }, [stellen]);
  const zurueck = useCallback(() => { setNummer(n => n.slice(0, -1)); setZuletzt(null); }, []);

  const pruefung = nummer ? pruefeNummer(s.rennen, nummer, jetzt) : null;
  const person = pruefung?.teilnehmer;
  // Einzelstart: Für eine wartende Person ist die Nummer ihr Start (design/AENDERUNGEN.md, „Scan und Nummer“).
  const istStart = !!pruefung?.start && !!person;
  const zaehlbar = (!!pruefung?.zaehlbar || istStart) && !!person;

  const bestaetige = useCallback(async () => {
    if (!zaehlbar || !person) return;
    const name = person.name;
    setNummer('');
    const a = await erfasse(person.id, 'nummer'); // der Zeitpunkt ist dieser Moment, nicht der erste Ziffern-Tipp
    // (Start mit Countdown: „▸ Mia startet“ – das Startsignal folgt nach 3, 2, 1)
    if (istStart) { setZuletzt(a.ok ? (a.eintrag?.art === 'start' && a.eintrag.getippt !== undefined ? tx.startet(name) : tx.gestartet(name)) : null); return; }
    // Schätzlauf mit verdeckten Zeiten: ohne Zeit
    // Stoppuhr: die Zeit dieser Runde, nicht die Zeit seit dem Start
    const aufl = aufloesungVon(regeln);
    setZuletzt(a.ok ? tx.erfasst(name, regeln.format === 'stoppuhr' ? fmtLimit(a.sek ?? 0, aufl) : leit.zeiten ? fmtZeit(mitDurchfahrten(regeln.format) && a.gesamt !== undefined ? a.gesamt : a.sek, aufl) : t.schaetzlauf.control.imZielOhneZeit) : null);
  }, [zaehlbar, istStart, person, erfasse, regeln, leit.zeiten]);

  // Bedienung auch mit einer Tastatur
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // Wer gerade in einem Feld tippt (z. B. in der Suche neben der angedockten Nummerneingabe), meint dieses Feld.
      const ziel = e.target as HTMLElement | null;
      if (ziel && (ziel.tagName === 'INPUT' || ziel.tagName === 'TEXTAREA')) return;
      if (/^\d$/.test(e.key)) tippe(e.key);
      else if (e.key === 'Backspace') zurueck();
      else if (e.key === 'Enter') { e.preventDefault(); void bestaetige(); }
    };
    document.addEventListener('keydown', taste);
    return () => document.removeEventListener('keydown', taste);
  }, [tippe, zurueck, bestaetige]);

  // Anzeige: leer, passende Person oder Hinweis, warum nicht gezählt wird
  let wer: string, sub: string, art = '';
  if (!nummer) { wer = zuletzt ?? tx.leer; sub = zuletzt ? tx.bereit : tx.leerText; art = zuletzt ? 'erfasst' : 'leer'; }
  else if (!person) { wer = tx.unbekannt; sub = tx.unbekanntText; art = 'unbekannt'; }
  else if (istStart) { wer = person.name; sub = s.optionen.countdown ? tx.amStartCountdown : tx.amStart; art = 'bereit'; }
  // Start mit Countdown: Bis zum Startsignal gibt es für diese Person nichts zu bestätigen.
  else if (s.st.startet?.[person.id] !== undefined) { wer = person.name; sub = tx.startetIn(bisSek(s.st.startet[person.id]!, jetzt)); art = 'hinweis'; }
  else if (zaehlbar) {
    wer = person.name; art = 'bereit';
    const runde = mitDurchfahrten(regeln.format) ? (rundenSoll(regeln) > 1 && Number.isFinite(rundenSoll(regeln)) ? (s.z.durchfahrten[person.id]?.length ?? 0) + 1 : null) : s.z.runden.length;
    sub = regeln.format === 'stoppuhr' ? kachelStand(s, person).text : runde ? tx.unterwegsRunde(runde) : tx.unterwegs;
  } else { wer = person.name; sub = t.rennen.grund[pruefung!.grund!] ?? t.rennen.grundSonst; art = 'hinweis'; }

  const klassisch = mitDurchfahrten(regeln.format);
  // Wellen- und Einzelstart: die Uhr der eingetippten Person, sonst die der zuletzt gestarteten Welle
  const startart = startartVon(regeln);
  const eigenerStart = person && startart !== 'gemeinsam' ? startzeitVon(s.rennen, person.id) : null;
  const beginn = klassisch ? eigenerStart ?? s.st.durchgaenge?.at(-1) ?? wellenAnzeige(s, jetzt)?.aktuell?.start ?? s.z.start : s.z.runden[s.z.runden.length - 1]?.start;
  const laeuft = fmtZeit(Math.max(0, sek(jetzt - (beginn ?? jetzt))));
  // Einzelstart: Ohne Person gibt es keine gemeinsame Uhr.
  const ohneUhr = startart === 'einzeln' && (eigenerStart === null || eigenerStart > jetzt);

  return (
    <>
      <div className={'nf-anzeige ' + art} aria-live="polite">
        <span className="nf-nummer">{nummer || '–'}</span>
        <span className="nf-wer"><b>{wer}</b><span>{sub}</span></span>
      </div>
      <div className="nf-zeit"><span>{tx.zeitHinweis}</span>{!ohneUhr && <b>{leit.zeiten ? tx.laeuft(laeuft) : tx.laeuft(t.schaetzlauf.control.uhrVerdeckt)}</b>}</div>
      <div className="nf-tasten">
        {TASTEN.map(z => <button key={z} type="button" aria-label={tx.taste(z)} onClick={() => tippe(z)}>{z}</button>)}
        <span aria-hidden="true" />
        <button type="button" aria-label={tx.taste('0')} onClick={() => tippe('0')}>0</button>
        <button type="button" className="leise" aria-label={tx.zurueck} onClick={zurueck}>⌫</button>
      </div>
      <div className="nf-knoepfe">
        <button type="button" className="nf-loeschen" onClick={() => { setNummer(''); setZuletzt(null); }}>{tx.loeschen}</button>
        <button type="button" className="nf-ok" disabled={!zaehlbar} onClick={() => void bestaetige()}>{istStart && person ? tx.starten(person.name) : regeln.format === 'stoppuhr' ? (zaehlbar && person ? t.stoppuhr.rennen.nummer.bestaetigen(person.name) : t.stoppuhr.rennen.nummer.leer) : zaehlbar && person ? tx.bestaetigen(person.name) : tx.imZiel}</button>
      </div>
      <span className="nf-fuss">{tx.fuss}</span>
    </>
  );
}
