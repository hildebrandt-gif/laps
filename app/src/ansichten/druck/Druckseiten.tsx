/*
  Startnummern und Urkunden drucken (design/screens: DruckStartnummern, Druck; design/AENDERUNGEN.md Nr. 9, 14).
  Links die Vorschau zum Durchblättern, rechts die Auswahl und die Druck-Knöpfe. Gedruckt wird über das Druckfenster
  des Geräts (dort auch „Als PDF sichern“): Aufs Papier kommen nur die Blätter, in echter Größe. Jede Seite ist
  A4 hoch – was quer steht, dreht die App selbst, damit am Drucker nichts umgestellt werden muss.
  In der Beta gibt es nur die Vorlage „LAPS“; „Nur neue drucken“, QR-Karten und Etiketten kommen später.
*/
import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { dateiName, speichereBlob } from '../../app/datei';
import { BLATT, blattAnzahl, startnummern, urkunden } from '../../app/druck';
import type { BlattFormat } from '../../app/druck';
import { formatFarbeJetzt, urkundeBild, urkundenPdf } from '../../app/urkundeBild';
import { useEvent } from '../../app/useEvent';
import { useRennenSicht } from '../../app/useRennen';
import { wegZu } from '../../app/weg';
import type { EventDaten } from '../../daten';
import { KnopfLink, useMeldung } from '../../design/bausteine';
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
  const probe = stand.daten.event.probe ? { format: stand.daten.lauf.regeln.format, nachNeustart: neuLaden } : undefined;
  return <EventRahmen id={id} name={stand.daten.event.name} reiter="einstellungen" probe={probe}>{children(stand.daten, neuLaden)}</EventRahmen>;
}

/**
 * Druckt die Bögen: Sie stehen außerhalb der App im Dokument und erscheinen nur auf dem Papier.
 * Die Bögen bleiben stehen, bis neu gedruckt wird – manche Geräte holen sie erst nach dem Aufruf ab.
 */
function useDruck() {
  const [auftrag, setAuftrag] = useState<{ nr: number; boegen: ReactNode } | null>(null);
  useEffect(() => {
    if (!auftrag) return;
    let abgebrochen = false;
    void document.fonts.ready.then(() => setTimeout(() => { if (!abgebrochen) window.print(); }, 60));
    return () => { abgebrochen = true; };
  }, [auftrag?.nr]); // eslint-disable-line react-hooks/exhaustive-deps
  const drucke = (boegen: ReactNode) => setAuftrag(a => ({ nr: (a?.nr ?? 0) + 1, boegen }));
  const bereich = auftrag && createPortal(
    <div className="dr-druck">
      <style>{'@page { size: A4 portrait; margin: 0; }'}</style>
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
  const [nr, setNr] = useState(0);
  const { drucke, bereich } = useDruck();
  const blatt = BLATT[format];
  const qr = blatt.qrCm; // fest je Format: A5 5 × 5 cm, A4 6 × 6 cm
  const p = liste[Math.min(nr, liste.length - 1)];

  function boegen(auswahl: typeof liste) {
    const k = mm(blatt.breite) / ENTWURF.breite;
    const seiten: (typeof liste)[] = [];
    for (let i = 0; i < auswahl.length; i += blatt.proSeite) seiten.push(auswahl.slice(i, i + blatt.proSeite));
    return seiten.map((seite, i) => {
      const blaetter = seite.map(x => <Skaliert key={x.id} k={k} hoehe={ENTWURF.startnummer}><StartnummerBlatt kopf={kopf} p={x} blattMm={blatt.breite} qrCm={qr} /></Skaliert>);
      return <div key={i} className="dr-bogen">{blatt.gedreht ? <div className="dr-gedreht">{blaetter}</div> : blaetter}</div>;
    });
  }

  return (
    <main className="dr">
      <section className="dr-links">
        <div className="dr-kopf"><span>{s.vorschau(s.formate[format].name)}</span></div>
        {p ? (
          <>
            <Vorschau hoehe={ENTWURF.startnummer} titel={s.titel}><StartnummerBlatt kopf={kopf} p={p} blattMm={blatt.breite} qrCm={qr} /></Vorschau>
            <Blaettern text={`${p.nummer.padStart(2, '0')} · ${p.name}`} neben={tx.vonAnzahl(Math.min(nr, liste.length - 1) + 1, liste.length)} nr={nr} anzahl={liste.length} setNr={setNr} />
          </>
        ) : <p className="dr-leer">{s.keine}</p>}
      </section>
      <aside className="dr-seite-rechts">
        <section className="dr-karte">
          <div className="dr-gruppe">
            <span className="dr-marke-titel">{s.format}</span>
            <div role="radiogroup" aria-label={s.format}>
              {(['a5', 'a4'] as const).map(f => <button key={f} type="button" role="radio" aria-checked={format === f} onClick={() => setFormat(f)}><b>{s.formate[f].name}</b><span>{s.formate[f].text}</span></button>)}
            </div>
          </div>
          <span className="dr-text">{s.qrText(qr)}</span>
        </section>
        <section className="dr-karte">
          <span className="dr-marke-titel">{s.papier}</span>
          <span className="dr-text">{s.papierText}</span>
        </section>
        <div className="dr-knoepfe">
          <button type="button" className="dr-haupt" disabled={!liste.length} onClick={() => drucke(boegen(liste))}>{s.alle(liste.length, blattAnzahl(liste.length, format))}</button>
          <div className="dr-zwei">
            <button type="button" className="rl-knopf" disabled={!p} onClick={() => p && drucke(boegen([p]))}>{s.nurDiese}</button>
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
  const melde = useMeldung();
  const [teilt, setTeilt] = useState(false);

  // Teilen: eine Urkunde als Bild, alle zusammen als eine PDF – auf dem Gerät erzeugt, über das Teilen-Menü hinaus
  async function teile(alle: boolean) {
    if (teilt || !p) return;
    setTeilt(true);
    try {
      const ton = formatFarbeJetzt(kopf.format);
      if (alle) await speichereBlob(dateiName(u.dateiAlle, daten.event.name, new Date(), 'pdf'), await urkundenPdf(kopf, liste, ton));
      else await speichereBlob(dateiName(u.dateiEine, `${p.name} ${daten.event.name}`, new Date(), 'png'), await urkundeBild(kopf, p, ton));
    } catch { melde(u.teilenFehler, true); }
    setTeilt(false);
  }

  const boegen = (auswahl: typeof liste) => {
    const k = mm(297) / ENTWURF.breite;
    return auswahl.map(x => <div key={x.id} className="dr-bogen"><div className="dr-gedreht"><Skaliert k={k} hoehe={ENTWURF.urkunde}><UrkundeBlatt kopf={kopf} u={x} /></Skaliert></div></div>);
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
          <button type="button" className="dr-haupt" disabled={!beendet || !liste.length} onClick={() => drucke(boegen(liste))}>{u.alle(liste.length)}</button>
          <div className="dr-zwei">
            <button type="button" className="rl-knopf" disabled={!beendet || !p} onClick={() => p && drucke(boegen([p]))}>{u.diese}</button>
            <button type="button" className="rl-knopf" disabled={!beendet || !p || teilt} onClick={() => void teile(false)}>{u.teilen}</button>
          </div>
          <button type="button" className="rl-knopf dr-breit" disabled={!beendet || !liste.length || teilt} onClick={() => void teile(true)}>{u.alleTeilen}</button>
          <span className="dr-hinweis">{u.teilenText}</span>
          <span className="dr-hinweis">{tx.hinweisDrucken}</span>
        </div>
      </aside>
      {bereich}
    </main>
  );
}
