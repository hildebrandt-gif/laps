/*
  Browser-Tests für Wertungsgruppen und Geschlecht (Teilpaket 3.2): Angaben je Person im Assistenten, in den
  Event-Einstellungen und bei der Nachmeldung; Kasten „Wertungsgruppen“ (anlegen, umbenennen, löschen); nach dem Rennen
  jede Wertung mit eigenem Podest, Urkunde mit den Plätzen der eigenen Wertungen, Excel-Datei mit den Angaben.
  Nur erfundene Namen. Wo Zeit vergehen muss, stellt der Test die Uhr des Browsers vor.
*/
import ExcelJS from 'exceljs';
import { test, expect } from './hilfen';
import type { Page } from '@playwright/test';
import { aktion, bisRennenBereit, kachel, legeEventAn, neuLaden, pruefeAnsicht, start, starten, zumEvent } from './hilfen';

const geschlecht = (page: Page, name: string) => page.getByLabel(`Geschlecht von ${name}`, { exact: true });
const gruppe = (page: Page, name: string) => page.getByLabel(`Wertungsgruppe von ${name}`, { exact: true });
const gewaehlt = (wahl: ReturnType<typeof gruppe>) => wahl.locator('option:checked');
const kasten = (page: Page) => page.getByRole('list', { name: 'Wertungsgruppen dieses Events' }).getByRole('listitem');
const schalter = (page: Page) => page.getByRole('switch', { name: 'Wertungsgruppen' });
const kastenText = async (page: Page) => (await kasten(page).allInnerTexts()).map(x => x.replace(/\s+/g, ' ').replace(' ✕', '').trim());

test.describe('Wertungsgruppen und Geschlecht', () => {
  test('Assistent: Geschlecht und Wertungsgruppe je Person; Gruppen anlegen, umbenennen und löschen; ausschalten löscht nichts', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben', 'Cleo'], bis: 3 });
    // ohne den Schalter steht nichts davon da
    await expect(geschlecht(page, 'Anna')).toHaveCount(0);
    await expect(page.getByRole('button', { name: '+ Neue Gruppe', exact: true })).toHaveCount(0);
    await schalter(page).click();
    await expect(geschlecht(page, 'Anna').locator('option')).toHaveText(['–', 'weiblich', 'männlich', 'divers']);
    await expect(gruppe(page, 'Anna').locator('option')).toHaveText(['keine', '+ Neue Gruppe …']);

    // Gruppe im Kasten anlegen: Das Feld hat den Fokus und behält ihn beim Tippen
    await page.getByRole('button', { name: '+ Neue Gruppe', exact: true }).click();
    const fenster = page.getByRole('alertdialog', { name: 'Neue Wertungsgruppe' });
    await expect(fenster.getByLabel('Name der Gruppe', { exact: true })).toBeFocused();
    await expect(fenster.getByRole('button', { name: 'Anlegen' })).toBeDisabled();
    await page.keyboard.type('Jugend');
    await expect(fenster.getByLabel('Name der Gruppe', { exact: true })).toHaveValue('Jugend');
    await page.keyboard.press('Enter');
    await expect(page.getByText('Gruppe „Jugend“ angelegt')).toBeVisible();
    await expect(fenster).toHaveCount(0);
    await expect.poll(() => kastenText(page)).toEqual(['Jugend 0 Personen']);

    // Person eintragen; aus der Zeile heraus eine neue Gruppe anlegen – die Person steht gleich darin
    await gruppe(page, 'Anna').selectOption({ label: 'Jugend' });
    await geschlecht(page, 'Anna').selectOption({ label: 'weiblich' });
    await gruppe(page, 'Ben').selectOption({ label: '+ Neue Gruppe …' });
    await fenster.getByLabel('Name der Gruppe', { exact: true }).fill('Team Blau');
    await fenster.getByRole('button', { name: 'Anlegen' }).click();
    await expect(gewaehlt(gruppe(page, 'Ben'))).toHaveText('Team Blau');
    await expect.poll(() => kastenText(page)).toEqual(['Jugend 1 Person', 'Team Blau 1 Person']);

    // ein Name, den es als Wertung schon gibt, wird nicht angenommen (auch nicht „Damen“)
    await page.getByRole('button', { name: '+ Neue Gruppe', exact: true }).click();
    for (const name of ['jugend', 'Damen']) {
      await fenster.getByLabel('Name der Gruppe', { exact: true }).fill(name);
      await fenster.getByRole('button', { name: 'Anlegen' }).click();
      await expect(page.getByText('Diesen Namen gibt es schon als Wertung.').last()).toBeVisible();
      await expect(fenster).toBeVisible();
    }
    await fenster.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(kasten(page)).toHaveCount(2);

    // umbenennen: Name antippen; die Person bleibt in der Gruppe
    await page.getByRole('button', { name: 'Gruppe Jugend umbenennen' }).click();
    await page.getByLabel('Name der Gruppe Jugend', { exact: true }).fill('U18');
    await page.keyboard.press('Enter');
    await expect(gewaehlt(gruppe(page, 'Anna'))).toHaveText('U18');
    await expect.poll(() => kastenText(page)).toEqual(['U18 1 Person', 'Team Blau 1 Person']);
    await pruefeAnsicht(page);

    // löschen nur nach Rückfrage; die Person steht danach auf „keine“
    await page.getByRole('button', { name: 'Gruppe Team Blau löschen' }).click();
    const frage = page.getByRole('alertdialog', { name: 'Gruppe „Team Blau“ löschen?' });
    await expect(frage).toContainText('1 Person steht danach auf „keine“.');
    await frage.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(kasten(page)).toHaveCount(2);
    await page.getByRole('button', { name: 'Gruppe Team Blau löschen' }).click();
    await frage.getByRole('button', { name: 'Gruppe löschen' }).click();
    await expect(page.getByText('Gruppe „Team Blau“ gelöscht')).toBeVisible();
    await expect(gewaehlt(gruppe(page, 'Ben'))).toHaveText('keine');
    await expect.poll(() => kastenText(page)).toEqual(['U18 1 Person']);

    // ausschalten blendet alles aus, löscht aber nichts
    await schalter(page).click();
    await expect(geschlecht(page, 'Anna')).toHaveCount(0);
    await expect(kasten(page)).toHaveCount(0);
    await schalter(page).click();
    await expect(geschlecht(page, 'Anna')).toHaveValue('w');
    await expect(gewaehlt(gruppe(page, 'Anna'))).toHaveText('U18');
  });

  test('Event-Einstellungen: die Angaben stehen in der zweiten Zeile, der Kasten darüber; alles bleibt nach dem Neuladen', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: [{ name: 'Anna', geschlecht: 'weiblich', gruppe: 'Jugend' }, { name: 'Ben', geschlecht: 'männlich' }, 'Cleo'] });
    await zumEvent(page, 'Lauftreff-Abend');
    await expect(schalter(page)).toBeChecked();
    await expect(geschlecht(page, 'Anna')).toHaveValue('w');
    await expect(gewaehlt(gruppe(page, 'Anna'))).toHaveText('Jugend');
    await expect(geschlecht(page, 'Ben')).toHaveValue('m');
    await geschlecht(page, 'Cleo').selectOption({ label: 'divers' });
    await gruppe(page, 'Cleo').selectOption({ label: 'Jugend' });
    await expect.poll(() => kastenText(page)).toEqual(['Jugend 2 Personen']);
    await page.getByRole('button', { name: 'Cleo: Kind' }).click();
    await pruefeAnsicht(page);
    await neuLaden(page);
    await expect(geschlecht(page, 'Cleo')).toHaveValue('d');
    await expect(gewaehlt(gruppe(page, 'Cleo'))).toHaveText('Jugend');
    await expect(page.getByRole('button', { name: 'Cleo: Kind' })).toHaveAttribute('aria-pressed', 'true');
    // Angabe zurücknehmen
    await geschlecht(page, 'Ben').selectOption({ index: 0 });
    await gruppe(page, 'Anna').selectOption({ label: 'keine' });
    await expect.poll(() => kastenText(page)).toEqual(['Jugend 1 Person']);
    await schalter(page).click();
    await expect(geschlecht(page, 'Anna')).toHaveCount(0);
    await expect(kasten(page)).toHaveCount(0);
  });

  test('ein ganzes Rennen: Nachmeldung mit Angaben, jede Wertung mit eigenem Podest, Urkunde und Excel-Datei', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Lauftreff-Abend', {
      teilnehmer: [
        { name: 'Anna', geschlecht: 'weiblich', gruppe: 'Jugend' }, { name: 'Ben', geschlecht: 'männlich', gruppe: 'Team Blau' },
        { name: 'Cleo', geschlecht: 'weiblich', gruppe: 'Team Blau' }, { name: 'Dana', geschlecht: 'divers' },
        { name: 'Emil', geschlecht: 'männlich', gruppe: 'Jugend' }, 'Finn'
      ]
    });
    await starten(page);

    // Nachmeldung: Geschlecht und Wertungsgruppe gleich mit eintragen
    await aktion(page, 'Teilnehmer nachmelden');
    const nm = page.getByRole('dialog');
    await nm.getByLabel('Name', { exact: true }).fill('Gina');
    await nm.getByLabel('Geschlecht', { exact: true }).selectOption({ label: 'weiblich' });
    await expect(nm.getByLabel('Wertungsgruppe', { exact: true }).locator('option')).toHaveText(['keine', 'Jugend', 'Team Blau']);
    await nm.getByLabel('Wertungsgruppe', { exact: true }).selectOption({ label: 'Jugend' });
    await pruefeAnsicht(page);
    await nm.getByRole('button', { name: 'Gina hinzufügen' }).click();
    await expect(kachel(page, 'Gina')).toBeVisible();

    // Zieleinlauf: Ben, Anna, Cleo, Emil, Gina, Dana, Finn
    await page.clock.fastForward(600_000);
    for (const name of ['Ben', 'Anna', 'Cleo', 'Emil', 'Gina', 'Dana', 'Finn']) { await page.clock.fastForward(30_000); await kachel(page, name).click(); }
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Leaderboard' }).click();

    // Auswahl der Wertung: Gesamt, dann jede Wertung, zu der es Angaben gibt (kein Kind → keine Kids-Wertung)
    const wertung = page.locator('.lb-wertung-liste select');
    await expect(wertung.locator('option')).toHaveText(['Gesamt', 'Damen', 'Herren', 'Divers', 'Jugend', 'Team Blau']);
    await expect(page.getByRole('heading', { name: 'Ben gewinnt!' })).toBeVisible();
    const podest = page.getByRole('list', { name: 'Podest' });
    const platz = (n: number) => podest.getByRole('listitem', { name: `Platz ${n}` });
    await pruefeAnsicht(page);

    await wertung.selectOption({ label: 'Jugend' });
    await expect(page.getByRole('heading', { name: 'Anna gewinnt!' })).toBeVisible();
    await expect(platz(2)).toContainText('Emil');
    await expect(platz(3)).toContainText('Gina'); // nachgemeldet und gleich in der Gruppe
    await expect(page.getByRole('link', { name: 'Urkunden drucken' })).toHaveAttribute('href', /urkunden\/wertung\/gruppe-/);
    await wertung.selectOption({ label: 'Damen' });
    await expect(page.getByRole('heading', { name: 'Anna gewinnt!' })).toBeVisible();
    await expect(platz(2)).toContainText('Cleo');
    await expect(platz(3)).toContainText('Gina');
    await wertung.selectOption({ label: 'Divers' });
    await expect(page.getByRole('heading', { name: 'Dana gewinnt!' })).toBeVisible();
    await expect(podest.getByRole('listitem')).toHaveCount(1);
    await pruefeAnsicht(page);

    // die Auswahl gilt auch im Endstand: nur die Gruppe, mit eigenen Plätzen
    await wertung.selectOption({ label: 'Team Blau' });
    await page.getByRole('button', { name: 'Ganzen Endstand ansehen ›' }).click();
    const tafel = page.getByRole('region', { name: 'Leaderboard' });
    await expect(tafel.getByRole('button')).toHaveCount(2);
    await expect(tafel.getByRole('button', { name: /Ben/ }).locator('.lb-platz')).toHaveText('1');
    await expect(tafel.getByRole('button', { name: /Cleo/ }).locator('.lb-platz')).toHaveText('2');
    await pruefeAnsicht(page);

    // Urkunden der gewählten Wertung: Gesamtplatz groß, darunter je eine Zeile für Platz 1 bis 3 in den eigenen Wertungen
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    const vorschau = page.getByRole('img', { name: 'Urkunden drucken' });
    await expect(page.getByText('Nur die Urkunden der Wertung „Team Blau“')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Alle 2 Urkunden · eine PDF' })).toBeVisible();
    await expect(vorschau).toContainText('Ben');
    await expect(vorschau).toContainText('Gesamtwertung');
    await expect(vorschau).toContainText('Herren-Wertung: 1. Platz');
    await expect(vorschau).toContainText('Wertung Team Blau: 1. Platz');
    await pruefeAnsicht(page);
    await page.goBack();

    // Excel-Datei: Geschlecht und Wertungsgruppe hinter dem Namen, am Ende der Platz in jeder Wertung
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
    const laden = page.waitForEvent('download');
    await page.getByRole('button', { name: /^Ergebnisliste exportieren/ }).click();
    const buch = new ExcelJS.Workbook();
    await buch.xlsx.readFile(await (await laden).path());
    const blatt = buch.worksheets[0]!;
    const zeile = (r: number) => Array.from({ length: blatt.columnCount }, (_, i) => blatt.getRow(r).getCell(i + 1).value ?? ''); // leere Zellen als ''
    expect(zeile(2).slice(0, 5)).toEqual(['Platz', 'Name', 'Geschlecht', 'Wertungsgruppe', 'Startnummer']);
    expect(zeile(2).slice(-5)).toEqual(['Platz Damen', 'Platz Herren', 'Platz Divers', 'Platz Jugend', 'Platz Team Blau']);
    expect([...zeile(3).slice(0, 4), ...zeile(3).slice(-5)]).toEqual([1, 'Ben', 'männlich', 'Team Blau', '', 1, '', '', 1]);
    expect([...zeile(7).slice(0, 4), ...zeile(7).slice(-5)]).toEqual([5, 'Gina', 'weiblich', 'Jugend', 3, '', '', 3, '']);
  });
});
