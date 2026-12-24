/*
  Spendenlauf (Teilpaket 3.4; design/AENDERUNGEN.md, „Spendenlauf: Regeln und Screens“; Vorlagen in
  design/paket3/spendenlauf): anlegen mit Laufzeit, Spendenziel und Sponsoren, Runden zählen, Leaderboard ohne Plätze,
  Abschluss „Gemeinsam erlaufen“, Abrechnung, Dankes-Urkunde, Spendenlink mit QR-Code und Aushang, „Meine Events“.
  Was gerechnet wird, prüfen tests/neu/spendenlauf*.test.ts; hier geht es um das, was die Rennleitung sieht und antippt.
  Alle Namen sind erfunden.
*/
import type { Page } from '@playwright/test';
import { test, expect, aktion, bisRennenBereit, kachel, karte, legeEventAn, pruefeAnsicht, start, starten, zuMeineEvents } from './hilfen';

const LINK = 'https://spenden.example/sponsorenlauf';
const eventId = async (page: Page) => (await page.evaluate(() => location.hash)).match(/event\/([^/]+)/)![1]!;
const gespeichert = (page: Page) => expect(page.locator('html[data-speichert]')).toHaveCount(0);

/** Im Sponsoren-Fenster der Person einen Sponsor eintragen: Name, Art, Betrag und – bei „pro Runde“ – auf Wunsch der Höchstbetrag. */
async function trageSponsorEin(page: Page, wer: string, sponsoren: { name?: string; art: 'pro Runde' | 'fest'; betrag: string; hoechstens?: string }[]) {
  await page.getByRole('button', { name: new RegExp(`^(Sponsor für ${wer} eintragen|Sponsoren von ${wer}: \\d+)$`) }).click();
  const fenster = page.getByRole('dialog', { name: wer });
  await expect(fenster).toBeVisible();
  for (const [i, s] of sponsoren.entries()) {
    const n = i + 1;
    if (i > 0) await fenster.getByRole('button', { name: '+ Sponsor hinzufügen' }).click();
    if (s.name) await fenster.getByLabel(`Name von Sponsor ${n}`).fill(s.name);
    await fenster.getByRole('radiogroup', { name: `Art von Sponsor ${n}` }).getByRole('radio', { name: s.art }).click();
    await fenster.getByLabel(`Betrag von Sponsor ${n} in Euro`, { exact: true }).fill(s.betrag);
    await fenster.getByLabel(`Betrag von Sponsor ${n} in Euro`, { exact: true }).blur();
    if (s.hoechstens) { await fenster.getByLabel(`Höchstbetrag von Sponsor ${n} in Euro`).fill(s.hoechstens); await fenster.getByLabel(`Höchstbetrag von Sponsor ${n} in Euro`).blur(); }
  }
  return fenster;
}

/** Proberennen des Spendenlaufs (das Beispiel der Vorlage, 3 Minuten): starten und jede Person so viele Runden laufen lassen. */
async function proberennen(page: Page, runden: Record<string, number>) {
  await page.clock.install();
  await page.goto('/?probe=spendenlauf');
  await starten(page);
  await page.clock.fastForward(6_000); // Countdown
  await expect(kachel(page, 'Mia')).toBeVisible({ timeout: 10_000 });
  const meiste = Math.max(...Object.values(runden));
  for (let r = 0; r < meiste; r++) {
    await page.clock.fastForward(20_000); // mehr als der Abstand gegen doppelte Erfassungen
    for (const [name, n] of Object.entries(runden)) if (r < n) await kachel(page, name).click();
  }
  await gespeichert(page);
  return eventId(page);
}
/** Runden wie im Bild der Vorlage, nur kürzer: zusammen 22 Runden, 62,50 € */
const RUNDEN = { Mia: 4, Noah: 5, Lina: 3, Paul: 4, Ella: 4, Finn: 2 };
/** Beträge der einzelnen Personen bei diesen Runden – sie dürfen nur in Sponsorenliste und Abrechnung stehen */
const EINZELN = /14,00|7,50|6,00|9,00|26,00/;

test.describe('Spendenlauf anlegen', () => {
  test('sechste Formatkachel; Schritt 2 fragt Laufzeit und Spendenziel ab; Schritt 3 hat die Spalte „Sponsoren“ mit dem Sponsoren-Fenster', async ({ page }) => {
    await start(page);
    await page.getByRole('link', { name: 'Event anlegen' }).click();
    await expect(page.getByRole('radio')).toHaveCount(6);
    await expect(page.getByRole('radio', { name: /Spendenlauf/ })).toContainText('Runden zählen');
    await expect(page.getByText('Weitere Wettkampfformate folgen')).toHaveCount(0);
    await pruefeAnsicht(page);
    await page.getByRole('radio', { name: /Spendenlauf/ }).click();
    await page.getByRole('button', { name: 'Weiter: Strecke & Regeln' }).click();

    // Schritt 2: „Feste Zeit“ ist voreingestellt, mit 400 m, 30 Minuten und ohne Ziel
    await page.getByLabel('Eventname').fill('Sponsorenlauf');
    await page.getByLabel('Eventname').blur();
    const dauer = page.getByRole('radiogroup', { name: 'Wie lange wird gelaufen?' });
    await expect(dauer.getByRole('radio', { name: 'Feste Zeit' })).toBeChecked();
    await expect(page.getByText('Nach dem Schlusssignal zählen keine Runden mehr. Wer genau zum Signal über die Linie läuft, zählt noch.')).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Länge einer Runde' })).toHaveValue('400');
    await expect(page.getByRole('textbox', { name: 'Laufzeit' })).toHaveValue('30');
    const ziel = page.getByRole('textbox', { name: 'Spendenziel (freiwillig)' });
    await expect(ziel).toHaveValue('–');
    await ziel.fill('100');
    await ziel.press('Enter');
    await expect(ziel).toHaveValue('100');
    await expect(page.locator('.sr-regel')).toContainText('Es gibt keine Plätze; am Ende steht die gemeinsame Spendensumme.');
    // kein Gleichstand, keine Plätze: Die Optionen nennen ihn nicht
    await page.getByRole('button', { name: /^Optionen/ }).click();
    await expect(page.getByRole('dialog')).not.toContainText('Gleichstand');
    await page.keyboard.press('Escape');
    await pruefeAnsicht(page);

    // „Bis ich beende“: Die Laufzeit entfällt
    await dauer.getByRole('radio', { name: 'Bis ich beende' }).click();
    await expect(page.getByRole('textbox', { name: 'Laufzeit' })).toHaveCount(0);
    await expect(page.getByText('Es gibt kein Schlusssignal. Die Runden zählen, bis du das Rennen beendest.')).toBeVisible();
    await dauer.getByRole('radio', { name: 'Feste Zeit' }).click();
    await expect(page.getByRole('textbox', { name: 'Laufzeit' })).toHaveValue('30');

    // Schritt 3: Gruppen statt „Kind“ und Geschlecht; Sponsoren je Person
    await page.getByRole('button', { name: 'Weiter: Teilnehmer' }).click();
    await expect(page.getByRole('heading', { name: 'Wer läuft mit?' })).toBeVisible();
    for (const name of ['Anna', 'Ben']) { await page.getByLabel('Person hinzufügen').fill(name); await page.getByLabel('Person hinzufügen').press('Enter'); await expect(page.getByLabel('Person hinzufügen')).toHaveValue(''); }
    await page.getByRole('switch', { name: 'Wertungsgruppen' }).click();
    await expect(page.getByLabel('Wertungsgruppe von Anna', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Anna: Kind' })).toHaveCount(0);
    await expect(page.getByLabel('Geschlecht von Anna', { exact: true })).toHaveCount(0);

    const fenster = await trageSponsorEin(page, 'Anna', [{ name: 'Eltern', art: 'pro Runde', betrag: '1', hoechstens: '10' }, { name: 'Tante Ida', art: 'fest', betrag: '5,50' }]);
    await expect(fenster).toContainText('So viel kommt zusammen');
    await expect(fenster).toContainText('bei 10 Runden: 15,50 €');
    await expect(fenster).toContainText('bei 20 Runden: 15,50 €'); // der Höchstbetrag greift
    await expect(fenster).toContainText('Bitte keine Adressen und Kontaktdaten eintragen.');
    await pruefeAnsicht(page);
    await fenster.getByRole('button', { name: 'Fertig' }).click();
    await expect(fenster).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Sponsoren von Anna: 2' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sponsor für Ben eintragen' })).toBeVisible();
    await expect(page.getByText('2 Teilnehmende · 2 Sponsoren')).toBeVisible();
    await pruefeAnsicht(page);

    // Testlauf und „Dein Rennen steht!“ nennen Laufzeit, Runde und Ziel
    await page.getByRole('button', { name: 'Weiter: Testlauf' }).click();
    await expect(page.getByRole('heading', { name: 'Alles bereit? Kurzer Test vor dem Start.' })).toBeVisible();
    await expect(page.getByRole('main')).toContainText('Spendenziel');
    await expect(page.getByRole('main')).toContainText('100 €');
    await page.getByRole('button', { name: 'Event speichern' }).click();
    await expect(page.getByRole('heading', { name: 'Dein Rennen steht!' })).toBeVisible();
    await pruefeAnsicht(page);
  });

  test('Spendenlink: freiwillig, muss mit „https“ beginnen; mit Link gibt es „Link testen“ und den Aushang mit QR-Code', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Sponsorenlauf', { format: 'Spendenlauf', bis: 2 });
    const feld = page.getByLabel('Spendenlink (freiwillig)');
    await expect(feld).toHaveValue('');
    await expect(page.getByText('Spenden über diesen Link laufen direkt an euch und erscheinen nicht in der Summe.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Link testen' })).toHaveCount(0);
    await feld.fill('http://spenden.example/lauf');
    await feld.blur();
    await expect(page.getByRole('alert')).toHaveText('Der Link muss mit https:// beginnen.');
    await expect(page.getByRole('link', { name: 'Link testen' })).toHaveCount(0);
    // ohne „https“ davor getippt: Die App ergänzt es
    await feld.fill('spenden.example/sponsorenlauf');
    await feld.blur();
    await expect(feld).toHaveValue(LINK);
    await expect(page.getByRole('link', { name: 'Link testen' })).toHaveAttribute('href', LINK);
    await expect(page.getByRole('link', { name: 'Link testen' })).toHaveAttribute('target', '_blank');
    await pruefeAnsicht(page);

    // Aushang: schon vor dem Lauf, mit dem QR-Code und dem Link in Klartext
    await page.getByRole('link', { name: 'Aushang mit QR-Code' }).click();
    const vorschau = page.getByRole('img', { name: 'Aushang mit QR-Code' });
    await expect(vorschau).toBeVisible();
    await expect(vorschau).toContainText('JETZT MITSPENDEN');
    await expect(vorschau).toContainText('spenden.example/sponsorenlauf');
    await expect(vorschau).toContainText('Die Spende geht direkt an den Veranstalter.');
    await expect(page.getByRole('button', { name: 'Aushang drucken' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Als Bild teilen' })).toBeEnabled();
    await pruefeAnsicht(page);
  });
});

test.describe('Spendenlauf: Lauf, Leaderboard und Abschluss', () => {
  test('Race Control zählt Runden und zeigt „Erlaufen“ mit dem Ziel; das Leaderboard hat keine Plätze und keine Beträge einzelner', async ({ page }) => {
    const id = await proberennen(page, RUNDEN);
    const main = page.getByRole('main');
    await expect(kachel(page, 'Noah')).toContainText('5 Runden');
    await expect(page.locator('.spl-kacheln')).toContainText('22');
    await expect(page.locator('.spl-kacheln')).toContainText('= 8,8 km');
    await expect(page.locator('.spl-kacheln')).toContainText('62,50 €');
    await expect(page.locator('.spl-kacheln')).toContainText('Ziel 100 €');
    await expect(main).not.toContainText(EINZELN);
    await expect(page.getByRole('button', { name: /^Alle 6/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Unterwegs 6/ })).toBeVisible();
    await expect(main.getByRole('button', { name: /Im Ziel/ })).toHaveCount(0);
    await pruefeAnsicht(page);

    await page.goto(`/#/event/${id}/stand`);
    const tafel = page.locator('.lb-tafel');
    await expect(tafel).toBeVisible();
    await expect(page.getByRole('main')).toContainText('22 Runden');
    await expect(page.getByRole('main')).toContainText('62,50 € erlaufen');
    await expect(tafel).toContainText('Noah');
    await expect(tafel).not.toContainText('€');
    await expect(page.getByRole('main')).not.toContainText(EINZELN);
    await expect(page.getByRole('main')).not.toContainText(/Platz|Eltern|Tante Eva|Bäckerei/);
    // Auswahl „Alle · 3a · 3b“: die Summe der Gruppe, weiter ohne Beträge einzelner
    await page.getByRole('main').getByRole('radio', { name: '3a', exact: true }).or(page.getByRole('main').getByRole('button', { name: '3a', exact: true })).first().click();
    await expect(page.getByRole('main')).toContainText('13 Runden');
    await expect(page.getByRole('main')).toContainText('47,50 € erlaufen');
    await expect(tafel).not.toContainText('Lina');
    await pruefeAnsicht(page);
  });

  test('nach dem Schlusssignal: Abschluss „Gemeinsam erlaufen“ mit Summe, Ziel, Runden, Distanz und den Gruppen; von dort zur Abrechnung und zu den Dankes-Urkunden', async ({ page }) => {
    const id = await proberennen(page, RUNDEN);
    await page.clock.fastForward(120_000); // das Schlusssignal nach 3 Minuten beendet den Lauf
    await expect(page.getByRole('main')).toContainText('Die gemeinsame Summe steht im Leaderboard.');
    await page.getByRole('link', { name: 'Zum Abschluss' }).click();
    const main = page.getByRole('main');
    await expect(page.getByRole('heading', { name: 'Gemeinsam erlaufen' })).toBeVisible();
    await expect(main).toContainText('6 Teilnehmende · 3 Minuten · 9 Sponsoren');
    await expect(main.locator('.spl-karte')).toContainText('62,50 €');
    await expect(main.locator('.spl-karte')).toContainText('Noch 37,50 € bis zum Ziel');
    await expect(main.locator('.spl-karte')).toContainText('Ziel 100 €');
    await expect(main.locator('.spl-drei')).toContainText('22');
    await expect(main.locator('.spl-drei')).toContainText('8,8 km');
    await expect(main.locator('.spl-gruppen')).toContainText('13 Runden · 47,50 €');
    await expect(main.locator('.spl-gruppen')).toContainText('9 Runden · 15,00 €');
    // ohne Spendenlink: kein QR-Code
    await expect(main.getByText('Jetzt mitspenden')).toHaveCount(0);
    await expect(main).not.toContainText(/Siegerehrung|Platz 1|Eltern|Tante Eva/);
    await pruefeAnsicht(page);

    // „Runden aller Teilnehmenden ansehen“: die Liste ohne Beträge einzelner, zurück zum Abschluss
    await main.getByRole('button', { name: /Runden aller Teilnehmenden ansehen/ }).click();
    await expect(page.locator('.lb-tafel')).toContainText('Noah');
    await expect(page.locator('.lb-tafel')).not.toContainText('€');
    await expect(page.getByRole('main')).not.toContainText(EINZELN);
    await pruefeAnsicht(page);
    await page.getByRole('button', { name: /Abschluss/ }).first().click();
    await expect(page.getByRole('heading', { name: 'Gemeinsam erlaufen' })).toBeVisible();

    // Abrechnung: Spendenliste und Abrechnungen je Person – hier stehen die Beträge der einzelnen
    await page.getByRole('link', { name: 'Abrechnung drucken' }).click();
    const blatt = page.getByRole('img', { name: 'Abrechnung' });
    await expect(blatt).toContainText('SPENDENLISTE');
    await expect(blatt).toContainText('22 Runden · 8,8 km · 9 Sponsoren');
    await expect(blatt).toContainText('62,50 €');
    await expect(blatt).toContainText('7,50 €'); // Noah
    await expect(page.getByRole('main')).toContainText('1 Seite Spendenliste und 5 Abrechnungen');
    await expect(page.getByRole('button', { name: 'Alles drucken (4 Seiten)' })).toBeEnabled();
    for (const knopf of ['Nur Spendenliste', 'Nur Abrechnungen', 'Als PDF teilen', 'Excel-Datei']) await expect(page.getByRole('button', { name: knopf })).toBeEnabled();
    await pruefeAnsicht(page);
    await page.getByRole('button', { name: /Nächste|Weiter/ }).first().click();
    await expect(blatt).toContainText('ABRECHNUNG FÜR MIA');
    await expect(blatt).toContainText('1,00 € pro Runde × 4');
    await expect(blatt).toContainText('Festbetrag');
    await expect(blatt).toContainText('Summe für Mia');
    await expect(blatt).toContainText('14,00 €');
    await expect(blatt).toContainText('ABRECHNUNG FÜR NOAH');
    await expect(blatt).toContainText('1,00 € pro Runde × 5, höchstens 10,00 €');

    // Dankes-Urkunden: eigene Runden und die gemeinsame Summe, keine Auswahl „Platzierung“
    await page.goto(`/#/event/${id}/urkunden`);
    const urkunde = page.locator('.dr-vorschau').first();
    await expect(urkunde).toContainText('Mia');
    await expect(urkunde).toContainText('Danke!');
    await expect(urkunde).toContainText('Gemeinsam erlaufen');
    await expect(urkunde).toContainText('62,50 €');
    await expect(urkunde).toContainText('von 6 Teilnehmenden der Gruppen 3a und 3b');
    await expect(urkunde).not.toContainText(/14,00|Eltern|Platz/);
    await expect(page.getByRole('main')).not.toContainText('Platzierung');
    await expect(page.getByRole('button', { name: 'Alle 6 Dankes-Urkunden drucken' })).toBeEnabled();
    await pruefeAnsicht(page);
  });

  test('Event-Einstellungen: Sponsoren lassen sich auch nach dem Lauf eintragen – die Summe rechnet sofort neu; mit Spendenlink steht der QR-Code im Abschluss', async ({ page }) => {
    const id = await proberennen(page, RUNDEN);
    await page.clock.fastForward(120_000);
    await page.goto(`/#/event/${id}/einstellungen`);
    const liste = page.getByRole('list', { name: 'Teilnehmerliste' });
    const zeile = (name: string) => liste.getByRole('listitem').filter({ has: page.locator(`input[value="${name}"]`) });
    await expect(zeile('Noah')).toContainText('5 Runden · 7,50 €');
    await expect(zeile('Finn')).toContainText('2 Runden · 0,00 €');
    await expect(zeile('Finn').getByRole('button', { name: 'Sponsor für Finn eintragen' })).toBeVisible();
    // nur Gruppen: kein „Kind“, kein Geschlecht; kein Gleichstand
    await expect(liste.getByRole('button', { name: /Kind/ })).toHaveCount(0);
    await expect(page.getByRole('main')).not.toContainText('Gleichstand');
    await pruefeAnsicht(page);

    const fenster = await trageSponsorEin(page, 'Finn', [{ name: 'Verein', art: 'fest', betrag: '12,50' }]);
    await expect(fenster).toContainText('2 Runden: 12,50 €');
    await fenster.getByRole('button', { name: 'Fertig' }).click();
    await expect(zeile('Finn')).toContainText('2 Runden · 12,50 €');

    // Spendenlink nachtragen: Der Abschluss zeigt den QR-Code und den Hinweis
    const feld = page.getByLabel('Spendenlink (freiwillig)');
    await feld.fill(LINK);
    await feld.blur();
    await expect(page.getByRole('link', { name: 'Link testen' })).toBeVisible();
    await gespeichert(page);
    await page.goto(`/#/event/${id}/stand`);
    const main = page.getByRole('main');
    await expect(main.locator('.spl-karte')).toContainText('75,00 €'); // 62,50 + 12,50
    await expect(main).toContainText('10 Sponsoren');
    await expect(main.locator('.spl-qr')).toContainText('Jetzt mitspenden');
    await expect(main.locator('.spl-qr')).toContainText('Die Spende geht direkt an den Veranstalter.');
    await expect(main.locator('.spl-qr').getByRole('img')).toBeVisible();
    await pruefeAnsicht(page);
  });
});

test.describe('Spendenlauf: Dateien', () => {
  test('Abrechnung als PDF und als Excel-Datei, Aushang und Ergebnisbild als Bild: Jede Datei entsteht auf dem Gerät und hat Inhalt', async ({ page }) => {
    const id = await proberennen(page, RUNDEN);
    await page.clock.fastForward(120_000);
    await page.goto(`/#/event/${id}/einstellungen`);
    await page.getByLabel('Spendenlink (freiwillig)').fill(LINK);
    await page.getByLabel('Spendenlink (freiwillig)').blur();
    await expect(page.getByRole('link', { name: 'Link testen' })).toBeVisible();
    await gespeichert(page);
    /** Knopf antippen und die Datei entgegennehmen, die die App speichert */
    const datei = async (knopf: string, name: RegExp, mindestens: number) => {
      const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: knopf }).click()]);
      expect(download.suggestedFilename()).toMatch(name);
      const inhalt = await (await download.createReadStream()).toArray();
      expect(Buffer.concat(inhalt).length, knopf).toBeGreaterThan(mindestens);
      return Buffer.concat(inhalt);
    };

    await page.goto(`/#/event/${id}/abrechnung`);
    await expect(page.getByRole('img', { name: 'Abrechnung' })).toBeVisible();
    const pdf = await datei('Als PDF teilen', /^anyrace-abrechnung-proberennen-\d{4}-\d\d-\d\d\.pdf$/, 20_000);
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(4); // 1 Seite Liste, 3 Seiten Abrechnungen
    const excel = await datei('Excel-Datei', /^Proberennen \d{4}-\d\d-\d\d\.xlsx$/, 2_000);
    expect(excel.subarray(0, 2).toString()).toBe('PK');

    await page.goto(`/#/event/${id}/aushang`);
    await expect(page.getByRole('img', { name: 'Aushang mit QR-Code' })).toBeVisible();
    const aushang = await datei('Als Bild teilen', /^anyrace-aushang-proberennen-\d{4}-\d\d-\d\d\.png$/, 20_000);
    expect(aushang.subarray(1, 4).toString()).toBe('PNG');

    await page.goto(`/#/event/${id}/stand`);
    await expect(page.getByRole('heading', { name: 'Gemeinsam erlaufen' })).toBeVisible();
    const bild = await datei('Ergebnis teilen', /^anyrace-ergebnis-proberennen-\d{4}-\d\d-\d\d\.png$/, 20_000);
    expect(bild.subarray(1, 4).toString()).toBe('PNG');
  });
});

test.describe('Spendenlauf: eigenes Event', () => {
  test('„Bis ich beende“: keine Restzeit, Ende über „Rennen beenden“; „Meine Events“ zeigt die Spendensumme statt eines Siegers', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Hofrunde', {
      format: 'Spendenlauf', teilnehmer: ['Anna', 'Ben', 'Cleo'],
      strecke: async p => { await p.getByRole('radiogroup', { name: 'Wie lange wird gelaufen?' }).getByRole('radio', { name: 'Bis ich beende' }).click(); },
      nachTeilnehmer: async p => {
        await (await trageSponsorEin(p, 'Anna', [{ name: 'Eltern', art: 'pro Runde', betrag: '1,50' }])).getByRole('button', { name: 'Fertig' }).click();
        await (await trageSponsorEin(p, 'Ben', [{ art: 'fest', betrag: '5' }])).getByRole('button', { name: 'Fertig' }).click();
      }
    });
    await starten(page);
    await expect(kachel(page, 'Anna')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('main')).toContainText('ohne feste Zeit · endet mit „Rennen beenden“');
    await expect(page.getByRole('main')).not.toContainText(/Noch\s*\d/i);
    for (const namen of [['Anna', 'Ben'], ['Anna']]) { await page.clock.fastForward(30_000); for (const name of namen) await kachel(page, name).click(); }
    await expect(kachel(page, 'Anna')).toContainText('2 Runden');
    await expect(page.locator('.spl-kacheln')).toContainText('8,00 €'); // 2 × 1,50 + 5,00
    await expect(page.locator('.spl-kacheln')).not.toContainText('Ziel');
    await pruefeAnsicht(page);
    // auch nach langer Zeit läuft der Lauf weiter
    await page.clock.fastForward(3 * 3_600_000);
    await expect(kachel(page, 'Anna')).toBeVisible();

    await aktion(page, 'Rennen beenden');
    await page.getByRole('alertdialog').getByRole('button', { name: /beenden/i }).click();
    await page.getByRole('link', { name: 'Zum Abschluss' }).click();
    const main = page.getByRole('main');
    await expect(page.getByRole('heading', { name: 'Gemeinsam erlaufen' })).toBeVisible();
    // Cleo ist keine Runde gelaufen: nicht angetreten, zählt nicht mit
    await expect(main).toContainText('2 Teilnehmende · 2 Sponsoren');
    await expect(main.locator('.spl-karte')).toContainText('8,00 €');
    await expect(main.locator('.spl-karte')).not.toContainText('Ziel');
    await expect(main.locator('.spl-gruppen')).not.toContainText('Je Gruppe'); // ohne Wertungsgruppen
    await pruefeAnsicht(page);

    await zuMeineEvents(page);
    await expect(karte(page, 'Hofrunde')).toContainText('Gemeinsam erlaufen');
    await expect(karte(page, 'Hofrunde')).toContainText('8,00 € · 3 Runden');
    await expect(karte(page, 'Hofrunde')).not.toContainText(/Sieg|Anna/);
    await pruefeAnsicht(page);
  });
});
