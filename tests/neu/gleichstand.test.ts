/*
  Gleichstand wählbar (docs/05, Entscheidung vom 02.12.2026): „Nächster Platz wird übersprungen (1, 1, 3)“ gilt ohne
  Angabe (seit 2.17 sind neue Events auf 1, 1, 2 voreingestellt, siehe speicher.test.ts), „Plätze fortlaufend (1, 1, 2)“ die Auswahl pro Event. Gleiche Leistung ist in beiden Fällen derselbe
  Platz. Die Auswahl sitzt an einer Stelle in der Wertung und gilt damit für alle Ansichten und alle Wertungen.
*/
import { describe, it, expect } from 'vitest';
import { ehrung, tabelle } from '../../app/src/app/ergebnis';
import type { RennenSicht } from '../../app/src/app/useRennen';
import { STANDARD_OPTIONEN } from '../../app/src/daten';
import { plaetzeFortlaufend, status, wertung, zustand } from '../../app/src/rennlogik';
import { openApp } from '../treiber/neu';
import { T0, t } from '../hilfen/zeit.js';

type App = ReturnType<typeof openApp>;
type Opt = Parameters<App['setup']>[0];
const neu = (o: Opt) => openApp().setup({ scansperre: false, nachfrage: false, ...o });
const sicht = (app: App): RennenSicht => {
  const rennen = app.rennen;
  return { id: 'x', rennen, z: zustand(rennen), st: status(rennen), W: wertung(rennen), optionen: { ...STANDARD_OPTIONEN }, daten: { event: { name: 'Sportfest' } } } as unknown as RennenSicht;
};
const MIN = 60_000;

describe('Plätze fortlaufend', () => {
  it('aus 1, 1, 3, 3, 5 wird 1, 1, 2, 2, 3; ohne Platz bleibt ohne Platz', () => {
    expect(plaetzeFortlaufend([1, 1, 3, 3, 5, null].map(platz => ({ platz }))).map(r => r.platz)).toEqual([1, 1, 2, 2, 3, null]);
    expect(plaetzeFortlaufend([{ platz: 1 }, { platz: 2 }, { platz: 3 }]).map(r => r.platz)).toEqual([1, 2, 3]);
  });
});

describe('Classic Race', () => {
  const lauf = (gleichstand?: 'ueberspringen' | 'fortlaufend') => {
    const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', participants: ['Anna', 'Ben', 'Cleo', 'Dana', 'Emil'], ...(gleichstand ? { gleichstand } : {}) });
    app.start(T0);
    for (const [wer, zeit] of [['Anna', '20:00'], ['Ben', '20:00.700'], ['Cleo', '21:00'], ['Dana', '21:00.200'], ['Emil', '22:00']] as const) app.finish(wer, t(zeit));
    return app;
  };

  it('Standard: der nächste Platz wird übersprungen (1, 1, 3, 3, 5)', () => {
    expect(lauf().ranks()).toEqual({ Anna: 1, Ben: 1, Cleo: 3, Dana: 3, Emil: 5 });
    expect(lauf('ueberspringen').ranks()).toEqual({ Anna: 1, Ben: 1, Cleo: 3, Dana: 3, Emil: 5 });
  });

  it('fortlaufend: 1, 1, 2, 2, 3 – es gibt immer einen zweiten Platz', () => {
    expect(lauf('fortlaufend').ranks()).toEqual({ Anna: 1, Ben: 1, Cleo: 2, Dana: 2, Emil: 3 });
  });

  it('gilt einheitlich: Leaderboard und Siegerehrung zeigen dieselben Plätze', () => {
    const s = sicht(lauf('fortlaufend'));
    expect(tabelle(s).zeilen.map(z => `${z.platz} ${z.name}`)).toEqual(['1 Anna', '1 Ben', '2 Cleo', '2 Dana', '3 Emil']);
    expect(ehrung(s).stufen.map(st => `${st.platz}: ${st.personen.map(p => p.name).join('+')}`)).toEqual(['1: Anna+Ben', '2: Cleo+Dana', '3: Emil']);
    const standard = sicht(lauf());
    expect(ehrung(standard).stufen.map(st => `${st.platz}: ${st.personen.map(p => p.name).join('+')}`)).toEqual(['1: Anna+Ben', '3: Cleo+Dana']);
  });

  it('feste Zeit: gleiche Rundenzahl und gleicher Zeitpunkt teilen den Platz, danach geht es fortlaufend weiter', () => {
    const app = neu({ mode: 'race', wertungsart: 'zeit', dauerSec: 600, participants: ['Anna', 'Ben', 'Cleo'], gleichstand: 'fortlaufend' });
    app.start(T0);
    for (const [wer, zeit] of [['Anna', '2:00'], ['Ben', '2:00.300'], ['Cleo', '3:00']] as const) app.finish(wer, t(zeit));
    expect(app.ranks()).toEqual({ Anna: 1, Ben: 1, Cleo: 2 });
  });
});

describe('Pace Up', () => {
  const lauf = (gleichstand?: 'fortlaufend') => {
    const app = neu({ mode: 'pizza', laps: 2, participants: ['Anna', 'Ben', 'Cleo', { name: 'Kim', kid: true }, { name: 'Lio', kid: true }, { name: 'Mia', kid: true }], ...(gleichstand ? { gleichstand } : {}) });
    app.round(T0, { Anna: '10:00', Ben: '10:10', Cleo: '11:00', Kim: '13:00', Lio: '13:10', Mia: '14:00' });
    app.round(T0 + 20 * MIN, { Anna: '9:50', Ben: '9:40', Cleo: '10:50', Kim: '12:50', Lio: '12:40', Mia: '13:50' });
    return app;
  };

  it('Gesamtwertung und Kids-Wertung folgen derselben Auswahl', () => {
    expect(lauf().ranks()).toMatchObject({ Anna: 1, Ben: 1, Cleo: 3, Kim: 4, Lio: 4, Mia: 6 });
    expect(lauf('fortlaufend').ranks()).toMatchObject({ Anna: 1, Ben: 1, Cleo: 2, Kim: 3, Lio: 3, Mia: 4 });
    expect(lauf().kids().rows.map(r => `${r.rank} ${r.name}`)).toEqual(['1 Kim', '1 Lio', '3 Mia']);
    expect(lauf('fortlaufend').kids().rows.map(r => `${r.rank} ${r.name}`)).toEqual(['1 Kim', '1 Lio', '2 Mia']);
  });

  it('vorläufige Plätze im laufenden Rennen folgen ihr ebenfalls', () => {
    const app = neu({ mode: 'pizza', laps: 3, participants: ['Anna', 'Ben', 'Cleo'], gleichstand: 'fortlaufend' });
    app.round(T0, { Anna: '10:00', Ben: '10:00', Cleo: '12:00' });
    app.start(T0 + 20 * MIN);
    expect(tabelle(sicht(app)).zeilen.map(z => `${z.platz} ${z.name}`)).toEqual(['~1 Anna', '~1 Ben', '~2 Cleo']);
  });
});

describe('Last One Standing', () => {
  it('wer als Letzte oder Letzter übrig bleibt, gewinnt weiterhin allein; dahinter laufen die Plätze fortlaufend', () => {
    const app = neu({ mode: 'los', limitSec: 600, autoStart: false, participants: ['Anna', 'Ben', 'Cleo', 'Dana'], gleichstand: 'fortlaufend' });
    app.start(T0);
    for (const wer of ['Anna', 'Ben', 'Cleo', 'Dana']) app.finish(wer, T0 + 8 * MIN);
    app.closeRound(T0 + 10 * MIN);
    app.start(T0 + 10 * MIN);
    app.finish('Anna', T0 + 18 * MIN);
    app.finish('Dana', T0 + 19 * MIN);
    app.closeRound(T0 + 20 * MIN); // Ben und Cleo scheiden in Runde 2 aus
    app.start(T0 + 20 * MIN);
    app.finish('Anna', T0 + 28 * MIN);
    app.closeRound(T0 + 30 * MIN); // Dana scheidet in Runde 3 aus
    expect(app.ranks()).toEqual({ Anna: 1, Dana: 2, Ben: 3, Cleo: 3 });
  });
});
