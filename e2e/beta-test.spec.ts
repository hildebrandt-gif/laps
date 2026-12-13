/*
  Browser-Tests zu Teilpaket 2.17 „Rückmeldungen aus dem Beta-Test“ (design/AENDERUNGEN.md, 14 Punkte).
  Hier steht, was nicht schon in den anderen Dateien geprüft wird: Nr. 3, 8 und 10 (Pace Up) in ergebnis.spec.ts,
  Nr. 5 in einstellungen.spec.ts, Nr. 11 in pruefpunkt-c.spec.ts. Nr. 4 (Sonnenmodus-Symbol in der Kopfzeile) hat Michi
  am 11.12.2026 zurückgenommen. Nur erfundene Namen.
*/
import { test, expect } from './hilfen';
import type { Page } from '@playwright/test';
import { aktion, bisRennenBereit, kachel, korrektur, legeEventAn, neuLaden, pruefeAnsicht, rundenSetzen, start, starten, zumEvent } from './hilfen';

const reiter = (page: Page, name: 'Leaderboard' | 'Race Control' | 'Einstellungen') => page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name }).click();
const tafel = (page: Page) => page.getByRole('region', { name: 'Leaderboard' });
const zeile = (page: Page, name: string) => tafel(page).getByRole('button', { name: new RegExp(name) });
const zeilen = (page: Page) => tafel(page).getByRole('button').allInnerTexts().then(l => l.map(x => x.replace(/\s+/g, ' ').trim()));
const korrekturListe = (page: Page) => korrektur.liste(page);

test.describe('Nr. 1 · Alle Teilnehmer entfernen', () => {
  test('vor dem Start, unauffällig am Ende der Liste, mit doppelter Rückfrage', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await zumEvent(page, 'Lauftreff-Abend');
    const knopf = page.getByRole('button', { name: 'Alle Teilnehmer entfernen' });
    const namen = page.getByRole('textbox', { name: /^Name von/ });
    await expect(namen).toHaveCount(3);
    // kein Hauptknopf: unter der Liste, nach der letzten Person
    const lage = { knopf: (await knopf.boundingBox())!, letzte: (await namen.last().boundingBox())! };
    expect(lage.knopf.y).toBeGreaterThan(lage.letzte.y + lage.letzte.height - 1);

    await knopf.click();
    const erste = page.getByRole('alertdialog', { name: 'Alle 3 Teilnehmer entfernen?' });
    await expect(erste).toBeVisible();
    await pruefeAnsicht(page);
    await erste.getByRole('button', { name: 'Alle entfernen' }).click();
    const zweite = page.getByRole('alertdialog', { name: 'Wirklich alle entfernen?' });
    await expect(zweite).toContainText('Das lässt sich nicht zurücknehmen.');
    await pruefeAnsicht(page);
    // „Abbrechen“ in der zweiten Rückfrage: Alle sind noch da
    await zweite.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(namen).toHaveCount(3);

    await knopf.click();
    await erste.getByRole('button', { name: 'Alle entfernen' }).click();
    await zweite.getByRole('button', { name: 'Ja, alle entfernen' }).click();
    await expect(page.getByText('3 Teilnehmer entfernt')).toBeVisible();
    await expect(namen).toHaveCount(0);
    await expect(knopf).toHaveCount(0); // bei leerer Liste gibt es nichts zu entfernen
    await neuLaden(page);
    await expect(namen).toHaveCount(0);
  });

  test('auch im Assistenten, Schritt 3 „Teilnehmer“, mit derselben doppelten Rückfrage', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben', 'Cleo'], bis: 3 });
    const knopf = page.getByRole('button', { name: 'Alle Teilnehmer entfernen' });
    const liste = page.getByRole('list', { name: 'Teilnehmerliste' }).getByRole('listitem');
    await expect(liste).toHaveCount(3);
    // unauffällig unter der Eingabezeile, über der Leiste mit „Weiter“
    const lage = { knopf: (await knopf.boundingBox())!, feld: (await page.getByLabel('Person hinzufügen').boundingBox())!, weiter: (await page.getByRole('button', { name: 'Weiter: Testlauf' }).boundingBox())! };
    expect(lage.knopf.y).toBeGreaterThan(lage.feld.y + lage.feld.height - 1);
    expect(lage.knopf.y + lage.knopf.height).toBeLessThanOrEqual(lage.weiter.y + 1);
    await pruefeAnsicht(page);

    await knopf.click();
    const erste = page.getByRole('alertdialog', { name: 'Alle 3 Teilnehmer entfernen?' });
    await erste.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(liste).toHaveCount(3);
    await knopf.click();
    await erste.getByRole('button', { name: 'Alle entfernen' }).click();
    const zweite = page.getByRole('alertdialog', { name: 'Wirklich alle entfernen?' });
    await expect(zweite).toContainText('Das lässt sich nicht zurücknehmen.');
    await pruefeAnsicht(page);
    await zweite.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(liste).toHaveCount(3);

    await knopf.click();
    await erste.getByRole('button', { name: 'Alle entfernen' }).click();
    await zweite.getByRole('button', { name: 'Ja, alle entfernen' }).click();
    await expect(page.getByText('3 Teilnehmer entfernt')).toBeVisible();
    await expect(liste).toHaveCount(0);
    await expect(knopf).toHaveCount(0);
    await neuLaden(page);
    await expect(page.getByRole('heading', { name: 'Wer läuft mit?' })).toBeVisible();
    await expect(liste).toHaveCount(0);
    // danach geht es normal weiter: Die Startnummern beginnen wieder bei 01
    await page.getByLabel('Person hinzufügen').fill('Dana');
    await page.getByLabel('Person hinzufügen').press('Enter');
    await expect(liste).toHaveText([/01\s*Dana/]);
  });

  test('nach dem Start gibt es den Knopf nicht mehr', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben'] });
    await reiter(page, 'Einstellungen');
    await expect(page.getByRole('button', { name: 'Alle Teilnehmer entfernen' })).toBeVisible();
    await reiter(page, 'Race Control');
    await starten(page);
    await reiter(page, 'Einstellungen');
    await expect(page.getByLabel('Eventname')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Alle Teilnehmer entfernen' })).toHaveCount(0);
  });
});

test.describe('Nr. 2 · Korrekturmodus mit Filter', () => {
  test('„Alle · Unterwegs · Im Ziel · Raus“ wie in Race Control; „Alle“ zeigt wirklich alle, die Suche bleibt', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana', 'Emil'] });
    await page.getByRole('button', { name: 'Emil: am Start' }).click(); // nicht angetreten
    await starten(page);
    await page.clock.fastForward(600_000);
    await kachel(page, 'Anna').click();
    await aktion(page, 'Korrekturmodus');

    const liste = korrekturListe(page);
    const filter = liste.locator('.rc-filterknopf');
    const eintraege = liste.locator('.kr-zeile');
    // öffnet mit „Alle“: eine Zeile je Person in Startnummern-Reihenfolge (Teilpaket 2.18), rechts der Stand
    await expect(filter).toHaveText(['Alle 5', 'Unterwegs 3', 'Im Ziel 1', 'Raus 1']);
    await expect(filter.first()).toHaveAttribute('aria-pressed', 'true');
    await expect(eintraege).toHaveCount(5);
    await expect(eintraege.first()).toContainText('Anna');
    await expect(eintraege.first()).toContainText('10:00');
    await pruefeAnsicht(page);

    // eine Person ohne Zieleinlauf direkt aus der Liste wählen: Dana gibt auf
    await korrektur.waehle(page, 'Dana');
    await page.getByRole('button', { name: /Aufgabe eintragen/ }).click();
    await expect(page.getByText('Aufgabe von Dana eingetragen')).toBeVisible();
    await korrektur.zu(page);
    await expect(filter).toHaveText(['Alle 5', 'Unterwegs 2', 'Im Ziel 1', 'Raus 2']);

    // „Raus“: aufgegeben und nicht angetreten
    await filter.nth(3).click();
    await expect(eintraege).toHaveCount(2);
    await expect(eintraege.filter({ hasText: 'Dana' })).toContainText('aufgegeben');
    await expect(eintraege.filter({ hasText: 'Emil' })).toContainText('nicht angetreten');
    await pruefeAnsicht(page);
    await filter.nth(2).click();
    await expect(eintraege).toHaveCount(1);
    await expect(eintraege).toContainText('Anna');
    await filter.nth(1).click();
    await expect(eintraege).toHaveCount(2);
    await expect(eintraege.filter({ hasText: 'Ben' })).toContainText('unterwegs');

    // die Suche wirkt zusammen mit dem Filter
    const suche = liste.getByLabel('Name oder Nummer suchen');
    await suche.fill('cle');
    await expect(eintraege).toHaveCount(1);
    await suche.fill('ann'); // Anna ist im Ziel, nicht unterwegs
    await expect(eintraege).toHaveCount(0);
    await expect(page.getByText('Niemand gefunden.')).toBeVisible();
    await filter.first().click();
    await expect(eintraege).toHaveCount(1);
    await expect(eintraege).toContainText('Anna');
  });
});

test.describe('Nr. 6 · Hinweis „Ungewöhnlich schnell“', () => {
  test('nennt die festgehaltene Laufzeit statt der Uhrzeit', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben'], aus: ['Start-Countdown'] });
    await starten(page);
    await page.clock.fastForward(12_000);
    await kachel(page, 'Anna').click();
    const karte = page.getByRole('status', { name: 'Offene Erfassung' });
    await expect(karte).toContainText('Anna war ungewöhnlich schnell zurück');
    await expect(karte).toContainText(/festgehalten bei 0?0:1[12]/);
    await expect(karte).not.toContainText('Uhr');
    await pruefeAnsicht(page);
  });
});

test.describe('Nr. 7 und 9 · Leaderboard im Classic Race über eine Strecke', () => {
  test('Fenster zur Person mit Zeit, Pace und Strecke statt Rundenliste; der Schalter „Ziel-Leiste im Leaderboard“ blendet die Leiste aus', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await starten(page);
    await page.clock.fastForward(1_500_000); // 25:00 auf 5 km
    await kachel(page, 'Anna').click();
    await reiter(page, 'Leaderboard');
    const leiste = page.getByRole('button', { name: /im Ziel erfassen/ });
    await expect(leiste).toHaveCount(2); // voreingestellt an

    await zeile(page, 'Anna').click();
    const details = page.getByRole('dialog', { name: 'Anna' });
    await expect(details).toContainText('Platz 1 · im Ziel');
    for (const wert of ['Zeit', '25:00', 'Pace', '5:00/km', 'Strecke', '5 km']) await expect(details).toContainText(wert);
    await expect(details).not.toContainText('Schnellste Runde');
    await expect(details.getByRole('button', { name: /^Runde 1/ })).toHaveCount(0);
    await pruefeAnsicht(page);
    await page.keyboard.press('Escape');
    await expect(details).toHaveCount(0);

    await reiter(page, 'Einstellungen');
    const schalter = page.getByRole('switch', { name: 'Ziel-Leiste im Leaderboard' });
    await expect(schalter).toBeChecked();
    await schalter.click();
    await expect(schalter).not.toBeChecked();
    await pruefeAnsicht(page);
    await reiter(page, 'Leaderboard');
    await expect(zeile(page, 'Anna')).toBeVisible();
    await expect(leiste).toHaveCount(0);
    await expect(page.getByText('Ziel-Leiste')).toHaveCount(0);
    await neuLaden(page);
    await expect(zeile(page, 'Anna')).toBeVisible();
    await expect(leiste).toHaveCount(0);
  });
});

test.describe('Nr. 8 und 10 · Leaderboard im laufenden Classic Race', () => {
  test('Rennzeit groß über der Tabelle, ohne dass die Seite scrollt; Auswahl „Gesamt · Kids“ bis zu den Urkunden', async ({ page }, info) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Schulsportfest', { teilnehmer: ['Anna', { name: 'Kim', kind: true }, 'Ben', { name: 'Lio', kind: true }] });
    await starten(page);
    for (const name of ['Anna', 'Kim', 'Ben']) { await page.clock.fastForward(60_000); await kachel(page, name).click(); }
    await reiter(page, 'Leaderboard');

    const kopf = page.locator('.lb-uhr');
    await expect(kopf.getByRole('timer', { name: 'Rennzeit' })).toContainText('03:0');
    await expect(kopf).toContainText('3 von 4 im Ziel');
    // der Kopf bleibt flach (Uhr, Format und Stand in einer Zeile; auf dem Smartphone die Auswahl darunter), nichts scrollt zusätzlich
    const hoehe = (await kopf.boundingBox())!.height;
    expect(hoehe).toBeLessThanOrEqual(info.project.name === 'Smartphone' ? 140 : 84);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(1);
    await pruefeAnsicht(page);

    // genau eine Wertung, zuerst „Gesamt“
    const wertung = page.getByRole('radiogroup', { name: 'Wertung' });
    await expect(wertung.getByRole('radio')).toHaveText(['Gesamt', 'Kids']);
    await expect(wertung.getByRole('radio', { name: 'Gesamt' })).toBeChecked();
    expect(await zeilen(page)).toEqual(['1 Anna 01 1:00', '2 Kim 02 2:00', '3 Ben 03 3:00', '– Lio 04 unterwegs']);
    await wertung.getByRole('radio', { name: 'Kids' }).click();
    await expect.poll(() => zeilen(page)).toEqual(['1 Kim 02 2:00', '– Lio 04 unterwegs']);
    await pruefeAnsicht(page);
    // das Fenster zur Person nennt den Platz der gewählten Wertung
    await zeile(page, 'Kim').click();
    await expect(page.getByRole('dialog', { name: 'Kim' })).toContainText('Platz 1 · im Ziel');
    await page.keyboard.press('Escape');

    // Siegerehrung: ein Podest; „Urkunden drucken“ gilt für die gewählte Wertung
    await reiter(page, 'Race Control');
    await page.clock.fastForward(60_000);
    await kachel(page, 'Lio').click();
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await expect(page.getByRole('heading', { name: 'Anna gewinnt!' })).toBeVisible();
    await wertung.getByRole('radio', { name: 'Kids' }).click();
    await expect(page.getByRole('heading', { name: 'Kim gewinnt!' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Podest' })).toHaveCount(1);
    await expect(page.getByRole('list', { name: 'Podest' }).getByRole('listitem')).toHaveCount(2);
    await pruefeAnsicht(page);
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    await expect(page.getByText('Nur die Urkunden der Wertung „Kids“')).toBeVisible();
    const vorschau = page.getByRole('img', { name: 'Urkunden drucken' });
    await expect(vorschau).toContainText('Kim');
    await expect(page.getByText('1 von 2')).toBeVisible();
    await pruefeAnsicht(page);
  });
});

test.describe('Nr. 12 und 13 · Rennen bereit', () => {
  test('die Knöpfe stehen in einer festen Leiste am unteren Rand, die Kacheln scrollen darüber; Suchtreffer breit mit vollem Namen', async ({ page }, info) => {
    const viele = Array.from({ length: 38 }, (_, i) => `Testperson ${String(i + 1).padStart(2, '0')}`);
    const lang = ['Maximilian Alexander von Hohenstein', 'Maximiliane Charlotte zu Hohenstein'];
    await bisRennenBereit(page, 'Stadtlauf', { teilnehmer: [], liste: [...viele, ...lang] });
    const leiste = page.locator('.rb-unten');
    const knoepfe = [leiste.getByRole('button', { name: '+ Nachmeldung' }), leiste.getByRole('button', { name: 'Regeln zeigen' })];
    const kacheln = page.locator('.rb-kacheln > *');
    // ohne zu scrollen erreichbar, unten am Rand
    for (const knopf of knoepfe) await expect(knopf).toBeInViewport({ ratio: 1 });
    const hoehe = page.viewportSize()!.height;
    const unten = async () => { const b = (await leiste.boundingBox())!; return b.y + b.height; };
    expect(Math.abs(await unten() - hoehe)).toBeLessThanOrEqual(1);
    await pruefeAnsicht(page);
    // ans Ende der Kacheln: Die Leiste bleibt stehen, die letzte Kachel liegt darüber
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0); // es wurde wirklich gescrollt
    for (const knopf of knoepfe) await expect(knopf).toBeInViewport({ ratio: 1 });
    expect(Math.abs(await unten() - hoehe)).toBeLessThanOrEqual(1);
    const letzte = (await kacheln.last().boundingBox())!;
    expect(letzte.y + letzte.height).toBeLessThanOrEqual((await leiste.boundingBox())!.y + 1);

    // Suche: Treffer als breite Zeilen mit dem ganzen Namen – eine Spalte auf dem Smartphone, sonst zwei
    await page.getByLabel('Name oder Nummer suchen').fill('hohenstein');
    const treffer = page.locator('.rb-kacheln.treffer > *');
    await expect(treffer).toHaveCount(2);
    for (const [i, name] of lang.entries()) {
      const text = treffer.nth(i).getByText(name);
      await expect(text).toBeVisible();
      expect(await text.evaluate(el => el.scrollWidth <= el.clientWidth + 1), `${name} ist nicht abgeschnitten`).toBe(true);
    }
    const [a, b] = [(await treffer.nth(0).boundingBox())!, (await treffer.nth(1).boundingBox())!];
    if (info.project.name === 'Smartphone') { expect(Math.abs(a.x - b.x)).toBeLessThanOrEqual(1); expect(b.y).toBeGreaterThan(a.y); }
    else { expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(1); expect(b.x).toBeGreaterThan(a.x + a.width - 1); }
    await pruefeAnsicht(page);
    // ohne Suche wieder die kompakten Kacheln
    await page.getByLabel('Name oder Nummer suchen').fill('');
    await expect(page.locator('.rb-kacheln.treffer')).toHaveCount(0);
    await expect(kacheln).toHaveCount(40);
  });
});

test.describe('Nr. 14 · Rennen beenden', () => {
  test('wer keine einzige Erfassung hat, gilt als „nicht angetreten“; der Dialog nennt die Zahl; im Korrekturmodus lässt es sich ändern', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    await starten(page);
    await page.clock.fastForward(600_000);
    await kachel(page, 'Anna').click();
    await page.clock.fastForward(30_000);
    await kachel(page, 'Ben').click();
    await aktion(page, 'Rennen beenden');
    const frage = page.getByRole('alertdialog');
    await expect(frage).toContainText('2 ohne Erfassung gelten als nicht angetreten.');
    await pruefeAnsicht(page);
    await frage.getByRole('button', { name: 'Rennen beenden' }).click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();

    // im Endstand stehen beide als „nicht angetreten“, nicht als aufgegeben
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await page.getByRole('button', { name: 'Ganzen Endstand ansehen ›' }).click();
    await expect(zeile(page, 'Cleo')).toContainText('nicht angetreten');
    await expect(zeile(page, 'Dana')).toContainText('nicht angetreten');
    await expect(zeile(page, 'Ben')).toContainText('10:30');

    // Korrekturmodus: Cleo war doch da und hat aufgegeben
    await reiter(page, 'Race Control');
    await page.getByRole('button', { name: 'Korrekturmodus', exact: true }).click();
    const liste = korrekturListe(page);
    await expect(liste.locator('.rc-filterknopf')).toHaveText(['Alle 4', 'Unterwegs 0', 'Im Ziel 2', 'Raus 2']);
    await korrektur.waehle(page, 'Cleo');
    await page.getByRole('button', { name: /Doch angetreten/ }).click();
    await expect(page.getByText('Cleo ist wieder dabei')).toBeVisible();
    await page.getByRole('button', { name: /Aufgabe eintragen/ }).click();
    await expect(page.getByText('Aufgabe von Cleo eingetragen')).toBeVisible();
    await expect(liste.locator('.kr-zeile.person').filter({ hasText: 'Cleo' })).toContainText('aufgegeben');
    await expect(liste.locator('.kr-zeile.person').filter({ hasText: 'Dana' })).toContainText('nicht angetreten');
    await pruefeAnsicht(page);
  });

  test('sind alle erfasst oder schon von Hand eingeordnet, nennt der Dialog keine Zahl; „aufgegeben“ bleibt „aufgegeben“', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Bahnlauf', {
      teilnehmer: ['Anna', 'Ben', 'Cleo'],
      strecke: async p => { await p.getByRole('radio', { name: 'Feste Rundenzahl' }).click(); await rundenSetzen(p, 2); }
    });
    await page.getByRole('button', { name: 'Cleo: am Start' }).click(); // schon vor dem Start als nicht angetreten markiert
    await starten(page);
    await page.clock.fastForward(120_000);
    await kachel(page, 'Anna').click(); // eine Runde von zwei: unterwegs, aber mit Erfassung
    await aktion(page, 'Korrekturmodus');
    await korrektur.waehle(page, 'Ben');
    await page.getByRole('button', { name: /Aufgabe eintragen/ }).click();
    await expect(page.getByText('Aufgabe von Ben eingetragen')).toBeVisible();
    await korrektur.beenden(page);

    await aktion(page, 'Rennen beenden');
    const frage = page.getByRole('alertdialog');
    await expect(frage.getByRole('button', { name: 'Rennen beenden' })).toBeVisible();
    await expect(frage).not.toContainText('ohne Erfassung');
    await frage.getByRole('button', { name: 'Rennen beenden' }).click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await page.getByRole('button', { name: 'Ganzen Endstand ansehen ›' }).click();
    await expect(zeile(page, 'Ben')).toContainText('aufgegeben');
    await expect(zeile(page, 'Cleo')).toContainText('nicht angetreten');
    await expect(zeile(page, 'Anna')).not.toContainText('nicht angetreten');
  });
});

test.describe('Rückmeldung zu 2.18 · Leaderboard mit einer Wertspalte', () => {
  test('Classic Race über eine Strecke: „Zielzeit“ passt auf dem Smartphone ohne Wischen in die Breite – im Rennen und im Endstand', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Maximilian-Alexander von Hohenstein', 'Cleo'] });
    await starten(page);
    await page.clock.fastForward(1_447_000);
    await kachel(page, 'Anna').click();
    await page.clock.fastForward(95_000);
    await kachel(page, 'Maximilian').click();
    const pruefe = async (wo: string) => {
      await expect(zeile(page, 'Anna')).toContainText('24:07');
      const rollen = page.locator('.lb-rollen');
      expect(await rollen.evaluate(el => el.scrollWidth - el.clientWidth), wo + ': nichts zum Wischen').toBeLessThanOrEqual(1);
      await expect(page.getByText('Wischen für mehr ›')).toHaveCount(0);
      // die Zielzeit jeder Zeile steht ganz im Bild, der Spaltenkopf darüber auch
      const breite = page.viewportSize()!.width;
      for (const name of ['Anna', 'Maximilian']) {
        const zelle = (await zeile(page, name).locator('.lb-zelle').last().boundingBox())!;
        expect(zelle.x + zelle.width, `${wo}: Zielzeit von ${name}`).toBeLessThanOrEqual(breite);
        expect(zelle.x).toBeGreaterThan(breite / 3);
      }
      const kopf = (await tafel(page).locator('.lb-kopfzeile span').last().boundingBox())!;
      expect(kopf.x + kopf.width, wo + ': Spaltenkopf').toBeLessThanOrEqual(breite);
      await pruefeAnsicht(page);
    };
    await reiter(page, 'Leaderboard');
    await pruefe('im Rennen');

    await reiter(page, 'Race Control');
    await aktion(page, 'Rennen beenden');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Rennen beenden' }).click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
    await reiter(page, 'Leaderboard');
    await page.getByRole('button', { name: 'Ganzen Endstand ansehen ›' }).click();
    await pruefe('Endstand');
  });
});
