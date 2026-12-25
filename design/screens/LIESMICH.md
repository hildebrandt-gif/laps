# Design-Prototyp: bearbeiten und ansehen

Stand: 25.12.2026 · Der Prototyp (`.dc.html`) wird nicht mehr gepflegt; Maßstab für neue Ansichten ist die gebaute App. Diese Anleitung stand bis zum 17.12.2026 in der Übergabe-Datei des Claude-Projekts und liegt hier, damit sie nicht verloren geht.

Artefakt: `https://claude.ai/artifact/Qiu7TyPdjP1HqiqpW9ePTV` (trägt in Teilen noch den alten Namen).

## Arbeiten am Prototyp

- Dateien sind `.dc.html` mit Inline-Styles; Platzhalter `{{…}}`, `<sc-for list as>`, `<sc-if value>` (ein `sc-if` pro Rasterzelle), Logik in `class Component extends DCLogic { renderVals() }` mit `this.state` und `this.setState`. Rohes `&` im Text als `&amp;` schreiben, sonst speichert die Seite selbst eine neue Fassung.
- Knöpfe brauchen immer einen eigenen `border` (sonst Standardrand des Browsers).
- Leisten „Nur im Entwurf“ schalten Zustände um und gehören nicht zur App.
- Veröffentlichen (Stand 07.12.2026): mit `publish_files` der Artefakt-Werkzeuge, `slug`, `base_version` (vorher mit `get_artifact` holen), `mode: patch`, je Datei `as: project/<Name>.dc.html` und `path`. Vor Änderungen an `canvas.json` die aktuelle Fassung lesen und zusammenführen, weil die Seite sie selbst ändert. Danach die Dateien nach `design/screens/` (Prototyp) oder `design/webseite/` (Webseite) kopieren, committen und pushen.
- `EventEinstellungen.dc.html` wird direkt gepflegt, nicht mehr über die alten Generator-Skripte.

## Screens ansehen (visuelle Kontrolle)

Geht in der Arbeitsumgebung mit der echten Laufzeit des Design-Typs:

1. Laufzeit holen: `read_file` der Artefakt-Werkzeuge mit `paths: ["artifact-type/dc-runtime.js"]` (kommt als Datei), nach `rt/artifact-type/` legen.
2. Schriften: `npm install @fontsource/barlow-condensed @fontsource/inter @fontsource/dm-mono`.
3. Mit Playwright rendern: Anfragen an `dc.local` aus dem Ordner `project/` bedienen, `/support.js` mit der Laufzeit beantworten, `fonts.googleapis.com` mit lokalem `@font-face`. iPad 1180 × 820, iPhone 390 × 844. Klicks über Selektoren wie `text=…` oder `[aria-label='…']`.

Das Skript (Pfade anpassen):

```js
// Rendert .dc.html-Screens mit der echten Laufzeit des Design-Typs und lokalen Schriften, macht Screenshots.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const D = '/home/claude/work/'; // Arbeitsordner
const FONTS = D + 'fonts/node_modules/@fontsource/';
const face = (fam, dir, w, st) => `@font-face{font-family:'${fam}';font-style:${st};font-weight:${w};src:url(http://dc.local/fonts/${dir}/files/${dir}-latin-${w}-${st}.woff2) format('woff2');}`;
let css = '';
for (const w of [400, 500, 600, 700, 800, 900]) for (const st of ['normal', 'italic']) css += face('Barlow Condensed', 'barlow-condensed', w, st);
for (const w of [400, 500, 600, 700, 800, 900]) css += face('Inter', 'inter', w, 'normal');
for (const w of [400, 500]) css += face('DM Mono', 'dm-mono', w, 'normal');
(async () => {
  const args = process.argv.slice(2); const out = D + 'shots2/'; fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  for (const spec of args) {
    const [name, w0, h0, clicks] = spec.split(':'); const w = +(w0 || 1180), h = +(h0 || 820);
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const errs = [];
    page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
    await page.route('**/*', route => {
      const u = new URL(route.request().url());
      if (u.hostname === 'fonts.googleapis.com') return route.fulfill({ contentType: 'text/css', body: css });
      if (u.hostname !== 'dc.local') return route.abort();
      let f;
      if (u.pathname === '/support.js') f = D + 'rt/artifact-type/dc-runtime.js';
      else if (u.pathname.startsWith('/fonts/')) f = FONTS + u.pathname.slice(7);
      else f = D + 'design/project' + decodeURIComponent(u.pathname);
      if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'nf' });
      const ext = path.extname(f); const ct = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.woff2': 'font/woff2' }[ext] || 'application/octet-stream';
      route.fulfill({ contentType: ct, body: fs.readFileSync(f) });
    });
    await page.goto('http://dc.local/' + name + '.dc.html'); await page.waitForTimeout(900);
    await page.evaluate(() => document.fonts.ready);
    if (clicks) for (const sel of clicks.split('|')) { try { await page.click(sel, { timeout: 2000 }); await page.waitForTimeout(250); } catch (e) { errs.push('click failed ' + sel); } }
    const suffix = clicks ? '-' + clicks.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 30) : '';
    await page.screenshot({ path: out + name + suffix + '.png' });
    // Überlauf-Prüfung: Elemente, deren Text breiter ist als ihr Kasten (abgeschnitten)
    const clipped = await page.evaluate(() => { const r = []; for (const el of document.querySelectorAll('body *')) { const cs = getComputedStyle(el); if (el.children.length === 0 && el.textContent.trim() && (el.scrollWidth > el.clientWidth + 1) && cs.overflow !== 'visible' && el.tagName !== 'INPUT') r.push(el.textContent.trim().slice(0, 40) + ' [' + el.scrollWidth + '>' + el.clientWidth + ']'); } return r.slice(0, 12); });
    console.log(name + suffix, 'body:', await page.evaluate(() => document.body.innerText.length), errs.length ? 'ERR ' + errs.join(' | ') : '', clipped.length ? 'CLIPPED ' + clipped.join(' ; ') : '');
    await page.close();
  }
  await browser.close();
})();
```
