/*
  Browser-Tests der neuen App: Erster Start, „Meine Events“, Event anlegen im Assistenten (Paket 2.2),
  Speichern, Sicherung, Offline. Jeder Test startet mit leerem Gerätespeicher und läuft in iPad-,
  Smartphone- und Desktop-Größe. Nur erfundene Namen.
*/
import type { Page } from '@playwright/test';
import { test, expect } from './hilfen';
import { bisRennenBereit, ERSTER_START, inTagen, kachel, karte, legeEventAn, merkeToene, nameFeld, neuLaden, ohneSeitlichesScrollen, pruefeAnsicht, scanne, start, starten, toene, toeneLeeren, trageEin, zeilen, zuMeineEvents, zumEvent } from './hilfen';

test.describe('Erster Start', () => {
  const reiter = (page: Page, name: string) => page.getByRole('tab', { name, exact: true });
  const tafel = (page: Page) => page.getByRole('tabpanel');
  const REITER = ['Formate', 'Zeiten', 'Wertung', 'Startnummern', 'Urkunden'];
  const SECHS = ['Andi', 'Michi', 'Lena', 'Stefan', 'Clara', 'Kai'];

  test('leere App: „Euer Rennen beginnt hier.“ – Proberennen als orange Hauptaktion, „Event anlegen“ zurückhaltend daneben', async ({ page }) => {
    await start(page);
    await expect(page.getByRole('heading', { name: ERSTER_START, level: 1 })).toBeVisible();
    await expect(page.getByText('BETA', { exact: true })).toBeVisible();
    await expect(page.getByText('Race day for everyone.')).toBeVisible();
    // der Beschreibungstext der Webseite
    await expect(page.locator('.es-text')).toHaveText('Organisiere euren eigenen Wettkampf. AnyRace verbindet Zeitmessung und automatische Wertung mit klassischen und besonderen Rennformaten. Startnummern, Ergebnisse und Urkunden gehören dazu.');
    await expect(page.getByText('Im Proberennen sind sechs Beispielteilnehmer schon dabei.')).toBeVisible();
    await expect(page.getByText('Kostenlose Beta · Ohne Konto')).toBeVisible();
    // die Liste mit drei Einrichtungsschritten gibt es nicht mehr
    await expect(page.locator('.es-links ol, .es-links li')).toHaveCount(0);
    await expect(page.getByText('Format wählen')).toHaveCount(0);

    const probe = page.getByRole('button', { name: 'Proberennen starten' }), anlegen = page.getByRole('link', { name: 'Event anlegen', exact: true });
    const aussehen = (knopf: typeof probe) => knopf.evaluate(el => { const s = getComputedStyle(el); return { grund: s.backgroundColor, rahmen: s.borderTopColor }; });
    const akzent = await page.evaluate(() => { const p = document.createElement('i'); p.style.color = 'var(--akzent)'; document.body.append(p); const f = getComputedStyle(p).color; p.remove(); return f; });
    expect((await aussehen(probe)).grund).toBe(akzent);
    expect((await aussehen(anlegen)).grund).toBe('rgba(0, 0, 0, 0)'); // ohne Füllung, nur ein Rahmen
    // Reihenfolge: erst das Proberennen, dann „Event anlegen“ – und beide vor der Vorschau
    const p = (await probe.boundingBox())!, a = (await anlegen.boundingBox())!, v = (await page.getByRole('tablist').boundingBox())!;
    expect(p.y < a.y || (p.y === a.y && p.x < a.x)).toBe(true);
    if (page.viewportSize()!.width <= 1000) expect(a.y + a.height, 'beide Knöpfe stehen über der Vorschau').toBeLessThan(v.y);
    if (page.viewportSize()!.width <= 520) { // Smartphone: untereinander, über die ganze Breite
      expect(a.y).toBeGreaterThanOrEqual(p.y + p.height);
      expect(p.width).toBeGreaterThan(page.viewportSize()!.width - 40);
    }
    // die Überschrift steht in zwei Zeilen, keine Zeile ist abgeschnitten
    const zeilen = await page.locator('.es-titel span').evaluateAll(spans => spans.map(s => { const r = s.getBoundingClientRect(); return { oben: Math.round(r.top), rechts: r.right }; }));
    expect(zeilen).toHaveLength(2);
    expect(zeilen[1]!.oben).toBeGreaterThan(zeilen[0]!.oben);
    for (const z of zeilen) expect(z.rechts).toBeLessThanOrEqual(page.viewportSize()!.width);
    await pruefeAnsicht(page);
  });

  test('die beiden Knöpfe führen in die vorhandenen Abläufe: Auswahl des Proberennens und Assistent – ohne Zwischenseite', async ({ page }) => {
    await start(page);
    await page.getByRole('button', { name: 'Proberennen starten' }).click();
    const wahl = page.getByRole('alertdialog', { name: 'Proberennen' });
    await expect(wahl.getByRole('button')).toHaveText([/Pace Up/, /Classic Race/, /Pace Race/, /Last One Standing/, /Schätzlauf/, /Spendenlauf/, /Stoppuhr/, 'Abbrechen']);
    await wahl.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(wahl).toHaveCount(0);
    await page.getByRole('link', { name: 'Event anlegen', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Welches Wettkampfformat?' })).toBeVisible();
  });

  test('„Ein Blick in die App“: fünf Vorschauen, direkt anwählbar, zuerst die Formate – kein automatischer Wechsel', async ({ page }) => {
    await page.clock.install();
    await start(page);
    await expect(page.getByRole('heading', { name: 'Ein Blick in die App' })).toBeVisible();
    await expect(page.getByRole('tablist', { name: 'Ein Blick in die App' }).getByRole('tab')).toHaveText(REITER);
    await expect(reiter(page, 'Formate')).toHaveAttribute('aria-selected', 'true');
    await expect(tafel(page)).toContainText('RENNFORMATE');
    await expect(tafel(page).getByRole('heading', { name: 'Welches Rennen passt zu euch?' })).toBeVisible();
    await expect(tafel(page)).toContainText('Alle sechs Formate kannst du im Proberennen ausprobieren.');
    // die alte Navigation (Punkte, Zähler, „Weiter“) gibt es nicht doppelt daneben
    await expect(page.getByRole('button', { name: /Weiter|Von vorn|Ansicht \d von/ })).toHaveCount(0);
    await expect(page.getByText('1 / 5')).toHaveCount(0);
    // auch nach zwei Minuten steht dieselbe Vorschau da
    await page.clock.fastForward(120_000);
    await expect(reiter(page, 'Formate')).toHaveAttribute('aria-selected', 'true');

    const erwartet: Record<string, [string, string, string]> = {
      Zeiten: ['ZEITERFASSUNG', 'Zeiten erfassen. Direkt am Ziel.', 'Erfasse Runden und Zieleinläufe per Antippen, Startnummer oder QR-Scan.'],
      Wertung: ['WERTUNG', 'Den Rennstand im Blick.', 'AnyRace berechnet Zeiten, Runden und Platzierungen nach den Regeln eures Formats.'],
      Startnummern: ['STARTNUMMERN', 'Eure Namen. Eure Startnummern.', 'Drucke eure Startnummern mit Namen und QR-Code direkt aus der App.'],
      Urkunden: ['URKUNDEN', 'Ein Ergebnis zum Mitnehmen.', 'Drucke persönliche Urkunden mit den Ergebnissen eures Rennens.']
    };
    const hoehen = new Set<number>([Math.round((await tafel(page).boundingBox())!.height)]);
    for (const [name, [marke, titel, text]] of Object.entries(erwartet)) {
      await reiter(page, name).click();
      await expect(reiter(page, name)).toHaveAttribute('aria-selected', 'true');
      await expect(page.getByRole('tab', { selected: true })).toHaveCount(1);
      await expect(tafel(page)).toContainText(marke);
      await expect(tafel(page).getByRole('heading', { name: titel })).toBeVisible();
      await expect(tafel(page)).toContainText(text);
      // der gewählte Reiter ist ganz zu sehen, auch wenn die Leiste scrollt
      await expect(reiter(page, name)).toBeInViewport({ ratio: 0.99 });
      hoehen.add(Math.round((await tafel(page).boundingBox())!.height));
      await ohneSeitlichesScrollen(page);
    }
    // ruhig beim Wechsel: Die Karte ist bei allen fünf Vorschauen gleich hoch
    expect([...hoehen]).toHaveLength(1);
    // die Bilder sind Anschauung: nichts darin lässt sich bedienen
    for (const name of REITER) {
      await reiter(page, name).click();
      await expect(tafel(page).locator('button, a, input, [tabindex]')).toHaveCount(0);
    }
    await pruefeAnsicht(page);
  });

  test('die Vorschauen lassen sich mit der Tastatur wählen: Pfeiltasten, Pos1 und Ende', async ({ page }) => {
    await start(page);
    await reiter(page, 'Formate').focus();
    for (const [taste, name] of [['ArrowRight', 'Zeiten'], ['ArrowRight', 'Wertung'], ['ArrowLeft', 'Zeiten'], ['End', 'Urkunden'], ['ArrowRight', 'Formate'], ['ArrowLeft', 'Urkunden'], ['Home', 'Formate']] as const) {
      await page.keyboard.press(taste);
      await expect(reiter(page, name)).toBeFocused();
      await expect(reiter(page, name)).toHaveAttribute('aria-selected', 'true');
    }
    // mit der Tab-Taste: genau ein Reiter liegt im Weg, danach geht es zu den Hinweisen
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Sicherung laden' })).toBeFocused();
  });

  test('alle Vorschauen zeigen dasselbe Beispielrennen wie die Webseite: „Lauftreff-Abend“, Pace Up, sechs Personen', async ({ page }) => {
    await start(page);
    // Zeiten: Runde 3 läuft, Andi und Michi sind im Ziel
    await reiter(page, 'Zeiten').click();
    const zeiten = page.getByRole('img', { name: 'Beispielansicht: Zeiterfassung in Runde 3, zwei von sechs sind im Ziel' });
    await expect(zeiten).toContainText('Pace Up · Runde 3 von 3');
    await expect(zeiten).toContainText('2 von 6 im Ziel');
    await expect(zeiten.locator('.es-kachel b')).toHaveText(['02', '05', '06', '08', '14', '16']);
    await expect(zeiten.locator('.es-kachel.im-ziel')).toHaveText([/Andi.*04:12/, /Michi.*04:25/]);
    for (const weg of ['Antippen', 'Startnummer', 'QR-Scan']) await expect(zeiten.getByText(weg, { exact: true })).toBeVisible();
    // Wertung: Stand nach Runde 3 mit den Plätzen 1 bis 6 und Claras Strafe
    await reiter(page, 'Wertung').click();
    const wertung = page.getByRole('img', { name: 'Beispielansicht: Stand eines Pace-Up-Rennens nach Runde 3 mit den Plätzen 1 bis 6' });
    await expect(wertung).toContainText('Pace Up · Stand nach Runde 3');
    await expect(wertung.locator('.es-board-zeile .name b')).toHaveText(SECHS);
    await expect(wertung.locator('.es-board-zeile b.gesamt')).toHaveText(['12:51', '13:20', '13:44', '14:02', '14:31', '14:58']);
    await expect(wertung.locator('.es-board-zeile').filter({ hasText: 'Clara' })).toContainText('+0:07');
    await expect(wertung.getByText('+0:07')).toBeVisible();
    // nichts ist abgeschnitten: Jeder Name ist ganz zu lesen
    expect(await wertung.locator('.es-board-zeile .name b').evaluateAll(namen => namen.every(n => n.scrollWidth <= n.clientWidth))).toBe(true);
    // Startnummer: Lena mit der 06, wie auf der gedruckten Startnummer steht unter dem QR-Code nichts
    await reiter(page, 'Startnummern').click();
    const nummer = page.getByRole('img', { name: 'Beispielansicht: Startnummer 06 von Lena mit QR-Code' });
    await expect(nummer).toContainText('Lauftreff-Abend');
    await expect(nummer.locator('.es-nummer-links')).toHaveText('06Lena');
    // wie im Druck: das Datum steht unten rechts neben dem Format, nicht mehr im Band
    await expect(nummer.locator('.es-nummer-fuss span')).toHaveText(['Pace Up · 3 × 1 km', '04.12.2026']);
    await expect(nummer.locator('.es-nummer-band')).toHaveText('Lauftreff-Abend');
    await expect(nummer.locator('.es-nummer-rechts')).toHaveText('');
    await expect(nummer.locator('.es-nummer-qr svg')).toBeVisible();
    await expect(nummer.locator('.es-nummer-band .logo-bild img')).toHaveAttribute('alt', 'AnyRace');
    for (const angabe of ['A5 oder A4', 'QR-Code inklusive']) await expect(nummer.getByText(angabe, { exact: true })).toBeVisible();
    for (const weg of ['Auf jedem Drucker', 'A6', 'Eventfarbe', 'MUSTERMANN', 'IM ZIEL SCANNEN']) await expect(page.getByText(weg)).toHaveCount(0);
    // Urkunde: Andi, Platz 1, drei Runden
    await reiter(page, 'Urkunden').click();
    const urkunde = page.getByRole('img', { name: 'Beispielansicht: Urkunde von Andi mit Platz 1, drei Rundenzeiten und Wertung' });
    // dieselbe Vorlage wie im Druck: Rundenbalken mit der Veränderung zur Runde davor, Marke, Werte
    for (const text of ['Lauftreff-Abend', 'Urkunde für', 'Andi', 'Startnummer 05 · Pace Up', 'Deine 3 Runden', '4:26', '4:13', '−0:13', '4:12', '−0:01', 'Jede Runde schneller', 'keine Strafzeit', '1.', 'Gesamtwertung', '12:51', 'ohne Strafe', 'Runde 1 → 3', 'Freitag, 4. Dezember 2026 · 3 × 1 km']) await expect(urkunde).toContainText(text);
    await expect(urkunde.locator('.dr-ur-runde')).toHaveCount(3);
    // das Blatt hat das Seitenverhältnis von A4 quer
    const blatt = (await urkunde.locator('.es-urkunde').boundingBox())!;
    expect(Math.abs(blatt.width / blatt.height - 297 / 210)).toBeLessThan(0.02);
    // nirgends mehr das frühere Beispiel
    // (unter „Formate“ steht Last One Standing seit Teilpaket 3.1 als viertes Format, siehe nächster Test)
    for (const name of REITER) {
      await reiter(page, name).click();
      await expect(tafel(page)).not.toContainText(name === 'Formate' ? /Stadtlauf|München|Sebastian|raus/i : /Last One Standing|Stadtlauf|München|Sebastian|raus/i);
    }
  });

  test('Formate: Classic Race, Pace Up, Pace Race, Last One Standing, Schätzlauf und Spendenlauf; die Zeile „Bald dabei“ gibt es nicht mehr – nichts ist abgeschnitten', async ({ page }) => {
    await start(page);
    await reiter(page, 'Formate').click();
    const formate = page.getByRole('img', { name: 'Beispielansicht: die sechs Rennformate' });
    await expect(formate.locator('.es-format b')).toHaveText(['Classic Race', 'Pace Up', 'Pace Race', 'Last One Standing', 'Schätzlauf', 'Spendenlauf']);
    await expect(formate.locator('.es-format-text span')).toHaveText([
      'Eine feste Strecke, eine Rundenzahl oder möglichst viele Runden in einer vorgegebenen Zeit.',
      'Jede Runde schneller. Sonst kann eine Zeitstrafe dazukommen.',
      'Das Zeitlimit wird jede Runde kürzer. Wer es verpasst, scheidet aus.',
      'Jede Runde startet im festen Takt. Wer zu spät kommt, scheidet aus.',
      'Alle laufen ohne Uhr. Wer seiner eigenen Prognose am nächsten kommt, gewinnt.',
      'Jede Runde bringt Spenden. Am Ende steht die gemeinsame Summe.'
    ]);
    await expect(formate).toContainText('Alle sechs Formate kannst du im Proberennen ausprobieren.');
    await expect(page.locator('body')).not.toContainText(/Freie Zeitmessung|Bald dabei/);
    // seit 3.4 ist kein Format mehr nur angekündigt: sechs Zeilen mit Punkt, keine Zeile „Bald dabei“
    await expect(formate.locator('.es-formate-bald')).toHaveCount(0);
    await expect(formate.locator('.es-format')).toHaveCount(6);
    await expect(formate.locator('.es-format-punkt')).toHaveCount(6);
    // jede Zeile ist ganz zu sehen, nichts ist abgeschnitten
    const passt = await formate.locator('.es-format').evaluateAll(zeilen => zeilen.every(z => {
      const r = z.getBoundingClientRect(), t = z.querySelector('.es-format-text')!.getBoundingClientRect();
      return t.top >= r.top - 0.5 && t.bottom <= r.bottom + 0.5 && t.right <= r.right + 0.5;
    }));
    expect(passt).toBe(true);
    const bild = (await formate.boundingBox())!, schluss = (await formate.getByText('Alle sechs Formate').boundingBox())!;
    expect(schluss.y + schluss.height).toBeLessThanOrEqual(bild.y + bild.height + 0.5);
    // die Stoppuhr ist kein siebtes Rennformat: eine eigene Zeile zwischen den sechs und dem Schlusssatz, mit türkisem Punkt
    const auch = formate.locator('.es-formate-auch');
    await expect(auch).toHaveText('Auch dabei: die Stoppuhr. Zeiten nehmen ohne Wertung, zum Beispiel fürs Training.');
    expect(await auch.locator('.es-formate-auch-punkt').evaluate(e => getComputedStyle(e).backgroundColor)).toBe('rgb(111, 214, 224)');
    const [letzte, zeile] = [(await formate.locator('.es-format').last().boundingBox())!, (await auch.boundingBox())!];
    expect(zeile.y).toBeGreaterThanOrEqual(letzte.y + letzte.height - 0.5);
    expect(zeile.y + zeile.height).toBeLessThanOrEqual(schluss.y + 0.5);
  });

  test('die Vorschauen lassen sich mit dem Finger wischen: nach links weiter, nach rechts zurück', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'nur auf Geräten mit Touch');
    await start(page);
    const karte = page.locator('.es-karte');
    const gewaehlt = page.getByRole('tab', { selected: true });
    const wische = async (vonX: number, nachX: number, y = 200, nachY = y) => {
      await karte.dispatchEvent('touchstart', { touches: [{ identifier: 0, clientX: vonX, clientY: y }], changedTouches: [{ identifier: 0, clientX: vonX, clientY: y }] });
      await karte.dispatchEvent('touchend', { touches: [], changedTouches: [{ identifier: 0, clientX: nachX, clientY: nachY }] });
    };
    await expect(gewaehlt).toHaveText('Formate');
    await wische(180, 300);          // am Anfang ist Schluss: kein Sprung ans Ende
    await expect(gewaehlt).toHaveText('Formate');
    await wische(300, 180);
    await expect(gewaehlt).toHaveText('Zeiten');
    await expect(page.getByText('Pace Up · Runde 3 von 3')).toBeVisible();
    await wische(300, 180);
    await wische(300, 180);
    await expect(gewaehlt).toHaveText('Startnummern');
    await expect(gewaehlt).toBeInViewport({ ratio: 0.99 }); // die Leiste ist mitgewandert
    await wische(180, 300);
    await expect(gewaehlt).toHaveText('Wertung');
    await wische(200, 215);          // zu kurz: kein Wischen
    await wische(200, 250, 200, 420); // senkrecht: Scrollen, kein Wischen
    await expect(gewaehlt).toHaveText('Wertung');
    // am Ende ist Schluss: kein Sprung zurück zum Anfang
    for (let i = 0; i < 4; i++) await wische(300, 180);
    await expect(gewaehlt).toHaveText('Urkunden');
  });

  test('schmale Displays: Nur die Leiste der Bezeichnungen scrollt, nie die Seite – auch bei 320 px Breite', async ({ page }, info) => {
    test.skip(info.project.name !== 'Smartphone', 'nur am Smartphone');
    for (const breite of [390, 320]) {
      await page.setViewportSize({ width: breite, height: 760 });
      await start(page);
      const leiste = page.getByRole('tablist');
      expect(await leiste.evaluate(l => l.scrollWidth > l.clientWidth), breite + ' px: die Leiste ist breiter als der Bildschirm').toBe(true);
      for (const name of REITER) {
        await reiter(page, name).click();
        await expect(reiter(page, name)).toBeInViewport({ ratio: 0.99 });
        await ohneSeitlichesScrollen(page);
        // nichts ragt aus der Karte heraus
        expect(await tafel(page).evaluate(k => [...k.querySelectorAll('.es-bild > *, .es-karte-titel, .es-karte-text')].every(e => e.getBoundingClientRect().right <= k.getBoundingClientRect().right + 0.5)), `${breite} px, ${name}`).toBe(true);
      }
      // Formate: auch hier ist kein Text angeschnitten, die Zeile zum Proberennen steht ganz in der Karte
      await reiter(page, 'Formate').click();
      expect(await page.locator('.es-format').evaluateAll(zeilen => zeilen.every(z => {
        const r = z.getBoundingClientRect(), t = z.querySelector('.es-format-text')!.getBoundingClientRect();
        return t.top >= r.top - 0.5 && t.bottom <= r.bottom + 0.5;
      })), breite + ' px: die Texte der Formate sind ganz zu lesen').toBe(true);
      const bild = (await page.locator('.es-formate').boundingBox())!, schluss = (await page.locator('.es-formate-schluss').boundingBox())!;
      expect(schluss.y + schluss.height, breite + ' px: die Zeile zum Proberennen steht in der Karte').toBeLessThanOrEqual(bild.y + bild.height + 0.5);
      // die Zeile zur Stoppuhr steht ganz zwischen den sechs Formaten und dem Schlusssatz
      const [letzte, auch] = [(await page.locator('.es-format').last().boundingBox())!, (await page.locator('.es-formate-auch').boundingBox())!];
      expect(auch.y, breite + ' px: die Zeile zur Stoppuhr steht unter den Formaten').toBeGreaterThanOrEqual(letzte.y + letzte.height - 0.5);
      expect(auch.y + auch.height, breite + ' px: die Zeile zur Stoppuhr steht über dem Schlusssatz').toBeLessThanOrEqual(schluss.y + 0.5);
      await reiter(page, 'Wertung').click();
      expect(await page.locator('.es-board-zeile .name b').evaluateAll(namen => namen.every(n => n.scrollWidth <= n.clientWidth)), breite + ' px: jeder Name ist ganz zu lesen').toBe(true);
      await expect(page.getByText('+0:07')).toBeVisible();
      await pruefeAnsicht(page);
    }
  });

  test('Hinweise direkt unter dem Hauptbereich: Offline mit dem echten Stand, Speicherung mit „Sicherung laden“, dann Impressum und Datenschutz', async ({ page }) => {
    await start(page);
    const offline = page.locator('.es-offline'), speicher = page.locator('.es-speicher');
    await expect(offline).toContainText('Auch ohne Netz startklar.');
    await expect(offline).toContainText('Öffne die App vor eurem Rennen mit Internet. Sobald „Offline bereit“ erscheint, funktionieren Zeiterfassung und Auswertung auch ohne Netz.');
    await expect(offline).toContainText('Auf dem Home-Bildschirm ist AnyRace schneller zur Hand.');
    await expect(offline.getByRole('status')).toHaveText(/Offline bereit ✓|Wird für den Offline-Betrieb vorbereitet …/);
    await expect(speicher).toContainText('Auf diesem Gerät gespeichert.');
    await expect(speicher).toContainText('Deine Eingaben werden automatisch im Browser gespeichert. Für eine zusätzliche Kopie nutze „Sicherung speichern“ in der App.');
    await expect(page.getByText(/Kein Konto nötig|Für Rennen ohne Netz/)).toHaveCount(0);
    // Reihenfolge von oben nach unten: Hauptbereich, Hinweise, rechtliche Links – ohne große Leerfläche dazwischen
    const unten = async (l: ReturnType<typeof page.locator>) => { const b = (await l.boundingBox())!; return { oben: b.y, unten: b.y + b.height }; };
    const haupt = Math.max((await unten(page.locator('.es-links'))).unten, (await unten(page.locator('.es-rechts'))).unten);
    const o = await unten(offline), s = await unten(speicher), recht = await unten(page.getByRole('navigation', { name: 'Rechtliches' }));
    expect(Math.min(o.oben, s.oben) - haupt, 'Abstand zwischen Hauptbereich und Hinweisen').toBeGreaterThanOrEqual(28);
    expect(Math.min(o.oben, s.oben) - haupt, 'Abstand zwischen Hauptbereich und Hinweisen').toBeLessThanOrEqual(64);
    expect(recht.oben).toBeGreaterThanOrEqual(Math.max(o.unten, s.unten) - 14);
    expect(recht.oben - Math.max(o.unten, s.unten)).toBeLessThanOrEqual(20);
    // „Sicherung laden“ öffnet wie bisher die Dateiauswahl
    const auswahl = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Sicherung laden' }).click();
    await auswahl;
  });

  test('hoher Bildschirm: Die Hinweise bleiben direkt unter dem Hauptbereich, die freie Fläche liegt darunter', async ({ page }, info) => {
    test.skip(info.project.name !== 'Desktop', 'nur am Desktop');
    await page.setViewportSize({ width: 1440, height: 1500 });
    await start(page);
    const haupt = (await page.locator('.es-rechts').boundingBox())!, hinweis = (await page.locator('.es-offline').boundingBox())!;
    expect(hinweis.y - (haupt.y + haupt.height)).toBeLessThanOrEqual(64);
    expect(hinweis.y + hinweis.height).toBeLessThan(900);
    // der Inhalt ist in der Breite begrenzt und steht mittig
    const links = (await page.locator('.es-links').boundingBox())!, rechts = haupt;
    expect(rechts.x + rechts.width - links.x).toBeLessThanOrEqual(1180);
    expect(Math.abs(links.x - (1440 - (rechts.x + rechts.width)))).toBeLessThanOrEqual(1);
    expect(links.width / (rechts.x + rechts.width - links.x)).toBeCloseTo(0.44, 1);
    expect(rechts.width / (rechts.x + rechts.width - links.x)).toBeCloseTo(0.5, 1);
  });

  test('Sonnenmodus: heller Grund, dunkle Schrift, die gewählte Vorschau bleibt erkennbar', async ({ page }) => {
    await start(page);
    await page.evaluate(() => document.documentElement.setAttribute('data-thema', 'sonne'));
    const hellig = (rgb: string) => { const [r, g, b] = rgb.match(/[\d.]+/g)!.map(Number); return (0.299 * r! + 0.587 * g! + 0.114 * b!) / 255; };
    const farben = await page.evaluate(() => {
      const f = (wahl: string, was: 'color' | 'backgroundColor' | 'borderTopColor') => getComputedStyle(document.querySelector(wahl)!)[was];
      return { grund: f('.es', 'backgroundColor'), titel: f('.es-titel', 'color'), text: f('.es-text', 'color'), karte: f('.es-karte', 'backgroundColor'), gewaehlt: f('.es-reiter[aria-selected=true]', 'borderTopColor'), anderer: f('.es-reiter[aria-selected=false]', 'borderTopColor'), hinweis: f('.es-hinweis p', 'color') };
    });
    expect(hellig(farben.grund)).toBeGreaterThan(0.85);
    expect(hellig(farben.karte)).toBeGreaterThan(0.85);
    for (const schrift of [farben.titel, farben.text, farben.hinweis]) expect(hellig(schrift)).toBeLessThan(0.35);
    expect(farben.gewaehlt).not.toBe(farben.anderer);
    await pruefeAnsicht(page);
  });

  test('der Offline-Status steht da: erst „wird vorbereitet“, dann „Offline bereit“', async ({ page }) => {
    await start(page);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await expect(page.getByRole('status').filter({ hasText: 'Offline bereit' })).toBeVisible();
  });

  test('das Proberennen wird angeboten; nichts ist gesperrt oder kostenpflichtig', async ({ page }) => {
    await start(page);
    await expect(page.getByRole('button', { name: 'Proberennen starten' })).toBeVisible();
    for (const name of ['PRO', 'Upgrade']) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
  });
});

test.describe('Event anlegen im Assistenten', () => {
  test('der einfachste Fall braucht keine Einstellung: viermal weiter, fertig', async ({ page }) => {
    await start(page);
    await legeEventAn(page);
    await zuMeineEvents(page);
    await expect(karte(page, 'Mein Event')).toContainText('Classic Race');
    await expect(karte(page, 'Mein Event')).toContainText('noch keine Teilnehmer');
  });

  test('Schritt 1: nur die Formate der Beta, Titel „Welches Wettkampfformat?“, kein Start aus Vorlage', async ({ page }) => {
    await start(page);
    await page.getByRole('link', { name: 'Event anlegen' }).click();
    await expect(page.getByRole('heading', { name: 'Welches Wettkampfformat?' })).toBeVisible();
    await expect(page.getByRole('radio')).toHaveCount(7); // Classic Race, Pace Up, Pace Race, Last One Standing (seit 3.1), Schätzlauf (seit 3.3), Spendenlauf (seit 3.4), Stoppuhr (seit 3.5)
    await expect(page.getByRole('radio', { name: /Classic Race/ })).toBeChecked();
    await page.getByRole('radio', { name: /Pace Up/ }).click();
    await expect(page.locator('.assistent-hinweis')).toHaveText('Gewählt: Pace Up'); // am Smartphone ausgeblendet
    await expect(page.getByText('Aus Vorlage starten')).toHaveCount(0);
    // Seit 3.4 sind alle sechs Formate wählbar: Die Kachel „Weitere Wettkampfformate folgen“ gibt es nicht mehr
    await expect(page.getByText('Weitere Wettkampfformate folgen')).toHaveCount(0);
    await expect(page.locator('.formatwahl-folgen')).toHaveCount(0);
    await pruefeAnsicht(page);
  });

  test('„Regeln“ auf jeder Formatkachel öffnet „So funktioniert’s“; „Dieses Format wählen“ wählt es', async ({ page }) => {
    await start(page);
    await page.getByRole('link', { name: 'Event anlegen' }).click();
    await page.getByRole('button', { name: 'Regeln zu Pace Up' }).click();
    const fenster = page.getByRole('dialog', { name: 'Pace Up' });
    await expect(fenster).toContainText('So funktioniert’s');
    await expect(fenster).toContainText('Kinder und Erwachsene werden getrennt verglichen.');
    // der Unterschied zu Pace Race steht an erster Stelle; der Präzisionspreis ist immer dabei; letzte Zeile „Nicht verwechseln mit“
    await expect(page.getByRole('radio', { name: /Pace Up/ })).toContainText('Jede Runde schneller als deine eigene letzte – sonst gibt’s Strafzeit.');
    await expect(page.getByRole('radio', { name: /Pace Up/ })).toContainText('Gegen dich selbst · gemischte Gruppen · Klassiker');
    await expect(fenster).toContainText('Jeder läuft gegen die eigene Vorrunde: Jede Runde muss schneller sein als die davor. Ausscheiden kann niemand, alle kommen gemeinsam ins Ziel.');
    await expect(fenster.locator('dt')).toHaveText(['Ablauf', 'Strafzeit', 'Wertung', 'Präzisionspreis', 'Gut für', 'Nicht verwechseln mit']);
    await expect(fenster).toContainText('Eine zweite Wertung neben dem Sieg: Wer jede Runde schneller wird und sich das Rennen dabei am gleichmäßigsten einteilt, gewinnt den Präzisionspreis. Strafzeiten spielen dafür keine Rolle.');
    await expect(fenster).toContainText('Gemischte Gruppen: Weil jeder gegen sich selbst läuft, hat auch die langsamste Person echte Siegchancen.');
    await expect(fenster).toContainText('Pace Race. Dort gilt ein gemeinsames Limit, und wer es nicht schafft, scheidet aus. Bei Pace Up kostet eine langsame Runde nur Zeit.');
    await expect(page.getByRole('radio', { name: /Classic Race/ })).toBeChecked(); // Ansehen wählt noch nichts
    await pruefeAnsicht(page);
    await fenster.getByRole('button', { name: 'Dieses Format wählen' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('radio', { name: /Pace Up/ })).toBeChecked();

    await page.getByRole('button', { name: 'Regeln zu Classic Race' }).click();
    await expect(page.getByRole('dialog', { name: 'Classic Race' })).toContainText('Feste Rundenzahl');
    await expect(page.getByRole('dialog', { name: 'Classic Race' })).not.toContainText('Nicht verwechseln mit'); // nur bei Pace Up und Pace Race
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('radio', { name: /Pace Up/ })).toBeChecked();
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
    // Optionen: Der Präzisionspreis ist immer dabei – kein Schalter, dafür eine feste Zeile
    await page.getByRole('button', { name: /^Optionen/ }).click();
    const optionen = page.getByRole('dialog', { name: 'Optionen' });
    await expect(optionen.getByRole('switch', { name: 'Vorläufiger Platz während der Runde' })).toBeVisible();
    await expect(optionen.getByRole('switch', { name: /Präzision/ })).toHaveCount(0);
    await expect(optionen.locator('.sr-info')).toHaveText([/Präzisionspreis\s*zweite Wertung, immer dabei/, /Bei Gleichstand/]);
    await pruefeAnsicht(page);
    await page.keyboard.press('Escape');
    await expect(optionen).toHaveCount(0);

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
    await expect(page.getByText('Einladung teilen')).toHaveCount(0); // kommt später
    await expect(page.getByRole('link', { name: /Startnummern drucken/ })).toBeVisible();
    await pruefeAnsicht(page);

    await zuMeineEvents(page);
    await expect(karte(page, 'Lauftreff-Abend')).toContainText('3 Teilnehmer');
    await expect(page.getByRole('region', { name: 'Lauftreff-Abend' })).toContainText('4 × 2,19 km');
    await expect(page.getByRole('region', { name: 'Lauftreff-Abend' })).toContainText('3 · davon 1 Kind');
    await pruefeAnsicht(page);
  });

  test('Classic Race: drei Wertungsarten; die Eingaben bleiben nach dem Neuladen', async ({ page }) => {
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

    await neuLaden(page);
    await expect(page.getByLabel('Eventname')).toHaveValue('Vereinsmeisterschaft');
    await expect(page.getByRole('radio', { name: 'Feste Zeit' })).toBeChecked();
    await expect(page.getByRole('textbox', { name: 'Laufzeit' })).toHaveValue('35');
  });

  test('Optionen: nur was zum Format passt; Änderungen gelten für dieses Event und bleiben gespeichert', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Sprinttag', { bis: 2 });
    // dieselbe Anleitung wie auf der Formatkachel, hier nur zum Nachlesen: kein Knopf neben dem Titel, sondern ein
    // unterstrichener Textlink rechts in „Dein Rennen“, am Ende des Textes – nicht mehr im Erklärungstext links
    await expect(page.getByRole('button', { name: 'Regeln zu Classic Race' })).toHaveCount(0);
    const link = page.getByRole('button', { name: 'Regeln anzeigen' });
    // (seit 3.4b steht darunter eine zweite Auswahl mit eigenem Erklärungstext: „Wie wird gestartet?“)
    await expect(page.locator('.sr-wahl-text').first()).toHaveText('Eine Distanz von Start bis Ziel. Jede Person wird im Ziel einmal erfasst. Wer zuerst ankommt, gewinnt.');
    await expect(page.locator('.sr-wahl-text').nth(1)).toHaveText('Ein Start für alle, eine Uhr.');
    await expect(page.locator('.sr-links').getByRole('button', { name: 'Regeln anzeigen' })).toHaveCount(0);
    await expect(page.locator('.sr-regel > :last-child')).toHaveText('Regeln anzeigen');
    expect(await link.evaluate(el => getComputedStyle(el).textDecorationLine)).toBe('underline');
    await pruefeAnsicht(page); // Tippfläche mindestens 44 px hoch
    await link.click();
    await expect(page.getByRole('dialog', { name: 'Classic Race' })).toContainText('Eine Distanz von Start bis Ziel');
    await expect(page.getByRole('button', { name: 'Dieses Format wählen' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /^Optionen/ }).click();
    const fenster = page.getByRole('dialog');
    await expect(fenster.getByRole('switch', { name: 'Bluetooth-Scanner' })).not.toBeChecked(); // standardmäßig aus
    await fenster.getByRole('switch', { name: 'Bluetooth-Scanner' }).click();
    await expect(fenster.getByRole('switch', { name: 'Bluetooth-Scanner' })).toBeChecked();
    await expect(fenster.getByRole('switch', { name: 'Start-Countdown' })).toBeChecked();
    await expect(fenster.getByRole('switch', { name: 'Hinweis bei zu schnellen Zeiten' })).toBeChecked();
    // Eine Strecke mit einmaligem Zieleinlauf: keine Scansperre, keine Glocke, kein Check-in (kommt später)
    // ein Schalter statt zwei: Scansperre und Sicherheitsnachfrage heißen zusammen „Hinweis bei zu schnellen Zeiten“
    for (const name of ['Scansperre bei zu frühen Runden', 'Sicherheitsnachfrage', 'Glocke zur letzten Runde', 'Check-in vor dem Start', 'Präzisionswertung']) await expect(fenster.getByRole('switch', { name })).toHaveCount(0);
    // Gleichstand wählbar: voreingestellt „Plätze fortlaufend“ (seit Teilpaket 2.17), auf Wunsch „übersprungen“
    // einzeilig: links „Bei Gleichstand“, rechts der Wert; Antippen öffnet ein kleines Auswahlmenü
    await fenster.getByRole('button', { name: 'Bei Gleichstand: 1, 1, 2' }).click();
    const menue = fenster.getByRole('listbox', { name: 'Bei Gleichstand' });
    await expect(menue.getByRole('option', { name: '1, 1, 2 · Plätze fortlaufend' })).toHaveAttribute('aria-selected', 'true');
    await pruefeAnsicht(page);
    await page.keyboard.press('Escape'); // schließt nur das Menü
    await expect(menue).toHaveCount(0);
    await expect(fenster).toBeVisible();
    await fenster.getByRole('button', { name: 'Bei Gleichstand: 1, 1, 2' }).click();
    await menue.getByRole('option', { name: '1, 1, 3 · nächster Platz wird übersprungen' }).click();
    await expect(menue).toHaveCount(0);
    await expect(fenster.getByRole('button', { name: 'Bei Gleichstand: 1, 1, 3' })).toBeVisible();
    await fenster.getByRole('switch', { name: 'Töne' }).click();
    await expect(fenster.getByRole('switch', { name: 'Töne' })).not.toBeChecked();
    await pruefeAnsicht(page);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.getByRole('radio', { name: 'Feste Rundenzahl' }).click();
    await page.getByRole('button', { name: /^Optionen/ }).click();
    await expect(page.getByRole('dialog').getByRole('switch', { name: 'Glocke zur letzten Runde' })).toBeChecked();

    await neuLaden(page);
    await page.getByRole('button', { name: /^Optionen/ }).click();
    await expect(page.getByRole('dialog').getByRole('switch', { name: 'Töne' })).not.toBeChecked();
    await expect(page.getByRole('dialog').getByRole('switch', { name: 'Bluetooth-Scanner' })).toBeChecked();
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Bei Gleichstand: 1, 1, 3' })).toBeVisible();
  });

  test('Eventname: „Mein Event“ ist nur der Vorschlag im leeren Feld; bleibt es leer, heißt das Event so', async ({ page }) => {
    await start(page);
    await legeEventAn(page, undefined, { bis: 2 });
    // nichts zu löschen: Das Feld ist leer und zeigt den Vorschlag grau
    await expect(page.getByLabel('Eventname')).toHaveValue('');
    await expect(page.getByLabel('Eventname')).toHaveAttribute('placeholder', 'Mein Event');
    await page.getByLabel('Eventname').fill('Lauftreff-Abend');
    await page.getByLabel('Eventname').blur();
    await expect(page.getByLabel('Eventname')).toHaveValue('Lauftreff-Abend');
    await page.getByLabel('Eventname').fill('   ');
    await page.getByLabel('Eventname').blur();
    await expect(page.getByLabel('Eventname')).toHaveValue('');
    await zuMeineEvents(page);
    await expect(karte(page, 'Mein Event')).toBeVisible();
  });

  test('Format ändern führt zurück zu Schritt 1 und legt kein zweites Event an', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { bis: 2 });
    await page.getByRole('link', { name: 'Format ändern' }).click();
    await expect(page.getByRole('radio', { name: /Classic Race/ })).toBeChecked();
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
    await expect(page.getByRole('link', { name: 'Vorbereitung fortsetzen', exact: true })).toBeVisible(); // der passende Knopf am nächsten Event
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
    // seit Teilpaket 3.2 gehören Geschlecht und Wertungsgruppe dazu (eigene Tests in wertungsgruppen.spec.ts)
    for (const name of ['Geschlecht von Kim', 'Wertungsgruppe von Kim']) await expect(page.getByLabel(name, { exact: true })).toBeVisible();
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

    await neuLaden(page);
    await expect(zeilen(page).nth(1)).toContainText('Ben');
    await expect(page.getByRole('switch', { name: 'Startnummern beim Verschieben anpassen' })).not.toBeChecked();
  });

  test('entfernen; lange Listen scrollen in ihrem eigenen Bereich, ab 15 Personen mit Suche', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna', 'Ben'], bis: 3 });
    await page.getByRole('button', { name: 'Anna entfernen' }).click();
    await expect(zeilen(page)).toHaveCount(1);
    await page.getByRole('button', { name: 'Mehrere hinzufügen' }).click();
    await page.getByRole('dialog').getByLabel('Namensliste').fill(Array.from({ length: 9 }, (_, i) => 'Person ' + (i + 1)).join('\n'));
    await page.getByRole('dialog').getByRole('button', { name: '9 Teilnehmer hinzufügen' }).click();
    await expect(page.getByText('10 Teilnehmer', { exact: true })).toBeVisible();
    await neuLaden(page);
    await expect(zeilen(page)).toHaveCount(10); // nichts ist eingeklappt
    await expect(page.getByLabel('Name oder Nummer suchen')).toHaveCount(0); // bei kurzen Listen keine Suche
    await page.getByRole('button', { name: 'Mehrere hinzufügen' }).click();
    await page.getByRole('dialog').getByLabel('Namensliste').fill(Array.from({ length: 14 }, (_, i) => 'Gast ' + (i + 1)).join('\n'));
    await page.getByRole('dialog').getByRole('button', { name: '14 Teilnehmer hinzufügen' }).click();
    await expect(page.getByText('24 Teilnehmer', { exact: true })).toBeVisible();
    // Die Liste scrollt in ihrem eigenen Bereich: Die Eingabezeile und „Weiter“ bleiben erreichbar
    const liste = page.getByRole('list', { name: 'Teilnehmerliste' });
    expect(await liste.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
    await expect(nameFeld(page)).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Weiter: Testlauf' })).toBeInViewport();
    await trageEin(page, 'Zoe');
    await expect(zeilen(page).filter({ hasText: 'Zoe' })).toBeInViewport(); // die neue Person ist zu sehen
    // Suche nach Name oder Nummer
    const nummer = (await zeilen(page).filter({ hasText: 'Zoe' }).locator('.tn-nr').innerText()).trim();
    await page.getByLabel('Name oder Nummer suchen').fill('gast 1');
    await expect(zeilen(page)).toHaveCount(6); // Gast 1 und Gast 10 bis 14
    await page.getByLabel('Name oder Nummer suchen').fill(nummer);
    await expect(zeilen(page).filter({ hasText: 'Zoe' })).toHaveCount(1);
    await page.getByLabel('Name oder Nummer suchen').fill('xyz');
    await expect(page.getByText('Niemand gefunden.')).toBeVisible();
    await page.getByLabel('Name oder Nummer suchen').fill('');
    await expect(zeilen(page)).toHaveCount(25);
    await pruefeAnsicht(page);
  });
});

test.describe('Testlauf', () => {
  test('Töne und Zieleingabe lassen sich ausprobieren, dazu der Hinweis „Gerät vorbereiten“; nichts davon ist Pflicht', async ({ page }) => {
    await merkeToene(page);
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna'], bis: 4 });
    await expect(page.getByText('Bis zum Start lässt sich alles noch ändern. Danach bleiben Nachmeldungen, Korrekturen und unkritische Einstellungen möglich.')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Prüfungen' }).getByRole('listitem')).toHaveCount(3);
    await page.getByRole('button', { name: 'Probe-Läufer mit Startnummer 16 antippen' }).click();
    // nur Antippen (Rückmeldungen nach Prüfpunkt C): kurzer Bestätigungston und Haken, keine Nummerneingabe
    await expect(page.getByText('Probe-Läufer erfasst – genau so geht es im Rennen.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Probe-Läufer mit Startnummer 16 antippen' })).toContainText('✓ im Ziel');
    expect(await toene(page)).toEqual(['ziel']);
    await toeneLeeren(page);
    await expect(page.getByRole('list', { name: 'Prüfungen' }).getByRole('listitem').filter({ hasText: 'Zieleingabe testen' })).toContainText('(erledigt)');
    await expect(page.getByLabel('Startnummer des Probe-Läufers')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Im Ziel', exact: true })).toHaveCount(0);
    await expect(page.getByRole('list', { name: 'Prüfungen' }).getByRole('listitem').filter({ hasText: 'Gerät vorbereiten' })).toHaveCount(1);
    await expect(page.getByText(/iPad/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Anleitung' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Gerät vorbereiten' })).toContainText('Auf iPad und iPhone: Einstellungen des Geräts öffnen, dann „Anzeige & Helligkeit“ → „Automatische Sperre“ → „Nie“.');
    await page.getByRole('button', { name: 'Verstanden' }).click();
    await expect(page.getByText('Anleitung gelesen · Automatische Sperre aus, Akku über 50 %')).toBeVisible(); // abgehakt
    await expect(page.getByRole('list', { name: 'Prüfungen' }).locator('.erledigt')).toHaveCount(2);
    // Töne testen: Countdown (3, 2, 1) und Startsignal
    await page.getByRole('button', { name: '▶ Abspielen' }).click();
    await expect(page.getByText('Countdown und Startsignal gehört')).toBeVisible();
    expect(await toene(page)).toEqual(['countdown', 'countdown', 'countdown', 'start']);
    for (const name of ['Kamera testen', 'Testlauf starten', 'Testlauf im Zeitraffer', 'QR-Codes drucken', 'Internet']) await expect(page.getByText(name)).toHaveCount(0);
    await pruefeAnsicht(page);
  });

  test('der Bluetooth-Scanner ist standardmäßig aus: keine Prüfung, und die App hört nicht auf Scans', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna'], bis: 4 });
    await expect(page.getByText('Bluetooth-Scanner testen')).toHaveCount(0);
    await scanne(page, 'AR001');
    await expect(page.getByText(/Zuletzt gescannt/)).toHaveCount(0);
  });

  test('für das Event eingeschaltet: Die Scanner-Prüfung erscheint und erkennt die Startnummer', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna'] });
    await zumEvent(page, 'Lauftreff-Abend');
    const scanner = page.getByRole('button', { name: 'Bluetooth-Scanner', exact: true });
    await expect(scanner).toHaveAttribute('aria-pressed', 'false');
    await scanner.click();
    await expect(scanner).toHaveAttribute('aria-pressed', 'true');
    await page.goto(page.url().replace(/#.*/, '') + page.url().match(/#\/event\/[^/]+/)![0] + '/anlegen/4');
    await expect(page.getByText('Bluetooth-Scanner testen')).toBeVisible();
    // Der Bluetooth-Scanner tippt wie eine Tastatur: Code der Startnummer und Enter
    await scanne(page, 'AR001');
    await expect(page.getByText('Zuletzt gescannt: AR001 · Startnummer 1 · Anna')).toBeVisible();
    await pruefeAnsicht(page);

    // „Test-QR-Code zeigen“: großer Code zum Abscannen vom Bildschirm – ein eigener Testcode, der nie als Teilnehmer zählt
    await page.getByRole('button', { name: 'Test-QR-Code zeigen' }).click();
    const fenster = page.getByRole('alertdialog', { name: 'Test-QR-Code' });
    await expect(fenster.getByRole('img', { name: 'Test-QR-Code für den Scanner' })).toBeVisible();
    await expect(fenster).toContainText('zählt nie als Teilnehmer');
    expect((await fenster.getByRole('img').boundingBox())!.width).toBeGreaterThanOrEqual(240);
    await pruefeAnsicht(page);
    await scanne(page, 'ARTEST');
    await expect(fenster).toHaveCount(0); // gelesen: Das Fenster schließt sich
    await expect(page.getByText('Test-QR-Code gelesen – der Scanner funktioniert.')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Prüfungen' }).getByRole('listitem').filter({ hasText: 'Bluetooth-Scanner testen' })).toHaveClass(/erledigt/);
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
    await page.getByLabel('Ort (für Urkunden)').fill('Sportplatz');
    await page.getByLabel('Ort (für Urkunden)').blur();
    await page.getByRole('radio', { name: 'Pace Up', exact: true }).click();
    await expect(page.getByText('Jede Runde schneller als deine eigene letzte – sonst gibt’s Strafzeit.')).toBeVisible();

    await neuLaden(page);
    await expect(page.getByLabel('Eventname')).toHaveValue('Lauftreff im Park');
    await expect(page.getByLabel('Ort (für Urkunden)')).toHaveValue('Sportplatz');
    await expect(page.getByRole('radio', { name: 'Pace Up', exact: true })).toBeChecked();
    const liste = page.getByRole('list', { name: 'Teilnehmerliste' }).getByRole('listitem');
    await expect(liste).toHaveCount(1);
    await expect(liste.getByRole('textbox', { name: 'Name von Ben' })).toHaveValue('Ben');
    await pruefeAnsicht(page);
  });

  test('Event löschen nur nach Rückfrage', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Probelauf', { teilnehmer: ['Anna'] });
    await zumEvent(page, 'Probelauf');
    await page.getByRole('button', { name: /^Event löschen/ }).click();
    const frage = page.getByRole('alertdialog', { name: 'Event löschen?' });
    await expect(frage).toContainText('„Probelauf“ wird mit allen Teilnehmern, Zeiten und Ergebnissen von diesem Gerät gelöscht.');
    await expect(frage).toContainText('Das lässt sich nicht rückgängig machen.');
    await expect(frage.getByRole('button', { name: 'Sicherung speichern' })).toBeVisible();
    await pruefeAnsicht(page);
    await frage.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(page.getByLabel('Eventname')).toHaveValue('Probelauf');
    await page.getByRole('button', { name: /^Event löschen/ }).click();
    await frage.getByRole('button', { name: 'Event löschen', exact: true }).click();
    await expect(page.getByText('„Probelauf“ wurde gelöscht')).toBeVisible();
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
    await expect(page.getByRole('heading', { name: 'Drucken & Teilen' })).toBeVisible();
    for (const name of ['PRO', 'Upgrade', 'Einladung teilen', 'Einladung ›', 'QR-Karten', 'QR-Karten & Etiketten ›', 'Logo & Farbe', 'Als Vorlage speichern', 'Check-in vor dem Start', 'Vorname und Nachname getrennt', 'Zeitauflösung', 'Konto', 'Abo']) {
      await expect(page.getByText(name, { exact: true })).toHaveCount(0);
    }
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
    await page.getByRole('link', { name: 'App-Einstellungen' }).click();
    await page.getByRole('switch', { name: 'Sonnenmodus' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-thema', 'sonne');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(250, 250, 248)'); // #FAFAF8, Papierweiß seit 2.15
    await pruefeAnsicht(page);
    await neuLaden(page);
    await expect(page.getByRole('switch', { name: 'Sonnenmodus' })).toBeChecked();
    await expect(page.locator('html')).toHaveAttribute('data-thema', 'sonne');
    await page.getByRole('link', { name: 'Zurück zu „Meine Events“' }).click();
    await pruefeAnsicht(page);
  });

  test('Sicherung speichern, auf einem anderen Gerät laden; vorhandenes Event nur nach Rückfrage ersetzen', async ({ page, browser }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { format: 'Pace Up', teilnehmer: ['Anna', { name: 'Kim', kind: true }] });
    await zumEvent(page, 'Lauftreff-Abend');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Sicherung speichern' }).click()]);
    expect(download.suggestedFilename()).toMatch(/^anyrace-sicherung-lauftreff-abend-\d{4}-\d{2}-\d{2}\.json$/);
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

    // dieselbe Sicherung noch einmal (jetzt über die App-Einstellungen): erst Rückfrage
    await p2.getByRole('link', { name: 'App-Einstellungen' }).click();
    await expect(p2.getByRole('button', { name: 'Sicherung laden' })).toBeVisible();
    await p2.locator('input[type=file]').setInputFiles(pfad);
    const frage = p2.getByRole('alertdialog', { name: 'Vorhandenen Stand ersetzen?' });
    await expect(frage).toContainText('„Lauftreff-Abend“ gibt es auf diesem Gerät schon.');
    await frage.getByRole('button', { name: 'Vorhandenen Stand ersetzen' }).click();
    const ergebnis = p2.getByRole('alertdialog', { name: 'Sicherung geladen' });
    await expect(ergebnis).toContainText('Ersetzt durch den Stand der Sicherung: „Lauftreff-Abend“');
    await ergebnis.getByRole('button', { name: 'Fertig' }).click();
    await p2.getByRole('link', { name: 'Zurück zu „Meine Events“' }).click();
    await expect(p2.locator('.me-karte')).toHaveCount(1);
    await anderesGeraet.close();
  });

  test('eine fremde oder beschädigte Datei wird abgelehnt, nichts ändert sich', async ({ page }) => {
    await start(page);
    const datei = (name: string, text: string) => ({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
    await page.locator('input[type=file]').setInputFiles(datei('urlaub.json', 'kein Backup'));
    await expect(page.getByText('Diese Datei lässt sich nicht lesen.')).toBeVisible();
    await page.locator('input[type=file]').setInputFiles(datei('alt.json', JSON.stringify({ schema: 1, settings: {}, participants: [], race: { rounds: [], dnf: {} } })));
    await expect(page.getByText('Diese Datei ist keine Sicherung von AnyRace.')).toBeVisible();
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
    await neuLaden(page);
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
    expect(manifest).toMatchObject({ name: 'AnyRace', short_name: 'AnyRace', display: 'standalone', lang: 'de', background_color: '#0B0B0C' });
    expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(['192x192', '512x512', '512x512']);
    await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
  });
});

test.describe('Design-Bausteine', () => {
  test('die Seite zeigt alle Bausteine in beiden Farbmodi, ohne seitliches Scrollen', async ({ page }) => {
    await page.goto('/#/bausteine');
    await expect(page.getByRole('heading', { name: 'AnyRace Stil' })).toBeVisible();
    await pruefeAnsicht(page);
    await page.getByRole('button', { name: 'Sonnenmodus einschalten' }).click();
    await ohneSeitlichesScrollen(page);
    // seit 2.15 hell wie dunkel dasselbe Orange
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--akzent').trim().toUpperCase())).toBe('#FF5A2C');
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

test.describe('Teilnehmernamen direkt in der Zeile ändern', () => {
  test('Assistent: Ein Tipp auf den Namen macht ihn zum Feld; Enter speichert, Escape verwirft, leer wird nicht übernommen', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff', { teilnehmer: ['Anna', 'Bne', 'Cleo'], bis: 3 });
    await page.getByRole('button', { name: 'Bne: Name ändern' }).click();
    const feld = page.getByRole('textbox', { name: 'Name von Bne' });
    await expect(feld).toBeFocused();
    await expect(feld).toHaveValue('Bne');
    await pruefeAnsicht(page);
    await feld.fill('Ben Müller');
    await feld.press('Enter');
    await expect(zeilen(page).nth(1)).toContainText('Ben Müller');
    await expect(zeilen(page).nth(1)).toContainText('02'); // die Startnummer bleibt

    // Escape verwirft
    await page.getByRole('button', { name: 'Cleo: Name ändern' }).click();
    await page.getByRole('textbox', { name: 'Name von Cleo' }).fill('Falsch');
    await page.getByRole('textbox', { name: 'Name von Cleo' }).press('Escape');
    await expect(zeilen(page).nth(2)).toContainText('Cleo');
    // ein leerer Name wird nicht übernommen; ein Tipp daneben speichert
    await page.getByRole('button', { name: 'Anna: Name ändern' }).click();
    await page.getByRole('textbox', { name: 'Name von Anna' }).fill('   ');
    await nameFeld(page).click();
    await expect(zeilen(page).nth(0)).toContainText('Anna');
    await page.getByRole('button', { name: 'Anna: Name ändern' }).click();
    await page.getByRole('textbox', { name: 'Name von Anna' }).fill('Anna-Lena');
    await nameFeld(page).click();
    await expect(zeilen(page).nth(0)).toContainText('Anna-Lena');

    await neuLaden(page);
    await expect(zeilen(page)).toContainText(['Anna-Lena', 'Ben Müller', 'Cleo']);
  });

  test('Einstellungen: Der Name lässt sich auch während des Rennens ändern und steht danach in Race Control', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Bne'] });
    await starten(page);
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
    await page.getByRole('textbox', { name: 'Name von Bne' }).fill('Ben');
    await page.getByRole('textbox', { name: 'Name von Bne' }).press('Enter');
    await expect(page.getByRole('textbox', { name: 'Name von Ben' })).toHaveValue('Ben');
    await pruefeAnsicht(page);
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Race Control' }).click();
    await kachel(page, 'Ben').click();
    await expect(kachel(page, 'Ben')).toContainText('✓');
  });

  test('Assistent: Die Liste reicht bis zur unteren Leiste, bevor sie scrollt', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Lauftreff', { bis: 3 });
    for (let i = 1; i <= 14; i++) await trageEin(page, 'Person ' + i);
    const luecke = await page.evaluate(() => {
      const unten = document.querySelector('.tn-liste')!.getBoundingClientRect().bottom + window.scrollY;
      const fuss = document.querySelector('.assistent-fuss')!.getBoundingClientRect();
      const zeilen = document.querySelector('.tn-zeilen')!;
      return { frei: window.innerHeight - fuss.height - unten, scrollt: zeilen.scrollHeight > zeilen.clientHeight + 1 };
    });
    // Scrollt die Liste, bleibt darunter weniger als eine Zeile (51 px) frei.
    if (luecke.scrollt) expect(luecke.frei).toBeLessThan(51);
    expect(luecke.frei).toBeGreaterThanOrEqual(0);
  });
});

test.describe('Töne: Der Tonausgang wird sicher geweckt', () => {
  /** Tonausgang, der „läuft“ meldet, dessen Uhr aber steht – so hängt er auf dem iPad manchmal nach einem Wechsel der App. */
  const haengenderTon = (page: import('@playwright/test').Page) => page.addInitScript(() => {
    const w = window as unknown as { AudioContext: typeof AudioContext; __tonHaengt: boolean; __tonausgaenge: number };
    const Echt = w.AudioContext;
    w.__tonHaengt = true;
    w.__tonausgaenge = 0;
    w.AudioContext = class extends Echt {
      private haengt = w.__tonHaengt;
      constructor(o?: AudioContextOptions) { super(o); w.__tonausgaenge++; }
      override get currentTime() { return this.haengt ? 0 : super.currentTime; }
    };
  });
  const tonausgaenge = (page: import('@playwright/test').Page) => page.evaluate(() => (window as unknown as { __tonausgaenge: number }).__tonausgaenge);

  test('Testlauf: „Töne testen“ wird nur grün, wenn der Ton wirklich gestartet ist; der nächste Tipp öffnet den Tonausgang neu', async ({ page }) => {
    await haengenderTon(page);
    await start(page);
    await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna'], bis: 4 });
    const punkt = page.getByRole('list', { name: 'Prüfungen' }).getByRole('listitem').filter({ hasText: 'Töne testen' });
    await page.getByRole('button', { name: '▶ Abspielen' }).click();
    await expect(punkt).toContainText('Es kam kein Ton. Bitte noch einmal tippen');
    await expect(punkt).not.toHaveClass(/erledigt/);
    await expect(page.getByText('Countdown und Startsignal gehört')).toHaveCount(0);

    // Der hängende Tonausgang ist verworfen: Ohne die App neu zu öffnen, klappt es beim nächsten Tipp.
    await page.evaluate(() => { (window as unknown as { __tonHaengt: boolean }).__tonHaengt = false; });
    await page.getByRole('button', { name: '▶ Abspielen' }).click();
    await expect(page.getByText('Countdown und Startsignal gehört')).toBeVisible();
    await expect(punkt).toHaveClass(/erledigt/);
  });

  test('überall: Hängt der Tonausgang, wird er beim nächsten Tippen verworfen und neu geöffnet; ein gesunder bleibt', async ({ page }) => {
    await haengenderTon(page);
    await start(page);
    await page.mouse.click(5, 5);
    await page.waitForTimeout(400);
    await page.mouse.click(5, 5); // die Uhr des Tonausgangs stand: neu öffnen
    await expect.poll(() => tonausgaenge(page)).toBeGreaterThanOrEqual(2);

    await page.evaluate(() => { (window as unknown as { __tonHaengt: boolean }).__tonHaengt = false; });
    await page.waitForTimeout(400);
    await page.mouse.click(5, 5);
    const gesund = await tonausgaenge(page);
    for (let i = 0; i < 3; i++) { await page.waitForTimeout(400); await page.mouse.click(5, 5); }
    expect(await tonausgaenge(page)).toBe(gesund);
  });
});
