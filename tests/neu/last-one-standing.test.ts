/*
  Last One Standing als Format der neuen App (Teilpaket 3.1)
  Die Regeln von App 2.1 stehen in tests/last-one-standing.test.js und laufen für beide Apps. Hier: der Start im Takt
  der neuen App (docs/05, „Entscheidungen vom 15.12.2026“) und was nur sie hat.
    1. Vorschlagswerte: alle 8 Minuten eine Runde, Start automatisch
    2. Zielschluss und nächster Start nach der Uhr der App: Es gilt der geplante Zeitpunkt, wird nachgeholt
    3. Ist eine ganze Runde verpasst, startet nichts von selbst
    4. Start anhalten, von Hand starten, wieder automatisch
    5. Die Formatregeln gehen vor: kein „nicht angetreten“ beim Beenden, Nachmelden nur bis zum ersten Start
*/
import { describe, it, expect } from 'vitest';
import { openApp } from '../treiber/neu';
import { T0, ms } from '../hilfen/zeit.js';
import { pruefeEventDaten } from '../../app/src/daten/pruefung';
import { standardRegeln } from '../../app/src/rennlogik';

type Opt = Parameters<ReturnType<typeof openApp>['setup']>[0];
const LIMIT = ms('8:00');
const R1 = T0, R2 = R1 + LIMIT, R3 = R2 + LIMIT, R4 = R3 + LIMIT;
const neu = (o: Opt = {}) => openApp().setup({ mode: 'los', limitSec: 480, distanceKm: 1, scansperre: false, nachfrage: false, participants: ['Anna', 'Ben', 'Cleo', 'Dana'], ...o });
const alle = { Anna: '6:00', Ben: '6:30', Cleo: '7:00', Dana: '7:30' };

describe('Last One Standing · Vorschlagswerte', () => {
  it('alle 8 Minuten eine Runde, festes Limit, die nächste Runde startet automatisch', () => {
    expect(standardRegeln('last-one-standing')).toMatchObject({ format: 'last-one-standing', limitSek: 480, limitSchritt: 0, autoStart: true });
  });

  it('Pace Race bleibt beim Start von Hand', () => {
    expect(standardRegeln('pace-race')).toMatchObject({ limitSek: 480, limitSchritt: 30, autoStart: false });
  });
});

describe('Last One Standing · Zielschluss und Start nach der Uhr der App', () => {
  it('vor dem Zielschluss löst die App nichts aus; der nächste Start ist für den Zielschluss geplant', () => {
    const app = neu();
    app.round(R1, { Anna: '6:00', Ben: '6:30' });
    expect(app.auto(R2 - 1)).toEqual([]);
    expect(app.takt(R2 - 1)).toEqual({ art: 'geplant', um: R2 });
  });

  it('zum Zielschluss scheidet aus, wer unterwegs ist, und Runde 2 startet im selben Moment', () => {
    const app = neu();
    app.round(R1, { Anna: '6:00', Ben: '6:30', Cleo: '7:00' });
    expect(app.auto(R2)).toEqual([{ art: 'zielschluss', zeit: R2 }, { art: 'start', zeit: R2 }]);
    expect(app.status()).toMatchObject({ phase: 'running', round: 2, active: ['Anna', 'Ben', 'Cleo'], cutoffAt: R3, nextAt: R3 });
    expect(app.standings().by.Dana.out).toEqual({ round: 1, reason: 'time' });
    expect(app.auto(R2 + 500)).toEqual([]);
  });

  it('sind alle früher zurück, wartet die App bis zum Takt und startet dann genau zum geplanten Zeitpunkt', () => {
    const app = neu();
    app.round(R1, alle);
    expect(app.status()).toMatchObject({ phase: 'break', next: 2, nextAt: R2 });
    expect(app.auto(R2 - 1000)).toEqual([]);
    expect(app.auto(R2 + 200)).toEqual([{ art: 'start', zeit: R2 }]);
    expect(app.roundData(2)).toMatchObject({ start: R2, limit: 480 });
  });

  it('vor dem geplanten Zeitpunkt lässt sich die Runde nicht von Hand starten (wie in 2.1)', () => {
    const app = neu();
    app.round(R1, alle);
    expect(app.start(R2 - 60_000)).toEqual({ ok: false, grund: 'noch-nicht' });
    expect(app.status().phase).toBe('break');
  });

  it('Gerät war gesperrt: Zielschluss und Start werden mit dem geplanten Zeitpunkt nachgeholt', () => {
    const app = neu();
    app.round(R1, { Anna: '6:00', Ben: '6:30', Cleo: '7:00' });
    // drei Minuten nach dem geplanten Start schaut die App wieder auf die Uhr
    expect(app.auto(R2 + ms('3:00'))).toEqual([{ art: 'zielschluss', zeit: R2 }, { art: 'start', zeit: R2 }]);
    expect(app.status()).toMatchObject({ phase: 'running', round: 2, cutoffAt: R3 });
    // die Rundenzeit zählt ab dem geplanten Start
    expect(app.finish('Anna', R2 + ms('6:10'))).toMatchObject({ ok: true, sec: 370 });
  });

  it('nach dem Neuladen steht derselbe Stand da: Alles Nachgeholte liegt im Protokoll', () => {
    const app = neu();
    app.round(R1, { Anna: '6:00', Ben: '6:30', Cleo: '7:00' });
    app.auto(R2 + ms('1:00'));
    const vorher = app.status();
    expect(app.replay().status()).toEqual(vorher);
    expect(app.rennen.protokoll.slice(-2)).toMatchObject([{ art: 'zielschluss', zeit: R2, quelle: 'automatik' }, { art: 'start', zeit: R2, quelle: 'automatik', limit: 480 }]);
  });

  it('eine ganze Runde verpasst: Der Zielschluss wird nachgeholt, aber die nächste Runde startet nicht von selbst', () => {
    const app = neu();
    app.round(R1, { Anna: '6:00', Ben: '6:30', Cleo: '7:00' });
    // die App schaut erst wieder hin, als auch Runde 2 schon vorbei wäre
    expect(app.auto(R3)).toEqual([{ art: 'zielschluss', zeit: R2 }]);
    expect(app.status()).toMatchObject({ phase: 'break', next: 2, survivors: ['Anna', 'Ben', 'Cleo'] });
    expect(app.takt(R3)).toEqual({ art: 'verpasst', um: R2 });
    expect(app.auto(R3 + ms('20:00'))).toEqual([]);
    // von Hand geht es weiter; danach läuft der Takt wieder von selbst
    const spaet = R3 + ms('2:00');
    expect(app.start(spaet)).toMatchObject({ ok: true });
    expect(app.status()).toMatchObject({ phase: 'running', round: 2 });
    for (const n of ['Anna', 'Ben', 'Cleo']) app.finish(n, spaet + ms('7:00'));
    expect(app.takt(spaet + ms('7:10'))).toEqual({ art: 'geplant', um: spaet + LIMIT });
    expect(app.auto(spaet + LIMIT)).toEqual([{ art: 'start', zeit: spaet + LIMIT }]);
  });

  it('knapp vor dem Ende der verpassten Runde startet sie noch rückwirkend', () => {
    const app = neu();
    app.round(R1, alle);
    expect(app.takt(R3 - 1)).toEqual({ art: 'faellig', um: R2 });
    expect(app.auto(R3 - 1)).toEqual([{ art: 'start', zeit: R2 }]);
  });

  it('bleibt beim Zielschluss höchstens eine Person übrig, ist das Rennen zu Ende und nichts startet mehr', () => {
    const app = neu();
    app.round(R1, { Anna: '6:00' });
    expect(app.auto(R2)).toEqual([{ art: 'zielschluss', zeit: R2 }]);
    expect(app.status().phase).toBe('finished');
    expect(app.takt(R2)).toEqual({ art: 'aus' });
    expect(app.ranks()).toMatchObject({ Anna: 1 });
  });

  it('ein ganzes Rennen läuft ohne einen Tipp auf „Start“ durch (nur Runde 1 startet von Hand)', () => {
    const app = neu();
    app.round(R1, alle);
    app.auto(R2);
    for (const n of ['Anna', 'Ben', 'Cleo']) app.finish(n, R2 + ms('7:00'));
    expect(app.auto(R3)).toEqual([{ art: 'zielschluss', zeit: R3 }, { art: 'start', zeit: R3 }]);
    app.finish('Anna', R3 + ms('7:50'));
    expect(app.auto(R4)).toEqual([{ art: 'zielschluss', zeit: R4 }]);
    expect(app.status().phase).toBe('finished');
    expect(app.ranks()).toEqual({ Anna: 1, Ben: 2, Cleo: 2, Dana: 4 });
    expect(app.rennen.protokoll.filter(e => e.art === 'start').map(e => e.quelle)).toEqual(['rennleitung', 'automatik', 'automatik']);
  });

  it('solange eine Erfassung offen ist, wartet die Automatik', () => {
    const app = neu({ scansperre: true });
    app.round(R1, { Anna: '6:00', Ben: '6:30', Cleo: '7:00' });
    app.auto(R2);
    // Scan in den ersten Sekunden von Runde 2: gesperrt, die Rennleitung muss entscheiden
    const scan = app.capture('Anna', 'scan', R2 + 5000);
    expect(scan.ergebnis).toBe('offen');
    expect(app.auto(R3 + 1000)).toEqual([]);
    app.decide(scan.id!, 'verworfen');
    expect(app.auto(R3 + 1000)).toEqual([{ art: 'zielschluss', zeit: R3 }]);
  });

  it('Option aus: Zielschluss nach der Uhr, die nächste Runde startet nur von Hand', () => {
    const app = neu({ autoStart: false });
    app.round(R1, { Anna: '6:00', Ben: '6:30', Cleo: '7:00' });
    expect(app.takt(R1 + 1000)).toEqual({ art: 'aus' });
    expect(app.auto(R2 + 5000)).toEqual([{ art: 'zielschluss', zeit: R2 }]);
    expect(app.status()).toMatchObject({ phase: 'break', next: 2 });
    expect(app.status().nextAt).toBeUndefined();
    expect(app.start(R2 + ms('1:00'))).toMatchObject({ ok: true });
    expect(app.status()).toMatchObject({ phase: 'running', round: 2 });
  });

  it('ohne die Option lässt sich die nächste Runde auch früher starten', () => {
    const app = neu({ autoStart: false });
    app.round(R1, alle);
    expect(app.start(R1 + ms('7:40'))).toMatchObject({ ok: true });
    expect(app.status()).toMatchObject({ phase: 'running', round: 2, cutoffAt: R1 + ms('7:40') + LIMIT });
  });

  it('Pace Race: Zielschluss nach der Uhr, nie ein Start von selbst', () => {
    const app = neu({ mode: 'pace', limitStep: 30 });
    app.round(R1, { Anna: '6:00', Ben: '6:30', Cleo: '7:00' });
    expect(app.auto(R2 + ms('30:00'))).toEqual([{ art: 'zielschluss', zeit: R2 }]);
    expect(app.takt(R2 + ms('30:00'))).toEqual({ art: 'aus' });
  });

  it('Classic Race mit fester Zeit: Das Rennen endet mit Ablauf der Laufzeit, auch nachgeholt', () => {
    const app = openApp().setup({ mode: 'race', wertungsart: 'zeit', dauerSec: 1800, distanceKm: 0.4, scansperre: false, nachfrage: false, participants: ['Anna', 'Ben'] });
    app.start(T0);
    app.finish('Anna', T0 + ms('2:00'));
    expect(app.auto(T0 + ms('29:59'))).toEqual([]);
    expect(app.auto(T0 + ms('45:00'))).toEqual([{ art: 'ende', zeit: T0 + ms('30:00') }]);
    expect(app.status().phase).toBe('finished');
    expect(app.standings().by.Ben.status).toBe('dns');
    expect(app.takt(T0)).toEqual({ art: 'aus' });
  });
});

describe('Last One Standing · Start anhalten', () => {
  it('in der Wartezeit angehalten: Die Runde startet nicht von selbst, sondern von Hand – auch vor dem Takt', () => {
    const app = neu();
    app.round(R1, alle);
    expect(app.holdStart(true, R1 + ms('7:40'))).toEqual({ ok: true, round: 2 });
    expect(app.takt(R2)).toEqual({ art: 'angehalten' });
    expect(app.status().nextAt).toBeUndefined();
    expect(app.auto(R2 + ms('5:00'))).toEqual([]);
    expect(app.start(R1 + ms('7:50'))).toMatchObject({ ok: true });
    expect(app.status()).toMatchObject({ phase: 'running', round: 2 });
  });

  it('ein angehaltener Start bleibt angehalten, auch wenn der Start der Uhr im selben Moment eintrifft', () => {
    const app = neu();
    app.round(R1, alle);
    app.holdStart(true, R2 - 5);
    // die Oberfläche hatte den Start schon ausgelöst, bevor der Halt gespeichert war
    expect(app.autoStart(R2)).toEqual({ ok: false, grund: 'angehalten' });
    expect(app.status()).toMatchObject({ phase: 'break' });
    expect(app.start(R2 + ms('0:30'))).toMatchObject({ ok: true });
  });

  it('angehalten wird nur der nächste Start: Danach läuft der Takt wieder von selbst', () => {
    const app = neu();
    app.round(R1, alle);
    app.holdStart(true, R1 + ms('7:40'));
    const hand = R2 + ms('4:00');
    app.round(hand, alle);
    expect(app.takt(hand + ms('7:40'))).toEqual({ art: 'geplant', um: hand + LIMIT });
    expect(app.auto(hand + LIMIT)).toEqual([{ art: 'start', zeit: hand + LIMIT }]);
  });

  it('während der Runde angehalten: Der Zielschluss kommt nach der Uhr, der Start nicht', () => {
    const app = neu();
    app.round(R1, { Anna: '6:00', Ben: '6:30' });
    expect(app.holdStart(true, R1 + ms('7:00'))).toEqual({ ok: true, round: 2 });
    expect(app.auto(R2 + 1000)).toEqual([{ art: 'zielschluss', zeit: R2 }]);
    expect(app.status()).toMatchObject({ phase: 'break', survivors: ['Anna', 'Ben'] });
    expect(app.takt(R2 + 1000)).toEqual({ art: 'angehalten' });
  });

  it('vor dem geplanten Zeitpunkt lässt sich der Halt aufheben; danach nicht mehr', () => {
    const app = neu();
    app.round(R1, alle);
    app.holdStart(true, R1 + ms('7:40'));
    expect(app.holdStart(false, R1 + ms('7:50'))).toEqual({ ok: true, round: 2 });
    expect(app.takt(R1 + ms('7:50'))).toEqual({ art: 'geplant', um: R2 });
    expect(app.auto(R2)).toEqual([{ art: 'start', zeit: R2 }]);

    const b = neu();
    b.round(R1, alle);
    b.holdStart(true, R1 + ms('7:40'));
    // nach dem geplanten Zeitpunkt würde die Runde rückwirkend starten – das geht nur noch von Hand
    expect(b.holdStart(false, R2 + 1000)).toEqual({ ok: false, grund: 'zu-spaet' });
    expect(b.takt(R2 + 1000)).toEqual({ art: 'angehalten' });
  });

  it('nur, wo es einen Takt gibt, und nur einmal', () => {
    const app = neu();
    expect(app.holdStart(true, R1)).toEqual({ ok: false, grund: 'nicht-gestartet' });
    app.round(R1, alle);
    expect(app.holdStart(false, R1 + ms('7:40'))).toEqual({ ok: false, grund: 'unveraendert' });
    app.holdStart(true, R1 + ms('7:40'));
    expect(app.holdStart(true, R1 + ms('7:41'))).toEqual({ ok: false, grund: 'unveraendert' });
    app.endRace();
    expect(app.holdStart(false, R1 + ms('7:42'))).toEqual({ ok: false, grund: 'beendet' });

    const ohne = neu({ autoStart: false });
    ohne.round(R1, alle);
    expect(ohne.holdStart(true, R1 + ms('7:40'))).toEqual({ ok: false, grund: 'falsches-format' });
    const pace = neu({ mode: 'pace' });
    pace.round(R1, alle);
    expect(pace.holdStart(true, R1 + ms('7:40'))).toEqual({ ok: false, grund: 'falsches-format' });
  });

  it('Start zurückgenommen: Die Runde startet nicht gleich wieder von selbst', () => {
    const app = neu();
    app.round(R1, alle);
    app.auto(R2);
    expect(app.cancelStart()).toEqual({ ok: true });
    expect(app.status()).toMatchObject({ phase: 'break', next: 2 });
    expect(app.takt(R2 + 5000)).toEqual({ art: 'angehalten' });
    expect(app.auto(R2 + 5000)).toEqual([]);
    expect(app.start(R2 + 20_000)).toMatchObject({ ok: true });
    expect(app.status()).toMatchObject({ phase: 'running', round: 2 });
  });

  it('wird der Start von Runde 1 zurückgenommen, ist nichts angehalten', () => {
    const app = neu();
    app.start(R1);
    app.cancelStart();
    expect(app.status()).toMatchObject({ phase: 'ready', next: 1 });
    app.round(R1 + 60_000, alle);
    expect(app.takt(R1 + 60_000 + ms('7:40'))).toEqual({ art: 'geplant', um: R1 + 60_000 + LIMIT });
  });

  it('der Halt steht im Protokoll und übersteht das Neuladen und die Sicherung', () => {
    const app = neu();
    app.round(R1, alle);
    app.holdStart(true, R1 + ms('7:40'));
    expect(app.replay().takt(R2)).toEqual({ art: 'angehalten' });
    const eintrag = app.rennen.protokoll.at(-1)!;
    expect(eintrag).toMatchObject({ art: 'start-halt', an: true, zeit: R1 + ms('7:40'), quelle: 'rennleitung' });
    // die Prüfung der Sicherung kennt den Eintrag (ein unbekannter würde als fehlerhaftes Protokoll gemeldet)
    expect(pruefeEventDaten({ protokoll: [{ ...eintrag, id: 'eintrag-1', laufId: 'lauf-1', nr: 1 }] })).not.toContain('protokoll');
    expect(pruefeEventDaten({ protokoll: [{ ...eintrag, art: 'unbekannt', id: 'eintrag-1', laufId: 'lauf-1', nr: 1 }] })).toContain('protokoll');
  });
});

describe('Last One Standing · die Formatregeln gehen vor', () => {
  it('beim Beenden gilt niemand als „nicht angetreten“: Wer nicht zurückkommt, scheidet aus', () => {
    const app = neu();
    app.round(R1, { Anna: '6:00', Ben: '6:30' });
    expect(app.withoutCapture()).toEqual([]);
    app.beenden(R1 + ms('7:00'));
    const S = app.standings();
    expect(S.by.Cleo).toMatchObject({ status: 'out', out: { round: 1, reason: 'time' } });
    expect(S.rows.some(r => r.status === 'dns')).toBe(false);
  });

  it('Gleichstand 1, 1, 2 (Voreinstellung neuer Events): Wer als Letzte übrig bleibt, gewinnt allein', () => {
    const app = neu({ gleichstand: 'fortlaufend' });
    app.round(R1, { Anna: '6:00', Ben: '6:30', Cleo: '7:00' });
    app.auto(R2);
    app.finish('Anna', R2 + ms('7:00'));
    app.auto(R3);
    expect(app.status().phase).toBe('finished');
    expect(app.ranks()).toEqual({ Anna: 1, Ben: 2, Cleo: 2, Dana: 3 });
  });

  it('Nachmelden geht nur bis zum Start der ersten Runde', () => {
    const app = neu();
    expect(app.canLateEntry()).toEqual({ ok: true });
    app.start(R1);
    expect(app.canLateEntry()).toEqual({ ok: false, grund: 'zu-spaet' });
  });
});
