/*
  Browser-Tests der neuen App: Erster Start, „Meine Events“, Event anlegen im Assistenten (Paket 2.2),
  Speichern, Sicherung, Offline. Jeder Test startet mit leerem Gerätespeicher und läuft in iPad-,
  Smartphone- und Desktop-Größe. Nur erfundene Namen.
*/
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const ERSTER_START = 'Dein eigener Wettkampftag. In wenigen Schritten.';

/** App öffnen: leer zeigt sie „Erster Start“, sonst „Meine Events“. */
async function start(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: ERSTER_START }).or(page.getByRole('heading', { name: 'Alle Events' }))).toBeVisible();
}

type Person = string | { name: string; kind: true };
interface Angaben { format?: 'Klassisches Rennen' | 'Pace Up'; teilnehmer?: Person[]; bis?: 2 | 3 | 4 }

const nameFeld = (page: Page) => page.getByLabel('Person hinzufügen');
const zeilen = (page: Page) => page.getByRole('list', { name: 'Teilnehmerliste' }).getByRole('listitem');
const karte = (page: Page, name: string) => page.locator('.me-karte', { has: page.getByRole('heading', { name, exact: true }) });

async function trageEin(page: Page, name: string) {
  await nameFeld(page).fill(name);
  await nameFeld(page).press('Enter');
  await expect(nameFeld(page)).toHaveValue('');
  await expect(zeilen(page).filter({ hasText: name })).toHaveCount(1); // gespeichert und in der Liste
}

/** Geht durch den Assistenten: Format → Strecke & Regeln → Teilnehmer → Testlauf → „Dein Rennen steht!“ (oder nur bis zum Schritt „bis“). */
async function legeEventAn(page: Page, name?: string, { format, teilnehmer = [], bis }: Angaben = {}) {
  await page.getByRole('link', { name: /^(Neues Event|Erstes Event anlegen)$/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Welches Wettkampfformat?' })).toBeVisible();
  if (format) await page.getByRole('radio', { name: new RegExp(format) }).click();
  await page.getByRole('button', { name: 'Weiter: Strecke & Regeln' }).click();
  await expect(page.getByLabel('Eventname')).toBeVisible();
  if (name) { await page.getByLabel('Eventname').fill(name); await page.getByLabel('Eventname').blur(); }
  if (bis === 2) return;
  await page.getByRole('button', { name: 'Weiter: Teilnehmer' }).click();
  await expect(page.getByRole('heading', { name: 'Wer läuft mit?' })).toBeVisible();
  for (const p of teilnehmer) await trageEin(page, typeof p === 'string' ? p : p.name);
  const kinder = teilnehmer.filter((p): p is { name: string; kind: true } => typeof p !== 'string');
  if (kinder.length) {
    await page.getByRole('switch', { name: 'Wertungsgruppen' }).click();
    for (const k of kinder) await page.getByRole('button', { name: `${k.name}: Kind` }).click();
  }
  if (bis === 3) return;
  await page.getByRole('button', { name: 'Weiter: Testlauf' }).click();
  await expect(page.getByRole('heading', { name: 'Alles bereit? Kurzer Test vor dem Start.' })).toBeVisible();
  if (bis === 4) return;
  await page.getByRole('button', { name: 'Event speichern' }).click();
  await expect(page.getByRole('heading', { name: 'Dein Rennen steht!' })).toBeVisible();
}

const zuMeineEvents = async (page: Page) => {
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: 'Alle Events' })).toBeVisible();
};

/** Vom Abschluss-Screen zur Seite des Events (Angaben, Teilnehmer, Sicherung). */
const zumEvent = async (page: Page, name: string) => {
  await page.getByRole('link', { name: /Zum Start/ }).click();
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
};

/** Keine Seite darf seitlich über den Bildschirm hinausragen. */
async function ohneSeitlichesScrollen(page: Page) {
  const ueber = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(ueber, 'Seite ragt seitlich über den Bildschirm hinaus').toBeLessThanOrEqual(0);
}

/**
 * Alle Knöpfe und Verweise müssen groß genug zum Antippen sein. Gemessen wird die Tippfläche: Wo der Entwurf
 * einen Knopf kleiner zeichnet, vergrößert ein unsichtbarer Rand (::before / ::after) die Fläche auf mindestens 44 px.
 */
async function touchflaechenGrossGenug(page: Page) {
  const zuKlein = await page.evaluate(() => {
    const zugabe = (el: HTMLElement) => Math.max(0, ...['::before', '::after'].map(teil => {
      const s = getComputedStyle(el, teil);
      if (s.content === 'none' || s.position !== 'absolute') return 0;
      return -(parseFloat(s.top) || 0) - (parseFloat(s.bottom) || 0);
    }));
    return [...document.querySelectorAll<HTMLElement>('button, a, input:not([type=hidden]):not([hidden]):not([type=checkbox]), label.haken')] // Haken: gemessen wird die ganze Zeile
      .filter(el => el.offsetParent !== null)
      .map(el => ({ text: (el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 30), h: Math.round(el.getBoundingClientRect().height + zugabe(el)) }))
      .filter(x => x.h < 44);
  });
  expect(zuKlein, 'zu kleine Touchflächen').toEqual([]);
}

const pruefeAnsicht = async (page: Page) => { await ohneSeitlichesScrollen(page); await touchflaechenGrossGenug(page); };

/** Datum in n Tagen als JJJJ-MM-TT (Ortszeit des Test-Browsers). */
const inTagen = (page: Page, n: number) => page.evaluate(tage => {
  const d = new Date(); d.setDate(d.getDate() + tage);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}, n);

test.describe('Erster Start', () => {
  test('leere App: Einladung zum ersten Event, alles ohne Konto', async ({ page }) => {
    await start(page);
    await expect(page.getByRole('heading', { name: ERSTER_START })).toBeVisible();
    await expect(page.getByText('Kein Konto nötig')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Erstes Event anlegen' })).toBeVisible();
    await expect(page.getByText('BETA', { exact: true })).toBeVisible();
    await pruefeAnsicht(page);
  });

  test('fünf Bildtafeln zum Durchblättern: Formate, Startnummern, Zeiterfassung, Leaderboard, Urkunde', async ({ page }) => {
    await start(page);
    await expect(page.getByText('1 / 5')).toBeVisible();
    await expect(page.getByText('Fünf Formate, vom Sprint bis zum Spendenlauf.')).toBeVisible();
    for (const nr of [2, 3, 4, 5]) {
      await page.getByRole('button', { name: 'Weiter ›' }).click();
      await expect(page.getByText(`${nr} / 5`)).toBeVisible();
      await ohneSeitlichesScrollen(page);
    }
    await page.getByRole('button', { name: 'Ansicht 2 von 5' }).click();
    await expect(page.getByText('Startnummern mit QR-Code selbst drucken.')).toBeVisible();
  });

  test('die Tafeln lassen sich mit dem Finger wischen: nach links weiter, nach rechts zurück', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'nur auf Geräten mit Touch');
    await start(page);
    const tafel = page.locator('.es-karte');
    const wische = async (vonX: number, nachX: number, y = 200, nachY = y) => {
      await tafel.dispatchEvent('touchstart', { touches: [{ identifier: 0, clientX: vonX, clientY: y }], changedTouches: [{ identifier: 0, clientX: vonX, clientY: y }] });
      await tafel.dispatchEvent('touchend', { touches: [], changedTouches: [{ identifier: 0, clientX: nachX, clientY: nachY }] });
    };
    await wische(300, 180);
    await expect(page.getByText('2 / 5')).toBeVisible();
    await expect(page.getByText('MAX MUSTERMANN')).toBeVisible();
    await wische(300, 180);
    await wische(300, 180);
    await expect(page.getByText('4 / 5')).toBeVisible();
    await expect(page.getByText('Pace Up · nach Runde 3 von 4')).toBeVisible();
    await wische(180, 300);
    await expect(page.getByText('3 / 5')).toBeVisible();
    await wische(200, 215);          // zu kurz: kein Wischen
    await wische(200, 250, 200, 420); // senkrecht: Scrollen, kein Wischen
    await expect(page.getByText('3 / 5')).toBeVisible();
  });

  test('der Offline-Status steht da: erst „wird vorbereitet“, dann „Offline bereit“', async ({ page }) => {
    await start(page);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await expect(page.getByRole('status').filter({ hasText: 'Offline bereit' })).toBeVisible();
  });

  test('das Proberennen wird noch nicht angeboten (kommt später), nichts ist gesperrt oder kostenpflichtig', async ({ page }) => {
    await start(page);
    for (const name of ['Proberennen starten', 'PRO', 'Upgrade']) await expect(page.getByRole('button', { name })).toHaveCount(0);
  });
});

test.describe('Event anlegen im Assistenten', () => {
  test('der einfachste Fall braucht keine Einstellung: viermal weiter, fertig', async ({ page }) => {
    await start(page);
    await legeEventAn(page);
    await zuMeineEvents(page);
    await expect(karte(page, 'Mein Event')).toContainText('Klassisches Rennen');
    await expect(karte(page, 'Mein Event')).toContainText('noch keine Teilnehmer');
  });

  test('Schritt 1: nur die Formate der Beta, Titel „Welches Wettkampfformat?“, kein Start aus Vorlage', async ({ page }) => {
    await start(page);
    await page.getByRole('link', { name: 'Erstes Event anlegen' }).click();
    await expect(page.getByRole('heading', { name: 'Welches Wettkampfformat?' })).toBeVisible();
    await expect(page.getByRole('radio')).toHaveCount(2);
    await expect(page.getByRole('radio', { name: /Klassisches Rennen/ })).toBeChecked();
    await page.getByRole('radio', { name: /Pace Up/ }).click();
    await expect(page.locator('.assistent-hinweis')).toHaveText('Gewählt: Pace Up'); // am Smartphone ausgeblendet
    await expect(page.getByText('Aus Vorlage starten')).toHaveCount(0);
    await expect(page.getByText(/Last One Standing|Schätzlauf|Spendenlauf/)).toHaveCount(0);
    await pruefeAnsicht(page);
  });

  test('Pace Up von Anfang bis Ende: Name, Datum, Ort, Start, Runden, Teilnehmer mit Kind – alles steht in der Zusammenfassung', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { format: 'Pace Up', bis: 2 });
    await page.getByLabel('Datum').fill('2027-01-16');
    await page.getByLabel('Ort (für Urkunden)').fill('Sportplatz am Park');
    await page.getByLabel('Start', { exact: true }).fill('18:30');
    await page.getByRole('textbox', { name: 'Länge einer Runde' }).fill('2190');
    await page.getByRole('textbox', { name: 'Länge einer Runde' }).press('Enter');
    await page.getByRole('button', { name: 'Anzahl Runden verringern' }).click();
    await expect(page.getByText('4 Runden à 2,19 km. Jede Runde muss schneller sein')).toBeVisible();
    await expect(page.getByLabel('Vorschau der Startnummer')).toContainText('Lauftreff-Abend');
    await expect(page.getByLabel('Vorschau der Startnummer')).toContainText('Max Mustermann');
    await expect(page.getByRole('heading', { name: 'Dein Rennen', exact: true })).toBeVisible();
    await expect(page.getByText('Schritt 2 · Strecke & Regeln')).toBeVisible(); // die Zeile bleibt auf allen Geräten
    await pruefeAnsicht(page);

    await page.getByRole('button', { name: 'Weiter: Teilnehmer' }).click();
    for (const n of ['Anna Muster', 'Ben', 'Kim']) await trageEin(page, n);
    await expect(zeilen(page)).toHaveCount(3);
    await expect(zeilen(page).nth(0)).toContainText('01');
    await expect(zeilen(page).nth(0)).toContainText('Anna Muster');
    await page.getByRole('switch', { name: 'Wertungsgruppen' }).click();
    await page.getByRole('button', { name: 'Kim: Kind' }).click();
    await pruefeAnsicht(page);

    await page.getByRole('button', { name: 'Weiter: Testlauf' }).click();
    const zusammenfassung = page.getByRole('complementary');
    await expect(zusammenfassung).toContainText('Lauftreff-Abend');
    await expect(zusammenfassung).toContainText('Pace Up');
    await expect(zusammenfassung).toContainText('4 Runden à 2,19 km');
    await expect(zusammenfassung).toContainText('Sa, 16. Jan · 18:30');
    await expect(zusammenfassung).toContainText('3 · 1 Kind');
    await pruefeAnsicht(page);

    await page.getByRole('button', { name: 'Event speichern' }).click();
    await expect(page.getByRole('heading', { name: 'Dein Rennen steht!' })).toBeVisible();
    await expect(page.getByLabel('Vorschau der Startnummer')).toContainText('Anna Muster'); // erste Person der Liste
    await expect(page.getByRole('link', { name: 'Abbrechen' })).toHaveCount(0);
    await expect(page.getByText(/Einladung teilen|Startnummern drucken/)).toHaveCount(0); // kommt später
    await pruefeAnsicht(page);

    await zuMeineEvents(page);
    await expect(karte(page, 'Lauftreff-Abend')).toContainText('3 Teilnehmer');
    await expect(page.getByRole('region', { name: 'Lauftreff-Abend' })).toContainText('4 × 2,19 km');
    await expect(page.getByRole('region', { name: 'Lauftreff-Abend' })).toContainText('3 · davon 1 Kind');
    await pruefeAnsicht(page);
  });

  test('Klassisches Rennen: drei Wertungsarten; die Eingaben bleiben nach dem Neuladen', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Vereinsmeisterschaft', { bis: 2 });
    await expect(page.getByRole('radio', { name: 'Strecke', exact: true })).toBeChecked();
    await expect(page.getByText('Alle starten gemeinsam. Wer zuerst im Ziel ist, gewinnt.')).toBeVisible();

    // Strecke unter 1 km in Metern
    await page.getByRole('textbox', { name: 'Länge der Strecke' }).fill('0,5');
    await page.getByRole('textbox', { name: 'Länge der Strecke' }).press('Enter');
    await page.getByRole('button', { name: 'Länge der Strecke verringern' }).click();
    await expect(page.getByRole('textbox', { name: 'Länge der Strecke' })).toHaveValue('400');

    await page.getByRole('radio', { name: 'Feste Rundenzahl' }).click();
    await expect(page.getByRole('textbox', { name: 'Anzahl Runden' })).toBeVisible();
    await page.getByRole('radio', { name: 'Feste Zeit' }).click();
    await expect(page.getByRole('textbox', { name: 'Laufzeit' })).toBeVisible();
    await page.getByRole('button', { name: 'Laufzeit erhöhen' }).click();
    await expect(page.getByRole('textbox', { name: 'Laufzeit' })).toHaveValue('35');
    await expect(page.getByText(/35\s*min/).first()).toBeVisible(); // gespeichert: Die Kennzahl rechnet mit
    await expect(page.getByText('Die meisten Runden gewinnen; bei Gleichstand, wer früher dort war.')).toBeVisible();
    await pruefeAnsicht(page);

    await page.reload();
    await expect(page.getByLabel('Eventname')).toHaveValue('Vereinsmeisterschaft');
    await expect(page.getByRole('radio', { name: 'Feste Zeit' })).toBeChecked();
    await expect(page.getByRole('textbox', { name: 'Laufzeit' })).toHaveValue('35');
  });

  test('Optionen: nur was zum Format passt; Änderungen gelten für dieses Event und bleiben gespeichert', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Sprinttag', { bis: 2 });
    await page.getByRole('button', { name: /^Optionen/ }).click();
    const fenster = page.getByRole('dialog');
    await expect(fenster.getByRole('switch', { name: 'Start-Countdown' })).toBeChecked();
    await expect(fenster.getByRole('switch', { name: 'Sicherheitsnachfrage' })).toBeChecked();
    // Eine Strecke mit einmaligem Zieleinlauf: keine Scansperre, keine Glocke, kein Check-in (kommt später)
    for (const name of ['Scansperre bei zu frühen Runden', 'Glocke zur letzten Runde', 'Check-in vor dem Start', 'Präzisionswertung']) await expect(fenster.getByRole('switch', { name })).toHaveCount(0);
    await expect(fenster).toContainText('gleicher Platz (1, 1, 3)');
    await fenster.getByRole('switch', { name: 'Töne' }).click();
    await expect(fenster.getByRole('switch', { name: 'Töne' })).not.toBeChecked();
    await pruefeAnsicht(page);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.getByRole('radio', { name: 'Feste Rundenzahl' }).click();
    await page.getByRole('button', { name: /^Optionen/ }).click();
    await expect(page.getByRole('dialog').getByRole('switch', { name: 'Scansperre bei zu frühen Runden' })).toBeChecked();
    await expect(page.getByRole('dialog').getByRole('switch', { name: 'Glocke zur letzten Runde' })).toBeChecked();

    await page.reload();
    await page.getByRole('button', { name: /^Optionen/ }).click();
    await expect(page.getByRole('dialog').getByRole('switch', { name: 'Töne' })).not.toBeChecked();
  });

  test('ein leerer Eventname wird nicht gespeichert', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { bis: 2 });
    await page.getByLabel('Eventname').fill('   ');
    await page.getByLabel('Eventname').blur();
    await expect(page.getByText('Das Event braucht einen Namen. Der bisherige Name bleibt.')).toBeVisible();
    await expect(page.getByLabel('Eventname')).toHaveValue('Lauftreff-Abend');
  });

  test('Format ändern führt zurück zu Schritt 1 und legt kein zweites Event an', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { bis: 2 });
    await page.getByRole('link', { name: 'Format ändern' }).click();
    await expect(page.getByRole('radio', { name: /Klassisches Rennen/ })).toBeChecked();
    await page.getByRole('radio', { name: /Pace Up/ }).click();
    await page.getByRole('button', { name: 'Weiter: Strecke & Regeln' }).click();
    await expect(page.getByRole('heading', { name: 'Pace Up', level: 1 })).toBeVisible();
    await expect(page.getByLabel('Eventname')).toHaveValue('Lauftreff-Abend');
    await zuMeineEvents(page);
    await expect(page.locator('.me-karte')).toHaveCount(1);
    await expect(karte(page, 'Lauftreff-Abend')).toContainText('Pace Up');
  });

  test('abbrechen und später fortsetzen: Das Event steht als „In Vorbereitung“ in Meine Events', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Schulsportfest', { teilnehmer: ['Anna'], bis: 3 });
    await page.getByRole('link', { name: 'Abbrechen' }).click();
    await expect(karte(page, 'Schulsportfest')).toContainText('In Vorbereitung');
    await expect(karte(page, 'Schulsportfest')).toContainText('Schritt 3 von 4');
    await karte(page, 'Schulsportfest').getByRole('link', { name: 'Fortsetzen' }).click();
    await expect(page.getByRole('heading', { name: 'Wer läuft mit?' })).toBeVisible();
    await expect(zeilen(page)).toHaveCount(1);
  });
});

test.describe('Teilnehmer im Assistenten', () => {
  test('zügig hintereinander eintragen: ein Feld „Name“, Enter = nächste Person, Startnummern fortlaufend', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { bis: 3 });
    await expect(page.getByLabel(/Vorname|Nachname/)).toHaveCount(0);
    await nameFeld(page).press('Enter'); // ohne Namen wird niemand eingetragen
    await expect(zeilen(page)).toHaveCount(0);
    for (const n of ['Anna Muster', 'Ben', 'Kim']) await trageEin(page, n);
    await expect(nameFeld(page)).toBeFocused();
    await expect(zeilen(page)).toHaveCount(3);
    await expect(zeilen(page).nth(2)).toContainText('03');
    await expect(nameFeld(page)).toHaveAttribute('placeholder', 'Name eintippen und Enter – bekommt Nr. 04');
    await expect(page.getByText('3 Teilnehmer')).toBeVisible();
  });

  test('Namensliste einfügen: eine Person pro Zeile, Nummerierung wird entfernt', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna'], bis: 3 });
    await page.getByRole('button', { name: 'Mehrere hinzufügen' }).click();
    const fenster = page.getByRole('dialog');
    await expect(fenster.getByRole('heading', { name: 'Namensliste einfügen' })).toBeVisible();
    await fenster.getByLabel('Namensliste').fill('1. Ben Beispiel\n2) Cem Test\n- Dana\n\nEla Probe\tela@example.org');
    await expect(fenster.getByText('4 Namen erkannt')).toBeVisible();
    await pruefeAnsicht(page);
    await fenster.getByRole('button', { name: '4 Teilnehmer hinzufügen' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(zeilen(page)).toHaveCount(5);
    await expect(zeilen(page).nth(4)).toContainText('05');
    await expect(zeilen(page).nth(4)).toContainText('Ela Probe');
    await expect(page.getByText('ela@example.org')).toHaveCount(0); // weitere Spalten werden nicht übernommen
  });

  test('„Kind“ erscheint nur mit dem Schalter „Wertungsgruppen“; ausschalten löscht keine Markierung', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Kim'], bis: 3 });
    await expect(page.getByRole('button', { name: 'Kim: Kind' })).toHaveCount(0);
    const schalter = page.getByRole('switch', { name: 'Wertungsgruppen' });
    await schalter.click();
    await page.getByRole('button', { name: 'Kim: Kind' }).click();
    await expect(page.getByRole('button', { name: 'Kim: Kind' })).toHaveAttribute('aria-pressed', 'true');
    await schalter.click();
    await expect(page.getByRole('button', { name: 'Kim: Kind' })).toHaveCount(0);
    await schalter.click();
    await expect(page.getByRole('button', { name: 'Kim: Kind' })).toHaveAttribute('aria-pressed', 'true');
    for (const name of ['Geschlecht', 'Wertungsgruppe']) await expect(page.getByText(name, { exact: true })).toHaveCount(0); // kommt später
  });

  test('verschieben: Die Startnummern passen sich an – oder bleiben, wenn der Schalter aus ist', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben', 'Cleo'], bis: 3 });
    await page.getByRole('button', { name: 'Cleo verschieben' }).focus();
    await page.keyboard.press('ArrowUp');
    await expect(zeilen(page).nth(1)).toContainText('02');
    await expect(zeilen(page).nth(1)).toContainText('Cleo');
    await expect(zeilen(page).nth(2)).toContainText('03');
    await expect(zeilen(page).nth(2)).toContainText('Ben');

    await page.getByRole('switch', { name: 'Startnummern beim Verschieben anpassen' }).click();
    await page.getByRole('button', { name: 'Ben verschieben' }).focus();
    await page.keyboard.press('ArrowUp');
    await expect(zeilen(page).nth(1)).toContainText('03');
    await expect(zeilen(page).nth(1)).toContainText('Ben');

    await page.reload();
    await expect(zeilen(page).nth(1)).toContainText('Ben');
    await expect(page.getByRole('switch', { name: 'Startnummern beim Verschieben anpassen' })).not.toBeChecked();
  });

  test('entfernen; lange Listen sind eingeklappt und klappen beim Eintragen auf', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben'], bis: 3 });
    await page.getByRole('button', { name: 'Anna entfernen' }).click();
    await expect(zeilen(page)).toHaveCount(1);
    await page.getByRole('button', { name: 'Mehrere hinzufügen' }).click();
    await page.getByRole('dialog').getByLabel('Namensliste').fill(Array.from({ length: 9 }, (_, i) => 'Person ' + (i + 1)).join('\n'));
    await page.getByRole('dialog').getByRole('button', { name: '9 Teilnehmer hinzufügen' }).click();
    await expect(page.getByText('10 Teilnehmer', { exact: true })).toBeVisible();
    await page.reload();
    await expect(zeilen(page)).toHaveCount(7);
    await expect(page.getByRole('button', { name: '3 weitere anzeigen' })).toBeVisible();
    await trageEin(page, 'Zoe');
    await expect(zeilen(page)).toHaveCount(11);
    await pruefeAnsicht(page);
  });
});

test.describe('Testlauf', () => {
  test('Töne und Zieleingabe lassen sich ausprobieren, dazu der Hinweis „iPad vorbereiten“; nichts davon ist Pflicht', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna'], bis: 4 });
    await expect(page.getByText('Bis zum Start lässt sich alles noch ändern. Danach bleiben Nachmeldungen, Korrekturen und unkritische Einstellungen möglich.')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Prüfungen' }).getByRole('listitem')).toHaveCount(3);
    await page.getByRole('button', { name: 'Probe-Läufer mit Startnummer 16 antippen' }).click();
    await expect(page.getByText('Probe-Läufer erfasst – genau so geht es im Rennen.')).toBeVisible();
    await page.getByRole('button', { name: 'Anleitung' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Automatische Sperre');
    await page.getByRole('button', { name: 'Verstanden' }).click();
    for (const name of ['Kamera testen', 'Testlauf starten', 'Testlauf im Zeitraffer', 'QR-Codes drucken', 'Internet']) await expect(page.getByText(name)).toHaveCount(0);
    await pruefeAnsicht(page);
  });

  test('der Bluetooth-Scanner ist standardmäßig aus: keine Prüfung, und die App hört nicht auf Scans', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna'], bis: 4 });
    await expect(page.getByText('Bluetooth-Scanner testen')).toHaveCount(0);
    await page.keyboard.type('LAPS001');
    await page.keyboard.press('Enter');
    await expect(page.getByText(/Zuletzt gescannt/)).toHaveCount(0);
  });

  test('für das Event eingeschaltet: Die Scanner-Prüfung erscheint und erkennt die Startnummer', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna'] });
    await zumEvent(page, 'Lauftreff-Abend');
    await expect(page.getByLabel('Bluetooth-Scanner')).not.toBeChecked();
    await page.getByLabel('Bluetooth-Scanner').click();
    await expect(page.getByLabel('Bluetooth-Scanner')).toBeChecked();
    await page.goto(page.url().replace(/#.*/, '') + page.url().match(/#\/event\/[^/]+/)![0] + '/anlegen/4');
    await expect(page.getByText('Bluetooth-Scanner testen')).toBeVisible();
    // Der Bluetooth-Scanner tippt wie eine Tastatur: Code der Startnummer und Enter
    await page.keyboard.type('LAPS001');
    await page.keyboard.press('Enter');
    await expect(page.getByText('Zuletzt gescannt: LAPS001 · Startnummer 1 · Anna')).toBeVisible();
    await pruefeAnsicht(page);
  });
});

test.describe('Meine Events', () => {
  test('das nächste Event steht oben groß; Datumsangaben wie „in 3 Tagen“ werden berechnet', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Übernächstes', { teilnehmer: ['Anna'], bis: 2 });
    await page.getByLabel('Datum').fill(await inTagen(page, 20));
    await page.getByLabel('Datum').blur();
    await page.getByRole('button', { name: 'Weiter: Teilnehmer' }).click();
    await trageEin(page, 'Anna');
    await page.getByRole('button', { name: 'Weiter: Testlauf' }).click();
    await page.getByRole('button', { name: 'Event speichern' }).click();
    await expect(page.getByRole('heading', { name: 'Dein Rennen steht!' })).toBeVisible();
    await zuMeineEvents(page);

    await legeEventAn(page, 'Nächstes', { format: 'Pace Up', bis: 2 });
    await page.getByLabel('Datum').fill(await inTagen(page, 3));
    await page.getByLabel('Datum').blur();
    await page.getByRole('button', { name: 'Weiter: Teilnehmer' }).click();
    await trageEin(page, 'Ben');
    await page.getByRole('button', { name: 'Weiter: Testlauf' }).click();
    await page.getByRole('button', { name: 'Event speichern' }).click();
    await expect(page.getByRole('heading', { name: 'Dein Rennen steht!' })).toBeVisible();
    await zuMeineEvents(page);

    await expect(page.getByRole('heading', { name: 'Nächstes', level: 1 })).toBeVisible();
    await expect(page.getByText('Nächstes Event · in 3 Tagen')).toBeVisible();
    await expect(karte(page, 'Nächstes')).toContainText('Startbereit');
    await expect(karte(page, 'Nächstes')).toContainText('in 3 Tagen');
    await expect(karte(page, 'Übernächstes')).toContainText('in 2 Wochen');
    await expect(page.locator('.me-karte h3')).toHaveText(['Nächstes', 'Übernächstes']);
    await expect(page.getByRole('link', { name: 'Feedback senden' })).toHaveAttribute('href', /^mailto:team@thisdaylab\.com/);
    await pruefeAnsicht(page);
  });
});

test.describe('Seite des Events', () => {
  test('Angaben und Teilnehmer ändern – alles bleibt nach dem Neuladen', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben'] });
    await zumEvent(page, 'Sonntagslauf');
    await page.getByRole('button', { name: 'Anna entfernen' }).click();
    await page.getByLabel('Eventname').fill('Lauftreff im Park');
    await page.getByLabel('Eventname').blur();
    await page.getByLabel('Ort').fill('Sportplatz');
    await page.getByLabel('Ort').blur();
    await page.getByRole('button', { name: 'Pace Up', exact: true }).click();
    await expect(page.getByText('Jede Runde schneller als die davor')).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Lauftreff im Park', level: 1 })).toBeVisible();
    await expect(page.getByLabel('Ort')).toHaveValue('Sportplatz');
    await expect(page.getByRole('button', { name: 'Pace Up', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.teilnehmerliste li')).toHaveCount(1);
    await expect(page.locator('.teilnehmerliste li')).toContainText('Ben');
    await pruefeAnsicht(page);
  });

  test('Event löschen nur nach Rückfrage', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Probelauf', { teilnehmer: ['Anna'] });
    await zumEvent(page, 'Probelauf');
    await page.getByRole('button', { name: 'Event löschen' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('„Probelauf“ wird mit allen Teilnehmern und Zeiten von diesem Gerät gelöscht');
    await page.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(page.getByRole('heading', { name: 'Probelauf', level: 1 })).toBeVisible();
    await page.getByRole('button', { name: 'Event löschen' }).click();
    await page.getByRole('button', { name: 'Löschen', exact: true }).click();
    await expect(page.getByRole('heading', { name: ERSTER_START })).toBeVisible();
  });

  test('ein Event, das es nicht gibt, wird verständlich gemeldet', async ({ page }) => {
    await page.goto('/#/event/gibt-es-nicht');
    await expect(page.getByRole('heading', { name: 'Dieses Event gibt es nicht mehr' })).toBeVisible();
    await page.goto('/#/event/gibt-es-nicht/anlegen/3');
    await expect(page.getByRole('heading', { name: 'Dieses Event gibt es nicht mehr' })).toBeVisible();
  });

  test('spätere Funktionen werden nicht als verfügbar dargestellt', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna'] });
    await zumEvent(page, 'Lauftreff-Abend');
    await expect(page.getByText('kommen mit dem nächsten Teilpaket')).toBeVisible();
    for (const name of ['Race Control', 'Leaderboard', 'Rennen starten', 'Urkunden', 'PRO', 'Upgrade']) await expect(page.getByRole('button', { name })).toHaveCount(0);
  });
});

test.describe('Speichern, Neustart, Sicherung', () => {
  test('nach dem Schließen und Öffnen ist alles wieder da – auch ein Event mitten im Assistenten', async ({ page, context }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben'], bis: 3 });
    await page.close();
    const neu = await context.newPage();
    await start(neu);
    await expect(karte(neu, 'Lauftreff-Abend')).toContainText('2 Teilnehmer');
    await expect(karte(neu, 'Lauftreff-Abend')).toContainText('Schritt 3 von 4');
  });

  test('der Sonnenmodus bleibt nach dem Neuladen eingeschaltet', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend');
    await zuMeineEvents(page);
    await page.getByRole('button', { name: 'Sonnenmodus einschalten' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-thema', 'sonne');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(255, 255, 255)');
    await pruefeAnsicht(page);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Sonnenmodus ausschalten' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-thema', 'sonne');
  });

  test('Sicherung speichern, auf einem anderen Gerät laden; vorhandenes Event nur nach Rückfrage ersetzen', async ({ page, browser }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { format: 'Pace Up', teilnehmer: ['Anna', { name: 'Kim', kind: true }] });
    await zumEvent(page, 'Lauftreff-Abend');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Sicherung speichern' }).click()]);
    expect(download.suggestedFilename()).toMatch(/^laps-sicherung-lauftreff-abend-\d{4}-\d{2}-\d{2}\.json$/);
    const pfad = await download.path();

    const anderesGeraet = await browser.newContext({ viewport: page.viewportSize()! });
    const p2 = await anderesGeraet.newPage();
    await p2.goto(page.url().split('#')[0]!);
    await expect(p2.getByRole('heading', { name: ERSTER_START })).toBeVisible();
    await p2.locator('input[type=file]').setInputFiles(pfad);
    await expect(p2.getByText('Sicherung geladen: „Lauftreff-Abend“')).toBeVisible();
    await expect(karte(p2, 'Lauftreff-Abend')).toContainText('Pace Up');
    await expect(karte(p2, 'Lauftreff-Abend')).toContainText('2 Teilnehmer');
    await expect(p2.getByRole('region', { name: 'Lauftreff-Abend' })).toContainText('2 · davon 1 Kind');

    // dieselbe Sicherung noch einmal: erst Rückfrage
    await p2.locator('input[type=file]').setInputFiles(pfad);
    await expect(p2.getByRole('alertdialog')).toContainText('gibt es auf diesem Gerät schon');
    await p2.getByRole('button', { name: 'Ersetzen' }).click();
    await expect(p2.locator('.me-karte')).toHaveCount(1);
    await anderesGeraet.close();
  });

  test('eine fremde oder beschädigte Datei wird abgelehnt, nichts ändert sich', async ({ page }) => {
    await start(page);
    const datei = (name: string, text: string) => ({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
    await page.locator('input[type=file]').setInputFiles(datei('urlaub.json', 'kein Backup'));
    await expect(page.getByText('Diese Datei lässt sich nicht lesen.')).toBeVisible();
    await page.locator('input[type=file]').setInputFiles(datei('alt.json', JSON.stringify({ schema: 1, settings: {}, participants: [], race: { rounds: [], dnf: {} } })));
    await expect(page.getByText('Diese Datei ist keine Sicherung von LAPS.')).toBeVisible();
    await expect(page.getByRole('heading', { name: ERSTER_START })).toBeVisible();
  });
});

test.describe('Ohne Internet', () => {
  test('nach dem ersten Öffnen startet die App offline; ein Event lässt sich ohne Netz vollständig anlegen', async ({ page, context }) => {
    await start(page);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await legeEventAn(page, 'Vor dem Funkloch', { teilnehmer: ['Anna'] });
    await context.setOffline(true);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Alle Events' })).toBeVisible();
    await expect(karte(page, 'Vor dem Funkloch')).toBeVisible();
    await legeEventAn(page, 'Im Funkloch', { format: 'Pace Up', teilnehmer: ['Ben'] });
    await expect(page.getByLabel('Vorschau der Startnummer').locator('svg')).toBeVisible(); // der QR-Code entsteht auf dem Gerät
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Dein Rennen steht!' })).toBeVisible();
    await zuMeineEvents(page);
    await expect(karte(page, 'Im Funkloch')).toContainText('1 Teilnehmer');
    // Schriften kommen ebenfalls vom Gerät
    expect(await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('800 20px "Barlow Condensed"') && document.fonts.check('600 16px Inter')))).toBe(true);
    await context.setOffline(false);
  });

  test('die App ist installierbar (Name, Symbole, eigenständige Anzeige)', async ({ page }) => {
    await start(page);
    const manifest = await page.evaluate(async () => (await fetch('/manifest.webmanifest')).json());
    expect(manifest).toMatchObject({ name: 'LAPS', short_name: 'LAPS', display: 'standalone', lang: 'de', background_color: '#0B0B0C' });
    expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(['192x192', '512x512', '512x512']);
    await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
  });
});

test.describe('Design-Bausteine', () => {
  test('die Seite zeigt alle Bausteine in beiden Farbmodi, ohne seitliches Scrollen', async ({ page }) => {
    await page.goto('/#/bausteine');
    await expect(page.getByRole('heading', { name: 'LAPS Stil' })).toBeVisible();
    await pruefeAnsicht(page);
    await page.getByRole('button', { name: 'Sonnenmodus einschalten' }).click();
    await ohneSeitlichesScrollen(page);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--akzent').trim().toUpperCase())).toBe('#C42D00');
  });

  test('Rückfrage und Meldung: die Meldung hält nichts auf, die Rückfrage schließt mit „Abbrechen“', async ({ page }) => {
    await page.goto('/#/bausteine');
    await page.getByRole('button', { name: 'Meldung zeigen' }).click();
    await expect(page.getByText('Anna · Runde 1 · 09:40')).toBeVisible();
    await page.getByRole('button', { name: 'Rückfrage zeigen' }).click(); // trotz sichtbarer Meldung bedienbar
    await expect(page.getByRole('alertdialog')).toContainText('Noch 3 Läufer sind unterwegs.');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Abbrechen' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });
});
