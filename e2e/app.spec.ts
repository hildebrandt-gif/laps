/*
  Browser-Tests der neuen App (Paket 1): App-Rahmen, „Meine Events“, Speichern, Sicherung, Offline.
  Jeder Test startet mit leerem Gerätespeicher und läuft in iPad-, Smartphone- und Desktop-Größe.
  Nur erfundene Namen.
*/
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

async function start(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Meine Events' })).toBeVisible();
}

async function legeEventAn(page: Page, name: string, format?: string) {
  await page.getByRole('button', { name: /^(Neues Event|Erstes Event anlegen)$/ }).first().click();
  await page.getByLabel('Eventname').fill(name);
  if (format) await page.getByRole('button', { name: format, exact: true }).click();
  await page.getByRole('button', { name: 'Event anlegen', exact: true }).click();
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
}

// Ein Pflichtfeld „Name“ (docs/05, Entscheidungen vom 01.12.2026)
const nameFeld = (page: Page) => page.getByLabel('Name', { exact: true });

async function trageEin(page: Page, name: string, opt: { kind?: boolean } = {}) {
  await nameFeld(page).fill(name);
  if (opt.kind) await page.getByLabel('Kind').check();
  await nameFeld(page).press('Enter');
}

const zurListe = async (page: Page) => {
  await page.getByRole('link', { name: '‹ Meine Events' }).click();
  await expect(page.getByRole('heading', { name: 'Meine Events' })).toBeVisible();
};

/** Keine Seite darf seitlich über den Bildschirm hinausragen. */
async function ohneSeitlichesScrollen(page: Page) {
  const ueber = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(ueber, 'Seite ragt seitlich über den Bildschirm hinaus').toBeLessThanOrEqual(0);
}

/** Alle Knöpfe und Verweise müssen groß genug zum Antippen sein. */
async function touchflaechenGrossGenug(page: Page) {
  const zuKlein = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, a, input:not([type=hidden]):not([hidden]):not([type=checkbox]), label.haken')] // Haken: gemessen wird die ganze Zeile
      .filter(el => el.offsetParent !== null)
      .map(el => ({ text: (el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 30), h: Math.round(el.getBoundingClientRect().height) }))
      .filter(x => x.h < 44));
  expect(zuKlein, 'zu kleine Touchflächen').toEqual([]);
}

test.describe('Erster Start und Meine Events', () => {
  test('leere App: Einladung zum ersten Event, alles ohne Konto', async ({ page }) => {
    await start(page);
    await expect(page.getByRole('heading', { name: 'Dein eigener Wettkampftag' })).toBeVisible();
    await expect(page.getByText('Ein Konto ist nicht nötig.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Erstes Event anlegen' })).toBeVisible();
    await ohneSeitlichesScrollen(page);
    await touchflaechenGrossGenug(page);
  });

  test('Event anlegen: Name genügt, voreingestellt ist das Klassische Rennen', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend');
    await expect(page.getByText('Startschuss, laufen – wer zuerst im Ziel ist, gewinnt.')).toBeVisible();
    await zurListe(page);
    const karte = page.locator('.eventkarte', { hasText: 'Lauftreff-Abend' });
    await expect(karte).toContainText('Klassisches Rennen');
    await expect(karte).toContainText('In Vorbereitung');
    await expect(karte).toContainText('0 Teilnehmer');
  });

  test('ohne Namen wird kein Event angelegt', async ({ page }) => {
    await start(page);
    await page.getByRole('button', { name: 'Erstes Event anlegen' }).click();
    await page.getByRole('button', { name: 'Event anlegen', exact: true }).click();
    await expect(page.getByText('Bitte einen Namen für das Event eintragen.')).toBeVisible();
    await page.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(page.getByRole('heading', { name: 'Dein eigener Wettkampftag' })).toBeVisible();
  });

  test('mehrere Events nebeneinander, jedes mit seinem Wettkampfformat', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Kindergeburtstag');
    await zurListe(page);
    await legeEventAn(page, 'Pace-Abend', 'Pace Up');
    await zurListe(page);
    await legeEventAn(page, 'Rundenjagd', 'Last One Standing');
    await zurListe(page);
    await expect(page.locator('.eventkarte')).toHaveCount(3);
    await expect(page.locator('.eventkarte', { hasText: 'Pace-Abend' })).toContainText('Pace Up');
    await expect(page.locator('.eventkarte', { hasText: 'Rundenjagd' })).toContainText('Last One Standing');
    await ohneSeitlichesScrollen(page);
    await touchflaechenGrossGenug(page);
  });
});

test.describe('Event-Seite', () => {
  test('Teilnehmer zügig hintereinander eintragen: Startnummern fortlaufend, „Kind“ wird vermerkt', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend');
    // genau ein Namensfeld, keine getrennten Felder
    await expect(page.locator('.teilnehmer-neu input[type="text"], .teilnehmer-neu input:not([type])')).toHaveCount(1);
    await expect(page.getByLabel(/Vorname|Nachname/)).toHaveCount(0);
    // ohne Namen wird niemand eingetragen
    await nameFeld(page).press('Enter');
    await expect(page.getByText('Bitte einen Namen eintragen.')).toBeVisible();
    await expect(page.locator('.teilnehmerliste li')).toHaveCount(0);
    await trageEin(page, 'Anna Muster');
    await expect(nameFeld(page)).toBeFocused();
    await expect(nameFeld(page)).toHaveValue('');
    await trageEin(page, 'Ben');
    await trageEin(page, 'Kim', { kind: true });
    const zeilen = page.locator('.teilnehmerliste li');
    await expect(zeilen).toHaveCount(3);
    await expect(zeilen.nth(0)).toContainText('1Anna Muster');
    await expect(zeilen.nth(1)).toContainText('2Ben');
    await expect(zeilen.nth(2)).toContainText('3Kim');
    await expect(zeilen.nth(2)).toContainText('Kind');
    await expect(page.locator('.startnummer-zahl')).toHaveText('003');
    await ohneSeitlichesScrollen(page);
    await touchflaechenGrossGenug(page);
    await zurListe(page);
    const karte = page.locator('.eventkarte', { hasText: 'Lauftreff-Abend' });
    await expect(karte).toContainText('Startbereit');
    await expect(karte).toContainText('3 Teilnehmer · davon 1 Kind');
  });

  test('Teilnehmer entfernen, Name, Datum, Ort und Format ändern – alles bleibt nach dem Neuladen', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend');
    await trageEin(page, 'Anna');
    await trageEin(page, 'Ben');
    await expect(page.locator('.teilnehmerliste li')).toHaveCount(2);
    await page.getByRole('button', { name: 'Anna entfernen' }).click();
    await expect(page.locator('.teilnehmerliste li')).toHaveCount(1);
    await page.getByLabel('Eventname').fill('Lauftreff im Park');
    await page.getByLabel('Eventname').press('Enter');
    await page.getByLabel('Datum').fill('2027-01-16');
    await page.getByLabel('Ort').fill('Sportplatz');
    await page.getByLabel('Ort').blur();
    await page.getByRole('button', { name: 'Pace Up', exact: true }).click();
    await expect(page.getByText('Jede Runde schneller als die davor')).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Lauftreff im Park', level: 1 })).toBeVisible();
    await expect(page.getByLabel('Datum')).toHaveValue('2027-01-16');
    await expect(page.getByLabel('Ort')).toHaveValue('Sportplatz');
    await expect(page.getByRole('button', { name: 'Pace Up', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.teilnehmerliste li')).toHaveCount(1);
    await expect(page.locator('.teilnehmerliste li')).toContainText('Ben');
  });

  test('Event löschen nur nach Rückfrage', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Probelauf');
    await page.getByRole('button', { name: 'Event löschen' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('„Probelauf“ wird mit allen Teilnehmern und Zeiten von diesem Gerät gelöscht');
    await page.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(page.getByRole('heading', { name: 'Probelauf', level: 1 })).toBeVisible();
    await page.getByRole('button', { name: 'Event löschen' }).click();
    await page.getByRole('button', { name: 'Löschen', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Dein eigener Wettkampftag' })).toBeVisible();
  });

  test('ein Event, das es nicht gibt, wird verständlich gemeldet', async ({ page }) => {
    await page.goto('/#/event/gibt-es-nicht');
    await expect(page.getByRole('heading', { name: 'Dieses Event gibt es nicht mehr' })).toBeVisible();
  });

  test('spätere Funktionen werden nicht als verfügbar dargestellt', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend');
    await expect(page.getByText('kommen mit dem nächsten Arbeitspaket')).toBeVisible();
    for (const name of ['Race Control', 'Leaderboard', 'Rennen starten', 'Urkunden', 'PRO', 'Upgrade']) await expect(page.getByRole('button', { name })).toHaveCount(0);
  });
});

test.describe('Speichern, Neustart, Sicherung', () => {
  test('nach dem Schließen und Öffnen ist alles wieder da', async ({ page, context }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend');
    await trageEin(page, 'Anna');
    await expect(page.locator('.teilnehmerliste li')).toHaveCount(1);
    await page.close();
    const neu = await context.newPage();
    await start(neu);
    await expect(neu.locator('.eventkarte', { hasText: 'Lauftreff-Abend' })).toContainText('1 Teilnehmer');
  });

  test('der Sonnenmodus bleibt nach dem Neuladen eingeschaltet', async ({ page }) => {
    await start(page);
    await page.getByRole('button', { name: 'Sonnenmodus einschalten' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-thema', 'sonne');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(255, 255, 255)');
    await page.reload();
    await expect(page.getByRole('button', { name: 'Sonnenmodus ausschalten' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-thema', 'sonne');
  });

  test('Sicherung speichern, auf einem anderen Gerät laden; vorhandenes Event nur nach Rückfrage ersetzen', async ({ page, browser }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', 'Last One Standing');
    await trageEin(page, 'Anna');
    await trageEin(page, 'Kim', { kind: true });
    await expect(page.locator('.teilnehmerliste li')).toHaveCount(2);
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Sicherung speichern' }).click()]);
    expect(download.suggestedFilename()).toMatch(/^laps-sicherung-lauftreff-abend-\d{4}-\d{2}-\d{2}\.json$/);
    const pfad = await download.path();

    const anderesGeraet = await browser.newContext({ viewport: page.viewportSize()! });
    const p2 = await anderesGeraet.newPage();
    await p2.goto(page.url().split('#')[0]!);
    await expect(p2.getByRole('heading', { name: 'Dein eigener Wettkampftag' })).toBeVisible();
    await p2.locator('input[type=file]').setInputFiles(pfad);
    await expect(p2.getByText('Sicherung geladen: „Lauftreff-Abend“')).toBeVisible();
    const karte = p2.locator('.eventkarte', { hasText: 'Lauftreff-Abend' });
    await expect(karte).toContainText('Last One Standing');
    await expect(karte).toContainText('2 Teilnehmer · davon 1 Kind');

    // dieselbe Sicherung noch einmal: erst Rückfrage
    await p2.locator('input[type=file]').setInputFiles(pfad);
    await expect(p2.getByRole('alertdialog')).toContainText('gibt es auf diesem Gerät schon');
    await p2.getByRole('button', { name: 'Ersetzen' }).click();
    await expect(p2.locator('.eventkarte')).toHaveCount(1);
    await anderesGeraet.close();
  });

  test('eine fremde oder beschädigte Datei wird abgelehnt, nichts ändert sich', async ({ page }) => {
    await start(page);
    const datei = (name: string, text: string) => ({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
    await page.locator('input[type=file]').setInputFiles(datei('urlaub.json', 'kein Backup'));
    await expect(page.getByText('Diese Datei lässt sich nicht lesen.')).toBeVisible();
    await page.locator('input[type=file]').setInputFiles(datei('alt.json', JSON.stringify({ schema: 1, settings: {}, participants: [], race: { rounds: [], dnf: {} } })));
    await expect(page.getByText('Diese Datei ist keine Sicherung von LAPS.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Dein eigener Wettkampftag' })).toBeVisible();
  });
});

test.describe('Ohne Internet', () => {
  test('nach dem ersten Öffnen startet die App offline; Anlegen und Speichern funktionieren weiter', async ({ page, context }) => {
    await start(page);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await legeEventAn(page, 'Vor dem Funkloch');
    await context.setOffline(true);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Meine Events' })).toBeVisible();
    await expect(page.locator('.eventkarte', { hasText: 'Vor dem Funkloch' })).toBeVisible();
    await legeEventAn(page, 'Im Funkloch', 'Pace Up');
    await trageEin(page, 'Anna');
    await expect(page.locator('.teilnehmerliste li')).toContainText('Anna');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Im Funkloch', level: 1 })).toBeVisible();
    await expect(page.locator('.teilnehmerliste li')).toContainText('Anna');
    // Schriften kommen ebenfalls vom Gerät
    expect(await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('800 20px "Barlow Condensed"') && document.fonts.check('600 16px Inter')))).toBe(true);
    await context.setOffline(false);
  });

  test('die App ist installierbar (Name, Symbole, eigenständige Anzeige)', async ({ page }) => {
    await start(page);
    const manifest = await page.evaluate(async () => (await fetch('/manifest.webmanifest')).json());
    expect(manifest).toMatchObject({ name: 'LAPS', short_name: 'LAPS', display: 'standalone', lang: 'de', background_color: '#0B0B0C' });
    expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(['192x192', '512x512', '512x512']);
    await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
  });
});

test.describe('Design-Bausteine', () => {
  test('die Seite zeigt alle Bausteine in beiden Farbmodi, ohne seitliches Scrollen', async ({ page }) => {
    await page.goto('/#/bausteine');
    await expect(page.getByRole('heading', { name: 'LAPS Stil' })).toBeVisible();
    await ohneSeitlichesScrollen(page);
    await touchflaechenGrossGenug(page);
    await page.getByRole('button', { name: 'Sonnenmodus einschalten' }).click();
    await ohneSeitlichesScrollen(page);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--akzent').trim().toUpperCase())).toBe('#C42D00');
  });

  test('Rückfrage und Meldung: die Meldung hält nichts auf, die Rückfrage schließt mit „Abbrechen“', async ({ page }) => {
    await page.goto('/#/bausteine');
    await page.getByRole('button', { name: 'Meldung zeigen' }).click();
    await expect(page.getByText('Anna · Runde 1 · 09:40')).toBeVisible();
    await page.getByRole('button', { name: 'Rückfrage zeigen' }).click(); // trotz sichtbarer Meldung bedienbar
    await expect(page.getByRole('alertdialog')).toContainText('Noch 3 Läufer sind unterwegs.');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Abbrechen' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });
});
