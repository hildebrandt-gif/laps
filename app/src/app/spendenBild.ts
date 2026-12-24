/*
  Spendenlauf: das Ergebnisbild für „Ergebnis teilen“ (design/paket3/spendenlauf, „ergebnisbild“). Es zeigt die
  gemeinsame Summe, das Ziel, Runden, Distanz und die Zahl der Sponsoren – keine Namen und keine Beträge einzelner
  Personen. Mit Spendenlink steht unten rechts klein der QR-Code „Jetzt mitspenden“.
  Der Inhalt (`spendenBild`) ist ohne Zeichenbereich berechnet und mit Tests abgesichert.
*/
import { LOGO_FORM, ladeLogo } from '../design/LogoBild';
import { qrMatrix } from '../design/QrCode';
import { t } from '../texte/de';
import { laufMinuten, spendeSicht } from './spendenlauf';
import type { RennenSicht } from './useRennen';

export interface SpendenBildDaten {
  event: string;
  /** „15.12.2026 · Schulsportplatz“ */
  datumOrt: string;
  /** „Spendenlauf · 30 Minuten · 6 Teilnehmende“ */
  zeile: string;
  betrag: string;
  ziel: { anteil: number; links: string; erreicht: boolean; rechts: string } | null;
  kacheln: { wert: string; unter: string }[];
  /** Spendenlink für den QR-Code, leer ohne */
  link: string;
}

export function spendenBild(s: RennenSicht, datumOrt: string): SpendenBildDaten {
  const x = t.spendenlauf;
  const sicht = spendeSicht(s);
  const min = laufMinuten(s.rennen.regeln);
  return {
    event: s.daten.event.name,
    datumOrt,
    zeile: x.bild.zeile(min, sicht.amStart),
    betrag: sicht.betrag,
    ziel: sicht.ziel ? { anteil: sicht.ziel.anteil, erreicht: sicht.ziel.erreicht, links: sicht.ziel.erreicht ? x.abschluss.zielErreicht : x.abschluss.zielOffen(sicht.ziel.fehlt), rechts: x.abschluss.ziel(sicht.ziel.text) } : null,
    kacheln: [
      { wert: String(sicht.stand.runden), unter: x.bild.runden(sicht.stand.runden) },
      ...(sicht.distanz ? [{ wert: sicht.distanz, unter: x.abschluss.kacheln.distanzUnter }] : []),
      { wert: String(sicht.stand.sponsoren), unter: x.bild.sponsoren(sicht.stand.sponsoren) }
    ],
    link: s.daten.event.spendenlink?.trim() ?? ''
  };
}

const B = 1080, H = 1350, RAND = 72;
const FARBE = { grund: '#0B0B0C', flaeche: '#141416', text: '#F4F2ED', weich: '#C9C7CF', leise: '#8D8C93', akzent: '#FF5A2C', gruen: '#7ED3A2', bahn: '#1E1E22' };
const TITEL = '"Barlow Condensed", Inter, sans-serif', TEXT = 'Inter, system-ui, sans-serif';
const LOGO_HOEHE = 70;

function passend(ctx: CanvasRenderingContext2D, text: string, breite: number): string {
  if (ctx.measureText(text).width <= breite) return text;
  let kurz = text;
  while (kurz.length > 1 && ctx.measureText(kurz + '…').width > breite) kurz = kurz.slice(0, -1);
  return kurz.trimEnd() + '…';
}

export async function erzeugeSpendenBild(d: SpendenBildDaten): Promise<Blob> {
  await Promise.all(['900 96px "Barlow Condensed"', '700 38px Inter', '800 38px Inter', '500 32px Inter', '600 26px Inter'].map(f => document.fonts.load(f).catch(() => undefined)));
  const canvas = document.createElement('canvas');
  canvas.width = B;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('kein Zeichenbereich');
  const tx = t.ergebnis.bild;
  const breit = B - 2 * RAND;
  ctx.fillStyle = FARBE.grund;
  ctx.fillRect(0, 0, B, H);
  ctx.textBaseline = 'alphabetic';

  // Kopf: Logo und „Ergebnis“
  const logo = await ladeLogo('hell');
  ctx.drawImage(logo, RAND - 5, 62, LOGO_HOEHE * LOGO_FORM.logo, LOGO_HOEHE);
  ctx.textAlign = 'right';
  ctx.fillStyle = FARBE.akzent;
  ctx.font = `800 26px ${TEXT}`;
  ctx.fillText(tx.ergebnis.toUpperCase().split('').join('  '), B - RAND, 116);
  ctx.textAlign = 'left';

  // Eventname: so groß wie möglich, höchstens zwei Zeilen
  const name = d.event.toUpperCase();
  let groesse = 104;
  let zeilen: string[] = [name];
  for (; groesse >= 56; groesse -= 8) {
    ctx.font = `900 ${groesse}px ${TITEL}`;
    if (ctx.measureText(name).width <= breit) { zeilen = [name]; break; }
    const worte = name.split(' ');
    for (let i = worte.length - 1; i > 0; i--) {
      const a = worte.slice(0, i).join(' '), b = worte.slice(i).join(' ');
      if (ctx.measureText(a).width <= breit && ctx.measureText(b).width <= breit) { zeilen = [a, b]; break; }
    }
    if (zeilen.length === 2) break;
  }
  ctx.font = `900 ${groesse}px ${TITEL}`;
  ctx.fillStyle = FARBE.text;
  let y = 280;
  for (const z of zeilen) { ctx.fillText(passend(ctx, z, breit), RAND, y); y += groesse * 0.92; }
  y -= groesse * 0.92 - 58;
  ctx.font = `500 32px ${TEXT}`;
  if (d.datumOrt) { ctx.fillStyle = FARBE.leise; ctx.fillText(passend(ctx, d.datumOrt, breit), RAND, y); y += 46; }
  ctx.fillStyle = FARBE.weich;
  ctx.fillText(passend(ctx, d.zeile, breit), RAND, y);

  // die gemeinsame Summe, groß in Grün – so groß, wie sie in die Breite passt
  let summe = 250;
  ctx.font = `900 ${summe}px ${TITEL}`;
  const weite = ctx.measureText(d.betrag).width;
  if (weite > breit) summe = Math.floor((summe * breit) / weite);
  ctx.font = `900 ${summe}px ${TITEL}`;
  y = Math.max(y + 60 + summe * 0.76, 790);
  ctx.fillStyle = FARBE.gruen;
  ctx.fillText(d.betrag, RAND - 6, y);
  y += 46;
  if (d.ziel) {
    ctx.fillStyle = FARBE.bahn;
    ctx.beginPath(); ctx.roundRect(RAND, y, breit, 16, 8); ctx.fill();
    ctx.fillStyle = FARBE.gruen;
    ctx.beginPath(); ctx.roundRect(RAND, y, Math.max(16, breit * d.ziel.anteil), 16, 8); ctx.fill();
    y += 62;
    ctx.font = `700 30px ${TEXT}`;
    ctx.fillStyle = d.ziel.erreicht ? FARBE.gruen : FARBE.leise;
    ctx.fillText(d.ziel.links, RAND, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = FARBE.leise;
    ctx.fillText(d.ziel.rechts, B - RAND, y);
    ctx.textAlign = 'left';
    y += 68;
  } else y += 24;

  // Kacheln: Runden, Distanz, Sponsoren
  const luecke = 22, kachel = (breit - luecke * (d.kacheln.length - 1)) / d.kacheln.length;
  d.kacheln.forEach((k, i) => {
    const x = RAND + i * (kachel + luecke);
    ctx.fillStyle = FARBE.flaeche;
    ctx.beginPath(); ctx.roundRect(x, y, kachel, 162, 28); ctx.fill();
    ctx.fillStyle = FARBE.text;
    ctx.font = `900 68px ${TITEL}`;
    ctx.fillText(passend(ctx, k.wert, kachel - 56), x + 28, y + 92);
    ctx.fillStyle = FARBE.leise;
    ctx.font = `500 27px ${TEXT}`;
    ctx.fillText(passend(ctx, k.unter, kachel - 56), x + 28, y + 132);
  });

  // Fuß; mit Spendenlink rechts klein der QR-Code
  ctx.fillStyle = FARBE.akzent;
  ctx.fillRect(RAND, H - 106, 56, 6);
  ctx.fillStyle = FARBE.leise;
  ctx.font = `600 26px ${TEXT}`;
  ctx.fillText(tx.fuss, RAND, H - 54);
  if (d.link) {
    const seite = 150, links = B - RAND - seite, oben = H - 48 - seite;
    const m = qrMatrix(d.link, 'M');
    const rand = 2, modul = seite / (m.length + 2 * rand);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.roundRect(links, oben, seite, seite, 10); ctx.fill();
    ctx.fillStyle = '#000000';
    m.forEach((zeile, z) => zeile.forEach((dunkel, sp) => { if (dunkel) ctx.fillRect(links + (sp + rand) * modul, oben + (z + rand) * modul, modul + 0.05, modul + 0.05); }));
    ctx.textAlign = 'right';
    ctx.fillStyle = FARBE.text;
    ctx.font = `800 28px ${TEXT}`;
    ctx.fillText(t.spendenlauf.qr.titel, links - 22, oben + seite / 2 + 10);
    ctx.textAlign = 'left';
  }
  return new Promise((ok, fehler) => canvas.toBlob(b => (b ? ok(b) : fehler(new Error('kein Bild'))), 'image/png'));
}
