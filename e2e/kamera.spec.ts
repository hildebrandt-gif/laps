/*
  Browser-Tests für die Zieleingabe mit der Kamera (Paket 2.5). Das Kamerabild kommt im Test von einer
  Zeichenfläche, gelesen wird es vom echten QR-Leser der App. Ob die Kamera des iPads scharf stellt und wie schnell
  sie im Freien liest, zeigt nur der Gerätetest. Nur erfundene Namen.
*/
import { test, expect } from '@playwright/test';
import { bisRennenBereit, kachel, kamerasOffen, merkeKamera, merkeToene, pruefeAnsicht, starten, toene, toeneLeeren, zeigeCode } from './hilfen';

test.describe('Zieleingabe mit der Kamera', () => {
  test('liest einen Code nach dem anderen und bleibt offen; ein Code im Bild zählt nur einmal; unbekannter Code', async ({ page }) => {
    await merkeKamera(page);
    await merkeToene(page);
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    await starten(page);
    await page.clock.fastForward(60_000);
    await toeneLeeren(page);
    await page.getByRole('button', { name: 'Kamera', exact: true }).click();

    const fenster = page.getByRole('dialog', { name: 'Zieleingabe' });
    await expect(fenster.getByRole('tab', { name: 'Kamera' })).toHaveAttribute('aria-selected', 'true');
    await expect(fenster.getByText('QR-Code der Startnummer scannen').first()).toBeVisible();
    await expect.poll(() => kamerasOffen(page)).toBe(1);
    await pruefeAnsicht(page);

    await zeigeCode(page, 'LAPS002');
    await expect(fenster.getByRole('status')).toContainText('✓ 02 · Ben');
    await expect(fenster.getByRole('status')).toContainText(/erfasst um 01:0\d · Kamera bleibt offen/);
    await expect(kachel(page, 'Ben')).toContainText('✓');
    // Ben bleibt im Bild: Er wird nicht noch einmal gemeldet, es gibt keinen zweiten Ton.
    await page.waitForTimeout(600);
    expect(await toene(page)).toEqual(['ziel']);

    // der nächste Code, ohne Bestätigung dazwischen
    await zeigeCode(page, 'LAPS001');
    await expect(fenster.getByRole('status')).toContainText('✓ 01 · Anna');
    await expect(kachel(page, 'Anna')).toContainText('✓');

    await zeigeCode(page, 'https://example.org/irgendwas');
    await expect(fenster.getByRole('status')).toContainText('Unbekannter oder ungültiger QR-Code');
    expect(await toene(page)).toEqual(['ziel', 'ziel', 'hinweis']);

    // Wer schon im Ziel ist und später wieder ins Bild kommt, wird leise genannt: kein Ton, nichts wird gezählt.
    await zeigeCode(page, null);
    await page.waitForTimeout(500); // bis kein altes Kamerabild mehr unterwegs ist
    await page.clock.fastForward(20_000);
    await zeigeCode(page, 'LAPS002');
    await expect(fenster.getByRole('status')).toContainText('02 · Ben');
    await expect(fenster.getByRole('status')).toContainText('schon im Ziel · wird nicht noch einmal gezählt');
    expect(await toene(page)).toEqual(['ziel', 'ziel', 'hinweis']);
    await expect(page.getByText('2 von 4 im Ziel')).toBeVisible();

    // mit einem Tipp zur Nummerneingabe: Die Kamera wird freigegeben
    await fenster.getByRole('tab', { name: '123 Nummer' }).click();
    await expect(fenster).toContainText('Nummer eintippen');
    await expect.poll(() => kamerasOffen(page)).toBe(0);
    await fenster.getByRole('tab', { name: 'Kamera' }).click();
    await expect.poll(() => kamerasOffen(page)).toBe(1);
    await fenster.getByRole('button', { name: 'Schließen' }).click();
    await expect(fenster).toHaveCount(0);
    await expect.poll(() => kamerasOffen(page)).toBe(0);
  });

  test('gedrehte und schräge Codes werden gelesen: 90°, 180°, schräg, von der Seite – auch klein und leicht unscharf', async ({ page }) => {
    const lagen = [
      { drehung: 90 }, { drehung: 180 }, { drehung: 270 }, { drehung: 30 }, { drehung: 45 }, { drehung: 135 },
      { schraeg: 0.35 }, { drehung: 60, schraeg: 0.3 },
      // klein im Bild (etwa 5 Bildpunkte je Kästchen) und leicht unscharf wie bei einer echten Kamera
      { drehung: 45, kante: 150, unscharf: 0.8 }, { drehung: 90, kante: 150, unscharf: 0.8 }, { drehung: 200, schraeg: 0.2, kante: 170, unscharf: 0.8 }
    ];
    await merkeKamera(page);
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: lagen.map((_, i) => `Person${i + 1}`).concat('Zuletzt', 'Unterwegs') }); // eine Person bleibt unterwegs, sonst endet das Rennen
    await starten(page);
    await page.getByRole('button', { name: 'Kamera', exact: true }).click();
    const fenster = page.getByRole('dialog', { name: 'Zieleingabe' });
    // dezenter Rahmen aus vier Eckmarken und der Hinweis zur Ziellinie
    await expect(fenster.locator('.nf-rahmen i')).toHaveCount(4);
    await expect(fenster.getByText('Kamera nur auf die Ziellinie richten.')).toBeVisible();
    for (const [i, lage] of lagen.entries()) {
      const nr = String(i + 1).padStart(2, '0');
      await zeigeCode(page, `LAPS0${nr}`, lage);
      await expect(fenster.getByRole('status'), JSON.stringify(lage)).toContainText(`✓ ${nr} · Person${i + 1}`);
    }
    // bei einem erkannten Code leuchten die Eckmarken kurz grün auf und werden wieder weiß
    await zeigeCode(page, null);
    await expect(fenster.locator('.nf-rahmen.erkannt')).toHaveCount(0);
    await zeigeCode(page, 'LAPS012', { drehung: 20 });
    await expect(fenster.locator('.nf-rahmen.erkannt')).toHaveCount(1);
    await expect(fenster.locator('.nf-rahmen.erkannt')).toHaveCount(0);
    await pruefeAnsicht(page);
  });

  test('zu schnelle Zeit: Der Hinweis erscheint, die Kamera bleibt aktiv und liest weiter', async ({ page }) => {
    await merkeKamera(page);
    await page.clock.install();
    await bisRennenBereit(page, 'Pace-Abend', { format: 'Pace Up', teilnehmer: ['Anna', 'Ben', 'Cleo'], aus: ['Start-Countdown'] });
    await starten(page);
    await page.clock.fastForward(20_000); // eine Runde in 20 Sekunden schafft niemand
    await page.getByRole('button', { name: 'Kamera', exact: true }).click();
    const fenster = page.getByRole('dialog', { name: 'Zieleingabe' });

    await zeigeCode(page, 'LAPS003');
    await expect(fenster.getByRole('status')).toContainText('03 · Cleo');
    await expect(fenster.getByRole('status')).toContainText('noch nicht gezählt · siehe Hinweis');
    await expect(fenster.getByText('Kamera aktiv · weiter scannen')).toBeVisible();
    await expect(page.getByRole('status', { name: 'Offene Erfassung' })).toBeVisible();
    await expect(kachel(page, 'Cleo')).not.toContainText('✓');

    // weitere Scans sind jederzeit möglich
    await zeigeCode(page, 'LAPS001');
    await expect(fenster.getByRole('status')).toContainText('01 · Anna');
    await expect(page.getByText('2 offen').first()).toBeVisible();
    await pruefeAnsicht(page);
  });

  test('ohne Zugriff auf die Kamera: Erklärung und Knopf zur Nummerneingabe', async ({ page }) => {
    await merkeKamera(page, { verboten: true });
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben'] });
    await starten(page);
    await page.getByRole('button', { name: 'Kamera', exact: true }).click();
    const fenster = page.getByRole('dialog', { name: 'Zieleingabe' });
    await expect(fenster.getByRole('heading', { name: 'Kein Zugriff auf die Kamera' })).toBeVisible();
    await expect(fenster).toContainText('Zieleingabe per Antippen oder Startnummer');
    await pruefeAnsicht(page);
    await fenster.getByRole('button', { name: 'Zur Nummerneingabe' }).click();
    await expect(fenster.getByRole('tab', { name: '123 Nummer' })).toHaveAttribute('aria-selected', 'true');
    await fenster.getByRole('button', { name: 'Ziffer 1' }).click();
    await fenster.getByRole('button', { name: '✓ Anna im Ziel' }).click();
    await expect(kachel(page, 'Anna')).toContainText('✓');
  });
});

test.describe('Zieleingabe mit der Kamera: zurücknehmen', () => {
  test('falsche Person gescannt: direkt im Kamerafenster zurücknehmen, die Kamera bleibt offen', async ({ page }) => {
    await merkeKamera(page);
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await starten(page);
    await page.getByRole('button', { name: 'Kamera', exact: true }).click();
    const fenster = page.getByRole('dialog', { name: 'Zieleingabe' });
    await zeigeCode(page, 'LAPS002');
    await expect(fenster.getByRole('status')).toContainText('✓ 02 · Ben');
    await expect(kachel(page, 'Ben')).toContainText('✓');
    await zeigeCode(page, null);
    await fenster.getByRole('button', { name: 'Ben zurücknehmen' }).click();
    await expect(fenster.getByRole('status')).toContainText('Ben');
    await expect(fenster.getByRole('status')).toContainText('zurückgenommen');
    await expect(kachel(page, 'Ben')).not.toContainText('✓');
    await expect.poll(() => kamerasOffen(page)).toBe(1);
    await pruefeAnsicht(page);
    // die nächste Person wird ganz normal gelesen
    await zeigeCode(page, 'LAPS003');
    await expect(fenster.getByRole('status')).toContainText('✓ 03 · Cleo');
  });
});
