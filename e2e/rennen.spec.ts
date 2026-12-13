/*
  Browser-Tests des Rennablaufs (Paket 2.3): Rennen bereit, Countdown, Race Control mit Antippen und
  Nummerneingabe, Hinweis bei ungewöhnlich schnellen Zeiten, Zurücknehmen, Pause zwischen den Runden,
  Nachmelden, Rennende, Neuladen mitten im Rennen, Korrekturmodus. Nur erfundene Namen.
  Wo Zeit vergehen muss (Countdown, Doppelscanschutz, Laufzeit), stellt der Test die Uhr des Browsers vor.
*/
import { test, expect } from './hilfen';
import type { Page } from '@playwright/test';
import { aktion, aktionsKnopf, bisRennenBereit, kachel, karte, korrektur, mehr, merkeToene, neuLaden, pruefeAnsicht, rundenSetzen, scanne, start, starten, toene, toeneLeeren, tonAbstaende, uhr, zuMeineEvents } from './hilfen';

test.describe('Rennen bereit', () => {
  test('wer fehlt, wird als „nicht angetreten“ markiert und lässt sich zurückholen; die Regeln stehen bereit, der Kasten „Ansage vor dem Start“ entfällt', async ({ page }) => {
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

    await expect(page.getByText('Ansage vor dem Start')).toHaveCount(0);
    await page.getByRole('button', { name: 'Regeln zeigen' }).click();
    // dieselbe Anleitung wie auf der Formatkachel („So funktioniert’s“)
    const regeln = page.getByRole('dialog', { name: 'Classic Race' });
    await expect(regeln).toContainText('Eine Distanz von Start bis Ziel, zum Beispiel 100 m oder 5 km.');
    await expect(regeln.getByRole('button', { name: 'Dieses Format wählen' })).toHaveCount(0);
    await pruefeAnsicht(page);
    await regeln.getByRole('button', { name: 'Schließen' }).last().click();
    await expect(regeln).toHaveCount(0);
    await expect(page.getByText('Ansage vorlesen')).toHaveCount(0);
    await pruefeAnsicht(page);
  });

  test('Countdown ab 3 (3, 2, 1, Start), bei 0 „LOS!“ und die Zeit läuft; Abbrechen startet nichts', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben'], aus: [] });
    await expect(page.getByText('Countdown ab 3 · mit Tönen')).toBeVisible();
    await starten(page);
    await expect(page.getByText('Bei 0 startet die Zeit')).toBeVisible();
    await page.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(page.getByText('Startbereit', { exact: true }).first()).toBeVisible();

    await starten(page);
    await expect(page.getByRole('dialog', { name: 'Start' })).toContainText('3');
    await expect(page.getByRole('dialog', { name: 'Start' })).not.toContainText('10');
    await page.clock.fastForward(1100);
    await expect(page.getByRole('dialog', { name: 'Start' })).toContainText('2');
    await page.clock.fastForward(2000);
    await expect(page.getByText('LOS!')).toBeVisible();
    await page.clock.fastForward(1500);
    await expect(uhr(page)).toBeVisible();
    await expect(page.getByText('Rennen läuft')).toBeVisible();
  });
});

test.describe('Race Control · Classic Race', () => {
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
    await page.getByRole('status', { name: 'Offene Erfassung' }).getByRole('checkbox', { name: 'Bei diesem Rennen keine Hinweise mehr' }).click();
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
    await expect(fenster.getByText('An der Ziellinie bestätigen', { exact: true })).toBeVisible(); // Unterzeile des leeren Felds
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
    await aktion(page, 'Rennen beenden');
    const frage = page.getByRole('alertdialog');
    await expect(frage).toContainText('2 Läufer sind noch unterwegs:');
    await expect(frage).toContainText('Ben (02), Cleo (03)');
    await frage.getByRole('button', { name: 'Weiterlaufen lassen' }).click();
    await expect(uhr(page)).toBeVisible();
    await aktion(page, 'Rennen beenden');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Rennen beenden' }).click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
  });

  test('Nachmelden im laufenden Rennen; nach dem Neuladen läuft das Rennen weiter', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben'] });
    await starten(page);
    await kachel(page, 'Anna').click();
    await aktion(page, 'Teilnehmer nachmelden');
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
    // Die Leiste mit den drei Reitern steht auch unter „Einstellungen“: von dort direkt zurück zu Race Control
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
    await expect(page.getByLabel('Eventname')).toHaveValue('Sonntagslauf');
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Race Control' }).click();
    await expect(uhr(page)).toBeVisible();
    await neuLaden(page);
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
    // große Kachel: „✓ 00:25 · schneller“; auf dem Smartphone der Kurztext „✓ 00:25“ (Grün sagt „schneller“)
    await expect(kachel(page, 'Anna')).toContainText((page.viewportSize()?.width ?? 0) > 640 ? '✓ 00:25 · schneller' : '✓ 00:25');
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
    await aktion(page, 'Teilnehmer nachmelden');
    await expect(page.getByRole('dialog')).toContainText('Läuft ab Runde 2 mit · außer Wertung'); // auch während der laufenden Runde möglich
    await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('Dana');
    await page.getByRole('dialog').getByRole('button', { name: 'Dana hinzufügen' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(kachel(page, 'Dana')).toContainText('setzt aus'); // läuft Runde 1 nicht mit und blockiert sie nicht
  });
});

test.describe('Korrekturmodus', () => {
  // Teilpaket 2.18: links eine Zeile je Person, rechts die Karte mit allen Erfassungen der gewählten Person
  const korrekturAn = async (page: Page) => {
    await aktion(page, 'Korrekturmodus');
    await expect(page.getByText('Antippen öffnet jetzt die Korrektur.')).toBeVisible();
  };

  test('Kachel daneben erwischt: Zeit ändern und auf die richtige Person umbuchen; das Rennen läuft sichtbar weiter', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await starten(page);
    await page.clock.fastForward(600_000);
    await kachel(page, 'Anna').click(); // im Ziel war aber Ben
    await expect(kachel(page, 'Anna')).toContainText('✓');
    await kachel(page, 'Anna').click(); // versehentlich doppelt angetippt
    await korrekturAn(page);
    // eine Zeile je Person in Startnummern-Reihenfolge, rechts der Stand; kein „Person wählen“, kein Kästchen
    await expect(korrektur.liste(page).locator('.kr-zeile')).toHaveText([/01\s*Anna\s*✓ im Ziel · 10:00/, /02\s*Ben\s*unterwegs$/, /03\s*Cleo\s*unterwegs$/]);
    await expect(page.getByRole('button', { name: 'Person wählen' })).toHaveCount(0);
    await expect(page.getByRole('checkbox')).toHaveCount(0);
    await expect(page.getByText('Links eine Person antippen')).toBeVisible({ visible: (page.viewportSize()?.width ?? 0) > 1000 });
    // Stand und Uhr bleiben in der oberen Leiste sichtbar und laufen weiter
    const leiste = page.getByRole('banner');
    await expect(leiste.getByRole('timer')).toContainText('Rennzeit 10:');
    // auf dem Smartphone steht der Modus nur im Hinweis darunter (Platz in der Leiste)
    if ((page.viewportSize()?.width ?? 0) > 640) await expect(leiste.getByText('Korrekturmodus', { exact: true })).toBeVisible();
    await page.clock.fastForward(5000);
    await expect(leiste.getByRole('timer')).toContainText(/Rennzeit 10:(0[5-9]|[1-5]\d)/); // die Uhr läuft weiter
    await pruefeAnsicht(page);

    // Anna antippen: alle ihre Erfassungen in zeitlicher Reihenfolge, der Doppeltipp gelb mit seinem Grund
    await korrektur.waehle(page, 'Anna');
    const karte = korrektur.karte(page);
    await expect(karte.getByText('01 · im Ziel · 10:00')).toBeVisible();
    await expect(karte).toContainText('Erfassungen · 2');
    await expect(korrektur.erfassungen(page)).toHaveText([/Ziel\s*10:00\s*Antippen/, /nicht gezählt\s*10:00\s*Doppeltipp/]);
    await expect(karte.locator('.kr-erf-zeile.ohne')).toHaveText(/nicht gezählt/); // gelb hervorgehoben
    await expect(page.getByLabel('Zielzeit')).toHaveCount(0); // bei zwei Erfassungen ist keine von selbst offen
    await pruefeAnsicht(page);

    // eine Erfassung antippen öffnet sie an Ort und Stelle
    await korrektur.erfassungen(page).first().click();
    await expect(korrektur.erfassungen(page).first()).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByLabel('Zielzeit')).toHaveValue('10:00');
    await page.getByLabel('Zielzeit').fill('abc');
    await page.getByRole('button', { name: 'Zeit speichern' }).click();
    await expect(page.getByRole('alert')).toContainText('Bitte eine Zeit wie 8:47 eingeben.');
    await page.getByLabel('Zielzeit').fill('9:58');
    await page.getByRole('button', { name: 'Zeit speichern' }).click();
    await expect(korrektur.erfassungen(page).first()).toHaveText(/Ziel\s*09:58\s*Korrektur/);
    await expect(page.getByLabel('Zielzeit')).toHaveValue('09:58'); // bleibt offen
    await pruefeAnsicht(page);

    // immer nur eine offen: Die nicht gezählte hat „Trotzdem zählen“ als Hauptknopf
    await korrektur.erfassungen(page).nth(1).click();
    await expect(page.getByLabel('Zielzeit')).toHaveCount(0);
    await expect(karte).toContainText('Doppelt angetippt: innerhalb von 5 Sekunden nach einer Erfassung derselben Person. Zählt nicht.');
    await expect(karte.getByRole('button', { name: 'Trotzdem zählen' })).toBeVisible();
    await pruefeAnsicht(page);
    await korrektur.erfassungen(page).nth(1).click(); // noch einmal antippen klappt sie zu
    await expect(karte.getByRole('button', { name: 'Trotzdem zählen' })).toHaveCount(0);

    await korrektur.erfassungen(page).first().click();
    await expect(karte.getByRole('button', { name: 'Auf andere Person umbuchen' })).toHaveText('Umbuchen');
    await karte.getByRole('button', { name: 'Auf andere Person umbuchen' }).click();
    const wahl = page.getByRole('dialog', { name: 'Zieleinlauf von Anna umbuchen auf …' });
    await expect(wahl.getByRole('button', { name: /Anna/ })).toHaveCount(0);
    await pruefeAnsicht(page);
    await wahl.getByRole('button', { name: /Ben/ }).click();
    await expect(page.getByText('Zieleinlauf von Anna auf Ben umgebucht')).toBeVisible();
    // weiter bei Ben: Sein Zieleinlauf ist die einzige Erfassung und deshalb gleich offen
    await expect(karte.getByText('02 · im Ziel · 09:58')).toBeVisible();
    await expect(page.getByLabel('Zielzeit')).toHaveValue('09:58');
    await korrektur.zu(page);
    await expect(korrektur.person(page, 'Ben')).toContainText('✓ im Ziel · 09:58');
    await expect(korrektur.person(page, 'Anna')).toContainText('unterwegs');

    await korrektur.beenden(page);
    await expect(kachel(page, 'Ben')).toContainText('✓ 09:58');
    await expect(kachel(page, 'Anna')).toContainText('unterwegs');
  });

  test('im Korrekturmodus wird weiter erfasst; Zieleinlauf löschen, Aufgabe eintragen und zurücknehmen, nicht angetreten', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana'], aus: ['Start-Countdown'] });
    await starten(page);
    await page.clock.fastForward(8000);
    await korrekturAn(page);
    // noch keine Erfassung: Die Personen stehen trotzdem alle da
    await expect(korrektur.liste(page).locator('.kr-zeile')).toHaveCount(4);

    // Nummerneingabe bleibt erreichbar: Die Erfassung ist ungewöhnlich schnell und steht als „offen“ bei der Person
    await page.getByRole('button', { name: /Startnummer/ }).click();
    const fenster = page.getByRole('dialog', { name: 'Zieleingabe' });
    await fenster.getByRole('button', { name: 'Ziffer 1' }).click();
    await fenster.getByRole('button', { name: '✓ Anna im Ziel' }).click();
    await fenster.getByRole('button', { name: 'Schließen' }).click();
    await expect(page.getByRole('banner').getByText('1 offen')).toBeVisible();
    await expect(page.getByRole('status', { name: 'Offene Erfassung' })).toHaveCount(0); // die Karte würde die Korrektur verdecken
    await expect(korrektur.person(page, 'Anna')).toContainText('offene Erfassung');
    await korrektur.waehle(page, 'Anna');
    // genau eine Erfassung: Sie ist gleich offen
    await expect(korrektur.erfassungen(page)).toHaveText([/offen\s*00:08\s*zu schnell/]);
    await expect(page.getByText('Die Erfassung wurde zurückgehalten und zählt noch nicht.')).toBeVisible();
    await expect(korrektur.karte(page).getByRole('button', { name: 'Verwerfen' })).toBeVisible();
    await pruefeAnsicht(page);
    await page.getByRole('button', { name: 'Trotzdem zählen' }).click();
    await expect(korrektur.erfassungen(page)).toHaveText([/Ziel\s*00:08\s*Nummer/]);
    await expect(page.getByRole('banner').getByText('1 offen')).toHaveCount(0);

    await page.getByRole('button', { name: 'Zieleinlauf löschen' }).click();
    await expect(page.getByText('Zieleinlauf von Anna gelöscht')).toBeVisible();
    await expect(korrektur.karte(page).getByText('01 · unterwegs')).toBeVisible();
    await expect(korrektur.karte(page)).toContainText('Erfassungen · 0');
    await expect(korrektur.person(page, 'Anna')).toContainText('unterwegs');

    await korrektur.waehle(page, 'Cleo');
    await expect(korrektur.karte(page)).toContainText('Erfassungen · 0');
    await expect(korrektur.karte(page)).toContainText('Status ändern');
    await page.getByRole('button', { name: /Aufgabe eintragen/ }).click();
    await expect(page.getByText('Aufgabe von Cleo eingetragen')).toBeVisible();
    await expect(page.getByText('03 · aufgegeben')).toBeVisible();
    await page.getByRole('button', { name: /Wieder ins Rennen holen/ }).click();
    await expect(page.getByText('03 · unterwegs')).toBeVisible();

    await korrektur.zu(page);
    await korrektur.liste(page).getByLabel('Name oder Nummer suchen').fill('dan');
    await expect(korrektur.liste(page).locator('.kr-zeile')).toHaveCount(1);
    await korrektur.waehle(page, 'Dana');
    await page.getByRole('button', { name: /^Nicht angetreten/ }).click();
    await expect(page.getByText('04 · nicht angetreten')).toBeVisible();
    await korrektur.beenden(page);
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
    // der Stand nennt die laufende Runde und die Zeit dieser Runde
    await expect(korrektur.liste(page).locator('.kr-zeile')).toHaveText([/Anna\s*✓ im Ziel · 00:30/, /Ben\s*✓ im Ziel · 00:40/, /Cleo\s*unterwegs · Runde 1/]);
    // Suche über der Liste: filtert sofort nach Name oder Nummer
    const suche = korrektur.liste(page).getByLabel('Name oder Nummer suchen');
    await suche.fill('ann');
    await expect(korrektur.person(page, 'Ben')).toHaveCount(0);
    await expect(korrektur.person(page, 'Anna')).toHaveCount(1);
    await suche.fill('02');
    await expect(korrektur.person(page, 'Ben')).toHaveCount(1);
    await suche.fill('xyz');
    await expect(page.getByText('Niemand gefunden.')).toBeVisible();
    await suche.fill('');
    await korrektur.waehle(page, 'Ben');
    await expect(page.getByLabel('Zeit dieser Runde')).toHaveValue('00:40');
    await page.getByRole('button', { name: 'Auf andere Person umbuchen' }).click();
    await page.getByRole('dialog').getByRole('button', { name: /Anna/ }).click();
    const frage = page.getByRole('alertdialog');
    await expect(frage).toContainText('Anna hat für diese Runde schon eine Erfassung.');
    await frage.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(korrektur.erfassungen(page)).toHaveText([/Runde 1\s*00:40/]); // nichts geändert

    await page.getByRole('button', { name: 'Auf andere Person umbuchen' }).click();
    await page.getByRole('dialog').getByRole('button', { name: /Anna/ }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Ersetzen' }).click();
    await expect(page.getByText('Zieleinlauf von Ben auf Anna umgebucht')).toBeVisible();
    await korrektur.zu(page);
    await expect(korrektur.person(page, 'Anna')).toContainText('✓ im Ziel · 00:40');
    await expect(korrektur.person(page, 'Ben')).toContainText('unterwegs · Runde 1');

    // Ben läuft nicht mehr mit: Er wird in dieser Runde nicht mehr erwartet
    await korrektur.waehle(page, 'Ben');
    await page.getByRole('button', { name: /Läuft nicht mehr mit/ }).click();
    await expect(page.getByText('Ben läuft nicht mehr mit')).toBeVisible();
    await page.getByRole('button', { name: /Wieder ins Rennen holen/ }).click(); // war ein Versehen
    await expect(page.getByText('Ben ist wieder im Rennen')).toBeVisible();
    await korrektur.beenden(page);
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
    await aktion(page, 'Korrekturmodus');
    await expect(page.getByText('Antippen öffnet die Korrektur.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Startnummer/ })).toHaveCount(0); // in der Pause wird nichts erfasst
    await korrektur.waehle(page, 'Ben');
    await page.getByLabel('Zeit dieser Runde').fill('0:25');
    await page.getByRole('button', { name: 'Zeit speichern' }).click();
    await expect(page.getByText('Zeit von Ben gespeichert')).toBeVisible();
    await korrektur.beenden(page);
    await expect(page.getByText('Runde 1 abgeschlossen')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Am Start für Runde 2' }).getByRole('listitem').filter({ hasText: 'Ben' })).toContainText('✓ 00:25');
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

    await aktion(page, 'Korrekturmodus');
    await korrektur.waehle(page, 'Anna');
    // unter den Erfassungen: „Erfassung nachtragen“
    await korrektur.karte(page).getByRole('button', { name: 'Erfassung nachtragen' }).click();
    const feld = page.getByLabel('Runde 2 nachtragen · Rennzeit beim Zieleinlauf');
    await feld.fill('1:03'); // tatsächlich nach dem Ablauf: bleibt ungültig
    await page.getByRole('button', { name: 'Zeit nachtragen' }).click();
    await expect(page.getByText('Dieser Zeitpunkt liegt nach dem Ablauf der Laufzeit. Die Runde bleibt ungültig.')).toBeVisible();
    await feld.fill('0:58'); // versehentlich zu spät erfasst, tatsächlich vor dem Ablauf im Ziel
    await page.getByRole('button', { name: 'Zeit nachtragen' }).click();
    await expect(page.getByText('Zeit für Anna nachgetragen')).toBeVisible();
    // die nachgetragene Runde steht in der Liste und ist offen
    await expect(korrektur.erfassungen(page)).toHaveText([/Runde 1\s*00:10\s*bei 00:10\s*Antippen/, /Runde 2\s*00:48\s*bei 00:58\s*Korrektur/]);
    await expect(page.getByLabel('Zeit dieser Runde')).toHaveValue('00:48');
    await zuMeineEvents(page);
    await expect(karte(page, 'Stundenlauf')).toContainText('Anna · 2 Runden');
  });
});

test.describe('Töne', () => {
  test('jede Aktion hat ihren Ton: Countdown, Startsignal, Zieleinlauf, „Nicht schneller“, Hinweis, Runde abgeschlossen, Rennende', async ({ page }) => {
    await merkeToene(page);
    await page.clock.install();
    await bisRennenBereit(page, 'Pace-Abend', { format: 'Pace Up', teilnehmer: ['Anna', 'Ben'], aus: ['Hinweis bei zu schnellen Zeiten'], strecke: p => rundenSetzen(p, 2) });
    await toeneLeeren(page);
    await starten(page);
    await page.clock.runFor(4500); // Countdown ab 3: Töne bei 3, 2, 1, Startsignal bei 0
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
    await kachel(page, 'Anna').click(); // 0:20 nach 0:30: schneller
    await page.clock.runFor(30000);
    await kachel(page, 'Ben').click(); // 0:50 nach 0:36: nicht schneller – eigener Ton statt „Im Ziel“
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    await page.clock.runFor(1500);
    expect(await toene(page)).toEqual([
      'countdown', 'countdown', 'countdown', 'start', 'ziel', 'hinweis', 'ziel', 'runde',
      'countdown', 'countdown', 'countdown', 'start', 'ziel', 'langsamer', 'ende'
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
    await bisRennenBereit(page, 'Stiller Lauf', { teilnehmer: ['Dana'], aus: ['Start-Countdown', 'Hinweis bei zu schnellen Zeiten', 'Töne'] });
    await toeneLeeren(page);
    await starten(page);
    await kachel(page, 'Dana').click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    expect(await toene(page)).toEqual([]);
  });

  test('Glocke: bei fester Rundenzahl einmal, sobald die führende Person in die letzte Runde geht', async ({ page }) => {
    await merkeToene(page);
    await page.clock.install();
    await bisRennenBereit(page, 'Rundenlauf', {
      teilnehmer: ['Anna', 'Ben'],
      strecke: async p => { await p.getByRole('radio', { name: 'Feste Rundenzahl' }).click(); await rundenSetzen(p, 3); }
    });
    await toeneLeeren(page);
    await starten(page);
    const runde = async (wer: string, text: string) => {
      await page.clock.runFor(30000);
      await kachel(page, wer).click();
      await expect(kachel(page, wer)).toContainText(text);
      await page.clock.runFor(600); // die Glocke folgt dem Ton „Im Ziel“ mit kleinem Abstand
    };
    await runde('Anna', 'Runde 2 von 3');
    await runde('Ben', 'Runde 2 von 3');
    expect(await toene(page)).toEqual(['start', 'ziel', 'ziel']); // nach der ersten Runde noch keine Glocke
    await runde('Anna', 'Runde 3 von 3'); // Anna führt und geht in die letzte Runde
    expect(await toene(page)).toEqual(['start', 'ziel', 'ziel', 'ziel', 'glocke']);
    await runde('Ben', 'Runde 3 von 3'); // Ben folgt: keine zweite Glocke
    await runde('Anna', '✓');
    await page.clock.runFor(30000);
    await kachel(page, 'Ben').click(); // der letzte Zieleinlauf beendet das Rennen
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    await page.clock.runFor(1500);
    expect(await toene(page)).toEqual(['start', 'ziel', 'ziel', 'ziel', 'glocke', 'ziel', 'ziel', 'ziel', 'ende']);
  });

  test('Glocke: bei fester Zeit gibt es keine letzte Runde und keine Glocke', async ({ page }) => {
    await merkeToene(page);
    await page.clock.install();
    await bisRennenBereit(page, 'Minutenlauf', {
      teilnehmer: ['Anna', 'Ben'],
      strecke: async p => {
        await p.getByRole('radio', { name: 'Feste Zeit' }).click();
        await p.getByRole('textbox', { name: 'Laufzeit' }).fill('1');
        await p.getByRole('textbox', { name: 'Laufzeit' }).press('Enter');
        await expect(p.getByRole('textbox', { name: 'Laufzeit' })).toHaveValue('1');
      }
    });
    await toeneLeeren(page);
    await starten(page);
    for (const n of [1, 2, 3]) {
      await page.clock.runFor(15000);
      await kachel(page, 'Anna').click();
      await expect(kachel(page, 'Anna')).toContainText(n === 1 ? '1 Runde' : `${n} Runden`);
      await page.clock.runFor(600);
    }
    await page.clock.runFor(20000);
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    await page.clock.runFor(1500);
    const gehoert = await toene(page);
    expect(gehoert).not.toContain('glocke');
    expect(gehoert.filter(x => x === 'ziel')).toHaveLength(3);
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
    await aktion(page, 'Rennen beenden');
    const frage = page.getByRole('alertdialog');
    await expect(frage).toContainText('Gewertet wird die eine abgeschlossene Runde. Die restlichen 3 Runden entfallen.');
    await pruefeAnsicht(page);
    await frage.getByRole('button', { name: 'Weiterlaufen' }).click();

    // während Runde 2: Sie zählt dann nicht – auch nicht für Ben, der schon im Ziel ist
    await starten(page);
    await page.clock.fastForward(20000);
    await kachel(page, 'Ben').click();
    await expect(kachel(page, 'Ben')).toContainText('✓');
    await aktion(page, 'Rennen beenden');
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
    const hinweis = page.getByText('Eine neue Version von AnyRace ist bereit.');
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect.poll(wartet).toBe(true);
    await expect(hinweis).toHaveCount(0); // das Rennen läuft: kein Hinweis

    await aktion(page, 'Rennen beenden');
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
    await scanne(page, 'AR002');
    await expect(kachel(page, 'Ben')).toContainText('unterwegs'); // Scanner aus: nichts passiert
    await expect(page.getByText('Scanner aktiv')).toHaveCount(0);

    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
    await page.getByRole('button', { name: 'Bluetooth-Scanner', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Bluetooth-Scanner', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.goBack();
    await expect(page.getByText('Scanner aktiv')).toBeVisible();
    await scanne(page, 'AR002');
    await expect(kachel(page, 'Ben')).toContainText('✓');
  });
});

test.describe('Race Control · Leiste der letzten Zieleinläufe und Seitenwechsel', () => {
  const namen = ['Anna', 'Ben', 'Cleo', 'Dana', 'Emil', 'Finn', 'Greta', 'Hanna', 'Ida', 'Jon', 'Kira', 'Lars', 'Mia', 'Nils'];
  const leiste = (page: Page) => page.getByRole('group', { name: 'Zuletzt im Ziel' });
  const eintraege = (page: Page) => leiste(page).getByRole('button').evaluateAll(knoepfe => knoepfe.map(k => k.querySelector('b')!.textContent));
  /** Wo ein Eintrag in der Leiste zu sehen ist (px vom linken Rand der Leiste) */
  const lage = (page: Page, name: string) => leiste(page).evaluate((el, wer) => {
    const k = [...el.children].find(x => x.querySelector('b')!.textContent === wer) as HTMLElement;
    return Math.round(k.getBoundingClientRect().left - el.getBoundingClientRect().left);
  }, name);
  /** Wischen: Die Leiste wird wie mit dem Finger verschoben. */
  const wische = (page: Page, px: number) => leiste(page).evaluate((el, weit) => {
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
    el.scrollLeft += weit;
  }, px);

  test('die Knöpfe: „+“ zum Nachmelden, „Korrekturmodus“, „Rennen beenden“ (auf dem Smartphone hinter „⋯“); Nachmelden geht im laufenden Rennen', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben'] });
    await starten(page);
    await expect(page.getByText('Korrekturmodus: aus')).toHaveCount(0);
    if ((page.viewportSize()?.width ?? 0) > 640) {
      await expect(page.getByRole('button', { name: 'Korrekturmodus', exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Rennen beenden', exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Teilnehmer nachmelden' })).toHaveText('+');
    } else {
      // Smartphone: unten liegt die Zieleingabe; die drei seltenen Aktionen öffnet „⋯“
      for (const name of ['Korrekturmodus', 'Rennen beenden', 'Teilnehmer nachmelden']) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
      await mehr(page).click();
      await expect(page.getByRole('group', { name: 'Mehr' }).getByRole('button')).toHaveCount(3);
      await pruefeAnsicht(page);
    }
    const plus = await aktionsKnopf(page, 'Teilnehmer nachmelden');
    const mass = (await plus.boundingBox())!;
    expect(Math.round(mass.width)).toBeGreaterThanOrEqual(44);
    expect(Math.round(mass.height)).toBeGreaterThanOrEqual(44);
    await plus.click();
    await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('Cleo');
    await page.getByRole('dialog').getByRole('button', { name: 'Cleo hinzufügen' }).click();
    await expect(kachel(page, 'Cleo')).toBeVisible();
    await pruefeAnsicht(page);
  });

  test('bis zu 20 Einträge, neueste zuerst; am Anfang rücken neue vorne nach; nach dem Wischen bleibt die Leiste genau stehen', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: [...namen, ...Array.from({ length: 12 }, (_, i) => `Person${i + 1}`)] });
    await starten(page);
    for (const name of namen.slice(0, 8)) { await page.clock.fastForward(20_000); await kachel(page, name + ' ').click(); await expect(leiste(page).getByRole('button').first()).toContainText(name); }
    // neueste zuerst; am Anfang der Leiste rückt jeder neue Zieleinlauf vorne nach
    expect(await eintraege(page)).toEqual(['Hanna', 'Greta', 'Finn', 'Emil', 'Dana', 'Cleo', 'Ben', 'Anna']);
    expect(await leiste(page).evaluate(el => el.scrollLeft)).toBe(0);
    // es gibt mehr, als auf einmal zu sehen ist: Die Leiste lässt sich wischen
    expect(await leiste(page).evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);

    // gewischt: Die sichtbaren Einträge verrutschen nicht, wenn neue Zieleinläufe kommen
    await wische(page, 260);
    const vorher = await lage(page, 'Dana');
    for (const name of ['Ida', 'Jon', 'Kira']) { await page.clock.fastForward(2_000); await kachel(page, name + ' ').click(); await expect(leiste(page).getByRole('button').first()).toContainText(name); }
    expect(await eintraege(page)).toEqual(['Kira', 'Jon', 'Ida', 'Hanna', 'Greta', 'Finn', 'Emil', 'Dana', 'Cleo', 'Ben', 'Anna']);
    expect(Math.abs((await lage(page, 'Dana')) - vorher)).toBeLessThanOrEqual(2);
    expect(await leiste(page).evaluate(el => el.scrollLeft)).toBeGreaterThan(260);

    // etwa 10 Sekunden nichts berührt: zurück an den Anfang – auch wenn währenddessen jemand ins Ziel kommt
    await page.clock.fastForward(11_000);
    await kachel(page, 'Mia ').click();
    await expect.poll(() => leiste(page).evaluate(el => el.scrollLeft)).toBe(0);
    await expect(leiste(page).getByRole('button').first()).toContainText('Mia');
    // am Anfang rücken neue wieder vorne nach
    await kachel(page, 'Lars ').click();
    await expect(leiste(page).getByRole('button').first()).toContainText('Lars');
    expect(await leiste(page).evaluate(el => el.scrollLeft)).toBe(0);

    // jeder Eintrag lässt sich zurücknehmen, auch ein älterer; danach steht die Leiste wieder am Anfang
    await wische(page, 300);
    await leiste(page).getByRole('button', { name: 'Emil zurücknehmen' }).click();
    await expect(kachel(page, 'Emil ')).not.toContainText('✓');
    expect(await eintraege(page)).not.toContain('Emil');
    await expect.poll(() => leiste(page).evaluate(el => el.scrollLeft)).toBe(0);

    // die Leiste reicht höchstens 20 Zieleinläufe zurück
    for (const name of ['Nils', 'Emil', ...Array.from({ length: 12 }, (_, i) => `Person${i + 1}`).slice(0, 10)]) { await page.clock.fastForward(5_000); await kachel(page, name + ' ').click(); }
    await expect(leiste(page).getByRole('button').first()).toContainText('Person10');
    await expect(leiste(page).getByRole('button')).toHaveCount(20);
    await pruefeAnsicht(page);
  });

  test('Seitenwechsel: Das Symbol im Kasten mit der Zeit stellt die Zieleingabe nach links; das Gerät merkt sich die Wahl', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await starten(page);
    const symbol = page.getByRole('button', { name: 'Zieleingabe auf die andere Seite stellen' });
    const breite = page.viewportSize()!.width;
    if (breite <= 1000) { await expect(symbol).toBeHidden(); return; } // nur im Querformat (angedocktes Fenster)
    const mass = (await symbol.boundingBox())!;
    expect([Math.round(mass.width), Math.round(mass.height)]).toEqual([44, 44]);
    const fenster = page.getByRole('dialog', { name: 'Zieleingabe' });
    const liste = page.getByRole('list', { name: 'Läufer' });

    // Standard: rechts
    await page.getByRole('button', { name: /Startnummer/ }).click();
    expect((await fenster.boundingBox())!.x).toBeGreaterThan(breite / 2);
    expect((await liste.boundingBox())!.x + (await liste.boundingBox())!.width).toBeLessThanOrEqual((await fenster.boundingBox())!.x);

    await symbol.click();
    expect((await fenster.boundingBox())!.x).toBeLessThan(40);
    expect((await liste.boundingBox())!.x).toBeGreaterThanOrEqual((await fenster.boundingBox())!.x + (await fenster.boundingBox())!.width);
    await kachel(page, 'Anna').click(); // die Kacheln bleiben bedienbar
    await expect(kachel(page, 'Anna')).toContainText('✓');
    await pruefeAnsicht(page);

    // gemerkt auf dem Gerät: nach dem Neuladen wieder links
    await neuLaden(page);
    await page.getByRole('button', { name: /Startnummer/ }).click();
    expect((await page.getByRole('dialog', { name: 'Zieleingabe' }).boundingBox())!.x).toBeLessThan(40);
    await symbol.click();
    expect((await page.getByRole('dialog', { name: 'Zieleingabe' }).boundingBox())!.x).toBeGreaterThan(breite / 2);
  });
});
