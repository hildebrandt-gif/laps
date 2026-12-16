/*
  Schätzlauf (Teilpaket 3.3, design/AENDERUNGEN.md „Schätzlauf: Regeln und Screens“, Vorlagen in design/paket3/schaetzlauf):
  was die Rennleitung nur für dieses Format braucht – das Fenster „Prognosen“ und die Frage beim Start, wenn Prognosen
  fehlen, der Knopf „Zeiten zeigen“ und die Ansicht nach dem letzten Zieleinlauf mit „Auflösung starten“.
  Das Aufdecken selbst steht im Leaderboard (dort ist das Podest).
*/
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useApp } from '../../app/kontext';
import { kopfZeile } from '../../app/rennanzeige';
import { aufloesung, prognosenStand, setzeZeitenSichtbar, zeitText, zielzeitFuerAlle } from '../../app/schaetzlauf';
import { wegZu } from '../../app/weg';
import { kachelName } from '../../daten';
import { useMeldung } from '../../design/bausteine';
import { nachStartnummer } from '../../rennlogik';
import type { Teilnehmer } from '../../rennlogik';
import { t } from '../../texte/de';
import { PrognoseFeld } from '../Prognose';
import type { Leitstand } from './Rennleitung';
import './leaderboard.css';
import './schaetzlauf.css';

const ts = t.schaetzlauf;
const nr = (p: Teilnehmer) => p.startnummer.padStart(2, '0');

/** Prognose einer Person speichern (bis zum Start) und die Ansicht neu laden. */
function usePrognoseSpeichern(leit: Leitstand) {
  const { speicher } = useApp();
  const melde = useMeldung();
  const { s } = leit;
  return useCallback(async (teilnehmer: string, sek: number | null) => {
    try { await speicher.prognoseSetzen(teilnehmer, sek); await s.neuLaden(); }
    catch { melde(ts.feld.fehler, true); }
  }, [speicher, s, melde]);
}

/** Rahmen der beiden Fenster vor dem Start. */
function Fenster({ frage, marke, titel, text, onZu, children, knoepfe }: { /** Rückfrage beim Start: Marke und Zeilen in Gelb, „Zurück“ links */ frage?: boolean; marke: string; titel: string; text: string; onZu: () => void; children: React.ReactNode; knoepfe: React.ReactNode }) {
  const titelId = useId();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const taste = (e: KeyboardEvent) => { if (e.key === 'Escape') onZu(); };
    document.addEventListener('keydown', taste);
    return () => document.removeEventListener('keydown', taste);
  }, [onZu]);
  useEffect(() => { ref.current?.focus(); }, []);
  return (
    <div className="ld-grund" onClick={e => { if (e.target === e.currentTarget) onZu(); }}>
      <section className={'ld sl-fenster' + (frage ? ' frage' : '')} role="dialog" aria-modal="true" aria-labelledby={titelId} tabIndex={-1} ref={ref}>
        <button type="button" className="ld-zu" aria-label={t.app.schliessen} onClick={onZu}>✕</button>
        <div>
          <div className="rl-marke">{marke}</div>
          <h2 id={titelId}>{titel}</h2>
          <p className="sl-fenster-text">{text}</p>
        </div>
        {children}
        <div className="sl-fenster-knoepfe">{knoepfe}</div>
      </section>
    </div>
  );
}

/** „Prognosen“ in „Rennen bereit“: jede Prognose bis zum Start eintragen und ändern. */
export function PrognosenFenster({ leit, onZu }: { leit: Leitstand; onZu: () => void }) {
  const { s } = leit;
  const speichere = usePrognoseSpeichern(leit);
  const f = ts.bereit.fenster;
  const alle = [...s.rennen.teilnehmer].sort(nachStartnummer);
  return (
    <Fenster marke={f.marke} titel={f.titel} text={f.text} onZu={onZu} knoepfe={<button type="button" className="nm-haupt" onClick={onZu}>{f.fertig}</button>}>
      <ul className="sl-liste">
        {alle.map(p => {
          const fehlt = !!s.z.dns[p.id];
          return (
            <li key={p.id} className={fehlt ? 'fehlt' : ''}>
              <span className="nr">{nr(p)}</span>
              <b>{p.name}</b>
              {fehlt ? <span className="sl-leise">{f.nichtAngetreten}</span>
                : <PrognoseFeld wert={p.prognoseSek} wer={p.name} onSpeichern={sek => speichere(p.id, sek)} klasse="sl-feld" />}
            </li>
          );
        })}
      </ul>
    </Fenster>
  );
}

/**
 * Tipp auf „Rennen starten“, während Prognosen fehlen (nur „Eigene Prognose“): jede betroffene Person mit Feld und
 * „Nicht angetreten“. Der Start wird nie gesperrt – wer ohne Prognose startet, läuft außer Wertung mit.
 */
export function StartFrage({ leit, onZu, onStart }: { leit: Leitstand; onZu: () => void; onStart: () => void }) {
  const { s } = leit;
  const speichere = usePrognoseSpeichern(leit);
  const f = ts.startfrage;
  // Die Liste steht beim Öffnen fest: Wer inzwischen eine Prognose hat oder abgewählt ist, bleibt zur Kontrolle stehen.
  const [wer] = useState(() => prognosenStand(s).fehlend.map(p => p.id));
  const personen = wer.map(id => s.rennen.teilnehmer.find(p => p.id === id)).filter((p): p is Teilnehmer => !!p);
  const offen = personen.filter(p => !s.z.dns[p.id] && !((p.prognoseSek ?? 0) > 0)).length;
  return (
    <Fenster frage marke={f.marke} titel={f.titel(wer.length)} text={f.text(wer.length)} onZu={onZu} knoepfe={
      <>
        <button type="button" className="rl-knopf" onClick={onZu}>{f.zurueck}</button>
        <button type="button" className="nm-haupt" onClick={onStart}>{offen ? f.ohne : f.starten}</button>
      </>
    }>
      <ul className="sl-liste">
        {personen.map((p, i) => {
          const fehlt = !!s.z.dns[p.id];
          return (
            <li key={p.id} className={fehlt ? 'fehlt' : ''}>
              <span className="nr">{nr(p)}</span>
              <b>{p.name}</b>
              <PrognoseFeld wert={p.prognoseSek} wer={p.name} onSpeichern={sek => speichere(p.id, sek)} klasse="sl-feld" gesperrt={fehlt} autoFocus={i === 0} />
              <button type="button" className="rl-knopf" aria-pressed={fehlt} aria-label={f.nichtAngetretenVon(p.name)}
                onClick={() => void s.eingabe({ art: 'nicht-angetreten', teilnehmer: p.id, an: !fehlt })}>{f.nichtAngetreten}</button>
            </li>
          );
        })}
      </ul>
    </Fenster>
  );
}

/**
 * „Zeiten zeigen“ / „Zeiten verbergen“: ein Knopf zum Ein- und Ausschalten, gemeinsam für Race Control und Leaderboard.
 * Auf dem Smartphone nur das Auge.
 */
export function ZeitenKnopf({ eventId, an, nurSymbol }: { eventId: string; an: boolean; nurSymbol?: boolean }) {
  const text = an ? ts.control.verbergen : ts.control.zeigen;
  return (
    <button type="button" className={'sl-auge' + (an ? ' an' : '') + (nurSymbol ? ' symbol' : '')} aria-pressed={an} aria-label={ts.control.zeigen} title={text}
      onClick={() => setzeZeitenSichtbar(eventId, !an)}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />{an && <path d="M4 4l16 16" />}
      </svg>
      {!nurSymbol && <span aria-hidden="true">{text}</span>}
    </button>
  );
}

/** Stand der Auflösung speichern – er bleibt auch nach dem Neuladen stehen. */
export function useAufloesungSetzen(leit: Leitstand) {
  const { speicher } = useApp();
  const melde = useMeldung();
  const { s } = leit;
  return useCallback(async (bisPlatz: number | null): Promise<boolean> => {
    try { await speicher.aufloesungSetzen(s.id, bisPlatz); await s.neuLaden(); return true; }
    catch { melde(ts.aufloesung.fehler, true); return false; }
  }, [speicher, s, melde]);
}

/**
 * Nach dem letzten Zieleinlauf (Vorlage „alle“): Zeiten und Plätze sind noch verdeckt, der große Knopf startet die
 * Auflösung im Leaderboard. Ist sie schon gestartet, führt er dorthin zurück.
 */
export function AlleImZiel({ leit }: { leit: Leitstand }) {
  const { s } = leit;
  const e = ts.ende;
  const setze = useAufloesungSetzen(leit);
  const a = aufloesung(s);
  const aktive = s.st.aktive ?? [], imZiel = new Set(s.st.imZiel ?? []);
  const alle = aktive.length > 0 && aktive.every(id => imZiel.has(id));
  const zielzeit = zielzeitFuerAlle(s);
  const zumStand = () => window.location.assign(wegZu.eventStand(s.id));
  const starte = async (bisPlatz: number | null) => { if (bisPlatz === null || await setze(bisPlatz)) zumStand(); };
  const knopf = a.stand === 'vor' ? e.start : e.weiter;
  const stand = (p: Teilnehmer): string => (s.z.dns[p.id] ? e.kachel.nichtAngetreten : s.z.raus[p.id] !== undefined ? e.kachel.aufgegeben : imZiel.has(p.id) ? e.kachel.imZiel : e.kachel.nichtImZiel);
  return (
    <main className="rb sl-ende">
      <div className="rb-oben">
        <section className="rb-stand">
          <div className="rl-zeile">{kopfZeile(s.rennen.regeln)}</div>
          <div className="rb-titel"><span>{alle ? e.titelAlle : e.titelBeendet}</span><span className={alle ? 'gruen' : 'gold'}>{e.zahl(imZiel.size, aktive.length)}</span></div>
          <div className="rb-marken">
            <span className="leise">{a.stand === 'vor' ? e.verdeckt : e.laeuft}</span>
            {zielzeit !== null && <span className="leise">{ts.bereit.zielzeit(zeitText(zielzeit))}</span>}
          </div>
        </section>
        <button type="button" className="rb-start" onClick={() => void starte(a.stand === 'vor' ? a.anfang : null)}>
          <span className="rb-start-oben">{knopf.oben}</span>
          <span className="rb-start-wort">{knopf.wort}</span>
          <span className="rb-start-unten">{knopf.unten}</span>
        </button>
      </div>
      <div className="rb-hinweis"><span>{e.hinweis}</span></div>
      <div className="rb-kacheln" role="list" aria-label={t.rennen.control.liste}>
        {[...s.rennen.teilnehmer].sort(nachStartnummer).map(p => {
          const da = imZiel.has(p.id);
          return (
            <div key={p.id} role="listitem" className={'rb-kachel' + (da ? '' : ' fehlt')}>
              <span className="nr">{nr(p)}</span>
              <span className="name">{kachelName(p)}</span>
              <span className="stand">{stand(p)}</span>
            </div>
          );
        })}
      </div>
      <div className="rb-unten">
        <button type="button" className="rl-knopf" onClick={() => void starte(1)}>{e.alleZeigen}</button>
        <button type="button" className="rl-knopf" onClick={leit.oeffneKorrektur}>{t.rennen.korrektur.oeffnen}</button>
      </div>
    </main>
  );
}
