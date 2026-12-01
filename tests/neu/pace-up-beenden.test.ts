/*
  Pace Up von Hand beenden (docs/05, Entscheidungen vom 01.12.2026; Abweichung von App 2.1, dort ging es nicht):
  Gewertet werden nur die abgeschlossenen Runden. Eine laufende Runde zählt nicht.
*/
import { describe, it, expect } from 'vitest';
import { openApp } from '../treiber/neu';
import { T0, t } from '../hilfen/zeit.js';

type Opt = Parameters<ReturnType<typeof openApp>['setup']>[0];
const neu = (o: Opt = {}) => openApp().setup({ mode: 'pizza', laps: 4, participants: ['Anna', 'Ben', 'Cleo'], scansperre: false, nachfrage: false, ...o });
const MIN = 60_000;

describe('Pace Up · Rennen beenden', () => {
  it('in der Pause: Das Rennen ist beendet, gewertet werden die abgeschlossenen Runden', () => {
    const app = neu();
    app.round(T0, { Anna: '10:00', Ben: '11:00', Cleo: '12:00' });
    app.round(T0 + 20 * MIN, { Anna: '9:50', Ben: '11:30', Cleo: '11:40' });
    expect(app.status().phase).toBe('break');
    expect(app.endRace()).toEqual({ ok: true });
    expect(app.status().phase).toBe('finished');
    // Ben war in Runde 2 nicht schneller: Strafe = langsamste Zeit der Runde (11:40) minus eigene Zeit (11:30)
    expect(app.standings().by).toMatchObject({ Anna: { rank: 1, total: 1190 }, Ben: { rank: 2, total: 1360, penalty: 10 }, Cleo: { rank: 3, total: 1420 } });
  });

  it('während einer Runde: Die laufende Runde zählt für niemanden – auch nicht für die, die schon im Ziel waren', () => {
    const app = neu();
    app.round(T0, { Anna: '10:00', Ben: '11:00', Cleo: '12:00' });
    app.start(T0 + 20 * MIN);
    app.finish('Cleo', T0 + 20 * MIN + 9 * MIN); // wäre in Runde 2 die Schnellste
    expect(app.status().phase).toBe('running');
    expect(app.endRace()).toEqual({ ok: true });
    expect(app.status()).toMatchObject({ phase: 'finished', round: 1 });
    expect(app.standings().by).toMatchObject({ Anna: { rank: 1, total: 600, done: 1 }, Ben: { rank: 2, total: 660 }, Cleo: { rank: 3, total: 720, done: 1 } });
    // Nichts geht verloren: Die Erfassung steht weiter im Verlauf, als „nicht gezählt“
    expect(app.log().at(-1)).toMatchObject({ name: 'Cleo', zustand: 'abgelehnt', grund: 'beendet' });
  });

  it('während der ersten Runde: Es gibt keine gewertete Runde und keine Plätze', () => {
    const app = neu();
    app.start(T0);
    app.finish('Anna', t('9:00'));
    expect(app.endRace()).toEqual({ ok: true });
    expect(app.status().phase).toBe('finished');
    expect(app.ranks()).toMatchObject({ Anna: null, Ben: null, Cleo: null });
  });

  it('nach dem Beenden startet keine Runde mehr und wird nichts mehr erfasst; ein zweites Beenden gibt es nicht', () => {
    const app = neu();
    app.round(T0, { Anna: '10:00', Ben: '11:00', Cleo: '12:00' });
    app.endRace();
    expect(app.start(T0 + 20 * MIN)).toEqual({ ok: false, grund: 'beendet' });
    expect(app.capture('Anna', 'tippen', T0 + 30 * MIN)).toMatchObject({ ergebnis: 'abgelehnt', grund: 'keine-runde' });
    expect(app.endRace()).toEqual({ ok: false, grund: 'beendet' });
    expect(app.canLateEntry()).toEqual({ ok: false, grund: 'beendet' });
  });

  it('vor dem Start gibt es nichts zu beenden; mit einer offenen Erfassung erst nach der Entscheidung', () => {
    const app = openApp().setup({ mode: 'pizza', laps: 4, distanceKm: 2, participants: ['Anna', 'Ben'], scansperre: true, nachfrage: true });
    expect(app.endRace()).toEqual({ ok: false, grund: 'nicht-gestartet' });
    app.round(T0, { Anna: '10:00', Ben: '11:00' });
    app.start(T0 + 20 * MIN);
    const offen = app.capture('Anna', 'scan', T0 + 20 * MIN + 30_000); // Scansperre: offen
    expect(offen.ergebnis).toBe('offen');
    expect(app.endRace()).toEqual({ ok: false, grund: 'offene-erfassungen' });
    app.decide(offen.id!, 'verworfen');
    expect(app.endRace()).toEqual({ ok: true });
  });

  it('wer erst in der entfallenen Runde aufgehört hat, wird mit allen gewerteten Runden gewertet', () => {
    const app = neu();
    app.round(T0, { Anna: '10:00', Ben: '11:00', Cleo: '12:00' });
    app.start(T0 + 20 * MIN);
    app.setDnf('Ben', true); // hört in Runde 2 auf
    app.endRace();
    expect(app.standings().by).toMatchObject({ Ben: { rank: 2, total: 660 } });
  });

  it('Korrekturen bleiben nach dem Beenden möglich: Eine geänderte Rundenzeit ändert die Wertung', () => {
    const app = neu();
    app.round(T0, { Anna: '10:00', Ben: '11:00', Cleo: '12:00' });
    app.endRace();
    expect(app.setLapTime('Cleo', 1, '9:30')).toEqual({ ok: true });
    expect(app.ranks()).toMatchObject({ Cleo: 1, Anna: 2, Ben: 3 });
  });

  it('nach dem Neuberechnen aus dem Protokoll (App geschlossen und wieder geöffnet) steht derselbe Stand da', () => {
    const app = neu();
    app.round(T0, { Anna: '10:00', Ben: '11:00', Cleo: '12:00' });
    app.start(T0 + 20 * MIN);
    app.finish('Anna', T0 + 29 * MIN);
    app.endRace();
    const vorher = JSON.stringify(app.standings());
    app.replay();
    expect(app.status().phase).toBe('finished');
    expect(JSON.stringify(app.standings())).toBe(vorher);
  });
});
