/*
  Ein gesetztes Blatt (blatt.ts) als Bild: für die PDF der Abrechnung und für „Als Bild teilen“ beim Aushang.
  Auf dem Gerät gezeichnet, ohne Internet. Dieselbe Liste von Teilen zeichnet ansichten/druck/Blatt.tsx als Vektorbild.
*/
import { LOGO_FORM, ladeLogo } from '../design/LogoBild';
import { qrMatrix } from '../design/QrCode';
import type { Blatt } from './blatt';
import { bilderPdf } from './pdf';
import type { PdfBild } from './pdf';
import { alsBlob, sperre, TEXT, TITEL } from './urkundeBild';

/** Vergrößerung: 794 Bildpunkte Breite mal 2,5 sind gut 240 Punkte pro Zoll auf A4. */
const MASS = 2.5;

export async function zeichneBlatt(blatt: Blatt, mass = MASS): Promise<HTMLCanvasElement> {
  await Promise.all(['900 40px "Barlow Condensed"', '800 20px "Barlow Condensed"', '500 12px Inter', '700 12px Inter'].map(f => document.fonts.load(f).catch(() => undefined)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(blatt.breite * mass);
  canvas.height = Math.round(blatt.hoehe * mass);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('kein Zeichenbereich');
  ctx.scale(mass, mass);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, blatt.breite, blatt.hoehe);
  ctx.textBaseline = 'alphabetic';
  for (const teil of blatt.teile) {
    if (teil.art === 'flaeche') {
      ctx.fillStyle = teil.farbe;
      ctx.beginPath(); ctx.roundRect(teil.x, teil.y, teil.b, teil.h, teil.radius); ctx.fill();
    } else if (teil.art === 'linie') {
      ctx.strokeStyle = teil.farbe; ctx.lineWidth = teil.staerke; ctx.lineCap = 'butt';
      ctx.setLineDash(teil.gestrichelt ? [5, 4] : []);
      ctx.beginPath(); ctx.moveTo(teil.x1, teil.y1); ctx.lineTo(teil.x2, teil.y2); ctx.stroke();
      ctx.setLineDash([]);
    } else if (teil.art === 'text') {
      ctx.fillStyle = teil.farbe;
      ctx.font = `${teil.gewicht} ${teil.groesse}px ${teil.schrift === 'titel' ? TITEL : TEXT}`;
      ctx.textAlign = 'left';
      const breite = [...teil.text].reduce((summe, z) => summe + ctx.measureText(z).width + teil.sperrung * teil.groesse, 0) - teil.sperrung * teil.groesse;
      const x = teil.anker === 'end' ? teil.x - breite : teil.anker === 'middle' ? teil.x - breite / 2 : teil.x;
      if (teil.sperrung) sperre(ctx, teil.text, x, teil.y, teil.sperrung, teil.groesse);
      else ctx.fillText(teil.text, teil.anker === 'start' ? teil.x : teil.anker === 'end' ? teil.x - ctx.measureText(teil.text).width : teil.x - ctx.measureText(teil.text).width / 2, teil.y);
    } else if (teil.art === 'qr') {
      const m = qrMatrix(teil.inhalt, 'M');
      const rand = 2, modul = teil.groesse / (m.length + 2 * rand);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(teil.x, teil.y, teil.groesse, teil.groesse);
      ctx.fillStyle = '#000000';
      m.forEach((zeile, z) => zeile.forEach((dunkel, sp) => { if (dunkel) ctx.fillRect(teil.x + (sp + rand) * modul, teil.y + (z + rand) * modul, modul + 0.02, modul + 0.02); }));
    } else {
      const logo = await ladeLogo('dunkel');
      ctx.drawImage(logo, teil.x, teil.y, teil.hoehe * LOGO_FORM.logo, teil.hoehe);
    }
  }
  return canvas;
}

/** Ein Blatt als Bild (PNG), z. B. der Aushang fürs Teilen. */
export async function blattBild(blatt: Blatt): Promise<Blob> {
  return alsBlob(await zeichneBlatt(blatt, 2), 'image/png');
}

/** Mehrere Blätter als eine PDF, eine Seite je Blatt (A4 hoch). */
export async function blaetterPdf(blaetter: Blatt[]): Promise<Blob> {
  const bilder: PdfBild[] = [];
  for (const blatt of blaetter) {
    const canvas = await zeichneBlatt(blatt);
    const jpeg = new Uint8Array(await (await alsBlob(canvas, 'image/jpeg', 0.92)).arrayBuffer());
    bilder.push({ jpeg, breite: canvas.width, hoehe: canvas.height });
    canvas.width = canvas.height = 0; // gibt den Speicher des Bildes gleich frei
  }
  return new Blob([bilderPdf(bilder, { breite: 210, hoehe: 297 }) as BlobPart], { type: 'application/pdf' });
}
