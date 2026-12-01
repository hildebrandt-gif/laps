/*
  „Meine Events“ (design/AENDERUNGEN.md Nr. 1 und Design-Check 2): laufende Rennen stehen immer zuerst,
  oben groß steht das nächste Event, Strecke und Regeln in einer Zeile.
*/
import { describe, it, expect } from 'vitest';
import { aktiveRennen, sortiere, streckeText, waehleHeld } from '../../app/src/app/uebersicht';
import type { EventUebersicht } from '../../app/src/daten';
import { standardRegeln } from '../../app/src/rennlogik';

const HEUTE = new Date(2026, 11, 1, 12);
let nr = 0;
const ev = (name: string, stand: EventUebersicht['stand'], datum = '', geaendertAm = ++nr): EventUebersicht => ({
  event: { id: name, name, datum, ort: '', erstelltAm: 0, geaendertAm }, format: 'klassisch', teilnehmer: 3, kinder: 0, stand
});
const namen = (l: EventUebersicht[]) => l.map(u => u.event.name);

describe('Reihenfolge in „Alle Events“', () => {
  it('laufende Rennen zuerst, dann die geplanten, dann die abgeschlossenen', () => {
    const liste = [ev('Alt', 'abgeschlossen', '2026-11-01'), ev('Geplant', 'startbereit', '2026-12-04'), ev('Läuft', 'laeuft', '2026-12-01'), ev('Entwurf', 'in-vorbereitung', '2026-12-10')];
    expect(namen(sortiere(liste))).toEqual(['Läuft', 'Geplant', 'Entwurf', 'Alt']);
  });

  it('geplante: das nächste zuerst, ohne Datum ans Ende; abgeschlossene: das jüngste zuerst', () => {
    const liste = [
      ev('Januar', 'startbereit', '2027-01-16'), ev('Ohne Datum', 'in-vorbereitung'), ev('Dezember', 'startbereit', '2026-12-04'),
      ev('Oktober', 'abgeschlossen', '2026-10-16'), ev('November', 'abgeschlossen', '2026-11-07')
    ];
    expect(namen(sortiere(liste))).toEqual(['Dezember', 'Januar', 'Ohne Datum', 'November', 'Oktober']);
  });

  it('bei gleichem Datum steht das zuletzt geänderte vorn', () => {
    expect(namen(sortiere([ev('Früher geändert', 'startbereit', '2026-12-04', 100), ev('Später geändert', 'startbereit', '2026-12-04', 200)]))).toEqual(['Später geändert', 'Früher geändert']);
  });
});

describe('Das Event oben groß', () => {
  const held = (l: EventUebersicht[]) => waehleHeld(sortiere(l), HEUTE)?.event.name;

  it('ein laufendes Rennen geht vor', () => {
    expect(held([ev('Geplant', 'startbereit', '2026-12-02'), ev('Läuft', 'laeuft', '2026-12-01')])).toBe('Läuft');
  });

  it('sonst das nächste geplante Event – heute zählt mit, Vergangenes rückt nach hinten', () => {
    expect(held([ev('In drei Tagen', 'startbereit', '2026-12-04'), ev('Heute', 'startbereit', '2026-12-01')])).toBe('Heute');
    expect(held([ev('Verpasst', 'startbereit', '2026-11-20'), ev('Kommt', 'in-vorbereitung', '2026-12-10')])).toBe('Kommt');
    expect(held([ev('Verpasst', 'startbereit', '2026-11-20')])).toBe('Verpasst');
  });

  it('gibt es nur abgeschlossene Events, bleibt der Bereich leer', () => {
    expect(held([ev('Alt', 'abgeschlossen', '2026-11-01')])).toBeUndefined();
  });
});

describe('Strecke und Regeln in einer Zeile', () => {
  const k = standardRegeln('klassisch'), p = standardRegeln('pace-up');
  it('Klassisches Rennen: Strecke, feste Rundenzahl, feste Zeit', () => {
    expect(streckeText({ ...k, rundenKm: 5 })).toBe('5 km');
    expect(streckeText({ ...k, rundenKm: 0.1 })).toBe('100 m');
    expect(streckeText({ ...k, wertungsart: 'runden', runden: 12, rundenKm: 0.4 })).toBe('12 × 400 m');
    expect(streckeText({ ...k, wertungsart: 'zeit', dauerSek: 1800, rundenKm: 0.4 })).toBe('30 min · 400 m');
  });
  it('Pace Up: Runden mal Rundenlänge, mit deutschem Komma', () => {
    expect(streckeText({ ...p, runden: 4, rundenKm: 2.19 })).toBe('4 × 2,19 km');
  });
  it('ohne Streckenlänge bleibt die Angabe leer', () => {
    expect(streckeText(k)).toBe('');
    expect(streckeText(p)).toBe('');
  });
});

describe('Rennen, die gerade wirklich laufen', () => {
  const STUNDE = 3_600_000;
  const JETZT = HEUTE.getTime();
  it('ein vor Tagen gestartetes, nie beendetes Rennen zählt nicht: Es hält weder den Hinweis „Neue Version“ zurück, noch führt die App dorthin', () => {
    const liste = [
      ev('Vergessen', 'laeuft', '2026-11-20', JETZT - 5 * 24 * STUNDE), ev('Jetzt', 'laeuft', '2026-12-01', JETZT - 10 * 60_000),
      ev('Lange Nacht', 'laeuft', '2026-11-30', JETZT - 11 * STUNDE), ev('Geplant', 'startbereit', '2026-12-04', JETZT), ev('Fertig', 'abgeschlossen', '2026-12-01', JETZT)
    ];
    expect(namen(aktiveRennen(liste, JETZT))).toEqual(['Jetzt', 'Lange Nacht']);
    expect(aktiveRennen([ev('Vergessen', 'laeuft', '', JETZT - 13 * STUNDE)], JETZT)).toEqual([]);
  });
});
