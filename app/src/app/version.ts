/*
  Stand der App: Datum des Bauens und Kurzkennung des Stands (design/AENDERUNGEN.md, „Beta-Kennzeichnung und Feedback“:
  die App-Version steht im Betreff der Feedback-E-Mail). Wird beim Bauen eingesetzt (vite.config.ts).
*/
declare const __LAPS_STAND__: string | undefined;

export const STAND: string = typeof __LAPS_STAND__ === 'string' && __LAPS_STAND__ ? __LAPS_STAND__ : 'Entwicklung';
