/*
  Stoppuhr (Teilpaket 3.5; Vorlagen in design/paket3/freie-zeitmessung, Entscheidungen in docs/05 vom 30.12.2026):
  eine Uhr für alle, jeder Tipp hält für die Person eine Zeit fest, „Neuer Durchgang“ stellt die Uhr auf null.
  Ohne Wertung: keine Plätze, kein „im Ziel“, kein „nicht angetreten“.
  Was gerechnet wird, prüft tests/neu/stoppuhr.test.ts; hier geht es um das, was man sieht und antippt.
  Alle Namen sind erfunden.
*/
import type { Page } from '@playwright/test';
import { test, expect, aktion, bisRennenBereit, kachel, legeEventAn, merkeKamera, neuLaden, pruefeAnsicht, start, starten, zeigeCode, zuMeineEvents, karte } from './hilfen';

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
    await expect(page.getByText('Noah · Runde 1 · 1:38,0')).toBeVisible();
    await expect(kachel(page, 'Noah')).toContainText(/1 Runde · (zuletzt )?1:38,0/);
    // Doppelscanschutz: fünf Sekunden je Person
    await vor(page, 3);
    await kachel(page, 'Noah').click();
    await expect(kachel(page, 'Noah')).toContainText('1 Runde');
    await vor(page, 12);
    await kachel(page, 'Mia').click();
    await vor(page, 85);
    await kachel(page, 'Noah').click();
    // sehr schnelle Zeiten zählen ohne Rückfrage: Es gibt keinen „Hinweis bei zu schnellen Zeiten“
    await expect(kachel(page, 'Noah')).toContainText(/2 Runden · (zuletzt )?1:40,0/);
    await vor(page, 6);
    await kachel(page, 'Noah').click();
    await expect(kachel(page, 'Noah')).toContainText(/3 Runden · (zuletzt )?0:06,0/);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(uhr(page)).toHaveText('03:24');
    await pruefeAnsicht(page);

    // nach dem Neuladen steht alles wieder da
    await neuLaden(page);
    await expect(kachel(page, 'Noah')).toContainText('3 Runden');
    await expect(kachel(page, 'Mia')).toContainText(/1 Runde · (zuletzt )?1:53,0/);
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
    await expect(kachel(page, 'Noah')).toContainText(/1 Runde · (zuletzt )?1:38,0/);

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
    await expect(page.getByText('Noah · Runde 1 · 1:36,0')).toBeVisible();
    await expect(kachel(page, 'Noah')).toContainText(/2 Runden · (zuletzt )?1:36,0/);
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

/** Noah 1:38 und 1:40, Mia 1:55 im ersten Durchgang; ab 10:00 Durchgang 2 mit Noah 1:36. Die Uhr steht danach auf 01:36. */
async function zweiDurchgaenge(page: Page) {
  await bereit(page);
  await starten(page);
  await vor(page, 98);
  await kachel(page, 'Noah').click();
  await vor(page, 17);
  await kachel(page, 'Mia').click();
  await vor(page, 83);
  await kachel(page, 'Noah').click();
  await vor(page, 402); // 10:00
  await page.getByRole('button', { name: 'Neuer Durchgang' }).click();
  await page.getByRole('button', { name: 'Durchgang 2 starten' }).click();
  await vor(page, 96);
  await kachel(page, 'Noah').click();
}
const tafel = (page: Page) => page.getByRole('region', { name: 'Übersicht' });
const zeilen = (page: Page) => tafel(page).locator('button.lb-zeile');
const schmal = (page: Page) => (page.viewportSize()?.width ?? 1000) <= 640;

test.describe('Stoppuhr: Übersicht und Person', () => {
  test('Übersicht nach Startnummer, ohne Plätze; „Beste“ sortiert um; die Auswahl zeigt einen Durchgang allein', async ({ page }) => {
    await zweiDurchgaenge(page);
    await reiter(page, 'Übersicht').click();
    await expect(uhr(page)).toHaveText('01:36');
    await expect(page.getByText('Stoppuhr · Runden à 400 m').first()).toBeVisible();
    await expect(page.getByText('Durchgang 2 · ohne Wertung')).toBeVisible();
    await expect(zeilen(page)).toHaveCount(3);
    if (schmal(page)) {
      await expect(zeilen(page)).toHaveText([/^01Mia11:55,01:55,0$/, /^02Noah31:36,01:38,0$/, /^03Lina0––$/]);
    } else {
      await expect(zeilen(page)).toHaveText([/^01Mia11:55,01:55,01:55,04:48\/km$/, /^02Noah31:36,01:38,01:36,04:00\/km$/, /^03Lina0––––$/]);
      await expect(tafel(page).locator('.lb-kopfzeile')).toContainText('Bestes Tempo');
    }
    // keine Plätze, kein Podest, keine Wertung
    await expect(page.getByText(/Platz|Podest|Siegerehrung|vorläufig/)).toHaveCount(0);
    await pruefeAnsicht(page);

    // ein Tipp auf „Beste“ sortiert nach Bestzeit, ein weiterer zurück nach Startnummer
    const beste = tafel(page).getByRole('button', { name: 'Beste' });
    await expect(beste).toHaveAttribute('aria-pressed', 'false');
    await beste.click();
    await expect(beste).toHaveAttribute('aria-pressed', 'true');
    await expect(zeilen(page)).toHaveText([/Noah/, /Mia/, /Lina/]);
    await beste.click();
    await expect(zeilen(page)).toHaveText([/Mia/, /Noah/, /Lina/]);

    // ein Durchgang allein
    const wahl = page.getByRole('radiogroup', { name: 'Durchgang' });
    await expect(wahl.getByRole('radio')).toHaveText(schmal(page) ? ['Alle', 'D1', 'D2'] : ['Alle', 'Durchgang 1', 'Durchgang 2']);
    await wahl.getByRole('radio', { name: 'Durchgang 1' }).click();
    await expect(zeilen(page).nth(1)).toHaveText(schmal(page) ? /^02Noah21:38,01:39,0$/ : /^02Noah21:38,01:39,01:40,04:05\/km$/);
    await wahl.getByRole('radio', { name: 'Durchgang 2' }).click();
    await expect(zeilen(page).nth(1)).toHaveText(schmal(page) ? /^02Noah11:36,01:36,0$/ : /^02Noah11:36,01:36,01:36,04:00\/km$/);
    await expect(zeilen(page).nth(0)).toHaveText(/^01Mia0–/);
    await pruefeAnsicht(page);
    await wahl.getByRole('radio', { name: 'Alle' }).click();

    // unten die Leiste: Ein Tipp hält eine Zeit fest, die Tabelle rechnet sofort neu
    await vor(page, 14); // 1:50 im zweiten Durchgang
    await page.getByRole('button', { name: '01 Mia: Zeit festhalten' }).click();
    await expect(zeilen(page).nth(0)).toHaveText(schmal(page) ? /^01Mia21:50,01:52,5$/ : /^01Mia21:50,01:52,51:50,04:35\/km$/);
    await neuLaden(page);
    await expect(zeilen(page).nth(0)).toContainText('1:50,0');
  });

  test('Karte der Person: alle Zeiten mit Durchgang, „Bestzeit“ markiert; Zeit ändern und löschen', async ({ page }) => {
    await zweiDurchgaenge(page);
    await reiter(page, 'Übersicht').click();
    await zeilen(page).nth(1).click();
    const karteNoah = page.getByRole('dialog', { name: /Noah/ });
    await expect(karteNoah).toContainText('Stoppuhr · 3 Runden · 1,2 km · ohne Wertung');
    const runden = karteNoah.locator('.ld-zeile');
    await expect(runden).toHaveText([/^D1 · Runde 11:38,0/, /^D1 · Runde 21:40,0/, /^D2 · Runde 11:36,0.*Bestzeit$/]);
    if (!schmal(page)) await expect(runden.nth(0)).toContainText('4:05/km');
    await expect(karteNoah.locator('.ld-werte')).toHaveText(schmal(page) ? /Runden3Beste1:36,0Schnitt1:38,0/ : /Runden3Beste1:36,0Durchschnitt1:38,0/);
    await expect(karteNoah.getByText('Korrektur · D2 · Runde 1')).toBeVisible();
    await expect(karteNoah.getByText('Runde antippen, um sie zu korrigieren.')).toBeVisible();
    // nichts, was zu einem Rennen gehört
    await expect(karteNoah.getByRole('button', { name: /[Aa]ufgeben|Aufgabe/ })).toHaveCount(0);
    await pruefeAnsicht(page);

    // eine Zeit ändern: Bestzeit und Durchschnitt rechnen neu
    await karteNoah.getByRole('button', { name: 'D1 · Runde 2, 1:40,0: korrigieren' }).click();
    await expect(karteNoah.getByText('Korrektur · D1 · Runde 2')).toBeVisible();
    await karteNoah.getByRole('textbox', { name: 'Zeit D1 · Runde 2' }).fill('1:30');
    await karteNoah.getByRole('button', { name: 'Speichern' }).click();
    await expect(runden).toHaveText([/^D1 · Runde 11:38,0/, /^D1 · Runde 21:30,0.*Bestzeit$/, /^D2 · Runde 11:36,0/]);
    await expect(karteNoah.locator('.ld-werte')).toContainText('1:30,0');

    // umbuchen: Es heißt „Zeit“, nicht „Zieleinlauf“
    await karteNoah.getByRole('button', { name: 'D2 · Runde 1, 1:36,0: korrigieren' }).click();
    await karteNoah.getByRole('button', { name: 'Auf andere Person umbuchen' }).click();
    const wahl = page.getByRole('dialog', { name: 'Zeit von Noah umbuchen auf …' });
    await wahl.getByRole('button', { name: /Lina/ }).click();
    await expect(page.getByText('Zeit von Noah auf Lina umgebucht')).toBeVisible();
    await expect(runden).toHaveText([/^D1 · Runde 11:38,0/, /^D1 · Runde 21:30,0.*Bestzeit$/]);

    // eine Zeit löschen
    await karteNoah.getByRole('button', { name: 'D1 · Runde 1, 1:38,0: korrigieren' }).click();
    await karteNoah.getByRole('button', { name: 'Zeit löschen' }).click();
    await expect(page.getByText('Zeit gelöscht')).toBeVisible();
    await expect(karteNoah).toContainText('Stoppuhr · 1 Runde · 400 m · ohne Wertung');
    await page.keyboard.press('Escape');
    await expect(zeilen(page).nth(1)).toContainText(/^02Noah1/);
    await expect(zeilen(page).nth(2)).toContainText(/^03Lina11:36,0/);
  });

  test('Korrekturmodus: keine Filter und kein „Status ändern“; eine Zeit in einem früheren Durchgang nachtragen', async ({ page }) => {
    await zweiDurchgaenge(page);
    await aktion(page, 'Korrekturmodus');
    await expect(page.getByText('die Uhr läuft im Hintergrund weiter')).toBeVisible();
    await expect(page.getByRole('button', { name: /^(Unterwegs|Im Ziel|Raus) \d/ })).toHaveCount(0);
    await page.getByRole('region', { name: 'Personen' }).getByRole('button', { name: /Lina/ }).click();
    const seite = page.getByRole('complementary', { name: 'Ausgewählt' });
    await expect(seite.getByText('Status ändern')).toHaveCount(0);
    await expect(seite.getByRole('button', { name: /Aufgabe|nicht angetreten/i })).toHaveCount(0);
    await pruefeAnsicht(page);
    // nachtragen: wahlweise in Durchgang 1
    const nachtragen = seite.getByRole('button', { name: /Zeit nachtragen/ }).first();
    if ((await nachtragen.getAttribute('aria-expanded')) !== 'true') await nachtragen.click();
    await seite.getByRole('radiogroup', { name: 'In welchen Durchgang?' }).getByRole('radio', { name: 'Durchgang 1' }).click();
    await seite.getByRole('textbox', { name: 'Zeit der Runde' }).fill('2:05');
    await seite.locator('button.kr-speichern').click();
    await expect(page.getByText('Zeit für Lina nachgetragen')).toBeVisible();
    await expect(seite.getByText('D1 · Runde 1')).toBeVisible();

    // Noah: Die Zeilen tragen Durchgang und Nummer
    await page.getByRole('region', { name: 'Personen' }).getByRole('button', { name: /Noah/ }).click();
    await expect(seite.locator('.kr-erf-was')).toContainText(['D1 · Runde 1', 'D1 · Runde 2', 'D2 · Runde 1']);
    await page.getByRole('button', { name: 'Korrekturmodus beenden' }).click();
    await reiter(page, 'Übersicht').click();
    await expect(zeilen(page).nth(2)).toHaveText(/^03Lina12:05,02:05,0/);
  });
});

test.describe('Stoppuhr: Abschluss', () => {
  test('nach „Beenden“: Übersicht ohne Siegerehrung und Urkunden, Excel-Datei aus der Übersicht und aus den Einstellungen', async ({ page }) => {
    await zweiDurchgaenge(page);
    await aktion(page, 'Beenden');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Beenden' }).click();
    await expect(page.getByText('Stoppuhr beendet')).toBeVisible();
    await expect(page.getByText(/Siegerehrung|Urkunde/)).toHaveCount(0);
    await pruefeAnsicht(page);
    const erste = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Als Excel-Datei speichern' }).click();
    expect((await erste).suggestedFilename()).toMatch(/^Bahntraining.*\.xlsx$/);

    await page.getByRole('link', { name: 'Zur Übersicht' }).click();
    await expect(page.getByText('Beendet · ohne Wertung')).toBeVisible();
    await expect(page.getByRole('timer')).toHaveCount(0);
    await expect(zeilen(page)).toHaveText([/^01Mia11:55,0/, /^02Noah31:36,0/, /^03Lina0–/]);
    await expect(page.getByText(/Siegerehrung|Urkunde|Podest|Platz/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Zeit festhalten/ })).toHaveCount(0);
    await pruefeAnsicht(page);
    // Zeiten lassen sich weiter korrigieren
    await zeilen(page).nth(0).click();
    const karteMia = page.getByRole('dialog', { name: /Mia/ });
    await karteMia.getByRole('textbox', { name: 'Zeit Runde 1' }).or(karteMia.getByRole('textbox', { name: 'Zeit D1 · Runde 1' })).fill('1:50');
    await karteMia.getByRole('button', { name: 'Speichern' }).click();
    await page.keyboard.press('Escape');
    await expect(zeilen(page).nth(0)).toHaveText(/^01Mia11:50,0/);
    await expect(karteMia.getByRole('link', { name: /Urkunde/ })).toHaveCount(0);

    await reiter(page, 'Einstellungen').click();
    const zweite = page.waitForEvent('download');
    await page.getByRole('button', { name: /^Übersicht exportieren/ }).click();
    expect((await zweite).suggestedFilename()).toMatch(/^Bahntraining.*\.xlsx$/);
    await expect(page.getByText('Übersicht gespeichert').last()).toBeVisible();
  });

  test('ohne Netz: anlegen, messen, neuer Durchgang, Übersicht und Beenden laufen vollständig auf dem Gerät', async ({ page, context }) => {
    await start(page);
    await expect(page.getByRole('status').filter({ hasText: 'Offline bereit' })).toBeVisible({ timeout: 20_000 });
    await context.setOffline(true);
    await bisRennenBereit(page, 'Im Funkloch', { format: 'Stoppuhr', teilnehmer: ['Mia', 'Noah'], aus: ['Start-Countdown'], strecke: async () => { await plus(page).click(); } });
    await starten(page);
    await kachel(page, 'Mia').click();
    await expect(kachel(page, 'Mia')).toContainText('1 Runde');
    await page.getByRole('button', { name: 'Neuer Durchgang' }).click();
    await page.getByRole('button', { name: 'Durchgang 2 starten' }).click();
    await expect(page.locator('.su-durchgang')).toHaveText(/Durchgang\s*2/);
    await page.reload();
    await expect(page.locator('.su-durchgang')).toHaveText(/Durchgang\s*2/);
    await reiter(page, 'Übersicht').click();
    await expect(zeilen(page)).toHaveText([/^01Mia1/, /^02Noah0/]);
    await reiter(page, 'Race Control').click();
    await aktion(page, 'Beenden');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Beenden' }).click();
    await expect(page.getByText('Stoppuhr beendet')).toBeVisible();
  });

  test('Proberennen mit der Stoppuhr: sofort startbereit, messen und Übersicht wie im echten Event', async ({ page }) => {
    await page.goto('/?probe=stoppuhr');
    await expect(page.getByText('Stoppuhr · Runden à 400 m').first()).toBeVisible();
    await starten(page);
    await kachel(page, 'Mia').click();
    await expect(kachel(page, 'Mia')).toContainText('1 Runde');
    await reiter(page, 'Übersicht').click();
    await expect(zeilen(page)).toHaveCount(6);
    await pruefeAnsicht(page);
  });
});

/* ---------- Einzeln gestartet (Teilpaket 3.5b; design/AENDERUNGEN.md, „Einzelstart in der Stoppuhr“) ---------- */

const unterwegs = (page: Page, n: number, von = 3) => page.getByRole('status', { name: `${n} von ${von} unterwegs` });
const zuletzt = (page: Page) => page.locator('.rc-zuletzt');
const startWahl = (page: Page) => page.getByRole('radiogroup', { name: 'Wie wird gestartet?' });

/** Stoppuhr „Einzeln“ mit Runden à 400 m anlegen und bis „Startbereit“ gehen; die Uhr steht dann auf 18:00. */
async function einzelnBereit(page: Page, teilnehmer = ['Mia', 'Noah', 'Lina']) {
  await page.clock.install({ time: new Date('2026-12-04T17:00:00') });
  await bisRennenBereit(page, 'Sprinttraining', {
    // (ohne Start-Countdown: Der hat seine eigenen Tests in start-countdown.spec.ts)
    format: 'Stoppuhr', teilnehmer, aus: ['Start-Countdown'],
    strecke: async () => { await plus(page).click(); await startWahl(page).getByRole('radio', { name: 'Einzeln' }).click(); }
  });
  await page.clock.pauseAt(new Date('2026-12-04T18:00:00'));
}
/** Breite Ansicht: „▸ Start“ in der Spalte „Am Start“. Smartphone: die orange Kachel. */
async function startePerson(page: Page, name: string) {
  if (schmal(page)) await kachel(page, name).click(); else await page.getByRole('button', { name: `${name} starten`, exact: true }).click();
  await expect(page.getByText(`${name} gestartet`, { exact: true }).last()).toBeVisible();
}
async function oeffnen(page: Page, von = 3) {
  await page.getByRole('button', { name: /Stoppuhr\s*Öffnen/ }).click();
  await expect(unterwegs(page, 0, von)).toBeVisible();
}

test.describe('Stoppuhr einzeln gestartet', () => {
  test('anlegen: „Wie wird gestartet?“ mit „Alle gemeinsam“ und „Einzeln“ – ohne Wellen, ohne Automatik, ohne Reihenfolge', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Sprinttraining', { format: 'Stoppuhr', bis: 2 });
    await expect(startWahl(page).getByRole('radio')).toHaveText(['Alle gemeinsam', 'Einzeln']);
    await expect(startWahl(page).getByRole('radio', { name: 'Alle gemeinsam' })).toBeChecked();
    await expect(page.getByText('Ein Start, eine Uhr für alle. Mit „Neuer Durchgang“ beginnt sie wieder bei null.')).toBeVisible();
    await startWahl(page).getByRole('radio', { name: 'Einzeln' }).click();
    await expect(page.getByText('Jeder Versuch hat seinen eigenen Start und Stopp: Ein Tipp startet die Uhr der Person, der nächste hält ihre Zeit fest.')).toBeVisible();
    await expect(page.getByText('Mehrere können gleichzeitig unterwegs sein.', { exact: false })).toBeVisible();
    // keine Automatik, kein Abstand, keine Wellen
    await expect(page.getByRole('radio', { name: /Wellen/ })).toHaveCount(0);
    await expect(page.getByText(/Abstand|automatisch/i)).toHaveCount(0);
    await pruefeAnsicht(page);
    // Schritt 3: keine Karte „Einzelstart“ mit der Startreihenfolge – die Reihenfolge ist frei
    await page.getByRole('button', { name: 'Weiter: Teilnehmer' }).click();
    await expect(page.getByRole('heading', { name: 'Wer macht mit?' })).toBeVisible();
    await expect(page.getByText(/Startreihenfolge|Einzelstart/)).toHaveCount(0);
    // die Wahl bleibt gespeichert und steht in den Einstellungen
    await page.getByRole('link', { name: 'Zurück', exact: true }).click();
    await expect(startWahl(page).getByRole('radio', { name: 'Einzeln' })).toBeChecked();
  });

  test('ein Tipp startet die Uhr der Person, der nächste hält ihre Zeit fest; danach steht sie wieder am Start', async ({ page }) => {
    const handy = schmal(page);
    await einzelnBereit(page);
    await expect(page.getByText('Einzeln gestartet', { exact: true })).toBeVisible();
    await expect(page.getByText('Race Control öffnet sich sofort. Ein Tipp startet die Uhr einer Person', { exact: false })).toBeVisible();
    await pruefeAnsicht(page);
    await oeffnen(page);
    // keine gemeinsame Uhr, kein „Neuer Durchgang“, kein „Durchgang 1“
    await expect(uhr(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Neuer Durchgang' })).toHaveCount(0);
    await expect(page.locator('.su-durchgang')).toHaveCount(0);
    await expect(page.getByText(/einzeln gestartet/i).first()).toBeVisible();
    if (handy) {
      await expect(kachel(page, 'Mia')).toContainText('Start antippen');
      await expect(page.getByRole('group', { name: 'Als Nächstes' })).toContainText('01 Mia');
      await expect(page.locator('.rc-filterknopf')).toHaveText(['Alle 3', 'Am Start 3', 'Unterwegs 0']);
    } else {
      await expect(page.getByRole('complementary', { name: 'Am Start' })).toContainText('3 warten');
      // jede Person hat ihren festen Kachelplatz – wer am Start steht, ist dort blass zu sehen
      await expect(page.getByRole('list', { name: 'Läufer' }).getByRole('button')).toHaveCount(3);
      await expect(kachel(page, 'Mia')).toContainText('am Start');
      await expect(page.locator('.rc-filterknopf')).toHaveCount(0);
    }
    await pruefeAnsicht(page);

    // Mia startet, drei Sekunden später Noah: Beide sind gleichzeitig unterwegs, jede mit ihrer eigenen Uhr
    await startePerson(page, 'Mia');
    await expect(unterwegs(page, 1)).toBeVisible();
    await vor(page, 3);
    await startePerson(page, 'Noah');
    await expect(unterwegs(page, 2)).toBeVisible();
    await vor(page, 9);
    await expect(kachel(page, 'Mia')).toContainText('00:12');
    await expect(kachel(page, 'Noah')).toContainText('00:09');
    if (!handy) await expect(page.getByRole('list', { name: 'Am Start' }).getByRole('listitem')).toHaveText([/Lina/]);

    // Tipp auf Mias Kachel: Ihre Zeit steht, sie stellt sich hinten wieder an
    await kachel(page, 'Mia').click();
    await expect(page.getByText('Mia · Runde 1 · 0:12,0', { exact: true })).toBeVisible();
    await expect(unterwegs(page, 1)).toBeVisible();
    await expect(kachel(page, 'Mia')).toContainText(/1 Runde · (zuletzt )?0:12,0/); // (schmale Kacheln ohne „zuletzt“)
    if (!handy) await expect(page.getByRole('list', { name: 'Am Start' }).getByRole('listitem')).toHaveText([/Lina/, /Mia/]);
    else await expect(kachel(page, 'Mia')).toHaveClass(/am-start/);
    await expect(zuletzt(page).getByRole('button').first()).toContainText('Mia');
    await expect(zuletzt(page).getByRole('button').first()).toContainText('0:12,0');
    await pruefeAnsicht(page);

    // übersteht das Neuladen: Noah ist weiter unterwegs, Mias Zeit steht
    await neuLaden(page);
    await expect(unterwegs(page, 1)).toBeVisible();
    await expect(kachel(page, 'Noah')).toContainText('00:09');
    await expect(kachel(page, 'Mia')).toContainText('0:12,0');

    // zweiter Versuch: Mia startet wieder und läuft 0:10
    await vor(page, 30);
    await startePerson(page, 'Mia');
    await vor(page, 10);
    await kachel(page, 'Mia').click();
    await expect(page.getByText('Mia · Runde 2 · 0:10,0', { exact: true })).toBeVisible();
    await expect(kachel(page, 'Mia')).toContainText(/2 Runden · (zuletzt )?0:10,0/);

    // wenn alle unterwegs sind, bleibt die Spalte bzw. Leiste stehen
    await vor(page, 10);
    await startePerson(page, 'Mia');
    await vor(page, 2); // (zwei Starts in derselben Sekunde nimmt die Spalte nicht an: Schutz vor Doppeltipp)
    await startePerson(page, 'Lina');
    await expect(unterwegs(page, 3)).toBeVisible();
    await expect(page.getByText('Alle sind unterwegs.')).toBeVisible();
    await pruefeAnsicht(page);
  });

  test('Schutz vor Doppeltipp: 2 Sekunden nach dem eigenen Start, 5 Sekunden nach dem Stopp – kurze Sprints zählen', async ({ page }) => {
    await einzelnBereit(page);
    await oeffnen(page);
    await startePerson(page, 'Mia');
    // ein zweiter Tipp nach einer Sekunde ist kein Stopp
    await vor(page, 1);
    await kachel(page, 'Mia').click();
    await expect(page.getByText('Mia: gerade erst erfasst · nicht doppelt gezählt').last()).toBeVisible();
    await expect(unterwegs(page, 1)).toBeVisible();
    // nach drei Sekunden zählt der Stopp: ein kurzer Sprint
    await vor(page, 2);
    await kachel(page, 'Mia').click();
    await expect(page.getByText('Mia · Runde 1 · 0:03,0', { exact: true })).toBeVisible();
    await expect(unterwegs(page, 0)).toBeVisible();
    // ein Doppeltipp beim Stoppen startet nicht gleich den nächsten Versuch
    await vor(page, 1);
    await kachel(page, 'Mia').click();
    await expect(page.getByText('Mia: gerade erst erfasst · nicht doppelt gezählt').last()).toBeVisible();
    await expect(unterwegs(page, 0)).toBeVisible();
    // nach fünf Sekunden geht es weiter
    await vor(page, 5);
    await kachel(page, 'Mia').click();
    await expect(unterwegs(page, 1)).toBeVisible();
  });

  test('Startnummer: wartend = Start, unterwegs = Stopp; „Zuletzt“ nimmt Start und Zeit zurück', async ({ page }) => {
    await einzelnBereit(page);
    await oeffnen(page);
    await page.getByRole('button', { name: /Startnummer/ }).click();
    const fenster = page.getByRole('dialog', { name: 'Zieleingabe' }).or(page.getByRole('region', { name: 'Zieleingabe' })).first();
    await fenster.getByRole('button', { name: 'Ziffer 2' }).click();
    await fenster.getByRole('button', { name: '▸ Noah starten' }).click();
    await expect(fenster.getByText('▸ Noah gestartet')).toBeVisible();
    await vor(page, 14);
    await fenster.getByRole('button', { name: 'Ziffer 2' }).click();
    await fenster.getByRole('button', { name: '✓ Zeit für Noah' }).click();
    await expect(fenster.getByText('✓ Noah · 0:14,0 erfasst')).toBeVisible();
    await fenster.getByRole('button', { name: 'Schließen' }).click();
    await expect(kachel(page, 'Noah')).toContainText('0:14,0');
    await expect(unterwegs(page, 0)).toBeVisible();

    // die Zeit zurücknehmen: Noah ist wieder unterwegs, seine Uhr läuft seit seinem Start weiter
    await vor(page, 6);
    await page.getByRole('button', { name: 'Noah zurücknehmen' }).click();
    await expect(page.getByText('Noah zurückgenommen').last()).toBeVisible();
    await expect(unterwegs(page, 1)).toBeVisible();
    await expect(kachel(page, 'Noah')).toContainText('00:20');
    // den Start zurücknehmen: Noah steht wieder am Start, ohne Zeit
    await page.getByRole('button', { name: 'Start von Noah zurücknehmen' }).click();
    await expect(page.getByText('Start von Noah zurückgenommen').last()).toBeVisible();
    await expect(unterwegs(page, 0)).toBeVisible();
    await expect(kachel(page, 'Noah')).toContainText(schmal(page) ? 'Start antippen' : 'am Start');
    await reiter(page, 'Übersicht').click();
    await expect(zeilen(page)).toHaveText([/^01Mia0/, /^02Noah0/, /^03Lina0/]);
  });

  test('Kamera: Der Scan einer wartenden Person ist ihr Start, der nächste Scan hält ihre Zeit fest', async ({ page }) => {
    await merkeKamera(page);
    await einzelnBereit(page);
    await oeffnen(page);
    await page.getByRole('button', { name: 'Kamera', exact: true }).click();
    const fenster = page.getByRole('dialog', { name: 'Zieleingabe' }).or(page.getByRole('region', { name: 'Zieleingabe' })).first();
    /** Die Uhr des Tests steht: Die Kamera liest nur, wenn sie ein Stück weiterläuft (jeweils eine Sekunde). */
    const zeige = async (code: string | null) => {
      await zeigeCode(page, code);
      for (let i = 0; i < 5; i++) { await page.clock.runFor(200); await page.waitForTimeout(80); }
    };
    await zeige('AR002');
    await expect(fenster.getByRole('status')).toContainText('▸ 02 · Noah');
    await expect(fenster.getByRole('status')).toContainText('gestartet · Kamera bleibt offen');
    await expect(unterwegs(page, 1)).toBeVisible();
    // der Start lässt sich gleich hier zurücknehmen
    await fenster.getByRole('button', { name: 'Noah zurücknehmen' }).click();
    await expect(fenster.getByRole('status')).toContainText('zurückgenommen');
    await expect(unterwegs(page, 0)).toBeVisible();
    await zeige(null);
    await vor(page, 10);
    await zeige('AR002');
    await expect(fenster.getByRole('status')).toContainText('gestartet · Kamera bleibt offen');
    await zeige(null);
    await vor(page, 10);
    // derselbe Code wieder im Bild: Jetzt ist Noah unterwegs – der Scan hält seine Zeit fest
    await zeige('AR002');
    await expect(fenster.getByRole('status')).toContainText('✓ 02 · Noah');
    await expect(fenster.getByRole('status')).toContainText(/erfasst um 0:1\d,\d · Kamera bleibt offen/);
    await fenster.getByRole('button', { name: 'Schließen' }).click();
    await expect(kachel(page, 'Noah')).toContainText(/0:1\d,\d/);
    await expect(unterwegs(page, 0)).toBeVisible();
  });

  test('Übersicht: „2 von 3“ statt einer Uhr; die Leiste „Zeit nehmen“ startet und stoppt', async ({ page }) => {
    await einzelnBereit(page);
    await oeffnen(page);
    await startePerson(page, 'Mia');
    await vor(page, 12);
    await reiter(page, 'Übersicht').click();
    await expect(unterwegs(page, 1)).toBeVisible();
    await expect(page.getByText('unterwegs · ohne Wertung')).toBeVisible();
    await expect(page.getByRole('radiogroup', { name: 'Durchgang' })).toHaveCount(0);
    await expect(page.getByText('Zeit nehmen', { exact: true })).toBeVisible();
    // alle stehen in fester Reihenfolge in der Leiste: Wer am Start steht, startet mit dem Tipp
    await page.getByRole('button', { name: '02 Noah: starten' }).click();
    await expect(unterwegs(page, 2)).toBeVisible();
    await vor(page, 8);
    await page.getByRole('button', { name: '01 Mia: Zeit festhalten' }).click();
    await expect(zeilen(page).nth(0)).toHaveText(schmal(page) ? /^01Mia10:20,00:20,0$/ : /^01Mia10:20,00:20,00:20,00:50\/km$/);
    await expect(page.getByRole('button', { name: '01 Mia: starten' })).toBeVisible();
    await expect(page.getByRole('button', { name: '02 Noah: Zeit festhalten' })).toBeVisible();
    await pruefeAnsicht(page);

    // Karte der Person: Läuft ein Versuch, steht sein Start dabei; kein Umbuchen
    await zeilen(page).nth(1).click();
    const karteNoah = page.getByRole('dialog', { name: /Noah/ });
    await expect(karteNoah).toContainText('Stoppuhr · 0 Runden · ohne Wertung · unterwegs seit 19:00:12');
    await page.keyboard.press('Escape');
    await zeilen(page).nth(0).click();
    const karteMia = page.getByRole('dialog', { name: /Mia/ });
    await expect(karteMia.locator('.ld-zeile')).toHaveText([/^Runde 10:20,0/]);
    await karteMia.getByRole('button', { name: 'Runde 1, 0:20,0: korrigieren' }).click();
    await expect(karteMia.getByRole('button', { name: 'Zeit löschen' })).toBeVisible();
    await expect(karteMia.getByRole('button', { name: 'Auf andere Person umbuchen' })).toHaveCount(0);
    await page.keyboard.press('Escape');

    // „Meine Events“: wie viele unterwegs sind
    await zuMeineEvents(page);
    await expect(page.getByText('Geöffnet seit')).toBeVisible();
    await expect(page.getByText('1 von 3', { exact: true })).toBeVisible();
  });

  test('Korrekturmodus: Start des laufenden Versuchs ändern, Zeit ändern, löschen und nachtragen – ohne Umbuchen', async ({ page }) => {
    await einzelnBereit(page);
    await oeffnen(page);
    await startePerson(page, 'Mia');
    await vor(page, 12);
    await kachel(page, 'Mia').click();
    await vor(page, 8);
    await startePerson(page, 'Noah'); // 20 Sekunden nach dem Öffnen
    await vor(page, 10);
    await aktion(page, 'Korrekturmodus');
    const seite = page.getByRole('complementary', { name: 'Ausgewählt' });

    // Noah ist unterwegs: Sein Start lässt sich ändern
    await page.getByRole('region', { name: 'Personen' }).getByRole('button', { name: /Noah/ }).click();
    const startFeld = seite.getByRole('textbox', { name: /Start/ }).first();
    await expect(startFeld).toHaveValue('19:00:20');
    await expect(seite.getByText('Der Versuch läuft weiter; seine Zeit zählt ab diesem Moment.')).toBeVisible();
    await startFeld.fill('19:00:15');
    await seite.getByRole('button', { name: /Startzeit (speichern|ändern)/ }).click();
    await expect(page.getByText(/Startzeit.*(geändert|gespeichert)/).last()).toBeVisible();

    // Mia: Zeit ändern, kein Umbuchen; eine Zeit nachtragen – ohne Frage nach dem Durchgang
    if (schmal(page)) await page.getByRole('button', { name: 'Auswahl schließen' }).click();
    await page.getByRole('region', { name: 'Personen' }).getByRole('button', { name: /Mia/ }).click();
    await expect(seite.locator('.kr-erf-was').first()).toContainText('Runde 1');
    // (die einzige Erfassung ist von selbst aufgeklappt)
    await expect(seite.locator('.kr-erf-zeile:not(.nachtrag) > button').first()).toHaveAttribute('aria-expanded', 'true');
    await expect(seite.getByRole('button', { name: 'Zeit löschen' })).toBeVisible();
    await expect(seite.getByRole('button', { name: /umbuchen/i })).toHaveCount(0);
    await seite.getByRole('textbox', { name: 'Zeit dieser Runde' }).fill('0:11');
    await seite.getByRole('button', { name: 'Zeit speichern' }).click();
    await expect(seite.locator('.kr-erf-zeile:not(.nachtrag) > button').first()).toContainText('0:11,0');
    const nachtragen = seite.getByRole('button', { name: /Zeit nachtragen/ }).first();
    if ((await nachtragen.getAttribute('aria-expanded')) !== 'true') await nachtragen.click();
    await expect(seite.getByRole('radiogroup', { name: 'In welchen Durchgang?' })).toHaveCount(0);
    await seite.getByRole('textbox', { name: 'Zeit der Runde' }).fill('0:15');
    await seite.locator('button.kr-speichern').click();
    await expect(page.getByText('Zeit für Mia nachgetragen').last()).toBeVisible();
    await pruefeAnsicht(page);
    if (schmal(page)) await page.getByRole('button', { name: 'Auswahl schließen' }).click();
    await page.getByRole('button', { name: 'Korrekturmodus beenden' }).click();

    // Noah stoppt: Seine Zeit zählt ab dem geänderten Start (15 statt 10 Sekunden)
    await kachel(page, 'Noah').click();
    await expect(page.getByText('Noah · Runde 1 · 0:15,0', { exact: true })).toBeVisible();
    await reiter(page, 'Übersicht').click();
    await expect(zeilen(page).nth(0)).toHaveText(schmal(page) ? /^01Mia20:11,00:13,0$/ : /^01Mia20:11,00:13,00:15,0/);
    await expect(zeilen(page).nth(1)).toHaveText(/^02Noah10:15,0/);
  });

  test('Beenden: Wer noch unterwegs ist, bekommt für diesen Versuch keine Zeit; die Excel-Datei kennt keine Durchgänge', async ({ page }) => {
    await einzelnBereit(page);
    await oeffnen(page);
    await startePerson(page, 'Mia');
    await vor(page, 12);
    await kachel(page, 'Mia').click();
    await vor(page, 10);
    await startePerson(page, 'Noah');
    await vor(page, 5);
    await aktion(page, 'Beenden');
    const frage = page.getByRole('alertdialog', { name: 'Stoppuhr beenden?' });
    await expect(frage).toContainText('Noch unterwegs: Noah (02). Dieser Versuch bekommt keine Zeit.');
    // wer am Start steht, wird nicht als „noch nicht gestartet“ gemeldet
    await expect(frage).not.toContainText(/nicht gestartet|nicht angetreten/);
    await expect(frage).toContainText('Danach zählt keine Zeit mehr.');
    await pruefeAnsicht(page);
    await frage.getByRole('button', { name: 'Beenden' }).click();
    await expect(page.getByText('Stoppuhr beendet')).toBeVisible();
    // Race Control zeigt den Abschluss: Niemand ist mehr unterwegs, nichts lässt sich starten
    await expect(page.getByRole('button', { name: /starten$/ })).toHaveCount(0);
    await page.getByRole('link', { name: 'Zur Übersicht' }).click();
    await expect(zeilen(page)).toHaveText([/^01Mia10:12,0/, /^02Noah0/, /^03Lina0/]);
    await expect(page.getByText('Beendet · ohne Wertung')).toBeVisible();
    await expect(page.getByRole('button', { name: /starten$/ })).toHaveCount(0);
    const laden = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Als Excel-Datei speichern' }).click();
    expect((await laden).suggestedFilename()).toMatch(/\.xlsx$/);
  });

  test('ohne Netz: anlegen, einzeln starten und stoppen, neu laden und beenden laufen vollständig auf dem Gerät', async ({ page, context }) => {
    await start(page);
    await expect(page.getByRole('status').filter({ hasText: 'Offline bereit' })).toBeVisible({ timeout: 20_000 });
    await context.setOffline(true);
    await bisRennenBereit(page, 'Im Funkloch', { format: 'Stoppuhr', teilnehmer: ['Mia', 'Noah'], aus: [], strecke: async () => { await startWahl(page).getByRole('radio', { name: 'Einzeln' }).click(); } });
    await oeffnen(page, 2);
    await startePerson(page, 'Mia');
    await expect(unterwegs(page, 1, 2)).toBeVisible();
    await page.reload();
    await expect(unterwegs(page, 1, 2)).toBeVisible();
    await page.waitForTimeout(2100); // der Schutz vor Doppeltipp nach dem eigenen Start
    await kachel(page, 'Mia').click();
    await expect(kachel(page, 'Mia')).toContainText('1 Runde');
    await expect(unterwegs(page, 0, 2)).toBeVisible();
    await reiter(page, 'Übersicht').click();
    await expect(zeilen(page)).toHaveText([/^01Mia1/, /^02Noah0/]);
    await reiter(page, 'Race Control').click();
    await aktion(page, 'Beenden');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Beenden' }).click();
    await expect(page.getByText('Stoppuhr beendet')).toBeVisible();
  });
});
