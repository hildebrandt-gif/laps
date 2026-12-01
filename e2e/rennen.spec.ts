/*
  Browser-Tests des Rennablaufs (Paket 2.3): Rennen bereit, Countdown, Race Control mit Antippen und
  Nummerneingabe, Hinweis bei ungewöhnlich schnellen Zeiten, Zurücknehmen, Pause zwischen den Runden,
  Nachmelden, Rennende, Neuladen mitten im Rennen, Korrekturmodus. Nur erfundene Namen.
  Wo Zeit vergehen muss (Countdown, Doppelscanschutz, Laufzeit), stellt der Test die Uhr des Browsers vor.
*/
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { karte, legeEventAn, merkeToene, pruefeAnsicht, scanne, start, toene, toeneLeeren, tonAbstaende, trageEin, zuMeineEvents } from './hilfen';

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
    // dieselbe Anleitung wie auf der Formatkachel („So funktioniert’s“)
    const regeln = page.getByRole('dialog', { name: 'Klassisches Rennen' });
    await expect(regeln).toContainText('Eine Distanz von Start bis Ziel, zum Beispiel 100 m oder 5 km.');
    await expect(regeln.getByRole('button', { name: 'Dieses Format wählen' })).toHaveCount(0);
    await pruefeAnsicht(page);
    await regeln.getByRole('button', { name: 'Schließen' }).last().click();
    await expect(regeln).toHaveCount(0);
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
    await page.getByRole('status', { name: 'Offene Erfassung' }).getByRole('checkbox', { name: 'Bei diesem Rennen nicht mehr nachfragen' }).click();
    await expect(page.getByText('Ausgeschaltet. Wieder einschalten unter Einstellungen → Optionen.')).toBeVisible(); // wirkt ab dem Schließen der Karte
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

    await expect(page.getByText('Rennen läuft weiter.')).toHaveCount(0); // nur nach einem Neustart
    await page.reload();
    await expect(uhr(page)).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Rennen läuft weiter.' })).toContainText('Alle Zeiten sind gespeichert');
    await expect(kachel(page, 'Anna')).toContainText('✓');
    await expect(kachel(page, 'Dana')).toContainText('unterwegs');
    await pruefeAnsicht(page);
    await page.getByRole('button', { name: 'Hinweis schließen' }).click();
    await expect(page.getByText('Rennen läuft weiter.')).toHaveCount(0);

    // App neu geöffnet (Startseite): direkt zurück in Race Control, mit dem Hinweis
    await page.goto('/');
    await expect(uhr(page)).toBeVisible();
    await expect(page.getByText('Rennen läuft weiter.')).toBeVisible();

    // Wer selbst zu „Meine Events“ wechselt, bleibt dort: Das laufende Rennen steht oben
    await zuMeineEvents(page);
    await expect(karte(page, 'Sonntagslauf')).toContainText('Läuft');
    const held = page.getByRole('region', { name: 'Sonntagslauf' });
    await expect(held).toContainText('Läuft gerade');
    await expect(held.getByRole('timer')).toHaveText(/\d\d:\d\d/);
    await expect(held).toContainText('2 von 3'); // unterwegs
    await expect(page.getByRole('link', { name: 'Zur Rennleitung' })).toBeVisible();
    await pruefeAnsicht(page);
    await page.getByRole('link', { name: 'Zur Rennleitung' }).click();
    await expect(uhr(page)).toBeVisible();
    await expect(page.getByText('Rennen läuft weiter.')).toHaveCount(0);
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

test.describe('Korrekturmodus', () => {
  const zeile = (page: Page, text: RegExp | string) => page.getByRole('region', { name: /Alle Zieleinläufe/ }).getByRole('button', { name: text });
  const korrekturAn = async (page: Page) => {
    await page.getByRole('button', { name: 'Korrekturmodus: aus' }).click();
    await expect(page.getByText('Antippen öffnet jetzt die Korrektur.')).toBeVisible();
  };

  test('Kachel daneben erwischt: Zeit ändern und auf die richtige Person umbuchen; das Rennen läuft sichtbar weiter', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await starten(page);
    await page.clock.fastForward(600_000);
    await kachel(page, 'Anna').click(); // im Ziel war aber Ben
    await korrekturAn(page);
    // Stand und Uhr bleiben in der oberen Leiste sichtbar und laufen weiter
    const leiste = page.getByRole('banner');
    await expect(leiste.getByRole('timer')).toContainText('Rennzeit 10:0');
    // auf dem Smartphone steht der Modus nur im Hinweis darunter (Platz in der Leiste)
    if ((page.viewportSize()?.width ?? 0) > 640) await expect(leiste.getByText('Korrekturmodus', { exact: true })).toBeVisible();
    await page.clock.fastForward(5000);
    await expect(leiste.getByRole('timer')).toContainText('Rennzeit 10:05');
    await pruefeAnsicht(page);

    await zeile(page, /Anna/).click();
    await expect(page.getByText('01 · Ziel · per Antippen')).toBeVisible();
    await expect(page.getByLabel('Zielzeit')).toHaveValue('10:00');
    await page.getByLabel('Zielzeit').fill('abc');
    await page.getByRole('button', { name: 'Zeit speichern' }).click();
    await expect(page.getByRole('alert')).toContainText('Bitte eine Zeit wie 8:47 eingeben.');
    await page.getByLabel('Zielzeit').fill('9:58');
    await page.getByRole('button', { name: 'Zeit speichern' }).click();
    await expect(zeile(page, /Anna/)).toContainText('09:58');
    await expect(zeile(page, /Anna/)).toContainText('Korrektur');
    await pruefeAnsicht(page);

    await page.getByRole('button', { name: /Auf andere Person umbuchen/ }).click();
    const wahl = page.getByRole('dialog', { name: 'Zieleinlauf von Anna umbuchen auf …' });
    await expect(wahl.getByRole('button', { name: /Anna/ })).toHaveCount(0);
    await pruefeAnsicht(page);
    await wahl.getByRole('button', { name: /Ben/ }).click();
    await expect(page.getByText('Zieleinlauf von Anna auf Ben umgebucht')).toBeVisible();
    await expect(zeile(page, /Ben/)).toContainText('09:58');
    await expect(zeile(page, /Anna/)).toHaveCount(0);

    await page.getByRole('button', { name: 'Korrekturmodus beenden' }).click();
    await expect(kachel(page, 'Ben')).toContainText('✓ 09:58');
    await expect(kachel(page, 'Anna')).toContainText('unterwegs');
  });

  test('im Korrekturmodus wird weiter erfasst; Zieleinlauf löschen, Aufgabe eintragen und zurücknehmen, nicht angetreten', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana'], aus: ['Start-Countdown'] });
    await starten(page);
    await page.clock.fastForward(8000);
    await korrekturAn(page);
    await expect(page.getByText('Noch kein Zieleinlauf.')).toBeVisible();

    // Nummerneingabe bleibt erreichbar: Die Erfassung ist ungewöhnlich schnell und steht als „offen“ im Verlauf
    await page.getByRole('button', { name: /Startnummer/ }).click();
    const fenster = page.getByRole('dialog', { name: 'Zieleingabe' });
    await fenster.getByRole('button', { name: 'Ziffer 1' }).click();
    await fenster.getByRole('button', { name: '✓ Anna im Ziel' }).click();
    await fenster.getByRole('button', { name: 'Schließen' }).click();
    await expect(page.getByRole('banner').getByText('1 offen')).toBeVisible();
    await expect(page.getByRole('status', { name: 'Offene Erfassung' })).toHaveCount(0); // die Karte würde die Korrektur verdecken
    await zeile(page, /offen.*Anna/).click();
    await expect(page.getByText('Die Erfassung wurde zurückgehalten und zählt noch nicht.')).toBeVisible();
    await pruefeAnsicht(page);
    await page.getByRole('button', { name: 'Trotzdem zählen' }).click();
    await expect(zeile(page, /Ziel.*Anna/)).toContainText('00:08');
    await expect(page.getByRole('banner').getByText('1 offen')).toHaveCount(0);

    await zeile(page, /Anna/).click();
    await page.getByRole('button', { name: /Zieleinlauf löschen/ }).click();
    await expect(page.getByText('Zieleinlauf von Anna gelöscht')).toBeVisible();
    await expect(zeile(page, /Ziel.*Anna/)).toHaveCount(0);

    await page.getByRole('button', { name: 'Person wählen' }).click();
    await page.getByRole('dialog', { name: 'Person wählen' }).getByRole('button', { name: /Cleo/ }).click();
    await page.getByRole('button', { name: /Aufgabe eintragen/ }).click();
    await expect(page.getByText('Aufgabe von Cleo eingetragen')).toBeVisible();
    await expect(page.getByText('03 · aufgegeben')).toBeVisible();
    await page.getByRole('button', { name: /Wieder ins Rennen holen/ }).click();
    await expect(page.getByText('03 · unterwegs')).toBeVisible();

    await page.getByRole('button', { name: 'Person wählen' }).click();
    await page.getByRole('dialog', { name: 'Person wählen' }).getByLabel('Name oder Nummer suchen').fill('dan');
    await page.getByRole('dialog', { name: 'Person wählen' }).getByRole('button', { name: /Dana/ }).click();
    await page.getByRole('button', { name: /^Nicht angetreten/ }).click();
    await expect(page.getByText('04 · nicht angetreten')).toBeVisible();
    await page.getByRole('button', { name: 'Korrekturmodus beenden' }).click();
    await expect(kachel(page, 'Dana')).toContainText('nicht angetreten');
    await expect(kachel(page, 'Cleo')).toContainText('unterwegs');
    await expect(kachel(page, 'Anna')).toContainText('unterwegs');
  });

  test('Pace Up: Beim Umbuchen wird nachgefragt, wenn die Zielperson in der Runde schon eine Zeit hat', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Pace-Abend', { format: 'Pace Up', teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await starten(page);
    await page.clock.fastForward(30000);
    await kachel(page, 'Anna').click();
    await page.clock.fastForward(10000);
    await kachel(page, 'Ben').click();
    await korrekturAn(page);
    await expect(page.getByRole('banner').getByRole('timer')).toContainText('Runde 1 · 00:4');
    // Suche über der Liste: filtert sofort nach Name oder Nummer
    const suche = page.getByRole('region', { name: /Alle Zieleinläufe/ }).getByLabel('Name oder Nummer suchen');
    await suche.fill('ann');
    await expect(zeile(page, /Ben/)).toHaveCount(0);
    await expect(zeile(page, /Anna/)).toHaveCount(1);
    await suche.fill('02');
    await expect(zeile(page, /Ben/)).toHaveCount(1);
    await suche.fill('xyz');
    await expect(page.getByText('Niemand gefunden.')).toBeVisible();
    await suche.fill('');
    await zeile(page, /Ben/).click();
    await expect(page.getByLabel('Zeit dieser Runde')).toHaveValue('00:40');
    await page.getByRole('button', { name: /Auf andere Person umbuchen/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: /Anna/ }).click();
    const frage = page.getByRole('alertdialog');
    await expect(frage).toContainText('Anna hat für diese Runde schon eine Erfassung.');
    await frage.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(zeile(page, /Ben/)).toContainText('00:40'); // nichts geändert

    await page.getByRole('button', { name: /Auf andere Person umbuchen/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: /Anna/ }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Ersetzen' }).click();
    await expect(page.getByText('Zieleinlauf von Ben auf Anna umgebucht')).toBeVisible();
    await expect(zeile(page, /Anna/)).toHaveCount(1);
    await expect(zeile(page, /Anna/)).toContainText('00:40');
    await expect(zeile(page, /Ben/)).toHaveCount(0);

    // Ben läuft nicht mehr mit: Er wird in dieser Runde nicht mehr erwartet
    await page.getByRole('button', { name: 'Person wählen' }).click();
    await page.getByRole('dialog', { name: 'Person wählen' }).getByRole('button', { name: /Ben/ }).click();
    await page.getByRole('button', { name: /Läuft nicht mehr mit/ }).click();
    await expect(page.getByText('Ben läuft nicht mehr mit')).toBeVisible();
    await page.getByRole('button', { name: /Wieder ins Rennen holen/ }).click(); // war ein Versehen
    await expect(page.getByText('Ben ist wieder im Rennen')).toBeVisible();
    await page.getByRole('button', { name: 'Korrekturmodus beenden' }).click();
    await expect(kachel(page, 'Ben')).toContainText('unterwegs');
    await expect(kachel(page, 'Anna')).toContainText('✓ 00:40');
  });

  test('Pace Up: In der Pause lässt sich eine Rundenzeit korrigieren; Strafen und Stand werden neu berechnet', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Pace-Abend', { format: 'Pace Up', teilnehmer: ['Anna', 'Ben'], strecke: p => rundenSetzen(p, 3) });
    await starten(page);
    await page.clock.fastForward(30000);
    await kachel(page, 'Anna').click();
    await page.clock.fastForward(10000);
    await kachel(page, 'Ben').click();
    await expect(page.getByText('Runde 1 abgeschlossen')).toBeVisible();
    await page.getByRole('button', { name: 'Korrekturmodus', exact: true }).click();
    await expect(page.getByText('Antippen öffnet die Korrektur.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Startnummer/ })).toHaveCount(0); // in der Pause wird nichts erfasst
    await zeile(page, /Ben/).click();
    await page.getByLabel('Zeit dieser Runde').fill('0:25');
    await page.getByRole('button', { name: 'Zeit speichern' }).click();
    await expect(page.getByText('Zeit von Ben gespeichert')).toBeVisible();
    await page.getByRole('button', { name: 'Korrekturmodus beenden' }).click();
    await expect(page.getByText('Runde 1 abgeschlossen')).toBeVisible();
    await expect(page.getByText('R1: 00:25')).toBeVisible();
  });

  test('feste Zeit: Eine nach dem Ablauf fehlende Runde wird mit der Rennzeit nachgetragen – aber nur, wenn sie vor dem Ablauf lag', async ({ page }) => {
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
    await page.clock.fastForward(10000);
    await kachel(page, 'Anna').click();
    await expect(kachel(page, 'Anna')).toContainText('1 Runde');
    await page.clock.fastForward(60000);
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();

    await page.getByRole('button', { name: 'Korrekturmodus', exact: true }).click();
    await page.getByRole('button', { name: 'Person wählen' }).click();
    await page.getByRole('dialog', { name: 'Person wählen' }).getByRole('button', { name: /Anna/ }).click();
    const feld = page.getByLabel('Runde 2 nachtragen · Rennzeit beim Zieleinlauf');
    await feld.fill('1:03'); // tatsächlich nach dem Ablauf: bleibt ungültig
    await page.getByRole('button', { name: 'Zeit nachtragen' }).click();
    await expect(page.getByText('Dieser Zeitpunkt liegt nach dem Ablauf der Laufzeit. Die Runde bleibt ungültig.')).toBeVisible();
    await feld.fill('0:58'); // versehentlich zu spät erfasst, tatsächlich vor dem Ablauf im Ziel
    await page.getByRole('button', { name: 'Zeit nachtragen' }).click();
    await expect(page.getByText('Zeit für Anna nachgetragen')).toBeVisible();
    await expect(zeile(page, /Runde 2.*Anna/)).toContainText('00:48');
    await zuMeineEvents(page);
    await expect(karte(page, 'Stundenlauf')).toContainText('Anna · 2 Runden');
  });
});

test.describe('Töne', () => {
  test('jede Aktion hat ihren Ton: Countdown, Startsignal, Zieleinlauf, Hinweis, Runde abgeschlossen, Rennende', async ({ page }) => {
    await merkeToene(page);
    await page.clock.install();
    await bisRennenBereit(page, 'Pace-Abend', { format: 'Pace Up', teilnehmer: ['Anna', 'Ben'], aus: ['Sicherheitsnachfrage'], strecke: p => rundenSetzen(p, 2) });
    await toeneLeeren(page);
    await starten(page);
    await page.clock.runFor(11500); // Countdown ab 10, Töne bei 3, 2, 1, Startsignal bei 0
    await page.clock.runFor(30000);
    await kachel(page, 'Anna').click();
    await expect(kachel(page, 'Anna')).toContainText('✓');
    await kachel(page, 'Anna').click(); // schon im Ziel: Hinweis
    await page.clock.runFor(6000);
    await kachel(page, 'Ben').click();
    await expect(page.getByText('Runde 1 abgeschlossen')).toBeVisible();
    await page.clock.runFor(600);
    await starten(page);
    await page.clock.runFor(11500);
    await page.clock.runFor(20000);
    await kachel(page, 'Anna').click();
    await page.clock.runFor(6000);
    await kachel(page, 'Ben').click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    await page.clock.runFor(600);
    expect(await toene(page)).toEqual([
      'countdown', 'countdown', 'countdown', 'start', 'ziel', 'hinweis', 'ziel', 'runde',
      'countdown', 'countdown', 'countdown', 'start', 'ziel', 'ziel', 'ende'
    ]);
  });

  test('der Ton kommt sofort beim Tipp, nicht erst nach dem Speichern', async ({ page }) => {
    await merkeToene(page);
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await toeneLeeren(page);
    await starten(page);
    await kachel(page, 'Anna').click();
    await expect(kachel(page, 'Anna')).toContainText('✓');
    await kachel(page, 'Ben').click();
    await expect(kachel(page, 'Ben')).toContainText('✓');
    expect(await toene(page)).toEqual(['start', 'ziel', 'ziel']);
    for (const ms of await tonAbstaende(page)) expect(ms).toBeLessThan(50); // Richtwert aus design/AENDERUNGEN.md
  });

  test('ohne die Option „Töne“ bleibt es still', async ({ page }) => {
    await merkeToene(page);
    await bisRennenBereit(page, 'Stiller Lauf', { teilnehmer: ['Dana'], aus: ['Start-Countdown', 'Sicherheitsnachfrage', 'Töne'] });
    await toeneLeeren(page);
    await starten(page);
    await kachel(page, 'Dana').click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    expect(await toene(page)).toEqual([]);
  });
});

test.describe('Race Control auf dem iPad', () => {
  test('im Querformat dockt die Nummerneingabe rechts an: Kacheln, Suche und Filter bleiben bedienbar', async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) <= 1000, 'schmal bleibt es beim überlagernden Fenster bzw. Blatt von unten');
    const namen = ['Anna', 'Ben', 'Cleo', 'Dana', 'Emil', 'Finn', 'Gina', 'Hanna', 'Ida', 'Jan', 'Kim', 'Lea'];
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: namen });
    await starten(page);
    await page.getByRole('button', { name: /Startnummer/ }).click();
    const fenster = page.getByRole('dialog', { name: 'Zieleingabe' });
    await expect(fenster).toBeVisible();
    const links = (await fenster.boundingBox())!.x;
    const rechteKante = async (teil: ReturnType<typeof kachel>) => { const b = (await teil.boundingBox())!; return b.x + b.width; };
    for (const name of namen) expect(await rechteKante(kachel(page, name))).toBeLessThanOrEqual(links);
    expect(await rechteKante(uhr(page))).toBeLessThanOrEqual(links); // die Rennzeit bleibt sichtbar
    expect((await kachel(page, 'Anna').boundingBox())!.height).toBeGreaterThanOrEqual(80); // Kacheln bleiben gleich groß
    await pruefeAnsicht(page);

    // Antippen, Suchen und Filtern gehen weiter, während die Nummerneingabe offen ist
    await kachel(page, 'Lea').click();
    await expect(kachel(page, 'Lea')).toContainText('✓');
    await page.getByRole('main').getByLabel('Name oder Nummer suchen').fill('12'); // Ziffern in der Suche landen nicht in der Nummerneingabe
    await expect(kachel(page, 'Lea')).toBeVisible();
    await expect(kachel(page, 'Anna')).toHaveCount(0);
    await expect(fenster).toContainText('Nummer eintippen');
    await page.getByRole('main').getByLabel('Name oder Nummer suchen').fill('');
    await page.getByRole('button', { name: /^Unterwegs 11/ }).click();
    await expect(kachel(page, 'Lea')).toHaveCount(0);
    await fenster.getByRole('button', { name: 'Ziffer 3' }).click();
    await fenster.getByRole('button', { name: '✓ Cleo im Ziel' }).click();
    await expect(kachel(page, 'Cleo')).toHaveCount(0); // im Ziel, also nicht mehr unter „Unterwegs“
    await fenster.getByRole('button', { name: 'Schließen' }).click();
    await expect(page.getByRole('button', { name: /^Unterwegs 10/ })).toBeVisible();
  });
});

test.describe('Pace Up · Rennen beenden', () => {
  test('mit Rückfrage: Eine laufende Runde zählt nicht, gewertet werden die abgeschlossenen Runden', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Pace-Abend', { format: 'Pace Up', teilnehmer: ['Anna', 'Ben'], strecke: p => rundenSetzen(p, 4) });
    await starten(page);
    await page.clock.fastForward(30000);
    await kachel(page, 'Anna').click();
    await page.clock.fastForward(10000);
    await kachel(page, 'Ben').click();
    await expect(page.getByText('Runde 1 abgeschlossen')).toBeVisible();

    // in der Pause
    await page.getByRole('button', { name: 'Rennen beenden' }).click();
    const frage = page.getByRole('alertdialog');
    await expect(frage).toContainText('Gewertet wird die eine abgeschlossene Runde. Die restlichen 3 Runden entfallen.');
    await pruefeAnsicht(page);
    await frage.getByRole('button', { name: 'Weiterlaufen' }).click();

    // während Runde 2: Sie zählt dann nicht – auch nicht für Ben, der schon im Ziel ist
    await starten(page);
    await page.clock.fastForward(20000);
    await kachel(page, 'Ben').click();
    await expect(kachel(page, 'Ben')).toContainText('✓');
    await page.getByRole('button', { name: 'Rennen beenden' }).click();
    await expect(frage).toContainText('Runde 2 läuft noch und zählt dann nicht.');
    await expect(frage).toContainText('Gewertet wird die eine abgeschlossene Runde.');
    await frage.getByRole('button', { name: 'Rennen beenden' }).click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    await zuMeineEvents(page);
    await expect(karte(page, 'Pace-Abend')).toContainText('Abgeschlossen · Sieg');
    await expect(karte(page, 'Pace-Abend')).toContainText('Anna · 00:30');
  });
});

test.describe('Neue Version der App', () => {
  test('der Hinweis erscheint ohne Neuladen, sobald die App wieder nach vorn kommt – aber nicht, solange ein Rennen läuft', async ({ page, context, baseURL }) => {
    await start(page);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben'] });
    await starten(page);
    await expect(uhr(page)).toBeVisible();

    // Auf dem Server liegt eine neue Fassung (der Testserver liefert sie mit diesem Cookie aus).
    // Die App fragt selbst nach, wenn sie wieder in den Vordergrund kommt – ohne Neuladen.
    await context.addCookies([{ name: 'laps-test-neue-fassung', value: '1', url: baseURL! }]);
    // (während die Seite neu lädt, gibt es kurz keine Antwort)
    const wartet = () => page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => !!r?.waiting)).catch(() => null);
    const hinweis = page.getByText('Eine neue Version von LAPS ist bereit.');
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect.poll(wartet).toBe(true);
    await expect(hinweis).toHaveCount(0); // das Rennen läuft: kein Hinweis

    await page.getByRole('button', { name: 'Rennen beenden' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Rennen beenden' }).click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    await zuMeineEvents(page);
    await expect(hinweis).toBeVisible();
    await pruefeAnsicht(page);

    // Antippen lädt die neue Fassung; danach ist der Hinweis weg und nichts wartet mehr
    await page.getByRole('button', { name: 'Jetzt aktualisieren' }).click();
    await expect.poll(wartet).toBe(false);
    await expect(page.getByRole('heading', { name: 'Alle Events' })).toBeVisible();
    await expect(hinweis).toHaveCount(0);
    await expect(karte(page, 'Sonntagslauf')).toContainText('Abgeschlossen');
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
