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
import { finde, leererZustand } from './gemeinsam';
import { pruefe } from './schutz';
import { fehler } from './typen';
import type { Eintrag, ErfassungsStand, Fehler, Grund, Kommando, Kontext, Regeln, Status, Teilnehmer, Wertung, Zeile, Zustand } from './typen';

export interface Rennen {
  regeln: Regeln;
  teilnehmer: Teilnehmer[];
  protokoll: Eintrag[];
}

/** Voreinstellungen: Der einfachste Fall (Klassisches Rennen, eine Strecke) braucht keine Einstellung. */
export function standardRegeln(format: Regeln['format'] = 'klassisch'): Regeln {
  return {
    format,
    runden: format === 'pace-up' ? 5 : 1,
    rundenKm: 0,
    limitSek: 900,
    limitSchritt: 0,
    autoStart: true,
    scansperre: true,
    nachfrage: true,
    laufrichtung: false
  };
}

const kontext = (r: Rennen): Kontext => ({ regeln: r.regeln, teilnehmer: r.teilnehmer });
const offene = (z: Zustand): ErfassungsStand[] => z.erfassungen.filter(e => e.zustand === 'offen');

/** Offene Erfassungen einer Person verwerfen, die nicht mehr gezählt werden können (z. B. weil sie inzwischen im Ziel ist). */
function raeumeAuf(z: Zustand, k: Kontext, id: string): void {
  const f = FORMATE[k.regeln.format];
  for (const e of z.erfassungen) {
    if (e.zustand !== 'offen' || e.teilnehmer !== id) continue;
    if (!f.zaehlen(structuredClone(z), k, id, e.zeit, true).ok) e.zustand = 'verworfen';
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

type Details = { runde?: number; limit?: number; sek?: number; gesamt?: number; imZiel?: boolean; teilnehmer?: string; versehen?: boolean; ausgeschieden?: string[] };

/** Wendet einen Protokoll-Eintrag auf den Stand an (verändert z). Dieselbe Funktion für neue Eingaben und für das Nachrechnen. */
function anwenden(z: Zustand, k: Kontext, e: Eintrag): ({ ok: true } & Details) | Fehler {
  const f = FORMATE[k.regeln.format];
  switch (e.art) {
    case 'start':
      return f.starten(z, k, e.zeit, e.limit);
    case 'start-zurueck':
      return f.startZurueck(z, k);
    case 'erfassung': {
      const stand: ErfassungsStand = { id: e.id, teilnehmer: e.teilnehmer, zeit: e.zeit, quelle: e.quelle, zustand: e.zustand ?? 'gueltig', grund: e.grund };
      let r: ({ ok: true } & Details) | Fehler = { ok: true };
      if (stand.zustand === 'gueltig') {
        r = f.zaehlen(z, k, e.teilnehmer, e.zeit);
        if (!r.ok) { stand.zustand = 'abgelehnt'; stand.grund = r.grund; }
      }
      z.erfassungen.push(stand);
      if (stand.zustand === 'gueltig' || stand.zustand === 'offen') z.letzte[e.teilnehmer] = e.zeit;
      if (stand.zustand === 'gueltig') raeumeAuf(z, k, e.teilnehmer);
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
      const r = f.zaehlen(z, k, stand.teilnehmer, stand.zeit, true); // es gilt der ursprüngliche Erfassungszeitpunkt
      if (!r.ok) return r;
      stand.zustand = 'bestaetigt';
      raeumeAuf(z, k, stand.teilnehmer);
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
      const r = f.zeitSetzen(z, k, e.teilnehmer, e.runde, e.sek);
      if (r.ok) raeumeAuf(z, k, e.teilnehmer);
      return r;
    }
    case 'raus': {
      const r = f.raus(z, k, e.teilnehmer, e.an, e.versehen);
      if (r.ok) raeumeAuf(z, k, e.teilnehmer);
      return r;
    }
    case 'zielschluss':
      return f.zielschluss(z, k, e.zeit);
    case 'ende':
      return f.beenden(z, k);
  }
}

const merkzettel = new WeakMap<Eintrag[], { regeln: Regeln; teilnehmer: Teilnehmer[]; z: Zustand }>();

/** Der Stand des Rennens, aus dem Protokoll berechnet. Nicht verändern. */
export function zustand(rennen: Rennen): Zustand {
  const m = merkzettel.get(rennen.protokoll);
  if (m && m.regeln === rennen.regeln && m.teilnehmer === rennen.teilnehmer) return m.z;
  const z = leererZustand();
  const k = kontext(rennen);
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
    const probe = f.zaehlen(structuredClone(z), k, id, eintrag.zeit);
    if (!probe.ok) { eintrag.zustand = 'abgelehnt'; eintrag.grund = probe.grund; }
    else {
      const bezug = f.bezug(z, k, id);
      const letzte = z.letzte[id];
      const p = pruefe(k.regeln, eintrag.quelle, bezug === null ? null : eintrag.zeit - bezug, letzte === undefined ? null : eintrag.zeit - letzte);
      eintrag.zustand = p.zustand;
      eintrag.grund = p.grund;
    }
  }

  // Wer eine offene Erfassung hat, wird nicht auf „Fertig“ / „aufgegeben“ gesetzt, bevor darüber entschieden ist.
  if (eintrag.art === 'raus' && eintrag.an && offene(z).some(e => e.teilnehmer === eintrag.teilnehmer)) return { ...fehler('offene-erfassungen'), rennen };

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
  if (offene(z).length && f.status(z, k).phase !== 'laeuft') return { ...fehler('offene-erfassungen'), rennen };
  if (eintrag.art === 'start' && r.limit !== undefined) eintrag.limit = r.limit;
  return { ...r, rennen: geschrieben(), eintrag };
}

/* ---------- Abfragen ---------- */

export function status(rennen: Rennen): Status & { offen: ErfassungsStand[] } {
  const z = zustand(rennen);
  return { ...FORMATE[rennen.regeln.format].status(z, kontext(rennen)), offen: offene(z) };
}

export function wertung(rennen: Rennen): Wertung {
  return FORMATE[rennen.regeln.format].wertung(zustand(rennen), kontext(rennen));
}

/**
 * Wertung für einen Teil des Feldes (z. B. Kids-Wertung): dieselben Kriterien und dieselbe Reihenfolge
 * wie die Gesamtwertung, Plätze neu gezählt unter den Ausgewählten (docs/05, Entscheidung 4).
 */
export function teilwertung(W: Wertung, auswahl: (p: Teilnehmer) => boolean): Zeile[] {
  const zeilen = W.zeilen.filter(r => auswahl(r.teilnehmer));
  const gewertete = zeilen.filter(r => r.platz !== null);
  return zeilen.map(r => ({ ...r, platz: r.platz === null ? null : 1 + gewertete.filter(o => o.platz! < r.platz!).length }));
}

export const kidsWertung = (W: Wertung): Zeile[] => teilwertung(W, p => p.kind);

/** Kann „Fertig“ bzw. „aufgegeben“ für diese Person noch zurückgenommen werden? */
export function kannRausZurueck(rennen: Rennen, id: string): boolean {
  return FORMATE[rennen.regeln.format].kannRausZurueck(zustand(rennen), kontext(rennen), id);
}

/** Alle Erfassungen mit ihrem aktuellen Zustand, in der Reihenfolge der Eingabe (Erfassungsverlauf). */
export function erfassungsverlauf(rennen: Rennen): ErfassungsStand[] {
  return zustand(rennen).erfassungen;
}
