/*
  Pace Race, das dritte Format der Beta (Teilpaket 2.8, design/AENDERUNGEN.md „Pace Race für die Beta“).
  Teil 1 · Anlegen: Kachel und Anleitung im Assistenten, Schritt 2 mit drei Feldern und der Vorschau „So wird das Limit
  kürzer“, Optionen mit den festen Regeln, Event-Einstellungen, Proberennen, Erster Start.
  Überall, wo ein Limit steht, steht das nötige Tempo in min/km dabei.
  Teil 2 · Durchführen: Race Control mit der Zeit bis zum Zielschluss, automatischer Zielschluss nach der Uhr der App
  (auch nach Bildschirmsperre, Neuladen und ohne Netz), Pause mit „Runde n starten“, Töne, Nachmelden gesperrt,
  Aufgabe, „Rennen beenden“.
*/
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { bisRennenBereit, kachel, legeEventAn, merkeKamera, merkeToene, neuLaden, pruefeAnsicht, start, starten, toene, toeneLeeren, trageEin, zeigeCode, zuMeineEvents } from './hilfen';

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

/* ---------- Teil 2: Rennen durchführen ---------- */

const zielschluss = (page: Page) => page.getByRole('timer', { name: 'Zeit bis zum Zielschluss' });
const limitKasten = (page: Page) => page.getByRole('region', { name: 'Das Limit wird kürzer' });
const person = (page: Page, name: string) => page.getByRole('list', { name: 'Läufer' }).getByRole('listitem').filter({ hasText: name });
const marke = (page: Page, text: string) => page.locator('.el-marke', { hasText: text });
/**
 * Hält die Uhr der Seite an: Ab jetzt vergeht Zeit nur noch über fastForward und runFor – auf die Sekunde genau.
 * (fastForward springt wie nach einer Pause; runFor lässt die Zeit ablaufen, sodass jede Sekunde angezeigt wird.)
 */
const halteUhrAn = async (page: Page) => page.clock.pauseAt(await page.evaluate(() => Date.now()) + 1000);
const VIER = ['Anna', 'Ben', 'Cleo', 'Dana'];

test.describe('Pace Race durchführen', () => {
  test('ein ganzes Rennen mit Antippen, Nummer und Kamera: Zeit bis zum Zielschluss, Limit mit Tempo, automatischer Zielschluss, Pause, Töne, Aufgabe, Rennende', async ({ page }, info) => {
    test.setTimeout(120_000);
    const handy = info.project.name === 'Smartphone';
    await merkeKamera(page);
    await merkeToene(page);
    await page.clock.install();
    await bisRennenBereit(page, 'Lauftreff-Abend', { format: 'Pace Race', teilnehmer: VIER });
    await halteUhrAn(page);
    await starten(page);

    // Runde 1 läuft: groß die Zeit bis zum Zielschluss, daneben Limit mit Tempo und die Rundenzeit
    const kasten = page.locator('.pr-uhr');
    await expect(zielschluss(page)).toHaveText('08:00');
    await expect(kasten).toContainText('Pace Race · Runde 1 · 1 km');
    await expect(kasten).toContainText('Bis zum Zielschluss');
    await expect(kasten).toContainText('Limit 8:00 · 8:00 min/km');
    await expect(kasten).toContainText('Rundenzeit 00:00');
    await expect(kasten).toContainText('0 von 4 im Ziel');
    await expect(kasten).toContainText('4 von 4 noch im Rennen');
    await expect(marke(page, 'Runde 1')).toBeVisible();
    if (!handy) {
      // „Das Limit wird kürzer“: je Runde Limit und Tempo, die aktuelle Runde hervorgehoben
      await expect(limitKasten(page)).toContainText('jede Runde −0:30');
      await expect(limitKasten(page).getByRole('listitem')).toHaveCount(8);
      await expect(limitKasten(page).locator('[aria-current]')).toHaveAttribute('aria-label', 'Runde 1: Limit 8:00, 8:00 min/km');
      await expect(limitKasten(page).getByRole('listitem').nth(2)).toHaveAttribute('aria-label', 'Runde 3: Limit 7:00, 7:00 min/km');
    } else await expect(limitKasten(page)).toBeHidden(); // Smartphone: der Platz gehört den Kacheln
    await pruefeAnsicht(page);

    // Antippen: Zeit und Abstand zum Limit (Minus heißt unter dem Limit)
    await page.clock.fastForward(287_000);
    await expect(zielschluss(page)).toHaveText('03:13');
    await expect(kasten).toContainText('Rundenzeit 04:47');
    // der Balken leert sich bis zum Zielschluss: 3:13 von 8:00 sind noch übrig
    await expect(kasten.locator('.rc-balken > div')).toHaveAttribute('style', /width: 40\.2\d*%/);
    await kachel(page, 'Anna').click();
    await expect(kachel(page, 'Anna')).toContainText('✓ 04:47 · −3:13');
    await expect(kasten).toContainText('1 von 4 im Ziel');

    // Nummerneingabe
    await page.clock.fastForward(13_000);
    await page.getByRole('button', { name: /Startnummer/ }).click();
    const fenster = page.getByRole('dialog', { name: 'Zieleingabe' });
    await fenster.getByRole('button', { name: 'Ziffer 2' }).click();
    await expect(fenster).toContainText('unterwegs in Runde 1');
    await fenster.getByRole('button', { name: '✓ Ben im Ziel' }).click();
    await expect(kachel(page, 'Ben')).toContainText('✓ 05:00 · −3:00');

    // Kamera
    await page.clock.fastForward(60_000);
    await fenster.getByRole('tab', { name: 'Kamera' }).click();
    await zeigeCode(page, 'LAPS003');
    await expect(async () => { await page.clock.runFor(300); await expect(fenster.getByRole('status')).toContainText('✓ 03 · Cleo', { timeout: 500 }); }).toPass();
    await zeigeCode(page, null);
    await fenster.getByRole('button', { name: 'Schließen' }).click();
    await expect(kachel(page, 'Cleo')).toContainText(/✓ 06:0\d · −(2:00|1:5\d)/);
    await expect(page.getByRole('button', { name: 'Unterwegs 1' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Im Ziel 3' })).toBeVisible();

    // Dana bleibt draußen. Die letzten 10 Sekunden: Zahl und Balken rot; die letzten 3 Sekunden ticken.
    await expect(kasten).not.toHaveClass(/knapp/);
    const rest = async () => { const [m, sek] = (await zielschluss(page).textContent())!.split(':').map(Number); return m! * 60 + sek!; };
    await page.clock.fastForward((await rest() - 12) * 1000);
    await toeneLeeren(page);
    await page.clock.runFor(3_000);
    await expect(zielschluss(page)).toHaveText(/00:(09|10)/);
    await expect(kasten).toHaveClass(/knapp/);
    expect(await toene(page)).toEqual([]);
    await page.clock.runFor(8_000);
    await expect(zielschluss(page)).toHaveText(/00:0[12]/);
    expect((await toene(page)).filter(x => x === 'countdown').length).toBeGreaterThanOrEqual(2);
    await page.clock.runFor(2_500);

    // Zielschluss: Die Runde ist von selbst abgeschlossen; Dana ist raus
    const ruht = page.locator('.pr-ruht');
    await expect(page.getByRole('button', { name: 'Runde 2 starten' })).toBeVisible();
    await page.clock.runFor(2_000);
    expect(await toene(page)).toEqual(['countdown', 'countdown', 'countdown', 'runde', 'hinweis']);
    await expect(ruht).toContainText('Runde 1 abgeschlossen');
    await expect(ruht).toContainText('3 weiter · 1 ausgeschieden');
    await expect(ruht).toContainText('Dana war beim Zielschluss nicht zurück.');
    await expect(ruht).toContainText(/Pause seit 00:0\d\. Die nächste Runde startest du, wenn alle bereit sind\./);
    await expect(ruht).toContainText('Limit 7:30 · schneller als 7:30 min/km');
    await expect(marke(page, 'Pause')).toBeVisible();
    await expect(person(page, 'Anna')).toContainText('weiter · 1 Runde');
    await expect(person(page, 'Dana')).toContainText('raus in Runde 1');
    await expect(person(page, 'Dana').locator('.rc-kachel')).toHaveClass(/frisch/);
    // in der Pause wird nichts erfasst: keine Zieleingabe, die Kacheln sind keine Knöpfe
    await expect(page.getByRole('button', { name: /Startnummer/ })).toHaveCount(0);
    await expect(page.getByRole('list', { name: 'Läufer' }).getByRole('button')).toHaveCount(0);
    // Filter in der Pause
    await expect(page.getByRole('button', { name: 'Alle 4' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Ausgeschieden 1' }).click();
    await expect(page.getByRole('list', { name: 'Läufer' }).getByRole('listitem')).toHaveCount(1);
    await page.getByRole('button', { name: 'Im Rennen 3' }).click();
    await expect(page.getByRole('list', { name: 'Läufer' }).getByRole('listitem')).toHaveCount(3);
    if (!handy) await expect(limitKasten(page).locator('[aria-current]')).toHaveAttribute('aria-label', 'Runde 2: Limit 7:30, 7:30 min/km');
    await page.clock.fastForward(100_000);
    await expect(ruht).toContainText(/Pause seit 01:4\d/);
    await pruefeAnsicht(page);

    // „Rennen beenden“ in der Pause: gewertet werden die geschafften Runden
    await page.getByRole('button', { name: 'Rennen beenden' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Gewertet werden die bisher geschafften Runden.');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Weiterlaufen lassen' }).click();

    // Runde 2 von Hand starten: kürzeres Limit, der Filter steht wieder auf „Alle“
    await toeneLeeren(page);
    await page.getByRole('button', { name: 'Runde 2 starten' }).click();
    await expect(zielschluss(page)).toHaveText('07:30');
    await expect(kasten).toContainText('Pace Race · Runde 2 · 1 km');
    await expect(kasten).toContainText('Limit 7:30 · 7:30 min/km');
    await expect(kasten).toContainText('0 von 3 im Ziel');
    await expect(kasten).toContainText('3 von 4 noch im Rennen');
    await expect(page.getByRole('button', { name: 'Alle 4' })).toHaveAttribute('aria-pressed', 'true');
    await expect(kachel(page, 'Dana')).toContainText('raus in Runde 1');
    await expect(kachel(page, 'Dana')).not.toHaveClass(/frisch/);
    expect(await toene(page)).toEqual(['start']);

    // Nachmelden ist nach dem ersten Start gesperrt, mit Hinweis
    await page.getByRole('button', { name: 'Teilnehmer nachmelden' }).click();
    await expect(page.getByText('Bei Pace Race ist Nachmelden nur bis zum Start der ersten Runde möglich.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hinzufügen', exact: true })).toBeDisabled();
    await page.keyboard.press('Escape');

    // Wer ausgeschieden ist, wird nicht mehr gezählt
    await page.clock.fastForward(120_000);
    await kachel(page, 'Dana').click();
    await expect(page.getByText('Dana: ausgeschieden · wird nicht gezählt')).toBeVisible();

    // Aufgabe im Korrekturmodus
    await page.getByRole('button', { name: 'Korrekturmodus', exact: true }).click();
    await page.getByRole('button', { name: 'Person wählen' }).click();
    await page.getByRole('dialog', { name: 'Person wählen' }).getByRole('button', { name: /Cleo/ }).click();
    await page.getByRole('button', { name: /Aufgabe eintragen/ }).click();
    await page.getByRole('button', { name: 'Korrekturmodus beenden' }).click();
    await expect(kachel(page, 'Cleo')).toContainText('aufgegeben');
    await expect(kasten).toContainText('0 von 2 im Ziel');

    // Sind alle Verbliebenen vor dem Zielschluss zurück, ist die Runde sofort abgeschlossen (ohne „Hinweis“-Ton)
    await toeneLeeren(page);
    await page.clock.fastForward(180_000);
    await kachel(page, 'Anna').click();
    await kachel(page, 'Ben').click();
    await expect(page.getByRole('button', { name: 'Runde 3 starten' })).toBeVisible();
    await page.clock.runFor(2_000);
    expect(await toene(page)).toEqual(['ziel', 'ziel', 'runde']);
    await expect(ruht).toContainText('2 weiter · 1 ausgeschieden');
    await expect(ruht).toContainText('Cleo hat aufgegeben.');
    await expect(ruht).toContainText('Limit 7:00 · schneller als 7:00 min/km');
    await expect(person(page, 'Anna')).toContainText('weiter · 2 Runden');
    await expect(person(page, 'Cleo').locator('.rc-kachel')).toHaveClass(/frisch/);
    await expect(person(page, 'Dana').locator('.rc-kachel')).not.toHaveClass(/frisch/);

    // Runde 3: Nur Anna schafft es. Mit dem Zielschluss ist höchstens eine Person übrig: Das Rennen endet von selbst.
    await page.getByRole('button', { name: 'Runde 3 starten' }).click();
    await expect(zielschluss(page)).toHaveText('07:00');
    await page.clock.fastForward(200_000);
    await kachel(page, 'Anna').click();
    await expect(kachel(page, 'Anna')).toContainText('✓ 03:20 · −3:40');
    await toeneLeeren(page);
    await page.clock.fastForward(230_000);
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    await page.clock.runFor(2_000);
    expect(await toene(page)).toEqual(['ende']);
    await zuMeineEvents(page);
    await expect(page.locator('.me-karte', { has: page.getByRole('heading', { name: 'Lauftreff-Abend', exact: true }) })).toContainText('Abgeschlossen');
  });

  test('der Zielschluss kommt nach der Uhr der App: nach Bildschirmsperre, von einer anderen Ansicht aus und nach Neuladen ohne Netz', async ({ page, context }) => {
    test.setTimeout(120_000);
    await page.clock.install();
    await start(page);
    await expect(page.getByRole('status').filter({ hasText: 'Offline bereit' })).toBeVisible({ timeout: 20_000 });
    await bisRennenBereit(page, 'Lauftreff-Abend', { format: 'Pace Race', teilnehmer: [...VIER, 'Emil'] });
    await context.setOffline(true);
    await halteUhrAn(page);
    await starten(page);
    await page.clock.fastForward(300_000);
    for (const name of VIER) await kachel(page, name).click();
    await expect(page.locator('.pr-uhr')).toContainText('4 von 5 im Ziel');

    // Bildschirmsperre: Die Uhr des Geräts läuft weiter, in der App läuft nichts. Beim Entsperren (10:00 nach dem Start)
    // holt die App den Zielschluss sofort nach – eingetragen wird er zu seinem Zeitpunkt (8:00), nicht zum Entsperren.
    await page.clock.setSystemTime(await page.evaluate(() => Date.now()) + 300_000);
    await page.clock.runFor(400);
    const ruht = page.locator('.pr-ruht');
    await expect(ruht).toContainText('Runde 1 abgeschlossen');
    await expect(ruht).toContainText('4 weiter · 1 ausgeschieden');
    await expect(ruht).toContainText('Emil war beim Zielschluss nicht zurück.');
    await expect(ruht).toContainText('Pause seit 02:00');

    // Runde 2 (Limit 7:30): Während des Zielschlusses stehen die Einstellungen offen. Zurück in Race Control ist die Runde abgeschlossen.
    await page.getByRole('button', { name: 'Runde 2 starten' }).click();
    await page.clock.fastForward(240_000);
    for (const name of ['Anna', 'Ben', 'Cleo']) await kachel(page, name).click();
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
    await expect(page.getByLabel('Eventname')).toBeVisible();
    await page.clock.fastForward(240_000); // 8:00 nach dem Start der Runde
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Race Control' }).click();
    await page.clock.runFor(400);
    await expect(ruht).toContainText('Runde 2 abgeschlossen');
    await expect(ruht).toContainText('Dana war beim Zielschluss nicht zurück.');
    await expect(ruht).toContainText('Pause seit 00:30');

    // Runde 3 (Limit 7:00): Neuladen mitten in der Runde, ohne Netz – die Zeit bis zum Zielschluss stimmt weiter.
    await page.getByRole('button', { name: 'Runde 3 starten' }).click();
    await page.clock.fastForward(180_000);
    await kachel(page, 'Anna').click();
    await neuLaden(page);
    await page.clock.runFor(400);
    await expect(page.getByText('Rennen läuft weiter.')).toBeVisible();
    await expect(zielschluss(page)).toHaveText(/03:5\d|04:00/);
    await expect(kachel(page, 'Anna')).toContainText('✓ 03:00 · −4:00');
    await kachel(page, 'Ben').click();
    await expect(kachel(page, 'Ben')).toContainText('✓');

    // Die App wird während des Zielschlusses neu geladen: Beim Öffnen ist die Runde abgeschlossen, Cleo ist raus.
    await page.clock.fastForward(300_000);
    await neuLaden(page);
    await page.clock.runFor(400);
    await expect(ruht).toContainText('Runde 3 abgeschlossen');
    await expect(ruht).toContainText('2 weiter · 1 ausgeschieden');
    await expect(ruht).toContainText('Cleo war beim Zielschluss nicht zurück.');
    await expect(page.getByRole('button', { name: 'Runde 4 starten' })).toBeVisible();
    await expect(ruht).toContainText('Limit 6:30 · schneller als 6:30 min/km');
    await context.setOffline(false);
  });

  test('eine zurückgehaltene Erfassung hält den Zielschluss auf, bis sie entschieden ist; nach dem Zielschluss wird nichts mehr gezählt', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Lauftreff-Abend', { format: 'Pace Race', teilnehmer: ['Anna', 'Ben', 'Cleo'], aus: ['Start-Countdown'] });
    await halteUhrAn(page);
    await starten(page);
    await page.clock.fastForward(60_000);
    await kachel(page, 'Anna').click(); // 1 km in einer Minute: ungewöhnlich schnell
    const karte = page.getByRole('status', { name: 'Offene Erfassung' });
    await expect(karte).toContainText('Anna war ungewöhnlich schnell zurück');
    await page.clock.fastForward(240_000);
    await kachel(page, 'Ben').click();
    await expect(kachel(page, 'Ben')).toContainText('✓ 05:00 · −3:00');

    // Zielschluss erreicht, die Entscheidung steht aus: Die Runde bleibt offen
    await page.clock.fastForward(200_000);
    await page.clock.runFor(400);
    await expect(zielschluss(page)).toHaveText('00:00');
    await expect(page.locator('.pr-uhr')).toContainText('Zielschluss · erst die offene Erfassung entscheiden');
    await expect(page.locator('.pr-uhr')).toContainText('Rundenzeit 08:00');
    await kachel(page, 'Cleo').click();
    await expect(page.getByText('Cleo: nach dem Zielschluss · wird nicht gezählt')).toBeVisible();

    // „Trotzdem zählen“: Annas Erfassung zählt mit ihrem Zeitpunkt; danach schließt die Runde, Cleo ist raus
    await karte.getByRole('button', { name: 'Trotzdem zählen' }).click();
    await page.clock.runFor(400);
    const ruht = page.locator('.pr-ruht');
    await expect(ruht).toContainText('2 weiter · 1 ausgeschieden');
    await expect(ruht).toContainText('Cleo war beim Zielschluss nicht zurück.');
    await expect(person(page, 'Anna')).toContainText('weiter · 1 Runde');
  });

  test('„Rennen beenden“ während einer Runde: Rückfrage nennt, wer unterwegs ist; mit Countdown startet die nächste Runde', async ({ page }) => {
    await merkeToene(page);
    await page.clock.install();
    await bisRennenBereit(page, 'Lauftreff-Abend', { format: 'Pace Race', teilnehmer: ['Anna', 'Ben', 'Cleo'], aus: ['Hinweis bei zu schnellen Zeiten'] });
    await halteUhrAn(page);
    await starten(page);
    // Start-Countdown 3, 2, 1 mit der Runde im Titel
    await expect(page.getByRole('dialog', { name: 'Runde 1' })).toBeVisible();
    await page.clock.runFor(4_500);
    await expect(zielschluss(page)).toBeVisible();
    await page.clock.fastForward(240_000);
    for (const name of ['Anna', 'Ben', 'Cleo']) await kachel(page, name).click();
    await page.getByRole('button', { name: 'Runde 2 starten' }).click();
    await expect(page.getByRole('dialog', { name: 'Runde 2' })).toBeVisible();
    await page.clock.runFor(4_500);
    await expect(zielschluss(page)).toHaveText(/07:2\d/);
    await page.clock.fastForward(200_000);
    await kachel(page, 'Anna').click();

    await page.getByRole('button', { name: 'Rennen beenden' }).click();
    const frage = page.getByRole('alertdialog');
    await expect(frage).toContainText('2 Läufer sind noch unterwegs: Ben (02), Cleo (03). Wer noch unterwegs ist, wird für Runde 2 nicht gewertet.');
    await frage.getByRole('button', { name: 'Rennen beenden' }).click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
  });
});
