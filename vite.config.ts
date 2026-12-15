import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { APP_NAME } from './app/src/texte/name';

// Nur für die Browser-Tests (läuft allein unter „vite preview“, nie auf Vercel): Mit dem Cookie
// „laps-test-neue-fassung“ liefert der Testserver einen veränderten Service Worker aus. So sieht der Browser
// „eine neue Version“, und der Test prüft den Hinweis und das Übernehmen.
const neueFassungImTest = (): Plugin => ({
  name: 'laps-test-neue-fassung',
  configurePreviewServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url?.split('?')[0] !== '/sw.js' || !/laps-test-neue-fassung=1/.test(req.headers.cookie ?? '')) { next(); return; }
      res.setHeader('Content-Type', 'text/javascript');
      res.setHeader('Cache-Control', 'no-cache');
      res.end(readFileSync(new URL('./app/dist/sw.js', import.meta.url), 'utf8') + '\n// neue Fassung (Test)');
    });
  }
});

// Der Name der App steht nur in app/src/texte/name.ts – auch Seitentitel und Home-Bildschirm lesen ihn von dort.
const nameImSeitentitel = (): Plugin => ({
  name: 'app-name-im-seitentitel',
  transformIndexHtml: html => html.replaceAll('%APP_NAME%', APP_NAME)
});

// Die neue App liegt in app/. Gebaut wird nach app/dist. Das zweite Vercel-Projekt hat app/ als Root Directory
// und liest app/vercel.json; das Projekt „laps“ (App 2.1) sieht diese Datei nicht.
// Stand der App für „Feedback senden“ und die App-Einstellungen: Datum des Bauens und Kurzkennung des Stands
const kennung = (process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GITHUB_SHA ?? '').slice(0, 7);
const heute = new Date().toISOString().slice(0, 10).split('-').reverse().join('.');
const stand = kennung ? `${heute} · ${kennung}` : heute;

export default defineConfig({
  root: 'app',
  // Reichweitenmessung (app/src/app/messung.ts): nur in der veröffentlichten Fassung. Vercel setzt VERCEL_ENV beim
  // Bauen auf „production“, „preview“ oder „development“; beim Bauen für die Tests fehlt die Angabe.
  define: { __APP_STAND__: JSON.stringify(stand), __APP_MESSUNG__: JSON.stringify(process.env.VERCEL_ENV === 'production') },
  plugins: [
    nameImSeitentitel(),
    neueFassungImTest(),
    react(),
    // Offline: Der Service Worker legt alle Dateien der App auf dem Gerät ab. Dateiliste und Versionen
    // entstehen beim Bauen. Eine neue Version wird nie von selbst übernommen (siehe app/NeueVersion.tsx).
    VitePWA({
      registerType: 'prompt',
      injectRegister: null,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: APP_NAME,
        short_name: APP_NAME,
        description: 'Zeitmessung und Wettkampfmanagement – auch ohne Internet.',
        lang: 'de',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#0B0B0C',
        theme_color: '#0B0B0C',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskierbar-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,svg,webmanifest}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true
      }
    })
  ],
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2022' },
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 }
});
