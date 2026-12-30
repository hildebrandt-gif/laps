/*
  Direktlink ins Proberennen (design/AENDERUNGEN.md, „Direktlink ins Proberennen (App)“): Die Webseite öffnet die App
  mit „?probe“ (Auswahl des Proberennens); „?probe=classic-race“, „?probe=pace-up“, „?probe=pace-race“ und „?probe=last-one-standing“ starten sofort
  das Format. Geprüft wird auch der allererste Aufruf auf einem Gerät, das die App noch nie geladen hat (jeder Test
  beginnt so), die bereinigte Adresse, die Rückfrage bei einem laufenden Proberennen und dass eigene Events bleiben.
  Was die Adresse bedeutet, prüft tests/neu/direktlink.test.ts.
*/
import type { Page } from '@playwright/test';
import { test, expect, bisRennenBereit, ERSTER_START, kachel, karte, legeEventAn, pruefeAnsicht, start, starten, zuMeineEvents } from './hilfen';

const leiste = (page: Page) => page.getByRole('region', { name: 'Proberennen' });
const adresse = (page: Page) => page.evaluate(() => ({ weg: location.pathname, zusatz: location.search, ansicht: location.hash }));
const LAEUFER = ['Mia', 'Noah', 'Lina', 'Paul', 'Ella', 'Finn'];
/** Das Proberennen starten und die erste Person antippen: Ab jetzt „läuft“ es. */
async function laeuftMitMia(page: Page) {
  await starten(page);
  await expect(kachel(page, 'Mia')).toBeVisible({ timeout: 10_000 });
  await kachel(page, 'Mia').click();
  await expect(kachel(page, 'Mia')).toContainText('✓');
  await expect(page.locator('html[data-speichert]')).toHaveCount(0);
}

test.describe('Direktlink ins Proberennen', () => {
  test('allererster Aufruf mit „?probe=pace-up“: Die App lädt und steht sofort im Proberennen; der Zusatz ist aus der Adresse, Neuladen startet nicht erneut', async ({ page }) => {
    await page.goto('/?probe=pace-up');
    await expect(leiste(page)).toContainText('Proberennen · Pace Up');
    await expect(page.getByText('Startbereit', { exact: true }).first()).toBeVisible();
    for (const name of LAEUFER) await expect(page.getByRole('button', { name: `${name}: am Start` })).toBeVisible();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    const da = await adresse(page);
    expect(da).toMatchObject({ weg: '/', zusatz: '' });
    expect(da.ansicht).toMatch(/^#\/event\/.+/);
    await pruefeAnsicht(page);

    // Neuladen: dasselbe Proberennen, mit dem, was schon erfasst ist – kein neuer Start
    await laeuftMitMia(page);
    await page.reload();
    await expect(leiste(page)).toContainText('Proberennen · Pace Up');
    await expect(kachel(page, 'Mia')).toContainText('✓');
    expect(await adresse(page)).toEqual(da);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);

    // es zählt nicht als Event: „Meine Events“ ist weiter leer
    await page.goto('/#/');
    await expect(page.getByRole('heading', { name: ERSTER_START })).toBeVisible();
  });

  for (const [wert, name] of [['classic-race', 'Classic Race'], ['pace-race', 'Pace Race'], ['PACE-UP', 'Pace Up'], ['last-one-standing', 'Last One Standing'], ['schaetzlauf', 'Schätzlauf'], ['spendenlauf', 'Spendenlauf']] as const) {
    test(`„?probe=${wert}“ startet sofort ein Proberennen im Format ${name}`, async ({ page }) => {
      await page.goto(`/?probe=${wert}`);
      await expect(leiste(page)).toContainText(`Proberennen · ${name}`);
      for (const laeufer of LAEUFER) await expect(page.getByRole('button', { name: `${laeufer}: am Start` })).toBeVisible();
      expect((await adresse(page)).zusatz).toBe('');
    });
  }

  test('„?probe=stoppuhr“ startet sofort ein Proberennen mit der Stoppuhr: alle stehen bereit', async ({ page }) => {
    await page.goto('/?probe=stoppuhr');
    await expect(leiste(page)).toContainText('Proberennen · Stoppuhr');
    await expect(page.getByText('Stoppuhr · Runden à 400 m').first()).toBeVisible();
    for (const laeufer of LAEUFER) await expect(page.getByText(laeufer, { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Stoppuhr\s*Starten/ })).toBeVisible();
    expect((await adresse(page)).zusatz).toBe('');
  });

  test('„?probe“ öffnet beim allerersten Aufruf die Auswahl des Proberennens; „Abbrechen“ lässt die App, wie sie ist', async ({ page }) => {
    await page.goto('/?probe');
    const wahl = page.getByRole('alertdialog', { name: 'Proberennen' });
    await expect(wahl.getByRole('button')).toHaveText([/Pace Up/, /Classic Race/, /Pace Race/, /Last One Standing/, /Schätzlauf/, /Spendenlauf/, /Stoppuhr/, 'Abbrechen']);
    await expect(page.getByRole('heading', { name: ERSTER_START })).toBeVisible(); // dahinter: der erste Start
    expect(await adresse(page)).toMatchObject({ weg: '/', zusatz: '' });
    await pruefeAnsicht(page);
    await wahl.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(wahl).toHaveCount(0);
    await expect(page.getByRole('heading', { name: ERSTER_START })).toBeVisible();
    // Neuladen öffnet die Auswahl nicht noch einmal
    await page.reload();
    await expect(page.getByRole('heading', { name: ERSTER_START })).toBeVisible();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);

    await page.goto('/?probe=');
    await page.getByRole('alertdialog', { name: 'Proberennen' }).getByRole('button', { name: /Pace Race/ }).click();
    await expect(leiste(page)).toContainText('Proberennen · Pace Race');
  });

  test('ein unbekannter Wert öffnet einfach die App', async ({ page }) => {
    for (const wert of ['marathon', 'klassisch', 'staffel']) {
      await page.goto(`/?probe=${wert}`);
      await expect(page.getByRole('heading', { name: ERSTER_START })).toBeVisible();
      await expect(page.getByRole('alertdialog')).toHaveCount(0);
      await expect(leiste(page)).toHaveCount(0);
      expect(await adresse(page)).toMatchObject({ weg: '/', zusatz: '' });
    }
  });

  test('läuft schon ein Proberennen, fragt die App: „Laufendes fortsetzen“ behält es, „Neu starten“ ersetzt es', async ({ page }) => {
    await page.goto('/?probe=pace-up');
    await expect(leiste(page)).toContainText('Proberennen · Pace Up');
    await laeuftMitMia(page);

    await page.goto('/?probe=classic-race');
    const frage = page.getByRole('alertdialog', { name: 'Proberennen neu starten?' });
    await expect(frage).toContainText('Es läuft schon ein Proberennen (Pace Up). Soll ein neues mit Classic Race gestartet werden? Die Zeiten des laufenden Proberennens gehen dabei verloren.');
    await expect(frage.getByRole('button')).toHaveText(['Laufendes fortsetzen', 'Neu starten']);
    expect((await adresse(page)).zusatz).toBe('');
    await pruefeAnsicht(page);
    await frage.getByRole('button', { name: 'Laufendes fortsetzen' }).click();
    await expect(leiste(page)).toContainText('Proberennen · Pace Up');
    await expect(kachel(page, 'Mia')).toContainText('✓');

    // dasselbe Format noch einmal: gefragt wird auch dann; Schließen des Fensters behält das laufende
    await page.goto('/?probe=pace-up');
    await expect(frage).toContainText('Es läuft schon ein Proberennen (Pace Up). Soll es neu gestartet werden?');
    await expect(frage).toBeFocused(); // erst dann hört das Fenster auf die Taste
    await page.keyboard.press('Escape');
    await expect(leiste(page)).toContainText('Proberennen · Pace Up');
    await expect(kachel(page, 'Mia')).toContainText('✓');

    await page.goto('/?probe=classic-race');
    await frage.getByRole('button', { name: 'Neu starten' }).click();
    await expect(leiste(page)).toContainText('Proberennen · Classic Race');
    await expect(page.getByRole('button', { name: 'Mia: am Start' })).toBeVisible();

    // ein Proberennen, das noch nicht gestartet ist, wird ohne Rückfrage ersetzt
    await page.goto('/?probe=pace-race');
    await expect(leiste(page)).toContainText('Proberennen · Pace Race');
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('eigene Events bleiben unberührt – auch ein eigenes Rennen, das gerade läuft', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Vereinslauf', { teilnehmer: ['Anna', 'Ben'] });
    await bisRennenBereit(page, 'Lauftreff', { teilnehmer: ['Cleo', 'Dana', 'Emil'] });
    await starten(page);
    await kachel(page, 'Cleo').click();
    await expect(kachel(page, 'Cleo')).toContainText('✓');
    await expect(page.locator('html[data-speichert]')).toHaveCount(0);

    // Der Link führt ins Proberennen, nicht von selbst zurück ins laufende eigene Rennen
    await page.goto('/?probe=pace-up');
    await expect(leiste(page)).toContainText('Proberennen · Pace Up');
    await expect(page.getByRole('button', { name: 'Mia: am Start' })).toBeVisible();
    await laeuftMitMia(page);

    await zuMeineEvents(page);
    await expect(page.locator('.me-karte')).toHaveCount(2); // die zwei eigenen Events, kein Proberennen
    await expect(karte(page, 'Lauftreff')).toContainText('3 Teilnehmer');
    await expect(karte(page, 'Vereinslauf')).toContainText('2 Teilnehmer');
    await expect(page.getByText('Proberennen', { exact: true })).toHaveCount(0);
    await karte(page, 'Lauftreff').locator('a.me-karte-knopf').first().click(); // zurück in die Rennleitung des eigenen Rennens
    await expect(leiste(page)).toHaveCount(0);
    await expect(kachel(page, 'Cleo')).toContainText('✓');
    for (const name of ['Dana', 'Emil']) await expect(kachel(page, name)).toBeVisible();

    // mit eigenen Events öffnet „?probe“ die Auswahl über „Meine Events“
    await page.goto('/?probe');
    await expect(page.getByRole('alertdialog', { name: 'Proberennen' })).toBeVisible();
  });

  test('ohne Netz, wenn die App schon auf dem Gerät liegt: Der Link startet das Proberennen vom Gerät', async ({ page, context }) => {
    await start(page);
    await expect(page.getByRole('status').filter({ hasText: 'Offline bereit' })).toBeVisible({ timeout: 20_000 });
    await context.setOffline(true);
    await page.goto('/?probe=classic-race');
    await expect(leiste(page)).toContainText('Proberennen · Classic Race');
    expect((await adresse(page)).zusatz).toBe('');
    await context.setOffline(false);
  });
});
