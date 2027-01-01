/*
  Stoppuhr, Reiter „Übersicht“ (Teilpaket 3.5; design/paket3/freie-zeitmessung, Vorlagen „uebersicht“ und „person“):
  statt des Leaderboards eine Tabelle nach Startnummer – Anzahl, Beste, Durchschnitt, Letzte und, mit Länge, das beste Tempo.
  Keine Plätze, kein Podest. Die Auswahl „Alle · Durchgang 1 · Durchgang 2“ zeigt einen Durchgang allein; ein Tipp auf
  „Beste“ sortiert nach Bestzeit, ein weiterer zurück nach Startnummer. Ein Tipp auf eine Zeile öffnet die Karte der Person
  mit allen Zeiten und der Korrektur.
*/
import { useState } from 'react';
import { SCHMAL, useMedium } from '../../app/bildschirm';
import { zielLeiste } from '../../app/ergebnis';
import { kopfZeile } from '../../app/rennanzeige';
import { bisSek } from '../../app/startanzeige';
import { speichereStoppuhrExcel } from '../../app/stoppuhrExport';
import { useMeldung } from '../../design/bausteine';
import { aufloesungVon, fmtLimit, fmtPace, fmtZeit, sek, stoppuhrEinzeln, stoppuhrUebersicht } from '../../rennlogik';
import { t } from '../../texte/de';
import { LaeuferDetail } from './Leaderboard';
import type { Leitstand } from './Rennleitung';
import './stoppuhr.css';

const tu = t.stoppuhr.uebersicht;

export function StoppuhrUebersicht({ leit }: { leit: Leitstand }) {
  const { s } = leit;
  const regeln = s.rennen.regeln;
  const einheit = regeln.einheit ?? 'runden';
  const km = regeln.rundenKm;
  const schmal = useMedium(SCHMAL);
  const melde = useMeldung();
  const durchgaenge = s.st.durchgaenge ?? [];
  // Welcher Durchgang gezeigt wird (0 = erster); ohne Auswahl alle zusammen
  const [wahl, setWahl] = useState<number | null>(null);
  const [nach, setNach] = useState<'nummer' | 'beste'>('nummer');
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  // ein zurückgenommener Durchgang kann nicht gewählt bleiben
  const durchgang = wahl !== null && wahl < durchgaenge.length ? wahl : null;
  const aufl = aufloesungVon(regeln);
  const zeilen = stoppuhrUebersicht(s.W, durchgang, nach, aufl);
  const laeuft = s.st.phase === 'laeuft';
  const beendet = s.st.phase === 'beendet';
  // Einzeln gestartet: keine gemeinsame Uhr und keine Durchgänge. Unten stehen alle in fester Reihenfolge –
  // wer am Start steht, startet mit dem Tipp, wer unterwegs ist, bekommt seine Zeit.
  const einzeln = stoppuhrEinzeln(regeln);
  const se = t.stoppuhr.rennen.einzeln;
  const unterwegs = s.st.gestartet ?? {};
  const unterwegsZahl = Object.keys(unterwegs).length;
  const leiste = einzeln ? (laeuft ? s.rennen.teilnehmer : []) : zielLeiste(s);
  const zeit = (sekunden: number | null) => (sekunden === null ? tu.keine : fmtLimit(sekunden, aufl));
  const sp = tu.spalten;
  // Smartphone: Nr., Name, Anzahl, Beste, Schnitt – ohne Wischen (Vorlage „phone_uebersicht“)
  const spalten = schmal ? '34px minmax(0, 1fr) 54px 68px 60px' : `56px minmax(140px, 1fr) 96px 104px 132px 104px${km > 0 ? ' 140px' : ''}`;

  return (
    <main className="lb su-seite">
      <section className="lb-pr lb-uhr su-kopf">
        {laeuft && (einzeln
          ? <div className="lb-pr-zeit lb-von" role="status" aria-label={se.vonLang(unterwegsZahl, s.rennen.teilnehmer.length)}>{t.startarten.rennen.einzeln.von(unterwegsZahl, s.rennen.teilnehmer.length)}</div>
          : <div className="lb-pr-zeit" role="timer" aria-label={t.stoppuhr.rennen.uhr}>{fmtZeit(Math.max(0, sek(leit.jetzt - (durchgaenge.at(-1) ?? leit.jetzt))))}</div>)}
        <div className="lb-pr-text">
          <span>{kopfZeile(regeln)}</span>
          <b>{beendet ? tu.beendet : einzeln ? (laeuft ? tu.kopfEinzeln : tu.kopf(null)) : tu.kopf(laeuft ? durchgaenge.length : null)}</b>
        </div>
        {durchgaenge.length > 1 && (
          <div className="lb-umschalter su-wahl" role="radiogroup" aria-label={tu.wahl.titel}>
            <button type="button" role="radio" aria-checked={durchgang === null} onClick={() => setWahl(null)}>{tu.wahl.alle}</button>
            {durchgaenge.map((_, i) => (
              <button key={i} type="button" role="radio" aria-checked={durchgang === i} aria-label={tu.wahl.durchgang(i + 1)} onClick={() => setWahl(i)}>{schmal ? tu.wahl.kurz(i + 1) : tu.wahl.durchgang(i + 1)}</button>
            ))}
          </div>
        )}
        {beendet && <button type="button" className="rl-knopf su-excel" onClick={() => void speichereStoppuhrExcel(s).then(() => melde(t.stoppuhr.export.gespeichert))}>{t.stoppuhr.beendet.export}</button>}
      </section>

      <section className="lb-tafel su-tafel" aria-label={tu.liste}>
        <div className="lb-rollen">
          <div className="lb-kopfzeile su-zeile" style={{ gridTemplateColumns: spalten }}>
            <span>{sp.nr}</span>
            <span>{sp.name}</span>
            <span className="rechts">{t.stoppuhr.mehrere(einheit)}</span>
            <span className="rechts">
              <button type="button" className="su-sortieren" aria-pressed={nach === 'beste'} title={nach === 'beste' ? tu.sortieren.nachNummer : tu.sortieren.nachBeste} onClick={() => setNach(nach === 'beste' ? 'nummer' : 'beste')}>
                {sp.beste}<span aria-hidden="true">{nach === 'beste' ? '▲' : '↕'}</span>
              </button>
            </span>
            <span className="rechts">{schmal ? sp.schnittKurz : sp.schnitt}</span>
            {!schmal && <span className="rechts">{sp.letzte}</span>}
            {!schmal && km > 0 && <span className="rechts">{sp.tempo}</span>}
          </div>
          {zeilen.map(z => (
            <button key={z.teilnehmer.id} type="button" className="lb-zeile su-zeile" style={{ gridTemplateColumns: spalten }} onClick={() => setGewaehlt(z.teilnehmer.id)}>
              <span className="su-nr">{z.teilnehmer.startnummer.padStart(2, '0')}</span>
              <span className="su-name">{z.teilnehmer.name}</span>
              <span className="su-zelle">{z.anzahl}</span>
              <b className="su-zelle beste">{zeit(z.beste)}</b>
              <span className="su-zelle">{zeit(z.schnitt)}</span>
              {!schmal && <span className="su-zelle">{zeit(z.letzte)}</span>}
              {!schmal && km > 0 && <span className="su-zelle leise">{z.beste === null ? tu.keine : tu.tempo(fmtPace(z.beste, km))}</span>}
            </button>
          ))}
        </div>
      </section>

      {laeuft && s.optionen.zielLeiste && (
        <div className="lb-leiste">
          <span className="rl-marke">{tu.leisteTitel}</span>
          <div className="lb-leiste-knoepfe">
            {leiste.map(p => {
              const nummer = p.startnummer.padStart(2, '0');
              const amStart = einzeln && unterwegs[p.id] === undefined;
              // Start mit Countdown: Der Knopf zählt 3, 2, 1 – ein Tipp bricht ab
              const um = s.st.startet?.[p.id];
              if (um !== undefined) {
                return (
                  <button key={p.id} type="button" className="su-am-start su-zaehlt" aria-label={tu.leisteAbbrechen(nummer, p.name)} onClick={() => void leit.erfasse(p.id, 'tippen')}>
                    <span>{nummer}</span> {p.name} <b role="timer" aria-label={t.startarten.rennen.einzeln.spalte.startetIn}>{bisSek(um, leit.jetzt)}</b>
                  </button>
                );
              }
              return (
                <button key={p.id} type="button" className={amStart ? 'su-am-start' : undefined} aria-label={amStart ? tu.leisteStart(nummer, p.name) : tu.leiste(nummer, p.name)} onClick={() => void leit.erfasse(p.id, 'tippen')}>
                  {amStart && <span aria-hidden="true">▸ </span>}<span>{nummer}</span> {p.name}
                </button>
              );
            })}
          </div>
          {s.optionen.nummer && <button type="button" className="lb-123" aria-label={t.ergebnis.zielLeiste.nummerLang} onClick={leit.oeffneNummer}>{t.ergebnis.zielLeiste.nummer}</button>}
        </div>
      )}
      {gewaehlt && <LaeuferDetail leit={leit} sicht={s} id={gewaehlt} aufgeloest onSchliessen={() => setGewaehlt(null)} />}
    </main>
  );
}
