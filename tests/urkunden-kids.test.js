/*
  Kids-Wertung auf den Urkunden (app-2.1/print.js, certModel)
  In 2.1 gibt es die Kids-Wertung nur hier: Das Leaderboard kennt sie nicht. Auf der Urkunde steht ein
  Platz nur bei Platz 1–3 – in der Gesamtwertung, der Kids-Wertung und (Pace Up) der Präzisionswertung.
*/
import { describe, it, expect, afterEach } from 'vitest';
import { openApp, t, ms, T0 } from './treiber/app21.js';

let app;
afterEach(() => app && app.close());
const open = setup => { app = openApp().setup(setup); return app; };
const kid = name => ({ name, kid: true });

const MIN20 = ms('20:00');
const R1 = T0, R2 = R1 + MIN20, R3 = R2 + MIN20;
const places = () => Object.fromEntries(app.certs().rows.map(c => [c.name, c.places.map(p => `${p.kind} ${p.n}`)]));

describe('Urkunden · Kids-Wertung bei Pace Up', () => {
  /*
            Runde 1       Runde 2                      Gesamt   Gesamtplatz  Kids-Platz
    Anna     9:40          9:30                        1150     1
    Ben     10:00          9:50                        1190     2
    Cem     12:00         11:50                        1430     3
    Dan     12:30         12:00                        1470     4
    Kim K   14:00         13:30                        1650     5            1
    Max K   13:00         13:10 nicht schneller +140   1710     6            2
    Lia K   15:00         14:50                        1790     7            3
    Noa K   16:00         15:30 (Langsamste)           1890     8            4
  */
  const people = ['Anna', 'Ben', 'Cem', 'Dan', kid('Kim'), kid('Max'), kid('Lia'), kid('Noa')];
  const run = () => {
    open({ mode: 'pizza', laps: 2, distanceKm: 2.1, participants: people });
    app.round(R1, { Anna: '9:40', Ben: '10:00', Cem: '12:00', Dan: '12:30', Kim: '14:00', Max: '13:00', Lia: '15:00', Noa: '16:00' });
    app.round(R2, { Anna: '9:30', Ben: '9:50', Cem: '11:50', Dan: '12:00', Kim: '13:30', Max: '13:10', Lia: '14:50', Noa: '15:30' });
  };

  it('Kids-Wertung = Reihenfolge der Gesamtwertung (Gesamtzeit inkl. Strafen), nur unter den Kindern', () => {
    run();
    expect(app.ranks()).toEqual({ Anna: 1, Ben: 2, Cem: 3, Dan: 4, Kim: 5, Max: 6, Lia: 7, Noa: 8 });
    expect(places()).toEqual({
      Anna: ['main 1', 'prec 1'],
      Ben: ['main 2', 'prec 1'],
      Cem: ['main 3', 'prec 1'],
      Dan: [],
      Kim: ['kids 1'],
      Max: ['kids 2'],
      Lia: ['kids 3', 'prec 1'],
      Noa: []          // Platz 4 der Kids-Wertung steht nicht auf der Urkunde
    });
  });

  it('Erwachsene stehen nie in der Kids-Wertung; Kinder können zusätzlich einen Gesamt- oder Präzisionsplatz haben', () => {
    run();
    const c = app.certs();
    expect(c.rows.filter(r => r.places.some(p => p.kind === 'kids')).map(r => r.name)).toEqual(['Kim', 'Max', 'Lia']);
    expect(c.by.Lia.kid).toBe(true);
    expect(c.by.Anna.kid).toBe(false);
  });

  it('Gruß auf der Urkunde: Sieg „Campione!“, sonstiger Podestplatz „Bravissimo!“, Kind ohne Podest „Bravo!“, sonst „Grande!“', () => {
    run();
    expect(Object.fromEntries(app.certs().rows.map(c => [c.name, c.cheer]))).toEqual({
      Anna: 'Campione!', Ben: 'Bravissimo!', Cem: 'Bravissimo!', Dan: 'Grande!',
      Kim: 'Bravissimo!', Max: 'Bravissimo!', Lia: 'Bravissimo!', Noa: 'Bravo!'
    });
  });

  it('Kennzahlen der Urkunde: Gesamtzeit, Strafen, schnellste Runde', () => {
    run();
    expect(app.certs().by.Max.stats).toEqual([
      { label: 'Gesamtzeit', value: '28:30' }, { label: 'Strafen', value: '+02:20' }, { label: 'Schnellste Runde', value: '13:00' }
    ]);
    expect(app.certs().by.Kim.stats[1]).toEqual({ label: 'Strafen', value: 'keine' });
    expect(app.certs().by.Kim.fin).toBe('2 / 2 Runden');
  });

  it('gleiche Gesamtzeit = gleicher Kids-Platz (1, 1, 3)', () => {
    open({ mode: 'pizza', laps: 1, participants: [kid('Kim'), kid('Lia'), kid('Max'), 'Anna'] });
    app.round(R1, { Kim: '14:00', Lia: '14:00', Max: '15:00', Anna: '9:40' });
    expect(places()).toMatchObject({ Kim: ['main 2', 'kids 1'], Lia: ['main 2', 'kids 1'], Max: ['kids 3'] });
  });

  it('ein Kind als einziges Kind ist Kids-Platz 1', () => {
    open({ mode: 'pizza', laps: 1, participants: ['Anna', 'Ben', 'Cem', 'Dan', kid('Kim')] });
    app.round(R1, { Anna: '9:40', Ben: '10:00', Cem: '10:30', Dan: '11:00', Kim: '14:00' });
    expect(places().Kim).toEqual(['kids 1']);
  });

  it('ohne Kinder gibt es keine Kids-Plätze', () => {
    open({ mode: 'pizza', laps: 1, participants: ['Anna', 'Ben'] });
    app.round(R1, { Anna: '9:40', Ben: '10:00' });
    expect(places()).toEqual({ Anna: ['main 1'], Ben: ['main 2'] });
  });

  it('vor der ersten vollständigen Runde hat noch niemand einen Platz', () => {
    open({ mode: 'pizza', laps: 2, participants: ['Anna', kid('Kim')] });
    expect(places()).toEqual({ Anna: [], Kim: [] });
    app.round(R1, { Kim: '14:00' });
    expect(places()).toEqual({ Anna: [], Kim: [] });
    expect(app.certs().live).toBe(true);
  });

  it('Kinder, die „Fertig“ sind oder außer Wertung laufen, stehen trotzdem in der Kids-Wertung – hinter Kindern mit mehr Runden', () => {
    open({ mode: 'pizza', laps: 3, participants: ['Anna', kid('Kim'), kid('Lia'), kid('Max')] });
    app.round(R1, { Anna: '9:40', Kim: '14:00', Lia: '12:00', Max: '13:00' });
    app.setDnf('Lia', true);   // Lia hört nach Runde 1 auf (schnellstes Kind)
    app.setDnf('Max', true);   // Max setzt Runde 2 aus …
    app.round(R2, { Anna: '9:30', Kim: '13:50' });
    app.setDnf('Max', false);  // … und steigt wieder ein: außer Wertung
    app.round(R3, { Anna: '9:20', Kim: '13:40', Max: '12:50' });
    const S = app.standings();
    expect([S.by.Kim.rank, S.by.Max.rank, S.by.Lia.rank]).toEqual([2, null, null]);
    expect([S.by.Max.status, S.by.Lia.status]).toEqual(['aw', 'out']);
    expect(places()).toEqual({ Anna: ['main 1', 'prec 1'], Kim: ['main 2', 'kids 1', 'prec 1'], Max: ['kids 2'], Lia: ['kids 3'] });
  });
});

describe('Urkunden · Kids-Wertung in den anderen Modi', () => {
  it('Klassisches Rennen: mehr Runden vorne, dann die Zeit; ein Kind, das aufgegeben hat, steht mit seinen Runden in der Kids-Wertung', () => {
    open({ mode: 'race', laps: 2, participants: ['Anna', kid('Kim'), kid('Lia'), kid('Max')] });
    app.start(T0);
    app.finish('Anna', t('5:00'));
    app.finish('Lia', t('6:30'));
    app.finish('Kim', t('7:00'));
    app.finish('Anna', t('10:00'));
    app.finish('Kim', t('14:00'));
    app.setDnf('Lia', true);
    app.setDnf('Max', true);
    expect(app.ranks()).toEqual({ Anna: 1, Kim: 2, Lia: null, Max: null });
    expect(places()).toEqual({ Anna: ['main 1'], Kim: ['main 2', 'kids 1'], Lia: ['kids 2'], Max: [] });
  });

  it('Last One Standing: Kids-Wertung nach geschafften Runden; Gesamtplätze gibt es auch für Ausgeschiedene', () => {
    open({ mode: 'los', limitSec: 900, participants: ['Anna', kid('Kim'), kid('Lia')] });
    app.round(R1, { Anna: '10:00', Kim: '13:00', Lia: '14:00' });
    app.round(R1 + 900000, { Anna: '10:00', Kim: '13:30' });
    app.closeRound(R1 + 1800000);
    app.round(R1 + 1800000, { Anna: '10:00' });
    app.closeRound(R1 + 2700000);
    expect(app.status().phase).toBe('finished');
    expect(places()).toEqual({ Anna: ['main 1'], Kim: ['main 2', 'kids 1'], Lia: ['main 3', 'kids 2'] });
    expect(app.certs().by.Kim.fin).toBe('2 Runden');
    expect(app.certs().live).toBe(false);
  });
});
