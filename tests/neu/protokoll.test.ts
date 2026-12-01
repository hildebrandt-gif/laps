/*
  Protokoll: Rohdaten statt Ergebnisse
  Jede Eingabe ist ein eigener Eintrag mit Zeitpunkt, Quelle und eindeutiger Kennung. Einträge werden
  nur angehängt. Stand und Wertung lassen sich jederzeit allein aus dem Protokoll neu berechnen.
*/
import { describe, it, expect } from 'vitest';
import { ausfuehren, standardRegeln, wertung, status } from '../../app/src/rennlogik';
import type { Rennen } from '../../app/src/rennlogik';
import { openApp } from '../treiber/neu';
import { T0, ms, t } from '../hilfen/zeit.js';

const MIN20 = ms('20:00');

describe('Protokoll', () => {
  it('jede Eingabe wird ein Eintrag mit Kennung, Zeitpunkt und Quelle; das Protokoll wächst nur', () => {
    const app = openApp().setup({ mode: 'pizza', laps: 2, distanceKm: 2.1, participants: ['Anna', 'Ben'] });
    app.start(T0);
    app.capture('Anna', 'scan', t('9:40'));
    app.capture('Ben', 'tippen', t('10:00'));
    app.setLapTime('Ben', 1, '9:55');
    app.undo('Anna');
    const p = app.rennen.protokoll;
    expect(p.map(e => [e.art, e.quelle, e.zeit])).toEqual([
      ['start', 'rennleitung', T0],
      ['erfassung', 'scan', t('9:40')],
      ['erfassung', 'tippen', t('10:00')],
      ['zeit', 'rennleitung', 0],
      ['zurueck', 'rennleitung', 0]
    ]);
    expect(new Set(p.map(e => e.id)).size).toBe(5);
  });

  it('eine abgelehnte Eingabe der Rennleitung schreibt nichts; eine abgelehnte Erfassung schon', () => {
    const app = openApp().setup({ mode: 'pizza', laps: 2, participants: ['Anna', 'Ben'] });
    expect(app.cancelStart()).toMatchObject({ ok: false });
    expect(app.rennen.protokoll).toHaveLength(0);
    expect(app.capture('Anna', 'scan', T0).ergebnis).toBe('abgelehnt'); // keine Runde
    expect(app.rennen.protokoll).toHaveLength(1);
  });

  it('eine Eingabe verändert das bisherige Rennen nicht (es entsteht ein neues mit einem Eintrag mehr)', () => {
    const vorher: Rennen = { regeln: { ...standardRegeln('klassisch'), runden: 2 }, teilnehmer: [{ id: 'T1', name: 'Anna', startnummer: '1', kind: false }], protokoll: [] };
    const a = ausfuehren(vorher, { art: 'start', zeit: T0 }, () => 'E1');
    expect(vorher.protokoll).toHaveLength(0);
    expect(status(vorher).phase).toBe('bereit');
    expect(a.rennen.protokoll).toHaveLength(1);
    expect(status(a.rennen).phase).toBe('laeuft');
  });

  for (const mode of ['pizza', 'race', 'los'] as const) {
    it(`${mode}: nach dem Neuberechnen aus dem gespeicherten Protokoll sind Stand, Wertung und offene Erfassungen identisch`, () => {
      const app = openApp().setup({ mode, laps: 3, distanceKm: 2.1, limitSec: 900, participants: ['Anna', 'Ben', { name: 'Kim', kid: true }, 'Dana'] });
      app.start(T0);
      app.capture('Anna', 'scan', t('9:40'));
      app.capture('Ben', 'tippen', t('2:00'));        // offen (Nachfrage)
      app.capture('Kim', 'scan', t('0:30'));          // offen (Scansperre)
      const offen = app.open();
      app.decide(offen[0]!.id, 'bestaetigt');
      app.decide(offen[1]!.id, 'verworfen');
      app.capture('Kim', 'scan', t('13:00'));
      app.setLapTime('Anna', 1, '9:45');
      app.setDnf('Dana', true);
      app.capture('Dana', 'nummer', t('14:00'));      // abgelehnt
      if (mode === 'los') app.closeRound(t('15:00'));
      app.start(T0 + MIN20);
      app.capture('Anna', 'scan', T0 + MIN20 + ms('9:30'));
      app.capture('Ben', 'scan', T0 + MIN20 + ms('1:00')); // offen
      app.undoLast();
      const vorher = { status: app.status(), wertung: app.standings(), kids: app.kids(), offen: app.open(), verlauf: app.log() };
      app.replay();
      expect({ status: app.status(), wertung: app.standings(), kids: app.kids(), offen: app.open(), verlauf: app.log() }).toEqual(vorher);
    });
  }

  it('Last One Standing: das Limit einer gestarteten Runde steht im Protokoll und bleibt, auch wenn die Einstellung später geändert wird', () => {
    const app = openApp().setup({ mode: 'los', limitSec: 900, participants: ['Anna', 'Ben'] });
    app.start(T0);
    expect(app.rennen.protokoll[0]).toMatchObject({ art: 'start', limit: 900 });
    app.changeSettings({ limitSec: 600 });
    app.replay();
    expect(app.roundData(1)!.limit).toBe(900);
    expect(app.finish('Anna', t('14:00'))).toMatchObject({ ok: true }); // 14:00 liegt im alten Limit
  });

  it('die Wertung hängt nur von Regeln, Teilnehmern und Protokoll ab', () => {
    const app = openApp().setup({ mode: 'race', laps: 1, participants: ['Anna', 'Ben'] });
    app.start(T0);
    app.finish('Ben', t('5:00'));
    app.finish('Anna', t('5:10'));
    const kopie: Rennen = JSON.parse(JSON.stringify(app.rennen));
    expect(wertung(kopie).zeilen.map(z => [z.teilnehmer.name, z.platz, z.gesamt])).toEqual([['Ben', 1, 300], ['Anna', 2, 310]]);
  });
});
