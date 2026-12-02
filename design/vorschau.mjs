/*
  Entwurf als Bild rendern (Hilfswerkzeug beim Nachbauen der Screens)
  -------------------------------------------------------------------
  Die Dateien in design/screens sind Vorlagen des Prototyp-Werkzeugs: HTML mit Inline-Styles und den
  Platzhaltern <sc-for>, <sc-if> und {{…}}; die Beispieldaten stehen im Script am Ende jeder Datei.
  Dieses Script füllt die Platzhalter mit den Beispieldaten und speichert ein Bild – zum Vergleich
  mit dem gebauten Screen. Es gehört nicht zur App.

    node design/vorschau.mjs Main                       → design/vorschau/Main.png
    node design/vorschau.mjs Main '{"view":"running"}'  → Zustand wie über die Leiste „Nur im Entwurf“
    node design/vorschau.mjs Main '{}' /pfad/bild.png   → eigenes Ziel
    node design/vorschau.mjs --alle                     → alle Screens
    HOEHE=2400 node design/vorschau.mjs EventEinstellungen → scrollender Screen in voller Länge

  Schriften kommen aus node_modules (@fontsource), nicht aus dem Netz.
*/
import { chromium } from '@playwright/test';
import { readFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HIER = dirname(fileURLToPath(import.meta.url));
const SCREENS = join(HIER, 'screens');
const MODULE = resolve(HIER, '..', 'node_modules', '@fontsource');

function schriften() {
  const css = [];
  const eine = (familie, datei, gewicht, stil) => {
    const pfad = join(MODULE, datei);
    if (!existsSync(pfad)) return;
    const b64 = readFileSync(pfad).toString('base64');
    css.push(`@font-face{font-family:'${familie}';font-weight:${gewicht};font-style:${stil};src:url(data:font/woff2;base64,${b64}) format('woff2')}`);
  };
  for (const g of [600, 700, 800, 900]) for (const s of ['normal', 'italic']) eine('Barlow Condensed', `barlow-condensed/files/barlow-condensed-latin-${g}-${s}.woff2`, g, s);
  for (const g of [400, 500, 600, 700, 800]) eine('Inter', `inter/files/inter-latin-${g}-normal.woff2`, g, 'normal');
  return css.join('\n');
}

// Läuft im Browser: Platzhalter mit den Beispieldaten füllen.
function fuelle(zustand) {
  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = undefined; }
    setState(s) { this.state = Object.assign({}, this.state, s); }
  }
  const script = document.querySelector('script[type="text/x-dc"]');
  let werte = {};
  let groesse = { width: 1180, height: 820 };
  if (script) {
    const props = JSON.parse(script.getAttribute('data-props') || '{}');
    if (props.$preview) groesse = props.$preview;
    const Component = new Function('DCLogic', script.textContent + '\n;return typeof Component === "undefined" ? null : Component;')(DCLogic);
    if (Component) {
      const c = new Component(props);
      if (zustand) c.state = Object.assign({}, c.state, zustand);
      werte = (c.renderVals && c.renderVals()) || {};
    }
  }
  const hole = (scope, pfad) => pfad.trim().split('.').reduce((o, k) => (o == null ? undefined : o[k]), scope);
  const text = (scope, s) => s.replace(/\{\{([^}]*)\}\}/g, (_, p) => { const v = hole(scope, p); return v == null || typeof v === 'function' ? '' : String(v); });
  const roh = (scope, s) => { const m = /^\s*\{\{([^}]*)\}\}\s*$/.exec(s || ''); return m ? hole(scope, m[1]) : s; };

  function bearbeite(knoten, scope) {
    if (knoten.nodeType === 3) { if (knoten.nodeValue.includes('{{')) knoten.nodeValue = text(scope, knoten.nodeValue); return; }
    if (knoten.nodeType !== 1) return;
    const tag = knoten.tagName.toLowerCase();
    if (tag === 'sc-for') {
      const liste = roh(scope, knoten.getAttribute('list')) || [];
      const als = knoten.getAttribute('as') || 'item';
      const vorlage = Array.from(knoten.childNodes);
      const teil = document.createDocumentFragment();
      for (const eintrag of liste) for (const kind of vorlage) { const kopie = kind.cloneNode(true); teil.appendChild(kopie); bearbeite(kopie, Object.assign({}, scope, { [als]: eintrag })); }
      knoten.replaceWith(teil);
      return;
    }
    if (tag === 'sc-if') {
      const an = roh(scope, knoten.getAttribute('value'));
      if (!an || an === 'false') { knoten.remove(); return; }
      const kinder = Array.from(knoten.childNodes);
      const teil = document.createDocumentFragment();
      for (const kind of kinder) teil.appendChild(kind);
      knoten.replaceWith(teil);
      for (const kind of kinder) bearbeite(kind, scope);
      return;
    }
    for (const a of Array.from(knoten.attributes)) if (a.value.includes('{{')) knoten.setAttribute(a.name, text(scope, a.value));
    for (const kind of Array.from(knoten.childNodes)) bearbeite(kind, scope);
  }

  const wurzel = document.querySelector('x-dc') || document.body;
  const helm = wurzel.querySelector('helmet');
  if (helm) { for (const k of Array.from(helm.children)) if (k.tagName !== 'LINK') document.head.appendChild(k); helm.remove(); }
  for (const kind of Array.from(wurzel.childNodes)) bearbeite(kind, werte);
  return groesse;
}

async function rendere(browser, name, zustand, ziel) {
  const quelle = readFileSync(join(SCREENS, name + '.dc.html'), 'utf8').replace(/<script src="\.\/support\.js"><\/script>/, '');
  const seite = await browser.newPage({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1 });
  await seite.route('**/*', r => (r.request().url().startsWith('http://entwurf.lokal/') ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: quelle }) : r.abort()));
  await seite.goto('http://entwurf.lokal/' + name);
  await seite.addStyleTag({ content: schriften() + '\nbody{margin:0}' });
  const groesse = await seite.evaluate(fuelle, zustand);
  // HOEHE=2400 zeigt einen scrollenden Screen in voller Länge
  if (process.env.HOEHE) {
    groesse.height = Number(process.env.HOEHE);
    await seite.evaluate(h => { for (const el of document.querySelectorAll('[style*="height: 820px"]')) el.style.height = h + 'px'; }, groesse.height);
  }
  await seite.setViewportSize({ width: groesse.width, height: groesse.height });
  await seite.evaluate(() => document.fonts.ready);
  mkdirSync(dirname(ziel), { recursive: true });
  await seite.screenshot({ path: ziel, clip: { x: 0, y: 0, width: groesse.width, height: groesse.height } });
  await seite.close();
  return ziel;
}

const [name, zustandText, zielArg] = process.argv.slice(2);
if (!name) { console.error('Aufruf: node design/vorschau.mjs <Screen> [Zustand als JSON] [Zieldatei] · oder --alle'); process.exit(1); }
const browser = await chromium.launch();
try {
  if (name === '--alle') {
    for (const datei of readdirSync(SCREENS).filter(d => d.endsWith('.dc.html'))) {
      const n = datei.replace('.dc.html', '');
      try { console.log(await rendere(browser, n, null, join(HIER, 'vorschau', n + '.png'))); } catch (e) { console.error(n + ': ' + e.message); }
    }
  } else {
    console.log(await rendere(browser, name, zustandText ? JSON.parse(zustandText) : null, zielArg ? resolve(zielArg) : join(HIER, 'vorschau', name + '.png')));
  }
} finally { await browser.close(); }
