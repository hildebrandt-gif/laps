/*
  Hinweis bei offenen Erfassungen (design/screens/FehlerZuFrueh und ScanFehler, docs/05 „Gemeinsame Bedienlogik“,
  design/AENDERUNGEN.md Design-Check 2). Scansperre und Sicherheitsnachfrage sehen gleich aus und arbeiten gleich:
  Die Karte unten rechts hält nichts auf, blendet sich nicht von selbst aus und bietet „Verwerfen“ und
  „Trotzdem zählen“. Die Erfassung behält ihren Zeitpunkt und zählt erst nach der Bestätigung.

  Pro Person gibt es höchstens einen offenen Hinweis: Wird sie erneut zu früh erfasst, zeigt er „2× erfasst“ und gilt
  weiter für die erste Erfassung. Ist die Zieleingabe (Nummer oder Kamera) offen und kein Platz daneben – iPad hoch,
  Smartphone –, steht der Hinweis knapp im Fenster selbst (Rückmeldungen nach Prüfpunkt C).
*/
import { useEffect, useState } from 'react';
import { useApp } from '../../app/kontext';
import { offeneAngaben } from '../../app/rennanzeige';
import { useMeldung } from '../../design/bausteine';
import { fmtZeit } from '../../rennlogik';
import { t } from '../../texte/de';
import type { Leitstand } from './Rennleitung';

const tx = t.rennen.hinweis;

export function Hinweiskarte({ leit, links = false, imFenster = false }: {
  leit: Leitstand;
  /** nach links rücken, damit die Nummerneingabe frei bleibt */ links?: boolean;
  /** knappe Fassung im Fenster der Zieleingabe */ imFenster?: boolean;
}) {
  const { s } = leit;
  const { speicher } = useApp();
  const melde = useMeldung();
  const e = s.st.offen[0];
  // „Nicht mehr nachfragen“ bzw. „Scansperre ausschalten“: Das Häkchen ist sofort sichtbar, es wirkt ab dem Schließen der Karte.
  const [aus, setAus] = useState(false);
  useEffect(() => setAus(false), [e?.id]);
  if (!e) return null;
  const p = s.rennen.teilnehmer.find(x => x.id === e.teilnehmer);
  const name = p?.name ?? '';
  const sorte = e.grund === 'scansperre' ? tx.scansperre : tx.nachfrage;
  const angaben = offeneAngaben(s, e);
  const text = tx.text(fmtZeit(angaben.seitSek), angaben.runde);

  async function entscheide(ergebnis: 'bestaetigt' | 'verworfen') {
    const abschalten = aus;
    const a = await s.eingabe({ art: 'entscheidung', erfassung: e!.id, ergebnis });
    if (abschalten) {
      await speicher.regelnAendern(s.id, { scansperre: false, nachfrage: false });
      await s.neuLaden();
    }
    if (a.ok) melde(ergebnis === 'verworfen' ? tx.verworfen(name) : tx.gezaehlt(name));
    else melde(tx.nichtMoeglich(name, t.rennen.grund[a.grund] ?? t.rennen.grundSonst), true);
  }

  const nr = p?.startnummer.padStart(2, '0');
  const mehrfach = e.weitere ? tx.mehrfach(e.weitere + 1) : null;
  if (imFenster) {
    return (
      <section className="hk-fenster" role="status" aria-label={tx.bereich}>
        <span className="hk-fenster-text">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l10 18H2L12 3z" /><path d="M12 10v5M12 18h.01" /></svg>
          <b>{nr} · {name}</b>
          <span>{tx.nochNicht}{mehrfach ? ' · ' + mehrfach : ''}{s.st.offen.length > 1 ? ' · ' + tx.weitereKurz(s.st.offen.length - 1) : ''}</span>
        </span>
        <div className="hk-fenster-knoepfe">
          <button type="button" className="hk-zaehlen" onClick={() => void entscheide('bestaetigt')}>{tx.zaehlen}</button>
          <button type="button" className="rl-knopf" onClick={() => void entscheide('verworfen')}>{tx.verwerfen}</button>
        </div>
      </section>
    );
  }

  return (
    <section className={'hk' + (links ? ' links' : '')} role="status" aria-label={tx.bereich}>
      <span className="hk-marke">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l10 18H2L12 3z" /><path d="M12 10v5M12 18h.01" /></svg>
        {sorte.marke}
      </span>
      <h2>{sorte.titel(name)}</h2>
      <p>{text.vor}<b>{text.zeit}</b>{text.nach}</p>
      <div className="hk-wer">
        <b className="nr">{nr}</b><b>{name}</b>
        {mehrfach && <em className="hk-mehrfach">{mehrfach}</em>}
        {/* die erfasste Laufzeit, wie sie nach „Trotzdem zählen“ gewertet würde – keine Uhrzeit (Teilpaket 2.17 Nr. 6) */}
        <span>{tx.festgehalten(fmtZeit(angaben.seitSek))}</span>
      </div>
      <div className="hk-knoepfe">
        <button type="button" className="hk-zaehlen" onClick={() => void entscheide('bestaetigt')}>{tx.zaehlen}</button>
        <button type="button" className="rl-knopf" onClick={() => void entscheide('verworfen')}>{tx.verwerfen}</button>
      </div>
      <span className="hk-klein">{tx.nur(name)}{s.st.offen.length > 1 ? ' ' + tx.weitere(s.st.offen.length - 1) : ''}</span>
      <label className="hk-aus"><input type="checkbox" checked={aus} onChange={ev => setAus(ev.target.checked)} />{tx.aus}</label>
      {aus && <span className="hk-klein hk-aus-text" role="status">{tx.ausgeschaltet}</span>}
    </section>
  );
}
