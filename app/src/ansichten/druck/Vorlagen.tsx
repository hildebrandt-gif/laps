/*
  Vorlage „AnyRace“ für Startnummern und Urkunden (design/screens: DruckStartnummern, Druck; design/AENDERUNGEN.md Nr. 9, 14).
  Die Blätter sind in den Maßen des Entwurfs gesetzt (712 px breit) und werden als Ganzes skaliert: in der Vorschau
  auf die Breite des Bildschirms, im Druck auf die echte Papiergröße. So sieht der Ausdruck aus wie die Vorschau.
  In der Beta gibt es nur diese Vorlage; weitere lassen sich später daneben stellen.
*/
import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { urkundenName } from '../../app/druck';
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
export function Vorschau({ hoehe, titel, children }: { hoehe: number; titel: string; children: ReactNode }) {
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
  return <div className="dr-vorschau" ref={ref} role="img" aria-label={titel}><Skaliert k={k} hoehe={hoehe}>{children}</Skaliert></div>;
}

const farbe = (format: string): CSSProperties => ({ '--dr-farbe': `var(--format-${format})` } as CSSProperties);
/** Schriftgröße so, dass der Text in die Breite passt (Barlow Condensed, Großbuchstaben: etwa 0,5 em je Zeichen). */
const passend = (text: string, breite: number, hoechstens: number, mindestens: number, proZeichen = 0.5): number =>
  Math.max(mindestens, Math.min(hoechstens, Math.floor(breite / (Math.max(1, text.length) * proZeichen))));

/** Das Logo im Band: einfarbig und dunkel wie die Schrift auf dem Band, bei jeder Formatfarbe (design/AENDERUNGEN.md, „Logo auf Startnummern und Urkunden“). */
const BandMarke = ({ klein }: { klein?: boolean }) => <LogoBild einfarbig="dunkel" hoehe={klein ? 22 : 40} className="dr-marke" />;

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

/** Urkunde: Name sehr groß, Platz als große Ziffer (nur Plätze 1 bis 3), Runden als Balken, drei Kennzahlen, Fußzeile. */
export function UrkundeBlatt({ kopf, u }: { kopf: UrkundenKopf; u: UrkundeDaten }) {
  const tx = t.druck.urkunden;
  // Lange Namen werden kleiner gesetzt und auf zwei Zeilen verteilt, nie abgeschnitten.
  const { zeilen, groesse: nameGroesse } = urkundenName(u.name);
  // Viele Runden rücken zusammen, damit alle auf die Urkunde passen.
  const n = u.runden.length;
  const abstand = Math.min(25, 250 / Math.max(1, n));
  return (
    <div className="dr-ur" style={farbe(kopf.format)}>
      <div className="dr-ur-band">
        <span className="dr-ur-event"><b style={{ fontSize: passend(kopf.event, 430, 22, 12, 0.48) }}>{kopf.event}</b><span>{tx.urkunde}</span></span>
        <BandMarke klein />
      </div>
      <div className="dr-ur-links">
        <span className="dr-ur-fuer">{tx.fuer}</span>
        <span className="dr-ur-name" style={{ fontSize: nameGroesse }}>{zeilen.map(z => <span key={z}>{z}</span>)}</span>
        <span className="dr-ur-unter">{u.unter}</span>
        {u.zusatz.map(z => <span key={z} className="dr-ur-zusatz">{z}</span>)}
        {u.platz && (
          <div className="dr-ur-platz">
            <span><b>{u.platz.zahl}.</b><i /></span>
            <span><b>{tx.platz}</b><span>{u.platz.wertung}</span></span>
          </div>
        )}
      </div>
      <div className="dr-ur-rechts">
        {n > 0 && n <= 30 && (
          <>
            <div className="dr-ur-titel">{tx.deineRunden(n)}<i /></div>
            <div className="dr-ur-runden" style={{ gap: abstand * 0.28 }}>
              {u.runden.map(r => (
                <div key={r.nr} style={{ height: abstand * 0.72, fontSize: Math.min(11.5, abstand * 0.62) }}>
                  <b style={{ fontSize: Math.min(14, abstand * 0.72) }}>R{r.nr}</b>
                  <span style={{ height: Math.min(10, abstand * 0.4) }}><i className={r.schnellste ? 'schnellste' : ''} style={{ width: Math.max(4, Math.round(r.anteil * 100)) + '%' }} /></span>
                  <span>{r.zeit}</span>
                </div>
              ))}
            </div>
            {u.runden.some(r => r.schnellste) && <span className="dr-ur-legende"><i /> {tx.schnellste}</span>}
          </>
        )}
        <div className="dr-ur-werte">
          {u.werte.map(w => <div key={w.titel}><span>{w.titel}</span><b>{w.wert}</b><span>{w.unter}&nbsp;</span></div>)}
        </div>
      </div>
      <div className="dr-ur-fuss"><span>{kopf.fuss}</span></div>
    </div>
  );
}
