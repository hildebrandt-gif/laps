/*
  „Urkunde teilen“: Die Urkunde als Bild, auf dem Gerät gezeichnet (ohne Internet). Der Inhalt kommt aus
  urkunden() (druck.ts), Aufbau und Maße folgen der Druckvorlage „LAPS“ (ansichten/druck/Vorlagen.tsx, druck.css) –
  gezeichnet in den Maßen des Entwurfs (712 px breit) und dreifach vergrößert. „Alle teilen“ legt die Bilder als
  Seiten in eine PDF (A4 quer, zum Ansehen und Weiterschicken).
*/
import type { UrkundeDaten, UrkundenKopf } from './druck';
import { bilderPdf } from './pdf';
import type { PdfBild } from './pdf';
import { t } from '../texte/de';

const B = 712, H = (712 * 210) / 297, MASS = 3;
const PAPIER = '#FAF8F3', TINTE = '#141012', GRAU = '#6B645C', BALKEN = '#E9E5DB', LINIE = '#D9D4C8';
const TITEL = '"Barlow Condensed", Inter, sans-serif', TEXT = 'Inter, system-ui, sans-serif';
type Stift = CanvasRenderingContext2D;

/** Schriftgröße so, dass der Text in die Breite passt – wie in der Druckvorlage. */
const passend = (text: string, breite: number, hoechstens: number, mindestens: number, proZeichen = 0.5): number =>
  Math.max(mindestens, Math.min(hoechstens, Math.floor(breite / (Math.max(1, text.length) * proZeichen))));

/** Text mit Buchstabenabstand (in em); gibt die Breite zurück. */
function sperre(ctx: Stift, text: string, x: number, y: number, em: number, groesse: number, rechts = false): number {
  const abstand = em * groesse;
  const breite = [...text].reduce((summe, z) => summe + ctx.measureText(z).width + abstand, 0) - abstand;
  let ort = rechts ? x - breite : x;
  for (const z of text) { ctx.fillText(z, ort, y); ort += ctx.measureText(z).width + abstand; }
  return breite;
}
function gekuerzt(ctx: Stift, text: string, breite: number): string {
  if (ctx.measureText(text).width <= breite) return text;
  let kurz = text;
  while (kurz.length > 1 && ctx.measureText(kurz + '…').width > breite) kurz = kurz.slice(0, -1);
  return kurz.trimEnd() + '…';
}
function rund(ctx: Stift, x: number, y: number, b: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, b), h, Math.min(r, h / 2, Math.max(0, b) / 2));
  ctx.fill();
}

/** Die Farbe des Formats, wie sie die App gerade zeigt. */
export const formatFarbeJetzt = (format: string): string => getComputedStyle(document.documentElement).getPropertyValue(`--format-${format}`).trim() || '#F1C54E';

export async function zeichneUrkunde(kopf: UrkundenKopf, u: UrkundeDaten, farbe: string): Promise<HTMLCanvasElement> {
  // Die Schriften liegen in der App; hier wird nur gewartet, bis sie für das Bild bereitstehen.
  await Promise.all(['900 96px "Barlow Condensed"', '800 34px "Barlow Condensed"', 'italic 900 20px "Barlow Condensed"', '600 10px Inter', '700 10px Inter', '800 10px Inter'].map(f => document.fonts.load(f).catch(() => undefined)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(B * MASS);
  canvas.height = Math.round(H * MASS);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('kein Zeichenbereich');
  const tx = t.druck.urkunden;
  ctx.scale(MASS, MASS);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PAPIER;
  ctx.fillRect(0, 0, B, H);

  // Band in der Farbe des Formats: Eventname, „Urkunde“, LAPS
  ctx.fillStyle = farbe;
  ctx.fillRect(0, 0, B, 44);
  ctx.fillStyle = TINTE;
  const eventGroesse = passend(kopf.event, 430, 22, 12, 0.48);
  ctx.font = `800 ${eventGroesse}px ${TITEL}`;
  const event = gekuerzt(ctx, kopf.event.toUpperCase(), 470);
  const eventBreite = sperre(ctx, event, 27, 22 + eventGroesse * 0.34, 0.02, eventGroesse);
  ctx.font = `700 8px ${TEXT}`;
  sperre(ctx, tx.urkunde.toUpperCase(), 27 + eventBreite + 11, 22 + eventGroesse * 0.34, 0.14, 8);
  ctx.font = `italic 900 20px ${TITEL}`;
  const marke = sperre(ctx, t.app.name, B - 27, 29, 0.02, 20, true);
  [13, 9, 5].forEach((breite, i) => ctx.fillRect(B - 27 - marke - 6 - 13, 16 + i * 4, breite, 2));

  // links: Name, Unterzeile, Auszeichnungen, Platz
  const unten = H - 54;
  ctx.fillStyle = GRAU;
  ctx.font = `800 9px ${TEXT}`;
  sperre(ctx, tx.fuer.toUpperCase(), 40, 74 + 9, 0.3, 9);
  const worte = u.name.trim().split(/\s+/);
  const zeilen = worte.length > 1 && u.name.length > 9 ? [worte[0]!, worte.slice(1).join(' ')] : [u.name];
  const nameGroesse = passend(zeilen.reduce((a, b) => (b.length > a.length ? b : a)), 310, 112, 30, 0.5);
  ctx.fillStyle = TINTE;
  ctx.font = `900 ${nameGroesse}px ${TITEL}`;
  let y = 74 + 11 + 2;
  for (const zeile of zeilen) { ctx.fillText(gekuerzt(ctx, zeile.toUpperCase(), 330), 40, y + nameGroesse * 0.84); y += nameGroesse * 0.88; }
  y += 8;
  ctx.fillStyle = GRAU;
  ctx.font = `600 10px ${TEXT}`;
  ctx.fillText(u.unter, 40, y + 10);
  y += 12;
  for (const zusatz of u.zusatz) {
    y += 5;
    ctx.font = `800 8.5px ${TEXT}`;
    const text = zusatz.toUpperCase();
    const breite = [...text].reduce((summe, z) => summe + ctx.measureText(z).width + 0.14 * 8.5, 0) - 0.14 * 8.5;
    ctx.fillStyle = TINTE;
    rund(ctx, 40, y, breite + 14, 16.5, 4);
    ctx.fillStyle = PAPIER;
    sperre(ctx, text, 47, y + 11.5, 0.14, 8.5);
    y += 16.5;
  }
  if (u.platz) {
    ctx.fillStyle = TINTE;
    ctx.font = `900 136px ${TITEL}`;
    const zahl = `${u.platz.zahl}.`;
    const breite = ctx.measureText(zahl).width;
    ctx.fillText(zahl, 40, unten - 16);
    ctx.fillStyle = farbe;
    ctx.fillRect(40, unten - 8, breite, 8);
    ctx.fillStyle = TINTE;
    ctx.font = `800 34px ${TITEL}`;
    ctx.fillText(tx.platz.toUpperCase(), 40 + breite + 14, unten - 30);
    ctx.font = `800 9px ${TEXT}`;
    sperre(ctx, u.platz.wertung.toUpperCase(), 40 + breite + 14, unten - 16.5, 0.2, 9);
  }

  // rechts: Runden als Balken, darunter drei Kennzahlen
  const links = 380, rechts = B - 40;
  const n = u.runden.length;
  if (n > 0 && n <= 30) {
    const abstand = Math.min(25, 250 / n);
    ctx.fillStyle = TINTE;
    ctx.font = `800 8.5px ${TEXT}`;
    const titel = sperre(ctx, tx.deineRunden(n).toUpperCase(), links, 74 + 8.5, 0.2, 8.5);
    ctx.fillRect(links + titel + 8, 74 + 5, rechts - links - titel - 8, 1);
    let oben = 74 + 10.5 + 10;
    const zeile = abstand * 0.72, balken = Math.min(10, abstand * 0.4);
    for (const r of u.runden) {
      const mitte = oben + zeile / 2;
      ctx.fillStyle = TINTE;
      const rGroesse = Math.min(14, abstand * 0.72);
      ctx.font = `800 ${rGroesse}px ${TITEL}`;
      ctx.fillText(`R${r.nr}`, links, mitte + rGroesse * 0.35);
      const x0 = links + 26 + 8, breite = rechts - 44 - 8 - x0;
      ctx.fillStyle = BALKEN;
      rund(ctx, x0, mitte - balken / 2, breite, balken, 5);
      ctx.fillStyle = r.schnellste ? farbe : TINTE;
      rund(ctx, x0, mitte - balken / 2, breite * Math.max(0.04, r.anteil), balken, 5);
      ctx.fillStyle = TINTE;
      const zGroesse = Math.min(11.5, abstand * 0.62);
      ctx.font = `700 ${zGroesse}px ${TEXT}`;
      ctx.textAlign = 'right';
      ctx.fillText(r.zeit, rechts, mitte + zGroesse * 0.36);
      ctx.textAlign = 'left';
      oben += zeile + abstand * 0.28;
    }
    if (u.runden.some(r => r.schnellste)) {
      oben += 6 - abstand * 0.28;
      ctx.fillStyle = farbe;
      rund(ctx, links, oben + 0.5, 8, 8, 4);
      ctx.fillStyle = GRAU;
      ctx.font = `500 7.5px ${TEXT}`;
      ctx.fillText(tx.schnellste, links + 11, oben + 7.5);
    }
  }
  const werteOben = unten - 53.5;
  ctx.fillStyle = TINTE;
  ctx.fillRect(links, werteOben - 12, rechts - links, 1);
  const teile = [0.8, 1, 1.2], frei = rechts - links - 28;
  let x = links;
  u.werte.forEach((w, i) => {
    const breite = (frei * teile[i]!) / 3;
    ctx.fillStyle = GRAU;
    ctx.font = `800 7px ${TEXT}`;
    sperre(ctx, w.titel.toUpperCase(), x, werteOben + 7, 0.16, 7);
    ctx.fillStyle = TINTE;
    ctx.font = `900 34px ${TITEL}`;
    ctx.fillText(gekuerzt(ctx, w.wert, breite + 10), x, werteOben + 9.5 + 30.5);
    ctx.fillStyle = GRAU;
    ctx.font = `500 7.5px ${TEXT}`;
    ctx.fillText(gekuerzt(ctx, w.unter, breite + 10), x, werteOben + 9.5 + 35 + 8);
    x += breite + 14;
  });

  // Fußzeile
  ctx.fillStyle = LINIE;
  ctx.fillRect(40, H - 16 - 10 - 9, B - 80, 1);
  ctx.fillStyle = GRAU;
  ctx.font = `500 8px ${TEXT}`;
  const fuss = gekuerzt(ctx, kopf.fuss, (B - 80) / 1.04);
  sperre(ctx, fuss, 40, H - 16 - 2, 0.04, 8);
  return canvas;
}

const alsBlob = (canvas: HTMLCanvasElement, typ: string, guete?: number) => new Promise<Blob>((fertig, fehler) => canvas.toBlob(b => (b ? fertig(b) : fehler(new Error('kein Bild'))), typ, guete));

/** Eine Urkunde als Bild (PNG). */
export async function urkundeBild(kopf: UrkundenKopf, u: UrkundeDaten, farbe: string): Promise<Blob> {
  return alsBlob(await zeichneUrkunde(kopf, u, farbe), 'image/png');
}

/** Alle Urkunden als eine PDF, eine Seite je Person (A4 quer). */
export async function urkundenPdf(kopf: UrkundenKopf, liste: UrkundeDaten[], farbe: string): Promise<Blob> {
  const bilder: PdfBild[] = [];
  for (const u of liste) {
    const canvas = await zeichneUrkunde(kopf, u, farbe);
    const jpeg = new Uint8Array(await (await alsBlob(canvas, 'image/jpeg', 0.92)).arrayBuffer());
    bilder.push({ jpeg, breite: canvas.width, hoehe: canvas.height });
  }
  return new Blob([bilderPdf(bilder, { breite: 297, hoehe: 210 }) as BlobPart], { type: 'application/pdf' });
}
