/*
  Datumsangaben für die Anzeige. Gerechnet wird in ganzen Kalendertagen der Ortszeit; die Texte selbst
  („heute“, „in 3 Tagen“) stehen bei den übrigen Texten.
*/

/** „2026-12-04“ → Datum um Mitternacht Ortszeit; ungültig → null. */
export function leseDatum(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const d = new Date(+m[1]!, +m[2]! - 1, +m[3]!);
  return d.getFullYear() === +m[1]! && d.getMonth() === +m[2]! - 1 && d.getDate() === +m[3]! ? d : null;
}

/** Datum → „2026-12-04“ (Ortszeit). */
export function alsIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Ganze Kalendertage von heute bis zum Datum (0 = heute, 1 = morgen, −1 = gestern); ohne gültiges Datum null. */
export function tageBis(iso: string, jetzt: Date = new Date()): number | null {
  const d = leseDatum(iso);
  if (!d) return null;
  const heute = Date.UTC(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
  return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - heute) / 86_400_000);
}

export type Abstand =
  | { art: 'heute' } | { art: 'morgen' } | { art: 'gestern' }
  | { art: 'in' | 'vor'; zahl: number; einheit: 'tage' | 'wochen' | 'monate' | 'jahre' };

/** Abstand in der größten passenden Einheit: bis 13 Tage in Tagen, bis 8 Wochen in Wochen, dann Monate, dann Jahre. */
export function abstand(tage: number): Abstand {
  if (tage === 0) return { art: 'heute' };
  if (tage === 1) return { art: 'morgen' };
  if (tage === -1) return { art: 'gestern' };
  const n = Math.abs(tage), art = tage > 0 ? 'in' : 'vor';
  if (n < 14) return { art, zahl: n, einheit: 'tage' };
  if (n < 61) return { art, zahl: Math.floor(n / 7), einheit: 'wochen' };
  if (n < 365) return { art, zahl: Math.floor(n / 30.4), einheit: 'monate' };
  return { art, zahl: Math.floor(n / 365), einheit: 'jahre' };
}

/** „Fr, 4. Dez“ – mit Jahr, wenn es nicht das laufende ist. */
export function kurzesDatum(iso: string, jetzt: Date = new Date()): string | null {
  const d = leseDatum(iso);
  if (!d) return null;
  const teil = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('de-DE', o).replace(/\./g, '');
  const text = `${teil({ weekday: 'short' })}, ${d.getDate()}. ${teil({ month: 'short' })}`;
  return d.getFullYear() === jetzt.getFullYear() ? text : `${text} ${d.getFullYear()}`;
}
