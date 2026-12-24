/*
  Spendenlauf
  -----------
  Kein Format aus App 2.1. Regeln: design/AENDERUNGEN.md („Spendenlauf: Regeln und Screens“) und docs/05.

  Gezählt wird wie im Classic Race mit fester Zeit: ein gemeinsamer Start, jede Erfassung ist eine Runde.
    – Feste Zeit: Eine Runde zählt nur, wenn sie vor Ablauf der Laufzeit erfasst wird; genau zum Signal zählt noch.
    – „Bis ich beende“ (Laufzeit 0): Es wird gezählt, bis die Rennleitung das Rennen beendet.
    – Keine Plätze: Niemand hat einen Platz oder einen Rückstand, die Reihenfolge ist die der Startnummern.
    – Wer aufgibt, behält seine Runden.
  Die Beträge der Sponsoren gehören nicht in die Wertung (sie stehen nur in Sponsorenliste und Abrechnung): spenden.ts.
*/
import { nachStartnummer } from '../gemeinsam';
import type { Format, Kontext, Wertung, Zeile, Zustand } from '../typen';
import { klassisch } from './klassisch';

function wertung(z: Zustand, k: Kontext): Wertung {
  const roh = klassisch.wertung(z, k);
  const zeilen: Zeile[] = roh.zeilen.map(r => ({ ...r, platz: null, rueckstand: 0 }));
  zeilen.sort((a, b) => nachStartnummer(a.teilnehmer, b.teilnehmer));
  return { ...roh, zeilen };
}

export const spendenlauf: Format = { ...klassisch, wertung };
