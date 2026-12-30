/*
  Schutz vor Fehlerfassungen (docs/05, Entscheidung 7)
  ----------------------------------------------------
  Drei unabhängige Mechanismen, alle Grenzwerte automatisch aus der Rundenlänge berechnet:

    Doppelscanschutz     5 Sekunden pro Person, jede Erfassungsart, immer an.
    Scansperre           nur Scans, nur bei Formaten mit wiederholter Rundenerfassung. Abschaltbar.
    Sicherheitsnachfrage nur manuelle Erfassung (Antippen, Nummer). Abschaltbar.

  Seit dem 02.12.2026 gelten für Scans dieselben Grenzwerte wie für Antippen und Nummerneingabe:
  Tempo unter 1:30 / 1:45 / 2:00 min/km je nach Rundenlänge (vorher für Scans 1:00 min/km). Sonst läuft
  bei kurzen Runden zu leicht eine Runde auf, wenn jemand im Zielbereich stehen bleibt und erneut ins
  Kamerabild kommt.

  Scansperre und Nachfrage halten niemanden auf: Die Erfassung wird mit ihrem Zeitpunkt als „offen“
  gespeichert, zählt noch nicht und kann einzeln bestätigt oder verworfen werden.
*/
import type { ErfassungsZustand, Grund, Quelle, Regeln } from './typen';

export const DOPPELSCHUTZ_MS = 5000;

/** Tempo-Grenze in Sekunden pro Kilometer, abhängig von der Rundenlänge – für Scans, Antippen und Nummerneingabe gleich. */
export function nachfrageTempo(rundenKm: number): number {
  if (rundenKm <= 0.4) return 90;   // bis einschließlich 400 m: 1:30 min/km
  if (rundenKm <= 1) return 105;    // über 400 bis einschließlich 1.000 m: 1:45 min/km
  return 120;                       // darüber: 2:00 min/km
}

/** Gibt es in diesem Format die Scansperre? (Formate mit wiederholter Rundenerfassung) */
export function hatScansperre(regeln: Regeln): boolean {
  if (regeln.format === 'schaetzlauf') return false; // einmaliger Zieleinlauf
  if (regeln.format === 'stoppuhr') return false; // kein „Hinweis bei zu schnellen Zeiten“ (Entscheidung vom 30.12.2026)
  if (regeln.format === 'klassisch') return regeln.wertungsart === 'zeit' || regeln.runden > 1; // einmaliger Zieleinlauf: nein
  // Spendenlauf: jede Erfassung eine Runde, also immer
  return true;
}

/** Grenzen in Millisekunden seit Beginn der Runde; null = Mechanismus greift nicht. */
export function grenzen(regeln: Regeln): { scansperreMs: number | null; nachfrageMs: number | null } {
  const km = regeln.rundenKm;
  // Stoppuhr: Die Grenzwerte sind fürs Laufen gemacht, die Stoppuhr misst auch Rad, Ski oder Schwimmen – kein Hinweis.
  if (!(km > 0) || regeln.format === 'stoppuhr') return { scansperreMs: null, nachfrageMs: null };
  const grenze = Math.round(km * nachfrageTempo(km) * 1000);
  return {
    scansperreMs: regeln.scansperre && hatScansperre(regeln) ? grenze : null,
    nachfrageMs: regeln.nachfrage ? grenze : null
  };
}

/**
 * Prüft eine Erfassung, die das Format grundsätzlich zählen würde.
 * @param seitBeginn  Millisekunden seit Beginn der laufenden Runde dieser Person (null = unbekannt)
 * @param seitLetzter Millisekunden seit der letzten angenommenen oder offenen Erfassung dieser Person (null = keine)
 */
export function pruefe(regeln: Regeln, quelle: Quelle, seitBeginn: number | null, seitLetzter: number | null): { zustand: ErfassungsZustand; grund?: Grund } {
  const live = quelle === 'scan' || quelle === 'tippen' || quelle === 'nummer';
  if (!live) return { zustand: 'gueltig' }; // Eingaben der Rennleitung (z. B. Nachtrag) werden nicht gebremst
  if (seitLetzter !== null && seitLetzter >= 0 && seitLetzter < DOPPELSCHUTZ_MS) return { zustand: 'abgelehnt', grund: 'doppelt' };
  if (seitBeginn !== null) {
    const g = grenzen(regeln);
    if (quelle === 'scan' && g.scansperreMs !== null && seitBeginn < g.scansperreMs) return { zustand: 'offen', grund: 'scansperre' };
    if ((quelle === 'tippen' || quelle === 'nummer') && g.nachfrageMs !== null && seitBeginn < g.nachfrageMs) return { zustand: 'offen', grund: 'nachfrage' };
  }
  return { zustand: 'gueltig' };
}
