/*
  Startnummern und Urkunden drucken (design/screens: DruckStartnummern, Druck; design/AENDERUNGEN.md Nr. 9, 14).
  Links die Vorschau zum Durchblättern, rechts die Auswahl und die Druck-Knöpfe. Gedruckt wird über das Druckfenster
  des Geräts (dort auch „Als PDF sichern“): Aufs Papier kommen nur die Blätter, in echter Größe.
  In der Beta gibt es nur die Vorlage „LAPS“; „Nur neue drucken“, QR-Karten und Etiketten kommen später.
*/
import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BLATT, blattAnzahl, qrGroessen, startnummern, urkunden } from '../../app/druck';
import type { BlattFormat, QrGroesse } from '../../app/druck';
import { useEvent } from '../../app/useEvent';
import { useRennenSicht } from '../../app/useRennen';
import { wegZu } from '../../app/weg';
import type { EventDaten } from '../../daten';
import { KnopfLink } from '../../design/bausteine';
import { t } from '../../texte/de';
import { EventRahmen } from '../rennen/EventRahmen';
import { ENTWURF, mm, Skaliert, StartnummerBlatt, UrkundeBlatt, Vorschau } from './Vorlagen';
import './druck.css';

const tx = t.druck;

/** Lädt das Event und zeigt den Rahmen mit den drei Reitern; die Druckseiten gehören zu „Einstellungen“. */
function MitEvent({ id, children }: { id: string; children: (daten: EventDaten, neuLaden: () => Promise<void>) => ReactNode }) {
  const { stand, neuLaden } = useEvent(id);
  if (stand.art === 'laedt') return null;
  if (stand.art !== 'da') {
    return (
      <main className="seite schmal">
        <h1 className="t-titel">{t.event.nichtGefunden.titel}</h1>
        <p className="t-text">{t.event.nichtGefunden.text}</p>
        <div><KnopfLink href={wegZu.events}>{t.app.zurueck}</KnopfLink></div>
      </main>
    );
  }
  return <EventRahmen id={id} name={stand.daten.event.name} reiter="einstellungen">{children(stand.daten, neuLaden)}</EventRahmen>;
}

/**
 * Druckt die Bögen: Sie stehen außerhalb der App im Dokument und erscheinen nur auf dem Papier.
 * Die Bögen bleiben stehen, bis neu gedruckt wird – manche Geräte holen sie erst nach dem Aufruf ab.
 */
function useDruck() {
  const [auftrag, setAuftrag] = useState<{ nr: number; boegen: ReactNode; seite: 'hoch' | 'quer' } | null>(null);
  useEffect(() => {
    if (!auftrag) return;
    let abgebrochen = false;
    void document.fonts.ready.then(() => setTimeout(() => { if (!abgebrochen) window.print(); }, 60));
    return () => { abgebrochen = true; };
  }, [auftrag?.nr]); // eslint-disable-line react-hooks/exhaustive-deps
  const drucke = (boegen: ReactNode, seite: 'hoch' | 'quer') => setAuftrag(a => ({ nr: (a?.nr ?? 0) + 1, boegen, seite }));
  const bereich = auftrag && createPortal(
    <div className="dr-druck">
      <style>{`@page { size: A4 ${auftrag.seite === 'hoch' ? 'portrait' : 'landscape'}; margin: 0; }`}</style>
      {auftrag.boegen}
    </div>, document.body);
  return { drucke, bereich };
}

/** Vor und zurück durch die Liste. */
function Blaettern({ text, neben, nr, anzahl, setNr }: { text: string; neben: string; nr: number; anzahl: number; setNr: (n: number) => void }) {
  return (
    <div className="dr-wahl">
      <button type="button" aria-label={tx.vorherige} disabled={nr <= 0} onClick={() => setNr(nr - 1)}>‹</button>
      <span>{text}<span>{neben}</span></span>
      <button type="button" aria-label={tx.naechste} disabled={nr >= anzahl - 1} onClick={() => setNr(nr + 1)}>›</button>
    </div>
  );
}

/* ---------- Startnummern ---------- */

export function StartnummernDrucken({ id }: { id: string }) {
  return <MitEvent id={id}>{daten => <Startnummern daten={daten} />}</MitEvent>;
}

function Startnummern({ daten }: { daten: EventDaten }) {
  const s = tx.startnummern;
  const { kopf, liste } = startnummern(daten);
  const [format, setFormat] = useState<BlattFormat>('a5');
  const [wunsch, setWunsch] = useState<QrGroesse>(5);
  const [nr, setNr] = useState(0);
  const { drucke, bereich } = useDruck();
  const moeglich = qrGroessen(format);
  const qr = moeglich.includes(wunsch) ? wunsch : moeglich[moeglich.length - 1]!;
  const blatt = BLATT[format];
  // Kantenlänge des QR-Codes in den Maßen des Entwurfs: auf dem Papier genau so viele Zentimeter wie gewählt
  const qrPx = (qr * 10) / (blatt.breite / ENTWURF.breite);
  const p = liste[Math.min(nr, liste.length - 1)];

  function boegen(auswahl: typeof liste) {
    const k = mm(blatt.breite) / ENTWURF.breite;
    const seiten: (typeof liste)[] = [];
    for (let i = 0; i < auswahl.length; i += blatt.proSeite) seiten.push(auswahl.slice(i, i + blatt.proSeite));
    const stil: CSSProperties = { width: blatt.seite === 'hoch' ? '210mm' : '297mm', height: blatt.seite === 'hoch' ? '297mm' : '210mm', gridTemplateColumns: format === 'a6' ? '1fr 1fr' : '1fr', alignContent: 'start' };
    return seiten.map((seite, i) => (
      <div key={i} className="dr-bogen" style={stil}>
        {seite.map(x => <Skaliert key={x.id} k={k} hoehe={ENTWURF.startnummer}><StartnummerBlatt kopf={kopf} p={x} qrPx={qrPx} qrCm={qr} /></Skaliert>)}
      </div>
    ));
  }

  return (
    <main className="dr">
      <section className="dr-links">
        <div className="dr-kopf"><span>{s.vorschau(s.formate[format].name)}</span></div>
        {p ? (
          <>
            <Vorschau hoehe={ENTWURF.startnummer} titel={s.titel}><StartnummerBlatt kopf={kopf} p={p} qrPx={qrPx} qrCm={qr} /></Vorschau>
            <Blaettern text={`${p.nummer.padStart(2, '0')} · ${p.name}`} neben={tx.vonAnzahl(Math.min(nr, liste.length - 1) + 1, liste.length)} nr={nr} anzahl={liste.length} setNr={setNr} />
          </>
        ) : <p className="dr-leer">{s.keine}</p>}
      </section>
      <aside className="dr-seite-rechts">
        <section className="dr-karte">
          <div className="dr-gruppe">
            <span className="dr-marke-titel">{s.format}</span>
            <div role="radiogroup" aria-label={s.format}>
              {(['a5', 'a6', 'a4'] as const).map(f => <button key={f} type="button" role="radio" aria-checked={format === f} onClick={() => setFormat(f)}><b>{s.formate[f].name}</b><span>{s.formate[f].text}</span></button>)}
            </div>
          </div>
          <div className="dr-gruppe">
            <span className="dr-marke-titel">{s.qr}</span>
            <div role="radiogroup" aria-label={s.qr}>
              {([4, 5, 6] as const).map(g => <button key={g} type="button" role="radio" aria-checked={qr === g} disabled={!moeglich.includes(g)} onClick={() => setWunsch(g)}><b>{s.groessen[g].name}</b><span>{s.groessen[g].text}</span></button>)}
            </div>
          </div>
          <span className="dr-text">{s.qrText(qr)}</span>
        </section>
        <section className="dr-karte">
          <span className="dr-marke-titel">{s.papier}</span>
          <span className="dr-text">{s.papierText}</span>
        </section>
        <div className="dr-knoepfe">
          <button type="button" className="dr-haupt" disabled={!liste.length} onClick={() => drucke(boegen(liste), blatt.seite)}>{s.alle(liste.length, blattAnzahl(liste.length, format))}</button>
          <div className="dr-zwei">
            <button type="button" className="rl-knopf" disabled={!p} onClick={() => p && drucke(boegen([p]), blatt.seite)}>{s.nurDiese}</button>
          </div>
          <span className="dr-hinweis">{tx.hinweisDrucken}</span>
        </div>
      </aside>
      {bereich}
    </main>
  );
}

/* ---------- Urkunden ---------- */

export function UrkundenDrucken({ id, wer }: { id: string; wer?: string }) {
  return <MitEvent id={id}>{(daten, neuLaden) => <Urkunden daten={daten} neuLaden={neuLaden} wer={wer} />}</MitEvent>;
}

function Urkunden({ daten, neuLaden, wer }: { daten: EventDaten; neuLaden: () => Promise<void>; wer?: string }) {
  const u = tx.urkunden;
  const sicht = useRennenSicht(daten, neuLaden);
  const beendet = sicht.st.phase === 'beendet';
  const { kopf, liste, kinder } = urkunden(sicht, !!daten.event.wertungsgruppen);
  const [nr, setNr] = useState(() => Math.max(0, liste.findIndex(x => x.id === wer)));
  const { drucke, bereich } = useDruck();
  const p = liste[Math.min(nr, liste.length - 1)];
  const farbe = { '--dr-farbe': `var(--format-${kopf.format})` } as CSSProperties;

  const boegen = (auswahl: typeof liste) => {
    const k = mm(297) / ENTWURF.breite;
    return auswahl.map(x => <div key={x.id} className="dr-bogen" style={{ width: '297mm', height: '210mm' }}><Skaliert k={k} hoehe={ENTWURF.urkunde}><UrkundeBlatt kopf={kopf} u={x} /></Skaliert></div>);
  };

  return (
    <main className="dr">
      <section className="dr-links">
        <div className="dr-kopf"><span>{u.vorschau}</span></div>
        {!beendet ? <p className="dr-leer">{u.nochNicht}</p> : !p ? <p className="dr-leer">{u.keine}</p> : (
          <>
            <Vorschau hoehe={ENTWURF.urkunde} titel={u.titel}><UrkundeBlatt kopf={kopf} u={p} /></Vorschau>
            <Blaettern text={p.name} neben={[tx.vonAnzahl(Math.min(nr, liste.length - 1) + 1, liste.length), p.gesamtPlatz !== null ? u.platzInfo(p.gesamtPlatz) : ''].filter(Boolean).join(' · ')} nr={nr} anzahl={liste.length} setNr={setNr} />
          </>
        )}
      </section>
      <aside className="dr-seite-rechts">
        <section className="dr-karte">
          <h2 className="dr-marke-titel">{u.design}</h2>
          <div className="dr-vorlage" style={farbe}><span /><span><b>{u.vorlage}</b><span>{u.vorlageText}</span></span></div>
          <div className="dr-hinweis">{u.plaetze}{kinder > 0 && <> · <b>{u.kinder(kinder)}</b></>}</div>
        </section>
        <div className="dr-knoepfe">
          <button type="button" className="dr-haupt" disabled={!beendet || !liste.length} onClick={() => drucke(boegen(liste), 'quer')}>{u.alle(liste.length)}</button>
          <div className="dr-zwei">
            <button type="button" className="rl-knopf" disabled={!beendet || !p} onClick={() => p && drucke(boegen([p]), 'quer')}>{u.diese}</button>
          </div>
          <span className="dr-hinweis">{tx.hinweisDrucken}</span>
        </div>
        <section className="dr-karte">
          <h2 className="dr-marke-titel">{u.naechstes}</h2>
          <a className="dr-link" href={wegZu.eventStartnummern(daten.event.id)}><b>{u.startnummern}</b><span>{u.startnummernText}</span></a>
        </section>
      </aside>
      {bereich}
    </main>
  );
}
