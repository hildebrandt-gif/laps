/*
  Stoppuhr (Teilpaket 3.5; im Steckbrief „Freie Zeitmessung“)
  -----------------------------------------------------------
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
*/
import { finde, nachStartnummer } from '../gemeinsam';
import { sek } from '../zeit';
import { fehler } from '../typen';
import type { Abschnitt, Format, Kontext, Status, Teilnehmer, Wertung, Zeile, Zustand } from '../typen';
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

/** Die Zeiten einer Person der Reihe nach: Durchgang, Rundenzeit und Zeit seit dem Start des Durchgangs (ganze Sekunden). */
function zeitenVon(z: Zustand, id: string): Zeit[] {
  if (z.start === null) return [];
  const starts = durchgaengeVon(z);
  const aus: Zeit[] = [];
  let dVor = -1, kumVor = 0;
  for (const ms of z.durchfahrten[id] ?? []) {
    const d = durchgangBei(starts, z.start + ms);
    const kum = sek(z.start + ms - starts[d]!);
    aus.push({ durchgang: d, sek: kum - (d === dVor ? kumVor : 0), kumuliert: kum });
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
  const zeilen: Zeile[] = k.teilnehmer.map(p => {
    const zeiten = zeitenVon(z, p.id);
    const abschnitte: Abschnitt[] = zeiten.map(x => ({ zustand: 'final', sek: x.sek, kumuliert: x.kumuliert, durchgang: x.durchgang }));
    return {
      teilnehmer: p, abschnitte, runden: zeiten.length, gesamt: zeiten.reduce((n, x) => n + x.sek, 0), imZiel: false,
      status: 'gewertet', platz: null, rueckstand: 0, strafen: 0, beste: zeiten.length ? Math.min(...zeiten.map(x => x.sek)) : null
    };
  });
  zeilen.sort((a, b) => nachStartnummer(a.teilnehmer, b.teilnehmer));
  return { zeilen, abgeschlossen: Math.max(0, ...zeilen.map(r => r.runden)) };
}

export const stoppuhr: Format = {
  ...klassisch,
  status,
  wertung,

  // Der erste Start startet die Uhr; jeder weitere ist ein neuer Durchgang: Die Uhr beginnt bei null.
  starten(z, k, zeit) {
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
  startZurueck(z, k) {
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
    if (z.start === null) return fehler('nicht-gestartet');
    if (z.beendet && !nachtraeglich) return fehler('beendet');
    // genau im Moment eines Starts ist noch keine Zeit gelaufen
    if (durchgaengeVon(z).includes(zeit)) return fehler('ungueltige-zeit');
    const r = klassisch.zaehlen(z, k, id, zeit, nachtraeglich);
    if (!r.ok) return r;
    const x = zeitenVon(z, id)[r.runde]!;
    return { ok: true, runde: r.runde, sek: x.sek, gesamt: x.kumuliert, imZiel: false };
  },

  // Korrektur: Zeit i ändern (die späteren Zeiten desselben Durchgangs verschieben sich mit), löschen wie im
  // Classic Race oder am Ende eines Durchgangs eine Zeit nachtragen.
  zeitSetzen(z, k, id, i, s, durchgang) {
    if (s == null) return klassisch.zeitSetzen(z, k, id, i, null);
    if (z.start === null) return fehler('nicht-gestartet');
    if (!finde(k.teilnehmer, id)) return fehler('unbekannt');
    if (!(s > 0)) return fehler('ungueltige-zeit');
    const start = z.start, starts = durchgaengeVon(z);
    const sp = (z.durchfahrten[id] ??= []);
    if (i < 0 || i > sp.length) return fehler('reihenfolge');
    const dVon = (ms: number) => durchgangBei(starts, start + ms);
    const seitStart = (ms: number, d: number) => sek(start + ms - starts[d]!);
    /** Ab hier (Millisekunden seit dem ersten Start) gehört eine Zeit schon zum nächsten Durchgang. */
    const ende = (d: number) => (d + 1 < starts.length ? starts[d + 1]! - start : Infinity);
    if (i === sp.length) {
      const d = durchgang ?? starts.length - 1;
      if (!Number.isInteger(d) || d < 0 || d >= starts.length) return fehler('keine-runde');
      const inD = sp.filter(ms => dVon(ms) === d);
      const vorher = inD.length ? seitStart(inD[inD.length - 1]!, d) : 0;
      const neu = starts[d]! - start + (vorher + s) * 1000;
      if (neu >= ende(d)) return fehler('ungueltige-zeit');
      sp.push(neu);
      sp.sort((a, b) => a - b);
      z.folge.push(id);
      return { ok: true };
    }
    const d = dVon(sp[i]!);
    const vorher = i > 0 && dVon(sp[i - 1]!) === d ? seitStart(sp[i - 1]!, d) : 0;
    const delta = (s - (seitStart(sp[i]!, d) - vorher)) * 1000;
    let bis = i;
    while (bis < sp.length && dVon(sp[bis]!) === d) bis++;
    if (sp[bis - 1]! + delta >= ende(d)) return fehler('ungueltige-zeit');
    for (let n = i; n < bis; n++) sp[n]! += delta;
    return { ok: true };
  },

  // Ohne Wertung gibt niemand auf.
  raus: () => fehler('falsches-format'),
  kannRausZurueck: () => false,

  beenden(z) {
    if (z.start === null) return fehler('nicht-gestartet');
    if (z.beendet) return fehler('beendet');
    z.beendet = true;
    return { ok: true };
  },

  // Beginn der laufenden Runde der Person: ihre letzte Zeit, sonst der Start des laufenden Durchgangs.
  bezug(z, _k, id) {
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
  /** Bestzeit, Durchschnitt (auf ganze Sekunden gerundet), zuletzt erfasste Zeit und Summe aller Zeiten in Sekunden; null = keine Zeit. */
  beste: number | null;
  schnitt: number | null;
  letzte: number | null;
  summe: number;
}

/** Durchschnitt in ganzen Sekunden (kaufmännisch gerundet); null ohne Zeit. */
export const schnittSek = (summe: number, anzahl: number): number | null => (anzahl > 0 ? Math.round(summe / anzahl) : null);

/**
 * Die Übersicht der Stoppuhr: je Person Anzahl, Bestzeit, Durchschnitt und letzte Zeit – über alle Durchgänge
 * (durchgang null) oder für einen (0 = erster). Sortiert nach Startnummer oder, auf Wunsch, nach Bestzeit:
 * schnellste zuerst, wer keine Zeit hat, steht am Ende; bei gleicher Bestzeit entscheidet die Startnummer.
 * Plätze gibt es in keinem Fall.
 */
export function stoppuhrUebersicht(W: Wertung, durchgang: number | null = null, nach: 'nummer' | 'beste' = 'nummer'): StoppuhrZeile[] {
  const zeilen: StoppuhrZeile[] = W.zeilen.filter(r => r.status !== 'nicht-angetreten').map(r => {
    const zeiten = r.abschnitte.filter((a): a is Abschnitt => a !== null && a.sek !== undefined && (durchgang === null || a.durchgang === durchgang)).map(a => a.sek!);
    const summe = zeiten.reduce((n, x) => n + x, 0);
    return {
      teilnehmer: r.teilnehmer, anzahl: zeiten.length, summe, schnitt: schnittSek(summe, zeiten.length),
      beste: zeiten.length ? Math.min(...zeiten) : null, letzte: zeiten.length ? zeiten[zeiten.length - 1]! : null
    };
  });
  const nummer = (a: StoppuhrZeile, b: StoppuhrZeile) => nachStartnummer(a.teilnehmer, b.teilnehmer);
  if (nach === 'beste') return zeilen.sort((a, b) => (a.beste === null ? 1 : 0) - (b.beste === null ? 1 : 0) || (a.beste ?? 0) - (b.beste ?? 0) || nummer(a, b));
  return zeilen.sort(nummer);
}
