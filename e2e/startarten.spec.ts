/*
  Wellenstart (Teilpaket 3.4b, Teil 2; design/AENDERUNGEN.md „Wellenstart und Einzelstart“, Vorlagen in design/startarten).
  Anlegen: „Wie wird gestartet?“, Spalte „Welle“, „Rennen bereit“ nennt die Startart.
  Race Control: die Uhr der zuletzt gestarteten Welle, wartende Kacheln (ein Tipp zählt nicht), „▸ Welle 2 starten“
  bzw. „Welle 2 startet in …“ mit „Jetzt starten“ und „Anhalten“, Starts in „Zuletzt“, Filter „Wartet“.
  Dazu: Netto-Zeit ab dem Start der eigenen Welle, Nachmeldung mit Welle, „Start verpasst“, Schätzlauf mit verdeckten Uhren.
*/
import { test, expect } from './hilfen';
import type { Page } from '@playwright/test';
import { aktion, bisRennenBereit, kachel, neuLaden, pruefeAnsicht, start, starten } from './hilfen';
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

/* ---------- Einzelstart (Teil 3; Vorlagen „einzel“ in design/startarten) ---------- */

const gestartet = (page: Page, n: number) => page.getByRole('status', { name: `${n} von 6 gestartet` });
const startetIn = (page: Page) => page.getByRole('timer', { name: 'Startet in' });
/** Breite Ansicht: „▸ Start“ in der Spalte „Am Start“. Smartphone: die Leiste „Als Nächstes“ – oder die orange Kachel. */
async function startePerson(page: Page, name: string) {
  const knopf = page.getByRole('button', { name: `${name} starten`, exact: true });
  if (await knopf.count()) await knopf.click(); else await kachel(page, name).click();
  await expect(page.getByText(`${name} gestartet`, { exact: true })).toBeVisible();
}

async function einzelBereit(page: Page, { auto = false, format, strecke }: { auto?: boolean; format?: Aufbau['format']; strecke?: (page: Page) => Promise<void> } = {}) {
  await page.clock.install({ time: new Date('2026-12-04T17:00:00') });
  await bisRennenBereit(page, 'Einzellauf', {
    format, teilnehmer: FELD.map(p => p[0]),
    strecke: async () => {
      if (strecke) await strecke(page);
      await page.getByRole('radio', { name: 'Einzeln' }).click();
      await expect(page.getByRole('radio', { name: 'Einzeln' })).toBeChecked();
      if (auto) await page.getByRole('radio', { name: 'Automatisch' }).click();
    }
  });
  await page.clock.pauseAt(new Date('2026-12-04T18:00:00'));
}

test('Einzelstart von Hand: jede Person bekommt ihre eigene Uhr; Start und Zieleinlauf laufen gleichzeitig', async ({ page }, info) => {
  const handy = info.project.name === 'Smartphone';
  await einzelBereit(page);
  // „Rennen bereit“: Der Knopf öffnet Race Control ohne Countdown – noch läuft keine Uhr
  await expect(page.getByText('Einzelstart · von Hand')).toBeVisible();
  await expect(page.getByText('Die erste Uhr läuft, sobald du die erste Person startest.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: /Einzelstart\s*Öffnen/ }).click();
  await expect(gestartet(page, 0)).toBeVisible();
  await expect(page.getByText(/Classic Race · 5 km · Einzelstart/i)).toBeVisible();
  await expect(page.getByRole('timer', { name: 'Rennzeit' })).toHaveCount(0);
  if (!handy) {
    await expect(page.getByRole('complementary', { name: 'Am Start' })).toContainText('6 warten');
    await expect(page.getByText('Noch ist niemand gestartet. Wer startet, erscheint hier.')).toBeVisible();
  } else await expect(kachel(page, 'Mia')).toContainText('Start antippen');
  await pruefeAnsicht(page);

  // Mia, 30 s später Noah, dann außer der Reihe Paul: Die Reihenfolge ist frei, Lina bleibt die Nächste
  await vor(page, 10);
  await startePerson(page, 'Mia');
  await expect(gestartet(page, 1)).toBeVisible();
  await expect(kachel(page, 'Mia')).toContainText('00:00');
  await vor(page, 30);
  await startePerson(page, 'Noah');
  await vor(page, 30);
  if (handy) await kachel(page, 'Paul').click(); else await page.getByRole('button', { name: 'Paul starten', exact: true }).click();
  await expect(page.getByText('Paul gestartet', { exact: true })).toBeVisible();
  await expect(gestartet(page, 3)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Lina starten', exact: true })).toBeVisible();
  await expect(kachel(page, 'Mia')).toContainText('01:00');
  await expect(kachel(page, 'Noah')).toContainText('00:30');
  await expect(page.getByText(handy ? '3 am Start' : '3 unterwegs · 3 am Start')).toBeVisible();
  // Filter: breit zeigen die Kacheln nur die Gestarteten (links steht „Am Start“), auf dem Smartphone alle sechs
  const filter = page.locator('.rc-filterknopf');
  if (handy) await expect(filter).toHaveText(['Alle 6', 'Am Start 3', 'Unterwegs 3', 'Im Ziel 0']);
  else await expect(filter).toHaveText(['Gestartet 3', 'Unterwegs 3', 'Im Ziel 0']);

  // ein zweiter Tipp in den ersten 5 Sekunden nach dem eigenen Start ist kein Zieleinlauf
  await vor(page, 3);
  await kachel(page, 'Paul').click();
  await expect(kachel(page, 'Paul')).toContainText('00:03');
  await expect(zuletzt(page).getByRole('button').first()).toContainText('Paul');
  await expect(zuletzt(page).getByRole('button').first()).toContainText('Start');

  // der Start steht in „Zuletzt“ und lässt sich dort zurücknehmen: Paul wartet wieder
  await page.getByRole('button', { name: 'Start von Paul zurücknehmen' }).click();
  await expect(page.getByText('Start von Paul zurückgenommen')).toBeVisible();
  await expect(gestartet(page, 2)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Paul starten', exact: true }).or(kachel(page, 'Paul')).first()).toBeVisible();

  // Startnummer: Für eine wartende Person ist die Nummer ihr Start, für eine gestartete der Zieleinlauf
  await page.getByRole('button', { name: /Startnummer/ }).click();
  const fenster = page.getByRole('dialog', { name: 'Zieleingabe' }).or(page.getByRole('region', { name: 'Zieleingabe' })).first();
  await fenster.getByRole('button', { name: 'Ziffer 3' }).click();
  await fenster.getByRole('button', { name: '▸ Lina starten' }).click();
  await expect(fenster.getByText('▸ Lina gestartet')).toBeVisible();
  await expect(gestartet(page, 3)).toBeVisible();
  // Mia ist 25:00 nach ihrem Start im Ziel (Lina läuft da seit 23:57)
  await vor(page, 1437);
  await fenster.getByRole('button', { name: 'Ziffer 1' }).click();
  await fenster.getByRole('button', { name: '✓ Mia im Ziel' }).click();
  await expect(fenster.getByText('✓ Mia · 25:00 erfasst')).toBeVisible();
  await fenster.getByRole('button', { name: 'Schließen' }).click();
  await expect(kachel(page, 'Mia')).toContainText('25:00');
  await expect(kachel(page, 'Lina')).toContainText('23:57');
  // der Start von Mia lässt sich jetzt nicht mehr zurücknehmen
  await pruefeAnsicht(page);

  // Leaderboard: „3 von 6“ statt einer Uhr, vorläufig; wer wartet, ist „am Start“
  await reiter(page, 'Leaderboard').click();
  await expect(gestartet(page, 3)).toBeVisible();
  const tafel = page.getByRole('region', { name: 'Leaderboard' });
  await expect(tafel.getByRole('button').nth(0)).toContainText('Mia');
  await expect(tafel.getByRole('button').filter({ hasText: 'Ella' })).toContainText('am Start');
  await expect(page.getByText('vorläufig', { exact: true })).toBeVisible();
  await pruefeAnsicht(page);

  // übersteht das Neuladen
  await neuLaden(page);
  await reiter(page, 'Race Control').click();
  await expect(gestartet(page, 3)).toBeVisible();
  await expect(kachel(page, 'Mia')).toContainText('25:00');
  await expect(page.getByRole('button', { name: 'Paul starten', exact: true })).toBeVisible();
});

test('Einzelstart automatisch: im Takt, mit „Jetzt“, „Überspringen“ und „Takt anhalten“', async ({ page }, info) => {
  const handy = info.project.name === 'Smartphone';
  await einzelBereit(page, { auto: true });
  await expect(page.getByText('Einzelstart · alle 30 s')).toBeVisible();
  await starten(page);
  // die erste Person startet mit dem Rennen, die nächste 30 s später
  await expect(gestartet(page, 1)).toBeVisible();
  await expect(page.getByText(/Classic Race · 5 km · Einzelstart alle 30 s/i)).toBeVisible();
  await expect(startetIn(page)).toHaveText('0:30');
  await vor(page, 18);
  await expect(startetIn(page)).toHaveText('0:12');
  await expect(page.getByText('in 0:42')).toBeVisible();
  await expect(page.getByText('in 1:12')).toBeVisible();
  if (handy) await expect(kachel(page, 'Noah')).toContainText('startet in 0:12');
  await pruefeAnsicht(page);

  // „Überspringen“: Noah rückt ans Ende, Lina übernimmt den Startplatz
  await page.getByRole('button', { name: 'Noah überspringen' }).click();
  await expect(page.getByText('Noah rückt ans Ende')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Lina jetzt starten' })).toBeVisible();
  await expect(startetIn(page)).toHaveText('0:12');
  await vor(page, 14);
  await expect(gestartet(page, 2)).toBeVisible();
  await expect(kachel(page, 'Lina')).toContainText('00:02');
  await expect(startetIn(page)).toHaveText('0:28');

  // „Jetzt“ zieht den Start vor; der Abstand zählt ab diesem Start
  await page.getByRole('button', { name: 'Paul jetzt starten' }).click();
  await expect(gestartet(page, 3)).toBeVisible();
  await expect(startetIn(page)).toHaveText('0:30');

  // „Takt anhalten“: Der nächste Start kommt von Hand, danach geht es im Takt weiter
  if (handy) await page.getByRole('button', { name: 'Mehr' }).click();
  await page.getByRole('button', { name: 'Takt anhalten' }).click();
  await expect(startetIn(page)).toHaveCount(0);
  await vor(page, 120);
  await expect(gestartet(page, 3)).toBeVisible();
  await startePerson(page, 'Ella');
  await expect(gestartet(page, 4)).toBeVisible();
  await expect(startetIn(page)).toHaveText('0:30');
  await vor(page, 31);
  await expect(gestartet(page, 5)).toBeVisible();
  // die Übersprungene startet als Letzte
  await vor(page, 30);
  await expect(gestartet(page, 6)).toBeVisible();
  await expect(kachel(page, 'Noah')).toContainText('00:01');
  await expect(startetIn(page)).toHaveCount(0);
  await pruefeAnsicht(page);
});

test('Schätzlauf mit Einzelstart: Die eigene Laufzeit bleibt verdeckt, der Countdown zum nächsten Start bleibt sichtbar', async ({ page }) => {
  await einzelBereit(page, {
    auto: true, format: 'Schätzlauf',
    strecke: async p => {
      await p.getByRole('radio', { name: 'Gleiche Zielzeit für alle' }).click();
      const feld = p.getByRole('textbox', { name: 'Zielzeit für alle', exact: true });
      await feld.fill('25:00');
      await feld.press('Enter');
    }
  });
  await starten(page);
  await expect(gestartet(page, 1)).toBeVisible();
  await vor(page, 18);
  await expect(kachel(page, 'Mia')).toContainText('••:••');
  await expect(kachel(page, 'Mia')).not.toContainText('00:18');
  await expect(startetIn(page)).toHaveText('0:12');
  await pruefeAnsicht(page);
  await page.getByRole('button', { name: 'Zeiten zeigen' }).click();
  await expect(kachel(page, 'Mia')).toContainText('00:18');
  await expect(startetIn(page)).toHaveText('0:12');
});

test('Korrekturmodus: die Startzeit einer Person richtigstellen', async ({ page }) => {
  await einzelBereit(page);
  await page.getByRole('button', { name: /Einzelstart\s*Öffnen/ }).click();
  await expect(gestartet(page, 0)).toBeVisible();
  await startePerson(page, 'Mia');
  await vor(page, 1500);
  await kachel(page, 'Mia').click();
  await expect(kachel(page, 'Mia')).toContainText('25:00');
  await aktion(page, 'Korrekturmodus');
  await page.getByRole('region', { name: 'Personen' }).locator('.kr-zeile').filter({ hasText: 'Mia' }).click();
  const feld = page.getByRole('textbox', { name: 'Start von Mia (Uhrzeit)' });
  // (die Stunde hängt von der Zeitzone des Geräts ab)
  await expect(feld).toHaveValue(/^\d\d:00:00$/);
  const stunde = (await feld.inputValue()).slice(0, 2);
  // Mia ist in Wahrheit 10 Sekunden später gestartet: Der Zieleinlauf bleibt, die Zeit wird 24:50
  await feld.fill(`${stunde}:00:10`);
  await page.getByRole('button', { name: 'Startzeit speichern' }).click();
  await expect(page.getByText('Startzeit von Mia geändert')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Personen' }).locator('.kr-zeile').filter({ hasText: 'Mia' })).toContainText('24:50');
  // ein Start nach dem Zieleinlauf geht nicht
  await page.getByRole('textbox', { name: 'Start von Mia (Uhrzeit)' }).fill(`${stunde}:30:00`);
  await page.getByRole('button', { name: 'Startzeit speichern' }).click();
  await expect(page.getByText('Der Start muss vor dem ersten Zieleinlauf liegen.')).toBeVisible();
  await page.getByRole('textbox', { name: 'Start von Mia (Uhrzeit)' }).fill('abc');
  await page.getByRole('button', { name: 'Startzeit speichern' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Bitte als Uhrzeit eintragen' })).toBeVisible();
});

test('Korrekturmodus: die Startzeit einer Welle richtigstellen – gilt für alle in der Welle', async ({ page }) => {
  await bereit(page);
  await starten(page);
  await expect(uhr(page)).toHaveText('00:00');
  await vor(page, 1500);
  await kachel(page, 'Mia').click();
  await expect(kachel(page, 'Mia')).toContainText('25:00');
  await aktion(page, 'Korrekturmodus');
  const zeile = (name: string) => page.getByRole('region', { name: 'Personen' }).locator('.kr-zeile').filter({ hasText: name });
  await zeile('Mia').click();
  const feld = page.getByRole('textbox', { name: 'Start von Welle 1 (Uhrzeit)' });
  await expect(page.getByText('Gilt für alle in Welle 1.', { exact: false })).toBeVisible();
  const stunde = (await feld.inputValue()).slice(0, 2);
  await feld.fill(`${stunde}:00:20`);
  await page.getByRole('button', { name: 'Startzeit speichern' }).click();
  await expect(page.getByText('Startzeit von Welle 1 geändert')).toBeVisible();
  await expect(zeile('Mia')).toContainText('24:40');
});

/* ---------- Teil 4: Endstand, Urkunde ---------- */

/** Drei Wellen im Abstand von 5 Minuten, alle sechs kommen ins Ziel: bis „Rennen beendet“. */
async function laufBisZumEnde(page: Page) {
  await starten(page);
  await expect(uhr(page)).toHaveText('00:00');
  await vor(page, 300);
  await starteWelle(page, 2).click();
  await expect(kachel(page, 'Lina')).toContainText('unterwegs · W2');
  await vor(page, 300);
  await starteWelle(page, 3).click();
  await expect(kachel(page, 'Ella')).toContainText('unterwegs · W3');
  // Netto-Zeiten wie in der Vorlage: Lina 24:41 (Welle 2), Ella 25:09 (3), Paul 27:12 (2), Mia 27:18 (1), Noah 28:56 (1), Finn 29:35 (3)
  for (const [wer, nach, zeit] of [['Mia', 1038, '27:18'], ['Noah', 98, '28:56'], ['Lina', 45, '24:41'], ['Paul', 151, '27:12'], ['Ella', 177, '25:09']] as const) {
    await vor(page, nach);
    await kachel(page, wer).click();
    await expect(kachel(page, wer)).toContainText(zeit);
  }
  await vor(page, 266);
  await kachel(page, 'Finn').click();
  await expect(page.getByText('Rennen beendet').first()).toBeVisible();
  await reiter(page, 'Leaderboard').click();
}

test('Endstand mit Wellen: Spalte „Welle“, Netto-Zeit über alle Wellen, jede Welle einzeln, Urkunde mit der Welle', async ({ page }) => {
  await bereit(page);
  await laufBisZumEnde(page);

  // Siegerehrung nach Netto-Zeit; Auswahl „Gesamt · Welle 1 · Welle 2 · Welle 3“
  await expect(page.getByRole('heading', { name: 'Lina gewinnt!' })).toBeVisible();
  const wahl = page.getByRole('radiogroup', { name: 'Wertung' });
  await expect(wahl.getByRole('radio')).toHaveText(['Gesamt', 'Welle 1', 'Welle 2', 'Welle 3']);
  await pruefeAnsicht(page);

  // Endstand: #, Name, Welle, Zeit (Netto)
  await page.getByRole('button', { name: 'Ganzen Endstand ansehen ›' }).click();
  const tafel = page.getByRole('region', { name: 'Leaderboard' });
  await expect(tafel.getByText('Welle', { exact: true })).toBeVisible();
  await expect(tafel.getByText('Zeit (Netto)', { exact: true })).toBeVisible();
  const zeilen = tafel.getByRole('button');
  await expect(zeilen).toHaveCount(6);
  for (const [i, wer, welle, zeit] of [[0, 'Lina', '2', '24:41'], [1, 'Ella', '3', '25:09'], [2, 'Paul', '2', '27:12'], [3, 'Mia', '1', '27:18'], [4, 'Noah', '1', '28:56'], [5, 'Finn', '3', '29:35']] as const) {
    await expect(zeilen.nth(i)).toContainText(wer);
    await expect(zeilen.nth(i)).toContainText(zeit);
    await expect(zeilen.nth(i).getByText(welle, { exact: true })).toBeVisible();
  }
  await expect(page.getByText('Gewertet wird die Zeit ab dem Start der eigenen Welle. Jede Welle einzeln: Auswahl oben.')).toBeVisible();
  await expect(page.getByText('24:41 · Welle 2')).toBeVisible();
  await pruefeAnsicht(page);

  // Welle 1 einzeln: dieselbe Reihenfolge, Plätze neu gezählt
  await page.getByRole('radiogroup', { name: 'Wertung' }).getByRole('radio', { name: 'Welle 1' }).click();
  await expect(zeilen).toHaveCount(2);
  await expect(tafel.getByRole('button', { name: /Mia/ }).locator('.lb-platz')).toHaveText('1');
  await expect(tafel.getByRole('button', { name: /Noah/ }).locator('.lb-platz')).toHaveText('2');

  // Urkunden der Welle: Netto-Zeit, kleine Zeile „Welle 1“, Platz der Gesamtwertung
  await expect(page.getByRole('link', { name: 'Urkunden drucken' })).toHaveAttribute('href', /urkunden\/wertung\/welle-1/);
  await page.getByRole('link', { name: 'Urkunden drucken' }).click();
  const vorschau = page.getByRole('img', { name: 'Urkunden drucken' });
  await expect(page.getByText('Nur die Urkunden der Wertung „Welle 1“')).toBeVisible();
  await expect(vorschau).toContainText('Mia');
  await expect(vorschau).toContainText('Classic Race · Welle 1');
  await expect(vorschau).toContainText('27:18');
  await expect(vorschau).toContainText('Platz 4 von 6');
});

/* ---------- ohne Netz ---------- */

test('ohne Netz: Wellenstart von „Rennen bereit“ bis zur Urkunde, danach ein Einzelstart im Takt', async ({ page, context }) => {
  test.setTimeout(90_000);
  await start(page);
  await expect(page.getByRole('status').filter({ hasText: 'Offline bereit' })).toBeVisible({ timeout: 20_000 });
  await context.setOffline(true);

  await bereit(page);
  await laufBisZumEnde(page);
  await page.getByRole('button', { name: 'Ganzen Endstand ansehen ›' }).click();
  await expect(page.getByRole('region', { name: 'Leaderboard' }).getByRole('button').first()).toContainText('24:41');
  await page.getByRole('link', { name: 'Urkunden drucken' }).click();
  await expect(page.getByRole('img', { name: 'Urkunden drucken' })).toContainText('Classic Race · Welle 2');
  // übersteht das Neuladen ohne Netz
  await page.reload();
  await expect(page.getByRole('img', { name: 'Urkunden drucken' })).toContainText('24:41');

  await einzelBereit(page, { auto: true });
  await starten(page);
  await expect(gestartet(page, 1)).toBeVisible();
  await vor(page, 31);
  await expect(gestartet(page, 2)).toBeVisible();
  await vor(page, 1500);
  await kachel(page, 'Mia').click();
  await expect(kachel(page, 'Mia')).toContainText('25:31');
  await context.setOffline(false);
});
