/*
  Bilder der Webseite (design/AENDERUNGEN.md, „Webseite für die Beta“, Zeile „Bilder der App“): echte Bildschirmfotos
  aus der App, keine nachgezeichneten Ansichten. Dieser Lauf legt in der gebauten App das Beispielrennen an, fährt es
  mit gestellter Uhr durch und speichert die Ansichten nach webseite/bilder/ – dazu das Medaillenfoto in zwei Größen
  und das Vorschaubild für geteilte Links. Aufruf: npm run webseite:bilder (nach Änderungen an der App, die man auf
  den Bildern sieht). Im normalen Testlauf läuft diese Datei nicht mit; die Bilder werden eingecheckt.

  Das Beispielrennen steht in e2e/webseite/beispielrennen.ts; tests/neu/webseite.test.ts rechnet es mit der Rennlogik nach.
*/
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { bisRennenBereit, expect, kachel, rundenSetzen, starten, test } from '../hilfen';
import { DATUM, EVENT, LAEUFER, einlauf } from './beispielrennen';

const wurzel = join(import.meta.dirname, '..', '..');
const ziel = join(wurzel, 'webseite', 'bilder');

// Smartphone-Größe, dreifach scharf: Die Ansichten stehen auf der Seite bis 450 px breit, auch auf scharfen Bildschirmen
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
test.setTimeout(120_000);

/** Bild verkleinern und als WebP (oder PNG) speichern – im Browser, damit es dafür kein weiteres Werkzeug braucht. */
async function speichere(page: Page, name: string, bild: Buffer, breite: number, art: 'image/webp' | 'image/png' = 'image/webp', guete = 0.9) {
  const daten = await page.evaluate(async ({ b64, breite, art, guete }) => {
    const roh = await (await fetch('data:application/octet-stream;base64,' + b64)).blob();
    const voll = await createImageBitmap(roh);
    const klein = await createImageBitmap(roh, { resizeWidth: breite, resizeHeight: Math.round(voll.height * breite / voll.width), resizeQuality: 'high' });
    const flaeche = document.createElement('canvas');
    flaeche.width = klein.width; flaeche.height = klein.height;
    flaeche.getContext('2d')!.drawImage(klein, 0, 0);
    return { url: flaeche.toDataURL(art, guete), b: klein.width, h: klein.height };
  }, { b64: bild.toString('base64'), breite, art, guete });
  mkdirSync(ziel, { recursive: true });
  writeFileSync(join(ziel, name), Buffer.from(daten.url.split(',')[1]!, 'base64'));
}
/** Eine Ansicht in zwei Größen: 450 px breit und doppelt scharf */
async function ansicht(page: Page, name: string, bild: Buffer) {
  await speichere(page, `${name}.webp`, bild, 450);
  await speichere(page, `${name}@2x.webp`, bild, 900);
}

/** Der Ausschnitt von der Oberkante des ersten bis zur Unterkante des letzten Bausteins, mit etwas Rand in der Farbe der App */
async function ausschnitt(page: Page, von: Locator, bis: Locator, rand = 8) {
  const a = (await von.boundingBox())!, b = (await bis.boundingBox())!;
  const x = Math.min(a.x, b.x) - rand, rechts = Math.max(a.x + a.width, b.x + b.width) + rand;
  return page.screenshot({ clip: { x, y: a.y - rand, width: rechts - x, height: b.y + b.height - a.y + 2 * rand } });
}

/** Eine Runde: Alle laufen in der Reihenfolge ihrer Zeit ein; „von“ und „bis“ grenzen ein, wer in diesem Schritt angetippt wird. */
async function runde(page: Page, r: 0 | 1 | 2, von = 0, bis = LAEUFER.length) {
  const folge = einlauf(r);
  let t = von > 0 ? folge[von - 1]!.sek : 0;
  for (const { name, sek } of folge.slice(von, bis)) {
    await page.clock.fastForward((sek - t) * 1000); t = sek;
    await kachel(page, name).click();
  }
}
/** Die Meldungen oben am Bildschirmrand („… im Ziel“) verschwinden nach ein paar Sekunden; die Uhr ist gestellt, also vorstellen. */
const ohneMeldungen = async (page: Page) => { await page.clock.fastForward(10_000); await expect(page.locator('.meldung')).toHaveCount(0); };
const reiter = (page: Page, name: string) => page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name }).click();

test('Bilder für die Webseite: das Beispielrennen „Lauftreff-Abend“ in der echten App', async ({ page, browser }) => {
  await page.clock.install({ time: new Date(DATUM) });
  await bisRennenBereit(page, EVENT, { format: 'Pace Up', teilnehmer: LAEUFER.map(l => l.name), strecke: p => rundenSetzen(p, 3) });

  // Startnummern wie im Entwurf. Die Reihenfolge vermeidet, dass eine Nummer noch vergeben ist.
  await reiter(page, 'Einstellungen');
  const offen = LAEUFER.map((l, i) => ({ ...l, alt: i + 1 }));
  while (offen.length) {
    const i = offen.findIndex(l => !offen.some(x => x !== l && x.alt === l.nummer));
    const l = offen.splice(i, 1)[0]!;
    const feld = page.getByRole('textbox', { name: `Startnummer von ${l.name}` });
    await feld.fill(String(l.nummer));
    await feld.press('Enter');
    await expect(feld).toHaveValue(String(l.nummer).padStart(3, '0'));
  }

  // Schritt 1: Startnummer von Lena
  await page.getByRole('link', { name: /Startnummern drucken/ }).click();
  const nummer = page.getByRole('img', { name: 'Startnummern drucken' });
  for (let i = 0; i < LAEUFER.length && !(await page.getByText('06 · Lena').isVisible()); i++) await page.getByRole('button', { name: 'Nächste' }).click();
  await expect(nummer).toContainText('Lena');
  await expect(nummer).toContainText(EVENT);
  await ohneMeldungen(page);
  await ansicht(page, 'startnummer', await nummer.screenshot());
  await page.goBack();

  // Runde 1 und 2 ganz, dann der kleine Ausschnitt der Wertung für den Einstieg: „Stand nach Runde 2“
  await reiter(page, 'Race Control');
  await starten(page);
  await runde(page, 0);
  await starten(page);
  await runde(page, 1);
  const stand = page.locator('.rp-stand');
  await expect(stand).toContainText('Stand nach Runde 2');
  await stand.evaluate(el => el.scrollIntoView({ block: 'center' }));
  const dritte = stand.getByText('Lena');
  await expect(dritte).toBeVisible();
  const s = (await stand.boundingBox())!, z = (await dritte.boundingBox())!;
  const wertung = await page.screenshot({ clip: { x: s.x, y: s.y, width: s.width, height: z.y + z.height + 14 - s.y } });
  await speichere(page, 'wertung.webp', wertung, 220);
  await speichere(page, 'wertung@2x.webp', wertung, 440);

  // Einstieg und Schritt 2: Zeiterfassung in Runde 3 mit zwei Personen im Ziel – Michi wurde gerade angetippt
  await starten(page);
  await runde(page, 2, 0, 2);
  await expect(page.getByRole('timer', { name: 'Rennzeit' })).toHaveText('04:25');
  await expect(kachel(page, 'Michi')).toContainText('04:25');
  await ansicht(page, 'erfassung', await ausschnitt(page, page.locator('.rc-uhr'), page.getByRole('list', { name: 'Läufer' }).getByRole('listitem').last()));

  // Schritt 3: Wertung nach Runde 3
  await runde(page, 2, 2);
  await expect(page.getByText('Rennen beendet').first()).toBeVisible();
  await ohneMeldungen(page);
  await reiter(page, 'Leaderboard');
  await page.getByText(/Ganzen Endstand ansehen/).click();
  const tafel = page.locator('.lb-tafel.endstand .lb-rollen');
  for (const l of LAEUFER) await expect(tafel).toContainText(l.name);
  await tafel.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await ansicht(page, 'endstand', await ausschnitt(page, tafel, tafel.locator('.lb-zeile').last()));

  // Schritt 4: Urkunde von Andi
  await page.getByRole('link', { name: 'Urkunden drucken' }).click();
  const urkunde = page.getByRole('img', { name: 'Urkunden drucken' });
  await expect(urkunde).toContainText('Andi');
  await expect(urkunde).toContainText('12:51');
  await ansicht(page, 'urkunde', await urkunde.screenshot());

  // Medaillenfoto in zwei Größen (4:5)
  const foto = readFileSync(join(wurzel, 'design', 'webseite', 'medaille-pace-pizza-2026.jpg'));
  await speichere(page, 'medaille-400.webp', foto, 400, 'image/webp', 0.82);
  await speichere(page, 'medaille-800.webp', foto, 800, 'image/webp', 0.8);

  // Vorschaubild für geteilte Links (1200 × 630): Logo, Hauptaussage der Seite und die Zeiterfassung von eben
  const daten = (pfad: string, art: string) => `data:${art};base64,${readFileSync(pfad).toString('base64')}`;
  const schrift = (familie: string, gewicht: number) => `@font-face { font-family: '${familie === 'inter' ? 'Inter' : 'Barlow Condensed'}'; font-weight: ${gewicht}; src: url(${daten(join(wurzel, 'webseite', 'schriften', `${familie}-latin-${gewicht}-normal.woff2`), 'font/woff2')}) format('woff2'); }`;
  const karte = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await karte.setContent(`<!doctype html><html lang="de"><head><style>
    ${schrift('inter', 600)} ${schrift('inter', 700)} ${schrift('barlow-condensed', 900)}
    html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #0B0B0C; color: #F4F2ED; font-family: Inter, sans-serif; }
    .links { position: absolute; left: 72px; top: 64px; width: 640px; }
    .logo { height: 58px; display: block; }
    .dach { margin-top: 92px; font-size: 26px; font-weight: 700; letter-spacing: 0.03em; color: #FF7A52; }
    h1 { margin: 18px 0 0; font-family: 'Barlow Condensed'; font-weight: 900; font-size: 146px; line-height: 0.92; text-transform: uppercase; white-space: nowrap; }
    .hinweis { margin-top: 34px; font-size: 26px; font-weight: 600; color: #C9C7CF; }
    .geraet { position: absolute; left: 770px; top: 70px; width: 372px; padding: 12px; border-radius: 34px; background: #1C1C20; border: 1px solid #34343A; box-shadow: 0 30px 80px rgba(0,0,0,0.5); }
    .geraet img { display: block; width: 100%; border-radius: 22px; }
  </style></head><body>
    <div class="links"><img class="logo" src="${daten(join(wurzel, 'design', 'logo', 'anyrace-logo-negativ.svg'), 'image/svg+xml')}" alt="">
      <div class="dach">Laufwettkämpfe selbst organisieren</div><h1>Deine Leute.<br>Euer Rennen.</h1><div class="hinweis">Kostenlose Beta. Ohne Konto.</div></div>
    <div class="geraet"><img src="${daten(join(ziel, 'erfassung@2x.webp'), 'image/webp')}" alt=""></div>
  </body></html>`);
  await karte.evaluate(() => document.fonts.ready.then(() => Promise.all([...document.images].map(b => b.decode()))));
  writeFileSync(join(wurzel, 'webseite', 'vorschau.png'), await karte.screenshot({ type: 'png' }));
  await karte.close();
});
