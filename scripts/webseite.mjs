// Webseite anyrace.app (design/AENDERUNGEN.md, „Webseite für die Beta“): legt in webseite/ ab, was aus anderen
// Quellen des Repositorys stammt – Schriften, Logo und Symbole, und die Seiten /impressum und /datenschutz mit den
// freigegebenen Texten aus design/rechtstexte/. Die Startseite (index.html) und die Stildatei sind von Hand gesetzt.
// Aufruf: npm run webseite – nur nötig, wenn sich Rechtstexte, Logo oder Schriften ändern. Das Ergebnis wird
// eingecheckt; bei Vercel wird nichts gebaut. Ein Test prüft, dass die eingecheckten Seiten zum Stand der Vorlage passen.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ziel = path.join(root, 'webseite');
const lies = (...teile) => fs.readFileSync(path.join(root, ...teile), 'utf8');

// Schriften: dieselben Dateien wie in der App, nur die Schnitte, die die Seite verwendet
export const SCHRIFTEN = [
  ['inter', 400], ['inter', 600], ['inter', 700], ['inter', 800],
  ['barlow-condensed', 800], ['barlow-condensed', 900]
];

const esc = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** **fett**, E-Mail-Adresse oder Telefonnummer (beide antippbar) – wie in der App (app/src/ansichten/Rechtstext.tsx) */
const AUSZEICHNUNG = /(\*\*[^*]+\*\*|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|\+\d[\d ]{6,}\d)/;
const auszeichnung = text => text.split(AUSZEICHNUNG).map((teil, i) => {
  if (i % 2 === 0) return esc(teil);
  if (teil.startsWith('**')) return `<b>${esc(teil.slice(2, -2))}</b>`;
  if (teil.startsWith('+')) return `<a href="tel:${teil.replace(/ /g, '')}">${esc(teil)}</a>`;
  return `<a href="mailto:${teil}">${esc(teil)}</a>`;
}).join('');

/** Der Abschnitt der Vorlage von einer „## “-Überschrift bis vor die nächste */
export function abschnitt(vorlage, titel) {
  const von = vorlage.indexOf(`## ${titel}\n`);
  if (von < 0) throw new Error(`Abschnitt „${titel}“ fehlt in der Vorlage`);
  const bis = vorlage.indexOf('\n## ', von + 1);
  return vorlage.slice(von, bis === -1 ? undefined : bis).replace(/^\n+|\n+$/g, '');
}

/** Die Absätze der Vorlage: Überschriften wie im Dokument, Anschrift und Kontakt zeilenweise. */
const absaetze = text => text.split(/\n{2,}/).map(absatz => {
  if (absatz.startsWith('## ')) return `<h1>${esc(absatz.slice(3))}</h1>`;
  if (absatz.startsWith('### ')) return `<h2>${esc(absatz.slice(4))}</h2>`;
  const zwischen = /^\*\*([^*]+)\*\*$/.exec(absatz);
  if (zwischen) return `<h3>${esc(zwischen[1])}</h3>`;
  return `<p>${absatz.split(/ {2}\n/).map(auszeichnung).join('<br>\n')}</p>`;
}).join('\n');

export const rechtsseite = (titel, text) => `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titel} · AnyRace</title>
<meta name="theme-color" content="#0B0B0C">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="stylesheet" href="stil.css">
<script src="messung.js" defer></script>
</head>
<body>
<header class="kopf">
  <nav class="kopf-innen" aria-label="Hauptmenü">
    <a class="logo" href="./" aria-label="AnyRace, zur Startseite"><img src="logo.svg" alt="AnyRace" width="132" height="34"></a>
    <a class="knopf knopf-rand kopf-app" href="https://go.anyrace.app/">App öffnen</a>
  </nav>
</header>
<main class="recht">
<a class="recht-zurueck" href="./">‹ Zur Startseite</a>
${absaetze(text)}
</main>
<footer class="fuss">
  <div class="fuss-innen">
    <div class="fuss-marke"><img src="logo.svg" alt="AnyRace" width="93" height="24"><span>Race day for everyone.</span></div>
    <nav class="fuss-links" aria-label="Rechtliches und Kontakt">
      <a href="impressum">Impressum</a>
      <a href="datenschutz">Datenschutz</a>
      <a href="mailto:team@thisdaylab.com?subject=AnyRace">Kontakt</a>
    </nav>
  </div>
</footer>
</body>
</html>
`;

/** Was dieses Skript in webseite/ ablegt: Dateiname → Inhalt */
export function dateien() {
  const vorlage = lies('design/rechtstexte/impressum-datenschutz.md');
  const aus = {
    'impressum.html': rechtsseite('Impressum', abschnitt(vorlage, 'Impressum')),
    'datenschutz.html': rechtsseite('Datenschutz', abschnitt(vorlage, 'Datenschutzerklärung')),
    'logo.svg': fs.readFileSync(path.join(root, 'design/logo/anyrace-logo-negativ.svg')),
    'favicon.svg': fs.readFileSync(path.join(root, 'design/logo/favicon.svg')),
    'apple-touch-icon.png': fs.readFileSync(path.join(root, 'design/logo/apple-touch-icon-180.png'))
  };
  for (const [familie, gewicht] of SCHRIFTEN) {
    const name = `${familie}-latin-${gewicht}-normal.woff2`;
    aus[`schriften/${name}`] = fs.readFileSync(path.join(root, 'node_modules/@fontsource', familie, 'files', name));
  }
  return aus;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [name, inhalt] of Object.entries(dateien())) {
    fs.mkdirSync(path.dirname(path.join(ziel, name)), { recursive: true });
    fs.writeFileSync(path.join(ziel, name), inhalt);
    console.log('webseite/' + name);
  }
}
