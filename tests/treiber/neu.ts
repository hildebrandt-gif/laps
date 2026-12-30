/*
  Treiber für die neue Rennlogik (app/src/rennlogik)
  --------------------------------------------------
  Bietet dieselben Funktionen wie der Treiber für App 2.1 (app21.js), soweit sie die Regeln betreffen.
  So laufen dieselben Testfälle gegen beide. Die Bedien-Ebene von 2.1 (Knöpfe, Tastatur-Scanner) gibt
  es hier nicht; die neue Oberfläche bekommt eigene Tests.

  Zusätzlich für die neuen Regeln: capture() (Erfassung mit Quelle, also mit Schutz vor Fehlerfassungen),
  decide(), open(), log(), kids().
*/
import {
  ausfuehren, naechsteAutomatik, takt as taktVon, csvText, csvZeilen, ergebnisTabelle, erfassungsverlauf, fmtPace, fmtZeit, kannRausZurueck, kidsWertung, ohneErfassung, laufrichtung, leseScan, limitFuer, leseNamensliste, nachmelden, nachmeldenMoeglich,
  nummernStellen, parseZeit, platzwechsel, praezision, pruefeNummer, sek, standardRegeln, status as statusVon, wertung, zustand
} from '../../app/src/rennlogik';
import type { Abschnitt, Ausgang, Kommando, Quelle, Regeln, Rennen, Teilnehmer, Wertungsart, Zeile } from '../../app/src/rennlogik';
import { ms } from '../hilfen/zeit.js';

type Person = string | { name: string; bib?: string | number; kid?: boolean };
interface Setup {
  mode?: 'pizza' | 'race' | 'los' | 'pace';
  participants?: Person[];
  laps?: number;
  distanceKm?: number;
  limitSec?: number;
  limitStep?: number;
  autoStart?: boolean;
  /** Schutz vor Fehlerfassungen (für capture) */
  scansperre?: boolean;
  nachfrage?: boolean;
  /** Plätze bei Gleichstand: übersprungen (1, 1, 3) oder fortlaufend (1, 1, 2) */
  gleichstand?: 'ueberspringen' | 'fortlaufend';
  /** Classic Race: Wertungsart und Laufzeit bei fester Zeit */
  wertungsart?: Wertungsart;
  dauerSec?: number;
}

const PHASE = { bereit: 'ready', laeuft: 'running', pause: 'break', beendet: 'finished' } as const;
const LAP = { final: 'final', vorlaeufig: 'provisional', wartet: 'waiting', pause: 'pause', gestoppt: 'stopped', raus: 'out', 'zu-spaet': 'late' } as const;
const STATUS = { gewertet: 'ranked', 'ausser-wertung': 'aw', raus: 'out', 'nicht-angetreten': 'dns' } as const;

export function openApp() {
  let rennen: Rennen = { regeln: standardRegeln('pace-up'), teilnehmer: [], protokoll: [] };
  let nr = 0;
  const neueId = () => 'E' + ++nr;

  const id = (who: string) => rennen.teilnehmer.find(p => p.name === who)?.id ?? who;
  const name = (pid: string) => rennen.teilnehmer.find(p => p.id === pid)?.name ?? pid;

  // Kommando ausführen; das Ergebnis in der Form, die die gemeinsamen Tests erwarten
  function run(k: Kommando): Ausgang {
    const a = ausfuehren(rennen, k, neueId);
    rennen = a.rennen;
    return a;
  }
  const fail = (a: Ausgang) => ({ ok: false, grund: a.ok ? '' : a.grund });

  function lapView(a: Abschnitt | null, km: number) {
    if (!a) return null;
    const out: Record<string, unknown> = { state: LAP[a.zustand] };
    if (a.sek !== undefined) out.sec = a.sek;
    if (a.kumuliert !== undefined) out.cum = a.kumuliert;
    if (a.vergleich !== undefined) out.check = a.vergleich === null ? null : a.vergleich === 'schneller' ? 'ok' : 'bad';
    if (a.strafe !== undefined) out.penalty = a.strafe;
    if (a.imLimit !== undefined) out.ok = a.imLimit;
    if (a.puffer !== undefined) out.buffer = a.puffer;
    if (a.limit !== undefined) out.limit = a.limit;
    if (a.ausserWertung) out.aw = true;
    if (a.sek !== undefined) out.pace = fmtPace(a.sek, km);
    return out;
  }

  function rowView(row: Zeile) {
    const km = rennen.regeln.rundenKm;
    const r: Record<string, any> = {
      name: row.teilnehmer.name, bib: row.teilnehmer.startnummer, rank: row.platz, status: STATUS[row.status], done: row.runden,
      total: row.gesamt, penalty: row.strafen, gap: row.rueckstand, laps: row.abschnitte.map(a => lapView(a, km))
    };
    if (row.imZiel !== undefined) r.finished = row.imZiel;
    if (row.beste !== undefined) r.best = row.beste;
    if (row.aus !== undefined) r.out = row.aus ? { round: row.aus.runde + 1, reason: row.aus.grund === 'zeit' ? 'time' : 'quit' } : null;
    return r;
  }
  const modusName = () => ({ klassisch: 'Classic Race', 'pace-up': 'Pace Up', 'pace-race': 'Pace Race', 'last-one-standing': 'Last One Standing', schaetzlauf: 'Schätzlauf', spendenlauf: 'Spendenlauf', stoppuhr: 'Stoppuhr' })[rennen.regeln.format];
  const listView = (rows: Record<string, any>[]) => ({ rows, order: rows.map(r => r.name as string), by: Object.fromEntries(rows.map(r => [r.name as string, r])) as Record<string, any> });

  const app = {
    get rennen() { return rennen; },

    /* ---------- Vorbereitung ---------- */

    setup({ mode = 'pizza', participants = [], laps = 5, distanceKm = 2.1, limitSec = 900, limitStep = 30, autoStart, scansperre = true, nachfrage = true, wertungsart, dauerSec, gleichstand }: Setup = {}) {
      const format = mode === 'pizza' ? 'pace-up' : mode === 'race' ? 'klassisch' : mode === 'pace' ? 'pace-race' : 'last-one-standing';
      const regeln: Regeln = {
        ...standardRegeln(format), runden: laps, rundenKm: distanceKm, limitSek: limitSec,
        limitSchritt: mode === 'pace' ? limitStep : 0,           // Pace Race: das Limit wird jede Runde kürzer
        autoStart: autoStart ?? mode === 'los',                   // wie in 2.1: Last One Standing automatisch, Pace Race von Hand
        scansperre, nachfrage, ...(gleichstand ? { gleichstand } : {}),
        ...(format === 'klassisch' ? { wertungsart: wertungsart ?? 'runden', dauerSek: dauerSec ?? 1800 } : {})
      };
      const teilnehmer: Teilnehmer[] = [];
      for (const p of participants) {
        const d = typeof p === 'string' ? { name: p } : p;
        const nums = teilnehmer.map(x => parseInt(x.startnummer, 10)).filter(n => !Number.isNaN(n));
        const startnummer = d.bib !== undefined ? String(d.bib) : String(nums.length ? Math.max(...nums) + 1 : 1);
        teilnehmer.push({ id: 'T' + (teilnehmer.length + 1), name: d.name, startnummer, kind: !!d.kid });
      }
      rennen = { regeln, teilnehmer, protokoll: [] };
      return app;
    },
    id, name,
    changeSettings(s: { limitSec?: number; laps?: number; distanceKm?: number }) {
      const regeln = { ...rennen.regeln };
      if (s.limitSec !== undefined) regeln.limitSek = s.limitSec;
      if (s.laps !== undefined) regeln.runden = s.laps;
      if (s.distanceKm !== undefined) regeln.rundenKm = s.distanceKm;
      rennen = { ...rennen, regeln };
      return app;
    },

    /* ---------- Regel-Ebene ---------- */

    start(at: number) { const a = run({ art: 'start', zeit: at }); return a.ok ? { ok: true, round: a.runde, ...(a.limit !== undefined ? { limit: a.limit } : {}) } : fail(a); },
    cancelStart() { const a = run({ art: 'start-zurueck', zeit: 0 }); return a.ok ? { ok: true } : fail(a); },
    // wie finishRunner in 2.1: zählt ohne Rückfrage und ohne Sperre (Eingabe der Rennleitung)
    finish(who: string, at: number) {
      const a = run({ art: 'erfassung', teilnehmer: id(String(who).trim()), zeit: at, quelle: 'rennleitung' });
      if (!a.ok) return fail(a);
      return { ok: true, participant: { name: name(id(who)) }, round: a.runde, sec: a.sek, ...(a.gesamt !== undefined ? { cum: a.gesamt, finished: a.imZiel } : {}) };
    },
    undoLast() { const a = run({ art: 'letzte-zurueck', zeit: 0 }); return a.ok ? { ok: true, participant: { name: name(a.teilnehmer!) } } : fail(a); },
    undo(who: string) { const a = run({ art: 'zurueck', teilnehmer: id(who), zeit: 0 }); return a.ok ? { ok: true, participant: { name: who } } : fail(a); },
    setLapTime(who: string, round: number, time: string | number | null) {
      const s = time == null ? null : typeof time === 'number' ? time : ms(time) / 1000;
      const a = run({ art: 'zeit', teilnehmer: id(who), runde: round - 1, sek: s, zeit: 0 });
      return a.ok ? { ok: true } : fail(a);
    },
    setDnf(who: string, on: boolean, mode?: 'undo') {
      const a = run({ art: 'raus', teilnehmer: id(who), an: on, versehen: mode === 'undo', zeit: 0 });
      return a.ok ? { ok: true, round: a.runde, ...(a.versehen ? { undo: true } : {}) } : fail(a);
    },
    canUndoDnf: (who: string) => kannRausZurueck(rennen, id(who)),
    endRace() { const a = run({ art: 'ende', zeit: 0 }); return a.ok ? { ok: true } : fail(a); },
    // wie die App seit Teilpaket 2.17 beendet: Wer keine einzige Erfassung hat, gilt als „nicht angetreten“
    beenden(at = 0) { const a = run({ art: 'ende', nichtAngetreten: true, zeit: at }); return a.ok ? { ok: true } : fail(a); },
    withoutCapture: () => ohneErfassung(rennen).map(p => p.name),
    limitFor: (round: number) => limitFuer(rennen.regeln, round - 1),
    // Zielschluss prüfen: true = Runde wurde jetzt geschlossen
    closeRound: (at: number) => run({ art: 'zielschluss', zeit: at, quelle: 'automatik' }).ok,

    round(startAt: number, times: Record<string, string> = {}) {
      const res = { start: app.start(startAt), finishes: {} as Record<string, unknown> };
      for (const [who, time] of Object.entries(times)) res.finishes[who] = app.finish(who, startAt + ms(time));
      return res;
    },

    status() {
      const st = statusVon(rennen);
      const out: Record<string, unknown> = { phase: PHASE[st.phase] };
      if (st.runde !== undefined) out.round = st.runde + 1;
      if (st.naechste !== undefined) out.next = st.naechste + 1;
      if (st.naechsterStartUm != null) out.nextAt = st.naechsterStartUm;
      if (st.naechstesLimit !== undefined) out.nextLimit = st.naechstesLimit;
      if (st.aktive) out.active = st.aktive.map(name);
      if (st.imZiel) out.finished = st.imZiel.map(name);
      if (st.uebrig) out.survivors = st.uebrig.map(name);
      if (st.limit !== undefined) out.limit = st.limit;
      if (st.zielschlussUm !== undefined) out.cutoffAt = st.zielschlussUm;
      return out;
    },

    standings() {
      const W = wertung(rennen);
      return { ...listView(W.zeilen.map(rowView)), completed: W.abgeschlossen, gaps: W.lueckenhaft?.map(r => r + 1) };
    },
    ranks: () => Object.fromEntries(wertung(rennen).zeilen.map(r => [r.teilnehmer.name, r.platz])),
    // CSV-Export: Aufbau wie in 2.1; der Formatname der ersten Zeile heißt in der neuen App anders (Classic Race statt Normales Rennen)
    csv: () => csvZeilen(rennen, modusName()),
    csvText: () => csvText(rennen, modusName()),
    // Ergebnisliste mit Zahlen als Zahlen (für die Excel-Datei)
    tabelle: () => ergebnisTabelle(rennen, modusName()),
    // Kids-Wertung: dieselben Kriterien wie die Gesamtwertung, nur unter den Kindern
    kids: () => listView(kidsWertung(wertung(rennen)).map(rowView)),

    precision() {
      const P = praezision(zustand(rennen), { regeln: rennen.regeln, teilnehmer: rennen.teilnehmer });
      const rows = P.liste.map(e => ({
        name: e.zeile.teilnehmer.name, eligible: e.dabei, rank: e.platz,
        ...(e.dabei ? { violations: e.verstoesse, diff: e.differenz, first: e.erste, last: e.letzte } : {})
      }));
      return { ...listView(rows), completed: P.abgeschlossen };
    },
    rankMoves() {
      const M = platzwechsel(zustand(rennen), { regeln: rennen.regeln, teilnehmer: rennen.teilnehmer });
      const named = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([pid, d]) => [name(pid), d]));
      return { main: named(M.gesamt), prec: named(M.praezision) };
    },

    parseScan(raw: string | null | undefined) {
      const c = leseScan(raw);
      if (!c) return null;
      if (c.art === 'start') return { type: 'start' };
      if (c.art === 'startnummer') return { type: 'bib', bib: c.nummer };
      if (c.art === 'test') return null; // Testcode der neuen App: gehört zu keinem Teilnehmer (2.1 kennt ihn nicht)
      return { type: 'id', id: c.kennung };
    },

    /* ---------- Rohdaten ---------- */

    roundData(n: number) {
      const r = zustand(rennen).runden[n - 1];
      if (!r) return undefined;
      const out: Record<string, unknown> = { start: r.start, finishes: Object.fromEntries(Object.entries(r.zeiten).map(([pid, v]) => [name(pid), v])), order: r.reihenfolge.map(name) };
      if (r.limit !== undefined) out.limit = r.limit;
      if (r.geschlossen !== undefined) out.closed = r.geschlossen;
      return out as { start: number; finishes: Record<string, number>; order: string[]; limit?: number; closed?: boolean };
    },
    roundCount: () => zustand(rennen).runden.length,
    raceStart: () => zustand(rennen).start,
    splits: () => Object.fromEntries(Object.entries(zustand(rennen).durchfahrten).map(([pid, v]) => [name(pid), [...v]])),
    crossingLog: () => zustand(rennen).folge.map(name),
    direction(who: string, n: number) {
      const d = laufrichtung(rennen.teilnehmer.find(p => p.name === who)!.startnummer, n - 1);
      return d === null ? null : d === 'uhrzeigersinn' ? 'cw' : 'ccw';
    },

    fn: { toSec: sek, fmtTime: fmtZeit, fmtPace, parseTime: parseZeit, parseNameList: leseNamensliste },

    /* ---------- Neue Regeln: Erfassung mit Quelle, offene Erfassungen ---------- */

    // Erfassung wie am Gerät: 'tippen', 'nummer' oder 'scan'. Ergebnis: 'gezaehlt' | 'offen' | 'abgelehnt' mit Grund.
    capture(who: string, quelle: Quelle, at: number) {
      const a = run({ art: 'erfassung', teilnehmer: id(who), zeit: at, quelle });
      if (a.ok) return { ergebnis: 'gezaehlt' as const, id: a.eintrag!.id };
      return { ergebnis: a.offen ? ('offen' as const) : ('abgelehnt' as const), grund: a.grund, id: a.eintrag?.id };
    },
    // Offene (oder abgelehnte) Erfassung nachträglich bestätigen oder verwerfen
    decide(erfassung: string, ergebnis: 'bestaetigt' | 'verworfen') {
      const a = run({ art: 'entscheidung', erfassung, ergebnis, zeit: 0 });
      return a.ok ? { ok: true } : fail(a);
    },
    // Offene Erfassungen: [{ name, zeit, grund, id, weitere? }] – weitere: wie oft die Person danach noch einmal zu früh erfasst wurde
    open: () => statusVon(rennen).offen.map(e => ({ name: name(e.teilnehmer), zeit: e.zeit, grund: e.grund, id: e.id, ...(e.weitere ? { weitere: e.weitere } : {}) })),
    // Erfassungsverlauf: alle Erfassungen mit Zustand
    log: () => erfassungsverlauf(rennen).map(e => ({ name: name(e.teilnehmer), zeit: e.zeit, quelle: e.quelle, zustand: e.zustand, ...(e.grund ? { grund: e.grund } : {}), ...(e.urspruenglich !== undefined ? { urspruenglich: e.urspruenglich } : {}), ...(e.umgebuchtVon ? { umgebuchtVon: name(e.umgebuchtVon) } : {}) })),
    // Neu berechnen nur aus dem Protokoll (so, als wäre die App geschlossen und wieder geöffnet worden)
    /* ---------- Neue Regeln aus Paket 2: nicht angetreten, Nachmeldung, Korrektur des Erfassungszeitpunkts, Nummerneingabe ---------- */

    // „Nicht angetreten“ setzen oder zurücknehmen
    dns(who: string, on: boolean, at = 0) {
      const a = run({ art: 'nicht-angetreten', teilnehmer: id(who), an: on, zeit: at });
      return a.ok ? { ok: true, ...(a.runde !== undefined ? { round: a.runde + 1 } : {}) } : fail(a);
    },
    // Person nachmelden (vor oder nach dem Start)
    lateEntry(who: string, at: number, opt: { kid?: boolean; bib?: string | number } = {}) {
      const nums = rennen.teilnehmer.map(x => parseInt(x.startnummer, 10)).filter(n => !Number.isNaN(n));
      const person: Teilnehmer = { id: 'T' + (rennen.teilnehmer.length + 1), name: who, startnummer: String(opt.bib ?? (nums.length ? Math.max(...nums) + 1 : 1)), kind: !!opt.kid };
      const a = nachmelden(rennen, person, at, neueId);
      rennen = a.rennen;
      return a.ok ? { ok: true, round: (a.runde ?? 0) + 1, logged: !!a.eintrag } : fail(a);
    },
    canLateEntry() { const r = nachmeldenMoeglich(rennen); return r.ok ? { ok: true } : { ok: false, grund: r.grund }; },
    // Korrekturmodus: tatsächlichen Zeitpunkt einer nicht gezählten Erfassung richtigstellen und werten
    fixCaptureTime(erfassung: string, at: number) {
      const a = run({ art: 'erfassung-zeit', erfassung, neueZeit: at, zeit: 0 });
      return a.ok ? { ok: true } : fail(a);
    },
    // Korrekturmodus: einen gezählten Zieleinlauf auf eine andere Person umbuchen
    rebook(von: string, nach: string, round: number, ersetzen = false) {
      const a = run({ art: 'umbuchen', von: id(von), nach: id(nach), runde: round - 1, ersetzen, zeit: 0 });
      return a.ok ? { ok: true } : fail(a);
    },
    // Nummerneingabe: Status der getippten Nummer vor dem Bestätigen
    checkNumber(nummer: string | number, at: number) {
      const r = pruefeNummer(rennen, nummer, at);
      return { name: r.teilnehmer?.name ?? null, zaehlbar: r.zaehlbar, ...(r.grund ? { grund: r.grund } : {}) };
    },
    digits: () => nummernStellen(rennen.teilnehmer),
    /* ---------- Neue Regeln aus Paket 3: was die App von selbst auslöst, Start im Takt anhalten ---------- */

    // Die App schaut zum Zeitpunkt at auf die Uhr und holt alles nach, was fällig ist. Zurück: was sie ausgelöst hat.
    auto(at: number) {
      const out: { art: string; zeit: number }[] = [];
      for (let i = 0; i < 20; i++) {
        const k = naechsteAutomatik(rennen, at);
        if (!k || !run(k).ok) break;
        out.push({ art: k.art, zeit: k.zeit });
      }
      return out;
    },
    // Start der nächsten Runde im Takt: 'aus' | 'geplant' | 'faellig' | 'angehalten' | 'verpasst' (mit Zeitpunkt)
    takt: (at: number) => taktVon(rennen, at),
    // Automatischen Start der nächsten Runde anhalten oder wieder der Uhr überlassen
    /** der Start, wie ihn die Uhr der App auslöst (Quelle „automatik“) */
    autoStart(at: number) { const a = run({ art: 'start', zeit: at, quelle: 'automatik' }); return a.ok ? { ok: true } : fail(a); },
    holdStart(on: boolean, at: number) { const a = run({ art: 'start-halt', an: on, zeit: at }); return a.ok ? { ok: true, round: a.runde! + 1 } : fail(a); },

    replay() { rennen = { regeln: rennen.regeln, teilnehmer: rennen.teilnehmer, protokoll: JSON.parse(JSON.stringify(rennen.protokoll)) }; return app; },

    close() {}
  };
  return app;
}

export type NeuApp = ReturnType<typeof openApp>;
