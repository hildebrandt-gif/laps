/*
  Reichweitenmessung in der veröffentlichten Fassung (design/AENDERUNGEN.md, „Reichweitenmessung (Teilpaket 2.19)“;
  Datenschutzerklärung, Nr. 5). Nur hier ist die App so gebaut, wie Vercel die veröffentlichte Fassung baut
  (playwright.config.ts, Projekt „Messung“); in allen anderen Browser-Tests misst sie nichts (e2e/hilfen.ts).

  Statt des Mess-Skripts von Vercel läuft ein Nachbau mit derselben Schnittstelle (e2e/messSkript.ts) – so sieht der
  Test genau, was die App übertragen würde. Geprüft wird: Aufruf und drei Zählpunkte, nur mit dem Format; keine Namen, Titel, Zeiten oder
  Kennungen, auch nicht in der Adresse; ohne Netz nichts, und nichts wird nachgereicht. Nur erfundene Namen.
*/
import type { BrowserContext, Page } from '@playwright/test';
import { test, expect, aktion, bisRennenBereit, kachel, legeEventAn, start, starten } from '../hilfen';
import { NACHBAU } from '../messSkript';

interface Gesendet { o: string; en?: string; ed?: Record<string, unknown> }

/** Horcht mit: was das Mess-Skript lädt und was es sendet (auch Versuche ohne Netz). */
async function horche(context: BrowserContext) {
  const geladen: string[] = [], roh: string[] = [];
  context.on('request', anfrage => {
    const weg = new URL(anfrage.url()).pathname;
    if (!weg.startsWith('/_vercel/')) return;
    if (anfrage.method() === 'POST') roh.push(anfrage.postData() ?? ''); else geladen.push(weg);
  });
  await context.route('**/_vercel/insights/script.js', anfrage => anfrage.fulfill({ contentType: 'text/javascript', body: NACHBAU }));
  await context.route(/\/_vercel\/insights\/(view|event)$/, anfrage => anfrage.fulfill({ status: 200, body: '' }));
  const gesendet = (): Gesendet[] => roh.map(text => JSON.parse(text) as Gesendet);
  /** dieselben Einträge in fester Reihenfolge: erst der Aufruf, dann die Zählpunkte, wie sie kamen */
  const sortiert = () => [...gesendet()].sort((a, b) => Number(!!a.en) - Number(!!b.en));
  return { geladen, roh, gesendet, sortiert };
}

const beenden = async (page: Page) => {
  await aktion(page, 'Rennen beenden');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Rennen beenden' }).click();
  await expect(page.getByText('Rennen beendet').first()).toBeVisible();
};

test.describe('Reichweitenmessung in der veröffentlichten Fassung', () => {
  test('eigenes Event: Aufruf, „Event angelegt“ und „Rennen beendet“ – jeweils nur mit dem Format, ohne Namen, Titel oder Kennung', async ({ page, context, baseURL }) => {
    const { geladen, roh, sortiert } = await horche(context);
    const app = baseURL + '/';
    await bisRennenBereit(page, 'Geheimer Vereinslauf', { teilnehmer: ['Lena Beispiel', 'Jonas Muster', 'Mira Probe'] });
    expect(geladen).toEqual(['/_vercel/insights/script.js']); // von der eigenen Adresse, einmal
    await expect.poll(sortiert).toEqual([{ o: app }, { o: app, en: 'Event angelegt', ed: { format: 'classic-race' } }]);
    const kennung = /#\/event\/([^/]+)/.exec(page.url())![1]!;

    await starten(page);
    await kachel(page, 'Lena').click();
    await kachel(page, 'Jonas').click();
    await expect.poll(sortiert).toHaveLength(2); // Start und Zieleinläufe werden nicht gezählt
    await beenden(page);
    const erwartet = [{ o: app }, { o: app, en: 'Event angelegt', ed: { format: 'classic-race' } }, { o: app, en: 'Rennen beendet', ed: { format: 'classic-race' } }];
    await expect.poll(sortiert).toEqual(erwartet);

    // Leaderboard, Einstellungen, Urkunden: weitere Ansichten werden nicht gezählt
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Leaderboard' }).click();
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
    await expect(page).toHaveURL(/einstellungen$/);
    await page.waitForTimeout(300);
    expect(sortiert()).toEqual(erwartet);

    // neu geladen mitten im Event: Der Aufruf wird gezählt – ohne die Kennung des Events aus der Adresse
    expect(page.url()).toContain(kennung);
    await page.reload();
    await expect.poll(sortiert).toEqual([{ o: app }, { o: app }, ...erwartet.slice(1)]);

    // in allem, was je übertragen wurde: kein Name, kein Titel, keine Kennung, keine Zeit, keine Teilnehmerzahl
    const alles = roh.join('\n');
    for (const verboten of ['Lena', 'Beispiel', 'Jonas', 'Muster', 'Mira', 'Vereinslauf', kennung, '#', 'event/']) expect(alles, verboten).not.toContain(verboten);
    for (const eintrag of sortiert()) {
      expect(Object.keys(eintrag).sort()).toEqual(eintrag.en ? ['ed', 'en', 'o'] : ['o']);
      if (eintrag.ed) expect(Object.keys(eintrag.ed)).toEqual(['format']);
    }
  });

  test('Direktlink der Webseite: der Aufruf zählt mit „?probe=pace-up“, dazu „Proberennen gestartet“; ein beendetes Proberennen zählt nicht als Rennen', async ({ page, context, baseURL }) => {
    const { sortiert, roh } = await horche(context);
    const app = baseURL + '/';
    await page.goto('/?probe=pace-up');
    await expect(page.getByText('Startbereit', { exact: true }).first()).toBeVisible();
    const erwartet = [{ o: app + '?probe=pace-up' }, { o: app, en: 'Proberennen gestartet', ed: { format: 'pace-up' } }];
    await expect.poll(sortiert).toEqual(erwartet);
    expect(new URL(page.url()).search).toBe(''); // die App hat den Zusatz längst aus der Adresse genommen

    await starten(page);
    await expect(kachel(page, 'Mia')).toBeVisible({ timeout: 10_000 });
    await kachel(page, 'Mia').click();
    await beenden(page);
    await page.waitForTimeout(300);
    expect(sortiert()).toEqual(erwartet);
    expect(roh.join('\n')).not.toMatch(/Mia|Rennen beendet/);

    // Proberennen über die Auswahl in der App: wieder nur der Zählpunkt mit dem Format
    await page.goto('/#/');
    await page.getByRole('button', { name: 'Proberennen starten' }).first().click();
    await page.getByRole('alertdialog', { name: 'Proberennen' }).getByRole('button', { name: /Classic Race/ }).click();
    await expect(page.getByText('Startbereit', { exact: true }).first()).toBeVisible();
    await expect.poll(sortiert).toEqual([...erwartet, { o: app, en: 'Proberennen gestartet', ed: { format: 'classic-race' } }]);
  });

  test('ohne Netz wird nichts gesendet und nichts nachgereicht; die App arbeitet weiter', async ({ page, context, baseURL }) => {
    const { geladen, roh, sortiert } = await horche(context);
    const app = baseURL + '/';
    await page.goto('/#/einstellungen');
    await expect(page.getByRole('status').filter({ hasText: 'Offline bereit' })).toBeVisible({ timeout: 20_000 });
    await expect.poll(sortiert).toEqual([{ o: app }]);

    // App ohne Netz geöffnet: Sie lädt vom Gerät; das Mess-Skript wird gar nicht erst angefragt. Event anlegen, Rennen
    // fahren und beenden geht wie immer – gezählt wird nichts, auch kein Versuch.
    await context.setOffline(true);
    await bisRennenBereit(page, 'Lauf im Funkloch', { format: 'Pace Up', teilnehmer: ['Lena Beispiel', 'Jonas Muster'] });
    expect(await page.evaluate(() => [typeof (window as { va?: unknown }).va, document.querySelectorAll('script[src*="_vercel"]').length])).toEqual(['undefined', 0]);
    await starten(page);
    await kachel(page, 'Lena').click();
    await beenden(page);
    expect({ geladen: geladen.length, gesendet: roh.length }).toEqual({ geladen: 1, gesendet: 1 });

    // Netz wieder da: Die Messung beginnt mit dem Aufruf der App – das Versäumte wird nicht nachgereicht
    await context.setOffline(false);
    await expect.poll(sortiert).toEqual([{ o: app }, { o: app }]);
    await page.waitForTimeout(400);
    expect(sortiert()).toEqual([{ o: app }, { o: app }]);

    // Netz fällt im Betrieb weg (das Mess-Skript ist geladen): wieder nichts, und danach wird nichts nachgereicht
    await context.setOffline(true);
    await page.getByRole('link', { name: 'Zu Meine Events' }).click();
    await legeEventAn(page, 'Zweiter Lauf', { format: 'Pace Race', bis: 2 });
    await context.setOffline(false);
    await page.waitForTimeout(400);
    expect(sortiert()).toEqual([{ o: app }, { o: app }]);

    // mit Netz wird wieder gezählt
    await page.getByRole('link', { name: /Meine Events|Abbrechen|Zurück/ }).first().click();
    await legeEventAn(page, 'Dritter Lauf', { format: 'Pace Race', bis: 2 });
    await expect.poll(sortiert).toEqual([{ o: app }, { o: app }, { o: app, en: 'Event angelegt', ed: { format: 'pace-race' } }]);
    expect(roh.join('\n')).not.toMatch(/Funkloch|Lauf|Lena|Jonas/);
  });

  test('fehlt das Mess-Skript oder antwortet der Server mit einem Fehler, merkt man in der App nichts davon', async ({ page, context }) => {
    const fehler: string[] = [];
    page.on('pageerror', e => fehler.push(e.message));
    await context.route('**/_vercel/insights/script.js', anfrage => anfrage.fulfill({ status: 404, contentType: 'text/plain', body: 'nicht da' }));
    await start(page);
    await bisRennenBereit(page, 'Lauf ohne Messung', { teilnehmer: ['Lena Beispiel', 'Jonas Muster'] });
    await starten(page);
    await kachel(page, 'Lena').click();
    await beenden(page);
    await expect(page.getByRole('alert')).toHaveCount(0);
    expect(fehler).toEqual([]);
  });
});
