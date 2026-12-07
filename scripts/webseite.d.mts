// Typen für scripts/webseite.mjs (für tests/neu/webseite.test.ts)
export const SCHRIFTEN: [string, number][];
export function abschnitt(vorlage: string, titel: string): string;
export function rechtsseite(titel: string, text: string): string;
export function dateien(): Record<string, string | Buffer>;
