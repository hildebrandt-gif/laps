import fs from 'node:fs';
import { defineConfig } from '@playwright/test';

// Browser-Tests der neuen App: gebaute App (wie auf Vercel) in iPad- und Smartphone-Größe.
// Dazu die Webseite anyrace.app (Ordner webseite/, Tests in e2e/webseite/) in Desktop- und Smartphone-Größe.
const chromium = fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined;
const WEBSEITE = 'http://localhost:4174';

export default defineConfig({
  testDir: 'e2e',
  testIgnore: '**/webseite/**', // die Tests der Webseite laufen nur in den Projekten „Webseite …“
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    trace: 'off',
    launchOptions: chromium ? { executablePath: chromium } : {}
  },
  projects: [
    { name: 'iPad quer', use: { viewport: { width: 1180, height: 820 }, hasTouch: true } },
    { name: 'iPad hoch', use: { viewport: { width: 820, height: 1180 }, hasTouch: true } },
    { name: 'Smartphone', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: 'Desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'Webseite Desktop', testDir: 'e2e/webseite', testIgnore: '**/bilder.spec.ts', use: { baseURL: WEBSEITE, viewport: { width: 1440, height: 900 } } },
    { name: 'Webseite Smartphone', testDir: 'e2e/webseite', testIgnore: '**/bilder.spec.ts', use: { baseURL: WEBSEITE, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    // erzeugt die Bildschirmfotos der Webseite aus der App; nur über „npm run webseite:bilder“
    ...(process.env.WEBSEITE_BILDER ? [{ name: 'Webseite Bilder', testDir: 'e2e/webseite', testMatch: '**/bilder.spec.ts', testIgnore: [] }] : [])
  ],
  webServer: [
    { command: 'npm run build && npm run preview -- --strictPort', url: 'http://localhost:4173', reuseExistingServer: !process.env.CI, timeout: 120000 },
    { command: 'node scripts/webseite-server.mjs 4174', url: WEBSEITE, reuseExistingServer: !process.env.CI, timeout: 30000 }
  ]
});
