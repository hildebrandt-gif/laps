/*
  Ganze Sekunden
  App 2.1 speichert Zeiten in Millisekunden, wertet und zeigt aber in ganzen Sekunden – immer ABGERUNDET
  (9:40,999 gilt als 9:40). Diese Datei hält fest, wo überall abgerundet wird und was daraus folgt.
*/
import { describe, it, expect, afterEach } from 'vitest';
import { t, ms, T0 } from './hilfen/zeit.js';
import { fuerTreiber } from './treiber/alle.js';

fuerTreiber(({ openApp, it21, itNeu, describe21, describeNeu }) => {

let app;
afterEach(() => app && app.close());
const open = setup => { app = openApp().setup(setup); return app; };

const MIN20 = ms('20:00');
const R1 = T0, R2 = R1 + MIN20;

describe('Ganze Sekunden · Grundregel', () => {
  it('aus Millisekunden werden ganze Sekunden durch Abrunden (nicht kaufmännisch runden)', () => {
    open({});
    const toSec = app.fn.toSec;
    expect([toSec(580000), toSec(580001), toSec(580499), toSec(580500), toSec(580999), toSec(581000)]).toEqual([580, 580, 580, 580, 580, 581]);
  });

  it('gespeichert bleibt die genaue Zeit in Millisekunden', () => {
    open({ mode: 'pizza', participants: ['Anna'] });
    app.start(R1);
    expect(app.finish('Anna', R1 + 580999)).toMatchObject({ ok: true, sec: 580 });
    expect(app.roundData(1).finishes.Anna).toBe(580999);
  });

  it('Anzeige mm:ss, ab einer Stunde h:mm:ss', () => {
    open({});
    const f = app.fn.fmtTime;
    expect([f(0), f(59), f(580), f(3599), f(3600), f(3750)]).toEqual(['00:00', '00:59', '09:40', '59:59', '1:00:00', '1:02:30']);
  });
});

describe('Ganze Sekunden · Pace Up', () => {
  it('Gleichstand: 9:40,1 und 9:40,9 sind gleich schnell – gleicher Platz', () => {
    open({ mode: 'pizza', laps: 1, participants: ['Anna', 'Ben'] });
    app.round(R1, { Anna: '9:40.9', Ben: '9:40.1' });
    expect(app.standings().rows.map(r => [r.name, r.total, r.rank])).toEqual([['Anna', 580, 1], ['Ben', 580, 1]]);
  });

  it('die Gesamtzeit ist die Summe der abgerundeten Rundenzeiten (nicht die abgerundete Summe)', () => {
    open({ mode: 'pizza', laps: 2, participants: ['Anna', 'Ben'] });
    app.round(R1, { Anna: '9:40.9', Ben: '10:30' });
    app.round(R2, { Anna: '9:30.9', Ben: '10:20' });
    // genau gelaufen: 580,9 + 570,9 = 1151,8 s – gewertet: 580 + 570 = 1150 s
    expect(app.standings().by.Anna.total).toBe(1150);
  });

  it('„schneller als die Vorrunde“ wird in ganzen Sekunden verglichen: 0,9 s schneller kann als „nicht schneller“ gelten', () => {
    open({ mode: 'pizza', laps: 2, participants: ['Anna', 'Ben'] });
    app.round(R1, { Anna: '9:40.9', Ben: '10:30' });
    app.round(R2, { Anna: '9:40.0', Ben: '10:20' }); // 0,9 s schneller, aber beide Male „9:40“
    expect(app.standings().by.Anna.laps[1]).toMatchObject({ sec: 580, check: 'bad', penalty: 40 });
  });

  it('umgekehrt reicht eine Tausendstelsekunde, wenn dabei die Sekunde wechselt', () => {
    open({ mode: 'pizza', laps: 2, participants: ['Anna', 'Ben'] });
    app.round(R1, { Anna: '9:40.0', Ben: '10:30' });
    app.round(R2, { Anna: '9:39.999', Ben: '10:20' });
    expect(app.standings().by.Anna.laps[1]).toMatchObject({ sec: 579, check: 'ok', penalty: 0 });
  });

  it('auch die Strafe rechnet mit abgerundeten Zeiten: langsamste (abgerundet) − eigene (abgerundet)', () => {
    open({ mode: 'pizza', laps: 2, participants: ['Anna', 'Ben'] });
    app.round(R1, { Anna: '9:40', Ben: '10:30' });
    app.round(R2, { Anna: '9:45.2', Ben: '10:20.9' }); // genau 35,7 s Abstand, gewertet 620 − 585 = 35
    expect(app.standings().by.Anna.laps[1].penalty).toBe(35);
  });

  it('eine von Hand korrigierte Zeit wird als volle Sekunde gespeichert', () => {
    open({ mode: 'pizza', laps: 1, participants: ['Anna'] });
    app.round(R1, { Anna: '9:40.7' });
    app.setLapTime('Anna', 1, '9:41');
    expect(app.roundData(1).finishes.Anna).toBe(581000);
  });
});

describe('Ganze Sekunden · Klassisches Rennen', () => {
  it('Gesamtzeit = abgerundete Zeit der letzten Durchfahrt; 15:00,2 und 15:00,9 teilen sich den Platz', () => {
    open({ mode: 'race', laps: 1, participants: ['Anna', 'Ben', 'Cem'] });
    app.start(T0);
    app.finish('Ben', t('15:00.2'));
    app.finish('Anna', t('15:00.9'));
    app.finish('Cem', t('15:01.0'));
    expect(app.standings().rows.map(r => [r.name, r.total, r.rank])).toEqual([['Anna', 900, 1], ['Ben', 900, 1], ['Cem', 901, 3]]);
  });

  it('bei gleicher gewerteter Zeit steht die kleinere Startnummer oben – nicht, wer tatsächlich zuerst da war', () => {
    open({ mode: 'race', laps: 1, participants: ['Anna', 'Ben'] });
    app.start(T0);
    app.finish('Ben', t('15:00.1'));  // Ben (Nr. 2) ist 0,8 s vor Anna (Nr. 1) im Ziel
    app.finish('Anna', t('15:00.9'));
    expect(app.standings().order).toEqual(['Anna', 'Ben']);
  });

  it('Rundenzeit = Differenz der abgerundeten Zwischenzeiten; die Rundenzeiten ergeben zusammen genau die Gesamtzeit', () => {
    open({ mode: 'race', laps: 3, participants: ['Anna'] });
    app.start(T0);
    app.finish('Anna', t('5:00.9'));  // Zwischenzeit 300
    app.finish('Anna', t('10:01.1')); // Zwischenzeit 601 → Runde 301 (genau gelaufen: 300,2 s)
    app.finish('Anna', t('15:01.9')); // Zwischenzeit 901 → Runde 300 (genau gelaufen: 300,8 s)
    const row = app.standings().by.Anna;
    expect(row.laps.map(l => l.sec)).toEqual([300, 301, 300]);
    expect(row.total).toBe(901);
  });

  it21('die 2-Minuten-Rückfrage rechnet mit abgerundeten Zwischenzeiten: nach 1:59,1 kommt keine Rückfrage mehr', async () => {
    open({ mode: 'race', laps: 3, participants: ['Anna'] });
    app.start(T0);
    app.finish('Anna', t('5:00.9'));
    await app.tap('Anna', t('7:00.0')); // tatsächlich 119,1 s später; gerechnet 420 − 300 = 120
    expect(app.dialog()).toBe(null);
    expect(app.splits().Anna).toEqual([300900, 420000]);
  });

  it('Korrektur einer Rundenzeit verschiebt um ganze Sekunden; die Bruchteile der Zwischenzeiten bleiben', () => {
    open({ mode: 'race', laps: 2, participants: ['Anna'] });
    app.start(T0);
    app.finish('Anna', t('5:00.4'));
    app.finish('Anna', t('10:05.7'));
    app.setLapTime('Anna', 1, '4:50');
    expect(app.splits().Anna).toEqual([290400, 595700]);
  });

  it('eine nachgetragene Durchfahrt wird als volle Sekunde gespeichert: abgerundete vorige Zwischenzeit + Rundenzeit', () => {
    open({ mode: 'race', laps: 2, participants: ['Anna'] });
    app.start(T0);
    app.finish('Anna', t('5:00.9'));
    app.setLapTime('Anna', 2, '5:00');
    expect(app.splits().Anna).toEqual([300900, 600000]);
  });
});

describe('Ganze Sekunden · Last One Standing und Pace Race', () => {
  itNeu('nach Rundenstart + Limit wird kein Zieleinlauf mehr angenommen, auch nicht eine Tausendstelsekunde später (docs/05, Entscheidung 14)', () => {
    open({ mode: 'los', limitSec: 900, participants: ['Anna', 'Ben', 'Cem'] });
    app.start(R1);
    expect(app.finish('Anna', R1 + 900000)).toMatchObject({ ok: true, sec: 900 }); // genau im Limit zählt
    expect(app.finish('Ben', R1 + 900001)).toEqual({ ok: false, grund: 'limit-ueberschritten' });
    expect(app.finish('Cem', R1 + 900999)).toEqual({ ok: false, grund: 'limit-ueberschritten' });
  });

  it21('bis 0,999 s über dem Limit zählt noch als „im Limit“ (15:00,999 → 15:00), solange der Zielschluss nicht ausgelöst ist', () => {
    open({ mode: 'los', limitSec: 900, participants: ['Anna', 'Ben'] });
    app.start(R1);
    expect(app.finish('Anna', R1 + 900999)).toMatchObject({ ok: true, sec: 900 });
    expect(app.finish('Ben', R1 + 901000)).toMatchObject({ ok: false });
    expect(app.standings().by.Anna.laps[0]).toMatchObject({ ok: true, buffer: 0 });
  });

  it('der Zielschluss selbst gilt auf die Millisekunde genau ab Rundenstart + Limit', () => {
    open({ mode: 'los', limitSec: 900, participants: ['Anna', 'Ben'] });
    app.start(R1);
    expect(app.closeRound(R1 + 899999)).toBe(false);
    expect(app.closeRound(R1 + 900000)).toBe(true);
  });

  itNeu('die angezeigte Gesamtzeit ist die Summe der abgerundeten Rundenzeiten (für den Platz zählen nur die Runden)', () => {
    open({ mode: 'los', limitSec: 900, participants: ['Anna', 'Ben', 'Cem'] });
    app.round(R1, { Anna: '12:00.9', Ben: '12:00.1', Cem: '14:00' });
    app.round(R1 + 900000, { Anna: '12:30.9', Ben: '12:30.1', Cem: '14:10' });
    expect(app.standings().rows.map(r => [r.name, r.total])).toEqual([['Anna', 1470], ['Ben', 1470], ['Cem', 1690]]);
  });

  it21('Gesamtzeit = Summe der abgerundeten Rundenzeiten; gleiche Summe = gleicher Platz', () => {
    open({ mode: 'los', limitSec: 900, participants: ['Anna', 'Ben', 'Cem'] });
    app.round(R1, { Anna: '12:00.9', Ben: '12:00.1', Cem: '14:00' });
    app.closeRound(R1 + 900000);
    app.endRace();
    expect(app.standings().rows.map(r => [r.name, r.total, r.rank])).toEqual([['Anna', 720, 1], ['Ben', 720, 1], ['Cem', 840, 3]]);
  });
});

describe('Ganze Sekunden · Pace (min/km)', () => {
  it('die Pace wird aus der abgerundeten Rundenzeit berechnet und kaufmännisch auf ganze Sekunden gerundet', () => {
    open({});
    const pace = app.fn.fmtPace;
    expect(pace(580, 2.1)).toBe('4:36');   // 276,19 s/km
    expect(pace(600, 2.1)).toBe('4:46');   // 285,71 s/km → aufgerundet
    expect(pace(630, 2.1)).toBe('5:00');
    expect(pace(0, 2.1)).toBe('–');
    expect(pace(600, 0)).toBe('–');
  });
});
});
