/*
  Browser-Tests des Rennablaufs (Paket 2.3): Rennen bereit, Countdown, Race Control mit Antippen und
  Nummerneingabe, Hinweis bei ungewöhnlich schnellen Zeiten, Zurücknehmen, Pause zwischen den Runden,
  Nachmelden, Rennende, Neuladen mitten im Rennen. Nur erfundene Namen.
  Wo Zeit vergehen muss (Countdown, Doppelscanschutz, Laufzeit), stellt der Test die Uhr des Browsers vor.
*/
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { karte, legeEventAn, pruefeAnsicht, scanne, start, trageEin, zuMeineEvents } from './hilfen';

interface Aufbau {
  format?: 'Klassisches Rennen' | 'Pace Up';
  teilnehmer: string[];
  /** Optionen, die im Assistenten ausgeschaltet werden (Namen der Schalter) */
  aus?: string[];
  /** weitere Eingaben in „Strecke & Regeln“ */
  strecke?: (page: Page) => Promise<void>;
}

/** Legt ein Event an und geht über „Zum Start“ zu „Rennen bereit“. Ohne weitere Angabe ohne Countdown und ohne Sicherheitsnachfrage. */
async function bisRennenBereit(page: Page, name: string, { format, teilnehmer, aus = ['Start-Countdown', 'Sicherheitsnachfrage'], strecke }: Aufbau) {
  await start(page);
  await legeEventAn(page, name, { format, bis: 2 });
  if (strecke) await strecke(page);
  if (aus.length) {
    await page.getByRole('button', { name: /^Optionen/ }).click();
    for (const schalter of aus) {
      await page.getByRole('dialog').getByRole('switch', { name: schalter }).click();
      await expect(page.getByRole('dialog').getByRole('switch', { name: schalter })).not.toBeChecked();
    }
    await page.keyboard.press('Escape');
  }
  await page.getByRole('button', { name: 'Weiter: Teilnehmer' }).click();
  for (const p of teilnehmer) await trageEin(page, p);
  await page.getByRole('button', { name: 'Weiter: Testlauf' }).click();
  await page.getByRole('button', { name: 'Event speichern' }).click();
  await page.getByRole('link', { name: /Zum Start/ }).click();
  await expect(page.getByText('Startbereit', { exact: true }).first()).toBeVisible();
}

const starten = (page: Page) => page.getByRole('button', { name: /Starten/ }).click();
const kachel = (page: Page, name: string) => page.getByRole('list', { name: 'Läufer' }).getByRole('button', { name: new RegExp(name) });
const uhr = (page: Page) => page.getByRole('timer', { name: 'Rennzeit' });
const rundenSetzen = async (page: Page, n: number) => {
  await page.getByRole('textbox', { name: 'Anzahl Runden' }).fill(String(n));
  await page.getByRole('textbox', { name: 'Anzahl Runden' }).press('Enter');
  await expect(page.getByRole('textbox', { name: 'Anzahl Runden' })).toHaveValue(String(n));
};

test.describe('Rennen bereit', () => {
  test('wer fehlt, wird als „nicht angetreten“ markiert und lässt sich zurückholen; Ansage und Regeln stehen bereit', async ({ page }) => {
    await bisRennenBereit(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await expect(page.getByText('3 dabei')).toBeVisible();
    await expect(page.getByText('✓ Töne an')).toBeVisible();
    await expect(page.getByText(/Scanner/)).toHaveCount(0); // der Bluetooth-Scanner ist standardmäßig aus
    await expect(page.getByText(/Check-in/i)).toHaveCount(0); // kommt später
    await page.getByRole('button', { name: 'Cleo: am Start' }).click();
    await expect(page.getByText('2 dabei')).toBeVisible();
    await expect(page.getByText('1 nicht angetreten')).toBeVisible();
    await page.getByRole('button', { name: 'Cleo: nicht angetreten' }).click();
    await expect(page.getByText('3 dabei')).toBeVisible();

    await expect(page.getByText('„Alle starten gemeinsam. Wer zuerst im Ziel ist, gewinnt.“')).toBeVisible();
    await page.getByRole('button', { name: 'Regeln zeigen' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Bei gleicher Zeit gibt es denselben Platz (1, 1, 3).');
    await page.getByRole('button', { name: 'Schließen' }).click();
    await expect(page.getByText('Ansage vorlesen')).toHaveCount(0);
    await pruefeAnsicht(page);
  });

  test('Countdown ab 10, bei 0 „LOS!“ und die Zeit läuft; Abbrechen startet nichts', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben'], aus: [] });
    await expect(page.getByText('Countdown ab 10 · Töne ab 3')).toBeVisible();
    await starten(page);
    await expect(page.getByText('Bei 0 startet die Zeit')).toBeVisible();
    await page.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(page.getByText('Startbereit', { exact: true }).first()).toBeVisible();

    await starten(page);
    await expect(page.getByRole('dialog', { name: 'Start' })).toContainText('10');
    await page.clock.fastForward(7000);
    await expect(page.getByRole('dialog', { name: 'Start' })).toContainText('3');
    await page.clock.fastForward(3100);
    await expect(page.getByText('LOS!')).toBeVisible();
    await page.clock.fastForward(1500);
    await expect(uhr(page)).toBeVisible();
    await expect(page.getByText('Rennen läuft')).toBeVisible();
  });
});

test.describe('Race Control · Klassisches Rennen', () => {
  test('Antippen erfasst den Zieleinlauf; ist die Zeit ungewöhnlich schnell, zählt sie erst nach „Trotzdem zählen“', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'], aus: ['Start-Countdown'] });
    await page.getByRole('button', { name: 'Cleo: am Start' }).click();
    await starten(page);
    await expect(uhr(page)).toBeVisible();
    await expect(kachel(page, 'Cleo')).toContainText('nicht angetreten');
    await expect(page.getByText('von 2 im Ziel')).toBeVisible();
    await pruefeAnsicht(page);

    // 5 km in wenigen Sekunden: Die Erfassung wird festgehalten, zählt aber noch nicht
    await kachel(page, 'Anna').click();
    const karteOffen = page.getByRole('status', { name: 'Offene Erfassung' });
    await expect(karteOffen).toContainText('Anna war ungewöhnlich schnell zurück');
    await expect(page.getByText('1 offen')).toBeVisible();
    await expect(kachel(page, 'Anna')).toContainText('offen');
    await kachel(page, 'Ben').click(); // währenddessen lässt sich normal weiter erfassen
    await expect(page.getByText('2 offen')).toBeVisible();
    await pruefeAnsicht(page);

    await karteOffen.getByRole('button', { name: 'Trotzdem zählen' }).click();
    await expect(kachel(page, 'Anna')).toContainText('✓');
    await expect(karteOffen).toContainText('Ben war ungewöhnlich schnell zurück');
    await karteOffen.getByRole('button', { name: 'Verwerfen' }).click();
    await expect(karteOffen).toHaveCount(0);
    await expect(kachel(page, 'Ben')).toContainText('unterwegs');

    // Nachfrage für dieses Rennen ausschalten: Danach zählt das Antippen sofort
    await page.clock.install();
    await page.clock.fastForward(6000); // Doppelscanschutz: 5 Sekunden pro Person
    await kachel(page, 'Ben').click();
    await page.getByRole('status', { name: 'Offene Erfassung' }).getByRole('button', { name: 'Sicherheitsnachfrage für dieses Rennen ausschalten' }).click();
    await page.getByRole('status', { name: 'Offene Erfassung' }).getByRole('button', { name: 'Trotzdem zählen' }).click();
    // alle im Ziel: Das Rennen ist beendet
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    await zuMeineEvents(page);
    await expect(karte(page, 'Sonntagslauf')).toContainText('Abgeschlossen · Sieg');
    await expect(karte(page, 'Sonntagslauf')).toContainText('Anna');
  });

  test('Nummerneingabe: Status der Nummer, Zeit zählt beim Bestätigen, das Fenster bleibt offen', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await starten(page);
    await page.getByRole('button', { name: /Startnummer/ }).click();
    const fenster = page.getByRole('dialog', { name: 'Zieleingabe' });
    await expect(fenster).toContainText('Nummer eintippen'); // beim Öffnen leer
    await expect(fenster.getByRole('button', { name: 'im Ziel', exact: true })).toBeDisabled();
    await pruefeAnsicht(page);

    await fenster.getByRole('button', { name: 'Ziffer 9' }).click();
    await expect(fenster).toContainText('Unbekannte Nummer');
    await expect(fenster.getByRole('button', { name: 'im Ziel', exact: true })).toBeDisabled();
    await fenster.getByRole('button', { name: 'Eingabe löschen' }).click();
    await expect(fenster).toContainText('Nummer eintippen'); // nur das Feld ist leer, das Fenster bleibt

    await fenster.getByRole('button', { name: 'Ziffer 2' }).click();
    await expect(fenster).toContainText('Ben');
    await expect(fenster).toContainText('unterwegs');
    await fenster.getByRole('button', { name: '✓ Ben im Ziel' }).click();
    await expect(fenster).toContainText(/✓ Ben · \d\d:\d\d erfasst/);
    await expect(fenster).toContainText('bereit für die nächste Nummer');
    await expect(kachel(page, 'Ben')).toContainText('✓');

    await fenster.getByRole('button', { name: 'Ziffer 2' }).click();
    await expect(fenster).toContainText('schon im Ziel · wird nicht noch einmal gezählt');
    await expect(fenster.getByRole('button', { name: 'im Ziel', exact: true })).toBeDisabled();
    await fenster.getByRole('button', { name: 'Letzte Ziffer löschen' }).click();

    await page.keyboard.type('1'); // auch mit einer Tastatur
    await expect(fenster).toContainText('Anna');
    await page.keyboard.press('Enter');
    await expect(kachel(page, 'Anna')).toContainText('✓');
    await fenster.getByRole('button', { name: 'Schließen' }).click();
    await expect(fenster).toHaveCount(0);
  });

  test('„Zuletzt im Ziel“ nimmt eine Erfassung direkt zurück; wer im Ziel ist, wird nicht noch einmal gezählt', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await starten(page);
    await kachel(page, 'Anna').click();
    await expect(kachel(page, 'Anna')).toContainText('✓');
    await expect(page.getByText('von 3 im Ziel')).toBeVisible();
    await kachel(page, 'Anna').click();
    await expect(page.getByText(/Anna: (schon im Ziel|gerade erst erfasst)/)).toBeVisible();
    await page.getByRole('button', { name: 'Anna zurücknehmen' }).click();
    await expect(kachel(page, 'Anna')).toContainText('unterwegs');
    await expect(page.getByRole('button', { name: 'Anna zurücknehmen' })).toHaveCount(0);
  });

  test('Rennen beenden nur nach Rückfrage, mit Hinweis, wer noch unterwegs ist', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await starten(page);
    await kachel(page, 'Anna').click();
    await page.getByRole('button', { name: 'Rennen beenden' }).click();
    const frage = page.getByRole('alertdialog');
    await expect(frage).toContainText('2 Läufer sind noch unterwegs:');
    await expect(frage).toContainText('Ben (02), Cleo (03)');
    await frage.getByRole('button', { name: 'Weiterlaufen lassen' }).click();
    await expect(uhr(page)).toBeVisible();
    await page.getByRole('button', { name: 'Rennen beenden' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Rennen beenden' }).click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
  });

  test('Nachmelden im laufenden Rennen; nach dem Neuladen läuft das Rennen weiter', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben'] });
    await starten(page);
    await kachel(page, 'Anna').click();
    await page.getByRole('button', { name: '+ Nachmeldung' }).click();
    const fenster = page.getByRole('dialog');
    await expect(fenster).toContainText('Die Zeit zählt ab dem gemeinsamen Start.');
    await expect(fenster.getByLabel(/Vorname|Nachname|Geschlecht/)).toHaveCount(0);
    await pruefeAnsicht(page);
    await fenster.getByLabel('Name', { exact: true }).fill('Dana');
    await fenster.getByRole('button', { name: 'Hinzufügen & nächste Person' }).click();
    await expect(fenster.getByLabel('Name', { exact: true })).toHaveValue('');
    await expect(fenster).toContainText('Angemeldet · 3');
    await fenster.getByRole('button', { name: 'Schließen' }).click();
    await expect(kachel(page, 'Dana')).toContainText('unterwegs');

    await page.reload();
    await expect(uhr(page)).toBeVisible();
    await expect(kachel(page, 'Anna')).toContainText('✓');
    await expect(kachel(page, 'Dana')).toContainText('unterwegs');
    await zuMeineEvents(page);
    await expect(karte(page, 'Sonntagslauf')).toContainText('Läuft');
    await expect(page.getByRole('link', { name: 'Zur Rennleitung' })).toBeVisible();
    await pruefeAnsicht(page);
    await page.getByRole('link', { name: 'Zur Rennleitung' }).click();
    await expect(uhr(page)).toBeVisible();
  });

  test('feste Zeit: Runden zählen, mit Ablauf der Laufzeit endet das Rennen', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Stundenlauf', {
      teilnehmer: ['Anna', 'Ben'],
      strecke: async p => {
        await p.getByRole('radio', { name: 'Feste Zeit' }).click();
        await p.getByRole('textbox', { name: 'Laufzeit' }).fill('1');
        await p.getByRole('textbox', { name: 'Laufzeit' }).press('Enter');
        await expect(p.getByRole('textbox', { name: 'Laufzeit' })).toHaveValue('1');
      }
    });
    await starten(page);
    await expect(page.getByText('Noch', { exact: true })).toBeVisible();
    await kachel(page, 'Anna').click();
    await expect(kachel(page, 'Anna')).toContainText('1 Runde');
    await page.clock.fastForward(6000);
    await kachel(page, 'Anna').click();
    await expect(kachel(page, 'Anna')).toContainText('2 Runden');
    await kachel(page, 'Ben').click();
    await page.clock.fastForward(60000);
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    await zuMeineEvents(page);
    await expect(karte(page, 'Stundenlauf')).toContainText('Anna · 2 Runden');
  });
});

test.describe('Race Control · Pace Up', () => {
  test('zwei Runden mit Pause dazwischen: Die nächste Runde startet von Hand, nach der letzten ist das Rennen beendet', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Pace-Abend', { format: 'Pace Up', teilnehmer: ['Anna', 'Ben'], strecke: p => rundenSetzen(p, 2) });
    await expect(page.getByText('Runde 1', { exact: true })).toBeVisible();
    await starten(page);
    await expect(page.getByText(/Pace Up · Runde 1 von 2/i)).toBeVisible();
    await page.clock.fastForward(30000);
    await kachel(page, 'Anna').click();
    await page.clock.fastForward(10000);
    await kachel(page, 'Ben').click();

    await expect(page.getByText('Runde 1 abgeschlossen')).toBeVisible();
    await expect(page.getByText('Runde 2 startest du von Hand, wenn alle bereit sind.')).toBeVisible();
    await expect(page.getByText('Runde 1 ist die Ausgangsrunde ohne Strafe.')).toBeVisible();
    await expect(page.getByText('Stand nach Runde 1')).toBeVisible();
    await pruefeAnsicht(page);

    await starten(page);
    await expect(page.getByText(/Pace Up · Runde 2 von 2/i)).toBeVisible();
    await page.clock.fastForward(25000);
    await kachel(page, 'Anna').click();
    await expect(kachel(page, 'Anna')).toContainText('schneller');
    await page.clock.fastForward(20000);
    await kachel(page, 'Ben').click(); // 45 s nach 40 s: nicht schneller
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    await zuMeineEvents(page);
    await expect(karte(page, 'Pace-Abend')).toContainText('Abgeschlossen · Sieg');
    await expect(karte(page, 'Pace-Abend')).toContainText('Anna · 00:55');
  });

  test('Nachmelden nach dem Start der ersten Runde: Hinweis „außer Wertung“', async ({ page }) => {
    await bisRennenBereit(page, 'Pace-Abend', { format: 'Pace Up', teilnehmer: ['Anna', 'Ben'] });
    await starten(page);
    await page.getByRole('button', { name: '+ Nachmeldung' }).click();
    await expect(page.getByRole('dialog')).toContainText('Pace Up: Wer jetzt dazukommt, läuft ab Runde 2 außer Wertung mit.');
    await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('Dana');
    await page.getByRole('dialog').getByRole('button', { name: 'Dana hinzufügen' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(kachel(page, 'Dana')).toContainText('setzt aus'); // läuft Runde 1 nicht mit und blockiert sie nicht
  });
});

test.describe('Bluetooth-Scanner im Rennen', () => {
  test('nur wenn er für das Event eingeschaltet ist, hört die App auf Scans', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben'] });
    await starten(page);
    await scanne(page, 'LAPS002');
    await expect(kachel(page, 'Ben')).toContainText('unterwegs'); // Scanner aus: nichts passiert
    await expect(page.getByText('Scanner aktiv')).toHaveCount(0);

    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
    await page.getByLabel('Bluetooth-Scanner').click();
    await expect(page.getByLabel('Bluetooth-Scanner')).toBeChecked();
    await page.goBack();
    await expect(page.getByText('Scanner aktiv')).toBeVisible();
    await scanne(page, 'LAPS002');
    await expect(kachel(page, 'Ben')).toContainText('✓');
  });
});
