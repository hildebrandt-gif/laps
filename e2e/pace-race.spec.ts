/*
  Pace Race, das dritte Format der Beta (Teilpaket 2.8, design/AENDERUNGEN.md „Pace Race für die Beta“).
  Teil 1 · Anlegen: Kachel und Anleitung im Assistenten, Schritt 2 mit drei Feldern und der Vorschau „So wird das Limit
  kürzer“, Optionen mit den festen Regeln, Event-Einstellungen, Proberennen, Erster Start.
  Überall, wo ein Limit steht, steht das nötige Tempo in min/km dabei.
  Teil 2 · Durchführen: Race Control mit der Zeit bis zum Zielschluss, automatischer Zielschluss nach der Uhr der App
  (auch nach Bildschirmsperre, Neuladen und ohne Netz), Pause mit „Runde n starten“, Töne, Nachmelden gesperrt,
  Aufgabe, „Rennen beenden“.
  Teil 3 · Ergebnisse: Leaderboard mit der Zeit bis zum Zielschluss, je Runde Zeit und Abstand zum Limit, Pause,
  Läufer-Details, Siegerehrung, Endstand, „Alle Runden“, Urkunde und Excel-Datei – gewertet nach Rundenzahl.
  Für alle Formate: die Schalter „Startnummer eintippen“ und „Kamera-Scan“; keine eingefärbte Zeile für Platz 1.
*/
import { test, expect } from './hilfen';
import type { Locator, Page } from '@playwright/test';
import ExcelJS from 'exceljs';
import { aktion, bisRennenBereit, gleichstandUeberspringen, kachel, korrektur, legeEventAn, merkeKamera, merkeToene, neuLaden, pruefeAnsicht, start, starten, toene, toeneLeeren, trageEin, zeigeCode, zuMeineEvents } from './hilfen';

const feld = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
const tippe = async (page: Page, name: string, wert: string) => { await feld(page, name).fill(wert); await feld(page, name).press('Enter'); };
const verlauf = (page: Page) => page.getByRole('list', { name: 'So wird das Limit kürzer' });
const limits = (page: Page) => verlauf(page).locator('.sr-verlauf-limit');
const tempi = (page: Page) => verlauf(page).locator('.sr-verlauf-pace');

test.describe('Pace Race anlegen', () => {
  test('Schritt 1: dritte Kachel mit Kurzregel und Stichworten; „So funktioniert’s“ erklärt Limit, Ausscheiden und Wertung', async ({ page }) => {
    await start(page);
    await page.getByRole('link', { name: 'Event anlegen' }).click();
    const kachel = page.getByRole('radio', { name: /Pace Race/ });
    await expect(kachel).toContainText('Ein Limit für alle, das jede Runde kürzer wird. Wer zu langsam ist, scheidet aus.');
    await expect(kachel).toContainText('Gegen die Uhr · Ausscheiden · ähnliches Tempo');

    await page.getByRole('button', { name: 'Regeln zu Pace Race' }).click();
    const fenster = page.getByRole('dialog', { name: 'Pace Race' });
    await expect(fenster).toContainText('Alle laufen gegen dasselbe Zeitlimit, und das wird jede Runde kürzer. Wer es nicht schafft, scheidet aus, bis nur noch eine Person übrig ist.');
    await expect(fenster).toContainText('Gruppen mit ähnlichem Tempo: Das Limit gilt für alle, deshalb sollten die Tempos nicht zu weit auseinanderliegen. Gemütlicher Beginn, spannendes Ende.');
    await expect(fenster).toContainText('Pace Up. Dort läuft jeder gegen die eigene Vorrunde, eine langsame Runde kostet nur Strafzeit, und alle bleiben bis zum Schluss dabei.');
    for (const abschnitt of ['Ablauf', 'Limit', 'Ausscheiden', 'Wertung', 'Gut für', 'Nicht verwechseln mit']) await expect(fenster.getByText(abschnitt, { exact: true })).toBeVisible();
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
    await expect(page.getByRole('radiogroup', { name: 'Wie wird gewertet?' })).toHaveCount(0); // gehört zum Classic Race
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
    // „Regeln anzeigen“ steht rechts in „Dein Rennen“ am Ende des Textes, unter „Nötig in Runde 1: …“ – nicht im Erklärungstext links
    await expect(page.locator('.sr-regel > *').last()).toHaveText('Regeln anzeigen');
    await expect(page.locator('.sr-regel > *').nth(-2)).toHaveText('Nötig in Runde 1: schneller als 8:00 min/km');
    await expect(page.locator('.sr-links').getByRole('button', { name: 'Regeln anzeigen' })).toHaveCount(0);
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
    await expect(wahl.getByRole('button', { name: /Pace Race/ })).toContainText('Ein Limit für alle, das jede Runde kürzer wird. Wer zu langsam ist, scheidet aus.');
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

  test('Erster Start: Die Vorschau der Formate nennt Pace Race mit seiner Regel', async ({ page }) => {
    await start(page);
    await page.getByRole('tab', { name: 'Formate' }).click();
    const zeile = page.getByRole('img', { name: 'Beispielansicht: die sechs Rennformate' }).locator('.es-format').filter({ hasText: 'Pace Race' });
    await expect(zeile).toContainText('Das Zeitlimit wird jede Runde kürzer. Wer es verpasst, scheidet aus.');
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
    // „Das Limit wird kürzer“ steht seit 2.9 nur noch in der Pause und im Leaderboard: in der Runde kein zweiter Kasten
    await expect(limitKasten(page)).toHaveCount(0);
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
    await zeigeCode(page, 'AR003');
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
    if (!handy) {
      // „Das Limit wird kürzer“: je Runde Limit und Tempo, die nächste Runde hervorgehoben
      await expect(limitKasten(page)).toContainText('jede Runde −0:30');
      await expect(limitKasten(page).getByRole('listitem')).toHaveCount(8);
      await expect(limitKasten(page).locator('[aria-current]')).toHaveAttribute('aria-label', 'Runde 2: Limit 7:30, 7:30 min/km');
      await expect(limitKasten(page).getByRole('listitem').nth(2)).toHaveAttribute('aria-label', 'Runde 3: Limit 7:00, 7:00 min/km');
    } else await expect(limitKasten(page)).toBeHidden(); // Smartphone: der Platz gehört den Kacheln
    await page.clock.fastForward(100_000);
    await expect(ruht).toContainText(/Pause seit 01:4\d/);
    await pruefeAnsicht(page);

    // „Rennen beenden“ in der Pause: gewertet werden die geschafften Runden
    await aktion(page, 'Rennen beenden');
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
    // sobald jemand ausgeschieden ist, steht „Ausgeschieden“ als vierter Filter neben „Im Ziel“ – in einer Zeile
    const filter = page.locator('.rc-filter .rc-filterknopf');
    await expect(filter).toHaveText(['Alle 4', 'Unterwegs 3', 'Im Ziel 0', 'Ausgeschieden 1']);
    expect(new Set(await filter.evaluateAll(els => els.map(el => Math.round(el.getBoundingClientRect().top)))).size).toBe(1);
    await page.getByRole('button', { name: 'Ausgeschieden 1' }).click();
    await expect(page.getByRole('list', { name: 'Läufer' }).getByRole('listitem')).toHaveCount(1);
    await expect(page.getByRole('list', { name: 'Läufer' }).getByRole('listitem')).toContainText('Dana');
    await pruefeAnsicht(page);
    await page.getByRole('button', { name: 'Alle 4' }).click();
    await expect(kachel(page, 'Dana')).toContainText('raus in Runde 1');
    await expect(kachel(page, 'Dana')).not.toHaveClass(/frisch/);
    expect(await toene(page)).toEqual(['start']);

    // Nachmelden ist nach dem ersten Start gesperrt, mit Hinweis
    await aktion(page, 'Teilnehmer nachmelden');
    await expect(page.getByText('Bei Pace Race ist Nachmelden nur bis zum Start der ersten Runde möglich.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hinzufügen', exact: true })).toBeDisabled();
    await page.keyboard.press('Escape');

    // Wer ausgeschieden ist, wird nicht mehr gezählt
    await page.clock.fastForward(120_000);
    await kachel(page, 'Dana').click();
    await expect(page.getByText('Dana: ausgeschieden · wird nicht gezählt')).toBeVisible();

    // Aufgabe im Korrekturmodus
    await aktion(page, 'Korrekturmodus');
    await korrektur.waehle(page, 'Cleo');
    await page.getByRole('button', { name: /Aufgabe eintragen/ }).click();
    await korrektur.beenden(page);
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
    // die Hinweiskarte liegt wie bisher unten rechts über den Kacheln: getippt wird auf den sichtbaren Teil der Kachel
    await kachel(page, 'Cleo').click({ position: { x: 24, y: 24 } });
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

    await aktion(page, 'Rennen beenden');
    const frage = page.getByRole('alertdialog');
    await expect(frage).toContainText('2 Läufer sind noch unterwegs: Ben (02), Cleo (03). Wer noch unterwegs ist, wird für Runde 2 nicht gewertet.');
    await frage.getByRole('button', { name: 'Rennen beenden' }).click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
  });
});

const reiter = (page: Page, name: 'Leaderboard' | 'Race Control' | 'Einstellungen') => page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name }).click();
const tafel = (page: Page) => page.getByRole('region', { name: 'Leaderboard' });
const zeile = (page: Page, name: string) => tafel(page).getByRole('button', { name: new RegExp(name) });
const glatt = (text: string) => text.replace(/\s+/g, ' ').trim();
const zeileText = async (page: Page, name: string) => glatt(await zeile(page, name).innerText());
const kopfzeile = async (page: Page) => glatt(await page.locator('.lb-kopfzeile').innerText());
const stil = (ort: Locator) => ort.evaluate(el => ({ farbe: getComputedStyle(el.querySelector('.lb-platz')!).color, flaeche: getComputedStyle(el).backgroundColor }));
const GOLD = 'rgb(241, 197, 78)', SILBER = 'rgb(169, 180, 194)', BRONZE = 'rgb(217, 162, 115)', OHNE = 'rgba(0, 0, 0, 0)';
const SIEBEN = ['Andi', 'Michi', 'Stefan', 'Lena', 'Kai', 'Sebastian', 'Clara'];

test.describe('Pace Race · Ergebnisse', () => {
  test('vom Leaderboard im Rennen bis zur Urkunde: Zeit bis zum Zielschluss, Limit mit Tempo, Pause mit „Runde n starten“, Siegerehrung und Endstand nach Rundenzahl, Excel ohne „Gesamtzeit“', async ({ page }, info) => {
    test.setTimeout(180_000);
    const handy = info.project.name === 'Smartphone';
    await page.clock.install();
    // mit „1, 1, 3“ gewählt; neue Events zählen sonst fortlaufend (Teilpaket 2.17 Nr. 3)
    await bisRennenBereit(page, 'Lauftreff-Abend', { format: 'Pace Race', teilnehmer: SIEBEN, strecke: gleichstandUeberspringen });
    await halteUhrAn(page);
    /** Tippt die Kacheln zu den Rundenzeiten in Sekunden an; liefert die zuletzt erreichte Rundenzeit. */
    const runde = async (zeiten: [string, number][]) => {
      let t = 0;
      for (const [name, sek] of zeiten) { await page.clock.fastForward((sek - t) * 1000); t = sek; await kachel(page, name).click(); }
      return t;
    };
    const bisZielschluss = async (limit: number, t: number) => { await page.clock.fastForward((limit - t) * 1000); await page.clock.runFor(1000); };

    // vor dem Start: die Liste ohne Plätze, noch keine Zeit bis zum Zielschluss
    await reiter(page, 'Leaderboard');
    await expect(zielschluss(page)).toHaveCount(0);
    await expect(page.locator('.lb-pr')).toHaveCount(0);
    await reiter(page, 'Race Control');

    // Runde 1 (Limit 8:00): alle im Limit · Runde 2 (7:30): Clara kommt nicht · Runde 3 (7:00): vier sind im Ziel
    await starten(page);
    await runde([['Andi', 312], ['Michi', 320], ['Stefan', 331], ['Lena', 344], ['Kai', 362], ['Sebastian', 381], ['Clara', 408]]);
    await page.getByRole('button', { name: 'Runde 2 starten' }).click();
    await bisZielschluss(450, await runde([['Andi', 298], ['Michi', 305], ['Stefan', 318], ['Lena', 330], ['Kai', 351], ['Sebastian', 372]]));
    await page.getByRole('button', { name: 'Runde 3 starten' }).click();
    await runde([['Andi', 250], ['Michi', 261], ['Stefan', 279], ['Lena', 287]]);
    await reiter(page, 'Leaderboard');
    await page.clock.runFor(1000);

    // der Kopf: groß die Zeit bis zum Zielschluss (nicht die Rundenzeit), daneben Limit mit Tempo
    const kopf = page.locator('.lb-pr');
    await expect(zielschluss(page)).toHaveText('02:12');
    await expect(kopf).toContainText('Bis zum Zielschluss · Runde 3');
    await expect(kopf).toContainText('Limit 7:00 · 7:00 min/km');
    await expect(kopf).toContainText('Rundenzeit 04:48');
    await expect(kopf).toContainText('4 von 6 im Ziel');
    await expect(kopf).toContainText('danach Runde 4: Limit 6:30 · 6:30 min/km');
    // die Tabelle: je Runde Zeit und Abstand zum Limit; wer im Limit zurück ist, hat die Runde schon
    expect(await kopfzeile(page)).toMatch(/RUNDE 3 LÄUFT · LIMIT 7:00 · 7:00\/KM RUNDEN$/);
    if (handy) {
      // Smartphone: nur die laufende Runde, ohne Wischen
      expect(await kopfzeile(page)).toBe('PL. NAME RUNDE 3 LÄUFT · LIMIT 7:00 · 7:00/KM RUNDEN');
      expect(await zeileText(page, 'Andi')).toBe('1 Andi 01 04:10 −2:50 ✓ 3 beste 04:10');
      expect(await zeileText(page, 'Kai')).toBe('5 Kai 05 unterwegs 2 beste 05:51');
      expect(await zeileText(page, 'Clara')).toBe('7 Clara 07 · raus in Runde 2 1 beste 06:48');
      expect(await page.locator('.lb-rollen').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    } else {
      expect(await kopfzeile(page)).toBe('PL. NAME RUNDE 1 LIMIT 8:00 · 8:00/KM RUNDE 2 LIMIT 7:30 · 7:30/KM RUNDE 3 LÄUFT · LIMIT 7:00 · 7:00/KM RUNDEN');
      expect(await zeileText(page, 'Andi')).toBe('1 Andi 01 05:12 −2:48 ✓ 04:58 −2:32 ✓ 04:10 −2:50 ✓ 3 beste 04:10');
      expect(await zeileText(page, 'Kai')).toBe('5 Kai 05 06:02 −1:58 ✓ 05:51 −1:39 ✓ unterwegs 2 beste 05:51');
      expect(await zeileText(page, 'Clara')).toBe('7 Clara 07 · raus in Runde 2 06:48 −1:12 ✓ — ✕ raus 1 beste 06:48');
    }
    // Gold nur an der Platznummer; keine Zeile ist eingefärbt, auch Platz 1 nicht
    const [andi, kai, clara] = await Promise.all(['Andi', 'Kai', 'Clara'].map(n => stil(zeile(page, n))));
    expect(andi!.farbe).toBe(GOLD);
    expect(kai!.farbe).not.toBe(GOLD);
    expect([andi!.flaeche, kai!.flaeche, clara!.flaeche]).toEqual([OHNE, OHNE, OHNE]);
    await pruefeAnsicht(page);

    // Läufer-Details: jede Runde mit Limit und Abstand; wer am Limit ausgeschieden ist, kann nicht mehr aufgeben
    await zeile(page, 'Clara').click();
    const details = page.getByRole('dialog', { name: 'Clara' });
    await expect(details).toContainText('Platz 7 · raus in Runde 2');
    await expect(details).toContainText('Limit 8:00 · −1:12 ✓');
    await expect(details).toContainText('nicht im Ziel · ✕ raus');
    await expect(details).toContainText('Ausgeschieden');
    await expect(details.getByRole('button', { name: 'Aufgeben' })).toHaveCount(0);
    await expect(details).not.toContainText('Gesamtzeit');
    await pruefeAnsicht(page);
    await page.keyboard.press('Escape');
    await expect(details).toHaveCount(0);

    // Ziel-Leiste wie bei den anderen Formaten: wer noch unterwegs ist, wird direkt hier erfasst
    await expect(page.getByRole('button', { name: /im Ziel erfassen/ })).toHaveCount(2);
    await page.getByRole('button', { name: '05 Kai im Ziel erfassen' }).click();
    await expect(zeile(page, 'Kai')).toContainText('04:48');
    await expect(zeile(page, 'Kai')).toContainText('−2:12 ✓');
    expect(await zeileText(page, 'Kai')).toMatch(/^1 Kai 05 .* 3 beste 04:48$/);
    await expect(kopf).toContainText('5 von 6 im Ziel');
    await expect(page.getByRole('button', { name: /im Ziel erfassen/ })).toHaveCount(1);

    // Zielschluss: Sebastian ist raus; die Pause steht im Kopf, die nächste Runde startet von Hand – auch von hier
    await page.clock.fastForward(132_000); await page.clock.runFor(1000);
    await expect(kopf).toContainText('Runde 3 abgeschlossen · Pause seit');
    await expect(kopf).toContainText('5 weiter · 1 ausgeschieden');
    await expect(kopf).toContainText('Limit 6:30 · schneller als 6:30 min/km');
    await expect(zielschluss(page)).toHaveCount(0);
    await expect(page.getByText('Ziel-Leiste')).toHaveCount(0);
    expect(await zeileText(page, 'Sebastian')).toMatch(handy ? /^6 Sebastian 06 · raus in Runde 3 — ✕ raus 2 beste 06:12$/ : /^6 Sebastian 06 · raus in Runde 3 06:21 −1:39 ✓ 06:12 −1:18 ✓ — ✕ raus 2 beste 06:12$/);
    await pruefeAnsicht(page);
    await page.getByRole('button', { name: 'Runde 4 starten' }).click();
    await expect(zielschluss(page)).toHaveText('06:30');
    await expect(kopf).toContainText('Bis zum Zielschluss · Runde 4');
    await expect(kopf).toContainText('Limit 6:30 · 6:30 min/km');

    // Runde 4 (6:30): nur Andi und Michi · Runde 5 (6:00): nur Andi – damit endet das Rennen von selbst
    await reiter(page, 'Race Control');
    await bisZielschluss(390, await runde([['Andi', 240], ['Michi', 262]]));
    await page.getByRole('button', { name: 'Runde 5 starten' }).click();
    await bisZielschluss(360, await runde([['Andi', 235]]));
    await reiter(page, 'Leaderboard');

    // Siegerehrung: Rundenzahl statt Gesamtzeit, das Limit der letzten Runde, „Als Letzte(r) im Rennen“
    const seite = page.locator('main');
    await expect(seite).toContainText('Pace Race · Endstand nach 5 Runden');
    await expect(seite).toContainText('Andi gewinnt!');
    await expect(seite).toContainText('5 Runden · 5 km · Limit in der letzten Runde: 6:00 · schnellste Runde 3:55');
    await expect(seite).toContainText('Als Letzte(r) im Rennen');
    await expect(seite).toContainText('raus in Runde 5');
    await expect(seite).toContainText('3 km · geteilter Platz'); // Stefan, Lena und Kai: gleiche Rundenzahl, gleicher Platz
    await expect(seite).not.toContainText('Gesamtzeit');
    expect(glatt(await seite.innerText())).toMatch(/6 Sebastian 2 Runden 7 Clara 1 Runde/);
    await pruefeAnsicht(page);

    // Endstand: die letzten drei Runden, „Runden“ mit der besten Runde; Sieger-Karte bleibt, keine Zeile eingefärbt
    await page.getByRole('button', { name: 'Ganzen Endstand ansehen ›' }).click();
    if (handy) {
      expect(await kopfzeile(page)).toBe('# NAME RUNDEN');
      expect(await zeileText(page, 'Michi')).toBe('2 Michi 02 · raus in Runde 5 4 beste 04:21');
    } else {
      expect(await kopfzeile(page)).toBe('# NAME RUNDE 3 LIMIT 7:00 · 7:00/KM RUNDE 4 LIMIT 6:30 · 6:30/KM RUNDE 5 LIMIT 6:00 · 6:00/KM RUNDEN');
      expect(await zeileText(page, 'Andi')).toBe('1 Andi 01 04:10 −2:50 ✓ 04:00 −2:30 ✓ 03:55 −2:05 ✓ 5 beste 03:55');
      expect(await zeileText(page, 'Michi')).toBe('2 Michi 02 · raus in Runde 5 04:21 −2:39 ✓ 04:22 −2:08 ✓ — ✕ raus 4 beste 04:21');
      expect(await zeileText(page, 'Kai')).toBe('3 Kai 05 · raus in Runde 4 04:48 −2:12 ✓ — ✕ raus 3 beste 04:48');
    }
    expect(await zeileText(page, 'Sebastian')).toMatch(/^6 Sebastian 06 · raus in Runde 3 .*2 beste 06:12$/);
    await expect(page.locator('.lb-sieg')).toContainText('Andi');
    await expect(page.locator('.lb-sieg')).toContainText('5 Runden · Limit in der letzten Runde: 6:00 · Als Letzte(r) im Rennen');
    await expect(seite).toContainText('Wer als Letzte oder Letzter im Rennen bleibt, gewinnt. Dahinter zählt die Zahl der geschafften Runden; gleiche Rundenzahl = gleicher Platz.');
    await expect(page.locator('.lb-kopfzeile')).not.toContainText(/Gesamt|Zeit/);
    for (const ansicht of ['Endstand', 'Alle Runden'] as const) {
      await page.getByRole('radio', { name: ansicht }).click();
      const [eins, zwei, drei, drei2, sechs] = await Promise.all(['Andi', 'Michi', 'Stefan', 'Kai', 'Sebastian'].map(n => stil(zeile(page, n))));
      expect([eins!.farbe, zwei!.farbe, drei!.farbe, drei2!.farbe], ansicht).toEqual([GOLD, SILBER, BRONZE, BRONZE]);
      expect([eins!.flaeche, zwei!.flaeche, drei!.flaeche, sechs!.flaeche], ansicht).toEqual([OHNE, OHNE, OHNE, OHNE]);
    }
    // „Alle Runden“: jede Runde mit Limit und Tempo im Spaltenkopf
    expect(await kopfzeile(page)).toBe('# NAME RUNDE 1 LIMIT 8:00 · 8:00/KM RUNDE 2 LIMIT 7:30 · 7:30/KM RUNDE 3 LIMIT 7:00 · 7:00/KM RUNDE 4 LIMIT 6:30 · 6:30/KM RUNDE 5 LIMIT 6:00 · 6:00/KM RUNDEN');
    expect(await zeileText(page, 'Clara')).toBe('7 Clara 07 · raus in Runde 2 06:48 −1:12 ✓ — ✕ raus 1 beste 06:48');
    await pruefeAnsicht(page);

    // Urkunde: Runden im Limit als Balken, Runden, das letzte Limit, die schnellste Runde und der Platz – keine Zielzeit
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    const vorschau = page.getByRole('img', { name: 'Urkunden drucken' });
    await expect(vorschau).toContainText('Andi');
    await expect(vorschau.locator('.dr-ur-marke')).toHaveText('Bis zum Schluss im Rennen');
    await expect(vorschau).toContainText('Gesamtwertung');
    // unten: die geschaffte Strecke, klein darunter die Rundenzahl; der Platz steht schon groß im Block und unten nicht noch einmal
    expect(glatt(await vorschau.innerText())).toMatch(/STRECKE 5 km 5 Runden LETZTES LIMIT 6:00 Runde 5 SCHNELLSTE RUNDE 3:55 Runde 5/);
    expect(glatt(await vorschau.innerText())).not.toMatch(/PLATZ 1 von 7/);
    // die geschafften Runden einzeln mit ihrer Zeit und ihrem Limit
    expect(glatt(await vorschau.innerText())).toMatch(/5 RUNDEN IM LIMIT R1 5:12 Limit 8:00 R2 4:58 Limit 7:30 R3 4:10 Limit 7:00 R4 4:00 Limit 6:30 R5 3:55 Limit 6:00/i);
    await expect(vorschau).not.toContainText('Zielzeit');
    await expect(vorschau).not.toContainText('Gesamtzeit');
    // die Werte stehen nebeneinander, ohne sich zu überdecken
    const kanten = await vorschau.evaluate(el => {
      const marken = [...el.querySelectorAll('*')].filter(k => k.children.length === 0 && ['Strecke', 'Letztes Limit', 'Schnellste Runde'].includes(k.textContent!.trim()));
      return marken.map(k => { const r = k.getBoundingClientRect(); return [r.left, r.right]; });
    });
    expect(kanten).toHaveLength(3);
    expect(kanten[0]![1]!).toBeLessThanOrEqual(kanten[1]![0]!);
    expect(kanten[1]![1]!).toBeLessThanOrEqual(kanten[2]![0]!);
    await page.getByRole('button', { name: 'Nächste Person' }).click();
    await expect(vorschau).toContainText('Michi');
    await expect(vorschau.locator('.dr-ur-marke')).toHaveCount(0);
    expect(glatt(await vorschau.innerText())).toMatch(/STRECKE 4 km 4 Runden LETZTES LIMIT 6:30 Runde 4 SCHNELLSTE RUNDE 4:21/);
    await pruefeAnsicht(page);
    // ohne Podestplatz: groß die Zahl der geschafften Runden statt „FINISHER“ (hier ist niemand „im Ziel“), darunter je nach Auswahl der Platz
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Nächste Person' }).click();
    await expect(vorschau).toContainText('Sebastian');
    const block = vorschau.locator('.dr-ur-rundenzahl');
    await expect(block).toHaveText(/^2\s*Runden\s*Platz 6 von 7$/i);
    await expect(vorschau.locator('.dr-ur-wort')).toHaveCount(0);
    await expect(vorschau).not.toContainText(/Finisher|Durchgehalten/i);
    await expect(page.getByText('Platz 1 bis 3 groß, alle anderen mit ihrer Rundenzahl und ihrem Platz.')).toBeVisible();
    // Zahl und Platz stehen schon im Block: unten die geschaffte Strecke ohne Rundenzahl darunter, kein Wert „Runden“ und kein Wert „Platz“
    expect(glatt(await vorschau.innerText())).toMatch(/STRECKE 2 km LETZTES LIMIT 7:30 Runde 2 SCHNELLSTE RUNDE \d:\d\d Runde \d/);
    expect(glatt(await vorschau.innerText())).not.toMatch(/RUNDEN 2 2 km|PLATZ 6 von 7/);
    // Zahl und Wort stehen auf einer Grundlinie, so groß wie ein Platz, und bleiben in der linken Hälfte
    const mass = await vorschau.evaluate(el => {
      const kasten = (k: Element) => { const r = k.getBoundingClientRect(); return { unten: r.bottom, rechts: r.right, hoehe: parseFloat(getComputedStyle(k).fontSize) }; };
      return { zahl: kasten(el.querySelector('.dr-ur-rundenzahl b')!), wort: kasten(el.querySelector('.dr-ur-rundenzahl span')!), rechts: el.querySelector('.dr-ur-rechts')!.getBoundingClientRect().left };
    });
    expect(Math.abs(mass.zahl.unten - mass.wort.unten)).toBeLessThan(1);
    expect(mass.zahl.hoehe).toBe(112);
    expect(mass.wort.rechts).toBeLessThan(mass.rechts);
    await pruefeAnsicht(page);
    await page.getByRole('radio', { name: 'Nur Platz 1 bis 3' }).click();
    await expect(block).toHaveText(/^2\s*Runden$/i);
    await expect(page.getByText('Platz 1 bis 3 groß, alle anderen mit ihrer Rundenzahl, ohne Platz.')).toBeVisible();
    // „Keine“: auch die Siegerin bekommt ihre Rundenzahl statt des Platzes
    await page.getByRole('radio', { name: 'Keine' }).click();
    for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Vorherige Person' }).click();
    await expect(vorschau).toContainText('Andi');
    await expect(block).toHaveText(/^5\s*Runden$/i);
    await page.getByRole('radio', { name: 'Alle Plätze' }).click();
    await expect(vorschau.locator('.dr-ur-platz')).toContainText('1.');

    // Excel: Rundenzahl, „Ausgeschieden in Runde“, Grund, je Runde Zeit und Pace, schnellste Runde – keine „Gesamtzeit“
    await page.getByRole('link', { name: '‹ Leaderboard' }).click(); // die Druckseite hat keine Reiter, nur den Weg zurück
    await reiter(page, 'Einstellungen');
    const laden = page.waitForEvent('download');
    await page.getByRole('button', { name: /^Ergebnisliste exportieren/ }).click();
    const buch = new ExcelJS.Workbook();
    await buch.xlsx.readFile(await (await laden).path());
    const blatt = buch.worksheets[0]!;
    const werte = (r: number) => (blatt.getRow(r).values as unknown[]).slice(1);
    expect(werte(1)).toEqual(['Pace Race']);
    expect(werte(2)).toEqual(['Platz', 'Name', 'Startnummer', 'Runden geschafft', 'Ausgeschieden in Runde', 'Grund', ...[1, 2, 3, 4, 5].flatMap(r => [`Runde ${r} Zeit`, `Runde ${r} Pace`]), 'Schnellste Runde']);
    expect(werte(3).slice(0, 4)).toEqual([1, 'Andi', 1, 5]);
    expect(werte(4).slice(0, 6)).toEqual([2, 'Michi', 2, 4, 5, 'Zeitlimit']);
    expect([5, 6, 7].map(r => werte(r)[0])).toEqual([3, 3, 3]);
    expect(werte(9).slice(0, 5)).toEqual([7, 'Clara', 7, 1, 2]);
  });
});

test.describe('Zieleingabe ein- und ausschalten (alle Formate)', () => {
  const gruppe = (page: Page) => page.getByRole('group', { name: 'Zieleingabe' });
  const schalter = (page: Page, name: 'Startnummer eintippen' | 'Kamera-Scan') => gruppe(page).getByRole('button', { name });
  const nummerKnopf = (page: Page) => page.getByRole('button', { name: /Startnummer/ });
  const kameraKnopf = (page: Page) => page.getByRole('button', { name: 'Kamera', exact: true });

  test('beide sind an; ausgeschaltet verschwindet der Knopf in Race Control, im Leaderboard und im Korrekturmodus – auch im laufenden Rennen; sind beide aus, entfällt das Fenster und Antippen bleibt', async ({ page }) => {
    await merkeKamera(page);
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: VIER });
    await halteUhrAn(page);
    // Voreinstellung: beide an – im Assistenten gab es dazu keine Frage
    await reiter(page, 'Einstellungen');
    await expect(schalter(page, 'Startnummer eintippen')).toHaveAttribute('aria-pressed', 'true');
    await expect(schalter(page, 'Kamera-Scan')).toHaveAttribute('aria-pressed', 'true');
    await expect(gruppe(page).getByText('✓ Antippen')).toBeVisible();
    await expect(gruppe(page).getByRole('button', { name: 'Antippen' })).toHaveCount(0); // Antippen lässt sich nicht abschalten
    await expect(page.getByText('Was aus ist, verschwindet aus Race Control – Antippen geht immer.')).toBeVisible();
    await reiter(page, 'Race Control');
    await starten(page);
    await expect(nummerKnopf(page)).toHaveCount(1);
    await expect(kameraKnopf(page)).toHaveCount(1);
    await expect(page.getByText('Kachel antippen, Startnummer eintippen oder QR-Code scannen.')).toHaveCount(0); // der Kasten „Zieleingabe“ mit seinem Satz entfällt (2.9)

    // im laufenden Rennen: Kamera aus – nur noch „Startnummer“, im Fenster kein Reiter „Kamera“
    await reiter(page, 'Einstellungen');
    await schalter(page, 'Kamera-Scan').click();
    await expect(schalter(page, 'Kamera-Scan')).toHaveAttribute('aria-pressed', 'false');
    await expect(schalter(page, 'Kamera-Scan')).toContainText('aus · antippen zum Einschalten');
    await pruefeAnsicht(page);
    await reiter(page, 'Race Control');
    await expect(kameraKnopf(page)).toHaveCount(0);
    await expect(nummerKnopf(page)).toHaveCount(1);
    await expect(page.getByText(/Kachel antippen/)).toHaveCount(0);
    await pruefeAnsicht(page);
    await nummerKnopf(page).click();
    const fenster = page.getByRole('dialog', { name: 'Zieleingabe' });
    await expect(fenster.getByRole('tab')).toHaveCount(1);
    await expect(fenster.getByRole('tab', { name: /Kamera/ })).toHaveCount(0);
    await page.clock.fastForward(60_000);
    await fenster.getByRole('button', { name: 'Ziffer 1' }).click();
    await fenster.getByRole('button', { name: '✓ Anna im Ziel' }).click();
    await fenster.getByRole('button', { name: 'Schließen' }).click();
    await expect(kachel(page, 'Anna')).toContainText('01:00');

    // umgekehrt: Nummer aus, Kamera an – „123“ fehlt auch im Leaderboard und im Korrekturmodus
    await reiter(page, 'Einstellungen');
    await schalter(page, 'Kamera-Scan').click();
    await schalter(page, 'Startnummer eintippen').click();
    await expect(schalter(page, 'Startnummer eintippen')).toHaveAttribute('aria-pressed', 'false');
    await reiter(page, 'Race Control');
    await expect(nummerKnopf(page)).toHaveCount(0);
    await expect(kameraKnopf(page)).toHaveCount(1);
    await expect(page.getByText(/Kachel antippen/)).toHaveCount(0);
    await pruefeAnsicht(page);
    await kameraKnopf(page).click();
    await expect(fenster.getByRole('tab')).toHaveCount(1);
    await expect(fenster.getByRole('tab', { name: /Nummer/ })).toHaveCount(0);
    await expect(fenster.getByRole('button', { name: /Nummer eintippen|Zur Nummer/ })).toHaveCount(0);
    await zeigeCode(page, 'AR002');
    await expect(async () => { await page.clock.runFor(300); await expect(fenster.getByRole('status')).toContainText('✓ 02 · Ben', { timeout: 500 }); }).toPass();
    await zeigeCode(page, null);
    await expect(kachel(page, 'Ben')).toContainText(/01:0\d/);
    await fenster.getByRole('button', { name: 'Schließen' }).click();
    await aktion(page, 'Korrekturmodus');
    await expect(nummerKnopf(page)).toHaveCount(0);
    await korrektur.beenden(page);
    await reiter(page, 'Leaderboard');
    await expect(page.getByRole('button', { name: /im Ziel erfassen/ })).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Startnummer eingeben' })).toHaveCount(0);
    // auch im laufenden Rennen ist die Zeile von Platz 1 nicht eingefärbt
    const [anna, cleo] = await Promise.all(['Anna', 'Cleo'].map(n => stil(zeile(page, n))));
    expect(anna!.farbe).toBe(GOLD);
    expect([anna!.flaeche, cleo!.flaeche]).toEqual([OHNE, OHNE]);

    // beide aus: kein Knopf, kein Fenster „Zieleingabe“ – die Kacheln nutzen den Platz, Antippen geht weiter
    await reiter(page, 'Einstellungen');
    await schalter(page, 'Kamera-Scan').click();
    await expect(schalter(page, 'Kamera-Scan')).toHaveAttribute('aria-pressed', 'false');
    await reiter(page, 'Race Control');
    await expect(nummerKnopf(page)).toHaveCount(0);
    await expect(kameraKnopf(page)).toHaveCount(0);
    await expect(page.locator('.rc-eingabe')).toHaveCount(0);
    await expect(page.locator('.rc-eingabe-unten')).toHaveCount(0);
    await expect(page.getByText(/Kachel antippen/)).toHaveCount(0);
    await pruefeAnsicht(page);
    await page.clock.fastForward(30_000);
    await kachel(page, 'Cleo').click();
    await expect(kachel(page, 'Cleo')).toContainText(/01:3\d/);

    // die Auswahl bleibt nach dem Neuladen; wieder eingeschaltet sind die Knöpfe zurück
    await neuLaden(page);
    await expect(nummerKnopf(page)).toHaveCount(0);
    await expect(kameraKnopf(page)).toHaveCount(0);
    await reiter(page, 'Einstellungen');
    await schalter(page, 'Startnummer eintippen').click();
    await schalter(page, 'Kamera-Scan').click();
    await reiter(page, 'Race Control');
    await expect(nummerKnopf(page)).toHaveCount(1);
    await expect(kameraKnopf(page)).toHaveCount(1);
  });

  test('Pace Race: ohne „Startnummer eintippen“ und „Kamera-Scan“ stehen über den Kacheln keine Knöpfe', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Lauftreff-Abend', { format: 'Pace Race', teilnehmer: VIER });
    await reiter(page, 'Einstellungen');
    await schalter(page, 'Startnummer eintippen').click();
    await reiter(page, 'Race Control');
    await starten(page);
    await expect(nummerKnopf(page)).toHaveCount(0);
    await expect(kameraKnopf(page)).toHaveCount(1);
    await reiter(page, 'Einstellungen');
    await schalter(page, 'Kamera-Scan').click();
    await reiter(page, 'Race Control');
    await expect(kameraKnopf(page)).toHaveCount(0);
    await expect(page.locator('.rc-filter-eingabe')).toHaveCount(0);
    await pruefeAnsicht(page);
    await page.clock.fastForward(240_000);
    await kachel(page, 'Anna').click();
    await expect(kachel(page, 'Anna')).toContainText('✓ 04:00');
  });
});
