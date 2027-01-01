/*
  Browser-Tests der Ergebnisse (Paket 2.4): Leaderboard während des Rennens (Classic Race mit Ziel-Leiste,
  Pace Up mit vorläufigen Plätzen), Läufer-Details, Siegerehrung, Endstand, Kids-Wertung, „Ergebnis teilen“.
  Nur erfundene Namen. Wo Zeit vergehen muss, stellt der Test die Uhr des Browsers vor.
*/
import { test, expect } from './hilfen';
import type { Page } from '@playwright/test';
import { bisRennenBereit, gleichstandUeberspringen, kachel, karte, neuLaden, pruefeAnsicht, rundenSetzen, starten, zuMeineEvents } from './hilfen';

const reiter = (page: Page, name: 'Leaderboard' | 'Race Control') => page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name }).click();
const tafel = (page: Page) => page.getByRole('region', { name: 'Leaderboard' });
const zeile = (page: Page, name: string) => tafel(page).getByRole('button', { name: new RegExp(name) });
const zeilen = (page: Page) => tafel(page).getByRole('button').allInnerTexts().then(l => l.map(x => x.replace(/\s+/g, ' ').trim()));

test.describe('Leaderboard · Classic Race', () => {
  test('vor dem Start steht dort die Liste ohne Zeiten; im Rennen erfasst die Ziel-Leiste direkt im Leaderboard', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    await reiter(page, 'Leaderboard');
    await expect(page.getByText('Noch nicht gestartet')).toBeVisible();
    await expect(zeile(page, 'Anna')).toContainText('–');
    await expect(page.getByText('Ziel-Leiste')).toHaveCount(0);
    await pruefeAnsicht(page);

    await reiter(page, 'Race Control');
    await starten(page);
    await page.clock.fastForward(600_000);
    await kachel(page, 'Ben').click();
    await reiter(page, 'Leaderboard');
    // die Rennzeit steht groß über der Tabelle, daneben Format, Strecke und wie viele im Ziel sind (Teilpaket 2.17 Nr. 8)
    const kopf = page.locator('.lb-uhr');
    await expect(kopf.getByRole('timer', { name: 'Rennzeit' })).toContainText('10:0');
    await expect(page.getByRole('timer')).toHaveCount(1); // nicht noch einmal in der oberen Leiste
    await expect(kopf).toContainText('Classic Race');
    await expect(kopf.getByText('1 von 4 im Ziel')).toBeVisible();
    expect(await zeilen(page)).toEqual(['1 Ben 02 10:00', '– Anna 01 unterwegs', '– Cleo 03 unterwegs', '– Dana 04 unterwegs']);
    await pruefeAnsicht(page);

    // Ziel-Leiste: nur wer noch unterwegs ist – wer im Ziel ist, kann nicht noch einmal erfasst werden
    const leiste = page.getByRole('button', { name: /im Ziel erfassen/ });
    await expect(leiste).toHaveCount(3);
    await expect(page.getByRole('button', { name: '02 Ben im Ziel erfassen' })).toHaveCount(0);
    await page.clock.fastForward(30_000);
    await page.getByRole('button', { name: '04 Dana im Ziel erfassen' }).click();
    await expect(zeile(page, 'Dana')).toContainText('10:30');
    await expect(leiste).toHaveCount(2);
    expect((await zeilen(page))[1]).toBe('2 Dana 04 10:30');

    // „123“ öffnet die Nummerneingabe auch hier
    await page.getByRole('button', { name: 'Startnummer eingeben' }).click();
    const fenster = page.getByRole('dialog', { name: 'Zieleingabe' });
    await page.clock.fastForward(15_000);
    await fenster.getByRole('button', { name: 'Ziffer 1' }).click();
    await fenster.getByRole('button', { name: '✓ Anna im Ziel' }).click();
    await fenster.getByRole('button', { name: 'Schließen' }).click();
    await expect(zeile(page, 'Anna')).toContainText('10:45');
  });

  test('feste Rundenzahl: Rundenzeiten, vorläufige Plätze mit ~ und die Läufer-Details', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-04T17:00:00') });
    // 2 Runden à 400 m: bis 1 km Gesamtstrecke zeigt ein neues Event die Zeiten in Zehnteln (Teilpaket 3.5c)
    await bisRennenBereit(page, 'Bahnlauf', {
      teilnehmer: ['Anna', 'Ben'],
      strecke: async p => { await p.getByRole('radio', { name: 'Feste Rundenzahl' }).click(); await rundenSetzen(p, 2); }
    });
    // die Uhr steht zwischen den Schritten still: Mit Zehnteln zählte sonst jede echte Zehntelsekunde mit
    await page.clock.pauseAt(new Date('2026-12-04T18:00:00'));
    await starten(page);
    await page.clock.fastForward(120_000);
    await kachel(page, 'Anna').click();
    await page.clock.fastForward(10_000);
    await kachel(page, 'Ben').click();
    await page.clock.fastForward(115_000);
    await kachel(page, 'Anna').click();
    await reiter(page, 'Leaderboard');
    await expect(page.getByText('Plätze mit ~ sind vorläufig')).toBeVisible();
    expect(await zeilen(page)).toEqual(['1 Anna 01 2:00,0 2:05,0 ✓ Ziel 4:05,0', '~2 Ben 02 2:10,0 unterwegs 1/2 2:10,0']);
    await pruefeAnsicht(page);

    await zeile(page, 'Anna').click();
    const details = page.getByRole('dialog', { name: 'Anna' });
    await expect(details).toContainText('Platz 1 · im Ziel');
    await expect(details).toContainText('Schnellste Runde');
    await expect(details.getByText('nach 4:05,0')).toBeVisible();
    await pruefeAnsicht(page);
    // kleine Korrektur der letzten Runde direkt hier
    await details.getByLabel('Zeit Runde 2').fill('2:00');
    await details.getByRole('button', { name: 'Speichern' }).click();
    await expect(details.getByText('nach 4:00,0')).toBeVisible();
    // jede Runde ist korrigierbar: Runde 1 antippen, Zeit ändern – die Folgezeiten rechnen mit
    await details.getByRole('button', { name: 'Runde 1, 2:00,0: korrigieren' }).click();
    await details.getByLabel('Zeit Runde 1').fill('1:50');
    await details.getByRole('button', { name: 'Speichern' }).click();
    await expect(details.getByText('nach 3:50,0')).toBeVisible();
    await expect(details.getByRole('button', { name: 'Zieleinlauf löschen' })).toBeVisible();
    await expect(details.getByRole('button', { name: 'Auf andere Person umbuchen' })).toBeVisible();
    await pruefeAnsicht(page);
    await page.keyboard.press('Escape');
    await expect(details).toHaveCount(0);
    await expect(zeile(page, 'Anna')).toContainText('3:50,0');

    // auch löschen geht für jede Runde: Der Zieleinlauf nach Runde 1 war falsch – Anna hat dann erst eine Runde (bis 3:50)
    await zeile(page, 'Anna').click();
    await details.getByRole('button', { name: 'Runde 1, 1:50,0: korrigieren' }).click();
    await details.getByRole('button', { name: 'Zieleinlauf löschen' }).click();
    await expect(details.getByText('nach 3:50,0')).toBeVisible();
    await expect(details.getByRole('button', { name: /^Runde 2/ })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(details).toHaveCount(0);
    await expect.poll(() => zeilen(page)).toEqual(['~1 Ben 02 2:10,0 unterwegs 1/2 2:10,0', '~2 Anna 01 3:50,0 unterwegs 1/2 3:50,0']);
  });

  test('Gleichstand „1, 1, 3“ gewählt: beide stehen gemeinsam auf Platz 1, der nächste Platz ist 3 – in Siegerehrung und Endstand', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'], strecke: gleichstandUeberspringen });
    await starten(page);
    await page.clock.fastForward(600_000);
    await kachel(page, 'Anna').click();
    await kachel(page, 'Ben').click(); // in derselben Sekunde
    await page.clock.fastForward(20_000);
    await kachel(page, 'Cleo').click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();

    await expect(page.getByRole('heading', { name: 'Anna und Ben gewinnen!' })).toBeVisible();
    const podest = page.getByRole('list', { name: 'Podest' });
    await expect(podest.getByRole('listitem')).toHaveCount(2);
    await expect(podest.getByRole('listitem', { name: 'Platz 1' })).toContainText('geteilter Platz');
    await expect(podest.getByRole('listitem', { name: 'Platz 1' })).toContainText('Anna');
    await expect(podest.getByRole('listitem', { name: 'Platz 1' })).toContainText('Ben');
    await expect(podest.getByRole('listitem', { name: 'Platz 3' })).toContainText('Cleo');
    await pruefeAnsicht(page);

    // mit einem Tipp zum ganzen Endstand und zurück
    await page.getByRole('button', { name: 'Ganzen Endstand ansehen ›' }).click();
    expect(await zeilen(page)).toEqual(['1 Anna 01 10:00', '1 Ben 02 10:00', '3 Cleo 03 10:20']);
    await expect(page.getByText('Anna · Ben', { exact: true })).toBeVisible(); // Sieg
    await expect(page.getByText('Wer zuerst im Ziel ist, gewinnt. Gleiche Zeit = gleicher Platz.')).toBeVisible();
    await pruefeAnsicht(page);
    await page.getByRole('button', { name: 'Siegerehrung' }).click();
    await expect(page.getByRole('heading', { name: 'Anna und Ben gewinnen!' })).toBeVisible();
  });
});

test.describe('Gleichstand wählbar', () => {
  test('„Plätze fortlaufend (1, 1, 2)“ ist für neue Events voreingestellt und gilt für Leaderboard, Siegerehrung und Endstand', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Schulsportfest', {
      teilnehmer: ['Anna', 'Ben', 'Cleo'],
      strecke: async p => {
        // nichts einstellen: Die Voreinstellung steht schon da (Teilpaket 2.17 Nr. 3)
        await p.getByRole('button', { name: /^Optionen/ }).click();
        await expect(p.getByRole('dialog').getByRole('button', { name: 'Bei Gleichstand: 1, 1, 2' })).toBeVisible();
        await p.keyboard.press('Escape');
      }
    });
    await starten(page);
    await page.clock.fastForward(600_000);
    await kachel(page, 'Anna').click();
    await kachel(page, 'Ben').click(); // in derselben Sekunde
    await page.clock.fastForward(20_000);
    await kachel(page, 'Cleo').click();
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    const podest = page.getByRole('list', { name: 'Podest' });
    await expect(podest.getByRole('listitem', { name: 'Platz 1' })).toContainText('geteilter Platz');
    await expect(podest.getByRole('listitem', { name: 'Platz 2' })).toContainText('Cleo'); // es gibt einen zweiten Platz
    await page.getByRole('button', { name: 'Ganzen Endstand ansehen ›' }).click();
    expect(await zeilen(page)).toEqual(['1 Anna 01 10:00', '1 Ben 02 10:00', '2 Cleo 03 10:20']);
  });
});

test.describe('Leaderboard · Pace Up', () => {
  test('vorläufige Plätze während der Runde; ausgeschaltet zeigt die Liste den zuletzt bestätigten Stand', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Pace-Abend', { format: 'Pace Up', teilnehmer: ['Anna', 'Ben', 'Cleo'], strecke: p => rundenSetzen(p, 3) });
    await starten(page);
    for (const [name, nach] of [['Anna', 60], ['Ben', 10], ['Cleo', 10]] as const) { await page.clock.fastForward(nach * 1000); await kachel(page, name).click(); }
    await expect(page.getByText('Runde 1 abgeschlossen')).toBeVisible();
    await starten(page);
    await page.clock.fastForward(50_000);
    await kachel(page, 'Cleo').click(); // 0:50 nach 1:20: schneller, und als Erste im Ziel
    await reiter(page, 'Leaderboard');

    await expect(page.getByRole('banner').getByRole('timer')).toContainText('Runde 2 · 00:5');
    await expect(page.getByText(/Die Strafen für Runde 2 stehen erst fest, wenn alle im Ziel sind/)).toBeVisible();
    await expect(tafel(page)).toContainText('Runde 2 · läuft');
    await expect(tafel(page)).toContainText('Strafen bisher');
    expect((await zeilen(page)).map(z => z.split(' ').slice(0, 2).join(' '))).toEqual(['~1 Cleo', '~2 Anna', '~3 Ben']);
    await expect(zeile(page, 'Cleo')).toContainText('2:10'); // 1:20 + 0:50, Strafen folgen
    await expect(zeile(page, 'Anna')).toContainText('1:00 +');
    await pruefeAnsicht(page);

    // Beim Querscrollen bleiben Platz, Name und Startnummer stehen (dort, wo die Tabelle breiter ist als der Bildschirm)
    const fest = await page.evaluate(async () => {
      const rollen = document.querySelector<HTMLElement>('.lb-rollen')!;
      if (rollen.scrollWidth <= rollen.clientWidth + 1) return null;
      rollen.scrollLeft = rollen.scrollWidth;
      await new Promise(r => requestAnimationFrame(() => r(null)));
      const r = rollen.getBoundingClientRect();
      const stehen = [...rollen.querySelectorAll('.lb-fest')];
      const gut = rollen.scrollLeft > 0 && stehen.length >= 6 && stehen.every(z => { const k = z.getBoundingClientRect(); return k.left >= r.left - 1 && k.right <= r.right + 1; })
        && ['Cleo', 'Anna', 'Ben', '01', '02', '03'].every(text => stehen.some(z => z.textContent?.includes(text)));
      rollen.scrollLeft = 0;
      return gut;
    });
    if ((page.viewportSize()?.width ?? 0) < 600) expect(fest).toBe(true); else expect(fest).not.toBe(false);

    await zeile(page, 'Cleo').click();
    await expect(page.getByRole('dialog', { name: 'Cleo' })).toContainText('vorläufig · noch nicht bestätigt');
    await expect(page.getByRole('dialog', { name: 'Cleo' })).toContainText('Vorläufig Platz 1 · im Rennen');
    await page.getByRole('dialog', { name: 'Cleo' }).getByRole('button', { name: 'Schließen' }).click();

    const schalter = page.getByRole('switch', { name: 'Vorläufige Plätze anzeigen' });
    await expect(schalter).toBeChecked();
    await schalter.click();
    await expect(schalter).not.toBeChecked();
    await expect(page.getByText('Die Liste zeigt den zuletzt bestätigten Stand.')).toBeVisible();
    expect((await zeilen(page)).map(z => z.split(' ').slice(0, 2).join(' '))).toEqual(['1 Anna', '2 Ben', '3 Cleo']);
    await neuLaden(page); // die Einstellung gilt für das Event und bleibt
    await expect(page.getByRole('switch', { name: 'Vorläufige Plätze anzeigen' })).not.toBeChecked();
  });

  test('Endergebnis: Siegerehrung, Endstand mit Strafe und Präzision, Auswahl „Gesamt · Kids“, „Ergebnis teilen“ als Bild', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Pace-Abend', { format: 'Pace Up', teilnehmer: ['Anna', 'Ben', { name: 'Kim', kind: true }, { name: 'Lio', kind: true }], strecke: p => rundenSetzen(p, 2) });
    await starten(page);
    for (const [name, nach] of [['Anna', 60], ['Ben', 10], ['Kim', 20], ['Lio', 10]] as const) { await page.clock.fastForward(nach * 1000); await kachel(page, name).click(); }
    await starten(page);
    // Runde 2: Anna schneller (0:55), Ben nicht (1:15 statt 1:10), Kim schneller (1:20), Lio schneller (1:35)
    for (const [name, nach] of [['Anna', 55], ['Ben', 20], ['Kim', 5], ['Lio', 15]] as const) { await page.clock.fastForward(nach * 1000); await kachel(page, name).click(); }
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    await zuMeineEvents(page);
    await karte(page, 'Pace-Abend').getByRole('link', { name: 'Ergebnis' }).click();

    await expect(page.getByRole('heading', { name: 'Anna gewinnt!' })).toBeVisible();
    await expect(page.getByText('Pace Up · Endstand nach 2 Runden')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Podest' }).getByRole('listitem')).toHaveCount(3);
    // Auswahl der Wertung „Gesamt · Kids“ (Teilpaket 2.17 Nr. 10): immer genau eine Wertung, zuerst „Gesamt“
    const wertung = page.getByRole('radiogroup', { name: 'Wertung' });
    await expect(wertung.getByRole('radio')).toHaveText(['Gesamt', 'Kids']);
    await expect(wertung.getByRole('radio', { name: 'Gesamt' })).toBeChecked();
    await expect(page.locator('.lb-kids')).toHaveCount(0); // keine zweite Wertung mehr daneben
    await pruefeAnsicht(page);
    // „Kids“: dasselbe Podest, nur mit den Kindern – Kim (1:30 + 1:20) vor Lio
    await wertung.getByRole('radio', { name: 'Kids' }).click();
    await expect(page.getByRole('heading', { name: 'Kim gewinnt!' })).toBeVisible();
    const podest = page.getByRole('list', { name: 'Podest' });
    await expect(podest).toHaveCount(1);
    await expect(podest.getByRole('listitem')).toHaveCount(2);
    await expect(podest.getByRole('listitem', { name: 'Platz 2' })).toContainText('Lio');
    await expect(page.getByRole('link', { name: 'Urkunden drucken' })).toHaveAttribute('href', /urkunden\/wertung\/kids$/);
    await pruefeAnsicht(page);

    // die Auswahl gilt auch im Endstand: nur die Kinder, mit eigenen Plätzen
    await page.getByRole('button', { name: 'Ganzen Endstand ansehen ›' }).click();
    await expect(wertung.getByRole('radio', { name: 'Kids' })).toBeChecked();
    await expect(tafel(page).getByRole('button')).toHaveCount(2);
    await expect(zeile(page, 'Kim').locator('.lb-platz')).toHaveText('1');
    await expect(zeile(page, 'Lio').locator('.lb-platz')).toHaveText('2');
    await expect(zeile(page, 'Anna')).toHaveCount(0);
    await expect(page.locator('.lb-sieg')).toContainText('Kim');
    await expect(page.getByText('Präzisionspreis')).toHaveCount(0); // der gehört zur Gesamtwertung
    await pruefeAnsicht(page);
    await wertung.getByRole('radio', { name: 'Gesamt' }).click();
    await expect(tafel(page).getByRole('button')).toHaveCount(4);
    await expect(page.getByRole('link', { name: 'Urkunden drucken' })).toHaveAttribute('href', /urkunden$/);

    // als Spaltenkopf oder, auf dem Smartphone, als „Zeit 1:55“ unter dem Namen
    for (const spalte of ['Zeit', 'Strafe', 'Präzision', 'Wertung']) await expect(tafel(page).getByText(new RegExp(`^${spalte}( |$)`)).first()).toBeVisible();
    // Anna: 1:00 + 0:55, jede Runde schneller, keine Strafe
    await expect(zeile(page, 'Anna')).toContainText('1:55');
    await expect(page.getByText('Präzisionspreis')).toBeVisible();
    await expect(page.getByText(/Wertung = Laufzeit \+ Strafen\./)).toBeVisible();
    await pruefeAnsicht(page);
    // Umschalter „Alle Runden“: jede Rundenzeit mit ✓/✗ und Strafen, wie im laufenden Rennen
    await page.getByRole('radio', { name: 'Alle Runden' }).click();
    for (const spalte of ['Runde 1', 'Runde 2', 'Strafen', 'Gesamt']) await expect(tafel(page).getByText(spalte, { exact: true })).toBeVisible();
    await expect(zeile(page, 'Ben')).toContainText('✗');
    // Die hervorgehobene Sieger-Karte gibt es nur im Reiter „Endstand“.
    await expect(page.locator('.lb-sieg')).toHaveCount(0);
    await pruefeAnsicht(page);
    await page.getByRole('radio', { name: 'Endstand' }).click();
    await expect(page.locator('.lb-sieg')).toContainText('Anna');
    // „Urkunden drucken“, „Siegerehrung“ und „Ergebnis teilen“ stehen im Kopf über der Tabelle, nicht am Seitenende
    const kopf = page.locator('.lb-kopf-ende');
    await expect(kopf.getByRole('link', { name: 'Urkunden drucken' })).toBeVisible();
    await expect(kopf.getByRole('button', { name: 'Siegerehrung' })).toBeVisible();
    await expect(kopf.getByRole('button', { name: 'Ergebnis teilen' })).toBeVisible();
    await expect(kopf.getByRole('radiogroup', { name: 'Ansicht' })).toBeVisible();
    const lage = await page.evaluate(() => ({ kopf: document.querySelector('.lb-kopf-ende')!.getBoundingClientRect().bottom, tafel: document.querySelector('.lb-tafel')!.getBoundingClientRect().top }));
    expect(lage.kopf).toBeLessThanOrEqual(lage.tafel);

    const laden = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Ergebnis teilen' }).click();
    const bild = await laden;
    expect(bild.suggestedFilename()).toMatch(/^anyrace-ergebnis-pace-abend-\d{4}-\d\d-\d\d\.png$/);
    await expect(page.getByText('Ergebnisbild erzeugt.')).toBeVisible();
  });

  test('ohne „Wertungsgruppen“ keine Auswahl der Wertung; die Präzisionswertung ist immer dabei', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Pace-Abend', { format: 'Pace Up', teilnehmer: ['Anna', 'Ben'], aus: ['Start-Countdown', 'Hinweis bei zu schnellen Zeiten'], strecke: p => rundenSetzen(p, 2) });
    await starten(page);
    for (const [name, nach] of [['Anna', 60], ['Ben', 10]] as const) { await page.clock.fastForward(nach * 1000); await kachel(page, name).click(); }
    await starten(page);
    for (const [name, nach] of [['Anna', 55], ['Ben', 10]] as const) { await page.clock.fastForward(nach * 1000); await kachel(page, name).click(); }
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await expect(page.getByRole('radiogroup', { name: 'Wertung' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Ganzen Endstand ansehen ›' }).click();
    await expect(page.getByRole('radiogroup', { name: 'Wertung' })).toHaveCount(0);
    await expect(tafel(page)).toContainText('Präzision'); // als Spalte, auf dem Smartphone unter dem Namen
    await expect(page.getByText('Präzisionspreis')).toBeVisible();
    for (const spaeter of ['Live-Link', 'Serie', 'QR-Karten', 'Nur neue drucken']) await expect(page.getByText(spaeter)).toHaveCount(0); // kommt später
  });
});

test.describe('Meine Events', () => {
  test('beim laufenden Rennen führt „Leaderboard“ direkt zum Stand', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben'] });
    await starten(page);
    await kachel(page, 'Anna').click();
    await zuMeineEvents(page);
    await page.getByRole('region', { name: 'Sonntagslauf' }).getByRole('link', { name: 'Leaderboard' }).click();
    await expect(zeile(page, 'Anna')).toBeVisible();
    await expect(page.getByText('1 von 2 im Ziel')).toBeVisible();
  });
});
