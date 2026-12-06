/*
  „Ergebnis teilen“: Das Ergebnisbild entsteht auf dem Gerät (ohne Internet, kein Link) und geht über das
  Teilen-Menü des Geräts hinaus – oder wird als Bild gespeichert. Der Inhalt kommt aus bildDaten() (ergebnis.ts).
  Das Bild sieht in beiden Farbmodi gleich aus (dunkel, in den Farben der App).
*/
import type { BildDaten } from './ergebnis';
import { LOGO_FORM, ladeLogo } from '../design/LogoBild';
import { t } from '../texte/de';

const B = 1080, H = 1350, RAND = 72;
const FARBE = { grund: '#0B0B0C', flaeche: '#141416', text: '#F4F2ED', weich: '#C9C7CF', leise: '#8D8C93', akzent: '#FF5A2C', gold: '#F1C54E', goldFlaeche: 'rgba(241, 197, 78, 0.10)', linie: '#222226' };
const TITEL = '"Barlow Condensed", Inter, sans-serif', TEXT = 'Inter, system-ui, sans-serif';
const LOGO_HOEHE = 70;

/** Text, der in die Breite passt – sonst mit „…“ gekürzt. */
function passend(ctx: CanvasRenderingContext2D, text: string, breite: number): string {
  if (ctx.measureText(text).width <= breite) return text;
  let kurz = text;
  while (kurz.length > 1 && ctx.measureText(kurz + '…').width > breite) kurz = kurz.slice(0, -1);
  return kurz.trimEnd() + '…';
}

export async function erzeugeErgebnisBild(d: BildDaten): Promise<Blob> {
  // Die Schriften liegen in der App; hier wird nur gewartet, bis sie für das Bild bereitstehen.
  await Promise.all(['900 96px "Barlow Condensed"', 'italic 900 64px "Barlow Condensed"', '700 38px Inter', '800 38px Inter', '500 32px Inter'].map(f => document.fonts.load(f).catch(() => undefined)));
  const canvas = document.createElement('canvas');
  canvas.width = B;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('kein Zeichenbereich');
  const tx = t.ergebnis.bild;
  ctx.fillStyle = FARBE.grund;
  ctx.fillRect(0, 0, B, H);
  ctx.textBaseline = 'alphabetic';

  // Kopf: Logo (einfarbig hell wie die Schrift auf dem dunklen Grund) und „Ergebnis“
  const logo = await ladeLogo('hell');
  ctx.drawImage(logo, RAND - 5, 62, LOGO_HOEHE * LOGO_FORM.logo, LOGO_HOEHE);
  ctx.textAlign = 'right';
  ctx.fillStyle = FARBE.akzent;
  ctx.font = `800 26px ${TEXT}`;
  ctx.fillText(tx.ergebnis.toUpperCase().split('').join('  '), B - RAND, d.seiten > 1 ? 100 : 116);
  if (d.seiten > 1) { ctx.fillStyle = FARBE.leise; ctx.font = `600 24px ${TEXT}`; ctx.fillText(tx.seite(d.seite, d.seiten), B - RAND, 136); }
  ctx.textAlign = 'left';

  // Eventname: so groß wie möglich, höchstens zwei Zeilen
  // Folgeseiten: knapper Kopf, damit 15 Zeilen gut lesbar bleiben
  const erste = d.seite === 1;
  const name = d.event.toUpperCase();
  let groesse = erste ? 104 : 64;
  let zeilen: string[] = [name];
  for (; groesse >= 56; groesse -= 8) {
    ctx.font = `900 ${groesse}px ${TITEL}`;
    if (ctx.measureText(name).width <= B - 2 * RAND) { zeilen = [name]; break; }
    const worte = name.split(' ');
    for (let i = worte.length - 1; i > 0; i--) {
      const a = worte.slice(0, i).join(' '), b = worte.slice(i).join(' ');
      if (ctx.measureText(a).width <= B - 2 * RAND && ctx.measureText(b).width <= B - 2 * RAND) { zeilen = [a, b]; break; }
    }
    if (zeilen.length === 2) break;
  }
  ctx.font = `900 ${groesse}px ${TITEL}`;
  ctx.fillStyle = FARBE.text;
  let y = erste ? 250 : 220;
  for (const z of zeilen) { ctx.fillText(passend(ctx, z, B - 2 * RAND), RAND, y); y += groesse * 0.98; }

  y += 4;
  ctx.font = `500 32px ${TEXT}`;
  if (d.unter && erste) { ctx.fillStyle = FARBE.leise; ctx.fillText(passend(ctx, d.unter, B - 2 * RAND), RAND, y); y += 46; }
  ctx.fillStyle = FARBE.weich;
  ctx.fillText(passend(ctx, [d.format, d.stand].filter(Boolean).join(' · '), B - 2 * RAND), RAND, y);
  y += 44;

  // Plätze
  const hoehe = Math.min(76, Math.floor((H - 150 - y) / Math.max(1, d.zeilen.length)));
  const schrift = Math.max(22, Math.min(38, Math.round(hoehe * 0.5)));
  for (const [i, z] of d.zeilen.entries()) {
    const oben = y + i * hoehe;
    if (z.platz === '1') { ctx.fillStyle = FARBE.goldFlaeche; ctx.beginPath(); ctx.roundRect(RAND - 24, oben + 4, B - 2 * RAND + 48, hoehe - 8, 18); ctx.fill(); }
    else { ctx.fillStyle = FARBE.linie; ctx.fillRect(RAND, oben, B - 2 * RAND, 1); }
    const grund = oben + hoehe / 2 + schrift * 0.36;
    const mitPlatz = z.platz !== '–';
    ctx.fillStyle = z.platz === '1' ? FARBE.gold : mitPlatz && Number(z.platz) <= 3 ? FARBE.text : FARBE.leise;
    ctx.font = `900 ${Math.round(schrift * 1.2)}px ${TITEL}`;
    ctx.fillText(z.platz, RAND, grund);
    ctx.textAlign = 'right';
    ctx.fillStyle = mitPlatz ? FARBE.text : FARBE.leise;
    ctx.font = `800 ${mitPlatz ? schrift : Math.round(schrift * 0.8)}px ${TEXT}`;
    ctx.fillText(z.text, B - RAND, grund);
    const rechts = ctx.measureText(z.text).width;
    ctx.textAlign = 'left';
    ctx.fillStyle = FARBE.text;
    ctx.font = `700 ${schrift}px ${TEXT}`;
    ctx.fillText(passend(ctx, z.name, B - 2 * RAND - 96 - rechts - 28), RAND + 96, grund);
  }
  // Fuß
  ctx.fillStyle = FARBE.akzent;
  ctx.fillRect(RAND, H - 96, 56, 6);
  ctx.fillStyle = FARBE.leise;
  ctx.font = `600 26px ${TEXT}`;
  ctx.fillText(tx.fuss, RAND, H - 48);

  return new Promise((ok, fehler) => canvas.toBlob(b => (b ? ok(b) : fehler(new Error('kein Bild'))), 'image/png'));
}
