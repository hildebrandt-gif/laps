// Erzeugt die App-Symbole (Home-Bildschirm, Browser-Tab) aus dem LAPS-Logo.
// Aufruf: node scripts/icons.mjs – nur nötig, wenn sich das Logo ändert. Die Bilder liegen in app/public/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'app/public');
const font = fs.readFileSync(path.join(root, 'node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-900-italic.woff2')).toString('base64');

// rand: Anteil der Kante, der frei bleibt (maskierbare Symbole brauchen mehr Rand)
const seite = (px, rand) => `<!doctype html><html><head><style>
@font-face { font-family: B; font-weight: 900; font-style: italic; src: url(data:font/woff2;base64,${font}) format('woff2'); }
html, body { margin: 0; width: ${px}px; height: ${px}px; background: #0B0B0C; }
.i { width: 100%; height: 100%; display: flex; flex-direction: column; justify-content: center; padding: 0 ${rand * 100}%; box-sizing: border-box; gap: ${px * 0.035}px; }
.s { display: flex; flex-direction: column; gap: ${px * 0.028}px; }
.s span { display: block; height: ${px * 0.034}px; border-radius: ${px * 0.02}px; background: #FF5A2C; }
.n { font-family: B; font-style: italic; font-weight: 900; color: #F4F2ED; font-size: ${px * (0.44 - rand * 0.55)}px; line-height: 0.9; letter-spacing: 0.02em; }
</style></head><body><div class="i"><div class="s"><span style="width:46%"></span><span style="width:33%"></span><span style="width:20%"></span></div><div class="n">LAPS</div></div></body></html>`;

const exe = fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined;
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
for (const [name, px, rand] of [['icon-512.png', 512, 0.14], ['icon-192.png', 192, 0.14], ['icon-maskierbar-512.png', 512, 0.22], ['apple-touch-icon.png', 180, 0.14]]) {
  const page = await browser.newPage({ viewport: { width: px, height: px }, deviceScaleFactor: 1 });
  await page.setContent(seite(px, rand));
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(out, name) });
  await page.close();
}
await browser.close();
fs.writeFileSync(path.join(out, 'favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0B0B0C"/><rect x="14" y="20" width="36" height="6" rx="3" fill="#FF5A2C"/><rect x="14" y="30" width="26" height="6" rx="3" fill="#FF5A2C"/><rect x="14" y="40" width="16" height="6" rx="3" fill="#FF5A2C"/></svg>\n`);
console.log('Symbole geschrieben nach app/public/');
