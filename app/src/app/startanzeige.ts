/*
  Wellenstart und Einzelstart: was Race Control und Leaderboard dazu zeigen, aus dem Stand des Rennens berechnet
  (design/AENDERUNGEN.md, „Wellenstart und Einzelstart“). Reine Funktionen, mit Tests abgesichert.

  Schätzlauf: Solange die Zeiten verdeckt sind, bleiben auch die Uhren der einzelnen Wellen und die eigene Laufzeit
  beim Einzelstart verdeckt („••:••“). Der Countdown bis zum nächsten Start bleibt sichtbar – er verrät keine Laufzeit.
*/
import { fmtZeit, sek, startartVon, startzeitVon, status, welleDer } from '../rennlogik';
import type { Startart } from '../rennlogik';
import { t } from '../texte/de';
import type { RennenSicht } from './useRennen';

const VERDECKT = t.schaetzlauf.control.uhrVerdeckt;

/** Laufende Uhr seit einem Startzeitpunkt – oder verdeckt. */
export const uhrText = (start: number, jetzt: number, zeiten: boolean): string => (zeiten ? fmtZeit(Math.max(0, sek(jetzt - start))) : VERDECKT);

/** Sekunden bis zu einem Zeitpunkt, aufgerundet (wie der Countdown): 0, sobald er erreicht ist. */
export const bisSek = (um: number, jetzt: number): number => Math.max(0, Math.ceil((um - jetzt) / 1000));

export interface WellenUhr {
  nr: number;
  start: number;
  /** die Uhr der Welle, „••:••“ solange die Zeiten verdeckt sind */
  uhr: string;
  /** feste Zeit: Sekunden bis zum Schlusssignal dieser Welle (0: abgelaufen) */
  restSek?: number;
  endeUm?: number;
}

export interface WellenAnzeige {
  /** die zuletzt gestartete Welle: ihre Uhr steht groß */
  aktuell: WellenUhr | null;
  /** die Wellen davor, die jüngste zuerst: ihre Uhren stehen klein daneben */
  aeltere: WellenUhr[];
  /** die nächste Welle, die noch wartet */
  naechste: {
    nr: number;
    personen: number;
    /** automatisch: Sekunden bis zum geplanten Start – immer sichtbar, auch beim Schätzlauf */
    inSek: number | null;
    /** automatisch, aber angehalten: Der nächste Start kommt von Hand */
    angehalten: boolean;
  } | null;
  /** wie viele Personen (im Rennen) schon gestartet sind bzw. noch warten */
  gestartet: number;
  wartet: number;
}

/** Wellenstart: die Uhren der Wellen und der nächste Start. `null`, wenn das Rennen nicht in Wellen startet. */
export function wellenAnzeige(s: RennenSicht, jetzt: number, zeiten = true): WellenAnzeige | null {
  const { st, z } = s;
  if (startartVon(s.rennen.regeln) !== 'wellen' || !st.wellen) return null;
  const dabei = (id: string) => !z.dns[id] && z.raus[id] === undefined;
  const uhr = (w: { nr: number; start: number | null; endeUm?: number }): WellenUhr => ({
    nr: w.nr, start: w.start!, uhr: uhrText(w.start!, jetzt, zeiten),
    ...(w.endeUm !== undefined ? { endeUm: w.endeUm, restSek: bisSek(w.endeUm, jetzt) } : {})
  });
  const gestartet = st.wellen.filter(w => w.start !== null).sort((a, b) => b.start! - a.start! || b.nr - a.nr);
  const wartend = st.wellen.filter(w => w.start === null);
  const naechste = st.naechsteWelle != null ? wartend.find(w => w.nr === st.naechsteWelle) : undefined;
  return {
    aktuell: gestartet[0] ? uhr(gestartet[0]) : null,
    aeltere: gestartet.slice(1).map(uhr),
    naechste: naechste ? {
      nr: naechste.nr, personen: naechste.personen.filter(dabei).length,
      inSek: st.naechsterStartUm != null ? bisSek(st.naechsterStartUm, jetzt) : null,
      angehalten: !!st.startAngehalten
    } : null,
    gestartet: gestartet.reduce((n, w) => n + w.personen.filter(dabei).length, 0),
    wartet: wartend.reduce((n, w) => n + w.personen.filter(dabei).length, 0)
  };
}

/**
 * Wartet die Person noch auf ihren Start (ihre Welle bzw. sie selbst ist noch nicht gestartet)?
 * Einzelstart mit Countdown: Bis zum Startsignal steht sie weiter am Start.
 */
export function wartet(s: RennenSicht, id: string): boolean {
  if (startartVon(s.rennen.regeln) === 'gemeinsam' || s.z.start === null) return false;
  return !s.z.dns[id] && s.z.raus[id] === undefined && (startzeitVon(s.rennen, id) === null || startetIn(s, id));
}

/** Einzelstart von Hand mit Countdown: Läuft gerade der Countdown dieser Person? (nur in einer Sicht mit Zeitpunkt, siehe mitStartCountdown) */
export const startetIn = (s: RennenSicht, id: string): boolean => s.st.startet?.[id] !== undefined;

/**
 * Die Sicht der Rennleitung zu einem Zeitpunkt: Wessen Countdown noch läuft, steht weiter am Start („startet in 3“)
 * und gilt noch nicht als gestartet. Ohne laufenden Countdown ist es dieselbe Sicht.
 */
export function mitStartCountdown(s: RennenSicht, jetzt: number): RennenSicht {
  if (s.st.phase !== 'laeuft' || !Object.values(s.st.gestartet ?? {}).some(um => um > jetzt)) return s;
  return { ...s, st: status(s.rennen, jetzt) };
}

/** Die Welle einer Person, wie sie gilt (Wellenstart), sonst null. */
export const welleFuer = (s: RennenSicht, id: string): number | null => (startartVon(s.rennen.regeln) === 'wellen' ? welleDer(s.rennen, id) : null);

/** Laufen gerade mehrere Wellen? Dann nennt die Kachel die Welle („unterwegs · W2“). */
export const mehrereWellenLaufen = (s: RennenSicht): boolean => (s.st.wellen ?? []).filter(w => w.start !== null).length > 1;

/** Einzelstart: die eigene Laufzeit einer gestarteten Person – verdeckt, solange die Zeiten verdeckt sind. */
export function eigeneLaufzeit(s: RennenSicht, id: string, jetzt: number, zeiten = true): string | null {
  const start = startzeitVon(s.rennen, id);
  return start === null ? null : uhrText(start, jetzt, zeiten);
}

/** Ein Start in der Leiste „Zuletzt“: „Welle 2 · Start“ bzw. „Lina · Start“. */
export interface StartZuletzt { schluessel: string; um: number; welle?: number; teilnehmer?: string; name: string }

/**
 * Die Starts des laufenden Rennens, der neueste zuerst (ohne den gemeinsamen Start: Der hat seinen eigenen Knopf).
 * Ein Start, dessen Countdown noch läuft, steht noch nicht hier: Er wird in der Zeile bzw. Kachel der Person abgebrochen.
 */
export function startsZuletzt(s: RennenSicht): StartZuletzt[] {
  const art: Startart = startartVon(s.rennen.regeln);
  if (art === 'gemeinsam' || s.st.phase !== 'laeuft') return [];
  const liste: StartZuletzt[] = art === 'wellen'
    ? Object.entries(s.z.wellen ?? {}).map(([nr, um]) => ({ schluessel: 'welle-' + nr, um, welle: Number(nr), name: t.startarten.welle(Number(nr)) }))
    : Object.entries(s.z.starts ?? {}).flatMap(([id, um]) => {
        const p = s.rennen.teilnehmer.find(x => x.id === id);
        return p && !startetIn(s, id) ? [{ schluessel: 'start-' + id, um, teilnehmer: id, name: p.name }] : [];
      });
  return liste.sort((a, b) => b.um - a.um);
}
