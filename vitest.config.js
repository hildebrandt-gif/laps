import { defineConfig } from 'vitest/config';

// Uhrzeiten in Meldungen (z. B. „startet automatisch um 10:15:00“) hängen von der Zeitzone ab – fest auf deutsche Zeit.
process.env.TZ = 'Europe/Berlin';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.{js,ts}'],
    environment: 'node',
    env: { TZ: 'Europe/Berlin' },
    testTimeout: 15000
  }
});
