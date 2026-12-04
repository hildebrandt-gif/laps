/*
  „Start zurücknehmen“ (design/AENDERUNGEN.md, Rückmeldungen nach Prüfpunkt C): Die Oberfläche bietet es nur in den
  ersten 30 Sekunden nach dem Start an und nur, solange niemand erfasst ist. Die Regel selbst (zurücknehmen geht,
  solange es keine Erfassung gibt) ist wie in App 2.1 und steht in den gemeinsamen Tests.
*/
import { describe, it, expect } from 'vitest';
import { kannStartZurueck } from '../../app/src/rennlogik';
import { openApp } from '../treiber/neu';
import { T0 } from '../hilfen/zeit.js';

type Opt = Parameters<ReturnType<typeof openApp>['setup']>[0];
const klassisch = (o: Opt = {}) => openApp().setup({ mode: 'race', laps: 1, participants: ['Anna', 'Ben', 'Cleo'], scansperre: false, nachfrage: false, ...o });
const paceUp = (o: Opt = {}) => openApp().setup({ mode: 'pizza', laps: 3, participants: ['Anna', 'Ben', 'Cleo'], scansperre: false, nachfrage: false, ...o });
const SEK = 1000, MIN = 60_000;

describe('„Start zurücknehmen“ anbieten', () => {
  it('vor dem Start nicht', () => {
    expect(kannStartZurueck(klassisch().rennen, T0)).toBe(false);
    expect(kannStartZurueck(paceUp().rennen, T0)).toBe(false);
  });

  it('Klassisches Rennen: in den ersten 30 Sekunden ja, danach nicht mehr', () => {
    const app = klassisch();
    app.start(T0);
    expect(kannStartZurueck(app.rennen, T0)).toBe(true);
    expect(kannStartZurueck(app.rennen, T0 + 29 * SEK)).toBe(true);
    expect(kannStartZurueck(app.rennen, T0 + 30 * SEK)).toBe(false);
    expect(kannStartZurueck(app.rennen, T0 + 5 * MIN)).toBe(false);
  });

  it('sobald jemand im Ziel erfasst ist, nicht mehr – auch innerhalb der 30 Sekunden', () => {
    const app = klassisch();
    app.start(T0);
    app.finish('Anna', T0 + 10 * SEK);
    expect(kannStartZurueck(app.rennen, T0 + 12 * SEK)).toBe(false);
    // die Erfassung zurückgenommen: Der Start lässt sich wieder zurücknehmen
    app.undoLast();
    expect(kannStartZurueck(app.rennen, T0 + 14 * SEK)).toBe(true);
  });

  it('auch ein offener Hinweis „noch nicht gezählt“ ist eine Erfassung', () => {
    const app = paceUp({ scansperre: true, nachfrage: true });
    app.start(T0);
    expect(app.capture('Anna', 'scan', T0 + 10 * SEK)).toMatchObject({ ergebnis: 'offen' }); // eine Runde in 10 Sekunden schafft niemand
    expect(kannStartZurueck(app.rennen, T0 + 12 * SEK)).toBe(false);
  });

  it('zurückgenommen: Das Rennen steht wieder vor dem Start und lässt sich neu starten', () => {
    const app = klassisch();
    app.start(T0);
    expect(app.cancelStart()).toEqual({ ok: true });
    expect(app.status().phase).toBe('ready');
    expect(kannStartZurueck(app.rennen, T0 + 5 * SEK)).toBe(false);
    app.start(T0 + MIN);
    expect(kannStartZurueck(app.rennen, T0 + MIN + 5 * SEK)).toBe(true);
  });

  it('Pace Up: gilt für den Start der laufenden Runde', () => {
    const app = paceUp();
    app.start(T0);
    expect(kannStartZurueck(app.rennen, T0 + 20 * SEK)).toBe(true);
    for (const [wer, min] of [['Anna', 10], ['Ben', 11], ['Cleo', 12]] as const) app.finish(wer, T0 + min * MIN);
    expect(kannStartZurueck(app.rennen, T0 + 12 * MIN)).toBe(false); // Pause zwischen den Runden
    app.start(T0 + 20 * MIN);
    expect(kannStartZurueck(app.rennen, T0 + 20 * MIN + 20 * SEK)).toBe(true);
    expect(kannStartZurueck(app.rennen, T0 + 20 * MIN + 40 * SEK)).toBe(false);
  });

  it('nach dem Ende nicht', () => {
    const app = klassisch();
    app.start(T0);
    app.endRace();
    expect(kannStartZurueck(app.rennen, T0 + 5 * SEK)).toBe(false);
  });
});
