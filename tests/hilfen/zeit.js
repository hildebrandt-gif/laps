// Zeit-Helfer für alle Tests: feste Zeitpunkte statt echter Uhr.

// Fester Bezugszeitpunkt aller Tests: Samstag, 7.11.2026, 10:00:00 Uhr deutscher Zeit (09:00 UTC).
export const T0 = Date.UTC(2026, 10, 7, 9, 0, 0);

// '9:40' → 580000 · '1:02:30' → 3750000 · '9:40.9' → 580900 (Millisekunden)
export function ms(text) {
  if (typeof text === 'number') return text;
  const parts = String(text).split(':').map(Number);
  if (parts.some(Number.isNaN)) throw new Error('Ungültige Zeitangabe im Test: ' + text);
  return Math.round(parts.reduce((acc, p) => acc * 60 + p, 0) * 1000);
}

// Zeitpunkt „so lange nach dem Bezugszeitpunkt“: t('9:40') = T0 + 9 min 40 s
export const t = text => T0 + ms(text);
