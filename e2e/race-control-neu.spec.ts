/*
  Race Control neu gestaltet (Teilpaket 2.9, design/AENDERUNGEN.md „Race Control neu gestaltet“; Screens
  RaceControlNeu, RaceControlNeuSonne, iPhoneRaceControlNeu). Neu sind Aufteilung, Größen und Gewichtung –
  Bedienung, Regeln und Texte bleiben und sind in den übrigen Dateien geprüft.
  Teil 1 · iPad und Desktop: Zeit-Kasten in einer Zeile, Suche und Filter in einer Zeile, Kacheln füllen die Fläche
  in drei Stufen, das Zieleingabe-Fenster endet über der unteren Leiste, die über die ganze Breite geht.
  Für alle Geräte: Keine Kachel wechselt während einer Runde ihren Platz.
  Teil 2 · Smartphone: ein ganzes Rennen je Format mit einer Hand.
  Teil 3 · Sonnenmodus, Pause von Pace Up und Pace Race in der neuen Form, beide Zieleingaben ausgeschaltet.
  Nur erfundene Namen. Wie es sich auf dem Gerät anfühlt (Daumen, Sonne, echter Zieleinlauf), zeigt nur der Gerätetest.
*/
import { test, expect } from './hilfen';
import type { Page } from '@playwright/test';
import { aktion, aktionsKnopf, bisRennenBereit, innerhalbDerRaender, mehr, pruefeAnsicht, rundenSetzen, setzeRaender, starten, uhr } from './hilfen';

const VORNAMEN = ['Anna', 'Ben', 'Cleo', 'Dana', 'Emil', 'Finn', 'Greta', 'Hanna', 'Ida', 'Jon', 'Kira', 'Lars', 'Mia', 'Nils', 'Ole', 'Pia', 'Rob', 'Sara', 'Tom', 'Uma', 'Vera', 'Willi', 'Xaver', 'Yara', 'Zoe', 'Arne', 'Bea', 'Caro', 'Dirk', 'Eva', 'Falk', 'Gesa', 'Hugo', 'Ines', 'Jule', 'Kai', 'Lea', 'Max', 'Nora', 'Otto'];
/** n erfundene, eindeutige Namen */
const namen = (n: number) => Array.from({ length: n }, (_, i) => (i < VORNAMEN.length ? VORNAMEN[i]! : `${VORNAMEN[i % VORNAMEN.length]} ${Math.floor(i / VORNAMEN.length) + 1}`));
const liste = (page: Page) => page.getByRole('list', { name: 'Läufer' });
/** die Kachel genau dieser Person (auch wenn es „Anna 2“ gibt) */
const kachel = (page: Page, name: string) => liste(page).locator('.rc-kachel').filter({ has: page.locator('.name').getByText(name, { exact: true }) });
const breit = (page: Page) => (page.viewportSize()?.width ?? 0) > 640;
const zeile = (page: Page, text: RegExp | string) => page.getByRole('region', { name: /Alle Zieleinläufe/ }).getByRole('button', { name: text });
const kasten = async (page: Page, wo: string) => (await page.locator(wo).first().boundingBox())!;
const farbe = (page: Page, wert: string) => page.evaluate(w => {
  const probe = document.createElement('i');
  probe.style.color = w;
  document.body.append(probe);
  const f = getComputedStyle(probe).color;
  probe.remove();
  return f;
}, wert);

/** Das Raster, wie es zu sehen ist: Stufe, Spalten, Zeilen, kleinste Kachel, ob die Liste wischt. */
const raster = (page: Page) => liste(page).evaluate(el => {
  const k = [...el.querySelectorAll<HTMLElement>('.rc-kachel')].map(x => x.getBoundingClientRect());
  const feld = el.parentElement!.getBoundingClientRect();
  return {
    art: ['gross', 'kompakt', 'handy'].find(c => el.classList.contains(c)),
    anzahl: k.length,
    spalten: new Set(k.map(r => Math.round(r.left))).size,
    zeilen: new Set(k.map(r => Math.round(r.top))).size,
    breite: Math.floor(Math.min(...k.map(r => r.width))),
    hoehe: Math.floor(Math.min(...k.map(r => r.height))),
    wischt: el.scrollHeight > el.clientHeight + 1,
    /** freier Platz unter der letzten Zeile */
    luft: Math.round(feld.bottom - Math.max(...k.map(r => r.bottom))),
    feldBreite: Math.round(feld.width)
  };
});

/** Platz und Größe jeder Kachel innerhalb der Liste (unabhängig davon, wie weit die Liste gerade gewischt ist). */
const lagen = (page: Page) => liste(page).evaluate(el => {
  const l = el.getBoundingClientRect();
  return Object.fromEntries([...el.querySelectorAll<HTMLElement>('.rc-kachel')].map(k => {
    const r = k.getBoundingClientRect();
    return [k.querySelector('.name')!.textContent!, [Math.round(r.left - l.left), Math.round(r.top - l.top + el.scrollTop), Math.round(r.width), Math.round(r.height)]];
  }));
});
const reihenfolge = async (page: Page) => Object.keys(await lagen(page));

test.describe('Teil 1 · iPad und Desktop', () => {
  test.skip(({ isMobile }) => !!isMobile, 'das Smartphone hat seine eigene Aufteilung (Teil 2)');

  test('14 Läufer: Zeit-Kasten in einer Zeile, Suche und Filter in einer Zeile, große Kacheln füllen die Fläche; das Fenster endet über der Leiste', async ({ page }, info) => {
    const { width } = page.viewportSize()!;
    await page.clock.install();
    await bisRennenBereit(page, 'Lauftreff-Abend', { format: 'Pace Up', teilnehmer: namen(14), strecke: p => rundenSetzen(p, 3) });
    await starten(page);
    await page.clock.fastForward(218_000);
    for (const name of ['Ben', 'Dana', 'Emil']) await kachel(page, name).click();
    await page.clock.fastForward(15_000);

    // Zeit-Kasten: eine Zeile – Uhr, Format · Runde · Strecke, Stand, Balken; kein zweiter Kasten daneben
    const zeit = await kasten(page, '.rc-uhr');
    expect(zeit.width).toBeGreaterThan(width - 60);
    await expect(uhr(page)).toHaveText('03:53');
    await expect(page.locator('.rc-uhr')).toContainText('Pace Up · Runde 1 von 3');
    await expect(page.locator('.rc-uhr')).toContainText('3 von 14 im Ziel');
    const mitte = (k: { y: number; height: number }) => k.y + k.height / 2;
    const [u, stand, balken] = [await kasten(page, '.rc-zeit'), await kasten(page, '.rc-stand'), await kasten(page, '.rc-balken')];
    expect(Math.abs(mitte(u) - mitte(balken))).toBeLessThan(12);
    expect(stand.y).toBeGreaterThan(u.y - 4);
    expect(stand.y + stand.height).toBeLessThan(u.y + u.height + 4);
    expect(u.x).toBeLessThan(stand.x);
    expect(stand.x).toBeLessThan(balken.x);
    await expect(page.getByText('Kachel antippen', { exact: false })).toHaveCount(0); // der Kasten „Zieleingabe“ mit seinem Satz entfällt

    // darunter eine Zeile: links die Suche, rechts die Filter, daneben „Startnummer“ und „Kamera“
    const zeileY = [await kasten(page, '.rc-filter .rl-suche'), await kasten(page, '.rc-filterknoepfe'), (await page.getByRole('button', { name: /Startnummer/ }).boundingBox())!, (await page.getByRole('button', { name: 'Kamera', exact: true }).boundingBox())!];
    for (const k of zeileY) expect(Math.abs(mitte(k) - mitte(zeileY[0]!))).toBeLessThan(4);
    expect(zeileY.map(k => k.x)).toEqual([...zeileY.map(k => k.x)].sort((a, b) => a - b));
    expect(zeileY[0]!.y).toBeGreaterThan(zeit.y + zeit.height);
    await expect(page.locator('.rc-filterknopf')).toHaveText(['Alle 14', 'Unterwegs 11', 'Im Ziel 3']);

    // große Kacheln (Nummer groß oben, Name und Status darunter) füllen die Fläche – ohne Wischen
    const offen = await raster(page);
    expect(offen).toMatchObject({ art: 'gross', anzahl: 14, wischt: false });
    expect(offen.breite).toBeGreaterThanOrEqual(140);
    expect(offen.hoehe).toBeGreaterThanOrEqual(108);
    expect(offen.luft).toBeGreaterThanOrEqual(0);
    if (info.project.name === 'iPad quer') {
      expect(offen).toMatchObject({ spalten: 5, zeilen: 3 }); // wie im Screen
      expect(offen.luft).toBeLessThan(12);                    // die drei Zeilen reichen bis an die untere Leiste
    }
    const k1 = (await kachel(page, 'Anna').boundingBox())!;
    const [nr, name] = [(await kachel(page, 'Anna').locator('.nr').boundingBox())!, (await kachel(page, 'Anna').locator('.name').boundingBox())!];
    expect(nr.y + nr.height).toBeLessThanOrEqual(name.y + 1); // Nummer oben, Name darunter
    expect(k1.height).toBeLessThanOrEqual(220);

    // Gewichtung: unterwegs hell, im Ziel tritt zurück mit Zeit, der zuletzt Erfasste mit grünem Rahmen
    await expect(kachel(page, 'Anna')).toContainText('unterwegs');
    await expect(kachel(page, 'Ben')).toContainText('✓ 03:38');
    const hell = await kachel(page, 'Anna').evaluate(el => getComputedStyle(el).backgroundColor);
    expect(hell).toBe(await farbe(page, 'var(--rc-kachel)'));
    expect(await kachel(page, 'Ben').evaluate(el => getComputedStyle(el).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
    expect(await kachel(page, 'Ben').locator('.nr').evaluate(el => getComputedStyle(el).color)).toBe(await farbe(page, 'var(--rc-nr-leise)'));
    expect(await kachel(page, 'Anna').locator('.nr').evaluate(el => getComputedStyle(el).color)).toBe(await farbe(page, 'var(--text)'));
    await expect(kachel(page, 'Emil')).toHaveClass(/zuletzt/);
    await expect(liste(page).locator('.rc-kachel.zuletzt')).toHaveCount(1);

    // untere Leiste über die ganze Breite: links „Zuletzt“, rechts „+“, „Korrekturmodus“ und „Rennen beenden“ als Textlink
    const unten = await kasten(page, '.rc-unten');
    expect(unten.width).toBeGreaterThan(width - 60);
    const zuletzt = page.getByRole('group', { name: 'Zuletzt im Ziel' });
    await expect(zuletzt.getByRole('button')).toHaveCount(3);
    const [z, plus, korrektur, beenden] = [(await zuletzt.boundingBox())!, (await page.getByRole('button', { name: 'Teilnehmer nachmelden' }).boundingBox())!, (await page.getByRole('button', { name: 'Korrekturmodus', exact: true }).boundingBox())!, (await page.getByRole('button', { name: 'Rennen beenden' }).boundingBox())!];
    expect(z.x).toBeLessThan(plus.x);
    expect(plus.x).toBeLessThan(korrektur.x);
    expect(korrektur.x).toBeLessThan(beenden.x);
    expect(beenden.x + beenden.width).toBeGreaterThan(width - 40);
    const link = await page.getByRole('button', { name: 'Rennen beenden' }).evaluate(el => { const s = getComputedStyle(el); return { rand: s.borderTopWidth, grund: s.backgroundColor, strich: s.textDecorationLine }; });
    expect(link).toEqual({ rand: '0px', grund: 'rgba(0, 0, 0, 0)', strich: 'underline' });
    await pruefeAnsicht(page);

    // Zieleingabe-Fenster: 430 px breit, endet über der unteren Leiste; die Leiste bleibt über die ganze Breite
    await page.getByRole('button', { name: /Startnummer/ }).click();
    const fenster = (await page.getByRole('dialog', { name: 'Zieleingabe' }).boundingBox())!;
    expect(Math.round(fenster.width)).toBe(430);
    const leiste = await kasten(page, '.rc-unten');
    expect(fenster.y + fenster.height).toBeLessThanOrEqual(leiste.y + 1);
    expect(leiste.width).toBe(unten.width);
    await expect(zuletzt.getByRole('button').first()).toBeVisible();
    // die beiden Knöpfe stehen jetzt als Reiter im Fenster, nicht mehr in der Filterzeile
    await expect(page.locator('.rc-filter').getByRole('button', { name: /Startnummer|Kamera/ })).toHaveCount(0);
    const mit = await raster(page);
    if (width > 1000) {
      // angedockt: weniger Platz – weniger Spalten (iPad) oder schmalere Kacheln (breiter Desktop); alles bleibt neben dem Fenster erreichbar
      expect(mit.spalten).toBeLessThanOrEqual(offen.spalten);
      expect(mit.breite).toBeLessThan(offen.breite);
      if (info.project.name === 'iPad quer') expect(mit.spalten).toBe(4);
      expect(mit.feldBreite).toBeLessThan(offen.feldBreite - 430);
      expect(mit).toMatchObject({ anzahl: 14, wischt: false });
      expect(mit.breite).toBeGreaterThanOrEqual(120);
      const letzte = (await kachel(page, 'Nils').boundingBox())!;
      expect(letzte.x + letzte.width).toBeLessThanOrEqual(fenster.x);
    }
    // erfassen geht weiter wie bisher: Nummer eintippen und bestätigen
    await page.getByRole('button', { name: 'Ziffer 1' }).click();
    await page.getByRole('button', { name: '✓ Anna im Ziel' }).click();
    await expect(page.locator('.rc-uhr')).toContainText('4 von 14 im Ziel');
    await pruefeAnsicht(page);
  });

  test('38 Läufer: kompakte Kacheln, Nummer und Name nebeneinander, alle ohne Wischen zu sehen – auch bei offenem Fenster', async ({ page }, info) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Lauftreff-Abend', { format: 'Pace Up', teilnehmer: [], liste: namen(38), strecke: p => rundenSetzen(p, 3) });
    await starten(page);
    await page.clock.fastForward(40_000);
    await kachel(page, 'Ben').click();
    for (const offen of [false, true]) {
      if (offen) {
        await page.getByRole('button', { name: /Startnummer/ }).click();
        // das Raster folgt der schmaleren Fläche: keine Kachel bleibt schmaler als 120 px
        await expect.poll(async () => (await raster(page)).breite).toBeGreaterThanOrEqual(120);
      }
      const r = await raster(page);
      expect(r, offen ? 'mit Fenster' : 'ohne Fenster').toMatchObject({ art: 'kompakt', anzahl: 38, wischt: false });
      expect(r.breite).toBeGreaterThanOrEqual(120);
      expect(r.hoehe).toBeGreaterThanOrEqual(54);
      expect(r.luft).toBeGreaterThanOrEqual(0);
      if (offen && info.project.name === 'iPad quer') expect(r).toMatchObject({ spalten: 5, zeilen: 8 }); // wie im Screen
      await expect(page.getByText('weitere Teilnehmer')).toHaveCount(0);
    }
    // Nummer und Name nebeneinander; auf der kompakten Kachel steht nur die Zeit – „unterwegs“ wird weiter vorgelesen
    const [nr, name] = [(await kachel(page, 'Anna').locator('.nr').boundingBox())!, (await kachel(page, 'Anna').locator('.name').boundingBox())!];
    expect(nr.x + nr.width).toBeLessThanOrEqual(name.x + 1);
    expect(Math.abs(nr.y + nr.height / 2 - (name.y + name.height / 2))).toBeLessThan(8);
    await expect(kachel(page, 'Ben')).toContainText('✓ 00:40');
    await expect(liste(page).getByRole('button', { name: /Anna unterwegs/ })).toHaveCount(1);
    expect((await kachel(page, 'Anna').locator('.stand').boundingBox())!.width).toBeLessThanOrEqual(1);
    await pruefeAnsicht(page);
  });

  test('100 Läufer: feste Mindestgröße, die Liste wischt mit Verlauf und „↓ weitere Teilnehmer · wischen“; Uhr und Leiste bleiben stehen', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Lauftreff-Abend', { format: 'Pace Up', teilnehmer: [], liste: namen(100), strecke: p => rundenSetzen(p, 3) });
    await starten(page);
    await page.clock.fastForward(40_000);
    const r = await raster(page);
    expect(r).toMatchObject({ art: 'kompakt', anzahl: 100, wischt: true, hoehe: 54 });
    expect(r.breite).toBeGreaterThanOrEqual(120);
    const hinweis = page.getByText('↓ weitere Teilnehmer · wischen');
    await expect(hinweis).toBeVisible();
    // der Hinweis fängt keine Tipps ab: Die Kachel darunter bleibt erreichbar
    expect(await hinweis.evaluate(el => getComputedStyle(el).pointerEvents)).toBe('none');
    const vorher = { uhr: (await uhr(page).boundingBox())!, leiste: await kasten(page, '.rc-unten') };
    await kachel(page, namen(100)[99]!).click(); // wischt die Liste bis ans Ende
    await expect(kachel(page, namen(100)[99]!)).toContainText('✓ 00:40');
    await expect(hinweis).toHaveCount(0);
    // nur die Kacheln wischen: Seite, Uhr und untere Leiste stehen fest
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect((await uhr(page).boundingBox())!.y).toBe(vorher.uhr.y);
    expect((await kasten(page, '.rc-unten')).y).toBe(vorher.leiste.y);
    await expect(uhr(page)).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Rennen beenden' })).toBeInViewport();
    // bei offenem Fenster weniger Spalten, weiter in der Mindestgröße
    const spalten = r.spalten;
    await page.getByRole('button', { name: /Startnummer/ }).click();
    // das Raster folgt der neuen Breite einen Augenblick nach dem Öffnen des Fensters
    if ((page.viewportSize()?.width ?? 0) > 1000) await expect.poll(async () => (await raster(page)).spalten).toBeLessThan(spalten);
    const mit = await raster(page);
    expect(mit).toMatchObject({ wischt: true, hoehe: 54 });
    expect(mit.breite).toBeGreaterThanOrEqual(120);
    await pruefeAnsicht(page);
  });
});

test.describe('Kacheln springen nie während einer Runde', () => {
  const acht = namen(8);

  test('Pace Up: Zieleinlauf, Aufgabe, Korrektur und Nachmeldung lassen jede Kachel an ihrem Platz; neu einsortiert wird erst zur nächsten Runde', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Pace-Abend', { format: 'Pace Up', teilnehmer: acht, strecke: p => rundenSetzen(p, 3) });
    await starten(page);
    const start = await lagen(page);
    expect(Object.keys(start)).toEqual(acht); // nach Startnummer
    /** Jede Kachel steht noch am selben Platz und ist gleich groß. */
    const unveraendert = async (wann: string) => {
      const jetzt = await lagen(page);
      for (const name of acht) expect(jetzt[name], `${name} ${wann}`).toEqual(start[name]);
      return Object.keys(jetzt);
    };

    // Zieleinlauf: Wer ins Ziel kommt, bleibt an seinem Platz und wird nur blasser
    await page.clock.fastForward(40_000);
    await kachel(page, 'Ben').click();
    await kachel(page, 'Dana').click();
    await expect(kachel(page, 'Dana')).toHaveClass(/im-ziel/);
    await unveraendert('nach dem Zieleinlauf');

    // Aufgabe („läuft nicht mehr mit“) und eine korrigierte Zeit im Korrekturmodus
    await aktion(page, 'Korrekturmodus');
    await page.getByRole('button', { name: 'Person wählen' }).click();
    await page.getByRole('dialog', { name: 'Person wählen' }).getByRole('button', { name: /Cleo/ }).click();
    await page.getByRole('button', { name: /Läuft nicht mehr mit/ }).click();
    await expect(page.getByText('Cleo läuft nicht mehr mit')).toBeVisible();
    await zeile(page, /Ben/).click();
    await page.getByLabel('Zeit dieser Runde').fill('0:35');
    await page.getByRole('button', { name: 'Zeit speichern' }).click();
    await expect(page.getByText('Zeit von Ben gespeichert')).toBeVisible();
    await page.getByRole('button', { name: 'Korrekturmodus beenden' }).click();
    await expect(kachel(page, 'Cleo')).toHaveClass(/raus/);
    await expect(kachel(page, 'Ben')).toContainText('00:35');
    await unveraendert('nach Aufgabe und Korrektur');

    // Zieleinlauf zurücknehmen
    await page.getByRole('button', { name: 'Dana zurücknehmen' }).click();
    await expect(kachel(page, 'Dana')).toHaveClass(/unterwegs/);
    await unveraendert('nach dem Zurücknehmen');

    // Nachmeldung: Die neue Kachel kommt ans Ende, alle anderen bleiben, wo und wie groß sie sind
    await aktion(page, 'Teilnehmer nachmelden');
    await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('Zora');
    await page.getByRole('dialog').getByRole('button', { name: 'Zora hinzufügen' }).click();
    await expect(kachel(page, 'Zora')).toHaveCount(1);
    expect(await unveraendert('nach der Nachmeldung')).toEqual([...acht, 'Zora']);

    // Ausnahme, bewusst gewählt: Bei „Unterwegs“ rücken die Kacheln zusammen; zurück bei „Alle“ steht alles wie zuvor
    await page.getByRole('button', { name: /^Unterwegs/ }).click();
    expect(await reihenfolge(page)).toEqual(acht.filter(n => n !== 'Ben' && n !== 'Cleo'));
    await page.getByRole('button', { name: /^Alle/ }).click();
    await unveraendert('nach dem Filter „Unterwegs“');

    // Leaderboard und zurück: gleiche Plätze
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Leaderboard' }).click();
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Race Control' }).click();
    await unveraendert('nach dem Wechsel ins Leaderboard');

    // Die Runde geht zu Ende – auch der letzte Zieleinlauf verschiebt nichts mehr; erst die nächste Runde sortiert neu
    for (const name of ['Anna', 'Dana', 'Emil', 'Finn', 'Greta']) { await page.clock.fastForward(2_000); await kachel(page, name).click(); }
    await unveraendert('kurz vor dem Ende der Runde');
    await page.clock.fastForward(2_000);
    await kachel(page, 'Hanna').click();
    await expect(page.getByText('Runde 1 abgeschlossen')).toBeVisible();
    await starten(page);
    await expect(uhr(page)).toBeVisible();
    // Runde 2: nach Startnummer, wer nicht mehr mitläuft, am Ende
    expect(await reihenfolge(page)).toEqual([...acht.filter(n => n !== 'Cleo'), 'Zora', 'Cleo']);
    await expect(kachel(page, 'Cleo')).toHaveClass(/raus/);
    const runde2 = await lagen(page);
    await page.clock.fastForward(30_000);
    await kachel(page, 'Zora').click();
    await kachel(page, 'Anna').click();
    expect(await lagen(page)).toEqual(runde2);
  });

  test('Pace Race: Aufgabe und Ausscheiden verschieben nichts; erst in der Pause stehen die Ausgeschiedenen am Ende', async ({ page }) => {
    const sechs = namen(6);
    await page.clock.install();
    await bisRennenBereit(page, 'Limit-Lauf', { format: 'Pace Race', teilnehmer: sechs });
    await starten(page);
    const start = await lagen(page);
    expect(Object.keys(start)).toEqual(sechs);
    await page.clock.fastForward(400_000);
    await kachel(page, 'Cleo').click();
    await kachel(page, 'Finn').click();
    // Aufgabe im Korrekturmodus: Ben ist raus, seine Kachel bleibt bis zum Ende der Runde, wo sie ist
    await aktion(page, 'Korrekturmodus');
    await page.getByRole('button', { name: 'Person wählen' }).click();
    await page.getByRole('dialog', { name: 'Person wählen' }).getByRole('button', { name: /Ben/ }).click();
    await page.getByRole('button', { name: /Aufgabe eintragen/ }).click();
    await page.getByRole('button', { name: 'Korrekturmodus beenden' }).click();
    await expect(kachel(page, 'Ben')).toContainText('aufgegeben');
    expect(await lagen(page)).toEqual(start);
    await page.clock.fastForward(20_000);
    await kachel(page, 'Anna').click();
    expect(await lagen(page)).toEqual(start);
    // Zielschluss: Dana und Emil sind nicht zurück und scheiden aus – die Runde ist vorbei, jetzt wird einsortiert
    await page.clock.fastForward(70_000);
    await expect(page.getByText('Runde 1 abgeschlossen')).toBeVisible();
    expect(await reihenfolge(page)).toEqual(['Anna', 'Cleo', 'Finn', 'Ben', 'Dana', 'Emil']);
    for (const name of ['Ben', 'Dana', 'Emil']) await expect(kachel(page, name)).toHaveClass(/raus/);
    await pruefeAnsicht(page);
  });
});

test.describe('Teil 2 · Smartphone mit einer Hand', () => {
  test.skip(({ isMobile }) => !isMobile, 'nur am Smartphone');
  const zwoelf = namen(12);
  const RAND = { oben: 47, unten: 34 }; // wie beim iPhone, App vom Home-Bildschirm

  /** Die Aufteilung von iPhoneRaceControlNeu, gemessen. */
  async function pruefeAufteilung(page: Page, { pause = false } = {}) {
    const eingabe = !pause;
    const { width, height } = page.viewportSize()!;
    // Zeit-Kasten mit eigener Kopfzeile und großer Uhr; er steht fest unter der Kopfzeile
    const kopf = await kasten(page, '.el-kopf'), zeit = await kasten(page, '.rc-uhr');
    expect(zeit.y).toBeGreaterThanOrEqual(kopf.y + kopf.height - 1);
    expect(zeit.width).toBeGreaterThan(width - 40);
    if (!pause) {
      const zeile1 = await kasten(page, '.rc-uhr .rl-zeile'), u = await kasten(page, '.rc-zeit');
      expect(zeile1.y + zeile1.height).toBeLessThanOrEqual(u.y + 2);
      expect(parseFloat(await page.locator('.rc-zeit').evaluate(el => getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(56);
    }
    // Suche als offenes Feld über die ganze Breite, darunter die Filter gleich breit
    const suche = await kasten(page, '.rc-filter .rl-suche');
    expect(suche.width).toBeGreaterThan(width - 40);
    await expect(page.getByLabel('Name oder Nummer suchen')).toBeVisible();
    const knoepfe = await page.locator('.rc-filterknopf').evaluateAll(els => els.map(el => { const r = el.getBoundingClientRect(); return { y: Math.round(r.top), b: Math.round(r.width) }; }));
    expect(knoepfe).toHaveLength(3);
    expect(knoepfe[0]!.y).toBeGreaterThanOrEqual(Math.round(suche.y + suche.height));
    expect(new Set(knoepfe.map(k => k.y)).size).toBe(1);
    // in der Runde gleich breit; in der Pause von Pace Race richten sie sich nach ihrem Text („Ausgeschieden 2“ ist länger)
    if (!pause) expect(Math.max(...knoepfe.map(k => k.b)) - Math.min(...knoepfe.map(k => k.b))).toBeLessThanOrEqual(1);
    // zwei Spalten Kacheln mit fester Höhe 64 px, die Liste wischt
    expect(await raster(page)).toMatchObject({ art: 'handy', spalten: 2, hoehe: 64 });
    // unten fest: „Zuletzt“, darunter „Startnummer“ (breiter, oranger Rahmen, zarte Fläche), „Kamera“ kleiner und neutral, „⋯“
    const unten = await kasten(page, '.rc-unten');
    expect(unten.y + unten.height).toBeLessThanOrEqual(height - RAND.unten);
    expect(unten.y + unten.height).toBeGreaterThan(height - RAND.unten - 16);
    if (eingabe) {
      const nummer = page.getByRole('button', { name: /Startnummer/ }), kamera = page.getByRole('button', { name: 'Kamera', exact: true });
      const [n, k, m, z] = [(await nummer.boundingBox())!, (await kamera.boundingBox())!, (await mehr(page).boundingBox())!, await kasten(page, '.rc-zuletzt')];
      expect(z.y + z.height).toBeLessThanOrEqual(n.y);
      expect(n.width).toBeGreaterThan(k.width * 1.3);
      expect(n.x).toBeLessThan(k.x);
      expect(k.x).toBeLessThan(m.x);
      for (const kn of [n, k, m]) expect(kn.height).toBeGreaterThanOrEqual(56);
      const stil = await nummer.evaluate(el => { const s = getComputedStyle(el); return { rand: s.borderTopColor, breite: s.borderTopWidth, grund: s.backgroundColor }; });
      expect(stil.rand).toBe(await farbe(page, 'var(--akzent)'));
      expect(stil.breite).toBe('2px');
      expect(stil.grund).not.toBe(await farbe(page, 'var(--akzent)')); // zarte Fläche, nicht vollflächig
      expect(await kamera.evaluate(el => getComputedStyle(el).borderTopColor)).not.toBe(await farbe(page, 'var(--akzent)'));
    }
    // die Seite selbst wischt nicht: Uhr und Zieleingabe bleiben, wo sie sind
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
    await pruefeAnsicht(page);
    await innerhalbDerRaender(page, 'Race Control');
  }

  test('Classic Race: Uhr steht fest, Suche offen, Filter gleich breit, zwei Spalten; antippen, Nummer, „⋯“, beenden', async ({ page }) => {
    await setzeRaender(page, RAND);
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: zwoelf });
    await starten(page);
    await page.clock.fastForward(218_000);
    await kachel(page, 'Anna').click();
    await expect(kachel(page, 'Anna')).toContainText('✓ 03:38'); // Kurztext
    await expect(page.locator('.rc-stand')).toContainText('1 von 12 im Ziel');
    await expect(page.locator('.rc-stand')).toContainText('11 unterwegs');
    await pruefeAufteilung(page);

    // die Liste wischt, die Uhr rutscht nicht weg
    const oben = (await uhr(page).boundingBox())!.y;
    await expect(page.getByText('↓ weitere Teilnehmer · wischen')).toBeVisible();
    await kachel(page, 'Lars').click(); // die letzte Kachel: die Liste wischt ans Ende
    await expect(kachel(page, 'Lars')).toContainText('✓');
    expect((await uhr(page).boundingBox())!.y).toBe(oben);
    await expect(uhr(page)).toBeInViewport();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    // Suche: tippen filtert, die Uhr bleibt sichtbar
    await page.getByLabel('Name oder Nummer suchen').fill('gre');
    expect(await reihenfolge(page)).toEqual(['Greta']);
    await page.getByLabel('Name oder Nummer suchen').fill('');

    // Zieleingabe mit dem Daumen: Nummer eintippen und bestätigen
    await page.getByRole('button', { name: /Startnummer/ }).click();
    await page.getByRole('button', { name: 'Ziffer 2' }).click();
    await page.getByRole('button', { name: '✓ Ben im Ziel' }).click();
    await pruefeAnsicht(page);
    await innerhalbDerRaender(page, 'Zieleingabe');
    await page.getByRole('dialog', { name: 'Zieleingabe' }).getByRole('button', { name: 'Schließen' }).click();
    await expect(page.locator('.rc-stand')).toContainText('3 von 12 im Ziel');
    // „Zuletzt“ direkt über der Zieleingabe: zurücknehmen
    await page.getByRole('button', { name: 'Ben zurücknehmen' }).click();
    await expect(kachel(page, 'Ben')).toContainText('unterwegs');

    // „⋯“: Nachmelden, Korrekturmodus, Rennen beenden – sonst nirgends auf der Seite
    for (const name of ['Teilnehmer nachmelden', 'Korrekturmodus', 'Rennen beenden']) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
    await mehr(page).click();
    const blatt = page.getByRole('group', { name: 'Mehr' });
    await expect(blatt.getByRole('button')).toHaveText([/Teilnehmer nachmelden/, 'Korrekturmodus', 'Rennen beenden']);
    await pruefeAnsicht(page);
    await innerhalbDerRaender(page, '„⋯“ offen');
    await page.keyboard.press('Escape');
    await expect(blatt).toHaveCount(0);
    await aktion(page, 'Teilnehmer nachmelden');
    await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('Zora');
    await page.getByRole('dialog').getByRole('button', { name: 'Zora hinzufügen' }).click();
    await expect(kachel(page, 'Zora')).toHaveCount(1);
    await aktion(page, 'Korrekturmodus');
    await page.getByRole('button', { name: 'Korrekturmodus beenden' }).click();
    await aktion(page, 'Rennen beenden');
    await expect(page.getByRole('alertdialog')).toContainText('sind noch unterwegs');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Rennen beenden' }).click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
  });

  test('Pace Up: zwei Runden mit dem Daumen; „nicht schneller“ steht kurz und in Orange (in der Pause „… · Strafe“); die Pause mit „Runde 2 Starten“ unten', async ({ page }) => {
    const sechs = namen(6);
    await setzeRaender(page, RAND);
    await page.clock.install();
    await bisRennenBereit(page, 'Pace-Abend', { format: 'Pace Up', teilnehmer: sechs, strecke: p => rundenSetzen(p, 2) });
    await starten(page);
    await pruefeAufteilung(page);
    await expect(page.locator('.rc-uhr')).toContainText('Pace Up · Runde 1 von 2');
    for (const name of sechs) { await page.clock.fastForward(10_000); await kachel(page, name).click(); }

    // Pause in der neuen Form: Kasten „Runde 1 abgeschlossen“, Kacheln derer am Start, unten der Start und „⋯“
    await expect(page.getByText('Runde 1 abgeschlossen')).toBeVisible();
    const { height } = page.viewportSize()!;
    const start = page.getByRole('button', { name: /Runde 2\s*Starten/ });
    await expect(start).toHaveCount(1);
    const s = (await start.boundingBox())!, m = (await mehr(page).boundingBox())!;
    expect(s.y + s.height).toBeLessThanOrEqual(height - RAND.unten);
    expect(s.y).toBeGreaterThan(height - 140);
    expect(s.height).toBeGreaterThanOrEqual(56);
    expect(m.x).toBeGreaterThan(s.x + s.width - 1);
    await expect(page.getByRole('list', { name: 'Am Start für Runde 2' }).getByRole('listitem')).toHaveCount(6);
    await expect(page.getByRole('list', { name: 'Am Start für Runde 2' })).toContainText('✓ 00:10');
    await expect(page.getByText('Stand nach Runde 1')).toBeVisible();
    await pruefeAnsicht(page);
    await innerhalbDerRaender(page, 'Pause Pace Up');
    // Kacheln, Strafen und Stand wischen; der Start bleibt unten stehen
    await page.getByText('Stand nach Runde 1').scrollIntoViewIfNeeded();
    expect((await start.boundingBox())!.y).toBe(s.y);
    await expect(start).toBeInViewport();

    await start.click();
    await expect(page.locator('.rc-uhr')).toContainText('Pace Up · Runde 2 von 2');
    // Anna schneller (0:08 nach 0:10), Ben nicht schneller (0:25 nach 0:20)
    await page.clock.fastForward(8_000);
    await kachel(page, 'Anna').click();
    await expect(kachel(page, 'Anna')).toContainText('✓ 00:08');
    await expect(kachel(page, 'Anna')).not.toContainText('schneller');
    await page.clock.fastForward(17_000);
    await kachel(page, 'Ben').click();
    // während der Runde steht nur „nicht schneller“: Ob und wie viel Strafe es gibt, steht erst am Rundenende fest
    await expect(kachel(page, 'Ben').locator('.stand')).toHaveText('nicht schneller');
    expect(await kachel(page, 'Ben').locator('.stand').evaluate(el => getComputedStyle(el).color)).toBe(await farbe(page, 'var(--akzent-text)'));
    expect(await kachel(page, 'Anna').locator('.stand').evaluate(el => getComputedStyle(el).color)).toBe(await farbe(page, 'var(--erfolg)'));
    await pruefeAufteilung(page);
    for (const name of sechs.slice(2)) { await page.clock.fastForward(1_000); await kachel(page, name).click(); }
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
  });

  test('Pace Race: Zeit bis zum Zielschluss steht fest oben, Zieleingabe unten; in der Pause liegt „Runde 2 starten“ beim Daumen', async ({ page }) => {
    const sechs = namen(6);
    await setzeRaender(page, RAND);
    await page.clock.install();
    await bisRennenBereit(page, 'Limit-Lauf', { format: 'Pace Race', teilnehmer: sechs });
    await starten(page);
    await page.clock.fastForward(400_000);
    await expect(page.getByRole('timer', { name: 'Bis zum Zielschluss' })).toHaveText('01:20');
    await expect(page.locator('.rc-uhr')).toContainText('Limit 8:00');
    await expect(page.getByRole('region', { name: 'Das Limit wird kürzer' })).toHaveCount(0);
    for (const name of ['Anna', 'Ben', 'Cleo']) { await page.clock.fastForward(5_000); await kachel(page, name).click(); }
    await expect(kachel(page, 'Anna')).toContainText('✓ 06:45');
    await pruefeAufteilung(page);
    await page.getByRole('button', { name: /Startnummer/ }).click();
    await page.getByRole('button', { name: 'Ziffer 4' }).click();
    await page.getByRole('button', { name: '✓ Dana im Ziel' }).click();
    await page.getByRole('dialog', { name: 'Zieleingabe' }).getByRole('button', { name: 'Schließen' }).click();

    await page.clock.fastForward(70_000);
    await expect(page.getByText('Runde 1 abgeschlossen')).toBeVisible();
    await expect(page.getByText('4 weiter · 2 ausgeschieden')).toBeVisible();
    const { height } = page.viewportSize()!;
    const start = page.getByRole('button', { name: 'Runde 2 starten' });
    await expect(start).toHaveCount(1);
    const s = (await start.boundingBox())!;
    expect(s.y + s.height).toBeLessThanOrEqual(height - RAND.unten);
    expect(s.y).toBeGreaterThan(height - 140);
    expect(s.height).toBeGreaterThanOrEqual(56);
    await expect(mehr(page)).toBeVisible();
    await expect(page.getByRole('group', { name: 'Zuletzt im Ziel' })).toHaveCount(0);
    await pruefeAufteilung(page, { pause: true });
    await start.click();
    await expect(page.getByRole('timer', { name: 'Bis zum Zielschluss' })).toBeVisible();
    await aktion(page, 'Rennen beenden');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Rennen beenden' }).click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
  });
});

test.describe('Teil 3 · Pause in der neuen Form, Sonnenmodus, Schalter', () => {
  test('Pace Up: Pause mit Kasten „Runde n abgeschlossen“, Start der nächsten Runde, Kacheln, Strafen und Stand – ohne Wischen der Seite', async ({ page }) => {
    const acht = namen(8);
    const { width, height } = page.viewportSize()!;
    await page.clock.install();
    await bisRennenBereit(page, 'Pace-Abend', { format: 'Pace Up', teilnehmer: acht, strecke: p => rundenSetzen(p, 3) });
    await starten(page);
    for (const name of acht) { await page.clock.fastForward(10_000); await kachel(page, name).click(); }
    await expect(page.getByText('Runde 1 abgeschlossen')).toBeVisible();
    await starten(page);
    // Runde 2: Anna und Ben schneller, Cleo und Dana nicht schneller, die anderen wie zuvor (gleich schnell ist nicht schneller)
    for (const [name, nach] of [['Anna', 8_000], ['Ben', 10_000], ['Cleo', 17_000], ['Dana', 10_000], ['Emil', 5_000], ['Finn', 10_000], ['Greta', 10_000], ['Hanna', 10_000]] as const) { await page.clock.fastForward(nach); await kachel(page, name).click(); }
    await expect(page.getByText('Runde 2 abgeschlossen')).toBeVisible();
    await page.clock.fastForward(12_000);

    const kastenOben = page.locator('.rp-uhr');
    await expect(kastenOben).toContainText('Runde 2 abgeschlossen');
    await expect(kastenOben).toContainText('Runde 3 startest du von Hand, wenn alle bereit sind.');
    await expect(kastenOben.getByRole('timer')).toHaveText('00:12');
    const start = page.getByRole('button', { name: /Runde 3\s*Starten/ });
    await expect(start).toBeInViewport();
    const am = page.getByRole('list', { name: 'Am Start für Runde 3' });
    await expect(am.getByRole('listitem')).toHaveCount(8);
    await expect(am.getByRole('button')).toHaveCount(0); // in der Pause lässt sich nichts erfassen
    // wie in der Runde: Zeit in Grün; nicht schneller mit Strafe in Orange
    const stand = (name: string) => am.locator('.rc-kachel').filter({ has: page.locator('.name').getByText(name, { exact: true }) }).locator('.stand');
    await expect(stand('Anna')).toHaveText('✓ 00:08');
    await expect(stand('Cleo')).toHaveText('00:35 · Strafe');
    expect(await stand('Anna').evaluate(el => getComputedStyle(el).color)).toBe(await farbe(page, 'var(--erfolg)'));
    expect(await stand('Cleo').evaluate(el => getComputedStyle(el).color)).toBe(await farbe(page, 'var(--akzent-text)'));
    await expect(page.getByText('Strafen in Runde 2')).toBeVisible();
    await expect(page.getByText('Stand nach Runde 2')).toBeVisible();
    await expect(page.getByText('Langsamste Zeit')).toBeVisible();

    if (width > 640) {
      // iPad und Desktop: Kasten über die Breite der Kacheln, der Start steht im Kasten; unten rechts die seltenen Aktionen
      const k = (await kastenOben.boundingBox())!, s = (await start.boundingBox())!;
      expect(s.y).toBeGreaterThanOrEqual(k.y);
      expect(s.y + s.height).toBeLessThanOrEqual(k.y + k.height);
      const r = await am.evaluate(el => { const b = [...el.querySelectorAll('.rc-kachel')].map(x => x.getBoundingClientRect()); return { breite: Math.min(...b.map(x => x.width)), hoehe: Math.min(...b.map(x => x.height)), wischt: el.scrollHeight > el.clientHeight + 1 }; });
      expect(r.wischt).toBe(false);
      expect(r.breite).toBeGreaterThanOrEqual(120);
      expect(r.hoehe).toBeGreaterThanOrEqual(54);
      for (const name of ['Teilnehmer nachmelden', 'Korrekturmodus', 'Rennen beenden'] as const) await expect(page.getByRole('button', { name, exact: true })).toBeInViewport();
      const beenden = (await page.getByRole('button', { name: 'Rennen beenden' }).boundingBox())!;
      expect(beenden.x + beenden.width).toBeGreaterThan(width - 40);
      expect(beenden.y).toBeGreaterThan(height - 90);
    }
    // die Seite wischt nicht; die untere Leiste steht am unteren Rand
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
    await pruefeAnsicht(page);
    // Nachmelden und Korrekturmodus gehen wie bisher
    await aktion(page, 'Korrekturmodus');
    await expect(page.getByText('Antippen öffnet die Korrektur.')).toBeVisible();
    await page.getByRole('button', { name: 'Korrekturmodus beenden' }).click();
    await aktion(page, 'Teilnehmer nachmelden');
    await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('Zora');
    await page.getByRole('dialog').getByRole('button', { name: 'Zora hinzufügen' }).click();
    await expect(am.getByRole('listitem')).toHaveCount(9);
    await start.click();
    await expect(page.locator('.rc-uhr')).toContainText('Pace Up · Runde 3 von 3');
  });

  test('Pace Race: Der Kasten „Das Limit wird kürzer“ steht nur noch in der Pause; die Pause zeigt Bilanz, Start und alle Kacheln', async ({ page }) => {
    const acht = namen(8);
    const { width } = page.viewportSize()!;
    await page.clock.install();
    await bisRennenBereit(page, 'Limit-Lauf', { format: 'Pace Race', teilnehmer: acht });
    await starten(page);
    await page.clock.fastForward(400_000);
    const limitKasten = page.getByRole('region', { name: 'Das Limit wird kürzer' });
    await expect(limitKasten).toHaveCount(0); // in der Runde kein zweiter Kasten neben der Zeit
    // alles im einen Zeit-Kasten: Zielschluss, Limit mit Tempo, Rundenzeit, Stand
    const zeit = page.locator('.rc-uhr');
    await expect(zeit).toContainText('Bis zum Zielschluss');
    await expect(zeit).toContainText('Limit 8:00');
    await expect(zeit).toContainText('8:00 min/km');
    expect((await zeit.boundingBox())!.width).toBeGreaterThan(width - 60);
    for (const name of acht.slice(0, 6)) { await page.clock.fastForward(3_000); await kachel(page, name).click(); }
    await page.clock.fastForward(70_000);
    await expect(page.getByText('Runde 1 abgeschlossen')).toBeVisible();
    await expect(page.getByText('6 weiter · 2 ausgeschieden')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Runde 2 starten' })).toBeInViewport();
    if (width > 640) await expect(limitKasten).toBeVisible(); // auf dem Smartphone gehört der Platz den Kacheln
    await expect(page.locator('.rc-filterknopf')).toHaveText(['Alle 8', 'Im Rennen 6', 'Ausgeschieden 2']);
    await expect(liste(page).getByRole('listitem')).toHaveCount(8);
    await expect(liste(page).getByRole('button')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
    await pruefeAnsicht(page);
  });

  test('Sonnenmodus: unterwegs weiß mit schwarzer Nummer und kräftigerer Linie, im Ziel im papierweißen Grund mit hellgrauer Nummer; Text mindestens 7 : 1', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Pace-Abend', { format: 'Pace Up', teilnehmer: namen(6), strecke: p => rundenSetzen(p, 3) });
    await starten(page);
    for (const name of namen(6)) { await page.clock.fastForward(10_000); await kachel(page, name).click(); }
    await starten(page);
    await page.clock.fastForward(8_000);
    await kachel(page, 'Anna').click();  // schneller
    await page.clock.fastForward(17_000);
    await kachel(page, 'Ben').click();   // nicht schneller
    await page.evaluate(() => { document.documentElement.dataset.thema = 'sonne'; });

    const stil = (name: string, teil = '') => (teil ? kachel(page, name).locator(teil) : kachel(page, name)).evaluate(el => { const s = getComputedStyle(el); return { farbe: s.color, grund: s.backgroundColor, linie: s.borderTopColor }; });
    const grund = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(grund).toBe('rgb(250, 250, 248)'); // #FAFAF8, seit 2.15
    // unterwegs: weiße Kachel, schwarze Nummer, kräftigere Linie
    expect(await stil('Cleo')).toMatchObject({ grund: 'rgb(255, 255, 255)', linie: 'rgb(184, 184, 179)' }); // #B8B8B3: neutral, so kräftig wie zuvor #BDB7AA
    expect((await stil('Cleo', '.nr')).farbe).toBe('rgb(17, 17, 18)');
    // im Ziel: tritt in den Grund zurück, feine Linie, Nummer in hellem Grau
    expect(await stil('Anna')).toMatchObject({ grund: 'rgba(0, 0, 0, 0)', linie: 'rgb(228, 228, 223)' });
    expect((await stil('Anna', '.nr')).farbe).toBe('rgb(176, 176, 171)');

    // Kontrast aller Texte auf den Kacheln zum Untergrund: mindestens 7 : 1 (die graue Nummer im Ziel ist bewusst leise; daneben steht der Name)
    const kontrast = (vorn: string, hinten: string) => {
      const hell = (f: string) => { const [r, g, b] = f.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number).map(v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
      const [a, b] = [hell(vorn), hell(hinten)].sort((x, y) => y - x);
      return (a! + 0.05) / (b! + 0.05);
    };
    const weiss = 'rgb(255, 255, 255)';
    for (const [name, teil, hinten] of [['Cleo', '.nr', weiss], ['Cleo', '.name', weiss], ['Cleo', '.stand', weiss], ['Anna', '.name', grund], ['Anna', '.stand', grund], ['Ben', '.name', grund], ['Ben', '.stand', grund]] as const) {
      expect(kontrast((await stil(name, teil)).farbe, hinten), `${name} ${teil}`).toBeGreaterThanOrEqual(7);
    }
    // Zeit-Kasten, Filter und untere Leiste
    const uhrFarbe = await uhr(page).evaluate(el => getComputedStyle(el).color);
    const kastenGrund = await page.locator('.rc-uhr').evaluate(el => getComputedStyle(el).backgroundColor);
    expect(kontrast(uhrFarbe, kastenGrund)).toBeGreaterThanOrEqual(7);
    for (const wo of ['.rc-stand', '.rc-uhr .rl-zeile']) expect(kontrast(await page.locator(wo).evaluate(el => getComputedStyle(el).color), kastenGrund), wo).toBeGreaterThanOrEqual(7);
    for (const knopf of await page.locator('.rc-filterknopf').all()) expect(kontrast(await knopf.evaluate(el => getComputedStyle(el).color), grund)).toBeGreaterThanOrEqual(7);
    const beenden = await aktionsKnopf(page, 'Rennen beenden');
    expect(kontrast(await beenden.evaluate(el => getComputedStyle(el).color), breit(page) ? grund : weiss)).toBeGreaterThanOrEqual(7);
    await pruefeAnsicht(page);
  });

  test('„Startnummer eintippen“ und „Kamera-Scan“ beide aus: keine Knöpfe, kein Fenster; Antippen und die seltenen Aktionen bleiben', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: namen(6) });
    const reiter = (name: string) => page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name }).click();
    await reiter('Einstellungen');
    for (const name of ['Startnummer eintippen', 'Kamera-Scan']) {
      await page.getByRole('group', { name: 'Zieleingabe' }).getByRole('button', { name }).click();
      await expect(page.getByRole('group', { name: 'Zieleingabe' }).getByRole('button', { name })).toHaveAttribute('aria-pressed', 'false');
    }
    await reiter('Race Control');
    await starten(page);
    await page.clock.fastForward(60_000);
    await expect(page.getByRole('button', { name: /Startnummer/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Kamera', exact: true })).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'Zieleingabe' })).toHaveCount(0);
    await kachel(page, 'Anna').click();
    await expect(kachel(page, 'Anna')).toContainText('✓ 01:00');
    // auf dem Smartphone stehen die drei Aktionen dann direkt unten, ohne „⋯“
    if (!breit(page)) await expect(mehr(page)).toHaveCount(0);
    for (const name of ['Teilnehmer nachmelden', 'Korrekturmodus', 'Rennen beenden'] as const) await expect(page.getByRole('button', { name, exact: true })).toBeInViewport();
    await expect(page.getByRole('group', { name: 'Zuletzt im Ziel' }).getByRole('button')).toHaveCount(1);
    await pruefeAnsicht(page);
  });
});
