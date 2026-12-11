/*
  Browser-Tests zu den Rückmeldungen nach Prüfpunkt C (design/AENDERUNGEN.md, 04.12.2026): Fehler aus dem Gerätetest
  auf iPad und iPhone, hier nachgestellt. Was nur das echte Gerät zeigt (Statusleiste und Notch der vom
  Home-Bildschirm gestarteten App, Drehen des Geräts), bleibt ein Gerätetest. Nur erfundene Namen.
*/
import { test, expect } from './hilfen';
import type { Locator, Page } from '@playwright/test';
import { aktion, bisRennenBereit, gleichstandUeberspringen, innerhalbDerRaender, kachel, legeEventAn, merkeKamera, neuLaden, pruefeAnsicht, rundenSetzen, setzeRaender, start, starten, trageEin, zeigeCode, zumEvent } from './hilfen';

/** Liegt das Element oben, also von nichts verdeckt? Geprüft an seiner Mitte und an seinen vier Ecken (leicht eingerückt). */
async function unverdeckt(ziel: Locator) {
  await expect(ziel).toBeVisible();
  const frei = await ziel.evaluate(el => {
    const r = el.getBoundingClientRect();
    const e = 12; // eingerückt, damit runde Ecken nicht stören
    const punkte = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + e, r.top + e], [r.right - e, r.top + e], [r.left + e, r.bottom - e], [r.right - e, r.bottom - e]];
    return r.top >= 0 && r.left >= 0 && r.bottom <= window.innerHeight && r.right <= window.innerWidth
      && punkte.every(([x, y]) => { const oben = document.elementFromPoint(x!, y!); return !!oben && el.contains(oben); });
  });
  expect(frei, 'Element ist verdeckt oder ragt aus dem Bildschirm').toBe(true);
}
const hinweis = (page: Page) => page.getByRole('status', { name: 'Offene Erfassung' });
const fenster = (page: Page) => page.getByRole('dialog', { name: 'Zieleingabe' });

test.describe('Hinweis „noch nicht gezählt“ bei offener Zieleingabe', () => {
  test('Kamera offen: Der Hinweis ist sichtbar und bedienbar; dieselbe Person noch einmal zu früh gescannt ergibt keinen zweiten Hinweis, sondern „2× erfasst“', async ({ page }) => {
    await merkeKamera(page);
    await page.clock.install();
    await bisRennenBereit(page, 'Pace-Abend', { format: 'Pace Up', teilnehmer: ['Anna', 'Ben', 'Cleo'], aus: ['Start-Countdown'] });
    await starten(page);
    await page.clock.fastForward(20_000); // eine Runde in 20 Sekunden schafft niemand
    await page.getByRole('button', { name: 'Kamera', exact: true }).click();

    await zeigeCode(page, 'AR003');
    await expect(hinweis(page)).toHaveCount(1); // genau eine Fassung ist zu sehen: neben dem Fenster oder im Fenster
    await expect(hinweis(page)).toContainText('Cleo');
    await unverdeckt(hinweis(page));
    await unverdeckt(hinweis(page).getByRole('button', { name: 'Trotzdem zählen' }));
    await unverdeckt(hinweis(page).getByRole('button', { name: 'Verwerfen' }));
    await expect(fenster(page).getByRole('button', { name: 'Schließen' })).toBeVisible();
    await expect(page.getByText('1 offen').first()).toBeVisible();
    await pruefeAnsicht(page);

    // Cleo bleibt im Zielbereich und kommt 10 Sekunden später wieder ins Bild
    await zeigeCode(page, null);
    await page.clock.fastForward(10_000);
    await zeigeCode(page, 'AR003');
    await expect(hinweis(page)).toContainText('2× erfasst');
    await expect(hinweis(page)).toHaveCount(1);
    await expect(page.getByText('1 offen').first()).toBeVisible();
    await expect(page.getByText('2 offen')).toHaveCount(0);
    await expect(fenster(page).getByRole('status').filter({ hasText: 'siehe Hinweis' })).toContainText('03 · Cleo');

    // eine andere Person bekommt ihren eigenen Hinweis
    await zeigeCode(page, null);
    await page.clock.fastForward(6_000);
    await zeigeCode(page, 'AR001');
    await expect(page.getByText('2 offen').first()).toBeVisible();

    // „Trotzdem zählen“ gilt für die erste Erfassung (20 Sekunden nach dem Start)
    await hinweis(page).getByRole('button', { name: 'Trotzdem zählen' }).click();
    await expect(page.getByText('1 offen').first()).toBeVisible();
    await fenster(page).getByRole('button', { name: 'Schließen' }).click();
    await expect(kachel(page, 'Cleo')).toContainText('00:20');
    await unverdeckt(hinweis(page)); // der Hinweis für Anna, jetzt als Karte
  });

  test('Nummerneingabe offen: Der Hinweis ist sichtbar; „Verwerfen“ geht direkt, das Fenster bleibt offen', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'], aus: ['Start-Countdown'] });
    await starten(page);
    await page.clock.fastForward(30_000); // 5 km in 30 Sekunden: ungewöhnlich schnell
    await page.getByRole('button', { name: /Startnummer/ }).click();
    await fenster(page).getByRole('button', { name: 'Ziffer 2' }).click();
    await fenster(page).getByRole('button', { name: '✓ Ben im Ziel' }).click();

    await expect(hinweis(page)).toHaveCount(1);
    await expect(hinweis(page)).toContainText('Ben');
    await unverdeckt(hinweis(page));
    await unverdeckt(fenster(page).getByRole('button', { name: 'Ziffer 5' })); // der Ziffernblock bleibt bedienbar
    await pruefeAnsicht(page);

    // noch einmal dieselbe Nummer, nach dem Doppelscanschutz: kein zweiter Hinweis
    await page.clock.fastForward(8_000);
    await fenster(page).getByRole('button', { name: 'Ziffer 2' }).click();
    await fenster(page).getByRole('button', { name: '✓ Ben im Ziel' }).click();
    await expect(hinweis(page)).toContainText('2× erfasst');
    await expect(page.getByText('1 offen').first()).toBeVisible();

    await hinweis(page).getByRole('button', { name: 'Verwerfen' }).click();
    await expect(hinweis(page)).toHaveCount(0);
    await expect(fenster(page)).toBeVisible();
    await fenster(page).getByRole('button', { name: 'Schließen' }).click();
    await expect(kachel(page, 'Ben')).toContainText('unterwegs');
  });
});

test.describe('Smartphone im Querformat', () => {
  test.skip(({ isMobile }) => !isMobile, 'nur am Smartphone');

  test('Nummerneingabe und Kamera bitten, das Gerät hochkant zu halten; Zeit und Kacheln bleiben nutzbar, nichts geht verloren', async ({ page }) => {
    await merkeKamera(page);
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    await starten(page);
    await page.clock.fastForward(60_000);
    await page.getByRole('button', { name: /Startnummer/ }).click();
    await fenster(page).getByRole('button', { name: 'Ziffer 2' }).click();
    await fenster(page).getByRole('button', { name: '✓ Ben im Ziel' }).click();
    await expect(kachel(page, 'Ben')).toContainText('✓');

    await page.setViewportSize({ width: 844, height: 390 }); // das Gerät wird gedreht
    // ohne Gerätewort (die App läuft auch auf anderen Smartphones), darunter ein Satz zur Erklärung
    await expect(fenster(page).getByRole('status').filter({ hasText: 'hochkant' })).toHaveText('Bitte hochkant haltenNummerneingabe und Kamera gehen nur im Hochformat. Antippen geht weiter.');
    await expect(fenster(page)).not.toContainText('iPhone');
    await expect(fenster(page).getByRole('button', { name: 'Ziffer 2' })).toHaveCount(0);
    await unverdeckt(fenster(page).getByRole('button', { name: 'Schließen' }));
    await expect(page.getByRole('timer', { name: 'Rennzeit' })).toBeVisible();
    await expect(kachel(page, 'Ben')).toContainText('✓'); // nichts ging verloren
    await fenster(page).getByRole('button', { name: 'Schließen' }).click();

    // ohne Fenster: Kacheln antippen geht auch quer
    await kachel(page, 'Anna').scrollIntoViewIfNeeded();
    await kachel(page, 'Anna').click();
    await expect(kachel(page, 'Anna')).toContainText('✓');
    await expect(page.getByRole('timer', { name: 'Rennzeit' })).toContainText('01:0');

    // die Kamera ist quer ebenfalls nicht bedienbar – und läuft dort auch nicht
    await page.getByRole('button', { name: 'Kamera', exact: true }).first().click();
    await expect(fenster(page)).toContainText('Bitte hochkant halten');
    await expect(fenster(page)).toContainText('Nummerneingabe und Kamera gehen nur im Hochformat.');
    await expect(fenster(page).locator('video')).toHaveCount(0);

    await page.setViewportSize({ width: 390, height: 844 }); // wieder hochkant
    await expect(fenster(page)).not.toContainText('hochkant');
    await expect(fenster(page).locator('video')).toHaveCount(1);
    await zeigeCode(page, 'AR003');
    await expect(kachel(page, 'Cleo')).toContainText('✓');
  });
});

test.describe('Sichere Ränder: iPhone, App vom Home-Bildschirm', () => {
  test.skip(({ isMobile }) => !isMobile, 'nur am Smartphone');

  /** Der Rundgang durch alle Ansichten und Fenster; `pruefe` läuft an jeder Station. */
  async function rundgang(page: Page, pruefe: (wo: string) => Promise<void>, quer = false) {
    const zu = async (fensterName?: string) => {
      const f = fensterName ? page.getByRole('dialog', { name: fensterName }) : page.getByRole('dialog');
      await unverdeckt(f.getByRole('button', { name: 'Schließen' }).first());
      await f.getByRole('button', { name: 'Schließen' }).first().click();
      await expect(f).toHaveCount(0);
    };
    await start(page);
    await pruefe('Erster Start');
    await page.getByRole('button', { name: 'Proberennen starten' }).click();
    await pruefe('Proberennen: Format wählen');
    await page.getByRole('button', { name: 'Abbrechen' }).click();
    await page.getByRole('link', { name: 'Event anlegen' }).click();
    await pruefe('Assistent: Format');
    await page.getByRole('button', { name: /Regeln/ }).first().click();
    await pruefe('Fenster „So funktioniert’s“');
    await zu();
    await page.getByRole('radio', { name: /Pace Up/ }).click();
    await page.getByRole('button', { name: 'Weiter: Strecke & Regeln' }).click();
    await rundenSetzen(page, 2);
    await pruefe('Assistent: Strecke & Regeln');
    await page.getByRole('button', { name: 'Regeln anzeigen' }).click();
    await pruefe('Fenster „Regeln“ in Schritt 2');
    await zu();
    await page.getByRole('button', { name: /^Optionen/ }).click();
    await pruefe('Blatt „Optionen“');
    for (const s of ['Start-Countdown', 'Hinweis bei zu schnellen Zeiten']) await page.getByRole('dialog').getByRole('switch', { name: s }).click();
    await zu();
    await page.getByRole('button', { name: 'Weiter: Teilnehmer' }).click();
    for (const name of ['Anna', 'Ben', 'Cleo']) await trageEin(page, name);
    await pruefe('Assistent: Teilnehmer');
    await page.getByRole('button', { name: 'Mehrere hinzufügen' }).click();
    await pruefe('Fenster „Namensliste einfügen“');
    await page.getByRole('dialog').getByRole('button', { name: 'Abbrechen' }).click();
    await page.getByRole('button', { name: 'Weiter: Testlauf' }).click();
    await pruefe('Assistent: Testlauf');
    await page.getByRole('button', { name: 'Event speichern' }).click();
    await pruefe('Event fertig');
    await page.goto('/#/');
    await pruefe('Meine Events');
    await page.goto('/#/einstellungen');
    await pruefe('App-Einstellungen');
    await page.goto('/#/');
    await page.getByRole('link', { name: /Zum Start/ }).first().click();
    await pruefe('Rennen bereit');
    await page.getByRole('button', { name: 'Regeln zeigen' }).click();
    await pruefe('Fenster „Regeln“ vor dem Start');
    await zu();
    await page.getByRole('button', { name: '+ Nachmeldung' }).click();
    await pruefe('Fenster „Nachmelden“');
    await zu();
    await starten(page);
    await page.clock.fastForward(200_000);
    await kachel(page, 'Anna').click();
    await pruefe('Race Control');
    if (!quer) {
      await page.getByRole('button', { name: 'Kamera', exact: true }).click();
      await zeigeCode(page, 'AR002');
      await expect(page.getByRole('dialog').getByRole('status')).toContainText('Ben');
      await pruefe('Zieleingabe: Kamera');
      await page.getByRole('dialog').getByRole('tab', { name: '123 Nummer' }).click();
      await pruefe('Zieleingabe: Nummer');
      await zu('Zieleingabe');
    } else {
      await page.getByRole('button', { name: /Startnummer/ }).first().click();
      await pruefe('Zieleingabe quer: „hochkant halten“');
      await zu('Zieleingabe');
      await kachel(page, 'Ben').click();
    }
    await aktion(page, 'Rennen beenden');
    await pruefe('Rückfrage „Rennen beenden“');
    await page.getByRole('alertdialog').getByRole('button', { name: /Abbrechen|Weiterlaufen|Zurück/ }).click();
    await aktion(page, 'Korrekturmodus');
    await pruefe('Korrekturmodus');
    await page.getByRole('button', { name: 'Korrekturmodus beenden' }).click();
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Leaderboard' }).click();
    await pruefe('Leaderboard');
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Race Control' }).click();
    await page.clock.fastForward(20_000);
    await kachel(page, 'Cleo').click();
    await pruefe('Pause zwischen den Runden');
    await starten(page);
    for (const name of ['Anna', 'Ben', 'Cleo']) { await page.clock.fastForward(60_000); await kachel(page, name).click(); }
    await pruefe('Rennen beendet');
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await pruefe('Siegerehrung');
    await page.getByRole('button', { name: /Endstand/ }).click();
    await pruefe('Endstand');
    await page.getByRole('button', { name: /Anna/ }).first().click();
    await pruefe('Fenster „Läufer-Details“');
    await zu();
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    await pruefe('Urkunden drucken');
    await page.goto(page.url().replace(/\/urkunden.*$/, '/einstellungen'));
    await expect(page.getByLabel('Eventname')).toBeVisible();
    await pruefe('Event-Einstellungen');
    await page.getByRole('link', { name: 'Startnummern drucken', exact: true }).click();
    await pruefe('Startnummern drucken');
  }

  /** Prüfung an jeder Station. Mit RAND_BILDER=<Ordner> entsteht je Station ein Bild (zum Nachsehen bei einem Fehler). */
  const station = (page: Page, lage: string) => async (wo: string) => {
    await innerhalbDerRaender(page, wo);
    await expect.soft.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), { message: wo + ': ragt seitlich über den Bildschirm' }).toBeLessThanOrEqual(0);
    if (process.env.RAND_BILDER) await page.screenshot({ path: `${process.env.RAND_BILDER}/${lage}-${wo.replace(/[^a-zA-Z0-9äöüÄÖÜ]+/g, '-')}.png` });
  };

  test('hochkant mit Statusleiste und Home-Balken: In jeder Ansicht und jedem Fenster liegt nichts im Rand, jedes Fenster lässt sich schließen', async ({ page }) => {
    test.setTimeout(90_000);
    await setzeRaender(page, { oben: 59, unten: 34 });
    await merkeKamera(page);
    await page.clock.install();
    await rundgang(page, station(page, 'hoch'));
  });

  test('quer mit Notch an der Seite: dasselbe', async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 844, height: 390 });
    await setzeRaender(page, { links: 59, rechts: 59, unten: 21 });
    await merkeKamera(page);
    await page.clock.install();
    await rundgang(page, station(page, 'quer'), true);
  });
});

test.describe('Event-Einstellungen', () => {
  const liste = (page: Page) => page.getByRole('list', { name: 'Teilnehmerliste' }).getByRole('listitem');
  const namen = (page: Page) => liste(page).getByRole('textbox', { name: /^Name von/ }).evaluateAll(felder => felder.map(f => (f as HTMLInputElement).value));
  const nummern = (page: Page) => liste(page).getByRole('textbox', { name: /^Startnummer von/ }).evaluateAll(felder => felder.map(f => (f as HTMLInputElement).value));
  const anpassen = (page: Page) => page.getByRole('switch', { name: 'Startnummern beim Verschieben anpassen' });
  const frage = (page: Page) => page.getByRole('alertdialog', { name: 'Startnummern ändern sich.' });

  test('Datum und Start bleiben in der Kachel (Safari gibt diesen Feldern sonst eine eigene Breite)', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Clara', 'Stefan'] });
    await zumEvent(page, 'Lauftreff-Abend');
    for (const name of ['Datum', 'Start']) {
      const feld = page.getByLabel(name, { exact: true });
      const lage = await feld.evaluate(el => {
        const f = el.getBoundingClientRect(), k = el.closest('.ee-abschnitt')!.getBoundingClientRect(), st = getComputedStyle(el);
        return { rechtsFrei: k.right - f.right, linksFrei: f.left - k.left, aussehen: st.appearance, mindestens: st.minWidth, hoechstens: st.maxWidth };
      });
      expect(lage.rechtsFrei, name + ': Abstand zum rechten Rand der Kachel').toBeGreaterThanOrEqual(12);
      expect(lage.linksFrei, name).toBeGreaterThanOrEqual(12);
      // das eigene Aussehen des Geräts ist abgeschaltet, die Breite kommt allein von der Kachel
      expect(lage, name).toMatchObject({ aussehen: 'none', mindestens: '0px', hoechstens: '100%' });
    }
    await pruefeAnsicht(page);
  });

  test('Teilnehmer vor dem Start: verschieben am Griff; die App fragt nur, wenn Startnummern schon gedruckt sind, und dann einmal je Besuch der Liste', async ({ page }) => {
    await page.addInitScript(() => { window.print = () => { window.dispatchEvent(new Event('beforeprint')); }; });
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await zumEvent(page, 'Lauftreff-Abend');
    await expect(anpassen(page)).toBeChecked();
    const hoch = async (name: string) => { await page.getByRole('button', { name: `${name} verschieben` }).focus(); await page.keyboard.press('ArrowUp'); };

    // noch nichts gedruckt: verschieben ohne Rückfrage (Teilpaket 2.17 Nr. 11); die Nummern laufen wieder von oben nach unten durch
    await hoch('Cleo');
    await expect.poll(() => namen(page)).toEqual(['Anna', 'Cleo', 'Ben']);
    await expect.poll(() => nummern(page)).toEqual(['001', '002', '003']);
    await expect(frage(page)).toHaveCount(0);

    // Schalter aus: jede Person behält beim Verschieben ihre Nummer
    await anpassen(page).click();
    await expect(anpassen(page)).not.toBeChecked();
    await hoch('Ben');
    await expect.poll(() => namen(page)).toEqual(['Anna', 'Ben', 'Cleo']);
    await expect.poll(() => nummern(page)).toEqual(['001', '003', '002']);
    await expect(page.getByRole('button', { name: 'Ben verschieben' })).toBeFocused();
    // Schalter wieder ein: ebenfalls ohne Rückfrage, solange nichts gedruckt ist
    await anpassen(page).click();
    await expect(anpassen(page)).toBeChecked();
    await expect(frage(page)).toHaveCount(0);
    await hoch('Cleo');
    await expect.poll(() => namen(page)).toEqual(['Anna', 'Cleo', 'Ben']);
    await expect.poll(() => nummern(page)).toEqual(['001', '002', '003']);

    // Startnummern drucken – ab jetzt warnt die Teilnehmerliste, bevor sich Nummern ändern
    await page.getByRole('link', { name: 'Startnummern drucken' }).click();
    await page.getByRole('button', { name: /^Alle 3 Startnummern/ }).click();
    await page.waitForTimeout(300);
    await page.goBack();
    await expect(page.getByLabel('Eventname')).toHaveValue('Lauftreff-Abend');
    await hoch('Ben');
    await expect(frage(page)).toContainText('Schon gedruckte Startnummern müssen neu gedruckt werden.');
    await expect(frage(page).getByRole('button', { name: 'Ändern' })).toHaveCount(0);
    await pruefeAnsicht(page);
    // „Abbrechen“ lässt alles, wie es ist
    await frage(page).getByRole('button', { name: 'Abbrechen' }).click();
    expect(await namen(page)).toEqual(['Anna', 'Cleo', 'Ben']);
    // „Verschieben“: Die Reihenfolge wechselt, die Nummern laufen wieder von oben nach unten durch
    await hoch('Ben');
    await frage(page).getByRole('button', { name: 'Verschieben' }).click();
    await expect.poll(() => namen(page)).toEqual(['Anna', 'Ben', 'Cleo']);
    await expect.poll(() => nummern(page)).toEqual(['001', '002', '003']);
    // einmal je Besuch der Liste: Das nächste Verschieben fragt nicht noch einmal
    await hoch('Cleo');
    await expect.poll(() => namen(page)).toEqual(['Anna', 'Cleo', 'Ben']);
    await expect(frage(page)).toHaveCount(0);

    // der Schalter fragt jetzt, bevor er die Nummern neu durchzählt
    await anpassen(page).click();
    await expect(anpassen(page)).not.toBeChecked();
    await anpassen(page).click();
    await frage(page).getByRole('button', { name: 'Abbrechen' }).click();
    await expect(anpassen(page)).not.toBeChecked();
    await anpassen(page).click();
    await frage(page).getByRole('button', { name: 'Ändern' }).click();
    await expect(anpassen(page)).toBeChecked();

    // eine von Hand gesetzte Nummer bleibt beim Verschieben
    await page.getByRole('textbox', { name: 'Startnummer von Anna' }).fill('40');
    await page.getByRole('textbox', { name: 'Startnummer von Anna' }).press('Enter');
    await expect(page.getByRole('textbox', { name: 'Startnummer von Anna' })).toHaveValue('040');
    await pruefeAnsicht(page);
    // neuer Besuch der Liste: Die App fragt wieder
    await neuLaden(page);
    await expect.poll(() => namen(page)).toEqual(['Anna', 'Cleo', 'Ben']);
    await expect(anpassen(page)).toBeChecked();
    await hoch('Ben');
    await expect(frage(page).getByRole('button', { name: 'Verschieben' })).toBeVisible();
  });

  test('Teilnehmer vor dem Start: ziehen mit Finger oder Maus; hinzufügen, Namensliste und entfernen wie im Assistenten', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    await zumEvent(page, 'Lauftreff-Abend');
    const griff = page.getByRole('button', { name: 'Dana verschieben' });
    await griff.scrollIntoViewIfNeeded();
    const von = (await griff.boundingBox())!;
    const hoehe = (await liste(page).nth(0).boundingBox())!.height;
    await griff.dispatchEvent('pointerdown', { pointerId: 1, pointerType: 'touch', button: 0, clientX: von.x + von.width / 2, clientY: von.y + von.height / 2, bubbles: true });
    await griff.dispatchEvent('pointermove', { pointerId: 1, pointerType: 'touch', clientX: von.x + von.width / 2, clientY: von.y + von.height / 2 - 2 * hoehe, bubbles: true });
    await expect(page.locator('.ee-zeile.gezogen')).toHaveCount(1);
    await griff.dispatchEvent('pointerup', { pointerId: 1, pointerType: 'touch', bubbles: true });
    await expect.poll(() => namen(page)).toEqual(['Anna', 'Dana', 'Ben', 'Cleo']);
    await expect(frage(page)).toHaveCount(0); // nichts gedruckt: keine Rückfrage
    await expect.poll(() => nummern(page)).toEqual(['001', '002', '003', '004']);

    await page.getByLabel('Neue Person').fill('Emil');
    await page.getByLabel('Neue Person').press('Enter');
    await page.getByRole('button', { name: '+ Mehrere hinzufügen' }).click();
    await page.getByRole('dialog').getByRole('textbox').fill('Finn\nGreta');
    await page.getByRole('dialog').getByRole('button', { name: /2 .*hinzufügen/ }).click();
    await page.getByRole('button', { name: 'Ben entfernen' }).click();
    await expect.poll(() => namen(page)).toEqual(['Anna', 'Dana', 'Cleo', 'Emil', 'Finn', 'Greta']);
    await expect(frage(page)).toHaveCount(0); // hinzufügen und entfernen verschieben keine vorhandenen Nummern
    await expect.poll(() => nummern(page)).toEqual(['001', '002', '004', '005', '006', '007']);
    await pruefeAnsicht(page);
  });

  test('nach dem Start wie bisher: kein Griff, kein Schalter zum Anpassen', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await starten(page);
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
    await expect(page.getByRole('textbox', { name: 'Name von Anna' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Anna verschieben' })).toHaveCount(0);
    await expect(anpassen(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Anna entfernen' })).toBeDisabled();
  });
});

test.describe('Zurück-Wege: Jede Ansicht unterhalb von „Meine Events“ hat oben links einen Weg eine Ebene zurück', () => {
  /** sichtbar, oben links und groß genug zum Antippen */
  async function obenLinks(ziel: Locator, wo: string) {
    await expect(ziel, wo).toBeVisible();
    const r = await ziel.evaluate(el => { const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, hoehe: b.height }; });
    expect(r.x, wo + ': links').toBeLessThan(ziel.page().viewportSize()!.width / 3);
    expect(r.y, wo + ': oben').toBeLessThan(240);
  }
  const zuMeineEvents = (page: Page) => page.getByRole('link', { name: 'Zurück zu „Meine Events“' });
  const eventLeiste = (page: Page) => page.getByRole('link', { name: 'Zu Meine Events' });

  test('Assistent, Event fertig, Event mit seinen drei Reitern, Druckseiten, App-Einstellungen und Proberennen', async ({ page }) => {
    await start(page);
    await page.getByRole('link', { name: 'Event anlegen' }).click();
    await obenLinks(zuMeineEvents(page), 'Assistent, Schritt 1');
    await expect(zuMeineEvents(page)).toContainText('‹');
    await page.goto('/#/');
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await obenLinks(zuMeineEvents(page), 'Event fertig');

    // „Startnummern drucken“ aus „Event fertig“: zurück dorthin, nicht über die Startseite
    await page.getByRole('link', { name: 'Startnummern drucken' }).click();
    await expect(page.getByRole('img', { name: 'Startnummern drucken' })).toBeVisible();
    await obenLinks(page.getByRole('link', { name: '‹ Zurück' }), 'Startnummern aus „Event fertig“');
    await page.getByRole('link', { name: '‹ Zurück' }).click();
    await expect(page.getByRole('heading', { name: 'Dein Rennen steht!' })).toBeVisible();

    // das Event: „‹ Name“ führt zu „Meine Events“, die Reiter wechseln zwischen den drei Ansichten
    await page.getByRole('link', { name: /Zum Start/ }).click();
    for (const reiter of ['Leaderboard', 'Einstellungen', 'Race Control']) {
      await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: reiter }).click();
      await obenLinks(eventLeiste(page), reiter);
      await expect(eventLeiste(page)).toContainText('‹ Lauftreff-Abend');
    }

    // Druckseiten aus den Einstellungen: „‹ Einstellungen“
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
    for (const seite of ['Startnummern drucken', 'Urkunden drucken']) {
      await page.locator('.ee-druck').getByRole('link', { name: new RegExp(seite.split(' ')[0]!) }).click();
      await obenLinks(page.getByRole('link', { name: '‹ Einstellungen' }), seite);
      await pruefeAnsicht(page);
      await page.getByRole('link', { name: '‹ Einstellungen' }).click();
      await expect(page.getByLabel('Eventname')).toHaveValue('Lauftreff-Abend');
    }
    // direkt geöffnet (neu geladen): der feste Weg zu den Einstellungen des Events
    await page.locator('.ee-druck').getByRole('link', { name: /Startnummern/ }).click();
    await neuLaden(page);
    await page.getByRole('link', { name: '‹ Einstellungen' }).click();
    await expect(page.getByLabel('Eventname')).toHaveValue('Lauftreff-Abend');

    // aus „Meine Events“ zu den Startnummern: zurück zu „Meine Events“
    await page.getByRole('link', { name: 'Zu Meine Events' }).click();
    await page.getByRole('link', { name: 'Startnummern drucken' }).first().click();
    await obenLinks(page.getByRole('link', { name: '‹ Meine Events' }), 'Startnummern aus „Meine Events“');
    await page.getByRole('link', { name: '‹ Meine Events' }).click();
    await expect(page.getByRole('heading', { name: 'Alle Events' })).toBeVisible();

    await page.getByRole('link', { name: 'App-Einstellungen' }).click();
    await obenLinks(zuMeineEvents(page), 'App-Einstellungen');
    await zuMeineEvents(page).click();

    await page.getByRole('button', { name: /Proberennen/ }).first().click();
    await page.getByRole('alertdialog', { name: 'Proberennen' }).getByRole('button', { name: /Classic Race/ }).click();
    await obenLinks(eventLeiste(page), 'Proberennen');
  });

  test('nach dem Rennen: Endstand „‹ Siegerehrung“, Urkunden zurück ins Leaderboard, Läufer-Details mit ✕', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben'] });
    await starten(page);
    for (const name of ['Anna', 'Ben']) await kachel(page, name).click();
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Leaderboard' }).click();
    await expect(page.getByRole('list', { name: 'Podest' })).toBeVisible();
    await page.getByRole('button', { name: /Endstand/ }).click();
    const zurSiegerehrung = page.getByRole('button', { name: '‹ Siegerehrung' });
    await obenLinks(zurSiegerehrung, 'Endstand');
    await pruefeAnsicht(page);

    // Läufer-Details sind ein Fenster: Es schließt mit ✕ und man steht wieder im Endstand
    await page.getByRole('button', { name: /Anna/ }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Schließen' }).click();
    await expect(zurSiegerehrung).toBeVisible();

    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    await obenLinks(page.getByRole('link', { name: '‹ Leaderboard' }), 'Urkunden aus dem Leaderboard');
    await page.getByRole('link', { name: '‹ Leaderboard' }).click();
    await expect(page.getByRole('list', { name: 'Podest' })).toBeVisible(); // das Leaderboard beginnt nach dem Ende mit der Siegerehrung
    await page.getByRole('button', { name: /Endstand/ }).click();
    await zurSiegerehrung.click();
    await expect(page.getByRole('list', { name: 'Podest' })).toBeVisible();
  });
});

test.describe('„Start zurücknehmen“', () => {
  const symbol = (page: Page) => page.getByRole('button', { name: 'Start zurücknehmen' });
  const frage = (page: Page) => page.getByRole('alertdialog', { name: 'Start zurücknehmen?' });

  test('kleines Symbol im Kasten mit der Zeit, nur in den ersten 30 Sekunden; mit Rückfrage', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await expect(symbol(page)).toHaveCount(0); // vor dem Start gibt es nichts zurückzunehmen
    await starten(page);
    await page.clock.fastForward(5_000);
    await expect(symbol(page)).toBeVisible();
    // im Kasten mit der laufenden Zeit, oben rechts, links neben ⇄ (wo ⇄ zu sehen ist)
    const lage = await page.evaluate(() => {
      const r = (el: Element | null) => { const b = el!.getBoundingClientRect(); return { links: b.left, rechts: b.right, oben: b.top, unten: b.bottom, breite: b.width }; };
      const seite = document.querySelector('.rc-seite')!;
      return { kasten: r(document.querySelector('.rc-uhr')), symbol: r(document.querySelector('.rc-start-zurueck')), seite: getComputedStyle(seite).display === 'none' ? null : r(seite), zeit: r(document.querySelector('.rc-zeit')), stand: r(document.querySelector('.rc-stand')), zeichen: r(document.querySelector('.rc-start-zurueck svg')) };
    });
    expect(lage.symbol.links).toBeGreaterThanOrEqual(lage.kasten.links);
    expect(lage.symbol.rechts).toBeLessThanOrEqual(lage.kasten.rechts);
    expect(lage.symbol.oben).toBeGreaterThanOrEqual(lage.kasten.oben);
    expect(lage.symbol.breite).toBeLessThanOrEqual(48); // klein
    // es verdeckt weder die Zeit noch den Stand daneben
    for (const anderes of [lage.zeit, lage.stand]) {
      const z = lage.zeichen; // das sichtbare Zeichen; die Tippfläche darum ist größer
      const ueberlappt = z.links < anderes.rechts && anderes.links < z.rechts && z.oben < anderes.unten && anderes.oben < z.unten;
      expect(ueberlappt).toBe(false);
    }
    if (lage.seite) expect(lage.symbol.rechts).toBeLessThanOrEqual(lage.seite.links + 1);
    await pruefeAnsicht(page);

    // Rückfrage: „Abbrechen“ lässt das Rennen laufen
    await symbol(page).click();
    await expect(frage(page)).toContainText('Die Zeit wird gelöscht.');
    await frage(page).getByRole('button', { name: 'Abbrechen' }).click();
    await expect(page.getByRole('timer', { name: 'Rennzeit' })).toBeVisible();

    await symbol(page).click();
    await frage(page).getByRole('button', { name: 'Start zurücknehmen' }).click();
    await expect(page.getByText('Start zurückgenommen')).toBeVisible();
    await expect(page.getByRole('button', { name: /Starten/ })).toBeVisible(); // wieder „Rennen bereit“

    // neu gestartet: nach 30 Sekunden ist das Symbol weg
    await starten(page);
    await page.clock.fastForward(29_000);
    await expect(symbol(page)).toBeVisible();
    await page.clock.fastForward(2_000);
    await expect(symbol(page)).toHaveCount(0);
    await expect(page.getByRole('timer', { name: 'Rennzeit' })).toContainText('00:31');
  });

  test('sobald jemand im Ziel erfasst ist, verschwindet das Symbol – auch in den ersten 30 Sekunden', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await starten(page);
    await page.clock.fastForward(8_000);
    await expect(symbol(page)).toBeVisible();
    await kachel(page, 'Ben').click();
    await expect(kachel(page, 'Ben')).toContainText('✓');
    await expect(symbol(page)).toHaveCount(0);
  });
});

test.describe('Aussehen nach Prüfpunkt C', () => {
  const rgb = (hex: string) => `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;
  /** Kontrast zweier Farben nach WCAG */
  const kontrast = (a: string, b: string) => {
    const hell = (farbe: string) => {
      const [r, g, b2] = farbe.match(/[\d.]+/g)!.slice(0, 3).map(n => { const c = Number(n) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b2!;
    };
    const [x, y] = [hell(a), hell(b)].sort((p, q) => q - p);
    return (x! + 0.05) / (y! + 0.05);
  };

  test('Race Control: Die Zahlen auf den Kacheln sind eine Stufe leichter (600); ihre Größe richtet sich seit 2.9 nach der Kachel', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben'] });
    await starten(page);
    const nr = kachel(page, 'Anna').locator('.nr');
    await expect(nr).toHaveCSS('font-weight', '600');
    // zwei Läufer: die größte Kachel (220 px) mit der größten Nummer; auf dem Smartphone feste 38 px
    await expect(nr).toHaveCSS('font-size', page.viewportSize()!.width <= 640 ? '38px' : '76px');
    // die Schrift in dieser Stärke liegt auf dem Gerät (offline), sie wird nicht nachgebaut
    await expect.poll(() => page.evaluate(() => document.fonts.check('600 46px "Barlow Condensed"'))).toBe(true);
  });

  test('Sonnenmodus: Grund in Papierweiß #FAFAF8 (seit 2.15), Kacheln reinweiß mit kräftigerer, neutraler Linie #B8B8B3 (unterwegs), Text #111112 mit Kontrast über 7:1', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben'] });
    await starten(page);
    await expect(kachel(page, 'Anna')).toBeVisible();
    await page.evaluate(() => { document.documentElement.dataset.thema = 'sonne'; });
    const farben = await page.evaluate(() => {
      const st = (auswahl: string) => getComputedStyle(document.querySelector(auswahl)!);
      const k = st('.rc-kachel');
      return {
        grund: st('.el').backgroundColor, text: st('.el').color,
        kachel: k.backgroundColor, linie: k.borderTopColor, linienbreite: k.borderTopWidth, kachelText: k.color,
        kasten: st('.rc-uhr').backgroundColor, stand: st('.rc-kachel .stand').color
      };
    });
    expect(farben).toMatchObject({ grund: rgb('#FAFAF8'), text: rgb('#111112'), kachel: rgb('#FFFFFF'), linie: rgb('#B8B8B3'), linienbreite: '1px', kachelText: rgb('#111112'), kasten: rgb('#FFFFFF') });
    expect(kontrast(farben.text, farben.grund)).toBeGreaterThanOrEqual(7);
    expect(kontrast(farben.kachelText, farben.kachel)).toBeGreaterThanOrEqual(7);
    expect(kontrast(farben.stand, farben.kachel), 'Beschriftung auf der Kachel').toBeGreaterThanOrEqual(7);
    // Akzent seit 2.15 dasselbe Orange wie im dunklen Modus
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--akzent').trim().toUpperCase())).toBe('#FF5A2C');
    await pruefeAnsicht(page);
  });

  test('Meine Events: Kachel „Kostenlose Beta“ mit kleinem Label „BETA“, einem Satz und „Feedback senden“ als dezentem Knopf', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna'] });
    await page.goto('/#/');
    const karte = page.getByRole('region', { name: 'Kostenlose Beta' });
    await expect(karte.locator('.me-seite-marke')).toHaveText('Beta');
    await expect(karte.locator('.me-seite-marke')).toHaveCSS('text-transform', 'uppercase');
    await expect(karte.getByRole('heading', { name: 'Alles ist freigeschaltet' })).toBeVisible();
    const text = (await karte.locator('.me-seite-text').innerText()).trim();
    expect(text.split(/[.!?](\s|$)/).filter(teil => teil.trim().length > 1), text).toHaveLength(1); // ein Satz
    // dezent: Umriss statt gefüllter Fläche, trotzdem groß genug zum Antippen
    const knopf = karte.getByRole('link', { name: 'Feedback senden' });
    await expect(knopf).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    expect((await knopf.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(karte.getByRole('button', { name: 'Proberennen starten' })).toBeVisible();
    await pruefeAnsicht(page);
  });
});

test.describe('Leaderboard während des Rennens (wie App 2.1)', () => {
  const leaderboard = (page: Page) => page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Leaderboard' }).click();
  const zeile = (page: Page, name: string) => page.locator('.lb-zeile').filter({ hasText: name });
  const farbe = (ort: Locator) => ort.evaluate(el => getComputedStyle(el).color);
  const GOLD = 'rgb(241, 197, 78)', SILBER = 'rgb(169, 180, 194)', BRONZE = 'rgb(217, 162, 115)';

  test('Classic Race: Platz 1, 2 und 3 schon live in Gold, Silber und Bronze; wer noch läuft, bleibt grau', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Abendlauf', { teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    await starten(page);
    for (const name of ['Ben', 'Anna', 'Cleo']) { await page.clock.fastForward(30_000); await kachel(page, name).click(); }
    await leaderboard(page);
    await expect(zeile(page, 'Ben').locator('.lb-platz')).toHaveText('1');
    expect(await farbe(zeile(page, 'Ben').locator('.lb-platz'))).toBe(GOLD);
    expect(await farbe(zeile(page, 'Anna').locator('.lb-platz'))).toBe(SILBER);
    expect(await farbe(zeile(page, 'Cleo').locator('.lb-platz'))).toBe(BRONZE);
    expect([GOLD, SILBER, BRONZE]).not.toContain(await farbe(zeile(page, 'Dana').locator('.lb-platz')));
    await expect(page.locator('.lb-wechsel')).toHaveCount(0); // beim Classic Race keine Pfeile
    await pruefeAnsicht(page);
  });

  test('Pace Up: ab der zweiten Runde ▲ grün und ▼ rot gegenüber der Runde davor; im Sonnenmodus dunkler und gut lesbar', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Pace-Abend', { format: 'Pace Up', teilnehmer: ['Anna', 'Ben', 'Cleo'], aus: ['Start-Countdown', 'Hinweis bei zu schnellen Zeiten'], strecke: p => rundenSetzen(p, 3) });
    await starten(page);
    for (const [name, nach] of [['Anna', 60], ['Ben', 10], ['Cleo', 10]] as const) { await page.clock.fastForward(nach * 1000); await kachel(page, name).click(); }
    await expect(page.getByText('Runde 1 abgeschlossen')).toBeVisible();
    await leaderboard(page);
    await expect(zeile(page, 'Anna').locator('.lb-platz')).toHaveText('1');
    await expect(page.locator('.lb-wechsel')).toHaveCount(0); // nach der ersten Runde noch keine Pfeile
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Race Control' }).click();
    await starten(page);
    // Runde 2: Cleo 0:50 (schneller), Anna 0:55 (schneller), Ben 1:15 (nicht schneller → Strafe)
    for (const [name, nach] of [['Cleo', 50], ['Anna', 5], ['Ben', 20]] as const) { await page.clock.fastForward(nach * 1000); await kachel(page, name).click(); }
    await expect(page.getByText('Runde 2 abgeschlossen')).toBeVisible();
    await leaderboard(page);

    await expect(zeile(page, 'Cleo').locator('.lb-wechsel')).toHaveText('▲1');
    await expect(zeile(page, 'Cleo').getByRole('img', { name: '1 Platz gewonnen' })).toBeVisible();
    await expect(zeile(page, 'Ben').locator('.lb-wechsel')).toHaveText('▼1');
    await expect(zeile(page, 'Anna').locator('.lb-wechsel')).toHaveCount(0); // ohne Änderung nichts
    await expect(zeile(page, 'Anna').locator('.lb-platz')).toHaveText('1');
    await expect(zeile(page, 'Cleo').locator('.lb-platz')).toHaveText('2▲1');
    expect(await farbe(zeile(page, 'Anna').locator('.lb-platz'))).toBe(GOLD);
    expect(await farbe(zeile(page, 'Cleo').locator('.lb-platz'))).toBe(SILBER);
    expect(await farbe(zeile(page, 'Ben').locator('.lb-platz'))).toBe(BRONZE);
    const gruen = await farbe(zeile(page, 'Cleo').locator('.lb-wechsel'));
    const rot = await farbe(zeile(page, 'Ben').locator('.lb-wechsel'));
    const [rg, gg] = gruen.match(/\d+/g)!.map(Number);
    const [rr, gr] = rot.match(/\d+/g)!.map(Number);
    expect(gg!).toBeGreaterThan(rg!);
    expect(rr!).toBeGreaterThan(gr!);
    // die Pfeile passen in die Platzspalte, ohne die Zeile zu sprengen
    const kasten = await zeile(page, 'Cleo').evaluate(el => {
      const z = el.getBoundingClientRect(), p = el.querySelector('.lb-wechsel')!.getBoundingClientRect(), n = el.querySelector('.lb-name')!.getBoundingClientRect();
      return { innen: p.top >= z.top && p.bottom <= z.bottom, vorName: p.right <= n.left + 1 };
    });
    expect(kasten).toEqual({ innen: true, vorName: true });
    await pruefeAnsicht(page);

    // Runde 3 läuft: die Pfeile bleiben beim Stand nach Runde 2, auch wenn sich die vorläufige Reihenfolge ändert
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Race Control' }).click();
    await starten(page);
    await page.clock.fastForward(40_000);
    await kachel(page, 'Ben').click();
    await leaderboard(page);
    await expect(zeile(page, 'Ben').locator('.lb-platz')).toContainText('~1');
    await expect(zeile(page, 'Ben').locator('.lb-wechsel')).toHaveText('▼1');
    await expect(zeile(page, 'Cleo').locator('.lb-wechsel')).toHaveText('▲1');

    // Sonnenmodus: dunklere Farben mit gut lesbarem Kontrast
    await page.goto('/#/einstellungen');
    await page.getByRole('switch', { name: 'Sonnenmodus' }).click();
    await page.goBack();
    await page.getByRole('switch', { name: 'Vorläufige Plätze anzeigen' }).click(); // bestätigter Stand: Gold, Silber, Bronze
    await expect(zeile(page, 'Anna').locator('.lb-platz')).toHaveText('1');
    const kontrast = await page.evaluate(() => {
      const hell = (rgb: string) => rgb.match(/\d+/g)!.slice(0, 3).map(Number).map(v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
      const L = (rgb: string) => { const [r, g, b] = hell(rgb); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
      const k = (a: string, b: string) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
      const grund = getComputedStyle(document.querySelector('.lb-tafel')!).backgroundColor;
      return [...document.querySelectorAll<HTMLElement>('.lb-zeile:is(.erster, .zweiter, .dritter) .lb-platz, .lb-wechsel')].map(el => k(getComputedStyle(el).color, grund.startsWith('rgba(0, 0, 0, 0)') ? 'rgb(255, 255, 255)' : grund));
    });
    expect(kontrast.length).toBeGreaterThanOrEqual(5);
    for (const k of kontrast) expect(k).toBeGreaterThanOrEqual(4.5);
  });
});

test.describe('Endstand und „Alle Runden“: Platz 1 bis 3 in Gold, Silber und Bronze', () => {
  const zeile = (page: Page, name: string) => page.locator('.lb-zeile').filter({ hasText: name }).locator('.lb-platz');
  const farbe = (ort: Locator) => ort.evaluate(el => getComputedStyle(el).color);
  const GOLD = 'rgb(241, 197, 78)', SILBER = 'rgb(169, 180, 194)', BRONZE = 'rgb(217, 162, 115)';
  const pruefe = async (page: Page, reihe: [string, string][]) => {
    for (const [name, soll] of reihe) await expect.poll(() => farbe(zeile(page, name)), `${name}`).toBe(soll);
  };

  for (const format of ['Classic Race', 'Pace Up'] as const) {
    test(`${format}: dieselben Farben wie während des Rennens, auch bei Gleichstand; ab Platz 4 grau`, async ({ page }) => {
      await page.clock.install();
      const paceUp = format === 'Pace Up';
      await bisRennenBereit(page, 'Abendlauf', {
        ...(paceUp ? { format: 'Pace Up' as const } : {}), teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana', 'Emil'], aus: ['Start-Countdown', 'Hinweis bei zu schnellen Zeiten'],
        strecke: async p => { if (!paceUp) await p.getByRole('radio', { name: 'Feste Rundenzahl' }).click(); await rundenSetzen(p, 2); await gleichstandUeberspringen(p); }
      });
      for (let runde = 0; runde < 2; runde++) {
        if (paceUp || runde === 0) await starten(page); // Pace Up: jede Runde startet neu; Klassisch: ein Start für alle Runden
        await page.clock.fastForward(60_000 - runde * 5_000);
        // Ben und Cleo in derselben Sekunde: gleicher Platz 2
        for (const [name, nach] of [['Anna', 0], ['Ben', 4_000], ['Cleo', 0], ['Dana', 4_000], ['Emil', 4_000]] as const) {
          if (nach) await page.clock.fastForward(nach);
          if (name === 'Ben') await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 200);
          await kachel(page, name).click();
          if (name === 'Cleo') await page.clock.resume();
        }
      }
      if (!paceUp) await expect(page.getByRole('link', { name: 'Zur Siegerehrung' })).toBeVisible();
      await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Leaderboard' }).click();
      await page.getByRole('button', { name: 'Ganzen Endstand ansehen ›' }).click();
      await expect(zeile(page, 'Anna')).toHaveText('1');
      await expect(zeile(page, 'Ben')).toHaveText('2');
      await expect(zeile(page, 'Cleo')).toHaveText('2');
      const reihe: [string, string][] = [['Anna', GOLD], ['Ben', SILBER], ['Cleo', SILBER]];
      await pruefe(page, reihe);
      // „1, 1, 3“: nach zwei auf Platz 2 kommt Platz 4 – grau
      await expect(zeile(page, 'Dana')).toHaveText('4');
      expect([GOLD, SILBER, BRONZE]).not.toContain(await farbe(zeile(page, 'Dana')));
      await page.getByRole('radio', { name: 'Alle Runden' }).click();
      await expect(page.getByRole('radio', { name: 'Alle Runden' })).toBeChecked();
      await pruefe(page, reihe);
      expect([GOLD, SILBER, BRONZE]).not.toContain(await farbe(zeile(page, 'Dana')));
      await pruefeAnsicht(page);
    });
  }
});

test.describe('Silber und Bronze deutlicher; Endstand auf dem iPhone', () => {
  const zeile = (page: Page, name: string) => page.locator('.lb-zeile').filter({ hasText: name });
  const stil = (ort: Locator) => ort.evaluate(el => ({ farbe: getComputedStyle(el.querySelector('.lb-platz')!).color, flaeche: getComputedStyle(el).backgroundColor }));

  async function endstand(page: Page) {
    await page.clock.install();
    await bisRennenBereit(page, 'Pace-Abend', { format: 'Pace Up', teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana', 'Emilia-Sophie'], aus: ['Start-Countdown', 'Hinweis bei zu schnellen Zeiten'], strecke: p => rundenSetzen(p, 3) });
    for (const r of [0, 1, 2]) {
      await starten(page);
      for (const [name, nach] of [['Anna', 60 - r * 5], ['Ben', 10], ['Cleo', 10 + r * 15], ['Dana', 5], ['Emilia-Sophie', 5 + r * 30]] as const) { await page.clock.fastForward(nach * 1000); await kachel(page, name).click(); }
    }
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Leaderboard' }).click();
    await page.getByRole('button', { name: 'Ganzen Endstand ansehen ›' }).click();
    await expect(zeile(page, 'Anna').locator('.lb-platz')).toHaveText('1');
  }

  // Teilpaket 2.8: Auch die Zeile von Platz 1 wird nicht mehr eingefärbt – Gold, Silber und Bronze zeigen sich nur an der Platznummer.
  test('keine Zeile ist eingefärbt, auch Platz 1 nicht; Gold, Silber (#A9B4C2) und Bronze nur an der Platznummer – auch im Sonnenmodus', async ({ page }) => {
    await endstand(page);
    const OHNE = 'rgba(0, 0, 0, 0)';
    for (const ansicht of ['Endstand', 'Alle Runden'] as const) {
      await page.getByRole('radio', { name: ansicht }).click();
      const [eins, zwei, drei, vier] = await Promise.all(['Anna', 'Ben', 'Cleo', 'Dana'].map(n => stil(zeile(page, n))));
      expect([eins!.farbe, zwei!.farbe, drei!.farbe], ansicht).toEqual(['rgb(241, 197, 78)', 'rgb(169, 180, 194)', 'rgb(217, 162, 115)']);
      expect([eins!.flaeche, zwei!.flaeche, drei!.flaeche, vier!.flaeche], ansicht).toEqual([OHNE, OHNE, OHNE, OHNE]);
      // auch die beim Wischen feststehenden Zellen (Platz, Name) von Platz 1 sehen aus wie in jeder anderen Zeile
      const fest = (name: string) => zeile(page, name).locator('.lb-fest').first().evaluate(el => getComputedStyle(el).backgroundImage + ' ' + getComputedStyle(el).backgroundColor);
      expect(await fest('Anna'), ansicht).toBe(await fest('Dana'));
    }
    // die hervorgehobene Sieger-Karte im Endstand bleibt
    await page.getByRole('radio', { name: 'Endstand' }).click();
    await expect(page.locator('.lb-sieg')).toContainText('Anna');
    await page.evaluate(() => { document.documentElement.dataset.thema = 'sonne'; });
    const [eins, zwei, drei, vier] = await Promise.all(['Anna', 'Ben', 'Cleo', 'Dana'].map(n => stil(zeile(page, n))));
    expect([eins!.farbe, zwei!.farbe, drei!.farbe]).toEqual(['rgb(138, 95, 0)', 'rgb(91, 99, 109)', 'rgb(140, 74, 18)']);
    expect([eins!.flaeche, zwei!.flaeche, drei!.flaeche]).toEqual([vier!.flaeche, vier!.flaeche, vier!.flaeche]);
  });

  test('Endstand: alle Spalten ohne seitliches Wischen sichtbar; nichts verdeckt „Ergebnis teilen“', async ({ page }) => {
    await setzeRaender(page, { oben: 47, unten: 34 });
    await endstand(page);
    await page.getByRole('radio', { name: 'Endstand' }).click();
    const rollen = page.locator('.lb-rollen');
    expect(await rollen.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await expect(page.getByText('Wischen für mehr ›')).toHaveCount(0);
    // jede Zeile zeigt Laufzeit, Strafe, Präzision und Wertung – vollständig im Bild
    const breite = page.viewportSize()!.width;
    for (const name of ['Anna', 'Cleo', 'Emilia-Sophie']) {
      const z = zeile(page, name);
      // auf dem Smartphone stehen die Werte mit Namen unter dem Namen, sonst in eigenen Spalten
      if (breite <= 640) for (const teil of ['Zeit', 'Strafe', 'Präzision']) await expect(z).toContainText(teil);
      const rechts = await z.evaluate(el => Math.max(...[...el.querySelectorAll('*')].map(k => k.getBoundingClientRect().right)));
      expect(rechts, name).toBeLessThanOrEqual(breite);
    }
    await expect(zeile(page, 'Cleo')).toContainText('+1:50');
    await expect(page.locator('.lb-kopfzeile')).toContainText(/Wertung/i);
    if (breite > 640) for (const teil of ['Zeit', 'Strafe', 'Präzision']) await expect(page.locator('.lb-kopfzeile')).toContainText(teil);
    // „Ergebnis teilen“ ist an jeder Stelle selbst das oberste Element
    const knopf = page.getByRole('button', { name: 'Ergebnis teilen' });
    await knopf.scrollIntoViewIfNeeded();
    const frei = await knopf.evaluate(el => {
      const r = el.getBoundingClientRect();
      const punkte = [[0.5, 0.5], [0.1, 0.2], [0.9, 0.2], [0.1, 0.8], [0.9, 0.8]];
      return punkte.every(([x, y]) => { const oben = document.elementFromPoint(r.left + r.width * x!, r.top + r.height * y!); return !!oben && (oben === el || el.contains(oben)); });
    });
    expect(frei).toBe(true);
    await innerhalbDerRaender(page, 'Endstand');
    await pruefeAnsicht(page);
  });

  test('„Alle Runden“ breiter als der Bildschirm: „Wischen für mehr ›“, nach dem Wischen verschwindet der Hinweis', async ({ page }) => {
    await endstand(page);
    await page.getByRole('radio', { name: 'Alle Runden' }).click();
    const rollen = page.locator('.lb-rollen');
    const zuBreit = await rollen.evaluate(el => el.scrollWidth > el.clientWidth + 2);
    test.skip(!zuBreit, 'passt auf diesen Bildschirm ganz');
    await expect(page.getByText('Wischen für mehr ›')).toBeVisible();
    await rollen.evaluate(el => { el.scrollLeft = el.scrollWidth; });
    await expect(page.getByText('Wischen für mehr ›')).toHaveCount(0);
  });
});
