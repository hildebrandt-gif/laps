/*
  Last One Standing (Modus los)
  Start im festen Takt. Wer nicht vor dem Zielschluss (= nächster Start) zurück ist, scheidet aus.
  Die meisten Regeln gelten genauso für Pace Race (siehe pace-race.test.js).
*/
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { t, ms, T0 } from './hilfen/zeit.js';
import { fuerTreiber } from './treiber/alle.js';

fuerTreiber(({ openApp, it21, itNeu, describe21, describeNeu }) => {

let app;
afterEach(() => app && app.close());

const LIMIT = ms('15:00');
const R1 = T0, R2 = R1 + LIMIT, R3 = R2 + LIMIT, R4 = R3 + LIMIT;

function los(participants = ['Anna', 'Ben', 'Cem', 'Dana'], settings = {}) {
  app = openApp().setup({ mode: 'los', limitSec: 900, distanceKm: 2.1, participants, ...settings });
  return app;
}
// Runde starten, Zeiten eintragen, Zielschluss auslösen (wer fehlt, scheidet aus)
function roundWithCutoff(startAt, times) {
  app.round(startAt, times);
  app.closeRound(startAt + LIMIT);
}

describe('Last One Standing · Zeitlimit je Runde', () => {
  beforeEach(() => los());

  it('jede Runde hat dasselbe Zeitlimit; es wird beim Start in der Runde gespeichert', () => {
    expect([1, 2, 3, 10].map(app.limitFor)).toEqual([900, 900, 900, 900]);
    expect(app.status()).toEqual({ phase: 'ready', next: 1, nextLimit: 900 });
    expect(app.start(R1)).toMatchObject({ ok: true, limit: 900 });
    expect(app.roundData(1)).toMatchObject({ start: R1, limit: 900 });
    expect(app.status()).toMatchObject({ phase: 'running', round: 1, limit: 900, cutoffAt: R1 + LIMIT });
  });

  it('ein später geändertes Limit gilt nur für Runden, die danach starten', () => {
    app.start(R1);
    app.changeSettings({ limitSec: 600 });
    expect(app.status().limit).toBe(900);
    expect(app.finish('Anna', R1 + ms('14:00'))).toMatchObject({ ok: true });
    expect(app.status().nextLimit).toBeUndefined();
    for (const n of ['Ben', 'Cem', 'Dana']) app.finish(n, R1 + ms('14:30'));
    expect(app.status()).toMatchObject({ phase: 'break', nextLimit: 600 });
  });

  it('Zieleinlauf innerhalb des Limits: geschafft, mit Puffer bis zum Zielschluss', () => {
    app.start(R1);
    expect(app.finish('Anna', R1 + ms('12:00'))).toMatchObject({ ok: true, sec: 720 });
    expect(app.standings().by.Anna.laps[0]).toMatchObject({ state: 'provisional', ok: true, sec: 720, buffer: 180, limit: 900 });
  });

  it('genau im Limit (15:00) zählt noch', () => {
    app.start(R1);
    expect(app.finish('Anna', R1 + ms('15:00'))).toMatchObject({ ok: true, sec: 900 });
    expect(app.standings().by.Anna.laps[0]).toMatchObject({ ok: true, buffer: 0 });
  });

  it('über dem Limit: der Zieleinlauf wird abgelehnt und nicht gespeichert', () => {
    app.start(R1);
    expect(app.finish('Anna', R1 + ms('15:01'))).toEqual({ ok: false, grund: 'limit-ueberschritten' });
    expect(app.roundData(1).finishes).toEqual({});
    expect(app.status().phase).toBe('running'); // ausgeschieden ist Anna erst mit dem Zielschluss
  });

  it('das kürzeste mögliche Limit ist 1:00; ohne gültige Einstellung gelten 15:00', () => {
    los(['Anna', 'Ben'], { limitSec: 30 });
    expect(app.limitFor(1)).toBe(60);
    los(['Anna', 'Ben'], { limitSec: 0 });
    expect(app.limitFor(1)).toBe(900);
  });
});

describe('Last One Standing · Zielschluss und Ausscheiden', () => {
  beforeEach(() => los());

  it('vor dem Zielschluss passiert nichts; beim Zielschluss scheidet aus, wer noch unterwegs ist', () => {
    app.round(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    expect(app.closeRound(R1 + LIMIT - 1)).toBe(false);
    expect(app.status()).toMatchObject({ phase: 'running', finished: ['Anna', 'Ben', 'Cem'] });
    expect(app.closeRound(R1 + LIMIT)).toBe(true);
    expect(app.roundData(1).closed).toBe(true);
    expect(app.status()).toMatchObject({ phase: 'break', round: 1, next: 2, survivors: ['Anna', 'Ben', 'Cem'] });
    expect(app.standings().by.Dana).toMatchObject({ status: 'out', out: { round: 1, reason: 'time' }, done: 0 });
    expect(app.standings().by.Dana.laps).toEqual([{ state: 'late' }]);
  });

  it('sind alle vor dem Zielschluss zurück, ist die Runde sofort vollständig; der nächste Start bleibt im Takt', () => {
    app.round(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00', Dana: '14:30' });
    expect(app.status()).toMatchObject({ phase: 'break', next: 2, nextAt: R1 + LIMIT });
    expect(app.standings().by.Anna.laps[0].state).toBe('final');
  });

  it('wer ausgeschieden ist, läuft in der nächsten Runde nicht mehr mit und wird nicht mehr erfasst', () => {
    roundWithCutoff(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    app.start(R2);
    expect(app.status().active).toEqual(['Anna', 'Ben', 'Cem']);
    expect(app.finish('Dana', R2 + ms('10:00'))).toEqual({ ok: false, grund: 'ausgeschieden' });
    expect(app.standings().by.Dana.laps).toEqual([{ state: 'late' }, null]);
  });

  it('nach dem Zielschluss gibt es keine laufende Runde mehr: verspätete Erfassung wird abgelehnt', () => {
    roundWithCutoff(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    expect(app.finish('Dana', R1 + LIMIT + 500)).toEqual({ ok: false, grund: 'keine-runde' });
  });

  it('eine Korrektur über das Limit hinaus lässt die Person in dieser Runde ausscheiden', () => {
    roundWithCutoff(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    expect(app.setLapTime('Cem', 1, '15:30')).toEqual({ ok: true });
    expect(app.standings().by.Cem).toMatchObject({ status: 'out', out: { round: 1, reason: 'time' }, done: 0 });
    expect(app.standings().by.Cem.laps[0]).toMatchObject({ state: 'late', sec: 930 });
    expect(app.status().survivors).toEqual(['Anna', 'Ben']);
  });

  it('eine Zeit lässt sich nur für Runden korrigieren, in denen die Person noch im Rennen war', () => {
    roundWithCutoff(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    app.start(R2);
    expect(app.setLapTime('Dana', 2, '12:00')).toEqual({ ok: false, grund: 'nicht-mitgelaufen' });
    expect(app.setLapTime('Dana', 1, '14:50')).toEqual({ ok: true }); // nachgetragen: Dana hat Runde 1 doch geschafft
    expect(app.status().active).toEqual(['Anna', 'Ben', 'Cem', 'Dana']);
  });
});

describe('Last One Standing · Rennende und Wertungsreihenfolge', () => {
  /*
            Runde 1   Runde 2   Runde 3
    Anna    12:00     12:30     13:00     → letzte im Rennen, 3 Runden, 2250 s
    Ben     13:00     13:30     –         → ausgeschieden in Runde 3, 2 Runden, 1590 s
    Cem     14:00     –                   → ausgeschieden in Runde 2, 1 Runde, 840 s
    Dana    –                             → ausgeschieden in Runde 1, 0 Runden
  */
  const fullRace = () => {
    roundWithCutoff(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    roundWithCutoff(R2, { Anna: '12:30', Ben: '13:30' });
    roundWithCutoff(R3, { Anna: '13:00' });
  };
  beforeEach(() => los());

  it('das Rennen endet, sobald höchstens eine Person übrig ist', () => {
    roundWithCutoff(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    expect(app.status().phase).toBe('break');
    roundWithCutoff(R2, { Anna: '12:30', Ben: '13:30' });
    expect(app.status().phase).toBe('break');
    roundWithCutoff(R3, { Anna: '13:00' });
    expect(app.status()).toMatchObject({ phase: 'finished', round: 3, survivors: ['Anna'] });
    expect(app.start(R4)).toEqual({ ok: false, grund: 'beendet' });
  });

  it('Wertung: mehr geschaffte Runden liegt vorne', () => {
    fullRace();
    expect(app.standings().rows.map(r => [r.name, r.rank, r.done, r.total, r.out && r.out.round])).toEqual([
      ['Anna', 1, 3, 2250, null],
      ['Ben', 2, 2, 1590, 3],
      ['Cem', 3, 1, 840, 2],
      ['Dana', 4, 0, 0, 1]
    ]);
  });

  it('auch Ausgeschiedene haben einen Platz', () => {
    fullRace();
    expect(app.ranks()).toEqual({ Anna: 1, Ben: 2, Cem: 3, Dana: 4 });
  });

  itNeu('schafft in der letzten Runde niemand das Limit, teilen sich alle mit gleich vielen Runden den Platz (docs/05, Entscheidung 6)', () => {
    roundWithCutoff(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    roundWithCutoff(R2, { Anna: '12:30', Ben: '11:00' });
    roundWithCutoff(R3, {});
    expect(app.status()).toMatchObject({ phase: 'finished', survivors: [] });
    expect(app.standings().rows.map(r => [r.name, r.rank, r.done])).toEqual([['Anna', 1, 2], ['Ben', 1, 2], ['Cem', 3, 1], ['Dana', 4, 0]]);
  });

  it21('schafft in der letzten Runde niemand das Limit, entscheidet bei gleich vielen Runden die kleinere Gesamtzeit', () => {
    roundWithCutoff(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    roundWithCutoff(R2, { Anna: '12:30', Ben: '11:00' });
    roundWithCutoff(R3, {});
    expect(app.status()).toMatchObject({ phase: 'finished', survivors: [] });
    expect(app.standings().rows.map(r => [r.name, r.rank, r.done, r.total])).toEqual([
      ['Ben', 1, 2, 1440], ['Anna', 2, 2, 1470], ['Cem', 3, 1, 840], ['Dana', 4, 0, 0]
    ]);
  });

  it('gleiche Runden, gleich lange dabei, gleiche Gesamtzeit = gleicher Platz (1, 1, 3)', () => {
    roundWithCutoff(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    roundWithCutoff(R2, { Anna: '13:00', Ben: '12:00' });
    roundWithCutoff(R3, {});
    expect(app.standings().rows.map(r => [r.name, r.rank, r.total])).toEqual([['Anna', 1, 1500], ['Ben', 1, 1500], ['Cem', 3, 840], ['Dana', 4, 0]]);
  });

  itNeu('während des Rennens zählt nur die Rundenzahl; wer noch im Rennen ist, steht in der Liste weiter oben', () => {
    app.round(R1, { Anna: '12:00', Ben: '11:00', Cem: '14:00', Dana: '14:30' });
    app.setDnf('Ben', true);
    app.start(R2);
    expect(app.standings().rows.map(r => [r.name, r.rank, r.done])).toEqual([['Anna', 1, 1], ['Cem', 1, 1], ['Dana', 1, 1], ['Ben', 1, 1]]);
  });

  it21('bei gleich vielen Runden liegt vorne, wer länger dabei war (noch im Rennen vor „aufgegeben“)', () => {
    app.round(R1, { Anna: '12:00', Ben: '11:00', Cem: '14:00', Dana: '14:30' });
    app.setDnf('Ben', true); // gibt in der Pause auf, hat die schnellste Runde
    app.start(R2);
    // Runde 2 läuft: alle haben eine gewertete Runde, Ben ist raus
    expect(app.standings().rows.map(r => [r.name, r.rank, r.done])).toEqual([['Anna', 1, 1], ['Cem', 2, 1], ['Dana', 3, 1], ['Ben', 4, 1]]);
  });

  itNeu('wer für Runde 2 aufgibt und wer in Runde 2 am Limit scheitert, teilen sich den Platz – die Laufzeit bringt keinen Vorteil', () => {
    app.round(R1, { Anna: '12:00', Ben: '14:00', Cem: '13:00', Dana: '12:30' });
    app.setDnf('Ben', true);
    roundWithCutoff(R2, { Anna: '12:30', Dana: '12:40' });
    expect(app.standings().rows.map(r => [r.name, r.rank, r.done])).toEqual([['Anna', 1, 2], ['Dana', 1, 2], ['Ben', 3, 1], ['Cem', 3, 1]]);
  });

  itNeu('wer als Letzte übrig bleibt, gewinnt allein – auch wenn die vorletzte Person in der Pause aufgibt (gleich viele Runden)', () => {
    roundWithCutoff(R1, { Anna: '12:00', Ben: '11:00', Cem: '14:00' });
    roundWithCutoff(R2, { Anna: '12:30', Ben: '11:10', Cem: '14:10' });
    app.setDnf('Cem', true);
    expect(app.status().phase).toBe('break'); // Anna und Ben sind noch im Rennen
    app.setDnf('Ben', true);                   // Ben gibt vor Runde 3 auf: Anna ist die Letzte
    expect(app.status().phase).toBe('finished');
    expect(app.standings().rows.map(r => [r.name, r.rank, r.done])).toEqual([['Anna', 1, 2], ['Ben', 2, 2], ['Cem', 2, 2], ['Dana', 4, 0]]);
  });

  it21('wer für Runde 2 aufgibt und wer in Runde 2 am Limit scheitert, gilt als gleich lange dabei: die Gesamtzeit entscheidet', () => {
    app.round(R1, { Anna: '12:00', Ben: '14:00', Cem: '13:00', Dana: '12:30' });
    app.setDnf('Ben', true);
    roundWithCutoff(R2, { Anna: '12:30', Dana: '12:40' }); // Cem scheitert am Limit
    expect(app.standings().rows.map(r => [r.name, r.rank, r.done, r.total])).toEqual([
      ['Anna', 1, 2, 1470], ['Dana', 2, 2, 1510], ['Cem', 3, 1, 780], ['Ben', 4, 1, 840]
    ]);
    expect(app.standings().by.Ben.out).toEqual({ round: 2, reason: 'quit' });
    expect(app.standings().by.Cem.out).toEqual({ round: 2, reason: 'time' });
  });

  it('eine laufende, noch offene Runde zählt nicht zu den geschafften Runden', () => {
    roundWithCutoff(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    app.round(R2, { Anna: '12:30' });
    const S = app.standings();
    expect(S.by.Anna).toMatchObject({ done: 1, total: 720 });
    expect(S.by.Anna.laps[1]).toMatchObject({ state: 'provisional', sec: 750 });
    expect(S.by.Ben.laps[1]).toEqual({ state: 'waiting' });
  });

  it('startet nur eine Person, endet das Rennen nach ihrer ersten Runde', () => {
    los(['Anna']);
    app.round(R1, { Anna: '12:00' });
    expect(app.status().phase).toBe('finished');
    expect(app.ranks()).toEqual({ Anna: 1 });
  });

  itNeu('„Rennen beenden“ in der Pause mit mehreren Übrigen: gleiche Rundenzahl, gleicher Platz', () => {
    roundWithCutoff(R1, { Anna: '12:00', Ben: '11:00', Cem: '14:00' });
    expect(app.endRace()).toEqual({ ok: true });
    expect(app.status().phase).toBe('finished');
    expect(app.standings().rows.map(r => [r.name, r.rank, r.out])).toEqual([['Anna', 1, null], ['Ben', 1, null], ['Cem', 1, null], ['Dana', 4, { round: 1, reason: 'time' }]]);
  });

  it21('„Rennen beenden“ in der Pause: mehrere Übrige werden nach Runden und Gesamtzeit gewertet', () => {
    roundWithCutoff(R1, { Anna: '12:00', Ben: '11:00', Cem: '14:00' });
    expect(app.endRace()).toEqual({ ok: true });
    expect(app.status().phase).toBe('finished');
    expect(app.standings().rows.map(r => [r.name, r.rank, r.out])).toEqual([['Ben', 1, null], ['Anna', 2, null], ['Cem', 3, null], ['Dana', 4, { round: 1, reason: 'time' }]]);
  });

  itNeu('„Rennen beenden“ während der Runde: sofortiger Zielschluss; danach zählt nur die Rundenzahl', () => {
    roundWithCutoff(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    app.round(R2, { Anna: '12:30' });
    app.endRace();
    expect(app.roundData(2).closed).toBe(true);
    expect(app.standings().rows.map(r => [r.name, r.rank, r.done])).toEqual([['Anna', 1, 2], ['Ben', 2, 1], ['Cem', 2, 1], ['Dana', 4, 0]]);
    expect(app.finish('Ben', R2 + ms('13:00'))).toMatchObject({ ok: false });
  });

  it21('„Rennen beenden“ während der Runde: sofortiger Zielschluss, wer unterwegs ist, bekommt die Runde nicht', () => {
    roundWithCutoff(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    app.round(R2, { Anna: '12:30' });
    app.endRace();
    expect(app.roundData(2).closed).toBe(true);
    expect(app.standings().rows.map(r => [r.name, r.rank, r.done])).toEqual([['Anna', 1, 2], ['Ben', 2, 1], ['Cem', 3, 1], ['Dana', 4, 0]]);
    expect(app.finish('Ben', R2 + ms('13:00'))).toMatchObject({ ok: false });
  });
});

describe('Last One Standing · Aufgeben', () => {
  beforeEach(() => { los(); app.round(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00', Dana: '14:30' }); });

  it('Aufgeben in der Pause: scheidet für die nächste Runde aus, geschaffte Runden bleiben', () => {
    expect(app.setDnf('Dana', true)).toMatchObject({ ok: true });
    app.start(R2);
    expect(app.status().active).toEqual(['Anna', 'Ben', 'Cem']);
    expect(app.finish('Dana', R2 + ms('12:00'))).toEqual({ ok: false, grund: 'aufgegeben' });
    expect(app.standings().by.Dana).toMatchObject({ status: 'out', done: 1, out: { round: 2, reason: 'quit' } });
    expect(app.standings().by.Dana.laps[1]).toEqual({ state: 'stopped' });
  });

  it('Aufgeben unterwegs: die laufende Runde zählt nicht; niemand wartet mehr', () => {
    app.start(R2);
    app.setDnf('Dana', true);
    for (const n of ['Anna', 'Ben', 'Cem']) app.finish(n, R2 + ms('13:00'));
    expect(app.status().phase).toBe('break'); // vollständig ohne Zielschluss
    expect(app.standings().by.Dana.out).toEqual({ round: 2, reason: 'quit' });
  });

  it('Aufgeben nach dem eigenen Zieleinlauf: die Runde zählt noch, raus ist die Person ab der nächsten', () => {
    app.start(R2);
    app.finish('Dana', R2 + ms('12:00'));
    app.setDnf('Dana', true);
    for (const n of ['Anna', 'Ben', 'Cem']) app.finish(n, R2 + ms('13:00'));
    expect(app.standings().by.Dana).toMatchObject({ done: 2, out: { round: 3, reason: 'quit' } });
  });

  it('gibt jemand auf und bleibt nur eine Person übrig, ist das Rennen beendet', () => {
    los(['Anna', 'Ben']);
    app.round(R1, { Anna: '12:00', Ben: '13:00' });
    app.setDnf('Ben', true);
    expect(app.status().phase).toBe('finished');
    expect(app.ranks()).toEqual({ Anna: 1, Ben: 2 });
  });

  it('Aufgeben lässt sich als Versehen zurücknehmen, bis die betroffene Runde abgeschlossen ist', () => {
    app.setDnf('Dana', true);              // für Runde 2, noch nicht gestartet
    expect(app.canUndoDnf('Dana')).toBe(true);
    app.start(R2);
    expect(app.canUndoDnf('Dana')).toBe(true); // Runde 2 läuft noch
    expect(app.setDnf('Dana', false)).toMatchObject({ ok: true, undo: true });
    app.setDnf('Dana', true);
    for (const n of ['Anna', 'Ben', 'Cem']) app.finish(n, R2 + ms('13:00'));
    expect(app.canUndoDnf('Dana')).toBe(false);
    expect(app.setDnf('Dana', false)).toEqual({ ok: false, grund: 'zu-spaet' });
  });

  it('wer am Zeitlimit ausgeschieden ist, kann nicht mehr aufgeben', () => {
    los();
    roundWithCutoff(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    expect(app.setDnf('Dana', true)).toEqual({ ok: false, grund: 'ausgeschieden' });
  });
});

describe21('Last One Standing · Zielschluss und Start im Takt (App läuft, Uhr läuft)', () => {
  beforeEach(() => los());

  it('voreingestellt startet die nächste Runde automatisch', () => {
    expect(app.state.settings.autoStart).toBe(true);
  });

  it('beim Zielschluss scheidet automatisch aus, wer noch unterwegs ist, und Runde 2 startet genau zum geplanten Zeitpunkt', async () => {
    app.round(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    await app.advance('14:59');
    expect(app.status().phase).toBe('running');
    expect(app.countdown()).toBe('1'); // 3 – 2 – 1 vor dem Start
    await app.advance('0:01');
    expect(app.roundData(1).closed).toBe(true);
    expect(app.roundData(2)).toMatchObject({ start: R2, limit: 900 });
    expect(app.status()).toMatchObject({ phase: 'running', round: 2, active: ['Anna', 'Ben', 'Cem'] });
    expect(app.standings().by.Dana.out).toEqual({ round: 1, reason: 'time' });
    expect(app.saved().race.rounds).toHaveLength(2); // gespeichert
  });

  it('Scan nach dem Zielschluss wird abgelehnt', async () => {
    app.round(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    await app.advance('15:00');
    await app.scanKeys('PP04', R2 + 500); // Dana kommt eine halbe Sekunde zu spät
    expect(app.scanCard()).toEqual({ kind: 'err', title: '04 · Dana', text: 'Dana ist bereits ausgeschieden.' });
    expect(app.roundData(1).finishes.Dana).toBeUndefined();
    expect(app.roundData(2).finishes).toEqual({});
  });

  it('Antippen nach dem Zielschluss wird ebenfalls abgelehnt', async () => {
    app.round(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    await app.advance('15:00');
    const res = await app.record('Dana', 'tap', R2 + 500);
    expect(res).toEqual({ ok: false, grund: 'ausgeschieden' });
    expect(app.toast()).toEqual({ text: 'Dana ist bereits ausgeschieden.', error: true });
  });

  it('bleibt beim Zielschluss höchstens eine Person übrig, startet keine weitere Runde', async () => {
    app.round(R1, { Anna: '12:00' });
    await app.advance('15:00');
    expect(app.toast().text).toBe('Zielschluss Runde 1: Ben, Cem, Dana ausgeschieden');
    await app.advance('2:00');
    expect(app.status().phase).toBe('finished');
    expect(app.roundCount()).toBe(1);
  });

  it('in der Pause vor dem automatischen Start lässt sich die Runde nicht von Hand starten', async () => {
    app.round(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00', Dana: '14:30' });
    app.setTime(R1 + ms('14:40'));
    app.view('control');
    expect(app.doc.querySelector('#view-control [data-action="start"]')).toBe(null);
    expect(app.fn.beginStart('tap')).toEqual({ ok: false, msg: 'Die nächste Runde startet automatisch um 10:15:00.' });
  });

  it('App war kurz zu (unter 1 Minute): Zielschluss wird nachgeholt, Runde 2 startet rückwirkend zum geplanten Zeitpunkt', async () => {
    app.round(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    app.fn.saveState();
    app = app.reload({ at: R2 + 30000 });
    await app.advance(500);
    expect(app.roundData(1).closed).toBe(true);
    expect(app.roundData(2)).toMatchObject({ start: R2 }); // Runde 2 ist beim Öffnen schon 30 s alt
    expect(app.toast().text).toBe('Runde 2 gestartet · Limit 15:00 · 10:15:00');
  });

  it('App war länger als 1 Minute zu: Zielschluss wird nachgeholt, aber Runde 2 startet nicht von selbst', async () => {
    app.round(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    app.fn.saveState();
    app = app.reload({ at: R2 + 61000 });
    await app.advance(1000);
    expect(app.roundData(1).closed).toBe(true);
    expect(app.roundCount()).toBe(1);
    expect(app.status()).toMatchObject({ phase: 'break', survivors: ['Anna', 'Ben', 'Cem'] });
    expect(app.fn.canStart()).toEqual({ ok: true }); // dann von Hand in Race Control
  });

  it('ist „automatisch starten“ ausgeschaltet, endet die Runde beim Zielschluss und die nächste startet erst von Hand', async () => {
    los(undefined, { autoStart: false });
    app.round(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    await app.advance('15:01');
    expect(app.status()).toMatchObject({ phase: 'break', next: 2 });
    expect(app.status().nextAt).toBeUndefined();
    expect(app.roundCount()).toBe(1);
    await app.scanKeys('PP04'); // Dana scannt nach dem Zielschluss
    expect(app.scanCard()).toEqual({ kind: 'info', title: '04 · Dana', text: 'Erkannt – aber gerade läuft keine Runde' });
  });
});
});
