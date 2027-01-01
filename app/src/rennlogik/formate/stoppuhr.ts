/*
  Stoppuhr (Teilpaket 3.5; Arbeitstitel bis 30.12.2026: „Freie Zeitmessung“)
  --------------------------------------------------------------------------
  Kein Format aus App 2.1. Regeln: design/paket3/freie-zeitmessung/LIESMICH.md und docs/05 („Stoppuhr“).

  Eine Mehrfachstoppuhr ohne Wertung: eine Uhr für alle, jede Erfassung hält für die Person eine Zeit fest.
    – Gemessen wird wie im Classic Race: ein gemeinsamer Start, jede Erfassung ist eine Runde (Bahn, Zeit).
    – Kein Ziel, keine Laufzeit, keine Plätze: Gezählt wird, bis die Rennleitung beendet. Die Reihenfolge ist die
      der Startnummern. Niemand gibt auf, niemand gilt als „nicht angetreten“.
    – „Neuer Durchgang“: Die Uhr beginnt bei null, das Event bleibt dasselbe. Die erste Zeit einer Person in einem
      Durchgang zählt ab dessen Start, jede weitere ab ihrer vorigen. Anzahl, Bestzeit und Durchschnitt rechnen über
      alle Durchgänge – oder über einen einzelnen (stoppuhrUebersicht).
    – Kein „Hinweis bei zu schnellen Zeiten“ (schutz.ts); der Doppelscanschutz von 5 Sekunden je Person bleibt.

  Ablage: Die Durchfahrten bleiben Millisekunden seit dem ersten Start, wie im Classic Race. Jeder Durchgang ist
  ein weiterer Start-Eintrag mit seinem Zeitpunkt; zu welchem Durchgang eine Zeit gehört, sagt ihr Zeitpunkt.
  Rundenzeit = Differenz der abgerundeten Zeiten seit dem Start des Durchgangs (wie im Classic Race seit dem Start).

  „Einzeln“ (Teilpaket 3.5b, design/AENDERUNGEN.md „Einzelstart in der Stoppuhr“): statt einer Uhr für alle hat jeder
  Versuch seinen eigenen Start und Stopp – die Regeln dazu stehen unten im Abschnitt „Einzeln“.
*/
import { finde, nachStartnummer } from '../gemeinsam';
import { DOPPELSCHUTZ_MS } from '../schutz';
import { amStart, startartenLeeren, stoppuhrEinzeln } from '../startarten';
import { aufloesungVon, glatt, inAufloesung, sek } from '../zeit';
import type { Zeitaufloesung } from '../zeit';
import { fehler } from '../typen';
import type { Abschnitt, Ergebnis, Format, Kontext, StartZiel, Status, Teilnehmer, Wertung, Zeile, Zustand } from '../typen';
import { klassisch } from './klassisch';

/** Startzeitpunkte der Durchgänge (der letzte ist der laufende); vor dem Start leer. */
export const durchgaengeVon = (z: Zustand): number[] => (z.start === null ? [] : z.durchgaenge?.length ? z.durchgaenge : [z.start]);

/** Durchgang (0 = erster) eines Zeitpunkts: der letzte, der bis dahin gestartet ist. */
function durchgangBei(starts: number[], zeitpunkt: number): number {
  let d = 0;
  for (let i = 1; i < starts.length; i++) if (starts[i]! <= zeitpunkt) d = i;
  return d;
}

interface Zeit { durchgang: number; sek: number; kumuliert: number }

/** Die Zeiten einer Person der Reihe nach: Durchgang, Rundenzeit und Zeit seit dem Start des Durchgangs (in der Auflösung des Events). */
function zeitenVon(z: Zustand, id: string, a: Zeitaufloesung): Zeit[] {
  if (z.start === null) return [];
  const starts = durchgaengeVon(z);
  const aus: Zeit[] = [];
  let dVor = -1, kumVor = 0;
  for (const ms of z.durchfahrten[id] ?? []) {
    const d = durchgangBei(starts, z.start + ms);
    const kum = sek(z.start + ms - starts[d]!, a);
    aus.push({ durchgang: d, sek: glatt(kum - (d === dVor ? kumVor : 0)), kumuliert: kum });
    dVor = d;
    kumVor = kum;
  }
  return aus;
}

/** Späteste gezählte Durchfahrt aller Personen als Zeitpunkt; null = noch keine. */
function spaetesteZeit(z: Zustand): number | null {
  let max: number | null = null;
  for (const sp of Object.values(z.durchfahrten)) if (sp.length && (max === null || sp[sp.length - 1]! > max)) max = sp[sp.length - 1]!;
  return max === null || z.start === null ? null : z.start + max;
}

/** Zahl der gezählten Zeiten im laufenden Durchgang (für „Start zurücknehmen“). */
export function zeitenImLaufendenDurchgang(z: Zustand): number {
  const starts = durchgaengeVon(z);
  if (!starts.length) return 0;
  const ab = starts[starts.length - 1]! - z.start!;
  return Object.values(z.durchfahrten).reduce((n, sp) => n + sp.filter(ms => ms >= ab).length, 0);
}

function status(z: Zustand, k: Kontext): Status {
  if (z.start === null) return { phase: 'bereit', naechste: 0 };
  const aktive = k.teilnehmer.map(p => p.id);
  return { phase: z.beendet ? 'beendet' : 'laeuft', runde: 0, aktive, imZiel: [], vollstaendig: false, durchgaenge: durchgaengeVon(z) };
}

function wertung(z: Zustand, k: Kontext): Wertung {
  const a = aufloesungVon(k.regeln);
  const zeilen: Zeile[] = k.teilnehmer.map(p => {
    const zeiten = zeitenVon(z, p.id, a);
    const abschnitte: Abschnitt[] = zeiten.map(x => ({ zustand: 'final', sek: x.sek, kumuliert: x.kumuliert, durchgang: x.durchgang }));
    return {
      teilnehmer: p, abschnitte, runden: zeiten.length, gesamt: glatt(zeiten.reduce((n, x) => n + x.sek, 0)), imZiel: false,
      status: 'gewertet', platz: null, rueckstand: 0, strafen: 0, beste: zeiten.length ? Math.min(...zeiten.map(x => x.sek)) : null
    };
  });
  zeilen.sort((a, b) => nachStartnummer(a.teilnehmer, b.teilnehmer));
  return { zeilen, abgeschlossen: Math.max(0, ...zeilen.map(r => r.runden)) };
}

/* ---------- Einzeln: jeder Versuch mit eigenem Start und Stopp ---------- */
/*
  Die Stoppuhr wird einmal geöffnet (Start ohne Person, noch läuft keine Uhr). Danach:
    – Eingabe für eine wartende Person (Antippen, Nummer, Scan) = Start ihres Versuchs, für eine Person unterwegs = Stopp.
      Nach dem Stopp steht sie wieder am Start, hinten in der Reihe. Mehrere können gleichzeitig unterwegs sein.
    – Schutz vor dem Doppeltipp: 2 Sekunden nach dem eigenen Start zählt kein Stopp (kurze Sprints sollen zählen),
      5 Sekunden nach dem Stopp startet dieselbe Eingabe keinen neuen Versuch.
    – Kein „Neuer Durchgang“, keine Wellen, keine Automatik. Zeiten lassen sich nicht umbuchen.
    – Zurücknehmen: der Start (die Person wartet wieder) und die letzte Zeit einer Person – ihr Versuch läuft dann
      seit seinem Start weiter. Korrektur: Start des laufenden Versuchs, Dauer jeder Zeit, löschen, nachtragen.
    – Wer beim Beenden noch unterwegs ist, bekommt für diesen Versuch keine Zeit.

  Ablage: durchfahrten[id] ist hier die Dauer jedes abgeschlossenen Versuchs in Millisekunden (nicht aufaddiert),
  stopps[id] der Zeitpunkt jedes Stopps, starts[id] der Start des laufenden Versuchs. Gewertet wird wie überall in
  ganzen Sekunden, abgerundet – die Auflösung bestimmt allein zeit.ts.
*/

const zaehltNoch = (z: Zustand, id: string, um: number): boolean =>
  z.erfassungen.some(e => e.teilnehmer === id && e.zeit === um && (e.zustand === 'gueltig' || e.zustand === 'bestaetigt'));

/** Den i-ten Eintrag dieser Person aus der Reihenfolge der Zeiten nehmen. */
function ausFolge(z: Zustand, id: string, i: number): void {
  let n = -1;
  const stelle = z.folge.findIndex(x => x === id && ++n === i);
  if (stelle >= 0) z.folge.splice(stelle, 1);
}

function zurueckEinzeln(z: Zustand, id: string): Ergebnis<{ teilnehmer: string }> {
  const sp = z.durchfahrten[id];
  if (!sp?.length) return fehler('nichts-zurueckzunehmen');
  // Läuft schon der nächste Versuch, gehört die letzte Zeit nicht mehr zu einem offenen Tipp: Sie wird im Korrekturmodus gelöscht.
  if (z.starts?.[id] !== undefined) return fehler('schon-gestartet');
  const ms = sp.pop()!;
  const um = z.stopps?.[id]?.pop();
  const i = z.folge.lastIndexOf(id);
  if (i >= 0) z.folge.splice(i, 1);
  // Der Stopp galt nicht: Die Person ist wieder unterwegs, ihre Uhr läuft seit ihrem Start weiter. (Eine von Hand
  // nachgetragene Zeit hat keinen Start, und nach dem Beenden läuft nichts mehr: Dort verschwindet nur die Zeit.)
  if (!z.beendet && um !== undefined && zaehltNoch(z, id, um)) {
    (z.starts ??= {})[id] = um - ms;
    if (z.hinten) z.hinten = z.hinten.filter(x => x !== id);
  }
  return { ok: true, teilnehmer: id };
}

/**
 * Korrektur: den Start des laufenden Versuchs einer Person richtigstellen. Die fertigen Zeiten bleiben, wie sie sind.
 * Ein Start in der Zukunft ergäbe keine Zeit.
 */
export function versuchStartSetzen(z: Zustand, k: Kontext, ziel: StartZiel, neueZeit: number, jetzt: number): Ergebnis {
  const id = ziel.teilnehmer;
  if (id === undefined) return fehler('falsches-format');
  if (!finde(k.teilnehmer, id)) return fehler('unbekannt');
  const alt = z.starts?.[id];
  if (alt === undefined) return fehler('nicht-gestartet');
  if (!Number.isFinite(neueZeit) || neueZeit > jetzt) return fehler('ungueltige-zeit');
  if (neueZeit === alt) return fehler('unveraendert');
  z.starts![id] = neueZeit;
  if (z.letzte[id] === alt) z.letzte[id] = neueZeit;
  return { ok: true };
}

const einzeln: Pick<Format, 'status' | 'wertung' | 'starten' | 'startZurueck' | 'zaehlen' | 'letzteZurueck' | 'zurueck' | 'zeitSetzen' | 'beenden' | 'bezug'> = {
  status(z, k) {
    if (z.start === null) return { phase: 'bereit', naechste: 0 };
    return {
      phase: z.beendet ? 'beendet' : 'laeuft', runde: 0, aktive: k.teilnehmer.map(p => p.id), imZiel: [], vollstaendig: false,
      amStart: amStart(z, k), gestartet: { ...(z.starts ?? {}) }, naechsterStartUm: null
    };
  },

  wertung(z, k) {
    const a = aufloesungVon(k.regeln);
    const zeilen: Zeile[] = k.teilnehmer.map(p => {
      const um = z.stopps?.[p.id] ?? [];
      const zeiten = (z.durchfahrten[p.id] ?? []).map(ms => sek(ms, a));
      const abschnitte: Abschnitt[] = zeiten.map((s, i) => ({ zustand: 'final', sek: s, kumuliert: s, durchgang: 0, ...(um[i] !== undefined ? { um: um[i] } : {}) }));
      return {
        teilnehmer: p, abschnitte, runden: zeiten.length, gesamt: glatt(zeiten.reduce((n, s) => n + s, 0)), imZiel: false,
        status: 'gewertet', platz: null, rueckstand: 0, strafen: 0, beste: zeiten.length ? Math.min(...zeiten) : null,
        start: z.start === null ? null : z.starts?.[p.id] ?? null
      };
    });
    zeilen.sort((a, b) => nachStartnummer(a.teilnehmer, b.teilnehmer));
    return { zeilen, abgeschlossen: Math.max(0, ...zeilen.map(r => r.runden)) };
  },

  // Ohne Person: die Stoppuhr öffnen – noch läuft keine Uhr. Mit Person: ihr nächster Versuch startet.
  starten(z, k, zeit, _limit, ziel) {
    if (z.beendet) return fehler('beendet');
    const id = ziel?.teilnehmer;
    if (id === undefined) {
      if (z.start !== null) return fehler('laeuft-bereits');
      if (!k.teilnehmer.length) return fehler('keine-teilnehmer');
      z.start = zeit;
      z.durchfahrten = {};
      z.folge = [];
      startartenLeeren(z);
      delete z.durchgaenge;
      delete z.stopps;
      z.starts = {};
      return { ok: true, runde: 0 };
    }
    if (z.start === null) return fehler('nicht-gestartet');
    if (!finde(k.teilnehmer, id)) return fehler('unbekannt');
    if (z.starts?.[id] !== undefined) return fehler('schon-gestartet');
    // Doppeltipp beim Stoppen: Dieselbe Eingabe startet nicht gleich den nächsten Versuch (wie der Doppelscanschutz).
    const live = ziel?.quelle === 'tippen' || ziel?.quelle === 'nummer' || ziel?.quelle === 'scan';
    // (Mit Countdown zählt der Moment der Eingabe, nicht das spätere Startsignal.)
    const letzte = z.letzte[id], getippt = ziel?.getippt ?? zeit;
    if (live && letzte !== undefined && getippt - letzte >= 0 && getippt - letzte < DOPPELSCHUTZ_MS) return fehler('doppelt');
    // (Die Person bleibt hinten vermerkt: Während des Countdowns und nach einem zurückgenommenen Start behält sie ihren Platz.)
    (z.starts ??= {})[id] = zeit;
    // ab dem Startsignal gilt der kurze Schutz vor dem Doppeltipp (schutz.ts: 2 Sekunden)
    z.letzte[id] = zeit;
    return { ok: true, runde: 0 };
  },

  // Mit Person: ihr Start gilt nicht, sie wartet wieder. Ohne: die Stoppuhr wieder schließen, solange nichts gemessen ist.
  startZurueck(z, _k, ziel) {
    if (z.start === null) return fehler('nicht-gestartet');
    if (ziel?.welle !== undefined) return fehler('falsches-format');
    const id = ziel?.teilnehmer;
    if (id !== undefined) {
      if (z.starts?.[id] === undefined) return fehler('nicht-gestartet');
      delete z.starts[id];
      delete z.letzte[id];
      return { ok: true };
    }
    if (z.folge.length || Object.keys(z.starts ?? {}).length) return fehler('schon-erfassungen');
    z.start = null;
    startartenLeeren(z);
    delete z.stopps;
    return { ok: true };
  },

  // Eine Erfassung hält die Zeit des laufenden Versuchs fest; danach steht die Person wieder am Start, hinten in der Reihe.
  zaehlen(z, k, id, zeit, nachtraeglich) {
    if (!finde(k.teilnehmer, id)) return fehler('unbekannt');
    if (z.start === null) return fehler('nicht-gestartet');
    if (z.beendet && !nachtraeglich) return fehler('beendet');
    const start = z.starts?.[id];
    if (start === undefined) return fehler('wartet');
    const ms = zeit - start;
    // Mit Countdown: Vor dem eigenen Startsignal gibt es nichts zu stoppen.
    if (ms < 0 && !nachtraeglich) return fehler('wartet');
    if (ms <= 0) return fehler('ungueltige-zeit');
    const sp = (z.durchfahrten[id] ??= []);
    sp.push(ms);
    ((z.stopps ??= {})[id] ??= []).push(zeit);
    delete z.starts![id];
    z.folge.push(id);
    z.hinten = [...(z.hinten ?? []).filter(x => x !== id), id];
    const s = sek(ms, aufloesungVon(k.regeln));
    return { ok: true, runde: sp.length - 1, sek: s, gesamt: s, imZiel: false };
  },

  letzteZurueck(z) {
    if (!z.folge.length) return fehler('nichts-zurueckzunehmen');
    return zurueckEinzeln(z, z.folge[z.folge.length - 1]!);
  },

  zurueck: (z, _k, id) => zurueckEinzeln(z, id),

  // Korrektur: die Dauer einer Zeit ändern, eine Zeit löschen oder am Ende eine nachtragen (ohne eigenen Start).
  zeitSetzen(z, k, id, i, s, _durchgang, jetzt) {
    if (z.start === null) return fehler('nicht-gestartet');
    if (!finde(k.teilnehmer, id)) return fehler('unbekannt');
    const sp = (z.durchfahrten[id] ??= []);
    const um = ((z.stopps ??= {})[id] ??= []);
    if (s == null) {
      if (!sp.length) return fehler('nichts-zurueckzunehmen');
      if (i < 0 || i >= sp.length) return fehler('nicht-in-runde');
      ausFolge(z, id, i);
      sp.splice(i, 1);
      um.splice(i, 1);
      return { ok: true };
    }
    const a = aufloesungVon(k.regeln);
    s = inAufloesung(s, a);
    if (!(s > 0)) return fehler('ungueltige-zeit');
    if (i < 0 || i > sp.length) return fehler('reihenfolge');
    if (i === sp.length) {
      sp.push(Math.round(s * 1000));
      um.push(jetzt ?? um[um.length - 1] ?? z.start);
      z.folge.push(id);
      return { ok: true };
    }
    // wie im Classic Race: Die Bruchteile der gemessenen Zeit bleiben, es ändert sich die gewertete Zeit
    sp[i] = sp[i]! + Math.round((s - sek(sp[i]!, a)) * 1000);
    return { ok: true };
  },

  // Wer noch unterwegs ist, bekommt für diesen Versuch keine Zeit.
  beenden(z) {
    if (z.start === null) return fehler('nicht-gestartet');
    if (z.beendet) return fehler('beendet');
    z.beendet = true;
    z.starts = {};
    return { ok: true };
  },

  // Der laufende Versuch zählt ab seinem Start.
  bezug: (z, _k, id) => (z.start === null || z.beendet ? null : z.starts?.[id] ?? null)
};

export const stoppuhr: Format = {
  ...klassisch,

  status: (z, k) => (stoppuhrEinzeln(k.regeln) ? einzeln.status(z, k) : status(z, k)),
  wertung: (z, k) => (stoppuhrEinzeln(k.regeln) ? einzeln.wertung(z, k) : wertung(z, k)),
  letzteZurueck: (z, k) => (stoppuhrEinzeln(k.regeln) ? einzeln.letzteZurueck(z, k) : klassisch.letzteZurueck(z, k)),
  zurueck: (z, k, id) => (stoppuhrEinzeln(k.regeln) ? einzeln.zurueck(z, k, id) : klassisch.zurueck(z, k, id)),

  // Der erste Start startet die Uhr; jeder weitere ist ein neuer Durchgang: Die Uhr beginnt bei null.
  starten(z, k, zeit, limit, ziel) {
    if (stoppuhrEinzeln(k.regeln)) return einzeln.starten(z, k, zeit, limit, ziel);
    if (z.beendet) return fehler('beendet');
    if (z.start === null) {
      const r = klassisch.starten(z, k, zeit);
      if (r.ok) z.durchgaenge = [zeit];
      return r;
    }
    const starts = durchgaengeVon(z);
    // Ein Durchgang beginnt nach allem, was schon gezählt ist – sonst wechselten erfasste Zeiten den Durchgang.
    const spaeteste = spaetesteZeit(z);
    if (zeit <= starts[starts.length - 1]! || (spaeteste !== null && zeit <= spaeteste)) return fehler('ungueltige-zeit');
    z.durchgaenge = [...starts, zeit];
    return { ok: true, runde: starts.length };
  },

  // Zurück geht der laufende Durchgang, solange darin noch keine Zeit erfasst ist; der erste wie im Classic Race.
  startZurueck(z, k, ziel) {
    if (stoppuhrEinzeln(k.regeln)) return einzeln.startZurueck(z, k, ziel);
    if (z.start === null) return fehler('nicht-gestartet');
    const starts = durchgaengeVon(z);
    if (starts.length <= 1) {
      const r = klassisch.startZurueck(z, k);
      if (r.ok) delete z.durchgaenge;
      return r;
    }
    if (zeitenImLaufendenDurchgang(z)) return fehler('schon-erfassungen');
    z.durchgaenge = starts.slice(0, -1);
    return { ok: true };
  },

  zaehlen(z, k, id, zeit, nachtraeglich) {
    if (stoppuhrEinzeln(k.regeln)) return einzeln.zaehlen(z, k, id, zeit, nachtraeglich);
    if (z.start === null) return fehler('nicht-gestartet');
    if (z.beendet && !nachtraeglich) return fehler('beendet');
    // genau im Moment eines Starts ist noch keine Zeit gelaufen
    if (durchgaengeVon(z).includes(zeit)) return fehler('ungueltige-zeit');
    const r = klassisch.zaehlen(z, k, id, zeit, nachtraeglich);
    if (!r.ok) return r;
    const x = zeitenVon(z, id, aufloesungVon(k.regeln))[r.runde]!;
    return { ok: true, runde: r.runde, sek: x.sek, gesamt: x.kumuliert, imZiel: false };
  },

  // Korrektur: Zeit i ändern (die späteren Zeiten desselben Durchgangs verschieben sich mit), löschen wie im
  // Classic Race oder am Ende eines Durchgangs eine Zeit nachtragen.
  zeitSetzen(z, k, id, i, s, durchgang, jetzt) {
    if (stoppuhrEinzeln(k.regeln)) return einzeln.zeitSetzen(z, k, id, i, s, durchgang, jetzt);
    if (s == null) return klassisch.zeitSetzen(z, k, id, i, null);
    if (z.start === null) return fehler('nicht-gestartet');
    if (!finde(k.teilnehmer, id)) return fehler('unbekannt');
    const a = aufloesungVon(k.regeln);
    s = inAufloesung(s, a);
    if (!(s > 0)) return fehler('ungueltige-zeit');
    const start = z.start, starts = durchgaengeVon(z);
    const sp = (z.durchfahrten[id] ??= []);
    if (i < 0 || i > sp.length) return fehler('reihenfolge');
    const dVon = (ms: number) => durchgangBei(starts, start + ms);
    const seitStart = (ms: number, d: number) => sek(start + ms - starts[d]!, a);
    /** Ab hier (Millisekunden seit dem ersten Start) gehört eine Zeit schon zum nächsten Durchgang. */
    const ende = (d: number) => (d + 1 < starts.length ? starts[d + 1]! - start : Infinity);
    if (i === sp.length) {
      const d = durchgang ?? starts.length - 1;
      if (!Number.isInteger(d) || d < 0 || d >= starts.length) return fehler('keine-runde');
      const inD = sp.filter(ms => dVon(ms) === d);
      const vorher = inD.length ? seitStart(inD[inD.length - 1]!, d) : 0;
      const neu = starts[d]! - start + Math.round((vorher + s) * 1000);
      if (neu >= ende(d)) return fehler('ungueltige-zeit');
      sp.push(neu);
      sp.sort((a, b) => a - b);
      z.folge.push(id);
      return { ok: true };
    }
    const d = dVon(sp[i]!);
    const vorher = i > 0 && dVon(sp[i - 1]!) === d ? seitStart(sp[i - 1]!, d) : 0;
    const delta = Math.round((s - (seitStart(sp[i]!, d) - vorher)) * 1000);
    let bis = i;
    while (bis < sp.length && dVon(sp[bis]!) === d) bis++;
    if (sp[bis - 1]! + delta >= ende(d)) return fehler('ungueltige-zeit');
    for (let n = i; n < bis; n++) sp[n]! += delta;
    return { ok: true };
  },

  // Ohne Wertung gibt niemand auf.
  raus: () => fehler('falsches-format'),
  kannRausZurueck: () => false,

  beenden(z, k) {
    if (stoppuhrEinzeln(k.regeln)) return einzeln.beenden(z, k);
    if (z.start === null) return fehler('nicht-gestartet');
    if (z.beendet) return fehler('beendet');
    z.beendet = true;
    return { ok: true };
  },

  // Beginn der laufenden Runde der Person: ihre letzte Zeit, sonst der Start des laufenden Durchgangs.
  bezug(z, k, id) {
    if (stoppuhrEinzeln(k.regeln)) return einzeln.bezug(z, k, id);
    if (z.start === null || z.beendet) return null;
    const starts = durchgaengeVon(z);
    const sp = z.durchfahrten[id] ?? [];
    return Math.max(starts[starts.length - 1]!, sp.length ? z.start + sp[sp.length - 1]! : 0);
  }
};

/* ---------- Übersicht je Person ---------- */

export interface StoppuhrZeile {
  teilnehmer: Teilnehmer;
  /** Zahl der Zeiten in der Auswahl. */
  anzahl: number;
  /** Bestzeit, Durchschnitt (gerundet auf die Auflösung des Events), zuletzt erfasste Zeit und Summe aller Zeiten in Sekunden; null = keine Zeit. */
  beste: number | null;
  schnitt: number | null;
  letzte: number | null;
  summe: number;
}

/** Durchschnitt, kaufmännisch gerundet auf ganze Sekunden oder – in Zehntel-Events – auf Zehntel; null ohne Zeit. */
export const schnittSek = (summe: number, anzahl: number, a: Zeitaufloesung = 'sekunden'): number | null =>
  (anzahl > 0 ? (a === 'zehntel' ? Math.round(Math.round(summe * 10) / anzahl) / 10 : Math.round(summe / anzahl)) : null);

/**
 * Die Übersicht der Stoppuhr: je Person Anzahl, Bestzeit, Durchschnitt und letzte Zeit – über alle Durchgänge
 * (durchgang null) oder für einen (0 = erster). Sortiert nach Startnummer oder, auf Wunsch, nach Bestzeit:
 * schnellste zuerst, wer keine Zeit hat, steht am Ende; bei gleicher Bestzeit entscheidet die Startnummer.
 * Plätze gibt es in keinem Fall.
 */
export function stoppuhrUebersicht(W: Wertung, durchgang: number | null = null, nach: 'nummer' | 'beste' = 'nummer', a: Zeitaufloesung = 'sekunden'): StoppuhrZeile[] {
  const zeilen: StoppuhrZeile[] = W.zeilen.filter(r => r.status !== 'nicht-angetreten').map(r => {
    const zeiten = r.abschnitte.filter((a): a is Abschnitt => a !== null && a.sek !== undefined && (durchgang === null || a.durchgang === durchgang)).map(a => a.sek!);
    const summe = glatt(zeiten.reduce((n, x) => n + x, 0));
    return {
      teilnehmer: r.teilnehmer, anzahl: zeiten.length, summe, schnitt: schnittSek(summe, zeiten.length, a),
      beste: zeiten.length ? Math.min(...zeiten) : null, letzte: zeiten.length ? zeiten[zeiten.length - 1]! : null
    };
  });
  const nummer = (a: StoppuhrZeile, b: StoppuhrZeile) => nachStartnummer(a.teilnehmer, b.teilnehmer);
  if (nach === 'beste') return zeilen.sort((a, b) => (a.beste === null ? 1 : 0) - (b.beste === null ? 1 : 0) || (a.beste ?? 0) - (b.beste ?? 0) || nummer(a, b));
  return zeilen.sort(nummer);
}
