/*
  Lokaler Speicher (IndexedDB)
  ----------------------------
  Alles liegt auf dem Gerät und funktioniert ohne Internet. Jede Eingabe wird sofort als einzelner
  Eintrag gespeichert. Der Speicher liegt hinter dieser einen Datei; die übrige App kennt IndexedDB nicht.
*/
import { openDB } from 'idb';
import type { DBSchema, IDBPDatabase } from 'idb';
import { aufloesungVon, ausfuehren, GLEICHSTAND_NEU, ZEITAUFLOESUNG_NEU, nachmelden, spendenstand, sponsorenBereinigt, standardRegeln, startartVon, status, stoppuhrEinzeln, wertung, zustand, mitDurchfahrten } from '../rennlogik';
import type { Ausgang, FormatId, Geschlecht, Kommando, Phase, Regeln, Rennen, Sponsor, Status } from '../rennlogik';
import { alsRennen, pruefeEventDaten, pruefeSicherung } from './pruefung';
import type { Befund } from './pruefung';
import { DATEN_VERSION, gruppenNameFehler, spendenlinkFehler, STANDARD_OPTIONEN } from './typen';
import { istPrognose, istWelle } from './pruefung';
import type { Event, EventDaten, Lauf, Optionen, Person, ProtokollEintrag, Sicherung, SicherungAlle, Teilnahme, Wertungsgruppe } from './typen';

interface Schema extends DBSchema {
  events: { key: string; value: Event };
  laeufe: { key: string; value: Lauf; indexes: { eventId: string } };
  personen: { key: string; value: Person };
  teilnahmen: { key: string; value: Teilnahme; indexes: { eventId: string; personId: string } };
  protokoll: { key: string; value: ProtokollEintrag; indexes: { laufId: string } };
  einstellungen: { key: string; value: unknown };
}

export type SpeicherFehler = 'nicht-gefunden' | 'schon-gestartet' | 'existiert-schon' | 'ungueltig' | 'name-fehlt' | 'nummer-vergeben' | 'nummer-ungueltig' | 'name-zu-lang' | 'gruppe-vorhanden' | 'prognose-ungueltig' | 'link-ungueltig';
/** Wellenstart: die Welle in der Form, in der sie an der Teilnahme steht (ohne Angabe: nichts, gilt als Welle 1). */
function welle(nr: number | null | undefined): Pick<Teilnahme, 'welle'> {
  if (nr == null) return {};
  if (!istWelle(nr)) throw new SpeicherProblem('ungueltig');
  return { welle: nr };
}
/** Geschlecht und Wertungsgruppe einer Person; `null` nimmt die Angabe zurück. Vorerst höchstens eine Gruppe. */
export interface WertungsAngaben { geschlecht?: Geschlecht | null; gruppe?: string | null }
/** Schätzlauf: die Prognose in der Form, in der sie an der Teilnahme steht (ohne Angabe: nichts). */
function prognose(sek: number | null | undefined): Pick<Teilnahme, 'prognoseSek'> {
  if (sek == null) return {};
  if (!istPrognose(sek)) throw new SpeicherProblem('prognose-ungueltig');
  return { prognoseSek: sek };
}
/** Die Angaben in der Form, in der sie an der Teilnahme stehen. Eine Gruppe, die es im Event nicht gibt, wird nicht gespeichert. */
function wertungsAngaben(event: Event, a: WertungsAngaben): Pick<Teilnahme, 'geschlecht' | 'gruppen'> {
  return {
    ...(a.geschlecht ? { geschlecht: a.geschlecht } : {}),
    ...(a.gruppe && event.gruppen?.some(g => g.id === a.gruppe) ? { gruppen: [a.gruppe] } : {})
  };
}

/**
 * Spendenlauf: Wird der Name einer Person entfernt, gehen die Namen ihrer Sponsoren mit (sie verraten oft die Familie).
 * Die Beträge bleiben, damit die gemeinsame Summe stimmt.
 */
const ohneSponsorennamen = (t: Teilnahme): Teilnahme => (t.sponsoren?.length ? { ...t, sponsoren: t.sponsoren.map(s => ({ ...s, name: '' })) } : t);

export class SpeicherProblem extends Error {
  constructor(public grund: SpeicherFehler, public befunde: Befund[] = []) { super(grund); }
}

/** Kurzfassung eines Events für „Meine Events“. */
export interface EventUebersicht {
  event: Event;
  format: FormatId;
  teilnehmer: number;
  kinder: number;
  /** In Vorbereitung (noch niemand eingetragen), startbereit, läuft, abgeschlossen – oder nicht lesbar. */
  stand: 'in-vorbereitung' | 'startbereit' | 'laeuft' | 'abgeschlossen' | 'nicht-lesbar';
  phase?: Phase;
  /** In Vorbereitung: der Schritt des Assistenten, bei dem es weitergeht (2–4). */
  schritt?: number;
  /** Regeln des Laufs (für die Angaben auf der Karte). */
  regeln?: Regeln;
  /** Abgeschlossen: wer gewonnen hat (bei geteiltem ersten Platz alle), mit Gesamtzeit in Sekunden und Rundenzahl. */
  sieg?: { namen: string[]; gesamt: number | null; runden: number; /** Schätzlauf: Abweichung von der Prognose in Sekunden */ abweichung?: number };
  /** Schätzlauf: beendet, aber die Auflösung ist noch nicht gezeigt – Zeiten und Plätze bleiben verdeckt. */
  verdeckt?: boolean;
  /** Spendenlauf, läuft oder abgeschlossen: Runden aller zusammen und die gemeinsame Summe in Cent (nie der Betrag einer Person). */
  spende?: { runden: number; cent: number };
  /** Läuft: Angaben für „Läuft gerade“ – Beginn des Rennens bzw. der laufenden Runde, Runde (1 = erste), Pause zwischen zwei Runden, wer noch unterwegs ist. */
  live?: { beginn: number | null; runde?: number; pause: boolean; unterwegs: number; von: number; endeUm?: number; /** Stoppuhr: der laufende Durchgang (1 = erster) */ durchgang?: number };
}

/** Standards für neue Events (App-Einstellungen). */
export interface Standards { countdown: boolean; toene: boolean; nachfrage: boolean; scansperre: boolean }
export const STANDARDS: Standards = { countdown: true, toene: true, nachfrage: true, scansperre: true };

export type Geladen = { ok: true; daten: EventDaten } | { ok: false; befunde: Befund[]; roh: unknown };

/** Angaben zum laufenden Rennen für „Meine Events“. Aus dem Protokoll berechnet, nie gespeichert. */
function liveVon(rennen: Rennen, st: Status): NonNullable<EventUebersicht['live']> {
  const z = zustand(rennen);
  const paceUp = !mitDurchfahrten(rennen.regeln.format);
  const runde = z.runden[z.runden.length - 1];
  const aktive = st.aktive?.length ?? 0;
  return {
    beginn: paceUp ? runde?.start ?? null : st.durchgaenge?.at(-1) ?? z.start,
    ...(st.durchgaenge?.length ? { durchgang: st.durchgaenge.length } : {}),
    ...(paceUp ? { runde: (st.runde ?? 0) + 1 } : {}),
    pause: st.phase === 'pause',
    // Stoppuhr, einzeln gestartet: unterwegs ist, wessen Versuch gerade läuft
    unterwegs: stoppuhrEinzeln(rennen.regeln) ? Object.keys(st.gestartet ?? {}).length : Math.max(0, aktive - (st.imZiel?.length ?? 0)),
    von: aktive,
    ...(st.endeUm !== undefined ? { endeUm: st.endeUm } : {})
  };
}

/* Schreibvorgänge, die noch nicht auf dem Gerät gespeichert sind (für die Anzeige „wird gespeichert“ und die Browser-Tests). */
let wartend = 0;
let melder: ((wartend: number) => void) | null = null;
const melde = (n: number) => melder?.(n);
/** Meldet, wie viele Schreibvorgänge gerade noch laufen (0 = alles gespeichert). */
export function beiSchreiben(fn: ((wartend: number) => void) | null): void { melder = fn; }

/** Spendenlauf: Runden und Summe für die Karte in „Meine Events“. Aus der Wertung berechnet, nie gespeichert. */
function spendeVon(d: EventDaten): Pick<EventUebersicht, 'spende'> {
  if (d.lauf.regeln.format !== 'spendenlauf') return {};
  const { runden, cent } = spendenstand(wertung(alsRennen(d)).zeilen);
  return { spende: { runden, cent } };
}

/** Wer hat gewonnen? Aus der Wertung berechnet, nie gespeichert. */
function siegVon(d: EventDaten): Pick<EventUebersicht, 'sieg' | 'verdeckt'> {
  // Spendenlauf: keine Plätze, also auch niemand, der gewonnen hat.
  if (d.lauf.regeln.format === 'spendenlauf') return {};
  // Schätzlauf: Wer gewonnen hat, zeigt erst die Auflösung – auch in der Übersicht.
  const schaetzlauf = d.lauf.regeln.format === 'schaetzlauf';
  if (schaetzlauf && d.lauf.aufloesung?.bisPlatz !== 1) return { verdeckt: true };
  const erste = wertung(alsRennen(d)).zeilen.filter(z => z.platz === 1);
  const abweichung = schaetzlauf ? erste[0]?.abweichung : undefined;
  return erste.length ? { sieg: { namen: erste.map(z => z.teilnehmer.name), gesamt: erste[0]!.gesamt, runden: erste[0]!.runden, ...(abweichung != null ? { abweichung } : {}) } } : {};
}

const neueId = (): string => crypto.randomUUID();

/**
 * Startnummern nach der Reihenfolge der Liste: Automatisch vergebene Nummern laufen von oben nach unten
 * aufsteigend durch, von Hand festgelegte bleiben, wie sie sind, und werden übersprungen.
 */
export function nummeriere<T extends { startnummer: string; nummerFest?: boolean }>(inReihenfolge: T[]): T[] {
  const fest = new Set(inReihenfolge.filter(t => t.nummerFest).map(t => parseInt(t.startnummer, 10)).filter(n => !Number.isNaN(n)));
  let n = 0;
  return inReihenfolge.map(t => {
    if (t.nummerFest) return t;
    do n++; while (fest.has(n));
    return t.startnummer === String(n) ? t : { ...t, startnummer: String(n) };
  });
}

export async function oeffneSpeicher(name = 'laps') {
  const db: IDBPDatabase<Schema> = await openDB<Schema>(name, DATEN_VERSION, {
    upgrade(d) {
      // Version 1: erster Aufbau. Spätere Versionen stellen hier ältere Stände um.
      d.createObjectStore('events', { keyPath: 'id' });
      d.createObjectStore('laeufe', { keyPath: 'id' }).createIndex('eventId', 'eventId');
      d.createObjectStore('personen', { keyPath: 'id' });
      const t = d.createObjectStore('teilnahmen', { keyPath: 'id' });
      t.createIndex('eventId', 'eventId');
      t.createIndex('personId', 'personId');
      d.createObjectStore('protokoll', { keyPath: 'id' }).createIndex('laufId', 'laufId');
      d.createObjectStore('einstellungen');
    }
  });

  /*
    Alle Schreibvorgänge laufen strikt nacheinander. So kann keine Eingabe eine andere überholen oder
    überschreiben – auch nicht, wenn zwei Zieleinläufe im selben Augenblick angetippt werden.
  */
  let schlange: Promise<unknown> = Promise.resolve();
  function nacheinander<T>(arbeit: () => Promise<T>): Promise<T> {
    const lauf = schlange.then(arbeit, arbeit);
    schlange = lauf.catch(() => undefined);
    melde(++wartend);
    void schlange.then(() => melde(--wartend));
    return lauf;
  }

  /** Liest alles zu einem Event, ungeprüft. */
  async function roh(eventId: string): Promise<EventDaten | null> {
    const tx = db.transaction(['events', 'laeufe', 'personen', 'teilnahmen', 'protokoll']);
    const event = await tx.objectStore('events').get(eventId);
    if (!event) return null;
    const lauf = (await tx.objectStore('laeufe').index('eventId').getAll(eventId))[0]!;
    const teilnahmen = (await tx.objectStore('teilnahmen').index('eventId').getAll(eventId)).sort((a, b) => a.reihenfolge - b.reihenfolge);
    const personen: Person[] = [];
    for (const id of new Set(teilnahmen.map(t => t.personId))) { const p = await tx.objectStore('personen').get(id); if (p) personen.push(p); }
    const protokoll = lauf ? (await tx.objectStore('protokoll').index('laufId').getAll(lauf.id)).sort((a, b) => a.nr - b.nr) : [];
    return { event, lauf, personen, teilnahmen, protokoll };
  }

  async function laden(eventId: string): Promise<Geladen> {
    const d = await roh(eventId);
    if (!d) throw new SpeicherProblem('nicht-gefunden');
    const befunde = pruefeEventDaten(d);
    // Beschädigte Daten werden gemeldet und bleiben unangetastet liegen (docs/05, Entscheidung 11)
    return befunde.length ? { ok: false, befunde, roh: d } : { ok: true, daten: d };
  }

  async function geprueft(eventId: string): Promise<EventDaten> {
    const g = await laden(eventId);
    if (!g.ok) throw new SpeicherProblem('ungueltig', g.befunde);
    return g.daten;
  }

  async function beruehrt(eventId: string, jetzt: number) {
    const e = await db.get('events', eventId);
    if (e) await db.put('events', { ...e, geaendertAm: jetzt });
  }

  async function eventLoeschen(eventId: string): Promise<void> {
    const d = await roh(eventId);
    if (!d) return;
    const tx = db.transaction(['events', 'laeufe', 'personen', 'teilnahmen', 'protokoll'], 'readwrite');
    for (const e of d.protokoll) await tx.objectStore('protokoll').delete(e.id);
    for (const t of d.teilnahmen) await tx.objectStore('teilnahmen').delete(t.id);
    for (const p of d.personen) if (!(await tx.objectStore('teilnahmen').index('personId').count(p.id))) await tx.objectStore('personen').delete(p.id);
    if (d.lauf) await tx.objectStore('laeufe').delete(d.lauf.id);
    await tx.objectStore('events').delete(eventId);
    await tx.done;
  }

  return {
    schliessen: () => db.close(),

    /* ---------- Events ---------- */

    /** Alle Events, zuletzt geänderte zuerst. */
    async uebersicht(): Promise<EventUebersicht[]> {
      const events = (await db.getAll('events')).sort((a, b) => b.geaendertAm - a.geaendertAm);
      const liste: EventUebersicht[] = [];
      for (const event of events) {
        const g = await laden(event.id);
        if (!g.ok) { liste.push({ event, format: 'klassisch', teilnehmer: 0, kinder: 0, stand: 'nicht-lesbar' }); continue; }
        const d = g.daten;
        const rennen = alsRennen(d);
        const st = status(rennen);
        const phase = st.phase;
        const offen = event.vorbereitung !== undefined || !d.teilnahmen.length; // ohne Teilnehmer geht es bei Schritt 3 weiter
        const stand = phase === 'beendet' ? 'abgeschlossen' : phase !== 'bereit' ? 'laeuft' : offen ? 'in-vorbereitung' : 'startbereit';
        liste.push({ event, format: d.lauf.regeln.format, teilnehmer: d.teilnahmen.length, kinder: d.teilnahmen.filter(t => t.kind).length, stand, phase, regeln: d.lauf.regeln,
          ...(stand === 'in-vorbereitung' ? { schritt: event.vorbereitung ?? 3 } : {}), ...(stand === 'abgeschlossen' ? siegVon(d) : {}), ...(stand === 'laeuft' ? { live: liveVon(rennen, st) } : {}),
          ...(stand === 'abgeschlossen' || stand === 'laeuft' ? spendeVon(d) : {}) });
      }
      return liste;
    },

    /** Neues Event mit seinem einen Lauf. Ohne Angabe: Classic Race mit sinnvollen Voreinstellungen. */
    async eventAnlegen(angaben: { name: string; format?: FormatId; datum?: string; ort?: string; startzeit?: string; vorbereitung?: number }, jetzt = Date.now()): Promise<EventDaten> {
      return nacheinander(async () => {
        const name = angaben.name.trim();
        if (!name) throw new SpeicherProblem('name-fehlt');
        // Die Standards der App-Einstellungen gelten für neue Events; danach gehören sie zum Event.
        const st = { ...STANDARDS, ...((await db.get('einstellungen', 'standards')) as Partial<Standards> | undefined) };
        const event: Event = {
          id: neueId(), name, datum: angaben.datum ?? '', ort: angaben.ort ?? '', erstelltAm: jetzt, geaendertAm: jetzt,
          ...(angaben.startzeit ? { startzeit: angaben.startzeit } : {}), ...(angaben.vorbereitung ? { vorbereitung: angaben.vorbereitung } : {})
        };
        const lauf: Lauf = {
          id: neueId(), eventId: event.id,
          // Gleichstand: Neue Events zählen die Plätze fortlaufend (1, 1, 2). Events ohne Angabe – alle von vor
          // Teilpaket 2.17 – behalten 1, 1, 3, damit alte Ergebnisse bleiben (design/AENDERUNGEN.md, 2.17 Nr. 3; docs/05).
          regeln: { ...standardRegeln(angaben.format ?? 'klassisch'), nachfrage: st.nachfrage, scansperre: st.scansperre, gleichstand: GLEICHSTAND_NEU, zeitaufloesung: ZEITAUFLOESUNG_NEU },
          optionen: { ...STANDARD_OPTIONEN, countdown: st.countdown, toene: st.toene }
        };
        const tx = db.transaction(['events', 'laeufe'], 'readwrite');
        await Promise.all([tx.objectStore('events').put(event), tx.objectStore('laeufe').put(lauf), tx.done]);
        return { event, lauf, personen: [], teilnahmen: [], protokoll: [] };
      });
    },

    laden,

    /** Angaben des Events ändern. vorbereitung: null = der Assistent ist abgeschlossen. */
    async eventAendern(eventId: string, aenderung: Partial<Pick<Event, 'name' | 'datum' | 'ort' | 'startzeit' | 'wertungsgruppen' | 'nummernAnpassen' | 'startnummernGedruckt' | 'spendenlink'>> & { vorbereitung?: number | null }, jetzt = Date.now()): Promise<Event> {
      return nacheinander(async () => {
        const e = await db.get('events', eventId);
        if (!e) throw new SpeicherProblem('nicht-gefunden');
        const { vorbereitung, ...rest } = aenderung;
        // Pace Up: „Wertungsgruppen“ entscheidet, ob Kinder und Erwachsene bei den Strafen getrennt verglichen werden.
        // Nach dem Start bleibt der Schalter deshalb, wie er ist (docs/05, Entscheidung vom 02.12.2026).
        if (rest.wertungsgruppen !== undefined && !!rest.wertungsgruppen !== !!e.wertungsgruppen) {
          const d = await geprueft(eventId);
          if (d.lauf.regeln.format === 'pace-up' && d.protokoll.length) throw new SpeicherProblem('schon-gestartet');
        }
        const neu: Event = { ...e, ...rest, geaendertAm: jetzt };
        // Spendenlink: leer heißt „kein Link“; sonst muss er mit https:// beginnen (design/AENDERUNGEN.md, „Spendenlauf“).
        if (rest.spendenlink !== undefined) {
          const link = rest.spendenlink.trim();
          if (spendenlinkFehler(link)) throw new SpeicherProblem('link-ungueltig');
          if (link) neu.spendenlink = link; else delete neu.spendenlink;
        }
        if (vorbereitung === null) delete neu.vorbereitung;
        else if (vorbereitung !== undefined) neu.vorbereitung = vorbereitung;
        if (!neu.name.trim()) throw new SpeicherProblem('name-fehlt');
        if (pruefeEventDaten({ event: neu, lauf: { id: 'x', eventId: neu.id, regeln: standardRegeln() }, personen: [], teilnahmen: [], protokoll: [] }).length) throw new SpeicherProblem('ungueltig');
        await db.put('events', neu);
        return neu;
      });
    },

    /** Regeln ändern. Das Format lässt sich nur bis zum Start wechseln. */
    async regelnAendern(eventId: string, aenderung: Partial<Regeln>, jetzt = Date.now()): Promise<Lauf> {
      return nacheinander(async () => {
        const d = await geprueft(eventId);
        if (aenderung.format && aenderung.format !== d.lauf.regeln.format && d.protokoll.length) throw new SpeicherProblem('schon-gestartet');
        // Wie gestartet wird, lässt sich nur ändern, solange das Rennen nicht gestartet ist (design/AENDERUNGEN.md, „Wellenstart und Einzelstart“)
        const startet = (['startart', 'startAuto', 'startAbstandSek'] as const).some(k => k in aenderung && aenderung[k] !== d.lauf.regeln[k]);
        if (startet && status(alsRennen(d)).phase !== 'bereit') throw new SpeicherProblem('schon-gestartet');
        // Zeitauflösung: Die Vorauswahl folgt der Strecke nur bis zum Start. Danach bleibt, was bis dahin galt –
        // eine berichtigte Strecke stellt ein gestartetes Rennen nicht still von Zehnteln auf Sekunden um.
        const fest: Partial<Regeln> = d.lauf.regeln.zeitaufloesung === 'auto' && !('zeitaufloesung' in aenderung) && status(alsRennen(d)).phase !== 'bereit'
          ? { zeitaufloesung: aufloesungVon(d.lauf.regeln) } : {};
        const lauf: Lauf = { ...d.lauf, regeln: { ...d.lauf.regeln, ...fest, ...aenderung } };
        if (pruefeEventDaten({ ...d, lauf }).length) throw new SpeicherProblem('ungueltig');
        await db.put('laeufe', lauf);
        await beruehrt(eventId, jetzt);
        return lauf;
      });
    },

    /**
     * Format wechseln (nur bis zum Start): Die Regeln beginnen mit den Voreinstellungen des neuen Formats,
     * Sicherheitsnachfrage, Scansperre und die Gleichstands-Auswahl bleiben, wie sie eingestellt waren.
     */
    async formatWechseln(eventId: string, format: FormatId, jetzt = Date.now()): Promise<Lauf> {
      return nacheinander(async () => {
        const d = await geprueft(eventId);
        if (format === d.lauf.regeln.format) return d.lauf;
        if (d.protokoll.length) throw new SpeicherProblem('schon-gestartet');
        const { nachfrage, scansperre, gleichstand, zeitaufloesung } = d.lauf.regeln;
        const { aufloesung: _alt, ...ohne } = d.lauf;
        // Zeitauflösung: Mit dem neuen Format gilt wieder die Vorauswahl nach der Strecke – außer in Events von vor der Einführung (ohne Angabe: Sekunden).
        const lauf: Lauf = { ...ohne, regeln: { ...standardRegeln(format), nachfrage, scansperre, ...(gleichstand ? { gleichstand } : {}), ...(zeitaufloesung ? { zeitaufloesung: ZEITAUFLOESUNG_NEU } : {}) } };
        await db.put('laeufe', lauf);
        await beruehrt(eventId, jetzt);
        return lauf;
      });
    },

    /** Optionen des Laufs ändern (Countdown, Töne, Extras des Formats). */
    async optionenAendern(eventId: string, aenderung: Partial<Optionen>, jetzt = Date.now()): Promise<Lauf> {
      return nacheinander(async () => {
        const d = await geprueft(eventId);
        const lauf: Lauf = { ...d.lauf, optionen: { ...STANDARD_OPTIONEN, ...d.lauf.optionen, ...aenderung } };
        await db.put('laeufe', lauf);
        await beruehrt(eventId, jetzt);
        return lauf;
      });
    },

    /** Löscht ein Event mit Lauf, Teilnahmen und Protokoll – und Personen, die sonst nirgends mehr teilnehmen. */
    eventLoeschen: (eventId: string) => nacheinander(() => eventLoeschen(eventId)),

    /**
     * Setzt ein Event zurück auf „vor dem Start“ (von Michi am 02.12.2026 entschieden): Der ganze Rennstand geht –
     * Zeiten, Runden, Korrekturen, „nicht angetreten“, „aufgegeben“, außer Wertung. Der Rennstand steht vollständig im
     * Protokoll; es wird geleert. Teilnehmer (auch nachgemeldete), Startnummern, Regeln und Optionen bleiben.
     */
    async eventZuruecksetzen(eventId: string, jetzt = Date.now()): Promise<void> {
      return nacheinander(async () => {
        const d = await geprueft(eventId);
        const tx = db.transaction('protokoll', 'readwrite');
        for (const e of d.protokoll) await tx.store.delete(e.id);
        await tx.done;
        // Schätzlauf: Auch die Auflösung beginnt wieder von vorn.
        if (d.lauf.aufloesung) { const { aufloesung: _alt, ...ohne } = d.lauf; await db.put('laeufe', ohne); }
        await beruehrt(eventId, jetzt);
      });
    },

    /**
     * Proberennen (design/AENDERUNGEN.md, docs/05): ein normales Event mit dem Kennzeichen „Probe“ und sechs
     * Beispiel-Teilnehmern, sofort startbereit. Es gibt immer nur eines: Ein neues ersetzt das vorige.
     * Hinweise bei zu schnellen Zeiten sind aus (kurze Übungsrunden), der Doppelscanschutz bleibt.
     */
    async proberennenAnlegen(angaben: { name: string; format: FormatId; regeln: Partial<Regeln>; namen: string[]; /** Schätzlauf: Prognosen in Sekunden, in der Reihenfolge der Namen (null: ohne) */ prognosen?: (number | null)[];
      /** Spendenlauf: Wertungsgruppen (Klassen) und zu jedem Namen die Stelle seiner Gruppe */ gruppen?: { namen: string[]; zuordnung: number[] };
      /** Spendenlauf: Sponsoren in der Reihenfolge der Namen */ sponsoren?: Omit<Sponsor, 'id'>[][];
      /** Wellen in der Reihenfolge der Namen – sie zählen, sobald unter „Einstellungen“ der Wellenstart gewählt wird */ wellen?: number[] }, jetzt = Date.now()): Promise<EventDaten> {
      return nacheinander(async () => {
        for (const alt of await db.getAll('events')) if (alt.probe) await eventLoeschen(alt.id);
        const st = { ...STANDARDS, ...((await db.get('einstellungen', 'standards')) as Partial<Standards> | undefined) };
        const gruppen: Wertungsgruppe[] = (angaben.gruppen?.namen ?? []).map(name => ({ id: neueId(), name }));
        const event: Event = { id: neueId(), name: angaben.name, datum: '', ort: '', probe: true, erstelltAm: jetzt, geaendertAm: jetzt, ...(gruppen.length ? { wertungsgruppen: true, gruppen } : {}) };
        const lauf: Lauf = {
          id: neueId(), eventId: event.id,
          regeln: { ...standardRegeln(angaben.format), gleichstand: GLEICHSTAND_NEU, zeitaufloesung: ZEITAUFLOESUNG_NEU, ...angaben.regeln, format: angaben.format, nachfrage: false, scansperre: false },
          optionen: { ...STANDARD_OPTIONEN, countdown: st.countdown, toene: st.toene }
        };
        const personen: Person[] = angaben.namen.map(vorname => ({ id: neueId(), vorname, nachname: '' }));
        const teilnahmen: Teilnahme[] = personen.map((p, i) => ({ id: neueId(), eventId: event.id, laufId: lauf.id, personId: p.id, reihenfolge: i, startnummer: String(i + 1), vorname: p.vorname, nachname: '', kind: false, ...prognose(angaben.prognosen?.[i]), ...welle(angaben.wellen?.[i]),
          ...(gruppen[angaben.gruppen?.zuordnung[i] ?? -1] ? { gruppen: [gruppen[angaben.gruppen!.zuordnung[i]!]!.id] } : {}),
          ...(angaben.sponsoren?.[i]?.length ? { sponsoren: sponsorenBereinigt(angaben.sponsoren[i]!.map(x => ({ ...x, id: neueId() }))) } : {}) }));
        if (pruefeEventDaten({ event, lauf, personen, teilnahmen, protokoll: [] }).length) throw new SpeicherProblem('ungueltig');
        const tx = db.transaction(['events', 'laeufe', 'personen', 'teilnahmen'], 'readwrite');
        await tx.objectStore('events').put(event);
        await tx.objectStore('laeufe').put(lauf);
        for (const p of personen) await tx.objectStore('personen').put(p);
        for (const t of teilnahmen) await tx.objectStore('teilnahmen').put(t);
        await tx.done;
        return { event, lauf, personen, teilnahmen, protokoll: [] };
      });
    },

    /* ---------- Wertungsgruppen (Teilpaket 3.2) ---------- */

    /** Legt eine Wertungsgruppe an. Der Name ist frei, darf aber nicht schon als Wertung vorkommen. */
    async gruppeAnlegen(eventId: string, name: string, jetzt = Date.now()): Promise<Wertungsgruppe> {
      return nacheinander(async () => {
        const e = await db.get('events', eventId);
        if (!e) throw new SpeicherProblem('nicht-gefunden');
        const fehler = gruppenNameFehler(name, e.gruppen ?? []);
        if (fehler) throw new SpeicherProblem(fehler);
        const gruppe: Wertungsgruppe = { id: neueId(), name: name.trim() };
        await db.put('events', { ...e, gruppen: [...(e.gruppen ?? []), gruppe], geaendertAm: jetzt });
        return gruppe;
      });
    },

    /** Benennt eine Wertungsgruppe um. Wer in der Gruppe ist, bleibt darin (gespeichert ist die Kennung, nicht der Name). */
    async gruppeUmbenennen(eventId: string, gruppeId: string, name: string, jetzt = Date.now()): Promise<void> {
      return nacheinander(async () => {
        const e = await db.get('events', eventId);
        if (!e?.gruppen?.some(g => g.id === gruppeId)) throw new SpeicherProblem('nicht-gefunden');
        const fehler = gruppenNameFehler(name, e.gruppen, gruppeId);
        if (fehler) throw new SpeicherProblem(fehler);
        await db.put('events', { ...e, gruppen: e.gruppen.map(g => (g.id === gruppeId ? { ...g, name: name.trim() } : g)), geaendertAm: jetzt });
      });
    },

    /** Löscht eine Wertungsgruppe; ihre Personen stehen danach auf „keine“. Gibt zurück, wie viele das waren. */
    async gruppeLoeschen(eventId: string, gruppeId: string, jetzt = Date.now()): Promise<number> {
      return nacheinander(async () => {
        const e = await db.get('events', eventId);
        if (!e?.gruppen?.some(g => g.id === gruppeId)) throw new SpeicherProblem('nicht-gefunden');
        const tx = db.transaction(['events', 'teilnahmen'], 'readwrite');
        const betroffen = (await tx.objectStore('teilnahmen').index('eventId').getAll(eventId)).filter(t => t.gruppen?.includes(gruppeId));
        for (const t of betroffen) {
          const { gruppen, ...rest } = t;
          const uebrig = gruppen!.filter(g => g !== gruppeId);
          await tx.objectStore('teilnahmen').put(uebrig.length ? { ...rest, gruppen: uebrig } : rest);
        }
        const uebrige = e.gruppen.filter(g => g.id !== gruppeId);
        const { gruppen: _alt, ...ohne } = e;
        await tx.objectStore('events').put(uebrige.length ? { ...e, gruppen: uebrige, geaendertAm: jetzt } : { ...ohne, geaendertAm: jetzt });
        await tx.done;
        return betroffen.length;
      });
    },

    /* ---------- Teilnehmer ---------- */

    /** Trägt eine Person direkt im Event ein. Die Startnummer wird fortlaufend vergeben, wenn keine angegeben ist. */
    async teilnehmerHinzufuegen(eventId: string, angaben: { vorname: string; nachname?: string; kind?: boolean; startnummer?: string; prognoseSek?: number; welle?: number } & WertungsAngaben, jetzt = Date.now()): Promise<Teilnahme> {
      return nacheinander(async () => {
        const vorname = angaben.vorname.trim();
        if (!vorname) throw new SpeicherProblem('name-fehlt');
        const d = await geprueft(eventId);
        const nummern = d.teilnahmen.map(t => parseInt(t.startnummer, 10)).filter(n => !Number.isNaN(n));
        const person: Person = { id: neueId(), vorname, nachname: (angaben.nachname ?? '').trim() };
        const teilnahme: Teilnahme = {
          id: neueId(), eventId, laufId: d.lauf.id, personId: person.id,
          reihenfolge: d.teilnahmen.length ? Math.max(...d.teilnahmen.map(t => t.reihenfolge)) + 1 : 0,
          startnummer: angaben.startnummer ?? String(nummern.length ? Math.max(...nummern) + 1 : 1),
          vorname: person.vorname, nachname: person.nachname, kind: !!angaben.kind, ...wertungsAngaben(d.event, angaben), ...prognose(angaben.prognoseSek), ...welle(angaben.welle)
        };
        const tx = db.transaction(['personen', 'teilnahmen'], 'readwrite');
        await Promise.all([tx.objectStore('personen').put(person), tx.objectStore('teilnahmen').put(teilnahme), tx.done]);
        await beruehrt(eventId, jetzt);
        return teilnahme;
      });
    },

    /** Trägt mehrere Personen auf einmal ein (Namensliste einfügen). Leere Namen werden übergangen. */
    async teilnehmerMehrere(eventId: string, liste: { name: string; kind?: boolean }[], jetzt = Date.now()): Promise<Teilnahme[]> {
      return nacheinander(async () => {
        const d = await geprueft(eventId);
        let naechste = Math.max(0, ...d.teilnahmen.map(t => parseInt(t.startnummer, 10)).filter(n => !Number.isNaN(n)));
        let reihenfolge = d.teilnahmen.length ? Math.max(...d.teilnahmen.map(t => t.reihenfolge)) : -1;
        const neu: Teilnahme[] = [];
        const tx = db.transaction(['personen', 'teilnahmen'], 'readwrite');
        for (const e of liste) {
          const vorname = e.name.trim();
          if (!vorname) continue;
          const person: Person = { id: neueId(), vorname, nachname: '' };
          const teilnahme: Teilnahme = { id: neueId(), eventId, laufId: d.lauf.id, personId: person.id, reihenfolge: ++reihenfolge, startnummer: String(++naechste), vorname, nachname: '', kind: !!e.kind };
          await tx.objectStore('personen').put(person);
          await tx.objectStore('teilnahmen').put(teilnahme);
          neu.push(teilnahme);
        }
        await tx.done;
        if (neu.length) await beruehrt(eventId, jetzt);
        return neu;
      });
    },

    /**
     * Name, „Kind“ oder Startnummer einer Teilnahme ändern. Ein eingetippter Name steht vollständig im Feld Vorname
     * (docs/05, Entscheidungen vom 01.12.2026). Eine von Hand gesetzte Startnummer gilt als fest; sie muss im Event frei sein.
     * Namen und Nummern lassen sich auch während des Rennens ändern (die Oberfläche fragt bei Nummern nach).
     */
    /**
     * Schätzlauf: die Prognose einer Person eintragen, ändern oder entfernen (null) – nur bis zum Start. Danach ist sie
     * gesperrt; Korrekturen laufen über das Protokoll (eingabe mit dem Kommando „prognose“).
     */
    async prognoseSetzen(teilnahmeId: string, sek: number | null, jetzt = Date.now()): Promise<Teilnahme> {
      return nacheinander(async () => {
        const t = await db.get('teilnahmen', teilnahmeId);
        if (!t) throw new SpeicherProblem('nicht-gefunden');
        const d = await geprueft(t.eventId);
        if (status(alsRennen(d)).phase !== 'bereit') throw new SpeicherProblem('schon-gestartet');
        const { prognoseSek: _alt, ...ohne } = t;
        const neu: Teilnahme = { ...ohne, ...prognose(sek) };
        await db.put('teilnahmen', neu);
        await beruehrt(t.eventId, jetzt);
        return neu;
      });
    },

    /**
     * Wellenstart: die Welle einer Person eintragen oder ändern (null: ohne Angabe, also Welle 1) – nur bis zum Start.
     * Danach wird über das Protokoll umgesetzt (eingabe mit dem Kommando „welle“), damit der Stand berechenbar bleibt.
     */
    async welleSetzen(teilnahmeId: string, nr: number | null, jetzt = Date.now()): Promise<Teilnahme> {
      return nacheinander(async () => {
        const t = await db.get('teilnahmen', teilnahmeId);
        if (!t) throw new SpeicherProblem('nicht-gefunden');
        const d = await geprueft(t.eventId);
        if (status(alsRennen(d)).phase !== 'bereit') throw new SpeicherProblem('schon-gestartet');
        const { welle: _alt, ...ohne } = t;
        const neu: Teilnahme = { ...ohne, ...welle(nr) };
        await db.put('teilnahmen', neu);
        await beruehrt(t.eventId, jetzt);
        return neu;
      });
    },

    /**
     * Spendenlauf: die Sponsoren einer Person speichern – vor, während und nach dem Lauf, sie sind nie gesperrt
     * (design/AENDERUNGEN.md, „Spendenlauf: Regeln und Screens“). Leere Zeilen (ohne Betrag) fallen weg; ein Sponsor
     * ohne Kennung bekommt eine. Die Summen werden immer aus den Sponsoren und den Runden berechnet, nie gespeichert.
     */
    async sponsorenSetzen(teilnahmeId: string, liste: (Omit<Sponsor, 'id'> & { id?: string })[], jetzt = Date.now()): Promise<Teilnahme> {
      return nacheinander(async () => {
        const t = await db.get('teilnahmen', teilnahmeId);
        if (!t) throw new SpeicherProblem('nicht-gefunden');
        const d = await geprueft(t.eventId);
        const sponsoren = sponsorenBereinigt(liste.map(s => ({ ...s, id: s.id || neueId() })));
        const { sponsoren: _alt, ...ohne } = t;
        const neu: Teilnahme = sponsoren.length ? { ...ohne, sponsoren } : ohne;
        if (pruefeEventDaten({ ...d, teilnahmen: d.teilnahmen.map(x => (x.id === neu.id ? neu : x)) }).length) throw new SpeicherProblem('ungueltig');
        await db.put('teilnahmen', neu);
        await beruehrt(t.eventId, jetzt);
        return neu;
      });
    },

    /** Schätzlauf: Stand der Auflösung speichern (aufgedeckt sind alle Plätze ab bisPlatz); null: noch nicht begonnen. */
    async aufloesungSetzen(eventId: string, bisPlatz: number | null, jetzt = Date.now()): Promise<Lauf> {
      return nacheinander(async () => {
        const d = await geprueft(eventId);
        const { aufloesung: _alt, ...ohne } = d.lauf;
        const lauf: Lauf = bisPlatz === null ? ohne : { ...ohne, aufloesung: { bisPlatz: Math.max(1, Math.round(bisPlatz)) } };
        await db.put('laeufe', lauf);
        await beruehrt(eventId, jetzt);
        return lauf;
      });
    },

    async teilnehmerAendern(teilnahmeId: string, aenderung: { name?: string; kind?: boolean; startnummer?: string } & WertungsAngaben, jetzt = Date.now()): Promise<Teilnahme> {
      return nacheinander(async () => {
        const t = await db.get('teilnahmen', teilnahmeId);
        if (!t) throw new SpeicherProblem('nicht-gefunden');
        const neu: Teilnahme = { ...t };
        if (aenderung.name !== undefined) {
          const name = aenderung.name.trim();
          if (!name) throw new SpeicherProblem('name-fehlt');
          neu.vorname = name; neu.nachname = '';
        }
        if (aenderung.kind !== undefined) neu.kind = aenderung.kind;
        // Geschlecht und Wertungsgruppe: null nimmt die Angabe zurück („keine Angabe“, „keine“)
        if (aenderung.geschlecht !== undefined) { if (aenderung.geschlecht) neu.geschlecht = aenderung.geschlecht; else delete neu.geschlecht; }
        if (aenderung.gruppe !== undefined) {
          if (aenderung.gruppe === null) delete neu.gruppen;
          else {
            const e = await db.get('events', t.eventId);
            if (!e?.gruppen?.some(g => g.id === aenderung.gruppe)) throw new SpeicherProblem('nicht-gefunden');
            neu.gruppen = [aenderung.gruppe];
          }
        }
        if (aenderung.startnummer !== undefined && aenderung.startnummer.trim() !== t.startnummer) {
          const nr = aenderung.startnummer.trim();
          if (!/^\d{1,4}$/.test(nr) || parseInt(nr, 10) < 1) throw new SpeicherProblem('nummer-ungueltig');
          const andere = await db.getAllFromIndex('teilnahmen', 'eventId', t.eventId);
          if (andere.some(a => a.id !== t.id && parseInt(a.startnummer, 10) === parseInt(nr, 10))) throw new SpeicherProblem('nummer-vergeben');
          neu.startnummer = String(parseInt(nr, 10)); neu.nummerFest = true;
        }
        const tx = db.transaction(['personen', 'teilnahmen'], 'readwrite');
        await tx.objectStore('teilnahmen').put(neu);
        if (aenderung.name !== undefined) {
          const p = await tx.objectStore('personen').get(t.personId);
          if (p && !p.anonymisiert) await tx.objectStore('personen').put({ ...p, vorname: neu.vorname, nachname: neu.nachname });
        }
        await tx.done;
        await beruehrt(t.eventId, jetzt);
        return neu;
      });
    },

    /**
     * Verschiebt eine Teilnahme an eine andere Stelle der Liste (nur vor dem Start). Ist „Startnummern beim Verschieben
     * anpassen“ an, laufen die automatisch vergebenen Nummern danach wieder von oben nach unten durch; feste bleiben.
     */
    async teilnehmerVerschieben(teilnahmeId: string, zielStelle: number, jetzt = Date.now()): Promise<Teilnahme[]> {
      return nacheinander(async () => {
        const t = await db.get('teilnahmen', teilnahmeId);
        if (!t) throw new SpeicherProblem('nicht-gefunden');
        const d = await geprueft(t.eventId);
        if (d.protokoll.length) throw new SpeicherProblem('schon-gestartet');
        const liste = d.teilnahmen.filter(x => x.id !== teilnahmeId);
        liste.splice(Math.max(0, Math.min(liste.length, zielStelle)), 0, d.teilnahmen.find(x => x.id === teilnahmeId)!);
        let neu = liste.map((x, i) => (x.reihenfolge === i ? x : { ...x, reihenfolge: i }));
        if (d.event.nummernAnpassen !== false) neu = nummeriere(neu);
        const tx = db.transaction('teilnahmen', 'readwrite');
        for (const x of neu) await tx.store.put(x);
        await tx.done;
        await beruehrt(t.eventId, jetzt);
        return neu;
      });
    },

    /** Entfernt eine Teilnahme. Nach dem Start bleibt die Teilnehmerliste bestehen (dann: anonymisieren). */
    async teilnehmerEntfernen(teilnahmeId: string, jetzt = Date.now()): Promise<void> {
      return nacheinander(async () => {
        const t = await db.get('teilnahmen', teilnahmeId);
        if (!t) throw new SpeicherProblem('nicht-gefunden');
        const d = await geprueft(t.eventId);
        if (d.protokoll.length) throw new SpeicherProblem('schon-gestartet');
        const tx = db.transaction(['personen', 'teilnahmen'], 'readwrite');
        await tx.objectStore('teilnahmen').delete(teilnahmeId);
        if (!(await tx.objectStore('teilnahmen').index('personId').count(t.personId))) await tx.objectStore('personen').delete(t.personId);
        await tx.done;
        await beruehrt(t.eventId, jetzt);
      });
    },

    /**
     * „Alle Teilnehmer entfernen“ (z. B. nach einer falsch eingefügten Liste; design/AENDERUNGEN.md, Teilpaket 2.17 Nr. 1):
     * nur vor dem Start. Personen, die in keinem anderen Event vorkommen, verschwinden mit. Zurück kommt die Zahl.
     */
    async teilnehmerAlleEntfernen(eventId: string, jetzt = Date.now()): Promise<number> {
      return nacheinander(async () => {
        const d = await geprueft(eventId);
        if (d.protokoll.length) throw new SpeicherProblem('schon-gestartet');
        const tx = db.transaction(['personen', 'teilnahmen'], 'readwrite');
        for (const t of d.teilnahmen) await tx.objectStore('teilnahmen').delete(t.id);
        for (const personId of new Set(d.teilnahmen.map(t => t.personId))) {
          if (!(await tx.objectStore('teilnahmen').index('personId').count(personId))) await tx.objectStore('personen').delete(personId);
        }
        await tx.done;
        await beruehrt(eventId, jetzt);
        return d.teilnahmen.length;
      });
    },

    /**
     * „Namen entfernen“ (nach dem Start, wenn sich niemand mehr entfernen lässt): Der Name dieser Teilnahme wird
     * gelöscht, ebenso die Zuordnung zur Person in der Stammliste – die Teilnahme hängt danach an einem leeren
     * Platzhalter, und die Person verschwindet, wenn sie in keinem anderen Event mehr vorkommt. Zeiten, Plätze und
     * Startnummer bleiben; überall steht dann „Startnummer 07“. Die Markierung „Kind“ wird mitgelöscht – außer das
     * Event hat Wertungsgruppen: Dort hängen Wertung, Platz und (bei Pace Up) Strafzeit an ihr, und die bleiben
     * erhalten. Sicherungsdateien und Ausdrucke von vorher ändert das nicht.
     */
    async nameEntfernen(teilnahmeId: string, jetzt = Date.now()): Promise<void> {
      return nacheinander(async () => {
        const t = await db.get('teilnahmen', teilnahmeId);
        if (!t) throw new SpeicherProblem('nicht-gefunden');
        const d = await geprueft(t.eventId);
        const platzhalter: Person = { id: neueId(), vorname: '', nachname: '', anonymisiert: true };
        const tx = db.transaction(['personen', 'teilnahmen'], 'readwrite');
        await tx.objectStore('personen').put(platzhalter);
        await tx.objectStore('teilnahmen').put({ ...ohneSponsorennamen(t), personId: platzhalter.id, vorname: '', nachname: '', kind: !!d.event.wertungsgruppen && t.kind });
        if (!(await tx.objectStore('teilnahmen').index('personId').count(t.personId))) await tx.objectStore('personen').delete(t.personId);
        await tx.done;
        await beruehrt(t.eventId, jetzt);
      });
    },

    /**
     * Anonymisiert eine Person: Der Name verschwindet aus den Stammdaten und aus allen Teilnahmen.
     * Zeiten, Plätze und Startnummern bleiben, damit Ergebnisse stimmen.
     */
    async personAnonymisieren(personId: string): Promise<void> {
      return nacheinander(async () => {
        const tx = db.transaction(['personen', 'teilnahmen'], 'readwrite');
        const p = await tx.objectStore('personen').get(personId);
        if (!p) throw new SpeicherProblem('nicht-gefunden');
        await tx.objectStore('personen').put({ id: p.id, vorname: '', nachname: '', anonymisiert: true });
        for (const t of await tx.objectStore('teilnahmen').index('personId').getAll(personId)) await tx.objectStore('teilnahmen').put({ ...ohneSponsorennamen(t), vorname: '', nachname: '' });
        await tx.done;
      });
    },

    /* ---------- Rennen ---------- */

    /**
     * Führt eine Eingabe im Rennen aus und speichert den neuen Protokoll-Eintrag sofort.
     * Zurück kommt das Ergebnis der Rennlogik; gespeichert ist es, sobald diese Funktion fertig ist.
     */
    async eingabe(eventId: string, kommando: Kommando): Promise<Ausgang> {
      return nacheinander(async () => {
        const d = await geprueft(eventId);
        const a = ausfuehren(alsRennen(d), kommando, neueId);
        if (a.eintrag) {
          const nr = d.protokoll.length ? d.protokoll[d.protokoll.length - 1]!.nr + 1 : 1;
          await db.put('protokoll', { ...a.eintrag, laufId: d.lauf.id, nr });
          await beruehrt(eventId, Math.max(kommando.zeit, d.event.geaendertAm));
        }
        return a;
      });
    },

    /**
     * Meldet eine Person nach. Vor dem Start ist das eine gewöhnliche Anmeldung; im laufenden Rennen wird die
     * Nachmeldung zugleich im Protokoll festgehalten (Regeln: docs/05, „Nachmelden im laufenden Rennen“).
     * Person, Teilnahme und Protokoll-Eintrag werden gemeinsam gespeichert – oder gar nicht, wenn die Regeln es nicht zulassen.
     */
    async nachmelden(eventId: string, angaben: { name: string; kind?: boolean; startnummer?: string; prognoseSek?: number; /** Wellenstart: die Welle (ohne Angabe 1) */ welle?: number } & WertungsAngaben, zeit = Date.now()): Promise<Ausgang & { teilnahme?: Teilnahme }> {
      return nacheinander(async () => {
        const vorname = angaben.name.trim();
        if (!vorname) throw new SpeicherProblem('name-fehlt');
        const d = await geprueft(eventId);
        const nummern = d.teilnahmen.map(t => parseInt(t.startnummer, 10)).filter(n => !Number.isNaN(n));
        // Eine von Hand gewählte Startnummer muss im Event frei sein und gilt als fest.
        const wunsch = angaben.startnummer?.trim();
        if (wunsch !== undefined && (!/^\d{1,4}$/.test(wunsch) || parseInt(wunsch, 10) < 1)) throw new SpeicherProblem('nummer-ungueltig');
        if (wunsch !== undefined && nummern.includes(parseInt(wunsch, 10))) throw new SpeicherProblem('nummer-vergeben');
        const person: Person = { id: neueId(), vorname, nachname: '' };
        const teilnahme: Teilnahme = {
          id: neueId(), eventId, laufId: d.lauf.id, personId: person.id,
          reihenfolge: d.teilnahmen.length ? Math.max(...d.teilnahmen.map(t => t.reihenfolge)) + 1 : 0,
          startnummer: wunsch !== undefined ? String(parseInt(wunsch, 10)) : String(nummern.length ? Math.max(...nummern) + 1 : 1),
          ...(wunsch !== undefined ? { nummerFest: true } : {}), vorname, nachname: '', kind: !!angaben.kind, ...wertungsAngaben(d.event, angaben),
          // Schätzlauf: Eine Prognose gibt es bei der Nachmeldung nur vor dem Start; danach läuft die Person außer Wertung,
          // bis sie im Korrekturmodus nachgetragen wird.
          ...(status(alsRennen(d)).phase === 'bereit' ? prognose(angaben.prognoseSek) : {}), ...welle(angaben.welle)
        };
        const a = nachmelden(alsRennen(d), { id: teilnahme.id, name: vorname, startnummer: teilnahme.startnummer, kind: teilnahme.kind, ...(teilnahme.prognoseSek ? { prognoseSek: teilnahme.prognoseSek } : {}),
          ...(startartVon(d.lauf.regeln) === 'wellen' && teilnahme.welle ? { welle: teilnahme.welle } : {}) }, zeit, neueId);
        if (!a.ok) return a;
        const tx = db.transaction(['personen', 'teilnahmen', 'protokoll'], 'readwrite');
        await tx.objectStore('personen').put(person);
        await tx.objectStore('teilnahmen').put(teilnahme);
        if (a.eintrag) await tx.objectStore('protokoll').put({ ...a.eintrag, laufId: d.lauf.id, nr: d.protokoll.length ? d.protokoll[d.protokoll.length - 1]!.nr + 1 : 1 });
        await tx.done;
        await beruehrt(eventId, Math.max(zeit, d.event.geaendertAm));
        return { ...a, teilnahme };
      });
    },

    /* ---------- Sicherung ---------- */

    /** Sicherung eines Events als Daten (wird als Datei gespeichert). */
    async sicherung(eventId: string, jetzt = Date.now()): Promise<Sicherung> {
      const d = await geprueft(eventId);
      return { art: 'laps-sicherung', version: DATEN_VERSION, erstelltAm: jetzt, ...d };
    },

    /**
     * Alle Events dieses Geräts in einer Datei (ohne das Proberennen). Events, deren Daten nicht zusammenpassen,
     * bleiben draußen und werden gezählt – sie lassen sich im Event als Rohdaten sichern.
     */
    async sicherungAlle(jetzt = Date.now()): Promise<{ datei: SicherungAlle; nichtLesbar: number }> {
      const events: Sicherung[] = [];
      let nichtLesbar = 0;
      for (const event of (await db.getAll('events')).sort((a, b) => a.erstelltAm - b.erstelltAm)) {
        if (event.probe) continue;
        const g = await laden(event.id);
        if (g.ok) events.push({ art: 'laps-sicherung', version: DATEN_VERSION, erstelltAm: jetzt, ...g.daten }); else nichtLesbar++;
      }
      return { datei: { art: 'laps-sicherung-alle', version: DATEN_VERSION, erstelltAm: jetzt, events }, nichtLesbar };
    },

    /**
     * Lädt eine geprüfte Sicherung. Gibt es das Event schon auf diesem Gerät, wird es nur mit
     * ersetzen = true überschrieben (die Oberfläche fragt vorher nach).
     */
    async sicherungLaden(s: unknown, { ersetzen = false } = {}): Promise<string> {
      return nacheinander(async () => {
        const befunde = pruefeSicherung(s);
        if (befunde.length) throw new SpeicherProblem('ungueltig', befunde);
        const d = s as Sicherung;
        if (await db.get('events', d.event.id)) {
          if (!ersetzen) throw new SpeicherProblem('existiert-schon');
          await eventLoeschen(d.event.id);
        }
        const tx = db.transaction(['events', 'laeufe', 'personen', 'teilnahmen', 'protokoll'], 'readwrite');
        await tx.objectStore('events').put(d.event);
        await tx.objectStore('laeufe').put(d.lauf);
        for (const p of d.personen) await tx.objectStore('personen').put(p);
        for (const t of d.teilnahmen) await tx.objectStore('teilnahmen').put(t);
        for (const e of d.protokoll) await tx.objectStore('protokoll').put(e);
        await tx.done;
        return d.event.id;
      });
    },

    /* ---------- App-Einstellungen dieses Geräts ---------- */

    async einstellung<T>(name: string, ersatz: T): Promise<T> {
      const v = await db.get('einstellungen', name);
      return v === undefined ? ersatz : (v as T);
    },
    async einstellungSetzen(name: string, wert: unknown): Promise<void> {
      await nacheinander(() => db.put('einstellungen', wert, name));
    }
  };
}

export type Speicher = Awaited<ReturnType<typeof oeffneSpeicher>>;
