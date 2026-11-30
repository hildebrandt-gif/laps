/*
  Schutz vor Fehlerfassungen in der neuen App (docs/05, Entscheidung 7 und „Gemeinsame Bedienlogik“)
  Doppelscanschutz · Scansperre · Sicherheitsnachfrage · offene Erfassungen.
  Diese Regeln ersetzen die festen Grenzen von App 2.1 (2 Minuten Rückfrage, 1 Minute Scansperre).
*/
import { describe, it, expect } from 'vitest';
import { grenzen, hatScansperre, nachfrageTempo, standardRegeln } from '../../app/src/rennlogik';
import type { FormatId } from '../../app/src/rennlogik';
import { openApp } from '../treiber/neu';
import { T0, ms, t } from '../hilfen/zeit.js';

type Opt = Parameters<ReturnType<typeof openApp>['setup']>[0];
const neu = (o: Opt) => openApp().setup(o);
const regeln = (format: FormatId, rundenKm: number, runden = 3) => ({ ...standardRegeln(format), rundenKm, runden });

describe('Grenzwerte werden automatisch aus der Rundenlänge berechnet', () => {
  it('Scansperre: rechnerisches Tempo unter 1:00 min/km', () => {
    const sperre = (km: number) => grenzen(regeln('pace-up', km)).scansperreMs;
    expect([sperre(0.1), sperre(0.2), sperre(0.4), sperre(1), sperre(2.19)]).toEqual([6000, 12000, 24000, 60000, 131400]);
  });

  it('Sicherheitsnachfrage: bis 400 m unter 1:30 min/km, bis 1.000 m unter 1:45, darüber unter 2:00', () => {
    expect([0.1, 0.4, 0.401, 1, 1.001, 5].map(nachfrageTempo)).toEqual([90, 90, 105, 105, 120, 120]);
    const frage = (km: number) => grenzen(regeln('klassisch', km)).nachfrageMs;
    expect([frage(0.1), frage(0.4), frage(1), frage(2.19)]).toEqual([9000, 36000, 105000, 262800]);
  });

  it('die Scansperre gibt es nur bei Formaten mit wiederholter Rundenerfassung', () => {
    expect(hatScansperre(regeln('klassisch', 5, 1))).toBe(false); // einmaliger Zieleinlauf
    expect(hatScansperre(regeln('klassisch', 0.4, 10))).toBe(true);
    expect(hatScansperre(regeln('pace-up', 2.1))).toBe(true);
    expect(hatScansperre(regeln('last-one-standing', 2.1))).toBe(true);
    expect(grenzen(regeln('klassisch', 5, 1))).toEqual({ scansperreMs: null, nachfrageMs: 600000 }); // die Nachfrage gilt auch dort
  });

  it('ausgeschaltet oder ohne Rundenlänge greift der jeweilige Mechanismus nicht', () => {
    expect(grenzen({ ...regeln('pace-up', 2.1), scansperre: false })).toEqual({ scansperreMs: null, nachfrageMs: 252000 });
    expect(grenzen({ ...regeln('pace-up', 2.1), nachfrage: false })).toEqual({ scansperreMs: 126000, nachfrageMs: null });
    expect(grenzen(regeln('pace-up', 0))).toEqual({ scansperreMs: null, nachfrageMs: null });
  });

  it('voreingestellt sind Scansperre und Sicherheitsnachfrage an', () => {
    expect(standardRegeln()).toMatchObject({ scansperre: true, nachfrage: true });
  });
});

describe('Doppelscanschutz: 5 Sekunden pro Person, immer aktiv', () => {
  const bahn = (o: Opt = {}) => { const app = neu({ mode: 'race', laps: 10, distanceKm: 0.4, participants: ['Anna', 'Ben'], scansperre: false, nachfrage: false, ...o }); app.start(T0); return app; };

  it('zweite Erfassung derselben Person innerhalb von 5 Sekunden wird abgelehnt', () => {
    const app = bahn();
    expect(app.capture('Anna', 'scan', t('1:30'))).toMatchObject({ ergebnis: 'gezaehlt' });
    expect(app.capture('Anna', 'scan', t('1:34.999'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'doppelt' });
    expect(app.splits().Anna).toEqual([90000]);
  });

  it('ab genau 5 Sekunden wird wieder gezählt', () => {
    const app = bahn();
    app.capture('Anna', 'scan', t('1:30'));
    expect(app.capture('Anna', 'scan', t('1:35'))).toMatchObject({ ergebnis: 'gezaehlt' });
    expect(app.splits().Anna).toEqual([90000, 95000]);
  });

  it('gilt für jede Erfassungsart, auch gemischt: Scan, Antippen, Nummerneingabe', () => {
    const app = bahn();
    app.capture('Anna', 'tippen', t('1:30'));
    expect(app.capture('Anna', 'tippen', t('1:32'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'doppelt' });
    expect(app.capture('Anna', 'nummer', t('1:33'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'doppelt' });
    expect(app.capture('Anna', 'scan', t('1:34'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'doppelt' });
  });

  it('andere Personen werden währenddessen ganz normal erfasst', () => {
    const app = bahn();
    app.capture('Anna', 'scan', t('1:30'));
    expect(app.capture('Ben', 'scan', t('1:31'))).toMatchObject({ ergebnis: 'gezaehlt' });
  });

  it('nicht abschaltbar: gilt auch, wenn Scansperre und Sicherheitsnachfrage ausgeschaltet sind', () => {
    const app = bahn({ scansperre: false, nachfrage: false });
    app.capture('Anna', 'scan', t('1:30'));
    expect(app.capture('Anna', 'scan', t('1:31')).ergebnis).toBe('abgelehnt');
  });

  it('die 5 Sekunden zählen auch nach einer offenen (gesperrten) Erfassung', () => {
    const app = neu({ mode: 'pizza', distanceKm: 2.1, participants: ['Anna', 'Ben'] });
    app.start(T0);
    expect(app.capture('Anna', 'scan', t('0:30'))).toMatchObject({ ergebnis: 'offen', grund: 'scansperre' });
    expect(app.capture('Anna', 'scan', t('0:32'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'doppelt' });
    expect(app.open()).toHaveLength(1);
  });

  it('die abgelehnte Erfassung bleibt mit Zeitpunkt im Erfassungsverlauf und lässt sich nachträglich bestätigen', () => {
    const app = bahn();
    app.capture('Anna', 'scan', t('1:30'));
    const zweite = app.capture('Anna', 'scan', t('1:33'));
    expect(app.log()).toEqual([
      { name: 'Anna', zeit: t('1:30'), quelle: 'scan', zustand: 'gueltig' },
      { name: 'Anna', zeit: t('1:33'), quelle: 'scan', zustand: 'abgelehnt', grund: 'doppelt' }
    ]);
    expect(app.decide(zweite.id!, 'bestaetigt')).toEqual({ ok: true });
    expect(app.splits().Anna).toEqual([90000, 93000]); // mit dem ursprünglichen Zeitpunkt
  });
});

describe('Scansperre bei zu frühen Rundenerfassungen (nur Scans)', () => {
  const paceUp = (o: Opt = {}) => { const app = neu({ mode: 'pizza', distanceKm: 2.1, participants: ['Anna', 'Ben', 'Cem'], ...o }); app.start(T0); return app; };

  it('Scan unter 1:00 min/km (2,1 km: unter 2:06) wird gesperrt und zählt noch nicht', () => {
    const app = paceUp();
    expect(app.capture('Anna', 'scan', t('2:05.999'))).toMatchObject({ ergebnis: 'offen', grund: 'scansperre' });
    expect(app.roundData(1)!.finishes).toEqual({});
    expect(app.status().finished).toEqual([]);
    expect(app.open()).toEqual([{ name: 'Anna', zeit: t('2:05.999'), grund: 'scansperre', id: expect.any(String) }]);
  });

  it('ab genau der Grenze wird der Scan gezählt, ohne Nachfrage', () => {
    const app = paceUp();
    expect(app.capture('Anna', 'scan', t('2:06'))).toMatchObject({ ergebnis: 'gezaehlt' });
    expect(app.roundData(1)!.finishes).toEqual({ Anna: 126000 });
    expect(app.open()).toEqual([]);
  });

  it('ausgeschaltet zählt auch ein früher Scan sofort', () => {
    const app = paceUp({ scansperre: false });
    expect(app.capture('Anna', 'scan', t('0:30')).ergebnis).toBe('gezaehlt');
  });

  it('Klassisches Rennen mit mehreren Runden: gerechnet ab der letzten eigenen Durchfahrt', () => {
    const app = neu({ mode: 'race', laps: 5, distanceKm: 0.4, participants: ['Anna'] });
    app.start(T0);
    expect(app.capture('Anna', 'scan', t('0:23')).ergebnis).toBe('offen'); // 400 m: unter 24 s
    expect(app.capture('Anna', 'scan', t('1:30')).ergebnis).toBe('gezaehlt');
    expect(app.capture('Anna', 'scan', t('1:53')).ergebnis).toBe('offen'); // 23 s nach der letzten Durchfahrt
    expect(app.capture('Anna', 'scan', t('3:00')).ergebnis).toBe('gezaehlt');
  });

  it('Klassisches Rennen mit einmaligem Zieleinlauf: keine Scansperre', () => {
    const app = neu({ mode: 'race', laps: 1, distanceKm: 5, participants: ['Anna'] });
    app.start(T0);
    expect(app.capture('Anna', 'scan', t('0:30')).ergebnis).toBe('gezaehlt');
  });

  it('Last One Standing: zu früher Scan wird gesperrt; je Runde zählt höchstens eine Erfassung', () => {
    const app = neu({ mode: 'los', limitSec: 900, distanceKm: 2.1, participants: ['Anna', 'Ben'] });
    app.start(T0);
    expect(app.capture('Anna', 'scan', t('1:00'))).toMatchObject({ ergebnis: 'offen', grund: 'scansperre' });
    expect(app.capture('Anna', 'scan', t('12:00')).ergebnis).toBe('gezaehlt');
    expect(app.capture('Anna', 'scan', t('13:00'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'schon-erfasst' });
  });
});

describe('Sicherheitsnachfrage bei manueller Erfassung (Antippen, Nummer)', () => {
  const ein = (km: number, o: Opt = {}) => { const app = neu({ mode: 'race', laps: 1, distanceKm: km, participants: ['Anna', 'Ben'], ...o }); app.start(T0); return app; };

  it('bis 400 m: Nachfrage unter 1:30 min/km (400 m: unter 36 s)', () => {
    expect(ein(0.4).capture('Anna', 'tippen', T0 + 35999)).toMatchObject({ ergebnis: 'offen', grund: 'nachfrage' });
    expect(ein(0.4).capture('Anna', 'tippen', T0 + 36000).ergebnis).toBe('gezaehlt');
  });

  it('über 400 bis 1.000 m: unter 1:45 min/km (1.000 m: unter 1:45)', () => {
    expect(ein(1).capture('Anna', 'tippen', t('1:44.9')).ergebnis).toBe('offen');
    expect(ein(1).capture('Anna', 'tippen', t('1:45')).ergebnis).toBe('gezaehlt');
  });

  it('über 1.000 m: unter 2:00 min/km (2,19 km: unter 4:22,8)', () => {
    expect(ein(2.19).capture('Anna', 'tippen', t('4:22.7')).ergebnis).toBe('offen');
    expect(ein(2.19).capture('Anna', 'tippen', t('4:22.8')).ergebnis).toBe('gezaehlt');
  });

  it('gilt genauso für die Nummerneingabe', () => {
    expect(ein(0.4).capture('Anna', 'nummer', T0 + 30000)).toMatchObject({ ergebnis: 'offen', grund: 'nachfrage' });
  });

  it('Scans lösen nie eine Nachfrage aus', () => {
    const app = neu({ mode: 'pizza', distanceKm: 2.1, participants: ['Anna', 'Ben'] });
    app.start(T0);
    // 3:00 liegt über der Scansperre (2:06), aber unter der Nachfrage-Grenze (4:12)
    expect(app.capture('Anna', 'scan', t('3:00')).ergebnis).toBe('gezaehlt');
    expect(app.capture('Ben', 'tippen', t('3:00'))).toMatchObject({ ergebnis: 'offen', grund: 'nachfrage' });
  });

  it('ein sehr frühes Antippen wird nachgefragt, nie gesperrt', () => {
    const app = neu({ mode: 'pizza', distanceKm: 2.1, participants: ['Anna', 'Ben'] });
    app.start(T0);
    expect(app.capture('Anna', 'tippen', t('0:10'))).toMatchObject({ ergebnis: 'offen', grund: 'nachfrage' });
  });

  it('ausgeschaltet zählt auch frühes Antippen sofort; die Scansperre bleibt davon unberührt', () => {
    const app = neu({ mode: 'pizza', distanceKm: 2.1, participants: ['Anna', 'Ben'], nachfrage: false });
    app.start(T0);
    expect(app.capture('Anna', 'tippen', t('0:30')).ergebnis).toBe('gezaehlt');
    expect(app.capture('Ben', 'scan', t('0:40'))).toMatchObject({ ergebnis: 'offen', grund: 'scansperre' });
  });

  it('Klassisches Rennen mit mehreren Runden: gerechnet ab der letzten eigenen Durchfahrt', () => {
    const app = neu({ mode: 'race', laps: 3, distanceKm: 2.1, participants: ['Anna'] });
    app.start(T0);
    app.capture('Anna', 'tippen', t('9:00'));
    expect(app.capture('Anna', 'tippen', t('12:00')).ergebnis).toBe('offen');     // 3:00 nach der Durchfahrt, Grenze 4:12
    expect(app.capture('Anna', 'tippen', t('13:12')).ergebnis).toBe('gezaehlt');  // genau 4:12
  });
});

describe('Offene Erfassungen: gemeinsame Bedienlogik von Scansperre und Sicherheitsnachfrage', () => {
  const paceUp = (o: Opt = {}) => { const app = neu({ mode: 'pizza', laps: 2, distanceKm: 2.1, participants: ['Anna', 'Ben', 'Cem'], ...o }); app.start(T0); return app; };

  it('eine offene Erfassung zählt noch nicht: die Person bleibt „unterwegs“', () => {
    const app = paceUp();
    app.capture('Anna', 'tippen', t('3:00'));
    expect(app.status()).toMatchObject({ phase: 'running', finished: [] });
    expect(app.standings().by.Anna.laps[0]).toEqual({ state: 'waiting' });
  });

  it('bestätigen: es gilt der ursprüngliche Erfassungszeitpunkt', () => {
    const app = paceUp();
    const e = app.capture('Anna', 'tippen', t('3:00'));
    expect(app.decide(e.id!, 'bestaetigt')).toEqual({ ok: true });
    expect(app.roundData(1)!.finishes).toEqual({ Anna: 180000 });
    expect(app.open()).toEqual([]);
    expect(app.log()).toEqual([{ name: 'Anna', zeit: t('3:00'), quelle: 'tippen', zustand: 'bestaetigt', grund: 'nachfrage' }]);
  });

  it('verwerfen: die Erfassung zählt nicht, bleibt aber im Erfassungsverlauf; die Person wird später normal erfasst', () => {
    const app = paceUp();
    const e = app.capture('Anna', 'scan', t('0:40'));
    expect(app.decide(e.id!, 'verworfen')).toEqual({ ok: true });
    expect(app.open()).toEqual([]);
    expect(app.capture('Anna', 'scan', t('9:40')).ergebnis).toBe('gezaehlt');
    expect(app.log().map(x => [x.zeit - T0, x.zustand])).toEqual([[40000, 'verworfen'], [580000, 'gueltig']]);
  });

  it('die Erfassung anderer wird nie aufgehalten', () => {
    const app = paceUp();
    app.capture('Anna', 'tippen', t('3:00')); // offen
    expect(app.capture('Ben', 'tippen', t('9:50')).ergebnis).toBe('gezaehlt');
    expect(app.capture('Cem', 'scan', t('10:20')).ergebnis).toBe('gezaehlt');
    expect(app.status()).toMatchObject({ phase: 'running', finished: ['Ben', 'Cem'] });
  });

  it('eine Bestätigung gilt nur für diese eine Erfassung: weitere zu frühe Scans werden weiter gesperrt', () => {
    const app = paceUp();
    const e = app.capture('Anna', 'scan', t('1:00'));
    app.decide(e.id!, 'bestaetigt');
    expect(app.capture('Ben', 'scan', t('1:10'))).toMatchObject({ ergebnis: 'offen', grund: 'scansperre' });
  });

  it('… und weitere ungewöhnlich schnelle manuelle Erfassungen lösen weiter eine Nachfrage aus (kein „nur einmal pro Runde“)', () => {
    const app = paceUp();
    const e = app.capture('Anna', 'tippen', t('3:00'));
    app.decide(e.id!, 'bestaetigt');
    expect(app.capture('Ben', 'tippen', t('3:10'))).toMatchObject({ ergebnis: 'offen', grund: 'nachfrage' });
    expect(app.rennen.regeln).toMatchObject({ scansperre: true, nachfrage: true }); // nichts wurde automatisch ausgeschaltet
  });

  it('mehrere offene Erfassungen lassen sich einzeln bestätigen oder verwerfen', () => {
    const app = paceUp();
    const a = app.capture('Anna', 'scan', t('1:00'));
    const b = app.capture('Ben', 'tippen', t('3:00'));
    expect(app.open().map(o => [o.name, o.grund])).toEqual([['Anna', 'scansperre'], ['Ben', 'nachfrage']]);
    app.decide(b.id!, 'bestaetigt');
    expect(app.open().map(o => o.name)).toEqual(['Anna']);
    app.decide(a.id!, 'verworfen');
    expect(app.open()).toEqual([]);
    expect(app.roundData(1)!.finishes).toEqual({ Ben: 180000 });
  });

  it('ohne offene Erfassungen ist die Liste leer (der Zähler erscheint nur bei Bedarf)', () => {
    const app = paceUp();
    expect(app.open()).toEqual([]);
    app.capture('Anna', 'scan', t('9:40'));
    expect(app.open()).toEqual([]);
  });

  it('wird die Person danach regulär erfasst, erledigt sich ihre offene Erfassung dieser Runde von selbst', () => {
    const app = paceUp();
    app.capture('Anna', 'scan', t('0:40')); // offen
    expect(app.capture('Anna', 'scan', t('9:40')).ergebnis).toBe('gezaehlt');
    expect(app.open()).toEqual([]);
    expect(app.log().map(x => x.zustand)).toEqual(['verworfen', 'gueltig']);
  });

  it('eine bereits entschiedene Erfassung lässt sich nicht noch einmal verwerfen oder doppelt zählen', () => {
    const app = paceUp();
    const e = app.capture('Anna', 'tippen', t('3:00'));
    app.decide(e.id!, 'bestaetigt');
    expect(app.decide(e.id!, 'bestaetigt')).toEqual({ ok: false, grund: 'schon-entschieden' });
    expect(app.decide(e.id!, 'verworfen')).toEqual({ ok: false, grund: 'schon-entschieden' });
  });

  it('Klassisches Rennen: eine später bestätigte frühe Durchfahrt wird an der richtigen Stelle einsortiert', () => {
    const app = neu({ mode: 'race', laps: 3, distanceKm: 0.4, participants: ['Anna'] });
    app.start(T0);
    const frueh = app.capture('Anna', 'scan', t('0:20')); // gesperrt (unter 24 s)
    app.capture('Anna', 'scan', t('1:40'));
    expect(app.open()).toHaveLength(1);                   // bleibt offen: es könnte eine echte Runde sein
    expect(app.decide(frueh.id!, 'bestaetigt')).toEqual({ ok: true });
    expect(app.splits().Anna).toEqual([20000, 100000]);
    expect(app.standings().by.Anna.laps.map((l: any) => l.sec)).toEqual([20, 80]);
  });
});

describe('Kein Abschluss mit offenen Erfassungen', () => {
  it('Pace Up: die Runde bleibt offen, solange die Erfassung der letzten Person offen ist', () => {
    const app = neu({ mode: 'pizza', laps: 2, distanceKm: 2.1, participants: ['Anna', 'Ben'] });
    app.start(T0);
    app.capture('Ben', 'scan', t('9:50'));
    const e = app.capture('Anna', 'tippen', t('3:00'));
    expect(app.status().phase).toBe('running');
    expect(app.start(t('20:00'))).toEqual({ ok: false, grund: 'laeuft-bereits' });
    app.decide(e.id!, 'bestaetigt');
    expect(app.status().phase).toBe('break');
  });

  it('wer eine offene Erfassung hat, lässt sich nicht auf „Fertig“ setzen, bevor entschieden ist', () => {
    const app = neu({ mode: 'pizza', laps: 2, distanceKm: 2.1, participants: ['Anna', 'Ben'] });
    app.start(T0);
    const e = app.capture('Anna', 'tippen', t('3:00'));
    expect(app.setDnf('Anna', true)).toEqual({ ok: false, grund: 'offene-erfassungen' });
    app.decide(e.id!, 'verworfen');
    expect(app.setDnf('Anna', true)).toMatchObject({ ok: true });
  });

  it('Klassisches Rennen: „Rennen beenden“ geht erst, wenn nichts mehr offen ist', () => {
    const app = neu({ mode: 'race', laps: 2, distanceKm: 2.1, participants: ['Anna', 'Ben'] });
    app.start(T0);
    const e = app.capture('Anna', 'tippen', t('3:00'));
    expect(app.endRace()).toEqual({ ok: false, grund: 'offene-erfassungen' });
    expect(app.status().phase).toBe('running');
    app.decide(e.id!, 'bestaetigt');
    expect(app.endRace()).toEqual({ ok: true });
    expect(app.standings().by.Anna).toMatchObject({ done: 1, total: 180 });
  });

  it('Last One Standing: der Zielschluss wartet auf die Entscheidung, damit niemand ohne seine Zeit ausscheidet', () => {
    const app = neu({ mode: 'los', limitSec: 900, distanceKm: 2.1, participants: ['Anna', 'Ben', 'Cem'] });
    app.start(T0);
    app.capture('Anna', 'scan', t('12:00'));
    app.capture('Ben', 'scan', t('13:00'));
    const e = app.capture('Cem', 'scan', t('1:30')); // gesperrt
    expect(app.closeRound(t('15:00'))).toBe(false);
    expect(app.status().phase).toBe('running');
    app.decide(e.id!, 'verworfen');
    expect(app.closeRound(t('15:00'))).toBe(true);
    expect(app.standings().by.Cem.out).toEqual({ round: 1, reason: 'time' });
  });
});

describe('Nichts geht verloren: abgelehnte und zurückgenommene Erfassungen', () => {
  it('jede abgelehnte Erfassung steht mit Zeitpunkt, Quelle und Grund im Erfassungsverlauf', () => {
    const app = neu({ mode: 'los', limitSec: 900, distanceKm: 2.1, participants: ['Anna', 'Ben'] });
    expect(app.capture('Anna', 'scan', T0 - 60000)).toMatchObject({ ergebnis: 'abgelehnt', grund: 'keine-runde' });
    app.start(T0);
    app.capture('Anna', 'scan', t('12:00'));
    expect(app.capture('Anna', 'scan', t('12:30'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'schon-erfasst' });
    expect(app.capture('Ben', 'tippen', t('15:00.5'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'limit-ueberschritten' });
    expect(app.log().map(x => [x.name, x.zeit - T0, x.quelle, x.zustand, x.grund])).toEqual([
      ['Anna', -60000, 'scan', 'abgelehnt', 'keine-runde'],
      ['Anna', 720000, 'scan', 'gueltig', undefined],
      ['Anna', 750000, 'scan', 'abgelehnt', 'schon-erfasst'],
      ['Ben', 900500, 'tippen', 'abgelehnt', 'limit-ueberschritten']
    ]);
  });

  it('eine zurückgenommene Erfassung lässt sich mit ihrem ursprünglichen Zeitpunkt wiederherstellen', () => {
    const app = neu({ mode: 'pizza', laps: 2, distanceKm: 2.1, participants: ['Anna', 'Ben'] });
    app.start(T0);
    const e = app.capture('Anna', 'scan', t('9:40'));
    app.undo('Anna');
    expect(app.roundData(1)!.finishes).toEqual({});
    expect(app.log()[0]).toMatchObject({ zustand: 'zurueckgenommen', zeit: t('9:40') });
    expect(app.decide(e.id!, 'bestaetigt')).toEqual({ ok: true });
    expect(app.roundData(1)!.finishes).toEqual({ Anna: 580000 });
  });

  it('lässt sich eine Erfassung nicht mehr zählen (z. B. Person schon erfasst), schlägt das Bestätigen fehl und nichts ändert sich', () => {
    const app = neu({ mode: 'pizza', laps: 2, distanceKm: 2.1, participants: ['Anna', 'Ben'] });
    app.start(T0);
    app.capture('Anna', 'scan', t('9:40'));
    const zweite = app.capture('Anna', 'scan', t('9:50'));
    expect(app.decide(zweite.id!, 'bestaetigt')).toEqual({ ok: false, grund: 'schon-erfasst' });
    expect(app.roundData(1)!.finishes).toEqual({ Anna: 580000 });
  });

  it('unbekannte Person: es wird nichts erfasst', () => {
    const app = neu({ mode: 'pizza', participants: ['Anna'] });
    app.start(T0);
    expect(app.capture('Niemand', 'scan', t('9:40'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'unbekannt' });
    expect(app.log()).toEqual([]);
  });
});
