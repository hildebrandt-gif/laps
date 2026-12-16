/*
  „Ergebnis teilen“: Das Ergebnisbild entsteht auf dem Gerät (ohne Internet, kein Link) und geht über das
  Teilen-Menü des Geräts hinaus – oder wird als Bild gespeichert. Der Inhalt kommt aus bildDaten() (ergebnis.ts).
  Das Bild sieht in beiden Farbmodi gleich aus (dunkel, in den Farben der App).
*/
import type { BildDaten } from './ergebnis';
import { LOGO_FORM, ladeLogo } from '../design/LogoBild';
import { t } from '../texte/de';

const B = 1080, H = 1350, RAND = 72;
/** Schätzlauf: Formatfarbe Lila, die Abweichung steht in einem getönten Feld */
const LILA = '#C49BFF', LILA_FLAECHE = 'rgba(196, 155, 255, 0.14)';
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

  if (d.schaetzlauf) { zeichneSchaetzlauf(ctx, d, d.schaetzlauf, y - groesse * 0.98 + 40); return alsBild(canvas); }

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

  return alsBild(canvas);
}

const alsBild = (canvas: HTMLCanvasElement): Promise<Blob> => new Promise((ok, fehler) => canvas.toBlob(b => (b ? ok(b) : fehler(new Error('kein Bild'))), 'image/png'));

/**
 * Schätzlauf (design/paket3/schaetzlauf/ergebnisbild): unter dem Eventnamen ein Punkt in Lila mit „Schätzlauf · 5 km ohne Uhr“
 * und Datum/Ort, dann die Tabelle Pl., Name, Geschätzt (grau), Gelaufen (weiß, fett), Abweichung (lila im getönten Feld).
 * Platz 1 mit goldener Zeile, keine eigene Siegerkarte; unten rechts „Schnellste Zeit“.
 */
function zeichneSchaetzlauf(ctx: CanvasRenderingContext2D, d: BildDaten, sl: NonNullable<BildDaten['schaetzlauf']>, oben: number): void {
  const tb = t.schaetzlauf.bild;
  let y = oben + 6;
  // Zeile unter dem Namen: Punkt, Format und Strecke, dahinter leiser Datum und Ort
  ctx.fillStyle = LILA;
  ctx.beginPath(); ctx.arc(RAND + 7, y - 11, 7, 0, Math.PI * 2); ctx.fill();
  ctx.font = `600 30px ${TEXT}`;
  ctx.fillStyle = FARBE.weich;
  const kopf = passend(ctx, sl.kopf, B - 2 * RAND - 30);
  ctx.fillText(kopf, RAND + 30, y);
  const nach = RAND + 30 + ctx.measureText(kopf).width + 16;
  ctx.font = `500 30px ${TEXT}`;
  ctx.fillStyle = FARBE.leise;
  // passt Datum und Ort nicht mehr daneben, steht es in einer eigenen Zeile (nur auf dem ersten Bild)
  if (sl.datumOrt && nach + ctx.measureText(sl.datumOrt).width <= B - RAND) ctx.fillText(sl.datumOrt, nach, y);
  else if (sl.datumOrt && d.seite === 1) { y += 42; ctx.fillText(passend(ctx, sl.datumOrt, B - 2 * RAND), RAND, y); }

  // Spalten: rechte Kanten von Geschätzt, Gelaufen und dem Feld der Abweichung
  const rechts = B - RAND, feld = 150, gelaufen = rechts - feld - 60, geschaetzt = gelaufen - 190;
  y += 86;
  ctx.font = `700 19px ${TEXT}`;
  ctx.fillStyle = FARBE.leise;
  const versal = (text: string) => text.toUpperCase().split('').join('\u200A\u200A');
  ctx.fillText(versal(t.ergebnis.spalten.platz), RAND, y);
  ctx.fillText(versal(t.ergebnis.spalten.name), RAND + 88, y);
  ctx.textAlign = 'right';
  if (sl.mitPrognose) ctx.fillText(versal(tb.geschaetzt), geschaetzt, y);
  ctx.fillText(versal(tb.gelaufen), gelaufen, y);
  ctx.fillText(versal(tb.abweichung), rechts, y);
  ctx.textAlign = 'left';
  y += 26;
  ctx.fillStyle = FARBE.linie;
  ctx.fillRect(RAND, y, B - 2 * RAND, 1);

  const hoehe = Math.min(98, Math.floor((H - 150 - y) / Math.max(1, d.zeilen.length)));
  const schrift = Math.max(22, Math.min(38, Math.round(hoehe * 0.42)));
  for (const [i, z] of d.zeilen.entries()) {
    const zeileOben = y + i * hoehe;
    if (z.platz === '1') { ctx.fillStyle = FARBE.goldFlaeche; ctx.beginPath(); ctx.roundRect(RAND - 24, zeileOben + 6, B - 2 * RAND + 48, hoehe - 10, 18); ctx.fill(); }
    else if (i > 0) { ctx.fillStyle = FARBE.linie; ctx.fillRect(RAND, zeileOben, B - 2 * RAND, 1); }
    const grund = zeileOben + hoehe / 2 + schrift * 0.36;
    const mitPlatz = z.platz !== '–';
    ctx.fillStyle = z.platz === '1' ? FARBE.gold : mitPlatz && Number(z.platz) <= 3 ? FARBE.text : FARBE.leise;
    ctx.font = `900 ${Math.round(schrift * 1.2)}px ${TITEL}`;
    ctx.fillText(z.platz, RAND, grund);
    ctx.textAlign = 'right';
    // Abweichung: lila im getönten Feld; ohne Platz ein leiser Hinweis („ohne Prognose“, „aufgegeben“)
    let links = gelaufen;
    if (mitPlatz) {
      const h = Math.min(56, hoehe - 20);
      ctx.fillStyle = LILA_FLAECHE;
      ctx.beginPath(); ctx.roundRect(rechts - feld, zeileOben + (hoehe - h) / 2 + 1, feld, h, 14); ctx.fill();
      ctx.fillStyle = LILA;
      ctx.font = `800 ${schrift}px ${TEXT}`;
      ctx.textAlign = 'center';
      ctx.fillText(z.text, rechts - feld / 2, grund);
      ctx.textAlign = 'right';
    } else {
      ctx.fillStyle = FARBE.leise;
      ctx.font = `500 ${Math.round(schrift * 0.66)}px ${TEXT}`;
      ctx.fillText(z.text, rechts, grund - 2);
      if (z.gelaufen === undefined) links = rechts - ctx.measureText(z.text).width - 28;
    }
    if (z.gelaufen !== undefined) {
      ctx.fillStyle = mitPlatz ? FARBE.text : FARBE.leise;
      ctx.font = `${mitPlatz ? 700 : 500} ${schrift}px ${TEXT}`;
      ctx.fillText(z.gelaufen, gelaufen, grund);
      links = gelaufen - 150;
      if (sl.mitPrognose && z.geschaetzt !== undefined) {
        ctx.fillStyle = FARBE.leise;
        ctx.font = `500 ${schrift}px ${TEXT}`;
        ctx.fillText(z.geschaetzt, geschaetzt, grund);
        links = geschaetzt - 130;
      }
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = mitPlatz ? FARBE.text : FARBE.leise;
    ctx.font = `700 ${schrift}px ${TEXT}`;
    ctx.fillText(passend(ctx, z.name, links - (RAND + 88) - 16), RAND + 88, grund);
  }

  // Fuß: links wie bei den anderen Formaten, rechts „Schnellste Zeit · Noah 24:41“ (auf dem ersten Bild)
  ctx.fillStyle = FARBE.akzent;
  ctx.fillRect(RAND, H - 96, 56, 6);
  ctx.fillStyle = FARBE.leise;
  ctx.font = `600 26px ${TEXT}`;
  ctx.fillText(t.ergebnis.bild.fuss, RAND, H - 48);
  if (sl.schnellste && d.seite === 1) {
    const vor = tb.schnellste + ' · ';
    ctx.font = `700 25px ${TEXT}`;
    const fett = passend(ctx, `${sl.schnellste.namen} ${sl.schnellste.zeit}`, 300);
    const fettBreite = ctx.measureText(fett).width;
    ctx.font = `500 25px ${TEXT}`;
    const breite = ctx.measureText(vor).width + fettBreite + 36;
    ctx.fillStyle = FARBE.flaeche;
    ctx.beginPath(); ctx.roundRect(rechts - breite, H - 97, breite, 54, 16); ctx.fill();
    ctx.fillStyle = FARBE.weich;
    ctx.fillText(vor, rechts - breite + 18, H - 61);
    ctx.fillStyle = FARBE.text;
    ctx.font = `700 25px ${TEXT}`;
    ctx.fillText(fett, rechts - 18 - fettBreite, H - 61);
  }
}
