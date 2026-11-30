/*
  Kids-Wertung in der neuen App (docs/05, Entscheidung 4)
  Dieselben Wertungskriterien wie die Gesamtwertung, nur unter den Kindern. Anders als auf den Urkunden
  von 2.1 haben Kinder, die aufgegeben haben oder außer Wertung laufen, auch hier keinen Platz.
*/
import { describe, it, expect } from 'vitest';
import { openApp } from '../treiber/neu';
import { T0, ms, t } from '../hilfen/zeit.js';

const kid = (name: string) => ({ name, kid: true });
const MIN20 = ms('20:00');
const R1 = T0, R2 = R1 + MIN20, R3 = R2 + MIN20;
const plaetze = (app: ReturnType<typeof openApp>) => app.kids().rows.map(r => [r.name, r.rank]);

describe('Kids-Wertung · Pace Up', () => {
  it('Reihenfolge der Gesamtwertung, Plätze neu gezählt unter den Kindern', () => {
    const app = openApp().setup({ mode: 'pizza', laps: 2, participants: ['Anna', 'Ben', kid('Kim'), kid('Max'), kid('Lia')] });
    app.round(R1, { Anna: '9:40', Ben: '10:00', Kim: '14:00', Max: '13:00', Lia: '15:00' });
    app.round(R2, { Anna: '9:30', Ben: '9:50', Kim: '13:30', Max: '13:10', Lia: '14:50' }); // Max nicht schneller: 890 − 790 = 100
    expect(app.ranks()).toEqual({ Anna: 1, Ben: 2, Kim: 3, Max: 4, Lia: 5 });
    expect(plaetze(app)).toEqual([['Kim', 1], ['Max', 2], ['Lia', 3]]);
    expect(app.kids().by.Max.total).toBe(780 + 790 + 100);
  });

  it('gleiche Gesamtzeit = gleicher Kids-Platz (1, 1, 3)', () => {
    const app = openApp().setup({ mode: 'pizza', laps: 1, participants: [kid('Kim'), kid('Lia'), kid('Max'), 'Anna'] });
    app.round(R1, { Kim: '14:00', Lia: '14:00', Max: '15:00', Anna: '9:40' });
    expect(plaetze(app)).toEqual([['Kim', 1], ['Lia', 1], ['Max', 3]]);
  });

  it('Kinder, die „Fertig“ sind oder außer Wertung laufen, haben auch in der Kids-Wertung keinen Platz', () => {
    const app = openApp().setup({ mode: 'pizza', laps: 3, participants: ['Anna', kid('Kim'), kid('Lia'), kid('Max')] });
    app.round(R1, { Anna: '9:40', Kim: '14:00', Lia: '12:00', Max: '13:00' });
    app.setDnf('Lia', true);
    app.setDnf('Max', true);
    app.round(R2, { Anna: '9:30', Kim: '13:50' });
    app.setDnf('Max', false); // außer Wertung
    app.round(R3, { Anna: '9:20', Kim: '13:40', Max: '12:50' });
    expect(plaetze(app)).toEqual([['Kim', 1], ['Max', null], ['Lia', null]]); // auf den Urkunden von 2.1: Max 2, Lia 3
  });

  it('ohne Kinder ist die Kids-Wertung leer (sie wird dann nicht angezeigt)', () => {
    const app = openApp().setup({ mode: 'pizza', laps: 1, participants: ['Anna', 'Ben'] });
    app.round(R1, { Anna: '9:40', Ben: '10:00' });
    expect(app.kids().rows).toEqual([]);
  });
});

describe('Kids-Wertung · Klassisches Rennen und Last One Standing', () => {
  it('Klassisches Rennen: ein Kind, das aufgegeben hat, hat keinen Platz', () => {
    const app = openApp().setup({ mode: 'race', laps: 2, participants: ['Anna', kid('Kim'), kid('Lia'), kid('Max')] });
    app.start(T0);
    app.finish('Anna', t('5:00'));
    app.finish('Lia', t('6:30'));
    app.finish('Kim', t('7:00'));
    app.finish('Max', t('8:00'));
    app.finish('Kim', t('14:00'));
    app.finish('Max', t('15:00'));
    app.setDnf('Lia', true);
    expect(plaetze(app)).toEqual([['Kim', 1], ['Max', 2], ['Lia', null]]);
  });

  it('Last One Standing: nach geschafften Runden, wie die Gesamtwertung; auch wer aufgibt, wird gewertet', () => {
    const app = openApp().setup({ mode: 'los', limitSec: 900, participants: ['Anna', kid('Kim'), kid('Lia'), kid('Max')] });
    app.round(R1, { Anna: '10:00', Kim: '13:00', Lia: '14:00', Max: '14:30' });
    app.setDnf('Max', true);
    app.round(R1 + 900000, { Anna: '10:00', Kim: '13:30' });
    app.closeRound(R1 + 1800000);
    app.round(R1 + 1800000, { Anna: '10:00' });
    app.closeRound(R1 + 2700000);
    expect(app.ranks()).toEqual({ Anna: 1, Kim: 2, Lia: 3, Max: 3 });
    expect(plaetze(app)).toEqual([['Kim', 1], ['Lia', 2], ['Max', 2]]);
  });

  it('gewinnt ein Kind als Letztes im Rennen, ist es auch in der Kids-Wertung allein vorne', () => {
    const app = openApp().setup({ mode: 'los', limitSec: 900, participants: [kid('Kim'), kid('Lia'), 'Anna'] });
    app.round(R1, { Kim: '13:00', Lia: '14:00', Anna: '10:00' });
    app.setDnf('Anna', true);
    app.setDnf('Lia', true);
    expect(app.status().phase).toBe('finished');
    expect(app.ranks()).toEqual({ Kim: 1, Lia: 2, Anna: 2 });
    expect(plaetze(app)).toEqual([['Kim', 1], ['Lia', 2]]);
  });
});
