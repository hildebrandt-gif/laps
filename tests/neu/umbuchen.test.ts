/*
  Korrekturmodus: einen Zieleinlauf auf eine andere Person umbuchen (design/AENDERUNGEN.md, Design-Check 2 „Korrekturmodus“).
  Keine doppelte Runde: Hat die Zielperson für diese Runde schon eine Erfassung, wird nachgefragt.
  Der Zeitpunkt bleibt auf die Millisekunde erhalten; nichts geht verloren.
*/
import { describe, it, expect } from 'vitest';
import { openApp } from '../treiber/neu';
import { T0, t } from '../hilfen/zeit.js';

type Opt = Parameters<ReturnType<typeof openApp>['setup']>[0];
const neu = (o: Opt) => openApp().setup({ scansperre: false, nachfrage: false, ...o });

describe('Umbuchen · Klassisches Rennen', () => {
  const lauf = (o: Opt = {}) => { const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', participants: ['Anna', 'Ben', 'Cleo'], ...o }); app.start(T0); return app; };

  it('die Kachel daneben erwischt: Der Zieleinlauf gehört danach der richtigen Person, mit demselben Zeitpunkt', () => {
    const app = lauf();
    const e = app.capture('Anna', 'tippen', t('20:00.250'));
    expect(app.rebook('Anna', 'Ben', 1)).toEqual({ ok: true });
    expect(app.splits()).toMatchObject({ Anna: [], Ben: [1200_250] });
    expect(app.standings().by).toMatchObject({ Ben: { finished: true, total: 1200, rank: 1 }, Anna: { finished: false, rank: null } });
    expect(app.log()[0]).toMatchObject({ name: 'Ben', zeit: t('20:00.250'), zustand: 'gueltig', umgebuchtVon: 'Anna' });
    expect(app.rennen.protokoll.find(x => x.id === e.id)).toMatchObject({ art: 'erfassung', teilnehmer: app.id('Anna') }); // Rohdaten unverändert
  });

  it('die frei gewordene Person kann danach normal erfasst werden', () => {
    const app = lauf();
    app.capture('Anna', 'tippen', t('20:00'));
    app.rebook('Anna', 'Ben', 1);
    expect(app.capture('Anna', 'tippen', t('21:00'))).toMatchObject({ ergebnis: 'gezaehlt' });
    expect(app.ranks()).toMatchObject({ Ben: 1, Anna: 2 });
  });

  it('wer schon im Ziel ist oder aufgegeben hat, bekommt keinen weiteren Zieleinlauf', () => {
    const app = lauf();
    app.finish('Anna', t('20:00'));
    app.finish('Ben', t('21:00'));
    app.setDnf('Cleo', true);
    expect(app.rebook('Anna', 'Ben', 1)).toEqual({ ok: false, grund: 'im-ziel' });
    expect(app.rebook('Anna', 'Cleo', 1)).toEqual({ ok: false, grund: 'aufgegeben' });
    expect(app.splits()).toMatchObject({ Anna: [1200_000], Ben: [1260_000] });
  });

  it('mehrere Runden: keine doppelte Runde – liegt bei der Zielperson fast zur selben Zeit schon eine Durchfahrt, wird nachgefragt', () => {
    const app = lauf({ laps: 3, wertungsart: 'runden' });
    app.finish('Anna', t('2:00'));
    app.finish('Ben', t('2:03'));    // Ben wurde erfasst …
    app.finish('Anna', t('4:00'));
    app.finish('Anna', t('4:10'));   // … und diese Durchfahrt gehört eigentlich Cleo
    expect(app.rebook('Anna', 'Ben', 1)).toEqual({ ok: false, grund: 'schon-erfasst' }); // 2:00 neben Bens 2:03
    expect(app.rebook('Anna', 'Ben', 1, true)).toEqual({ ok: true });                    // ausdrücklich ersetzen
    expect(app.splits()).toMatchObject({ Anna: [240_000, 250_000], Ben: [120_000] });
    expect(app.rebook('Anna', 'Cleo', 2)).toEqual({ ok: true });
    expect(app.splits()).toMatchObject({ Anna: [240_000], Cleo: [250_000] });
  });

  it('eine Durchfahrt, die es nicht gibt, oder dieselbe Person: nichts ändert sich', () => {
    const app = lauf();
    app.finish('Anna', t('20:00'));
    expect(app.rebook('Anna', 'Ben', 2)).toEqual({ ok: false, grund: 'nicht-in-runde' });
    expect(app.rebook('Anna', 'Anna', 1)).toEqual({ ok: false, grund: 'unbekannt' });
    expect(app.splits().Anna).toEqual([1200_000]);
  });
});

describe('Umbuchen · Pace Up', () => {
  const lauf = () => {
    const app = neu({ mode: 'pizza', laps: 3, participants: ['Anna', 'Ben', 'Cleo'] });
    app.round(T0, { Anna: '10:00', Ben: '11:00', Cleo: '12:00' });
    app.start(t('15:00'));
    return app;
  };

  it('in der laufenden Runde: Zeit wandert zur richtigen Person, die andere ist wieder unterwegs', () => {
    const app = lauf();
    app.finish('Anna', t('15:00') + 590_400);
    expect(app.rebook('Anna', 'Ben', 2)).toEqual({ ok: true });
    expect(app.roundData(2)).toMatchObject({ finishes: { Ben: 590_400 }, order: ['Ben'] });
    expect(app.status()).toMatchObject({ phase: 'running', finished: ['Ben'] });
  });

  it('hat die Zielperson in dieser Runde schon eine Zeit, wird nachgefragt; mit „ersetzen“ gilt die umgebuchte', () => {
    const app = lauf();
    app.finish('Anna', t('15:00') + 590_000);
    app.finish('Ben', t('15:00') + 650_000);
    expect(app.rebook('Anna', 'Ben', 2)).toEqual({ ok: false, grund: 'schon-erfasst' });
    expect(app.roundData(2)!.finishes).toEqual({ Anna: 590_000, Ben: 650_000 });
    expect(app.rebook('Anna', 'Ben', 2, true)).toEqual({ ok: true });
    expect(app.roundData(2)!.finishes).toEqual({ Ben: 590_000 });
  });

  it('in einer abgeschlossenen Runde: Die Runde ist danach wieder offen, bis die frei gewordene Person eine Zeit hat', () => {
    const app = neu({ mode: 'pizza', laps: 3, participants: ['Anna', 'Ben', 'Cleo'] });
    app.start(T0);
    app.finish('Anna', t('10:00')); app.finish('Ben', t('11:00'));
    app.setDnf('Cleo', true); // Cleo läuft nicht mit – ihr kann nichts gutgeschrieben werden
    expect(app.rebook('Anna', 'Cleo', 1)).toEqual({ ok: false, grund: 'nicht-mitgelaufen' });
    expect(app.roundData(1)!.finishes).toEqual({ Anna: 600_000, Ben: 660_000 });
  });

  it('nach dem Neuberechnen aus dem Protokoll derselbe Stand', () => {
    const app = lauf();
    app.finish('Anna', t('15:00') + 590_000);
    app.rebook('Anna', 'Ben', 2);
    app.finish('Anna', t('15:00') + 700_000); app.finish('Cleo', t('15:00') + 710_000);
    const vorher = { stand: app.standings().rows, log: app.log() };
    app.replay();
    expect({ stand: app.standings().rows, log: app.log() }).toEqual(vorher);
  });
});
