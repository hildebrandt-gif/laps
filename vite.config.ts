import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Die neue App liegt in app/. Gebaut wird nach app/dist. Das zweite Vercel-Projekt hat app/ als Root Directory
// und liest app/vercel.json; das Projekt „laps“ (App 2.1) sieht diese Datei nicht.
export default defineConfig({
  root: 'app',
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2022' },
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 }
});
