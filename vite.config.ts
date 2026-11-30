import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Die neue App liegt in app/. Gebaut wird nach app/dist (so liefert Vercel sie aus, siehe vercel.json).
export default defineConfig({
  root: 'app',
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2022' },
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 }
});
