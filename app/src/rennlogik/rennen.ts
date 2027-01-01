/*
  Rennen: Protokoll → Stand
  -------------------------
  Ein Rennen besteht aus Regeln, Teilnehmern und dem Protokoll aller Eingaben. Der Stand wird immer
  aus dem Protokoll berechnet (Einträge der Reihe nach anwenden). Eine neue Eingabe wird geprüft und,
  wenn sie gilt, als weiterer Eintrag angehängt – nie wird ein Eintrag überschrieben.

  Erfassungen gehen nie verloren: Auch abgelehnte und gesperrte Erfassungen stehen mit ihrem
  Zeitpunkt im Protokoll und lassen sich nachträglich bestätigen.
*/
import { FORMATE } from './formate';
import { finde, laufzeitMs, leererZustand, mitAusscheiden, mitDurchfahrten, nachStartnummer, ohneWertung, rundenSoll } from './gemeinsam';
import { durchgaengeVon, versuchStartSetzen, zeitenImLaufendenDurchgang } from './formate/stoppuhr';
import { DOPPELSCHUTZ_MS, doppelschutzMs, pruefe } from './schutz';
import { hintenAnstellen, mitCountdown, START_COUNTDOWN_MS, startartVon, stoppuhrEinzeln, startAutomatisch, startVon, startzeitSetzen, taktHalten, ueberspringen, verwerfeStartsNach, wartetJemand, welleIn, welleWechseln } from './startarten';
import { fehler } from './typen';
import type { Eintrag, Ergebnis, ErfassungsStand, Fehler, Gleichstand, Grund, Kommando, Kontext, Regeln, Status, Teilnehmer, Wertung, Zeile, Zustand } from './typen';

export interface Rennen {
  regeln: Regeln;
  teilnehmer: Teilnehmer[];
  protokoll: Eintrag[];
}

/** Voreinstellungen: Der einfachste Fall (Classic Race, eine Strecke) braucht keine Einstellung. */
/**
 * Gleichstand in neu angelegten Events: Plätze fortlaufend (1, 1, 2) – design/AENDERUNGEN.md, Teilpaket 2.17 Nr. 3.
 * Steht bewusst nicht in standardRegeln(): Regeln ohne Angabe (alle Events von vor 2.17) zählen weiter 1, 1, 3.
 */
export const GLEICHSTAND_NEU: Gleichstand = 'fortlaufend';

/**
 * Zeitauflösung in neu angelegten Events: die Vorauswahl nach der Strecke (docs/05, „Zeitauflösung in Zehnteln“).
 * Steht wie der Gleichstand nicht in standardRegeln(): Regeln ohne Angabe – alle Events von davor – werten in Sekunden.
 */
export const ZEITAUFLOESUNG_NEU: NonNullable<Regeln['zeitaufloesung']> = 'auto';

export function standardRegeln(format: Regeln['format'] = 'klassisch'): Regeln {
  return {
    format,
    runden: format === 'pace-up' ? 5 : 1,
    rundenKm: 0,
    // Pace Race: 8:00 in Runde 1, jede Runde 30 s kürzer, Start von Hand (design/AENDERUNGEN.md, Teilpaket 2.8)
    // Last One Standing: alle 8 Minuten eine neue Runde, Start automatisch (Teilpaket 3.1)
    limitSek: mitAusscheiden(format) ? 480 : 900,
    limitSchritt: format === 'pace-race' ? 30 : 0,
    autoStart: format !== 'pace-race',
    // Stoppuhr: kein „Hinweis bei zu schnellen Zeiten“ (die Grenzwerte sind fürs Laufen gemacht)
    scansperre: format !== 'stoppuhr',
    nachfrage: format !== 'stoppuhr',
    laufrichtung: false,
    ...(format === 'klassisch' ? { wertungsart: 'strecke' as const, dauerSek: 1800 } : {}),
    // Schätzlauf: eine Strecke mit einem Zieleinlauf; jede Person schätzt ihre eigene Zeit
    ...(format === 'schaetzlauf' ? { wertungsart: 'strecke' as const, schaetzung: 'eigene' as const } : {}),
    // Spendenlauf: Runden zählen über eine feste Zeit (30 Minuten); dauerSek 0 heißt „Bis ich beende“
    ...(format === 'spendenlauf' ? { wertungsart: 'zeit' as const, dauerSek: 1800 } : {}),
    // Stoppuhr: Zeiten zählen, bis beendet wird; die Länge einer Runde ist freiwillig (rundenKm 0 = keine)
    ...(format === 'stoppuhr' ? { wertungsart: 'zeit' as const, einheit: 'runden' as const } : {})
  };
}

const kontext = (r: Rennen): Kontext => ({ regeln: r.regeln, teilnehmer: r.teilnehmer });
const offene = (z: Zustand): ErfassungsStand[] => z.erfassungen.filter(e => e.zustand === 'offen');

/**
 * Wer für die Formate mitläuft: alle außer „nicht angetreten“ und außer Nachgemeldeten, deren Nachmeldung
 * im Protokoll noch nicht erreicht ist. So blockiert niemand eine Runde, der gar nicht (oder noch nicht) dabei ist.
 */
function sicht(z: Zustand, k: Kontext): Kontext {
  const teilnehmer = k.teilnehmer.filter(p => !z.dns[p.id] && !z.spaeter[p.id]);
  return teilnehmer.length === k.teilnehmer.length ? k : { regeln: k.regeln, teilnehmer };
}

/** Erfassung zählen – mit der Prüfung, ob die Person überhaupt mitläuft. */
function zaehle(z: Zustand, k: Kontext, id: string, zeit: number, nachtraeglich?: boolean) {
  if (z.dns[id]) return fehler('nicht-angetreten');
  if (z.spaeter[id]) return fehler('unbekannt');
  return FORMATE[k.regeln.format].zaehlen(z, sicht(z, k), id, zeit, nachtraeglich);
}

/** Hat die Person schon eine gezählte Zeit? */
const hatZeiten = (z: Zustand, id: string): boolean => z.runden.some(r => r.zeiten[id] !== undefined) || (z.durchfahrten[id]?.length ?? 0) > 0;

/**
 * Wer beim Beenden als „nicht angetreten“ gilt (design/AENDERUNGEN.md, Teilpaket 2.17 Nr. 14): wer mitläuft und keine
 * einzige gezählte Erfassung hat. Wer von Hand auf „aufgegeben“ oder „läuft nicht mehr mit“ gesetzt wurde, behält das.
 * Bei Formaten mit Ausscheiden gehen die Regeln des Formats vor: Dort scheidet aus, wer nicht ins Ziel kommt.
 */
function ohneErfassungIn(z: Zustand, k: Kontext): Teilnehmer[] {
  // Stoppuhr: ohne Wertung gilt niemand als „nicht angetreten“ – wer keine Zeit hat, hat eben keine.
  if (mitAusscheiden(k.regeln.format) || ohneWertung(k.regeln.format)) return [];
  return sicht(z, k).teilnehmer.filter(p => z.raus[p.id] === undefined && !hatZeiten(z, p.id));
}

/**
 * Einstieg nach dem Start (Nachmeldung oder zurückgenommenes „nicht angetreten“), docs/05, Entscheidungen vom 01.12.2026:
 *   Classic Race  jederzeit, die Zeit zählt ab dem gemeinsamen Start.
 *   Pace Up             regulär bis zum Start der ersten Runde; danach läuft die Person ab der nächsten Runde
 *                       „außer Wertung“ mit (die verpassten Runden gelten als ausgesetzt).
 *   Pace Race, Last One Standing   nur bis zum Start der ersten Runde.
 * Die Person ist beim Aufruf noch nicht in der Sicht der Formate.
 */
function einsteigen(z: Zustand, k: Kontext, id: string, dnsZurueck = false): Ergebnis<{ runde: number }> {
  const st = FORMATE[k.regeln.format].status(z, sicht(z, k));
  if (st.phase === 'bereit') return { ok: true, runde: 0 };
  if (st.phase === 'beendet') {
    // Nach dem Beenden von Hand lässt sich „nicht angetreten“ noch zurücknehmen (Teilpaket 2.17 Nr. 14): Die Person steht
    // dann da wie jemand, der bis zum Ende nicht erfasst wurde. Eine Nachmeldung gibt es nach dem Ende nicht.
    if (!dnsZurueck || !z.beendet || mitAusscheiden(k.regeln.format)) return fehler('beendet');
    if (k.regeln.format === 'pace-up' && z.runden.length) z.pausen[id] = z.runden.map((_, r) => r);
    return { ok: true, runde: 0 };
  }
  if (mitAusscheiden(k.regeln.format)) return fehler('zu-spaet');
  if (k.regeln.format === 'pace-up') {
    const n = z.runden.length; // schon gestartete Runden, einschließlich der laufenden
    if (n >= k.regeln.runden) return fehler('keine-runde-uebrig');
    z.pausen[id] = Array.from({ length: n }, (_, r) => r);
    return { ok: true, runde: n };
  }
  return { ok: true, runde: 0 };
}

/** Offene Erfassungen einer Person verwerfen, die nicht mehr gezählt werden können (z. B. weil sie inzwischen im Ziel ist). */
function raeumeAuf(z: Zustand, k: Kontext, id: string): void {
  for (const e of z.erfassungen) {
    if (e.zustand !== 'offen' || e.teilnehmer !== id) continue;
    if (!zaehle(structuredClone(z), k, id, e.zeit, true).ok) e.zustand = 'verworfen';
  }
}

/** Die zuletzt gezählte Erfassung einer Person als zurückgenommen kennzeichnen. */
function markiereZurueck(z: Zustand, id: string): void {
  for (let i = z.erfassungen.length - 1; i >= 0; i--) {
    const e = z.erfassungen[i]!;
    if (e.teilnehmer === id && (e.zustand === 'gueltig' || e.zustand === 'bestaetigt')) { e.zustand = 'zurueckgenommen'; break; }
  }
  delete z.letzte[id];
}

type Details = { runde?: number; limit?: number; welle?: number; sek?: number; gesamt?: number; imZiel?: boolean; teilnehmer?: string; versehen?: boolean; ausgeschieden?: string[] };

/** Wendet einen Protokoll-Eintrag auf den Stand an (verändert z). Dieselbe Funktion für neue Eingaben und für das Nachrechnen. */
function anwenden(z: Zustand, voll: Kontext, e: Eintrag): ({ ok: true } & Details) | Fehler {
  if (!startAutomatisch(voll.regeln) || e.art === 'start' || e.art === 'start-zurueck' || e.art === 'start-halt') return anwendenRoh(z, voll, e);
  // Wellen- und Einzelstart, automatisch: Wartete niemand mehr und kommt nach dem geplanten Zeitpunkt wieder jemand dazu
  // (nachgemeldet, „nicht angetreten“ zurückgenommen, in eine neue Welle umgesetzt), startet das nicht rückwirkend von
  // selbst – der Takt hält an, der nächste Start kommt von Hand.
  const vorher = wartetJemand(z, sicht(z, voll));
  const r = anwendenRoh(z, voll, e);
  if (r.ok && !vorher && z.takt !== undefined && e.zeit > z.takt && wartetJemand(z, sicht(z, voll))) z.taktHalt = true;
  return r;
}

function anwendenRoh(z: Zustand, voll: Kontext, e: Eintrag): ({ ok: true } & Details) | Fehler {
  const f = FORMATE[voll.regeln.format];
  const k = sicht(z, voll); // die Formate sehen nur, wer mitläuft
  switch (e.art) {
    case 'start':
      // Ein angehaltener Start bleibt angehalten: Trifft der Start der Uhr im selben Moment ein wie „Start anhalten“, zählt er nicht.
      if (e.quelle === 'automatik' && voll.regeln.autoStart && z.runden.length > 0 && z.halt === z.runden.length) return fehler('angehalten');
      if (e.quelle === 'automatik' && z.taktHalt && startartVon(voll.regeln) !== 'gemeinsam') return fehler('angehalten');
      return f.starten(z, k, e.zeit, e.limit, e);
    case 'start-zurueck':
      return f.startZurueck(z, k, e);
    case 'startzeit':
      if (z.start === null) return fehler('nicht-gestartet');
      // Stoppuhr, einzeln gestartet: Es geht um den Start des laufenden Versuchs; die fertigen Zeiten bleiben, wie sie sind.
      if (stoppuhrEinzeln(voll.regeln)) return versuchStartSetzen(z, k, e, e.neueZeit, e.zeit);
      return startzeitSetzen(z, k, e, e.neueZeit);
    case 'ueberspringen':
      return ueberspringen(z, k, e.teilnehmer);
    case 'welle': {
      if (f.status(z, k).phase === 'beendet') return fehler('beendet');
      return welleWechseln(z, k, e.teilnehmer, e.welle);
    }
    case 'erfassung': {
      const stand: ErfassungsStand = { id: e.id, teilnehmer: e.teilnehmer, zeit: e.zeit, quelle: e.quelle, zustand: e.zustand ?? 'gueltig', grund: e.grund };
      let r: ({ ok: true } & Details) | Fehler = { ok: true };
      if (stand.zustand === 'gueltig') {
        r = zaehle(z, voll, e.teilnehmer, e.zeit);
        if (!r.ok) { stand.zustand = 'abgelehnt'; stand.grund = r.grund; }
      }
      if (stand.grund === 'schon-offen') {
        // gehört zum offenen Hinweis dieser Person: Der zählt mit („2× erfasst“) und gilt weiter für die erste Erfassung
        const erste = z.erfassungen.find(x => x.teilnehmer === e.teilnehmer && x.zustand === 'offen');
        if (erste) erste.weitere = (erste.weitere ?? 0) + 1;
        z.letzte[e.teilnehmer] = e.zeit;
      }
      z.erfassungen.push(stand);
      if (stand.zustand === 'gueltig' || stand.zustand === 'offen') z.letzte[e.teilnehmer] = e.zeit;
      if (stand.zustand === 'gueltig') raeumeAuf(z, voll, e.teilnehmer);
      return r;
    }
    case 'entscheidung': {
      const stand = z.erfassungen.find(x => x.id === e.erfassung);
      if (!stand) return fehler('unbekannt');
      if (e.ergebnis === 'verworfen') {
        if (stand.zustand !== 'offen') return fehler('schon-entschieden');
        stand.zustand = 'verworfen';
        return { ok: true };
      }
      if (stand.zustand === 'gueltig' || stand.zustand === 'bestaetigt') return fehler('schon-entschieden');
      const r = zaehle(z, voll, stand.teilnehmer, stand.zeit, true); // es gilt der ursprüngliche Erfassungszeitpunkt
      if (!r.ok) return r;
      stand.zustand = 'bestaetigt';
      raeumeAuf(z, voll, stand.teilnehmer);
      return r;
    }
    case 'letzte-zurueck': {
      const r = f.letzteZurueck(z, k);
      if (r.ok) markiereZurueck(z, r.teilnehmer);
      return r;
    }
    case 'zurueck': {
      const r = f.zurueck(z, k, e.teilnehmer);
      if (r.ok) markiereZurueck(z, e.teilnehmer);
      return r;
    }
    case 'zeit': {
      const r = f.zeitSetzen(z, k, e.teilnehmer, e.runde, e.sek, e.durchgang, e.zeit);
      if (r.ok) raeumeAuf(z, voll, e.teilnehmer);
      return r;
    }
    case 'raus': {
      const r = f.raus(z, k, e.teilnehmer, e.an, e.versehen);
      if (r.ok) raeumeAuf(z, voll, e.teilnehmer);
      return r;
    }
    case 'zielschluss':
      return f.zielschluss(z, k, e.zeit);
    case 'start-halt': {
      const st = f.status(z, k);
      if (startartVon(voll.regeln) !== 'gemeinsam') {
        if (st.phase === 'bereit') return fehler('nicht-gestartet');
        if (st.phase === 'beendet') return fehler('beendet');
        return taktHalten(z, k, e.an, e.zeit);
      }
      if (!mitAusscheiden(voll.regeln.format) || !voll.regeln.autoStart) return fehler('falsches-format');
      if (st.phase === 'bereit') return fehler('nicht-gestartet');
      if (st.phase === 'beendet') return fehler('beendet');
      const n = z.runden.length; // die Runde, die als Nächstes startet
      if (e.an === (z.halt === n)) return fehler('unveraendert');
      if (e.an) { z.halt = n; return { ok: true, runde: n }; }
      // Wieder automatisch geht nur, solange der geplante Start noch bevorsteht – sonst würde die Runde rückwirkend starten
      if (e.zeit >= st.zielschlussUm!) return fehler('zu-spaet');
      delete z.halt;
      return { ok: true, runde: n };
    }
    case 'ende': {
      // festgestellt vor dem Beenden: Bei Pace Up entfällt eine laufende Runde, wer darin erfasst wurde, ist angetreten
      const ohne = e.nichtAngetreten ? ohneErfassungIn(z, voll) : [];
      const r = f.beenden(z, k);
      if (!r.ok) return r;
      verwerfeStartsNach(z, e.zeit);
      for (const p of ohne) z.dns[p.id] = true;
      return r;
    }
    case 'nicht-angetreten': {
      const id = e.teilnehmer;
      if (!finde(voll.teilnehmer, id) || z.spaeter[id]) return fehler('unbekannt');
      if (e.an) {
        if (z.dns[id]) return fehler('nicht-angetreten');
        if (hatZeiten(z, id)) return fehler('schon-erfasst'); // wer schon eine Zeit hat, ist angetreten
        z.dns[id] = true;
        for (const x of z.erfassungen) if (x.teilnehmer === id && x.zustand === 'offen') x.zustand = 'verworfen';
        return { ok: true };
      }
      if (!z.dns[id]) return fehler('nicht-raus');
      const r = einsteigen(z, voll, id, true);
      if (r.ok) delete z.dns[id];
      return r;
    }
    case 'nachmeldung': {
      const id = e.teilnehmer;
      if (!finde(voll.teilnehmer, id)) return fehler('unbekannt');
      const r = einsteigen(z, voll, id);
      if (r.ok) { delete z.spaeter[id]; hintenAnstellen(z, voll, id); }
      return r;
    }
    case 'umbuchen': {
      const { von, nach, runde: r } = e;
      if (von === nach || !finde(k.teilnehmer, von) || !finde(k.teilnehmer, nach)) return fehler('unbekannt');
      // Stoppuhr, einzeln gestartet: Jede Zeit gehört zu ihrem eigenen Start – sie lässt sich nicht auf eine andere Person umbuchen.
      if (stoppuhrEinzeln(voll.regeln)) return fehler('falsches-format');
      let zeitpunkt: number;
      if (mitDurchfahrten(voll.regeln.format)) {
        if (z.start === null) return fehler('nicht-gestartet');
        const a = z.durchfahrten[von] ?? [];
        const alt = a[r];
        if (alt === undefined) return fehler('nicht-in-runde');
        if (z.raus[nach] !== undefined) return fehler('aufgegeben');
        // Wellenstart, Einzelstart: Der Zeitpunkt bleibt, die Netto-Zeit zählt ab dem Start der anderen Person.
        const startVonA = startVon(z, k, von)!, startNach = startVon(z, k, nach);
        if (startNach === null) return fehler('wartet');
        const ms = startVonA + alt - startNach;
        if (ms <= 0) return fehler('ungueltige-zeit');
        const D = laufzeitMs(voll.regeln);
        if (D !== null && ms > D) return fehler('zeit-abgelaufen');
        const b = (z.durchfahrten[nach] ??= []);
        // Keine doppelte Runde: Hat die Zielperson fast zur selben Zeit schon eine Durchfahrt, wird nachgefragt.
        const nah = b.findIndex(x => Math.abs(x - ms) < DOPPELSCHUTZ_MS);
        if (nah >= 0 && !e.ersetzen) return fehler('schon-erfasst');
        if (b.length - (nah >= 0 ? 1 : 0) >= rundenSoll(voll.regeln)) return fehler('im-ziel');
        if (nah >= 0) { b.splice(nah, 1); const i = z.folge.lastIndexOf(nach); if (i >= 0) z.folge.splice(i, 1); }
        a.splice(r, 1);
        const i = z.folge.lastIndexOf(von);
        if (i >= 0) z.folge.splice(i, 1);
        b.push(ms);
        b.sort((x, y) => x - y);
        z.folge.push(nach);
        zeitpunkt = startVonA + alt;
      } else {
        const runde = z.runden[r];
        if (!runde) return fehler('runde-nicht-gestartet');
        const ms = runde.zeiten[von];
        if (ms === undefined) return fehler('nicht-in-runde');
        if (runde.zeiten[nach] !== undefined && !e.ersetzen) return fehler('schon-erfasst');
        const probe = f.zeitSetzen(z, k, nach, r, ms / 1000); // prüft, ob die Zielperson in dieser Runde mitläuft
        if (!probe.ok) return probe;
        runde.zeiten[nach] = ms; // auf die Millisekunde derselbe Zeitpunkt
        delete runde.zeiten[von];
        runde.reihenfolge = [...new Set(runde.reihenfolge.map(x => (x === von ? nach : x)))];
        zeitpunkt = runde.start + ms;
      }
      // Im Erfassungsverlauf gehört die Erfassung jetzt zur anderen Person; für wen ursprünglich erfasst wurde, bleibt stehen.
      for (let i = z.erfassungen.length - 1; i >= 0; i--) {
        const x = z.erfassungen[i]!;
        if (x.teilnehmer === von && x.zeit === zeitpunkt && (x.zustand === 'gueltig' || x.zustand === 'bestaetigt')) { x.umgebuchtVon ??= von; x.teilnehmer = nach; break; }
      }
      raeumeAuf(z, voll, von);
      raeumeAuf(z, voll, nach);
      return { ok: true, runde: r };
    }
    case 'erfassung-zeit': {
      const stand = z.erfassungen.find(x => x.id === e.erfassung);
      if (!stand) return fehler('unbekannt');
      // Gezählte Zeiten werden über die Rundenzeit korrigiert (Kommando „zeit“), nicht hier.
      if (stand.zustand === 'gueltig' || stand.zustand === 'bestaetigt') return fehler('schon-entschieden');
      const r = zaehle(z, voll, stand.teilnehmer, e.neueZeit, true);
      if (!r.ok) return r;
      stand.urspruenglich ??= stand.zeit;
      stand.zeit = e.neueZeit;
      stand.zustand = 'bestaetigt';
      z.letzte[stand.teilnehmer] = Math.max(z.letzte[stand.teilnehmer] ?? 0, e.neueZeit);
      raeumeAuf(z, voll, stand.teilnehmer);
      return r;
    }
    case 'prognose': {
      if (voll.regeln.format !== 'schaetzlauf' || voll.regeln.schaetzung === 'gemeinsam') return fehler('falsches-format');
      if (!finde(voll.teilnehmer, e.teilnehmer)) return fehler('unbekannt');
      // Vor dem Start steht die Prognose an der Person und lässt sich dort frei ändern.
      if (z.start === null) return fehler('nicht-gestartet');
      if (e.sek !== null && !(e.sek > 0 && Number.isInteger(e.sek))) return fehler('ungueltige-zeit');
      (z.prognosen ??= {})[e.teilnehmer] = e.sek;
      return { ok: true };
    }
    case 'zielzeit': {
      if (voll.regeln.format !== 'schaetzlauf' || voll.regeln.schaetzung !== 'gemeinsam') return fehler('falsches-format');
      // Vor dem Start steht die Zielzeit in den Regeln und lässt sich dort frei ändern.
      if (z.start === null) return fehler('nicht-gestartet');
      if (!(e.sek > 0 && Number.isInteger(e.sek))) return fehler('ungueltige-zeit');
      z.zielzeit = e.sek;
      return { ok: true };
    }
  }
}

const merkzettel = new WeakMap<Eintrag[], { regeln: Regeln; teilnehmer: Teilnehmer[]; z: Zustand }>();

/** Der Stand des Rennens, aus dem Protokoll berechnet. Nicht verändern. */
export function zustand(rennen: Rennen): Zustand {
  const m = merkzettel.get(rennen.protokoll);
  if (m && m.regeln === rennen.regeln && m.teilnehmer === rennen.teilnehmer) return m.z;
  const z = leererZustand();
  const k = kontext(rennen);
  // Nachgemeldete Personen sind erst ab ihrer Nachmeldung dabei – vorher dürfen sie keine Runde offen halten.
  for (const e of rennen.protokoll) if (e.art === 'nachmeldung') z.spaeter[e.teilnehmer] = true;
  for (const e of rennen.protokoll) anwenden(z, k, e);
  merkzettel.set(rennen.protokoll, { regeln: rennen.regeln, teilnehmer: rennen.teilnehmer, z });
  return z;
}

export type Ausgang = (({ ok: true } & Details) | (Fehler & { offen?: boolean })) & {
  /** Das Rennen nach der Eingabe (unverändert, wenn nichts ins Protokoll kam). */
  rennen: Rennen;
  /** Der neue Protokoll-Eintrag, falls einer geschrieben wurde – auch bei abgelehnten und offenen Erfassungen. */
  eintrag?: Eintrag;
};

/**
 * Führt eine Eingabe aus. Das übergebene Rennen bleibt unverändert; zurück kommt das Rennen mit
 * dem neuen Eintrag. Der Aufrufer speichert den Eintrag.
 */
export function ausfuehren(rennen: Rennen, kommando: Kommando, neueId: () => string): Ausgang {
  const k = kontext(rennen);
  const f = FORMATE[k.regeln.format];
  const z = structuredClone(zustand(rennen));
  const eintrag = { ...kommando, id: neueId(), quelle: kommando.quelle ?? 'rennleitung' } as Eintrag;

  if (eintrag.art === 'erfassung') {
    const id = eintrag.teilnehmer;
    if (!finde(k.teilnehmer, id)) return { ...fehler('unbekannt'), rennen };
    // 1. Würde das Format diese Erfassung überhaupt zählen? 2. Schutz vor Fehlerfassungen.
    const probe = zaehle(structuredClone(z), k, id, eintrag.zeit);
    const letzte = z.letzte[id];
    if (!probe.ok) {
      eintrag.zustand = 'abgelehnt';
      // Der zweite Tipp innerhalb von 5 Sekunden ist „doppelt angetippt“ – auch dann, wenn die Person damit schon im Ziel war.
      const live = eintrag.quelle === 'tippen' || eintrag.quelle === 'nummer' || eintrag.quelle === 'scan';
      const doppelt = live && letzte !== undefined && eintrag.zeit - letzte >= 0 && eintrag.zeit - letzte < doppelschutzMs(k.regeln);
      eintrag.grund = doppelt ? 'doppelt' : probe.grund;
    } else {
      const bezug = f.bezug(z, sicht(z, k), id);
      const p = pruefe(k.regeln, eintrag.quelle, bezug === null ? null : eintrag.zeit - bezug, letzte === undefined ? null : eintrag.zeit - letzte);
      eintrag.zustand = p.zustand;
      eintrag.grund = p.grund;
      // Pro Person höchstens ein offener Hinweis: Eine weitere zu frühe Erfassung steht im Protokoll, öffnet aber keinen zweiten.
      if (p.zustand === 'offen' && offene(z).some(e => e.teilnehmer === id)) { eintrag.zustand = 'abgelehnt'; eintrag.grund = 'schon-offen'; }
    }
  }

  // Wer eine offene Erfassung hat, wird nicht auf „Fertig“ / „aufgegeben“ gesetzt, bevor darüber entschieden ist.
  if (eintrag.art === 'raus' && eintrag.an && offene(z).some(e => e.teilnehmer === eintrag.teilnehmer)) return { ...fehler('offene-erfassungen'), rennen };
  // Nachmeldungen kommen über nachmelden(): Dort wird die Person zugleich in die Teilnehmerliste aufgenommen.
  if (eintrag.art === 'nachmeldung') return { ...fehler('falsches-format'), rennen };

  const r = anwenden(z, k, eintrag);
  const geschrieben = (): Rennen => {
    const protokoll = [...rennen.protokoll, eintrag];
    merkzettel.set(protokoll, { regeln: rennen.regeln, teilnehmer: rennen.teilnehmer, z });
    return { ...rennen, protokoll };
  };

  if (eintrag.art === 'erfassung') {
    if (eintrag.zustand === 'gueltig' && r.ok) return { ...r, rennen: geschrieben(), eintrag };
    return { ok: false, grund: eintrag.grund as Grund, offen: eintrag.zustand === 'offen', rennen: geschrieben(), eintrag };
  }
  if (!r.ok) return { ...r, rennen };
  // Eine Runde oder ein Rennen lässt sich nicht abschließen, solange Erfassungen offen sind.
  if (offene(z).length && f.status(z, sicht(z, k)).phase !== 'laeuft') return { ...fehler('offene-erfassungen'), rennen };
  if (eintrag.art === 'start' && r.limit !== undefined) eintrag.limit = r.limit;
  // Wellenstart: Der Eintrag hält fest, welche Welle gestartet ist – auch wenn später jemand die Welle wechselt.
  if (eintrag.art === 'start' && r.welle !== undefined) eintrag.welle = r.welle;
  return { ...r, rennen: geschrieben(), eintrag };
}

/* ---------- Abfragen ---------- */

/**
 * Der Stand des Rennens. jetzt: Einzelstart von Hand mit Countdown – wessen Startsignal zu diesem Zeitpunkt noch
 * bevorsteht, steht weiter am Start (startet) und gilt noch nicht als gestartet. Ohne jetzt zählt jeder gespeicherte Start.
 */
export function status(rennen: Rennen, jetzt?: number): Status & { offen: ErfassungsStand[] } {
  const z = zustand(rennen), k = sicht(z, kontext(rennen));
  const st = { ...FORMATE[rennen.regeln.format].status(z, k), offen: offene(z) };
  return jetzt === undefined ? st : mitCountdown(st, z, k, jetzt);
}

/** Wertung. Wer nicht angetreten ist, steht ohne Platz am Ende (sichtbar in Ergebnisübersicht und Export, nicht in der Siegerehrung). */
export function wertung(rennen: Rennen): Wertung {
  const z = zustand(rennen), k = kontext(rennen);
  const roh = FORMATE[rennen.regeln.format].wertung(z, sicht(z, k));
  // Die eine Stelle für die Gleichstands-Auswahl: Alle Ansichten, Urkunden und der Export lesen die Plätze von hier.
  const fortlaufend = rennen.regeln.gleichstand === 'fortlaufend';
  const W: Wertung = fortlaufend ? { ...roh, zeilen: plaetzeFortlaufend(roh.zeilen), fortlaufend } : roh;
  const dns = k.teilnehmer.filter(p => z.dns[p.id]).sort(nachStartnummer);
  if (!dns.length) return W;
  const wellen = startartVon(k.regeln) === 'wellen';
  const zeilen: Zeile[] = dns.map(p => ({ teilnehmer: p, platz: null, status: 'nicht-angetreten', runden: 0, gesamt: null, strafen: 0, rueckstand: 0, abschnitte: [], ...(wellen ? { welle: welleIn(z, p) } : {}) }));
  return { ...W, zeilen: [...W.zeilen, ...zeilen] };
}

/**
 * „Plätze fortlaufend (1, 1, 2)“: Aus Plätzen mit übersprungenen Nummern (1, 1, 3) werden fortlaufende.
 * Gleiche Leistung bleibt derselbe Platz; die Reihenfolge ändert sich nicht.
 */
export function plaetzeFortlaufend<T extends { platz: number | null }>(zeilen: T[]): T[] {
  const stufen = [...new Set(zeilen.map(r => r.platz).filter((p): p is number => p !== null))].sort((a, b) => a - b);
  const neu = new Map(stufen.map((p, i) => [p, i + 1]));
  return zeilen.map(r => (r.platz === null || neu.get(r.platz) === r.platz ? r : { ...r, platz: neu.get(r.platz)! }));
}

/**
 * Wertung für einen Teil des Feldes (z. B. Kids-Wertung): dieselben Kriterien und dieselbe Reihenfolge
 * wie die Gesamtwertung, Plätze neu gezählt unter den Ausgewählten (docs/05, Entscheidung 4).
 */
export function teilwertung(W: Wertung, auswahl: (p: Teilnehmer) => boolean): Zeile[] {
  const zeilen = W.zeilen.filter(r => auswahl(r.teilnehmer));
  const gewertete = zeilen.filter(r => r.platz !== null);
  const neu = zeilen.map(r => ({ ...r, platz: r.platz === null ? null : 1 + gewertete.filter(o => o.platz! < r.platz!).length }));
  return W.fortlaufend ? plaetzeFortlaufend(neu) : neu;
}

export const kidsWertung = (W: Wertung): Zeile[] => teilwertung(W, p => p.kind);

/** Kann „Fertig“ bzw. „aufgegeben“ für diese Person noch zurückgenommen werden? */
export function kannRausZurueck(rennen: Rennen, id: string): boolean {
  const z = zustand(rennen);
  return !z.dns[id] && FORMATE[rennen.regeln.format].kannRausZurueck(z, sicht(z, kontext(rennen)), id);
}

/** So lange nach dem Start bietet die Oberfläche „Start zurücknehmen“ an (design/AENDERUNGEN.md, Rückmeldungen nach Prüfpunkt C). */
export const START_ZURUECK_MS = 30_000;

/**
 * „Start zurücknehmen“ anbieten? Nur in den ersten 30 Sekunden nach dem Start (bei Runden-Formaten: der laufenden
 * Runde) und solange niemand erfasst ist – auch kein offener Hinweis. Danach hilft nur „Event zurücksetzen“.
 */
export function kannStartZurueck(rennen: Rennen, jetzt: number): boolean {
  const z = zustand(rennen);
  if (z.beendet) return false;
  const klassisch = mitDurchfahrten(rennen.regeln.format);
  const runde = z.runden[z.runden.length - 1];
  // Stoppuhr: Zurück geht der laufende Durchgang – es zählt sein Start und was seither erfasst wurde.
  const laufender = ohneWertung(rennen.regeln.format) ? durchgaengeVon(z) : null;
  const beginn = laufender ? laufender[laufender.length - 1] ?? null : klassisch ? z.start : runde?.start ?? null;
  if (beginn === null || jetzt - beginn >= START_ZURUECK_MS) return false;
  // (einzeln gestartet: solange noch niemand eine Zeit hat und niemand unterwegs ist)
  const gezaehlt = laufender ? zeitenImLaufendenDurchgang(z) + (stoppuhrEinzeln(rennen.regeln) ? Object.keys(z.starts ?? {}).length : 0) : klassisch ? z.folge.length : Object.keys(runde!.zeiten).length;
  return gezaehlt === 0 && offene(z).length === 0;
}

/** Wer würde beim Beenden jetzt als „nicht angetreten“ gelten? (für die Rückfrage vor „Rennen beenden“) */
export function ohneErfassung(rennen: Rennen): Teilnehmer[] {
  return status(rennen).phase === 'bereit' ? [] : ohneErfassungIn(zustand(rennen), kontext(rennen));
}

/** Alle Erfassungen mit ihrem aktuellen Zustand, in der Reihenfolge der Eingabe (Erfassungsverlauf). */
export function erfassungsverlauf(rennen: Rennen): ErfassungsStand[] {
  return zustand(rennen).erfassungen;
}

/* ---------- Nachmelden ---------- */

/**
 * Nimmt eine Person in das Rennen auf. Vor dem Start ist das eine gewöhnliche Anmeldung (kein Protokoll-Eintrag).
 * Nach dem Start wird die Nachmeldung im Protokoll festgehalten; ob und wie die Person mitläuft, regelt einsteigen().
 * Zurück kommt das Rennen mit der neuen Person; bei einem Fehler bleibt es unverändert.
 */
export function nachmelden(rennen: Rennen, person: Teilnehmer, zeit: number, neueId: () => string): Ausgang {
  if (finde(rennen.teilnehmer, person.id)) return { ...fehler('schon-erfasst'), rennen };
  const mit: Rennen = { ...rennen, teilnehmer: [...rennen.teilnehmer, person] };
  if (status(rennen).phase === 'bereit') return { ok: true, runde: 0, rennen: mit };
  const z = structuredClone(zustand(rennen));
  z.spaeter[person.id] = true;
  const eintrag: Eintrag = { art: 'nachmeldung', teilnehmer: person.id, zeit, id: neueId(), quelle: 'rennleitung' };
  const r = anwenden(z, kontext(mit), eintrag);
  if (!r.ok) return { ...r, rennen };
  const protokoll = [...rennen.protokoll, eintrag];
  merkzettel.set(protokoll, { regeln: mit.regeln, teilnehmer: mit.teilnehmer, z });
  return { ...r, rennen: { ...mit, protokoll }, eintrag };
}

/** Darf jetzt noch nachgemeldet werden? (für den Knopf „Nachmelden“ und seinen Hinweis) */
export function nachmeldenMoeglich(rennen: Rennen): { ok: true } | Fehler {
  const st = status(rennen);
  if (st.phase === 'bereit') return { ok: true };
  if (st.phase === 'beendet') return fehler('beendet');
  if (mitAusscheiden(rennen.regeln.format)) return fehler('zu-spaet');
  if (rennen.regeln.format === 'pace-up' && zustand(rennen).runden.length >= rennen.regeln.runden) return fehler('keine-runde-uebrig');
  return { ok: true };
}

/* ---------- Nummerneingabe ---------- */

/** Zahl der Stellen der Nummerneingabe: richtet sich nach der höchsten Startnummer des Events (bis vier Stellen). */
export function nummernStellen(teilnehmer: Teilnehmer[]): number {
  const laengen = teilnehmer.map(p => (/^\d+$/.test(p.startnummer) ? String(parseInt(p.startnummer, 10)).length : 0));
  return Math.min(4, Math.max(1, ...laengen));
}

/** Person zu einer eingetippten oder gescannten Startnummer („7“, „07“ und „007“ meinen dieselbe). */
export function findeNummer(teilnehmer: Teilnehmer[], nummer: string | number): Teilnehmer | undefined {
  const n = typeof nummer === 'number' ? nummer : /^\d{1,4}$/.test(nummer.trim()) ? parseInt(nummer, 10) : NaN;
  if (Number.isNaN(n)) return undefined;
  return teilnehmer.find(p => /^\d+$/.test(p.startnummer) && parseInt(p.startnummer, 10) === n);
}

/**
 * Status einer eingetippten Nummer, bevor bestätigt wird: Gezählt wird nur, wer im Rennen ist.
 * Die Schutzmechanismen (Doppelscanschutz, Nachfrage) greifen erst bei der Erfassung selbst.
 */
export function pruefeNummer(rennen: Rennen, nummer: string | number, jetzt: number): { teilnehmer?: Teilnehmer; zaehlbar: boolean; grund?: Grund; start?: boolean } {
  const p = findeNummer(rennen.teilnehmer, nummer);
  if (!p) return { zaehlbar: false, grund: 'unbekannt' };
  // Einzelstart: Für eine wartende Person ist die Nummer ihr Start.
  if (wartetAmStart(rennen, p.id)) return { teilnehmer: p, zaehlbar: false, grund: 'wartet', start: true };
  const r = zaehle(structuredClone(zustand(rennen)), kontext(rennen), p.id, jetzt);
  return r.ok ? { teilnehmer: p, zaehlbar: true } : { teilnehmer: p, zaehlbar: false, grund: r.grund };
}

/* ---------- Wellenstart, Einzelstart ---------- */

/** Startzeitpunkt einer Person (Rennen, eigene Welle oder eigener Start); null, solange sie wartet oder nicht mitläuft. */
export function startzeitVon(rennen: Rennen, id: string): number | null {
  const z = zustand(rennen);
  return startVon(z, sicht(z, kontext(rennen)), id);
}

/** Die geltende Welle einer Person (nach dem Start umgesetzt, sonst wie eingetragen). */
export function welleDer(rennen: Rennen, id: string): number {
  const p = finde(rennen.teilnehmer, id);
  return p ? welleIn(zustand(rennen), p) : 1;
}

/** Einzelstart: Wartet die Person im laufenden Rennen am Start? Dann ist Antippen, Nummer oder Scan ihr Start. */
export function wartetAmStart(rennen: Rennen, id: string): boolean {
  if (startartVon(rennen.regeln) !== 'einzeln') return false;
  const st = status(rennen);
  return st.phase === 'laeuft' && (st.amStart ?? []).includes(id);
}

/**
 * Die Eingabe für eine Person (Antippen, Nummer, Scan): beim Einzelstart ihr Start, solange sie am Start wartet –
 * sonst wie überall eine Erfassung (design/AENDERUNGEN.md, „Scan und Nummer“).
 */
export function eingabeFuer(rennen: Rennen, id: string, zeit: number, quelle: 'tippen' | 'nummer' | 'scan', countdown = false): Kommando {
  // Mit Countdown (im Event eingeschaltet): Gespeichert wird sofort – mit dem Zeitpunkt des Startsignals und dem der Eingabe.
  if (wartetAmStart(rennen, id)) return countdown ? { art: 'start', teilnehmer: id, zeit: zeit + START_COUNTDOWN_MS, getippt: zeit, quelle } : { art: 'start', teilnehmer: id, zeit, quelle };
  // Ein Tipp während des Countdowns bricht den Start ab: Die Person steht wieder am Start. (Nummer und Scan brechen
  // nichts ab – sie werden wie jede Erfassung vor dem Start nicht gezählt und stehen im Verlauf.)
  if (quelle === 'tippen' && startetUm(rennen, id, zeit) !== null) return { art: 'start-zurueck', teilnehmer: id, zeit, quelle };
  return { art: 'erfassung', teilnehmer: id, zeit, quelle };
}

/**
 * Einzelstart von Hand mit Countdown: der Zeitpunkt des Startsignals dieser Person, solange es noch bevorsteht –
 * sonst null (sie wartet, ist schon unterwegs oder das Rennen läuft nicht).
 */
export function startetUm(rennen: Rennen, id: string, jetzt: number): number | null {
  if (startartVon(rennen.regeln) !== 'einzeln') return null;
  const z = zustand(rennen);
  if (z.start === null || z.beendet) return null;
  const um = z.starts?.[id];
  return um !== undefined && um > jetzt ? um : null;
}

/** Lässt sich der Start dieser Welle bzw. Person jetzt zurücknehmen? (für den Pfeil in „Zuletzt“) */
export function startZuruecknehmbar(rennen: Rennen, ziel: { welle?: number; teilnehmer?: string }): boolean {
  const z = structuredClone(zustand(rennen));
  if (z.beendet || z.start === null) return false;
  return FORMATE[rennen.regeln.format].startZurueck(z, sicht(z, kontext(rennen)), ziel).ok;
}

/** Classic Race: Ist die Person im Ziel (alle Runden geschafft)? Bei fester Zeit ist niemand vor dem Ende im Ziel. */
export const imZielKlassisch = (rennen: Rennen, id: string): boolean => (zustand(rennen).durchfahrten[id]?.length ?? 0) >= rundenSoll(rennen.regeln);
