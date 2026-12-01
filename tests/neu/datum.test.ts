/*
  Berechnete Datumsangaben in „Meine Events“ (design/AENDERUNGEN.md, Design-Check 2): „heute“, „morgen“,
  „in 3 Tagen“, „vor 2 Wochen“ werden aus dem Datum des Events berechnet.
*/
import { describe, it, expect } from 'vitest';
import { abstand, alsIso, kurzesDatum, leseDatum, tageBis } from '../../app/src/app/datum';

const HEUTE = new Date(2026, 11, 1, 15, 30); // Dienstag, 1.12.2026, nachmittags

describe('Tage bis zum Event', () => {
  it('zählt ganze Kalendertage, unabhängig von der Uhrzeit', () => {
    expect(tageBis('2026-12-01', HEUTE)).toBe(0);
    expect(tageBis('2026-12-02', HEUTE)).toBe(1);
    expect(tageBis('2026-12-04', HEUTE)).toBe(3);
    expect(tageBis('2026-11-30', HEUTE)).toBe(-1);
    expect(tageBis('2026-12-01', new Date(2026, 11, 1, 0, 0, 1))).toBe(0);
    expect(tageBis('2026-12-01', new Date(2026, 11, 1, 23, 59, 59))).toBe(0);
  });

  it('über Monats-, Jahres- und Zeitumstellungsgrenzen', () => {
    expect(tageBis('2027-01-16', HEUTE)).toBe(46);
    expect(tageBis('2026-10-16', HEUTE)).toBe(-46);
    expect(tageBis('2027-03-29', new Date(2027, 2, 27, 12))).toBe(2); // Zeitumstellung am 28.3.2027
  });

  it('ohne gültiges Datum gibt es keinen Abstand', () => {
    expect(tageBis('', HEUTE)).toBeNull();
    expect(tageBis('2026-02-30', HEUTE)).toBeNull();
    expect(leseDatum('4.12.2026')).toBeNull();
  });
});

describe('Abstand in Worten', () => {
  it('heute, morgen, gestern', () => {
    expect([abstand(0), abstand(1), abstand(-1)]).toEqual([{ art: 'heute' }, { art: 'morgen' }, { art: 'gestern' }]);
  });

  it('bis 13 Tage in Tagen, dann Wochen, Monate, Jahre – nach vorn und zurück', () => {
    expect(abstand(3)).toEqual({ art: 'in', zahl: 3, einheit: 'tage' });
    expect(abstand(13)).toEqual({ art: 'in', zahl: 13, einheit: 'tage' });
    expect(abstand(14)).toEqual({ art: 'in', zahl: 2, einheit: 'wochen' });
    expect(abstand(-24)).toEqual({ art: 'vor', zahl: 3, einheit: 'wochen' });
    expect(abstand(-60)).toEqual({ art: 'vor', zahl: 8, einheit: 'wochen' });
    expect(abstand(61)).toEqual({ art: 'in', zahl: 2, einheit: 'monate' });
    expect(abstand(-364)).toEqual({ art: 'vor', zahl: 11, einheit: 'monate' });
    expect(abstand(-365)).toEqual({ art: 'vor', zahl: 1, einheit: 'jahre' });
    expect(abstand(800)).toEqual({ art: 'in', zahl: 2, einheit: 'jahre' });
  });
});

describe('Kurzes Datum', () => {
  it('Wochentag, Tag und Monat ohne Punkte; das Jahr nur, wenn es nicht das laufende ist', () => {
    expect(kurzesDatum('2026-12-04', HEUTE)).toBe('Fr, 4. Dez');
    expect(kurzesDatum('2027-01-16', HEUTE)).toBe('Sa, 16. Jan 2027');
    expect(kurzesDatum('', HEUTE)).toBeNull();
  });

  it('Datum ↔ Text', () => {
    expect(alsIso(new Date(2026, 11, 4, 18, 30))).toBe('2026-12-04');
    expect(alsIso(leseDatum('2027-01-06')!)).toBe('2027-01-06');
  });
});
