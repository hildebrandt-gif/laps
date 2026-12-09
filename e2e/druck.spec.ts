/*
  Browser-Tests für Startnummern und Urkunden (Paket 2.5): Vorschau, Auswahl von Format und QR-Größe, Druckauftrag.
  Das Druckfenster des Geräts öffnet der Test nicht; er prüft, welche Bögen im Moment des Druckens bereitstehen.
  Wie der Ausdruck auf Papier aussieht, zeigt nur der Gerätetest. Nur erfundene Namen.
*/
import { readFileSync } from 'node:fs';
import { test, expect } from './hilfen';
import type { Download, Locator, Page } from '@playwright/test';
import { aktion, bisRennenBereit, kachel, legeEventAn, neuLaden, pruefeAnsicht, rundenSetzen, start, starten, zumEvent } from './hilfen';

interface Auftrag { boegen: number; blaetter: number; seite: string; namen: string[]; codes: string[]; imTipp: boolean }
/**
 * Merkt sich jeden Druckauftrag: Zahl der Bögen und Blätter, Papierformat, Namen und QR-Codes auf den Blättern – und ob
 * das Druckfenster direkt im Tipp geöffnet wurde (Smartphones öffnen es sonst nicht).
 * @param druckt false: ein Browser, der nicht drucken kann – der Aufruf bewirkt nichts und meldet nichts (eingebettete
 *   Browser anderer Apps, teils die App auf dem Home-Bildschirm)
 */
async function merkeDruck(page: Page, druckt = true) {
  await page.addInitScript(druckt => {
    const w = window as unknown as { __druck: unknown[]; __imTipp: boolean };
    w.__druck = [];
    w.__imTipp = false;
    window.addEventListener('click', () => { w.__imTipp = true; }, true);
    window.addEventListener('click', () => { w.__imTipp = false; });
    window.print = () => {
      // ein Browser, der druckt, meldet sich mit „beforeprint“
      if (druckt) window.dispatchEvent(new Event('beforeprint'));
      const bereich = document.querySelector('.dr-druck');
      w.__druck.push({
        imTipp: w.__imTipp,
        boegen: bereich?.querySelectorAll('.dr-bogen').length ?? 0,
        blaetter: bereich?.querySelectorAll('.dr-sn, .dr-ur').length ?? 0,
        seite: /size: A4 (\w+)/.exec(bereich?.querySelector('style')?.textContent ?? '')?.[1] ?? '',
        namen: [...(bereich?.querySelectorAll('.dr-sn-name, .dr-ur-name') ?? [])].map(el => el.textContent ?? ''),
        codes: [...(bereich?.querySelectorAll('.dr-sn-code svg') ?? [])].map(el => el.getAttribute('aria-label') ?? '')
      });
    };
  }, druckt);
}
const auftraege = (page: Page) => page.evaluate(() => (window as unknown as { __druck: Auftrag[] }).__druck);

/**
 * Freier, heller Raum um den QR-Code der Startnummer in der Vorschau, gemessen in Kästchen (Modulen) des Codes:
 * der kleinste Abstand zu Band, Fußzeile, Nummer, Name, Lochmarken und zum Rand der Startnummer.
 */
const ruhezone = (vorschau: Locator) => vorschau.evaluate(el => {
  const svg = el.querySelector('.dr-sn-code svg')!, r = svg.getBoundingClientRect();
  const alle = Number(svg.getAttribute('viewBox')!.split(' ')[2]), rand = 2; // Kästchen mit dem weißen Rand von 2 je Seite
  const modul = r.width / alle;
  const code = { l: r.left + rand * modul, r: r.right - rand * modul, o: r.top + rand * modul, u: r.bottom - rand * modul };
  const blatt = el.querySelector('.dr-sn')!.getBoundingClientRect();
  // Nummer und Name: gemessen wird der Text selbst, nicht sein Kasten (ein zu langer Name würde aus dem Kasten ragen)
  const text = (x: Element) => { const b = document.createRange(); b.selectNodeContents(x); return b.getBoundingClientRect(); };
  const nachbarn = [
    ...[...el.querySelectorAll('.dr-sn-band, .dr-sn-fuss, .dr-loch')].map(x => x.getBoundingClientRect()),
    ...[...el.querySelectorAll('.dr-sn-zahl, .dr-sn-name')].map(text)
  ];
  const abstand = nachbarn.map(n => Math.max(code.l - n.right, n.left - code.r, code.o - n.bottom, n.top - code.u));
  return Math.min(...abstand, blatt.right - code.r, code.l - blatt.left) / modul;
});

/** Was aus der rechten Hälfte der Urkunde herausragt oder die Wertezeile berührt (leer, wenn alles passt). */
const passtAlles = (urkunde: Locator) => urkunde.evaluate(el => {
  const feld = el.querySelector('.dr-ur-rechts')!.getBoundingClientRect(), werte = el.querySelector('.dr-ur-werte')!.getBoundingClientRect();
  const aus: string[] = [];
  for (const teil of el.querySelectorAll('.dr-ur-rechts > *, .dr-ur-werte > div, .dr-ur-runde > *, .dr-ur-marke > *')) {
    const k = teil.getBoundingClientRect();
    if (k.right > feld.right + 0.5 || k.bottom > feld.bottom + 0.5) aus.push(`${teil.className || teil.tagName} ragt hinaus`);
    if (!teil.closest('.dr-ur-werte') && k.bottom > werte.top + 0.5) aus.push(`${teil.className || teil.tagName} berührt die Wertezeile`);
  }
  const block = el.querySelector('.dr-ur-block')!.getBoundingClientRect();
  for (const teil of el.querySelectorAll('.dr-ur-name, .dr-ur-unter, .dr-ur-zusatz')) if (teil.getBoundingClientRect().bottom > block.top + 0.5) aus.push(`${teil.className} berührt den Platz-Block`);
  return aus;
});

test.describe('Startnummern drucken', () => {
  test('Vorschau mit echtem QR-Code; zwei Formate mit fester QR-Größe; unter dem Code steht nichts; „Alle“ und „Nur diese“', async ({ page }) => {
    await merkeDruck(page);
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana', 'Emil'] });
    await page.getByRole('link', { name: /Startnummern drucken/ }).click();

    const vorschau = page.getByRole('img', { name: 'Startnummern drucken' });
    await expect(vorschau).toContainText('Anna');
    await expect(vorschau).toContainText('Lauftreff-Abend');
    await expect(vorschau.getByRole('img', { name: 'QR-Code AR001, 5 cm' })).toBeVisible();
    await expect(vorschau.locator('.dr-sn-band .logo-bild img').first()).toHaveAttribute('alt', 'AnyRace'); // das Logo im Band
    await expect(page.getByText('Startnummer · Vorschau · A5 quer')).toBeVisible();
    await expect(page.getByText('1 von 5')).toBeVisible();
    // Ruhezone: rund um den Code bleiben mindestens vier Kästchen hell und frei
    expect(await ruhezone(vorschau)).toBeGreaterThanOrEqual(4);
    // unter dem QR-Code steht nichts mehr: keine Kennung, keine Maßangabe, kein „Im Ziel scannen“
    for (const weg of ['AR001', '5 × 5 cm', 'Im Ziel scannen']) await expect(vorschau.getByText(weg)).toHaveCount(0);
    // in der Beta zwei Formate, keine eigene Auswahl der QR-Größe
    await expect(page.getByRole('radiogroup', { name: 'Format' }).getByRole('radio')).toHaveText([/A5 quer.*2 pro A4-Blatt/, /A4 quer.*1 pro Blatt, ohne Schneiden/]);
    await expect(page.getByRole('radiogroup', { name: 'QR-Code' })).toHaveCount(0);
    await expect(page.getByText('In 100 % drucken, nicht „an Seite anpassen“')).toBeVisible();
    for (const spaeter of ['Nur neue drucken', 'QR-Karten', 'QR-Etiketten', 'Schlicht', 'Mit Logo', 'A6']) await expect(page.getByText(spaeter)).toHaveCount(0);
    await pruefeAnsicht(page);

    await page.getByRole('button', { name: 'Nächste Person' }).click();
    await expect(vorschau).toContainText('Ben');
    await expect(vorschau.getByRole('img', { name: 'QR-Code AR002, 5 cm' })).toBeVisible();

    // A5 quer: zwei pro A4-Blatt
    await page.getByRole('button', { name: 'Alle 5 Startnummern · 3 Blatt A4' }).click();
    await expect.poll(() => auftraege(page)).toHaveLength(1);
    expect((await auftraege(page))[0]).toMatchObject({ boegen: 3, blaetter: 5, seite: 'portrait', namen: ['Anna', 'Ben', 'Cleo', 'Dana', 'Emil'], imTipp: true }); // direkt im Tipp, nicht erst danach
    expect((await auftraege(page))[0]!.codes[4]).toBe('QR-Code AR005, 5 cm');

    // A4 quer: eine pro Blatt, QR-Code 6 × 6 cm – auch dieses Blatt wird als A4 hoch gedruckt
    await page.getByRole('radio', { name: /^A4/ }).click();
    await expect(vorschau.getByRole('img', { name: 'QR-Code AR002, 6 cm' })).toBeVisible();
    expect(await ruhezone(vorschau)).toBeGreaterThanOrEqual(4);
    await page.getByRole('button', { name: 'Alle 5 Startnummern · 5 Blatt A4' }).click();
    await expect.poll(() => auftraege(page)).toHaveLength(2);
    expect((await auftraege(page))[1]).toMatchObject({ boegen: 5, blaetter: 5, seite: 'portrait' });
    await page.getByRole('button', { name: 'Nur diese' }).click();
    await expect.poll(() => auftraege(page)).toHaveLength(3);
    expect((await auftraege(page))[2]).toMatchObject({ boegen: 1, blaetter: 1, seite: 'portrait', namen: ['Ben'], imTipp: true });
    await pruefeAnsicht(page);
  });

  test('ohne Teilnehmer gibt es nichts zu drucken', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Leeres Event');
    await page.getByRole('link', { name: /Zum Start/ }).click();
    await page.goto(page.url() + '/startnummern');
    await expect(page.getByText('Noch niemand eingetragen.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Alle 0 Startnummern/ })).toBeDisabled();
  });
});

test.describe('Startnummer: Datum in der Fußzeile', () => {
  // design/AENDERUNGEN.md, „Startnummer: Datum in die Fußzeile“ (08.12.2026)
  test('das Datum steht unten rechts in der Zeile des Formats, in derselben Schrift; der Eventtitel hat den Platz bis zum Logo', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Lauftreff-Abend', { format: 'Pace Up', teilnehmer: ['Lena', 'Bo'], strecke: async p => { await p.getByLabel('Datum').fill('2026-12-04'); await p.getByLabel('Datum').blur(); } });
    await page.goto(page.url().replace(/#\/event\/([^/]+).*/, '#/event/$1/startnummern'));
    const blatt = page.getByRole('img', { name: 'Startnummern drucken' }).locator('.dr-sn').first();
    for (const format of [/^A5/, /^A4/]) {
      await page.getByRole('radio', { name: format }).click();
      await expect(blatt.locator('.dr-sn-band')).toHaveText('Lauftreff-Abend');
      await expect(blatt.locator('.dr-sn-fuss span')).toHaveText([/^Pace Up · /, '04.12.2026']);
      const m = await blatt.evaluate(el => {
        const k = (s: string) => el.querySelector<HTMLElement>(s)!;
        const [format, datum] = [...el.querySelectorAll<HTMLElement>('.dr-sn-fuss span')] as [HTMLElement, HTMLElement];
        const schrift = (x: HTMLElement) => { const s = getComputedStyle(x); return [s.fontFamily, s.fontSize, s.fontWeight, s.letterSpacing, s.color].join('|'); };
        const fuss = k('.dr-sn-fuss'), f = fuss.getBoundingClientRect(), innen = parseFloat(getComputedStyle(fuss).paddingRight) * (f.width / fuss.offsetWidth);
        const a = format.getBoundingClientRect(), b = datum.getBoundingClientRect();
        return {
          gleicheSchrift: schrift(format) === schrift(datum),
          gleicheZeile: Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2),
          formatLinks: a.left - (f.left + innen), datumRechts: f.right - innen - b.right,
          inDerFusszeile: b.top >= f.top && b.bottom <= f.bottom
        };
      });
      expect(m.gleicheSchrift).toBe(true);
      expect(m.gleicheZeile).toBeLessThan(0.5);
      expect(Math.abs(m.formatLinks)).toBeLessThan(1);   // Format linksbündig
      expect(Math.abs(m.datumRechts)).toBeLessThan(1);   // Datum rechtsbündig
      expect(m.inDerFusszeile).toBe(true);
    }
  });

  test('ohne Datum bleibt die rechte Seite der Fußzeile leer', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Lauftreff-Abend', { teilnehmer: ['Lena', 'Bo'], strecke: async p => { await p.getByLabel('Datum').fill(''); await p.getByLabel('Datum').blur(); } });
    await page.goto(page.url().replace(/#\/event\/([^/]+).*/, '#/event/$1/startnummern'));
    const blatt = page.getByRole('img', { name: 'Startnummern drucken' }).locator('.dr-sn').first();
    await expect(blatt.locator('.dr-sn-fuss span')).toHaveText([/^Classic Race/]);
    await expect(blatt.locator('.dr-sn-band')).toHaveText('Lauftreff-Abend');
  });
});

test.describe('Startnummer: lange Nummern und Lochmarken', () => {
  // design/AENDERUNGEN.md, „Startnummer: lange Nummern und Lochmarken“ (09.12.2026)
  /** Gemessen in der Vorschau, umgerechnet auf den Druck: Schriftgröße der Nummer im Entwurf, ihr Abstand zum weißen Feld des QR-Codes in mm, die Lochmarken. */
  const messe = (vorschau: Locator, blattMm: number) => vorschau.evaluate((el, blattMm) => {
    const blatt = el.querySelector('.dr-sn')!;
    blatt.scrollIntoView({ block: 'center' });
    const proMm = blatt.getBoundingClientRect().width / blattMm;
    const zahl = el.querySelector('.dr-sn-zahl')!, text = document.createRange();
    text.selectNodeContents(zahl);
    // in der Breite zählt der Text selbst, in der Höhe sein Feld (die Zeile; der Text allein misst mit Ober- und Unterlänge mehr)
    const z = text.getBoundingClientRect(), k = zahl.getBoundingClientRect();
    const feld = el.querySelector('.dr-sn-code')!.getBoundingClientRect(), name = el.querySelector('.dr-sn-name')!.getBoundingClientRect();
    const fuss = el.querySelector('.dr-sn-fuss')!, f = fuss.getBoundingClientRect();
    return {
      nummer: zahl.textContent, groesse: parseFloat(getComputedStyle(zahl).fontSize),
      abstandMm: (feld.left - z.right) / proMm, mitteMm: ((k.top + k.bottom) / 2 - blatt.getBoundingClientRect().top) / proMm, ueberName: k.bottom <= name.top + 0.5,
      fuss: getComputedStyle(fuss).backgroundColor,
      // jede Lochmarke liegt obenauf (nichts verdeckt sie) und ist hell; die beiden unteren liegen in der Fußzeile
      loecher: [...el.querySelectorAll('.dr-loch')].map(loch => {
        const r = loch.getBoundingClientRect(), mitte = r.top + r.height / 2;
        return { oben: document.elementFromPoint(r.left + r.width / 2, mitte) === loch, farbe: getComputedStyle(loch).backgroundColor, inFuss: mitte > f.top && mitte < f.bottom };
      })
    };
  }, blattMm);

  test('ein- und zweistellig groß wie immer; ab drei Stellen kleiner, mit Abstand zum weißen Feld des QR-Codes; die unteren Lochmarken liegen hell auf der dunklen Fußzeile', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana', 'Emil'] });
    await zumEvent(page, 'Lauftreff-Abend');
    // 9999 ist die höchste Nummer, die die App annimmt
    for (const [name, nummer] of [['Emil', '9999'], ['Dana', '888'], ['Cleo', '117'], ['Ben', '42'], ['Anna', '7']] as const) {
      const feld = page.getByRole('textbox', { name: `Startnummer von ${name}` });
      await feld.fill(nummer);
      await feld.press('Enter');
      await expect(feld).toHaveValue(nummer.padStart(3, '0'));
    }
    await page.goto(page.url().replace(/#\/event\/([^/]+).*/, '#/event/$1/startnummern'));
    const vorschau = page.getByRole('img', { name: 'Startnummern drucken' });
    await expect(vorschau).toContainText('Anna');

    for (const [format, blattMm] of [[/^A5/, 210], [/^A4/, 297]] as const) {
      await page.getByRole('radio', { name: format }).click();
      while (await page.getByRole('button', { name: 'Vorherige Person' }).isEnabled()) await page.getByRole('button', { name: 'Vorherige Person' }).click();
      const gesehen: Record<string, number> = {};
      let mitte: number | undefined;
      for (let i = 0; i < 5; i += 1) {
        if (i) await page.getByRole('button', { name: 'Nächste Person' }).click();
        await expect(page.getByText(`${i + 1} von 5`)).toBeVisible();
        const m = await messe(vorschau, blattMm);
        gesehen[m.nummer!] = m.groesse;
        // die Nummer berührt das weiße Feld nie; im Druck bleiben mindestens 4 mm frei, und der Code hat seine Ruhezone
        expect(m.abstandMm, m.nummer!).toBeGreaterThanOrEqual(4);
        expect(await ruhezone(vorschau)).toBeGreaterThanOrEqual(4);
        // jede Nummer steht auf derselben Höhe – auch die kleiner gesetzten, mittig im Feld der großen – und über dem Namen
        mitte ??= m.mitteMm;
        expect(Math.abs(m.mitteMm - mitte), m.nummer!).toBeLessThan(0.3);
        expect(m.ueberName).toBe(true);
        // vier Lochmarken, alle hell und obenauf; die unteren beiden auf der dunklen Fußzeile
        expect(m.fuss).toBe('rgb(20, 16, 18)');
        expect(m.loecher).toEqual([false, false, true, true].map(inFuss => ({ oben: true, farbe: 'rgb(250, 248, 243)', inFuss })));
      }
      expect(Object.keys(gesehen).sort()).toEqual(['07', '117', '42', '888', '9999']);
      expect([gesehen['07'], gesehen['42']]).toEqual([300, 300]);
      expect(gesehen['117']).toBeLessThan(300);
      expect(gesehen['888']).toBe(gesehen['117']);
      expect(gesehen['9999']).toBeLessThan(gesehen['117']!);
    }
    await pruefeAnsicht(page);
  });
});

test.describe('Lange Namen im Druck', () => {
  const EVENT = 'Großer Herbstlauf der Grundschule am Sonnenberg';
  const LANG = 'Maximiliane Alexandra von Hohenstein-Wittgenstein';
  /** Ragt der Text eines Elements über die rechte Kante eines anderen hinaus? Gemessen am Text selbst. */
  const passtIn = (vorschau: Locator, was: string, rahmen: string) => vorschau.evaluate((el, [was, rahmen]) => {
    const grenze = el.querySelector(rahmen!)!.getBoundingClientRect();
    return [...el.querySelectorAll(was!)].every(x => {
      const b = document.createRange(); b.selectNodeContents(x);
      const r = b.getBoundingClientRect();
      return r.width > 0 && r.right <= grenze.right + 0.5 && r.left >= grenze.left - 0.5;
    });
  }, [was, rahmen]);

  test('Startnummer und Urkunde: langer Name und langer Eventname bleiben ganz auf dem Blatt und überdecken nichts', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, EVENT, { teilnehmer: [LANG, 'Bo'], strecke: async p => { await p.getByLabel('Datum').fill('2026-12-04'); await p.getByLabel('Datum').blur(); } });
    await page.goto(page.url().replace(/#\/event\/([^/]+).*/, '#/event/$1/startnummern'));

    const nummer = page.getByRole('img', { name: 'Startnummern drucken' });
    await expect(nummer).toContainText(LANG);
    for (const format of [/^A5/, /^A4/]) {
      await page.getByRole('radio', { name: format }).click();
      // der Name reicht nie in die Ruhezone des QR-Codes und bleibt auf dem Blatt
      expect(await ruhezone(nummer)).toBeGreaterThanOrEqual(4);
      expect(await passtIn(nummer, '.dr-sn-name', '.dr-sn')).toBe(true);
      // Eventname und Logo überlappen sich nicht; das Datum steht nicht mehr im Band
      const band = await nummer.evaluate(el => {
        const k = (s: string) => el.querySelector(s)!.getBoundingClientRect();
        return { event: k('.dr-sn-event').right, marke: k('.dr-sn-band .dr-marke').left, text: el.querySelector('.dr-sn-band')!.textContent };
      });
      expect(band.event).toBeLessThanOrEqual(band.marke);
      expect(band.text).not.toContain('04.12.2026');
      // in der Fußzeile: Format links, Datum rechts, das Datum ist ganz zu lesen
      const fuss = await nummer.evaluate(el => {
        const [links, rechts] = [...el.querySelectorAll<HTMLElement>('.dr-sn-fuss span')];
        return { links: links!.getBoundingClientRect().right, rechts: rechts!.getBoundingClientRect().left, ganz: rechts!.scrollWidth <= rechts!.clientWidth, datum: rechts!.textContent };
      });
      expect(fuss.datum).toBe('04.12.2026');
      expect(fuss.ganz).toBe(true);
      expect(fuss.links).toBeLessThanOrEqual(fuss.rechts);
    }

    await page.goBack();
    await starten(page);
    await page.clock.fastForward(60_000);
    await kachel(page, LANG).click();
    await page.clock.fastForward(5_000);
    await kachel(page, 'Bo').click();
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    const urkunde = page.getByRole('img', { name: /Urkunde/ }).first();
    await expect(urkunde).toContainText('Hohenstein-Wittgenstein');
    // jede Zeile des Namens passt in ihre Spalte, nichts ist abgeschnitten
    // (große Buchstaben sind um einen Hauch nach links gerückt, damit sie optisch bündig mit der Zeile darüber stehen)
    expect(await urkunde.evaluate(el => {
      const spalte = el.querySelector('.dr-ur-links')!.getBoundingClientRect();
      return [...el.querySelectorAll('.dr-ur-name span')].every(zeile => { const k = zeile.getBoundingClientRect(); return k.width > 0 && k.right <= spalte.right + 0.5 && k.left >= spalte.left - 3.5; });
    })).toBe(true);
    expect(await passtAlles(urkunde)).toEqual([]);
    const kopf = await urkunde.evaluate(el => {
      const k = (s: string) => el.querySelector(s)!.getBoundingClientRect();
      return { event: k('.dr-ur-event').right, marke: k('.dr-ur-band .dr-marke').left };
    });
    expect(kopf.event).toBeLessThanOrEqual(kopf.marke);
    await pruefeAnsicht(page);
  });
});

test.describe('Nachmeldung: „Startnummer mit QR-Code gleich drucken“', () => {
  test('standardmäßig aus; angehakt druckt die App nach dem Hinzufügen die Startnummer dieser Person – vor dem Start und im laufenden Rennen', async ({ page }) => {
    await merkeDruck(page);
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben'] });
    await page.getByRole('button', { name: '+ Nachmeldung' }).click();
    const fenster = page.getByRole('dialog');
    const haken = fenster.getByRole('checkbox', { name: 'Startnummer mit QR-Code gleich drucken' });
    await expect(haken).not.toBeChecked();
    await pruefeAnsicht(page);

    // ohne Haken: kein Druck
    await fenster.getByLabel('Name', { exact: true }).fill('Cleo');
    await fenster.getByRole('button', { name: 'Hinzufügen & nächste Person' }).click();
    await expect(fenster).toContainText('Angemeldet · 3');
    await page.waitForTimeout(300);
    expect(await auftraege(page)).toEqual([]);

    // mit Haken: eine Startnummer, A5 quer auf A4 hoch, mit dem QR-Code der neuen Person; der Haken bleibt für die nächste Person
    await haken.check();
    await fenster.getByLabel('Name', { exact: true }).fill('Dana');
    await fenster.getByRole('button', { name: 'Hinzufügen & nächste Person' }).click();
    await expect.poll(() => auftraege(page)).toMatchObject([{ boegen: 1, blaetter: 1, seite: 'portrait', namen: ['Dana'], codes: ['QR-Code AR004, 5 cm'] }]);
    await expect(haken).toBeChecked();
    await expect(page.locator('.dr-druck .dr-sn')).toContainText('Sonntagslauf');

    // „… hinzufügen“ schließt das Fenster – gedruckt wird trotzdem
    await fenster.getByLabel('Name', { exact: true }).fill('Emil');
    await fenster.getByRole('button', { name: 'Emil hinzufügen' }).click();
    await expect(fenster).toHaveCount(0);
    await expect.poll(async () => (await auftraege(page)).length).toBe(2);
    expect((await auftraege(page))[1]).toMatchObject({ boegen: 1, blaetter: 1, seite: 'portrait', namen: ['Emil'], codes: ['QR-Code AR005, 5 cm'] });

    // beim nächsten Öffnen ist der Haken wieder aus; im laufenden Rennen geht es genauso
    await starten(page);
    await aktion(page, 'Teilnehmer nachmelden');
    await expect(haken).not.toBeChecked();
    await haken.check();
    await fenster.getByLabel('Name', { exact: true }).fill('Finn');
    await fenster.getByRole('button', { name: 'Finn hinzufügen' }).click();
    await expect.poll(async () => (await auftraege(page)).length).toBe(3);
    expect((await auftraege(page))[2]).toMatchObject({ blaetter: 1, namen: ['Finn'], codes: ['QR-Code AR006, 5 cm'] });
    await expect(kachel(page, 'Finn')).toContainText('unterwegs');
  });
});

test.describe('Urkunden drucken', () => {
  test('nach dem Rennen: Vorschau je Person, großer Platz für die Plätze 1 bis 3, sonst „Finisher“; Zieleinlauf; „Alle Urkunden“ als eine Datei', async ({ page }) => {
    await merkeDruck(page);
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    await starten(page);
    for (const name of ['Ben', 'Anna', 'Dana', 'Cleo']) { await page.clock.fastForward(60_000); await kachel(page, name).click(); }
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();

    const vorschau = page.getByRole('img', { name: 'Urkunden drucken' });
    await expect(vorschau).toContainText('Ben');
    await expect(vorschau).toContainText('1.');
    await expect(vorschau).toContainText('Gesamtwertung');
    // Classic Race über eine feste Strecke: rechts die Zeit sehr groß und der Zieleinlauf aller vier, der eigene beschriftet
    await expect(vorschau).toContainText('Deine Zeit');
    await expect(vorschau.locator('.dr-ur-held')).toHaveText('1:00');
    await expect(vorschau).toContainText('Zieleinlauf');
    await expect(vorschau.locator('.dr-ur-leiste line')).toHaveCount(5); // die Linie und vier Striche
    await expect(vorschau.locator('.dr-ur-leiste')).toContainText('Du · 1:00');
    await expect(vorschau.locator('.dr-ur-leiste')).toContainText('4:00');
    await expect(vorschau).not.toContainText('Anna'); // keine fremden Namen
    await expect(vorschau.locator('.dr-ur-band')).not.toContainText('Urkunde'); // das kleine „URKUNDE“ im Band entfällt
    await expect(vorschau).toContainText('Urkunde für');
    expect(await passtAlles(vorschau)).toEqual([]);
    await expect(page.getByText('1 von 4 · Platz 1')).toBeVisible();
    await expect(page.getByText('Regelkarte')).toHaveCount(0);
    await pruefeAnsicht(page);
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Nächste Person' }).click();
    await expect(vorschau).toContainText('Cleo');
    await expect(vorschau).not.toContainText('Gesamtwertung'); // Platz 4: kein großer Platz, aber keine leere Fläche
    await expect(vorschau.locator('.dr-ur-wort')).toHaveText('FinisherPlatz 4 von 4');
    expect(await passtAlles(vorschau)).toEqual([]);
    await expect(page.getByText('4 von 4 · Platz 4')).toBeVisible();

    await page.getByRole('button', { name: 'Alle 4 Urkunden · eine PDF' }).click();
    await expect.poll(() => auftraege(page)).toHaveLength(1);
    expect((await auftraege(page))[0]).toMatchObject({ boegen: 4, blaetter: 4, seite: 'portrait', namen: ['Ben', 'Anna', 'Dana', 'Cleo'], imTipp: true }); // direkt im Tipp
    await page.getByRole('button', { name: 'Diese Urkunde' }).click();
    await expect.poll(() => auftraege(page)).toHaveLength(2);
    expect((await auftraege(page))[1]).toMatchObject({ boegen: 1, namen: ['Cleo'], imTipp: true });

    // „Für das nächste Rennen“ entfällt; neu: teilen
    await expect(page.getByText('Fürs nächste Rennen')).toHaveCount(0);
    const bild = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Urkunde teilen' }).click();
    const datei = await bild;
    expect(datei.suggestedFilename()).toMatch(/^anyrace-urkunde-cleo-sonntagslauf-\d{4}-\d\d-\d\d\.png$/);
    const png = readFileSync(await datei.path());
    expect(png.subarray(1, 4).toString('latin1')).toBe('PNG');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([2136, 1510]); // 712 × 503,4 px, dreifach

    const alle = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Alle teilen' }).click();
    const pdfDatei = await alle;
    expect(pdfDatei.suggestedFilename()).toMatch(/^anyrace-urkunden-sonntagslauf-\d{4}-\d\d-\d\d\.pdf$/);
    const pdf = readFileSync(await pdfDatei.path()).toString('latin1');
    expect(pdf.startsWith('%PDF-1.4')).toBe(true);
    expect(pdf.match(/\/Type \/Page /g)).toHaveLength(4); // eine Seite je Person
    expect(pdf).toContain('/MediaBox [0 0 841.89 595.28]'); // A4 quer zum Ansehen
    await pruefeAnsicht(page);

    // aus den Läufer-Details direkt zur Urkunde dieser Person
    await page.getByRole('link', { name: '‹ Leaderboard' }).click(); // die Druckseite hat keine Reiter, nur den Weg zurück
    await page.getByRole('button', { name: 'Ganzen Endstand ansehen ›' }).click();
    await page.getByRole('region', { name: 'Leaderboard' }).getByRole('button', { name: /Dana/ }).click();
    await page.getByRole('dialog', { name: 'Dana' }).getByRole('link', { name: 'Urkunde' }).click();
    await expect(page.getByRole('img', { name: 'Urkunden drucken' })).toContainText('Dana');
  });

  test('Druckoptionen: Auswahl „Platzierung“ (Alle Plätze · Nur Platz 1 bis 3 · Keine) und „Zieleinlauf zeigen“, je Event gemerkt', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Schullauf', { teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    await starten(page);
    for (const name of ['Ben', 'Anna', 'Dana', 'Cleo']) { await page.clock.fastForward(60_000); await kachel(page, name).click(); }
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    const vorschau = page.getByRole('img', { name: 'Urkunden drucken' });
    const auswahl = page.getByRole('radiogroup', { name: 'Platzierung' }), zieleinlauf = page.getByRole('switch', { name: 'Zieleinlauf zeigen' });
    const wahl = (name: string) => auswahl.getByRole('radio', { name, exact: true });
    const letzte = async () => { for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Nächste Person' }).click(); };
    const erste = async () => { for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Vorherige Person' }).click(); };

    // drei gleich breite Knöpfe, „Alle Plätze“ ist gewählt; den früheren Schalter gibt es nicht mehr
    await expect(auswahl.getByRole('radio')).toHaveText(['Alle Plätze', 'Nur Platz 1 bis 3', 'Keine']);
    await expect(wahl('Alle Plätze')).toBeChecked();
    await expect(page.getByRole('switch', { name: 'Platzierung zeigen' })).toHaveCount(0);
    const breiten = await auswahl.getByRole('radio').evaluateAll(els => els.map(el => Math.round(el.getBoundingClientRect().width)));
    expect(new Set(breiten).size).toBe(1);
    const hoehen = await auswahl.getByRole('radio').evaluateAll(els => els.map(el => el.getBoundingClientRect().height));
    for (const h of hoehen) expect(h).toBeGreaterThanOrEqual(48);
    await expect(zieleinlauf).toBeChecked();
    await expect(vorschau.locator('.dr-ur-platz')).toContainText('1.');
    await expect(vorschau.locator('.dr-ur-werte')).toContainText('Platz');
    await letzte();
    await expect(vorschau.locator('.dr-ur-wort')).toHaveText('FinisherPlatz 4 von 4');

    // „Nur Platz 1 bis 3“: die Vierte bekommt „FINISHER“ ohne Platzzeile und ohne den Wert „Platz“, das Podest bleibt groß
    await wahl('Nur Platz 1 bis 3').click();
    await expect(wahl('Nur Platz 1 bis 3')).toBeChecked();
    await expect(page.getByText('Platz 1 bis 3 groß, alle anderen „Finisher“ ohne Platz.')).toBeVisible();
    await expect(vorschau.locator('.dr-ur-wort')).toHaveText('Finisher');
    await expect(vorschau.locator('.dr-ur-werte')).not.toContainText('Platz');
    await expect(vorschau.locator('.dr-ur-leiste')).toHaveCount(1); // der Zieleinlauf bleibt
    await erste();
    await expect(vorschau.locator('.dr-ur-platz')).toContainText('1.');
    await expect(vorschau.locator('.dr-ur-werte')).toContainText('Platz');
    await pruefeAnsicht(page);

    // „Keine“: alle bekommen „FINISHER“ ohne Platzzeile, der Wert „Platz“ entfällt – auch für die Erste
    await wahl('Keine').click();
    await expect(wahl('Keine')).toBeChecked();
    await expect(vorschau.locator('.dr-ur-wort')).toHaveText('Finisher');
    await expect(vorschau.locator('.dr-ur-platz')).toHaveCount(0);
    await expect(vorschau.locator('.dr-ur-werte')).not.toContainText('Platz');
    await expect(page.getByText('Alle bekommen „Finisher“, nirgends ein Platz.')).toBeVisible();
    await zieleinlauf.click();
    await expect(vorschau.locator('.dr-ur-leiste')).toHaveCount(0);
    await expect(vorschau).not.toContainText('Zieleinlauf');
    await expect(vorschau.locator('.dr-ur-held')).toHaveText('1:00'); // die Zeit bleibt
    await pruefeAnsicht(page);

    // gemerkt: nach dem Neuladen ist es noch so
    await neuLaden(page);
    await expect(page.getByRole('radio', { name: 'Keine', exact: true })).toBeChecked();
    await expect(page.getByRole('switch', { name: 'Zieleinlauf zeigen' })).not.toBeChecked();
    await expect(page.getByRole('img', { name: 'Urkunden drucken' }).locator('.dr-ur-wort')).toHaveText('Finisher');
    await page.getByRole('radio', { name: 'Nur Platz 1 bis 3', exact: true }).click();
    await neuLaden(page);
    await expect(page.getByRole('radio', { name: 'Nur Platz 1 bis 3', exact: true })).toBeChecked();
    await expect(page.getByRole('img', { name: 'Urkunden drucken' }).locator('.dr-ur-platz')).toContainText('1.');
  });

  test('feste Rundenzahl: „Deine Zeit“ mit der Gesamtzeit und die Rundenbalken; den Schalter „Zieleinlauf zeigen“ gibt es nur bei fester Strecke', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Rundenlauf', { teilnehmer: ['Anna', 'Ben'], strecke: async p => { await p.getByRole('radio', { name: 'Feste Rundenzahl' }).click(); await rundenSetzen(p, 3); } });
    await starten(page);
    for (let runde = 0; runde < 3; runde++) for (const name of ['Anna', 'Ben']) { await page.clock.fastForward(40_000); await kachel(page, name).click(); }
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    const vorschau = page.getByRole('img', { name: 'Urkunden drucken' });
    await expect(vorschau.locator('.dr-ur-held')).toHaveText('3:20');
    await expect(vorschau).toContainText('Deine 3 Runden');
    await expect(vorschau.locator('.dr-ur-runde')).toHaveCount(3);
    await expect(vorschau.locator('.dr-ur-leiste')).toHaveCount(0);
    await expect(page.getByRole('radiogroup', { name: 'Platzierung' })).toBeVisible();
    await expect(page.getByRole('switch', { name: 'Zieleinlauf zeigen' })).toHaveCount(0);
    expect(await passtAlles(vorschau)).toEqual([]);
  });

  test('vor dem Ende des Rennens gibt es noch keine Urkunden', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben'] });
    await starten(page);
    await kachel(page, 'Anna').click();
    await page.goto(page.url() + '/urkunden');
    await expect(page.getByText('Urkunden gibt es nach dem Ende des Rennens.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Urkunde/ }).first()).toBeDisabled();
  });
});

/*
  Manche Browser öffnen kein Druckfenster: eingebettete Browser anderer Apps (Link aus einer Nachricht) und teils die App
  auf dem Home-Bildschirm. Der Knopf bleibt dann nicht stumm (design/AENDERUNGEN.md, „Drucken auf dem iPhone“): Die App
  erzeugt dasselbe als PDF, gibt sie ins Teilen-Menü (hier im Test: ein Download) und sagt das kurz.
*/
test.describe('Browser, der nicht drucken kann: PDF statt Stille', () => {
  const HINWEIS = 'Dieser Browser kann nicht direkt drucken. Du bekommst stattdessen eine PDF zum Teilen. Dort „Drucken“ wählen.';
  const DAUERND = /Dieser Browser kann nicht direkt drucken: Die Knöpfe erzeugen eine PDF/;
  /** Name der Datei und Seitengrößen der PDF in Millimetern */
  async function pdfVon(laden: Promise<Download>): Promise<{ name: string; seiten: string[] }> {
    const datei = await laden;
    const pdf = readFileSync(await datei.path()).toString('latin1');
    expect(pdf.startsWith('%PDF-1.4')).toBe(true);
    return { name: datei.suggestedFilename(), seiten: [...pdf.matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)].map(m => `${Math.round(+m[1]! / 72 * 25.4)} × ${Math.round(+m[2]! / 72 * 25.4)}`) };
  }

  test('Startnummern: „Alle“ und „Nur diese“ liefern eine PDF – A5 zwei je Seite auf A4 hoch, A4 als Querseite', async ({ page }) => {
    await merkeDruck(page, false);
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana', 'Emil'] });
    await page.getByRole('link', { name: /Startnummern drucken/ }).click();
    await expect(page.getByText(/am Drucker nichts umstellen/)).toBeVisible();

    // erster Tipp: Das Druckfenster wird versucht (direkt im Tipp); weil nichts passiert, kommt die PDF mit einem kurzen Hinweis
    let laden = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Alle 5 Startnummern · 3 Blatt A4' }).click();
    let pdf = await pdfVon(laden);
    expect(pdf.name).toMatch(/^anyrace-startnummern-lauftreff-abend-\d{4}-\d\d-\d\d\.pdf$/);
    expect(pdf.seiten).toEqual(['210 × 297', '210 × 297', '210 × 297']);
    await expect(page.getByText(HINWEIS)).toBeVisible();
    expect(await auftraege(page)).toMatchObject([{ imTipp: true, boegen: 3 }]);
    // von da an sagt es auch der Text unter den Knöpfen; der Hinweis auf das Druckfenster entfällt
    await expect(page.getByText(DAUERND)).toBeVisible();
    await expect(page.getByText(/am Drucker nichts umstellen/)).toHaveCount(0);
    await pruefeAnsicht(page);

    // jeder weitere Tipp liefert sofort die PDF, ohne es noch einmal mit dem Druckfenster zu versuchen
    await page.getByRole('button', { name: 'Nächste Person' }).click();
    laden = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Nur diese' }).click();
    pdf = await pdfVon(laden);
    expect(pdf.name).toMatch(/^anyrace-startnummer-2-lauftreff-abend-.*\.pdf$/);
    expect(pdf.seiten).toEqual(['210 × 297']);
    await page.getByRole('radio', { name: /^A4/ }).click();
    laden = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Alle 5 Startnummern · 5 Blatt A4' }).click();
    expect((await pdfVon(laden)).seiten).toEqual(Array(5).fill('297 × 210'));
    expect(await auftraege(page)).toHaveLength(1);
  });

  test('Urkunden: „Diese Urkunde“ und „Alle Urkunden“ liefern eine PDF, eine Querseite je Person', async ({ page }) => {
    await merkeDruck(page, false);
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    await starten(page);
    for (const name of ['Ben', 'Anna', 'Dana', 'Cleo']) { await page.clock.fastForward(60_000); await kachel(page, name).click(); }
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    await expect(page.getByRole('img', { name: 'Urkunden drucken' })).toContainText('Ben');

    let laden = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Diese Urkunde' }).click();
    await page.clock.fastForward(1100); // so lange darf sich ein Druckfenster melden
    let pdf = await pdfVon(laden);
    expect(pdf.name).toMatch(/^anyrace-urkunde-ben-sonntagslauf-.*\.pdf$/);
    expect(pdf.seiten).toEqual(['297 × 210']);
    await expect(page.getByText(HINWEIS)).toBeVisible();
    await expect(page.getByText(DAUERND)).toBeVisible();
    expect(await auftraege(page)).toMatchObject([{ imTipp: true, boegen: 1, namen: ['Ben'] }]);

    laden = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Alle 4 Urkunden · eine PDF' }).click();
    pdf = await pdfVon(laden);
    expect(pdf.name).toMatch(/^anyrace-urkunden-sonntagslauf-.*\.pdf$/);
    expect(pdf.seiten).toEqual(Array(4).fill('297 × 210'));
    expect(await auftraege(page)).toHaveLength(1);
    // „Urkunde teilen“ und „Alle teilen“ gehen wie bisher
    laden = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Urkunde teilen' }).click();
    expect((await laden).suggestedFilename()).toMatch(/\.png$/);
  });

  test('dauert das Erzeugen länger, als das Gerät das Teilen-Menü nach einem Tipp öffnet, liegt die PDF bereit: Der nächste Tipp öffnet es sofort', async ({ page }) => {
    await merkeDruck(page, false);
    // ein Smartphone mit Teilen-Menü; „aktiv“ heißt: Es wurde gerade getippt
    await page.addInitScript(() => {
      const w = window as unknown as { __geteilt: string[]; __aktiv: boolean };
      w.__geteilt = [];
      w.__aktiv = false;
      Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
      Object.defineProperty(navigator, 'share', { value: async (d: ShareData) => { w.__geteilt.push(...(d.files ?? []).map(f => `${f.name} ${f.type}`)); }, configurable: true });
      Object.defineProperty(navigator, 'userActivation', { get: () => ({ isActive: w.__aktiv, hasBeenActive: true }), configurable: true });
    });
    const geteilt = () => page.evaluate(() => (window as unknown as { __geteilt: string[] }).__geteilt);
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await page.getByRole('link', { name: /Startnummern drucken/ }).click();
    const alle = page.getByRole('button', { name: 'Alle 3 Startnummern · 2 Blatt A4' });
    await alle.click();
    await expect(page.getByText('Die PDF ist fertig. Bitte noch einmal tippen, dann öffnet sich das Teilen-Menü.')).toBeVisible();
    expect(await geteilt()).toEqual([]);
    await expect(alle).toBeEnabled();
    // zweiter Tipp: die fertige PDF geht sofort ins Teilen-Menü
    await page.evaluate(() => { (window as unknown as { __aktiv: boolean }).__aktiv = true; });
    await alle.click();
    await expect.poll(geteilt).toHaveLength(1);
    expect((await geteilt())[0]).toMatch(/^anyrace-startnummern-lauftreff-abend-.*\.pdf application\/pdf$/);
    // ein anderes Format ist eine andere PDF: Sie wird neu erzeugt und gleich geteilt
    await page.getByRole('radio', { name: /^A4/ }).click();
    await page.getByRole('button', { name: 'Alle 3 Startnummern · 3 Blatt A4' }).click();
    await expect.poll(geteilt).toHaveLength(2);
    expect(await auftraege(page)).toHaveLength(1);
  });

  test('Nachmeldung mit „gleich drucken“: Die Startnummer der neuen Person kommt als PDF', async ({ page }) => {
    await merkeDruck(page, false);
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben'] });
    await page.getByRole('button', { name: '+ Nachmeldung' }).click();
    const fenster = page.getByRole('dialog');
    await fenster.getByRole('checkbox', { name: 'Startnummer mit QR-Code gleich drucken' }).check();
    await fenster.getByLabel('Name', { exact: true }).fill('Cleo');
    const laden = page.waitForEvent('download');
    await fenster.getByRole('button', { name: 'Cleo hinzufügen' }).click();
    const pdf = await pdfVon(laden);
    expect(pdf.name).toMatch(/^anyrace-startnummer-3-sonntagslauf-.*\.pdf$/);
    expect(pdf.seiten).toEqual(['210 × 297']);
    await expect(page.getByText(HINWEIS)).toBeVisible();
  });
});

/*
  Der Veranstalter soll am Drucker nichts umstellen müssen: Jede erzeugte Seite ist A4 hoch, der Inhalt ist passend
  gedreht und die Maße stimmen auf den Millimeter. Geprüft an der PDF, die der Browser aus dem Druckauftrag erzeugt,
  und an den Maßen der Blätter in der Druckansicht.
*/
test.describe('Druck: immer A4 hoch, Maße exakt', () => {
  const MM = 96 / 25.4;
  /** Seitengrößen der PDF in Millimetern */
  async function pdfSeiten(page: Page): Promise<{ breite: number; hoehe: number }[]> {
    const pdf = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString('latin1');
    return [...pdf.matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)].map(m => ({ breite: Math.round(+m[1]! / 72 * 25.4), hoehe: Math.round(+m[2]! / 72 * 25.4) }));
  }
  /** Lage und Größe der gedruckten Blätter (in mm, auf Zehntel gerundet) und Kantenlänge des QR-Codes ohne Rand */
  const blaetter = (page: Page) => page.evaluate(mm => {
    const r = (n: number) => Math.round(n / mm * 10) / 10 + 0; // + 0: aus -0 wird 0
    return [...document.querySelectorAll('.dr-druck .dr-bogen')].map(bogen => {
      const b = bogen.getBoundingClientRect();
      return [...bogen.querySelectorAll('.dr-sn, .dr-ur')].map(blatt => {
        const k = blatt.getBoundingClientRect();
        const svg = blatt.querySelector('.dr-sn-code svg');
        const module = svg ? Number(svg.getAttribute('viewBox')!.split(' ')[2]) : 0;
        const s = svg?.getBoundingClientRect();
        return { links: r(k.left - b.left), oben: r(k.top - b.top), breite: r(k.width), hoehe: r(k.height), bogen: [r(b.width), r(b.height)], qr: s ? r(Math.max(s.width, s.height) * (module - 4) / module) : 0 };
      });
    });
  }, MM);

  test('Startnummern A5: zwei untereinander auf A4 hoch, je 210 × 148,5 mm, QR-Code genau 5 × 5 cm', async ({ page, browserName }, info) => {
    test.skip(browserName !== 'chromium' || info.project.name !== 'iPad quer', 'die PDF wird einmal geprüft');
    await merkeDruck(page);
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await page.getByRole('link', { name: /Startnummern drucken/ }).click();
    await page.getByRole('button', { name: 'Alle 3 Startnummern · 2 Blatt A4' }).click();
    await expect.poll(() => auftraege(page)).toHaveLength(1);
    await page.emulateMedia({ media: 'print' });
    expect(await pdfSeiten(page)).toEqual([{ breite: 210, hoehe: 297 }, { breite: 210, hoehe: 297 }]);
    const seiten = await blaetter(page);
    expect(seiten[0]).toEqual([
      { links: 0, oben: 0, breite: 210, hoehe: 148.5, bogen: [210, 297], qr: 50 },
      { links: 0, oben: 148.5, breite: 210, hoehe: 148.5, bogen: [210, 297], qr: 50 }
    ]);
    expect(seiten[1]).toEqual([{ links: 0, oben: 0, breite: 210, hoehe: 148.5, bogen: [210, 297], qr: 50 }]);
  });

  test('Startnummer A4: um 90° gedreht seitenfüllend auf A4 hoch, QR-Code genau 6 × 6 cm', async ({ page, browserName }, info) => {
    test.skip(browserName !== 'chromium' || info.project.name !== 'iPad quer', 'die PDF wird einmal geprüft');
    await merkeDruck(page);
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben'] });
    await page.getByRole('link', { name: /Startnummern drucken/ }).click();
    await page.getByRole('radio', { name: /^A4/ }).click();
    await page.getByRole('button', { name: 'Alle 2 Startnummern · 2 Blatt A4' }).click();
    await expect.poll(() => auftraege(page)).toHaveLength(1);
    await page.emulateMedia({ media: 'print' });
    expect(await pdfSeiten(page)).toEqual([{ breite: 210, hoehe: 297 }, { breite: 210, hoehe: 297 }]);
    for (const seite of await blaetter(page)) expect(seite).toEqual([{ links: 0, oben: 0, breite: 210, hoehe: 297, bogen: [210, 297], qr: 60 }]);
  });

  test('Urkunden: um 90° gedreht seitenfüllend auf A4 hoch, eine Seite je Person', async ({ page, browserName }, info) => {
    test.skip(browserName !== 'chromium' || info.project.name !== 'iPad quer', 'die PDF wird einmal geprüft');
    await merkeDruck(page);
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await starten(page);
    for (const name of ['Ben', 'Anna', 'Cleo']) { await page.clock.fastForward(60_000); await kachel(page, name).click(); }
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await page.getByRole('link', { name: 'Urkunden drucken' }).click();
    await page.getByRole('button', { name: 'Alle 3 Urkunden · eine PDF' }).click();
    await expect.poll(() => auftraege(page)).toHaveLength(1);
    await page.emulateMedia({ media: 'print' });
    expect(await pdfSeiten(page)).toEqual(Array(3).fill({ breite: 210, hoehe: 297 }));
    for (const seite of await blaetter(page)) {
      expect(seite).toHaveLength(1);
      expect(seite[0]).toMatchObject({ links: 0, oben: 0, breite: 210, bogen: [210, 297], qr: 0 });
      expect(seite[0]!.hoehe).toBeGreaterThan(296.5); // die Urkunde füllt die Seite in der Höhe (297 mm)
    }
  });
});
