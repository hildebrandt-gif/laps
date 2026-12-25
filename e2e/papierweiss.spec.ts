/*
  Teilpaket 2.15: heller Modus (Sonnenmodus) in Papierweiß (design/AENDERUNGEN.md, „Heller Modus in Papierweiß“).
  Es ändern sich nur Farbwerte: Grund und Flächen neutral statt sandfarben, der Akzent hell wie dunkel dasselbe Orange
  mit dunkler Schrift, kleine farbige Schrift ein dunkleres Orange, Kennfarben der Formate als Punkt oder Fläche kräftig
  und als Schrift dunkel. Startnummer und Urkunde behalten ihre Papierfarbe. Der dunkle Modus bleibt, wie er ist.
  Dass in keiner Ansicht mehr etwas Sandfarbenes steht, prüft zusätzlich der Durchgang „Sonnenmodus überall“ in
  abschluss.spec.ts. Wie es draußen in der Sonne wirkt, zeigt nur der Gerätetest.
*/
import type { Page } from '@playwright/test';
import { expect, nichtsSandfarbenes, start, test } from './hilfen';

const rgb = (hex: string) => `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;
/** Kontrast zweier Farben nach WCAG */
const kontrast = (a: string, b: string) => {
  const hell = (farbe: string) => {
    const [r, g, b2] = farbe.match(/[\d.]+/g)!.slice(0, 3).map(n => { const c = Number(n) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b2!;
  };
  const [x, y] = [hell(a), hell(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};
const sonne = (page: Page, an = true) => page.evaluate(a => { if (a) document.documentElement.dataset.thema = 'sonne'; else delete document.documentElement.dataset.thema; }, an);
/** Werte der Farbnamen, wie der Browser sie auflöst (als rgb) */
const farben = (page: Page, namen: string[]) => page.evaluate(liste => {
  const probe = document.createElement('span');
  document.body.append(probe);
  const werte = Object.fromEntries(liste.map(name => { probe.style.color = `var(${name})`; return [name, getComputedStyle(probe).color]; }));
  probe.remove();
  return werte;
}, namen);
const stil = (page: Page, wahl: string) => page.locator(wahl).first().evaluate(el => {
  const s = getComputedStyle(el);
  return { farbe: s.color, grund: s.backgroundColor, linie: s.borderTopColor, linienart: s.borderTopStyle };
});
const WEISS = 'rgb(255, 255, 255)';

test.describe('Sonnenmodus in Papierweiß (2.15)', () => {
  test('Grund, Flächen, Felder und Linien nach Vorgabe; die kräftigeren Linien neutral und so deutlich wie zuvor', async ({ page }) => {
    await start(page);
    await sonne(page);
    const f = await farben(page, ['--grund', '--flaeche', '--feld', '--feld-aktiv', '--linie', '--flaeche-tief', '--linie-stark', '--linie-2', '--linie-3', '--linie-4', '--rc-rand', '--text', '--text-weich', '--text-leise']);
    expect(f).toMatchObject({
      '--grund': rgb('#FAFAF8'), '--flaeche': rgb('#FFFFFF'), '--feld': rgb('#F0F0EC'), '--feld-aktiv': rgb('#E4E4DF'), '--linie': rgb('#E4E4DF'), '--flaeche-tief': rgb('#F0F0EC')
    });
    // neutral: Rot und Grün gleich, Blau höchstens eine Spur darunter (wie beim Grund) – nichts Bräunliches mehr
    for (const name of ['--linie-stark', '--linie-2', '--linie-3', '--linie-4', '--rc-rand', '--text-weich', '--text-leise']) {
      const [r, g, b] = f[name]!.match(/\d+/g)!.map(Number);
      expect(r, name).toBe(g);
      expect(g! - b!, name).toBeGreaterThanOrEqual(0);
      expect(g! - b!, name).toBeLessThanOrEqual(6);
    }
    // so kräftig wie zuvor (Kontrast zu Weiß: #8F8C84 3,36 · #A9A69E 2,43 · #6B6861 5,56 · Kachelrand #BDB7AA 2,00)
    for (const [name, mindestens] of [['--linie-stark', 3.36], ['--linie-3', 3.36], ['--linie-2', 2.43], ['--linie-4', 5.56], ['--rc-rand', 1.98]] as const) {
      expect(kontrast(f[name]!, WEISS), name).toBeGreaterThanOrEqual(mindestens);
    }
    // Text auf Grund und Kachel mindestens 7:1
    for (const name of ['--text', '--text-weich', '--text-leise']) for (const hinten of ['--grund', '--flaeche']) {
      expect(kontrast(f[name]!, f[hinten]!), `${name} auf ${hinten}`).toBeGreaterThanOrEqual(7);
    }
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(rgb('#FAFAF8'));
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor), 'auch hinter der Seite (beim Ziehen über den Rand)').toBe(rgb('#FAFAF8'));
  });

  test('Akzent: hell wie dunkel dasselbe Orange mit dunkler Schrift; das Ziegelrot gibt es nicht mehr; farbige Schrift ist ein dunkleres Orange mit mindestens 7:1', async ({ page }) => {
    await start(page);
    const namen = ['--akzent', '--auf-akzent', '--akzent-text', '--akzent-schrift', '--grund', '--flaeche', '--erfolg', '--gefahr', '--blau'];
    const dunkel = await farben(page, namen);
    await sonne(page);
    const hell = await farben(page, namen);
    expect(hell['--akzent']).toBe(rgb('#FF5A2C'));
    expect(hell['--auf-akzent']).toBe(rgb('#160803'));
    expect([hell['--akzent'], hell['--auf-akzent']]).toEqual([dunkel['--akzent'], dunkel['--auf-akzent']]);
    // der Hauptknopf: oranger Grund, dunkle Schrift
    const knopf = await page.getByRole('button', { name: 'Proberennen starten' }).first().evaluate(el => { const s = getComputedStyle(el); return { grund: s.backgroundColor, farbe: s.color }; });
    expect(knopf).toEqual({ grund: rgb('#FF5A2C'), farbe: rgb('#160803') });
    // kleine farbige Schrift und Verweise: dunkleres Orange, auf Grund und Kachel gut lesbar
    for (const name of ['--akzent-text', '--akzent-schrift']) {
      const [r, g, b] = hell[name]!.match(/\d+/g)!.map(Number);
      expect(r! > g! && g! > b!, `${name} ist ein Orangeton`).toBe(true);
      for (const hinten of ['--grund', '--flaeche']) expect(kontrast(hell[name]!, hell[hinten]!), `${name} auf ${hinten}`).toBeGreaterThanOrEqual(7);
    }
    // die Überzeile der Vorschau („RENNFORMATE“) steht in diesem Ton auf der weißen Karte
    const marke = await stil(page, '.es-marke');
    expect(marke.farbe).toBe(hell['--akzent-schrift']);
    expect(kontrast(marke.farbe, WEISS)).toBeGreaterThanOrEqual(7);
    // Statusfarben bleiben über 7:1
    for (const name of ['--erfolg', '--gefahr', '--blau']) expect(kontrast(hell[name]!, WEISS), name).toBeGreaterThanOrEqual(7);
    // nirgends mehr das Ziegelrot als Fläche oder Linie
    const ziegel = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('body *')].filter(el => { const s = getComputedStyle(el); return [s.backgroundColor, s.borderTopColor].includes('rgb(196, 45, 0)'); }).length);
    expect(ziegel).toBe(0);
    // der dunkle Modus bleibt, wie er war: Akzent als Schrift ist dort das Orange selbst
    expect(dunkel['--akzent-schrift']).toBe(rgb('#FF5A2C'));
    expect(dunkel['--akzent-text']).toBe(rgb('#FF7A52'));
    await sonne(page, false);
    expect((await stil(page, '.es-marke')).farbe).toBe(rgb('#FF5A2C'));
  });

  test('Erster Start: die Kacheln der kleinen Vorschau sind neutral; Kennfarben als Punkt kräftig; Startnummer und Urkunde behalten ihre Papierfarbe', async ({ page }) => {
    await start(page);
    const papier = async () => {
      await page.getByRole('tab', { name: 'Startnummern' }).click();
      const nummer = await stil(page, '.es-zettel');
      const band = (await stil(page, '.es-nummer-band')).grund;
      await page.getByRole('tab', { name: 'Urkunden' }).click();
      const urkunde = await stil(page, '.es-urkunde');
      await page.getByRole('tab', { name: 'Formate' }).click();
      return [nummer.grund, nummer.farbe, band, urkunde.grund, urkunde.farbe];
    };
    const papierDunkel = await papier();
    const punkteDunkel = await page.locator('.es-format-punkt').evaluateAll(els => els.map(el => getComputedStyle(el).backgroundColor));
    await sonne(page);
    expect((await stil(page, '.es-format')).grund).toBe(rgb('#F0F0EC'));
    // Classic Race blau, Pace Up orange, Pace Race pink, Last One Standing gelb, Schätzlauf lila, Spendenlauf grün – dieselben kräftigen Töne wie im dunklen Modus
    const punkte = await page.locator('.es-format-punkt').evaluateAll(els => els.map(el => getComputedStyle(el).backgroundColor));
    expect(punkte).toEqual([rgb('#6EA8FE'), rgb('#FF5A2C'), rgb('#FF7EB6'), rgb('#F1C54E'), rgb('#C49BFF'), rgb('#7ED3A2')]);
    expect(punkte).toEqual(punkteDunkel);
    await nichtsSandfarbenes(page, 'Formate');
    for (const reiter of ['Zeiten', 'Wertung', 'Startnummern', 'Urkunden']) {
      await page.getByRole('tab', { name: reiter }).click();
      await nichtsSandfarbenes(page, reiter);
    }
    await page.getByRole('tab', { name: 'Zeiten' }).click();
    expect((await stil(page, '.es-kachel:not(.im-ziel)')).grund).toBe(rgb('#F0F0EC'));
    // die Zeile von Platz 1 ist neutral hinterlegt, Gold bleibt an der Platznummer
    await page.getByRole('tab', { name: 'Wertung' }).click();
    expect((await stil(page, '.es-board-zeile.erster')).grund).toBe(rgb('#F0F0EC'));
    expect((await stil(page, '.es-board-zeile.erster .platz')).farbe).toBe(rgb('#A87400'));
    expect(await papier(), 'Papier wie im dunklen Modus').toEqual(papierDunkel);
    expect(papierDunkel.slice(0, 3)).toEqual([rgb('#FAF8F3'), rgb('#141012'), rgb('#FF5A2C')]);
  });

  test('Format wählen: Kopf und Haken in der kräftigen Kennfarbe, das Zeichen im Kopf dunkel und lesbar', async ({ page }) => {
    await start(page);
    await sonne(page);
    await page.getByRole('link', { name: 'Event anlegen' }).click();
    await page.getByRole('radio', { name: /Classic Race/ }).click();
    const karte = page.getByRole('radio', { name: /Classic Race/ });
    expect(await karte.evaluate(el => getComputedStyle(el).borderTopColor)).toBe(rgb('#6EA8FE'));
    const haken = await karte.locator('.formatwahl-haken').evaluate(el => { const s = getComputedStyle(el); return { grund: s.backgroundColor, farbe: s.color }; });
    expect(haken).toEqual({ grund: rgb('#6EA8FE'), farbe: rgb('#160803') });
    const zeichen = await karte.locator('.formatwahl-karte-kopf').evaluate(el => getComputedStyle(el).color);
    expect(zeichen).toBe(rgb('#1F5FBF'));
    expect(kontrast(zeichen, WEISS)).toBeGreaterThanOrEqual(4.5);
    await nichtsSandfarbenes(page, 'Format');
  });

  test('Proberennen: der Balken hat eine neutrale Fläche; die goldene gestrichelte Linie und die goldene Schrift bleiben', async ({ page }) => {
    await page.goto('/?probe=pace-up');
    const balken = page.locator('.el-probe');
    await expect(balken).toContainText('Proberennen');
    await sonne(page);
    expect(await stil(page, '.el-probe')).toEqual({ farbe: rgb('#A87400'), grund: WEISS, linie: rgb('#A87400'), linienart: 'dashed' });
    await nichtsSandfarbenes(page, 'Rennen bereit im Proberennen');
    // „Starten“: oranger Knopf mit dunkler Schrift, wie im dunklen Modus
    const starten = await page.getByRole('button', { name: /Starten/ }).evaluate(el => { const s = getComputedStyle(el); return { grund: s.backgroundColor, farbe: s.color }; });
    expect(starten.grund).toBe(rgb('#FF5A2C'));
    expect(kontrast(starten.farbe, starten.grund)).toBeGreaterThanOrEqual(6);
    await sonne(page, false);
    expect((await stil(page, '.el-probe')).grund, 'dunkel bleibt der Goldton').toBe('rgba(241, 197, 78, 0.14)');
  });
});
