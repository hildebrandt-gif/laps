/*
  Teilpaket 3.6: Abschluss von Paket 3.
  Der große Offline-Test für jedes Format aus Paket 3: App einmal laden, Netz trennen, dann ein Rennen anlegen, messen
  (Antippen, Nummer, Kamera), mitten im Rennen neu laden, korrigieren, werten, drucken, teilen, Excel-Datei und Sicherung
  speichern – und die Sicherung wieder laden: Sie ergibt dasselbe Ergebnis.
  Was quer durch alle Formate geht, ist auf die Durchläufe verteilt: Wertungsgruppen und Geschlecht (Pace Race,
  Spendenlauf), Wellenstart (Schätzlauf), Einzelstart mit Countdown (Stoppuhr „Einzeln“), Zehntel (Stoppuhr).
  Dazu: Proberennen und Direktlinks aller sieben Formate ohne Netz, Sonnenmodus in den neuen Ansichten.
  Nur erfundene Namen. Auf dem Gerät zu prüfen bleiben: echtes Funkloch, Kamera, Drucker, Teilen-Menü, Töne (Prüfpunkt L).
*/
import { test, expect } from './hilfen';
import type { BrowserContext, Page } from '@playwright/test';
import { aktion, bisRennenBereit, druck, hellImSonnenmodus, kachel, korrektur, legeEventAn, merkeDruck, merkeKamera, merkeToene, neuLaden, ohneNetz, pruefeAnsicht, start, starten, toene, trageEin, zeigeCode } from './hilfen';

const reiter = (page: Page, name: 'Leaderboard' | 'Race Control' | 'Einstellungen' | 'Übersicht') => page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name }).click();
const glatt = (text: string) => text.replace(/\s+/g, ' ').trim();
/** Hält die Uhr der Seite an: Ab jetzt vergeht Zeit nur noch über fastForward und runFor. */
const halteUhrAn = async (page: Page) => page.clock.pauseAt(await page.evaluate(() => Date.now()) + 1000);

/** Die App lädt einmal mit Netz; ab dann gibt es keines mehr, und sie startet vom Gerät. */
async function beginneOhneNetz(page: Page, context: BrowserContext) {
  const fehler: string[] = [];
  page.on('pageerror', e => fehler.push(e.message));
  await merkeDruck(page);
  await merkeKamera(page);
  await page.clock.install();
  await start(page);
  await ohneNetz(page, context);
  await page.reload();
  return fehler;
}

/** Zieleingabe über die Startnummer: „Ziffer n“ und bestätigen. Das Fenster bleibt offen. */
async function mitNummer(page: Page, ziffer: number, name: string) {
  await page.getByRole('button', { name: /Startnummer/ }).click();
  const fenster = page.getByRole('dialog', { name: 'Zieleingabe' });
  await fenster.getByRole('button', { name: `Ziffer ${ziffer}` }).click();
  await fenster.getByRole('button', { name: `✓ ${name} im Ziel` }).click();
  return fenster;
}
/** Zieleingabe über die Kamera im offenen Fenster; danach schließt das Fenster. */
async function mitKamera(page: Page, code: string, erwartet: string) {
  const fenster = page.getByRole('dialog', { name: 'Zieleingabe' });
  await fenster.getByRole('tab', { name: 'Kamera' }).click();
  await zeigeCode(page, code, { drehung: 15 });
  await expect(async () => { await page.clock.runFor(300); await expect(fenster.getByRole('status')).toContainText(erwartet, { timeout: 500 }); }).toPass();
  await zeigeCode(page, null);
  await fenster.getByRole('button', { name: 'Schließen' }).click();
}

/**
  Sicherung speichern, Event zurücksetzen, Sicherung laden: Danach steht dasselbe Ergebnis da wie vorher.
  Beginnt und endet in den Event-Einstellungen. „ergebnis“ öffnet die Ansicht mit dem Ergebnis und liefert ihren Text.
*/
async function sicherungErgibtDasselbe(page: Page, datei: RegExp, ergebnis: () => Promise<string>) {
  const vorher = await ergebnis();
  expect(vorher.length).toBeGreaterThan(20);
  await reiter(page, 'Einstellungen');
  const laden = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Sicherung speichern' }).click();
  const sicherung = await laden;
  expect(sicherung.suggestedFilename()).toMatch(datei);
  const pfad = await sicherung.path();

  await page.getByRole('button', { name: /^Event zurücksetzen/ }).click();
  await page.getByRole('alertdialog', { name: 'Event zurücksetzen?' }).getByRole('button', { name: 'Zurücksetzen', exact: true }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page.getByText('steht wieder vor dem Start')).toBeVisible();
  await expect.poll(ergebnis).not.toBe(vorher); // der Rennstand ist weg

  await reiter(page, 'Einstellungen');
  await page.locator('input[type=file]').setInputFiles(pfad);
  await page.getByRole('alertdialog', { name: 'Vorhandenen Stand ersetzen?' }).getByRole('button', { name: 'Vorhandenen Stand ersetzen' }).click();
  await page.getByRole('alertdialog', { name: 'Sicherung geladen' }).getByRole('button', { name: 'Fertig' }).click();
  await expect.poll(ergebnis).toBe(vorher);
  await reiter(page, 'Einstellungen');
}

/** Im Sponsoren-Fenster der Person Sponsoren eintragen und das Fenster schließen. */
async function trageSponsorenEin(page: Page, wer: string, sponsoren: { name: string; art: 'pro Runde' | 'fest'; betrag: string; hoechstens?: string }[]) {
  await page.getByRole('button', { name: `Sponsor für ${wer} eintragen` }).click();
  const fenster = page.getByRole('dialog', { name: wer });
  for (const [i, sp] of sponsoren.entries()) {
    const n = i + 1;
    if (i > 0) await fenster.getByRole('button', { name: '+ Sponsor hinzufügen' }).click();
    await fenster.getByLabel(`Name von Sponsor ${n}`).fill(sp.name);
    await fenster.getByRole('radiogroup', { name: `Art von Sponsor ${n}` }).getByRole('radio', { name: sp.art }).click();
    await fenster.getByLabel(`Betrag von Sponsor ${n} in Euro`, { exact: true }).fill(sp.betrag);
    await fenster.getByLabel(`Betrag von Sponsor ${n} in Euro`, { exact: true }).blur();
    if (sp.hoechstens) { await fenster.getByLabel(`Höchstbetrag von Sponsor ${n} in Euro`).fill(sp.hoechstens); await fenster.getByLabel(`Höchstbetrag von Sponsor ${n} in Euro`).blur(); }
  }
  await fenster.getByRole('button', { name: 'Fertig' }).click();
  await expect(fenster).toHaveCount(0);
}
/** Knopf antippen und die Datei entgegennehmen, die die App auf dem Gerät erzeugt. */
async function datei(page: Page, knopf: string | RegExp, name: RegExp, anfang?: string) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: knopf }).click()]);
  expect(download.suggestedFilename()).toMatch(name);
  const inhalt = Buffer.concat(await (await download.createReadStream()).toArray());
  expect(inhalt.length, String(knopf)).toBeGreaterThan(1_000);
  if (anfang) expect(inhalt.toString('latin1').slice(0, 8)).toContain(anfang);
  return download;
}
const eventId = async (page: Page) => (await page.evaluate(() => location.hash)).match(/event\/([^/]+)/)![1]!;

const tafel = (page: Page) => page.getByRole('region', { name: 'Leaderboard' });
/** Was unter „Leaderboard“ steht: nach dem Rennen die Siegerehrung mit Podest. */
const leaderboard = (page: Page) => async () => { await reiter(page, 'Leaderboard'); await expect(page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Leaderboard' })).toHaveCount(0); return glatt(await page.locator('main').innerText()); };

test.describe('Der große Offline-Test · Formate aus Paket 3', () => {
  test('Pace Race ohne Netz, mit Wertungsgruppen und Geschlecht: anlegen, drucken, messen mit Antippen, Nummer und Kamera, neu laden, korrigieren, werten, Urkunden, teilen, Excel, Sicherung', async ({ page, context }) => {
    test.setTimeout(120_000);
    const fehler = await beginneOhneNetz(page, context);
    await bisRennenBereit(page, 'Im Funkloch', {
      format: 'Pace Race',
      teilnehmer: [
        { name: 'Anna', geschlecht: 'weiblich', gruppe: 'Team Blau' }, { name: 'Ben', geschlecht: 'männlich' },
        { name: 'Cleo', geschlecht: 'weiblich' }, { name: 'Dana', geschlecht: 'divers', gruppe: 'Team Blau' }
      ]
    });

    // Startnummern drucken (QR-Codes entstehen auf dem Gerät)
    await reiter(page, 'Einstellungen');
    await page.getByRole('link', { name: /Startnummern drucken/ }).click();
    await expect(page.getByRole('img', { name: 'QR-Code AR001, 5 cm' })).toBeVisible();
    await page.getByRole('button', { name: 'Alle 4 Startnummern · 2 Blatt A4' }).click();
    await expect.poll(() => druck(page)).toEqual([2]);
    await page.goBack();
    await reiter(page, 'Race Control');

    // Runde 1 (Limit 8:00): Antippen, Nummer, Kamera – alle vier schaffen es
    await halteUhrAn(page);
    await starten(page);
    await page.clock.fastForward(300_000);
    await kachel(page, 'Anna').click();
    await expect(kachel(page, 'Anna')).toContainText('✓ 05:00 · −3:00');
    await page.clock.fastForward(10_000);
    await mitNummer(page, 2, 'Ben');
    await page.clock.fastForward(10_000);
    await mitKamera(page, 'AR003', '✓ 03 · Cleo');
    await kachel(page, 'Dana').click();
    await expect(page.locator('.pr-ruht')).toContainText('Runde 1 abgeschlossen');

    // Runde 2 (Limit 7:30): Neuladen mitten in der Runde, immer noch ohne Netz – die Zeit bis zum Zielschluss läuft weiter
    await page.getByRole('button', { name: 'Runde 2 starten' }).click();
    await page.clock.fastForward(240_000);
    await kachel(page, 'Anna').click();
    await neuLaden(page);
    await page.clock.runFor(400);
    await expect(page.getByText('Rennen läuft weiter.')).toBeVisible();
    await expect(page.getByRole('timer', { name: 'Zeit bis zum Zielschluss' })).toHaveText(/03:(2\d|30)/);
    await expect(kachel(page, 'Anna')).toContainText('✓ 04:00 · −3:30');
    await kachel(page, 'Ben').click();
    await kachel(page, 'Cleo').click();
    // korrigieren: Dana gibt auf (Korrekturmodus)
    await aktion(page, 'Korrekturmodus');
    await korrektur.waehle(page, 'Dana');
    await page.getByRole('button', { name: /Aufgabe eintragen/ }).click();
    await korrektur.beenden(page);
    await expect(page.locator('.pr-ruht')).toContainText('Runde 2 abgeschlossen');
    await expect(page.locator('.pr-ruht')).toContainText('Dana hat aufgegeben.');

    // Runde 3 (Limit 7:00): Nur Anna schafft es; der Zielschluss kommt von selbst und beendet das Rennen
    await page.getByRole('button', { name: 'Runde 3 starten' }).click();
    await page.clock.fastForward(200_000);
    await kachel(page, 'Anna').click();
    await page.clock.fastForward(230_000);
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();

    // werten: Siegerehrung, Wertungen nach Geschlecht und Gruppe
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await expect(page.getByRole('heading', { name: 'Anna gewinnt!' })).toBeVisible();
    await expect(page.getByText('Pace Race · Endstand nach 3 Runden')).toBeVisible();
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    await expect(page.getByRole('img', { name: 'Urkunden drucken' })).toContainText('Anna');
    await page.getByRole('button', { name: 'Alle 4 Urkunden · eine PDF' }).click();
    await expect.poll(() => druck(page)).toEqual([4]); // (seit dem Neuladen der erste Druckauftrag)
    const bild = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Urkunde teilen' }).click();
    expect((await bild).suggestedFilename()).toMatch(/^anyrace-urkunde-anna-im-funkloch-.*\.png$/);
    await page.getByRole('link', { name: '‹ Leaderboard' }).click();
    const wertung = page.locator('.lb-wertung-liste select');
    await expect(wertung.locator('option')).toHaveText(['Gesamt', 'Damen', 'Herren', 'Divers', 'Team Blau']);
    const podest = page.getByRole('list', { name: 'Podest' });
    await wertung.selectOption({ label: 'Damen' });
    await expect(podest.getByRole('listitem')).toHaveText([/Anna/, /Cleo/]);
    await wertung.selectOption({ label: 'Team Blau' });
    await expect(podest.getByRole('listitem')).toHaveText([/Anna/, /Dana/]);
    await wertung.selectOption({ label: 'Gesamt' });
    await page.getByRole('button', { name: 'Ganzen Endstand ansehen ›' }).click();
    await expect(tafel(page).getByRole('button', { name: /Anna|Ben|Cleo|Dana/ })).toHaveText([/Anna/, /Ben|Cleo/, /Ben|Cleo/, /Dana/]);

    // Ergebnis teilen, Excel-Datei, Sicherung – alles entsteht auf dem Gerät
    const ergebnis = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Ergebnis teilen' }).click();
    expect((await ergebnis).suggestedFilename()).toMatch(/^anyrace-ergebnis-im-funkloch-.*\.png$/);
    await reiter(page, 'Einstellungen');
    const liste = page.waitForEvent('download');
    await page.getByRole('button', { name: /^Ergebnisliste exportieren/ }).click();
    expect((await liste).suggestedFilename()).toMatch(/^Im Funkloch .*\.xlsx$/);
    await sicherungErgibtDasselbe(page, /^anyrace-sicherung-im-funkloch-/, leaderboard(page));

    expect(fehler).toEqual([]);
    await context.setOffline(false);
  });

  test('Last One Standing ohne Netz: Zielschluss und nächster Start von selbst, auch über ein Neuladen hinweg; Nummer, Kamera, Aufgabe, Urkunden, teilen, Excel, Sicherung', async ({ page, context }) => {
    test.setTimeout(120_000);
    const fehler = await beginneOhneNetz(page, context);
    await bisRennenBereit(page, 'Hofrunde', { format: 'Last One Standing', teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    await halteUhrAn(page);
    await starten(page);
    const kasten = page.locator('.pr-uhr'), ruht = page.locator('.pr-ruht');
    await expect(kasten).toContainText('Bis Zielschluss · dann startet Runde 2');

    // Runde 1 (alle 8 Minuten): Antippen, Nummer, Kamera. Dana ist beim Zielschluss nicht zurück; Runde 2 startet im selben Moment.
    await page.clock.fastForward(300_000);
    await kachel(page, 'Anna').click();
    await expect(kachel(page, 'Anna')).toContainText('✓ 05:00 · −3:00');
    await page.clock.fastForward(10_000);
    await mitNummer(page, 2, 'Ben');
    await page.clock.fastForward(10_000);
    await mitKamera(page, 'AR003', '✓ 03 · Cleo');
    await page.clock.fastForward(170_000);
    await page.clock.runFor(2_000);
    await expect(kasten).toContainText('Last One Standing · Runde 2 · 1 km');
    await expect(page.getByRole('button', { name: 'Ausgeschieden 1' })).toBeVisible();

    // Runde 2: Neuladen mitten in der Runde, ohne Netz. Danach sind alle drei zurück, die Wartezeit bis zum Start beginnt.
    await page.clock.fastForward(240_000);
    await kachel(page, 'Anna').click();
    await neuLaden(page);
    await page.clock.runFor(400);
    await expect(page.getByText('Rennen läuft weiter.')).toBeVisible();
    await expect(kachel(page, 'Anna')).toContainText('✓');
    await kachel(page, 'Ben').click();
    await kachel(page, 'Cleo').click();
    await expect(ruht).toContainText('Runde 2 abgeschlossen');
    await expect(ruht).toContainText('Runde 3 startet in');
    await expect(page.getByRole('timer', { name: 'Zeit bis zum Start der nächsten Runde' })).toHaveText(/03:[45]\d/);

    // korrigieren in der Wartezeit: Cleo gibt auf. Dann wird die App geschlossen; beim Öffnen läuft Runde 3 schon (Start nach der Uhr).
    await aktion(page, 'Korrekturmodus');
    await korrektur.waehle(page, 'Cleo');
    await page.getByRole('button', { name: /Aufgabe eintragen/ }).click();
    await korrektur.beenden(page);
    await page.clock.fastForward(300_000);
    await neuLaden(page);
    await page.clock.runFor(400);
    await expect(kasten).toContainText('Last One Standing · Runde 3 · 1 km');
    await expect(kasten).toContainText('0 von 2 im Ziel');

    // Runde 3: Nur Anna schafft es. Mit dem Zielschluss ist eine Person übrig: Das Rennen endet von selbst.
    await page.clock.fastForward(200_000);
    await kachel(page, 'Anna').click();
    await page.clock.fastForward(300_000);
    await page.clock.runFor(2_000);
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();

    // werten, Urkunden, teilen
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await expect(page.getByRole('heading', { name: 'Anna gewinnt!' })).toBeVisible();
    await expect(page.getByText('Last One Standing · Endstand nach 3 Runden')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Podest' }).getByRole('listitem')).toHaveText([/Anna/, /Ben.*Cleo.*2 Runden.*geteilter Platz/, /Dana/]); // gleiche Rundenzahl ist derselbe Platz
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    await page.getByRole('button', { name: 'Alle 3 Urkunden · eine PDF' }).click(); // Dana hat keine Runde geschafft: keine Urkunde
    await expect.poll(() => druck(page)).toEqual([3]);
    const bild = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Urkunde teilen' }).click();
    expect((await bild).suggestedFilename()).toMatch(/^anyrace-urkunde-anna-hofrunde-.*\.png$/);
    await page.getByRole('link', { name: '‹ Leaderboard' }).click();
    await page.getByRole('button', { name: 'Ganzen Endstand ansehen ›' }).click();
    const ergebnis = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Ergebnis teilen' }).click();
    expect((await ergebnis).suggestedFilename()).toMatch(/^anyrace-ergebnis-hofrunde-.*\.png$/);

    // Excel-Datei und Sicherung
    await reiter(page, 'Einstellungen');
    const liste = page.waitForEvent('download');
    await page.getByRole('button', { name: /^Ergebnisliste exportieren/ }).click();
    expect((await liste).suggestedFilename()).toMatch(/^Hofrunde .*\.xlsx$/);
    await sicherungErgibtDasselbe(page, /^anyrace-sicherung-hofrunde-/, leaderboard(page));

    expect(fehler).toEqual([]);
    await context.setOffline(false);
  });

  test('Schätzlauf ohne Netz, mit Wellenstart: Prognosen, verdeckte Uhr, Nummer und Kamera, neu laden, Prognose korrigieren, Auflösung, Urkunden, teilen, Excel, Sicherung', async ({ page, context }) => {
    test.setTimeout(120_000);
    const fehler = await beginneOhneNetz(page, context);
    const prognose = (name: string) => page.getByRole('textbox', { name: `Prognose von ${name}`, exact: true });
    const FELD: [string, string, number][] = [['Mia', '27:30', 1], ['Noah', '24:00', 1], ['Lina', '29:00', 2], ['Paul', '26:00', 2]];
    await bisRennenBereit(page, 'Feierabendlauf', {
      format: 'Schätzlauf', teilnehmer: FELD.map(p => p[0]),
      strecke: async () => { await page.getByRole('radio', { name: 'In Wellen' }).click(); },
      nachTeilnehmer: async () => {
        for (const [wer, zeit, welle] of FELD) {
          await prognose(wer).fill(zeit);
          await prognose(wer).press('Enter');
          if (welle > 1) await page.getByLabel(`Welle von ${wer}`).selectOption(String(welle));
        }
        await expect(page.getByRole('region', { name: 'Wellen' })).toContainText('Welle 1: 2 Personen · Welle 2: 2');
        await expect(page.getByRole('region', { name: 'Prognosen' })).toContainText('4 von 4 eingetragen');
      }
    });
    await halteUhrAn(page);

    // Welle 1 startet, zwei Minuten später Welle 2 von Hand. Uhr und Zeiten bleiben verdeckt.
    let jetzt = 0;
    const vor = async (zeit: string) => { const [min, sek] = zeit.split(':').map(Number) as [number, number]; await page.clock.fastForward((min * 60 + sek - jetzt) * 1000); jetzt = min * 60 + sek; };
    await starten(page);
    const verdeckt = page.getByRole('img', { name: 'Rennzeit verdeckt' });
    await expect(verdeckt).toBeVisible();
    await expect(kachel(page, 'Lina')).toContainText('Welle 2 · wartet');
    await vor('2:00');
    await page.getByRole('button', { name: 'Welle 2 starten' }).click();
    await expect(kachel(page, 'Lina')).toContainText(/unterwegs/);

    // Antippen; dann Neuladen mitten im Rennen, ohne Netz: Das Rennen läuft weiter, die Uhr ist wieder verdeckt
    await vor('24:41');
    await kachel(page, 'Noah').click();
    await expect(kachel(page, 'Noah')).toContainText('im Ziel');
    await expect(kachel(page, 'Noah')).not.toContainText(/\d\d:\d\d/);
    await neuLaden(page);
    await page.clock.runFor(400);
    await expect(page.getByText('Rennen läuft weiter.')).toBeVisible();
    await expect(verdeckt).toBeVisible();
    // Nummer und Kamera
    await vor('27:18');
    await mitNummer(page, 1, 'Mia');
    await vor('29:12'); // Paul ist in Welle 2 gestartet: 27:12 gelaufen
    await mitKamera(page, 'AR004', '✓ 04 · Paul');
    await expect(kachel(page, 'Paul')).toContainText('im Ziel');

    // korrigieren: Mias Prognose war ein Tippfehler (27:20 statt 27:30)
    await aktion(page, 'Korrekturmodus');
    await korrektur.waehle(page, 'Mia');
    await expect(prognose('Mia')).toHaveValue('27:30');
    await prognose('Mia').fill('27:20');
    await korrektur.karte(page).getByRole('button', { name: 'Prognose speichern' }).click();
    await expect(page.getByText('Prognose von Mia gespeichert')).toBeVisible();
    await korrektur.beenden(page);
    await vor('30:56'); // Lina: 28:56 gelaufen
    await kachel(page, 'Lina').click();
    await expect(page.getByText('Alle im Ziel').first()).toBeVisible();

    // vor der Auflösung gibt es weder Urkunden noch die Excel-Datei
    await reiter(page, 'Einstellungen');
    await page.getByRole('button', { name: /^Ergebnisliste exportieren/ }).click();
    await expect(page.getByText('Urkunden, Ergebnisbild und Excel-Datei gibt es beim Schätzlauf erst, wenn die Auflösung gezeigt wurde')).toBeVisible();

    // Auflösung: ein Platz von hinten, Neuladen (es geht beim selben Platz weiter), dann alle
    await reiter(page, 'Leaderboard');
    await page.getByRole('button', { name: 'Auflösung starten' }).click();
    await expect(page.getByRole('heading', { name: 'Wer hat am besten geschätzt?' })).toBeVisible();
    await page.getByRole('button', { name: 'Platz 4 aufdecken' }).click();
    await expect(page.getByRole('region', { name: 'Schon aufgedeckt' })).toContainText('Paul');
    await expect(page.getByRole('region', { name: 'Schon aufgedeckt' })).toContainText('+1:12');
    await neuLaden(page);
    await expect(page.getByRole('button', { name: 'Platz 3 aufdecken' })).toBeVisible();
    await page.getByRole('button', { name: 'Alle zeigen' }).click();
    await expect(page.getByRole('heading', { name: 'Mia gewinnt!' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Podest' }).getByRole('listitem')).toHaveText([/Mia.*−0:02/, /Lina.*−0:04/, /Noah.*\+0:41/]);

    // Urkunden, teilen, Excel, Sicherung
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    await expect(page.locator('.dr-links')).toContainText('Neben der eigenen Prognose');
    await page.getByRole('button', { name: 'Alle 4 Urkunden · eine PDF' }).click();
    await expect.poll(() => druck(page)).toEqual([4]);
    const bild = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Urkunde teilen' }).click();
    expect((await bild).suggestedFilename()).toMatch(/^anyrace-urkunde-mia-feierabendlauf-.*\.png$/);
    await page.getByRole('link', { name: '‹ Leaderboard' }).click();
    await page.getByRole('button', { name: /Ganzen Endstand ansehen/ }).click();
    const ergebnis = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Ergebnis teilen' }).click();
    expect((await ergebnis).suggestedFilename()).toMatch(/^anyrace-ergebnis-feierabendlauf-.*\.png$/);
    await reiter(page, 'Einstellungen');
    const liste = page.waitForEvent('download');
    await page.getByRole('button', { name: /^Ergebnisliste exportieren/ }).click();
    expect((await liste).suggestedFilename()).toMatch(/^Feierabendlauf .*\.xlsx$/);
    await sicherungErgibtDasselbe(page, /^anyrace-sicherung-feierabendlauf-/, leaderboard(page));

    expect(fehler).toEqual([]);
    await context.setOffline(false);
  });

  test('Spendenlauf ohne Netz, mit Gruppen, Sponsoren und Spendenlink: Runden zählen mit Antippen, Nummer und Kamera, neu laden, Runde löschen, Abschluss, Abrechnung, Aushang, Dankes-Urkunden, Excel, Sicherung', async ({ page, context }) => {
    test.setTimeout(120_000);
    const fehler = await beginneOhneNetz(page, context);
    await bisRennenBereit(page, 'Sponsorenlauf', {
      format: 'Spendenlauf',
      teilnehmer: [{ name: 'Mia', gruppe: '3a' }, { name: 'Noah', gruppe: '3a' }, { name: 'Lina', gruppe: '3b' }, { name: 'Paul', gruppe: '3b' }],
      strecke: async () => {
        const ziel = page.getByRole('textbox', { name: 'Spendenziel (freiwillig)' });
        await ziel.fill('50');
        await ziel.press('Enter');
        await page.getByLabel('Spendenlink (freiwillig)').fill('https://spenden.example/sponsorenlauf');
        await page.getByLabel('Spendenlink (freiwillig)').blur();
        await expect(page.getByRole('link', { name: 'Link testen' })).toBeVisible();
      },
      nachTeilnehmer: async () => {
        await trageSponsorenEin(page, 'Mia', [{ name: 'Eltern', art: 'pro Runde', betrag: '1', hoechstens: '3' }, { name: 'Tante Ida', art: 'fest', betrag: '5' }]);
        await trageSponsorenEin(page, 'Noah', [{ name: 'Oma', art: 'pro Runde', betrag: '1,50' }]);
        await trageSponsorenEin(page, 'Lina', [{ name: 'Verein', art: 'fest', betrag: '5' }]);
        await expect(page.getByText('4 Teilnehmende · 4 Sponsoren')).toBeVisible();
      }
    });
    const id = await eventId(page);
    await halteUhrAn(page);
    await starten(page);
    await expect(kachel(page, 'Mia')).toBeVisible();

    // Runde 1: Antippen, Nummer, Kamera
    await page.clock.fastForward(120_000);
    await kachel(page, 'Mia').click();
    await expect(kachel(page, 'Mia')).toContainText('1 Runde');
    await mitNummer(page, 2, 'Noah');
    await mitKamera(page, 'AR003', '✓ 03 · Lina');
    await kachel(page, 'Paul').click();
    // Runde 2, dann Neuladen mitten im Lauf, ohne Netz: Runden und Summe sind noch da, die Zeit läuft weiter
    await page.clock.fastForward(120_000);
    for (const name of ['Mia', 'Noah', 'Paul']) await kachel(page, name).click();
    await neuLaden(page);
    await page.clock.runFor(400);
    await expect(page.getByText('Rennen läuft weiter.')).toBeVisible();
    await expect(kachel(page, 'Noah')).toContainText('2 Runden');
    await expect(page.locator('.spl-kacheln')).toContainText('15,00 €'); // Mia 2 + 5, Noah 3, Lina 5
    for (const namen of [['Mia', 'Noah'], ['Mia', 'Noah'], ['Mia']]) { await page.clock.fastForward(120_000); for (const name of namen) await kachel(page, name).click(); }
    await expect(kachel(page, 'Mia')).toContainText('5 Runden');

    // korrigieren: Pauls zweite Runde war ein Versehen
    await aktion(page, 'Korrekturmodus');
    await korrektur.waehle(page, 'Paul');
    await expect(korrektur.erfassungen(page)).toHaveCount(2);
    await korrektur.erfassungen(page).last().click();
    await korrektur.karte(page).getByRole('button', { name: /löschen$/ }).click();
    await expect(korrektur.erfassungen(page)).toHaveCount(1);
    await korrektur.beenden(page);
    await expect(kachel(page, 'Paul')).toContainText('1 Runde');
    await expect(page.locator('.spl-kacheln')).toContainText('19,00 €'); // Mia 3 (Höchstbetrag) + 5, Noah 4 × 1,50, Lina 5
    await expect(page.locator('.spl-kacheln')).toContainText('Ziel 50 €');

    // das Schlusssignal nach 30 Minuten beendet den Lauf
    await page.clock.fastForward(1_200_000);
    await page.clock.runFor(2_000);
    await page.getByRole('link', { name: 'Zum Abschluss' }).click();
    const main = page.getByRole('main');
    await expect(page.getByRole('heading', { name: 'Gemeinsam erlaufen' })).toBeVisible();
    await expect(main).toContainText('4 Teilnehmende · 30 Minuten · 4 Sponsoren');
    await expect(main.locator('.spl-karte')).toContainText('19,00 €');
    await expect(main.locator('.spl-karte')).toContainText('Noch 31,00 € bis zum Ziel');
    await expect(main.locator('.spl-drei')).toContainText('4,4 km');
    await expect(main.locator('.spl-gruppen')).toContainText('9 Runden · 14,00 €'); // 3a
    await expect(main.locator('.spl-gruppen')).toContainText('2 Runden · 5,00 €');  // 3b
    await expect(main.locator('.spl-qr')).toContainText('Jetzt mitspenden');         // QR-Code zum Spendenlink, auf dem Gerät erzeugt
    await expect(main.locator('.spl-qr').getByRole('img')).toBeVisible();
    await datei(page, 'Ergebnis teilen', /^anyrace-ergebnis-sponsorenlauf-.*\.png$/, 'PNG');

    // Abrechnung: drucken, als PDF teilen, Excel-Datei
    await page.getByRole('link', { name: 'Abrechnung drucken' }).click();
    const blatt = page.getByRole('img', { name: 'Abrechnung' });
    await expect(blatt).toContainText('SPENDENLISTE');
    await expect(blatt).toContainText('11 Runden · 4,4 km · 4 Sponsoren');
    await expect(blatt).toContainText('19,00 €');
    await page.getByRole('button', { name: /^Alles drucken \(\d+ Seiten\)$/ }).click();
    await expect.poll(async () => (await druck(page)).length).toBe(1); // (seit dem Neuladen der erste Druckauftrag)
    await datei(page, 'Als PDF teilen', /^anyrace-abrechnung-sponsorenlauf-.*\.pdf$/, '%PDF-');
    await datei(page, 'Excel-Datei', /^Sponsorenlauf .*\.xlsx$/, 'PK');

    // Aushang mit QR-Code und Dankes-Urkunden
    await page.goto(`/#/event/${id}/aushang`);
    await expect(page.getByRole('img', { name: 'Aushang mit QR-Code' })).toContainText('spenden.example/sponsorenlauf');
    await page.getByRole('button', { name: 'Aushang drucken' }).click();
    await expect.poll(async () => (await druck(page)).length).toBe(2);
    await datei(page, 'Als Bild teilen', /^anyrace-aushang-sponsorenlauf-.*\.png$/, 'PNG');
    await page.goto(`/#/event/${id}/urkunden`);
    await expect(page.locator('.dr-vorschau').first()).toContainText('Danke!');
    await expect(page.locator('.dr-vorschau').first()).toContainText('19,00 €');
    await page.getByRole('button', { name: 'Alle 4 Dankes-Urkunden drucken' }).click();
    await expect.poll(async () => (await druck(page)).slice(2)).toEqual([4]);

    // Sicherung: Nach dem Laden stehen dieselbe Summe und dieselben Runden da
    await page.goto(`/#/event/${id}/einstellungen`);
    await sicherungErgibtDasselbe(page, /^anyrace-sicherung-sponsorenlauf-/, async () => {
      await page.goto(`/#/event/${id}/stand`);
      await expect(page.getByRole('heading', { name: 'Gemeinsam erlaufen' }).or(page.locator('.lb-tafel')).first()).toBeVisible();
      return glatt(await page.getByRole('main').innerText());
    });

    expect(fehler).toEqual([]);
    await context.setOffline(false);
  });

  test('Stoppuhr ohne Netz, gemeinsam gestartet, Zeiten in Zehnteln: Startnummern drucken, messen mit Antippen, Nummer und Kamera, neu laden, neuer Durchgang, Zeit korrigieren, Übersicht, Excel, Sicherung', async ({ page, context }) => {
    test.setTimeout(120_000);
    const fehler = await beginneOhneNetz(page, context);
    await bisRennenBereit(page, 'Bahntraining', {
      format: 'Stoppuhr', teilnehmer: ['Mia', 'Noah', 'Lina'], aus: ['Start-Countdown'],
      strecke: async () => { await page.getByRole('button', { name: 'Länge einer Runde (freiwillig) erhöhen' }).click(); }
    });
    await reiter(page, 'Einstellungen');
    await page.getByRole('link', { name: /Startnummern drucken/ }).click();
    await expect(page.getByRole('img', { name: 'QR-Code AR001, 5 cm' })).toBeVisible();
    await page.getByRole('button', { name: 'Alle 3 Startnummern · 2 Blatt A4' }).click();
    await expect.poll(() => druck(page)).toEqual([2]);
    await page.goBack();
    await reiter(page, 'Race Control');

    // Durchgang 1: Antippen, Nummer, Kamera – jede Zeit auf die Zehntelsekunde
    await halteUhrAn(page);
    await starten(page);
    await expect(page.getByText('Uhr läuft')).toBeVisible();
    await page.clock.fastForward(98_400);
    await kachel(page, 'Noah').click();
    await expect(page.getByText('Noah · Runde 1 · 1:38,4')).toBeVisible();
    await page.clock.fastForward(16_200);
    await page.getByRole('button', { name: /Startnummer/ }).click();
    const fenster = page.getByRole('dialog', { name: 'Zieleingabe' });
    await fenster.getByRole('button', { name: 'Ziffer 1' }).click();
    await fenster.getByRole('button', { name: /^✓ .*Mia/ }).click();
    await page.clock.fastForward(10_000);
    await mitKamera(page, 'AR003', '✓ 03 · Lina');
    await expect(kachel(page, 'Mia')).toContainText(/1 Runde · (zuletzt )?1:54,6/);
    await expect(kachel(page, 'Lina')).toContainText(/1 Runde · (zuletzt )?2:0\d,\d/);

    // Neuladen mitten in der Messung, ohne Netz: Zeiten und Uhr sind noch da. Dann Durchgang 2.
    await neuLaden(page);
    await page.clock.runFor(400);
    await expect(kachel(page, 'Noah')).toContainText(/1 Runde · (zuletzt )?1:38,4/);
    await expect(page.getByRole('timer', { name: 'Zeit seit dem Start des Durchgangs' })).toHaveText(/02:[01]\d/);
    await page.getByRole('button', { name: 'Neuer Durchgang' }).click();
    await page.getByRole('button', { name: 'Durchgang 2 starten' }).click();
    await expect(page.locator('.su-durchgang')).toHaveText(/Durchgang\s*2/);
    await page.clock.fastForward(96_000);
    await kachel(page, 'Noah').click();
    await expect(kachel(page, 'Noah')).toContainText(/2 Runden · (zuletzt )?1:36,0/);

    // korrigieren: Noahs erste Zeit in der Karte der Person (Übersicht)
    await reiter(page, 'Übersicht');
    const uebersicht = page.getByRole('region', { name: 'Übersicht' });
    const zeilen = uebersicht.locator('button.lb-zeile');
    await zeilen.nth(1).click();
    const karteNoah = page.getByRole('dialog', { name: /Noah/ });
    await karteNoah.getByRole('button', { name: 'D1 · Runde 1, 1:38,4: korrigieren' }).click();
    await karteNoah.getByRole('textbox', { name: 'Zeit D1 · Runde 1' }).fill('1:30,5');
    await karteNoah.getByRole('button', { name: 'Speichern' }).click();
    await expect(karteNoah.locator('.ld-zeile')).toHaveText([/^D1 · Runde 11:30,5.*Bestzeit$/, /^D2 · Runde 11:36,0/]);
    await page.keyboard.press('Escape');
    await expect(zeilen).toHaveText([/^01Mia11:54,6/, /^02Noah21:30,5/, /^03Lina1/]);

    // beenden: Übersicht ohne Siegerehrung und Urkunden; Excel-Datei aus der Übersicht und aus den Einstellungen
    await reiter(page, 'Race Control');
    await aktion(page, 'Beenden');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Beenden' }).click();
    await expect(page.getByText('Stoppuhr beendet')).toBeVisible();
    await datei(page, 'Als Excel-Datei speichern', /^Bahntraining.*\.xlsx$/, 'PK');
    await page.getByRole('link', { name: 'Zur Übersicht' }).click();
    await expect(page.getByText('Beendet · ohne Wertung')).toBeVisible();
    await expect(page.getByText(/Siegerehrung|Urkunde/)).toHaveCount(0);
    await reiter(page, 'Einstellungen');
    await datei(page, /^Übersicht exportieren/, /^Bahntraining.*\.xlsx$/, 'PK');
    await sicherungErgibtDasselbe(page, /^anyrace-sicherung-bahntraining-/, async () => {
      await reiter(page, 'Übersicht');
      await expect(uebersicht).toBeVisible();
      return glatt(await uebersicht.innerText());
    });

    expect(fehler).toEqual([]);
    await context.setOffline(false);
  });

  test('Stoppuhr „Einzeln“ ohne Netz, mit Start-Countdown: jede Person startet und stoppt für sich – mit Antippen, Nummer und Kamera, neu laden, Zeit korrigieren, Excel, Sicherung', async ({ page, context }) => {
    test.setTimeout(120_000);
    const fehler = await beginneOhneNetz(page, context);
    const schmal = (page.viewportSize()?.width ?? 1000) <= 640;
    await bisRennenBereit(page, 'Sprinttraining', {
      format: 'Stoppuhr', teilnehmer: ['Mia', 'Noah', 'Lina'], aus: [],
      strecke: async () => {
        await page.getByRole('button', { name: 'Länge einer Runde (freiwillig) erhöhen' }).click();
        await page.getByRole('radiogroup', { name: 'Wie wird gestartet?' }).getByRole('radio', { name: 'Einzeln' }).click();
      }
    });
    await halteUhrAn(page);
    const unterwegs = (n: number) => page.getByRole('status', { name: `${n} von 3 unterwegs` });
    /** Der Countdown läuft Sekunde für Sekunde ab: 3, 2, 1, Startsignal. */
    const countdownAb = async () => { for (let i = 0; i < 3; i++) await page.clock.fastForward(1_000); };
    const starte = async (name: string) => {
      if (schmal) await kachel(page, name).click(); else await page.getByRole('button', { name: `${name} starten`, exact: true }).click();
      await expect(kachel(page, name)).toContainText('startet in 3');
      await countdownAb();
      await expect(page.getByText(`${name} gestartet`, { exact: true }).last()).toBeVisible();
    };
    await page.getByRole('button', { name: /Stoppuhr\s*Öffnen/ }).click();
    await expect(unterwegs(0)).toBeVisible();

    // Antippen: Start mit Countdown, der nächste Tipp hält die Zeit fest (ab dem Startsignal, auf die Zehntelsekunde)
    await starte('Mia');
    await expect(unterwegs(1)).toBeVisible();
    await page.clock.fastForward(12_300);
    await kachel(page, 'Mia').click();
    await expect(kachel(page, 'Mia')).toContainText('0:12,3');
    await expect(unterwegs(0)).toBeVisible();

    // Nummer: wartend = Start, unterwegs = Stopp
    await page.getByRole('button', { name: /Startnummer/ }).click();
    const fenster = page.getByRole('dialog', { name: 'Zieleingabe' }).or(page.getByRole('region', { name: 'Zieleingabe' })).first();
    await fenster.getByRole('button', { name: 'Ziffer 2' }).click();
    await fenster.getByRole('button', { name: '▸ Noah starten' }).click();
    await countdownAb();
    await expect(unterwegs(1)).toBeVisible();
    await page.clock.fastForward(14_000);
    await fenster.getByRole('button', { name: 'Ziffer 2' }).click();
    await fenster.getByRole('button', { name: '✓ Zeit für Noah' }).click();
    await expect(fenster.getByText('✓ Noah · 0:14,0 erfasst')).toBeVisible();

    // Kamera: Der erste Scan startet Lina, der zweite hält ihre Zeit fest
    const zeige = async (code: string | null) => { await zeigeCode(page, code); for (let i = 0; i < 5; i++) { await page.clock.runFor(200); await page.waitForTimeout(80); } };
    await fenster.getByRole('tab', { name: 'Kamera' }).click();
    await zeige('AR003');
    await expect(fenster.getByRole('status')).toContainText('▸ 03 · Lina');
    await zeige(null);
    await countdownAb();
    await expect(unterwegs(1)).toBeVisible();
    await page.clock.fastForward(10_000);
    await zeige('AR003');
    await expect(fenster.getByRole('status')).toContainText('✓ 03 · Lina');
    await zeige(null);
    await fenster.getByRole('button', { name: 'Schließen' }).click();
    await expect(kachel(page, 'Lina')).toContainText(/0:1\d,\d/);

    // Neuladen, während Mia unterwegs ist – ohne Netz: Ihre Uhr läuft seit ihrem Start weiter
    await page.clock.fastForward(5_000);
    await starte('Mia');
    await page.clock.fastForward(5_000);
    await neuLaden(page);
    await page.clock.runFor(400);
    await expect(unterwegs(1)).toBeVisible();
    await page.clock.fastForward(6_000);
    await kachel(page, 'Mia').click();
    await expect(kachel(page, 'Mia')).toContainText(/2 Runden · (zuletzt )?0:11,\d/);

    // korrigieren: Noahs Zeit im Korrekturmodus
    await aktion(page, 'Korrekturmodus');
    await korrektur.waehle(page, 'Noah');
    await korrektur.karte(page).getByRole('textbox', { name: 'Zeit dieser Runde' }).fill('0:13,5');
    await korrektur.karte(page).getByRole('button', { name: 'Zeit speichern' }).click();
    await expect(korrektur.erfassungen(page).first()).toContainText('0:13,5');
    await korrektur.beenden(page);

    // beenden, Übersicht, Excel, Sicherung
    await aktion(page, 'Beenden');
    await page.getByRole('alertdialog', { name: 'Stoppuhr beenden?' }).getByRole('button', { name: 'Beenden' }).click();
    await expect(page.getByText('Stoppuhr beendet')).toBeVisible();
    await datei(page, 'Als Excel-Datei speichern', /^Sprinttraining.*\.xlsx$/, 'PK');
    await page.getByRole('link', { name: 'Zur Übersicht' }).click();
    const uebersicht = page.getByRole('region', { name: 'Übersicht' });
    await expect(uebersicht.locator('button.lb-zeile')).toHaveText([/^01Mia20:11,\d/, /^02Noah10:13,5/, /^03Lina10:1\d,\d/]);
    await reiter(page, 'Einstellungen');
    await sicherungErgibtDasselbe(page, /^anyrace-sicherung-sprinttraining-/, async () => {
      await reiter(page, 'Übersicht');
      await expect(uebersicht).toBeVisible();
      return glatt(await uebersicht.innerText());
    });

    expect(fehler).toEqual([]);
    await context.setOffline(false);
  });
});

const FORMATE = [['pace-up', 'Pace Up'], ['classic-race', 'Classic Race'], ['pace-race', 'Pace Race'], ['last-one-standing', 'Last One Standing'], ['schaetzlauf', 'Schätzlauf'], ['spendenlauf', 'Spendenlauf'], ['stoppuhr', 'Stoppuhr']] as const;
const probeLeiste = (page: Page) => page.getByRole('region', { name: 'Proberennen' });

test.describe('Proberennen ohne Netz', () => {
  test('alle sieben Formate: der Direktlink „?probe=…“ und „Proberennen starten“ in den App-Einstellungen öffnen das Proberennen vom Gerät, startbereit mit sechs Beispiel-Läufern', async ({ page, context }) => {
    test.setTimeout(90_000);
    const fehler: string[] = [];
    page.on('pageerror', e => fehler.push(e.message));
    await start(page);
    await ohneNetz(page, context);
    const startbereit = async (name: string) => {
      await expect(probeLeiste(page)).toContainText(`Proberennen · ${name}`);
      for (const laeufer of ['Mia', 'Noah', 'Lina', 'Paul', 'Ella', 'Finn']) await expect(page.getByRole('main').getByText(laeufer, { exact: true }).first()).toBeVisible();
      await expect(page.getByRole('button', { name: /Starten|Öffnen/ }).first()).toBeVisible();
    };
    // der Link von der Webseite
    for (const [wert, name] of FORMATE) {
      await page.goto(`/?probe=${wert}`);
      await startbereit(name);
      expect(await page.evaluate(() => location.search)).toBe('');
    }
    // die Auswahl in der App
    for (const [, name] of FORMATE) {
      await page.goto('/#/einstellungen');
      await page.getByRole('button', { name: 'Proberennen starten' }).click();
      await page.getByRole('alertdialog', { name: 'Proberennen' }).getByRole('button', { name: new RegExp(name) }).click();
      await startbereit(name);
    }
    // das letzte (Stoppuhr) läuft auch: starten, eine Zeit festhalten, neu laden
    await starten(page);
    await expect(kachel(page, 'Mia')).toBeVisible({ timeout: 10_000 });
    await kachel(page, 'Mia').click();
    await expect(kachel(page, 'Mia')).toContainText('1 Runde');
    await neuLaden(page);
    await expect(kachel(page, 'Mia')).toContainText('1 Runde');
    expect(fehler).toEqual([]);
    await context.setOffline(false);
  });
});

/** Öffnet das Proberennen eines Formats über den Direktlink; ein schon begonnenes wird ersetzt. */
async function proberennen(page: Page, wert: typeof FORMATE[number][0]) {
  await page.goto(`/?probe=${wert}`);
  const frage = page.getByRole('alertdialog', { name: 'Proberennen neu starten?' });
  await expect(frage.or(page.getByText('Startbereit', { exact: true }).first()).first()).toBeVisible();
  if (await frage.isVisible()) await frage.getByRole('button', { name: 'Neu starten' }).click();
  await expect(probeLeiste(page)).toContainText(`Proberennen · ${FORMATE.find(f => f[0] === wert)![1]}`);
  await expect(page.getByText('Startbereit', { exact: true }).first()).toBeVisible();
}
/** Startet das Proberennen (Countdown 3, 2, 1) und wartet auf die Kacheln. */
async function startenMitCountdown(page: Page) {
  await starten(page);
  await page.clock.fastForward(6_000);
  await expect(kachel(page, 'Mia')).toBeVisible({ timeout: 10_000 });
}
async function sonnenmodusAn(page: Page) {
  await page.clock.install();
  await start(page);
  await page.goto('/#/einstellungen');
  await page.getByRole('switch', { name: 'Sonnenmodus' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-thema', 'sonne');
  await page.goto('/#/');
}
const LAEUFER = ['Mia', 'Noah', 'Lina', 'Paul', 'Ella', 'Finn'];

test.describe('Sonnenmodus in den Ansichten aus Paket 3', () => {
  test('Last One Standing und Schätzlauf: vom Anlegen über Runde, Wartezeit, verdeckte Uhr und Auflösung bis zur Urkunde ist alles hell, ohne seitliches Scrollen und mit großen Tippflächen', async ({ page }) => {
    test.setTimeout(120_000);
    await sonnenmodusAn(page);
    const hell = (wo: string) => hellImSonnenmodus(page, wo);

    // Last One Standing anlegen
    await legeEventAn(page, 'Hofrunde', { format: 'Last One Standing', bis: 2 });
    await hell('Last One Standing · Strecke & Regeln');
    await page.getByRole('button', { name: /^Optionen/ }).click();
    await hell('Last One Standing · Optionen');
    await page.keyboard.press('Escape');
    // Proberennen (400 m alle 3 Minuten): Runde, automatischer Start, Wartezeit, Ende
    await proberennen(page, 'last-one-standing');
    await hell('Last One Standing · Rennen bereit');
    await startenMitCountdown(page);
    await page.clock.fastForward(60_000);
    for (const name of LAEUFER.slice(0, 5)) await kachel(page, name).click();
    await hell('Last One Standing · Runde 1');
    await page.clock.fastForward(125_000);
    await expect(page.locator('.pr-uhr')).toContainText('Runde 2');
    await expect(page.getByRole('button', { name: 'Ausgeschieden 1' })).toBeVisible();
    await hell('Last One Standing · Runde 2 mit „Ausgeschieden“');
    await page.clock.fastForward(60_000);
    for (const name of LAEUFER.slice(0, 5)) await kachel(page, name).click();
    await expect(page.locator('.pr-ruht')).toContainText('Runde 3 startet in');
    await hell('Last One Standing · Wartezeit');
    await reiter(page, 'Leaderboard');
    await expect(page.locator('.lb-pr-takt')).toContainText('Runde 3 startet in');
    await hell('Last One Standing · Leaderboard in der Wartezeit');
    await reiter(page, 'Race Control');
    await page.getByRole('button', { name: 'Start anhalten' }).click();
    await hell('Last One Standing · Start angehalten');
    await aktion(page, 'Rennen beenden');
    await hell('Last One Standing · Rückfrage „Rennen beenden“');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Rennen beenden' }).click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    await hell('Last One Standing · Rennen beendet');
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await hell('Last One Standing · Siegerehrung');
    await page.getByRole('button', { name: /Ganzen Endstand ansehen/ }).click();
    await hell('Last One Standing · Endstand');
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    await hell('Last One Standing · Urkunden');

    // Schätzlauf anlegen: „Was wird geschätzt?“, Prognosen je Person
    await page.goto('/#/');
    await legeEventAn(page, 'Schätzabend', { format: 'Schätzlauf', bis: 2 });
    await hell('Schätzlauf · Strecke & Regeln');
    await page.getByRole('button', { name: 'Weiter: Teilnehmer' }).click();
    for (const name of ['Anna', 'Ben']) await trageEin(page, name);
    await page.getByRole('textbox', { name: 'Prognose von Anna', exact: true }).fill('27:30');
    await page.getByRole('textbox', { name: 'Prognose von Anna', exact: true }).press('Enter');
    await hell('Schätzlauf · Teilnehmer mit Prognosen');
    // Proberennen: Rennen bereit, Fenster „Prognosen“, verdeckte Uhr, „Alle im Ziel“, Auflösung
    await proberennen(page, 'schaetzlauf');
    await hell('Schätzlauf · Rennen bereit');
    await page.getByRole('button', { name: /^Prognosen · / }).click();
    await hell('Schätzlauf · Fenster „Prognosen“');
    await page.getByRole('dialog', { name: 'Prognosen' }).getByRole('button', { name: 'Fertig' }).click();
    await starten(page);
    await hell('Schätzlauf · Rückfrage „Eine Prognose fehlt“');
    await page.getByRole('dialog', { name: 'Eine Prognose fehlt' }).getByRole('button', { name: 'Ohne Prognose starten' }).click();
    await page.clock.fastForward(6_000);
    await expect(page.getByRole('img', { name: 'Rennzeit verdeckt' })).toBeVisible();
    for (const name of LAEUFER.slice(0, 3)) { await page.clock.fastForward(20_000); await kachel(page, name).click(); }
    await hell('Schätzlauf · Race Control mit verdeckter Uhr');
    await page.getByRole('button', { name: 'Zeiten zeigen' }).click();
    await hell('Schätzlauf · Zeiten gezeigt');
    await reiter(page, 'Leaderboard');
    await hell('Schätzlauf · Leaderboard verdeckt');
    await reiter(page, 'Race Control');
    for (const name of LAEUFER.slice(3)) { await page.clock.fastForward(20_000); await kachel(page, name).click(); }
    await expect(page.getByText('Alle im Ziel').first()).toBeVisible();
    await hell('Schätzlauf · Alle im Ziel');
    await reiter(page, 'Leaderboard');
    await page.getByRole('button', { name: 'Auflösung starten' }).click();
    await expect(page.getByRole('heading', { name: 'Wer hat am besten geschätzt?' })).toBeVisible();
    await hell('Schätzlauf · Auflösung, alles verdeckt');
    await page.getByRole('button', { name: /^Platz \d aufdecken$/ }).click();
    await hell('Schätzlauf · Auflösung, ein Platz aufgedeckt');
    await page.getByRole('button', { name: 'Alle zeigen' }).click();
    await expect(page.getByRole('heading', { name: /gewinnt!|gewinnen!/ })).toBeVisible();
    await hell('Schätzlauf · Siegerehrung');
    await page.getByRole('button', { name: /Ganzen Endstand ansehen/ }).click();
    await hell('Schätzlauf · Endstand');
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    await hell('Schätzlauf · Urkunden');
  });

  test('Spendenlauf, Stoppuhr und Startarten: Sponsoren-Fenster, Abschluss, Abrechnung, Aushang, Dankes-Urkunden, Übersicht, Karte der Person, Wellen und Einzelstart sind hell', async ({ page }) => {
    test.setTimeout(120_000);
    await sonnenmodusAn(page);
    const hell = (wo: string) => hellImSonnenmodus(page, wo);

    // Spendenlauf anlegen: Laufzeit, Spendenziel, Gruppen und Sponsoren
    await legeEventAn(page, 'Sponsorenlauf', { format: 'Spendenlauf', bis: 2 });
    await hell('Spendenlauf · Strecke & Regeln');
    await page.getByRole('button', { name: 'Weiter: Teilnehmer' }).click();
    await trageEin(page, 'Anna');
    await page.getByRole('switch', { name: 'Wertungsgruppen' }).click();
    await page.getByRole('button', { name: 'Sponsor für Anna eintragen' }).click();
    await page.getByRole('dialog', { name: 'Anna' }).getByLabel('Name von Sponsor 1').fill('Eltern');
    await page.getByRole('dialog', { name: 'Anna' }).getByLabel('Betrag von Sponsor 1 in Euro', { exact: true }).fill('1');
    await page.getByRole('dialog', { name: 'Anna' }).getByLabel('Betrag von Sponsor 1 in Euro', { exact: true }).blur();
    await hell('Spendenlauf · Sponsoren-Fenster');
    await page.getByRole('dialog', { name: 'Anna' }).getByRole('button', { name: 'Fertig' }).click();
    await hell('Spendenlauf · Teilnehmer mit Gruppen und Sponsoren');
    // Proberennen (3 Minuten): Race Control, Stand, Abschluss, Abrechnung, Aushang, Dankes-Urkunden
    await proberennen(page, 'spendenlauf');
    await hell('Spendenlauf · Rennen bereit');
    const id = await eventId(page);
    await startenMitCountdown(page);
    for (let runde = 0; runde < 2; runde++) { await page.clock.fastForward(20_000); for (const name of LAEUFER) await kachel(page, name).click(); }
    await hell('Spendenlauf · Race Control');
    await page.goto(`/#/event/${id}/stand`);
    await expect(page.locator('.lb-tafel')).toBeVisible();
    await hell('Spendenlauf · Stand im Lauf');
    await page.goto(`/#/event/${id}/einstellungen`);
    await page.getByLabel('Spendenlink (freiwillig)').fill('https://spenden.example/sponsorenlauf');
    await page.getByLabel('Spendenlink (freiwillig)').blur();
    await expect(page.getByRole('link', { name: 'Link testen' })).toBeVisible();
    await hell('Spendenlauf · Event-Einstellungen');
    await page.clock.fastForward(180_000); // Schlusssignal
    await page.goto(`/#/event/${id}/stand`);
    await expect(page.getByRole('heading', { name: 'Gemeinsam erlaufen' })).toBeVisible();
    await hell('Spendenlauf · Abschluss „Gemeinsam erlaufen“');
    await page.getByRole('link', { name: 'Abrechnung drucken' }).click();
    await expect(page.getByRole('img', { name: 'Abrechnung' })).toBeVisible();
    await hell('Spendenlauf · Abrechnung');
    await page.goto(`/#/event/${id}/aushang`);
    await expect(page.getByRole('img', { name: 'Aushang mit QR-Code' })).toBeVisible();
    await hell('Spendenlauf · Aushang');
    await page.goto(`/#/event/${id}/urkunden`);
    await expect(page.locator('.dr-vorschau').first()).toContainText('Danke!');
    await hell('Spendenlauf · Dankes-Urkunden');

    // Stoppuhr, gemeinsam gestartet: Race Control, neuer Durchgang, Übersicht, Karte der Person, beendet
    await proberennen(page, 'stoppuhr');
    await hell('Stoppuhr · Startbereit');
    await starten(page);
    await page.clock.fastForward(6_000);
    await expect(kachel(page, 'Mia')).toBeVisible({ timeout: 10_000 });
    await page.clock.fastForward(30_000);
    await kachel(page, 'Mia').click();
    await hell('Stoppuhr · Race Control');
    await page.getByRole('button', { name: 'Neuer Durchgang' }).click();
    await hell('Stoppuhr · Rückfrage „Neuer Durchgang“');
    await page.getByRole('button', { name: 'Durchgang 2 starten' }).click();
    await page.clock.fastForward(6_000);
    await reiter(page, 'Übersicht');
    await expect(page.getByRole('region', { name: 'Übersicht' })).toBeVisible();
    await hell('Stoppuhr · Übersicht');
    await page.getByRole('region', { name: 'Übersicht' }).locator('button.lb-zeile').first().click();
    await hell('Stoppuhr · Karte der Person');
    await page.keyboard.press('Escape');
    await reiter(page, 'Race Control');
    await aktion(page, 'Beenden');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Beenden' }).click();
    await expect(page.getByText('Stoppuhr beendet')).toBeVisible();
    await hell('Stoppuhr · beendet');

    // Stoppuhr „Einzeln“ mit Countdown
    await bisRennenBereit(page, 'Sprinttraining', {
      format: 'Stoppuhr', teilnehmer: ['Anna', 'Ben', 'Cleo'], aus: [],
      strecke: async () => { await page.getByRole('radiogroup', { name: 'Wie wird gestartet?' }).getByRole('radio', { name: 'Einzeln' }).click(); await hell('Stoppuhr · Strecke & Regeln mit „Einzeln“'); }
    });
    await hell('Stoppuhr „Einzeln“ · Startbereit');
    await page.getByRole('button', { name: /Stoppuhr\s*Öffnen/ }).click();
    await kachel(page, 'Anna').or(page.getByRole('button', { name: 'Anna starten', exact: true })).first().click();
    await expect(kachel(page, 'Anna')).toContainText('startet in');
    await hell('Stoppuhr „Einzeln“ · Countdown');
    for (let i = 0; i < 3; i++) await page.clock.fastForward(1_000);
    await expect(page.getByRole('status', { name: '1 von 3 unterwegs' })).toBeVisible();
    await hell('Stoppuhr „Einzeln“ · unterwegs');
    await reiter(page, 'Übersicht');
    await hell('Stoppuhr „Einzeln“ · Übersicht mit „Zeit nehmen“');
    await reiter(page, 'Race Control');
    await aktion(page, 'Beenden'); // (eine laufende Messung öffnet die App beim nächsten Start von selbst wieder)
    await page.getByRole('alertdialog').getByRole('button', { name: 'Beenden' }).click();
    await expect(page.getByText('Stoppuhr beendet')).toBeVisible();

    // Classic Race mit Wellenstart: Wellen im Schritt „Teilnehmer“, Race Control mit wartender Welle, Wertung je Welle
    await bisRennenBereit(page, 'Wellenlauf', {
      teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana'],
      strecke: async () => { await page.getByRole('radio', { name: 'In Wellen' }).click(); await hell('Startart „In Wellen“ · Strecke & Regeln'); },
      nachTeilnehmer: async () => { for (const wer of ['Cleo', 'Dana']) await page.getByLabel(`Welle von ${wer}`).selectOption('2'); await hell('Wellen · Teilnehmer'); }
    });
    await hell('Wellen · Rennen bereit');
    await starten(page);
    await expect(kachel(page, 'Cleo')).toContainText('Welle 2 · wartet');
    await hell('Wellen · Race Control, Welle 2 wartet');
    await page.clock.fastForward(120_000);
    await page.getByRole('button', { name: 'Welle 2 starten' }).click();
    await page.clock.fastForward(600_000);
    await kachel(page, 'Anna').click();
    await reiter(page, 'Leaderboard');
    await hell('Wellen · Leaderboard mit Wertung je Welle');
    await reiter(page, 'Race Control');
    await aktion(page, 'Rennen beenden');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Rennen beenden' }).click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();

    // Classic Race mit Einzelstart
    await bisRennenBereit(page, 'Einzellauf', {
      teilnehmer: ['Anna', 'Ben', 'Cleo'],
      strecke: async () => { await page.getByRole('radio', { name: 'Einzeln' }).click(); await hell('Startart „Einzeln“ · Strecke & Regeln'); }
    });
    await hell('Einzelstart · Rennen bereit');
    await page.getByRole('button', { name: /Einzelstart\s*Öffnen/ }).click();
    await hell('Einzelstart · offen, niemand gestartet');
    await kachel(page, 'Anna').or(page.getByRole('button', { name: 'Anna starten', exact: true })).first().click();
    await expect(page.getByRole('status', { name: '1 von 3 gestartet' })).toBeVisible();
    await hell('Einzelstart · eine Person unterwegs');
  });
});

/*
  Aus dem Abgleich mit design/AENDERUNGEN.md (3.6, Teil 2): was gebaut, aber im Browser noch nicht geprüft war –
  und die kleinen Lücken, die der Abgleich gefunden hat (docs/abschluss-paket-3.md, „Im Abgleich gefunden und behoben“).
*/
test.describe('Aus dem Abgleich · Paket 3', () => {
  test('Nachmelden im Spendenlauf: mit Wertungsgruppen nur die Gruppe, kein Geschlecht und keine Kids-Wertung – wie in der Teilnehmerliste', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sponsorenlauf', { format: 'Spendenlauf', teilnehmer: [{ name: 'Mia', gruppe: '3a' }, 'Noah'] });
    await starten(page);
    await aktion(page, 'Teilnehmer nachmelden');
    const nm = page.getByRole('dialog');
    await nm.getByLabel('Name', { exact: true }).fill('Lina');
    await expect(nm.getByLabel('Wertungsgruppe', { exact: true }).locator('option')).toHaveText(['keine', '3a']);
    await expect(nm.getByLabel('Geschlecht', { exact: true })).toHaveCount(0);
    await expect(nm.getByRole('group', { name: 'Kids-Wertung' })).toHaveCount(0);
    await nm.getByLabel('Wertungsgruppe', { exact: true }).selectOption({ label: '3a' });
    await pruefeAnsicht(page);
    await nm.getByRole('button', { name: 'Lina hinzufügen' }).click();
    await expect(kachel(page, 'Lina')).toBeVisible();
    // die Gruppe zählt sofort mit: „3a“ hat jetzt zwei Personen
    await kachel(page, 'Lina').click();
    await reiter(page, 'Leaderboard');
    await expect(page.getByRole('main')).toContainText('3a');
  });

  test('Nachmelden im Classic Race: Geschlecht, Wertungsgruppe und „Kind“ – die Kids-Wertung steht danach in der Auswahl', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Lauftreff-Abend', { teilnehmer: [{ name: 'Anna', geschlecht: 'weiblich', gruppe: 'Jugend' }, 'Ben'] });
    await starten(page);
    await aktion(page, 'Teilnehmer nachmelden');
    const nm = page.getByRole('dialog');
    await nm.getByLabel('Name', { exact: true }).fill('Kim');
    await expect(nm.getByLabel('Geschlecht', { exact: true })).toBeVisible();
    await expect(nm.getByLabel('Wertungsgruppe', { exact: true })).toBeVisible();
    const kids = nm.getByRole('group', { name: 'Kids-Wertung' });
    await expect(kids.getByRole('button', { name: 'Kein Kind' })).toHaveAttribute('aria-pressed', 'true');
    await kids.getByRole('button', { name: 'Kind', exact: true }).click();
    await expect(kids.getByRole('button', { name: 'Kind', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await pruefeAnsicht(page);
    await nm.getByRole('button', { name: 'Kim hinzufügen' }).click();
    await expect(kachel(page, 'Kim')).toBeVisible();
    await reiter(page, 'Leaderboard');
    await expect(page.locator('.lb-wertung-liste select option')).toHaveText(['Gesamt', 'Kids', 'Damen', 'Jugend']); // ab vier Wertungen eine Liste
  });

  test('Last One Standing: Nachmelden ist nach dem ersten Start gesperrt, mit Hinweis', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Hofrunde', { format: 'Last One Standing', teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await starten(page);
    await aktion(page, 'Teilnehmer nachmelden');
    await expect(page.getByText('Bei Last One Standing ist Nachmelden nur bis zum Start der ersten Runde möglich.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hinzufügen', exact: true })).toBeDisabled();
    await pruefeAnsicht(page);
  });

  test('Stoppuhr: keine Urkunden, auch nicht über die Adresse der Urkunden-Seite', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Bahntraining', { format: 'Stoppuhr', teilnehmer: ['Mia', 'Noah'], aus: ['Start-Countdown'] });
    const id = await eventId(page);
    await starten(page);
    await page.clock.fastForward(95_000);
    await kachel(page, 'Mia').click();
    await expect(kachel(page, 'Mia')).toContainText('1 Runde');
    await aktion(page, 'Beenden');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Beenden' }).click();
    await expect(page.getByText('Stoppuhr beendet')).toBeVisible();
    await page.goto(`/#/event/${id}/urkunden`);
    await expect(page.getByText('Es gibt noch keine Zeiten für eine Urkunde.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Alle 0 Urkunden · eine PDF' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Urkunde teilen' })).toBeDisabled();
    await expect(page.locator('.dr-bogen, .ur-blatt')).toHaveCount(0);
  });

  test('„Wie wird gestartet?“ nur bei Classic Race, Schätzlauf und Spendenlauf; bei fester Zeit ohne „Einzeln“', async ({ page }) => {
    for (const format of ['Pace Up', 'Pace Race', 'Last One Standing'] as const) {
      await start(page);
      await legeEventAn(page, `Ohne Frage ${format}`, { format, bis: 2 });
      await expect(page.getByText('Wie wird gestartet?'), format).toHaveCount(0);
      await expect(page.getByRole('radio', { name: 'In Wellen' }), format).toHaveCount(0);
    }
    for (const format of ['Schätzlauf', 'Spendenlauf', 'Classic Race'] as const) {
      await start(page);
      await legeEventAn(page, `Mit Frage ${format}`, { format, bis: 2 });
      await expect(page.getByText('Wie wird gestartet?'), format).toBeVisible();
      await expect(page.getByRole('radio', { name: 'Alle gemeinsam' }), format).toBeChecked();
      await expect(page.getByRole('radio', { name: 'In Wellen' }), format).toBeVisible();
    }
    // Classic Race über eine Strecke: alle drei Arten; bei „Feste Zeit“ fällt „Einzeln“ weg
    await expect(page.getByRole('radio', { name: 'Einzeln' })).toBeVisible();
    await page.getByRole('radio', { name: 'Feste Zeit' }).click();
    await expect(page.getByRole('radio', { name: 'In Wellen' })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Einzeln' })).toHaveCount(0);
  });

  test('Spendenziel erreicht: „✓ Ziel 5 € erreicht“ im Rennen und „✓ Ziel erreicht“ im Abschluss', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sponsorenlauf', {
      format: 'Spendenlauf', teilnehmer: ['Mia', 'Noah'],
      strecke: async () => {
        const ziel = page.getByRole('textbox', { name: 'Spendenziel (freiwillig)' });
        await ziel.fill('5');
        await ziel.press('Enter');
      },
      nachTeilnehmer: async () => { await trageSponsorenEin(page, 'Mia', [{ name: 'Oma', art: 'pro Runde', betrag: '3' }]); }
    });
    await starten(page);
    await page.clock.fastForward(60_000);
    await kachel(page, 'Mia').click();
    await expect(page.getByRole('main')).not.toContainText('Ziel 5 € erreicht');
    await page.clock.fastForward(60_000);
    await kachel(page, 'Mia').click();
    await expect(page.getByRole('main')).toContainText('✓ Ziel 5 € erreicht');
    await pruefeAnsicht(page);
    await aktion(page, 'Rennen beenden');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Rennen beenden' }).click();
    await page.getByRole('link', { name: 'Zum Abschluss' }).click();
    await expect(page.getByRole('heading', { name: 'Gemeinsam erlaufen' })).toBeVisible();
    await expect(page.getByRole('main').locator('.spl-karte')).toContainText('✓ Ziel erreicht');
    await pruefeAnsicht(page);
  });

  test('Wellenstart von Hand mit Start-Countdown: „Welle 2 starten“ zählt im Zeit-Kasten von 3 herunter und lässt sich abbrechen', async ({ page }) => {
    await page.clock.install();
    await merkeToene(page);
    await bisRennenBereit(page, 'Wellenlauf', {
      teilnehmer: ['Mia', 'Noah', 'Lina', 'Paul'], aus: ['Hinweis bei zu schnellen Zeiten'],
      strecke: async () => { await page.getByRole('radio', { name: 'In Wellen' }).click(); },
      nachTeilnehmer: async () => { for (const wer of ['Lina', 'Paul']) await page.getByLabel(`Welle von ${wer}`).selectOption('2'); }
    });
    await halteUhrAn(page);
    await starten(page);
    await page.clock.runFor(3_500); // der Start der ersten Welle zählt wie jeder Rennstart von 3 herunter
    await expect(kachel(page, 'Mia')).toContainText('unterwegs');
    await expect(kachel(page, 'Lina')).toContainText('Welle 2 · wartet');

    // abbrechen: Welle 2 wartet weiter
    await page.clock.fastForward(60_000);
    await page.getByRole('button', { name: 'Welle 2 starten' }).click();
    const kasten = page.locator('.rc-ws.laeuft');
    await expect(kasten).toContainText('Welle 2 startet in');
    await expect(kasten.getByRole('timer')).toHaveText('3');
    await pruefeAnsicht(page);
    await page.clock.runFor(1_000);
    await expect(kasten.getByRole('timer')).toHaveText('2');
    await kasten.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(kasten).toHaveCount(0);
    await page.clock.runFor(3_000);
    await expect(kachel(page, 'Lina')).toContainText('Welle 2 · wartet');

    // durchzählen: Welle 2 startet mit dem Startsignal
    await page.getByRole('button', { name: 'Welle 2 starten' }).click();
    await page.clock.runFor(3_200);
    await expect(page.getByText('Welle 2 gestartet · 2 Personen')).toBeVisible();
    await expect(kachel(page, 'Lina')).toContainText('unterwegs · W2');
    expect((await toene(page)).filter(ton => ton === 'start')).toHaveLength(2); // je ein Startsignal für Welle 1 und Welle 2
  });
});
