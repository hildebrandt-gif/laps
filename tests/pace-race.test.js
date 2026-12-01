/*
  Pace Race (Modus pace)
  Wie Last One Standing, aber das Zeitlimit wird jede Runde kürzer. Die nächste Runde startet
  voreingestellt von Hand. Ausscheiden, Aufgeben und Wertung sind in last-one-standing.test.js
  ausführlich festgehalten; hier steht, was beim Pace Race anders ist, plus ein vollständiges Rennen.
*/
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ms, T0 } from './hilfen/zeit.js';
import { fuerTreiber } from './treiber/alle.js';

fuerTreiber(({ openApp, it21, itNeu, describe21, describeNeu }) => {

let app;
afterEach(() => app && app.close());

function paceRace(participants = ['Anna', 'Ben', 'Cem', 'Dana'], settings = {}) {
  app = openApp().setup({ mode: 'pace', limitSec: 720, limitStep: 30, distanceKm: 2.1, participants, ...settings });
  return app;
}
const GAP = ms('20:00'); // Runden werden von Hand gestartet, hier alle 20 Minuten
const R1 = T0, R2 = R1 + GAP, R3 = R2 + GAP, R4 = R3 + GAP;

describe('Pace Race · Zeitlimit wird jede Runde kürzer', () => {
  beforeEach(() => paceRace());

  it('Limit je Runde = Startlimit − (Runde − 1) × Verkürzung: 12:00, 11:30, 11:00 …', () => {
    expect([1, 2, 3, 4].map(app.limitFor)).toEqual([720, 690, 660, 630]);
    expect(app.status()).toEqual({ phase: 'ready', next: 1, nextLimit: 720 });
  });

  it('das Limit wird nie kürzer als 1:00', () => {
    paceRace(['Anna', 'Ben'], { limitSec: 120, limitStep: 30 });
    expect([1, 2, 3, 4, 5].map(app.limitFor)).toEqual([120, 90, 60, 60, 60]);
  });

  it('ohne Verkürzung (0) bleibt das Limit gleich', () => {
    paceRace(['Anna', 'Ben'], { limitStep: 0 });
    expect([1, 2, 3].map(app.limitFor)).toEqual([720, 720, 720]);
  });

  it('jede Runde speichert beim Start ihr eigenes Limit', () => {
    app.round(R1, { Anna: '10:00', Ben: '10:30', Cem: '11:00', Dana: '11:50' });
    expect(app.status()).toMatchObject({ phase: 'break', nextLimit: 690 });
    expect(app.start(R2)).toMatchObject({ ok: true, limit: 690 });
    expect([1, 2].map(n => app.roundData(n).limit)).toEqual([720, 690]);
    expect(app.status()).toMatchObject({ limit: 690, cutoffAt: R2 + 690000 });
  });

  it('eine Zeit, die in Runde 1 noch reichte, ist in Runde 2 zu langsam', () => {
    app.round(R1, { Anna: '10:00', Ben: '10:30', Cem: '11:00', Dana: '11:50' });
    app.start(R2);
    expect(app.finish('Cem', R2 + ms('11:30'))).toMatchObject({ ok: true }); // genau im Limit
    expect(app.finish('Dana', R2 + ms('11:50'))).toEqual({ ok: false, grund: 'limit-ueberschritten' });
  });
});

describe('Pace Race · Ablauf', () => {
  beforeEach(() => paceRace());

  it21('voreingestellt startet die nächste Runde von Hand (bei Last One Standing automatisch)', () => {
    expect(app.state.settings.autoStart).toBe(false);
    app.round(R1, { Anna: '10:00', Ben: '10:30', Cem: '11:00', Dana: '11:50' });
    expect(app.status().nextAt).toBeUndefined();
    expect(app.fn.canStart()).toEqual({ ok: true });
  });

  it21('beim Zielschluss scheidet automatisch aus, wer noch unterwegs ist; die nächste Runde startet nicht von selbst', async () => {
    app.round(R1, { Anna: '10:00', Ben: '10:30', Cem: '11:00' });
    await app.advance('11:59');
    expect(app.status().phase).toBe('running');
    await app.advance('0:01');
    expect(app.roundData(1).closed).toBe(true);
    expect(app.toast()).toEqual({ text: 'Zielschluss Runde 1: Dana ausgeschieden', error: true });
    await app.advance('5:00');
    expect(app.status()).toMatchObject({ phase: 'break', next: 2, nextLimit: 690 });
    expect(app.roundCount()).toBe(1);
  });

  it21('Scan nach dem Zielschluss wird nicht gewertet', async () => {
    app.round(R1, { Anna: '10:00', Ben: '10:30', Cem: '11:00' });
    await app.advance('12:01');
    await app.scanKeys('PP04');
    expect(app.scanCard()).toEqual({ kind: 'info', title: '04 · Dana', text: 'Erkannt – aber gerade läuft keine Runde' });
    expect(app.roundData(1).finishes.Dana).toBeUndefined();
  });

  it('vollständiges Rennen: wer zuletzt übrig ist, gewinnt; Reihenfolge nach geschafften Runden', () => {
    /*
              R1 (12:00)  R2 (11:30)  R3 (11:00)  R4 (10:30)
      Anna    10:00       10:00       10:00       10:00
      Ben     10:30       10:30       10:30       –  (10:40 wäre zu langsam)
      Cem     11:00       11:00       –
      Dana    11:50       –
    */
    app.round(R1, { Anna: '10:00', Ben: '10:30', Cem: '11:00', Dana: '11:50' });
    app.round(R2, { Anna: '10:00', Ben: '10:30', Cem: '11:00' });
    app.closeRound(R2 + 690000);
    app.round(R3, { Anna: '10:00', Ben: '10:30' });
    app.closeRound(R3 + 660000);
    app.round(R4, { Anna: '10:00' });
    expect(app.finish('Ben', R4 + ms('10:40'))).toMatchObject({ ok: false });
    app.closeRound(R4 + 630000);
    expect(app.status()).toMatchObject({ phase: 'finished', survivors: ['Anna'] });
    expect(app.standings().rows.map(r => [r.name, r.rank, r.done, r.total, r.out])).toEqual([
      ['Anna', 1, 4, 2400, null],
      ['Ben', 2, 3, 1890, { round: 4, reason: 'time' }],
      ['Cem', 3, 2, 1320, { round: 3, reason: 'time' }],
      ['Dana', 4, 1, 710, { round: 2, reason: 'time' }]
    ]);
    expect(app.standings().by.Anna.laps.map(l => [l.limit, l.buffer])).toEqual([[720, 120], [690, 90], [660, 60], [630, 30]]);
  });

  it21('der Modus lässt sich nach dem Start nicht mehr wechseln', () => {
    app.start(R1);
    expect(app.setMode('los')).toEqual({ ok: false, grund: 'schon-gestartet' });
    expect(app.setMode('gibtsnicht')).toEqual({ ok: false, grund: 'unbekanntes-format' });
  });
});
});
