/*
  Browser-Tests für Teilpaket 2.6: Event-Einstellungen (eine scrollbare Seite), „Event zurücksetzen“ und „Event
  löschen“, App-Einstellungen, Proberennen, Offline-Status, Bildschirm wach halten und „Ergebnisliste exportieren“ (Excel-Datei).
  Nur erfundene Namen. Auf dem Gerät zu prüfen bleiben: Teilen-Menü, Wachhalten im Freien, Bluetooth-Scanner.
*/
import { readFileSync } from 'node:fs';
import ExcelJS from 'exceljs';
import { test, expect } from './hilfen';
import type { Page } from '@playwright/test';
import { aktion, bisRennenBereit, ERSTER_START, kachel, karte, legeEventAn, merkeToene, neuLaden, pruefeAnsicht, scanne, start, starten, toene, toeneLeeren, trageEin, zuMeineEvents, zumEvent } from './hilfen';

const einstellungen = (page: Page) => page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
const raceControl = (page: Page) => page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Race Control' }).click();
const liste = (page: Page) => page.getByRole('list', { name: 'Teilnehmerliste' }).getByRole('listitem');
const namen = (page: Page) => liste(page).getByRole('textbox', { name: /^Name von/ }).evaluateAll(felder => felder.map(f => (f as HTMLInputElement).value));
const nummern = (page: Page) => liste(page).getByRole('textbox', { name: /^Startnummer von/ }).evaluateAll(felder => felder.map(f => (f as HTMLInputElement).value));

test.describe('Event-Einstellungen', () => {
  test('eine Seite mit allen Abschnitten; die Navigation springt zum Abschnitt; Späteres wird nicht angeboten', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { format: 'Pace Up', teilnehmer: ['Clara', 'Stefan'] });
    await zumEvent(page, 'Lauftreff-Abend');
    for (const abschnitt of ['Event', 'Format & Regeln', 'Teilnehmer 2', 'Zieleingabe', 'Optionen', 'Drucken & Teilen', 'Daten', 'Zurücksetzen']) {
      await expect(page.getByRole('heading', { name: abschnitt, level: 2, exact: true })).toBeAttached();
    }
    await expect(page.getByRole('navigation', { name: 'Abschnitte' }).getByRole('button')).toHaveText(['Event', 'Format & Regeln', 'Teilnehmer', 'Zieleingabe', 'Optionen', 'Drucken & Teilen', 'Daten', 'Zurücksetzen']);
    await page.getByRole('navigation', { name: 'Abschnitte' }).getByRole('button', { name: 'Zurücksetzen' }).click();
    await expect(page.getByRole('button', { name: /^Event zurücksetzen/ })).toBeInViewport();
    await page.getByRole('navigation', { name: 'Abschnitte' }).getByRole('button', { name: 'Event', exact: true }).click();
    await expect(page.getByLabel('Eventname')).toBeInViewport();
    await pruefeAnsicht(page);
  });

  test('Event und Regeln ändern: alles wird sofort gespeichert und gilt im Rennen', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Clara', 'Stefan'] });
    await zumEvent(page, 'Lauftreff-Abend');
    await page.getByLabel('Ort (für Urkunden)').fill('Sportplatz am Kurpark');
    await page.getByLabel('Start', { exact: true }).fill('18:30');
    await page.getByLabel('Eventname').fill('');
    await page.getByLabel('Eventname').blur();
    await expect(page.getByText('Das Event braucht einen Namen.')).toBeVisible();
    await expect(page.getByLabel('Eventname')).toHaveValue('Lauftreff-Abend'); // ein leerer Name wird nicht übernommen

    // Classic Race: Wertungsart und Felder direkt auf der Seite
    await expect(page.getByRole('radio', { name: 'Strecke', exact: true })).toBeChecked();
    await page.getByRole('radio', { name: 'Feste Rundenzahl' }).click();
    await page.getByLabel('Länge einer Runde').fill('400');
    await page.getByLabel('Länge einer Runde').press('Enter');
    await page.getByLabel('Anzahl Runden').fill('4');
    await page.getByLabel('Anzahl Runden').press('Enter');
    await expect(page.getByLabel('So läuft das Rennen')).toContainText('1,6 km');
    await expect(page.getByLabel('So läuft das Rennen')).toContainText('4 Runden à 400 m. Wer zuerst alle Runden schafft, gewinnt.');
    await pruefeAnsicht(page);

    // Format wechseln: Pace Up mit eigenen Feldern und der Format-Erklärung
    await page.getByRole('radio', { name: 'Pace Up', exact: true }).click();
    await expect(page.getByText('Jede Runde schneller als deine eigene letzte – sonst gibt’s Strafzeit.')).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Feste Zeit' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Regeln zu Pace Up' }).click();
    const regeln = page.getByRole('dialog', { name: 'Pace Up' });
    await expect(regeln).toBeVisible();
    await regeln.getByRole('button', { name: 'Schließen' }).last().click();

    await neuLaden(page);
    await expect(page.getByLabel('Ort (für Urkunden)')).toHaveValue('Sportplatz am Kurpark');
    await expect(page.getByLabel('Start', { exact: true })).toHaveValue('18:30');
    await expect(page.getByRole('radio', { name: 'Pace Up', exact: true })).toBeChecked();
    await raceControl(page);
    await expect(page.getByText('Startbereit · geplant 18:30')).toBeVisible();
  });

  test('Teilnehmer: Name und Startnummer direkt in der Zeile, neue Zeile zum Eintippen, „Mehrere hinzufügen“, Kind, entfernen', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Clara', 'Stefan', 'Kai'] });
    await zumEvent(page, 'Lauftreff-Abend');
    expect(await nummern(page)).toEqual(['001', '002', '003']);
    await expect(liste(page).nth(0)).toContainText('bereit');

    // Name ändern
    await page.getByRole('textbox', { name: 'Name von Stefan' }).fill('Stefan Huber');
    await page.getByRole('textbox', { name: 'Name von Stefan' }).press('Enter');
    // Startnummer ändern; eine vergebene Nummer wird abgelehnt
    await page.getByRole('textbox', { name: 'Startnummer von Kai' }).fill('1');
    await page.getByRole('textbox', { name: 'Startnummer von Kai' }).press('Enter');
    await expect(page.getByText('Diese Startnummer ist schon vergeben.')).toBeVisible();
    await page.getByRole('textbox', { name: 'Startnummer von Kai' }).fill('16');
    await page.getByRole('textbox', { name: 'Startnummer von Kai' }).press('Enter');
    await expect(page.getByRole('textbox', { name: 'Startnummer von Kai' })).toHaveValue('016');

    // neue Zeile: Name eintippen, Enter
    await expect(page.getByText('017', { exact: true })).toBeVisible();
    await page.getByLabel('Neue Person').fill('Lars');
    await page.getByLabel('Neue Person').press('Enter');
    await expect(page.getByLabel('Neue Person')).toHaveValue('');
    await expect(page.getByLabel('Neue Person')).toBeFocused();
    await expect.poll(() => namen(page)).toEqual(['Clara', 'Stefan Huber', 'Kai', 'Lars']);

    // mehrere auf einmal
    await page.getByRole('button', { name: '+ Mehrere hinzufügen' }).click();
    await page.getByRole('dialog').getByRole('textbox').fill('Emilia\nAndi\nLena');
    await page.getByRole('dialog').getByRole('button', { name: /3 .*hinzufügen/ }).click();
    await expect(page.getByText('3 Personen hinzugefügt')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Teilnehmer 7' })).toBeVisible();

    // Wertungsgruppen: Spalte „Kind“
    await expect(page.getByRole('button', { name: 'Emilia: Kind' })).toHaveCount(0);
    await page.getByRole('switch', { name: 'Wertungsgruppen' }).click();
    await page.getByRole('button', { name: 'Emilia: Kind' }).click();
    await expect(page.getByRole('button', { name: 'Emilia: Kind' })).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('button', { name: 'Andi entfernen' }).click();
    await expect(page.getByText('Andi entfernt')).toBeVisible();
    await pruefeAnsicht(page);
    await neuLaden(page);
    await expect.poll(() => namen(page)).toEqual(['Clara', 'Stefan Huber', 'Kai', 'Lars', 'Emilia', 'Lena']);
    await expect(page.getByRole('button', { name: 'Emilia: Kind' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('link', { name: 'Startnummern drucken', exact: true }).click();
    await expect(page.getByRole('img', { name: 'Startnummern drucken' })).toContainText('Clara');
  });

  test('lange Liste: Suche nach Name oder Nummer', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Schulsportfest', { bis: 3 });
    for (let i = 1; i <= 16; i++) await trageEin(page, i === 9 ? 'Emilia' : 'Person ' + i);
    await page.getByRole('button', { name: 'Weiter: Testlauf' }).click();
    await page.getByRole('button', { name: 'Event speichern' }).click();
    await zumEvent(page, 'Schulsportfest');
    await expect(liste(page)).toHaveCount(16);
    await page.getByLabel('Name oder Nummer suchen').fill('emi');
    await expect.poll(() => namen(page)).toEqual(['Emilia']);
    await page.getByLabel('Name oder Nummer suchen').fill('016');
    await expect.poll(() => namen(page)).toEqual(['Person 16']);
    await page.getByLabel('Name oder Nummer suchen').fill('gibt es nicht');
    await expect(page.getByText('Niemand gefunden.')).toBeVisible();
  });

  test('nach dem Start: Format und Strecke sind gesperrt, Namen bleiben änderbar, eine neue Startnummer nur nach Rückfrage; der Status steht in der Liste', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await page.getByRole('button', { name: 'Cleo: am Start' }).click();
    await starten(page);
    await kachel(page, 'Anna').click();
    await einstellungen(page);
    await expect(page.getByText('Rennen läuft', { exact: true })).toBeVisible();
    await expect(page.getByText('Das Rennen hat begonnen: Format, Strecke und Rundenzahl bleiben, wie sie sind.')).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Pace Up', exact: true })).toBeDisabled();
    await expect(page.getByLabel('Länge der Strecke')).toBeDisabled();
    await expect(liste(page).nth(0)).toContainText('im Ziel');
    await expect(liste(page).nth(1)).toContainText('unterwegs');
    await expect(liste(page).nth(2)).toContainText('nicht angetreten');
    await expect(page.getByRole('button', { name: 'Ben entfernen' })).toBeDisabled();
    await expect(page.getByLabel('Neue Person')).toHaveCount(0);
    await expect(page.getByText('Weitere Teilnehmer kommen über')).toBeVisible();

    await page.getByRole('textbox', { name: 'Startnummer von Ben' }).fill('22');
    await page.getByRole('textbox', { name: 'Startnummer von Ben' }).press('Enter');
    const frage = page.getByRole('alertdialog', { name: 'Startnummer ändern?' });
    await expect(frage).toContainText('Ben bekommt die Nummer 22 statt 2. Schon gedruckte Startnummern und QR-Codes passen dann nicht mehr.');
    await frage.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(page.getByRole('textbox', { name: 'Startnummer von Ben' })).toHaveValue('002');
    await page.getByRole('textbox', { name: 'Startnummer von Ben' }).fill('22');
    await page.getByRole('textbox', { name: 'Startnummer von Ben' }).press('Enter');
    await frage.getByRole('button', { name: 'Nummer ändern' }).click();
    await expect(page.getByRole('textbox', { name: 'Startnummer von Ben' })).toHaveValue('022');
    await pruefeAnsicht(page);
    await raceControl(page);
    await expect(kachel(page, 'Ben')).toContainText('22');
  });

  test('Optionen: ein Schalter „Hinweis bei zu schnellen Zeiten“, Gleichstand, Sonnenmodus; „Töne testen“ spielt jeden Ton der App', async ({ page }) => {
    await merkeToene(page);
    await start(page);
    await legeEventAn(page, 'Pace-Abend', { format: 'Pace Up', teilnehmer: ['Anna'] });
    await zumEvent(page, 'Pace-Abend');
    for (const name of ['Vorläufiger Platz während der Runde', 'Start-Countdown', 'Töne', 'Hinweis bei zu schnellen Zeiten', 'Sonnenmodus']) await expect(page.getByRole('switch', { name, exact: true })).toBeVisible();
    // der Präzisionspreis ist bei Pace Up immer dabei: kein Schalter, dafür eine feste Zeile
    await expect(page.locator('.ee-optionen .sr-info').filter({ hasText: 'Präzisionspreis' })).toHaveText('Präzisionspreiszweite Wertung, immer dabei');
    // „Ziel-Leiste im Leaderboard“ gibt es nur bei Formaten mit Ziel-Leiste (Teilpaket 2.17 Nr. 7)
    for (const name of ['Präzisionswertung', 'Scansperre bei zu frühen Runden', 'Sicherheitsnachfrage', 'Check-in vor dem Start', 'Glocke zur letzten Runde', 'Ziel-Leiste im Leaderboard']) await expect(page.getByRole('switch', { name })).toHaveCount(0);
    await page.getByRole('switch', { name: 'Hinweis bei zu schnellen Zeiten' }).click();
    await page.getByRole('switch', { name: 'Start-Countdown' }).click();
    // voreingestellt sind fortlaufende Plätze (Teilpaket 2.17)
    await page.getByRole('button', { name: 'Bei Gleichstand: 1, 1, 2' }).click();
    await page.getByRole('option', { name: '1, 1, 3 · nächster Platz wird übersprungen' }).click();

    await toeneLeeren(page);
    const knoepfe = ['Countdown', 'Startsignal', 'Im Ziel', 'Nicht schneller', 'Hinweis', 'Runde abgeschlossen', 'Letzte Runde', 'Rennende'];
    for (const name of knoepfe) await page.getByRole('button', { name: `Ton „${name}“ abspielen` }).click();
    await expect.poll(() => toene(page)).toEqual(['countdown', 'start', 'ziel', 'langsamer', 'hinweis', 'runde', 'glocke', 'ende']);
    await pruefeAnsicht(page);

    await neuLaden(page);
    await expect(page.getByRole('switch', { name: 'Hinweis bei zu schnellen Zeiten' })).not.toBeChecked();
    await expect(page.getByRole('switch', { name: 'Start-Countdown' })).not.toBeChecked();
    await expect(page.getByRole('button', { name: 'Bei Gleichstand: 1, 1, 3' })).toBeVisible();
    // Sonnenmodus gilt für die ganze App
    await page.getByRole('switch', { name: 'Sonnenmodus' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-thema', 'sonne');
    await pruefeAnsicht(page);
  });

  test('Zieleingabe: Antippen ist immer an, Nummer und Kamera sind voreingestellt an; „Scanner testen“ liest Startnummern und den Test-QR-Code', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna'] });
    await zumEvent(page, 'Lauftreff-Abend');
    const gruppe = page.getByRole('group', { name: 'Zieleingabe' });
    for (const name of ['✓ Antippen', '✓ Startnummer eintippen', '✓ Kamera-Scan']) await expect(gruppe.getByText(name)).toBeVisible();
    await page.getByRole('button', { name: 'Scanner testen' }).click();
    const fenster = page.getByRole('alertdialog', { name: 'Bluetooth-Scanner testen' });
    await expect(fenster.getByRole('img', { name: 'Test-QR-Code für den Scanner' })).toBeVisible();
    await expect(fenster.getByRole('status')).toHaveText('Wartet auf Scan …');
    // Codes von vor der Umbenennung in AnyRace (gedruckte Startnummern, alter Testcode) werden weiter gelesen
    await scanne(page, 'LAPSTEST');
    await expect(fenster.getByRole('status')).toHaveText('Test-QR-Code gelesen – der Scanner funktioniert.');
    await scanne(page, 'LAPS001');
    await expect(fenster.getByRole('status')).toHaveText('Zuletzt gescannt: LAPS001 · Startnummer 1 · Anna');
    await pruefeAnsicht(page);
  });

  test('Daten: „Ergebnisliste exportieren“ speichert eine Excel-Datei mit einer Spalte pro Wert und der Gleichstands-Auswahl des Events', async ({ page }) => {
    await page.clock.install();
    // neue Events zählen bei Gleichstand fortlaufend (1, 1, 2), ohne dass etwas eingestellt wird
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await starten(page);
    await page.clock.fastForward(600_000);
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
    // Anna und Ben in derselben Sekunde: gleicher Platz
    await kachel(page, 'Anna').click();
    await kachel(page, 'Ben').click();
    await page.clock.resume();
    await page.clock.fastForward(30_000);
    await kachel(page, 'Cleo').click();
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
    const knopf = page.getByRole('button', { name: /^Ergebnisliste exportieren/ });
    await expect(knopf).toContainText('Excel-Datei · öffnet auch in Numbers und Google Tabellen');
    await expect(page.getByRole('button', { name: /CSV/ })).toHaveCount(0);
    const laden = page.waitForEvent('download');
    await knopf.click();
    const datei = await laden;
    expect(datei.suggestedFilename()).toMatch(/^Sonntagslauf \d{4}-\d\d-\d\d\.xlsx$/);
    // die Datei wieder einlesen: ein Blatt, eine Spalte pro Wert, Plätze und Startnummern als Zahlen, Zeiten als Text
    const buch = new ExcelJS.Workbook();
    await buch.xlsx.readFile(await datei.path());
    const blatt = buch.worksheets[0]!;
    const zeile = (r: number) => (blatt.getRow(r).values as unknown[]).slice(1);
    expect(zeile(1)).toEqual(['Classic Race']);
    expect(zeile(2).slice(0, 4)).toEqual(['Platz', 'Name', 'Startnummer', 'Runden geschafft']);
    expect([3, 4, 5].map(r => zeile(r).slice(0, 3))).toEqual([[1, 'Anna', 1], [1, 'Ben', 2], [2, 'Cleo', 3]]);
    expect(zeile(3)[4]).toMatch(/^\d\d:\d\d$/);
    await expect(page.getByText('Ergebnisliste gespeichert')).toBeVisible();
  });
});

test.describe('Event zurücksetzen und löschen', () => {
  test('„Event zurücksetzen“ nur nach Rückfrage: Der Rennstand ist weg, Teilnehmer (auch nachgemeldete), Startnummern und Einstellungen bleiben', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await page.getByRole('button', { name: 'Cleo: am Start' }).click(); // nicht angetreten
    await starten(page);
    await kachel(page, 'Anna').click();
    await aktion(page, 'Teilnehmer nachmelden');
    await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('Dana');
    await page.getByRole('dialog').getByRole('button', { name: 'Dana hinzufügen' }).click();
    await expect(kachel(page, 'Dana')).toBeVisible();
    await einstellungen(page);
    await page.getByRole('switch', { name: 'Töne' }).click();

    await page.getByRole('button', { name: /^Event zurücksetzen/ }).click();
    const frage = page.getByRole('alertdialog', { name: 'Event zurücksetzen?' });
    await expect(frage).toContainText('Der ganze Rennstand von „Sonntagslauf“ wird gelöscht: alle Zeiten, Runden und Korrekturen, auch „nicht angetreten“ und „aufgegeben“.');
    await expect(frage).toContainText('Teilnehmer, Startnummern und Einstellungen bleiben.');
    await expect(frage).toContainText('Achtung: Das Rennen läuft gerade.');
    await expect(frage).toContainText('Das lässt sich nicht rückgängig machen.');
    await pruefeAnsicht(page);
    // Abbrechen ändert nichts
    await frage.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(liste(page).nth(0)).toContainText('im Ziel');
    // vorher eine Sicherung speichern – direkt aus der Rückfrage
    await page.getByRole('button', { name: /^Event zurücksetzen/ }).click();
    const sicherung = page.waitForEvent('download');
    await frage.getByRole('button', { name: 'Sicherung speichern' }).click();
    expect((await sicherung).suggestedFilename()).toMatch(/^anyrace-sicherung-sonntagslauf-/);
    await frage.getByRole('button', { name: 'Zurücksetzen', exact: true }).click();
    await expect(page.getByText('„Sonntagslauf“ steht wieder vor dem Start')).toBeVisible();

    // zurück auf „vor dem Start“: alle bereit, auch Cleo; Dana bleibt mit ihrer Nummer; die Einstellung bleibt
    await expect.poll(() => namen(page)).toEqual(['Anna', 'Ben', 'Cleo', 'Dana']);
    expect(await nummern(page)).toEqual(['001', '002', '003', '004']);
    for (let i = 0; i < 4; i++) await expect(liste(page).nth(i)).toContainText('bereit');
    await expect(page.getByRole('switch', { name: 'Töne' })).not.toBeChecked();
    await expect(page.getByRole('radio', { name: 'Pace Up', exact: true })).toBeEnabled(); // Format wieder änderbar
    await expect(page.getByLabel('Neue Person')).toBeVisible();
    await neuLaden(page);
    await raceControl(page);
    await expect(page.getByText('Startbereit', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cleo: am Start' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Dana: am Start' })).toBeVisible();
    await zuMeineEvents(page);
    await expect(karte(page, 'Sonntagslauf')).toContainText('4 Teilnehmer');
  });

  test('versehentlich zurückgesetzt: Mit der Sicherung aus der Rückfrage ist der Rennstand wieder da', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await starten(page);
    await page.clock.fastForward(600_000);
    await kachel(page, 'Anna').click();
    await page.clock.fastForward(30_000);
    await kachel(page, 'Ben').click();
    await einstellungen(page);
    await page.getByRole('button', { name: /^Event zurücksetzen/ }).click();
    const rueckfrage = page.getByRole('alertdialog', { name: 'Event zurücksetzen?' });
    const laden = page.waitForEvent('download');
    await rueckfrage.getByRole('button', { name: 'Sicherung speichern' }).click();
    const pfad = await (await laden).path();
    await rueckfrage.getByRole('button', { name: 'Zurücksetzen', exact: true }).click();
    await expect(liste(page).nth(0)).toContainText('bereit');

    // „Sicherung laden“ direkt im Event: Die App fragt, ob der vorhandene (zurückgesetzte) Stand ersetzt werden soll
    await page.getByRole('button', { name: 'Sicherung laden' }).click({ trial: true });
    await page.locator('input[type=file]').setInputFiles(pfad);
    const frage = page.getByRole('alertdialog', { name: 'Vorhandenen Stand ersetzen?' });
    await expect(frage).toContainText('„Sonntagslauf“ gibt es auf diesem Gerät schon. Die Sicherung stammt vom');
    await expect(frage).toContainText('Ersetzen überschreibt den jetzigen Stand dieses Events mit dem der Sicherung');
    await pruefeAnsicht(page);
    await frage.getByRole('button', { name: 'Vorhandenen Stand ersetzen' }).click();
    const ergebnis = page.getByRole('alertdialog', { name: 'Sicherung geladen' });
    await expect(ergebnis).toContainText('Ersetzt durch den Stand der Sicherung: „Sonntagslauf“');
    await ergebnis.getByRole('button', { name: 'Fertig' }).click();

    // der Rennstand von vor dem Zurücksetzen ist wieder da – mit den ursprünglichen Zeiten
    await expect(liste(page).nth(0)).toContainText('im Ziel');
    await expect(liste(page).nth(1)).toContainText('im Ziel');
    await expect(liste(page).nth(2)).toContainText('unterwegs');
    await raceControl(page);
    await expect(kachel(page, 'Anna')).toContainText('✓ 10:00');
    await expect(kachel(page, 'Ben')).toContainText('✓ 10:30');
    await kachel(page, 'Cleo').click(); // das Rennen läuft einfach weiter
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
  });

  test('ohne Rennstand gibt es nichts zurückzusetzen', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna'] });
    await zumEvent(page, 'Lauftreff-Abend');
    await page.getByRole('button', { name: /^Event zurücksetzen/ }).click();
    await expect(page.getByText('Es gibt noch keinen Rennstand: Das Event steht schon vor dem Start.')).toBeVisible();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('„Event löschen“ im laufenden Rennen warnt ausdrücklich', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben'] });
    await starten(page);
    await einstellungen(page);
    await page.getByRole('button', { name: /^Event löschen/ }).click();
    const frage = page.getByRole('alertdialog', { name: 'Event löschen?' });
    await expect(frage).toContainText('Achtung: Das Rennen läuft gerade.');
    await frage.getByRole('button', { name: 'Event löschen', exact: true }).click();
    await expect(page.getByRole('heading', { name: ERSTER_START })).toBeVisible();
  });
});

test.describe('App-Einstellungen', () => {
  test('über das Zahnrad: Beta ohne Konto, Abo und Sprache; „Offline bereit“ erst, wenn alles auf dem Gerät liegt', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna'] });
    await zuMeineEvents(page);
    await page.getByRole('link', { name: 'App-Einstellungen' }).click();
    await expect(page.getByRole('heading', { name: /App-Einstellungen/, level: 1 })).toBeVisible();
    await expect(page.getByText('Alles ist freigeschaltet')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Feedback senden' })).toHaveAttribute('href', /^mailto:team@thisdaylab\.com\?subject=AnyRace%20Beta%20%E2%80%93%20Feedback%20\(Version%203\.0%20Beta%2C%20Stand%20\d\d\.\d\d\.\d{4}/); // App-Version im Betreff
    await expect(page.getByRole('status').filter({ hasText: 'Offline bereit' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Die App ist vollständig geladen und läuft auch ohne Internet.')).toBeVisible();
    for (const name of ['Konto', 'Abo', 'Sprache', 'Code einlösen', 'Dein Tarif', 'Tarife ansehen', 'PRO', 'Kamera erlauben']) await expect(page.getByText(name, { exact: true })).toHaveCount(0);
    await expect(page.getByText('Version 3.0 Beta').last()).toBeVisible();
    await pruefeAnsicht(page);
    await page.getByRole('link', { name: 'Zurück zu „Meine Events“' }).click();
    await expect(karte(page, 'Lauftreff-Abend')).toBeVisible();
  });

  test('Standards gelten für Events, die danach angelegt werden – vorhandene bleiben, wie sie sind', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Vorher', { teilnehmer: ['Anna'] });
    await zuMeineEvents(page);
    await page.getByRole('link', { name: 'App-Einstellungen' }).click();
    for (const name of ['Start-Countdown', 'Töne', 'Hinweis bei zu schnellen Zeiten']) await expect(page.getByRole('switch', { name })).toBeChecked();
    await page.getByRole('switch', { name: 'Start-Countdown' }).click();
    await page.getByRole('switch', { name: 'Hinweis bei zu schnellen Zeiten' }).click();
    await neuLaden(page);
    await expect(page.getByRole('switch', { name: 'Start-Countdown' })).not.toBeChecked();
    await expect(page.getByRole('switch', { name: 'Töne' })).toBeChecked();
    await page.getByRole('link', { name: 'Zurück zu „Meine Events“' }).click();

    await legeEventAn(page, 'Nachher', { teilnehmer: ['Ben'] });
    await zumEvent(page, 'Nachher');
    await expect(page.getByRole('switch', { name: 'Start-Countdown' })).not.toBeChecked();
    await expect(page.getByRole('switch', { name: 'Hinweis bei zu schnellen Zeiten' })).not.toBeChecked();
    await expect(page.getByRole('switch', { name: 'Töne', exact: true })).toBeChecked();
    await zuMeineEvents(page);
    await page.locator('.me-karte', { has: page.getByRole('heading', { name: 'Vorher', exact: true }) }).getByRole('link').first().click();
    await einstellungen(page);
    await expect(page.getByRole('switch', { name: 'Start-Countdown' })).toBeChecked();
    await expect(page.getByRole('switch', { name: 'Hinweis bei zu schnellen Zeiten' })).toBeChecked();
  });

  test('Sicherung aller Events als eine Datei; auf einem anderen Gerät laden; Vorhandenes bleibt unverändert', async ({ page, browser }) => {
    await start(page);
    await legeEventAn(page, 'Erstes Event', { teilnehmer: ['Anna', 'Ben'] });
    await zuMeineEvents(page);
    await legeEventAn(page, 'Zweites Event', { format: 'Pace Up', teilnehmer: ['Cleo'] });
    await zuMeineEvents(page);
    await page.getByRole('link', { name: 'App-Einstellungen' }).click();
    const laden = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Sicherung speichern' }).click();
    const datei = await laden;
    expect(datei.suggestedFilename()).toMatch(/^anyrace-sicherung-alle-events-\d{4}-\d\d-\d\d\.json$/);
    await expect(page.getByText('Sicherung mit 2 Events gespeichert')).toBeVisible();
    const pfad = await datei.path();
    expect(JSON.parse(readFileSync(pfad, 'utf8')).events).toHaveLength(2);

    const anderesGeraet = await browser.newContext({ viewport: page.viewportSize()! });
    const p2 = await anderesGeraet.newPage();
    await p2.goto(page.url().split('#')[0]!);
    await expect(p2.getByRole('heading', { name: ERSTER_START })).toBeVisible();
    await p2.locator('input[type=file]').setInputFiles(pfad);
    await expect(p2.getByRole('alertdialog', { name: 'Sicherung geladen' })).toContainText('Neu geladen: „Erstes Event“, „Zweites Event“');
    await expect(karte(p2, 'Erstes Event')).toContainText('2 Teilnehmer');
    await expect(karte(p2, 'Zweites Event')).toContainText('Pace Up');
    await p2.getByRole('alertdialog', { name: 'Sicherung geladen' }).getByRole('button', { name: 'Fertig' }).click();
    await expect(karte(p2, 'Erstes Event')).toContainText('2 Teilnehmer');
    await expect(karte(p2, 'Zweites Event')).toContainText('Pace Up');

    // Auf dem zweiten Gerät ändert sich etwas, dann wird dieselbe Datei noch einmal geladen:
    // Die App fragt pro Event nach und sagt am Ende, was passiert ist.
    await karte(p2, 'Erstes Event').getByRole('link', { name: 'Einstellungen' }).click();
    await p2.getByRole('button', { name: 'Ben entfernen' }).click();
    await expect(p2.getByRole('heading', { name: 'Teilnehmer 1' })).toBeVisible();
    await p2.goto(p2.url().split('#')[0]! + '#/einstellungen');
    await expect(p2.getByRole('button', { name: 'Sicherung laden' })).toBeVisible();
    await p2.locator('input[type=file]').setInputFiles(pfad);
    const frage = p2.getByRole('alertdialog', { name: 'Vorhandenen Stand ersetzen?' });
    await expect(frage).toContainText('„Erstes Event“ gibt es auf diesem Gerät schon. Die Sicherung stammt vom');
    await expect(frage).toContainText('Event 1 von 2, die es schon gibt.');
    await pruefeAnsicht(p2);
    await frage.getByRole('button', { name: 'Vorhandenen Stand ersetzen' }).click();
    await expect(frage).toContainText('„Zweites Event“ gibt es auf diesem Gerät schon.');
    await expect(frage).toContainText('Event 2 von 2, die es schon gibt.');
    await frage.getByRole('button', { name: 'Überspringen' }).click();
    const ergebnis = p2.getByRole('alertdialog', { name: 'Sicherung geladen' });
    await expect(ergebnis).toContainText('Ersetzt durch den Stand der Sicherung: „Erstes Event“');
    await expect(ergebnis).toContainText('Übersprungen, auf dem Gerät unverändert: „Zweites Event“');
    await expect(ergebnis).not.toContainText('Neu geladen');
    await ergebnis.getByRole('button', { name: 'Fertig' }).click();
    await p2.getByRole('link', { name: 'Zurück zu „Meine Events“' }).click();
    await expect(karte(p2, 'Erstes Event')).toContainText('2 Teilnehmer'); // Ben ist wieder da

    // alles überspringen: Es ändert sich nichts, und das steht auch so da
    await p2.getByRole('link', { name: 'App-Einstellungen' }).click();
    await expect(p2.getByRole('button', { name: 'Sicherung laden' })).toBeVisible();
    await p2.locator('input[type=file]').setInputFiles(pfad);
    await frage.getByRole('button', { name: 'Überspringen' }).click();
    await p2.keyboard.press('Escape'); // schließen ohne Entscheidung überschreibt nichts
    await expect(p2.getByRole('alertdialog', { name: 'Nichts geändert' })).toContainText('Übersprungen, auf dem Gerät unverändert: „Erstes Event“, „Zweites Event“');
    await anderesGeraet.close();
  });

  test('Bluetooth-Scanner testen, ohne ein Event zu öffnen', async ({ page }) => {
    await page.goto('/#/einstellungen');
    await page.getByRole('button', { name: 'Bluetooth-Scanner: Testen' }).click();
    const fenster = page.getByRole('alertdialog', { name: 'Bluetooth-Scanner testen' });
    await scanne(page, 'LAPSTEST');
    await expect(fenster.getByRole('status')).toHaveText('Test-QR-Code gelesen – der Scanner funktioniert.');
    await pruefeAnsicht(page);
  });
});

test.describe('Proberennen', () => {
  const leiste = (page: Page) => page.getByRole('region', { name: 'Proberennen' });

  test('Format wählen, sofort startbereit mit sechs Beispiel-Läufern; überall die Leiste „PROBERENNEN“; zählt nie als Event', async ({ page }) => {
    await page.clock.install();
    await start(page);
    await page.getByRole('button', { name: 'Proberennen starten' }).click();
    const wahl = page.getByRole('alertdialog', { name: 'Proberennen' });
    await expect(wahl.getByRole('button')).toHaveText([/Pace Up/, /Classic Race/, /Pace Race/, /Last One Standing/, /Schätzlauf/, /Spendenlauf/, /Stoppuhr/, 'Abbrechen']);
    await pruefeAnsicht(page);
    await wahl.getByRole('button', { name: /Classic Race/ }).click();

    await expect(leiste(page)).toContainText('Proberennen · Classic Race');
    await expect(page.getByText('Startbereit', { exact: true }).first()).toBeVisible();
    for (const name of ['Mia', 'Noah', 'Lina', 'Paul', 'Ella', 'Finn']) await expect(page.getByRole('button', { name: `${name}: am Start` })).toBeVisible();
    await pruefeAnsicht(page);
    await page.getByRole('button', { name: /Starten/ }).click();
    await page.clock.fastForward(5_000); // Countdown
    // Hinweise bei zu schnellen Zeiten sind im Proberennen aus: Der Tipp zählt sofort.
    await page.clock.fastForward(4_000);
    await kachel(page, 'Mia').click();
    await expect(kachel(page, 'Mia')).toContainText('✓');
    await expect(page.getByRole('status', { name: 'Offene Erfassung' })).toHaveCount(0);
    await expect(leiste(page)).toBeVisible();

    // die Leiste steht auch im Leaderboard und in den Einstellungen
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Leaderboard' }).click();
    await expect(leiste(page)).toBeVisible();
    await einstellungen(page);
    await expect(leiste(page)).toBeVisible();
    await pruefeAnsicht(page);

    // nicht in „Meine Events“: Die App ist weiter leer
    await page.goto('/#/');
    await expect(page.getByRole('heading', { name: ERSTER_START })).toBeVisible();
    await expect(page.getByText('Proberennen', { exact: true })).toHaveCount(0);
  });

  test('„Neu starten“ setzt die Probe zurück, „Beenden“ löscht sie; ein neues Proberennen ersetzt das alte', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Echtes Event', { teilnehmer: ['Anna'] });
    await zuMeineEvents(page);
    await page.getByRole('button', { name: 'Proberennen starten' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: /Pace Up/ }).click();
    await expect(leiste(page)).toContainText('Proberennen · Pace Up');
    await page.getByRole('switch', { name: 'Start-Countdown' }).or(page.getByRole('button', { name: /Starten/ })).first().waitFor();
    await page.getByRole('button', { name: /Starten/ }).click();
    await expect(kachel(page, 'Mia')).toBeVisible({ timeout: 10_000 });
    await kachel(page, 'Mia').click();
    await expect(kachel(page, 'Mia')).toContainText('✓');

    await leiste(page).getByRole('button', { name: 'Neu starten' }).click();
    await expect(page.getByText('Proberennen zurückgesetzt')).toBeVisible();
    await expect(page.getByText('Startbereit', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Mia: am Start' })).toBeVisible();

    // aus den App-Einstellungen ein neues Proberennen: ersetzt das alte
    await page.goto('/#/einstellungen');
    await page.getByRole('button', { name: 'Proberennen starten' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: /Classic Race/ }).click();
    await expect(leiste(page)).toContainText('Proberennen · Classic Race');

    await leiste(page).getByRole('button', { name: 'Beenden' }).click();
    await expect(page.getByText('Proberennen beendet')).toBeVisible();
    await expect(page.locator('.me-karte')).toHaveCount(1);
    await expect(karte(page, 'Echtes Event')).toBeVisible();
    expect(await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((gut, schlecht) => { const o = indexedDB.open('laps'); o.onsuccess = () => gut(o.result); o.onerror = () => schlecht(o.error); });
      return new Promise<number>(gut => { const a = db.transaction('events').objectStore('events').getAll(); a.onsuccess = () => gut((a.result as { probe?: boolean }[]).filter(e => e.probe).length); });
    })).toBe(0);
  });
});

test.describe('Bildschirm wach halten', () => {
  test('im laufenden Rennen bittet die App das Gerät, den Bildschirm anzulassen; nach dem Ende gibt sie ihn wieder frei', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __wach: { gebeten: number; frei: number } };
      w.__wach = { gebeten: 0, frei: 0 };
      Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { w.__wach.gebeten++; return { release: async () => { w.__wach.frei++; }, addEventListener: () => undefined }; } } });
    });
    const wach = () => page.evaluate(() => (window as unknown as { __wach: { gebeten: number; frei: number } }).__wach);
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben'] });
    expect(await wach()).toEqual({ gebeten: 0, frei: 0 }); // vor dem Start nicht
    await starten(page);
    await expect.poll(wach).toEqual({ gebeten: 1, frei: 0 });
    await kachel(page, 'Anna').click();
    await kachel(page, 'Ben').click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    await expect.poll(wach).toEqual({ gebeten: 1, frei: 1 });
    // kann das Gerät es, zeigen die App-Einstellungen dazu keine Zeile (Teilpaket 2.17 Nr. 5)
    await page.goto('/#/einstellungen');
    await expect(page.getByRole('heading', { name: 'Scanner (dieses Gerät)' })).toBeVisible();
    await expect(page.getByText('Bildschirm wach halten')).toHaveCount(0);
  });

  test('kann das Gerät es nicht, läuft alles normal und die App-Einstellungen nennen „Automatische Sperre: Nie“', async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: undefined }); });
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna'] });
    await starten(page);
    await kachel(page, 'Anna').click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    await page.goto('/#/einstellungen');
    await expect(page.getByText('Bildschirm wach halten')).toBeVisible();
    await expect(page.getByText('dieses Gerät unterstützt das nicht: bitte „Automatische Sperre: Nie“ einstellen')).toBeVisible();
  });
});
