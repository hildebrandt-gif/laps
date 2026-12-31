/*
  Die Webseite anyrace.app im Browser (design/AENDERUNGEN.md, „Webseite für die Beta (Teilpaket 2.12)“), ausgeliefert wie
  bei Vercel (scripts/webseite-server.mjs: Adressen ohne „.html“, Kopfzeilen aus webseite/vercel.json).
  „test“ kommt aus e2e/hilfen.ts: Ruft die Seite irgendwo eine fremde Adresse auf, schlägt jeder dieser Tests fehl.
  Die Texte selbst (wörtlich wie im Konzept und in den Rechtstexten) prüft tests/neu/webseite.test.ts.
*/
import type { Page } from '@playwright/test';
import { expect, ohneSeitlichesScrollen, test } from '../hilfen';

const SEITEN = ['/', '/impressum', '/datenschutz'] as const;
const breit = (page: Page) => page.viewportSize()!.width > 860;

/** Meldungen der Seite mitschreiben: Fehler im Skript, verweigerte Inhalte, nicht gefundene Dateien */
function horche(page: Page) {
  const meldungen: string[] = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') meldungen.push(m.text()); });
  page.on('pageerror', f => meldungen.push(String(f)));
  page.on('requestfailed', a => meldungen.push('nicht geladen: ' + a.url()));
  page.on('response', a => { if (a.status() >= 400) meldungen.push(`${a.status()}: ${a.url()}`); });
  return meldungen;
}

/** Einmal ganz nach unten und zurück, damit auch die Bilder weiter unten geladen sind */
async function ganzeSeite(page: Page) {
  await page.evaluate(async () => {
    for (const bild of document.querySelectorAll('img')) bild.loading = 'eager';
    await Promise.all([...document.images].map(bild => bild.complete ? null : new Promise(fertig => { bild.onload = bild.onerror = fertig; })));
    await document.fonts.ready;
  });
}

/** Knöpfe, Verweise und aufklappbare Fragen: Tippfläche mindestens 44 px hoch (ein unsichtbarer Rand zählt mit) */
async function tippflaechen(page: Page) {
  const zuKlein = await page.evaluate(() => {
    // die Fläche eines unsichtbaren Randes (::before / ::after, absolut gesetzt) zählt mit – beim Ablauf ist das der ganze Schritt
    const hoehe = (el: HTMLElement) => Math.max(el.getBoundingClientRect().height, ...['::before', '::after'].map(teil => {
      const s = getComputedStyle(el, teil);
      return s.content === 'none' || s.position !== 'absolute' ? 0 : parseFloat(s.height) || 0;
    }));
    return [...document.querySelectorAll<HTMLElement>('a, button, summary')]
      .filter(el => el.getClientRects().length > 0)
      .map(el => ({ text: (el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 30), h: Math.round(hoehe(el)) }))
      .filter(x => x.h < 44);
  });
  expect(zuKlein, 'zu kleine Tippflächen').toEqual([]);
}

/**
 * Kontrast jedes sichtbaren Textes gegen seinen Untergrund, nach WCAG. Der Untergrund ist die erste deckende
 * Hintergrundfarbe der umgebenden Elemente; halb durchsichtige Farben werden übereinandergelegt.
 */
async function kontraste(page: Page) {
  return page.evaluate(() => {
    type Farbe = [number, number, number, number];
    const stift = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const farbe = (text: string): Farbe => {
      stift.clearRect(0, 0, 1, 1); stift.fillStyle = '#000'; stift.fillStyle = text; stift.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = stift.getImageData(0, 0, 1, 1).data;
      return [r!, g!, b!, a! / 255];
    };
    const ueber = (oben: Farbe, unten: Farbe): Farbe => [0, 1, 2].map(i => oben[i]! * oben[3] + unten[i]! * (1 - oben[3])).concat(1) as Farbe;
    const hell = ([r, g, b]: Farbe) => [r, g, b].map(w => { const x = w / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }).reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i]!, 0);
    const grund = (el: Element): Farbe => {
      const schichten: Farbe[] = [];
      for (let e: Element | null = el; e; e = e.parentElement) {
        const f = farbe(getComputedStyle(e).backgroundColor);
        if (f[3] > 0) schichten.push(f);
        if (f[3] === 1) break;
      }
      return schichten.reduceRight((unten, oben) => ueber(oben, unten), [255, 255, 255, 1] as Farbe);
    };
    const zuSchwach: string[] = [];
    let geprueft = 0;
    const lauf = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (lauf.nextNode()) {
      const text = lauf.currentNode.textContent!.trim();
      const el = lauf.currentNode.parentElement!;
      if (!text || el.getClientRects().length === 0 || el.closest('[aria-hidden=true]')) continue;
      const g = grund(el);
      const [a, b] = [hell(ueber(farbe(getComputedStyle(el).color), g)), hell(g)];
      const kontrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      geprueft++;
      if (kontrast < 4.5) zuSchwach.push(`${kontrast.toFixed(2)} · ${text.slice(0, 40)}`);
    }
    return { geprueft, zuSchwach };
  });
}

test.describe('Startseite', () => {
  test('lädt vollständig: keine Fehler, keine fremde Adresse, kein Cookie, kein Speicher im Browser', async ({ page, context, baseURL }) => {
    const meldungen = horche(page);
    const geladen: string[] = [];
    page.on('request', a => geladen.push(new URL(a.url()).pathname));
    const antwort = await page.goto('/');
    expect(antwort!.status()).toBe(200);
    // die Seite erlaubt dem Browser nur Inhalte der eigenen Adresse
    expect(antwort!.headers()['content-security-policy']).toContain("default-src 'none'");
    expect(antwort!.headers()['referrer-policy']).toBe('no-referrer');
    await ganzeSeite(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deine Leute.Euer Rennen.');
    await expect(page).toHaveTitle('AnyRace: Laufwettkämpfe organisieren und Zeiten messen');

    // jedes Bild ist da, und seine angegebene Größe passt zur Datei (sonst springt die Seite beim Laden)
    const bilder = await page.evaluate(() => [...document.images].map(b => ({ src: b.getAttribute('src')!, da: b.complete && b.naturalWidth > 0, datei: b.naturalWidth / b.naturalHeight, angabe: Number(b.getAttribute('width')) / Number(b.getAttribute('height')), alt: b.alt })));
    expect(bilder.length).toBe(9);
    for (const b of bilder) {
      expect(b.da, b.src).toBe(true);
      expect(Math.abs(b.datei / b.angabe - 1), `${b.src}: width/height passen nicht zur Datei`).toBeLessThan(0.012);
      expect(b.alt, b.src).not.toBe('');
    }
    // die Schriften kommen vom eigenen Server und sind geladen
    expect(geladen.filter(p => p.endsWith('.woff2')).every(p => p.startsWith('/schriften/'))).toBe(true);
    expect(geladen.filter(p => p.endsWith('.woff2')).length).toBeGreaterThanOrEqual(4);
    expect(await page.evaluate(() => [document.fonts.check('900 40px "Barlow Condensed"'), document.fonts.check('400 16px Inter')])).toEqual([true, true]);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('h1')!).fontFamily)).toContain('Barlow Condensed');

    // Reichweitenmessung (Teilpaket 2.19): Die eigene Datei messung.js ist geladen, misst aber nur unter der
    // veröffentlichten Adresse – hier (wie in jeder Vorschau) lädt und sendet sie nichts (e2e/webseite/messung.spec.ts)
    expect(geladen).toContain('/messung.js');
    expect(geladen.filter(p => p.startsWith('/_vercel/'))).toEqual([]);
    expect(await page.evaluate(() => typeof (window as { va?: unknown }).va)).toBe('undefined');

    expect(await context.cookies()).toEqual([]);
    expect(await page.evaluate(async () => [document.cookie, localStorage.length, sessionStorage.length, (await indexedDB.databases()).length, (await navigator.serviceWorker.getRegistrations()).length])).toEqual(['', 0, 0, 0, 0]);
    expect(meldungen).toEqual([]);
    expect(new URL(page.url()).origin).toBe(new URL(baseURL!).origin);
  });

  test('Menü: am Desktop drei Sprungziele und „App öffnen“, auf dem Smartphone nur Logo und „App öffnen“', async ({ page }) => {
    await page.goto('/');
    const menue = page.getByRole('navigation', { name: 'Hauptmenü' });
    await expect(menue.getByRole('link', { name: 'AnyRace, zur Startseite' })).toBeVisible();
    await expect(menue.getByRole('link', { name: 'App öffnen' })).toBeVisible();
    await expect(menue.getByRole('link', { name: 'App öffnen' })).toHaveAttribute('href', 'https://go.anyrace.app/');
    if (!breit(page)) {
      await expect(menue.getByRole('link')).toHaveCount(2);
      return;
    }
    await expect(menue.getByRole('link')).toHaveText(['', 'Formate', 'So funktioniert’s', 'Fragen', 'App öffnen']);
    for (const [name, titel] of [['Fragen', 'Häufige Fragen'], ['So funktioniert’s', 'Du leitest das Rennen. Die Auswertung läuft mit.'], ['Formate', 'Welches Rennen passt zu euch?']] as const) {
      await menue.getByRole('link', { name }).click();
      await expect(page.getByRole('heading', { name: titel })).toBeInViewport();
    }
  });

  test('„Proberennen starten“ und die Links der sechs Formatkarten führen ins Proberennen der App; „Kostenlos ausprobieren“ und „Kontakt“ sind echte Verweise', async ({ page }) => {
    await page.goto('/');
    // der zweite Knopf im Einstieg (statt „Formate entdecken“): öffnet in der App die Auswahl des Proberennens
    const einstieg = page.locator('.einstieg .knoepfe').getByRole('link');
    await expect(einstieg).toHaveText(['Kostenlos ausprobieren', 'Proberennen starten']);
    await expect(einstieg.nth(1)).toHaveAttribute('href', 'https://go.anyrace.app/?probe');
    await expect(page.getByRole('link', { name: 'Formate entdecken' })).toHaveCount(0);
    // jede Formatkarte: unten der Link in ihr Proberennen, in der Farbe des Formats
    await expect(page.getByRole('heading', { level: 3 }).filter({ hasText: /^(Auf Zeit|Jede Runde|Wie lange|Wer steht|Wer kennt|Wie viel)/ })).toHaveCount(6);
    const karten = page.locator('#formate .format');
    for (const [i, format] of ['classic-race', 'pace-up', 'pace-race', 'last-one-standing', 'schaetzlauf', 'spendenlauf'].entries()) {
      const link = karten.nth(i).getByRole('link', { name: 'Im Proberennen ausprobieren' });
      await expect(link).toHaveAttribute('href', `https://go.anyrace.app/?probe=${format}`);
      expect(await link.evaluate(a => getComputedStyle(a).color === getComputedStyle(a.closest('.format')!.querySelector('.format-name')!).color)).toBe(true);
      // ganz unten in der Karte, unter dem Satz „Für …“
      const [fuer, kasten] = [(await karten.nth(i).locator('.format-fuer').boundingBox())!, (await link.boundingBox())!];
      expect(kasten.y).toBeGreaterThanOrEqual(fuer.y + fuer.height - 1);
    }
    // die Stoppuhr steht als eigene Zeile unter den sechs Karten: Titel, Text und Link ins Proberennen, in Türkis
    const auch = page.locator('#formate .auch-dabei');
    await expect(auch.getByRole('heading', { level: 3 })).toHaveText('Stoppuhr');
    await expect(auch.locator('p')).toHaveText('Kein Rennen, nur Zeiten: eine Uhr für alle oder jeder einzeln, beliebig viele Zeiten je Person, am Ende Bestzeit und Durchschnitt. Fürs Training und alles ohne Wertung.');
    const probe = auch.getByRole('link', { name: 'Stoppuhr ausprobieren' });
    await expect(probe).toHaveAttribute('href', 'https://go.anyrace.app/?probe=stoppuhr');
    expect(await probe.evaluate(a => getComputedStyle(a).color)).toBe('rgb(111, 214, 224)');
    const [letzteKarte, zeile, fuss] = [(await karten.last().boundingBox())!, (await auch.boundingBox())!, (await page.locator('#formate .formate-fuss').boundingBox())!];
    expect(zeile.y).toBeGreaterThanOrEqual(letzteKarte.y + letzteKarte.height);
    expect(fuss.y).toBeGreaterThanOrEqual(zeile.y + zeile.height);
    expect(Math.abs(zeile.x - letzteKarte.x)).toBeLessThan(1);
    expect(Math.abs(zeile.width - letzteKarte.width)).toBeLessThan(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    for (const knopf of await page.getByRole('link', { name: 'Kostenlos ausprobieren' }).all()) await expect(knopf).toHaveAttribute('href', 'https://go.anyrace.app/');
    await expect(page.getByRole('link', { name: 'Kostenlos ausprobieren' })).toHaveCount(3);
    await expect(page.getByRole('link', { name: 'Kontakt aufnehmen' })).toHaveAttribute('href', /^mailto:team@thisdaylab\.com/);
    await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Kontakt' })).toHaveAttribute('href', /^mailto:team@thisdaylab\.com/);
  });

  test('sechs Formatkarten ohne Lücke: am Desktop Classic Race und Spendenlauf über die ganze Breite, dazwischen zwei mal zwei; auf dem Smartphone untereinander', async ({ page }) => {
    await page.goto('/');
    const raster = page.locator('#formate .formate');
    await expect(raster.locator('.format-name')).toHaveText(['Classic Race', 'Pace Up', 'Pace Race', 'Last One Standing', 'Schätzlauf', 'Spendenlauf']);
    const breit = (page.viewportSize()?.width ?? 0) >= 944;
    const { rahmen, karten } = await raster.evaluate(el => {
      const r = el.getBoundingClientRect();
      return { rahmen: { x: r.left, b: r.width }, karten: [...el.querySelectorAll('.format')].map(k => { const q = k.getBoundingClientRect(); return { x: q.left, y: Math.round(q.top), b: q.width, h: q.height }; }) };
    });
    // jede Zeile ist gefüllt: Die Karten einer Zeile reichen zusammen (mit ihrem Abstand) von Rand zu Rand
    const zeilen = [...new Set(karten.map(k => k.y))].map(y => karten.filter(k => k.y === y));
    expect(zeilen.map(z => z.length)).toEqual(breit ? [1, 2, 2, 1] : [1, 1, 1, 1, 1, 1]);
    for (const z of zeilen) {
      expect(Math.abs(z[0]!.x - rahmen.x)).toBeLessThan(1);
      expect(Math.abs(z.at(-1)!.x + z.at(-1)!.b - rahmen.x - rahmen.b)).toBeLessThan(1);
      expect(new Set(z.map(k => Math.round(k.h))).size).toBe(1);
    }
    // die Karte „Schätzlauf“ in Lila, mit ihrem Beispiel
    const schaetz = raster.locator('.format-schaetzlauf');
    await expect(schaetz.getByRole('heading', { level: 3 })).toHaveText('Wer kennt sein Tempo am besten?');
    expect(await schaetz.locator('.format-name').evaluate(e => getComputedStyle(e).color)).toBe('rgb(196, 155, 255)');
    await expect(schaetz.locator('.zeile')).toHaveText([/Prognose\s*29:00/, /Gelaufen\s*28:56/, /Abweichung\s*−0:04/]);
    // die Karte „Spendenlauf“ in Grün, mit ihrem Beispiel (seit Teilpaket 3.4)
    const spende = raster.locator('.format-spendenlauf');
    await expect(spende.getByRole('heading', { level: 3 })).toHaveText('Wie viel schafft ihr gemeinsam?');
    expect(await spende.locator('.format-name').evaluate(e => getComputedStyle(e).color)).toBe('rgb(126, 211, 162)');
    await expect(spende.locator('.zeile')).toHaveText([/Runden\s*43/, /Erlaufen\s*87,50 €/, /Ziel\s*100 €/]);
    expect(await spende.locator('.zeile .wert').evaluateAll(w => w.every(e => e.scrollWidth <= e.clientWidth))).toBe(true);
    // in den beiden breiten Karten (erste und letzte) steht das Beispiel rechts neben dem Text
    if (breit) {
      for (const karte of [raster.locator('.format').first(), raster.locator('.format').last()]) {
        const [text, balken] = [(await karte.locator('h3').boundingBox())!, (await karte.locator('.balken').boundingBox())!];
        expect(balken.x).toBeGreaterThan(text.x + text.width - 1);
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test('Einstieg: Produktbild neben dem Text (Desktop) oder direkt nach den Knöpfen, vor den drei Vorteilen (Smartphone)', async ({ page }) => {
    await page.goto('/');
    await ganzeSeite(page);
    const kasten = async (wahl: string) => (await page.locator(wahl).first().boundingBox())!;
    const [text, bild, vorteile] = [await kasten('.einstieg-text'), await kasten('.produkt'), await kasten('.vorteile')];
    if (breit(page)) {
      expect(bild.x).toBeGreaterThanOrEqual(text.x + text.width);
      expect(bild.y).toBeLessThan(text.y + text.height);
    } else {
      expect(bild.y).toBeGreaterThanOrEqual(text.y + text.height);
    }
    expect(vorteile.y).toBeGreaterThanOrEqual(bild.y + bild.height);
    await expect(page.locator('.produkt figcaption')).toHaveText('Zeiterfassung und Wertung auf deinem Gerät.');
    await expect(page.locator('.vorteil h2')).toHaveText(['Mit Smartphone oder Tablet', 'Keine App für Teilnehmende', 'Zeitmessung auch offline']);
  });

  test('Ablauf: am Desktop wechselt ein Klick die große Ansicht, auf dem Smartphone stehen vier Schritte mit Bild untereinander', async ({ page }) => {
    await page.goto('/');
    await ganzeSeite(page);
    const schritte = page.locator('#schritte .schritt');
    const bilder = page.locator('#schritte img');
    await expect(schritte).toHaveCount(4);
    await expect(schritte.locator('h3')).toHaveText(['Rennen vorbereiten', 'Zeiten erfassen', 'Wertung im Blick behalten', 'Das Ergebnis festhalten']);
    if (!breit(page)) {
      // kein Wechsel, kein Karussell: Jeder Schritt zeigt sein Bild direkt unter seinem Text
      await expect(schritte.getByRole('button')).toHaveCount(0);
      let unten = 0;
      for (let i = 0; i < 4; i++) {
        const text = (await schritte.nth(i).locator('.schritt-text').boundingBox())!;
        const bild = (await bilder.nth(i).boundingBox())!;
        expect(text.y).toBeGreaterThanOrEqual(unten);
        expect(bild.y).toBeGreaterThanOrEqual(text.y + text.height);
        expect(bild.width).toBeGreaterThan(250);
        unten = bild.y + bild.height;
      }
      return;
    }
    const knoepfe = schritte.getByRole('button');
    await expect(knoepfe).toHaveText(['Rennen vorbereiten', 'Zeiten erfassen', 'Wertung im Blick behalten', 'Das Ergebnis festhalten']);
    const stand = async () => ({ gedrueckt: await knoepfe.evaluateAll(k => k.map(x => x.getAttribute('aria-pressed'))), sichtbar: await bilder.evaluateAll(b => b.map(x => x.getClientRects().length > 0)) });
    expect(await stand()).toEqual({ gedrueckt: ['true', 'false', 'false', 'false'], sichtbar: [true, false, false, false] });
    // alle vier Texte bleiben lesbar, die Ansicht steht rechts daneben
    for (let i = 0; i < 4; i++) await expect(schritte.nth(i).locator('p')).toBeVisible();
    const [text, bild] = [(await schritte.nth(0).locator('.schritt-text').boundingBox())!, (await bilder.nth(0).boundingBox())!];
    expect(bild.x).toBeGreaterThan(text.x + text.width);

    // der ganze Schritt ist anklickbar, nicht nur die Überschrift: ein Klick mitten in den Text
    await schritte.nth(2).locator('p').evaluate(e => e.scrollIntoView({ behavior: 'instant', block: 'center' }));
    const absatz = (await schritte.nth(2).locator('p').boundingBox())!;
    await page.mouse.click(absatz.x + absatz.width / 2, absatz.y + absatz.height / 2);
    expect(await stand()).toEqual({ gedrueckt: ['false', 'false', 'true', 'false'], sichtbar: [false, false, true, false] });
    await expect(bilder.nth(2)).toHaveAttribute('alt', /Wertung nach Runde 3/);
    // mit der Tastatur: Tab zum nächsten Schritt, Eingabetaste wählt ihn
    await knoepfe.nth(2).focus();
    await page.keyboard.press('Tab');
    await expect(knoepfe.nth(3)).toBeFocused();
    await page.keyboard.press('Enter');
    expect(await stand()).toEqual({ gedrueckt: ['false', 'false', 'false', 'true'], sichtbar: [false, false, false, true] });
    await expect(bilder.nth(3)).toHaveAttribute('alt', /Urkunde für Andi/);
    await expect(bilder.nth(3)).toBeInViewport();
  });

  test('Ablauf beim Wechsel der Breite: schmal alle Bilder untereinander, breit wieder die eine Ansicht', async ({ page }) => {
    test.skip(!breit(page), 'nur am Desktop');
    await page.goto('/');
    const bilder = page.locator('#schritte img');
    const sichtbar = () => bilder.evaluateAll(b => b.filter(x => x.getClientRects().length > 0).length);
    await page.locator('#schritte').getByRole('button', { name: 'Zeiten erfassen' }).click();
    expect(await sichtbar()).toBe(1);
    await page.setViewportSize({ width: 700, height: 900 });
    await expect(page.locator('#schritte').getByRole('button')).toHaveCount(0);
    await expect(page.locator('#schritte h3')).toHaveText(['Rennen vorbereiten', 'Zeiten erfassen', 'Wertung im Blick behalten', 'Das Ergebnis festhalten']);
    expect(await sichtbar()).toBe(4);
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.locator('#schritte').getByRole('button', { name: 'Zeiten erfassen' })).toHaveAttribute('aria-pressed', 'true');
    expect(await sichtbar()).toBe(1);
  });

  test('Ursprung: Medaille im Hochformat 4:5 mit runden Ecken, links vom Text (Desktop) oder über dem Text (Smartphone)', async ({ page }) => {
    await page.goto('/');
    await ganzeSeite(page);
    const medaille = page.getByRole('img', { name: 'Medaille vom PACE & PIZZA RUN 2026' });
    await medaille.scrollIntoViewIfNeeded();
    const [bild, text] = [(await medaille.boundingBox())!, (await page.locator('.ursprung-text').boundingBox())!];
    expect(bild.width / bild.height).toBeCloseTo(4 / 5, 2);
    expect(parseFloat(await medaille.evaluate(b => getComputedStyle(b).borderTopLeftRadius))).toBeGreaterThan(8);
    if (breit(page)) { expect(bild.x + bild.width).toBeLessThanOrEqual(text.x); expect(bild.y).toBeLessThan(text.y + text.height); }
    else expect(bild.y + bild.height).toBeLessThanOrEqual(text.y);
    // das Bild wird in passender Größe geholt, nicht das große für jeden Bildschirm
    expect(await medaille.evaluate((b: HTMLImageElement) => b.currentSrc)).toMatch(/medaille-(400|800)\.webp$/);
    await expect(page.locator('.ursprung-text')).toContainText('wurde dort mit 16 Läufern eingesetzt');
  });

  test('häufige Fragen: acht Fragen, zugeklappt, öffnen sich per Tipp und per Tastatur', async ({ page }) => {
    await page.goto('/');
    const fragen = page.locator('#fragen details');
    await expect(fragen).toHaveCount(8);
    expect(await fragen.evaluateAll(f => f.filter(x => (x as HTMLDetailsElement).open).length)).toBe(0);
    const erste = fragen.first();
    await erste.locator('summary').click();
    await expect(erste.locator('p')).toBeVisible();
    await expect(erste.locator('p')).toContainText('Die Teilnehmenden benötigen weder App noch Konto.');
    await erste.locator('summary').click();
    await expect(erste.locator('p')).toBeHidden();
    const kosten = fragen.filter({ hasText: 'Was kostet AnyRace?' });
    await kosten.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(kosten.locator('p')).toHaveText('Die aktuelle Beta ist kostenlos. Du kannst alle sechs verfügbaren Formate ohne Konto ausprobieren. Für später sind eine kostenlose Version und kostenpflichtige Angebote geplant. Umfang und Preise stehen noch nicht fest.');
  });

  test('mit der Tastatur: Jeder Verweis und Knopf ist per Tab erreichbar, der Fokus ist sichtbar', async ({ page }) => {
    await page.goto('/');
    const erwartet = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('a, button, summary')].filter(e => e.getClientRects().length > 0).length);
    const erreicht: { text: string; rahmen: boolean }[] = [];
    for (let i = 0; i < erwartet; i++) {
      await page.keyboard.press('Tab');
      erreicht.push(await page.evaluate(() => {
        const e = document.activeElement as HTMLElement;
        // der Fokusrahmen sitzt am Element selbst oder (beim Schritt des Ablaufs) am Kasten des Schritts
        const mitRahmen = [e, e.closest('.schritt-text')].some(x => x && getComputedStyle(x).outlineStyle !== 'none' && parseFloat(getComputedStyle(x).outlineWidth) >= 2);
        return { text: (e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 40), rahmen: mitRahmen };
      }));
    }
    expect(new Set(erreicht.map(e => e.text)).size).toBe(erwartet - 7); // „Kostenlos ausprobieren“ steht dreimal da, „Im Proberennen ausprobieren“ sechsmal
    expect(erreicht.filter(e => !e.rahmen)).toEqual([]);
    expect(erreicht.at(-1)!.text).toBe('Kontakt');
    expect(erreicht.map(e => e.text)).toEqual(expect.arrayContaining(['App öffnen', 'Kostenlos ausprobieren', 'Proberennen starten', 'Im Proberennen ausprobieren →', 'Was brauche ich für ein Rennen?', 'Impressum', 'Datenschutz']));
  });
});

test.describe('ohne JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('die Seite ist vollständig: vier Schritte mit Bild untereinander, Fragen klappen auf', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('#schritte').getByRole('button')).toHaveCount(0);
    const bilder = page.locator('#schritte img');
    await expect(bilder).toHaveCount(4);
    for (let i = 0; i < 4; i++) { await bilder.nth(i).scrollIntoViewIfNeeded(); await expect(bilder.nth(i)).toBeVisible(); }
    const frage = page.locator('#fragen details').nth(1);
    await frage.locator('summary').click();
    await expect(frage.locator('p')).toContainText('Offline bereit');
    await page.getByRole('contentinfo').getByRole('link', { name: 'Impressum' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Impressum' })).toBeVisible();
  });
});

test.describe('Impressum und Datenschutz', () => {
  test('aus dem Fuß erreichbar, unter /impressum und /datenschutz, und zurück zur Startseite', async ({ page }) => {
    const meldungen = horche(page);
    await page.goto('/');
    const fuss = page.getByRole('contentinfo');
    await fuss.getByRole('link', { name: 'Impressum' }).click();
    await expect(page).toHaveURL(/\/impressum$/);
    await expect(page).toHaveTitle('Impressum · AnyRace');
    await expect(page.getByRole('heading', { level: 1, name: 'Impressum' })).toBeVisible();
    await expect(page.getByRole('main')).toContainText('Angaben gemäß § 5 DDG');
    await expect(page.getByRole('main').getByRole('link', { name: 'team@thisdaylab.com' }).first()).toHaveAttribute('href', 'mailto:team@thisdaylab.com');
    await page.getByRole('contentinfo').getByRole('link', { name: 'Datenschutz' }).click();
    await expect(page).toHaveURL(/\/datenschutz$/);
    await expect(page).toHaveTitle('Datenschutz · AnyRace');
    await expect(page.getByRole('heading', { level: 1, name: 'Datenschutzerklärung' })).toBeVisible();
    await page.getByRole('link', { name: '‹ Zur Startseite' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deine Leute.Euer Rennen.');
    expect(new URL(page.url()).pathname).toBe('/');
    expect(meldungen).toEqual([]);
  });

  test('die Adresse mit „.html“ führt auf dieselbe Seite; Unbekanntes gibt es nicht', async ({ page, request }) => {
    await page.goto('/datenschutz.html');
    await expect(page).toHaveURL(/\/datenschutz$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Datenschutzerklärung' })).toBeVisible();
    expect((await request.get('/gibt-es-nicht')).status()).toBe(404);
    // was geteilte Links und Suchmaschinen brauchen
    for (const [weg, art] of [['/vorschau.png', 'image/png'], ['/favicon.svg', 'image/svg+xml'], ['/apple-touch-icon.png', 'image/png'], ['/robots.txt', 'text/plain']] as const) {
      const antwort = await request.get(weg);
      expect(antwort.status(), weg).toBe(200);
      expect(antwort.headers()['content-type'], weg).toContain(art);
    }
  });
});

test.describe('Bedienbarkeit auf allen drei Seiten', () => {
  for (const weg of SEITEN) {
    test(`${weg}: Tippflächen ab 44 px, kein seitliches Scrollen – auch bei 320 px Breite`, async ({ page }) => {
      await page.goto(weg);
      await ganzeSeite(page);
      await tippflaechen(page);
      await ohneSeitlichesScrollen(page);
      await page.setViewportSize({ width: 320, height: 640 });
      await ganzeSeite(page);
      await ohneSeitlichesScrollen(page);
      await tippflaechen(page);
      // nichts ragt aus dem Bildschirm: Überschriften, Knöpfe und Bilder enden am rechten Rand
      const drueber = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('h1, h2, h3, p, a, img, summary, figure')]
        .filter(e => e.getClientRects().length > 0 && e.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5)
        .map(e => (e.textContent || e.tagName).trim().slice(0, 30)));
      expect(drueber).toEqual([]);
    });

    test(`${weg}: Kontrast aller Texte mindestens 4,5 : 1`, async ({ page }) => {
      await page.goto(weg);
      await ganzeSeite(page);
      if (weg === '/') for (const frage of await page.locator('#fragen summary').all()) await frage.click(); // auch die Antworten
      const { geprueft, zuSchwach } = await kontraste(page);
      expect(geprueft).toBeGreaterThan(weg === '/' ? 60 : 10);
      expect(zuSchwach).toEqual([]);
    });
  }
});
