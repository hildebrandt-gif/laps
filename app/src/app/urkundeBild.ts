/*
  „Urkunde teilen“: Die Urkunde als Bild, auf dem Gerät gezeichnet (ohne Internet). Der Inhalt kommt aus
  urkunden() (druck.ts), Aufbau und Maße folgen der Druckvorlage „AnyRace“ (ansichten/druck/Vorlagen.tsx, druck.css) –
  gezeichnet in den Maßen des Entwurfs (712 px breit) und dreifach vergrößert. „Alle teilen“ legt die Bilder als
  Seiten in eine PDF (A4 quer, zum Ansehen und Weiterschicken).
*/
import { LEISTE, leisteTexte, passend, URKUNDE, URKUNDE_SUMME, urkundenName, urkundeRaster, werteMass } from './druck';
import type { UrkundeDaten, UrkundenKopf } from './druck';
import { bilderPdf } from './pdf';
import type { PdfBild } from './pdf';
import { LOGO_FORM, ladeLogo } from '../design/LogoBild';
import { t } from '../texte/de';

const B = 712, H = (712 * 210) / 297;
/** Vergrößerung beim Zeichnen: Entwurfsmaß mal drei */
export const MASS = 3;
export const PAPIER = '#FAF8F3', TINTE = '#141012';
const MITTEL = '#3A3336', GRAU = '#6B645C', BALKEN = '#E9E5DB', LINIE = '#D9D4C8';
export const TITEL = '"Barlow Condensed", Inter, sans-serif', TEXT = 'Inter, system-ui, sans-serif';
const LOGO_HOEHE = 17;
export type Stift = CanvasRenderingContext2D;

/** Text mit Buchstabenabstand (in em); gibt die Breite zurück. */
export function sperre(ctx: Stift, text: string, x: number, y: number, em: number, groesse: number, rechts = false): number {
  const abstand = em * groesse;
  const breite = [...text].reduce((summe, z) => summe + ctx.measureText(z).width + abstand, 0) - abstand;
  let ort = rechts ? x - breite : x;
  for (const z of text) { ctx.fillText(z, ort, y); ort += ctx.measureText(z).width + abstand; }
  return breite;
}
export function gekuerzt(ctx: Stift, text: string, breite: number): string {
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

/** Grundlinie eines Textes in einem Kasten (Oberkante, Zeilenhöhe) – wie der Browser ihn in der Druckvorlage setzt. */
export const grundTitel = (oben: number, zeile: number, groesse: number): number => oben + zeile / 2 + 0.4 * groesse;
export const grundText = (oben: number, zeile: number, groesse: number): number => oben + zeile / 2 + 0.364 * groesse;

export async function zeichneUrkunde(kopf: UrkundenKopf, u: UrkundeDaten, farbe: string): Promise<HTMLCanvasElement> {
  // Die Schriften liegen in der App; hier wird nur gewartet, bis sie für das Bild bereitstehen.
  await Promise.all(['900 96px "Barlow Condensed"', '800 34px "Barlow Condensed"', '500 10px Inter', '600 10px Inter', '700 10px Inter'].map(f => document.fonts.load(f).catch(() => undefined)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(B * MASS);
  canvas.height = Math.round(H * MASS);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('kein Zeichenbereich');
  const tx = t.druck.urkunden;
  const M = URKUNDE, r = urkundeRaster(u);
  ctx.scale(MASS, MASS);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PAPIER;
  ctx.fillRect(0, 0, B, H);
  const text = (inhalt: string, x: number, y: number, rechts = false) => { ctx.textAlign = rechts ? 'right' : 'left'; ctx.fillText(inhalt, x, y); ctx.textAlign = 'left'; };

  // Band in der Farbe des Formats: Eventname und Logo (einfarbig dunkel wie die Schrift auf dem Band)
  ctx.fillStyle = farbe;
  ctx.fillRect(0, 0, B, M.band);
  ctx.fillStyle = TINTE;
  const logoBreite = LOGO_HOEHE * LOGO_FORM.logo;
  const eventGroesse = passend(kopf.event, 540, 22, 12, 0.48);
  ctx.font = `800 ${eventGroesse}px ${TITEL}`;
  sperre(ctx, gekuerzt(ctx, kopf.event.toUpperCase(), B - 40 - 28 - logoBreite - 24), 40, M.band / 2 + 0.4 * eventGroesse, 0.01, eventGroesse);
  const logo = await ladeLogo('dunkel');
  ctx.drawImage(logo, B - 28 - logoBreite, (M.band - LOGO_HOEHE) / 2, logoBreite, LOGO_HOEHE);

  /** Überzeile in Sperrschrift, rechts mit Linie bis zum Rand der Spalte */
  const titel = (inhalt: string, x: number, y: number, bis?: number) => {
    ctx.fillStyle = MITTEL;
    ctx.font = `700 8.5px ${TEXT}`;
    const breite = sperre(ctx, inhalt.toUpperCase(), x, grundText(y, M.titel, 8.5), 0.24, 8.5) + 0.24 * 8.5;
    if (bis !== undefined) { ctx.fillStyle = TINTE; ctx.fillRect(x + breite + 10, y + 5, bis - x - breite - 10, 1); }
  };

  // links: Name, Unterzeile, Auszeichnungen, unten der Platz-Block
  const links = M.links;
  titel(tx.fuer, links, M.oben);
  const { zeilen, groesse: nameGroesse } = urkundenName(u.name);
  ctx.fillStyle = TINTE;
  ctx.font = `900 ${nameGroesse}px ${TITEL}`;
  let y: number = M.oben + M.titel + 12;
  for (const zeile of zeilen) { text(gekuerzt(ctx, zeile.toUpperCase(), M.linksBreite + 10), links - 0.029 * nameGroesse, grundTitel(y, nameGroesse * 0.86, nameGroesse)); y += nameGroesse * 0.86; }
  y += 10;
  ctx.fillStyle = GRAU;
  ctx.font = `500 11px ${TEXT}`;
  text(u.unter, links, grundText(y, 14, 11));
  y += 14;
  for (const zusatz of u.zusatz) {
    y += 6;
    ctx.font = `700 8.5px ${TEXT}`;
    const inhalt = zusatz.toUpperCase();
    const breite = [...inhalt].reduce((summe, z) => summe + ctx.measureText(z).width + 0.14 * 8.5, 0);
    ctx.fillStyle = TINTE;
    rund(ctx, links, y, breite + 14, 17, 4);
    ctx.fillStyle = PAPIER;
    sperre(ctx, inhalt, links + 7, grundText(y, 17, 8.5), 0.14, 8.5);
    y += 17;
  }
  const strich = M.unten - 6 - 7, fuss = strich - 8;
  ctx.fillStyle = farbe;
  ctx.fillRect(links, strich, 76, 7);
  ctx.fillStyle = TINTE;
  if (u.block.art === 'platz') {
    ctx.font = `900 112px ${TITEL}`;
    const zahl = `${u.block.zahl}.`;
    text(zahl, links, fuss);
    const x = links + ctx.measureText(zahl).width + 12;
    ctx.font = `800 34px ${TITEL}`;
    text(tx.platz.toUpperCase(), x, grundTitel(fuss - 6 - 11 - 5 - 34, 34, 34));
    ctx.font = `700 8.5px ${TEXT}`;
    sperre(ctx, u.block.wertung.toUpperCase(), x, grundText(fuss - 6 - 11, 11, 8.5), 0.2, 8.5);
  } else if (u.block.art === 'runden') {
    // „7 RUNDEN“: die Zahl so groß wie ein Platz, das Wort daneben auf derselben Grundlinie; darunter „Platz 4 von 6“
    const grund = fuss - (u.block.zeile ? 6 + 15 : 0);
    ctx.font = `900 112px ${TITEL}`;
    const zahl = String(u.block.zahl);
    text(zahl, links, grund);
    const x = links + ctx.measureText(zahl).width + 12;
    ctx.font = `800 34px ${TITEL}`;
    text(u.block.wort.toUpperCase(), x, grund);
    if (u.block.zeile) { ctx.fillStyle = MITTEL; ctx.font = `600 12px ${TEXT}`; text(u.block.zeile, links, grundText(fuss - 15, 15, 12)); }
  } else {
    const zeile = u.block.zeile ? 6 + 15 : 0;
    ctx.font = `900 62px ${TITEL}`;
    text(u.block.wort.toUpperCase(), links, grundTitel(fuss - zeile - 55.8, 55.8, 62));
    if (u.block.zeile) { ctx.fillStyle = MITTEL; ctx.font = `600 12px ${TEXT}`; text(u.block.zeile, links, grundText(fuss - 15, 15, 12)); }
  }

  // rechts: der Teil des Formats
  const x0 = M.rechts, rechts = M.rechts + M.rechtsBreite;
  if (u.held && r.held) {
    titel(u.held.titel, x0, r.held.y, rechts);
    const oben = r.held.y + M.titel + (u.held.art === 'gross' ? 14 : 10), g = r.held.groesse;
    ctx.fillStyle = TINTE;
    ctx.font = `900 ${g}px ${TITEL}`;
    if (u.held.art === 'zahlwort') {
      text(u.held.wert, x0 - 4, grundTitel(oben, r.held.hoehe, g));
      const x = x0 - 4 + ctx.measureText(u.held.wert).width + 12, klein = g * 0.3;
      let unten = oben + r.held.hoehe - klein * 0.238;
      if (u.held.unter) { ctx.fillStyle = MITTEL; ctx.font = `600 12px ${TEXT}`; text(u.held.unter, x, grundText(unten - 15, 15, 12)); unten -= 15 + 4; }
      ctx.fillStyle = TINTE;
      ctx.font = `800 ${klein}px ${TITEL}`;
      text(u.held.wort.toUpperCase(), x, grundTitel(unten - klein, klein, klein));
    } else {
      sperre(ctx, u.held.wert, x0 - 4, grundTitel(oben, r.held.hoehe, g), -0.01, g);
      // Schätzlauf: ein Satz unter der großen Abweichung
      if (u.held.unter) { ctx.fillStyle = MITTEL; ctx.font = `600 12px ${TEXT}`; text(u.held.unter, x0, grundText(oben + r.held.hoehe + 5, 15, 12)); }
    }
  }
  if (u.summe && r.summe) {
    // Spendenlauf: die gemeinsame Summe in Grün, darunter „von 6 Teilnehmenden der Gruppen 3a und 3b“
    titel(u.summe.titel, x0, r.summe.y, rechts);
    const oben = r.summe.y + M.titel + 9;
    ctx.fillStyle = URKUNDE_SUMME.farbe;
    ctx.font = `900 ${URKUNDE_SUMME.groesse}px ${TITEL}`;
    text(u.summe.wert, x0 - 2, grundTitel(oben, URKUNDE_SUMME.hoehe, URKUNDE_SUMME.groesse));
    ctx.fillStyle = MITTEL; ctx.font = `600 12px ${TEXT}`;
    text(gekuerzt(ctx, u.summe.unter, M.rechtsBreite), x0, grundText(oben + URKUNDE_SUMME.hoehe + 5, 15, 12));
  }
  if (u.leiste && r.leiste) {
    titel(u.leiste.titel, x0, r.leiste.y, rechts);
    const oben = r.leiste.y + M.titel + 10, lage = (anteil: number) => x0 + LEISTE.links + anteil * LEISTE.lang;
    const linie = (x: number, von: number, bis: number, breite: number, ton: string) => {
      ctx.strokeStyle = ton; ctx.lineWidth = breite; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, oben + von); ctx.lineTo(x, oben + bis); ctx.stroke();
    };
    ctx.fillStyle = LINIE;
    ctx.fillRect(x0 + LEISTE.links, oben + 17, LEISTE.lang, 2);
    u.leiste.striche.forEach((s, i) => { if (i !== u.leiste!.eigen) linie(lage(s), 10, 26, 2, TINTE); });
    linie(lage(u.leiste.striche[u.leiste.eigen]!), 4, 32, 5, farbe);
    for (const x of leisteTexte(u.leiste)) {
      ctx.fillStyle = x.art === 'du' ? TINTE : GRAU;
      ctx.font = x.art === 'du' ? `700 9.5px ${TEXT}` : `500 9px ${TEXT}`;
      ctx.textAlign = x.anker === 'middle' ? 'center' : x.anker === 'end' ? 'right' : 'left';
      ctx.fillText(x.text, x0 + x.x, oben + 50);
      ctx.textAlign = 'left';
    }
  }
  if (u.runden && r.runden) {
    titel(u.runden.titel, x0, r.runden.y, rechts);
    const a = r.runden.abstand;
    const extra = u.runden.extra === 'schmal' ? 40 : u.runden.extra === 'breit' ? 58 : 0;
    const zeitRechts = rechts - (extra ? extra + 10 : 0), bahnLinks = x0 + (u.runden.namen ? 58 : 22) + 10, bahnBreite = zeitRechts - 34 - 10 - bahnLinks;
    const hoehe = Math.min(9, a * 0.4), rGroesse = Math.min(15, a * 0.72), zGroesse = Math.min(12, a * 0.62), eGroesse = Math.min(10.5, a * 0.56);
    u.runden.zeilen.forEach((z, i) => {
      const mitte = r.runden!.y + M.titel + 4 + i * a + a / 2;
      ctx.fillStyle = TINTE;
      if (z.name) { ctx.font = `600 11.5px ${TEXT}`; text(z.name, x0, mitte + 0.364 * 11.5); }
      else { ctx.font = `800 ${rGroesse}px ${TITEL}`; text(`R${z.nr}`, x0, mitte + 0.4 * rGroesse); }
      const breite = bahnBreite * Math.max(0.04, z.bahn);
      ctx.fillStyle = BALKEN;
      rund(ctx, bahnLinks, mitte - hoehe / 2, breite, hoehe, 5);
      ctx.fillStyle = z.schnellste ? farbe : TINTE;
      rund(ctx, bahnLinks, mitte - hoehe / 2, (breite * Math.max(4, Math.round(z.anteil * 100))) / 100, hoehe, 5);
      ctx.fillStyle = TINTE;
      ctx.font = `700 ${zGroesse}px ${TEXT}`;
      text(z.zeit, zeitRechts, mitte + 0.364 * zGroesse, true);
      if (z.extra) {
        ctx.fillStyle = z.extra.farbig ? farbe : GRAU;
        ctx.font = `${z.extra.farbig ? 700 : 500} ${eGroesse}px ${TEXT}`;
        text(z.extra.text, rechts, mitte + 0.364 * eGroesse, true);
      }
    });
  }
  u.marken.forEach((m, i) => {
    const oben = r.marken[i]!;
    ctx.strokeStyle = farbe; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(x0 + 0.75, oben + 0.75, M.rechtsBreite - 1.5, M.marke - 1.5, 7.25); ctx.stroke();
    ctx.fillStyle = TINTE;
    ctx.font = `800 17px ${TITEL}`;
    const breite = sperre(ctx, m.text.toUpperCase(), x0 + 13.5, grundTitel(oben + 7.5, 20, 17), 0.02, 17) + 0.02 * 17;
    if (m.neben) { ctx.fillStyle = GRAU; ctx.font = `500 10.5px ${TEXT}`; text(m.neben, x0 + 13.5 + breite + 10, grundText(oben + 9, 20, 10.5)); }
  });

  // Werte: nebeneinander über die ganze Breite verteilt
  ctx.fillStyle = TINTE;
  ctx.fillRect(x0, r.werte, M.rechtsBreite, 1);
  const k = werteMass(u.werte), oben = r.werte + 11;
  const schriften = [`700 ${7.5 * k}px ${TEXT}`, `900 ${30 * k}px ${TITEL}`, `500 ${9 * k}px ${TEXT}`];
  const breiten = u.werte.map(w => {
    ctx.font = schriften[0]!; const a = [...w.titel.toUpperCase()].reduce((summe, z) => summe + ctx.measureText(z).width + 0.14 * 7.5 * k, 0);
    ctx.font = schriften[1]!; const b = ctx.measureText(w.wert).width;
    ctx.font = schriften[2]!; return Math.max(a, b, ctx.measureText(w.unter).width);
  });
  const luecke = u.werte.length > 1 ? Math.max(10, (M.rechtsBreite - breiten.reduce((a, b) => a + b, 0)) / (u.werte.length - 1)) : 0;
  let x: number = x0;
  u.werte.forEach((w, i) => {
    ctx.fillStyle = MITTEL; ctx.font = schriften[0]!;
    sperre(ctx, w.titel.toUpperCase(), x, grundText(oben, 9, 7.5 * k), 0.14, 7.5 * k);
    ctx.fillStyle = TINTE; ctx.font = schriften[1]!;
    text(w.wert, x, grundTitel(oben + 9, 31.5, 30 * k));
    ctx.fillStyle = GRAU; ctx.font = schriften[2]!;
    text(w.unter, x, grundText(oben + 40.5, 11, 9 * k));
    x += breiten[i]! + luecke;
  });

  // Fußzeile
  ctx.fillStyle = LINIE;
  ctx.fillRect(40, H - 16 - 11 - 9 - 1, B - 80, 1);
  ctx.fillStyle = GRAU;
  ctx.font = `500 9px ${TEXT}`;
  text(gekuerzt(ctx, kopf.fuss, B - 80), 40, grundText(H - 16 - 11, 11, 9));
  return canvas;
}

export const alsBlob = (canvas: HTMLCanvasElement, typ: string, guete?: number) => new Promise<Blob>((fertig, fehler) => canvas.toBlob(b => (b ? fertig(b) : fehler(new Error('kein Bild'))), typ, guete));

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
    canvas.width = canvas.height = 0; // gibt den Speicher des Bildes gleich frei (wichtig bei vielen Urkunden auf dem Smartphone)
  }
  return new Blob([bilderPdf(bilder, { breite: 297, hoehe: 210 }) as BlobPart], { type: 'application/pdf' });
}
