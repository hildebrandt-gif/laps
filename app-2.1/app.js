'use strict';
/*
  PACE & PIZZA RUN 2026 – Zeitmessung & Wertung (offline, ohne Server)

  Aufbau dieser Datei:
    1. Grundwerte & Formatierung
    2. Wertungslogik   – reine Funktionen, rechnen alles aus den gespeicherten Rohdaten
    3. Renn-Aktionen   – Runde starten, Zieleinlauf, Korrektur, Fertig/Pause …
    4. Speicherung     – localStorage, nach jeder Änderung
    5. Oberfläche      – Leaderboard, Race Control, Einstellungen

  Gespeichert werden nur Rohdaten (Startzeitpunkte und Rundenzeiten).
  Strafen, Gesamtzeiten und Platzierungen werden bei jeder Anzeige neu berechnet.
  Dadurch stimmen nach einer Korrektur automatisch alle Werte wieder.

  QR-Codes später: Ein Scanner muss nur die Teilnehmer-ID an
      recordFinish('PAP003')
  übergeben – genau dieselbe Funktion, die heute das Antippen auslöst.

  Spielmodi (Einstellungen → Spielmodus, wählbar vor dem Start):
    pizza – Pace & Pizza: jede Runde schneller als die eigene Vorrunde, sonst Strafe
    race  – Normales Rennen: ein Start, alle Runden am Stück, jede Zieldurchfahrt zählt eine Runde
    los   – Last One Standing: Start im festen Takt, wer nicht vor dem nächsten Start zurück ist, scheidet aus
    pace  – Pace Race: wie Last One Standing, aber das Zeitlimit wird jede Runde kürzer
*/

const VERSION = '2.1';
const STORAGE_KEY = 'pace-pizza-run-2026';
const VIEW_KEY = STORAGE_KEY + ':view';
const THEME_KEY = STORAGE_KEY + ':theme';
const RANK_KEY = STORAGE_KEY + ':ranking';
const SCHEMA = 1;
const EARLY_TAP_SEC = 120; // Zieleinlauf so kurz nach dem Start? Dann lieber nachfragen.
const EARLY_SCAN_SEC = 60;  // Scans in der ersten Minute werden abgelehnt (niemand läuft 2 km in 60 s).
const DEMO_NAMES = ['Michael', 'Clara', 'Felix', 'Anna', 'Jonas', 'Lena', 'Tobias', 'Sophie', 'Max', 'Julia'];

/* ---------------------------------------------------------------
   1. Grundwerte & Formatierung
   --------------------------------------------------------------- */

function defaultState(withDemo = true) {
  const s = {
    schema: SCHEMA,
    settings: { eventName: 'PACE & PIZZA RUN 2026', date: '', laps: 5, distanceKm: 2.10, place: '', mode: 'pizza', limitSec: 900, limitStep: 30, autoStart: true },
    participants: [],
    nextId: 1,
    race: emptyRace()
  };
  if (withDemo) DEMO_NAMES.forEach((name, i) => addParticipant(s, name, String(i + 1)));
  return s;
}

function emptyRace() {
  // rounds: [{ start: Zeitstempel ms, finishes: { ID: Rundenzeit ms }, order: [IDs in Einlauf-Reihenfolge] }]
  // dnf:    { ID: Index der Runde, ab der der Teilnehmer „Fertig“ ist (offen, bis „Weiterlaufen“) }
  // skip:   { ID: [Runden, die der Teilnehmer pausiert hat und danach wieder eingestiegen ist] }
  // Last One Standing / Pace Race: jede Runde hat zusätzlich limit (Sekunden) und closed (Zielschluss erreicht).
  //   dnf heißt dort „aufgegeben ab Runde …“; ausgeschieden wegen Zeitlimit wird immer aus den Zeiten berechnet.
  // Normales Rennen: start (Startzeit), splits { ID: [Zeit seit Start bei jeder Zieldurchfahrt, ms] },
  //   log [IDs in Reihenfolge der Durchfahrten], dnf { ID: Anzahl gelaufener Runden beim Aufgeben }
  // ended: Rennen wurde von Hand beendet (Last One Standing / Pace Race)
  return { rounds: [], dnf: {}, skip: {}, start: null, splits: {}, log: [], ended: false };
}

function addParticipant(s, name, bib = '') {
  const id = 'PAP' + String(s.nextId++).padStart(3, '0');
  s.participants.push({ id, name, bib });
  return id;
}

// Gewertet wird in ganzen Sekunden (wie angezeigt). So geht jede Rechnung auf dem Bildschirm exakt auf.
const toSec = ms => Math.floor(ms / 1000);

function fmtTime(s) {
  if (s == null || isNaN(s)) return '';
  s = Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  const mm = h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0');
  return mm + ':' + String(x).padStart(2, '0');
}

function fmtPace(s, km) {
  if (!s || !(km > 0)) return '–';
  const p = Math.round(s / km);
  return Math.floor(p / 60) + ':' + String(p % 60).padStart(2, '0');
}

function fmtKm(v) {
  return (Math.round(v * 100) === v * 100 ? v.toFixed(2) : v.toFixed(3)).replace('.', ',');
}

function fmtDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  return m ? `${m[3]}.${m[2]}.${m[1]}` : '';
}

function fmtClock(ts) {
  const d = new Date(ts);
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':');
}

// akzeptiert "9:42", "09:42", "9.42", "942", "1:02:30" → Sekunden
function parseTime(str) {
  str = String(str || '').trim().replace(/[.,]/g, ':');
  if (!str) return null;
  let parts;
  if (str.includes(':')) parts = str.split(':').map(x => (x === '' ? NaN : Number(x)));
  else {
    const d = str.replace(/\D/g, '');
    if (!d) return null;
    parts = d.length < 3 ? [Number(d)] : [Number(d.slice(0, -2)), Number(d.slice(-2))];
    if (parts.length === 1) parts = [0, parts[0]];
  }
  if (parts.some(isNaN) || parts.length > 3) return null;
  if (parts.slice(1).some(p => p >= 60)) return null;
  const total = parts.reduce((acc, p) => acc * 60 + p, 0);
  return total > 0 ? Math.round(total) : null;
}

function bibLabel(p) {
  if (!p.bib) return '—';
  return /^\d+$/.test(p.bib) ? p.bib.padStart(2, '0') : p.bib;
}

function byBib(a, b) {
  const na = parseInt(a.bib, 10), nb = parseInt(b.bib, 10);
  if (!isNaN(na) && !isNaN(nb) && na !== nb) return na - nb;
  if (isNaN(na) !== isNaN(nb)) return isNaN(na) ? 1 : -1;
  return a.name.localeCompare(b.name, 'de');
}

const findP = (s, id) => s.participants.find(p => p.id === id);
const fail = msg => ({ ok: false, msg });

/* ---------------------------------------------------------------
   2. Wertungslogik
   --------------------------------------------------------------- */

// Läuft der Teilnehmer in Runde r nicht mit? („Fertig“ ab einer Runde oder eine pausierte Runde)
function isDnfIn(race, id, r) {
  const d = race.dnf[id];
  if (d !== undefined && d <= r) return true;
  return !!(race.skip && race.skip[id] && race.skip[id].includes(r));
}

// Status für die Wertung: 'ranked' (alle Runden gelaufen), 'aw' (außer Wertung: pausiert und wieder eingestiegen), 'out' (Fertig)
function runnerStatus(race, id) {
  if (race.dnf[id] !== undefined) return 'out';
  if (race.skip && race.skip[id] && race.skip[id].length) return 'aw';
  return 'ranked';
}

function roundInfo(s, r) {
  const round = s.race.rounds[r];
  const active = s.participants.map(p => p.id).filter(id => !isDnfIn(s.race, id, r));
  const finished = active.filter(id => round.finishes[id] !== undefined);
  const times = finished.map(id => toSec(round.finishes[id]));
  return {
    round,
    active,
    finished,
    complete: finished.length === active.length,
    slowest: times.length ? Math.max(...times) : null
  };
}

// Phase des Rennens: ready | running | break | finished
function raceStatus(s) {
  if (modeOf(s) === 'race') return raceStatusRace(s);
  if (isElim(s)) return raceStatusElim(s);
  const n = s.race.rounds.length;
  if (n === 0) return { phase: 'ready', next: 0 };
  const info = roundInfo(s, n - 1);
  if (!info.complete) return { phase: 'running', r: n - 1, info };
  if (n >= s.settings.laps) return { phase: 'finished', r: n - 1, info };
  return { phase: 'break', r: n - 1, next: n, info };
}

/*
  Kernregel Pace & Pizza:
  - Runde 1 ist die Ausgangsrunde.
  - Ab Runde 2: eigene Zeit < eigene tatsächliche Vorrundenzeit → keine Strafe.
    Sonst Strafe = langsamste Zeit der aktuellen Runde − eigene tatsächliche Zeit.
  - Gesamt = Summe der tatsächlichen Rundenzeiten + Summe der Strafen.
  - Strafen werden erst final, wenn die Runde vollständig ist (langsamste Zeit steht fest).
*/
function computeStandings(s) {
  const { participants, settings, race } = s;
  const infos = race.rounds.map((_, r) => roundInfo(s, r));
  const completed = infos.filter(i => i.complete).length;

  const rows = participants.map(p => {
    const laps = [];
    let penaltySum = 0, total = 0, done = 0, lastSec = null;
    infos.forEach((info, r) => {
      if (isDnfIn(race, p.id, r)) {
        const paused = race.skip && race.skip[p.id] && race.skip[p.id].includes(r);
        laps.push({ state: paused ? 'pause' : (race.dnf[p.id] === r ? 'stopped' : 'out') });
        return;
      }
      const ms = info.round.finishes[p.id];
      if (ms === undefined) { laps.push({ state: 'waiting' }); return; }
      const sec = toSec(ms);
      const lap = {
        state: info.complete ? 'final' : 'provisional',
        sec, pace: fmtPace(sec, settings.distanceKm), check: null, penalty: 0
      };
      // Verglichen wird mit der letzten tatsächlich gelaufenen Runde (nach einer Pause also mit der Runde davor)
      if (lastSec !== null) {
        const faster = sec < lastSec;
        lap.check = faster ? 'ok' : 'bad';
        if (!faster && info.complete) lap.penalty = info.slowest - sec;
      }
      if (info.complete) { penaltySum += lap.penalty; total += sec + lap.penalty; done++; }
      lastSec = sec;
      laps.push(lap);
    });
    const status = runnerStatus(race, p.id);
    return { p, laps, penaltySum, total, done, status, dnf: status === 'out', aw: status === 'aw', rank: null, gap: 0 };
  });

  const ORDER = { ranked: 0, aw: 1, out: 2 };
  rows.sort((a, b) => (ORDER[a.status] - ORDER[b.status]) || (b.done - a.done) || (a.total - b.total) || byBib(a.p, b.p));

  const ranked = rows.filter(r => r.status === 'ranked' && r.done > 0);
  const best = ranked.length ? Math.min(...ranked.map(r => r.total)) : 0;
  ranked.forEach(r => {
    r.rank = 1 + ranked.filter(o => o.total < r.total).length; // gleiche Zeit = gleicher Platz
    r.gap = r.total - best;
  });

  return { rows, infos, completed };
}

/* ---------------------------------------------------------------
   3. Renn-Aktionen (ändern nur Daten, keine Oberfläche)
   --------------------------------------------------------------- */

function startRound(s, now = Date.now()) {
  const m = modeOf(s);
  const st = raceStatus(s);
  if (st.phase === 'running') return fail(m === 'race' ? 'Das Rennen läuft bereits.' : 'Die Runde läuft bereits.');
  if (st.phase === 'finished') return fail(m === 'pizza' ? 'Alle Runden sind absolviert.' : 'Das Rennen ist beendet.');
  if (!s.participants.length) return fail('Keine Teilnehmer angelegt.');
  if (m === 'race') {
    if (s.participants.every(p => s.race.dnf[p.id] !== undefined)) return fail('Keine aktiven Teilnehmer.');
    s.race.start = now;
    s.race.splits = {};
    s.race.log = [];
    return { ok: true, round: 0 };
  }
  const r = s.race.rounds.length;
  if (isElim(s)) {
    const active = r === 0 ? s.participants.map(p => p.id).filter(id => s.race.dnf[id] === undefined) : st.info.survivors.filter(id => !(s.race.dnf[id] <= r));
    if (!active.length) return fail('Keine aktiven Teilnehmer.');
    s.race.rounds.push({ start: now, finishes: {}, order: [], limit: limitFor(s, r) });
    return { ok: true, round: r, limit: limitFor(s, r) };
  }
  if (s.participants.every(p => isDnfIn(s.race, p.id, r))) return fail('Keine aktiven Teilnehmer.');
  s.race.rounds.push({ start: now, finishes: {}, order: [] });
  return { ok: true, round: r };
}

function cancelStart(s) {
  if (modeOf(s) === 'race') {
    if (!s.race.start) return fail('Das Rennen wurde noch nicht gestartet.');
    if ((s.race.log || []).length) return fail('Es gibt bereits Zieldurchfahrten.');
    s.race.start = null;
    return { ok: true };
  }
  const last = s.race.rounds[s.race.rounds.length - 1];
  if (!last) return fail('Keine Runde gestartet.');
  if (Object.keys(last.finishes).length) return fail('Es gibt bereits Zieleinläufe in dieser Runde.');
  s.race.rounds.pop();
  return { ok: true };
}

function finishRunner(s, participantId, now = Date.now()) {
  const id = String(participantId || '').trim().toUpperCase();
  const p = findP(s, id);
  if (!p) return fail('Unbekannte Teilnehmer-ID: ' + id);
  if (modeOf(s) === 'race') return lapRunner(s, p, now);
  const st = raceStatus(s);
  if (st.phase !== 'running') return fail('Keine laufende Runde – zuerst Runde starten.');
  const round = s.race.rounds[st.r];
  if (isElim(s)) {
    if (!st.info.active.includes(id)) return fail(p.name + (s.race.dnf[id] !== undefined ? ' hat aufgegeben.' : ' ist bereits ausgeschieden.'));
  } else if (isDnfIn(s.race, id, st.r)) return fail(p.name + ' ist auf „Fertig“ gesetzt.');
  if (round.finishes[id] !== undefined) return fail(p.name + ' ist in dieser Runde bereits erfasst.');
  const ms = now - round.start;
  if (ms <= 0) return fail('Ungültige Zeit.');
  if (isElim(s) && toSec(ms) > st.info.limit) return fail(`${p.name}: Zeitlimit ${fmtTime(st.info.limit)} überschritten – ausgeschieden.`);
  round.finishes[id] = ms;
  round.order.push(id);
  return { ok: true, participant: p, round: st.r, sec: toSec(ms) };
}

function undoLastFinish(s) {
  if (modeOf(s) === 'race') {
    const log = s.race.log || [];
    if (!log.length) return fail('Nichts rückgängig zu machen.');
    return undoFinish(s, log[log.length - 1]);
  }
  const round = s.race.rounds[s.race.rounds.length - 1];
  if (!round || !round.order.length) return fail('Nichts rückgängig zu machen.');
  const id = round.order.pop();
  delete round.finishes[id];
  return { ok: true, participant: findP(s, id) };
}

// Einen bestimmten Zieleinlauf der letzten Runde zurücknehmen (nicht nur den letzten)
function undoFinish(s, participantId) {
  if (modeOf(s) === 'race') {
    const sp = s.race.splits && s.race.splits[participantId];
    if (!sp || !sp.length) return fail('Keine Zieldurchfahrt zum Zurücknehmen.');
    sp.pop();
    const i = s.race.log.lastIndexOf(participantId);
    if (i >= 0) s.race.log.splice(i, 1);
    return { ok: true, participant: findP(s, participantId), lap: sp.length };
  }
  const round = s.race.rounds[s.race.rounds.length - 1];
  if (!round || round.finishes[participantId] === undefined) return fail('Dieser Zieleinlauf ist nicht in der aktuellen Runde.');
  delete round.finishes[participantId];
  round.order = round.order.filter(x => x !== participantId);
  return { ok: true, participant: findP(s, participantId) };
}

function setLapTime(s, id, r, sec) {
  if (modeOf(s) === 'race') return setRaceLap(s, id, r, sec);
  const round = s.race.rounds[r];
  if (!round) return fail('Diese Runde wurde noch nicht gestartet.');
  if (!findP(s, id)) return fail('Unbekannter Teilnehmer.');
  if (isElim(s)) {
    if (!elimTrack(s).infos[r].active.includes(id)) return fail('Teilnehmer war in dieser Runde nicht mehr im Rennen.');
  } else if (isDnfIn(s.race, id, r)) return fail('Teilnehmer ist in dieser Runde nicht mitgelaufen.');
  if (sec == null) {
    delete round.finishes[id];
    round.order = round.order.filter(x => x !== id);
    return { ok: true };
  }
  if (!(sec > 0)) return fail('Ungültige Zeit.');
  round.finishes[id] = sec * 1000;
  return { ok: true };
}

/*
  „Fertig“ (on = true): Teilnehmer wird ab der laufenden Runde nicht mehr erwartet
    (war er in der laufenden Runde schon im Ziel, ab der nächsten).
  „Weiterlaufen“ (on = false): steigt ab der nächsten Runde, die gestartet wird, wieder ein.
    Die ausgelassenen Runden werden als Pause gespeichert, der Teilnehmer ist danach außer Wertung.
  mode 'undo': „Fertig“ war ein Versehen – zurück in die Runde, in der es gesetzt wurde (nur ohne Zeit darin).
*/
function setDnf(s, id, on, mode = 'rejoin') {
  if (!findP(s, id)) return fail('Unbekannter Teilnehmer.');
  if (modeOf(s) !== 'pizza') return setGiveUp(s, id, on);
  const race = s.race;
  race.skip = race.skip || {};
  const st = raceStatus(s);
  const L = s.settings.laps;

  if (on) {
    if (race.dnf[id] !== undefined) return fail('Ist bereits auf „Fertig“ gesetzt.');
    if (st.phase === 'finished') return fail('Das Rennen ist bereits beendet.');
    let r = st.phase === 'running' ? st.r : race.rounds.length;
    if (st.phase === 'running' && race.rounds[r].finishes[id] !== undefined) r++;
    if (r >= L) return fail('Hat bereits alle Runden beendet.');
    race.dnf[id] = r;
    return { ok: true, round: r };
  }

  const from = race.dnf[id];
  if (from === undefined) return fail('Ist nicht auf „Fertig“ gesetzt.');
  const lastIdx = race.rounds.length - 1;

  if (mode === 'undo') {
    const round = race.rounds[from];
    if (from !== lastIdx || !round || round.finishes[id] !== undefined) return fail('Das geht nur in der Runde, in der „Fertig“ gesetzt wurde.');
    delete race.dnf[id];
    return { ok: true, round: from, undo: true };
  }

  const rejoin = st.phase === 'running' ? st.r + 1 : race.rounds.length;
  if (rejoin <= from) { delete race.dnf[id]; return { ok: true, round: from }; } // noch keine Runde verpasst
  if (rejoin >= L) return fail('Es ist keine Runde mehr übrig.');
  const list = race.skip[id] || [];
  for (let r = from; r < rejoin; r++) if (!list.includes(r)) list.push(r);
  race.skip[id] = list;
  delete race.dnf[id];
  return { ok: true, round: rejoin };
}

// Kann „Fertig“ noch als Versehen zurückgenommen werden (zurück in die Runde, in der es gesetzt wurde)?
function canUndoDnf(s, id) {
  if (modeOf(s) !== 'pizza') return canUndoGiveUp(s, id);
  const from = s.race.dnf[id];
  const round = s.race.rounds[from];
  return from !== undefined && from === s.race.rounds.length - 1 && !!round && round.finishes[id] === undefined;
}

// Nur zum Testen: füllt 3 Runden mit Zufallszeiten
function simulateDemo(s, rounds = 3, now = Date.now()) {
  if (s.race.rounds.length || s.race.start) return fail('Nur vor dem Rennen möglich.');
  if (!s.participants.length) return fail('Keine Teilnehmer angelegt.');
  if (modeOf(s) !== 'pizza') return simulateModeDemo(s, rounds, now);
  const n = Math.min(rounds, s.settings.laps);
  const lap = {};
  s.participants.forEach(p => { lap[p.id] = (255 + Math.random() * 90) * s.settings.distanceKm; });
  let t = now - n * 20 * 60000;
  for (let r = 0; r < n; r++) {
    const round = { start: t, finishes: {}, order: [] };
    s.participants.forEach(p => {
      if (r > 0) lap[p.id] *= 0.94 + Math.random() * 0.09;
      round.finishes[p.id] = Math.round(lap[p.id] * 1000);
    });
    round.order = Object.keys(round.finishes).sort((a, b) => round.finishes[a] - round.finishes[b]);
    s.race.rounds.push(round);
    t += 20 * 60000;
  }
  return { ok: true };
}

/*
  Laufrichtung: Ungerade Startnummer läuft Runde 1 im Uhrzeigersinn, gerade dagegen.
  Nach jeder Runde wird getauscht. Maßgeblich ist die Startnummer aus Race Control.
*/
function direction(p, r) {
  const n = parseInt(p && p.bib, 10);
  if (isNaN(n)) return null;
  const odd = Math.abs(n) % 2 === 1;
  return odd === (r % 2 === 0) ? 'cw' : 'ccw';
}

// In welcher Rundenspalte zeigt das Leaderboard die Laufrichtung? (die als Nächstes gestartete Runde)
function directionIndex(st, L) {
  if (st.phase === 'ready') return 0;
  if (st.phase === 'break') return st.next;
  if (st.phase === 'running') return st.r + 1 < L ? st.r + 1 : -1;
  return -1;
}

/*
  Scanner-Codes (QR auf Armband/Karte):
    PP + Startnummer   z. B. PP07  → Teilnehmer mit Startnummer 7
    PAP + ID           z. B. PAP003 → Teilnehmer mit dieser internen ID
    PPSTART            → nächste Runde starten (Karte für die Rennleitung)
  Nur Buchstaben und Ziffern ohne Y/Z, damit es auch bei falscher Tastaturbelegung des Scanners klappt.
*/
function parseScan(raw) {
  const c = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (c === 'PPSTART') return { type: 'start' };
  let m = /^PAP(\d{3,})$/.exec(c);
  if (m) return { type: 'id', id: c };
  m = /^PP(\d{1,4})$/.exec(c);
  if (m) return { type: 'bib', bib: parseInt(m[1], 10) };
  return null;
}

function findByBib(s, n) {
  return s.participants.find(p => parseInt(p.bib, 10) === n);
}

function nextBib(s) {
  const nums = s.participants.map(p => parseInt(p.bib, 10)).filter(n => !isNaN(n));
  return String(nums.length ? Math.max(...nums) + 1 : 1);
}

/*
  Präzisionswertung (zweite Wertung): Wer kann seine Pace am besten einschätzen?
  1. Weniger Regelverstöße (Runde nicht schneller als die vorherige) liegen vorne.
  2. Bei gleicher Anzahl: kleinste Differenz zwischen Runde 1 und der letzten gewerteten Runde.
  Bewusst ohne Strafzeiten: Die hängen vom langsamsten Läufer ab, nicht von der eigenen Präzision.
*/
function computePrecision(s, S = computeStandings(s)) {
  const C = S.completed;
  const list = S.rows.map(row => {
    const first = row.laps[0], last = C ? row.laps[C - 1] : null;
    if (row.status !== 'ranked' || C < 2 || !first || first.sec == null || !last || last.sec == null) return { row, eligible: false, rank: null };
    let violations = 0;
    for (let i = 1; i < C; i++) if (row.laps[i] && row.laps[i].check === 'bad') violations++;
    return { row, eligible: true, violations, diff: Math.abs(first.sec - last.sec), first: first.sec, last: last.sec, lastIdx: C - 1, rank: null };
  });
  const el = list.filter(e => e.eligible);
  const better = (a, b) => a.violations < b.violations || (a.violations === b.violations && a.diff < b.diff);
  el.forEach(e => { e.rank = 1 + el.filter(o => better(o, e)).length; });
  list.sort((a, b) => (b.eligible - a.eligible) || ((a.rank ?? 0) - (b.rank ?? 0)) || (a.row.dnf - b.row.dnf) || byBib(a.row.p, b.row.p));
  return { list, completed: C, byId: Object.fromEntries(list.map(e => [e.row.p.id, e])) };
}

// Platzierungspfeile: Platz nach der letzten gewerteten Runde im Vergleich zur Runde davor
function stateAfterRounds(s, n) {
  const dnf = Object.fromEntries(Object.entries(s.race.dnf).filter(([, d]) => d < n));
  const skip = Object.fromEntries(Object.entries(s.race.skip || {}).map(([id, l]) => [id, l.filter(r => r < n)]));
  return { ...s, race: { ...s.race, rounds: s.race.rounds.slice(0, n), dnf, skip } };
}

function rankMoves(s, S = computeStandings(s), P = computePrecision(s, S)) {
  const C = S.completed, main = {}, prec = {};
  if (C >= 2) {
    const before = computeStandings(stateAfterRounds(s, C - 1));
    const old = Object.fromEntries(before.rows.map(r => [r.p.id, r.rank]));
    S.rows.forEach(r => { if (r.rank && old[r.p.id]) main[r.p.id] = old[r.p.id] - r.rank; });
  }
  if (C >= 3) {
    const before = computePrecision(stateAfterRounds(s, C - 1));
    P.list.forEach(e => { const o = before.byId[e.row.p.id]; if (e.rank && o && o.rank) prec[e.row.p.id] = o.rank - e.rank; });
  }
  return { main, prec };
}

function fmtMove(d) {
  if (!d) return '';
  return d > 0 ? `<span class="mv up">▲${d}</span>` : `<span class="mv down">▼${-d}</span>`;
}

/* ---------------------------------------------------------------
   2b. Spielmodi: Normales Rennen, Last One Standing, Pace Race
   --------------------------------------------------------------- */

const MODES = {
  pizza: { name: 'Pace & Pizza', desc: 'Alle starten jede Runde gemeinsam. Jede Runde muss schneller sein als die eigene Runde davor, sonst gibt es eine Strafe. Kleinste Gesamtzeit gewinnt.' },
  race: { name: 'Normales Rennen', desc: 'Ein gemeinsamer Start, alle Runden am Stück. Bei jeder Zieldurchfahrt antippen oder scannen. Wer alle Runden zuerst schafft, gewinnt.' },
  los: { name: 'Last One Standing', desc: 'Start im festen Takt. Wer nicht vor dem nächsten Start zurück ist, scheidet aus. Wer zuletzt übrig ist, gewinnt.' },
  pace: { name: 'Pace Race', desc: 'Wie Last One Standing, aber das Zeitlimit wird jede Runde kürzer – bis nur noch eine Person übrig ist.' }
};
const MIN_LIMIT = 60; // kürzestes Zeitlimit einer Runde in Sekunden

function modeOf(s) {
  const m = s && s.settings && s.settings.mode;
  return MODES[m] ? m : 'pizza';
}
function isElim(s) { const m = modeOf(s); return m === 'los' || m === 'pace'; }
function hasStarted(s) { return s.race.rounds.length > 0 || !!s.race.start; }

// Zeitlimit für Runde r (0-basiert). Pace Race: jede Runde um limitStep kürzer.
function limitFor(s, r) {
  const base = s.settings.limitSec > 0 ? s.settings.limitSec : 900;
  const step = modeOf(s) === 'pace' ? (s.settings.limitStep > 0 ? s.settings.limitStep : 0) : 0;
  return Math.max(MIN_LIMIT, base - r * step);
}
// Nächste Runde automatisch beim Zielschluss starten (Takt)?
function autoStartOn(s) { return isElim(s) && s.settings.autoStart !== false; }

function setMode(s, m) {
  if (!MODES[m]) return fail('Unbekannter Modus.');
  if (hasStarted(s)) return fail('Der Modus lässt sich erst nach „Event zurücksetzen“ ändern.');
  s.settings.mode = m;
  if (m === 'los') s.settings.autoStart = true;
  if (m === 'pace') s.settings.autoStart = false;
  return { ok: true };
}

// Rennen von Hand beenden (z. B. Zeit ist um, oder mehrere sind gleich stark)
function endRace(s) {
  if (modeOf(s) === 'pizza') return fail('Nicht in diesem Modus.');
  const st = raceStatus(s);
  if (st.phase === 'ready') return fail('Das Rennen wurde noch nicht gestartet.');
  if (st.phase === 'finished') return fail('Das Rennen ist bereits beendet.');
  if (isElim(s) && st.phase === 'running') st.info.round.closed = true; // Zielschluss sofort
  s.race.ended = true;
  return { ok: true };
}

/* ---- Normales Rennen ---- */

function raceSplits(s, id) { return (s.race.splits && s.race.splits[id]) || []; }

function raceStatusRace(s) {
  if (!s.race.start) return { phase: 'ready', next: 0 };
  const L = s.settings.laps;
  const active = s.participants.map(p => p.id).filter(id => s.race.dnf[id] === undefined);
  const finished = active.filter(id => raceSplits(s, id).length >= L);
  const info = { round: { start: s.race.start, finishes: {}, order: s.race.log || [] }, active, finished, complete: finished.length === active.length };
  if (s.race.ended || info.complete) return { phase: 'finished', r: 0, info };
  return { phase: 'running', r: 0, info };
}

function lapRunner(s, p, now) {
  const st = raceStatusRace(s);
  if (st.phase === 'ready') return fail('Das Rennen ist noch nicht gestartet.');
  if (st.phase === 'finished') return fail('Das Rennen ist beendet.');
  if (s.race.dnf[p.id] !== undefined) return fail(p.name + ' hat aufgegeben.');
  const L = s.settings.laps;
  s.race.splits = s.race.splits || {};
  s.race.log = s.race.log || [];
  const sp = (s.race.splits[p.id] = s.race.splits[p.id] || []);
  if (sp.length >= L) return fail(p.name + ' ist bereits im Ziel.');
  const ms = now - s.race.start;
  const prev = sp.length ? sp[sp.length - 1] : 0;
  if (ms <= prev) return fail('Ungültige Zeit.');
  sp.push(ms);
  s.race.log.push(p.id);
  return { ok: true, participant: p, round: sp.length - 1, sec: toSec(ms) - toSec(prev), cum: toSec(ms), finished: sp.length >= L };
}

// Korrektur: Rundenzeit i ändern (spätere Durchfahrten verschieben sich mit) oder eine fehlende Runde am Ende nachtragen
function setRaceLap(s, id, i, sec) {
  if (!s.race.start) return fail('Das Rennen wurde noch nicht gestartet.');
  if (!findP(s, id)) return fail('Unbekannter Teilnehmer.');
  s.race.splits = s.race.splits || {};
  const sp = (s.race.splits[id] = s.race.splits[id] || []);
  if (sec == null) {
    if (i !== sp.length - 1) return fail('Nur die letzte gelaufene Runde kann gelöscht werden.');
    return undoFinish(s, id);
  }
  if (!(sec > 0)) return fail('Ungültige Zeit.');
  if (i > sp.length || i >= s.settings.laps) return fail('Bitte die Runden der Reihe nach eintragen.');
  const prevMs = i ? sp[i - 1] : 0;
  if (i === sp.length) { sp.push((toSec(prevMs) + sec) * 1000); return { ok: true }; }
  const delta = (sec - (toSec(sp[i]) - toSec(prevMs))) * 1000;
  for (let k = i; k < sp.length; k++) sp[k] += delta;
  return { ok: true };
}

function computeRaceStandings(s) {
  const L = s.settings.laps, km = s.settings.distanceKm;
  const rows = s.participants.map(p => {
    const sp = raceSplits(s, p.id);
    const laps = [];
    let prev = 0;
    for (let i = 0; i < sp.length && i < L; i++) {
      const cum = toSec(sp[i]), sec = cum - prev;
      laps.push({ state: 'final', sec, cum, pace: fmtPace(sec, km) });
      prev = cum;
    }
    const done = laps.length;
    const quit = s.race.dnf[p.id] !== undefined;
    const okLaps = laps.map(l => l.sec);
    return {
      p, laps, done, total: done ? laps[done - 1].cum : 0, finished: done >= L,
      status: quit ? 'out' : 'ranked', dnf: quit, aw: false, rank: null, gap: 0, penaltySum: 0,
      best: okLaps.length ? Math.min(...okLaps) : null
    };
  });
  // Reihenfolge = Position im Rennen: mehr Runden vorne, bei gleich vielen zählt, wer die Runde früher beendet hat
  const better = (a, b) => a.done > b.done || (a.done === b.done && a.total < b.total);
  rows.sort((a, b) => (a.dnf - b.dnf) || (b.done - a.done) || (a.total - b.total) || byBib(a.p, b.p));
  const ranked = rows.filter(r => !r.dnf && r.done > 0);
  ranked.forEach(r => { r.rank = 1 + ranked.filter(o => better(o, r)).length; });
  const leader = ranked.find(r => r.finished);
  ranked.forEach(r => { if (leader && r.finished) r.gap = r.total - leader.total; });
  return { rows, completed: Math.max(0, ...rows.map(r => r.done)), mode: 'race' };
}

/* ---- Last One Standing & Pace Race ---- */

// Geht alle Runden durch: wer war in Runde r dabei, wer hat es im Limit geschafft, wer ist wann ausgeschieden?
function elimTrack(s) {
  const ids = s.participants.map(p => p.id);
  const out = {}; // ID → { r: Runde, reason: 'time' | 'quit' }
  const infos = s.race.rounds.map((round, r) => {
    ids.forEach(id => { const q = s.race.dnf[id]; if (!out[id] && q !== undefined && q <= r) out[id] = { r: q, reason: 'quit' }; });
    const active = ids.filter(id => !out[id]);
    const limit = round.limit || limitFor(s, r);
    const finished = active.filter(id => round.finishes[id] !== undefined);
    const survivors = finished.filter(id => toSec(round.finishes[id]) <= limit);
    const complete = !!round.closed || finished.length === active.length;
    if (complete) active.forEach(id => { if (!survivors.includes(id)) out[id] = { r, reason: 'time' }; });
    return { round, r, limit, active, finished, survivors, complete, cutoffAt: round.start + limit * 1000 };
  });
  // aufgegeben für eine Runde, die noch nicht gestartet ist
  ids.forEach(id => { const q = s.race.dnf[id]; if (!out[id] && q !== undefined) out[id] = { r: q, reason: 'quit' }; });
  return { infos, out };
}

function raceStatusElim(s, T = elimTrack(s)) {
  const n = s.race.rounds.length;
  if (!n) return { phase: 'ready', next: 0, nextLimit: limitFor(s, 0) };
  const info = T.infos[n - 1];
  if (s.race.ended) return { phase: 'finished', r: n - 1, info };
  if (!info.complete) return { phase: 'running', r: n - 1, info, nextAt: autoStartOn(s) ? info.cutoffAt : null };
  // Weiter geht es nur, solange mindestens zwei übrig sind (wer für die nächste Runde aufgegeben hat, zählt nicht)
  const cont = info.survivors.filter(id => !(s.race.dnf[id] !== undefined && s.race.dnf[id] <= n));
  if (cont.length <= 1) return { phase: 'finished', r: n - 1, info };
  return { phase: 'break', r: n - 1, next: n, info, nextLimit: limitFor(s, n), nextAt: autoStartOn(s) ? info.cutoffAt : null };
}

function computeElimStandings(s) {
  const T = elimTrack(s), km = s.settings.distanceKm;
  const rows = s.participants.map(p => {
    const id = p.id;
    const laps = T.infos.map(info => {
      if (!info.active.includes(id)) {
        const o = T.out[id];
        return o && o.reason === 'quit' && o.r === info.r ? { state: 'stopped' } : null;
      }
      const ms = info.round.finishes[id];
      if (ms === undefined) return info.complete ? { state: 'late' } : { state: 'waiting' };
      const sec = toSec(ms);
      if (sec > info.limit) return { state: 'late', sec, pace: fmtPace(sec, km) };
      return { state: info.complete ? 'final' : 'provisional', ok: true, sec, pace: fmtPace(sec, km), buffer: info.limit - sec, limit: info.limit };
    });
    const okLaps = laps.filter((l, r) => l && l.ok && T.infos[r].complete).map(l => l.sec);
    const out = T.out[id] || null;
    return {
      p, laps, out, done: okLaps.length, total: okLaps.reduce((a, b) => a + b, 0),
      best: okLaps.length ? Math.min(...okLaps) : null,
      status: out ? 'out' : 'ranked', dnf: !!out, aw: false, rank: null, gap: 0, penaltySum: 0,
      outKey: out ? out.r : Infinity
    };
  });
  // Mehr geschaffte Runden vorne; bei gleich vielen: wer länger dabei war, dann die kleinere Gesamtzeit
  const better = (a, b) => a.done > b.done || (a.done === b.done && (a.outKey > b.outKey || (a.outKey === b.outKey && a.total < b.total)));
  rows.sort((a, b) => (b.done - a.done) || (b.outKey - a.outKey) || (a.total - b.total) || byBib(a.p, b.p));
  const completed = T.infos.filter(i => i.complete).length;
  if (completed) rows.forEach(r => { r.rank = 1 + rows.filter(o => better(o, r)).length; });
  return { rows, infos: T.infos, out: T.out, completed, mode: modeOf(s) };
}

/* ---- Aufgeben (Normales Rennen, Last One Standing, Pace Race) ---- */

function setGiveUp(s, id, on) {
  const race = s.race;
  const st = raceStatus(s);
  if (on) {
    if (race.dnf[id] !== undefined) return fail('Hat bereits aufgegeben.');
    if (st.phase === 'finished') return fail('Das Rennen ist bereits beendet.');
    if (modeOf(s) === 'race') {
      const done = raceSplits(s, id).length;
      if (race.start && done >= s.settings.laps) return fail('Ist bereits im Ziel.');
      race.dnf[id] = done;
      return { ok: true, round: done };
    }
    if (elimTrack(s).out[id]) return fail('Ist bereits ausgeschieden.');
    let r = st.phase === 'running' ? st.r : race.rounds.length;
    if (st.phase === 'running' && race.rounds[r].finishes[id] !== undefined) r++;
    race.dnf[id] = r;
    return { ok: true, round: r };
  }
  if (race.dnf[id] === undefined) return fail('Hat nicht aufgegeben.');
  if (!canUndoGiveUp(s, id)) return fail('Das lässt sich nicht mehr zurücknehmen.');
  const r = race.dnf[id];
  delete race.dnf[id];
  return { ok: true, round: r, undo: true };
}

function canUndoGiveUp(s, id) {
  const d = s.race.dnf[id];
  if (d === undefined || s.race.ended) return false;
  if (modeOf(s) === 'race') return true;
  const n = s.race.rounds.length;
  if (d >= n) return true; // diese Runde wurde noch nicht gestartet
  const last = elimTrack(s).infos[n - 1];
  return d === n - 1 && !last.complete;
}

// Testdaten für die neuen Modi
function simulateModeDemo(s, rounds, now) {
  const km = s.settings.distanceKm;
  const pace = {};
  s.participants.forEach(p => { pace[p.id] = (255 + Math.random() * 90) * km; });
  if (modeOf(s) === 'race') {
    const L = s.settings.laps;
    const n = Math.max(1, Math.min(rounds, L - 1));
    s.race.start = now - (n * 350 * km + 30) * 1000;
    s.race.splits = {}; s.race.log = [];
    const events = [];
    s.participants.forEach(p => {
      let cum = 0;
      for (let i = 0; i < n; i++) { cum += pace[p.id] * (0.95 + Math.random() * 0.1) * 1000; events.push([Math.round(cum), p.id]); }
    });
    events.sort((a, b) => a[0] - b[0]).forEach(([ms, id]) => { (s.race.splits[id] = s.race.splits[id] || []).push(ms); s.race.log.push(id); });
    return { ok: true };
  }
  // abgeschlossene Runden direkt hintereinander, die letzte läuft gerade (gut 60 % der Zeit sind um)
  const lims = [];
  for (let r = 0; r < rounds; r++) lims.push(limitFor(s, r));
  let start = now - lims[rounds - 1] * 600 - lims.slice(0, rounds - 1).reduce((a, b) => a + b, 0) * 1000;
  for (let r = 0; r < rounds; r++) {
    const st = raceStatusElim(s);
    if (st.phase === 'finished') break;
    const active = r === 0 ? s.participants.map(p => p.id) : st.info.survivors;
    const last = r === rounds - 1;
    const round = { start, finishes: {}, order: [], limit: lims[r], closed: !last };
    if (!last) active.forEach(id => {
      const sec = lims[r] * (0.72 + Math.random() * 0.33);
      if (sec <= lims[r]) round.finishes[id] = Math.round(sec * 1000);
    });
    round.order = Object.keys(round.finishes).sort((a, b) => round.finishes[a] - round.finishes[b]);
    s.race.rounds.push(round);
    start += lims[r] * 1000;
  }
  return { ok: true };
}

// Wertung passend zum Spielmodus
function standingsFor(s) {
  const m = modeOf(s);
  if (m === 'race') return computeRaceStandings(s);
  if (m === 'los' || m === 'pace') return computeElimStandings(s);
  return computeStandings(s);
}

function buildModeCsv(s) {
  const m = modeOf(s), S = standingsFor(s), L = m === 'race' ? s.settings.laps : s.race.rounds.length;
  const cell = v => { v = String(v ?? ''); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const head = ['Platz', 'Name', 'Startnummer', 'Runden geschafft'];
  if (m !== 'race') head.push('Ausgeschieden in Runde', 'Grund');
  for (let i = 1; i <= L; i++) head.push(`Runde ${i} Zeit`, `Runde ${i} Pace`);
  head.push('Schnellste Runde', 'Gesamtzeit');
  const lines = [[MODES[m].name], head];
  S.rows.forEach(row => {
    const line = [row.rank ?? (row.dnf ? 'Aufgegeben' : ''), row.p.name, row.p.bib, row.done];
    if (m !== 'race') line.push(row.out ? row.out.r + 1 : '', row.out ? (row.out.reason === 'quit' ? 'aufgegeben' : 'Zeitlimit') : '');
    for (let i = 0; i < L; i++) {
      const lap = row.laps[i];
      if (lap && lap.sec != null) line.push(fmtTime(lap.sec) + (lap.state === 'late' ? ' (zu spät)' : ''), lap.pace || '');
      else line.push(lap && lap.state === 'stopped' ? 'aufgegeben' : lap && lap.state === 'late' ? 'nicht im Ziel' : '', '');
    }
    line.push(row.best != null ? fmtTime(row.best) : '', row.done ? fmtTime(row.total) : '');
    lines.push(line);
  });
  return '﻿' + lines.map(l => l.map(cell).join(';')).join('\r\n');
}

function buildCsv(s) {
  if (modeOf(s) !== 'pizza') return buildModeCsv(s);
  const S = computeStandings(s);
  const P = computePrecision(s, S);
  const { rows } = S;
  const L = s.settings.laps;
  const cell = v => { v = String(v ?? ''); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const head = ['Platz', 'Name'];
  for (let i = 1; i <= L; i++) head.push(`Runde ${i} Zeit`, `Runde ${i} Pace`);
  head.push('Strafen', 'Gesamtzeit', 'Präzision Platz', 'Präzision Verstöße', 'Präzision Differenz R1–letzte Runde');
  const lines = [head];
  rows.forEach(row => {
    const line = [row.dnf ? 'Fertig' : row.aw ? 'a. W.' : (row.rank ?? ''), row.p.name];
    for (let i = 0; i < L; i++) {
      const lap = row.laps[i];
      if (lap && lap.sec != null) line.push(fmtTime(lap.sec), lap.pace);
      else line.push(lap && lap.state === 'pause' ? 'Pause' : lap && lap.state === 'stopped' ? 'Fertig' : '', '');
    }
    line.push(fmtTime(row.penaltySum), fmtTime(row.total));
    const pr = P.byId[row.p.id];
    if (pr && pr.eligible) line.push(pr.rank, pr.violations, fmtTime(pr.diff)); else line.push('', '', '');
    lines.push(line);
  });
  return '﻿' + lines.map(l => l.map(cell).join(';')).join('\r\n');
}

function isValidState(d) {
  return d && d.schema === SCHEMA && d.settings && Array.isArray(d.participants) &&
    d.race && Array.isArray(d.race.rounds) && typeof d.race.dnf === 'object';
}

/* ---------------------------------------------------------------
   4. Speicherung
   --------------------------------------------------------------- */

let state;
let saveError = false;

function loadState() {
  try {
    const d = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (isValidState(d)) return d;
  } catch (e) { console.error(e); }
  return defaultState();
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    saveError = false;
  } catch (e) {
    console.error(e);
    saveError = true;
  }
  const el = document.getElementById('save-error');
  if (el) el.hidden = !saveError;
}

/* ---------------------------------------------------------------
   5. Oberfläche
   --------------------------------------------------------------- */

const $ = (sel, root = document) => root.querySelector(sel);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let view = 'board';
let correctionMode = false;
let sheet = null; // { type: 'detail', id } | { type: 'reset' }
let wakeLock = null;
let toastTimer = null;
let theme = 'dark';
let ranking = 'main'; // 'main' = Gesamtwertung, 'precision' = Präzisionswertung

// Sonnenmodus: helle Farben mit maximalem Kontrast für direktes Sonnenlicht
function applyTheme() {
  if (theme === 'sun') document.documentElement.setAttribute('data-theme', 'sun');
  else document.documentElement.removeAttribute('data-theme');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'sun' ? '#ffffff' : '#0b0b0c');
}

/* Zentrale Eingabe für Zieleinläufe – heute per Antippen, später per QR-Scanner. */
async function recordFinish(participantId, source = 'tap', now = Date.now()) {
  // Zeit wird im Moment des Antippens/Scannens festgehalten – auch wenn danach noch nachgefragt wird.
  const id = String(participantId || '').trim().toUpperCase();
  const m = modeOf(state);
  if (m === 'race') return recordLap(id, source, now);
  const st = raceStatus(state);
  const p = findP(state, id);
  if (st.phase === 'running' && p && st.info.round.finishes[id] === undefined && st.info.active.includes(id)) {
    const elapsed = toSec(now - st.info.round.start);
    if (source === 'scan' && elapsed < EARLY_SCAN_SEC) {
      return fail(`${p.name}: zu früh – erst ${fmtTime(elapsed)} seit dem Start`);
    }
    if (source !== 'scan' && elapsed < EARLY_TAP_SEC) {
      const ok = await askConfirm(`${p.name} wirklich im Ziel?`,
        `Seit dem Start sind erst ${fmtTime(elapsed)} vergangen. Das ist meist ein Versehen. Bei „Ja, erfassen“ zählt die Zeit vom Moment des Antippens.`,
        'Ja, erfassen');
      if (!ok) return fail('abgebrochen');
    }
  }
  const res = finishRunner(state, id, now);
  if (!res.ok) {
    if (source !== 'scan') toast(res.msg, true);
    return res;
  }
  commit();
  const complete = raceStatus(state).phase !== 'running';
  let extra = '';
  if (m === 'pizza') {
    const lapNow = (computeStandings(state).rows.find(r => r.p.id === id) || { laps: [] }).laps[res.round];
    playSound(lapNow && lapNow.check === 'bad' ? 'trompete' : 'kasse');
  } else {
    playSound('kasse');
    extra = ` · Puffer ${fmtTime(st.info.limit - res.sec)}`;
  }
  if (source === 'scan') {
    scanFeedback('ok', `${bibLabel(res.participant)} · ${res.participant.name}`, `Runde ${res.round + 1} · ${fmtTime(res.sec)} ✓${extra}${complete ? ' · RUNDE VOLLSTÄNDIG' : ''}`);
  } else {
    toast(`${res.participant.name} · Runde ${res.round + 1} · ${fmtTime(res.sec)}${extra}${complete ? ' — RUNDE VOLLSTÄNDIG' : ''}`);
  }
  return res;
}

// Normales Rennen: jede Zieldurchfahrt zählt eine Runde
async function recordLap(id, source, now) {
  const p = findP(state, id);
  const st = raceStatus(state);
  if (st.phase === 'running' && p && state.race.dnf[id] === undefined) {
    const sp = raceSplits(state, id);
    const since = toSec(now - state.race.start) - (sp.length ? toSec(sp[sp.length - 1]) : 0);
    if (sp.length < state.settings.laps) {
      if (source === 'scan' && since < EARLY_SCAN_SEC) return fail(`${p.name}: zu früh – Runde erst ${fmtTime(since)} alt`);
      if (source !== 'scan' && since < EARLY_TAP_SEC) {
        const ok = await askConfirm(`${p.name}: wirklich eine Runde?`,
          `Die letzte Zieldurchfahrt ist erst ${fmtTime(since)} her. Das ist meist ein Versehen. Bei „Ja, zählen“ zählt die Zeit vom Moment des Antippens.`, 'Ja, zählen');
        if (!ok) return fail('abgebrochen');
      }
    }
  }
  const res = finishRunner(state, id, now);
  if (!res.ok) { if (source !== 'scan') toast(res.msg, true); return res; }
  const L = state.settings.laps;
  // Glocke, wenn die führende Person in die letzte Runde geht
  const leaderLast = L > 1 && res.round === L - 2 && !Object.values(state.race.splits).some((sp, i) => sp.length >= L - 1 && Object.keys(state.race.splits)[i] !== id);
  commit();
  playSound('kasse');
  if (leaderLast) setTimeout(() => playSound('glocke'), 700);
  const text = res.finished ? `IM ZIEL · ${fmtTime(res.cum)}` : `Runde ${res.round + 1}/${L} · ${fmtTime(res.sec)}${res.round === L - 2 ? ' · letzte Runde!' : ''}`;
  if (source === 'scan') scanFeedback('ok', `${bibLabel(res.participant)} · ${res.participant.name}`, text);
  else toast(`${res.participant.name} · ${text}`);
  return res;
}
if (typeof window !== 'undefined') {
  window.recordFinish = recordFinish;
  window.PacePizza = { recordFinish, version: VERSION };
}

/* ---------- Töne (werden live erzeugt, keine Sounddateien – funktioniert offline) ----------
   kasse()     Zieleinlauf, schneller als vorher (oder Runde 1): „Kling-Kling“ wie eine alte Registrierkasse
   trompete()  Zieleinlauf, aber nicht schneller: traurige Posaune „wah-wah-wah-waaah“
   horn()      Rundenstart: tiefes Schiffshorn „TUUUUT“
   bonk()      Scanner-Code nicht gültig (unbekannt, zu früh, schon erfasst)
*/
const SOUNDS = {
  kasse(ctx, out, t) {
    // mechanisches Klacken der Schublade
    const len = 0.05, buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const noise = ctx.createBufferSource(); noise.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 1.2;
    const ng = ctx.createGain(); ng.gain.value = 0.55;
    noise.connect(bp).connect(ng).connect(out); noise.start(t);
    // zwei helle Glockenschläge „kling – kling“
    [[t + 0.06, 1760], [t + 0.2, 2349]].forEach(([at, f]) => bell(ctx, out, at, f));
  },
  trompete(ctx, out, t) {
    const notes = [[311, 0.3], [294, 0.3], [277, 0.3], [262, 1.2]]; // Es – D – Des – C
    let at = t;
    notes.forEach(([f, dur], i) => {
      const last = i === notes.length - 1;
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 6;
      // „Wah“: Dämpfer öffnen und schließen
      lp.frequency.setValueAtTime(350, at);
      lp.frequency.linearRampToValueAtTime(1500, at + Math.min(0.12, dur * 0.4));
      lp.frequency.linearRampToValueAtTime(600, at + dur);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.3, at + 0.04);
      g.gain.setValueAtTime(0.3, at + dur * 0.75);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      [0, 4].forEach(det => {
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(f, at); o.detune.value = det;
        if (last) {
          o.frequency.linearRampToValueAtTime(f * 0.94, at + dur); // traurig nach unten ziehen
          const lfo = ctx.createOscillator(), lg = ctx.createGain();
          lfo.frequency.value = 5.5; lg.gain.value = 7; lfo.connect(lg).connect(o.frequency);
          lfo.start(at + 0.25); lfo.stop(at + dur);
        }
        o.connect(lp); o.start(at); o.stop(at + dur + 0.02);
      });
      lp.connect(g).connect(out);
      at += dur + 0.04;
    });
  },
  horn(ctx, out, t) {
    shipHorn(ctx, out, t, 1.8);
  },
  // Startsignal nach dem Countdown: Schiffshorn – die Zeit startet mit dem Beginn des Tons
  go(ctx, out, t) {
    shipHorn(ctx, out, t, 1.8);
  },
  // Countdown-Piep (3 – 2 – 1)
  piep(ctx, out, t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.7, t + 0.01);
    g.gain.setValueAtTime(0.7, t + 0.13);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.2);
  },
  // nur zum Probehören: kompletter Countdown
  countdown(ctx, out, t) {
    [0, 1, 2].forEach(i => SOUNDS.piep(ctx, out, t + i));
    SOUNDS.go(ctx, out, t + 3);
  },
  // Glocke zur letzten Runde, wie in der Leichtathletik
  glocke(ctx, out, t) {
    for (let i = 0; i < 8; i++) bell(ctx, out, t + i * 0.19, i % 2 ? 1245 : 1319, 0.75);
  },
  // Pizza-Finale: kurze Tarantella mit Akkordeon-Klang (eigene Melodie)
  finale(ctx, out, t) {
    const E = 0.13; // Achtelnote
    const m = n => 440 * Math.pow(2, (n - 69) / 12);
    const melody = [76, 81, 84, 83, 81, 80,  81, 76, 72, 76, 81, 84,  86, 84, 83, 81, 80, 77,  76, 80, 83];
    const bass = [[45, 0], [40, 3], [45, 6], [40, 9], [38, 12], [40, 15], [40, 18]];
    melody.forEach((n, i) => accordion(ctx, out, t + i * E, m(n), E * 0.92, 0.15));
    const end = t + melody.length * E;
    [69, 72, 76, 81].forEach(n => accordion(ctx, out, end, m(n), 0.9, 0.1));           // Schlussakkord a-Moll
    bass.forEach(([n, step]) => accordion(ctx, out, t + step * E, m(n), E * 1.4, 0.22, true));
    accordion(ctx, out, end, m(45), 0.9, 0.22, true);
  },
  bonk(ctx, out, t) {
    [[220, 0], [165, 0.13]].forEach(([f, off]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + off);
      g.gain.exponentialRampToValueAtTime(0.4, t + off + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + off + 0.12);
      o.connect(g).connect(out); o.start(t + off); o.stop(t + off + 0.13);
    });
  }
};

// Tiefes Schiffshorn: zwei leicht verstimmte tiefe Töne (Schwebung) plus Oktave und Quinte,
// damit es auch über kleine iPad-Lautsprecher kräftig klingt
function shipHorn(ctx, out, t, dur) {
  const shaper = ctx.createWaveShaper(); shaper.curve = softClip(); shaper.oversample = '2x';
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.4;
  lp.frequency.setValueAtTime(500, t);
  lp.frequency.linearRampToValueAtTime(1500, t + 0.25);     // Horn „öffnet“ sich
  lp.frequency.setValueAtTime(1500, t + dur - 0.35);
  lp.frequency.linearRampToValueAtTime(600, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.55, t + 0.07);
  g.gain.setValueAtTime(0.55, t + dur - 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  shaper.connect(lp).connect(g).connect(out);
  [[110, 'sawtooth', 0.55], [110.7, 'sawtooth', 0.45], [220, 'sawtooth', 0.3], [165, 'square', 0.14]].forEach(([f, type, v]) => {
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f * 0.96, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.12);  // tiefes Anblasen
    og.gain.value = v;
    o.connect(og).connect(shaper); o.start(t); o.stop(t + dur + 0.05);
  });
}

function hornBlasts(ctx, out, t, blasts) {
  const shaper = ctx.createWaveShaper(); shaper.curve = softClip(); shaper.oversample = '2x';
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180;
  const master = ctx.createGain(); master.gain.value = 0.38;
  shaper.connect(hp).connect(master).connect(out);
  let at = t;
  blasts.forEach(([dur, gap]) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(1, at + 0.02);
    g.gain.setValueAtTime(1, at + dur - 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    g.connect(shaper);
    [466, 470, 698, 932].forEach(f => {
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 0.93, at);
      o.frequency.exponentialRampToValueAtTime(f, at + 0.05); // kurzes Anblasen
      o.connect(g); o.start(at); o.stop(at + dur + 0.02);
    });
    at += dur + gap;
  });
}

function accordion(ctx, out, t, f, dur, vol, bassNote = false) {
  const g = ctx.createGain(), lp = ctx.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = bassNote ? 900 : 2800;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.setValueAtTime(vol, t + dur * 0.8);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const trem = ctx.createOscillator(), tg = ctx.createGain(); // leichtes Balg-Tremolo
  trem.frequency.value = 6; tg.gain.value = vol * 0.18; trem.connect(tg).connect(g.gain);
  trem.start(t); trem.stop(t + dur);
  (bassNote ? [[f, 'sawtooth', 0]] : [[f, 'sawtooth', -7], [f, 'sawtooth', 7], [f / 2, 'square', 0]]).forEach(([fr, type, det]) => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = fr; o.detune.value = det;
    o.connect(lp); o.start(t); o.stop(t + dur + 0.02);
  });
  lp.connect(g).connect(out);
}

function bell(ctx, out, t, f, scale = 1) {
  // Glocke = Grundton + unharmonische Obertöne, schnell angeschlagen, langsam ausklingend
  [[1, 0.48, 1.0], [2.76, 0.24, 0.55], [5.4, 0.12, 0.28], [8.9, 0.06, 0.14]].forEach(([mul, v, decay]) => {
    const vol = v * scale;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f * mul;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g).connect(out); o.start(t); o.stop(t + decay + 0.02);
  });
}

function softClip() {
  const n = 1024, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(2.2 * x); }
  return c;
}

let audioCtx = null, audioOut = null;

function soundOn() { return state && state.settings.sound !== false; }

function audioReady() {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
      const comp = audioCtx.createDynamicsCompressor(); // macht es lauter, ohne zu übersteuern
      comp.threshold.value = -14; comp.ratio.value = 4;
      audioOut = audioCtx.createGain(); audioOut.gain.value = 1;
      audioOut.connect(comp).connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  } catch (e) { return null; }
}

// iPad: Ton darf erst nach der ersten Berührung starten – deshalb beim ersten Tipp „aufwecken“
function unlockAudio() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  const ctx = audioReady();
  if (!ctx) return;
  try { const b = ctx.createBuffer(1, 1, 22050), src = ctx.createBufferSource(); src.buffer = b; src.connect(ctx.destination); src.start(0); } catch (e) {}
}

function playSound(name, force = false) {
  if (!force && !soundOn()) return;
  const ctx = audioReady();
  if (!ctx || !SOUNDS[name]) return;
  try { SOUNDS[name](ctx, audioOut, ctx.currentTime + 0.02); } catch (e) { console.error(e); }
}

/* ---------- Rundenstart mit Countdown „3 – 2 – 1 – Schiffshorn“ ---------- */

let countdownTimers = [];
function countdownOn() { return state.settings.countdown !== false; }

function canStart() {
  const st = raceStatus(state), m = modeOf(state);
  if (st.phase === 'running') return fail(m === 'race' ? 'Das Rennen läuft bereits.' : 'Die Runde läuft bereits.');
  if (st.phase === 'finished') return fail(m === 'pizza' ? 'Alle Runden sind absolviert.' : 'Das Rennen ist beendet.');
  if (!state.participants.length) return fail('Keine Teilnehmer angelegt.');
  // Im Takt startet die nächste Runde von selbst – von Hand nur, wenn der automatische Start verpasst wurde
  if (st.phase === 'break' && st.nextAt && Date.now() < st.nextAt + AUTO_GRACE_MS) return fail(`Die nächste Runde startet automatisch um ${fmtClock(st.nextAt)}.`);
  return { ok: true };
}

// Startet die nächste Runde – mit Countdown die Zeit genau beim langen Ton
function beginStart(source = 'tap', at = Date.now()) {
  if (countdownTimers.length) return { ok: false, msg: 'Countdown läuft bereits.' };
  const chk = canStart();
  if (!chk.ok) { if (source === 'scan') scanFeedback('err', 'Start nicht möglich', chk.msg); else toast(chk.msg, true); return chk; }
  if (!countdownOn()) return fireStart(at, source);
  const el = $('#countdown');
  const show = (txt, go = false) => {
    el.hidden = false;
    el.innerHTML = `<div class="cd-num${go ? ' go' : ''}">${txt}</div>${go ? '' : '<button class="btn cd-cancel" data-action="countdown-cancel">Abbrechen</button>'}`;
  };
  const goAt = at + 3000;
  [3, 2, 1].forEach((n, i) => countdownTimers.push(setTimeout(() => { show(n); playSound('piep'); }, i * 1000)));
  countdownTimers.push(setTimeout(() => {
    countdownTimers = [];
    show('LOS!', true);
    fireStart(goAt, source, true);
    setTimeout(() => { el.hidden = true; el.innerHTML = ''; }, 900);
  }, 3000));
  return { ok: true, countdown: true };
}

function cancelCountdown() {
  countdownTimers.forEach(clearTimeout);
  countdownTimers = [];
  const el = $('#countdown'); el.hidden = true; el.innerHTML = '';
  toast('Start abgebrochen');
}

function fireStart(at, source, afterCountdown = false) {
  const res = act(startRound, at);
  if (!res || !res.ok) return res;
  playSound(afterCountdown ? 'go' : 'horn');
  const m = modeOf(state);
  let label;
  if (m === 'race') label = 'Rennen gestartet';
  else if (isElim(state)) label = `Runde ${res.round + 1} gestartet · Limit ${fmtTime(res.limit)}`;
  else {
    if (res.round === state.settings.laps - 1) setTimeout(() => playSound('glocke'), 1900); // nach dem Schiffshorn
    label = res.round === state.settings.laps - 1 ? `Letzte Runde (${res.round + 1}) gestartet` : `Runde ${res.round + 1} gestartet`;
  }
  if (source === 'scan') scanFeedback('ok', label, fmtClock(at), true); else toast(`${label} · ${fmtClock(at)}`);
  return res;
}

/* ---------- Last One Standing & Pace Race: Zielschluss und Start im Takt ----------
   Läuft alle 250 ms. Beim Zielschluss scheidet aus, wer noch unterwegs ist.
   Im Takt-Modus zählt die App die letzten 3 Sekunden herunter und startet die nächste Runde
   genau zur geplanten Zeit (auch wenn der Bildschirm kurz aus war – dann ohne Countdown). */
const AUTO_GRACE_MS = 60000; // länger verpasst (z. B. App war zu)? Dann Start lieber von Hand
let autoCdFor = null, autoTimers = [];

function closeRoundIfDue(now = Date.now()) {
  const st = raceStatus(state);
  if (st.phase !== 'running' || !isElim(state)) return false;
  const round = st.info.round;
  if (round.closed || now < st.info.cutoffAt) return false;
  round.closed = true;
  const gone = st.info.active.filter(id => round.finishes[id] === undefined);
  commit();
  if (gone.length) {
    playSound('trompete');
    const names = gone.map(id => (findP(state, id) || { name: id }).name);
    toast(`Zielschluss Runde ${st.r + 1}: ${names.length > 3 ? names.length + ' Personen' : names.join(', ')} ausgeschieden`, true);
  }
  return true;
}

function autoTick() {
  if (!state || !isElim(state)) return;
  const now = Date.now();
  closeRoundIfDue(now);
  const st = raceStatus(state);
  if (!st.nextAt || st.phase === 'finished' || countdownTimers.length) return;
  const at = st.nextAt;
  if (autoCdFor === at || now > at + AUTO_GRACE_MS || now < at - 3200) return;
  autoCdFor = at;
  const el = $('#countdown');
  const show = (txt, go = false) => { el.hidden = false; el.innerHTML = `<div class="cd-num${go ? ' go' : ''}">${txt}</div>`; };
  autoTimers.forEach(clearTimeout);
  autoTimers = [];
  if (countdownOn()) [3, 2, 1].forEach(k => {
    const d = at - k * 1000 - now;
    if (d >= 0) autoTimers.push(setTimeout(() => { if (raceStatus(state).phase !== 'finished') { show(k); playSound('piep'); } }, d));
  });
  autoTimers.push(setTimeout(() => {
    autoTimers = [];
    closeRoundIfDue(at);
    if (raceStatus(state).phase === 'break') {
      if (countdownOn()) show('LOS!', true);
      fireStart(at, 'auto', countdownOn());
    }
    setTimeout(() => { el.hidden = true; el.innerHTML = ''; }, 900);
  }, Math.max(0, at - now)));
}

/* ---------- Bluetooth-Scanner (meldet sich am iPad als Tastatur an) ---------- */

let scanBuf = '', scanStart = 0, scanLastKey = 0, scanTimer = null, scanFbTimer = null;
let lastScan = null; // { raw, at, text } – für den Scanner-Test in den Einstellungen

function onScannerKey(e) {
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const now = Date.now();
  if (now - scanLastKey > 300) scanBuf = '';
  scanLastKey = now;
  if (e.key === 'Enter' || e.key === 'Tab') {
    // Wichtig: Enter darf nie einen gerade fokussierten Button auslösen (z. B. „Runde starten“)
    e.preventDefault();
    clearTimeout(scanTimer);
    if (scanBuf) handleScan(scanBuf, scanStart);
    scanBuf = '';
    return;
  }
  if (e.key && e.key.length === 1) {
    if (!scanBuf) scanStart = now;
    scanBuf += e.key;
    clearTimeout(scanTimer);
    scanTimer = setTimeout(() => { if (scanBuf) handleScan(scanBuf, scanStart); scanBuf = ''; }, 250);
  }
}

async function handleScan(raw, at = Date.now()) {
  const code = parseScan(raw);
  const remember = text => { lastScan = { raw, at, text }; if (view === 'settings') render(); };
  if (!code) { scanFeedback('err', 'Unbekannter Code', `„${raw}“`); remember('unbekannter Code'); return; }

  if (code.type === 'start') {
    const st = raceStatus(state);
    if (st.phase === 'running') { scanFeedback('info', 'Runde läuft bereits', `Runde ${st.r + 1}`); remember('Start-Karte (Runde läuft bereits)'); return; }
    beginStart('scan', at);
    remember('Start-Karte');
    return;
  }

  const p = code.type === 'bib' ? findByBib(state, code.bib) : findP(state, code.id);
  if (!p) { scanFeedback('err', 'Unbekannte Startnummer', code.type === 'bib' ? `Nr. ${code.bib}` : code.id); remember('keine passende Startnummer'); return; }
  remember(`${bibLabel(p)} · ${p.name}`);

  const st = raceStatus(state);
  if (st.phase !== 'running') { scanFeedback('info', `${bibLabel(p)} · ${p.name}`, 'Erkannt – aber gerade läuft keine Runde'); return; }
  const done = st.info.round.finishes[p.id];
  if (done !== undefined) { scanFeedback('info', `${bibLabel(p)} · ${p.name}`, `Schon im Ziel ✓ ${fmtTime(toSec(done))}`); return; }
  const res = await recordFinish(p.id, 'scan', at);
  if (!res.ok) scanFeedback('err', `${bibLabel(p)} · ${p.name}`, res.msg);
}

function scanFeedback(kind, title, text, silent = false) {
  const el = $('#scan');
  if (!el) return;
  if (kind !== 'ok' && !silent) playSound('bonk');
  el.className = 'scan ' + kind;
  el.innerHTML = `<div class="scan-card"><div class="scan-title">${esc(title)}</div><div class="scan-text">${esc(text || '')}</div></div>`;
  el.hidden = false;
  clearTimeout(scanFbTimer);
  scanFbTimer = setTimeout(() => { el.hidden = true; }, kind === 'ok' ? 2200 : 3000);
}

function act(fn, ...args) {
  const res = fn(state, ...args);
  if (res && res.ok === false) { toast(res.msg, true); return res; }
  commit();
  return res;
}

let lastPhase = null;
function commit() {
  saveState();
  render();
  updateWakeLock();
  const ph = raceStatus(state).phase;
  if (lastPhase && lastPhase !== 'finished' && ph === 'finished') setTimeout(() => playSound('finale'), 1100);
  lastPhase = ph;
}

function render() {
  document.body.className = document.body.className.replace(/\bv-\w+/g, '').trim() + ' v-' + view;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.view === view));
  document.querySelectorAll('.view').forEach(v => { v.hidden = v.id !== 'view-' + view; });
  const st = raceStatus(state);
  const S = standingsFor(state);
  $('#status').innerHTML = (view === 'board' && modeOf(state) === 'pizza' ? rankingSwitch() : renderStatus(st)) +
    `<button class="theme-btn" data-action="theme" aria-label="Farbmodus wechseln">${theme === 'sun' ? '☾\uFE0E Dunkel' : '☀\uFE0E Sonne'}</button>`;
  if (view === 'board') $('#view-board').innerHTML = renderBoard(S, st);
  if (view === 'control') $('#view-control').innerHTML = renderControl(S, st);
  if (view === 'settings') $('#view-settings').innerHTML = renderSettings(st);
  renderFinishBar(st);
  renderSheet(false, S);
  tick();
  fitLayout();
}

/* ---------- Zielansicht: Leiste unter dem Leaderboard ---------- */

function finishBarEnabled() { return state.settings.finishBar !== false; }

// Kurzname für die Ziel-Buttons: „Anna Huber“ → „Anna H.“
function shortName(name) {
  const parts = String(name || '').trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
}

function renderFinishBar(st) {
  if (modeOf(state) !== 'pizza') return renderModeFinishBar(st);
  const bar = $('#finish-bar');
  if (!bar) return;
  const show = view === 'board' && finishBarEnabled() && st.phase !== 'finished' && state.participants.length > 0;
  bar.hidden = !show;
  document.body.style.paddingBottom = '';
  if (!show) { bar.innerHTML = ''; return; }
  const L = state.settings.laps;

  if (st.phase !== 'running') {
    const n = st.phase === 'ready' ? 1 : st.next + 1;
    const text = st.phase === 'ready' ? `Bereit · ${state.participants.length} Teilnehmer` : `Runde ${st.r + 1} vollständig`;
    bar.innerHTML = `<div class="fb-row"><div class="fb-info fb-info-2"><span>${text}</span>${dirLegendShort(n - 1)}</div>
      <button class="btn-start fb-start" data-action="start"><span>RUNDE ${n}</span>STARTEN</button></div>`;
    return;
  }

  const round = st.info.round;
  const lastId = round.order[round.order.length - 1];
  const lastP = lastId ? findP(state, lastId) : null;
  const active = [...state.participants].sort(byBib).filter(p => !isDnfIn(state.race, p.id, st.r));
  // So wenige Zeilen wie möglich, Buttons aber nie schmaler als ca. 96 px
  const W = Math.max(300, window.innerWidth - 32), GAP = 6, MIN = 96, MAX = 150;
  const maxPerRow = Math.max(1, Math.floor((W + GAP) / (MIN + GAP)));
  const rows = Math.max(1, Math.ceil(active.length / maxPerRow));
  const perRow = Math.max(1, Math.ceil(active.length / rows));
  const chipMin = Math.min(MAX, Math.floor((W + GAP) / perRow - GAP));
  const chips = active
    .map(p => {
      const ms = round.finishes[p.id];
      const done = ms !== undefined;
      return `<button class="fchip${done ? ' done' : ''}" data-action="finish-chip" data-id="${p.id}" ${done ? 'aria-disabled="true"' : ''}>
        <b>${esc(bibLabel(p))}</b><span>${esc(shortName(p.name))}</span>${done ? '<i>✓</i>' : ''}</button>`;
    }).join('');
  bar.innerHTML = `<div class="fb-row">
      <div class="fb-info"><span class="live-dot"></span>Runde ${st.r + 1} · <span data-clock></span> · <b>${st.info.finished.length}</b> von ${st.info.active.length} im Ziel</div>
      ${lastP ? `<button class="chip fb-undo" data-action="undo-one" data-id="${lastP.id}"><span class="c-name">${esc(lastP.name)}</span><span class="c-time">${fmtTime(toSec(round.finishes[lastP.id]))}</span><span class="c-undo">↶</span></button>` : ''}
    </div>
    <div class="fb-chips" style="--chip-min:${chipMin}px">${chips}</div>`;
}

/* ---------- Automatische Anpassung: alle Teilnehmer ohne Scrollen auf einem Bildschirm ---------- */

function fitLayout() {
  try {
    if (view === 'board') fitBoard();
    if (view === 'control') fitControl();
  } catch (e) { console.error(e); }
}

function fitBoard() {
  const lb = document.querySelector('#view-board .lb');
  if (!lb) return;
  lb.classList.remove('compact', 'dense');
  lb.style.removeProperty('--rh');
  const head = lb.querySelector('.row.head');
  const n = lb.querySelectorAll('.row:not(.head)').length;
  if (!n || !head) return;
  const bar = $('#finish-bar');
  const barH = bar && !bar.hidden ? bar.getBoundingClientRect().height : 0;
  if (barH) document.body.style.paddingBottom = barH + 'px';
  const bottomGap = 14 + barH;
  const availFor = () => window.innerHeight - (head.getBoundingClientRect().bottom + window.scrollY) - bottomGap;
  const natural = lb.getBoundingClientRect().height - head.getBoundingClientRect().height;
  if (natural <= availFor()) return; // passt in normaler Größe
  // Stufe 1: kompakt (zwei Zeilen pro Zelle), Stufe 2: dicht (eine Zeile)
  for (let pass = 0; pass < 2; pass++) {
    const rh = Math.floor(availFor() / n);
    lb.classList.toggle('compact', rh >= 50);
    lb.classList.toggle('dense', rh < 50);
    lb.style.setProperty('--rh', Math.max(20, Math.min(76, rh)) + 'px');
  }
}

function fitControl() {
  const root = document.querySelector('#view-control');
  const grid = root && root.querySelector('.runner-grid');
  if (!grid) return;
  const n = grid.children.length;
  root.classList.toggle('tight', n > 15);
  grid.classList.remove('fit');
  if (!n) return;
  const actions = root.querySelector('.rc-actions');
  const gTop = grid.getBoundingClientRect().top + window.scrollY;
  const actH = actions ? actions.getBoundingClientRect().height + 16 : 0;
  const avail = window.innerHeight - gTop - actH - 14;
  const W = grid.clientWidth, gap = 10;
  let best = null;
  for (let c = 2; c <= 10; c++) {
    const r = Math.ceil(n / c);
    const w = (W - gap * (c - 1)) / c;
    const h = (avail - gap * (r - 1)) / r;
    if (w < 105 && best) break;
    const score = Math.min(w / 1.8, h);
    if (!best || score > best.score) best = { c, h, score };
  }
  grid.classList.add('fit');
  grid.style.setProperty('--cols', best.c);
  grid.style.setProperty('--bh', Math.max(56, Math.min(124, Math.floor(best.h))) + 'px');
}

function tick() {
  const st = raceStatus(state);
  const text = st.phase === 'running' ? fmtTime(toSec(Date.now() - st.info.round.start)) : '';
  document.querySelectorAll('[data-clock]').forEach(el => { if (el.textContent !== text) el.textContent = text; });
  // Countdowns bis Zielschluss / nächstem Start
  const now = Date.now();
  document.querySelectorAll('[data-until]').forEach(el => {
    const left = Math.max(0, Math.ceil((Number(el.dataset.until) - now) / 1000));
    const t = fmtTime(left) || '00:00';
    if (el.textContent !== t) el.textContent = t;
    el.classList.toggle('soon', left <= 60);
  });
}

function renderStatus(st) {
  if (modeOf(state) !== 'pizza') return renderModeStatus(st);
  const L = state.settings.laps;
  switch (st.phase) {
    case 'ready': return `<span class="pill">Bereit · Runde 1/${L}</span>`;
    case 'running': return `<span class="pill live"><i></i>Runde ${st.r + 1}/${L}&nbsp;·&nbsp;<span data-clock></span></span>`;
    case 'break': return `<span class="pill ok">Runde ${st.r + 1}/${L} vollständig</span>`;
    default: return `<span class="pill ok">Rennen beendet</span>`;
  }
}

/* ---------- Leaderboard ---------- */

// Welche Rundenspalte enthält die Zeit, die gerade zu schlagen ist?
function beatIndex(st) {
  if (st.phase === 'break') return st.r;
  if (st.phase === 'running') return st.r - 1;
  return -1;
}

const DIR_LABEL = { cw: 'im Uhrzeigersinn', ccw: 'gegen den Uhrzeigersinn' };

function dirIcon(d) {
  if (!d) return '';
  const path = d === 'cw'
    ? '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>'
    : '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>';
  return `<span class="dir ${d}" title="${DIR_LABEL[d]}" aria-label="${DIR_LABEL[d]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${path}</svg></span>`;
}

// Kurzform für die Ziel-Leiste: „Runde 4: ⟳ gerade · ⟲ ungerade“ (die Pfeile zeigen die Richtung)
function dirLegendShort(r) {
  const oddCw = direction({ bib: '1' }, r) === 'cw';
  return `<span class="dir-legend">Runde ${r + 1}: ${dirIcon('cw')} ${oddCw ? 'ungerade' : 'gerade'} · ${dirIcon('ccw')} ${oddCw ? 'gerade' : 'ungerade'}</span>`;
}

function dirLegend(r) {
  return `<span class="dir-legend">Runde ${r + 1}: ${dirIcon('cw')} ${direction({ bib: '1' }, r) === 'cw' ? 'ungerade' : 'gerade'} im Uhrzeigersinn · ${dirIcon('ccw')} ${direction({ bib: '1' }, r) === 'ccw' ? 'ungerade' : 'gerade'} gegen den Uhrzeigersinn</span>`;
}

function rankingSwitch() {
  return `<div class="seg" role="tablist">
    <button class="${ranking === 'main' ? 'on' : ''}" data-action="ranking" data-r="main">Gesamtwertung</button>
    <button class="${ranking === 'precision' ? 'on' : ''}" data-action="ranking" data-r="precision">Präzision</button></div>`;
}

function renderBoard(S, st) {
  if (modeOf(state) === 'race') return renderRaceBoard(S, st);
  if (isElim(state)) return renderElimBoard(S, st);
  if (ranking === 'precision') return renderPrecisionBoard(S, st);
  const s = state.settings, L = s.laps;
  const cur = st.phase === 'running' ? st.r : -1;
  const beat = beatIndex(st);
  const dirIdx = directionIndex(st, L);
  const meta = [s.eventName, fmtDate(s.date), `${L} × ${fmtKm(s.distanceKm)} km`].filter(Boolean).map(esc).join('<span class="dot">·</span>');
  let progress = 'Noch keine Runde gewertet';
  if (S.completed) progress = S.completed >= L ? 'Endstand' : `Wertung nach Runde ${S.completed} von ${L}`;

  let head = '<div class="row head"><div class="rank">Pl.</div><div>Teilnehmer</div>';
  for (let i = 0; i < L; i++) {
    const cls = ['lc', i === cur ? 'cur' : '', i === beat ? 'beat' : ''].filter(Boolean).join(' ');
    head += `<div class="${cls}"><span>Runde ${i + 1}${i === cur ? '<em>läuft</em>' : ''}${i === beat ? '<em>zu schlagen</em>' : ''}${i === dirIdx && i !== cur ? '<em>Richtung</em>' : ''}</span></div>`;
  }
  head += '<div class="num">Strafe</div><div class="num">Gesamt</div></div>';

  const moves = rankMoves(state, S).main;
  const body = S.rows.map(row => renderRow(row, S, L, beat, moves[row.p.id], dirIdx)).join('');
  return `
    <div class="lb-wrap"><div class="lb" style="--laps:${L}">${head}${body}</div></div>
    ${state.participants.length ? '' : '<p class="empty">Noch keine Teilnehmer – bitte in den Einstellungen anlegen.</p>'}`;
}

function renderRow(row, S, L, beat, move, dirIdx = -1) {
  const cls = ['row'];
  if (!row.dnf && row.rank && row.rank <= 3) cls.push('p' + row.rank);
  if (row.dnf) cls.push('is-dnf');
  const rank = statusTag(row) || (row.rank ?? '<span class="faint">–</span>');
  let laps = '';
  for (let i = 0; i < L; i++) {
    const showDir = i === dirIdx && !row.dnf && !row.laps[i];
    const inner = showDir ? `<div class="lap dir-cell">${dirIcon(direction(row.p, i))}</div>` : renderLapCell(row.laps[i]);
    laps += `<div class="lc${i === beat ? ' beat' : ''}">${inner}</div>`;
  }
  const pen = S.completed ? `<div class="num pen-total${row.penaltySum ? ' has' : ''}">${fmtTime(row.penaltySum)}</div>` : '<div class="num pen-total"></div>';
  const total = row.done
    ? `<div class="num total"><b>${fmtTime(row.total)}</b>${row.status === 'ranked' && row.gap ? `<small>+${fmtTime(row.gap)}</small>` : ''}</div>`
    : '<div class="num total"><b class="faint">–</b></div>';
  return `<div class="${cls.join(' ')}" data-action="detail" data-id="${row.p.id}" role="button">
    <div class="rank">${rank}${row.status === 'ranked' ? fmtMove(move) : ''}</div>
    <div class="name"><span>${esc(row.p.name)}</span><small>${esc(bibLabel(row.p))}</small></div>
    ${laps}${pen}${total}</div>`;
}

// „Fertig“ bzw. „a. W.“ (außer Wertung: pausiert und wieder eingestiegen) statt Platz
function statusTag(row) {
  if (row.status === 'out') return '<span class="tag">Fertig</span>';
  if (row.status === 'aw') return '<span class="tag" title="außer Wertung">a. W.</span>';
  return '';
}

function renderLapCell(lap) {
  if (!lap) return '<div class="lap"></div>';
  if (lap.state === 'pause') return '<div class="lap muted-cell">Pause</div>';
  if (lap.state === 'stopped') return '<div class="lap muted-cell">Fertig</div>';
  if (lap.state === 'out') return '<div class="lap"></div>';
  if (lap.state === 'waiting') return '<div class="lap muted-cell">unterwegs</div>';
  const cls = ['lap'];
  if (lap.state === 'provisional') cls.push('prov');
  if (lap.check === 'bad') cls.push('bad');
  const mark = lap.check === 'ok' ? ' <i class="okmark">✓</i>' : '';
  let pen = '';
  if (lap.check === 'bad') pen = lap.state === 'final' ? `<span class="pen">✕ +${fmtTime(lap.penalty)}</span>` : '<span class="pen">✕ Strafe folgt</span>';
  return `<div class="${cls.join(' ')}"><b>${fmtTime(lap.sec)}</b><small><span class="pace">${lap.pace}/km${mark}</span>${pen}</small></div>`;
}

function precisionIntro(P) {
  const L = state.settings.laps;
  if (P.completed < 2) return 'Die Präzisionswertung startet, sobald Runde 2 gewertet ist.';
  return `Erst zählen die wenigsten Regelverstöße, dann die kleinste Differenz zwischen Runde 1 und Runde ${P.completed}${P.completed < L ? ' (vorläufig)' : ''}.`;
}

function fmtViolations(v) {
  return v === 0 ? '<span class="v-ok">0 ✓</span>' : `<span class="v-bad">${v} ✕</span>`;
}

function renderPrecisionBoard(S, st) {
  const P = computePrecision(state, S);
  const moves = rankMoves(state, S, P).prec;
  const lastLabel = P.completed >= 2 ? `Runde ${P.completed}` : 'Letzte Runde';
  const head = `<div class="row head"><div class="rank">Pl.</div><div>Teilnehmer</div>
    <div>Runde 1</div><div>${lastLabel}</div><div class="num">Verstöße</div><div class="num">Differenz</div></div>`;
  const body = P.list.map(e => {
    const row = e.row;
    const cls = ['row'];
    if (e.eligible && e.rank <= 3) cls.push('p' + e.rank);
    if (row.dnf) cls.push('is-dnf');
    const rank = statusTag(row) || `${e.rank ?? '<span class="faint">–</span>'}${fmtMove(moves[row.p.id])}`;
    const t = (sec, pace) => sec != null ? `<div class="lap"><b>${fmtTime(sec)}</b><small><span class="pace">${pace}/km</span></small></div>` : '<div class="lap muted-cell">–</div>';
    const first = row.laps[0];
    return `<div class="${cls.join(' ')}" data-action="detail" data-id="${row.p.id}" role="button">
      <div class="rank">${rank}</div>
      <div class="name"><span>${esc(row.p.name)}</span><small>${esc(bibLabel(row.p))}</small></div>
      ${t(first && first.sec, first && first.pace)}
      ${e.eligible ? t(e.last, row.laps[e.lastIdx].pace) : '<div class="lap muted-cell">–</div>'}
      <div class="num viol">${e.eligible ? fmtViolations(e.violations) : ''}</div>
      <div class="num total"><b${e.eligible ? '' : ' class="faint"'}>${e.eligible ? fmtTime(e.diff) : '–'}</b></div></div>`;
  }).join('');
  return `
    <p class="prec-intro">${precisionIntro(P)}</p>
    <div class="lb-wrap"><div class="lb prec">${head}${body}</div></div>`;
}

/* ---------- Race Control ---------- */

function renderControl(S, st) {
  if (modeOf(state) !== 'pizza') return renderModeControl(S, st);
  const L = state.settings.laps;
  let info = '', side = '';

  if (st.phase === 'ready') {
    info = `<div class="label">Runde 1 von ${L}</div><div class="big">BEREIT</div>
      <div class="sub">${state.participants.length} Teilnehmer · ${fmtKm(state.settings.distanceKm)} km pro Runde</div>
      <div class="sub">${dirLegend(0)}</div>`;
    side = startButton(1);
  } else if (st.phase === 'running') {
    const i = st.info;
    info = `<div class="label">Runde ${st.r + 1} von ${L} · läuft</div><div class="clock" data-clock></div>
      <div class="sub"><b>${i.finished.length}</b> von ${i.active.length} im Ziel${i.slowest != null ? ` · langsamste bisher ${fmtTime(i.slowest)}` : ''}</div>`;
    side = `<div class="start-box"><div class="label">Gestartet um</div><div class="start-at">${fmtClock(i.round.start)}</div>
      ${i.finished.length === 0 ? '<button class="btn" data-action="cancel-start">Start zurücknehmen</button>' : '<div class="sub">Zieleinlauf: Teilnehmer antippen</div>'}</div>`;
  } else {
    const r = st.r, i = st.info;
    const bad = S.rows.filter(row => row.laps[r] && row.laps[r].check === 'bad').length;
    const detail = `Langsamste Zeit ${fmtTime(i.slowest)}${r > 0 ? ` · ${bad} × nicht schneller` : ' · Ausgangsrunde'}`;
    if (st.phase === 'break') {
      info = `<div class="label">Runde ${r + 1} von ${L}</div><div class="big ok">RUNDE VOLLSTÄNDIG</div><div class="sub">${detail}</div>
        <div class="sub">${dirLegend(st.next)}</div>`;
      side = startButton(st.next + 1);
    } else {
      const winner = S.rows.find(row => row.rank === 1);
      info = `<div class="label">Alle ${L} Runden</div><div class="big ok">RENNEN BEENDET</div>
        <div class="sub">${winner ? `Platz 1: ${esc(winner.p.name)} · ${fmtTime(winner.total)}` : detail}</div>`;
      side = '<div class="side-stack"><button class="btn-start alt" data-action="view" data-view="board">ZUM LEADERBOARD</button><button class="btn-start" data-action="cert-open"><span>DRUCKEN</span>URKUNDEN</button></div>';
    }
  }

  const live = st.phase === 'running';
  const shownIdx = state.race.rounds.length - 1;
  const round = shownIdx >= 0 ? state.race.rounds[shownIdx] : null;
  const lastId = round && round.order.length ? round.order[round.order.length - 1] : null;

  const buttons = [...state.participants].sort(byBib).map(p => {
    const isDnf = state.race.dnf[p.id] !== undefined;
    const ms = round ? round.finishes[p.id] : undefined;
    const cls = ['runner'];
    let sub = live ? 'unterwegs' : '';
    if (ms !== undefined) { cls.push('done'); sub = `✓ ${fmtTime(toSec(ms))}`; }
    if (isDnf) { cls.push('dnf'); sub = 'Fertig'; }
    if (live && p.id === lastId) cls.push('last');
    return `<button class="${cls.join(' ')}" data-action="runner" data-id="${p.id}">
      <span class="r-bib">${esc(bibLabel(p))}</span><span class="r-name">${esc(p.name)}</span><span class="r-sub">${sub}</span></button>`;
  }).join('');

  const recent = round ? round.order.slice(-5).reverse() : [];
  const chips = recent.map(id => {
    const p = findP(state, id);
    return `<button class="chip" data-action="undo-one" data-id="${id}" aria-label="${esc(p ? p.name : id)} zurücknehmen">
      <span class="c-name">${esc(p ? p.name : id)}</span><span class="c-time">${fmtTime(toSec(round.finishes[id]))}</span><span class="c-undo">↶</span></button>`;
  }).join('');
  return `
    <div class="rc-head">
      <div class="rc-state${st.phase === 'running' ? ' live' : ''}">${info}</div>
      <div class="rc-side">${side}</div>
    </div>
    ${correctionMode ? '<div class="note">Korrekturmodus: Teilnehmer antippen, um Zeiten zu ändern oder „Fertig“ bzw. „Weiterlaufen“ zu setzen.</div>' : ''}
    <div class="runner-grid${live || correctionMode ? '' : ' idle'}">${buttons}</div>
    <div class="rc-actions">
      <div class="recent">
        <div class="label">Zuletzt im Ziel${round ? ` · Runde ${shownIdx + 1}` : ''} – antippen zum Zurücknehmen</div>
        <div class="recent-list">${chips || '<span class="faint">Noch niemand im Ziel</span>'}</div>
      </div>
      ${st.phase === 'ready' ? '<button class="btn" data-action="quick-add">+ Teilnehmer</button>' : ''}
      <button class="btn${correctionMode ? ' on' : ''}" data-action="toggle-correction">Korrekturmodus: ${correctionMode ? 'AN' : 'aus'}</button>
    </div>`;
}

function startButton(n) {
  return `<button class="btn-start" data-action="start"><span>RUNDE ${n}</span>STARTEN</button>`;
}

/* ---------- Oberfläche der Modi Normales Rennen, Last One Standing, Pace Race ---------- */

const until = (ts, cls = '') => `<b class="until ${cls}" data-until="${ts}"></b>`;

function renderModeStatus(st) {
  const m = modeOf(state), name = MODES[m].name;
  if (st.phase === 'ready') return `<span class="pill">Bereit · ${name}</span>`;
  if (st.phase === 'finished') return '<span class="pill ok">Rennen beendet</span>';
  if (m === 'race') return `<span class="pill live"><i></i>Rennen&nbsp;·&nbsp;<span data-clock></span></span>`;
  if (st.phase === 'running') return `<span class="pill live"><i></i>Runde ${st.r + 1}&nbsp;·&nbsp;Zielschluss ${until(st.info.cutoffAt)}</span>`;
  return st.nextAt
    ? `<span class="pill ok">Start Runde ${st.next + 1} in&nbsp;${until(st.nextAt)}</span>`
    : `<span class="pill ok">Runde ${st.r + 1} geschafft</span>`;
}

function rankCell(row, label) {
  return `<div class="rank">${row.rank ?? (label ? `<span class="tag">${label}</span>` : '<span class="faint">–</span>')}</div>`;
}

function renderRaceBoard(S, st) {
  const L = state.settings.laps;
  let head = '<div class="row head"><div class="rank">Pl.</div><div>Teilnehmer</div>';
  for (let i = 0; i < L; i++) head += `<div class="lc"><span>Runde ${i + 1}</span></div>`;
  head += '<div class="num">Runden</div><div class="num">Gesamt</div></div>';
  const body = S.rows.map(row => {
    const cls = ['row'];
    if (row.rank && row.rank <= 3 && row.finished) cls.push('p' + row.rank);
    if (row.dnf) cls.push('is-dnf');
    let laps = '';
    for (let i = 0; i < L; i++) {
      const lap = row.laps[i];
      let inner = '<div class="lap"></div>';
      if (lap) inner = `<div class="lap"><b>${fmtTime(lap.sec)}</b><small><span class="pace">${lap.pace}/km</span></small></div>`;
      else if (i === row.done && st.phase === 'running' && !row.dnf) inner = '<div class="lap muted-cell">unterwegs</div>';
      else if (i === row.done && row.dnf) inner = '<div class="lap muted-cell">aufgegeben</div>';
      laps += `<div class="lc">${inner}</div>`;
    }
    const count = row.finished ? '<span class="v-ok">✓ Ziel</span>' : `${row.done}/${L}`;
    const total = row.done
      ? `<div class="num total"><b${row.finished ? '' : ' class="faint"'}>${fmtTime(row.total)}</b>${row.finished && row.gap ? `<small>+${fmtTime(row.gap)}</small>` : (!row.finished ? `<small>nach Runde ${row.done}</small>` : '')}</div>`
      : '<div class="num total"><b class="faint">–</b></div>';
    return `<div class="${cls.join(' ')}" data-action="detail" data-id="${row.p.id}" role="button">
      ${rankCell(row, row.dnf ? 'Aufg.' : '')}
      <div class="name"><span>${esc(row.p.name)}</span><small>${esc(bibLabel(row.p))}</small></div>
      ${laps}<div class="num viol">${count}</div>${total}</div>`;
  }).join('');
  return `<div class="lb-wrap"><div class="lb" style="--laps:${L}">${head}${body}</div></div>
    ${state.participants.length ? '' : '<p class="empty">Noch keine Teilnehmer – bitte in den Einstellungen anlegen.</p>'}`;
}

// Zelle einer Runde bei Last One Standing / Pace Race
function elimLapCell(lap) {
  if (!lap) return '<div class="lap"></div>';
  if (lap.state === 'waiting') return '<div class="lap muted-cell">unterwegs</div>';
  if (lap.state === 'stopped') return '<div class="lap muted-cell">aufgegeben</div>';
  if (lap.state === 'late') return `<div class="lap bad"><b>${lap.sec != null ? fmtTime(lap.sec) : '—'}</b><small><span class="pen">✕ raus</span></small></div>`;
  return `<div class="lap${lap.state === 'provisional' ? ' prov' : ''}"><b>${fmtTime(lap.sec)}</b><small><span class="pace">Puffer ${fmtTime(lap.buffer) || '00:00'} <i class="okmark">✓</i></span></small></div>`;
}

function elimOutLabel(row) {
  if (!row.out) return '';
  return row.out.reason === 'quit' ? `aufgegeben in Runde ${row.out.r + 1}` : `raus in Runde ${row.out.r + 1}`;
}

function renderElimBoard(S, st) {
  const n = state.race.rounds.length;
  const K = Math.max(1, Math.min(5, n));
  const first = Math.max(0, n - K);
  const cur = st.phase === 'running' ? st.r : -1;
  let head = '<div class="row head"><div class="rank">Pl.</div><div>Teilnehmer</div>';
  for (let i = first; i < first + K; i++) {
    const lim = S.infos[i] ? S.infos[i].limit : limitFor(state, i);
    head += `<div class="lc${i === cur ? ' cur' : ''}"><span>Runde ${i + 1}<em>${i === cur ? 'läuft · ' : ''}Limit ${fmtTime(lim)}</em></span></div>`;
  }
  head += '<div class="num">Runden</div><div class="num">Gesamt</div></div>';
  const alive = S.rows.filter(r => !r.out).length;
  const body = S.rows.map(row => {
    const cls = ['row'];
    if (row.rank && row.rank <= 3 && (st.phase === 'finished' || !row.out)) cls.push('p' + row.rank);
    if (row.out) cls.push('is-dnf');
    let laps = '';
    for (let i = first; i < first + K; i++) laps += `<div class="lc">${elimLapCell(row.laps[i])}</div>`;
    return `<div class="${cls.join(' ')}" data-action="detail" data-id="${row.p.id}" role="button">
      ${rankCell(row)}
      <div class="name"><span>${esc(row.p.name)}</span><small>${esc(bibLabel(row.p))}${row.out ? ' · ' + elimOutLabel(row) : ''}</small></div>
      ${laps}<div class="num viol">${row.done}</div>
      <div class="num total"><b${row.done ? '' : ' class="faint"'}>${row.done ? fmtTime(row.total) : '–'}</b>${row.best ? `<small>beste ${fmtTime(row.best)}</small>` : ''}</div></div>`;
  }).join('');
  const m = modeOf(state);
  const intro = st.phase === 'ready'
    ? `${MODES[m].name}: ${m === 'pace' ? `Limit startet bei ${fmtTime(limitFor(state, 0))} und wird jede Runde ${fmtTime(state.settings.limitStep)} kürzer.` : `Takt ${fmtTime(limitFor(state, 0))} pro Runde.`}`
    : `${MODES[m].name} · <b>${alive}</b> von ${state.participants.length} noch im Rennen${st.phase === 'running' ? ` · Zielschluss Runde ${st.r + 1} in ${until(st.info.cutoffAt)}` : ''}${st.phase === 'break' && st.nextAt ? ` · Start Runde ${st.next + 1} in ${until(st.nextAt)}` : ''}`;
  return `<p class="prec-intro">${intro}</p>
    <div class="lb-wrap"><div class="lb" style="--laps:${K}">${head}${body}</div></div>
    ${state.participants.length ? '' : '<p class="empty">Noch keine Teilnehmer – bitte in den Einstellungen anlegen.</p>'}`;
}

function modeWinnerText(S) {
  const top = S.rows.filter(r => r.rank === 1);
  if (!top.length) return '';
  const unit = r => isElim(state) ? `${r.done} ${r.done === 1 ? 'Runde' : 'Runden'}` : fmtTime(r.total);
  return top.length > 1 ? `Gleichstand: ${top.map(r => esc(r.p.name)).join(', ')}` : `Platz 1: ${esc(top[0].p.name)} · ${unit(top[0])}`;
}

function renderModeControl(S, st) {
  const m = modeOf(state), L = state.settings.laps, km = fmtKm(state.settings.distanceKm);
  const elim = isElim(state);
  let info = '', side = '';
  if (st.phase === 'ready') {
    const what = m === 'race' ? `${L} ${L === 1 ? 'Runde' : 'Runden'} à ${km} km` : `Limit Runde 1: ${fmtTime(limitFor(state, 0))}${m === 'pace' ? ` · danach jede Runde ${fmtTime(state.settings.limitStep)} kürzer` : ''}`;
    info = `<div class="label">${MODES[m].name}</div><div class="big">BEREIT</div>
      <div class="sub">${state.participants.length} Teilnehmer · ${what}</div>`;
    side = m === 'race' ? '<button class="btn-start" data-action="start"><span>RENNEN</span>STARTEN</button>' : startButton(1);
  } else if (st.phase === 'running') {
    const i = st.info;
    if (m === 'race') {
      const lead = S.rows.find(r => r.rank === 1);
      info = `<div class="label">${MODES[m].name} · läuft</div><div class="clock" data-clock></div>
        <div class="sub"><b>${i.finished.length}</b> von ${i.active.length} im Ziel${lead ? ` · vorne: ${esc(lead.p.name)} (${lead.finished ? 'im Ziel' : `Runde ${Math.min(lead.done + 1, L)}/${L}`})` : ''}</div>`;
      side = `<div class="start-box"><div class="label">Gestartet um</div><div class="start-at">${fmtClock(state.race.start)}</div>
        ${(state.race.log || []).length ? '<div class="sub">Bei jeder Zieldurchfahrt antippen</div>' : '<button class="btn" data-action="cancel-start">Start zurücknehmen</button>'}</div>`;
    } else {
      info = `<div class="label">Runde ${st.r + 1} · Limit ${fmtTime(i.limit)} · läuft</div><div class="clock" data-clock></div>
        <div class="sub"><b>${i.finished.length}</b> von ${i.active.length} im Ziel</div>`;
      side = `<div class="start-box"><div class="label">Zielschluss${st.nextAt ? ' = nächster Start' : ''}</div><div class="start-at">${until(i.cutoffAt)}</div>
        <div class="sub">um ${fmtClock(i.cutoffAt)}</div>
        ${i.finished.length === 0 && (st.r === 0 || !st.nextAt) ? '<button class="btn" data-action="cancel-start">Start zurücknehmen</button>' : ''}</div>`;
    }
  } else if (st.phase === 'break') {
    const i = st.info;
    info = `<div class="label">Runde ${st.r + 1} · Limit ${fmtTime(i.limit)}</div><div class="big ok">RUNDE GESCHAFFT</div>
      <div class="sub"><b>${i.survivors.length}</b> noch im Rennen · nächste Runde: Limit ${fmtTime(st.nextLimit)}</div>`;
    if (st.nextAt && Date.now() < st.nextAt + AUTO_GRACE_MS) {
      side = `<div class="start-box"><div class="label">Runde ${st.next + 1} startet automatisch in</div><div class="start-at">${until(st.nextAt)}</div><div class="sub">um ${fmtClock(st.nextAt)}</div></div>`;
    } else side = startButton(st.next + 1);
  } else {
    info = `<div class="label">${MODES[m].name}</div><div class="big ok">RENNEN BEENDET</div><div class="sub">${modeWinnerText(S)}</div>`;
    side = '<div class="side-stack"><button class="btn-start alt" data-action="view" data-view="board">ZUM LEADERBOARD</button><button class="btn-start" data-action="cert-open"><span>DRUCKEN</span>URKUNDEN</button></div>';
  }

  const live = st.phase === 'running';
  const round = elim && state.race.rounds.length ? state.race.rounds[state.race.rounds.length - 1] : null;
  const T = elim ? elimTrack(state) : null;
  const buttons = [...state.participants].sort(byBib).map(p => {
    const cls = ['runner'];
    let sub = '';
    if (m === 'race') {
      const done = raceSplits(state, p.id).length;
      if (state.race.dnf[p.id] !== undefined) { cls.push('dnf'); sub = 'Aufgegeben'; }
      else if (state.race.start && done >= L) { cls.push('done'); sub = `✓ Ziel ${fmtTime(toSec(raceSplits(state, p.id)[done - 1]))}`; }
      else if (live) sub = `Runde ${done + 1}/${L}${done === L - 1 && L > 1 ? ' · letzte' : ''}`;
      if (live && state.race.log && state.race.log[state.race.log.length - 1] === p.id) cls.push('last');
    } else {
      const o = T.out[p.id];
      const ms = round ? round.finishes[p.id] : undefined;
      if (o) { cls.push('dnf'); sub = o.reason === 'quit' ? 'aufgegeben' : `raus in R${o.r + 1}`; }
      else if (ms !== undefined) { cls.push('done'); sub = `✓ ${fmtTime(toSec(ms))}`; }
      else if (live) sub = 'unterwegs';
      if (live && round && round.order[round.order.length - 1] === p.id) cls.push('last');
    }
    return `<button class="${cls.join(' ')}" data-action="runner" data-id="${p.id}">
      <span class="r-bib">${esc(bibLabel(p))}</span><span class="r-name">${esc(p.name)}</span><span class="r-sub">${sub}</span></button>`;
  }).join('');

  let chips = '', recentLabel = '';
  if (m === 'race') {
    const log = state.race.log || [];
    const seen = new Set(), recent = [];
    for (let k = log.length - 1; k >= 0 && recent.length < 5; k--) if (!seen.has(log[k])) { seen.add(log[k]); recent.push(log[k]); }
    chips = recent.map(id => {
      const p = findP(state, id), sp = raceSplits(state, id);
      return `<button class="chip" data-action="undo-one" data-id="${id}"><span class="c-name">${esc(p ? p.name : id)}</span><span class="c-time">R${sp.length} · ${fmtTime(toSec(sp[sp.length - 1]))}</span><span class="c-undo">↶</span></button>`;
    }).join('');
    recentLabel = 'Letzte Zieldurchfahrten – antippen zum Zurücknehmen';
  } else if (round) {
    chips = round.order.slice(-5).reverse().filter(id => round.finishes[id] !== undefined).map(id => {
      const p = findP(state, id);
      return `<button class="chip" data-action="undo-one" data-id="${id}"><span class="c-name">${esc(p ? p.name : id)}</span><span class="c-time">${fmtTime(toSec(round.finishes[id]))}</span><span class="c-undo">↶</span></button>`;
    }).join('');
    recentLabel = `Zuletzt im Ziel · Runde ${state.race.rounds.length} – antippen zum Zurücknehmen`;
  }
  const canEnd = st.phase === 'running' || st.phase === 'break';
  return `
    <div class="rc-head">
      <div class="rc-state${live ? ' live' : ''}">${info}</div>
      <div class="rc-side">${side}</div>
    </div>
    ${correctionMode ? '<div class="note">Korrekturmodus: Teilnehmer antippen, um Zeiten zu ändern oder „Aufgeben“ zu setzen.</div>' : ''}
    <div class="runner-grid${live || correctionMode ? '' : ' idle'}">${buttons}</div>
    <div class="rc-actions">
      <div class="recent">
        <div class="label">${recentLabel || 'Zuletzt im Ziel'}</div>
        <div class="recent-list">${chips || '<span class="faint">Noch niemand im Ziel</span>'}</div>
      </div>
      ${st.phase === 'ready' ? '<button class="btn" data-action="quick-add">+ Teilnehmer</button>' : ''}
      ${canEnd ? '<button class="btn danger" data-action="end-race">Rennen beenden</button>' : ''}
      <button class="btn${correctionMode ? ' on' : ''}" data-action="toggle-correction">Korrekturmodus: ${correctionMode ? 'AN' : 'aus'}</button>
    </div>`;
}

function renderModeFinishBar(st) {
  const bar = $('#finish-bar');
  if (!bar) return;
  const m = modeOf(state), L = state.settings.laps;
  const show = view === 'board' && finishBarEnabled() && st.phase !== 'finished' && state.participants.length > 0;
  bar.hidden = !show;
  document.body.style.paddingBottom = '';
  if (!show) { bar.innerHTML = ''; return; }

  if (st.phase !== 'running') {
    let text, btn = '';
    if (st.phase === 'ready') {
      text = `Bereit · ${state.participants.length} Teilnehmer · ${MODES[m].name}`;
      btn = m === 'race' ? '<button class="btn-start fb-start" data-action="start"><span>RENNEN</span>STARTEN</button>'
        : '<button class="btn-start fb-start" data-action="start"><span>RUNDE 1</span>STARTEN</button>';
    } else {
      text = `Runde ${st.r + 1} geschafft · <b>${st.info.survivors.length}</b> im Rennen`;
      if (st.nextAt && Date.now() < st.nextAt + AUTO_GRACE_MS) text += ` · Runde ${st.next + 1} startet in ${until(st.nextAt, 'big-until')}`;
      else btn = `<button class="btn-start fb-start" data-action="start"><span>RUNDE ${st.next + 1}</span>STARTEN</button>`;
    }
    bar.innerHTML = `<div class="fb-row"><div class="fb-info">${text}</div>${btn}</div>`;
    return;
  }

  let ids, info, lastId, lastLabel = '';
  if (m === 'race') {
    ids = [...state.participants].sort(byBib).filter(p => state.race.dnf[p.id] === undefined).map(p => p.id);
    info = `<span class="live-dot"></span>Rennen · <span data-clock></span> · <b>${st.info.finished.length}</b> von ${st.info.active.length} im Ziel`;
    const log = state.race.log || [];
    lastId = log[log.length - 1];
    if (lastId) { const sp = raceSplits(state, lastId); lastLabel = `R${sp.length} · ${fmtTime(toSec(sp[sp.length - 1]))}`; }
  } else {
    const round = st.info.round;
    ids = [...state.participants].sort(byBib).map(p => p.id).filter(id => st.info.active.includes(id));
    info = `<span class="live-dot"></span>Runde ${st.r + 1} · <span data-clock></span> · <b>${st.info.finished.length}</b> von ${st.info.active.length} im Ziel · Zielschluss ${until(st.info.cutoffAt)}`;
    lastId = round.order[round.order.length - 1];
    if (lastId && round.finishes[lastId] !== undefined) lastLabel = fmtTime(toSec(round.finishes[lastId]));
    else lastId = null;
  }
  const lastP = lastId ? findP(state, lastId) : null;
  const W = Math.max(300, window.innerWidth - 32), GAP = 6, MIN = 96, MAX = 150;
  const maxPerRow = Math.max(1, Math.floor((W + GAP) / (MIN + GAP)));
  const rows = Math.max(1, Math.ceil(ids.length / maxPerRow));
  const perRow = Math.max(1, Math.ceil(ids.length / rows));
  const chipMin = Math.min(MAX, Math.floor((W + GAP) / perRow - GAP));
  const chips = ids.map(id => {
    const p = findP(state, id);
    let done = false, mark = '';
    if (m === 'race') {
      const k = raceSplits(state, id).length;
      done = k >= L;
      mark = done ? '✓' : (k ? `${k}/${L}` : '');
    } else {
      done = st.info.round.finishes[id] !== undefined;
      mark = done ? '✓' : '';
    }
    return `<button class="fchip${done ? ' done' : ''}" data-action="finish-chip" data-id="${id}" ${done ? 'aria-disabled="true"' : ''}>
      <b>${esc(bibLabel(p))}</b><span>${esc(shortName(p.name))}</span>${mark ? `<i${done ? '' : ' class="cnt"'}>${mark}</i>` : ''}</button>`;
  }).join('');
  bar.innerHTML = `<div class="fb-row">
      <div class="fb-info">${info}</div>
      ${lastP ? `<button class="chip fb-undo" data-action="undo-one" data-id="${lastP.id}"><span class="c-name">${esc(lastP.name)}</span><span class="c-time">${lastLabel}</span><span class="c-undo">↶</span></button>` : ''}
    </div>
    <div class="fb-chips" style="--chip-min:${chipMin}px">${chips}</div>`;
}

function renderModeDetail(S, id) {
  const row = S.rows.find(r => r.p.id === id);
  if (!row) return '';
  const p = row.p, m = modeOf(state), L = state.settings.laps;
  const st = raceStatus(state);
  let rankLabel, laps = '', edit = '', sum = '';
  if (m === 'race') {
    rankLabel = row.dnf ? 'AUFGEGEBEN' : row.finished ? `IM ZIEL · PLATZ ${row.rank}` : row.rank ? `POSITION ${row.rank} · RUNDE ${Math.min(row.done + 1, L)}/${L}` : 'NOCH NICHT GESTARTET';
    for (let i = 0; i < L; i++) {
      const lap = row.laps[i];
      laps += `<div class="d-lap"><span class="d-l">Runde ${i + 1}</span>${lap ? `<b>${fmtTime(lap.sec)}</b><small>${lap.pace}/km</small><span class="d-x faint">nach ${fmtTime(lap.cum)}</span>` : `<b class="faint">${i === row.done && st.phase === 'running' && !row.dnf ? 'unterwegs' : '—'}</b><small></small><span class="d-x"></span>`}</div>`;
    }
    sum = `<div><span class="d-l">Runden</span><b>${row.done}/${L}</b></div><div><span class="d-l">${row.finished ? 'Gesamt' : 'Zeit bisher'}</span><b>${row.done ? fmtTime(row.total) : '–'}</b></div>`;
    if (state.race.start) {
      for (let i = 0; i < Math.min(row.done + 1, L); i++) {
        const lap = row.laps[i];
        edit += `<div class="e-row"><span>Runde ${i + 1}</span>
          <input id="t-${id}-${i}" value="${lap ? fmtTime(lap.sec) : ''}" placeholder="${lap ? 'mm:ss' : 'nachtragen'}" inputmode="numeric" autocomplete="off">
          <button class="btn" data-action="save-time" data-id="${id}" data-round="${i}">Speichern</button></div>`;
      }
    }
  } else {
    const T = elimTrack(state);
    rankLabel = (row.rank ? `PLATZ ${row.rank}` : 'NOCH KEINE WERTUNG') + (row.out ? ' · ' + elimOutLabel(row).toUpperCase() : (st.phase === 'finished' ? '' : ' · IM RENNEN'));
    row.laps.forEach((lap, i) => {
      if (!lap) return;
      const lim = T.infos[i].limit;
      let time = '<b class="faint">—</b>', note = '';
      if (lap.sec != null) time = `<b>${fmtTime(lap.sec)}</b>`;
      if (lap.state === 'waiting') time = '<b class="faint">unterwegs</b>';
      if (lap.state === 'stopped') time = '<b class="faint">aufgegeben</b>';
      if (lap.ok) note = `<span class="okmark">✓ Puffer ${fmtTime(lap.buffer) || '00:00'}</span>`;
      if (lap.state === 'late') note = '<span class="pen">✕ nicht im Limit</span>';
      laps += `<div class="d-lap${lap.state === 'late' ? ' bad' : ''}"><span class="d-l">Runde ${i + 1}</span>${time}<small>Limit ${fmtTime(lim)}</small><span class="d-x">${note}</span></div>`;
    });
    if (!laps) laps = '<p class="hint">Noch keine Runde gestartet.</p>';
    sum = `<div><span class="d-l">Runden geschafft</span><b>${row.done}</b></div><div><span class="d-l">Gesamtzeit</span><b>${row.done ? fmtTime(row.total) : '–'}</b></div>`;
    T.infos.forEach((info, r) => {
      if (!info.active.includes(id)) return;
      const ms = info.round.finishes[id];
      edit += `<div class="e-row"><span>Runde ${r + 1}</span>
        <input id="t-${id}-${r}" value="${ms !== undefined ? fmtTime(toSec(ms)) : ''}" placeholder="mm:ss" inputmode="numeric" autocomplete="off">
        <button class="btn" data-action="save-time" data-id="${id}" data-round="${r}">Speichern</button></div>`;
    });
  }
  return `
    <button class="close" data-action="close" aria-label="Schließen">✕</button>
    <div class="d-name">${esc(p.name)}</div>
    <div class="d-meta">Startnr. ${esc(bibLabel(p))} · ID ${p.id} · ${MODES[m].name}</div>
    <div class="d-rank">${rankLabel}</div>
    <div class="d-laps">${laps}</div>
    <div class="d-sum">${sum}</div>
    ${row.best ? `<div class="d-prec"><span class="d-l">Schnellste Runde</span><b>${fmtTime(row.best)}</b><span>${fmtPace(row.best, state.settings.distanceKm)} min/km</span></div>` : ''}
    <div class="btn-row"><button class="btn" data-action="cert-one" data-id="${id}">Urkunde als PDF</button></div>
    <div class="d-admin">
      <h3>Korrektur</h3>
      ${edit || '<p class="hint">Noch nichts zu korrigieren.</p>'}
      <p class="hint">Format mm:ss, z. B. 9:42. ${m === 'race' ? 'Eine geänderte Runde verschiebt die späteren Zwischenzeiten mit. Eine vergessene Zieldurchfahrt in der leeren Zeile nachtragen. Nur die letzte Runde lässt sich löschen (Feld leeren).' : 'Feld leeren und speichern löscht die Zeit. Wer ausscheidet, wird sofort neu berechnet.'}</p>
      ${dnfButtons(id)}
    </div>`;
}

// Einstellungen: Spielmodus wählen und einstellen
function renderModeCard() {
  const s = state.settings, m = modeOf(state), started = hasStarted(state);
  const km = s.distanceKm;
  const btns = Object.entries(MODES).map(([k, M]) =>
    `<button class="mode-btn${k === m ? ' on' : ''}" data-action="set-mode" data-m="${k}" ${started && k !== m ? 'disabled' : ''}><b>${M.name}</b><span>${M.desc}</span></button>`).join('');
  const lapsField = `<div class="field"><span>Anzahl Runden</span>
    <div class="stepper"><button data-action="laps" data-d="-1" aria-label="weniger">−</button><b>${s.laps}</b><button data-action="laps" data-d="1" aria-label="mehr">+</button></div></div>`;
  let fields = '', extra = '';
  if (m === 'pizza' || m === 'race') fields = lapsField;
  else {
    fields = `<label class="field"><span>${m === 'los' ? 'Takt: Zeit pro Runde (mm:ss)' : 'Zeitlimit Runde 1 (mm:ss)'}</span><input data-set="limitSec" value="${fmtTime(s.limitSec)}" inputmode="numeric" autocomplete="off"></label>`;
    if (m === 'pace') fields += `<label class="field"><span>Jede Runde kürzer um (mm:ss)</span><input data-set="limitStep" value="${fmtTime(s.limitStep) || '00:00'}" inputmode="numeric" autocomplete="off"></label>`;
    const preview = [0, 1, 2, 3, 4].map(r => `R${r + 1} ${fmtTime(limitFor(state, r))} <span class="faint">(${fmtPace(limitFor(state, r), km)}/km)</span>`).join(' · ');
    extra = `<p class="hint">${m === 'pace' ? preview + ' …' : `Pro Runde ${fmtTime(limitFor(state, 0))} – das entspricht höchstens ${fmtPace(limitFor(state, 0), km)} min/km bei ${fmtKm(km)} km.`}</p>
      <div class="set-row"><div><b>Nächste Runde automatisch starten</b><span>${autoStartOn(state)
        ? 'An: Beim Zielschluss startet sofort die nächste Runde (Countdown und Schiffshorn). Die Pause ist also die Zeit, die vom Limit übrig bleibt. iPad-Bildschirm dafür anlassen.'
        : 'Aus: Nach dem Zielschluss startet die Rennleitung die nächste Runde von Hand, wie bei Pace & Pizza.'}</span></div>
        <button class="btn${autoStartOn(state) ? ' on' : ''}" data-action="auto-start">${autoStartOn(state) ? 'An' : 'Aus'}</button></div>
      <p class="hint">Gewertet wird nach geschafften Runden. Bei gleich vielen Runden liegt vorne, wer länger dabei war, danach die kleinere Gesamtzeit. Wer im Limit ins Ziel kommt, ist eine Runde weiter. Mit „Rennen beenden“ (Race Control) lässt sich das Rennen jederzeit abschließen.</p>`;
  }
  return `<section class="card">
      <h2>Spielmodus</h2>
      <div class="modes">${btns}</div>
      ${started ? '<p class="hint">Das Rennen hat begonnen. Den Modus kannst du erst nach „Event zurücksetzen“ ändern.</p>' : ''}
      <div class="fields" style="margin-top:16px">${fields}</div>
      ${extra}
    </section>`;
}

/* ---------- Einstellungen ---------- */

function renderSettings() {
  const s = state.settings;
  const started = hasStarted(state);
  const plist = state.participants.map(p => `
    <div class="prow">
      <input data-p="bib" data-id="${p.id}" value="${esc(p.bib)}" inputmode="numeric" placeholder="—" aria-label="Startnummer">
      <input data-p="name" data-id="${p.id}" value="${esc(p.name)}" autocomplete="off" autocorrect="off" aria-label="Name">
      <button class="btn kid-btn${p.kid ? ' on' : ''}" data-action="kid" data-id="${p.id}" aria-pressed="${p.kid ? 'true' : 'false'}">Kind</button>
      <code>${p.id}</code>
      <div class="p-dnf">${dnfButtons(p.id, true)}</div>
      <button class="icon-btn" data-action="del-participant" data-id="${p.id}" ${started ? 'disabled' : ''} aria-label="Löschen">✕</button>
    </div>`).join('');

  return `<div class="settings">
    ${renderModeCard()}
    <section class="card">
      <h2>Event</h2>
      <div class="fields">
        <label class="field wide"><span>Eventname</span><input data-set="eventName" value="${esc(s.eventName)}" autocomplete="off"></label>
        <label class="field"><span>Datum</span><input type="date" data-set="date" value="${esc(s.date)}"></label>
        <label class="field"><span>Ort (für die Urkunden)</span><input data-set="place" value="${esc(s.place || '')}" placeholder="z. B. Bad Wörishofen" autocomplete="off"></label>
        <label class="field"><span>Distanz pro Runde (km)</span><input data-set="distanceKm" value="${fmtKm(s.distanceKm)}" inputmode="decimal"></label>
      </div>
      <p class="hint">Die Pace wird automatisch aus Rundenzeit und Distanz berechnet (z. B. 4:18 min/km).${started ? ' <b>Das Rennen läuft:</b> Eine geänderte Distanz ändert alle Pace-Werte, nicht die Zeiten.' : ''}</p>
    </section>

    <section class="card">
      <h2>Teilnehmer <span class="count">${state.participants.length}</span></h2>
      ${modeOf(state) === 'pizza' ? '<p class="hint" style="margin:0 0 14px">Die Startnummer bestimmt die Laufrichtung: ungerade beginnt im Uhrzeigersinn, gerade dagegen. Nach jeder Runde wird getauscht. Ohne Startnummer zeigt die App keine Richtung.</p>' : ''}
      ${started ? '<p class="hint">Das Rennen hat begonnen. Namen und Startnummern lassen sich noch ändern, Hinzufügen und Löschen erst wieder nach „Event zurücksetzen“.</p>' : ''}
      <div class="plist">
        <div class="prow head"><span>Startnr.</span><span>Name</span><span>Kids</span><span>ID</span><span>Status</span><span></span></div>
        ${plist}
      </div>
      <div class="btn-row">
        ${started ? '' : '<button class="btn" data-action="add-participant">+ Teilnehmer hinzufügen</button>'}
        ${started ? '' : '<button class="btn" data-action="bulk-add">Namensliste einfügen</button>'}
        ${!started && state.participants.length ? '<button class="btn danger" data-action="clear-participants">Alle Teilnehmer löschen</button>' : ''}
        ${!started && !state.participants.length ? '<button class="btn" data-action="add-demo">10 Demo-Teilnehmer laden</button>' : ''}
      </div>
    </section>

    <section class="card">
      <h2>Zieleingabe, Scanner &amp; Töne</h2>
      <div class="set-row">
        <div><b>Töne</b><span>Kasse bei einer schnelleren Runde, traurige Trompete bei „nicht schneller“, Countdown und Schiffshorn beim Start, Glocke zur letzten Runde, Tarantella zum Schluss. Lautstärke über die iPad-Tasten.</span></div>
        <button class="btn${soundOn() ? ' on' : ''}" data-action="sound">${soundOn() ? 'An' : 'Aus'}</button>
      </div>
      <div class="btn-row sound-test">
        <button class="btn" data-action="sound-test" data-s="kasse">▶ Kasse</button>
        <button class="btn" data-action="sound-test" data-s="trompete">▶ Trompete</button>
        <button class="btn" data-action="sound-test" data-s="horn">▶ Schiffshorn</button>
        <button class="btn" data-action="sound-test" data-s="bonk">▶ Fehler</button>
        <button class="btn" data-action="sound-test" data-s="countdown">▶ Countdown</button>
        <button class="btn" data-action="sound-test" data-s="glocke">▶ Letzte Runde</button>
        <button class="btn" data-action="sound-test" data-s="finale">▶ Pizza-Finale</button>
      </div>
      <div class="set-row">
        <div><b>Start-Countdown</b><span>„Runde starten“ zählt 3 – 2 – 1 herunter, die Zeit startet genau beim langen Ton. Abbrechen ist während des Countdowns möglich.</span></div>
        <button class="btn${countdownOn() ? ' on' : ''}" data-action="countdown-toggle">${countdownOn() ? 'An' : 'Aus'}</button>
      </div>
      <div class="set-row">
        <div><b>Ziel-Leiste im Leaderboard</b><span>Unter dem Leaderboard: „Runde starten“ und während der Runde ein Button pro Läufer zum Antippen.</span></div>
        <button class="btn${finishBarEnabled() ? ' on' : ''}" data-action="finish-bar">${finishBarEnabled() ? 'An' : 'Aus'}</button>
      </div>
      <div class="set-row">
        <div><b>Bluetooth-Scanner</b><span>Scanner im Tastaturmodus (HID) mit dem iPad koppeln. Codes: <code>PP</code> + Startnummer, z. B. <code>PP07</code>. Start-Karte: <code>PPSTART</code>. Funktioniert auf jeder Seite der App.</span></div>
        <button class="btn" data-action="scan-test">Scanner testen</button>
      </div>
      <p class="hint scan-last">${lastScan ? `Zuletzt empfangen um ${fmtClock(lastScan.at)}: <b>„${esc(lastScan.raw)}“</b> → ${esc(lastScan.text)}` : 'Noch nichts empfangen. Einfach einen Code scannen, hier erscheint dann das Ergebnis.'}</p>
    </section>

    ${typeof renderPrintCard === 'function' ? renderPrintCard() : ''}

    <section class="card">
      <h2>Daten</h2>
      <div class="btn-row">
        <button class="btn" data-action="export-csv">CSV exportieren</button>
        <button class="btn" data-action="export-backup">Backup speichern</button>
        <button class="btn" data-action="import-backup">Backup laden</button>
        ${started ? '' : `<button class="btn" data-action="demo-race">Test: ${modeOf(state) === 'race' ? 'Rennen' : '3 Runden'} simulieren</button>`}
      </div>
      <input type="file" id="backup-file" accept=".json,application/json" hidden>
      <p class="hint">Alles wird nach jeder Eingabe automatisch auf diesem iPad gespeichert, auch ohne Internet. Das Backup ist eine zusätzliche Sicherheitskopie als Datei.</p>
    </section>

    <section class="card danger-zone">
      <h2>Event zurücksetzen</h2>
      <p class="hint">Löscht alle Zeiten, Strafen und Fertig-/Pause-Markierungen – erst nach Sicherheitsabfrage.</p>
      <button class="btn danger" data-action="reset-open">EVENT ZURÜCKSETZEN</button>
    </section>
    <p class="foot">PACE &amp; PIZZA · Version ${VERSION} · Teilnehmer-IDs für spätere QR-Codes: PAP001, PAP002 …</p>
  </div>`;
}

/* ---------- Overlay: Detailansicht & Zurücksetzen ---------- */

function openSheet(s) { sheet = s; renderSheet(true); }
function closeSheet() { sheet = null; renderSheet(true); }

function renderSheet(force, S) {
  const el = $('#sheet');
  if (!sheet) { el.hidden = true; el.innerHTML = ''; document.body.classList.remove('locked'); return; }
  // Nicht neu zeichnen, während jemand im Overlay tippt
  if (!force && !el.hidden && el.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
  let html = '';
  if (sheet.type === 'detail') html = renderDetail(S || standingsFor(state), sheet.id);
  if (sheet.type === 'reset') html = renderReset();
  if (!html) { sheet = null; return renderSheet(true); }
  el.innerHTML = `<div class="sheet-card">${html}</div>`;
  el.hidden = false;
  document.body.classList.add('locked');
}

function renderDetail(S, id) {
  if (modeOf(state) !== 'pizza') return renderModeDetail(S, id);
  const row = S.rows.find(r => r.p.id === id);
  if (!row) return '';
  const p = row.p, L = state.settings.laps, rounds = state.race.rounds;
  const rankLabel = row.dnf ? 'FERTIG' : row.aw ? 'AUSSER WERTUNG (PAUSIERT)' : row.rank ? `PLATZ ${row.rank}` : 'NOCH KEINE WERTUNG';

  let laps = '';
  for (let i = 0; i < L; i++) {
    const lap = row.laps[i];
    let time = '<b class="faint">—</b>', pace = '', note = '';
    if (lap && lap.sec != null) {
      time = `<b>${fmtTime(lap.sec)}</b>`;
      pace = `${lap.pace}/km`;
      if (lap.check === 'ok') note = '<span class="okmark">✓ schneller</span>';
      if (lap.check === 'bad') note = `<span class="pen">✕ ${lap.state === 'final' ? '+' + fmtTime(lap.penalty) : 'Strafe folgt'}</span>`;
      if (lap.state === 'provisional') note += ' <span class="faint">vorläufig</span>';
    } else if (lap && lap.state === 'pause') time = '<b class="faint">Pause</b>';
    else if (lap && lap.state === 'stopped') time = '<b class="faint">Fertig</b>';
    else if (lap && lap.state === 'out') time = '<b class="faint">—</b>';
    else if (lap && lap.state === 'waiting') time = '<b class="faint">unterwegs</b>';
    laps += `<div class="d-lap${lap && lap.check === 'bad' ? ' bad' : ''}"><span class="d-l">Runde ${i + 1}</span>${time}<small>${pace}</small><span class="d-x">${note}</span></div>`;
  }

  let edit = '';
  rounds.forEach((round, r) => {
    const dnf = isDnfIn(state.race, id, r);
    const ms = round.finishes[id];
    edit += `<div class="e-row"><span>Runde ${r + 1}</span>
      <input id="t-${id}-${r}" value="${ms !== undefined ? fmtTime(toSec(ms)) : ''}" placeholder="mm:ss" inputmode="numeric" autocomplete="off" ${dnf ? 'disabled' : ''}>
      <button class="btn" data-action="save-time" data-id="${id}" data-round="${r}" ${dnf ? 'disabled' : ''}>Speichern</button></div>`;
  });
  const isDnf = state.race.dnf[id] !== undefined;

  return `
    <button class="close" data-action="close" aria-label="Schließen">✕</button>
    <div class="d-name">${esc(p.name)}</div>
    <div class="d-meta">Startnr. ${esc(bibLabel(p))} · ID ${p.id}</div>
    <div class="d-rank">${rankLabel}</div>
    <div class="d-laps">${laps}</div>
    <div class="d-sum">
      <div><span class="d-l">Strafen</span><b class="${row.penaltySum ? 'pen' : ''}">${fmtTime(row.penaltySum)}</b></div>
      <div><span class="d-l">Gesamt</span><b>${row.done ? fmtTime(row.total) : '–'}</b></div>
    </div>
    ${(() => {
      const e = computePrecision(state, S).byId[id];
      if (!e || !e.eligible) return '';
      return `<div class="d-prec"><span class="d-l">Präzision</span><b>Platz ${e.rank}</b>
        <span>${e.violations} ${e.violations === 1 ? 'Verstoß' : 'Verstöße'} · Differenz R1→R${e.lastIdx + 1}: ${fmtTime(e.diff)}</span></div>`;
    })()}
    <div class="btn-row"><button class="btn" data-action="cert-one" data-id="${id}">Urkunde als PDF</button></div>
    <div class="d-admin">
      <h3>Korrektur</h3>
      ${rounds.length ? edit : '<p class="hint">Noch keine Runde gestartet.</p>'}
      <p class="hint">Format mm:ss, z. B. 9:42. Feld leeren und speichern löscht die Zeit. Strafen und Platzierungen werden sofort neu berechnet.</p>
      ${dnfButtons(id)}
    </div>`;
}

// Buttons „Fertig“ / „Weiterlaufen“ (+ „Versehen“) für Detailansicht und Teilnehmerliste
function dnfButtons(id, compact = false) {
  const st = raceStatus(state);
  if (modeOf(state) !== 'pizza') {
    if (state.race.dnf[id] === undefined) {
      if (st.phase === 'finished') return '';
      if (isElim(state) && elimTrack(state).out[id]) return compact ? '<span class="faint">raus</span>' : '';
      if (modeOf(state) === 'race' && state.race.start && raceSplits(state, id).length >= state.settings.laps) return compact ? '<span class="faint">im Ziel</span>' : '';
      return `<button class="btn danger" data-action="dnf" data-id="${id}" data-on="1">Aufgeben</button>`;
    }
    return canUndoDnf(state, id) ? `<button class="btn" data-action="dnf-undo" data-id="${id}">${compact ? 'Versehen' : 'Versehen – wieder im Rennen'}</button>` : (compact ? '<span class="faint">aufgegeben</span>' : '');
  }
  if (state.race.dnf[id] === undefined) {
    if (st.phase === 'finished') return '';
    return `<button class="btn danger" data-action="dnf" data-id="${id}" data-on="1">${compact ? 'Fertig' : 'Fertig / Pause'}</button>`;
  }
  const rejoin = st.phase === 'running' ? st.r + 1 : state.race.rounds.length;
  const from = state.race.dnf[id];
  let html = '';
  if (canUndoDnf(state, id)) html += `<button class="btn" data-action="dnf-undo" data-id="${id}">${compact ? 'Versehen' : `Versehen – zurück in Runde ${from + 1}`}</button>`;
  if (rejoin <= from || rejoin < state.settings.laps) {
    const r = Math.max(rejoin, from);
    html += `<button class="btn primary" data-action="dnf" data-id="${id}" data-on="0">${compact ? 'Weiter' : `Weiterlaufen ab Runde ${r + 1}`}</button>`;
  }
  return html;
}

function renderReset() {
  return `
    <button class="close" data-action="close" aria-label="Schließen">✕</button>
    <div class="d-name">Event zurücksetzen</div>
    <p class="warn">Alle Rundenzeiten, Strafen und Fertig-/Pause-Markierungen werden gelöscht. Das lässt sich nicht rückgängig machen.</p>
    <div class="btn-row"><button class="btn" data-action="export-csv">Vorher CSV exportieren</button><button class="btn" data-action="export-backup">Vorher Backup speichern</button></div>
    <label class="check"><input type="checkbox" id="reset-keep" checked> Teilnehmer und Einstellungen behalten</label>
    <label class="field"><span>Zum Bestätigen <b>RESET</b> eintippen</span><input id="reset-confirm" autocomplete="off" autocorrect="off" autocapitalize="characters"></label>
    <div class="btn-row"><button class="btn danger" id="reset-btn" data-action="reset-do" disabled>Endgültig zurücksetzen</button><button class="btn" data-action="close">Abbrechen</button></div>`;
}

/* ---------- Eigener Bestätigungsdialog (große Buttons, funktioniert überall) ---------- */

let confirmResolve = null;

function askConfirm(title, text, okLabel = 'OK', danger = false) {
  if (confirmResolve) closeConfirm(false);
  const el = $('#confirm');
  el.innerHTML = `<div class="sheet-card confirm-card" role="alertdialog" aria-modal="true">
    <div class="c-title">${esc(title)}</div>
    <p class="c-text">${esc(text)}</p>
    <div class="c-actions">
      <button class="btn" data-action="confirm-no">Abbrechen</button>
      <button class="btn ${danger ? 'danger' : 'primary'}" data-action="confirm-yes">${esc(okLabel)}</button>
    </div></div>`;
  el.hidden = false;
  return new Promise(resolve => { confirmResolve = resolve; });
}

// Eingabedialog (eine Zeile oder mehrzeilig). Ergebnis: Text oder null bei Abbrechen.
async function askText(title, text, okLabel = 'OK', { multiline = false, placeholder = '' } = {}) {
  if (confirmResolve) closeConfirm(false);
  const el = $('#confirm');
  const field = multiline
    ? `<textarea id="ask-input" rows="8" placeholder="${esc(placeholder)}" autocomplete="off" autocorrect="off"></textarea>`
    : `<input id="ask-input" placeholder="${esc(placeholder)}" autocomplete="off" autocorrect="off" enterkeyhint="done">`;
  el.innerHTML = `<div class="sheet-card confirm-card" role="dialog" aria-modal="true">
    <div class="c-title">${esc(title)}</div>
    <p class="c-text">${esc(text)}</p>
    <div class="c-field">${field}</div>
    <div class="c-actions">
      <button class="btn" data-action="confirm-no">Abbrechen</button>
      <button class="btn primary" data-action="confirm-yes">${esc(okLabel)}</button>
    </div></div>`;
  el.hidden = false;
  setTimeout(() => { const f = $('#ask-input'); if (f) f.focus(); }, 50);
  const res = await new Promise(resolve => { confirmResolve = resolve; });
  return typeof res === 'string' ? res : null;
}

// Namensliste (eine Person pro Zeile, z. B. aus Microsoft Forms kopiert) in Namen zerlegen
function parseNameList(text) {
  return String(text || '').split(/\r?\n/)
    .map(l => l.split(/[\t;]/)[0].replace(/^\s*(\d+[.)]\s*|[-•*]\s*)/, '').trim())
    .filter(Boolean);
}

function closeConfirm(result) {
  const el = $('#confirm');
  el.hidden = true;
  el.innerHTML = '';
  const r = confirmResolve;
  confirmResolve = null;
  if (r) r(result);
}

/* ---------- Kleine Helfer ---------- */

function toast(msg, isError = false) {
  const el = $('#toast');
  el.textContent = msg;
  el.className = 'toast' + (isError ? ' err' : '');
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, isError ? 3200 : 2200);
}

async function shareFile(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  try {
    const file = new File([blob], filename, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: filename });
      return;
    }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function fileStamp() {
  const d = new Date();
  return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') +
    '-' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0');
}

async function importBackup(file) {
  try {
    const d = JSON.parse(await file.text());
    if (!isValidState(d)) { toast('Diese Datei ist kein gültiges Backup.', true); return; }
    if (!(await askConfirm('Backup laden?', 'Die aktuellen Daten auf diesem iPad werden durch das Backup ersetzt.', 'Backup laden', true))) return;
    state = d;
    commit();
    toast('Backup geladen');
  } catch (e) { toast('Backup konnte nicht gelesen werden.', true); }
}

async function updateWakeLock() {
  const ph = raceStatus(state).phase;
  const want = (ph === 'running' || ph === 'break') && !document.hidden;
  try {
    if (want && !wakeLock && 'wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!want && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) { /* nicht unterstützt – Auto-Sperre am iPad ausschalten */ }
}

/* ---------- Eingaben ---------- */

async function onClick(e) {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const a = el.dataset.action, id = el.dataset.id;
  if (el.tagName === 'BUTTON' && typeof el.blur === 'function') el.blur(); // Scanner-Enter darf keinen Button erneut auslösen

  if (a === 'confirm-yes' || a === 'confirm-no' || a === 'confirm-bg') {
    if (a === 'confirm-bg' && e.target !== el) return;
    const inp = $('#ask-input');
    closeConfirm(a === 'confirm-yes' ? (inp ? inp.value : true) : false);
    return;
  }
  if (confirmResolve) return;

  switch (a) {
    case 'view':
      view = el.dataset.view;
      try { localStorage.setItem(VIEW_KEY, view); } catch (_) {}
      if (sheet) closeSheet();
      window.scrollTo(0, 0);
      render();
      break;

    case 'start':
      beginStart('tap');
      break;
    case 'countdown-cancel':
      cancelCountdown();
      break;
    case 'cancel-start':
      if (await askConfirm('Start zurücknehmen?', 'Die Runde gilt dann als nicht gestartet. Danach kann sie neu gestartet werden.', 'Start zurücknehmen')) act(cancelStart);
      break;

    case 'finish-chip':
      recordFinish(id, 'tap');
      break;

    case 'finish-bar':
      state.settings.finishBar = !finishBarEnabled();
      commit();
      break;

    case 'sound':
      state.settings.sound = !soundOn();
      commit();
      if (soundOn()) playSound('kasse');
      break;
    case 'countdown-toggle':
      state.settings.countdown = !countdownOn();
      commit();
      break;
    case 'sound-test':
      playSound(el.dataset.s, true);
      break;

    case 'scan-test':
      scanFeedback('info', 'Scanner-Test', 'Jetzt einen QR-Code scannen – das Ergebnis erscheint hier.', true);
      break;

    case 'runner':
      if (correctionMode) openSheet({ type: 'detail', id });
      else recordFinish(id, 'tap');
      break;

    case 'undo-one': {
      if (modeOf(state) === 'race') {
        const sp = raceSplits(state, id);
        if (!sp.length) break;
        const p = findP(state, id);
        if (!(await askConfirm(`${p ? p.name : id} zurücknehmen?`,
          `Die letzte Zieldurchfahrt (Runde ${sp.length}, ${fmtTime(toSec(sp[sp.length - 1]))}) wird entfernt.`, 'Zurücknehmen'))) break;
        const res = act(undoFinish, id);
        if (res.ok) toast(`Zurückgenommen: ${p ? p.name : id}`);
        break;
      }
      const ri = state.race.rounds.length - 1;
      const round = state.race.rounds[ri];
      if (!round || round.finishes[id] === undefined) break;
      const p = findP(state, id);
      const reopen = raceStatus(state).phase !== 'running';
      if (!(await askConfirm(`${p ? p.name : id} zurücknehmen?`,
        `Der Zieleinlauf in Runde ${ri + 1} (${fmtTime(toSec(round.finishes[id]))}) wird entfernt. Danach kann ${p ? p.name : id} neu angetippt werden.` +
        (reopen ? ' Die Runde ist dann wieder offen.' : ''), 'Zurücknehmen'))) break;
      const res = act(undoFinish, id);
      if (res.ok) toast(`Zurückgenommen: ${p ? p.name : id}`);
      break;
    }
    case 'ranking':
      ranking = el.dataset.r === 'precision' ? 'precision' : 'main';
      try { localStorage.setItem(RANK_KEY, ranking); } catch (_) {}
      render();
      break;

    case 'theme':
      theme = theme === 'sun' ? 'dark' : 'sun';
      try { localStorage.setItem(THEME_KEY, theme); } catch (_) {}
      applyTheme();
      render();
      break;

    case 'toggle-correction':
      correctionMode = !correctionMode;
      render();
      break;

    case 'detail': openSheet({ type: 'detail', id }); break;
    case 'close': closeSheet(); break;
    case 'sheet-bg': if (e.target === el) closeSheet(); break;

    case 'save-time': {
      const r = Number(el.dataset.round);
      const v = $(`#t-${id}-${r}`).value.trim();
      if (document.activeElement) document.activeElement.blur();
      if (!v) {
        if (await askConfirm(`Zeit löschen?`, `Die Zeit von Runde ${r + 1} wird gelöscht.`, 'Zeit löschen', true)) { const res = act(setLapTime, id, r, null); if (res.ok) toast(`Runde ${r + 1}: Zeit gelöscht`); }
      } else {
        const sec = parseTime(v);
        if (sec == null) toast('Zeit bitte als mm:ss eingeben, z. B. 9:42', true);
        else { const res = act(setLapTime, id, r, sec); if (res.ok) toast(`Runde ${r + 1} korrigiert: ${fmtTime(sec)}`); }
      }
      renderSheet(true);
      break;
    }
    case 'dnf': {
      const on = el.dataset.on === '1';
      const p = findP(state, id);
      if (modeOf(state) !== 'pizza') {
        if (on && !(await askConfirm(`${p.name} gibt auf?`,
          `${p.name} wird ab sofort nicht mehr erwartet und scheidet aus. Bis zum Ende der Runde lässt sich das als Versehen zurücknehmen.`, 'Aufgeben', true))) break;
        const res = act(setDnf, id, on);
        if (res.ok) toast(on ? `${p.name} hat aufgegeben` : `${p.name} ist wieder im Rennen`);
        renderSheet(true);
        break;
      }
      if (on && !(await askConfirm(`${p.name} auf „Fertig“ setzen?`,
        `${p.name} wird ab sofort nicht mehr erwartet, niemand muss warten. Mit „Weiterlaufen“ kann ${p.name} vor einer späteren Runde wieder einsteigen – dann außer Wertung.`,
        'Fertig', true))) break;
      const res = act(setDnf, id, on);
      if (res.ok) toast(on ? `${p.name}: Fertig ab Runde ${res.round + 1}` : `${p.name}: läuft wieder mit ab Runde ${res.round + 1}`);
      renderSheet(true);
      break;
    }
    case 'dnf-undo': {
      const p = findP(state, id);
      const res = act(setDnf, id, false, 'undo');
      if (res.ok) toast(`${p.name}: wieder in Runde ${res.round + 1}`);
      renderSheet(true);
      break;
    }

    case 'kid': {
      const p = findP(state, id);
      if (!p) break;
      p.kid = !p.kid;
      commit();
      break;
    }
    case 'cert-one': case 'cert-all': case 'cert-each': case 'qr-cards': case 'qr-labels':
      runPrint(a, id);
      break;
    case 'cert-open':
      view = 'settings';
      if (sheet) closeSheet();
      render();
      setTimeout(() => { const c = $('#print-card'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
      break;
    case 'set-mode': {
      const res = act(setMode, el.dataset.m);
      if (res.ok) { correctionMode = false; toast(`Spielmodus: ${MODES[modeOf(state)].name}`); }
      break;
    }
    case 'auto-start':
      state.settings.autoStart = !autoStartOn(state);
      commit();
      break;
    case 'end-race': {
      if (!(await askConfirm('Rennen beenden?', isElim(state)
        ? 'Die laufende Runde wird sofort abgeschlossen: Wer noch unterwegs ist, bekommt diese Runde nicht mehr gewertet. Danach steht der Endstand fest.'
        : 'Wer noch nicht alle Runden geschafft hat, wird nach gelaufenen Runden und Zeit gewertet. Danach steht der Endstand fest.', 'Rennen beenden', true))) break;
      const res = act(endRace);
      if (res.ok) toast('Rennen beendet');
      break;
    }
    case 'laps': {
      const min = Math.max(1, modeOf(state) === 'race' ? Math.max(0, ...Object.values(state.race.splits || {}).map(a => a.length)) : state.race.rounds.length);
      state.settings.laps = Math.min(20, Math.max(min, state.settings.laps + Number(el.dataset.d)));
      commit();
      break;
    }
    case 'add-participant': {
      const nid = addParticipant(state, 'Teilnehmer ' + (state.participants.length + 1), nextBib(state));
      commit();
      const inp = $(`input[data-p="name"][data-id="${nid}"]`);
      if (inp) { inp.focus(); inp.select(); }
      break;
    }
    case 'del-participant': {
      const p = findP(state, id);
      if (p && await askConfirm(`${p.name} löschen?`, `Teilnehmer ${p.id} wird aus der Liste entfernt.`, 'Löschen', true)) {
        state.participants = state.participants.filter(x => x.id !== id);
        delete state.race.dnf[id];
        if (state.race.skip) delete state.race.skip[id];
        commit();
      }
      break;
    }
    case 'quick-add': {
      if (hasStarted(state)) break;
      const bib = nextBib(state);
      const name = await askText('Teilnehmer hinzufügen', `Bekommt automatisch die Startnummer ${bib}.`, 'Hinzufügen', { placeholder: 'Name' });
      if (name && name.trim()) {
        addParticipant(state, name.trim(), bib);
        commit();
        toast(`${name.trim()} hinzugefügt · Nr. ${bib}`);
      }
      break;
    }
    case 'bulk-add': {
      if (hasStarted(state)) break;
      const text = await askText('Namensliste einfügen', 'Eine Person pro Zeile, z. B. aus der Microsoft-Forms-Auswertung kopiert. Startnummern werden fortlaufend vergeben.', 'Hinzufügen', { multiline: true, placeholder: 'Anna Huber\nBen Maier\n…' });
      const names = parseNameList(text);
      if (!names.length) break;
      names.forEach(n => addParticipant(state, n, nextBib(state)));
      commit();
      toast(`${names.length} Teilnehmer hinzugefügt`);
      break;
    }
    case 'clear-participants': {
      if (hasStarted(state)) break;
      if (!(await askConfirm('Alle Teilnehmer löschen?', `Alle ${state.participants.length} Teilnehmer werden entfernt, z. B. um die Demo-Teilnehmer vor dem Eintragen der echten Liste loszuwerden. Die Nummerierung beginnt danach wieder bei 1.`, 'Alle löschen', true))) break;
      state.participants = [];
      state.race = emptyRace();
      state.nextId = 1;
      commit();
      toast('Alle Teilnehmer gelöscht');
      break;
    }
    case 'add-demo':
      DEMO_NAMES.forEach((n, i) => addParticipant(state, n, String(i + 1)));
      commit();
      break;
    case 'demo-race':
      if (await askConfirm('Testdaten erzeugen?', 'Es werden 3 Runden mit Zufallszeiten eingetragen. Vor dem echten Rennen über „Event zurücksetzen“ wieder löschen.', 'Testdaten erzeugen')) {
        const res = act(simulateDemo);
        if (res.ok) { view = 'board'; render(); toast('Testdaten eingetragen'); }
      }
      break;

    case 'export-csv':
      shareFile(`pace-pizza-ergebnis-${fileStamp()}.csv`, buildCsv(state), 'text/csv');
      break;
    case 'export-backup':
      shareFile(`pace-pizza-backup-${fileStamp()}.json`, JSON.stringify(state, null, 1), 'application/json');
      break;
    case 'import-backup':
      $('#backup-file').click();
      break;

    case 'reset-open': openSheet({ type: 'reset' }); break;
    case 'reset-do': {
      if ($('#reset-confirm').value.trim().toUpperCase() !== 'RESET') break;
      if ($('#reset-keep').checked) state.race = emptyRace();
      else state = defaultState(false);
      correctionMode = false;
      sheet = null;
      commit();
      toast('Event wurde zurückgesetzt');
      break;
    }
  }
}

function onChange(e) {
  const t = e.target;
  if (t.id === 'backup-file') { if (t.files[0]) importBackup(t.files[0]); t.value = ''; return; }
  if (t.id === 'cert-pick') { certPick = t.value; render(); return; }

  if (t.dataset.set) {
    const k = t.dataset.set;
    if (k === 'distanceKm') {
      const v = parseFloat(t.value.replace(',', '.'));
      if (!(v > 0 && v < 100)) { toast('Bitte eine gültige Distanz eingeben, z. B. 2,10', true); t.value = fmtKm(state.settings.distanceKm); return; }
      state.settings.distanceKm = Math.round(v * 1000) / 1000;
      t.value = fmtKm(state.settings.distanceKm);
    } else if (k === 'limitSec' || k === 'limitStep') {
      const v = t.value.trim() === '' || /^0+([:.,]0+)?$/.test(t.value.trim()) ? 0 : parseTime(t.value);
      if (v == null || (k === 'limitSec' && v < MIN_LIMIT)) {
        toast(k === 'limitSec' ? 'Bitte ein Zeitlimit von mindestens 1:00 eingeben, z. B. 15:00' : 'Bitte als mm:ss eingeben, z. B. 0:30', true);
        t.value = fmtTime(state.settings[k]) || '00:00';
        return;
      }
      state.settings[k] = v;
      commit(); // Vorschau der Limits aktualisieren
      return;
    } else if (k === 'eventName') {
      state.settings.eventName = t.value.trim() || 'PACE & PIZZA RUN 2026';
      t.value = state.settings.eventName;
    } else {
      state.settings[k] = t.value.trim();
    }
    saveState();
    if (view === 'settings' && ['place', 'date', 'eventName'].includes(k)) render(); // Urkunden-Vorschau aktualisieren
    return;
  }

  if (t.dataset.p) {
    const p = findP(state, t.dataset.id);
    if (!p) return;
    if (t.dataset.p === 'name') {
      const v = t.value.trim();
      if (!v) { t.value = p.name; return; }
      p.name = v;
    } else {
      p.bib = t.value.trim();
    }
    saveState();
  }
}

function onInput(e) {
  if (e.target.id === 'reset-confirm') {
    $('#reset-btn').disabled = e.target.value.trim().toUpperCase() !== 'RESET';
  }
}

function boot() {
  state = loadState();
  lastPhase = raceStatus(state).phase;
  try { view = localStorage.getItem(VIEW_KEY) || 'board'; } catch (_) {}
  if (!['board', 'control', 'settings'].includes(view)) view = 'board';
  try { theme = localStorage.getItem(THEME_KEY) === 'sun' ? 'sun' : 'dark'; } catch (_) {}
  try { ranking = localStorage.getItem(RANK_KEY) === 'precision' ? 'precision' : 'main'; } catch (_) {}
  applyTheme();

  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('input', onInput);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); updateWakeLock(); if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {}); } });
  window.addEventListener('storage', e => { if (e.key === STORAGE_KEY) { state = loadState(); render(); } });
  let fitTimer = null;
  const refit = () => { clearTimeout(fitTimer); fitTimer = setTimeout(fitLayout, 120); };
  window.addEventListener('resize', refit);
  window.addEventListener('orientationchange', refit);
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target && e.target.id === 'ask-input' && e.target.tagName === 'INPUT') { e.preventDefault(); closeConfirm(e.target.value); }
  });
  document.addEventListener('keydown', onScannerKey);
  document.addEventListener('pointerdown', unlockAudio, { passive: true });
  document.addEventListener('touchend', unlockAudio, { passive: true });
  document.addEventListener('keydown', unlockAudio);
  window.PacePizza.sounds = SOUNDS; // für Tests
  window.PacePizza.scan = handleScan; // für Tests ohne Scanner: PacePizza.scan('PP07')

  render();
  updateWakeLock();
  setInterval(tick, 250);
  setInterval(autoTick, 250);

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

if (typeof module !== 'undefined' && module.exports) {
  // Nur für automatische Tests (Node.js); im Browser wird boot() ausgeführt.
  module.exports = {
    defaultState, canUndoDnf, runnerStatus, shortName, parseScan, findByBib, parseNameList, direction, directionIndex, nextBib, computeStandings, computePrecision, rankMoves, undoFinish, raceStatus, startRound, cancelStart, finishRunner,
    undoLastFinish, setLapTime, setDnf, simulateDemo, buildCsv, parseTime, fmtTime, fmtPace,
    MODES, modeOf, setMode, limitFor, endRace, standingsFor, elimTrack, computeRaceStandings, computeElimStandings
  };
} else {
  boot();
}

