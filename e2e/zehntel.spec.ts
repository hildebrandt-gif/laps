/*
  Zeitauflösung in Zehnteln (Teilpaket 3.5c; Entscheidungen in docs/05 vom 01.01.2027): Classic Race über eine Strecke
  oder Runden und die Stoppuhr zeigen auf Wunsch „0:12,3“ statt „0:12“ – überall gleich. Kurze Strecken (bis 1 km)
  beginnen mit Zehnteln, längere mit Sekunden; umstellen lässt es sich unter „Einstellungen“ → „Optionen“.
  Was gerechnet wird, prüfen tests/neu/zehntel.test.ts und zehntel-anzeige.test.ts; hier geht es um das, was man
  sieht und antippt. Alle Namen sind erfunden.
*/
import type { Page } from '@playwright/test';
import { test, expect, aktion, bisRennenBereit, kachel, korrektur, pruefeAnsicht, starten } from './hilfen';

const reiter = (page: Page, name: 'Leaderboard' | 'Race Control' | 'Einstellungen') => page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name }).click();
const tafel = (page: Page) => page.getByRole('region', { name: 'Leaderboard' });
const zeigt = (page: Page, zeilen: string[]) => expect.poll(() => tafel(page).getByRole('button').allInnerTexts().then(l => l.map(x => x.replace(/\s+/g, ' ').trim()))).toEqual(zeilen);
const schalter = (page: Page) => page.getByRole('switch', { name: 'Zeiten in Zehnteln' });
const strecke = (page: Page) => page.getByRole('textbox', { name: 'Länge der Strecke' });
const setzeStrecke = async (page: Page, km: string, steht: string) => { await strecke(page).fill(km); await strecke(page).press('Enter'); await expect(strecke(page)).toHaveValue(steht); };

test.describe('Zeiten in Zehnteln', () => {
  test('Classic Race über 400 m: Zehntel von der Kachel bis zum Ergebnis; Umstellen fragt nach, sobald es Zeiten gibt', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-04T17:00:00') });
    await bisRennenBereit(page, 'Sprinttag', { teilnehmer: ['Mia', 'Noah', 'Lina'], strecke: p => setzeStrecke(p, '0,4', '400') });
    await page.clock.pauseAt(new Date('2026-12-04T18:00:00'));
    await starten(page);
    await page.clock.fastForward(12_390);
    await kachel(page, 'Mia').click();
    await expect(kachel(page, 'Mia')).toContainText('00:12,3');
    await page.clock.fastForward(40);
    await kachel(page, 'Noah').click();
    await expect(kachel(page, 'Noah')).toContainText('00:12,4');
    await pruefeAnsicht(page);

    // Leaderboard: 12,39 und 12,43 Sekunden sind zwei Plätze – in ganzen Sekunden wären sie gleich
    await reiter(page, 'Leaderboard');
    await zeigt(page, ['1 Mia 01 0:12,3', '2 Noah 02 0:12,4', '– Lina 03 unterwegs']);
    await pruefeAnsicht(page);

    // Einstellungen → Optionen: Der Schalter steht auf „an“ (Vorauswahl für Strecken bis 1 km)
    await reiter(page, 'Einstellungen');
    await expect(schalter(page)).toBeChecked();
    await expect(page.getByText('0:12,3 statt 0:12 · gilt für Anzeige, Wertung, Urkunden und Export. Wie genau die Zeiten sind, hängt von der Erfassung ab.')).toBeVisible();
    await schalter(page).click();
    const frage = page.getByRole('alertdialog', { name: 'Zeitauflösung ändern?' });
    await expect(frage).toContainText('Plätze können sich dadurch ändern, gedruckte Urkunden stimmen dann nicht mehr.');
    await pruefeAnsicht(page);
    // Abbrechen ändert nichts
    await frage.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(frage).toHaveCount(0);
    await expect(schalter(page)).toBeChecked();
    // Umstellen: dieselben Messdaten, jetzt in ganzen Sekunden – beide teilen sich Platz 1
    await schalter(page).click();
    await frage.getByRole('button', { name: 'Umstellen' }).click();
    await expect(schalter(page)).not.toBeChecked();
    await expect(page.getByText('Zeiten stehen jetzt in Sekunden')).toBeVisible();
    await reiter(page, 'Leaderboard');
    await zeigt(page, ['1 Mia 01 0:12', '1 Noah 02 0:12', '– Lina 03 unterwegs']);
    // und zurück: Die Zehntel sind nicht verloren
    await reiter(page, 'Einstellungen');
    await schalter(page).click();
    await frage.getByRole('button', { name: 'Umstellen' }).click();
    await expect(schalter(page)).toBeChecked();
    await reiter(page, 'Leaderboard');
    await zeigt(page, ['1 Mia 01 0:12,3', '2 Noah 02 0:12,4', '– Lina 03 unterwegs']);

    // Korrekturmodus: Zeiten mit Zehntel anzeigen und eingeben
    await reiter(page, 'Race Control');
    await aktion(page, 'Korrekturmodus');
    await expect(korrektur.person(page, 'Mia')).toContainText('im Ziel · 00:12,3');
    await korrektur.waehle(page, 'Mia');
    await expect(page.getByLabel('Zielzeit')).toHaveValue('00:12,3');
    await page.getByLabel('Zielzeit').fill('abc');
    await page.getByRole('button', { name: 'Zeit speichern' }).click();
    await expect(page.getByRole('alert')).toContainText('Bitte eine Zeit wie 0:12,3 eingeben.');
    await page.getByLabel('Zielzeit').fill('12,5');
    await page.getByRole('button', { name: 'Zeit speichern' }).click();
    await expect(korrektur.erfassungen(page).first()).toHaveText(/Ziel\s*00:12,5\s*Korrektur/);
    await pruefeAnsicht(page);
    await korrektur.beenden(page);
    await reiter(page, 'Leaderboard');
    await zeigt(page, ['1 Noah 02 0:12,4', '2 Mia 01 0:12,5', '– Lina 03 unterwegs']);

    // nach dem Rennen nennt auch das Ergebnis die Zeit in Zehnteln
    await reiter(page, 'Race Control');
    await aktion(page, 'Rennen beenden');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Rennen beenden' }).click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await expect(page.getByText('0:12,4').first()).toBeVisible();
    await expect(page.getByText('0:12,5').first()).toBeVisible();
    await pruefeAnsicht(page);
  });

  test('vor dem Start ohne Rückfrage; die Vorauswahl folgt der Strecke, bis man selbst umstellt; bei fester Zeit gibt es keine Zehntel', async ({ page }) => {
    await bisRennenBereit(page, 'Stadtlauf', { teilnehmer: ['Mia', 'Noah'] });
    await reiter(page, 'Einstellungen');
    // 5 km: Sekunden
    await expect(schalter(page)).not.toBeChecked();
    // die Strecke wird kürzer: bis 1 km wählt die App Zehntel, darüber wieder Sekunden
    await setzeStrecke(page, '0,8', '800');
    await expect(schalter(page)).toBeChecked();
    await setzeStrecke(page, '1000', '1'); // unter 1 km steht das Feld in Metern
    await expect(schalter(page)).toBeChecked();
    await setzeStrecke(page, '3', '3');
    await expect(schalter(page)).not.toBeChecked();
    // selbst umstellen: ohne Rückfrage, und die Wahl bleibt, auch wenn sich die Strecke ändert
    await schalter(page).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(schalter(page)).toBeChecked();
    await expect(page.getByText('Zeiten stehen jetzt in Zehnteln')).toBeVisible();
    await setzeStrecke(page, '10', '10');
    await expect(schalter(page)).toBeChecked();
    await pruefeAnsicht(page);
    // feste Zeit: Gewertet werden Runden, den Schalter gibt es dort nicht
    await page.getByRole('radio', { name: 'Feste Zeit' }).click();
    await expect(page.getByRole('textbox', { name: 'Laufzeit' })).toBeVisible();
    await expect(schalter(page)).toHaveCount(0);
  });

  test('Proberennen: Classic Race (1 km) und Stoppuhr (400 m) zeigen Zehntel, Pace Up bleibt bei Sekunden und hat den Schalter nicht', async ({ page }) => {
    await page.goto('/?probe=classic-race');
    await expect(page.getByText('Startbereit', { exact: true }).first()).toBeVisible();
    await reiter(page, 'Einstellungen');
    await expect(schalter(page)).toBeChecked();

    await page.goto('/?probe=stoppuhr');
    await expect(page.getByRole('region', { name: 'Proberennen' })).toContainText('Stoppuhr');
    await reiter(page, 'Einstellungen');
    await expect(schalter(page)).toBeChecked();
    await expect(page.getByText('0:12,3 statt 0:12 · gilt für Anzeige und Export. Wie genau die Zeiten sind, hängt von der Erfassung ab.')).toBeVisible();
    // die Stoppuhr hat keine Plätze: Die Rückfrage nennt Bestzeiten und Durchschnitt
    await reiter(page, 'Race Control');
    await starten(page);
    await expect(kachel(page, 'Mia')).toBeVisible({ timeout: 10_000 });
    await kachel(page, 'Mia').click();
    await expect(kachel(page, 'Mia')).toContainText(/1 Runde/);
    await reiter(page, 'Einstellungen');
    await schalter(page).click();
    const frage = page.getByRole('alertdialog', { name: 'Zeitauflösung ändern?' });
    await expect(frage).toContainText('Bestzeiten und Durchschnitt werden neu berechnet, gespeicherte Excel-Dateien stimmen dann nicht mehr.');
    await frage.getByRole('button', { name: 'Umstellen' }).click();
    await expect(schalter(page)).not.toBeChecked();

    await page.goto('/?probe=pace-up');
    await page.getByRole('alertdialog', { name: 'Proberennen neu starten?' }).getByRole('button', { name: 'Neu starten' }).click();
    await expect(page.getByRole('region', { name: 'Proberennen' })).toContainText('Pace Up');
    await reiter(page, 'Einstellungen');
    await expect(page.getByRole('switch', { name: 'Töne' })).toBeVisible();
    await expect(schalter(page)).toHaveCount(0);
  });
});
