/*
  Stoppuhr (Teilpaket 3.5; Vorlagen in design/paket3/freie-zeitmessung, Entscheidungen in docs/05 vom 30.12.2026):
  eine Uhr für alle, jeder Tipp hält für die Person eine Zeit fest, „Neuer Durchgang“ stellt die Uhr auf null.
  Ohne Wertung: keine Plätze, kein „im Ziel“, kein „nicht angetreten“.
  Was gerechnet wird, prüft tests/neu/stoppuhr.test.ts; hier geht es um das, was man sieht und antippt.
  Alle Namen sind erfunden.
*/
import type { Page } from '@playwright/test';
import { test, expect, aktion, bisRennenBereit, kachel, legeEventAn, neuLaden, pruefeAnsicht, start, starten, zuMeineEvents, karte } from './hilfen';

const vor = (page: Page, sek: number) => page.clock.fastForward(sek * 1000);
const uhr = (page: Page) => page.getByRole('timer', { name: 'Zeit seit dem Start des Durchgangs' });
const reiter = (page: Page, name: string) => page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name });
const plus = (page: Page) => page.getByRole('button', { name: 'Länge einer Runde (freiwillig) erhöhen' });

/** Stoppuhr mit Runden à 400 m anlegen und bis „Startbereit“ gehen; die Uhr steht dann auf 18:00. */
async function bereit(page: Page, teilnehmer = ['Mia', 'Noah', 'Lina'], countdown = false) {
  await page.clock.install({ time: new Date('2026-12-04T17:00:00') });
  await bisRennenBereit(page, 'Bahntraining', { format: 'Stoppuhr', teilnehmer, aus: countdown ? [] : ['Start-Countdown'], strecke: async () => { await plus(page).click(); } });
  await page.clock.pauseAt(new Date('2026-12-04T18:00:00'));
}

test.describe('Stoppuhr anlegen', () => {
  test('siebte Formatkachel; Schritt 2 fragt nur, was gezählt wird, und die freiwillige Länge', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Bahntraining', { format: 'Stoppuhr', bis: 2 });
    await page.getByRole('link', { name: 'Zurück', exact: true }).click();
    await expect(page.getByRole('radio')).toHaveCount(7);
    await expect(page.getByRole('radio', { name: /Stoppuhr/ })).toContainText('Ohne Wertung');
    await expect(page.getByRole('radio', { name: /Stoppuhr/ })).toBeChecked();
    await pruefeAnsicht(page);
    await page.getByRole('button', { name: 'Weiter: Strecke & Regeln' }).click();

    const wahl = page.getByRole('radiogroup', { name: 'Was wird gezählt?' });
    await expect(wahl.getByRole('radio', { name: 'Runden' })).toBeChecked();
    await expect(wahl.getByRole('radio')).toHaveText(['Runden', 'Bahnen', 'Zeiten']);
    // die Länge ist freiwillig und anfangs leer: Die Stoppuhr gilt auch für Rad, Ski oder Schwimmen
    await expect(page.getByText('Länge einer Runde (freiwillig)')).toBeVisible();
    await expect(page.getByText('Mit Länge zeigt die App auch Distanz und Tempo.')).toBeVisible();
    await expect(page.locator('.snk-zeile')).toHaveText('Stoppuhr');
    await plus(page).click();
    await expect(page.locator('.snk-zeile')).toHaveText('Stoppuhr · 400 m');
    await wahl.getByRole('radio', { name: 'Bahnen' }).click();
    await expect(page.getByText('Länge einer Bahn (freiwillig)')).toBeVisible();
    await wahl.getByRole('radio', { name: 'Runden' }).click();
    // nichts, was nur zu einem Rennen gehört: keine Runden- oder Zeitvorgabe, keine Startarten
    await expect(page.getByText('Ohne Wertung')).toBeVisible();
    await expect(page.getByRole('radio', { name: 'In Wellen' })).toHaveCount(0);
    await expect(page.getByRole('radiogroup', { name: 'Wertung' })).toHaveCount(0);
    await pruefeAnsicht(page);

    // Optionen: Der „Hinweis bei zu schnellen Zeiten“ fehlt (die Grenzwerte sind fürs Laufen gemacht), ebenso der Gleichstand
    await page.getByRole('button', { name: /^Optionen/ }).click();
    const fenster = page.getByRole('dialog');
    await expect(fenster.getByRole('switch', { name: 'Start-Countdown' })).toBeVisible();
    await expect(fenster.getByRole('switch', { name: 'Hinweis bei zu schnellen Zeiten' })).toHaveCount(0);
    await expect(fenster.getByRole('button', { name: /Bei Gleichstand/ })).toHaveCount(0);
    await page.keyboard.press('Escape');

    // Schritt 3: keine Wertungsgruppen, kein Geschlecht
    await page.getByRole('button', { name: 'Weiter: Teilnehmer' }).click();
    await expect(page.getByRole('heading', { name: 'Wer macht mit?' })).toBeVisible();
    await expect(page.getByText('Wertungsgruppen')).toHaveCount(0);
    await pruefeAnsicht(page);
  });
});

test.describe('Stoppuhr messen', () => {
  test('Startbereit ohne „nicht angetreten“; jeder Tipp hält eine Zeit fest, die Kachel nennt Anzahl und letzte Zeit', async ({ page }) => {
    await bereit(page);
    await expect(page.getByText('Stoppuhr · Runden à 400 m').first()).toBeVisible();
    await expect(page.getByText('Die Uhr startet für alle gemeinsam.')).toBeVisible();
    await expect(page.getByRole('button', { name: /nicht angetreten/ })).toHaveCount(0);
    await expect(reiter(page, 'Übersicht')).toBeVisible();
    await expect(reiter(page, 'Leaderboard')).toHaveCount(0);
    await pruefeAnsicht(page);

    await starten(page);
    await expect(page.getByText('Uhr läuft')).toBeVisible();
    await expect(page.getByText('Rennen läuft')).toHaveCount(0);
    await expect(kachel(page, 'Mia')).toContainText('0 Runden');
    // keine Filter: Niemand ist „unterwegs“ oder „im Ziel“
    await expect(page.getByRole('button', { name: /^Unterwegs \d/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Im Ziel \d/ })).toHaveCount(0);

    await vor(page, 98);
    await kachel(page, 'Noah').click();
    await expect(page.getByText('Noah · Runde 1 · 1:38')).toBeVisible();
    await expect(kachel(page, 'Noah')).toContainText(/1 Runde · (zuletzt )?1:38/);
    // Doppelscanschutz: fünf Sekunden je Person
    await vor(page, 3);
    await kachel(page, 'Noah').click();
    await expect(kachel(page, 'Noah')).toContainText('1 Runde');
    await vor(page, 12);
    await kachel(page, 'Mia').click();
    await vor(page, 85);
    await kachel(page, 'Noah').click();
    // sehr schnelle Zeiten zählen ohne Rückfrage: Es gibt keinen „Hinweis bei zu schnellen Zeiten“
    await expect(kachel(page, 'Noah')).toContainText(/2 Runden · (zuletzt )?1:40/);
    await vor(page, 6);
    await kachel(page, 'Noah').click();
    await expect(kachel(page, 'Noah')).toContainText(/3 Runden · (zuletzt )?0:06/);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(uhr(page)).toHaveText('03:24');
    await pruefeAnsicht(page);

    // nach dem Neuladen steht alles wieder da
    await neuLaden(page);
    await expect(kachel(page, 'Noah')).toContainText('3 Runden');
    await expect(kachel(page, 'Mia')).toContainText(/1 Runde · (zuletzt )?1:53/);
    await expect(kachel(page, 'Lina')).toContainText('0 Runden');
  });

  test('„Neuer Durchgang“ fragt nach, stellt die Uhr auf null und lässt sich zurücknehmen, solange keine Zeit erfasst ist', async ({ page }) => {
    await bereit(page);
    await starten(page);
    await vor(page, 98);
    await kachel(page, 'Noah').click();
    await vor(page, 502); // 10:00
    await expect(uhr(page)).toHaveText('10:00');

    await page.getByRole('button', { name: 'Neuer Durchgang' }).click();
    const frage = page.getByRole('alertdialog', { name: 'Durchgang 2 starten?' });
    await expect(frage).toContainText('Die Uhr beginnt bei null.');
    await pruefeAnsicht(page);
    await frage.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(uhr(page)).toHaveText('10:00');

    await page.getByRole('button', { name: 'Neuer Durchgang' }).click();
    await page.getByRole('button', { name: 'Durchgang 2 starten' }).click();
    await expect(page.getByText('Durchgang 2 läuft')).toBeVisible();
    await expect(uhr(page)).toHaveText('00:00');
    await expect(page.locator('.su-durchgang')).toHaveText(/Durchgang\s*2/);
    // die Zeiten des ersten Durchgangs bleiben
    await expect(kachel(page, 'Noah')).toContainText(/1 Runde · (zuletzt )?1:38/);

    // zurücknehmen: Die Uhr von Durchgang 1 läuft weiter
    await vor(page, 4);
    await page.getByRole('button', { name: 'Durchgang 2 zurücknehmen' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Durchgang 2 zurücknehmen?' })).toContainText('Die Uhr von Durchgang 1 läuft dann weiter');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Zurücknehmen' }).click();
    await expect(page.getByText('Durchgang 2 zurückgenommen')).toBeVisible();
    await expect(uhr(page)).toHaveText('10:04');
    await expect(page.locator('.su-durchgang')).toHaveText(/Durchgang\s*1/);

    // noch einmal starten und messen: Die Zeit zählt ab dem Start des zweiten Durchgangs
    await vor(page, 56); // 11:00
    await page.getByRole('button', { name: 'Neuer Durchgang' }).click();
    await page.getByRole('button', { name: 'Durchgang 2 starten' }).click();
    await vor(page, 96);
    await kachel(page, 'Noah').click();
    await expect(page.getByText('Noah · Runde 1 · 1:36')).toBeVisible();
    await expect(kachel(page, 'Noah')).toContainText(/2 Runden · (zuletzt )?1:36/);
    // mit einer Zeit im Durchgang gibt es kein Zurück mehr
    await expect(page.getByRole('button', { name: 'Durchgang 2 zurücknehmen' })).toHaveCount(0);

    await neuLaden(page);
    await expect(page.locator('.su-durchgang')).toHaveText(/Durchgang\s*2/);
    await expect(kachel(page, 'Noah')).toContainText('2 Runden');
    await vor(page, 4);
    await expect(uhr(page)).toHaveText('01:40');
  });

  test('mit Countdown: „Neuer Durchgang“ zählt wie der Start von 3 herunter', async ({ page }) => {
    await bereit(page, ['Mia', 'Noah'], true);
    await starten(page);
    await expect(page.getByRole('dialog', { name: 'Start' })).toBeVisible();
    await vor(page, 5);
    await expect(uhr(page)).toBeVisible();
    await vor(page, 60);
    await page.getByRole('button', { name: 'Neuer Durchgang' }).click();
    await page.getByRole('button', { name: 'Durchgang 2 starten' }).click();
    await expect(page.getByRole('dialog', { name: 'Durchgang 2', exact: true })).toBeVisible();
    await vor(page, 5);
    await expect(page.locator('.su-durchgang')).toHaveText(/Durchgang\s*2/);
    await expect(uhr(page)).toHaveText(/^00:0[0-3]$/);
  });

  test('„Beenden“ statt „Rennen beenden“: Die Rückfrage kennt weder „unterwegs“ noch „nicht angetreten“; „Meine Events“ zeigt die laufende Uhr', async ({ page }) => {
    await bereit(page);
    await starten(page);
    await vor(page, 98);
    await kachel(page, 'Noah').click();
    await vor(page, 10);

    await zuMeineEvents(page);
    await expect(page.getByText('Durchgang 1', { exact: true })).toBeVisible();
    await expect(page.getByText('Runden à 400 m').first()).toBeVisible();
    await page.getByRole('link', { name: /Rennleitung|Race Control/ }).first().click();

    await aktion(page, 'Beenden');
    const frage = page.getByRole('alertdialog', { name: 'Stoppuhr beenden?' });
    await expect(frage).toContainText('Danach zählt keine Zeit mehr.');
    await expect(frage).not.toContainText(/unterwegs|nicht angetreten/);
    await pruefeAnsicht(page);
    await frage.getByRole('button', { name: 'Weiter messen' }).click();
    await expect(uhr(page)).toBeVisible();

    await aktion(page, 'Beenden');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Beenden' }).click();
    await expect(page.getByText('Beendet', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/nicht angetreten/)).toHaveCount(0);
    await zuMeineEvents(page);
    await expect(karte(page, 'Bahntraining')).toContainText('ohne Wertung');
  });
});
