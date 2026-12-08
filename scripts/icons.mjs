// Legt die App-Symbole (Home-Bildschirm, Browser-Tab) aus design/logo/ in app/public/ ab.
// Aufruf: node scripts/icons.mjs – nur nötig, wenn sich die Dateien in design/logo/ ändern.
// Die Webseite bekommt Favicon und Apple-Symbol über `npm run webseite`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const quelle = path.join(root, 'design/logo');
const ziel = path.join(root, 'app/public');

// unverändert übernommen (tests/neu/umbenennung.test.ts vergleicht die Dateien)
for (const [von, nach] of [['favicon.svg', 'favicon.svg'], ['icon-192.png', 'icon-192.png'], ['icon-512.png', 'icon-512.png'], ['apple-touch-icon-180.png', 'apple-touch-icon.png']]) {
  fs.copyFileSync(path.join(quelle, von), path.join(ziel, nach));
}

// maskierbares Symbol: anyrace-app-icon.svg ohne runde Ecken, 512 px, Fläche bis in die Ecken gefüllt
const svg = fs.readFileSync(path.join(quelle, 'anyrace-app-icon.svg'), 'utf8');
const exe = fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined;
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
const page = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 });
await page.setContent(`<!doctype html><html><head><style>html, body { margin: 0; width: 512px; height: 512px; background: #0B0B0C; } svg { display: block; width: 512px; height: 512px; }</style></head><body>${svg}</body></html>`);
await page.screenshot({ path: path.join(ziel, 'icon-maskierbar-512.png') });
await browser.close();
console.log('Symbole geschrieben nach app/public/');
