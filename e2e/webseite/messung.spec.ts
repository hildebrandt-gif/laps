/*
  Reichweitenmessung auf der Webseite (design/AENDERUNGEN.md, „Reichweitenmessung (Teilpaket 2.19)“; Datenschutzerklärung,
  Nr. 5): Vercel Web Analytics zählt Seitenaufrufe, nur auf der veröffentlichten Webseite. Unter welchen Adressen
  messung.js misst (anyrace.app, www.anyrace.app) und unter welchen nicht, prüft tests/neu/webseite.test.ts; dass der
  Testserver wie jede Vorschau nichts misst, prüft jeder Test in seite.spec.ts.

  Hier geht es um das Zusammenspiel im Browser, ohne eine echte Adresse aufzurufen: Für diesen Test wird messung.js so
  ausgeliefert, als wäre der Testserver die veröffentlichte Adresse – sonst unverändert und mit den Kopfzeilen aus
  webseite/vercel.json, damit die Vorgabe „nur Inhalte der eigenen Adresse“ mitgeprüft wird. Statt des Mess-Skripts
  von Vercel läuft der Nachbau aus e2e/messSkript.ts.
*/
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { NACHBAU } from '../messSkript';

test('wie unter der veröffentlichten Adresse: jeder Seitenaufruf wird einmal gezählt – nur die Seite, ohne Zusätze, ohne Cookie und ohne Speicher', async ({ page, context, baseURL }) => {
  const meldungen: string[] = [], geladen: string[] = [], gesendet: unknown[] = [], fremd: string[] = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') meldungen.push(m.text()); });
  page.on('pageerror', f => meldungen.push(String(f)));
  context.on('request', anfrage => { if (new URL(anfrage.url()).origin !== baseURL) fremd.push(anfrage.url()); });

  const messung = readFileSync(join(import.meta.dirname, '..', '..', 'webseite', 'messung.js'), 'utf8');
  expect(messung.split("ort.hostname !== 'anyrace.app'")).toHaveLength(2);
  await context.route('**/messung.js', anfrage => anfrage.fulfill({ contentType: 'text/javascript; charset=utf-8', body: messung.replace("ort.hostname !== 'anyrace.app'", "ort.hostname !== 'localhost'") }));
  await context.route('**/_vercel/insights/script.js', anfrage => { geladen.push(new URL(anfrage.request().url()).pathname); return anfrage.fulfill({ contentType: 'text/javascript', body: NACHBAU }); });
  await context.route('**/_vercel/insights/view', anfrage => { gesendet.push(JSON.parse(anfrage.request().postData() ?? '{}')); return anfrage.fulfill({ status: 200, body: '' }); });

  const antwort = await page.goto('/?fbclid=abc123&name=Lena#ablauf');
  // die Vorgabe der Seite gilt weiter: nur Inhalte der eigenen Adresse – und das Mess-Skript sendet nur dorthin
  expect(antwort!.headers()['content-security-policy']).toContain("script-src 'self'; connect-src 'self'");
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deine Leute.Euer Rennen.');
  await expect.poll(() => gesendet).toEqual([{ o: baseURL + '/' }]);
  expect(geladen).toEqual(['/_vercel/insights/script.js']);

  await page.getByRole('contentinfo').getByRole('link', { name: 'Datenschutz' }).click();
  await expect(page.getByRole('heading', { name: 'Datenschutzerklärung', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: '5. Reichweitenmessung' })).toBeVisible();
  await expect.poll(() => gesendet).toEqual([{ o: baseURL + '/' }, { o: baseURL + '/datenschutz' }]);

  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => [document.cookie, localStorage.length, sessionStorage.length])).toEqual(['', 0, 0]);
  expect(fremd).toEqual([]);
  expect(meldungen).toEqual([]); // nichts verweigert: Die Vorgabe der Seite lässt das Mess-Skript und sein Senden zu
});
