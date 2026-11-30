import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Die neue App liegt in app/. Gebaut wird nach app/dist. Das zweite Vercel-Projekt hat app/ als Root Directory
// und liest app/vercel.json; das Projekt „laps“ (App 2.1) sieht diese Datei nicht.
export default defineConfig({
  root: 'app',
  plugins: [
    react(),
    // Offline: Der Service Worker legt alle Dateien der App auf dem Gerät ab. Dateiliste und Versionen
    // entstehen beim Bauen. Eine neue Version wird nie von selbst übernommen (siehe app/NeueVersion.tsx).
    VitePWA({
      registerType: 'prompt',
      injectRegister: null,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'LAPS',
        short_name: 'LAPS',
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
