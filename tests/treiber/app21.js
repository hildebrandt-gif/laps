/*
  Treiber für App 2.1
  -------------------
  Lädt die UNVERÄNDERTEN Dateien aus app-2.1/ (index.html, qrcode.js, print.js, app.js) in einen
  simulierten Browser (jsdom) – in derselben Reihenfolge wie auf dem iPad. Die Uhr ist gestellt:
  Zeit vergeht nur, wenn ein Test sie weiterdreht. Es wird nichts an app-2.1/ verändert.

  Zwei Ebenen:
    Regel-Ebene      start(), finish(), setLapTime() … rufen die Rennlogik von 2.1 direkt auf,
                     jeweils mit festem Zeitpunkt. Hier stehen Zeiten, Runden, Plätze und Strafen fest.
    Bedien-Ebene     tap(), scanKeys(), answer(), advance() … bedienen die App wie die Rennleitung:
                     antippen, scannen, Rückfrage beantworten, Uhr weiterlaufen lassen.

  Die Tests sprechen nur mit diesem Treiber (Namen statt interner IDs, Ergebnisse als einfache Listen).
  Für die neue App wird ein zweiter Treiber mit denselben Funktionen geschrieben; dann laufen dieselben
  Testfälle gegen die neue Rennlogik.
*/
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';
import FakeTimers from '@sinonjs/fake-timers';

// Getestet wird immer app-2.1/. Nur für die Gegenprobe („schlagen die Tests an, wenn die Logik anders wäre?“)
// kann LAPS_APP21_DIR auf eine veränderte Kopie außerhalb des Repositorys zeigen.
export const APP_DIR = process.env.LAPS_APP21_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app-2.1');
export const STORAGE_KEY = 'pace-pizza-run-2026';

export { T0, ms, t } from '../hilfen/zeit.js';
import { T0, ms } from '../hilfen/zeit.js';

const html = fs.readFileSync(path.join(APP_DIR, 'index.html'), 'utf8');
const scripts = ['qrcode.js', 'print.js', 'app.js'].map(name => {
  const filename = path.join(APP_DIR, name);
  return new vm.Script(fs.readFileSync(filename, 'utf8'), { filename });
});

/*
  Meldungen von 2.1 → neutrale Gründe. Die Tests vergleichen Gründe statt Texte, damit dieselben
  Testfälle für die neue App gelten (dort liegen die Texte zentral). Jede Meldung von 2.1 steht hier
  wörtlich; eine unbekannte Meldung lässt den Test scheitern.
*/
const N = '.+'; // Name der Person
const GRUENDE = [
  [/^Das Rennen läuft bereits\.$/, 'laeuft-bereits'],
  [/^Die Runde läuft bereits\.$/, 'laeuft-bereits'],
  [/^Alle Runden sind absolviert\.$/, 'beendet'],
  [/^Das Rennen ist beendet\.$/, 'beendet'],
  [/^Das Rennen ist bereits beendet\.$/, 'beendet'],
  [/^Keine Teilnehmer angelegt\.$/, 'keine-teilnehmer'],
  [/^Keine aktiven Teilnehmer\.$/, 'keine-aktiven'],
  [/^Das Rennen wurde noch nicht gestartet\.$/, 'nicht-gestartet'],
  [/^Das Rennen ist noch nicht gestartet\.$/, 'nicht-gestartet'],
  [/^Keine Runde gestartet\.$/, 'nicht-gestartet'],
  [/^Es gibt bereits Zieldurchfahrten\.$/, 'schon-erfassungen'],
  [/^Es gibt bereits Zieleinläufe in dieser Runde\.$/, 'schon-erfassungen'],
  [/^Unbekannte Teilnehmer-ID: .*$/, 'unbekannt'],
  [/^Unbekannter Teilnehmer\.$/, 'unbekannt'],
  [/^Keine laufende Runde – zuerst Runde starten\.$/, 'keine-runde'],
  [new RegExp(`^${N} hat aufgegeben\\.$`), 'aufgegeben'],
  [new RegExp(`^${N} ist bereits ausgeschieden\\.$`), 'ausgeschieden'],
  [/^Ist bereits ausgeschieden\.$/, 'ausgeschieden'],
  [new RegExp(`^${N} ist auf „Fertig“ gesetzt\\.$`), 'fertig'],
  [new RegExp(`^${N} ist in dieser Runde bereits erfasst\\.$`), 'schon-erfasst'],
  [/^Ungültige Zeit\.$/, 'ungueltige-zeit'],
  [new RegExp(`^${N}: Zeitlimit [0-9:]+ überschritten – ausgeschieden\\.$`), 'limit-ueberschritten'],
  [/^Nichts rückgängig zu machen\.$/, 'nichts-zurueckzunehmen'],
  [/^Keine Zieldurchfahrt zum Zurücknehmen\.$/, 'nichts-zurueckzunehmen'],
  [/^Dieser Zieleinlauf ist nicht in der aktuellen Runde\.$/, 'nicht-in-runde'],
  [/^Diese Runde wurde noch nicht gestartet\.$/, 'runde-nicht-gestartet'],
  [/^Teilnehmer war in dieser Runde nicht mehr im Rennen\.$/, 'nicht-mitgelaufen'],
  [/^Teilnehmer ist in dieser Runde nicht mitgelaufen\.$/, 'nicht-mitgelaufen'],
  [/^Ist bereits auf „Fertig“ gesetzt\.$/, 'schon-raus'],
  [/^Hat bereits aufgegeben\.$/, 'schon-raus'],
  [/^Hat bereits alle Runden beendet\.$/, 'im-ziel'],
  [/^Ist bereits im Ziel\.$/, 'im-ziel'],
  [new RegExp(`^${N} ist bereits im Ziel\\.$`), 'im-ziel'],
  [/^Ist nicht auf „Fertig“ gesetzt\.$/, 'nicht-raus'],
  [/^Hat nicht aufgegeben\.$/, 'nicht-raus'],
  [/^Das geht nur in der Runde, in der „Fertig“ gesetzt wurde\.$/, 'zu-spaet'],
  [/^Das lässt sich nicht mehr zurücknehmen\.$/, 'zu-spaet'],
  [/^Es ist keine Runde mehr übrig\.$/, 'keine-runde-uebrig'],
  [/^Nur die letzte gelaufene Runde kann gelöscht werden\.$/, 'nur-letzte-runde'],
  [/^Bitte die Runden der Reihe nach eintragen\.$/, 'reihenfolge'],
  [/^Nicht in diesem Modus\.$/, 'falsches-format'],
  [/^Der Modus lässt sich erst nach „Event zurücksetzen“ ändern\.$/, 'schon-gestartet'],
  [/^Unbekannter Modus\.$/, 'unbekanntes-format'],
  [/^abgebrochen$/, 'abgebrochen']
];
export function grundVon(msg) {
  const hit = GRUENDE.find(([re]) => re.test(msg));
  return hit ? hit[1] : 'UNBEKANNTE MELDUNG VON 2.1: ' + msg;
}

// Ergebnisse aus dem simulierten Browser in einfache Daten umwandeln (ohne Verweise in die App hinein).
// Fehlschläge werden zu { ok: false, grund } – der genaue Text von 2.1 steht in der Tabelle oben.
const plain = v => {
  if (v === undefined) return undefined;
  const d = JSON.parse(JSON.stringify(v));
  if (d && d.ok === false && typeof d.msg === 'string') return { ok: false, grund: grundVon(d.msg) };
  return d;
};
const tick = () => new Promise(resolve => setImmediate(resolve));

function lapView(lap) {
  if (!lap) return null;
  const out = {};
  for (const k of ['state', 'sec', 'cum', 'check', 'penalty', 'ok', 'buffer', 'limit', 'pace']) if (lap[k] !== undefined) out[k] = lap[k];
  return out;
}

export function openApp({ storage = null, now = T0 } = {}) {
  const errors = [];
  const downloads = [];
  const virtualConsole = new VirtualConsole();
  // „Not implemented“ sind Lücken des simulierten Browsers (z. B. scrollTo), keine Fehler der App.
  virtualConsole.on('jsdomError', e => { if (!/Not implemented/.test(e.message)) errors.push(e.message); });
  virtualConsole.on('error', (...a) => errors.push(a.map(String).join(' ')));

  let clock;
  const dom = new JSDOM(html, {
    url: 'https://laps.test/',
    runScripts: 'outside-only',
    virtualConsole,
    beforeParse(w) {
      clock = FakeTimers.withGlobal(w).install({ now, toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
      if (storage) for (const [k, v] of Object.entries(storage)) w.localStorage.setItem(k, v);
      // Datei-Export (CSV, Backup): der simulierte Browser kann nichts herunterladen – Inhalt stattdessen merken.
      w.URL.createObjectURL = blob => { downloads.push(blob); return 'blob:test'; };
      w.URL.revokeObjectURL = () => {};
    }
  });
  const win = dom.window, doc = win.document;
  for (const s of scripts) s.runInContext(dom.getInternalVMContext());

  // Zugriff auf die Daten und auf Hilfsfunktionen der App, die nicht am Fenster hängen
  const inner = win.eval(`({
    get state() { return state; }, set state(v) { state = v; },
    toSec, findP, MODES, EARLY_TAP_SEC, EARLY_SCAN_SEC, AUTO_GRACE_MS, MIN_LIMIT, SCHEMA, VERSION
  })`);
  const fn = new Proxy({}, { get: (_, name) => (name in inner ? inner[name] : win[name]) });

  const app = {
    win, doc, clock, errors, fn,
    get state() { return inner.state; },
    set state(v) { inner.state = v; },

    /* ---------- Vorbereitung ---------- */

    // Leeres Event mit Einstellungen und Teilnehmern. participants: 'Anna' oder { name, bib, kid }.
    // Startnummern werden wie in der App fortlaufend vergeben (1, 2, 3 …), wenn keine angegeben ist.
    setup({ mode = 'pizza', participants = [], ...settings } = {}) {
      inner.state = win.defaultState(false);
      if (mode !== 'pizza') { const r = win.setMode(inner.state, mode); if (!r.ok) throw new Error(r.msg); }
      Object.assign(inner.state.settings, settings);
      for (const p of participants) {
        const d = typeof p === 'string' ? { name: p } : p;
        const id = win.addParticipant(inner.state, d.name, d.bib !== undefined ? String(d.bib) : win.nextBib(inner.state));
        if (d.kid) inner.findP(inner.state, id).kid = true; // wie der Knopf „Kind“ in den Einstellungen
      }
      win.saveState();
      win.render();
      return app;
    },

    // Name → interne ID (PAP001 …). IDs und unbekannte Texte werden unverändert durchgereicht.
    id(who) {
      const p = inner.state.participants.find(x => x.name === who);
      return p ? p.id : who;
    },
    name(id) {
      const p = inner.findP(inner.state, id);
      return p ? p.name : id;
    },

    /* ---------- Regel-Ebene: Rennlogik direkt, mit festen Zeitpunkten ---------- */

    start: at => plain(win.startRound(inner.state, at)),
    cancelStart: () => plain(win.cancelStart(inner.state)),
    finish: (who, at) => plain(win.finishRunner(inner.state, app.id(who), at)),
    undoLast: () => plain(win.undoLastFinish(inner.state)),
    undo: who => plain(win.undoFinish(inner.state, app.id(who))),
    // Korrektur: Rundenzeit setzen (Sekunden oder 'mm:ss'), null = Zeit löschen. round ist 1 für die erste Runde.
    setLapTime: (who, round, time) => plain(win.setLapTime(inner.state, app.id(who), round - 1, time == null ? null : (typeof time === 'number' ? time : ms(time) / 1000))),
    // Pace Up: „Fertig“ (on) / „Weiterlaufen“ (off) / Versehen zurücknehmen (mode 'undo'). Übrige Modi: aufgeben / zurücknehmen.
    setDnf: (who, on, mode) => plain(mode ? win.setDnf(inner.state, app.id(who), on, mode) : win.setDnf(inner.state, app.id(who), on)),
    canUndoDnf: who => win.canUndoDnf(inner.state, app.id(who)),
    endRace: () => plain(win.endRace(inner.state)),
    setMode: m => plain(win.setMode(inner.state, m)),
    limitFor: round => win.limitFor(inner.state, round - 1),
    // Last One Standing / Pace Race: Zielschluss prüfen wie die App alle 250 ms (true = Runde wurde jetzt geschlossen)
    closeRound: at => win.closeRoundIfDue(at),

    /* ---------- Rohdaten, unabhängig vom inneren Aufbau der App ---------- */

    // Runde n (1 = erste) der Runden-Formate: Start, Zeiten je Name in Millisekunden, Reihenfolge der Erfassung
    roundData(n) {
      const r = inner.state.race.rounds[n - 1];
      if (!r) return undefined;
      const out = { start: r.start, finishes: Object.fromEntries(Object.entries(r.finishes).map(([id, v]) => [app.name(id), v])), order: Array.from(r.order, app.name) };
      if (r.limit !== undefined) out.limit = r.limit;
      if (r.closed !== undefined) out.closed = r.closed;
      return out;
    },
    roundCount: () => inner.state.race.rounds.length,
    // Klassisches Rennen: Startzeitpunkt, Zwischenzeiten je Name (ms seit dem Start), Reihenfolge der Durchfahrten
    raceStart: () => inner.state.race.start,
    splits: () => Object.fromEntries(Object.entries(inner.state.race.splits || {}).map(([id, v]) => [app.name(id), Array.from(v)])),
    crossingLog: () => Array.from(inner.state.race.log || [], app.name),
    // Einstellung während des Rennens ändern (z. B. limitSec)
    changeSettings(settings) { Object.assign(inner.state.settings, settings); return app; },
    // Pace Up: Laufrichtung einer Person in Runde n ('cw' im Uhrzeigersinn, 'ccw' dagegen, null ohne Startnummer)
    direction: (who, n) => win.direction(inner.findP(inner.state, app.id(who)), n - 1),

    // Eine ganze Runde: Start und Zieleinläufe. times: { Anna: '9:40', Ben: '10:02' } (Zeit seit Rundenstart).
    round(startAt, times = {}) {
      const res = { start: app.start(startAt), finishes: {} };
      for (const [who, time] of Object.entries(times)) res.finishes[who] = app.finish(who, startAt + ms(time));
      return res;
    },

    status() {
      const st = win.raceStatus(inner.state);
      const out = { phase: st.phase };
      if (st.r !== undefined) out.round = st.r + 1;         // laufende bzw. zuletzt gelaufene Runde (1 = erste)
      if (st.next !== undefined) out.next = st.next + 1;    // Runde, die als Nächstes startet
      if (st.nextAt != null) out.nextAt = st.nextAt;        // geplanter automatischer Start (Zeitpunkt)
      if (st.nextLimit !== undefined) out.nextLimit = st.nextLimit;
      if (st.info) {
        out.active = Array.from(st.info.active, app.name);
        out.finished = Array.from(st.info.finished, app.name);
        if (st.info.survivors) out.survivors = Array.from(st.info.survivors, app.name);
        if (st.info.limit !== undefined) out.limit = st.info.limit;
        if (st.info.cutoffAt !== undefined) out.cutoffAt = st.info.cutoffAt;
        if (st.info.slowest !== undefined) out.slowest = st.info.slowest;
      }
      return out;
    },

    // Wertung des aktuellen Modus als einfache Liste (in der Reihenfolge des Leaderboards).
    // Zeiten in ganzen Sekunden, so wie 2.1 wertet.
    standings() {
      const S = win.standingsFor(inner.state);
      const rows = Array.from(S.rows, row => {
        const r = {
          name: row.p.name, bib: row.p.bib, rank: row.rank, status: row.status, done: row.done,
          total: row.total, penalty: row.penaltySum, gap: row.gap,
          laps: Array.from(row.laps, lapView)
        };
        if (row.finished !== undefined) r.finished = row.finished;
        if (row.best !== undefined) r.best = row.best;
        if (row.out !== undefined) r.out = row.out ? { round: row.out.r + 1, reason: row.out.reason } : null;
        return r;
      });
      return { rows, order: rows.map(r => r.name), by: Object.fromEntries(rows.map(r => [r.name, r])), completed: S.completed };
    },
    // Kurzform: Platz je Name, z. B. { Anna: 1, Ben: 2, Cem: null }
    ranks: () => Object.fromEntries(app.standings().rows.map(r => [r.name, r.rank])),

    // Präzisionswertung (nur Pace Up)
    precision() {
      const P = win.computePrecision(inner.state);
      const rows = Array.from(P.list, e => ({
        name: e.row.p.name, eligible: e.eligible, rank: e.rank,
        ...(e.eligible ? { violations: e.violations, diff: e.diff, first: e.first, last: e.last } : {})
      }));
      return { rows, order: rows.map(r => r.name), by: Object.fromEntries(rows.map(r => [r.name, r])), completed: P.completed };
    },
    rankMoves() {
      const M = plain(win.rankMoves(inner.state));
      const named = o => Object.fromEntries(Object.entries(o).map(([id, d]) => [app.name(id), d]));
      return { main: named(M.main), prec: named(M.prec) };
    },

    // CSV-Export als Tabelle (Zeilen × Zellen), ohne das unsichtbare Startzeichen für Excel
    csvText: () => win.buildCsv(inner.state),
    csv: () => win.buildCsv(inner.state).replace(/^﻿/, '').split('\r\n').map(line => line.split(';')),

    // Urkunden-Daten aus print.js: je Person die Podestplätze (Gesamt, Kids, Präzision) und die Kennzahlen
    certs() {
      const M = win.certModel(inner.state);
      const rows = Array.from(M.rows, c => ({
        name: c.p.name, kid: c.kid, cheer: c.cheer, fin: c.fin,
        places: Array.from(c.places, p => ({ kind: p.kind, n: p.n })),
        stats: Array.from(c.stats, s => ({ label: s.label, value: s.value })),
        bars: plain(c.bars)
      }));
      return { rows, by: Object.fromEntries(rows.map(r => [r.name, r])), mode: M.mode, event: M.event, foot: M.foot, live: M.live };
    },

    // Scan-Erkennung (Text auf dem QR-Code → Bedeutung)
    parseScan: raw => plain(win.parseScan(raw)),

    /* ---------- Bedien-Ebene: wie die Rennleitung am iPad ---------- */

    view(name) { doc.querySelector(`.tab[data-view="${name}"]`).click(); return app; },
    setTime(at) { clock.setSystemTime(at); return app; },
    now: () => clock.now,
    // Uhr weiterlaufen lassen (Text 'm:ss' oder Millisekunden); fällige Abläufe der App werden dabei ausgeführt
    async advance(span) { clock.tick(ms(span)); await tick(); return app; },
    flush: tick,

    // Person in Race Control antippen. Die App nimmt die Zeit von der (gestellten) Uhr.
    async tap(who, at) {
      if (at !== undefined) clock.setSystemTime(at);
      if (!doc.querySelector('.tab.active[data-view="control"]')) app.view('control');
      win.render(); // Anzeige auf den aktuellen Stand bringen (nach Schritten auf der Regel-Ebene)
      const id = app.id(who);
      const btn = doc.querySelector(`#view-control [data-action="runner"][data-id="${id}"]`);
      if (!btn) throw new Error(`Kein Knopf für ${who} in Race Control`);
      btn.click();
      await tick();
    },
    // Derselbe Vorgang ohne Knopf: Zieleinlauf melden wie Antippen ('tap') oder Scanner ('scan')
    async record(who, source, at) { const r = plain(await win.recordFinish(app.id(who), source, at)); await tick(); return r; },
    // Knopf mit einer bestimmten Aktion drücken (data-action der App), optional für eine Person
    async press(action, who) {
      const sel = `[data-action="${action}"]` + (who ? `[data-id="${app.id(who)}"]` : '');
      const btn = doc.querySelector(sel);
      if (!btn) throw new Error('Knopf nicht gefunden: ' + sel);
      btn.click();
      await tick();
    },
    // Bluetooth-Scanner: tippt den Code wie eine Tastatur und schließt mit Enter ab
    // gap: Millisekunden zwischen den Zeichen · enter: false = Scanner sendet kein Enter · target: Element mit Fokus
    async scanKeys(code, at, { gap = 0, enter = true, target = doc.body } = {}) {
      if (at !== undefined) clock.setSystemTime(at);
      const keys = enter ? [...code, 'Enter'] : [...code];
      keys.forEach((key, i) => {
        if (i && gap) clock.tick(gap);
        target.dispatchEvent(new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      });
      await tick();
    },
    // Scan ohne Tastatur (so ruft die App ihn intern auf)
    async scan(code, at = clock.now) { await win.handleScan(code, at); await tick(); },

    // Offene Rückfrage („Wirklich …?“) oder null
    dialog() {
      const el = doc.querySelector('#confirm');
      if (el.hidden) return null;
      return { title: el.querySelector('.c-title').textContent, text: el.querySelector('.c-text').textContent, ok: el.querySelector('[data-action="confirm-yes"]').textContent };
    },
    async answer(yes, text) {
      const el = doc.querySelector('#confirm');
      if (el.hidden) throw new Error('Keine Rückfrage offen');
      if (text !== undefined) el.querySelector('#ask-input').value = text;
      el.querySelector(`[data-action="${yes ? 'confirm-yes' : 'confirm-no'}"]`).click();
      await tick();
    },
    // Kurze Meldung am unteren Rand (Toast) und Scanner-Rückmeldung
    toast() { const el = doc.querySelector('#toast'); return el.hidden ? null : { text: el.textContent, error: el.classList.contains('err') }; },
    scanCard() {
      const el = doc.querySelector('#scan');
      if (el.hidden) return null;
      return { kind: el.className.replace('scan', '').trim(), title: el.querySelector('.scan-title').textContent, text: el.querySelector('.scan-text').textContent };
    },
    countdown() { const el = doc.querySelector('#countdown'); return el.hidden ? null : el.textContent.replace('Abbrechen', '').trim(); },
    saveErrorShown: () => !doc.querySelector('#save-error').hidden,

    /* ---------- Speicher, Backup, Neustart ---------- */

    saved() { const raw = win.localStorage.getItem(STORAGE_KEY); return raw == null ? null : JSON.parse(raw); },
    storage() { const out = {}; for (let i = 0; i < win.localStorage.length; i++) { const k = win.localStorage.key(i); out[k] = win.localStorage.getItem(k); } return out; },
    // App schließen und neu öffnen: gleicher Gerätespeicher, gleiche Uhrzeit (oder later)
    reload({ at = clock.now } = {}) { const s = app.storage(); win.close(); return openApp({ storage: s, now: at }); },
    backupText: () => JSON.stringify(inner.state, null, 1), // so schreibt „Backup speichern“ die Datei
    async lastDownload() { const b = downloads[downloads.length - 1]; return b ? b.text() : null; },
    // „Backup laden“: Datei auswählen (Inhalt als Text)
    async chooseBackupFile(text) {
      app.view('settings');
      const input = doc.querySelector('#backup-file');
      Object.defineProperty(input, 'files', { value: [new win.File([text], 'backup.json', { type: 'application/json' })], configurable: true });
      input.dispatchEvent(new win.Event('change', { bubbles: true }));
      await tick(); await tick();
    },
    close() { win.close(); }
  };
  return app;
}
