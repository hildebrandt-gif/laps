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
  it('Scansperre: dieselben Grenzwerte wie für Antippen und Nummerneingabe (seit 02.12.2026, vorher 1:00 min/km)', () => {
    const sperre = (km: number) => grenzen(regeln('pace-up', km)).scansperreMs;
    expect([sperre(0.1), sperre(0.2), sperre(0.4), sperre(0.5), sperre(1), sperre(2.19)]).toEqual([9000, 18000, 36000, 52500, 105000, 262800]);
    for (const km of [0.1, 0.4, 0.401, 1, 1.001, 2.19, 5]) {
      const g = grenzen(regeln('pace-up', km));
      expect(g.scansperreMs).toBe(g.nachfrageMs);
    }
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
    expect(grenzen({ ...regeln('pace-up', 2.1), nachfrage: false })).toEqual({ scansperreMs: 252000, nachfrageMs: null });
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

  it('Scan unter 2:00 min/km (2,1 km: unter 4:12) wird gesperrt und zählt noch nicht', () => {
    const app = paceUp();
    expect(app.capture('Anna', 'scan', t('4:11.999'))).toMatchObject({ ergebnis: 'offen', grund: 'scansperre' });
    expect(app.roundData(1)!.finishes).toEqual({});
    expect(app.status().finished).toEqual([]);
    expect(app.open()).toEqual([{ name: 'Anna', zeit: t('4:11.999'), grund: 'scansperre', id: expect.any(String) }]);
  });

  it('ab genau der Grenze wird der Scan gezählt', () => {
    const app = paceUp();
    expect(app.capture('Anna', 'scan', t('4:12'))).toMatchObject({ ergebnis: 'gezaehlt' });
    expect(app.roundData(1)!.finishes).toEqual({ Anna: 252000 });
    expect(app.open()).toEqual([]);
  });

  it('Scan und Antippen werden zum selben Zeitpunkt gleich behandelt (früher zählte ein Scan ab 1:00 min/km)', () => {
    for (const zeit of ['0:30', '2:06', '3:00', '4:11', '4:12', '6:00']) {
      const scan = paceUp().capture('Anna', 'scan', t(zeit)).ergebnis;
      const tipp = paceUp().capture('Anna', 'tippen', t(zeit)).ergebnis;
      const nummer = paceUp().capture('Anna', 'nummer', t(zeit)).ergebnis;
      expect([zeit, scan, nummer]).toEqual([zeit, tipp, tipp]);
    }
    expect(paceUp().capture('Anna', 'scan', t('3:00'))).toMatchObject({ ergebnis: 'offen', grund: 'scansperre' });
  });

  it('ausgeschaltet zählt auch ein früher Scan sofort', () => {
    const app = paceUp({ scansperre: false });
    expect(app.capture('Anna', 'scan', t('0:30')).ergebnis).toBe('gezaehlt');
  });

  it('Klassisches Rennen mit mehreren Runden: gerechnet ab der letzten eigenen Durchfahrt', () => {
    const app = neu({ mode: 'race', laps: 5, distanceKm: 0.4, participants: ['Anna'] });
    app.start(T0);
    const frueh = app.capture('Anna', 'scan', t('0:35'));
    expect(frueh.ergebnis).toBe('offen'); // 400 m: unter 36 s
    app.decide(frueh.id!, 'verworfen');
    expect(app.capture('Anna', 'scan', t('1:30')).ergebnis).toBe('gezaehlt');
    expect(app.capture('Anna', 'scan', t('2:05')).ergebnis).toBe('offen'); // 35 s nach der letzten Durchfahrt
    expect(app.capture('Anna', 'scan', t('3:00')).ergebnis).toBe('gezaehlt');
  });

  it('… ist der erste Hinweis noch offen, kommt für dieselbe Person kein zweiter dazu', () => {
    const app = neu({ mode: 'race', laps: 5, distanceKm: 0.4, participants: ['Anna'] });
    app.start(T0);
    expect(app.capture('Anna', 'scan', t('0:35')).ergebnis).toBe('offen');
    expect(app.capture('Anna', 'scan', t('1:30')).ergebnis).toBe('gezaehlt'); // die frühe Durchfahrt ließe sich noch nachträglich zählen: Ihr Hinweis bleibt offen
    expect(app.capture('Anna', 'scan', t('2:05'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'schon-offen' });
    expect(app.open()).toMatchObject([{ name: 'Anna', zeit: t('0:35'), weitere: 1 }]);
  });

  // Der Anlass für die gleichen Grenzwerte (design/AENDERUNGEN.md, „Rückmeldungen nach Teilpaket 2.5“):
  // Jemand bleibt nach dem Zieleinlauf im Zielbereich stehen und kommt später noch einmal ins Kamerabild.
  describe('kurze Runde: Wer im Zielbereich stehen bleibt und nach 30 bis 40 Sekunden erneut ins Kamerabild kommt', () => {
    const bahn = (km: number) => { const app = neu({ mode: 'race', laps: 10, distanceKm: km, participants: ['Anna', 'Ben'] }); app.start(T0); app.capture('Anna', 'scan', t('3:00')); return app; };

    it('500 m und 1.000 m: Der zweite Scan zählt nicht als Runde, er bleibt offen mit seinem Zeitpunkt', () => {
      for (const km of [0.5, 1]) for (const spaeter of ['3:30', '3:35', '3:40']) {
        const app = bahn(km);
        expect(app.capture('Anna', 'scan', t(spaeter))).toMatchObject({ ergebnis: 'offen', grund: 'scansperre' });
        expect(app.splits().Anna).toEqual([180000]); // es bleibt bei einer Runde
        expect(app.open()).toEqual([{ name: 'Anna', zeit: t(spaeter), grund: 'scansperre', id: expect.any(String) }]);
      }
    });

    it('400 m: bis unter 36 Sekunden offen; mit der alten Grenze (24 s) wäre nach 30 Sekunden eine Runde gezählt worden', () => {
      expect(bahn(0.4).capture('Anna', 'scan', t('3:30'))).toMatchObject({ ergebnis: 'offen', grund: 'scansperre' });
      expect(bahn(0.4).capture('Anna', 'scan', t('3:35.9'))).toMatchObject({ ergebnis: 'offen', grund: 'scansperre' });
      // ab 36 Sekunden ist eine 400-m-Runde rechnerisch möglich (1:30 min/km) – dann zählt der Scan
      expect(bahn(0.4).capture('Anna', 'scan', t('3:36')).ergebnis).toBe('gezaehlt');
    });

    it('Pace Up mit kurzer Runde: In derselben Runde zählt ohnehin nur ein Zieleinlauf', () => {
      const app = neu({ mode: 'pizza', distanceKm: 0.5, participants: ['Anna', 'Ben'] });
      app.start(T0);
      app.capture('Anna', 'scan', t('3:00'));
      expect(app.capture('Anna', 'scan', t('3:35'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'schon-erfasst' });
    });

    it('verworfen bleibt es bei einer Runde; die nächste echte Runde zählt normal', () => {
      const app = bahn(0.5);
      app.capture('Anna', 'scan', t('3:35'));
      app.decide(app.open()[0]!.id!, 'verworfen');
      expect(app.capture('Anna', 'scan', t('6:10')).ergebnis).toBe('gezaehlt');
      expect(app.splits().Anna).toEqual([180000, 370000]); // Durchfahrten bei 3:00 und 6:10
    });

    it('andere werden währenddessen ganz normal gescannt', () => {
      const app = bahn(0.5);
      app.capture('Anna', 'scan', t('3:35'));
      expect(app.capture('Ben', 'scan', t('3:36')).ergebnis).toBe('gezaehlt');
    });
  });

  it('Klassisches Rennen mit einmaligem Zieleinlauf: keine Scansperre', () => {
    const app = neu({ mode: 'race', laps: 1, distanceKm: 5, participants: ['Anna'] });
    app.start(T0);
    expect(app.capture('Anna', 'scan', t('0:30')).ergebnis).toBe('gezaehlt');
  });

  it('Last One Standing: zu früher Scan wird gesperrt; je Runde zählt höchstens eine Erfassung', () => {
    const app = neu({ mode: 'los', limitSec: 900, distanceKm: 2.1, participants: ['Anna', 'Ben'] });
    app.start(T0);
    expect(app.capture('Anna', 'scan', t('4:00'))).toMatchObject({ ergebnis: 'offen', grund: 'scansperre' });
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

  it('Scans lösen nie eine Nachfrage aus: Ein zu früher Scan wird als „Scansperre“ zurückgehalten, bei gleicher Grenze', () => {
    const app = neu({ mode: 'pizza', distanceKm: 2.1, participants: ['Anna', 'Ben'] });
    app.start(T0);
    expect(app.capture('Anna', 'scan', t('3:00'))).toMatchObject({ ergebnis: 'offen', grund: 'scansperre' });
    expect(app.capture('Ben', 'tippen', t('3:00'))).toMatchObject({ ergebnis: 'offen', grund: 'nachfrage' });
    // einmaliger Zieleinlauf: für Scans weiterhin keine Sperre (docs/05, Tabelle), für Antippen die Nachfrage
    const ein5 = ein(5);
    expect(ein5.capture('Anna', 'scan', t('1:00')).ergebnis).toBe('gezaehlt');
    expect(ein5.capture('Ben', 'tippen', t('1:00'))).toMatchObject({ ergebnis: 'offen', grund: 'nachfrage' });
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

describe('Pro Person höchstens ein offener Hinweis (Rückmeldungen nach Prüfpunkt C)', () => {
  const paceUp = (o: Opt = {}) => { const app = neu({ mode: 'pizza', laps: 2, distanceKm: 2.1, participants: ['Anna', 'Ben', 'Cem'], ...o }); app.start(T0); return app; };

  it('dieselbe Person zweimal zu früh gescannt: ein Hinweis, er zählt mit („2× erfasst“) und gilt für die erste Erfassung', () => {
    const app = paceUp();
    const erste = app.capture('Anna', 'scan', t('1:00'));
    expect(erste).toMatchObject({ ergebnis: 'offen', grund: 'scansperre' });
    expect(app.capture('Anna', 'scan', t('1:30'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'schon-offen' });
    expect(app.open()).toEqual([{ name: 'Anna', zeit: t('1:00'), grund: 'scansperre', id: erste.id, weitere: 1 }]);
    expect(app.capture('Anna', 'tippen', t('2:00'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'schon-offen' }); // gleich mit welcher Eingabe
    expect(app.open()).toMatchObject([{ name: 'Anna', zeit: t('1:00'), weitere: 2 }]);
    app.decide(erste.id!, 'bestaetigt');
    expect(app.open()).toEqual([]);
    expect(app.roundData(1)!.finishes).toEqual({ Anna: 60000 }); // die Zeit der ersten Erfassung
  });

  it('die weiteren Erfassungen bleiben mit Zeitpunkt und Quelle im Erfassungsverlauf', () => {
    const app = paceUp();
    app.capture('Anna', 'scan', t('1:00'));
    app.capture('Anna', 'nummer', t('1:30'));
    expect(app.log().filter(e => e.name === 'Anna')).toEqual([
      { name: 'Anna', zeit: t('1:00'), quelle: 'scan', zustand: 'offen', grund: 'scansperre' },
      { name: 'Anna', zeit: t('1:30'), quelle: 'nummer', zustand: 'abgelehnt', grund: 'schon-offen' }
    ]);
  });

  it('Hinweise für verschiedene Personen bleiben einzeln', () => {
    const app = paceUp();
    app.capture('Anna', 'scan', t('1:00'));
    app.capture('Ben', 'scan', t('1:10'));
    app.capture('Anna', 'scan', t('1:30'));
    expect(app.open().map(o => [o.name, o.weitere ?? 0])).toEqual([['Anna', 1], ['Ben', 0]]);
  });

  it('innerhalb von 5 Sekunden greift weiter der Doppelscanschutz – auch nach einer weiteren zu frühen Erfassung; das zählt nicht mit', () => {
    const app = paceUp();
    app.capture('Anna', 'scan', t('1:00'));
    expect(app.capture('Anna', 'scan', t('1:03'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'doppelt' });
    expect(app.capture('Anna', 'scan', t('1:30'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'schon-offen' });
    expect(app.capture('Anna', 'scan', t('1:32'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'doppelt' }); // bleibt im Kamerabild stehen
    expect(app.open()).toMatchObject([{ name: 'Anna', weitere: 1 }]);
  });

  it('nach „Verwerfen“ öffnet die nächste zu frühe Erfassung wieder einen Hinweis – ohne Zähler', () => {
    const app = paceUp();
    const erste = app.capture('Anna', 'scan', t('1:00'));
    app.capture('Anna', 'scan', t('1:30'));
    app.decide(erste.id!, 'verworfen');
    expect(app.open()).toEqual([]);
    const neue = app.capture('Anna', 'scan', t('2:00'));
    expect(neue).toMatchObject({ ergebnis: 'offen', grund: 'scansperre' });
    expect(app.open()).toEqual([{ name: 'Anna', zeit: t('2:00'), grund: 'scansperre', id: neue.id }]);
  });

  it('ist die Person inzwischen spät genug dran, zählt die neue Erfassung normal und der alte Hinweis erledigt sich', () => {
    const app = paceUp();
    app.capture('Anna', 'scan', t('1:00'));
    expect(app.capture('Anna', 'scan', t('9:00')).ergebnis).toBe('gezaehlt');
    expect(app.open()).toEqual([]);
    expect(app.roundData(1)!.finishes).toEqual({ Anna: 540000 });
  });

  it('Klassisches Rennen mit Runden: genauso, auch mit Antippen (Sicherheitsnachfrage)', () => {
    const app = neu({ mode: 'race', laps: 5, distanceKm: 1, participants: ['Anna', 'Ben'] });
    app.start(T0);
    const erste = app.capture('Anna', 'tippen', t('0:40'));
    expect(erste).toMatchObject({ ergebnis: 'offen', grund: 'nachfrage' });
    expect(app.capture('Anna', 'tippen', t('0:50'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'schon-offen' });
    expect(app.open()).toMatchObject([{ name: 'Anna', weitere: 1 }]);
    app.decide(erste.id!, 'bestaetigt');
    expect(app.splits().Anna).toEqual([40000]);
  });

  it('der Zähler steht nach dem Neuberechnen aus dem Protokoll genauso da', () => {
    const app = paceUp();
    app.capture('Anna', 'scan', t('1:00'));
    app.capture('Anna', 'scan', t('1:30'));
    app.replay();
    expect(app.open()).toMatchObject([{ name: 'Anna', zeit: t('1:00'), weitere: 1 }]);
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
