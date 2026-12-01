// Zahlen und Längen für die Anzeige (deutsche Schreibweise). Die Einheiten stehen fest: unter 1 km Meter, sonst Kilometer.

/** 2.19 → „2,19“ · 5 → „5“ · 0.5 → „0,5“ (höchstens zwei Nachkommastellen). */
export function zahlText(n: number, stellen = 2): string {
  return (Math.round(n * 10 ** stellen) / 10 ** stellen).toLocaleString('de-DE', { maximumFractionDigits: stellen });
}

/** Länge in Kilometern → „400 m“, „5 km“, „2,19 km“. Ohne Länge: leer. */
export function laengeText(km: number): string {
  if (!(km > 0)) return '';
  return km < 1 ? `${Math.round(km * 1000)} m` : `${zahlText(km)} km`;
}
