/*
  Browser-Tests zu Teilpaket 2.18 „Korrekturmodus: Personen statt gemischter Liste“ (design/AENDERUNGEN.md, Vorlagen in
  design/korrekturmodus/). Die einzelnen Korrekturen (Zeit ändern, umbuchen, löschen, nachtragen, Status) stehen in
  rennen.spec.ts; hier der Aufbau: Personenliste mit Stand, Kopfzeile, Karte mit allen Erfassungen, Verlauf.
  Beispiel wie in der Vorlage: Classic Race mit 3 Runden, Paul hat einen nicht gezählten Doppeltipp, Finn ist nicht
  angetreten. Nur erfundene Namen.
*/
import { test, expect } from './hilfen';
import type { Page } from '@playwright/test';
import { aktion, bisRennenBereit, kachel, korrektur, pruefeAnsicht, rundenSetzen, starten } from './hilfen';

async function beispiel(page: Page) {
  await page.clock.install();
  await bisRennenBereit(page, 'Bahnlauf', {
    teilnehmer: ['Mia', 'Noah', 'Lina', 'Paul', 'Ella', 'Finn'],
    strecke: async p => { await p.getByRole('radio', { name: 'Feste Rundenzahl' }).click(); await rundenSetzen(p, 3); }
  });
  await page.getByRole('button', { name: 'Finn: am Start' }).click(); // nicht angetreten
  await starten(page);
  const tippe = async (name: string, nachSek: number) => { await page.clock.fastForward(nachSek * 1000); await kachel(page, name).click(); };
  // Runde 1: Paul 02:05, Ella 02:08, Mia 02:10, Lina 02:40 · Runde 2: Noah (seine erste) 04:05, Paul 04:21 und 3 Sekunden später noch einmal
  await tippe('Paul', 125); await tippe('Ella', 3); await tippe('Mia', 2); await tippe('Lina', 30);
  await tippe('Noah', 85); await tippe('Paul', 16); await tippe('Paul', 3); await tippe('Ella', 2); await tippe('Mia', 4);
  // Paul ist nach 06:41 im Ziel
  await tippe('Paul', 131);
  await aktion(page, 'Korrekturmodus');
  await expect(page.getByText('Antippen öffnet jetzt die Korrektur.')).toBeVisible();
}
const breit = (page: Page) => (page.viewportSize()?.width ?? 0) > 640;

test.describe('Korrekturmodus · Personen', () => {
  test('eine Zeile je Person mit ihrem Stand; eine Zeile mit Suche, den vier Filtern und „Verlauf“', async ({ page }) => {
    await beispiel(page);
    const liste = korrektur.liste(page);
    await expect(liste.locator('.kr-zeile')).toHaveText([
      /01\s*Mia\s*unterwegs · Runde 3/, /02\s*Noah\s*unterwegs · Runde 2/, /03\s*Lina\s*unterwegs · Runde 2/,
      /04\s*Paul\s*✓ im Ziel · 06:41/, /05\s*Ella\s*unterwegs · Runde 3/, /06\s*Finn\s*nicht angetreten/
    ]);
    // „im Ziel“ in Erfolgsfarbe, die anderen leise
    const farbe = (name: string) => korrektur.person(page, name).locator('.kr-stand').evaluate(e => getComputedStyle(e).color);
    expect(await farbe('Paul')).not.toBe(await farbe('Mia'));
    expect(await farbe('Finn')).toBe(await farbe('Mia'));

    const filter = liste.locator('.rc-filterknopf');
    await expect(filter).toHaveText(['Alle 6', 'Unterwegs 4', 'Im Ziel 1', 'Raus 1']);
    const suche = (await liste.getByLabel('Name oder Nummer suchen').boundingBox())!;
    const verlauf = (await liste.getByRole('button', { name: 'Verlauf' }).boundingBox())!;
    const erster = (await filter.first().boundingBox())!;
    const mitte = (b: { y: number; height: number }) => b.y + b.height / 2;
    // Suche und „Verlauf“ stehen in einer Zeile; die Filter auf iPad und Desktop auch, auf dem Smartphone darunter
    expect(Math.abs(mitte(suche) - mitte(verlauf))).toBeLessThan(4);
    if (breit(page)) expect(Math.abs(mitte(erster) - mitte(verlauf))).toBeLessThan(4);
    else expect(erster.y).toBeGreaterThan(verlauf.y + verlauf.height - 1);
    await pruefeAnsicht(page);

    // Filter und Suche wirken auf die Personen
    await filter.nth(3).click();
    await expect(liste.locator('.kr-zeile')).toHaveText([/Finn/]);
    await filter.first().click();
    await liste.getByLabel('Name oder Nummer suchen').fill('04');
    await expect(liste.locator('.kr-zeile')).toHaveText([/Paul/]);
  });

  test('Person angetippt: alle ihre Erfassungen in zeitlicher Reihenfolge, die nicht gezählte gelb mit Grund; darunter nachtragen, Status, Namen entfernen', async ({ page }) => {
    await beispiel(page);
    await korrektur.waehle(page, 'Paul');
    const karte = korrektur.karte(page);
    await expect(karte).toContainText('Paul');
    await expect(karte.getByText('04 · im Ziel · 3 Runden · 06:41')).toBeVisible();
    await expect(karte).toContainText('Erfassungen · 4');
    await expect(korrektur.erfassungen(page)).toHaveText([
      /Runde 1\s*02:05\s*bei 02:05\s*Antippen/, /Runde 2\s*02:16\s*bei 04:21\s*Antippen/, /nicht gezählt\s*00:03\s*bei 04:24\s*Doppeltipp/, /Runde 3 · Ziel\s*02:20\s*bei 06:41\s*Antippen/
    ]);
    // der Grund ist ganz zu lesen, nichts wird abgeschnitten
    expect(await korrektur.erfassungen(page).locator('.kr-quelle').evaluateAll(l => l.every(e => e.scrollWidth <= e.clientWidth + 1))).toBe(true);
    await expect(korrektur.erfassungen(page).and(page.locator('[aria-expanded="true"]'))).toHaveCount(0);
    await pruefeAnsicht(page);

    await korrektur.erfassungen(page).nth(3).click();
    await expect(karte.getByLabel('Zeit dieser Runde')).toHaveValue('02:20');
    await expect(karte.getByRole('button', { name: 'Zeit speichern' })).toBeVisible();
    await expect(karte.getByRole('button', { name: 'Auf andere Person umbuchen' })).toHaveText('Umbuchen');
    await expect(karte.getByRole('button', { name: 'Zieleinlauf löschen' })).toHaveText('Löschen');
    await pruefeAnsicht(page);

    // „Trotzdem zählen“: Aus dem Doppeltipp wird eine gezählte Runde – Paul hätte damit eine zu viel, also meldet die App den Grund
    await korrektur.erfassungen(page).nth(2).click();
    await expect(karte.getByLabel('Zeit dieser Runde')).toHaveCount(0);
    await expect(karte.getByRole('button', { name: 'Trotzdem zählen' })).toBeVisible();

    // wer fertig ist, braucht kein Nachtragen und keine Aufgabe; „Namen entfernen“ steht unauffällig am Ende
    await expect(karte.getByRole('button', { name: 'Erfassung nachtragen' })).toHaveCount(0);
    await expect(karte.getByRole('button', { name: 'Namen entfernen' })).toBeVisible();

    // Mia ist unterwegs: nachtragen und „Status ändern“
    await korrektur.waehle(page, 'Mia');
    await expect(karte.getByText('01 · unterwegs · Runde 3')).toBeVisible();
    await expect(korrektur.erfassungen(page)).toHaveCount(2);
    await expect(karte.getByRole('button', { name: 'Erfassung nachtragen' })).toHaveAttribute('aria-expanded', 'false');
    await expect(karte).toContainText('Status ändern');
    await expect(karte.getByRole('button', { name: /Aufgabe eintragen/ })).toBeVisible();
    await karte.getByRole('button', { name: 'Erfassung nachtragen' }).click();
    await karte.getByLabel('Runde 3 nachtragen · Rennzeit beim Zieleinlauf').fill('6:50');
    await karte.getByRole('button', { name: 'Zeit nachtragen' }).click();
    await expect(page.getByText('Zeit für Mia nachgetragen')).toBeVisible();
    await expect(karte.getByText('01 · im Ziel · 3 Runden · 06:50')).toBeVisible();
    await expect(korrektur.erfassungen(page).last()).toHaveText(/Runde 3 · Ziel\s*02:20\s*bei 06:50\s*Korrektur/);
    await expect(korrektur.erfassungen(page).last()).toHaveAttribute('aria-expanded', 'true');

    // Finn: nicht angetreten, keine Erfassung – „Doch angetreten“ unter „Status ändern“
    await korrektur.waehle(page, 'Finn');
    await expect(karte).toContainText('Erfassungen · 0');
    await expect(karte.getByRole('button', { name: /Doch angetreten/ })).toBeVisible();
    await pruefeAnsicht(page);
  });
});

test.describe('Korrekturmodus · Verlauf', () => {
  test('alle Erfassungen der Reihe nach, das Neueste oben, nicht gezählte immer dabei; nur die Suche; „‹ Personen“ führt zurück', async ({ page }) => {
    await beispiel(page);
    await korrektur.liste(page).getByRole('button', { name: 'Verlauf' }).click();
    const verlauf = korrektur.verlauf(page);
    await expect(verlauf).toContainText('Verlauf 10 Erfassungen');
    await expect(verlauf.locator('.rc-filterknopf')).toHaveCount(0); // kein Filter
    const zeilen = verlauf.locator('.kr-zeile');
    await expect(zeilen).toHaveCount(10);
    // Classic Race mit mehreren Runden: Hauptwert ist die Rennzeit – die Liste ist nach der Uhr sortiert
    await expect(zeilen.first()).toHaveText(/Runde 3\s*04\s*Paul\s*06:41/);
    await expect(zeilen.nth(3)).toHaveText(/nicht gezählt\s*04\s*Paul\s*04:24/i);
    await expect(zeilen.nth(3)).toHaveClass(/ohne/);
    await expect(zeilen.last()).toHaveText(/Runde 1\s*04\s*Paul\s*02:05/);
    const zeiten = await zeilen.locator('.kr-zeit').allInnerTexts();
    expect([...zeiten].sort().reverse()).toEqual(zeiten);
    await pruefeAnsicht(page);

    await verlauf.getByLabel('Name oder Nummer suchen').fill('ella');
    await expect(zeilen).toHaveCount(2);
    await verlauf.getByLabel('Name oder Nummer suchen').fill('');

    // antippen öffnet die Karte für diese Erfassung
    await zeilen.first().click();
    const karte = korrektur.karte(page);
    await expect(karte.getByText('04 · Runde 3 · Ziel · bei 06:41 · per Antippen')).toBeVisible();
    await expect(karte.getByLabel('Zeit dieser Runde')).toHaveValue('02:20');
    await expect(karte.getByRole('button', { name: 'Auf andere Person umbuchen' })).toBeVisible();
    await expect(karte.getByRole('button', { name: 'Zieleinlauf löschen' })).toBeVisible();
    await korrektur.zu(page);

    // nicht gezählt: Hauptknopf „Trotzdem zählen“; „Alle Erfassungen von Paul“ wechselt zur Person
    await zeilen.nth(3).click();
    await expect(karte.getByText('04 · nicht gezählt · bei 04:24 · Doppeltipp')).toBeVisible();
    await expect(karte.getByRole('button', { name: 'Trotzdem zählen' })).toBeVisible();
    await pruefeAnsicht(page);
    await karte.getByRole('button', { name: /Alle Erfassungen von Paul/ }).click();
    await expect(korrektur.liste(page)).toBeVisible();
    await expect(karte).toContainText('Erfassungen · 4');
    // dieselbe Erfassung ist bei der Person offen
    await expect(korrektur.erfassungen(page).nth(2)).toHaveAttribute('aria-expanded', 'true');
    await expect(karte.getByRole('button', { name: 'Trotzdem zählen' })).toBeVisible();
    await korrektur.zu(page);

    // zurück über „‹ Personen“
    await korrektur.liste(page).getByRole('button', { name: 'Verlauf' }).click();
    await korrektur.verlauf(page).getByRole('button', { name: 'Personen' }).click();
    await expect(korrektur.liste(page).locator('.kr-zeile')).toHaveCount(6);
    await korrektur.beenden(page);
    await expect(kachel(page, 'Paul')).toContainText('✓ 06:41');
  });

  test('im Verlauf umbuchen: falsche Person angetippt – der Zieleinlauf wandert, der Verlauf bleibt offen', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await starten(page);
    await page.clock.fastForward(600_000);
    await kachel(page, 'Anna').click(); // im Ziel war aber Ben
    await aktion(page, 'Korrekturmodus');
    await korrektur.liste(page).getByRole('button', { name: 'Verlauf' }).click();
    const zeilen = korrektur.verlauf(page).locator('.kr-zeile');
    await expect(korrektur.verlauf(page)).toContainText('Verlauf 1 Erfassung');
    await zeilen.first().click();
    await korrektur.karte(page).getByRole('button', { name: 'Auf andere Person umbuchen' }).click();
    await page.getByRole('dialog', { name: 'Zieleinlauf von Anna umbuchen auf …' }).getByRole('button', { name: /Ben/ }).click();
    await expect(page.getByText('Zieleinlauf von Anna auf Ben umgebucht')).toBeVisible();
    await expect(korrektur.karte(page).getByText('02 · Ziel · per Antippen')).toBeVisible();
    await korrektur.zu(page);
    await expect(zeilen).toHaveText([/Ziel\s*02\s*Ben\s*10:00/]);
    // löschen: Die Karte schließt sich, der Verlauf ist leer
    await zeilen.first().click();
    await korrektur.karte(page).getByRole('button', { name: 'Zieleinlauf löschen' }).click();
    await expect(page.getByText('Zieleinlauf von Ben gelöscht')).toBeVisible();
    await expect(korrektur.verlauf(page)).toContainText('Noch keine Erfassung.');
    await expect(korrektur.karte(page).getByRole('button')).toHaveCount(0);
  });
});
