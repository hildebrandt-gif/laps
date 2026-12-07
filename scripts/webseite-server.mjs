// Liefert den Ordner webseite/ für die Browser-Tests aus – so, wie Vercel es tut: Adressen ohne „.html“
// (/impressum) und die Kopfzeilen aus webseite/vercel.json (vor allem die Vorgabe, nur Inhalte der eigenen Adresse zu laden).
// Aufruf: node scripts/webseite-server.mjs [Port]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ordner = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'webseite');
const port = Number(process.argv[2]) || 4174;
const { headers: regeln } = JSON.parse(fs.readFileSync(path.join(ordner, 'vercel.json'), 'utf8'));
const ARTEN = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json' };

http.createServer((anfrage, antwort) => {
  const weg = decodeURIComponent(new URL(anfrage.url, 'http://x').pathname);
  for (const regel of regeln) if (new RegExp('^' + regel.source + '$').test(weg)) for (const k of regel.headers) antwort.setHeader(k.key, k.value);
  // wie „cleanUrls“: /impressum liefert impressum.html, /impressum.html leitet dorthin um
  if (weg.endsWith('.html')) { antwort.writeHead(308, { Location: weg.slice(0, -5).replace(/\/index$/, '/') }); antwort.end(); return; }
  let datei = path.join(ordner, weg.endsWith('/') ? weg + 'index.html' : weg);
  if (!path.extname(datei)) datei += '.html';
  if (!datei.startsWith(ordner + path.sep) || path.basename(datei) === 'vercel.json' || !fs.existsSync(datei) || !fs.statSync(datei).isFile()) { antwort.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); antwort.end('Nicht gefunden'); return; }
  antwort.writeHead(200, { 'Content-Type': ARTEN[path.extname(datei)] ?? 'application/octet-stream' });
  fs.createReadStream(datei).pipe(antwort);
}).listen(port, () => console.log(`Webseite: http://localhost:${port}`));
