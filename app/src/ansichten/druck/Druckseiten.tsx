/*
  Startnummern und Urkunden drucken (design/screens: DruckStartnummern, Druck; design/AENDERUNGEN.md Nr. 9, 14).
  Links die Vorschau zum Durchblättern, rechts die Auswahl und die Druck-Knöpfe. Gedruckt wird über das Druckfenster
  des Geräts (dort auch „Als PDF sichern“): Aufs Papier kommen nur die Blätter, in echter Größe. Jede Seite ist
  A4 hoch – was quer steht, dreht die App selbst, damit am Drucker nichts umgestellt werden muss.
  Kann ein Browser nicht drucken, erzeugen dieselben Knöpfe eine PDF fürs Teilen-Menü (drucker.tsx).
  In der Beta gibt es nur die Vorlage „AnyRace“; „Nur neue drucken“, QR-Karten und Etiketten kommen später.
*/
import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { dateiName, speichereBlob } from '../../app/datei';
import { BLATT, blattAnzahl, startnummern, urkunden } from '../../app/druck';
import type { BlattFormat } from '../../app/druck';
import { startnummernPdf } from '../../app/startnummerBild';
import { formatFarbeJetzt, urkundeBild, urkundenPdf } from '../../app/urkundeBild';
import { useApp } from '../../app/kontext';
import { useEvent } from '../../app/useEvent';
import { useRennenSicht } from '../../app/useRennen';
import { leseWeg, wegZu, woher } from '../../app/weg';
import { mitUrkundenPlaetzen, optionenVon, urkundenPlaetze } from '../../daten';
import type { EventDaten, Optionen } from '../../daten';
import { KnopfLink, useMeldung, ZurueckOben } from '../../design/bausteine';
import { t } from '../../texte/de';
import { ProbeLeiste } from '../rennen/EventRahmen';
import { wertungMit } from '../../app/ergebnis';
import { aufloesung, istSchaetzlauf } from '../../app/schaetzlauf';
import { startnummernBoegen, useDruck } from './drucker';
import { ENTWURF, mm, Skaliert, StartnummerBlatt, UrkundeBlatt, Vorschau } from './Vorlagen';
import '../assistent/strecke.css'; // Schalter
import './druck.css';

const tx = t.druck;

/** Lädt das Event. Die Druckseiten haben einen Weg zurück und zeigen deshalb kein Logo und keine Reiter (design/AENDERUNGEN.md, „Logo nur auf Hauptansichten“). */
export function MitEvent({ id, children }: { id: string; children: (daten: EventDaten, neuLaden: () => Promise<void>) => ReactNode }) {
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
  return <>{children(stand.daten, neuLaden)}</>;
}

/** Rahmen einer Druckseite: oben links bündig „‹ Ziel“, rechts, was die Vorschau zeigt; bei einem Proberennen darunter dessen Leiste. */
export function Druckrahmen({ daten, neuLaden, was, children }: { daten: EventDaten; neuLaden: () => Promise<void>; was: string; children: ReactNode }) {
  return (
    <div className="el">
      <header className="dr-kopf"><Zurueck id={daten.event.id} /><span>{was}</span></header>
      {daten.event.probe && <ProbeLeiste id={daten.event.id} format={daten.lauf.regeln.format} nachNeustart={neuLaden} />}
      {children}
    </div>
  );
}

/**
 * Oben links ein Weg eine Ebene zurück (design/AENDERUNGEN.md, „Zurück-Wege“): dorthin, woher man kam – Race Control,
 * Leaderboard, „Event fertig“ oder „Meine Events“ –, sonst zu den Einstellungen des Events, zu denen die Druckseiten gehören.
 */
function Zurueck({ id }: { id: string }) {
  const [ziel] = useState(() => {
    const von = woher();
    const w = von ? leseWeg(von) : null;
    const l = t.rennen.leiste;
    if (von && w?.seite === 'events') return { href: wegZu.events, name: t.appEinstellungen.zurueck };
    if (von && w && 'id' in w && w.id === id) {
      if (w.seite === 'event') return { href: von, name: l.raceControl };
      if (w.seite === 'event-stand') return { href: von, name: l.leaderboard };
      if (w.seite === 'fertig') return { href: von, name: tx.zurueckAllgemein };
    }
    return { href: wegZu.eventEinstellungen(id), name: l.einstellungen };
  });
  return <ZurueckOben href={ziel.href}>{tx.zurueck(ziel.name)}</ZurueckOben>;
}

/** Vor und zurück durch die Liste. */
export function Blaettern({ text, neben, nr, anzahl, setNr }: { text: string; neben: string; nr: number; anzahl: number; setNr: (n: number) => void }) {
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
  return <MitEvent id={id}>{(daten, neuLaden) => <Startnummern daten={daten} neuLaden={neuLaden} />}</MitEvent>;
}

function Startnummern({ daten, neuLaden }: { daten: EventDaten; neuLaden: () => Promise<void> }) {
  const s = tx.startnummern;
  const { kopf, liste } = startnummern(daten);
  const [format, setFormat] = useState<BlattFormat>('a5');
  const [nr, setNr] = useState(0);
  const { drucke: druckeBoegen, bereich, direkt, beschaeftigt } = useDruck();
  const { speicher } = useApp();
  // Ab dem ersten Drucken oder Teilen warnt die Teilnehmerliste, bevor sich Startnummern durch Verschieben ändern.
  const drucke: typeof druckeBoegen = (...angaben) => {
    if (!daten.event.startnummernGedruckt) void speicher.eventAendern(daten.event.id, { startnummernGedruckt: true }).then(neuLaden).catch(() => undefined);
    druckeBoegen(...angaben);
  };
  const blatt = BLATT[format];
  const qr = blatt.qrCm; // fest je Format: A5 5 × 5 cm, A4 6 × 6 cm
  const p = liste[Math.min(nr, liste.length - 1)];

  const boegen = (auswahl: typeof liste) => startnummernBoegen(kopf, auswahl, format);
  // dasselbe als PDF, wenn der Browser nicht drucken kann
  const alsPdf = (auswahl: typeof liste, eine: boolean) => ({
    name: dateiName(eine ? s.dateiEine : s.dateiAlle, eine ? `${auswahl[0]?.nummer ?? ''} ${daten.event.name}` : daten.event.name, new Date(), 'pdf'),
    stand: format,
    pdf: () => startnummernPdf(kopf, auswahl, format, formatFarbeJetzt(kopf.format))
  });

  return (
    <Druckrahmen daten={daten} neuLaden={neuLaden} was={s.vorschau(s.formate[format].name)}>
    <main className="dr">
      <section className="dr-links">
        {p ? (
          <>
            <Vorschau hoehe={ENTWURF.startnummer} titel={s.titel}><StartnummerBlatt kopf={kopf} p={p} blattMm={blatt.breite} qrCm={qr} /></Vorschau>
            <Blaettern text={[p.nummer.padStart(2, '0'), p.name].filter(Boolean).join(' · ')} neben={tx.vonAnzahl(Math.min(nr, liste.length - 1) + 1, liste.length)} nr={nr} anzahl={liste.length} setNr={setNr} />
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
          <button type="button" className="dr-haupt" disabled={!liste.length || beschaeftigt} onClick={() => drucke(boegen(liste), alsPdf(liste, false))}>{s.alle(liste.length, blattAnzahl(liste.length, format))}</button>
          <div className="dr-zwei">
            <button type="button" className="rl-knopf" disabled={!p || beschaeftigt} onClick={() => p && drucke(boegen([p]), alsPdf([p], true))}>{s.nurDiese}</button>
          </div>
          <span className="dr-hinweis">{direkt ? tx.hinweisDrucken : tx.hinweisOhneDruck}</span>
        </div>
      </aside>
      {bereich}
    </main>
    </Druckrahmen>
  );
}

/* ---------- Urkunden ---------- */

function Schalter({ text, an, onSchalte }: { text: { name: string; text: string }; an: boolean; onSchalte: () => void }) {
  return (
    <div className="dr-option">
      <span><span>{text.name}</span><span>{text.text}</span></span>
      <button type="button" className="sr-schalter" role="switch" aria-checked={an} aria-label={text.name} onClick={onSchalte}><span /></button>
    </div>
  );
}

export function UrkundenDrucken({ id, wer, wertung }: { id: string; wer?: string; wertung?: string }) {
  return <MitEvent id={id}>{(daten, neuLaden) => <Urkunden daten={daten} neuLaden={neuLaden} wer={wer} wertung={wertung} />}</MitEvent>;
}

function Urkunden({ daten, neuLaden, wer, wertung }: { daten: EventDaten; neuLaden: () => Promise<void>; wer?: string; /** aus Leaderboard oder Siegerehrung: nur die Urkunden der dort gewählten Wertung */ wertung?: string }) {
  const u = tx.urkunden;
  const sicht = useRennenSicht(daten, neuLaden);
  // Schätzlauf: Urkunden erst nach der Auflösung – vorher würden sie Zeiten und Plätze verraten (design/AENDERUNGEN.md, Schätzlauf)
  const verdeckt = istSchaetzlauf(sicht) && sicht.st.phase === 'beendet' && aufloesung(sicht).stand !== 'fertig';
  const beendet = sicht.st.phase === 'beendet' && !verdeckt;
  // Druckoptionen, je Event gemerkt: Platzierung und (Classic Race über eine feste Strecke) der Zieleinlauf
  const { speicher } = useApp();
  const optionen = optionenVon(daten.lauf);
  const plaetze = urkundenPlaetze(optionen);
  const { kopf, liste: alle, kinder, art } = urkunden(sicht, !!daten.event.wertungsgruppen, { plaetze, zieleinlauf: optionen.urkundeZieleinlauf });
  // Die Urkunden selbst bleiben, wie sie sind (Kids-Urkunden wie bisher) – die Wertung wählt nur aus, wessen Urkunden hier stehen.
  const gewaehlt = wertungMit(sicht, wertung);
  const inWertung = new Set(sicht.rennen.teilnehmer.filter(x => !gewaehlt.auswahl || gewaehlt.auswahl(x)).map(x => x.id));
  const liste = alle.filter(x => inWertung.has(x.id));
  const schalte = (aenderung: Partial<Optionen>) => void speicher.optionenAendern(daten.event.id, aenderung).then(neuLaden);
  const [nr, setNr] = useState(() => Math.max(0, liste.findIndex(x => x.id === wer)));
  const { drucke, bereich, direkt, beschaeftigt } = useDruck();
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

  // dasselbe als PDF, wenn der Browser nicht drucken kann
  const alsPdf = (auswahl: typeof liste, eine: boolean) => ({
    name: dateiName(eine ? u.dateiEine : u.dateiAlle, eine ? `${auswahl[0]?.name ?? ''} ${daten.event.name}` : daten.event.name, new Date(), 'pdf'),
    stand: `${plaetze}-${optionen.urkundeZieleinlauf}`,
    pdf: () => urkundenPdf(kopf, auswahl, formatFarbeJetzt(kopf.format))
  });

  return (
    <Druckrahmen daten={daten} neuLaden={neuLaden} was={art === 'spendenlauf' ? t.spendenlauf.urkunde.vorschau : u.vorschau}>
    <main className="dr">
      <section className="dr-links">
        {verdeckt ? (
          <div className="dr-leer dr-verdeckt">
            <b>{t.schaetzlauf.aufloesung.erstNachAufloesung.titel}</b>
            <span>{t.schaetzlauf.aufloesung.erstNachAufloesung.text}</span>
            <KnopfLink href={wegZu.eventStand(daten.event.id)}>{t.schaetzlauf.aufloesung.erstNachAufloesung.knopf}</KnopfLink>
          </div>
        ) : !beendet ? <p className="dr-leer">{u.nochNicht}</p> : !p ? <p className="dr-leer">{u.keine}</p> : (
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
          {gewaehlt.auswahl
            ? <div className="dr-hinweis"><b>{u.nurWertung(gewaehlt.name)}</b></div>
            : kinder > 0 && plaetze !== 'keine' && <div className="dr-hinweis"><b>{u.kinder(kinder)}</b></div>}
        </section>
        {/* Spendenlauf: Dankes-Urkunden ohne Plätze – es gibt nichts auszuwählen */}
        {art === 'spendenlauf' ? (
          <section className="dr-karte">
            <h2 className="dr-marke-titel">{t.spendenlauf.urkunde.titel}</h2>
            <span className="dr-text">{t.spendenlauf.urkunde.hinweis}</span>
          </section>
        ) : (
        <section className="dr-karte">
          <h2 className="dr-marke-titel">{u.optionen}</h2>
          <div className="dr-gruppe dr-drei">
            <span className="dr-option-name">{u.platzierung.name}</span>
            <div role="radiogroup" aria-label={u.platzierung.name}>
              {(['alle', 'podest', 'keine'] as const).map(w => <button key={w} type="button" role="radio" aria-checked={plaetze === w} onClick={() => plaetze !== w && schalte(mitUrkundenPlaetzen(w))}><b>{u.platzierung.wahl[w]}</b></button>)}
            </div>
            <span className="dr-text">{(art === 'ausscheiden' ? u.platzierung.textRunden : u.platzierung.text)[plaetze]}</span>
          </div>
          {art === 'strecke' && <Schalter text={u.zieleinlaufZeigen} an={optionen.urkundeZieleinlauf} onSchalte={() => schalte({ urkundeZieleinlauf: !optionen.urkundeZieleinlauf })} />}
        </section>
        )}
        <div className="dr-knoepfe">
          <button type="button" className="dr-haupt" disabled={!beendet || !liste.length || beschaeftigt} onClick={() => drucke(boegen(liste), alsPdf(liste, false))}>{art === 'spendenlauf' ? t.spendenlauf.urkunde.alle(liste.length) : u.alle(liste.length)}</button>
          <div className="dr-zwei">
            <button type="button" className="rl-knopf" disabled={!beendet || !p || beschaeftigt} onClick={() => p && drucke(boegen([p]), alsPdf([p], true))}>{u.diese}</button>
            <button type="button" className="rl-knopf" disabled={!beendet || !p || teilt} onClick={() => void teile(false)}>{u.teilen}</button>
          </div>
          <button type="button" className="rl-knopf dr-breit" disabled={!beendet || !liste.length || teilt} onClick={() => void teile(true)}>{u.alleTeilen}</button>
          <span className="dr-hinweis">{u.teilenText}</span>
          <span className="dr-hinweis">{direkt ? tx.hinweisDrucken : tx.hinweisOhneDruck}</span>
        </div>
      </aside>
      {bereich}
    </main>
    </Druckrahmen>
  );
}
