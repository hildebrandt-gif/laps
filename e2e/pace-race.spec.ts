/*
  Pace Race, das dritte Format der Beta (Teilpaket 2.8, design/AENDERUNGEN.md „Pace Race für die Beta“).
  Teil 1 · Anlegen: Kachel und Anleitung im Assistenten, Schritt 2 mit drei Feldern und der Vorschau „So wird das Limit
  kürzer“, Optionen mit den festen Regeln, Event-Einstellungen, Proberennen, Erster Start.
  Überall, wo ein Limit steht, steht das nötige Tempo in min/km dabei.
*/
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { bisRennenBereit, legeEventAn, neuLaden, pruefeAnsicht, start, starten, trageEin, zuMeineEvents } from './hilfen';

const feld = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
const tippe = async (page: Page, name: string, wert: string) => { await feld(page, name).fill(wert); await feld(page, name).press('Enter'); };
const verlauf = (page: Page) => page.getByRole('list', { name: 'So wird das Limit kürzer' });
const limits = (page: Page) => verlauf(page).locator('.sr-verlauf-limit');
const tempi = (page: Page) => verlauf(page).locator('.sr-verlauf-pace');

test.describe('Pace Race anlegen', () => {
  test('Schritt 1: dritte Kachel mit Kurzregel und Stichworten; „So funktioniert’s“ erklärt Limit, Ausscheiden und Wertung', async ({ page }) => {
    await start(page);
    await page.getByRole('link', { name: 'Erstes Event anlegen' }).click();
    const kachel = page.getByRole('radio', { name: /Pace Race/ });
    await expect(kachel).toContainText('Das Zeitlimit wird jede Runde kürzer. Wer es nicht schafft, ist raus.');
    await expect(kachel).toContainText('Zeitlimit · Ausscheiden · für Fitte');
    await expect(page.getByText('In der Beta gibt es drei Formate.')).toBeVisible();
    // Last One Standing bleibt angekündigt, nicht wählbar
    await expect(page.getByRole('radio', { name: /Last One Standing/ })).toHaveCount(0);

    await page.getByRole('button', { name: 'Regeln zu Pace Race' }).click();
    const fenster = page.getByRole('dialog', { name: 'Pace Race' });
    await expect(fenster).toContainText('Alle laufen dieselbe Runde immer wieder. Das Zeitlimit wird jede Runde kürzer, bis nur noch eine Person übrig ist.');
    for (const abschnitt of ['Ablauf', 'Limit', 'Ausscheiden', 'Wertung', 'Gut für']) await expect(fenster.getByText(abschnitt, { exact: true })).toBeVisible();
    await expect(fenster).toContainText('gleiche Rundenzahl ist derselbe Platz');
    await pruefeAnsicht(page);
    await fenster.getByRole('button', { name: 'Dieses Format wählen' }).click();
    await expect(kachel).toBeChecked();
    await pruefeAnsicht(page);
  });

  test('Schritt 2: drei Felder mit Vorschlagswerten; die Vorschau zeigt je Runde das Limit und darunter das nötige Tempo', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { format: 'Pace Race', bis: 2 });
    await expect(feld(page, 'Länge einer Runde')).toHaveValue('1000');
    await expect(feld(page, 'Zeitlimit in Runde 1')).toHaveValue('8:00');
    await expect(feld(page, 'Jede Runde kürzer um')).toHaveValue('30');
    await expect(page.getByRole('radiogroup', { name: 'Wie wird gewertet?' })).toHaveCount(0); // gehört zum Klassischen Rennen
    await expect(feld(page, 'Anzahl Runden')).toHaveCount(0);                                 // die Rundenzahl steht nicht fest

    // Vorschau: Runde 1 bis 8, links beschriftet mit „Limit“ und „Pace“
    await expect(verlauf(page).getByRole('listitem')).toHaveCount(8);
    await expect(limits(page)).toHaveText(['8:00', '7:30', '7:00', '6:30', '6:00', '5:30', '5:00', '4:30']);
    await expect(tempi(page)).toHaveText(['8:00', '7:30', '7:00', '6:30', '6:00', '5:30', '5:00', '4:30']); // 1 km: Tempo = Limit
    await expect(verlauf(page).locator('.sr-verlauf-namen span').filter({ hasText: /./ })).toHaveText(['Limit', 'Pace']);
    await expect(page.getByText('Pace in min/km, die für die Runde mindestens nötig ist')).toBeVisible();
    // die Pace-Zeile ist grau und kleiner als das Limit, nicht in der Formatfarbe
    const stil = await verlauf(page).getByRole('listitem').first().evaluate(li => {
      const s = (k: string) => getComputedStyle(li.querySelector(k)!);
      return { limit: parseFloat(s('.sr-verlauf-limit').fontSize), pace: parseFloat(s('.sr-verlauf-pace').fontSize), paceFarbe: s('.sr-verlauf-pace').color, limitFarbe: s('.sr-verlauf-limit').color, runde: s('.sr-verlauf-runde').color };
    });
    expect(stil.pace).toBeLessThan(stil.limit);
    expect(stil.paceFarbe).toBe(stil.runde);          // dasselbe Grau wie „R1“
    expect(stil.paceFarbe).not.toBe(stil.limitFarbe);

    // Zusammenfassung rechts: Limit groß, ein Satz, das nötige Tempo
    await expect(page.locator('.sr-kennzahl')).toHaveText('8:00 Limit in Runde 1');
    await expect(page.getByText('Jede Runde à 1 km muss im Limit geschafft sein. Es beginnt bei 8:00 und wird jede Runde 30 s kürzer. Wer zuletzt übrig ist, gewinnt.')).toBeVisible();
    await expect(page.getByText('Nötig in Runde 1: schneller als 8:00 min/km')).toBeVisible();
    await expect(page.getByLabel('Vorschau der Startnummer')).toContainText('Pace Race · 8:00');
    await expect(page.getByText('Die nächste Runde startest du von Hand, sobald alle zurück sind oder das Limit abgelaufen ist.')).toBeVisible();

    // Rundenlänge 1,2 km, Limit 6:00: 5:00 min/km – Schritte 0:30 und 5 s
    await tippe(page, 'Länge einer Runde', '1200');
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Zeitlimit in Runde 1 verringern' }).click();
    await expect(feld(page, 'Zeitlimit in Runde 1')).toHaveValue('6:00');
    await page.getByRole('button', { name: 'Jede Runde kürzer um verringern' }).click();
    await expect(feld(page, 'Jede Runde kürzer um')).toHaveValue('25');
    await page.getByRole('button', { name: 'Jede Runde kürzer um erhöhen' }).click();
    await expect(limits(page)).toHaveText(['6:00', '5:30', '5:00', '4:30', '4:00', '3:30', '3:00', '2:30']);
    await expect(tempi(page)).toHaveText(['5:00', '4:35', '4:10', '3:45', '3:20', '2:55', '2:30', '2:05']);
    await expect(page.getByText('Nötig in Runde 1: schneller als 5:00 min/km')).toBeVisible();
    await expect(page.locator('.sr-kennzahl')).toHaveText('6:00 Limit in Runde 1');
    await pruefeAnsicht(page);

    // Eintippen: „9,30“ und „930“ sind 9:30, eine Zahl allein sind Minuten
    await tippe(page, 'Zeitlimit in Runde 1', '9,30');
    await expect(feld(page, 'Zeitlimit in Runde 1')).toHaveValue('9:30');
    await tippe(page, 'Zeitlimit in Runde 1', '7');
    await expect(feld(page, 'Zeitlimit in Runde 1')).toHaveValue('7:00');

    // alles bleibt nach dem Neuladen
    await neuLaden(page);
    await expect(feld(page, 'Länge einer Runde')).toHaveValue('1200');
    await expect(feld(page, 'Zeitlimit in Runde 1')).toHaveValue('7:00');
    await expect(feld(page, 'Jede Runde kürzer um')).toHaveValue('30');
  });

  test('Grenzen: das Limit mindestens 1:00, die Verkürzung mindestens 5 s; das Limit wird nie kürzer als 1:00', async ({ page }) => {
    await start(page);
    await legeEventAn(page, undefined, { format: 'Pace Race', bis: 2 });
    await tippe(page, 'Zeitlimit in Runde 1', '0:20');
    await expect(feld(page, 'Zeitlimit in Runde 1')).toHaveValue('1:00');
    await expect(page.getByRole('button', { name: 'Zeitlimit in Runde 1 verringern' })).toBeDisabled();
    await tippe(page, 'Jede Runde kürzer um', '2');
    await expect(feld(page, 'Jede Runde kürzer um')).toHaveValue('5');
    await expect(page.getByRole('button', { name: 'Jede Runde kürzer um verringern' })).toBeDisabled();
    await expect(limits(page)).toHaveText(Array(8).fill('1:00'));

    await tippe(page, 'Zeitlimit in Runde 1', '2:00');
    await tippe(page, 'Jede Runde kürzer um', '30');
    await tippe(page, 'Länge einer Runde', '400');
    await expect(limits(page)).toHaveText(['2:00', '1:30', '1:00', '1:00', '1:00', '1:00', '1:00', '1:00']);
    await expect(tempi(page)).toHaveText(['5:00', '3:45', '2:30', '2:30', '2:30', '2:30', '2:30', '2:30']);
  });

  test('Optionen: Countdown, Töne, Hinweis, Bluetooth-Scanner; die festen Regeln stehen als Zeilen dabei', async ({ page }) => {
    await start(page);
    await legeEventAn(page, undefined, { format: 'Pace Race', bis: 2 });
    await page.getByRole('button', { name: /^Optionen/ }).click();
    const fenster = page.getByRole('dialog', { name: 'Optionen' });
    await expect(fenster.getByRole('switch')).toHaveCount(4);
    for (const name of ['Start-Countdown', 'Töne', 'Hinweis bei zu schnellen Zeiten', 'Bluetooth-Scanner']) await expect(fenster.getByRole('switch', { name })).toBeVisible();
    for (const fremd of ['Vorläufiger Platz während der Runde', 'Präzisionswertung', 'Glocke zur letzten Runde']) await expect(fenster.getByText(fremd)).toHaveCount(0);
    const zeilen = fenster.locator('.sr-info');
    await expect(zeilen).toHaveText([/Nächste Runde\s*startest du von Hand/, /Rennende\s*automatisch, wenn höchstens eine Person übrig ist/, /Kürzestes Limit\s*1:00, danach bleibt es gleich/, /Bei Gleichstand/]);
    await pruefeAnsicht(page);
  });

  test('Testlauf, „Dein Rennen steht!“, Meine Events und „Rennen bereit“ nennen das Limit mit Tempo', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Limit-Lauf', { format: 'Pace Race', bis: 2 });
    await tippe(page, 'Länge einer Runde', '1200');
    await page.getByRole('button', { name: 'Weiter: Teilnehmer' }).click();
    for (const name of ['Anna', 'Ben', 'Cleo']) await trageEin(page, name);
    await page.getByRole('button', { name: 'Weiter: Testlauf' }).click();
    await expect(page.getByText('8:00 in Runde 1 (6:40 min/km), jede Runde 30 s kürzer')).toBeVisible();
    await pruefeAnsicht(page);
    await page.getByRole('button', { name: 'Event speichern' }).click();
    await expect(page.locator('.fertig-satz')).toContainText('3 Leute laufen ein Pace Race mit Runden à 1,2 km. Das Limit beginnt bei 8:00 (schneller als 6:40 min/km) und wird jede Runde 30 s kürzer.');
    await pruefeAnsicht(page);

    await page.getByRole('link', { name: /Zum Start/ }).click();
    await expect(page.getByText('Pace Race · Runde 1 · 1,2 km')).toBeVisible();
    await expect(page.getByText('Limit 8:00 · schneller als 6:40 min/km')).toBeVisible();
    await expect(page.getByRole('button', { name: /Starten/ })).toContainText('Runde 1');
    await page.getByRole('button', { name: 'Regeln zeigen' }).click();
    await expect(page.getByRole('dialog', { name: 'Pace Race' })).toContainText('Wer beim Zielschluss nicht zurück ist oder aufgibt, ist raus.');
    await page.keyboard.press('Escape');
    await pruefeAnsicht(page);

    await zuMeineEvents(page);
    // oben groß steht das nächste Event mit Format und Strecke
    const held = page.getByRole('region', { name: 'Limit-Lauf' });
    await expect(held).toContainText('Pace Race');
    await expect(held).toContainText('Runden à 1,2 km');
  });

  test('Event-Einstellungen: dieselben drei Felder mit Vorschau; nach dem Start gesperrt', async ({ page }) => {
    await bisRennenBereit(page, 'Limit-Lauf', { format: 'Pace Race', teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    const zuEinstellungen = () => page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
    await zuEinstellungen();
    await expect(page.getByRole('radio', { name: 'Pace Race', exact: true })).toBeChecked();
    await expect(page.getByRole('radiogroup', { name: 'Wie wird gewertet?' })).toHaveCount(0);
    await expect(page.getByLabel('Länge einer Runde')).toHaveValue('1000');
    await expect(page.getByLabel('Zeitlimit in Runde 1')).toHaveValue('8:00');
    await expect(page.getByLabel('Jede Runde kürzer um')).toHaveValue('30');
    await page.getByLabel('Zeitlimit in Runde 1').fill('6:00');
    await page.getByLabel('Zeitlimit in Runde 1').press('Enter');
    await page.getByLabel('Länge einer Runde').fill('1200');
    await page.getByLabel('Länge einer Runde').press('Enter');
    await expect(limits(page)).toHaveText(['6:00', '5:30', '5:00', '4:30', '4:00', '3:30', '3:00', '2:30']);
    await expect(tempi(page)).toHaveText(['5:00', '4:35', '4:10', '3:45', '3:20', '2:55', '2:30', '2:05']);
    await expect(page.getByLabel('So läuft das Rennen')).toContainText('Nötig in Runde 1: schneller als 5:00 min/km');
    await pruefeAnsicht(page);

    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Race Control' }).click();
    await starten(page);
    await zuEinstellungen();
    for (const name of ['Länge einer Runde', 'Zeitlimit in Runde 1', 'Jede Runde kürzer um']) await expect(page.getByLabel(name)).toBeDisabled();
    await expect(page.getByRole('radio', { name: 'Pace Up', exact: true })).toBeDisabled();
    await expect(page.getByLabel('Zeitlimit in Runde 1')).toHaveValue('6:00');
  });
});

test.describe('Pace Race ausprobieren', () => {
  test('Proberennen: Pace Race als dritte Wahl – 400 m, Limit 2:00, jede Runde 0:30 kürzer', async ({ page }) => {
    await start(page);
    await page.getByRole('button', { name: 'Proberennen starten' }).click();
    const wahl = page.getByRole('alertdialog', { name: 'Proberennen' });
    await expect(wahl.getByRole('button', { name: /Pace Race/ })).toContainText('Das Zeitlimit wird jede Runde kürzer. Wer es nicht schafft, ist raus.');
    await pruefeAnsicht(page);
    await wahl.getByRole('button', { name: /Pace Race/ }).click();
    await expect(page.getByRole('region', { name: 'Proberennen' })).toContainText('Proberennen · Pace Race');
    await expect(page.getByText('Pace Race · Runde 1 · 400 m')).toBeVisible();
    await expect(page.getByText('Limit 2:00 · schneller als 5:00 min/km')).toBeVisible();
    for (const name of ['Mia', 'Noah', 'Lina', 'Paul', 'Ella', 'Finn']) await expect(page.getByRole('button', { name: `${name}: am Start` })).toBeVisible();
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
    await expect(page.getByLabel('Jede Runde kürzer um')).toHaveValue('30');
    await expect(limits(page)).toHaveText(['2:00', '1:30', '1:00', '1:00', '1:00', '1:00', '1:00', '1:00']);
    await pruefeAnsicht(page);
  });

  test('Erster Start: Die Tafel der Formate nennt Pace Race mit seiner Regel', async ({ page }) => {
    await start(page);
    const zeile = page.getByRole('img', { name: 'Beispielansicht: Liste der Wettkampfformate' }).locator('.es-format').filter({ hasText: 'Pace Race' });
    await expect(zeile).toContainText('Das Limit wird jede Runde kürzer.');
  });
});
