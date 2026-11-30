/*
  Pace Up (in App 2.1: „Pace & Pizza“, Modus pizza)
  Hält fest, wie 2.1 rechnet. Alle Zeiten sind feste Zeitpunkte, keine echte Uhr.
  Zeiten in den Erwartungen sind ganze Sekunden (9:40 = 580).
*/
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { t, ms } from './hilfen/zeit.js';
import { fuerTreiber } from './treiber/alle.js';

fuerTreiber(({ openApp, it21, itNeu, describe21, describeNeu }) => {

let app;
afterEach(() => app && app.close());

const MIN20 = ms('20:00');
const R1 = t('0:00'), R2 = R1 + MIN20, R3 = R2 + MIN20, R4 = R3 + MIN20;

function pizza(participants, settings = {}) {
  app = openApp().setup({ mode: 'pizza', laps: 3, distanceKm: 2.1, participants, ...settings });
  return app;
}

describe('Pace Up · Rundenstart und Zieleinlauf', () => {
  beforeEach(() => pizza(['Anna', 'Ben', 'Cem']));

  it('vor dem Start ist das Rennen „bereit“, mit dem Start läuft Runde 1', () => {
    expect(app.status()).toEqual({ phase: 'ready', next: 1 });
    expect(app.start(R1)).toMatchObject({ ok: true });
    expect(app.status()).toMatchObject({ phase: 'running', round: 1, active: ['Anna', 'Ben', 'Cem'], finished: [] });
    expect(app.roundData(1).start).toBe(R1); // gespeichert wird der Zeitpunkt des Starts
  });

  it('eine laufende Runde kann nicht noch einmal gestartet werden', () => {
    app.start(R1);
    expect(app.start(R1 + 5000)).toEqual({ ok: false, grund: 'laeuft-bereits' });
    expect(app.roundCount()).toBe(1);
  });

  it('ohne Teilnehmer lässt sich keine Runde starten', () => {
    pizza([]);
    expect(app.start(R1)).toEqual({ ok: false, grund: 'keine-teilnehmer' });
  });

  it('Zieleinlauf: gespeichert wird die Zeit seit dem Rundenstart, im Moment der Erfassung', () => {
    app.start(R1);
    expect(app.finish('Anna', R1 + ms('9:40'))).toMatchObject({ ok: true, sec: 580 });
    expect(app.roundData(1).finishes).toEqual({ Anna: 580000 });
    expect(app.roundData(1).order).toEqual(['Anna']);
  });

  it('Zieleinlauf ohne laufende Runde wird abgelehnt', () => {
    expect(app.finish('Anna', R1)).toEqual({ ok: false, grund: 'keine-runde' });
  });

  it21('unbekannte Person wird abgelehnt; Kleinschreibung und Leerzeichen bei der ID sind egal', () => {
    app.start(R1);
    expect(app.finish('PAP999', R1 + 600000)).toEqual({ ok: false, grund: 'unbekannt' });
    expect(app.finish(' pap002 ', R1 + 600000)).toMatchObject({ ok: true, sec: 600 });
  });

  it('ein Zieleinlauf im selben Augenblick wie der Start (oder davor) ist ungültig', () => {
    app.start(R1);
    expect(app.finish('Anna', R1)).toEqual({ ok: false, grund: 'ungueltige-zeit' });
    expect(app.finish('Anna', R1 - 1)).toEqual({ ok: false, grund: 'ungueltige-zeit' });
  });

  it('sind alle im Ziel, ist die Runde vollständig (Pause); nach der letzten Runde ist das Rennen beendet', () => {
    app.round(R1, { Anna: '9:40', Ben: '10:00' });
    expect(app.status().phase).toBe('running');
    app.finish('Cem', R1 + ms('10:30'));
    expect(app.status()).toMatchObject({ phase: 'break', round: 1, next: 2 });
    app.round(R2, { Anna: '9:30', Ben: '9:50', Cem: '10:20' });
    app.round(R3, { Anna: '9:20', Ben: '9:40', Cem: '10:10' });
    expect(app.status()).toMatchObject({ phase: 'finished', round: 3 });
    expect(app.start(R4)).toEqual({ ok: false, grund: 'beendet' });
  });

  it('„Start zurücknehmen“ geht nur, solange niemand im Ziel ist', () => {
    expect(app.cancelStart()).toEqual({ ok: false, grund: 'nicht-gestartet' });
    app.start(R1);
    expect(app.cancelStart()).toEqual({ ok: true });
    expect(app.status()).toEqual({ phase: 'ready', next: 1 });
    app.round(R1, { Anna: '9:40' });
    expect(app.cancelStart()).toEqual({ ok: false, grund: 'schon-erfassungen' });
  });
});

describe('Pace Up · Vergleich mit der Vorrunde, Strafen, Gesamtzeit', () => {
  /*
    Runde 1            Runde 2                          Runde 3
    Anna  9:40 (580)   9:30 (570) schneller             9:35 (575) nicht schneller → 650 − 575 = 75
    Ben  10:00 (600)  10:00 (600) gleich → 650−600 = 50  9:50 (590) schneller
    Cem  10:30 (630)  10:45 (645) langsamer → 650−645 = 5 10:40 (640) schneller
    Dana 11:00 (660)  10:50 (650) schneller (Langsamste) 10:50 (650) gleich, aber selbst Langsamste → 0
  */
  beforeEach(() => {
    pizza(['Anna', 'Ben', 'Cem', 'Dana']);
    app.round(R1, { Anna: '9:40', Ben: '10:00', Cem: '10:30', Dana: '11:00' });
    app.round(R2, { Anna: '9:30', Ben: '10:00', Cem: '10:45', Dana: '10:50' });
  });

  it('Runde 1 ist die Ausgangsrunde: kein Vergleich, keine Strafe', () => {
    for (const row of app.standings().rows) expect(row.laps[0]).toMatchObject({ state: 'final', check: null, penalty: 0 });
  });

  it('schneller als die eigene Vorrunde: keine Strafe', () => {
    expect(app.standings().by.Anna.laps[1]).toMatchObject({ sec: 570, check: 'ok', penalty: 0 });
    expect(app.standings().by.Dana.laps[1]).toMatchObject({ sec: 650, check: 'ok', penalty: 0 });
  });

  it('gleich schnell wie die Vorrunde gilt als „nicht schneller“: Strafe = langsamste Zeit der Runde − eigene Zeit', () => {
    expect(app.standings().by.Ben.laps[1]).toMatchObject({ sec: 600, check: 'bad', penalty: 50 });
  });

  it('langsamer als die Vorrunde: Strafe = langsamste Zeit der Runde − eigene Zeit', () => {
    expect(app.standings().by.Cem.laps[1]).toMatchObject({ sec: 645, check: 'bad', penalty: 5 });
  });

  it('Gesamtzeit = Summe der Rundenzeiten + Summe der Strafen', () => {
    const S = app.standings();
    expect(S.completed).toBe(2);
    expect(S.rows.map(r => [r.name, r.total, r.penalty, r.rank, r.gap])).toEqual([
      ['Anna', 1150, 0, 1, 0],
      ['Ben', 1250, 50, 2, 100],
      ['Cem', 1280, 5, 3, 130],
      ['Dana', 1310, 0, 4, 160]
    ]);
  });

  it('wer selbst die langsamste Zeit der Runde läuft, bekommt nie eine Strafe (langsamste − eigene = 0)', () => {
    app.round(R3, { Anna: '9:35', Ben: '9:50', Cem: '10:40', Dana: '10:50' });
    const S = app.standings();
    expect(S.by.Dana.laps[2]).toMatchObject({ sec: 650, check: 'bad', penalty: 0 });
    expect(S.by.Anna.laps[2]).toMatchObject({ sec: 575, check: 'bad', penalty: 75 });
    expect(S.rows.map(r => [r.name, r.total, r.penalty, r.rank])).toEqual([
      ['Anna', 1800, 75, 1],
      ['Ben', 1840, 50, 2],
      ['Cem', 1920, 5, 3],
      ['Dana', 1960, 0, 4]
    ]);
  });

  it('verglichen wird immer mit der tatsächlichen Vorrundenzeit, nicht mit Zeit + Strafe', () => {
    // Ben lief in Runde 2 600 s (+50 Strafe). In Runde 3 reichen 599 s für „schneller“.
    app.round(R3, { Anna: '9:20', Ben: '9:59', Cem: '10:40', Dana: '10:45' });
    expect(app.standings().by.Ben.laps[2]).toMatchObject({ sec: 599, check: 'ok', penalty: 0 });
  });

  it('die Pace je Runde wird aus Rundenzeit und Distanz berechnet (580 s auf 2,1 km = 4:36 min/km)', () => {
    expect(app.standings().by.Anna.laps[0].pace).toBe('4:36');
  });
});

describe('Pace Up · Strafen erst final bei vollständiger Runde', () => {
  beforeEach(() => {
    pizza(['Anna', 'Ben', 'Cem']);
    app.round(R1, { Anna: '9:40', Ben: '10:00', Cem: '10:30' });
    app.start(R2);
    app.finish('Anna', R2 + ms('9:50')); // nicht schneller
    app.finish('Ben', R2 + ms('9:55'));  // schneller
  });

  it('solange jemand unterwegs ist, ist die Runde vorläufig: Vergleich sichtbar, aber noch keine Strafe', () => {
    const S = app.standings();
    expect(S.completed).toBe(1);
    expect(S.by.Anna.laps[1]).toMatchObject({ state: 'provisional', sec: 590, check: 'bad', penalty: 0 });
    expect(S.by.Ben.laps[1]).toMatchObject({ state: 'provisional', sec: 595, check: 'ok', penalty: 0 });
    expect(S.by.Cem.laps[1]).toEqual({ state: 'waiting' });
  });

  it('die vorläufige Runde zählt noch nicht zur Gesamtzeit und nicht zur Platzierung', () => {
    const S = app.standings();
    expect(S.rows.map(r => [r.name, r.total, r.done, r.rank])).toEqual([['Anna', 580, 1, 1], ['Ben', 600, 1, 2], ['Cem', 630, 1, 3]]);
  });

  it('mit dem letzten Zieleinlauf steht die langsamste Zeit fest und die Strafen werden final', () => {
    app.finish('Cem', R2 + ms('10:20'));
    const S = app.standings();
    expect(S.completed).toBe(2);
    expect(S.by.Anna.laps[1]).toMatchObject({ state: 'final', check: 'bad', penalty: 30 }); // 620 − 590
    expect(S.by.Anna.total).toBe(580 + 590 + 30);
  });
});

describe('Pace Up · Platzierung und Gleichstand', () => {
  it('gleiche Gesamtzeit = gleicher Platz, der folgende Platz wird übersprungen (1, 1, 3)', () => {
    pizza(['Anna', 'Ben', 'Cem']);
    app.round(R1, { Anna: '9:40', Ben: '9:50', Cem: '10:30' });
    app.round(R2, { Anna: '9:30', Ben: '9:20', Cem: '10:20' });
    const S = app.standings();
    expect(S.rows.map(r => [r.name, r.total, r.rank])).toEqual([['Anna', 1150, 1], ['Ben', 1150, 1], ['Cem', 1250, 3]]);
  });

  it('bei Gleichstand steht die kleinere Startnummer weiter oben', () => {
    pizza([{ name: 'Anna', bib: 9 }, { name: 'Ben', bib: 2 }]);
    app.round(R1, { Anna: '9:40', Ben: '9:40' });
    expect(app.standings().order).toEqual(['Ben', 'Anna']);
    expect(app.ranks()).toEqual({ Ben: 1, Anna: 1 });
  });

  it('vor der ersten vollständigen Runde hat niemand einen Platz', () => {
    pizza(['Anna', 'Ben']);
    expect(app.ranks()).toEqual({ Anna: null, Ben: null });
    app.round(R1, { Anna: '9:40' });
    expect(app.ranks()).toEqual({ Anna: null, Ben: null });
  });

  it('Platzierungspfeile: Veränderung gegenüber dem Stand nach der vorherigen Runde', () => {
    pizza(['Anna', 'Ben', 'Cem']);
    app.round(R1, { Anna: '9:40', Ben: '10:00', Cem: '10:30' });
    expect(app.rankMoves().main).toEqual({});
    app.round(R2, { Anna: '10:10', Ben: '9:10', Cem: '10:20' }); // Anna: 580 + 610 + 10 Strafe = 1200, Ben 1150
    expect(app.ranks()).toEqual({ Ben: 1, Anna: 2, Cem: 3 });
    expect(app.rankMoves().main).toEqual({ Ben: 1, Anna: -1, Cem: 0 });
  });
});

describe('Pace Up · Fertig, Pause und Wiedereinstieg („außer Wertung“)', () => {
  beforeEach(() => {
    pizza(['Anna', 'Ben', 'Cem'], { laps: 4 });
    app.round(R1, { Anna: '9:40', Ben: '10:00', Cem: '10:30' });
  });

  it('„Fertig“ in der Pause: gilt ab der nächsten Runde, die Runde wird ohne diese Person vollständig', () => {
    expect(app.setDnf('Cem', true)).toMatchObject({ ok: true });
    app.round(R2, { Anna: '9:30', Ben: '9:50' });
    expect(app.status()).toMatchObject({ phase: 'break', active: ['Anna', 'Ben'] });
    const S = app.standings();
    expect(S.by.Cem).toMatchObject({ status: 'out', rank: null, done: 1, total: 630 });
    expect(S.by.Cem.laps).toEqual([expect.objectContaining({ state: 'final', sec: 630 }), { state: 'stopped' }]);
    expect(S.order).toEqual(['Anna', 'Ben', 'Cem']); // „Fertig“ steht am Ende der Liste
  });

  it('„Fertig“ während der Runde, noch nicht im Ziel: gilt ab der laufenden Runde', () => {
    app.start(R2);
    app.finish('Anna', R2 + ms('9:30'));
    app.setDnf('Cem', true);
    expect(app.status().phase).toBe('running');
    app.finish('Ben', R2 + ms('9:50'));
    expect(app.status().phase).toBe('break'); // niemand muss auf Cem warten
    expect(app.standings().by.Cem.laps[1]).toEqual({ state: 'stopped' });
    expect(app.finish('Cem', R2 + ms('11:00'))).toMatchObject({ ok: false });
  });

  it('„Fertig“ während der Runde, schon im Ziel: die laufende Runde zählt noch, „Fertig“ gilt ab der nächsten', () => {
    app.start(R2);
    app.finish('Cem', R2 + ms('10:20'));
    app.setDnf('Cem', true);
    app.finish('Anna', R2 + ms('9:30'));
    app.finish('Ben', R2 + ms('10:05')); // nicht schneller → Strafe misst sich an Cems 620
    const S = app.standings();
    expect(S.by.Cem).toMatchObject({ status: 'out', done: 2, total: 1250 });
    expect(S.by.Ben.laps[1]).toMatchObject({ check: 'bad', penalty: 15 });
  });

  it('wer auf „Fertig“ steht, kann nicht mehr erfasst werden', () => {
    app.setDnf('Cem', true);
    app.start(R2);
    expect(app.finish('Cem', R2 + ms('10:00'))).toEqual({ ok: false, grund: 'fertig' });
  });

  it('„Fertig“ als Versehen zurücknehmen geht nur in der Runde, in der es gesetzt wurde, und ohne Zeit darin', () => {
    app.start(R2);
    app.setDnf('Cem', true);
    expect(app.canUndoDnf('Cem')).toBe(true);
    expect(app.setDnf('Cem', false, 'undo')).toMatchObject({ ok: true, undo: true });
    expect(app.standings().by.Cem.status).toBe('ranked');
    expect(app.finish('Cem', R2 + ms('10:20'))).toMatchObject({ ok: true });

    app.finish('Anna', R2 + ms('9:30'));
    app.finish('Ben', R2 + ms('9:50'));
    app.setDnf('Cem', true);          // in der Pause für Runde 3 gesetzt
    app.round(R3, { Anna: '9:20', Ben: '9:40' });
    app.start(R4);
    expect(app.canUndoDnf('Cem')).toBe(false);
    expect(app.setDnf('Cem', false, 'undo')).toEqual({ ok: false, grund: 'zu-spaet' });
  });

  it('„Weiterlaufen“, bevor eine Runde verpasst wurde: bleibt regulär in der Wertung', () => {
    app.setDnf('Cem', true);
    expect(app.setDnf('Cem', false)).toMatchObject({ ok: true });
    app.round(R2, { Anna: '9:30', Ben: '9:50', Cem: '10:20' });
    expect(app.standings().by.Cem).toMatchObject({ status: 'ranked', rank: 3 });
  });

  it21('Wiedereinstieg nach einer ausgesetzten Runde: „außer Wertung“, Zeiten bleiben sichtbar', () => {
    app.setDnf('Cem', true);
    app.round(R2, { Anna: '9:30', Ben: '9:50' });
    expect(app.setDnf('Cem', false)).toMatchObject({ ok: true });
    app.round(R3, { Anna: '9:20', Ben: '9:55', Cem: '10:40' });
    const S = app.standings();
    expect(S.by.Cem).toMatchObject({ status: 'aw', rank: null, done: 2, total: 1270 });
    expect(S.by.Cem.laps.map(l => l.state)).toEqual(['final', 'pause', 'final']);
    expect(S.order).toEqual(['Anna', 'Ben', 'Cem']); // nach den Gewerteten, vor „Fertig“
  });

  it('nach der Pause wird mit der letzten tatsächlich gelaufenen Runde verglichen', () => {
    app.setDnf('Cem', true);
    app.round(R2, { Anna: '9:30', Ben: '9:50' });
    app.setDnf('Cem', false);
    app.round(R3, { Anna: '9:20', Ben: '9:40', Cem: '10:29' }); // Runde 1 war 10:30
    expect(app.standings().by.Cem.laps[2]).toMatchObject({ sec: 629, check: 'ok' });
  });

  it21('wer außer Wertung mitläuft, zählt bei der langsamsten Zeit der Runde mit und bekommt selbst Strafen', () => {
    app.setDnf('Cem', true);
    app.round(R2, { Anna: '9:30', Ben: '9:50' });
    app.setDnf('Cem', false);
    app.round(R3, { Anna: '9:20', Ben: '9:55', Cem: '10:40' });
    app.round(R4, { Anna: '9:25', Ben: '9:40', Cem: '10:45' });
    const S = app.standings();
    expect(S.by.Ben.laps[2]).toMatchObject({ check: 'bad', penalty: 45 });   // 640 (Cem) − 595
    expect(S.by.Anna.laps[3]).toMatchObject({ check: 'bad', penalty: 80 });  // 645 (Cem) − 565
    expect(S.by.Cem.laps[2]).toMatchObject({ check: 'bad', penalty: 0 });    // selbst Langsamster
    expect(S.by.Cem).toMatchObject({ status: 'aw', rank: null });
    expect(app.ranks()).toEqual({ Anna: 1, Ben: 2, Cem: null });
  });

  it('Wiedereinstieg während einer laufenden Runde gilt ab der nächsten Runde; alle verpassten Runden sind Pause', () => {
    app.setDnf('Cem', true);
    app.round(R2, { Anna: '9:30', Ben: '9:50' });
    app.start(R3);
    app.setDnf('Cem', false);
    expect(app.finish('Cem', R3 + ms('10:00'))).toMatchObject({ ok: false });
    app.finish('Anna', R3 + ms('9:20'));
    app.finish('Ben', R3 + ms('9:40'));
    app.round(R4, { Anna: '9:10', Ben: '9:30', Cem: '10:20' });
    expect(app.standings().by.Cem.laps.map(l => l.state)).toEqual(['final', 'pause', 'pause', 'final']);
  });

  it('Wiedereinstieg ist nicht mehr möglich, wenn keine Runde mehr übrig ist', () => {
    app.setDnf('Cem', true);
    app.round(R2, { Anna: '9:30', Ben: '9:50' });
    app.round(R3, { Anna: '9:20', Ben: '9:40' });
    app.start(R4);
    expect(app.setDnf('Cem', false)).toEqual({ ok: false, grund: 'keine-runde-uebrig' });
  });

  it('„Fertig“ geht nicht doppelt, nicht nach Rennende und nicht nach der letzten eigenen Runde', () => {
    app.setDnf('Cem', true);
    expect(app.setDnf('Cem', true)).toEqual({ ok: false, grund: 'schon-raus' });
    expect(app.setDnf('Anna', false)).toEqual({ ok: false, grund: 'nicht-raus' });
    app.round(R2, { Anna: '9:30', Ben: '9:50' });
    app.round(R3, { Anna: '9:20', Ben: '9:40' });
    app.start(R4);
    app.finish('Anna', R4 + ms('9:10'));
    expect(app.setDnf('Anna', true)).toEqual({ ok: false, grund: 'im-ziel' });
    app.finish('Ben', R4 + ms('9:30'));
    expect(app.setDnf('Ben', true)).toEqual({ ok: false, grund: 'beendet' });
  });

  it('stehen alle auf „Fertig“, lässt sich keine Runde starten', () => {
    for (const n of ['Anna', 'Ben', 'Cem']) app.setDnf(n, true);
    expect(app.start(R2)).toEqual({ ok: false, grund: 'keine-aktiven' });
  });
});

describe21('Pace Up · Kinder', () => {
  /*
    Runde 1               Runde 2
    Anna  9:40 (580)       9:45 (585) nicht schneller → 910 − 585 = 325
    Ben  10:00 (600)       9:50 (590) schneller
    Kim  14:00 (840) Kind 13:30 (810) schneller
    Lia  15:00 (900) Kind 15:10 (910) nicht schneller, selbst Langsamste → 0
  */
  const people = [{ name: 'Anna' }, { name: 'Ben' }, { name: 'Kim', kid: true }, { name: 'Lia', kid: true }];
  const run = () => {
    app.round(R1, { Anna: '9:40', Ben: '10:00', Kim: '14:00', Lia: '15:00' });
    app.round(R2, { Anna: '9:45', Ben: '9:50', Kim: '13:30', Lia: '15:10' });
  };

  it('Kinder zählen bei der langsamsten Zeit der Runde mit und erhöhen so die Strafen der Erwachsenen', () => {
    pizza(people, { laps: 2 });
    run();
    expect(app.standings().by.Anna.laps[1]).toMatchObject({ check: 'bad', penalty: 325 }); // ohne Kinder wären es 590 − 585 = 5
  });

  it('Kinder stehen mit allen anderen in der Gesamtwertung, mit denselben Regeln', () => {
    pizza(people, { laps: 2 });
    run();
    expect(app.standings().rows.map(r => [r.name, r.total, r.rank])).toEqual([
      ['Ben', 1190, 1], ['Anna', 1490, 2], ['Kim', 1650, 3], ['Lia', 1810, 4]
    ]);
  });

  it('das Merkmal „Kind“ ändert an Zeiten, Strafen und Plätzen nichts (Kids-Wertung gibt es nur auf den Urkunden)', () => {
    pizza(people, { laps: 2 });
    run();
    const withKids = app.standings().rows;
    app.close();
    pizza(people.map(p => ({ name: p.name })), { laps: 2 });
    run();
    expect(app.standings().rows).toEqual(withKids);
  });
});

describe('Pace Up · Präzisionswertung', () => {
  /*
           R1   R2   R3        R4    Verstöße  Differenz R1–R4
    Anna   600  590  580       570   0         30
    Ben    610  600  600 (=)   590   1         20
    Cem    620  615  610       605   0         15
    Dana   630  625  620       600   0         30
  */
  beforeEach(() => {
    pizza(['Anna', 'Ben', 'Cem', 'Dana'], { laps: 4 });
    app.round(R1, { Anna: '10:00', Ben: '10:10', Cem: '10:20', Dana: '10:30' });
    app.round(R2, { Anna: '9:50', Ben: '10:00', Cem: '10:15', Dana: '10:25' });
  });

  it('erst die wenigsten Regelverstöße, dann die kleinste Differenz zwischen Runde 1 und der letzten Runde', () => {
    app.round(R3, { Anna: '9:40', Ben: '10:00', Cem: '10:10', Dana: '10:20' });
    app.round(R4, { Anna: '9:30', Ben: '9:50', Cem: '10:05', Dana: '10:00' });
    const P = app.precision();
    expect(P.rows.map(r => [r.name, r.rank, r.violations, r.diff])).toEqual([
      ['Cem', 1, 0, 15],
      ['Anna', 2, 0, 30],
      ['Dana', 2, 0, 30], // Gleichstand: gleicher Platz
      ['Ben', 4, 1, 20]   // kleinste Differenz hilft nicht: ein Verstoß wiegt schwerer
    ]);
  });

  it('Strafzeiten spielen in der Präzisionswertung keine Rolle', () => {
    app.round(R3, { Anna: '9:40', Ben: '10:00', Cem: '10:10', Dana: '10:20' });
    expect(app.standings().by.Ben.penalty).toBe(20);
    expect(app.precision().by.Ben).toMatchObject({ violations: 1, diff: 10, first: 610, last: 600 });
  });

  it('gibt es erst ab zwei vollständigen Runden; gewertet werden nur vollständige Runden', () => {
    pizza(['Anna', 'Ben']);
    app.round(R1, { Anna: '10:00', Ben: '10:10' });
    expect(app.precision().rows.every(r => !r.eligible && r.rank === null)).toBe(true);
    app.round(R2, { Anna: '9:50', Ben: '10:05' });
    expect(app.precision().rows.map(r => [r.name, r.rank, r.diff])).toEqual([['Ben', 1, 5], ['Anna', 2, 10]]);
    app.start(R3);
    app.finish('Anna', R3 + ms('9:00')); // laufende Runde zählt noch nicht
    expect(app.precision().by.Anna).toMatchObject({ rank: 2, diff: 10, last: 590 });
  });

  it('wer „Fertig“ ist oder außer Wertung läuft, steht nicht in der Präzisionswertung', () => {
    app.setDnf('Dana', true);
    app.round(R3, { Anna: '9:40', Ben: '10:00', Cem: '10:10' });
    app.setDnf('Dana', false); // wieder dabei, außer Wertung
    app.setDnf('Ben', true);   // Fertig
    app.round(R4, { Anna: '9:30', Cem: '10:05', Dana: '10:00' });
    const P = app.precision();
    expect(P.by.Dana).toMatchObject({ eligible: false, rank: null });
    expect(P.by.Ben).toMatchObject({ eligible: false, rank: null });
    expect(P.by.Cem.rank).toBe(1);
    expect(P.by.Anna.rank).toBe(2);
  });
});

describe('Pace Up · Korrektur einer Rundenzeit', () => {
  beforeEach(() => {
    pizza(['Anna', 'Ben', 'Cem']);
    app.round(R1, { Anna: '9:40', Ben: '10:00', Cem: '10:30' });
    app.round(R2, { Anna: '9:30', Ben: '10:05', Cem: '10:20' }); // Ben: Strafe 620 − 605 = 15
  });

  it('nach einer Korrektur werden Vergleich, Strafen, Gesamtzeit und Plätze neu berechnet', () => {
    expect(app.standings().by.Ben).toMatchObject({ total: 1220, penalty: 15 });
    expect(app.setLapTime('Ben', 2, '9:55')).toEqual({ ok: true });
    expect(app.standings().by.Ben).toMatchObject({ total: 1195, penalty: 0 });
    expect(app.standings().by.Ben.laps[1]).toMatchObject({ sec: 595, check: 'ok' });
  });

  it('eine korrigierte langsamste Zeit ändert die Strafen aller anderen', () => {
    app.setLapTime('Cem', 2, '10:40'); // nun nicht schneller und Langsamster (640)
    const S = app.standings();
    expect(S.by.Ben.laps[1].penalty).toBe(35); // 640 − 605
    expect(S.by.Cem.laps[1]).toMatchObject({ check: 'bad', penalty: 0 });
  });

  it('eine gelöschte Zeit öffnet die Runde wieder; Strafen dieser Runde sind dann nicht mehr final', () => {
    expect(app.setLapTime('Cem', 2, null)).toEqual({ ok: true });
    expect(app.status()).toMatchObject({ phase: 'running', round: 2, finished: ['Anna', 'Ben'] });
    expect(app.standings().by.Ben).toMatchObject({ total: 600, penalty: 0 });
    expect(app.finish('Cem', R2 + ms('10:10'))).toMatchObject({ ok: true }); // danach neu erfassbar
  });

  it21('wird die Zeit einer früheren, längst abgeschlossenen Runde gelöscht, zählt diese Runde für niemanden mehr', () => {
    app.round(R3, { Anna: '9:20', Ben: '9:50', Cem: '10:25' });
    expect(app.standings().by.Anna.total).toBe(580 + 570 + 560);
    app.setLapTime('Cem', 1, null);
    const S = app.standings();
    expect(app.status().phase).toBe('finished');      // das Rennen gilt weiter als beendet
    expect(S.completed).toBe(2);
    expect(S.by.Anna).toMatchObject({ total: 570 + 560, done: 2, rank: 1 }); // Runde 1 fehlt bei allen in der Gesamtzeit
    expect(S.by.Anna.laps[0].state).toBe('provisional');
    expect(S.by.Cem.laps.map(l => l.state)).toEqual(['waiting', 'final', 'final']);
    // Präzisionswertung: „letzte Runde“ ist dann Runde 2 statt Runde 3 (gezählt wird die Anzahl vollständiger Runden)
    expect(app.precision().by.Anna).toMatchObject({ first: 580, last: 570 });
    // wird die Zeit wieder eingetragen, stimmt alles wie zuvor
    app.setLapTime('Cem', 1, '10:30');
    expect(app.standings().by.Anna.total).toBe(580 + 570 + 560);
    expect(app.precision().by.Anna).toMatchObject({ first: 580, last: 560 });
  });

  it('eine fehlende Zeit kann von Hand nachgetragen werden (zählt in ganzen Sekunden)', () => {
    app.start(R3);
    expect(app.setLapTime('Anna', 3, '9:20')).toEqual({ ok: true });
    expect(app.roundData(3).finishes.Anna).toBe(560000);
    expect(app.status().finished).toEqual(['Anna']);
  });

  it('abgelehnt: Runde noch nicht gestartet, Zeit 0, Person in dieser Runde nicht mitgelaufen', () => {
    expect(app.setLapTime('Anna', 3, '9:20')).toEqual({ ok: false, grund: 'runde-nicht-gestartet' });
    expect(app.setLapTime('Anna', 2, 0)).toEqual({ ok: false, grund: 'ungueltige-zeit' });
    app.setDnf('Cem', true);
    app.start(R3);
    expect(app.setLapTime('Cem', 3, '10:00')).toEqual({ ok: false, grund: 'nicht-mitgelaufen' });
  });
});

describe('Pace Up · Laufrichtung', () => {
  it('ungerade Startnummer läuft Runde 1 im Uhrzeigersinn, gerade dagegen; nach jeder Runde wird getauscht', () => {
    pizza([{ name: 'Anna', bib: 1 }, { name: 'Ben', bib: 2 }, { name: 'Cem', bib: '' }]);
    const dir = (who, round) => app.direction(who, round);
    expect([dir('Anna', 1), dir('Anna', 2), dir('Anna', 3)]).toEqual(['cw', 'ccw', 'cw']);
    expect([dir('Ben', 1), dir('Ben', 2), dir('Ben', 3)]).toEqual(['ccw', 'cw', 'ccw']);
    expect(dir('Cem', 1)).toBe(null); // ohne Startnummer keine Richtung
  });
});

describeNeu('Pace Up · neue Regeln (docs/05, Entscheidungen 2, 3 und 10)', () => {
  const kid = name => ({ name, kid: true });

  describe('Kinder und Erwachsene getrennt', () => {
    /*
      Runde 1               Runde 2
      Anna  9:40 (580)       9:45 (585) nicht schneller → langsamste Erwachsenenzeit 590 − 585 = 5
      Ben  10:00 (600)       9:50 (590) schneller
      Kim  14:00 (840) Kind 14:10 (850) nicht schneller → langsamste Kinderzeit 910 − 850 = 60
      Lia  15:00 (900) Kind 15:10 (910) nicht schneller, selbst langsamstes Kind → 0
    */
    beforeEach(() => {
      pizza(['Anna', 'Ben', kid('Kim'), kid('Lia')], { laps: 2 });
      app.round(R1, { Anna: '9:40', Ben: '10:00', Kim: '14:00', Lia: '15:00' });
      app.round(R2, { Anna: '9:45', Ben: '9:50', Kim: '14:10', Lia: '15:10' });
    });

    it('die Strafe der Erwachsenen misst sich an der langsamsten Erwachsenenzeit: Kinder erhöhen sie nicht', () => {
      expect(app.standings().by.Anna.laps[1]).toMatchObject({ check: 'bad', penalty: 5 }); // in 2.1 wären es 910 − 585 = 325
    });

    it('die Strafe der Kinder misst sich an der langsamsten Kinderzeit', () => {
      expect(app.standings().by.Kim.laps[1]).toMatchObject({ check: 'bad', penalty: 60 });
      expect(app.standings().by.Lia.laps[1]).toMatchObject({ check: 'bad', penalty: 0 });
    });

    it('Kinder stehen weiter mit allen in der Gesamtwertung', () => {
      expect(app.standings().rows.map(r => [r.name, r.total, r.rank])).toEqual([['Anna', 1170, 1], ['Ben', 1190, 2], ['Kim', 1750, 3], ['Lia', 1810, 4]]);
    });
  });

  describe('Ersatzstrafe bei nur einer gewerteten Person in der Gruppe: 30 Sekunden pro Kilometer Rundenlänge', () => {
    it('ein einziges Kind: nicht schneller → Ersatzstrafe (2,1 km → 63 s)', () => {
      pizza(['Anna', 'Ben', kid('Kim')], { laps: 2 });
      app.round(R1, { Anna: '9:40', Ben: '10:00', Kim: '14:00' });
      app.round(R2, { Anna: '9:30', Ben: '9:50', Kim: '14:10' });
      expect(app.standings().by.Kim.laps[1]).toMatchObject({ check: 'bad', penalty: 63 });
      expect(app.standings().by.Kim.total).toBe(840 + 850 + 63);
    });

    it('ein einziger Erwachsener unter Kindern bekommt ebenfalls die Ersatzstrafe', () => {
      pizza(['Anna', kid('Kim'), kid('Lia')], { laps: 2 });
      app.round(R1, { Anna: '9:40', Kim: '14:00', Lia: '15:00' });
      app.round(R2, { Anna: '9:40', Kim: '13:50', Lia: '14:50' });
      expect(app.standings().by.Anna.laps[1]).toMatchObject({ check: 'bad', penalty: 63 });
    });

    it('auf ganze Sekunden gerundet: 2,19 km → 66 s, 400 m → 12 s', () => {
      pizza(['Anna'], { laps: 2, distanceKm: 2.19 });
      app.round(R1, { Anna: '9:40' });
      app.round(R2, { Anna: '9:40' });
      expect(app.standings().by.Anna.laps[1].penalty).toBe(66);
      pizza(['Anna'], { laps: 2, distanceKm: 0.4 });
      app.round(R1, { Anna: '2:00' });
      app.round(R2, { Anna: '2:05' });
      expect(app.standings().by.Anna.laps[1].penalty).toBe(12);
    });

    it('wer schneller wird, bekommt auch allein keine Strafe', () => {
      pizza(['Anna'], { laps: 2 });
      app.round(R1, { Anna: '9:40' });
      app.round(R2, { Anna: '9:39' });
      expect(app.standings().by.Anna).toMatchObject({ penalty: 0, total: 1159 });
    });

    it('ab zwei Gewerteten in der Gruppe gilt wieder: langsamste Zeit − eigene Zeit (die Langsamste selbst: 0)', () => {
      pizza(['Anna', 'Ben'], { laps: 2 });
      app.round(R1, { Anna: '9:40', Ben: '10:00' });
      app.round(R2, { Anna: '9:45', Ben: '10:05' });
      expect(app.standings().by.Anna.laps[1].penalty).toBe(20);
      expect(app.standings().by.Ben.laps[1].penalty).toBe(0);
    });

    it('läuft die einzige andere Person außer Wertung, gilt für die verbleibende die Ersatzstrafe', () => {
      pizza(['Anna', 'Ben'], { laps: 3 });
      app.round(R1, { Anna: '9:40', Ben: '10:00' });
      app.setDnf('Ben', true);
      app.round(R2, { Anna: '9:30' });
      app.setDnf('Ben', false); // Ben steigt wieder ein: außer Wertung
      app.round(R3, { Anna: '9:35', Ben: '11:00' });
      expect(app.standings().by.Anna.laps[2]).toMatchObject({ check: 'bad', penalty: 63 }); // nicht 660 − 575
    });
  });

  describe('außer Wertung', () => {
    beforeEach(() => {
      pizza(['Anna', 'Ben', 'Cem'], { laps: 4 });
      app.round(R1, { Anna: '9:40', Ben: '10:00', Cem: '10:30' });
      app.setDnf('Cem', true);
      app.round(R2, { Anna: '9:30', Ben: '9:50' });
      app.setDnf('Cem', false);
      app.round(R3, { Anna: '9:20', Ben: '9:55', Cem: '10:40' });
      app.round(R4, { Anna: '9:25', Ben: '9:40', Cem: '10:45' });
    });

    it('wer außer Wertung mitläuft, beeinflusst die Strafen der Gewerteten nicht', () => {
      const S = app.standings();
      expect(S.by.Ben.laps[2]).toMatchObject({ check: 'bad', penalty: 0 });   // Ben ist der langsamste Gewertete (595); in 2.1: 640 − 595 = 45
      expect(S.by.Anna.laps[3]).toMatchObject({ check: 'bad', penalty: 15 }); // 580 (Ben) − 565; in 2.1: 645 − 565 = 80
    });

    it('Zeiten und „schneller / nicht schneller“ bleiben sichtbar, aber ohne Strafzeit, Gesamtzeit und Platz', () => {
      const cem = app.standings().by.Cem;
      expect(cem).toMatchObject({ status: 'aw', rank: null, total: null, penalty: 0, done: 3 });
      expect(cem.laps.map(l => [l.state, l.sec ?? null, l.check ?? null, l.penalty ?? null])).toEqual([
        ['final', 630, null, 0], ['pause', null, null, null], ['final', 640, 'bad', 0], ['final', 645, 'bad', 0]
      ]);
      expect(cem.laps[0].aw).toBeUndefined(); // Runde 1 lief Cem noch regulär
      expect(cem.laps[2].aw).toBe(true);
      expect(app.standings().order).toEqual(['Anna', 'Ben', 'Cem']);
      expect(app.precision().by.Cem.eligible).toBe(false);
    });
  });

  describe('spätere Statuswechsel ändern abgeschlossene Runden nicht', () => {
    beforeEach(() => {
      pizza(['Anna', 'Ben', 'Cem'], { laps: 4 });
      app.round(R1, { Anna: '9:40', Ben: '10:00', Cem: '10:30' });
      app.round(R2, { Anna: '9:30', Ben: '10:05', Cem: '10:20' }); // Ben nicht schneller: 620 (Cem) − 605 = 15
    });

    it('gibt jemand später auf, zählen seine früheren Runden weiter für die langsamste Zeit', () => {
      expect(app.standings().by.Ben.laps[1].penalty).toBe(15);
      app.setDnf('Cem', true);
      app.round(R3, { Anna: '9:20', Ben: '9:50' });
      expect(app.standings().by.Ben.laps[1].penalty).toBe(15);
    });

    it('läuft jemand später außer Wertung, bleiben die Strafen der Runden davor unverändert; ab dem Wiedereinstieg zählt die Person nicht mehr', () => {
      app.setDnf('Cem', true);
      app.round(R3, { Anna: '9:20', Ben: '9:50' });
      app.setDnf('Cem', false);
      app.round(R4, { Anna: '9:25', Ben: '9:40', Cem: '10:45' });
      const S = app.standings();
      expect(S.by.Ben.laps[1].penalty).toBe(15);  // Runde 2: Cem lief damals regulär
      expect(S.by.Anna.laps[3].penalty).toBe(15); // Runde 4: 580 (Ben) − 565, Cems 645 zählen nicht
    });
  });

  describe('fehlende Zeit in einer früheren Runde', () => {
    it('die Runde wird als unvollständig gemeldet; die Präzisionswertung nimmt weiter die wirklich letzte Runde', () => {
      pizza(['Anna', 'Ben', 'Cem']);
      app.round(R1, { Anna: '9:40', Ben: '10:00', Cem: '10:30' });
      app.round(R2, { Anna: '9:30', Ben: '10:05', Cem: '10:20' });
      app.round(R3, { Anna: '9:20', Ben: '9:50', Cem: '10:25' });
      expect(app.standings().gaps).toEqual([]);
      app.setLapTime('Cem', 1, null);
      const S = app.standings();
      expect(S.gaps).toEqual([1]);                          // Runde 1 ist unvollständig – darauf weist die App hin
      expect(S.by.Anna).toMatchObject({ total: 570 + 560 }); // wie in 2.1 zählt die Runde bis dahin für niemanden
      expect(app.precision().by.Anna).toMatchObject({ first: 580, last: 560 }); // in 2.1 fälschlich Runde 2
      app.setLapTime('Cem', 1, '10:30');
      expect(app.standings().gaps).toEqual([]);
      expect(app.standings().by.Anna.total).toBe(580 + 570 + 560);
    });
  });

  describe('Laufrichtung', () => {
    it('ist voreingestellt ausgeschaltet (alle laufen in dieselbe Richtung)', () => {
      pizza(['Anna']);
      expect(app.rennen.regeln.laufrichtung).toBe(false);
    });
  });
});
});
