/*
  Vorlage „AnyRace“ für Startnummern und Urkunden (design/screens: DruckStartnummern, Druck; design/AENDERUNGEN.md Nr. 9, 14).
  Die Blätter sind in den Maßen des Entwurfs gesetzt (712 px breit) und werden als Ganzes skaliert: in der Vorschau
  auf die Breite des Bildschirms, im Druck auf die echte Papiergröße. So sieht der Ausdruck aus wie die Vorschau.
  In der Beta gibt es nur diese Vorlage; weitere lassen sich später daneben stellen.
*/
import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { LEISTE, leisteTexte, URKUNDE, urkundenName, urkundeRaster, werteMass } from '../../app/druck';
import type { StartnummerDaten, StartnummernKopf, UrkundeDaten, UrkundenKopf } from '../../app/druck';
import { QrCode, qrMatrix } from '../../design/QrCode';
import { t } from '../../texte/de';
import { LogoBild } from '../../design/LogoBild';

/** Höhen exakt im Seitenverhältnis des Papiers (A5 quer 210 × 148,5 mm, A4 quer 297 × 210 mm), damit die Maße auf den Millimeter stimmen. */
export const ENTWURF = { breite: 712, startnummer: (712 * 148.5) / 210, urkunde: (712 * 210) / 297 };
/** Millimeter → CSS-Pixel (96 pro Zoll) */
export const mm = (wert: number): number => (wert / 25.4) * 96;

/** Ein Blatt in Entwurfsmaßen, als Ganzes auf den Faktor k skaliert. */
export function Skaliert({ k, hoehe, children }: { k: number; hoehe: number; children: ReactNode }) {
  return (
    <div className="dr-skaliert" style={{ width: ENTWURF.breite * k, height: hoehe * k }}>
      <div style={{ width: ENTWURF.breite, height: hoehe, transform: `scale(${k})`, transformOrigin: '0 0' }}>{children}</div>
    </div>
  );
}

/** Vorschau: so breit wie der Platz auf dem Bildschirm. */
export function Vorschau({ hoehe, titel, children }: { hoehe: number; titel?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(1);
  // vor dem ersten Zeichnen messen, sonst steht das Blatt einen Moment lang in voller Breite da
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const messe = () => setK(Math.min(1.4, el.clientWidth / ENTWURF.breite));
    messe();
    const beobachter = new ResizeObserver(messe);
    beobachter.observe(el);
    return () => beobachter.disconnect();
  }, []);
  return <div className="dr-vorschau" ref={ref} {...(titel ? { role: 'img', 'aria-label': titel } : {})}><Skaliert k={k} hoehe={hoehe}>{children}</Skaliert></div>;
}

const farbe = (format: string): CSSProperties => ({ '--dr-farbe': `var(--format-${format})` } as CSSProperties);
/** Schriftgröße so, dass der Text in die Breite passt (Barlow Condensed, Großbuchstaben: etwa 0,5 em je Zeichen). */
const passend = (text: string, breite: number, hoechstens: number, mindestens: number, proZeichen = 0.5): number =>
  Math.max(mindestens, Math.min(hoechstens, Math.floor(breite / (Math.max(1, text.length) * proZeichen))));

/** Das Logo im Band: einfarbig und dunkel wie die Schrift auf dem Band, bei jeder Formatfarbe (design/AENDERUNGEN.md, „Logo auf Startnummern und Urkunden“). */
const BandMarke = ({ hoehe = 40 }: { hoehe?: number }) => <LogoBild einfarbig="dunkel" hoehe={hoehe} className="dr-marke" />;

/**
 * Weißer Rand um den QR-Code in Modulen. Drumherum bleibt das helle Papier frei, zusammen mindestens vier Module
 * Ruhezone (im Browser-Test „Startnummern drucken“ für beide Formate nachgemessen).
 */
const QR_RAND = 2;
/** Mitte des QR-Codes in der Höhe: senkrecht mittig zur großen Nummer (Entwurf: 145 px + halbe Höhe). */
const QR_MITTE = 242;

/**
 * Startnummer: Band in der Kennfarbe, Nummer sehr groß, Name darunter, QR-Code rechts (ohne Text darunter), dunkle Fußzeile
 * mit dem Format links und dem Datum rechts (design/AENDERUNGEN.md, „Startnummer: Datum in die Fußzeile“).
 * @param blattMm Breite der Startnummer auf dem Papier
 * @param qrCm Kantenlänge des QR-Codes auf dem Papier – des Codes selbst, der weiße Rand kommt dazu
 */
export function StartnummerBlatt({ kopf, p, blattMm, qrCm }: { kopf: StartnummernKopf; p: StartnummerDaten; blattMm: number; qrCm: number }) {
  const tx = t.druck.startnummern;
  const module = p.code ? qrMatrix(p.code).length : 21;
  const qrPx = (qrCm * 10 * (ENTWURF.breite / blattMm) * (module + 2 * QR_RAND)) / module;
  const zahl = /^\d+$/.test(p.nummer) ? p.nummer.padStart(2, '0') : p.nummer;
  // Der Eventname hat den Platz bis zum Logo: Ein langer Name wird kleiner gesetzt, notfalls gekürzt.
  const nameBreite = 712 - 104 - 150 - 16;
  return (
    <div className="dr-sn" style={farbe(kopf.format)}>
      <div className="dr-sn-band">
        <span className="dr-sn-event"><b style={{ fontSize: passend(kopf.event, nameBreite, 40, 20, 0.48) }}>{kopf.event}</b></span>
        <BandMarke />
      </div>
      <span className="dr-loch ol" aria-hidden="true" /><span className="dr-loch or" aria-hidden="true" /><span className="dr-loch ul" aria-hidden="true" /><span className="dr-loch ur" aria-hidden="true" />
      <div className="dr-sn-links" style={{ right: 54 + qrPx + 32 }}>
        <span className="dr-sn-zahl" style={{ fontSize: zahl.length <= 2 ? 300 : passend(zahl, 712 - 54 - 54 - qrPx - 32, 300, 120, 0.47) }}>{zahl}</span>
        <span className="dr-sn-name" style={{ fontSize: passend(p.name, 712 - 54 - 54 - qrPx - 32, 54, 22, 0.47) }}>{p.name}</span>
      </div>
      {p.code && (
        <div className="dr-sn-qr" style={{ width: qrPx, top: QR_MITTE - qrPx / 2 }}>
          <span className="dr-sn-code"><QrCode inhalt={p.code} groesse={qrPx} ruhezone={QR_RAND} titel={tx.qrTitel(p.code, qrCm)} /></span>
        </div>
      )}
      <div className="dr-sn-fuss"><span>{kopf.fuss}</span>{kopf.datum && <span className="dr-sn-datum">{kopf.datum}</span>}</div>
    </div>
  );
}

/**
 * Urkunde (design/AENDERUNGEN.md, „Urkunden je Format“): links Name und Platz-Block („1. PLATZ“ oder „FINISHER“), rechts
 * der Teil des Formats – große Zeit, Zieleinlauf, Rundenbalken, Marken –, darunter die Werte, Fußzeile.
 */
export function UrkundeBlatt({ kopf, u }: { kopf: UrkundenKopf; u: UrkundeDaten }) {
  const tx = t.druck.urkunden;
  // Lange Namen werden kleiner gesetzt und auf zwei Zeilen verteilt, nie abgeschnitten.
  const { zeilen, groesse: nameGroesse } = urkundenName(u.name);
  const r = urkundeRaster(u);
  const ab = (y: number): CSSProperties => ({ top: y - URKUNDE.oben });
  const titel = (text: string, y: number) => <div className="dr-ur-titel" style={ab(y)}><span>{text}</span><i /></div>;
  const abstand = r.runden?.abstand ?? 0;
  const L = LEISTE, lage = (anteil: number) => L.links + anteil * L.lang;
  return (
    <div className="dr-ur" style={farbe(kopf.format)}>
      <div className="dr-ur-band">
        <b className="dr-ur-event" style={{ fontSize: passend(kopf.event, 540, 22, 12, 0.48) }}>{kopf.event}</b>
        <BandMarke hoehe={17} />
      </div>
      <div className="dr-ur-links">
        <div className="dr-ur-titel"><span>{tx.fuer}</span></div>
        <span className="dr-ur-name" style={{ fontSize: nameGroesse }}>{zeilen.map(z => <span key={z}>{z}</span>)}</span>
        <span className="dr-ur-unter">{u.unter}</span>
        {u.zusatz.map(z => <span key={z} className="dr-ur-zusatz">{z}</span>)}
        <div className="dr-ur-block">
          {u.block.art === 'platz'
            ? <div className="dr-ur-platz"><b>{u.block.zahl}.</b><span><b>{tx.platz}</b><i>{u.block.wertung}</i></span></div>
            : <div className="dr-ur-wort"><b>{u.block.wort}</b>{u.block.zeile && <i>{u.block.zeile}</i>}</div>}
          <i className="dr-ur-strich" />
        </div>
      </div>
      <div className="dr-ur-rechts">
        {u.held && r.held && (
          <>
            {titel(u.held.titel, r.held.y)}
            <div className={'dr-ur-held ' + u.held.art} style={{ ...ab(r.held.y + URKUNDE.titel + (u.held.art === 'gross' ? 14 : 10)), fontSize: r.held.groesse, lineHeight: r.held.hoehe + 'px', height: r.held.hoehe }}>
              {u.held.art === 'zahlwort' ? <><b>{u.held.wert}</b><span>{u.held.wort}{u.held.unter && <i>{u.held.unter}</i>}</span></> : u.held.wert}
            </div>
          </>
        )}
        {u.leiste && r.leiste && (
          <>
            {titel(u.leiste.titel, r.leiste.y)}
            <svg className="dr-ur-leiste" viewBox={`0 0 ${L.breite} 54`} style={{ ...ab(r.leiste.y + URKUNDE.titel + 10), width: L.breite }} aria-hidden="true">
              <line x1={L.links} y1="18" x2={L.links + L.lang} y2="18" stroke="#D9D4C8" strokeWidth="2" />
              {u.leiste.striche.map((s, i) => i !== u.leiste!.eigen && <line key={i} x1={lage(s)} y1="10" x2={lage(s)} y2="26" stroke="#141012" strokeWidth="2" strokeLinecap="round" />)}
              <line x1={lage(u.leiste.striche[u.leiste.eigen]!)} y1="4" x2={lage(u.leiste.striche[u.leiste.eigen]!)} y2="32" stroke="var(--dr-farbe, #F1C54E)" strokeWidth="5" strokeLinecap="round" />
              {leisteTexte(u.leiste).map(x => <text key={x.art} x={x.x} y="50" textAnchor={x.anker} className={x.art === 'du' ? 'du' : undefined}>{x.text}</text>)}
            </svg>
          </>
        )}
        {u.runden && r.runden && (
          <>
            {titel(u.runden.titel, r.runden.y)}
            {u.runden.zeilen.map((z, i) => (
              <div key={z.nr} className={'dr-ur-runde ' + u.runden!.extra} style={{ ...ab(r.runden!.y + URKUNDE.titel + 4 + i * abstand), height: abstand }}>
                <b style={{ fontSize: Math.min(15, abstand * 0.72) }}>R{z.nr}</b>
                <span style={{ height: Math.min(9, abstand * 0.4), width: Math.max(4, z.bahn * 100) + '%' }}><span><i className={z.schnellste ? 'schnellste' : ''} style={{ width: Math.max(4, Math.round(z.anteil * 100)) + '%' }} /></span></span>
                <em style={{ fontSize: Math.min(12, abstand * 0.62) }}>{z.zeit}</em>
                {z.extra && <u className={z.extra.farbig ? 'farbig' : ''} style={{ fontSize: Math.min(10.5, abstand * 0.56) }}>{z.extra.text}</u>}
              </div>
            ))}
          </>
        )}
        {u.marken.map((m, i) => <div key={m.text} className="dr-ur-marke" style={ab(r.marken[i]!)}><b>{m.text}</b>{m.neben && <i>{m.neben}</i>}</div>)}
        <div className="dr-ur-werte" style={{ ...ab(r.werte), '--k': werteMass(u.werte) } as CSSProperties}>
          {u.werte.map(w => <div key={w.titel}><small>{w.titel}</small><b>{w.wert}</b><i>{w.unter}</i></div>)}
        </div>
      </div>
      <div className="dr-ur-fuss"><span>{kopf.fuss}</span></div>
    </div>
  );
}
