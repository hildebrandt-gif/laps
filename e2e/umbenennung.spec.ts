/*
  Umbenennung von LAPS in AnyRace (design/AENDERUNGEN.md, „Umbenennung in AnyRace (Teilpaket 2.10)“):
  Name und Logo in der App, App-Symbol und Seitentitel, neue QR-Codes – und ein Gerät, auf dem schon Events
  aus der Zeit vor der Umbenennung liegen (tests/daten/stand-vor-umbenennung.json), zeigt sie unverändert.
*/
import { test, expect } from './hilfen';
import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import ExcelJS from 'exceljs';
import { aktion, bisRennenBereit, kachel, kamerasOffen, karte, legeEventAn, merkeKamera, pruefeAnsicht, scanne, start, starten, zeigeCode, zuMeineEvents } from './hilfen';

const STAND = JSON.parse(readFileSync(new URL('../tests/daten/stand-vor-umbenennung.json', import.meta.url), 'utf8')) as {
  datenbank: { name: string; version: number; speicher: Record<string, { schluessel: unknown[]; werte: unknown[] }> };
};

/** Das Logo in der Kopfzeile: welches Bild gerade zu sehen ist, seine Form und seine Farben. */
const logo = (page: Page, wo = 'header') => page.locator(`${wo} .logo-bild img`).filter({ visible: true });
async function logoBild(page: Page, wo?: string) {
  const bild = logo(page, wo);
  await expect(bild).toHaveCount(1);
  await expect(bild).toHaveAttribute('alt', 'AnyRace');
  return bild.evaluate(async (el: HTMLImageElement) => {
    await el.decode();
    const quelle = decodeURIComponent(el.currentSrc);
    const r = el.getBoundingClientRect();
    const form = r.width / r.height;
    return {
      // Breite : Höhe; auf ganze Bildpunkte gerundete Maße dürfen um ein paar Hundertstel abweichen
      form: [3.89, 1.06].find(f => Math.abs(f - form) < 0.04) ?? Math.round(form * 100) / 100,
      hoehe: Math.round(r.height), breite: Math.round(r.width), links: Math.round(r.left), oben: Math.round(r.top), unten: Math.round(r.bottom),
      geladen: el.naturalWidth > 0,
      farben: [...new Set(quelle.match(/fill="#[0-9A-F]{6}"/g))].map(f => f.slice(6, 13)).sort(),
      svg: quelle.startsWith('data:image/svg+xml')
    };
  });
}
const GANZ = 3.89, ZEICHEN = 1.06;           // Breite : Höhe von Logo und Zeichen
const NEGATIV = ['#F4F2ED', '#FF5A2C'], POSITIV = ['#0B0B0C', '#FF5A2C']; // Orange steht nur im Haken

const EINFARBIG_DUNKEL = ['#0B0B0C'];      // auf Startnummern und Urkunden: ohne orangen Haken, in der Farbe der Schrift

/** Anteile heller, dunkler und oranger Bildpunkte in einem Ausschnitt [x, y, Breite, Höhe] eines gespeicherten Bildes (Maße bezogen auf `breite`). */
async function farbenImBild(page: Page, datei: string, breite: number, ausschnitt: [number, number, number, number]) {
  const png = readFileSync(datei).toString('base64');
  return page.evaluate(async ([daten, soll, [x, y, w, h]]) => {
    const b = new Image(); b.src = 'data:image/png;base64,' + daten; await b.decode();
    const c = document.createElement('canvas'); c.width = b.naturalWidth; c.height = b.naturalHeight;
    const ctx = c.getContext('2d')!; ctx.drawImage(b, 0, 0);
    const m = b.naturalWidth / soll;
    const d = ctx.getImageData(Math.round(x * m), Math.round(y * m), Math.round(w * m), Math.round(h * m)).data;
    let hell = 0, dunkel = 0, orange = 0;
    for (let i = 0; i < d.length; i += 4) {
      const [r, g, bl] = [d[i]!, d[i + 1]!, d[i + 2]!];
      if (r > 235 && g > 232 && bl > 225) hell++;
      else if (r < 40 && g < 40 && bl < 40) dunkel++;
      else if (r > 230 && g > 60 && g < 120 && bl < 80) orange++;
    }
    const n = d.length / 4;
    return { hell: hell / n, dunkel: dunkel / n, orange: orange / n };
  }, [png, breite, ausschnitt] as const);
}

const sonne = (page: Page, an: boolean) => page.evaluate(a => document.documentElement.setAttribute('data-thema', a ? 'sonne' : 'dunkel'), an);

test.describe('Name und Logo', () => {
  test('Erster Start: Logo, darunter der Claim – genau einmal; Seitentitel und Home-Bildschirm heißen AnyRace', async ({ page }) => {
    await start(page);
    await expect(page).toHaveTitle('AnyRace');
    expect(await page.locator('meta[name="apple-mobile-web-app-title"]').getAttribute('content')).toBe('AnyRace');
    const bild = await logoBild(page, '.es-kopf');
    expect(bild).toMatchObject({ form: GANZ, geladen: true, svg: true, farben: NEGATIV });
    const claim = page.getByText('Race day for everyone.');
    await expect(claim).toHaveCount(1);
    const c = (await claim.boundingBox())!, titel = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
    expect(c.y).toBeGreaterThanOrEqual(bild.unten);
    expect(c.y + c.height).toBeLessThanOrEqual(titel.y);
    await expect(page.locator('body')).not.toContainText(/LAPS|THISDAY/i);
    // Startnummer und Urkunde in den Vorschauen tragen das Logo
    await page.getByRole('tab', { name: 'Startnummern' }).click();
    await expect(page.locator('.es-nummer-band .logo-bild img')).toHaveAttribute('alt', 'AnyRace');
    await pruefeAnsicht(page);

    // Manifest und Symbole: Name AnyRace, alle Symbole werden ausgeliefert, keine feste Adresse
    const manifest = await page.evaluate(async () => (await fetch(document.querySelector<HTMLLinkElement>('link[rel="manifest"]')!.href)).json()) as { name: string; short_name: string; start_url: string; scope: string; theme_color: string; background_color: string; icons: { src: string; purpose?: string }[] };
    expect(manifest).toMatchObject({ name: 'AnyRace', short_name: 'AnyRace', start_url: './', scope: './' });
    // Themenfarbe und Hintergrund schwarz wie der Grund des Symbols
    expect(manifest).toMatchObject({ theme_color: '#0B0B0C', background_color: '#0B0B0C' });
    expect(manifest.icons.map(i => [i.src, i.purpose ?? ''])).toEqual([['icon-192.png', ''], ['icon-512.png', ''], ['icon-maskierbar-512.png', 'maskable']]);
    for (const datei of ['favicon.svg', 'apple-touch-icon.png', ...manifest.icons.map(i => i.src)]) {
      const antwort = await page.request.get('/' + datei);
      expect(antwort.status(), datei).toBe(200);
    }
    // das maskierbare Symbol füllt die ganze Fläche (ohne runde Ecken): Die Ecke ist schwarz wie der Grund (seit 08.12.2026)
    const ecke = await page.evaluate(async () => {
      const bild = new Image(); bild.src = '/icon-maskierbar-512.png'; await bild.decode();
      const c = document.createElement('canvas'); c.width = c.height = 512;
      const ctx = c.getContext('2d')!; ctx.drawImage(bild, 0, 0);
      return [...ctx.getImageData(1, 1, 1, 1).data];
    });
    expect(ecke).toEqual([11, 11, 12, 255]);
  });

  test('Kopfzeile: auf iPad und Desktop das ganze Logo, auf dem Smartphone nur das Zeichen; im Sonnenmodus die Positiv-Variante', async ({ page }, info) => {
    const handy = info.project.name === 'Smartphone';
    await page.clock.install();
    await bisRennenBereit(page, 'Lauftreff-Abend', { format: 'Pace Up', teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await starten(page);
    for (const an of [false, true]) {
      await sonne(page, an);
      // Race Control, Leaderboard, Einstellungen des Events
      const bild = await logoBild(page);
      expect(bild, an ? 'Sonne' : 'dunkel').toMatchObject({ form: handy ? ZEICHEN : GANZ, geladen: true, svg: true, farben: an ? POSITIV : NEGATIV });
      expect(bild.hoehe).toBe(34);
      // rundum frei: links der Rand der Seite, darunter (bzw. daneben) die Zeile mit dem Eventnamen
      const zeile = (await page.locator('.el-logo-event').boundingBox())!;
      if (handy) expect(zeile.x).toBeGreaterThanOrEqual(bild.links + bild.breite + 8);
      else expect(zeile.y).toBeGreaterThanOrEqual(bild.unten + 8);
      await expect(page.locator('.el-logo-event')).toContainText('Lauftreff-Abend'); // die Zeile mit dem Eventnamen bleibt
      await expect(page.locator('body')).not.toContainText('LAPS');
      await pruefeAnsicht(page);
    }
    // das Logo führt weiter zu „Meine Events“; dort steht immer das ganze Logo, auch auf dem Smartphone
    await page.locator('header .el-logo').click();
    await expect(page.getByRole('heading', { name: 'Alle Events' })).toBeVisible();
    for (const an of [true, false]) {
      await sonne(page, an);
      expect(await logoBild(page)).toMatchObject({ form: GANZ, farben: an ? POSITIV : NEGATIV });
    }
    await expect(page.locator('body')).not.toContainText('LAPS');
    await expect(page.getByText(/hilft, AnyRace besser zu machen/)).toBeVisible();
    await pruefeAnsicht(page);
  });

  test('Urkunde und Ergebnisbild tragen das Logo einfarbig, ohne orangen Haken; die Druckvorlage heißt „AnyRace“; neue Dateien heißen „anyrace-…“', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Stadtlauf', { teilnehmer: ['Anna', 'Ben'] });
    await starten(page);
    for (const name of ['Anna', 'Ben']) { await page.clock.fastForward(60_000); await kachel(page, name).click(); }
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    // Ergebnisbild: dunkler Grund, helle Schrift – das Logo oben links ist hell und einfarbig
    const [ergebnis] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Ergebnis teilen' }).click()]);
    expect(ergebnis.suggestedFilename()).toMatch(/^anyrace-ergebnis-/);
    const imErgebnis = await farbenImBild(page, await ergebnis.path(), 1080, [67, 62, 272, 70]);
    expect(imErgebnis.hell).toBeGreaterThan(0.1);
    expect(imErgebnis.orange).toBe(0);

    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    const vorschau = page.getByRole('img', { name: 'Urkunden drucken' });
    await expect(vorschau).toContainText('Anna');
    // Band in der Formatfarbe mit dunkler Schrift: das Logo dunkel und einfarbig
    expect(await logoBild(page, '.dr-ur-band')).toMatchObject({ form: GANZ, geladen: true, farben: EINFARBIG_DUNKEL });
    await expect(page.getByText('AnyRace', { exact: true }).first()).toBeVisible(); // Name der Vorlage
    await expect(page.locator('body')).not.toContainText('LAPS');
    await pruefeAnsicht(page);
    // auch im gespeicherten Bild: rechts oben im Band, wo vorher „LAPS“ stand
    const [bild] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Urkunde teilen' }).click()]);
    expect(bild.suggestedFilename()).toMatch(/^anyrace-urkunde-anna-stadtlauf-/);
    const inUrkunde = await farbenImBild(page, await bild.path(), 712, [600, 11, 85, 22]);
    expect(inUrkunde.dunkel).toBeGreaterThan(0.1);
    expect(inUrkunde.hell).toBe(0);
    expect(inUrkunde.orange).toBe(0);
  });

  for (const format of ['Classic Race', 'Pace Up', 'Pace Race'] as const) {
    test(`Startnummer, ${format}: Das Logo im Band ist einfarbig und so dunkel wie die Schrift daneben – bei jeder Formatfarbe`, async ({ page }) => {
      await start(page);
      await legeEventAn(page, 'Stadtlauf', { format, teilnehmer: ['Anna', 'Ben'] });
      await page.getByRole('link', { name: /Startnummern drucken/ }).click();
      const band = page.getByRole('img', { name: 'Startnummern drucken' }).locator('.dr-sn-band').first();
      await expect(band).toContainText('Stadtlauf');
      const schrift = await band.evaluate(el => getComputedStyle(el).color.match(/\d+/g)!.slice(0, 3).map(Number));
      expect(Math.max(...schrift), 'dunkle Schrift auf dem Band').toBeLessThan(40);
      const logoImBand = band.locator('.logo-bild img');
      await expect(logoImBand).toHaveAttribute('alt', 'AnyRace');
      const farben = await logoImBand.evaluate((el: HTMLImageElement) => [...new Set(decodeURIComponent(el.currentSrc).match(/fill="#[0-9A-F]{6}"/g))].map(f => f.slice(6, 13)));
      expect(farben).toEqual(EINFARBIG_DUNKEL); // kein Orange, kein helles Logo neben dunkler Schrift
    });
  }
});

/*
  Logo nur auf Hauptansichten (design/AENDERUNGEN.md, Teilpaket 2.10a): Das Logo steht in „Meine Events“, beim ersten Start und
  in der Kopfzeile der Event-Ansichten – links bündig mit den Inhalten darunter, immer als ganzes Logo; nur in der Kopfzeile der
  Event-Ansichten auf dem Smartphone steht das Zeichen allein, weil daneben der Eventname stehen muss. Ansichten mit einem Weg
  zurück zeigen kein Logo, sondern links bündig „‹ Ziel“.
*/
test.describe('Logo nur auf Hauptansichten', () => {
  /** linke Kante des Zeichens im Bild: Die Dateien tragen links 8 von 101,28 Einheiten Freiraum */
  const zeichenLinks = (b: { links: number; hoehe: number }, margin = 0) => b.links + margin + b.hoehe * 8 / 101.28;
  const links = async (page: Page, wo: string) => (await page.locator(wo).first().boundingBox())!.x;
  /** im Kopf steht der Name nie als getippter Text, nur als Bild */
  const keinGetippterName = (page: Page) => expect(page.locator('header').first()).not.toContainText(/anyrace/i);

  /** Ansicht mit Weg zurück: kein Logo; „‹ Ziel“ steht links bündig mit dem Inhalt darunter. */
  async function ohneLogo(page: Page, ziel: string | RegExp, inhalt?: string) {
    await expect(page.locator('header .logo-bild')).toHaveCount(0);
    const weg = page.locator('header a.zurueck-oben');
    await expect(weg).toHaveCount(1);
    await expect(weg).toHaveText(ziel);
    const rand = await page.locator('header').first().evaluate(el => parseFloat(getComputedStyle(el).paddingLeft));
    expect(Math.abs((await weg.boundingBox())!.x - rand), 'links am Rand der Kopfzeile').toBeLessThanOrEqual(1);
    if (inhalt) expect(Math.abs((await weg.boundingBox())!.x - await links(page, inhalt)), 'links bündig mit ' + inhalt).toBeLessThanOrEqual(1);
    expect((await weg.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await keinGetippterName(page);
    await pruefeAnsicht(page);
  }

  test('Erster Start und „Meine Events“: das ganze Logo, auch auf dem Smartphone, links bündig mit dem Inhalt', async ({ page }, info) => {
    const handy = info.project.name === 'Smartphone';
    await start(page);
    let bild = await logoBild(page, '.es-kopf');
    expect(bild).toMatchObject({ form: GANZ, svg: true, farben: NEGATIV });
    expect(Math.abs(zeichenLinks(bild) - await links(page, '.es-titel'))).toBeLessThanOrEqual(1.5);
    await expect(page.locator('.es-kopf')).not.toContainText(/anyrace/i);

    await legeEventAn(page, 'Stadtlauf', { teilnehmer: ['Anna'] });
    await zuMeineEvents(page);
    for (const breite of handy ? [390, 375, 360] : [page.viewportSize()!.width]) {
      if (handy) await page.setViewportSize({ width: breite, height: 844 });
      bild = await logoBild(page);
      expect(bild, breite + ' px').toMatchObject({ form: GANZ, svg: true, farben: NEGATIV });
      expect(bild.hoehe).toBe(handy ? 30 : 34);
      expect(Math.abs(zeichenLinks(bild) - await links(page, '.me-inhalt > *')), 'links bündig, ' + breite + ' px').toBeLessThanOrEqual(1.5);
      // Zahnrad und „Neues Event“ stehen in derselben Zeile daneben
      const neu = (await page.getByRole('link', { name: /Neues Event/ }).first().boundingBox())!;
      expect(neu.y, 'eine Zeile, ' + breite + ' px').toBeLessThan(bild.unten);
      await expect(page.getByRole('link', { name: 'App-Einstellungen', exact: true })).toBeVisible();
      await keinGetippterName(page);
      await pruefeAnsicht(page);
    }
  });

  test('Ansichten mit Weg zurück zeigen kein Logo: Assistent, „Event fertig“, Drucken, App-Einstellungen, Stil-Seite', async ({ page }) => {
    await page.clock.install();
    await start(page);
    await page.getByRole('link', { name: 'Event anlegen' }).click();
    await expect(page.getByRole('heading', { name: 'Welches Wettkampfformat?' })).toBeVisible();
    await ohneLogo(page, '‹ Neues Event', '.assistent-inhalt > *');
    await expect(page.getByRole('link', { name: 'Abbrechen' })).toBeVisible(); // rechts die Aktion
    await page.goto('/#/');

    await bisRennenBereit(page, 'Stadtlauf', { teilnehmer: ['Anna', 'Ben'] });
    const id = page.url().match(/event\/([^/]+)/)![1]!;
    for (const schritt of [2, 3, 4]) {
      await page.goto(`/#/event/${id}/anlegen/${schritt}`);
      await expect(page.locator('.assistent-schritte [aria-current="step"]')).toContainText(String(schritt));
      await ohneLogo(page, '‹ Neues Event', '.assistent-inhalt > *');
    }
    await page.goto(`/#/event/${id}/fertig`);
    await expect(page.getByRole('link', { name: /Startnummern drucken/ })).toBeVisible();
    await ohneLogo(page, '‹ Neues Event'); // der Inhalt steht hier in der Mitte

    // Startnummern drucken: „‹ Ziel“ führt dorthin zurück, woher man kam; rechts steht, was die Vorschau zeigt
    await page.getByRole('link', { name: /Startnummern drucken/ }).click();
    await expect(page.getByRole('img', { name: 'Startnummern drucken' })).toBeVisible();
    await ohneLogo(page, '‹ Zurück', '.dr-links');
    await expect(page.locator('header')).toContainText('Startnummer · Vorschau · A5 quer');
    await expect(page.getByRole('navigation', { name: 'Event' })).toHaveCount(0);
    await page.locator('header a.zurueck-oben').click();
    await expect(page).toHaveURL(new RegExp(`/event/${id}/fertig$`));

    // Urkunden drucken, nach dem Rennen
    await page.goto(`/#/event/${id}`);
    await starten(page);
    for (const name of ['Anna', 'Ben']) { await page.clock.fastForward(60_000); await kachel(page, name).click(); }
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    await expect(page.getByRole('img', { name: 'Urkunden drucken' })).toBeVisible();
    await ohneLogo(page, /^‹ (Race Control|Leaderboard)$/, '.dr-links');
    await expect(page.locator('header')).toContainText('Urkunde · Vorschau');

    // App-Einstellungen und die Stil-Seite
    await page.goto('/#/einstellungen');
    await expect(page.getByRole('heading', { name: /App-Einstellungen/ })).toBeVisible();
    await ohneLogo(page, '‹ Meine Events', '.ae-inhalt > * > *');
    await page.goto('/#/bausteine');
    await expect(page.getByRole('button', { name: /Sonnenmodus/ })).toBeVisible();
    await ohneLogo(page, '‹ Meine Events', 'main.seite > *');
    await page.locator('header a.zurueck-oben').click();
    await expect(page.getByRole('heading', { name: 'Alle Events' })).toBeVisible();
  });

  test('Kopfzeile der Event-Ansichten: Logo links bündig, auf dem Smartphone das Zeichen mit dem Eventnamen daneben', async ({ page }, info) => {
    const handy = info.project.name === 'Smartphone';
    await page.clock.install();
    await bisRennenBereit(page, 'Stadtlauf', { teilnehmer: ['Anna', 'Ben'] });
    const pruefe = async (was: string) => {
      let kante = 0;
      // nach dem Wechsel des Reiters wird die Ansicht neu aufgebaut: messen, bis sie steht
      await expect(async () => {
        await expect(page.locator('.el-logo-event')).toHaveText('‹ Stadtlauf');
        await expect(page.locator('.el-logo img').filter({ visible: true })).toHaveCount(1);
        const bild = await logoBild(page);
        expect(bild, was).toMatchObject({ form: handy ? ZEICHEN : GANZ, svg: true, hoehe: 34 });
        // links bündig mit der Zeile darunter (Reiter auf dem Smartphone, sonst der Inhalt der Ansicht)
        const rand = await page.locator('.el-kopf').evaluate(kopf => parseFloat(getComputedStyle(kopf).paddingLeft));
        expect(Math.abs(zeichenLinks(bild) - rand), was + ': links bündig').toBeLessThanOrEqual(1.5);
        kante = zeichenLinks(bild);
      }).toPass({ timeout: 10_000 });
      await keinGetippterName(page);
      return kante;
    };
    // … und damit auch mit den Inhalten darunter
    expect(Math.abs(await pruefe('Rennen bereit') - await links(page, '.rb > *'))).toBeLessThanOrEqual(1.5);
    const leiste = page.getByRole('navigation', { name: 'Event' });
    await leiste.getByRole('link', { name: 'Leaderboard' }).click(); await pruefe('Leaderboard');
    await leiste.getByRole('link', { name: 'Einstellungen' }).click(); await pruefe('Einstellungen');
    await leiste.getByRole('link', { name: 'Race Control' }).click();
    await starten(page);
    // Race Control auf dem Smartphone hat nach dem Entwurf von 2.9 seitlich 14 px, die Kopfzeile 16 px: 2 px Unterschied bleiben
    expect(Math.abs(await pruefe('Race Control') - await links(page, '.rc > *'))).toBeLessThanOrEqual(handy ? 2 : 1.5);
    for (const name of ['Anna', 'Ben']) { await page.clock.fastForward(60_000); await kachel(page, name).click(); }
    await expect(page.getByRole('link', { name: 'Zur Siegerehrung' })).toBeVisible(); await pruefe('Rennen beendet');
  });
});

test.describe('QR-Codes', () => {
  test('gedruckte Startnummern mit LAPS002 und der alte Testcode werden weiter gelesen, neben AR001 – mit dem Scanner', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    await starten(page);
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
    await page.getByRole('button', { name: 'Bluetooth-Scanner', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Bluetooth-Scanner', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.goBack();
    await expect(page.getByText('Scanner aktiv')).toBeVisible();
    await page.clock.fastForward(60_000);
    await scanne(page, 'AR001');      // neue Startnummer
    await expect(kachel(page, 'Anna')).toContainText('01:00');
    await page.clock.fastForward(5_000);
    await scanne(page, 'LAPS002');    // vor der Umbenennung gedruckt
    await expect(kachel(page, 'Ben')).toContainText('01:05');
    await page.clock.fastForward(5_000);
    await scanne(page, 'PP03');       // aus App 2.1
    await expect(kachel(page, 'Cleo')).toContainText('01:10');
    await scanne(page, 'LAPSTEST');   // Testcodes, alt und neu: zählen nie als Teilnehmer
    await scanne(page, 'ARTEST');
    await expect(kachel(page, 'Dana')).toContainText('unterwegs');
  });

  test('die Kamera liest eine Startnummer von vor der Umbenennung (LAPS004) genauso wie eine neue (AR002)', async ({ page }) => {
    await merkeKamera(page);
    await page.clock.install();
    await bisRennenBereit(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    await starten(page);
    await page.clock.fastForward(60_000);
    await page.getByRole('button', { name: 'Kamera', exact: true }).click();
    const fenster = page.getByRole('dialog', { name: 'Zieleingabe' });
    await expect.poll(() => kamerasOffen(page)).toBe(1);
    await zeigeCode(page, 'LAPS004');
    await expect(fenster.getByRole('status')).toContainText('✓ 04 · Dana');
    await zeigeCode(page, 'AR002');
    await expect(fenster.getByRole('status')).toContainText('✓ 02 · Ben');
    await zeigeCode(page, 'LAPSTEST'); // der alte Testcode: gelesen, aber nie als Zieleinlauf gezählt
    await page.waitForTimeout(600);
    await expect(kachel(page, 'Anna')).toContainText('unterwegs');
    await expect(kachel(page, 'Cleo')).toContainText('unterwegs');
  });
});

test.describe('Ein Gerät mit Events von vor der Umbenennung', () => {
  /** Legt die Browser-Datenbank so an, wie sie vor der Umbenennung auf dem Gerät lag, und startet die App neu. */
  async function geraetVonFrueher(page: Page) {
    await start(page); // die App legt ihren (leeren) Speicher an – unter demselben Namen wie bisher
    expect(await page.evaluate(async () => (await indexedDB.databases()).map(d => d.name))).toEqual([STAND.datenbank.name]);
    await page.evaluate(async ({ name, speicher }) => {
      const db = await new Promise<IDBDatabase>((gut, schlecht) => { const o = indexedDB.open(name); o.onsuccess = () => gut(o.result); o.onerror = () => schlecht(o.error); });
      const tx = db.transaction([...db.objectStoreNames], 'readwrite');
      for (const [s, inhalt] of Object.entries(speicher)) {
        const os = tx.objectStore(s);
        inhalt.werte.forEach((wert, i) => (os.keyPath ? os.put(wert) : os.put(wert, inhalt.schluessel[i] as IDBValidKey)));
      }
      await new Promise<void>((gut, schlecht) => { tx.oncomplete = () => gut(); tx.onerror = () => schlecht(tx.error); });
      db.close();
    }, STAND.datenbank);
    await page.reload();
    // ein Rennen lief gerade: Die App öffnet es wieder, wie nach jedem Neustart
    await expect(page.getByText('Rennen läuft weiter.')).toBeVisible();
    await expect(page.getByText('Runde 2 abgeschlossen')).toBeVisible();
    await zuMeineEvents(page);
  }
  const inhalt = (page: Page) => page.evaluate(async name => {
    const db = await new Promise<IDBDatabase>((gut, schlecht) => { const o = indexedDB.open(name); o.onsuccess = () => gut(o.result); o.onerror = () => schlecht(o.error); });
    const lies = <T>(a: IDBRequest<T>) => new Promise<T>((gut, schlecht) => { a.onsuccess = () => gut(a.result); a.onerror = () => schlecht(a.error); });
    const speicher: Record<string, { schluessel: unknown[]; werte: unknown[] }> = {};
    for (const s of [...db.objectStoreNames]) { const os = db.transaction(s).objectStore(s); speicher[s] = { schluessel: await lies(os.getAllKeys()), werte: await lies(os.getAll()) }; }
    const version = db.version;
    db.close();
    return { version, speicher };
  }, STAND.datenbank.name);

  test('alle Events sind unverändert da: Liste, Ergebnisse, laufendes Rennen, Einstellungen des Geräts – und nichts wird umgeschrieben', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-06T12:00:00') });
    await geraetVonFrueher(page);
    // die Einstellung des Geräts gilt weiter: Sonnenmodus – das Logo steht in der Positiv-Variante
    await expect(page.locator('html')).toHaveAttribute('data-thema', 'sonne');
    expect((await logoBild(page)).farben).toEqual(POSITIV);
    // vier Events mit ihrem Stand
    for (const name of ['Stadtlauf', 'Limit-Lauf', 'Sommerfest']) await expect(karte(page, name)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Lauftreff-Abend' }).first()).toBeVisible(); // läuft gerade: steht oben
    await expect(page.locator('body')).not.toContainText('LAPS');
    await pruefeAnsicht(page);

    // Events von vor der Umbenennung des Formats (Teilpaket 2.13) zeigen jetzt „Classic Race“ – gespeichert ist weiter die Kennung
    await expect(karte(page, 'Stadtlauf')).toContainText('Classic Race');
    await expect(karte(page, 'Sommerfest')).toContainText('Classic Race');
    await expect(page.locator('body')).not.toContainText(/Klassische[sn]? Rennen/i);

    // abgeschlossenes Classic Race: dieselben Zeiten und Plätze
    await karte(page, 'Stadtlauf').getByRole('link', { name: /Ergebnis/ }).first().click();
    const podest = page.getByRole('list', { name: 'Podest' });
    await expect(page.getByRole('heading', { name: 'Anna Muster gewinnt!' })).toBeVisible();
    await expect(podest.getByRole('listitem', { name: 'Platz 1' })).toContainText(/Anna Muster\s*3:05/);
    await expect(podest.getByRole('listitem', { name: 'Platz 2' })).toContainText(/Kim\s*3:17/);
    await expect(podest.getByRole('listitem', { name: 'Platz 3' })).toContainText(/Ben\s*3:24/); // mit 7 Sekunden Zeitstrafe
    await expect(page.getByRole('complementary')).toContainText(/4\s*Cleo\s*3:55/);

    // abgeschlossenes Pace Race: Greta vor Hannes, Ida in Runde 2 ausgeschieden
    await zuMeineEvents(page);
    await karte(page, 'Limit-Lauf').getByRole('link', { name: /Ergebnis/ }).first().click();
    await expect(page.getByRole('heading', { name: 'Greta und Hannes gewinnen!' })).toBeVisible();
    await expect(podest.getByRole('listitem', { name: 'Platz 1' })).toContainText(/Greta.*Hannes.*2 Runden/);
    await expect(podest.getByRole('listitem', { name: 'Platz 3' })).toContainText(/Ida\s*raus in Runde 2/);

    // das laufende Pace-Up-Rennen steht weiter in der Pause nach Runde 2 und lässt sich fortsetzen
    await zuMeineEvents(page);
    await page.getByRole('link', { name: 'Zur Rennleitung' }).click();
    await expect(page.getByText('Runde 2 abgeschlossen')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Am Start für Runde 3' }).getByRole('listitem')).toHaveCount(3);

    // bis hierher hat die App nichts an den gespeicherten Daten verändert
    expect(await inhalt(page)).toEqual({ version: STAND.datenbank.version, speicher: STAND.datenbank.speicher });

    // … und es geht weiter: Runde 3 starten, ein Zieleinlauf mit einer Startnummer von damals
    await page.getByRole('button', { name: /Runde 3\s*Starten/i }).click();
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
    const scanner = page.getByRole('button', { name: 'Bluetooth-Scanner', exact: true });
    await expect(scanner).toHaveAttribute('aria-pressed', 'false'); // war damals aus
    await scanner.click();
    await expect(scanner).toHaveAttribute('aria-pressed', 'true');
    await page.goBack();
    await expect(page.getByText('Scanner aktiv')).toBeVisible();
    await page.clock.fastForward(200_000);
    await scanne(page, 'LAPS001');
    await expect(kachel(page, 'Dana')).toContainText('03:20');
    await aktion(page, 'Rennen beenden');
    await expect(page.getByRole('alertdialog')).toBeVisible();
  });
});

/* Format heißt „Classic Race“ (Teilpaket 2.13, design/AENDERUNGEN.md): Nur der angezeigte Name ändert sich. */
test.describe('Das Format heißt „Classic Race“', () => {
  const ALT = /Klassische[sn]? Rennen/i;
  const ohneAlt = (page: Page) => expect(page.locator('body')).not.toContainText(ALT);

  test('überall in der App: erster Start, Assistent, Regeln, Rennen bereit, Race Control, Leaderboard, Siegerehrung, Einstellungen', async ({ page }) => {
    await page.clock.install();
    await start(page);
    // erster Start, Vorschau „Formate“: der Name, darunter die deutsche Erklärung
    await page.getByRole('tab', { name: 'Formate' }).click();
    await expect(page.getByText('Classic Race', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Eine feste Strecke, eine Rundenzahl oder möglichst viele Runden in einer vorgegebenen Zeit.')).toBeVisible();
    await ohneAlt(page);
    // Assistent: Kachel mit dem Namen und der deutschen Erklärung, Regeln
    await page.getByRole('link', { name: 'Event anlegen' }).click();
    const kachelFormat = page.getByRole('radio', { name: /Classic Race/ });
    await expect(kachelFormat).toBeChecked();
    await expect(kachelFormat).toContainText('Startschuss, laufen – wer zuerst im Ziel ist, gewinnt.');
    await ohneAlt(page);
    await pruefeAnsicht(page);
    await page.goto('/#/');
    await bisRennenBereit(page, 'Stadtlauf', { teilnehmer: ['Anna', 'Ben'] });
    await expect(page.locator('body')).toContainText(/Classic Race/i);
    await ohneAlt(page);
    await starten(page);
    await expect(page.locator('body')).toContainText(/Classic Race/i); // Zeile über der Uhr
    await ohneAlt(page);
    for (const name of ['Anna', 'Ben']) { await page.clock.fastForward(60_000); await kachel(page, name).click(); }
    await ohneAlt(page);
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await ohneAlt(page);
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
    await expect(page.getByRole('radio', { name: 'Classic Race', exact: true })).toBeChecked();
    await page.getByRole('button', { name: 'Regeln zu Classic Race' }).click();
    await ohneAlt(page);
    await page.keyboard.press('Escape');
    await zuMeineEvents(page);
    await expect(karte(page, 'Stadtlauf')).toContainText('Classic Race');
    await ohneAlt(page);
  });

  test('Drucksachen und Dateien: Startnummer, Urkunde, Ergebnisbild-Vorschau und Ergebnisliste nennen „Classic Race“', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Stadtlauf', { teilnehmer: ['Anna', 'Ben'] });
    const id = page.url().match(/event\/([^/]+)/)![1]!;
    await page.goto(`/#/event/${id}/startnummern`);
    await expect(page.getByRole('img', { name: 'Startnummern drucken' })).toContainText('Classic Race');
    await ohneAlt(page);
    await page.goto(`/#/event/${id}`);
    await starten(page);
    for (const name of ['Anna', 'Ben']) { await page.clock.fastForward(60_000); await kachel(page, name).click(); }
    await expect(page.getByRole('link', { name: 'Zur Siegerehrung' })).toBeVisible();
    await page.goto(`/#/event/${id}/urkunden`);
    await expect(page.getByRole('img', { name: 'Urkunden drucken' })).toContainText('Classic Race');
    await ohneAlt(page);
    // Ergebnisliste (Excel): der Formatname steht in der ersten Zeile
    await page.goto(`/#/event/${id}/einstellungen`);
    const laden = page.waitForEvent('download');
    await page.getByRole('button', { name: /^Ergebnisliste exportieren/ }).click();
    const buch = new ExcelJS.Workbook();
    await buch.xlsx.readFile(await (await laden).path());
    expect((buch.worksheets[0]!.getRow(1).values as unknown[]).slice(1)).toEqual(['Classic Race']);
  });
});
