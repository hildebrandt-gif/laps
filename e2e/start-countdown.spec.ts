/*
  Countdown beim Einzelstart von Hand (design/AENDERUNGEN.md, „Countdown beim Einzelstart von Hand“; docs/05 vom 01.01.2027).
  Ist der Countdown im Event eingeschaltet, zählt jeder einzelne Start von Hand 3, 2, 1 mit Tönen herunter – in der
  Zeile bzw. Kachel der Person, nicht bildschirmfüllend. Die Uhr läuft ab dem Startsignal, ein Tipp bricht ab.
  „Öffnen“ bleibt ohne Countdown. Die Regeln prüft tests/neu/start-countdown.test.ts; hier geht es um das, was man
  sieht, antippt und hört. Alle Namen sind erfunden.
*/
import type { Page } from '@playwright/test';
import { test, expect, bisRennenBereit, kachel, merkeToene, neuLaden, pruefeAnsicht, toene, toeneLeeren } from './hilfen';
import type { Aufbau } from './hilfen';

const FELD = ['Mia', 'Noah', 'Lina', 'Paul'];
const vor = (page: Page, sek: number) => page.clock.fastForward(sek * 1000);
/** Den Countdown Sekunde für Sekunde ablaufen lassen (3, 2, 1, Startsignal) – ein Sprung über 3 Sekunden wäre wie ein gesperrtes Gerät: Die verpassten Töne entfallen. */
const countdownAb = async (page: Page) => { for (let i = 0; i < 3; i++) await vor(page, 1); };
const schmal = (page: Page) => (page.viewportSize()?.width ?? 1000) <= 640;
const reiter = (page: Page, name: string) => page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name });
const zuletzt = (page: Page) => page.locator('.rc-zuletzt');
const gestartet = (page: Page, n: number) => page.getByRole('status', { name: `${n} von 4 gestartet` });
const spalte = (page: Page) => page.getByRole('complementary', { name: 'Am Start' });

/** Einzelstart von Hand anlegen und bis „Startbereit“ gehen; die Uhr steht dann auf 18:00 und läuft nur, wenn der Test sie vorstellt. */
async function bereit(page: Page, { format, countdown = true, strecke }: { format?: Aufbau['format']; countdown?: boolean; strecke?: (page: Page) => Promise<void> } = {}) {
  await merkeToene(page);
  await page.clock.install({ time: new Date('2026-12-04T17:00:00') });
  await bisRennenBereit(page, 'Einzellauf', {
    format, teilnehmer: FELD, aus: format === 'Stoppuhr' ? (countdown ? [] : ['Start-Countdown']) : countdown ? ['Hinweis bei zu schnellen Zeiten'] : ['Start-Countdown', 'Hinweis bei zu schnellen Zeiten'],
    strecke: async () => {
      if (strecke) await strecke(page);
      await page.getByRole('radio', { name: 'Einzeln' }).click();
      await expect(page.getByRole('radio', { name: 'Einzeln' })).toBeChecked();
    }
  });
  await page.clock.pauseAt(new Date('2026-12-04T18:00:00'));
  await toeneLeeren(page); // („Event gespeichert“ hat seinen eigenen Ton)
}

/** „▸ Start“ in der Spalte „Am Start“ (breit) bzw. ein Tipp auf die orange Kachel (Smartphone). */
async function tippeStart(page: Page, name: string) {
  if (schmal(page)) await kachel(page, name).click(); else await page.getByRole('button', { name: `${name} starten`, exact: true }).click();
}
/** Wo der Countdown der Person steht: in ihrer Zeile der Spalte „Am Start“ bzw. in ihrer Kachel. */
const zeile = (page: Page, name: string) => (schmal(page) ? kachel(page, name) : spalte(page).getByRole('listitem').filter({ hasText: name }));
const zaehlt = async (page: Page, name: string, sek: number) => {
  if (schmal(page)) await expect(kachel(page, name)).toContainText(`startet in ${sek}`);
  else await expect(zeile(page, name)).toContainText(new RegExp(`startet in\\s*${sek}`, 'i'));
};
async function brichAb(page: Page, name: string) {
  if (schmal(page)) await kachel(page, name).click(); else await page.getByRole('button', { name: `Start von ${name} abbrechen` }).click();
  await expect(page.getByText(`Start von ${name} abgebrochen`)).toBeVisible();
}

test('Classic Race: Jeder Start von Hand zählt 3, 2, 1 in der Zeile der Person – die Uhr läuft ab dem Startsignal', async ({ page }) => {
  const handy = schmal(page);
  await bereit(page);
  // „Öffnen“ bleibt ohne Countdown: kein bildschirmfüllender Countdown, kein Ton, keine Uhr
  await expect(page.getByText('jede Uhr startet einzeln · mit Countdown ab 3')).toBeVisible();
  await expect(page.getByText('Jede Person startest du einzeln: 3, 2, 1, dann läuft ihre Uhr.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: /Einzelstart\s*Öffnen/ }).click();
  await expect(gestartet(page, 0)).toBeVisible();
  expect(await toene(page)).toEqual([]);
  if (!handy) await expect(spalte(page)).toContainText('Ein Tipp startet den Countdown: 3, 2, 1, dann läuft die Uhr dieser Person.');

  // Tipp auf „▸ Start“: „startet in 3“ in der Zeile bzw. Kachel, der erste Ton sofort – gestartet ist noch niemand
  await vor(page, 10);
  await tippeStart(page, 'Mia');
  await zaehlt(page, 'Mia', 3);
  await expect(gestartet(page, 0)).toBeVisible();
  expect(await toene(page)).toEqual(['countdown']);
  // nicht bildschirmfüllend: Die anderen bleiben bedienbar
  if (handy) {
    await expect(page.getByRole('group', { name: 'Als Nächstes' })).toContainText(/Startet in\s*3/);
    await expect(page.getByRole('group', { name: 'Als Nächstes' }).getByRole('button', { name: 'Start von Mia abbrechen' })).toBeVisible();
    await expect(kachel(page, 'Noah')).toContainText('Start antippen');
  } else {
    await expect(page.getByRole('button', { name: 'Start von Mia abbrechen' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Noah starten', exact: true })).toBeVisible();
  }
  await expect(zuletzt(page).getByText('Mia')).toHaveCount(0);
  await pruefeAnsicht(page);
  await vor(page, 1);
  await zaehlt(page, 'Mia', 2);
  await vor(page, 1);
  await zaehlt(page, 'Mia', 1);
  expect(await toene(page)).toEqual(['countdown', 'countdown', 'countdown']);
  // Startsignal: Jetzt ist Mia unterwegs, ihre Uhr beginnt bei 00:00
  await vor(page, 1);
  await expect(page.getByText('Mia gestartet', { exact: true })).toBeVisible();
  await expect(gestartet(page, 1)).toBeVisible();
  expect(await toene(page)).toEqual(['countdown', 'countdown', 'countdown', 'start']);
  await expect(kachel(page, 'Mia')).toContainText('00:00');
  await vor(page, 60);
  await expect(kachel(page, 'Mia')).toContainText('01:00');
  // nach dem Startsignal steht der Start in „Zuletzt“ und lässt sich dort zurücknehmen
  await expect(page.getByRole('button', { name: 'Start von Mia zurücknehmen' })).toBeVisible();

  // Ein Tipp während des Countdowns bricht ab: Noah steht wieder am Start, kein Startsignal
  await toeneLeeren(page);
  await tippeStart(page, 'Noah');
  await zaehlt(page, 'Noah', 3);
  await vor(page, 1);
  await zaehlt(page, 'Noah', 2);
  await brichAb(page, 'Noah');
  if (handy) await expect(kachel(page, 'Noah')).toContainText('Start antippen'); else await expect(page.getByRole('button', { name: 'Noah starten', exact: true })).toBeVisible();
  await vor(page, 5);
  await expect(gestartet(page, 1)).toBeVisible();
  expect(await toene(page)).toEqual(['countdown', 'countdown']);

  // Während ein Countdown läuft, zählt der Zieleinlauf einer anderen Person (Mia, 25:00 nach ihrem Startsignal)
  await vor(page, 1433);
  await toeneLeeren(page);
  await tippeStart(page, 'Noah');
  await zaehlt(page, 'Noah', 3);
  await vor(page, 1);
  await kachel(page, 'Mia').click();
  await expect(kachel(page, 'Mia')).toContainText('25:00');
  await zaehlt(page, 'Noah', 2);
  await vor(page, 1);
  await vor(page, 1);
  await expect(page.getByText('Noah gestartet', { exact: true })).toBeVisible();
  await expect(gestartet(page, 2)).toBeVisible();
  expect(await toene(page)).toEqual(['countdown', 'countdown', 'ziel', 'countdown', 'start']);

  // Startnummer: Die Nummer einer wartenden Person startet ihren Countdown; bis zum Signal gibt es nichts zu bestätigen
  await page.getByRole('button', { name: /Startnummer/ }).click();
  const fenster = page.getByRole('dialog', { name: 'Zieleingabe' }).or(page.getByRole('region', { name: 'Zieleingabe' })).first();
  await fenster.getByRole('button', { name: 'Ziffer 3' }).click();
  await expect(fenster.getByText('am Start · der Countdown startet beim Tipp auf den grünen Knopf')).toBeVisible();
  await fenster.getByRole('button', { name: '▸ Lina starten' }).click();
  await expect(fenster.getByText('▸ Lina startet', { exact: true })).toBeVisible();
  await fenster.getByRole('button', { name: 'Ziffer 3' }).click();
  await expect(fenster.getByText('startet in 3', { exact: true })).toBeVisible();
  await expect(fenster.locator('.nf-ok')).toBeDisabled();
  await vor(page, 3);
  await expect(page.getByText('Lina gestartet', { exact: true })).toBeVisible();
  await fenster.getByRole('button', { name: 'Schließen' }).click();
  await expect(gestartet(page, 3)).toBeVisible();

  // Neuladen mitten im Countdown: Es gilt der geplante Zeitpunkt – der Countdown läuft weiter, dann ist Paul unterwegs
  await vor(page, 20);
  await tippeStart(page, 'Paul');
  await zaehlt(page, 'Paul', 3);
  await vor(page, 1);
  await neuLaden(page);
  await zaehlt(page, 'Paul', 2);
  await expect(gestartet(page, 3)).toBeVisible();
  await vor(page, 2);
  await expect(gestartet(page, 4)).toBeVisible();
  await vor(page, 30);
  await expect(kachel(page, 'Paul')).toContainText('00:30');

  // Leaderboard: Wer im Countdown steht, ist dort noch „am Start“ – geprüft mit einem zurückgenommenen und neu gestarteten Paul
  await page.getByRole('button', { name: 'Start von Paul zurücknehmen' }).click();
  await expect(page.getByText('Start von Paul zurückgenommen')).toBeVisible();
  await tippeStart(page, 'Paul');
  await zaehlt(page, 'Paul', 3);
  await reiter(page, 'Leaderboard').click();
  const tafel = page.getByRole('region', { name: 'Leaderboard' });
  await expect(tafel.getByRole('button').filter({ hasText: 'Paul' })).toContainText('am Start');
  await expect(gestartet(page, 3)).toBeVisible();
  await vor(page, 3);
  await expect(gestartet(page, 4)).toBeVisible();
  await expect(tafel.getByRole('button').filter({ hasText: 'Paul' })).toContainText('unterwegs');
});

test('Countdown ausgeschaltet: Die Uhr startet wie bisher sofort mit dem Tipp', async ({ page }) => {
  await bereit(page, { countdown: false });
  await expect(page.getByText('jede Uhr startet einzeln · sofort beim Antippen')).toBeVisible();
  await expect(page.getByText('Die erste Uhr läuft, sobald du die erste Person startest.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: /Einzelstart\s*Öffnen/ }).click();
  await expect(gestartet(page, 0)).toBeVisible();
  await tippeStart(page, 'Mia');
  await expect(page.getByText('Mia gestartet', { exact: true })).toBeVisible();
  await expect(gestartet(page, 1)).toBeVisible();
  expect(await toene(page)).toEqual(['start']);
  await expect(page.getByText(/startet in/i)).toHaveCount(0);
});

test('Schätzlauf: Der Countdown ist sichtbar, die Laufzeit danach bleibt verdeckt', async ({ page }) => {
  await bereit(page, { format: 'Schätzlauf', strecke: async p => {
    await p.getByRole('radio', { name: 'Gleiche Zielzeit für alle' }).click();
    const feld = p.getByRole('textbox', { name: 'Zielzeit für alle', exact: true });
    await feld.fill('25:00');
    await feld.press('Enter');
  } });
  await page.getByRole('button', { name: /Einzelstart\s*Öffnen/ }).click();
  await expect(gestartet(page, 0)).toBeVisible();
  await tippeStart(page, 'Mia');
  await zaehlt(page, 'Mia', 3);
  await countdownAb(page);
  await expect(page.getByText('Mia gestartet', { exact: true })).toBeVisible();
  await vor(page, 40);
  await expect(kachel(page, 'Mia')).toContainText('••:••');
  expect(await toene(page)).toEqual(['countdown', 'countdown', 'countdown', 'start']);
});

test.describe('Stoppuhr „Einzeln“', () => {
  const plus = (page: Page) => page.getByRole('button', { name: 'Länge einer Runde (freiwillig) erhöhen' });
  const unterwegs = (page: Page, n: number) => page.getByRole('status', { name: `${n} von 4 unterwegs` });
  const stoppuhr = (page: Page, countdown = true) => bereit(page, { format: 'Stoppuhr', countdown, strecke: async p => { await plus(p).click(); } });

  test('jeder Versuch zählt 3, 2, 1 herunter; die Zeit läuft ab dem Startsignal, ein Tipp auf die Kachel bricht ab', async ({ page }) => {
    const handy = schmal(page);
    await stoppuhr(page);
    await expect(page.getByText('Ein Tipp startet den Countdown einer Person (3, 2, 1), der nächste hält ihre Zeit fest.', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: /Stoppuhr\s*Öffnen/ }).click();
    await expect(unterwegs(page, 0)).toBeVisible();
    expect(await toene(page)).toEqual([]);

    await tippeStart(page, 'Mia');
    await zaehlt(page, 'Mia', 3);
    await expect(kachel(page, 'Mia')).toContainText('startet in 3');
    await expect(unterwegs(page, 0)).toBeVisible();
    await pruefeAnsicht(page);
    await countdownAb(page);
    await expect(page.getByText('Mia gestartet', { exact: true }).last()).toBeVisible();
    await expect(unterwegs(page, 1)).toBeVisible();
    expect(await toene(page)).toEqual(['countdown', 'countdown', 'countdown', 'start']);
    // 12 Sekunden nach dem Startsignal gestoppt: 0:12,0 (Runden à 400 m: Zehntel)
    await vor(page, 12);
    await kachel(page, 'Mia').click();
    await expect(kachel(page, 'Mia')).toContainText('0:12,0');
    await expect(unterwegs(page, 0)).toBeVisible();

    // Doppeltipp beim Stoppen: 5 Sekunden lang startet derselbe Tipp keinen neuen Versuch – auch keinen Countdown
    await vor(page, 2);
    await kachel(page, 'Mia').click();
    await expect(page.getByText(/startet in/i)).toHaveCount(0);
    // danach der nächste Versuch: Mia steht hinten in der Reihe und bleibt dort, während ihr Countdown läuft
    await vor(page, 4);
    await toeneLeeren(page);
    await kachel(page, 'Mia').click();
    await expect(kachel(page, 'Mia')).toContainText('startet in 3');
    if (!handy) await expect(spalte(page).getByRole('listitem').last()).toContainText('Mia');
    // ein Tipp auf die Kachel bricht ab: kein Startsignal, die Zeit von vorhin bleibt
    await vor(page, 1);
    await kachel(page, 'Mia').click();
    await expect(page.getByText('Start von Mia abgebrochen')).toBeVisible();
    await vor(page, 5);
    await expect(unterwegs(page, 0)).toBeVisible();
    await expect(kachel(page, 'Mia')).toContainText('0:12,0');
    expect(await toene(page)).toEqual(['countdown', 'countdown']);

    // Übersicht, Leiste „Zeit nehmen“: Der Knopf zählt 3, 2, 1 – danach hält er die Zeit fest
    await reiter(page, 'Übersicht').click();
    await page.getByRole('button', { name: '02 Noah: starten' }).click();
    const knopf = page.getByRole('button', { name: '02 Noah: Start abbrechen' });
    await expect(knopf).toContainText('3');
    await vor(page, 2);
    await expect(knopf).toContainText('1');
    await pruefeAnsicht(page);
    await vor(page, 1);
    await expect(page.getByRole('button', { name: '02 Noah: Zeit festhalten' })).toBeVisible();
    await expect(unterwegs(page, 1)).toBeVisible();
    await vor(page, 15);
    await page.getByRole('button', { name: '02 Noah: Zeit festhalten' }).click();
    await expect(page.getByRole('button', { name: '02 Noah: starten' })).toBeVisible();
    await expect(page.getByText('0:15,0').first()).toBeVisible();
  });

  test('Countdown ausgeschaltet: Ein Tipp startet die Uhr sofort', async ({ page }) => {
    await stoppuhr(page, false);
    await expect(page.getByText('Ein Tipp startet die Uhr einer Person, der nächste hält ihre Zeit fest.', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: /Stoppuhr\s*Öffnen/ }).click();
    await tippeStart(page, 'Mia');
    await expect(unterwegs(page, 1)).toBeVisible();
    expect(await toene(page)).toEqual(['start']);
    await vor(page, 12);
    await kachel(page, 'Mia').click();
    await expect(kachel(page, 'Mia')).toContainText('0:12,0');
  });
});
