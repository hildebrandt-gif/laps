/*
  Browser-Tests für Teilpaket 2.11: Impressum und Datenschutz in der App (design/AENDERUNGEN.md, „Impressum und
  Datenschutz in der App (Teilpaket 2.11)“). Abschnitt „Rechtliches“ in den App-Einstellungen, zwei Textlinks auf
  „Erster Start“, die beiden Textseiten (lesbar, offline, dunkel und Sonnenmodus) – und die Zusage der
  Datenschutzerklärung, dass die App nichts an fremde Server überträgt: Der Wächter „fremdeAdressen“ (e2e/hilfen.ts)
  läuft in jedem Browser-Test mit; hier wird bewiesen, dass er anschlägt, und die fertig gebaute App durchsucht.
  Auf dem Gerät zu prüfen bleiben: Antippen von E-Mail-Adresse und Telefonnummer (öffnet Mail und Telefon).
*/
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ExcelJS from 'exceljs';
import { test, expect } from './hilfen';
import type { Page } from '@playwright/test';
import { aktion, bisRennenBereit, ERSTER_START, kachel, korrektur, legeEventAn, neuLaden, pruefeAnsicht, start, starten, zuMeineEvents } from './hilfen';
import { de } from '../app/src/texte/de';

const tx = de.rechtliches;
const KURZ = 'Deine Daten bleiben bei dir. AnyRace speichert alle Events, Namen und Zeiten nur auf diesem Gerät. Wir sehen sie nicht. Es gibt kein Konto und keine Werbung. Wie oft AnyRace genutzt wird, zählen wir ohne Cookies und ohne Namen oder Zeiten. Internet braucht die App nur beim ersten Laden und für Updates.';
/** der Text, wie er auf der Seite zu lesen ist: ohne die Zeichen der Schreibweise, Leerraum zusammengezogen */
const lesbar = (text: string) => text.replace(/^#{2,3} /gm, '').replaceAll('**', '').replace(/\s+/g, ' ').trim();
const seitenText = async (page: Page) => ((await page.getByRole('main').innerText()).replace(/\s+/g, ' ').trim());
const rechtliches = (page: Page) => page.locator('section.ae-karte', { has: page.getByRole('heading', { name: 'Rechtliches', level: 2 }) });

async function zuAppEinstellungen(page: Page) {
  await start(page);
  await legeEventAn(page, 'Lauftreff-Abend', { teilnehmer: ['Anna'] });
  await zuMeineEvents(page);
  await page.getByRole('link', { name: 'App-Einstellungen' }).click();
  await expect(page.getByRole('heading', { name: /App-Einstellungen/, level: 1 })).toBeVisible();
}

test.describe('App-Einstellungen: Abschnitt „Rechtliches“', () => {
  test('steht am Ende, mit der Kurzfassung und den Zeilen „Impressum“ und „Datenschutz“', async ({ page }) => {
    await zuAppEinstellungen(page);
    await expect(page.locator('section.ae-karte').last().getByRole('heading', { level: 2 })).toHaveText('Rechtliches');
    await expect(rechtliches(page).locator('p')).toHaveText(KURZ);
    await expect(rechtliches(page).locator('p b')).toHaveText('Deine Daten bleiben bei dir.');
    await expect(rechtliches(page).getByRole('link')).toHaveText([/^Impressum/, /^Datenschutz/]);
    // der Abschnitt ist das Letzte auf der Seite: darunter kommt nichts mehr
    const darunter = await rechtliches(page).evaluate(karte => {
      const unten = karte.getBoundingClientRect().bottom;
      return [...document.querySelectorAll('main section, main p, main a, main button')].filter(e => !karte.contains(e) && e.getBoundingClientRect().top >= unten).length;
    });
    expect(darunter).toBe(0);
    await rechtliches(page).scrollIntoViewIfNeeded();
    await pruefeAnsicht(page);
  });

  test('„Impressum“ öffnet eine eigene Textseite: Rückweg „‹ App-Einstellungen“, kein Logo, Anschrift zeilenweise, E-Mail und Telefon antippbar', async ({ page }) => {
    await zuAppEinstellungen(page);
    await rechtliches(page).getByRole('link', { name: 'Impressum' }).click();
    await expect(page).toHaveURL(/#\/impressum$/);
    await expect(page.getByRole('heading', { name: 'Impressum', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport(); // die Seite beginnt oben, nicht dort, wo die Einstellungen standen
    await expect(page.getByRole('img', { name: /AnyRace/ })).toHaveCount(0);
    await expect(page.locator('header svg, header img')).toHaveCount(0);
    expect(await seitenText(page)).toBe(lesbar(tx.impressum.text));
    await expect(page.getByRole('heading', { level: 3 })).toHaveText(['Angaben gemäß § 5 DDG', 'Kontakt', 'Verbraucherstreitbeilegung', 'Hinweis zur Zeitmessung']);

    // Anschrift und Kontakt stehen zeilenweise untereinander
    const anschrift = page.locator('.rt-text p', { hasText: 'Einzelunternehmer' });
    expect((await anschrift.innerText()).split('\n')).toEqual(['Michael Hildebrandt', 'Einzelunternehmer', 'Aggensteinstraße 20', '86825 Bad Wörishofen', 'Deutschland']);
    const kontakt = page.locator('.rt-text p', { hasText: 'Telefon:' });
    expect((await kontakt.innerText()).split('\n')).toEqual(['Telefon: +49 1525 9347209', 'E-Mail: team@thisdaylab.com']);
    await expect(page.getByRole('link', { name: '+49 1525 9347209' })).toHaveAttribute('href', 'tel:+4915259347209');
    await expect(page.getByRole('link', { name: 'team@thisdaylab.com' })).toHaveAttribute('href', 'mailto:team@thisdaylab.com');
    await pruefeAnsicht(page);

    await page.getByRole('link', { name: '‹ App-Einstellungen' }).click();
    await expect(page.getByRole('heading', { name: /App-Einstellungen/, level: 1 })).toBeVisible();
  });

  test('„Datenschutz“ öffnet die Datenschutzerklärung: vollständig, mit Stand und allen Abschnitten', async ({ page }) => {
    await zuAppEinstellungen(page);
    await rechtliches(page).getByRole('link', { name: 'Datenschutz' }).click();
    await expect(page).toHaveURL(/#\/datenschutz$/);
    await expect(page.getByRole('heading', { name: 'Datenschutzerklärung', level: 1 })).toBeInViewport();
    await expect(page.getByText('Stand: Dezember 2026 · gilt für die Webseite anyrace.app und die kostenlose Beta der App unter go.anyrace.app')).toBeVisible();
    await expect(page.getByRole('heading', { level: 2 })).toHaveText([
      'Das Wichtigste in Kürze', '1. Verantwortlicher', '2. Daten, die du in der App einträgst', '3. Speicher auf deinem Gerät', '4. Aufruf von Webseite und App, Hosting',
      '5. Reichweitenmessung', '6. Kamera', '7. Dateien, die du selbst weitergibst', '8. Feedback per E-Mail', '9. Deine Rechte', '10. Änderungen'
    ]);
    expect(await seitenText(page)).toBe(lesbar(tx.datenschutz.text));
    await expect(page.locator('.rt-text').getByRole('link', { name: 'team@thisdaylab.com' }).first()).toHaveAttribute('href', 'mailto:team@thisdaylab.com');
    await expect(page.locator('.rt-text').getByRole('link', { name: '+49 1525 9347209' })).toHaveAttribute('href', 'tel:+4915259347209');
    await expect(page.locator('header svg, header img')).toHaveCount(0);
    await pruefeAnsicht(page);
    // auch ganz unten: nichts ragt seitlich heraus, alles Antippbare ist groß genug
    await page.locator('.rt-text > :last-child').scrollIntoViewIfNeeded();
    await pruefeAnsicht(page);

    // nach dem Neuladen steht die Seite wieder da; der Rückweg führt in die App-Einstellungen
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Datenschutzerklärung', level: 1 })).toBeVisible();
    await page.getByRole('link', { name: '‹ App-Einstellungen' }).click();
    await expect(page.getByRole('heading', { name: /App-Einstellungen/, level: 1 })).toBeVisible();
  });

  test('gut lesbar: Inter, höchstens etwa 70 Zeichen je Zeile, im Dunkelmodus und im Sonnenmodus', async ({ page }) => {
    await zuAppEinstellungen(page);
    await rechtliches(page).getByRole('link', { name: 'Datenschutz' }).click();
    await expect(page.getByRole('heading', { name: 'Datenschutzerklärung', level: 1 })).toBeVisible();
    const messe = () => page.locator('.rt-text').evaluate(text => {
      const absaetze = [...text.querySelectorAll('p')];
      const lang = absaetze.reduce((a, b) => (b.textContent!.length > a.textContent!.length ? b : a));
      const stil = getComputedStyle(lang);
      const zeilen = Math.round(lang.getBoundingClientRect().height / parseFloat(stil.lineHeight));
      const hell = (farbe: string) => { const [r, g, b] = farbe.match(/[\d.]+/g)!.map(Number); return (0.299 * r! + 0.587 * g! + 0.114 * b!) / 255; };
      return {
        schrift: stil.fontFamily, groesse: parseFloat(stil.fontSize), zeichenJeZeile: lang.textContent!.length / zeilen, zeilen,
        text: hell(stil.color), grund: hell(getComputedStyle(document.querySelector('.rt')!).backgroundColor),
        links: Math.round(lang.getBoundingClientRect().left - document.querySelector('.zurueck-oben')!.getBoundingClientRect().left)
      };
    });
    const dunkel = await messe();
    expect(dunkel.schrift).toMatch(/^"?Inter/);
    expect(dunkel.groesse).toBeGreaterThanOrEqual(16);
    expect(dunkel.zeilen).toBeGreaterThan(3);
    expect(dunkel.zeichenJeZeile).toBeLessThanOrEqual(75);
    expect(dunkel.links).toBe(0); // der Rückweg steht bündig über dem Text
    expect(dunkel.grund).toBeLessThan(0.2);
    expect(dunkel.text - dunkel.grund).toBeGreaterThan(0.5);

    await page.getByRole('link', { name: '‹ App-Einstellungen' }).click();
    await page.getByRole('switch', { name: 'Sonnenmodus' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-thema', 'sonne');
    await rechtliches(page).getByRole('link', { name: 'Datenschutz' }).click();
    await expect(page.getByRole('heading', { name: 'Datenschutzerklärung', level: 1 })).toBeVisible();
    const sonne = await messe();
    expect(sonne.grund).toBeGreaterThan(0.8);
    expect(sonne.grund - sonne.text).toBeGreaterThan(0.5);
    expect(sonne.zeichenJeZeile).toBeLessThanOrEqual(75);
    await pruefeAnsicht(page);
  });
});

test.describe('Erster Start: zwei kleine Textlinks', () => {
  test('„Impressum“ und „Datenschutz“ stehen unten; der Rückweg führt zurück zum Ersten Start', async ({ page }) => {
    await start(page);
    await expect(page.getByRole('heading', { name: ERSTER_START })).toBeVisible();
    const links = page.getByRole('navigation', { name: 'Rechtliches' }).getByRole('link');
    await expect(links).toHaveText(['Impressum', 'Datenschutz']);
    // klein und ganz unten: unter allem anderen, darunter kommt nichts mehr
    const lage = await page.getByRole('navigation', { name: 'Rechtliches' }).evaluate(leiste => {
      const oben = leiste.getBoundingClientRect().top;
      const andere = [...document.querySelectorAll('h1, h2, h3, p, button, a, .es-hinweis')].filter(e => !leiste.contains(e));
      return { darueber: andere.length > 3 && andere.every(e => e.getBoundingClientRect().bottom <= oben + 1), schrift: parseFloat(getComputedStyle(leiste.querySelector('a')!).fontSize) };
    });
    expect(lage.darueber).toBe(true);
    expect(lage.schrift).toBeLessThanOrEqual(14);
    // auf iPad quer und Desktop passt „Erster Start“ weiterhin ohne Scrollen auf den Bildschirm
    if (page.viewportSize()!.width > 1000) expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
    await pruefeAnsicht(page);

    for (const [name, titel] of [['Impressum', 'Impressum'], ['Datenschutz', 'Datenschutzerklärung']] as const) {
      await links.filter({ hasText: name }).click();
      await expect(page.getByRole('heading', { name: titel, level: 1 })).toBeVisible();
      await expect(page.getByRole('link', { name: '‹ App-Einstellungen' })).toHaveCount(0);
      await page.getByRole('link', { name: '‹ Zurück' }).click();
      await expect(page.getByRole('heading', { name: ERSTER_START })).toBeVisible();
    }
  });
});

test.describe('Die Textseiten funktionieren ohne Internet', () => {
  test('offline neu geladen: Abschnitt „Rechtliches“, Impressum und Datenschutzerklärung sind da', async ({ page, context }) => {
    await zuAppEinstellungen(page);
    await expect(page.getByRole('status').filter({ hasText: 'Offline bereit' })).toBeVisible({ timeout: 20_000 });
    await context.setOffline(true);
    await page.reload();
    await expect(rechtliches(page).locator('p')).toHaveText(KURZ);
    await rechtliches(page).getByRole('link', { name: 'Impressum' }).click();
    await expect(page.getByRole('heading', { name: 'Impressum', level: 1 })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Impressum', level: 1 })).toBeVisible();
    expect(await seitenText(page)).toBe(lesbar(tx.impressum.text));
    await page.goto('/#/datenschutz');
    await expect(page.getByRole('heading', { name: 'Datenschutzerklärung', level: 1 })).toBeVisible();
    expect(await seitenText(page)).toBe(lesbar(tx.datenschutz.text));
    // die Schrift kommt vom Gerät: Inter ist wirklich geladen, nicht nur eine Ersatzschrift
    expect(await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('16px Inter')))).toBe(true);
    await context.setOffline(false);
  });
});

/*
  Die Erklärung sagt: „Einzelne Personen entfernst du vor dem Start aus der Teilnehmerliste; nach dem Start kannst du
  ihren Namen entfernen, Zeiten und Plätze bleiben dann ohne Namen erhalten.“ (design/AENDERUNGEN.md, „Namen entfernen“)
*/
test.describe('Zusage der Datenschutzerklärung: Namen entfernen nach dem Start', () => {
  const FRAGE = 'Der Name wird gelöscht. Zeiten und Plätze bleiben erhalten. Das lässt sich nicht rückgängig machen.';
  const nav = (page: Page, name: string) => page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name }).click();

  test('Läufer-Details im Korrekturmodus: „Namen entfernen“ mit Rückfrage – danach steht überall „Startnummer 01“, Zeit und Platz bleiben', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await starten(page);
    await page.clock.fastForward(600_000);
    await kachel(page, 'Anna').click();
    await page.clock.fastForward(20_000);
    await kachel(page, 'Ben').click();
    await aktion(page, 'Korrekturmodus');
    await korrektur.waehle(page, 'Anna');
    const zeit = (await korrektur.erfassungen(page).locator('.kr-zeit').innerText()).trim();
    expect(zeit).toMatch(/^10:0\d$/);
    // unauffällig am Ende der Karte: unter „Status ändern“
    const knopf = page.getByRole('button', { name: 'Namen entfernen', exact: true });
    await expect(knopf).toBeVisible();
    expect(await knopf.evaluate(k => k === k.parentElement!.lastElementChild && getComputedStyle(k).backgroundColor === 'rgba(0, 0, 0, 0)')).toBe(true);
    await knopf.scrollIntoViewIfNeeded();
    await pruefeAnsicht(page);

    // Rückfrage; „Abbrechen“ ändert nichts
    await knopf.click();
    const frage = page.getByRole('alertdialog', { name: 'Namen entfernen?' });
    await expect(frage).toContainText(FRAGE);
    await expect(frage).toContainText('Anna · 01');
    await pruefeAnsicht(page);
    await frage.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(korrektur.karte(page)).toContainText('Anna');

    await knopf.click();
    await frage.getByRole('button', { name: 'Namen entfernen', exact: true }).click();
    await expect(page.getByText('Name entfernt. Es steht jetzt überall „Startnummer 01“.')).toBeVisible();
    await expect(korrektur.karte(page)).toContainText('Startnummer 01');
    await expect(korrektur.erfassungen(page)).toContainText(zeit);
    await expect(page.getByText('Anna')).toHaveCount(0);
    // die Zeile gibt es für diese Person nicht mehr, für andere schon
    await expect(knopf).toHaveCount(0);
    await korrektur.zu(page);
    await expect(korrektur.person(page, 'Startnummer 01')).toContainText(`✓ im Ziel · ${zeit}`);
    await korrektur.waehle(page, 'Ben');
    await expect(knopf).toBeVisible();
    await korrektur.beenden(page);

    // Race Control und Leaderboard
    // auf der Kachel steht die Nummer schon groß: dort „ohne Namen“ statt „Startnummer 01“
    await expect(kachel(page, 'ohne Namen')).toContainText('✓');
    await expect(kachel(page, 'ohne Namen').locator('.nr')).toHaveText('01');
    await expect(kachel(page, 'Startnummer 01')).toHaveCount(0);
    await nav(page, 'Leaderboard');
    await expect(page.getByRole('region', { name: 'Leaderboard' }).getByRole('button', { name: /Startnummer 01/ })).toContainText(zeit);
    await expect(page.getByText('Anna')).toHaveCount(0);

    // nach dem Neuladen und in den Event-Einstellungen: Das Namensfeld ist leer, entfernen lässt sich weiter niemand
    await neuLaden(page);
    await nav(page, 'Einstellungen');
    const feld = page.getByRole('textbox', { name: 'Name von Startnummer 01' });
    await expect(feld).toHaveValue('');
    await expect(feld).toHaveAttribute('placeholder', 'Startnummer 01');
    await feld.focus(); await feld.blur(); // ein leeres Feld zu verlassen ist kein Fehler
    await expect(page.getByText('Bitte einen Namen eingeben')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Startnummer 01 entfernen' })).toBeDisabled();
    await expect(page.getByText('Anna')).toHaveCount(0);

    // Rennende: Siegerehrung, Endstand, Urkunde und Ergebnisliste nennen „Startnummer 01“
    await nav(page, 'Race Control');
    await page.clock.fastForward(60_000);
    await kachel(page, 'Cleo').click();
    await page.getByRole('link', { name: 'Zur Siegerehrung' }).click();
    await expect(page.getByRole('list', { name: 'Podest' }).getByRole('listitem').filter({ hasText: 'Startnummer 01' })).toBeVisible();
    await expect(page.getByText('Anna')).toHaveCount(0);
    await nav(page, 'Einstellungen');
    const laden = page.waitForEvent('download');
    await page.getByRole('button', { name: /^Ergebnisliste exportieren/ }).click();
    const buch = new ExcelJS.Workbook();
    await buch.xlsx.readFile(await (await laden).path());
    const blatt = buch.worksheets[0]!;
    expect([3, 4, 5].map(r => (blatt.getRow(r).values as unknown[]).slice(1, 4))).toEqual([[1, 'Startnummer 01', 1], [2, 'Ben', 2], [3, 'Cleo', 3]]);
    const id = page.url().match(/event\/([^/]+)/)![1]!;
    await page.goto(`/#/event/${id}/urkunden`);
    await expect(page.getByRole('img', { name: 'Urkunden drucken' })).toBeVisible();
    await expect(page.getByText('Startnummer 01').first()).toBeVisible();
    await expect(page.getByText('Anna')).toHaveCount(0);

    // eine neu gedruckte Startnummer trägt keinen Namen mehr
    await page.goto(`/#/event/${id}/startnummern`);
    await expect(page.getByRole('img', { name: 'Startnummern drucken' })).toBeVisible();
    await expect(page.getByText('Anna')).toHaveCount(0);
    await expect(page.getByText('01', { exact: true }).first()).toBeVisible();

    // auch im abgeschlossenen Event: über „Korrekturmodus“ bei „Rennen beendet“
    await page.goto(`/#/event/${id}`);
    await page.getByRole('button', { name: 'Korrekturmodus', exact: true }).click();
    await korrektur.waehle(page, 'Ben');
    await page.getByRole('button', { name: 'Namen entfernen', exact: true }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Namen entfernen', exact: true }).click();
    await expect(korrektur.karte(page)).toContainText('Startnummer 02');
    await expect(page.getByText('Ben', { exact: true })).toHaveCount(0);
    await zuMeineEvents(page);
    await expect(page.getByText('Startnummer 01').first()).toBeVisible(); // Sieg auf der Karte in „Meine Events“
    await expect(page.getByText('Anna')).toHaveCount(0);
  });

  test('vor dem Start bleibt es beim Entfernen der ganzen Person', async ({ page }) => {
    await bisRennenBereit(page, 'Sonntagslauf', { teilnehmer: ['Anna', 'Ben', 'Cleo'] });
    await nav(page, 'Einstellungen');
    await expect(page.getByRole('button', { name: 'Namen entfernen' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Ben entfernen' }).click();
    await expect(page.getByRole('textbox', { name: /^Name von/ })).toHaveCount(2);
  });
});

test.describe('Zusage der Datenschutzerklärung: nichts geht an fremde Server', () => {
  test('der Wächter schlägt an, sobald die App eine fremde Adresse aufruft – Abruf, Bild, Skript oder Zählpixel', async ({ page, fremdeAdressen }) => {
    await start(page);
    expect(fremdeAdressen).toEqual([]); // die App selbst ruft beim Start nichts Fremdes auf
    await page.route('https://fremd.example/**', anfrage => anfrage.abort());
    await page.evaluate(async () => {
      await fetch('https://fremd.example/statistik?seite=start').catch(() => null);
      await new Promise(fertig => { const bild = new Image(); bild.onload = bild.onerror = fertig; bild.src = 'https://fremd.example/pixel.gif'; });
      await new Promise(fertig => { const skript = document.createElement('script'); skript.onload = skript.onerror = fertig; skript.src = 'https://fremd.example/analyse.js'; document.head.append(skript); });
      navigator.sendBeacon('https://fremd.example/messpunkt', 'x');
    });
    await expect.poll(() => fremdeAdressen).toEqual(['https://fremd.example/statistik?seite=start', 'https://fremd.example/pixel.gif', 'https://fremd.example/analyse.js', 'https://fremd.example/messpunkt']);
    // Ohne diese Zeile würde der Test jetzt scheitern – genau das soll der Wächter in allen anderen Tests tun.
    fremdeAdressen.length = 0;
    // eigene Adressen zählen nicht
    await page.evaluate(() => fetch('/manifest.webmanifest').then(a => a.ok));
    expect(fremdeAdressen).toEqual([]);
    // außer der Reichweitenmessung: In der Test-Fassung (wie in jeder Vorschau) darf die App auch sie nicht aufrufen
    await page.evaluate(() => fetch('/_vercel/insights/view', { method: 'POST', body: '{}' }).catch(() => null));
    await expect.poll(() => fremdeAdressen.map(a => new URL(a).pathname)).toEqual(['/_vercel/insights/view']);
    fremdeAdressen.length = 0;
  });

  test('die fertig gebaute App enthält keine Adresse eines fremden Servers', async () => {
    const ordner = join(import.meta.dirname, '..', 'app', 'dist');
    const dateien = (readdirSync(ordner, { recursive: true }) as string[]).filter(d => /\.(js|css|html|webmanifest|json|svg|txt|xml)$/.test(d));
    expect(dateien.length).toBeGreaterThan(5);
    const adressen = new Map<string, string>();
    for (const d of dateien) for (const [, host] of readFileSync(join(ordner, d), 'utf8').matchAll(/(?:https?|wss?):\/\/([a-z0-9][a-z0-9.-]*)/gi)) adressen.set(host!.toLowerCase(), d);
    /*
      Erlaubt sind nur Kennungen und Hinweise, die nie aufgerufen werden: Namensräume in SVG- und Excel-Dateien
      (www.w3.org, schemas.openxmlformats.org) und Verweise in Fehlertexten der Oberflächen-Bibliothek (react.dev)
      und des Offline-Bausteins (bit.ly). Seit Teilpaket 2.19 dazu zwei Namen aus dem Paket der Reichweitenmessung:
      ein Verweis auf die Anleitung in einem Fehlertext (vercel.com) und die Adresse des Entwickler-Skripts
      (va.vercel-scripts.com) – die App stellt das Paket fest auf „senden“, dann kommt das Mess-Skript von der eigenen
      Adresse (tests/neu/messung.test.ts); der Wächter oben schlüge an, würde eine der Adressen je aufgerufen.
      Kommt hier ein Name dazu, ist zuerst die Datenschutzerklärung zu prüfen.
    */
    const erlaubt = ['www.w3.org', 'schemas.openxmlformats.org', 'react.dev', 'bit.ly', 'vercel.com', 'va.vercel-scripts.com'];
    expect([...adressen].filter(([host]) => !erlaubt.includes(host)).map(([host, datei]) => `${host} (${datei})`)).toEqual([]);
    // Reichweitenmessung: nur Vercel Web Analytics über die eigene Adresse – kein Speed Insights, kein anderer Dienst
    const alles = dateien.map(d => readFileSync(join(ordner, d), 'utf8')).join('\n');
    expect(alles).toContain('/_vercel/insights/script.js');
    expect(alles).not.toMatch(/_vercel\/speed-insights|vitals\.vercel|googletagmanager|google-analytics|plausible|matomo|posthog|sentry/i);
  });
});
