/*
  Schätzlauf, das fünfte Format (Teilpaket 3.3; design/AENDERUNGEN.md „Schätzlauf: Regeln und Screens“,
  Vorlagen in design/paket3/schaetzlauf).
  Teil 1 · Anlegen: „Was wird geschätzt?“, Prognosen in Schritt 3, Fenster „Prognosen“ und die Rückfrage beim Start.
  Teil 2 · Durchführen: Uhr und Zeiten verdeckt, Knopf „Zeiten zeigen“, „Alle im Ziel“, Auflösung Platz für Platz
  (übersteht das Neuladen), Gleichstand, Siegerehrung und Endstand; Urkunden und „Meine Events“ verraten vorher nichts.
  Teil 3 · Korrigieren: Prognose und Zielzeit im Korrekturmodus, Nachmeldung nach dem Start.
*/
import { test, expect } from './hilfen';
import type { Page } from '@playwright/test';
import { aktion, bisRennenBereit, gleichstandUeberspringen, kachel, korrektur, legeEventAn, neuLaden, pruefeAnsicht, start, starten, zuMeineEvents } from './hilfen';

type Person = [name: string, prognose?: string];
/** Das Feld der Vorlagen: fünf mit Prognose, Finn ohne. */
const FELD: Person[] = [['Mia', '27:30'], ['Noah', '24:00'], ['Lina', '29:00'], ['Paul', '26:00'], ['Ella', '25:30'], ['Finn']];
const ZEITEN: [string, string][] = [['Noah', '24:41'], ['Ella', '25:09'], ['Paul', '27:12'], ['Mia', '27:18'], ['Lina', '28:56'], ['Finn', '29:35']];

const feld = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
const prognose = (page: Page, name: string) => feld(page, `Prognose von ${name}`);
const tafel = (page: Page) => page.getByRole('region', { name: 'Leaderboard' });
const zeilen = (page: Page) => tafel(page).getByRole('button').allInnerTexts().then(l => l.map(x => x.replace(/\s+/g, ' ').trim()));
const uhrVerdeckt = (page: Page) => page.getByRole('img', { name: 'Rennzeit verdeckt' });
const uhr = (page: Page) => page.getByRole('timer', { name: 'Rennzeit' });
const zeigen = (page: Page) => page.getByRole('button', { name: 'Zeiten zeigen' });
const reiter = (page: Page, name: 'Leaderboard' | 'Race Control') => page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name });
const aufdecken = (page: Page, platz: number) => page.getByRole('button', { name: `Platz ${platz} aufdecken` });
const schon = (page: Page) => page.getByRole('region', { name: 'Schon aufgedeckt' });
const stufe = (page: Page, platz: number) => page.getByRole('list', { name: 'Podest' }).getByRole('listitem').nth(platz - 1);

async function tippe(page: Page, wo: ReturnType<typeof feld>, wert: string) {
  await wo.fill(wert);
  await wo.press('Enter');
}

/**
 * Legt einen Schätzlauf an und geht bis „Rennen bereit“. Danach steht die Uhr des Tests: Sie läuft nur, wenn der Test
 * sie vorstellt – so stimmen die Zielzeiten auf die Sekunde.
 */
async function bereit(page: Page, name: string, personen: Person[], { zielzeit, gleichstand13 }: { /** „Gleiche Zielzeit für alle“ mit dieser Zeit */ zielzeit?: string; gleichstand13?: boolean } = {}) {
  await page.clock.install({ time: new Date('2026-12-04T17:00:00') });
  await bisRennenBereit(page, name, {
    format: 'Schätzlauf', teilnehmer: personen.map(p => p[0]),
    strecke: async () => {
      if (zielzeit) {
        await page.getByRole('radio', { name: 'Gleiche Zielzeit für alle' }).click();
        await tippe(page, feld(page, 'Zielzeit für alle'), zielzeit);
      }
      if (gleichstand13) await gleichstandUeberspringen(page);
    },
    nachTeilnehmer: async () => {
      for (const [wer, zeit] of personen) if (zeit && !zielzeit) { await tippe(page, prognose(page, wer), zeit); await expect(prognose(page, wer)).toHaveValue(zeit); }
    }
  });
  await page.clock.pauseAt(new Date('2026-12-04T18:00:00'));
}

/** Startet (ohne Countdown) und gibt die Funktion zurück, die eine Person zur angegebenen Rennzeit ins Ziel bringt. */
async function los(page: Page, { ohnePrognose = false } = {}) {
  await starten(page);
  if (ohnePrognose) await page.getByRole('dialog').getByRole('button', { name: 'Ohne Prognose starten' }).click();
  await expect(uhrVerdeckt(page)).toBeVisible();
  let jetzt = 0;
  const vor = async (zeit: string) => {
    const [min, sek] = zeit.split(':').map(Number) as [number, number];
    const ziel = min * 60 + sek;
    await page.clock.fastForward((ziel - jetzt) * 1000);
    jetzt = ziel;
  };
  return { vor, ziel: async (wer: string, zeit: string) => { await vor(zeit); await kachel(page, wer).click(); await expect(kachel(page, wer)).toContainText('im Ziel'); } };
}
/** das Rennen der Vorlagen bis „Alle im Ziel“ */
async function gelaufen(page: Page, name = 'Schätzabend') {
  await bereit(page, name, FELD);
  const { ziel } = await los(page, { ohnePrognose: true });
  for (const [wer, zeit] of ZEITEN) {
    if (wer === ZEITEN[ZEITEN.length - 1]![0]) { await page.clock.fastForward(1); }
    if (wer !== 'Finn') await ziel(wer, zeit);
  }
  // der letzte Zieleinlauf beendet das Rennen: Die Kacheln von Race Control gibt es dann nicht mehr
  const [wer, zeit] = ZEITEN[ZEITEN.length - 1]!;
  const [min, sek] = zeit.split(':').map(Number) as [number, number];
  await page.clock.fastForward((min * 60 + sek - (28 * 60 + 56)) * 1000 - 1);
  await kachel(page, wer).click();
  await expect(page.getByText('Alle im Ziel').first()).toBeVisible();
}

test.describe('Schätzlauf anlegen', () => {
  test('Schritt 2 und 3: „Was wird geschätzt?“, Strecke, Prognosen je Person mit Zähler; Testlauf und „Dein Rennen steht!“ nennen die Wertung', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Schätzabend', { format: 'Schätzlauf', bis: 2 });
    await expect(page.getByText('Was wird geschätzt?')).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Eigene Prognose' })).toBeChecked();
    await expect(page.getByText('Jede Person schätzt vor dem Start ihre eigene Zeit. Fair für alle Tempos.')).toBeVisible();
    await expect(feld(page, 'Länge der Strecke')).toHaveValue('5');
    await expect(feld(page, 'Zielzeit für alle')).toHaveCount(0);
    await expect(feld(page, 'Anzahl Runden')).toHaveCount(0);
    await pruefeAnsicht(page);

    // „Gleiche Zielzeit für alle“ zeigt das Feld für die Zielzeit – und zurück
    await page.getByRole('radio', { name: 'Gleiche Zielzeit für alle' }).click();
    await expect(feld(page, 'Zielzeit für alle')).toBeVisible();
    await pruefeAnsicht(page);
    await page.getByRole('radio', { name: 'Eigene Prognose' }).click();
    await expect(feld(page, 'Zielzeit für alle')).toHaveCount(0);

    await page.getByRole('button', { name: 'Weiter: Teilnehmer' }).click();
    await expect(page.getByRole('heading', { name: 'Wer läuft mit – und wie schnell?' })).toBeVisible();
    for (const wer of ['Mia', 'Noah', 'Finn']) { await page.getByLabel('Person hinzufügen').fill(wer); await page.getByLabel('Person hinzufügen').press('Enter'); await expect(prognose(page, wer)).toBeVisible(); }
    await expect(page.getByText('3 Teilnehmer · 0 von 3 Prognosen')).toBeVisible();
    await tippe(page, prognose(page, 'Mia'), '27:30');
    // ab einer Stunde als Minuten eintippen: „75:00“ wird „1:15:00“
    await tippe(page, prognose(page, 'Noah'), '75:00');
    await expect(prognose(page, 'Noah')).toHaveValue('1:15:00');
    await expect(page.getByText('3 Teilnehmer · 2 von 3 Prognosen')).toBeVisible();
    await expect(page.getByText('2 von 3 eingetragen')).toBeVisible();
    // Unsinn wird nicht gespeichert
    await tippe(page, prognose(page, 'Finn'), 'bald');
    await expect(prognose(page, 'Finn')).toHaveValue('');
    await expect(page.getByText('Bitte als Minuten und Sekunden eintragen, zum Beispiel 27:30.')).toBeVisible();
    await pruefeAnsicht(page);

    await page.getByRole('button', { name: 'Weiter: Testlauf' }).click();
    await expect(page.getByText('Eigene Prognose', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Event speichern' }).click();
    await expect(page.getByRole('heading', { name: 'Dein Rennen steht!' })).toBeVisible();
    await pruefeAnsicht(page);
  });

  test('„Rennen bereit“: Kacheln sagen nur, ob eine Prognose da ist; Fenster „Prognosen“ zum Nachtragen; fehlt eine, fragt der Start nach', async ({ page }) => {
    await bereit(page, 'Schätzabend', FELD);
    await expect(page.getByText('5 von 6 Prognosen')).toBeVisible();
    await expect(page.getByText('Zeiten verdeckt')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Mia: am Start, mit Prognose/ })).toContainText('✓ Prognose');
    await expect(page.getByRole('button', { name: /^Finn: am Start, Prognose fehlt/ })).toContainText('Prognose fehlt');
    // die Prognosen selbst stehen nirgends
    await expect(page.getByRole('main')).not.toContainText('27:30');
    await pruefeAnsicht(page);

    // Fenster „Prognosen“: alle Werte, ändern und nachtragen
    await page.getByRole('button', { name: 'Prognosen · 5 von 6' }).click();
    const fenster = page.getByRole('dialog', { name: 'Prognosen' });
    await expect(prognose(page, 'Mia')).toHaveValue('27:30');
    await pruefeAnsicht(page);
    await tippe(page, prognose(page, 'Mia'), '27:45');
    await fenster.getByRole('button', { name: 'Fertig' }).click();
    await expect(fenster).toHaveCount(0);

    // Start mit fehlender Prognose: Rückfrage; „Zurück“ startet nicht
    await starten(page);
    const frage = page.getByRole('dialog', { name: 'Eine Prognose fehlt' });
    await expect(frage).toContainText('Wer ohne Prognose startet, läuft außer Wertung mit.');
    await expect(frage.getByRole('button', { name: 'Ohne Prognose starten' })).toBeVisible();
    await pruefeAnsicht(page);
    await frage.getByRole('button', { name: 'Zurück' }).click();
    await expect(page.getByText('Startbereit', { exact: true }).first()).toBeVisible();

    // „Nicht angetreten“ in der Rückfrage: Der Knopf heißt dann „Rennen starten“; die Wahl lässt sich zurücknehmen
    await starten(page);
    await frage.getByRole('button', { name: 'Finn: nicht angetreten' }).click();
    await expect(frage.getByRole('button', { name: 'Rennen starten' })).toBeVisible();
    await frage.getByRole('button', { name: 'Finn: nicht angetreten' }).click();
    await expect(frage.getByRole('button', { name: 'Ohne Prognose starten' })).toBeVisible();
    // Prognose gleich eintragen: auch dann „Rennen starten“
    await tippe(page, prognose(page, 'Finn'), '30:00');
    await frage.getByRole('button', { name: 'Rennen starten' }).click();
    await expect(uhrVerdeckt(page)).toBeVisible();
    await expect(page.getByText('Rennen läuft').first()).toBeVisible();
  });
});

test.describe('Schätzlauf durchführen', () => {
  test('im Rennen sind Uhr und Zeiten verdeckt; „Zeiten zeigen“ schaltet sie ein und aus; nach dem Neuladen sind sie wieder verdeckt', async ({ page }) => {
    await bereit(page, 'Schätzabend', FELD);
    const { ziel, vor } = await los(page, { ohnePrognose: true });
    await expect(uhr(page)).toHaveCount(0);
    await expect(page.getByText(/Schätzlauf · 5 km · Uhr verdeckt/i)).toBeVisible();
    await ziel('Noah', '24:41');
    await ziel('Ella', '25:09');
    await vor('27:15');
    // nirgends eine Zeit: weder Uhr noch Kachel noch „Zuletzt“ noch die Meldung
    await expect(kachel(page, 'Noah')).toContainText('✓ im Ziel');
    await expect(kachel(page, 'Mia')).toContainText('unterwegs');
    await expect(page.locator('body')).not.toContainText(/\d\d:\d\d/);
    await pruefeAnsicht(page);

    // Leaderboard verdeckt: Liste nach Startnummer, ohne Plätze
    await reiter(page, 'Leaderboard').click();
    await expect(tafel(page)).toBeVisible();
    expect(await zeilen(page)).toEqual(['01 Mia unterwegs', '02 Noah ✓ im Ziel', '03 Lina unterwegs', '04 Paul unterwegs', '05 Ella ✓ im Ziel', '06 Finn unterwegs']);
    await expect(page.locator('body')).not.toContainText(/\d\d:\d\d/);
    await expect(page.getByText('Zeiten und Plätze bleiben bis zur Auflösung verdeckt.')).toBeVisible();
    await pruefeAnsicht(page);

    // „Zeiten zeigen“: Uhr, Prognose und gelaufene Zeit – aber keine Abweichung, keine Plätze
    await zeigen(page).click();
    await expect(zeigen(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(uhr(page)).toHaveText('27:15');
    await expect(tafel(page)).toContainText('24:41');
    await expect(tafel(page)).toContainText('24:00');
    await expect(tafel(page)).not.toContainText(/[+−]0:\d\d/);
    await expect(page.getByText('Abweichung und Plätze zeigt erst die Auflösung.')).toBeVisible();
    await pruefeAnsicht(page);

    // gilt auch in Race Control: Kachel mit Zeit und Prognose
    await reiter(page, 'Race Control').click();
    await expect(uhr(page)).toHaveText('27:15');
    await expect(kachel(page, 'Noah')).toContainText('24:41');
    await expect(page.getByText(/Zeiten sichtbar/i)).toBeVisible();
    await pruefeAnsicht(page);
    await zeigen(page).click();
    await expect(uhrVerdeckt(page)).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/\d\d:\d\d/);

    // eingeschaltet und neu geladen: wieder verdeckt
    await zeigen(page).click();
    await expect(uhr(page)).toBeVisible();
    await neuLaden(page);
    await expect(uhrVerdeckt(page)).toBeVisible();
    await expect(uhr(page)).toHaveCount(0);
  });

  test('„Alle im Ziel“ → Auflösung Platz für Platz von hinten; nach dem Neuladen geht es beim selben Platz weiter; am Ende „Lina gewinnt!“ und der Endstand', async ({ page }) => {
    test.setTimeout(60_000);
    // Eventname ohne Umlaut: Der Testbrowser nennt eine gespeicherte Datei mit Umlaut im Namen nur „download“
    await gelaufen(page, 'Feierabendlauf');
    await expect(page.getByText('6 von 6')).toBeVisible();
    await expect(page.getByText('Zeiten und Plätze noch verdeckt')).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/\d\d:\d\d/);
    await pruefeAnsicht(page);
    const adresse = page.url();

    // vor der Auflösung verraten weder „Meine Events“ noch die Urkunden etwas
    await zuMeineEvents(page);
    await expect(page.locator('.me-karte').first()).toContainText('Zeiten und Plätze noch verdeckt');
    await expect(page.locator('.me-karte').first()).not.toContainText(/Lina|\d\d:\d\d/);
    await page.goto(adresse.replace(/(#\/event\/[^/]+).*$/, '$1/urkunden'));
    await expect(page.getByText('Erst nach der Auflösung')).toBeVisible();
    await expect(page.getByRole('button', { name: /Urkunden · eine PDF/ })).toBeDisabled();
    await pruefeAnsicht(page);
    await page.getByRole('link', { name: 'Zum Rennen' }).click();
    // auch die Excel-Datei gibt es erst nach der Auflösung
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
    await page.getByRole('button', { name: /^Ergebnisliste exportieren/ }).click();
    await expect(page.getByText('Urkunden, Ergebnisbild und Excel-Datei gibt es beim Schätzlauf erst, wenn die Auflösung gezeigt wurde')).toBeVisible();
    await reiter(page, 'Leaderboard').click();

    // Leaderboard vor der Auflösung: weiter die verdeckte Liste, mit dem Knopf „Auflösung starten“
    await expect(tafel(page)).toBeVisible();
    expect((await zeilen(page))[0]).toBe('01 Mia ✓ im Ziel');
    await page.getByRole('button', { name: 'Auflösung starten' }).click();
    await expect(page.getByRole('heading', { name: 'Wer hat am besten geschätzt?' })).toBeVisible();
    await expect(page.getByText('Noch ist alles verdeckt. Es geht von hinten nach vorn.')).toBeVisible();
    for (const platz of [1, 2, 3]) await expect(stufe(page, platz)).toHaveAccessibleName(`Platz ${platz}: noch verdeckt`);
    // wer keinen Platz hat, steht von Beginn an da
    await expect(schon(page)).toContainText('Finn');
    await expect(schon(page)).toContainText('ohne Prognose');
    await expect(page.getByRole('button', { name: 'Einen Platz zurück' })).toBeDisabled();
    await pruefeAnsicht(page);

    await aufdecken(page, 5).click();
    await expect(schon(page)).toContainText('Paul');
    await expect(schon(page)).toContainText('+1:12');
    await aufdecken(page, 4).click();
    await expect(schon(page)).toContainText('Noah');
    await expect(schon(page)).toContainText('+0:41');
    await expect(page.getByText('Platz 4 und 5 sind aufgedeckt, jetzt kommt das Podest.')).toBeVisible();

    // Neu laden mitten in der Auflösung: derselbe Stand – nicht von vorn, nicht alles aufgedeckt
    await neuLaden(page);
    await expect(aufdecken(page, 3)).toBeVisible();
    await expect(schon(page)).toContainText('Noah');
    await expect(schon(page)).toContainText('Paul');
    for (const platz of [1, 2, 3]) await expect(stufe(page, platz)).toHaveAccessibleName(`Platz ${platz}: noch verdeckt`);
    await expect(page.locator('body')).not.toContainText(/Lina|Mia|Ella/);
    // auch Race Control weiß, dass die Auflösung läuft
    await reiter(page, 'Race Control').click();
    await expect(page.getByText('Die Auflösung läuft')).toBeVisible();
    await page.getByRole('button', { name: /Auflösung\s*Weiter/ }).click();
    await expect(aufdecken(page, 3)).toBeVisible();

    // „Einen Platz zurück“ verdeckt den letzten Platz wieder
    await page.getByRole('button', { name: 'Einen Platz zurück' }).click();
    await expect(aufdecken(page, 4)).toBeVisible();
    await expect(schon(page)).not.toContainText('Noah');
    await aufdecken(page, 4).click();

    await aufdecken(page, 3).click();
    await expect(stufe(page, 3)).toContainText('Ella');
    await expect(stufe(page, 3)).toContainText('−0:21');
    await expect(stufe(page, 1)).toHaveAccessibleName('Platz 1: noch verdeckt');
    await pruefeAnsicht(page);
    await aufdecken(page, 2).click();
    await expect(stufe(page, 2)).toContainText('Mia');
    // mit dem letzten Platz springt die Seite nach oben, damit „… gewinnt!“ zu sehen ist (auf dem Smartphone blieb sie unten stehen)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await aufdecken(page, 1).click();
    await expect(page.getByRole('heading', { name: 'Lina gewinnt!' })).toBeInViewport();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

    // aufgelöst: Siegerehrung
    await expect(page.getByRole('heading', { name: 'Lina gewinnt!' })).toBeVisible();
    await expect(page.getByText('5 km · beste Schätzung: nur 4 Sekunden neben der eigenen Prognose')).toBeVisible();
    await expect(stufe(page, 1)).toContainText('geschätzt 29:00 · gelaufen 28:56');
    await expect(stufe(page, 1)).toContainText('−0:04');
    await expect(page.getByRole('region', { name: 'Schnellste Zeit' })).toContainText(/Noah\s*24:41/);
    await pruefeAnsicht(page);

    // Endstand
    await page.getByRole('button', { name: /Ganzen Endstand ansehen/ }).click();
    await expect(tafel(page)).toBeVisible();
    const stand = await zeilen(page);
    expect(stand.map(z => z.replace(/ \d\d /, ' '))).toEqual(test.info().project.name === 'Smartphone'
      ? ['1 Lina 29:00 → 28:56 −0:04', '2 Mia 27:30 → 27:18 −0:12', '3 Ella 25:30 → 25:09 −0:21', '4 Noah 24:00 → 24:41 +0:41', '5 Paul 26:00 → 27:12 +1:12', '– Finn – → 29:35 a. W.']
      : ['1 Lina 29:00 28:56 −0:04', '2 Mia 27:30 27:18 −0:12', '3 Ella 25:30 25:09 −0:21', '4 Noah 24:00 24:41 +0:41', '5 Paul 26:00 27:12 +1:12', '– Finn – 29:35 a. W.']);
    await expect(page.getByText('nur 4 Sekunden neben der Prognose')).toBeVisible();
    await expect(page.getByText('24:41 · Platz 4 in der Wertung')).toBeVisible();
    await pruefeAnsicht(page);

    // nach der Auflösung kommt die Excel-Datei
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
    const laden = page.waitForEvent('download');
    await page.getByRole('button', { name: /^Ergebnisliste exportieren/ }).click();
    expect((await laden).suggestedFilename()).toMatch(/^Feierabendlauf \d{4}-\d\d-\d\d\.xlsx$/);
    await reiter(page, 'Leaderboard').click();

    // Neu laden nach der Auflösung: Sie bleibt gezeigt; „Meine Events“ nennt jetzt die Siegerin
    await neuLaden(page);
    await expect(page.getByRole('heading', { name: 'Lina gewinnt!' }).or(tafel(page)).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Auflösung starten' })).toHaveCount(0);
    await zuMeineEvents(page);
    await expect(page.locator('.me-karte').first()).toContainText('Lina');
    await expect(page.locator('.me-karte').first()).toContainText('−0:04');
    await expect(page.locator('.me-karte').first()).not.toContainText('noch verdeckt');
  });

  test('„Alle auf einmal zeigen“ überspringt das Aufdecken; die Urkunden zeigen Abweichung, Prognose und gelaufene Zeit', async ({ page }) => {
    test.setTimeout(60_000);
    await gelaufen(page);
    await page.getByRole('button', { name: 'Alle auf einmal zeigen' }).click();
    await expect(page.getByRole('heading', { name: 'Lina gewinnt!' })).toBeVisible();
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    const blatt = page.locator('.dr-links');
    await expect(blatt).toContainText('Neben der eigenen Prognose');
    await expect(blatt).toContainText('−0:04');
    await expect(blatt).toContainText('4 Sekunden schneller als geschätzt');
    await expect(blatt).toContainText(/Prognose\s*29:00/);
    await expect(blatt).toContainText(/Gelaufen\s*28:56/);
    await expect(blatt).toContainText('Schätzwertung');
    await expect(page.getByRole('button', { name: 'Alle 6 Urkunden · eine PDF' })).toBeEnabled();
    await expect(page.getByRole('switch', { name: 'Zieleinlauf zeigen' })).toHaveCount(0);
    await pruefeAnsicht(page);
    // Noah: Platz 4 und die schnellste Zeit im Feld
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Nächste Person' }).click();
    await expect(blatt).toContainText('Platz 4 von 5 in der Schätzwertung');
    await expect(blatt).toContainText('Schnellste Zeit');
    // Finn: ohne Prognose
    for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Nächste Person' }).click();
    await expect(blatt).toContainText('ohne Prognose gelaufen');
    await expect(blatt).toContainText('29:35');
  });

  test('„Alle zeigen“ mitten in der Auflösung: Die Seite springt nach oben, „… gewinnt!“ ist zu sehen', async ({ page }) => {
    test.setTimeout(60_000);
    await gelaufen(page);
    await page.getByRole('button', { name: /Auflösung\s*Starten/ }).click();
    await aufdecken(page, 5).click();
    await expect(schon(page)).toContainText('Paul');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.getByRole('button', { name: 'Alle zeigen' }).click();
    await expect(page.getByRole('heading', { name: 'Lina gewinnt!' })).toBeInViewport();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('Proberennen: 200 m mit kurzen Prognosen – wer die Beispiel-Läufer nach ein paar Sekunden antippt, bekommt Abweichungen von Sekunden, nicht von Minuten', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-04T18:00:00') });
    await page.goto('/?probe=schaetzlauf');
    await expect(page.getByRole('region', { name: 'Proberennen' })).toContainText('Proberennen · Schätzlauf');
    await expect(page.getByText(/Schätzlauf · 200 m/i).first()).toBeVisible();
    // fünf kurze Prognosen zwischen 0:20 und 0:45, Finn ohne
    await page.getByRole('button', { name: 'Prognosen · 5 von 6' }).click();
    for (const [wer, zeit] of [['Mia', '0:30'], ['Noah', '0:20'], ['Lina', '0:45'], ['Paul', '0:35'], ['Ella', '0:25'], ['Finn', '']] as const) await expect(prognose(page, wer)).toHaveValue(zeit);
    await page.getByRole('dialog', { name: 'Prognosen' }).getByRole('button', { name: 'Fertig' }).click();
    await starten(page);
    await page.getByRole('dialog').getByRole('button', { name: 'Ohne Prognose starten' }).click();
    await page.clock.runFor(5000); // ein Start-Countdown, falls eingeschaltet
    await expect(uhrVerdeckt(page)).toBeVisible();
    // alle paar Sekunden kommt jemand ins Ziel
    for (const wer of ['Noah', 'Ella', 'Mia', 'Paul', 'Lina', 'Finn']) {
      await page.clock.runFor(6000);
      await kachel(page, wer).click();
    }
    await page.getByRole('button', { name: 'Alle auf einmal zeigen' }).click();
    await expect(page.getByRole('heading', { name: /gewinnt!|gewinnen!/ })).toBeVisible();
    await page.getByRole('button', { name: /Ganzen Endstand ansehen/ }).click();
    const stand = await zeilen(page);
    expect(stand).toHaveLength(6);
    // jede Abweichung liegt unter einer Minute, jede Zeit auch
    for (const z of stand.slice(0, 5)) expect(z).toMatch(/ [+−±]0:\d\d$/);
    expect(stand.join(' ')).not.toMatch(/\d\d:\d\d|[1-9]:\d\d/);
    expect(stand[5]).toMatch(/Finn .*a\. W\.$/);
  });

  test('Gleichstand: −0:04 und +0:04 teilen sich den Platz und werden zusammen aufgedeckt (1, 1, 3)', async ({ page }) => {
    await bereit(page, 'Gleichstand', [['Anna', '25:00'], ['Ben', '25:00'], ['Cleo', '26:00'], ['Dana', '27:00']], { gleichstand13: true });
    const { ziel, vor } = await los(page);
    await ziel('Anna', '24:56');
    await ziel('Ben', '25:04');
    await ziel('Cleo', '26:30');
    await vor('28:00');
    await kachel(page, 'Dana').click();
    await page.getByRole('button', { name: /Auflösung\s*Starten/ }).click();
    await expect(page.getByRole('heading', { name: 'Wer hat am besten geschätzt?' })).toBeVisible();
    // Platz 2 gibt es nicht: Podest mit Platz 1 und 3, Dana auf Platz 4
    await aufdecken(page, 4).click();
    await expect(schon(page)).toContainText(/4\s*Dana\s*\+1:00/);
    await aufdecken(page, 3).click();
    await expect(page.getByRole('list', { name: 'Podest' })).toContainText('Cleo');
    await expect(aufdecken(page, 2)).toHaveCount(0);
    await aufdecken(page, 1).click();
    await expect(page.getByRole('heading', { name: 'Anna und Ben gewinnen!' })).toBeVisible();
    const erste = page.getByRole('list', { name: 'Podest' }).getByRole('listitem').first();
    await expect(erste).toContainText('Anna');
    await expect(erste).toContainText('Ben');
    await expect(erste).toContainText('±0:04');
    await pruefeAnsicht(page);
    await page.getByRole('button', { name: /Ganzen Endstand ansehen/ }).click();
    expect((await zeilen(page)).map(z => z.split(' ').slice(0, 2).join(' '))).toEqual(['1 Anna', '1 Ben', '3 Cleo', '4 Dana']);
    await expect(tafel(page)).toContainText('−0:04');
    await expect(tafel(page)).toContainText('+0:04');
  });
});

test.describe('Schätzlauf korrigieren', () => {
  test('Eigene Prognose: Nachmeldung nach dem Start läuft außer Wertung, bis die Prognose im Korrekturmodus nachgetragen ist; Tippfehler lassen sich dort korrigieren', async ({ page }) => {
    test.setTimeout(60_000);
    await bereit(page, 'Schätzabend', [['Mia', '27:30'], ['Noah', '24:00']]);
    // vor dem Start: Nachmeldung mit Prognose
    await page.getByRole('button', { name: '+ Nachmeldung' }).click();
    let fenster = page.getByRole('dialog');
    await fenster.getByLabel('Name', { exact: true }).fill('Lina');
    await fenster.getByLabel('Prognose (min:sek)').fill('29:00');
    await pruefeAnsicht(page);
    await fenster.getByRole('button', { name: /hinzufügen$/ }).click();
    await expect(page.getByRole('button', { name: /^Lina: am Start, mit Prognose/ })).toBeVisible();

    const { ziel, vor } = await los(page);
    // nach dem Start: kein Prognosefeld mehr, dafür der Hinweis
    await vor('2:00');
    await aktion(page, 'Teilnehmer nachmelden');
    fenster = page.getByRole('dialog');
    await expect(fenster.getByLabel('Prognose (min:sek)')).toHaveCount(0);
    await expect(fenster).toContainText('Die Person läuft außer Wertung mit, bis du ihre Prognose im Korrekturmodus nachträgst.');
    await fenster.getByLabel('Name', { exact: true }).fill('Paul');
    await fenster.getByRole('button', { name: /hinzufügen$/ }).click();
    await expect(kachel(page, 'Paul')).toBeVisible();

    await ziel('Noah', '24:41');
    // Korrekturmodus: Pauls Prognose nachtragen, Mias Tippfehler korrigieren
    await aktion(page, 'Korrekturmodus');
    await korrektur.waehle(page, 'Paul');
    await expect(korrektur.karte(page)).toContainText('Seit dem Start gesperrt. Hier korrigierst du Tippfehler oder trägst eine Prognose nach.');
    await pruefeAnsicht(page);
    await prognose(page, 'Paul').fill('26:00');
    await korrektur.karte(page).getByRole('button', { name: 'Prognose speichern' }).click();
    await expect(page.getByText('Prognose von Paul gespeichert')).toBeVisible();
    await korrektur.waehle(page, 'Mia');
    await expect(prognose(page, 'Mia')).toHaveValue('27:30');
    await prognose(page, 'Mia').fill('27:20');
    await korrektur.karte(page).getByRole('button', { name: 'Prognose speichern' }).click();
    await expect(page.getByText('Prognose von Mia gespeichert')).toBeVisible();
    await korrektur.beenden(page);

    await ziel('Paul', '27:12');
    await ziel('Mia', '27:18');
    await vor('28:56');
    await kachel(page, 'Lina').click();
    await page.getByRole('button', { name: 'Alle auf einmal zeigen' }).click();
    await expect(page.getByRole('heading', { name: 'Mia gewinnt!' })).toBeVisible();
    await page.getByRole('button', { name: /Ganzen Endstand ansehen/ }).click();
    expect((await zeilen(page)).map(z => z.replace(/ \d\d /, ' ').replace(/ \S+ → /, ' ').split(' ').filter((_, i, l) => i < 2 || i === l.length - 1).join(' '))).toEqual(['1 Mia −0:02', '2 Lina −0:04', '3 Noah +0:41', '4 Paul +1:12']);
  });

  test('Gleiche Zielzeit für alle: keine Prognosen; Race Control nennt die Zielzeit; Nachmeldung nach dem Start wird normal gewertet; die Zielzeit lässt sich im Korrekturmodus ändern', async ({ page }) => {
    test.setTimeout(60_000);
    await bereit(page, 'Zielzeit-Lauf', [['Mia'], ['Noah']], { zielzeit: '27:00' });
    await expect(page.getByText('Zielzeit für alle 27:00')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Prognosen ·/ })).toHaveCount(0);
    await expect(page.getByRole('main')).not.toContainText('Prognose');
    await pruefeAnsicht(page);
    const { ziel, vor } = await los(page); // ohne Rückfrage: Es fehlt keine Prognose
    await expect(page.getByText(/Zielzeit für alle 27:00/i).first()).toBeVisible();
    await pruefeAnsicht(page);

    await vor('3:00');
    await aktion(page, 'Teilnehmer nachmelden');
    const fenster = page.getByRole('dialog');
    await expect(fenster).toContainText('Das Rennen läuft: Die Zeit der Person zählt ab dem gemeinsamen Start.');
    await expect(fenster.getByLabel('Prognose (min:sek)')).toHaveCount(0);
    await fenster.getByLabel('Name', { exact: true }).fill('Lina');
    await fenster.getByRole('button', { name: /hinzufügen$/ }).click();

    await ziel('Noah', '26:20');
    await ziel('Mia', '27:18');
    // die Zielzeit war falsch eingetragen: im Korrekturmodus auf 28:30
    await aktion(page, 'Korrekturmodus');
    await page.getByRole('button', { name: 'Zielzeit für alle · 27:00' }).click();
    const wahl = page.getByRole('dialog', { name: 'Zielzeit für alle korrigieren' });
    await expect(wahl).toContainText('Eine Korrektur gilt für alle und rechnet die Plätze neu.');
    await pruefeAnsicht(page);
    await wahl.getByLabel('Zielzeit für alle').fill('28:30');
    await wahl.getByRole('button', { name: 'Zielzeit speichern' }).click();
    await expect(page.getByRole('button', { name: 'Zielzeit für alle · 28:30' })).toBeVisible();
    await korrektur.beenden(page);

    await vor('28:56');
    await kachel(page, 'Lina').click();
    await page.getByRole('button', { name: 'Alle auf einmal zeigen' }).click();
    await expect(page.getByRole('heading', { name: 'Lina gewinnt!' })).toBeVisible();
    await expect(page.getByText('beste Schätzung: nur 26 Sekunden neben der Zielzeit')).toBeVisible();
    await page.getByRole('button', { name: /Ganzen Endstand ansehen/ }).click();
    expect((await zeilen(page)).map(z => z.replace(/ \d\d /, ' '))).toEqual(['1 Lina 28:56 +0:26', '2 Mia 27:18 −1:12', '3 Noah 26:20 −2:10']);
    await expect(page.getByText('Wer am nächsten an der Zielzeit 28:30 liegt, gewinnt. Minus = schneller, Plus = langsamer.')).toBeVisible();
    await pruefeAnsicht(page);
  });
});
