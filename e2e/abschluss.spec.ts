/*
  Teilpaket 2.7: Abschluss von Paket 2.
  - Der große Offline-Test: App einmal laden, Netz trennen, dann ein Rennen anlegen, messen (Antippen, Nummer, Kamera),
    korrigieren, werten, Startnummern und Urkunden drucken, Ergebnis teilen, Ergebnisliste und Sicherung speichern – alles ohne Netz,
    auch über ein Neuladen mitten im Rennen hinweg. Für beide Beta-Formate.
  - Race Control auf dem Smartphone mit einer Hand: Zieleingabe unten, seltene Aktionen unter der Liste, Meldungen oben.
  - Sonnenmodus in allen Ansichten.
  Nur erfundene Namen. Auf dem Gerät zu prüfen bleiben: echtes Funkloch, Kamera, Drucker, Teilen-Menü.
*/
import { test, expect } from './hilfen';
import type { BrowserContext, Page } from '@playwright/test';
import { ERSTER_START, aktion, bisRennenBereit, kachel, karte, legeEventAn, merkeKamera, neuLaden, nichtsSandfarbenes, pruefeAnsicht, rundenSetzen, start, starten, trageEin, zeigeCode, mehr } from './hilfen';

/** Merkt Druckaufträge, statt das Druckfenster zu öffnen: wie viele Bögen bereitstanden. */
async function merkeDruck(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __druck: number[] };
    w.__druck = [];
    // ein Browser, der druckt, meldet sich mit „beforeprint“ (sonst böte die App eine PDF an)
    window.print = () => { window.dispatchEvent(new Event('beforeprint')); w.__druck.push(document.querySelectorAll('.dr-druck .dr-bogen').length); };
  });
}
const druck = (page: Page) => page.evaluate(() => (window as unknown as { __druck: number[] }).__druck);

/** Ab hier gibt es kein Netz mehr: Jede Anfrage, die die App nicht vom Gerät beantworten kann, schlägt fehl. */
async function ohneNetz(page: Page, context: BrowserContext) {
  await expect(page.getByRole('status').filter({ hasText: 'Offline bereit' })).toBeVisible({ timeout: 20_000 });
  await context.setOffline(true);
}

test.describe('Der große Offline-Test', () => {
  test('Pace Up ohne Netz: anlegen, drucken, messen mit Antippen, Nummer und Kamera, korrigieren, werten, Urkunden, teilen, sichern', async ({ page, context }) => {
    test.setTimeout(90_000);
    const fehler: string[] = [];
    page.on('pageerror', e => fehler.push(e.message));
    await merkeDruck(page);
    await merkeKamera(page);
    await page.clock.install();
    await start(page);
    await ohneNetz(page, context);
    await page.reload(); // die App startet ohne Netz vom Gerät
    await expect(page.getByRole('heading', { name: ERSTER_START })).toBeVisible();

    // anlegen
    await page.getByRole('link', { name: 'Event anlegen' }).click();
    await page.getByRole('radio', { name: /Pace Up/ }).click();
    await page.getByRole('button', { name: 'Weiter: Strecke & Regeln' }).click();
    await page.getByLabel('Eventname').fill('Im Funkloch');
    await page.getByLabel('Eventname').blur();
    await rundenSetzen(page, 2);
    await page.getByRole('button', { name: /^Optionen/ }).click();
    for (const s of ['Start-Countdown', 'Hinweis bei zu schnellen Zeiten']) await page.getByRole('dialog').getByRole('switch', { name: s }).click();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Weiter: Teilnehmer' }).click();
    for (const name of ['Anna', 'Ben', 'Cleo', 'Dana']) await trageEin(page, name);
    await page.getByRole('button', { name: 'Weiter: Testlauf' }).click();
    await page.getByRole('button', { name: 'Event speichern' }).click();

    // Startnummern drucken (QR-Codes entstehen auf dem Gerät)
    await page.getByRole('link', { name: /Startnummern drucken/ }).click();
    await expect(page.getByRole('img', { name: 'QR-Code AR001, 5 cm' })).toBeVisible();
    await page.getByRole('button', { name: 'Alle 4 Startnummern · 2 Blatt A4' }).click();
    await expect.poll(() => druck(page)).toEqual([2]);

    // messen: Runde 1 mit Antippen, Nummer und Kamera
    await page.getByRole('link', { name: '‹ Zurück' }).click(); // die Druckseite hat keine Reiter, nur den Weg zurück zu „Event fertig“
    await page.getByRole('link', { name: /Zum Start/ }).click();
    await starten(page);
    await page.clock.fastForward(300_000);
    await kachel(page, 'Anna').click();
    await page.clock.fastForward(10_000);
    await page.getByRole('button', { name: /Startnummer/ }).click();
    const fenster = page.getByRole('dialog', { name: 'Zieleingabe' });
    await fenster.getByRole('button', { name: 'Ziffer 2' }).click();
    await fenster.getByRole('button', { name: '✓ Ben im Ziel' }).click();
    await page.clock.fastForward(10_000);
    await fenster.getByRole('tab', { name: 'Kamera' }).click();
    await zeigeCode(page, 'AR003', { drehung: 20 });
    await expect(fenster.getByRole('status')).toContainText('✓ 03 · Cleo');
    await zeigeCode(page, null);
    await fenster.getByRole('button', { name: 'Schließen' }).click();

    // Neuladen mitten im Rennen, immer noch ohne Netz: Das Rennen läuft weiter
    await neuLaden(page);
    await expect(page.getByText('Rennen läuft weiter.')).toBeVisible();
    await expect(kachel(page, 'Cleo')).toContainText('✓');
    await page.clock.fastForward(20_000);
    await kachel(page, 'Dana').click();
    await expect(page.getByText('Runde 1 abgeschlossen')).toBeVisible();

    // korrigieren: Annas Rundenzeit im Leaderboard
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Leaderboard' }).click();
    await page.getByRole('region', { name: 'Leaderboard' }).getByRole('button', { name: /Anna/ }).click();
    const detail = page.getByRole('dialog', { name: 'Anna' });
    await detail.getByRole('textbox').first().fill('4:50');
    await detail.getByRole('button', { name: 'Speichern' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('region', { name: 'Leaderboard' })).toContainText('4:50');

    // Runde 2
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Race Control' }).click();
    await starten(page);
    for (const [name, sek] of [['Anna', 280], ['Ben', 20], ['Cleo', 15], ['Dana', 30]] as const) { await page.clock.fastForward(sek * 1000); await kachel(page, name).click(); }
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();

    // werten und Urkunden
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await expect(page.getByRole('heading', { name: 'Anna gewinnt!' })).toBeVisible();
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    await expect(page.getByRole('img', { name: 'Urkunden drucken' })).toContainText('Anna');
    await page.getByRole('button', { name: 'Alle 4 Urkunden · eine PDF' }).click();
    await expect.poll(() => druck(page)).toEqual([4]); // (seit dem Neuladen der erste Druckauftrag)
    const bild = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Urkunde teilen' }).click();
    expect((await bild).suggestedFilename()).toMatch(/^anyrace-urkunde-anna-im-funkloch-.*\.png$/);

    // Ergebnis teilen, Ergebnisliste und Sicherung – alles entsteht auf dem Gerät
    await page.getByRole('link', { name: '‹ Leaderboard' }).click(); // die Druckseite hat keine Reiter, nur den Weg zurück
    await page.getByRole('button', { name: /Endstand/ }).click();
    const ergebnis = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Ergebnis teilen' }).click();
    expect((await ergebnis).suggestedFilename()).toMatch(/^anyrace-ergebnis-im-funkloch-.*\.png$/);
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
    const liste = page.waitForEvent('download');
    await page.getByRole('button', { name: /^Ergebnisliste exportieren/ }).click();
    expect((await liste).suggestedFilename()).toMatch(/^Im Funkloch .*\.xlsx$/);
    const sicherung = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Sicherung speichern' }).click();
    expect((await sicherung).suggestedFilename()).toMatch(/^anyrace-sicherung-im-funkloch-/);

    // nach einem Neustart ohne Netz ist alles noch da
    await page.goto('/');
    await expect(karte(page, 'Im Funkloch')).toContainText('Abgeschlossen · Sieg');
    await expect(karte(page, 'Im Funkloch')).toContainText('Anna');
    // Schriften kommen ebenfalls vom Gerät: Sie lassen sich ohne Netz laden
    expect(await page.evaluate(async () => {
      await Promise.all([document.fonts.load('800 20px "Barlow Condensed"'), document.fonts.load('600 16px Inter')]);
      return document.fonts.check('800 20px "Barlow Condensed"') && document.fonts.check('600 16px Inter');
    })).toBe(true);
    expect(fehler).toEqual([]);
    await context.setOffline(false);
  });

  test('Classic Race ohne Netz: der einfachste Fall von „Namen eintragen“ bis zur Urkunde; Proberennen und Sonnenmodus gehen auch', async ({ page, context }) => {
    test.setTimeout(60_000);
    await merkeDruck(page);
    await page.clock.install();
    await start(page);
    await ohneNetz(page, context);
    await page.reload();
    await legeEventAn(page, undefined, { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await page.getByRole('link', { name: /Zum Start/ }).click();
    await starten(page);
    await page.clock.fastForward(4_000); // Countdown
    for (const name of ['Ben', 'Anna', 'Cleo']) { await page.clock.fastForward(1_200_000); await kachel(page, name).click(); }
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await expect(page.getByRole('heading', { name: 'Ben gewinnt!' })).toBeVisible();
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    await page.getByRole('button', { name: 'Alle 3 Urkunden · eine PDF' }).click();
    await expect.poll(() => druck(page)).toEqual([3]);

    // App-Einstellungen, Sonnenmodus und Proberennen ohne Netz
    await page.goto('/#/einstellungen');
    await expect(page.getByRole('status').filter({ hasText: 'Offline bereit' })).toBeVisible();
    await page.getByRole('switch', { name: 'Sonnenmodus' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-thema', 'sonne');
    await page.getByRole('button', { name: 'Proberennen starten' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: /Classic Race/ }).click();
    await expect(page.getByRole('region', { name: 'Proberennen' })).toBeVisible();
    await context.setOffline(false);
  });
});

test.describe('Race Control auf dem Smartphone mit einer Hand', () => {
  const namen = ['Anna', 'Ben', 'Cleo', 'Dana', 'Emil', 'Finn', 'Greta', 'Hanna', 'Ida', 'Jon', 'Kira', 'Lars'];

  test('Zieleingabe liegt unten beim Daumen, seltene Aktionen hinter „⋯“, Meldungen verdecken nichts', async ({ page }) => {
    const { width, height } = page.viewportSize()!;
    await page.clock.install();
    await start(page);
    await legeEventAn(page, 'Sonntagslauf', { bis: 2 });
    await page.getByRole('button', { name: /^Optionen/ }).click();
    for (const s of ['Start-Countdown', 'Hinweis bei zu schnellen Zeiten']) await page.getByRole('dialog').getByRole('switch', { name: s }).click();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Weiter: Teilnehmer' }).click();
    for (const name of namen) await trageEin(page, name);
    await page.getByRole('button', { name: 'Weiter: Testlauf' }).click();
    await page.getByRole('button', { name: 'Event speichern' }).click();
    await page.getByRole('link', { name: /Zum Start/ }).click();
    await starten(page);
    await page.clock.fastForward(60_000);
    await kachel(page, 'Anna').click();

    const kasten = async (name: string | RegExp) => (await page.getByRole('button', { name }).boundingBox())!;
    const nummer = await kasten(/Startnummer/), kamera = await kasten('Kamera');
    const meldung = (await page.locator('.meldung').first().boundingBox())!;
    if (width > 640) {
      // iPad und Desktop: Zieleingabe oben rechts in der Zeile mit Suche und Filtern
      expect(nummer.y).toBeLessThan(height / 2);
      await expect(page.getByRole('button', { name: 'Rennen beenden', exact: true })).toBeInViewport();
      // Die Meldung ist noch zu sehen; ein Tipp an ihrer Stelle erreicht trotzdem, was darunter liegt.
      await expect(page.locator('.meldung').first()).toBeVisible();
      const darunter = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.meldung') === null, { x: meldung.x + meldung.width / 2, y: meldung.y + meldung.height / 2 });
      expect(darunter).toBe(true);
      // „Korrekturmodus“ lässt sich sofort antippen, auch wenn die Meldung gerade darüber steht
      const korrektur = await kasten('Korrekturmodus');
      await page.mouse.click(korrektur.x + korrektur.width / 2, korrektur.y + korrektur.height / 2);
      await expect(page.getByRole('button', { name: 'Korrekturmodus beenden' })).toBeVisible();
      return;
    }
    // Smartphone: beide Knöpfe unten, groß, mit dem Daumen erreichbar
    for (const k of [nummer, kamera]) {
      expect(k.y + k.height).toBeGreaterThan(height - 40);
      expect(k.y).toBeGreaterThan(height - 110);
      expect(k.height).toBeGreaterThanOrEqual(56);
    }
    // die Meldung „Anna · im Ziel“ steht oben und verdeckt weder Zieleingabe noch „Zuletzt im Ziel“
    expect(meldung.y + meldung.height).toBeLessThan(height / 3);
    // oben knapp: Es sind mindestens acht Kacheln ganz zu sehen
    const sichtbar = await page.getByRole('list', { name: 'Läufer' }).getByRole('button').evaluateAll((kacheln, h) => {
      const leiste = document.querySelector('.rc-unten')!.getBoundingClientRect().top;
      return kacheln.filter(k => { const r = k.getBoundingClientRect(); return r.top >= 0 && r.bottom <= Math.min(leiste, h); }).length;
    }, height);
    expect(sichtbar).toBeGreaterThanOrEqual(8);
    // „Zuletzt im Ziel“ bleibt direkt über der Zieleingabe erreichbar
    await page.getByRole('button', { name: 'Anna zurücknehmen' }).click();
    await expect(kachel(page, 'Anna')).not.toContainText('✓');
    // die seltenen Aktionen liegen hinter „⋯“ rechts neben der Zieleingabe – unten bleibt, was der Daumen im Zieleinlauf braucht
    for (const name of ['Teilnehmer nachmelden', 'Korrekturmodus', 'Rennen beenden']) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
    const punkte = (await mehr(page).boundingBox())!;
    expect(punkte.x).toBeGreaterThan(kamera.x + kamera.width - 1);
    expect(punkte.height).toBeGreaterThanOrEqual(56);
    await mehr(page).click();
    for (const name of ['Teilnehmer nachmelden', 'Korrekturmodus', 'Rennen beenden']) await expect(page.getByRole('button', { name, exact: true })).toBeInViewport();
    await pruefeAnsicht(page);
    await page.keyboard.press('Escape');
    await pruefeAnsicht(page);
    // Nummerneingabe als Blatt von unten: der grüne Knopf liegt unten
    await page.getByRole('button', { name: /Startnummer/ }).click();
    await page.getByRole('button', { name: 'Ziffer 2' }).click();
    const gruen = await kasten('✓ Ben im Ziel');
    expect(gruen.y + gruen.height).toBeGreaterThan(height - 60);
    await pruefeAnsicht(page);
  });
});

test.describe('Sonnenmodus überall', () => {
  test('alle Ansichten vom Anlegen bis zur Urkunde sind hell und ohne Sandfarbenes, ohne seitliches Scrollen und mit großen Tippflächen', async ({ page }) => {
    test.setTimeout(60_000);
    await merkeKamera(page);
    await page.clock.install();
    await start(page);
    await page.goto('/#/einstellungen');
    await page.getByRole('switch', { name: 'Sonnenmodus' }).click();
    await page.goto('/#/');
    /** hell heißt: Der Hintergrund der Seite ist weiß, die Schrift dunkel. */
    const hell = async (wo: string) => {
      const farben = await page.evaluate(() => {
        const wurzel = document.querySelector('.el, .me, .assistent, .ae, .es') ?? document.body;
        return { thema: document.documentElement.dataset.thema, grund: getComputedStyle(wurzel).backgroundColor, schrift: getComputedStyle(wurzel).color };
      });
      expect(farben.thema, wo).toBe('sonne');
      const hellig = (rgb: string) => { const [r, g, b] = rgb.match(/[\d.]+/g)!.map(Number); return (0.299 * r! + 0.587 * g! + 0.114 * b!) / 255; };
      expect(hellig(farben.grund), wo + ' Hintergrund ' + farben.grund).toBeGreaterThan(0.85);
      expect(hellig(farben.schrift), wo + ' Schrift ' + farben.schrift).toBeLessThan(0.3);
      await nichtsSandfarbenes(page, wo); // Papierweiß (2.15)
      await pruefeAnsicht(page);
    };
    await hell('Erster Start');
    await page.getByRole('link', { name: 'Event anlegen' }).click();
    await hell('Format');
    await page.getByRole('radio', { name: /Pace Up/ }).click();
    await page.getByRole('button', { name: 'Weiter: Strecke & Regeln' }).click();
    await rundenSetzen(page, 2);
    await hell('Strecke & Regeln');
    await page.getByRole('button', { name: /^Optionen/ }).click();
    for (const s of ['Start-Countdown', 'Hinweis bei zu schnellen Zeiten']) await page.getByRole('dialog').getByRole('switch', { name: s }).click();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Weiter: Teilnehmer' }).click();
    for (const name of ['Anna', 'Ben', 'Cleo']) await trageEin(page, name);
    await hell('Teilnehmer');
    await page.getByRole('button', { name: 'Weiter: Testlauf' }).click();
    await hell('Testlauf');
    await page.getByRole('button', { name: 'Event speichern' }).click();
    await hell('Event fertig');
    await page.goto('/#/');
    await hell('Meine Events');
    await page.getByRole('link', { name: /Zum Start/ }).first().click();
    await hell('Rennen bereit');
    await starten(page);
    await page.clock.fastForward(200_000);
    await kachel(page, 'Anna').click();
    await hell('Race Control');
    await page.getByRole('button', { name: 'Kamera', exact: true }).click();
    await zeigeCode(page, 'AR002');
    await expect(page.getByRole('dialog').getByRole('status')).toContainText('Ben');
    await hell('Kamera');
    await page.getByRole('dialog').getByRole('tab', { name: '123 Nummer' }).click();
    await hell('Nummerneingabe');
    await page.getByRole('dialog').getByRole('button', { name: 'Schließen' }).click();
    await aktion(page, 'Korrekturmodus');
    await hell('Korrekturmodus');
    await page.getByRole('button', { name: 'Korrekturmodus beenden' }).click();
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Leaderboard' }).click();
    await hell('Leaderboard');
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Race Control' }).click();
    await page.clock.fastForward(20_000);
    await kachel(page, 'Cleo').click();
    await hell('Pause');
    await starten(page);
    for (const name of ['Anna', 'Ben', 'Cleo']) { await page.clock.fastForward(60_000); await kachel(page, name).click(); }
    await hell('Rennen beendet');
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await hell('Siegerehrung');
    await page.getByRole('button', { name: /Endstand/ }).click();
    await hell('Endstand');
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    await hell('Urkunden');
    await page.goto(page.url().replace(/\/urkunden.*$/, '/einstellungen'));
    await expect(page.getByLabel('Eventname')).toBeVisible();
    await hell('Event-Einstellungen');
    await page.getByRole('link', { name: 'Startnummern drucken', exact: true }).click();
    await hell('Startnummern');
    await page.goto('/#/einstellungen');
    await hell('App-Einstellungen');
  });
});

test.describe('Rennen bereit bei langen Listen', () => {
  const namen = ['Anna', 'Ben', 'Cleo', 'Dana', 'Emil', 'Finn', 'Greta', 'Hanna', 'Ida', 'Jon', 'Kira', 'Lars', 'Mila', 'Nils', 'Ole', 'Pia'];

  test('Suche nach Name oder Startnummer; „Scanner bereit“ steht nur da, wenn der Bluetooth-Scanner eingeschaltet ist', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', {
      teilnehmer: namen,
      strecke: async p => {
        await p.getByRole('button', { name: /^Optionen/ }).click();
        await p.getByRole('dialog').getByRole('switch', { name: 'Bluetooth-Scanner' }).click();
        await p.keyboard.press('Escape');
      }
    });
    await expect(page.getByText('16 dabei')).toBeVisible();
    await expect(page.getByText('✓ Scanner bereit')).toBeVisible();
    await expect(page.getByText(/Scanner verbunden/)).toHaveCount(0); // „verbunden“ lässt sich nicht sicher feststellen

    const amStart = page.getByRole('button', { name: /: am Start/ });
    await expect(amStart).toHaveCount(16);
    const suche = page.getByLabel('Name oder Nummer suchen');
    await suche.fill('ki');
    await expect(amStart).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Kira: am Start' })).toBeVisible();
    await suche.fill('14');
    await expect(amStart).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Nils: am Start' })).toBeVisible();
    // wer über die Suche gefunden wird, lässt sich wie sonst als „nicht angetreten“ markieren
    await page.getByRole('button', { name: 'Nils: am Start' }).click();
    await suche.fill('');
    await expect(page.getByText('15 dabei')).toBeVisible();
    await expect(page.getByText('1 nicht angetreten')).toBeVisible();
    await expect(amStart).toHaveCount(15);
    await pruefeAnsicht(page);
  });
});
