// Rennlogik von AnyRace: reine Logik ohne Oberfläche und ohne Speicher.
export * from './typen';
export * from './zeit';
export * from './rennen';
export * from './automatik';
export * from './schutz';
export * from './scan';
export * from './namensliste';
export * from './csv';
export * from './spenden';
export { limitFuer, mitAusscheiden, mitDurchfahrten, bisIchBeende, prognoseVon, zielzeitVon, nachStartnummer, KUERZESTES_LIMIT, wertungsart, rundenSoll, laufzeitMs } from './gemeinsam';
export { FORMATE } from './formate';
export { praezision, platzwechsel, laufrichtung, ersatzstrafe } from './formate/paceUp';
export type { PraezisionsZeile } from './formate/paceUp';
