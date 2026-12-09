/*
  Startnummern als PDF, auf dem Gerät gezeichnet (ohne Internet): der Ersatzweg, wenn ein Browser nicht drucken kann
  (design/AENDERUNGEN.md, „Drucken auf dem iPhone“). Die PDF geht ins Teilen-Menü, von dort lässt sie sich drucken.
  Inhalt und Maße folgen der Druckvorlage „AnyRace“ (ansichten/druck/Vorlagen.tsx, druck.css): gezeichnet in den Maßen
  des Entwurfs (712 px breit) und vergrößert. Seiten wie im Druck: A5 quer zwei untereinander auf A4 hoch; A4 quer
  steht in der PDF als Querseite.
*/
import { BLATT, PAPIER as BOGEN, QR_MITTE, QR_RAND, SN_ZAHL_HOEHE, startnummerMass } from './druck';
import type { BlattFormat, StartnummerDaten, StartnummernKopf } from './druck';
import { bilderPdf } from './pdf';
import type { PdfBild } from './pdf';
import { alsBlob, grundText, grundTitel, MASS, PAPIER, sperre, TEXT, TINTE, TITEL } from './urkundeBild';
import type { Stift } from './urkundeBild';
import { LOGO_FORM, ladeLogo } from '../design/LogoBild';
import { qrMatrix } from '../design/QrCode';

const B = 712, LOCH = '#A8A195', LINIE = '#D9D4C8';
const LOGO_HOEHE = 40;
/**
 * Die große Nummer in den gleich breiten Ziffern der Druckvorlage: „Barlow Condensed Ziffern“ (design/ziffern.css) ist
 * dieselbe Schrift mit eingeschalteten Tabellenziffern. Ein Browser, der das nicht kennt, nimmt die gewohnten Ziffern;
 * Breite und Lage bleiben über die Felder in ziffern() dieselben.
 */
const NUMMER = `'Barlow Condensed Ziffern', ${TITEL}`;

/**
 * Ziffern in gleicher Breite wie in der Druckvorlage (dort „tabular-nums“): Jede Ziffer steht mittig in einem Feld,
 * das so breit ist wie die breiteste Ziffer. Gibt die Breite zurück.
 */
function ziffern(ctx: Stift, text: string, x: number, y: number, em: number, groesse: number, rechts = false): number {
  const feld = Math.max(...'0123456789'.split('').map(z => ctx.measureText(z).width));
  const breiten = [...text].map(z => (/\d/.test(z) ? feld : ctx.measureText(z).width) + em * groesse);
  const breite = breiten.reduce((summe, b) => summe + b, 0) - em * groesse;
  let ort = rechts ? x - breite : x;
  [...text].forEach((z, i) => {
    ctx.fillText(z, /\d/.test(z) ? ort + (feld - ctx.measureText(z).width) / 2 : ort, y);
    ort += breiten[i]!;
  });
  return breite;
}

/** Zeichnet eine Startnummer an die Stelle (0, 0) des Zeichenbereichs, in Entwurfsmaßen. */
function zeichne(ctx: Stift, kopf: StartnummernKopf, p: StartnummerDaten, blattMm: number, qrCm: number, farbe: string, logo: HTMLImageElement) {
  const H = (B * BLATT.a5.hoehe) / BLATT.a5.breite; // beide Formate haben dasselbe Seitenverhältnis
  const matrix = p.code ? qrMatrix(p.code) : null;
  const m = startnummerMass(kopf, p, blattMm, qrCm, matrix?.length ?? 21);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = PAPIER;
  ctx.fillRect(0, 0, B, H);

  // Band in der Farbe des Formats: Eventname und Logo (einfarbig dunkel wie die Schrift auf dem Band)
  ctx.fillStyle = farbe;
  ctx.fillRect(0, 0, B, 84);
  ctx.fillStyle = TINTE;
  const logoBreite = LOGO_HOEHE * LOGO_FORM.logo;
  ctx.font = `800 ${m.event}px ${TITEL}`;
  const eventPlatz = B - 2 * 52 - logoBreite - 16;
  let event = kopf.event.toUpperCase();
  const breiteMit = (text: string) => ctx.measureText(text).width + 0.02 * m.event * [...text].length;
  if (breiteMit(event) > eventPlatz) { while (event.length > 1 && breiteMit(event + '…') > eventPlatz) event = event.slice(0, -1); event = event.trimEnd() + '…'; }
  sperre(ctx, event, 52, 42 + 0.4 * m.event, 0.02, m.event);
  ctx.drawImage(logo, B - 52 - logoBreite, (84 - LOGO_HOEHE) / 2, logoBreite, LOGO_HOEHE);

  // Nummer sehr groß (eine kleiner gesetzte lange Nummer steht mittig im Feld der größten), Name darunter
  ctx.font = `900 ${m.zahlGroesse}px ${NUMMER}`;
  ziffern(ctx, m.zahl, 54, grundTitel(96, SN_ZAHL_HOEHE, m.zahlGroesse), -0.01, m.zahlGroesse);
  ctx.font = `800 ${m.name}px ${TITEL}`;
  sperre(ctx, p.name.toUpperCase(), 54, grundTitel(H - 54 - m.name, m.name, m.name), 0.02, m.name);

  // QR-Code rechts: weißes Feld mit zwei Modulen Rand, feine Linie darum
  if (matrix) {
    const x = B - 54 - m.qr, y = QR_MITTE - m.qr / 2, n = matrix.length + 2 * QR_RAND, modul = m.qr / n;
    ctx.fillStyle = LINIE;
    ctx.beginPath(); ctx.roundRect(x - 1, y - 1, m.qr + 2, m.qr + 2, 7); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.roundRect(x, y, m.qr, m.qr, 6); ctx.fill();
    ctx.fillStyle = '#000000';
    // Jedes Modul auf ganze Bildpunkte gesetzt: scharfe Kanten, keine hellen Fugen zwischen den Kästchen
    const punkt = (wert: number) => Math.round(wert * MASS) / MASS;
    matrix.forEach((zeile, z) => zeile.forEach((dunkel, s) => {
      if (!dunkel) return;
      const l = punkt(x + (s + QR_RAND) * modul), o = punkt(y + (z + QR_RAND) * modul);
      ctx.fillRect(l, o, punkt(x + (s + QR_RAND + 1) * modul) - l, punkt(y + (z + QR_RAND + 1) * modul) - o);
    }));
  }

  // dunkle Fußzeile: links Format, Strecke und Ort, rechts das Datum
  ctx.fillStyle = TINTE;
  ctx.fillRect(0, H - 42, B, 42);
  ctx.fillStyle = PAPIER;
  ctx.font = `600 10px ${TEXT}`;
  const fussY = grundText(H - 42, 42, 10);
  const datumBreite = kopf.datum ? ziffern(ctx, kopf.datum, B - 54, fussY, 0.06, 10, true) : 0;
  const fussPlatz = B - 2 * 54 - (kopf.datum ? datumBreite + 16 : 0);
  let fuss = kopf.fuss;
  const fussBreite = (text: string) => ctx.measureText(text).width + 0.06 * 10 * [...text].length;
  if (fussBreite(fuss) > fussPlatz) { while (fuss.length > 1 && fussBreite(fuss + '…') > fussPlatz) fuss = fuss.slice(0, -1); fuss = fuss.trimEnd() + '…'; }
  sperre(ctx, fuss, 54, fussY, 0.06, 10);

  // Lochmarken in den vier Ecken, zuletzt gezeichnet: die oberen auf dem Band, die unteren hell auf der Fußzeile
  for (const [lx, ly] of [[18, 36], [B - 18 - 12, 36], [18, H - 15 - 12], [B - 18 - 12, H - 15 - 12]] as const) {
    ctx.fillStyle = PAPIER;
    ctx.beginPath(); ctx.arc(lx + 6, ly + 6, 6, 0, 2 * Math.PI); ctx.fill();
    ctx.strokeStyle = LOCH;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 2.5]);
    ctx.beginPath(); ctx.arc(lx + 6, ly + 6, 5.25, 0, 2 * Math.PI); ctx.stroke();
    ctx.setLineDash([]);
  }
}

/** Die Schriften liegen in der App; hier wird nur gewartet, bis sie zum Zeichnen bereitstehen. */
const ladeSchriften = () => Promise.all(['900 300px "Barlow Condensed Ziffern"', '900 300px "Barlow Condensed"', '800 40px "Barlow Condensed"', '600 10px Inter']
  .map(f => document.fonts.load(f, '0Aa').catch(() => undefined)));

/** Eine Startnummer als Zeichnung (für Tests und zum Vergleich mit der Druckvorlage). */
export async function zeichneStartnummer(kopf: StartnummernKopf, p: StartnummerDaten, format: BlattFormat, farbe: string): Promise<HTMLCanvasElement> {
  await ladeSchriften();
  const blatt = BLATT[format];
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(B * MASS);
  canvas.height = Math.round(((B * blatt.hoehe) / blatt.breite) * MASS);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('kein Zeichenbereich');
  ctx.scale(MASS, MASS);
  zeichne(ctx, kopf, p, blatt.breite, blatt.qrCm, farbe, await ladeLogo('dunkel'));
  return canvas;
}

/** Startnummern als eine PDF: A5 quer zwei untereinander je Seite (A4 hoch), A4 quer eine je Seite (A4 quer). */
export async function startnummernPdf(kopf: StartnummernKopf, liste: StartnummerDaten[], format: BlattFormat, farbe: string): Promise<Blob> {
  await ladeSchriften();
  const blatt = BLATT[format], logo = await ladeLogo('dunkel');
  const hoehe = (B * blatt.hoehe) / blatt.breite;
  const bilder: PdfBild[] = [];
  // ein Zeichenbereich für alle Seiten: Smartphones geben den Speicher vieler großer Bilder nur zögernd frei
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(B * MASS);
  canvas.height = Math.round(hoehe * blatt.proSeite * MASS);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('kein Zeichenbereich');
  for (let i = 0; i < liste.length; i += blatt.proSeite) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    liste.slice(i, i + blatt.proSeite).forEach((p, nr) => {
      ctx.setTransform(MASS, 0, 0, MASS, 0, Math.round(nr * hoehe * MASS));
      zeichne(ctx, kopf, p, blatt.breite, blatt.qrCm, farbe, logo);
    });
    const jpeg = new Uint8Array(await (await alsBlob(canvas, 'image/jpeg', 0.92)).arrayBuffer());
    bilder.push({ jpeg, breite: canvas.width, hoehe: canvas.height });
  }
  const seite = blatt.gedreht ? { breite: BOGEN.hoehe, hoehe: BOGEN.breite } : { breite: BOGEN.breite, hoehe: BOGEN.hoehe };
  return new Blob([bilderPdf(bilder, seite) as BlobPart], { type: 'application/pdf' });
}
