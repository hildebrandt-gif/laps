/*
  Browser-Tests für Startnummern und Urkunden (Paket 2.5): Vorschau, Auswahl von Format und QR-Größe, Druckauftrag.
  Das Druckfenster des Geräts öffnet der Test nicht; er prüft, welche Bögen im Moment des Druckens bereitstehen.
  Wie der Ausdruck auf Papier aussieht, zeigt nur der Gerätetest. Nur erfundene Namen.
*/
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { bisRennenBereit, kachel, legeEventAn, pruefeAnsicht, start, starten } from './hilfen';

interface Auftrag { boegen: number; blaetter: number; seite: string; namen: string[]; codes: string[] }
/** Merkt sich jeden Druckauftrag: Zahl der Bögen und Blätter, Papierformat, Namen und QR-Codes auf den Blättern. */
async function merkeDruck(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __druck: unknown[] };
    w.__druck = [];
    window.print = () => {
      const bereich = document.querySelector('.dr-druck');
      w.__druck.push({
        boegen: bereich?.querySelectorAll('.dr-bogen').length ?? 0,
        blaetter: bereich?.querySelectorAll('.dr-sn, .dr-ur').length ?? 0,
        seite: /size: A4 (\w+)/.exec(bereich?.querySelector('style')?.textContent ?? '')?.[1] ?? '',
        namen: [...(bereich?.querySelectorAll('.dr-sn-name, .dr-ur-name') ?? [])].map(el => el.textContent ?? ''),
        codes: [...(bereich?.querySelectorAll('.dr-sn-code svg') ?? [])].map(el => el.getAttribute('aria-label') ?? '')
      });
    };
  });
}
const auftraege = (page: Page) => page.evaluate(() => (window as unknown as { __druck: Auftrag[] }).__druck);

test.describe('Startnummern drucken', () => {
  test('Vorschau mit echtem QR-Code, Format und QR-Größe wählbar; „Alle“ druckt zwei pro A4-Blatt, „Nur diese“ eine', async ({ page }) => {
    await merkeDruck(page);
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana', 'Emil'] });
    await page.getByRole('link', { name: /Startnummern drucken/ }).click();

    const vorschau = page.getByRole('img', { name: 'Startnummern drucken' });
    await expect(vorschau).toContainText('Anna');
    await expect(vorschau).toContainText('Lauftreff-Abend');
    await expect(vorschau.getByRole('img', { name: 'QR-Code LAPS001, 5 cm' })).toBeVisible();
    await expect(page.getByText('Startnummer · Vorschau · A5 quer')).toBeVisible();
    await expect(page.getByText('1 von 5')).toBeVisible();
    for (const spaeter of ['Nur neue drucken', 'QR-Karten', 'QR-Etiketten', 'Schlicht', 'Mit Logo']) await expect(page.getByText(spaeter)).toHaveCount(0);
    await pruefeAnsicht(page);

    await page.getByRole('button', { name: 'Nächste Person' }).click();
    await expect(vorschau).toContainText('Ben');
    await expect(vorschau.getByRole('img', { name: 'QR-Code LAPS002, 5 cm' })).toBeVisible();

    // A5 quer: zwei pro A4-Blatt
    await page.getByRole('button', { name: 'Alle 5 Startnummern · 3 Blatt A4' }).click();
    await expect.poll(() => auftraege(page)).toHaveLength(1);
    expect((await auftraege(page))[0]).toMatchObject({ boegen: 3, blaetter: 5, seite: 'portrait', namen: ['Anna', 'Ben', 'Cleo', 'Dana', 'Emil'] });
    expect((await auftraege(page))[0]!.codes[4]).toBe('QR-Code LAPS005, 5 cm');

    // A6 für Kinder: vier pro Blatt, nur 4 cm; A4: eine pro Blatt, auch 6 cm
    await page.getByRole('radio', { name: /A6/ }).click();
    await expect(page.getByRole('radio', { name: /4 cm/ })).toBeChecked();
    await expect(page.getByRole('radio', { name: /5 cm/ })).toBeDisabled();
    await page.getByRole('button', { name: 'Alle 5 Startnummern · 2 Blatt A4' }).click();
    await expect.poll(() => auftraege(page)).toHaveLength(2);
    expect((await auftraege(page))[1]).toMatchObject({ boegen: 2, blaetter: 5, seite: 'landscape' });
    await page.getByRole('radio', { name: /^A4/ }).click();
    await page.getByRole('radio', { name: /6 cm/ }).click();
    await expect(vorschau.getByRole('img', { name: 'QR-Code LAPS002, 6 cm' })).toBeVisible();
    await page.getByRole('button', { name: 'Nur diese' }).click();
    await expect.poll(() => auftraege(page)).toHaveLength(3);
    expect((await auftraege(page))[2]).toMatchObject({ boegen: 1, blaetter: 1, seite: 'landscape', namen: ['Ben'] });
    await pruefeAnsicht(page);
  });

  test('ohne Teilnehmer gibt es nichts zu drucken', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Leeres Event');
    await page.getByRole('link', { name: /Zum Start/ }).click();
    await page.goto(page.url() + '/startnummern');
    await expect(page.getByText('Noch niemand eingetragen.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Alle 0 Startnummern/ })).toBeDisabled();
  });
});

test.describe('Urkunden drucken', () => {
  test('nach dem Rennen: Vorschau je Person, Platz nur für die Plätze 1 bis 3, „Alle Urkunden“ als eine Datei', async ({ page }) => {
    await merkeDruck(page);
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    await starten(page);
    for (const name of ['Ben', 'Anna', 'Dana', 'Cleo']) { await page.clock.fastForward(60_000); await kachel(page, name).click(); }
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();

    const vorschau = page.getByRole('img', { name: 'Urkunden drucken' });
    await expect(vorschau).toContainText('Ben');
    await expect(vorschau).toContainText('1.');
    await expect(vorschau).toContainText('Gesamtwertung');
    await expect(vorschau).toContainText('Zielzeit');
    await expect(page.getByText('1 von 4 · Platz 1')).toBeVisible();
    await expect(page.getByText('Regelkarte')).toHaveCount(0);
    await pruefeAnsicht(page);
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Nächste Person' }).click();
    await expect(vorschau).toContainText('Cleo');
    await expect(vorschau).not.toContainText('Gesamtwertung'); // Platz 4: keine Platzierung auf der Urkunde
    await expect(page.getByText('4 von 4 · Platz 4')).toBeVisible();

    await page.getByRole('button', { name: 'Alle 4 Urkunden · eine PDF' }).click();
    await expect.poll(() => auftraege(page)).toHaveLength(1);
    expect((await auftraege(page))[0]).toMatchObject({ boegen: 4, blaetter: 4, seite: 'landscape', namen: ['Ben', 'Anna', 'Dana', 'Cleo'] });
    await page.getByRole('button', { name: 'Diese Urkunde' }).click();
    await expect.poll(() => auftraege(page)).toHaveLength(2);
    expect((await auftraege(page))[1]).toMatchObject({ boegen: 1, namen: ['Cleo'] });

    // aus den Läufer-Details direkt zur Urkunde dieser Person
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Leaderboard' }).click();
    await page.getByRole('button', { name: 'Ganzen Endstand ansehen ›' }).click();
    await page.getByRole('region', { name: 'Leaderboard' }).getByRole('button', { name: /Dana/ }).click();
    await page.getByRole('dialog', { name: 'Dana' }).getByRole('link', { name: 'Urkunde' }).click();
    await expect(page.getByRole('img', { name: 'Urkunden drucken' })).toContainText('Dana');
  });

  test('vor dem Ende des Rennens gibt es noch keine Urkunden', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben'] });
    await starten(page);
    await kachel(page, 'Anna').click();
    await page.goto(page.url() + '/urkunden');
    await expect(page.getByText('Urkunden gibt es nach dem Ende des Rennens.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Urkunde/ }).first()).toBeDisabled();
  });
});
