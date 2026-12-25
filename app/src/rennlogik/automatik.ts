/*
  Was die App von selbst auslöst
  ------------------------------
  Drei Dinge passieren nach der Uhr, ohne dass jemand tippt:
    Classic Race mit fester Zeit   Das Rennen endet mit Ablauf der Laufzeit.
    Pace Race, Last One Standing   Zielschluss der laufenden Runde.
    Last One Standing              Die nächste Runde startet im Takt (Option „Nächste Runde automatisch starten“).
    Wellenstart, Einzelstart       Die nächste Welle bzw. Person startet im Abstand („Automatisch“).

  Entscheidend ist immer der geplante Zeitpunkt, nicht der Moment, in dem die App es bemerkt (docs/05, „Entscheidungen
  vom 05.12.2026“ und „vom 15.12.2026“): War das Gerät gesperrt oder die App zu, wird beim Öffnen Schritt für Schritt
  nachgeholt – jeder Schritt steht mit seinem geplanten Zeitpunkt im Protokoll.

  Die Oberfläche fragt regelmäßig naechsteAutomatik() und führt das Kommando aus, bis nichts mehr ansteht.
*/
import { mitAusscheiden } from './gemeinsam';
import { status } from './rennen';
import { startartVon } from './startarten';
import type { Rennen } from './rennen';
import type { Kommando } from './typen';

/** Das nächste Kommando, das jetzt von selbst fällig ist – oder null. Solange Erfassungen offen sind, wartet die Automatik. */
export function naechsteAutomatik(rennen: Rennen, jetzt: number): Kommando | null {
  const st = status(rennen);
  // Wellenstart, Einzelstart: Ein Start schließt nichts ab – er wartet deshalb nicht auf offene Erfassungen.
  if (st.phase === 'laeuft' && st.naechsterStartUm != null && jetzt >= st.naechsterStartUm) {
    const art = startartVon(rennen.regeln);
    if (art === 'wellen' && st.naechsteWelle != null) return { art: 'start', welle: st.naechsteWelle, zeit: st.naechsterStartUm, quelle: 'automatik' };
    if (art === 'einzeln' && st.amStart?.length) return { art: 'start', teilnehmer: st.amStart[0]!, zeit: st.naechsterStartUm, quelle: 'automatik' };
  }
  if (st.offen.length) return null;
  if (st.phase === 'laeuft') {
    if (st.endeUm !== undefined && jetzt >= st.endeUm) return { art: 'ende', nichtAngetreten: true, zeit: st.endeUm, quelle: 'automatik' };
    if (mitAusscheiden(rennen.regeln.format) && st.zielschlussUm !== undefined && jetzt >= st.zielschlussUm) return { art: 'zielschluss', zeit: st.zielschlussUm, quelle: 'automatik' };
    return null;
  }
  if (st.phase === 'pause' && takt(rennen, jetzt).art === 'faellig') return { art: 'start', zeit: st.naechsterStartUm!, quelle: 'automatik' };
  return null;
}

/**
 * Start der nächsten Runde im Takt (Last One Standing), für Automatik und Anzeige:
 *   aus         Die Runde startet von Hand (Option aus, anderes Format, kein Rennen unterwegs).
 *   geplant     Die Runde startet von selbst um … (um).
 *   faellig     Der geplante Zeitpunkt ist erreicht, die Runde startet jetzt – rückwirkend zum geplanten Zeitpunkt.
 *   angehalten  Die Rennleitung hat den Start angehalten; die Runde startet von Hand.
 *   verpasst    Der geplante Start liegt so lange zurück, dass auch die Runde selbst schon vorbei wäre. Rückwirkend
 *               gestartet wären alle auf einen Schlag ausgeschieden – deshalb startet hier nichts von selbst.
 */
export type Takt = { art: 'aus' | 'angehalten' } | { art: 'geplant' | 'faellig' | 'verpasst'; um: number };

export function takt(rennen: Rennen, jetzt: number): Takt {
  const st = status(rennen);
  if (st.phase !== 'laeuft' && st.phase !== 'pause') return { art: 'aus' };
  if (st.startAngehalten) return { art: 'angehalten' };
  const um = st.naechsterStartUm;
  if (um == null) return { art: 'aus' };
  if (st.phase === 'laeuft' || jetzt < um) return { art: 'geplant', um };
  return { art: jetzt < um + st.naechstesLimit! * 1000 ? 'faellig' : 'verpasst', um };
}
