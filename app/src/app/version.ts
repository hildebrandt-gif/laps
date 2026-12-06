/*
  Stand der App: Datum des Bauens und Kurzkennung des Stands (design/AENDERUNGEN.md, „Beta-Kennzeichnung und Feedback“:
  die App-Version steht im Betreff der Feedback-E-Mail). Wird beim Bauen eingesetzt (vite.config.ts).
*/
declare const __APP_STAND__: string | undefined;

export const STAND: string = typeof __APP_STAND__ === 'string' && __APP_STAND__ ? __APP_STAND__ : 'Entwicklung';
