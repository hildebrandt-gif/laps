/*
  Startarten: Wellenstart und Einzelstart
  ---------------------------------------
  Regeln: design/AENDERUNGEN.md („Wellenstart und Einzelstart“) und docs/05 („Entscheidungen vom 25.12.2026“).
  Kein Verhalten aus App 2.1: Dort gibt es nur den gemeinsamen Start, und der rechnet unverändert.

  Nur Classic Race, Schätzlauf und Spendenlauf (die drei Formate mit Durchfahrten). Statt einer Startzeit für alle
  gibt es eine je Welle bzw. je Person. Gewertet wird die Netto-Zeit: Die Durchfahrten stehen im Stand als
  Millisekunden seit dem eigenen Start, deshalb rechnen Wertung, Schutz vor Fehlerfassungen und feste Zeit ohne
  weitere Sonderfälle ab dem eigenen Start.

    Wellen    Jeder Start-Eintrag startet eine Welle. Der erste startet zugleich das Rennen.
    Einzeln   Ein Start-Eintrag ohne Person eröffnet das Rennen (noch niemand läuft), jeder weitere startet eine Person.
              Reihenfolge: die der Teilnehmerliste; wer übersprungen oder nachgemeldet wird, steht am Ende.
    Automatisch  Der nächste Start ist für „letzter Start + Abstand“ geplant. Es gilt der geplante Zeitpunkt, auch wenn
              das Gerät gesperrt war (wie bei Last One Standing). „Anhalten“: Der nächste Start kommt von Hand,
              danach geht es im Abstand weiter.
*/
import { finde, laufzeitMs, mitDurchfahrten, ohneWertung } from './gemeinsam';
import { fehler } from './typen';
import type { Ergebnis, Kontext, Regeln, Startart, StartZiel, Status, Teilnehmer, WellenStand, Zustand } from './typen';

/** Höchste Wellennummer. */
export const WELLEN_MAX = 20;
/** Abstand zwischen zwei automatischen Starts in Sekunden: erlaubter Bereich und Vorschlag. */
export const ABSTAND_WELLEN = { min: 60, max: 3600, vorschlag: 300 } as const;
export const ABSTAND_EINZELN = { min: 5, max: 600, vorschlag: 30 } as const;
/**
 * Einzelstart von Hand mit Countdown (design/AENDERUNGEN.md, „Countdown beim Einzelstart von Hand“): So lange nach der
 * Eingabe kommt das Startsignal (3, 2, 1 wie beim Rennstart). Gespeichert wird sofort – mit dem Zeitpunkt des Signals.
 */
export const START_COUNTDOWN_MS = 3000;

/**
 * Die geltende Startart – die eine Stelle dafür. Andere Formate starten immer gemeinsam; bei fester Zeit gibt es
 * keinen Einzelstart (jede Person hätte ihr eigenes Ende und ihr eigenes Schlusssignal).
 */
export function startartVon(regeln: Regeln): Startart {
  // Stoppuhr: „Alle gemeinsam“ oder „Einzeln“ (jeder Versuch mit eigenem Start und Stopp) – keine Wellen, keine Automatik.
  if (ohneWertung(regeln.format)) return regeln.startart === 'einzeln' ? 'einzeln' : 'gemeinsam';
  if (!hatStartarten(regeln)) return 'gemeinsam';
  if (regeln.startart === 'wellen') return 'wellen';
  if (regeln.startart === 'einzeln' && einzelstartMoeglich(regeln)) return 'einzeln';
  return 'gemeinsam';
}

/**
 * Gibt es bei diesen Regeln die Startarten des Rennens (gemeinsam, Wellen, einzeln, auf Wunsch automatisch)?
 * Die Stoppuhr hat ihre eigene Auswahl – siehe stoppuhrEinzeln().
 */
export const hatStartarten = (regeln: Regeln): boolean => mitDurchfahrten(regeln.format) && !ohneWertung(regeln.format);

/**
 * Stoppuhr mit „Einzeln“ (Teilpaket 3.5b): Jeder Versuch hat seinen eigenen Start und Stopp, mehrere Personen können
 * gleichzeitig unterwegs sein. Die Regeln dazu stehen in formate/stoppuhr.ts.
 */
export const stoppuhrEinzeln = (regeln: Regeln): boolean => ohneWertung(regeln.format) && regeln.startart === 'einzeln';

/** Einzelstart gibt es nicht bei fester Zeit. */
export const einzelstartMoeglich = (regeln: Regeln): boolean => hatStartarten(regeln) && laufzeitMs(regeln) === null;

/** Startet die nächste Welle bzw. Person von selbst? */
export const startAutomatisch = (regeln: Regeln): boolean => hatStartarten(regeln) && startartVon(regeln) !== 'gemeinsam' && regeln.startAuto === true;

/** Abstand zwischen zwei automatischen Starts in Sekunden, immer im erlaubten Bereich. */
export function startAbstandSek(regeln: Regeln): number {
  const b = startartVon(regeln) === 'einzeln' ? ABSTAND_EINZELN : ABSTAND_WELLEN;
  const s = regeln.startAbstandSek;
  return typeof s === 'number' && s > 0 ? Math.min(b.max, Math.max(b.min, Math.round(s))) : b.vorschlag;
}

/** Die Welle, wie sie an der Person eingetragen ist. Ohne (gültige) Angabe Welle 1. */
export const welleVon = (p: Teilnehmer): number => (Number.isInteger(p.welle) && p.welle! >= 1 ? Math.min(WELLEN_MAX, p.welle!) : 1);

/** Die geltende Welle: nach dem Start umgesetzt (Protokoll), sonst wie an der Person eingetragen. */
export const welleIn = (z: Zustand, p: Teilnehmer): number => z.wellenwechsel?.[p.id] ?? welleVon(p);

/** Startzeitpunkt einer Person: der des Rennens, ihrer Welle oder ihr eigener; null, solange sie wartet. */
export function startVon(z: Zustand, k: Kontext, id: string): number | null {
  if (z.start === null) return null;
  const art = startartVon(k.regeln);
  if (art === 'gemeinsam') return z.start;
  if (art === 'einzeln') return z.starts?.[id] ?? null;
  const p = finde(k.teilnehmer, id);
  return p ? z.wellen?.[welleIn(z, p)] ?? null : null;
}

const hatDurchfahrten = (z: Zustand, id: string): boolean => (z.durchfahrten[id]?.length ?? 0) > 0;
const hatOffene = (z: Zustand, id: string): boolean => z.erfassungen.some(e => e.zustand === 'offen' && e.teilnehmer === id);
const aktiv = (z: Zustand, p: Teilnehmer): boolean => z.raus[p.id] === undefined;

/** Wellenstart: alle Wellen, in denen jemand mitläuft oder die gestartet sind, aufsteigend. */
function wellenListe(z: Zustand, k: Kontext): WellenStand[] {
  const D = laufzeitMs(k.regeln);
  const nach = new Map<number, string[]>();
  for (const nr of Object.keys(z.wellen ?? {})) nach.set(Number(nr), []);
  for (const p of k.teilnehmer) { const nr = welleIn(z, p); nach.set(nr, [...(nach.get(nr) ?? []), p.id]); }
  return [...nach.entries()].sort((a, b) => a[0] - b[0]).map(([nr, personen]) => {
    const start = z.wellen?.[nr] ?? null;
    return { nr, start, personen, ...(start !== null && D !== null ? { endeUm: start + D } : {}) };
  });
}

/** Wellenstart: Wellen, die noch warten und in denen jemand mitläuft (leere Wellen werden übersprungen), aufsteigend. */
function wartendeWellen(z: Zustand, k: Kontext): number[] {
  const nrn = new Set(k.teilnehmer.filter(p => aktiv(z, p)).map(p => welleIn(z, p)));
  return [...nrn].filter(nr => z.wellen?.[nr] === undefined).sort((a, b) => a - b);
}

/**
 * Einzelstart: wer am Start wartet, in der Startreihenfolge (Teilnehmerliste; Übersprungene und Nachgemeldete am Ende).
 * startet: Personen, deren Countdown noch läuft – sie behalten bis zum Startsignal ihren Platz in der Reihe.
 */
export function amStart(z: Zustand, k: Kontext, startet: Record<string, number> = {}): string[] {
  const wartend = k.teilnehmer.filter(p => (z.starts?.[p.id] === undefined || startet[p.id] !== undefined) && aktiv(z, p)).map(p => p.id);
  const hinten = (z.hinten ?? []).filter(id => wartend.includes(id));
  return [...wartend.filter(id => !hinten.includes(id)), ...hinten];
}

/** Wartet noch eine Welle bzw. Person auf ihren Start? */
export function wartetJemand(z: Zustand, k: Kontext): boolean {
  const art = startartVon(k.regeln);
  if (z.start === null || art === 'gemeinsam') return false;
  return art === 'wellen' ? wartendeWellen(z, k).length > 0 : amStart(z, k).length > 0;
}

/** Alles, was zu einem Wellen- oder Einzelstart gehört, vergessen (neuer Start des Rennens, Start ganz zurückgenommen). */
export function startartenLeeren(z: Zustand): void {
  delete z.wellen; delete z.starts; delete z.hinten; delete z.takt; delete z.taktHalt; delete z.wellenwechsel;
}

/** Nach einem Start: Der nächste ist im Abstand geplant. Ein angehaltener Takt läuft damit weiter. */
function taktAb(z: Zustand, k: Kontext, zeit: number): void {
  z.takt = zeit + startAbstandSek(k.regeln) * 1000;
  delete z.taktHalt;
}

/** Wellenstart: eine Welle starten – die genannte oder die nächste wartende. Die erste startet zugleich das Rennen. */
export function starteWelle(z: Zustand, k: Kontext, zeit: number, nr?: number): Ergebnis<{ runde: number; welle: number }> {
  if (!k.teilnehmer.length) return fehler('keine-teilnehmer');
  if (k.teilnehmer.every(p => !aktiv(z, p))) return fehler('keine-aktiven');
  const wartend = wartendeWellen(z, k);
  const welle = nr ?? wartend[0];
  if (welle === undefined) return fehler('laeuft-bereits');
  if (z.wellen?.[welle] !== undefined) return fehler('schon-gestartet');
  if (!wartend.includes(welle)) return fehler('keine-teilnehmer');
  if (z.start === null) { z.durchfahrten = {}; z.folge = []; startartenLeeren(z); }
  (z.wellen ??= {})[welle] = zeit;
  z.start = Math.min(...Object.values(z.wellen));
  taktAb(z, k, zeit);
  return { ok: true, runde: 0, welle };
}

/** Einzelstart: das Rennen eröffnen. Noch läuft niemand; automatisch startet die erste Person sofort. */
export function eroeffneEinzelstart(z: Zustand, zeit: number): void {
  startartenLeeren(z);
  z.starts = {};
  z.takt = zeit;
}

/** Einzelstart: eine wartende Person starten. */
export function startePerson(z: Zustand, k: Kontext, zeit: number, id: string): Ergebnis<{ runde: number }> {
  if (z.start === null) return fehler('nicht-gestartet');
  const p = finde(k.teilnehmer, id);
  if (!p) return fehler('unbekannt');
  if (z.starts?.[id] !== undefined) return fehler('schon-gestartet');
  if (!aktiv(z, p)) return fehler('aufgegeben');
  // (Wer übersprungen wurde, bleibt hinten vermerkt: Während des Countdowns und nach einem zurückgenommenen Start
  //  steht die Person wieder dort, wo sie vorher stand.)
  (z.starts ??= {})[id] = zeit;
  // Schutz vor dem Doppeltipp: Ein zweiter Tipp auf dieselbe Person in den ersten 5 Sekunden ist kein Zieleinlauf.
  // (Mit Countdown ist zeit das Startsignal: Der Schutz gilt ab dort.)
  z.letzte[id] = zeit;
  taktAb(z, k, zeit);
  return { ok: true, runde: 0 };
}

/**
 * Den Start einer Welle bzw. Person zurücknehmen – solange danach noch niemand aus dieser Welle (bzw. diese Person
 * noch nicht) erfasst wurde, auch nicht als offener Hinweis. Ein automatischer Takt hält damit an.
 */
export function startZurueckFuer(z: Zustand, k: Kontext, ziel: StartZiel): Ergebnis {
  const art = startartVon(k.regeln);
  if (art === 'wellen' && ziel.welle !== undefined) {
    if (z.wellen?.[ziel.welle] === undefined) return fehler('nicht-gestartet');
    const ids = k.teilnehmer.filter(p => welleIn(z, p) === ziel.welle).map(p => p.id);
    if (ids.some(id => hatDurchfahrten(z, id) || hatOffene(z, id))) return fehler('schon-erfassungen');
    delete z.wellen[ziel.welle];
    const uebrig = Object.values(z.wellen);
    if (!uebrig.length) { z.start = null; startartenLeeren(z); return { ok: true }; }
    z.start = Math.min(...uebrig);
    z.taktHalt = true;
    return { ok: true };
  }
  if (art === 'einzeln' && ziel.teilnehmer !== undefined) {
    const id = ziel.teilnehmer;
    if (z.starts?.[id] === undefined) return fehler('nicht-gestartet');
    if (hatDurchfahrten(z, id) || hatOffene(z, id)) return fehler('schon-erfassungen');
    delete z.starts[id];
    delete z.letzte[id];
    z.taktHalt = true;
    return { ok: true };
  }
  return fehler('falsches-format');
}

/**
 * Korrektur: den Startzeitpunkt einer Welle bzw. Person richtigstellen. Die Zeitpunkte der Erfassungen bleiben,
 * die Netto-Zeiten verschieben sich. Kein Start nach der ersten Erfassung; bei fester Zeit keine Runde nach Ablauf.
 */
export function startzeitSetzen(z: Zustand, k: Kontext, ziel: StartZiel, neueZeit: number): Ergebnis {
  const art = startartVon(k.regeln);
  if (!Number.isFinite(neueZeit)) return fehler('ungueltige-zeit');
  let alt: number | undefined, ids: string[];
  if (art === 'wellen' && ziel.welle !== undefined) {
    alt = z.wellen?.[ziel.welle];
    ids = k.teilnehmer.filter(p => welleIn(z, p) === ziel.welle).map(p => p.id);
  } else if (art === 'einzeln' && ziel.teilnehmer !== undefined) {
    alt = z.starts?.[ziel.teilnehmer];
    ids = [ziel.teilnehmer];
  } else return fehler('falsches-format');
  if (alt === undefined) return fehler('nicht-gestartet');
  const delta = neueZeit - alt;
  if (delta === 0) return fehler('unveraendert');
  const D = laufzeitMs(k.regeln);
  for (const id of ids) {
    const sp = z.durchfahrten[id];
    if (!sp?.length) continue;
    if (sp[0]! - delta <= 0) return fehler('ungueltige-zeit');
    if (D !== null && sp[sp.length - 1]! - delta > D) return fehler('zeit-abgelaufen');
  }
  for (const id of ids) {
    const sp = z.durchfahrten[id];
    if (sp) for (let i = 0; i < sp.length; i++) sp[i]! -= delta;
    if (z.letzte[id] === alt) z.letzte[id] = neueZeit;
  }
  if (art === 'wellen') { z.wellen![ziel.welle!] = neueZeit; z.start = Math.min(...Object.values(z.wellen!)); }
  else z.starts![ziel.teilnehmer!] = neueZeit;
  return { ok: true };
}

/** Einzelstart: Die Person ist nicht da und rückt ans Ende der Startreihenfolge. Der Takt läuft für die nächste weiter. */
export function ueberspringen(z: Zustand, k: Kontext, id: string): Ergebnis {
  if (startartVon(k.regeln) !== 'einzeln') return fehler('falsches-format');
  if (z.start === null) return fehler('nicht-gestartet');
  const reihe = amStart(z, k);
  if (!reihe.includes(id)) return fehler(z.starts?.[id] !== undefined ? 'schon-gestartet' : 'unbekannt');
  if (reihe.length < 2 || reihe[reihe.length - 1] === id) return fehler('unveraendert');
  z.hinten = [...(z.hinten ?? []).filter(x => x !== id), id];
  return { ok: true };
}

/** Nach dem Start nachgemeldet: beim Einzelstart ans Ende der Startreihenfolge. */
export function hintenAnstellen(z: Zustand, k: Kontext, id: string): void {
  if (startartVon(k.regeln) === 'einzeln' && z.start !== null) z.hinten = [...(z.hinten ?? []).filter(x => x !== id), id];
}

/**
 * Wellenstart: eine Person nach dem Start in eine andere, noch wartende Welle umsetzen (z. B. Start verpasst) –
 * solange sie noch keine Erfassung hat. Vor dem Start steht die Welle an der Person und braucht keinen Eintrag.
 */
export function welleWechseln(z: Zustand, k: Kontext, id: string, welle: number): Ergebnis {
  if (startartVon(k.regeln) !== 'wellen') return fehler('falsches-format');
  if (z.start === null) return fehler('nicht-gestartet');
  const p = finde(k.teilnehmer, id);
  if (!p) return fehler('unbekannt');
  if (!Number.isInteger(welle) || welle < 1 || welle > WELLEN_MAX) return fehler('ungueltige-zeit');
  if (welleIn(z, p) === welle) return fehler('unveraendert');
  if (hatDurchfahrten(z, id) || hatOffene(z, id)) return fehler('schon-erfasst');
  if (z.wellen?.[welle] !== undefined) return fehler('schon-gestartet');
  (z.wellenwechsel ??= {})[id] = welle;
  return { ok: true };
}

/** „Anhalten“ / „Takt anhalten“ (an) oder wieder der Uhr überlassen (aus, nur vor dem geplanten Zeitpunkt). */
export function taktHalten(z: Zustand, k: Kontext, an: boolean, zeit: number): Ergebnis {
  if (!startAutomatisch(k.regeln)) return fehler('falsches-format');
  if (!wartetJemand(z, k)) return fehler('unveraendert');
  if (an === !!z.taktHalt) return fehler('unveraendert');
  if (an) { z.taktHalt = true; return { ok: true }; }
  // Wieder automatisch geht nur, solange der geplante Start noch bevorsteht – sonst würde er rückwirkend ausgelöst.
  if (z.takt === undefined || zeit >= z.takt) return fehler('zu-spaet');
  delete z.taktHalt;
  return { ok: true };
}

/**
 * Einzelstart von Hand mit Countdown: der Stand zu einem Zeitpunkt. Wessen Startsignal noch bevorsteht, steht weiter
 * am Start (am alten Platz) und zählt noch nicht als gestartet. Ohne laufenden Countdown ändert sich nichts.
 */
export function mitCountdown<S extends Status>(st: S, z: Zustand, k: Kontext, jetzt: number): S {
  if (st.phase !== 'laeuft' || !st.gestartet) return st;
  const alle = Object.entries(st.gestartet);
  const startet = Object.fromEntries(alle.filter(([, um]) => um > jetzt));
  if (!Object.keys(startet).length) return st;
  return { ...st, startet, gestartet: Object.fromEntries(alle.filter(([, um]) => um <= jetzt)), amStart: amStart(z, k, startet) };
}

/** Einzelstart: Ein Start, dessen Countdown beim Beenden des Rennens noch lief, hat nicht stattgefunden. */
export function verwerfeStartsNach(z: Zustand, zeit: number): void {
  for (const [id, um] of Object.entries(z.starts ?? {})) if (um > zeit) { delete z.starts![id]; delete z.letzte[id]; }
}

/** Was der Stand des Rennens bei Wellen- und Einzelstart zusätzlich sagt (Rennen ist gestartet). */
export function startStand(z: Zustand, k: Kontext): Partial<Status> {
  const art = startartVon(k.regeln);
  const auto = startAutomatisch(k.regeln);
  const plan = (wartet: boolean): Partial<Status> => (z.beendet || !wartet ? { naechsterStartUm: null }
    : { naechsterStartUm: auto && !z.taktHalt && z.takt !== undefined ? z.takt : null, ...(auto && z.taktHalt ? { startAngehalten: true } : {}) });
  if (art === 'wellen') {
    const wellen = wellenListe(z, k);
    const wartend = wartendeWellen(z, k);
    // Feste Zeit: Das Rennen endet mit dem Schluss der letzten Welle – erst bekannt, wenn keine Welle mehr wartet.
    const enden = wellen.map(w => w.endeUm).filter((x): x is number => x !== undefined);
    return { wellen, naechsteWelle: wartend[0] ?? null, ...plan(wartend.length > 0), ...(!wartend.length && enden.length ? { endeUm: Math.max(...enden) } : {}) };
  }
  if (art === 'einzeln') {
    const reihe = amStart(z, k);
    return { amStart: reihe, gestartet: { ...(z.starts ?? {}) }, ...plan(reihe.length > 0) };
  }
  return {};
}
