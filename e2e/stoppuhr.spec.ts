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
      await expect(zeilen(page)).toHaveText([/^01Mia11:551:55$/, /^02Noah31:361:38$/, /^03Lina0––$/]);
    } else {
      await expect(zeilen(page)).toHaveText([/^01Mia11:551:551:554:48\/km$/, /^02Noah31:361:381:364:00\/km$/, /^03Lina0––––$/]);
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
    await expect(zeilen(page).nth(1)).toHaveText(schmal(page) ? /^02Noah21:381:39$/ : /^02Noah21:381:391:404:05\/km$/);
    await wahl.getByRole('radio', { name: 'Durchgang 2' }).click();
    await expect(zeilen(page).nth(1)).toHaveText(schmal(page) ? /^02Noah11:361:36$/ : /^02Noah11:361:361:364:00\/km$/);
    await expect(zeilen(page).nth(0)).toHaveText(/^01Mia0–/);
    await pruefeAnsicht(page);
    await wahl.getByRole('radio', { name: 'Alle' }).click();

    // unten die Leiste: Ein Tipp hält eine Zeit fest, die Tabelle rechnet sofort neu
    await vor(page, 14); // 1:50 im zweiten Durchgang
    await page.getByRole('button', { name: '01 Mia: Zeit festhalten' }).click();
    await expect(zeilen(page).nth(0)).toHaveText(schmal(page) ? /^01Mia21:501:53$/ : /^01Mia21:501:531:504:35\/km$/);
    await neuLaden(page);
    await expect(zeilen(page).nth(0)).toContainText('1:50');
  });

  test('Karte der Person: alle Zeiten mit Durchgang, „Bestzeit“ markiert; Zeit ändern und löschen', async ({ page }) => {
    await zweiDurchgaenge(page);
    await reiter(page, 'Übersicht').click();
    await zeilen(page).nth(1).click();
    const karteNoah = page.getByRole('dialog', { name: /Noah/ });
    await expect(karteNoah).toContainText('Stoppuhr · 3 Runden · ohne Wertung');
    const runden = karteNoah.locator('.ld-zeile');
    await expect(runden).toHaveText([/^D1 · Runde 11:38/, /^D1 · Runde 21:40/, /^D2 · Runde 11:36.*Bestzeit$/]);
    if (!schmal(page)) await expect(runden.nth(0)).toContainText('4:05/km');
    await expect(karteNoah.locator('.ld-werte')).toHaveText(schmal(page) ? /Runden3Beste1:36Schnitt1:38/ : /Runden3Beste1:36Durchschnitt1:38/);
    await expect(karteNoah.getByText('Korrektur · D2 · Runde 1')).toBeVisible();
    await expect(karteNoah.getByText('Runde antippen, um sie zu korrigieren.')).toBeVisible();
    // nichts, was zu einem Rennen gehört
    await expect(karteNoah.getByRole('button', { name: /[Aa]ufgeben|Aufgabe/ })).toHaveCount(0);
    await pruefeAnsicht(page);

    // eine Zeit ändern: Bestzeit und Durchschnitt rechnen neu
    await karteNoah.getByRole('button', { name: 'D1 · Runde 2, 1:40: korrigieren' }).click();
    await expect(karteNoah.getByText('Korrektur · D1 · Runde 2')).toBeVisible();
    await karteNoah.getByRole('textbox', { name: 'Zeit D1 · Runde 2' }).fill('1:30');
    await karteNoah.getByRole('button', { name: 'Speichern' }).click();
    await expect(runden).toHaveText([/^D1 · Runde 11:38/, /^D1 · Runde 21:30.*Bestzeit$/, /^D2 · Runde 11:36/]);
    await expect(karteNoah.locator('.ld-werte')).toContainText('1:30');

    // umbuchen: Es heißt „Zeit“, nicht „Zieleinlauf“
    await karteNoah.getByRole('button', { name: 'D2 · Runde 1, 1:36: korrigieren' }).click();
    await karteNoah.getByRole('button', { name: 'Auf andere Person umbuchen' }).click();
    const wahl = page.getByRole('dialog', { name: 'Zeit von Noah umbuchen auf …' });
    await wahl.getByRole('button', { name: /Lina/ }).click();
    await expect(page.getByText('Zeit von Noah auf Lina umgebucht')).toBeVisible();
    await expect(runden).toHaveText([/^D1 · Runde 11:38/, /^D1 · Runde 21:30.*Bestzeit$/]);

    // eine Zeit löschen
    await karteNoah.getByRole('button', { name: 'D1 · Runde 1, 1:38: korrigieren' }).click();
    await karteNoah.getByRole('button', { name: 'Zeit löschen' }).click();
    await expect(page.getByText('Zeit gelöscht')).toBeVisible();
    await expect(karteNoah).toContainText('Stoppuhr · 1 Runde · ohne Wertung');
    await page.keyboard.press('Escape');
    await expect(zeilen(page).nth(1)).toContainText(/^02Noah1/);
    await expect(zeilen(page).nth(2)).toContainText(/^03Lina11:36/);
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
    await expect(zeilen(page).nth(2)).toHaveText(/^03Lina12:052:05/);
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
    await expect(zeilen(page)).toHaveText([/^01Mia11:55/, /^02Noah31:36/, /^03Lina0–/]);
    await expect(page.getByText(/Siegerehrung|Urkunde|Podest|Platz/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Zeit festhalten/ })).toHaveCount(0);
    await pruefeAnsicht(page);
    // Zeiten lassen sich weiter korrigieren
    await zeilen(page).nth(0).click();
    const karteMia = page.getByRole('dialog', { name: /Mia/ });
    await karteMia.getByRole('textbox', { name: 'Zeit Runde 1' }).or(karteMia.getByRole('textbox', { name: 'Zeit D1 · Runde 1' })).fill('1:50');
    await karteMia.getByRole('button', { name: 'Speichern' }).click();
    await page.keyboard.press('Escape');
    await expect(zeilen(page).nth(0)).toHaveText(/^01Mia11:50/);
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
