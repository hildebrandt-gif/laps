/*
  Das Beispielrennen der Webseite (design/AENDERUNGEN.md, „Webseite für die Beta“, Zeile „Bilder der App“):
  „Lauftreff-Abend“, Pace Up, 3 Runden à 1 km, sechs Personen. Vorgegeben sind die Startnummern, Andis Rundenzeiten
  (4:26 / 4:13 / 4:12) und die Gesamtzeiten nach Runde 3: Andi 12:51, Michi 13:20, Lena 13:44, Stefan 14:02,
  Clara 14:31 (mit Strafe), Kai 14:58. Die übrigen Rundenzeiten sind so gewählt, dass diese Gesamtzeiten nach den
  Regeln von Pace Up herauskommen: Alle außer Clara laufen jede Runde schneller; Clara ist in Runde 3 langsamer als in
  Runde 2 und bekommt die Strafe „langsamste Zeit der Runde minus eigene Zeit“ (4:55 − 4:48 = 0:07).
  Die Rundenzeiten des Entwurfs für Lena und Stefan (4:38 und 4:40 in Runde 3) gehen mit diesen Gesamtzeiten nicht auf.
*/
export const EVENT = 'Lauftreff-Abend';
/** Freitag, 4. Dezember 2026, früher Abend (das Datum auf Startnummer und Urkunde) */
export const DATUM = '2026-12-04T18:30:00';

export interface Laeufer { name: string; nummer: number; runden: readonly [number, number, number]; gesamt: string }
/** Rundenzeiten in Sekunden; `gesamt` ist die Vorgabe aus design/AENDERUNGEN.md */
export const LAEUFER: readonly Laeufer[] = [
  { name: 'Andi', nummer: 5, runden: [266, 253, 252], gesamt: '12:51' },
  { name: 'Michi', nummer: 16, runden: [269, 266, 265], gesamt: '13:20' },
  { name: 'Stefan', nummer: 8, runden: [284, 281, 277], gesamt: '14:02' },
  { name: 'Lena', nummer: 6, runden: [278, 275, 271], gesamt: '13:44' },
  { name: 'Kai', nummer: 2, runden: [303, 300, 295], gesamt: '14:58' },
  { name: 'Clara', nummer: 14, runden: [290, 286, 288], gesamt: '14:31' }
];

/** Wer in Runde r (0 bis 2) wann ins Ziel kommt, in der Reihenfolge des Einlaufs */
export const einlauf = (r: 0 | 1 | 2) => LAEUFER.map(l => ({ name: l.name, sek: l.runden[r] })).sort((a, b) => a.sek - b.sek);
