/*
  Wellenstart (Teilpaket 3.4b, Teil 2; design/AENDERUNGEN.md „Wellenstart und Einzelstart“, Vorlagen in design/startarten).
  Anlegen: „Wie wird gestartet?“, Spalte „Welle“, „Rennen bereit“ nennt die Startart.
  Race Control: die Uhr der zuletzt gestarteten Welle, wartende Kacheln (ein Tipp zählt nicht), „▸ Welle 2 starten“
  bzw. „Welle 2 startet in …“ mit „Jetzt starten“ und „Anhalten“, Starts in „Zuletzt“, Filter „Wartet“.
  Dazu: Netto-Zeit ab dem Start der eigenen Welle, Nachmeldung mit Welle, „Start verpasst“, Schätzlauf mit verdeckten Uhren.
*/
import { test, expect } from './hilfen';
import type { Page } from '@playwright/test';
import { aktion, bisRennenBereit, kachel, neuLaden, pruefeAnsicht, starten } from './hilfen';
import type { Aufbau } from './hilfen';

/** Das Feld der Vorlagen: je zwei Personen in den Wellen 1, 2 und 3. */
const FELD: [string, number][] = [['Mia', 1], ['Noah', 1], ['Lina', 2], ['Paul', 2], ['Ella', 3], ['Finn', 3]];
const reiter = (page: Page, name: 'Leaderboard' | 'Race Control' | 'Einstellungen') => page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name });
const uhr = (page: Page) => page.getByRole('timer', { name: 'Rennzeit' });
const naechsterStart = (page: Page, welle: number) => page.getByRole('timer', { name: `Welle ${welle} startet in` });
const starteWelle = (page: Page, welle: number) => page.getByRole('button', { name: `Welle ${welle} starten` });
const zuletzt = (page: Page) => page.locator('.rc-zuletzt');

/** Legt ein Rennen mit drei Wellen an und geht bis „Rennen bereit“. Die Uhr des Tests steht: Sie läuft nur, wenn der Test sie vorstellt. */
async function bereit(page: Page, { auto = false, format, strecke }: { auto?: boolean; format?: Aufbau['format']; strecke?: (page: Page) => Promise<void> } = {}) {
  await page.clock.install({ time: new Date('2026-12-04T17:00:00') });
  await bisRennenBereit(page, 'Wellenlauf', {
    format, teilnehmer: FELD.map(p => p[0]),
    strecke: async () => {
      if (strecke) await strecke(page);
      await page.getByRole('radio', { name: 'In Wellen' }).click();
      await expect(page.getByRole('radio', { name: 'In Wellen' })).toBeChecked();
      if (auto) await page.getByRole('radio', { name: 'Automatisch' }).click();
    },
    nachTeilnehmer: async () => {
      for (const [wer, welle] of FELD) if (welle > 1) await page.getByLabel(`Welle von ${wer}`).selectOption(String(welle));
      await expect(page.getByText('6 Teilnehmer · 3 Wellen')).toBeVisible();
    }
  });
  await page.clock.pauseAt(new Date('2026-12-04T18:00:00'));
}
const vor = (page: Page, sek: number) => page.clock.fastForward(sek * 1000);

test('Wellenstart von Hand: Welle für Welle starten, Wartende zählen nicht, jede Person bekommt ihre Netto-Zeit', async ({ page }) => {
  await bereit(page);
  // „Rennen bereit“ nennt die Startart; der Startknopf startet die erste Welle
  await expect(page.getByText('3 Wellen · von Hand')).toBeVisible();
  await expect(page.getByRole('button', { name: /Welle 1\s*Starten/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Lina: am Start/ })).toContainText('Welle 2');
  await starten(page);

  // Welle 1 läuft, die anderen warten gedimmt
  await expect(uhr(page)).toHaveText('00:00');
  await expect(page.getByText(/Classic Race · 5 km · Welle 1/i)).toBeVisible();
  await expect(kachel(page, 'Mia')).toContainText('unterwegs');
  await expect(kachel(page, 'Lina')).toContainText('Welle 2 · wartet');
  await expect(kachel(page, 'Ella')).toContainText('Welle 3 · wartet');
  await expect(page.getByText('2 Personen', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Wartet 4' })).toBeVisible();
  await pruefeAnsicht(page);

  // ein Tipp auf eine wartende Kachel zählt nicht
  await vor(page, 60);
  await kachel(page, 'Lina').click();
  await expect(page.getByText('Lina wartet noch: Welle 2 ist nicht gestartet.')).toBeVisible();
  await expect(kachel(page, 'Lina')).toContainText('Welle 2 · wartet');
  await expect(zuletzt(page)).not.toContainText('Lina');

  // Welle 2 startet nach 5 Minuten: Ihre Uhr steht groß, die von Welle 1 klein daneben
  await vor(page, 240);
  await starteWelle(page, 2).click();
  await expect(page.getByText('Welle 2 gestartet · 2 Personen')).toBeVisible();
  await expect(uhr(page)).toHaveText('00:00');
  await expect(page.getByRole('timer', { name: 'Welle 1: 05:00' })).toBeVisible();
  await expect(kachel(page, 'Mia')).toContainText('unterwegs · W1');
  await expect(kachel(page, 'Lina')).toContainText('unterwegs · W2');
  await expect(zuletzt(page).getByRole('button').first()).toContainText('Welle 2');

  // Lina kommt 20:00 nach ihrem Start ins Ziel, Mia 24:10 nach dem Start von Welle 1
  await vor(page, 1150);
  await kachel(page, 'Mia').click();
  await expect(kachel(page, 'Mia')).toContainText('24:10');
  await vor(page, 50);
  await kachel(page, 'Lina').click();
  await expect(kachel(page, 'Lina')).toContainText('20:00');

  // Starts stehen in „Zuletzt“: Welle 3 lässt sich zurücknehmen, Welle 2 mit einer Erfassung nicht mehr
  await starteWelle(page, 3).click();
  await expect(kachel(page, 'Ella')).toContainText('unterwegs · W3');
  await expect(starteWelle(page, 3)).toHaveCount(0);
  await page.getByRole('button', { name: 'Start von Welle 3 zurücknehmen' }).click();
  await expect(page.getByText('Start von Welle 3 zurückgenommen')).toBeVisible();
  await expect(kachel(page, 'Ella')).toContainText('Welle 3 · wartet');
  await page.getByRole('button', { name: 'Start von Welle 2 zurücknehmen' }).click();
  await expect(page.getByText('Welle 2 lässt sich nicht mehr zurücknehmen: Es gibt schon Erfassungen.')).toBeVisible();
  await expect(kachel(page, 'Paul')).toContainText('unterwegs · W2');

  // Leaderboard: nach Netto-Zeit, vorläufig; wer wartet, ist nicht „unterwegs“ und steht nicht in der Ziel-Leiste
  await reiter(page, 'Leaderboard').click();
  const tafel = page.getByRole('region', { name: 'Leaderboard' });
  const zeilen = tafel.getByRole('button');
  await expect(zeilen.nth(0)).toContainText('Lina');
  await expect(zeilen.nth(0)).toContainText('20:00');
  await expect(zeilen.nth(1)).toContainText('Mia');
  await expect(zeilen.filter({ hasText: 'Ella' })).toContainText('Welle 3 · wartet');
  await expect(page.getByText('vorläufig', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Zieleinlauf.*Ella|05 Ella/ })).toHaveCount(0);
  await pruefeAnsicht(page);

  // übersteht das Neuladen
  await neuLaden(page);
  await reiter(page, 'Race Control').click();
  await expect(kachel(page, 'Lina')).toContainText('20:00');
  await expect(kachel(page, 'Ella')).toContainText('Welle 3 · wartet');
  await expect(starteWelle(page, 3)).toBeVisible();
});

test('Wellenstart automatisch: Die nächste Welle zählt herunter und startet von selbst; „Anhalten“ und „Jetzt starten“', async ({ page }) => {
  await bereit(page, { auto: true });
  await expect(page.getByText('3 Wellen · alle 5 Minuten')).toBeVisible();
  await starten(page);
  await expect(naechsterStart(page, 2)).toHaveText('5:00');
  await vor(page, 268);
  await expect(naechsterStart(page, 2)).toHaveText('0:32');
  await expect(kachel(page, 'Lina')).toContainText('Welle 2 · in 0:32');
  await pruefeAnsicht(page);

  // zum geplanten Zeitpunkt startet Welle 2 von selbst – auf die Sekunde, auch wenn die App erst später hinsieht
  await vor(page, 40);
  await expect(kachel(page, 'Lina')).toContainText('unterwegs · W2');
  await expect(uhr(page)).toHaveText('00:08');
  await expect(naechsterStart(page, 3)).toHaveText('4:52');

  // „Anhalten“: Der nächste Start kommt von Hand, danach läuft der Plan weiter (hier ist keine Welle mehr übrig)
  await page.getByRole('button', { name: 'Anhalten', exact: true }).click();
  await expect(page.getByText('Welle 3 · angehalten')).toBeVisible();
  await vor(page, 600);
  await expect(kachel(page, 'Ella')).toContainText('Welle 3 · wartet');
  await starteWelle(page, 3).click();
  await expect(kachel(page, 'Ella')).toContainText('unterwegs · W3');
  await expect(starteWelle(page, 3)).toHaveCount(0);
});

test('Wellenstart automatisch: „Jetzt starten“ zieht den Start vor', async ({ page }) => {
  await bereit(page, { auto: true });
  await starten(page);
  await vor(page, 30);
  await page.getByRole('button', { name: 'Jetzt starten' }).click();
  await expect(kachel(page, 'Lina')).toContainText('unterwegs · W2');
  // die nächste Welle folgt im Abstand nach diesem Start
  await expect(naechsterStart(page, 3)).toHaveText('5:00');
});

test('Wellenstart: Nachmeldung mit Wahl der Welle, „Start verpasst“ und gesperrte Startart nach dem Start', async ({ page }) => {
  await bereit(page);
  await starten(page);
  await vor(page, 30);

  // Nachmeldung: vorgeschlagen ist die nächste wartende Welle; die Person wartet mit ihr
  await aktion(page, 'Teilnehmer nachmelden');
  const fenster = page.getByRole('dialog');
  const welle = fenster.locator('.nm-welle select');
  await expect(welle).toHaveValue('2');
  await expect(welle.getByRole('option')).toHaveText(['Welle 1 · läuft schon', 'Welle 2', 'Welle 3', 'Welle 4 · neu']);
  await welle.selectOption('3');
  await expect(fenster.getByText('Die Person startet mit Welle 3.')).toBeVisible();
  await fenster.getByLabel('Name', { exact: true }).fill('Zoe');
  await fenster.getByRole('button', { name: /^Zoe hinzufügen|^Hinzufügen/ }).first().click();
  await expect(kachel(page, 'Zoe')).toContainText('Welle 3 · wartet');

  // Start verpasst: Noah (Welle 1, noch nicht erfasst) läuft in Welle 2 mit
  await reiter(page, 'Leaderboard').click();
  await page.getByRole('region', { name: 'Leaderboard' }).getByRole('button').filter({ hasText: 'Noah' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'In Welle 2 umsetzen' }).click();
  await expect(page.getByText('Noah läuft jetzt in Welle 2')).toBeVisible();
  await page.keyboard.press('Escape');
  await reiter(page, 'Race Control').click();
  await expect(kachel(page, 'Noah')).toContainText('Welle 2 · wartet');
  await expect(page.getByText('3 Personen', { exact: true })).toBeVisible();

  // nach dem Start lässt sich die Startart nicht mehr ändern
  await reiter(page, 'Einstellungen').click();
  await expect(page.getByRole('radio', { name: 'Alle gemeinsam' })).toBeDisabled();
  await expect(page.getByRole('radio', { name: 'In Wellen' })).toBeChecked();
});

test('Schätzlauf mit Wellen: Auch die Uhren der Wellen bleiben verdeckt, der Countdown zum nächsten Start bleibt sichtbar', async ({ page }) => {
  await bereit(page, {
    auto: true, format: 'Schätzlauf',
    strecke: async p => {
      await p.getByRole('radio', { name: 'Gleiche Zielzeit für alle' }).click();
      const feld = p.getByRole('textbox', { name: 'Zielzeit für alle', exact: true });
      await feld.fill('25:00');
      await feld.press('Enter');
    }
  });
  await starten(page);
  const verdeckt = page.getByRole('img', { name: 'Rennzeit verdeckt' });
  await expect(verdeckt).toBeVisible();
  await vor(page, 268);
  await expect(naechsterStart(page, 2)).toHaveText('0:32');
  await vor(page, 40);
  await expect(kachel(page, 'Lina')).toContainText(/unterwegs/);
  // Welle 2 läuft: große Uhr und die Uhr von Welle 1 verdeckt, der nächste Start zählt sichtbar
  await expect(verdeckt).toBeVisible();
  await expect(page.getByRole('timer', { name: 'Welle 1: Zeit verdeckt' })).toContainText('••:••');
  await expect(naechsterStart(page, 3)).toHaveText('4:52');
  await pruefeAnsicht(page);

  await page.getByRole('button', { name: 'Zeiten zeigen' }).click();
  await expect(uhr(page)).toHaveText('00:08');
  await expect(page.getByRole('timer', { name: 'Welle 1: 05:08' })).toBeVisible();
});
