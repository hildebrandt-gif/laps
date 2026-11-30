import fs from 'node:fs';
import { defineConfig } from '@playwright/test';

// Browser-Tests der neuen App: gebaute App (wie auf Vercel) in iPad- und Smartphone-Größe.
const chromium = fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined;

export default defineConfig({
  testDir: 'e2e',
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
    { name: 'Desktop', use: { viewport: { width: 1440, height: 900 } } }
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120000
  }
});
