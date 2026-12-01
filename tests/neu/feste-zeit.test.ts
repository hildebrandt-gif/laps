/*
  Klassisches Rennen mit fester Zeit (docs/05, „Entscheidungen vom 01.12.2026“)
  Die meisten Runden gewinnen · bei gleicher Rundenzahl der frühere Abschluss der letzten gültigen Runde ·
  eine Runde zählt nur, wenn sie vor Ablauf der Laufzeit erfasst wird · eine versehentlich zu spät erfasste
  Runde lässt sich im Korrekturmodus über den tatsächlichen Erfassungszeitpunkt nachträglich werten.
*/
import { describe, it, expect } from 'vitest';
import { hatScansperre, standardRegeln, status, wertungsart } from '../../app/src/rennlogik';
import { openApp } from '../treiber/neu';
import { T0, t } from '../hilfen/zeit.js';

type Opt = Parameters<ReturnType<typeof openApp>['setup']>[0];
/** 30 Minuten auf der 400-m-Bahn; Schutzmechanismen aus, damit jede Erfassung direkt zählt. */
const lauf = (o: Opt = {}) => {
  const app = openApp().setup({ mode: 'race', wertungsart: 'zeit', dauerSec: 1800, distanceKm: 0.4, participants: ['Anna', 'Ben', 'Cleo'], scansperre: false, nachfrage: false, ...o });
  app.start(T0);
  return app;
};
const runden = (app: ReturnType<typeof lauf>, wer: string, zeiten: string[]) => zeiten.forEach(z => expect(app.capture(wer, 'tippen', t(z))).toMatchObject({ ergebnis: 'gezaehlt' }));

describe('Feste Zeit: Wertung', () => {
  it('die meisten Runden gewinnen', () => {
    const app = lauf();
    runden(app, 'Anna', ['5:00', '10:00', '15:00']);
    runden(app, 'Ben', ['6:00', '12:00']);
    runden(app, 'Cleo', ['7:00', '14:00']);
    expect(app.ranks()).toEqual({ Anna: 1, Ben: 2, Cleo: 3 });
    expect(app.standings().by.Anna).toMatchObject({ done: 3, total: 900 });
  });

  it('gleiche Rundenzahl: vorn liegt, wer die letzte gültige Runde früher abgeschlossen hat', () => {
    const app = lauf();
    runden(app, 'Anna', ['4:00', '13:00']); // erste Runde am schnellsten, letzte Runde aber später fertig
    runden(app, 'Ben', ['6:00', '12:00']);
    expect(app.ranks()).toMatchObject({ Ben: 1, Anna: 2 });
  });

  it('gleiche Rundenzahl und gleicher Zeitpunkt (ganze Sekunden) = gleicher Platz, der nächste wird übersprungen (1, 1, 3)', () => {
    const app = lauf();
    runden(app, 'Anna', ['6:00', '12:00']);
    runden(app, 'Ben', ['6:10', '12:00.4']);
    runden(app, 'Cleo', ['6:20', '13:00']);
    expect(app.ranks()).toEqual({ Anna: 1, Ben: 1, Cleo: 3 });
  });

  it('niemand ist vorzeitig „im Ziel“: Das Rennen läuft, bis es beendet wird; der Status nennt den Ablauf', () => {
    const app = lauf();
    runden(app, 'Anna', ['2:00', '4:00', '6:00', '8:00']);
    expect(app.status()).toMatchObject({ phase: 'running', finished: [] });
    expect(status(app.rennen).endeUm).toBe(T0 + 1800_000);
    expect(app.endRace()).toEqual({ ok: true });
    expect(app.status().phase).toBe('finished');
  });

  it('wer aufgibt, behält keinen Platz, die anderen laufen weiter', () => {
    const app = lauf();
    runden(app, 'Anna', ['5:00']);
    runden(app, 'Ben', ['6:00']);
    app.setDnf('Anna', true);
    expect(app.status()).toMatchObject({ phase: 'running', active: ['Ben', 'Cleo'] });
    expect(app.ranks()).toMatchObject({ Anna: null, Ben: 1 });
  });
});

describe('Feste Zeit: Ablauf der Laufzeit', () => {
  it('genau zum Ablauf zählt die Runde noch, einen Augenblick später nicht mehr', () => {
    const app = lauf();
    expect(app.capture('Anna', 'tippen', t('30:00'))).toMatchObject({ ergebnis: 'gezaehlt' });
    expect(app.capture('Ben', 'tippen', t('30:00.001'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'zeit-abgelaufen' });
    expect(app.standings().by).toMatchObject({ Anna: { done: 1 }, Ben: { done: 0 } });
  });

  it('eine zu spät erfasste Runde geht nicht verloren: Sie steht mit ihrem Zeitpunkt im Erfassungsverlauf', () => {
    const app = lauf();
    app.capture('Ben', 'scan', t('30:03'));
    expect(app.log()).toEqual([{ name: 'Ben', zeit: t('30:03'), quelle: 'scan', zustand: 'abgelehnt', grund: 'zeit-abgelaufen' }]);
  });

  it('„Trotzdem zählen“ hebt den Zeitablauf nicht auf', () => {
    const app = lauf();
    const e = app.capture('Ben', 'tippen', t('30:03'));
    expect(app.decide(e.id!, 'bestaetigt')).toEqual({ ok: false, grund: 'zeit-abgelaufen' });
    expect(app.standings().by.Ben.done).toBe(0);
  });

  it('auch nach dem Beenden wird eine Erfassung nach Zeitablauf als „Zeit abgelaufen“ festgehalten', () => {
    const app = lauf();
    runden(app, 'Anna', ['10:00']);
    app.endRace();
    expect(app.capture('Anna', 'tippen', t('30:05'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'zeit-abgelaufen' });
  });

  it('wird das Rennen vorzeitig von Hand beendet, zählt danach nichts mehr', () => {
    const app = lauf();
    runden(app, 'Anna', ['10:00']);
    app.endRace();
    expect(app.capture('Anna', 'tippen', t('20:00'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'beendet' });
  });
});

describe('Feste Zeit: versehentlich zu spät erfasst – Korrektur des tatsächlichen Erfassungszeitpunkts', () => {
  const mitSpaeterErfassung = () => {
    const app = lauf();
    runden(app, 'Anna', ['10:00', '20:00']);
    runden(app, 'Ben', ['9:00', '18:00', '27:00']);
    const e = app.capture('Anna', 'tippen', t('30:03')); // Anna war bei 29:58 im Ziel, getippt wurde erst bei 30:03
    expect(e).toMatchObject({ ergebnis: 'abgelehnt', grund: 'zeit-abgelaufen' });
    return { app, id: e.id! };
  };

  it('liegt der richtiggestellte Zeitpunkt vor dem Ablauf, zählt die Runde', () => {
    const { app, id } = mitSpaeterErfassung();
    expect(app.ranks()).toMatchObject({ Ben: 1, Anna: 2 });
    expect(app.fixCaptureTime(id, t('29:58'))).toEqual({ ok: true });
    expect(app.splits().Anna).toEqual([600_000, 1200_000, 1798_000]);
    expect(app.standings().by.Anna).toMatchObject({ done: 3, total: 1798 });
    expect(app.ranks()).toMatchObject({ Ben: 1, Anna: 2 }); // gleich viele Runden, Ben war mit der letzten früher fertig
  });

  it('der ursprünglich erfasste Zeitpunkt bleibt nachvollziehbar', () => {
    const { app, id } = mitSpaeterErfassung();
    app.fixCaptureTime(id, t('29:58'));
    expect(app.log().at(-1)).toEqual({ name: 'Anna', zeit: t('29:58'), quelle: 'tippen', zustand: 'bestaetigt', grund: 'zeit-abgelaufen', urspruenglich: t('30:03') });
    expect(app.rennen.protokoll.find(e => e.id === id)).toMatchObject({ art: 'erfassung', zeit: t('30:03') }); // Rohdaten unverändert
  });

  it('tatsächlich nach Zeitablauf absolvierte Runden bleiben ungültig', () => {
    const { app, id } = mitSpaeterErfassung();
    expect(app.fixCaptureTime(id, t('30:01'))).toEqual({ ok: false, grund: 'zeit-abgelaufen' });
    expect(app.splits().Anna).toEqual([600_000, 1200_000]);
    expect(app.log().at(-1)).toMatchObject({ zustand: 'abgelehnt', zeit: t('30:03') });
  });

  it('die Korrektur ist auch nach dem Rennende möglich', () => {
    const { app, id } = mitSpaeterErfassung();
    expect(app.endRace()).toEqual({ ok: true });
    expect(app.fixCaptureTime(id, t('29:58'))).toEqual({ ok: true });
    expect(app.standings().by.Anna.done).toBe(3);
    expect(app.status().phase).toBe('finished');
  });

  it('eine bereits gezählte Erfassung lässt sich so nicht verschieben (dafür gibt es die Korrektur der Rundenzeit)', () => {
    const app = lauf();
    const e = app.capture('Anna', 'tippen', t('10:00'));
    expect(app.fixCaptureTime(e.id!, t('9:00'))).toEqual({ ok: false, grund: 'schon-entschieden' });
  });

  it('nach dem Neuberechnen aus dem Protokoll (App geschlossen und geöffnet) derselbe Stand', () => {
    const { app, id } = mitSpaeterErfassung();
    app.fixCaptureTime(id, t('29:58'));
    const vorher = { stand: app.standings().rows, splits: app.splits(), log: app.log() };
    app.replay();
    expect({ stand: app.standings().rows, splits: app.splits(), log: app.log() }).toEqual(vorher);
  });
});

describe('Feste Zeit: Korrektur von Rundenzeiten und Einstellungen', () => {
  it('eine korrigierte oder nachgetragene Rundenzeit darf die Laufzeit nicht überschreiten', () => {
    const app = lauf();
    runden(app, 'Anna', ['10:00', '20:00']);
    expect(app.setLapTime('Anna', 3, '11:00')).toEqual({ ok: false, grund: 'zeit-abgelaufen' }); // 31:00
    expect(app.setLapTime('Anna', 3, '9:59')).toEqual({ ok: true });
    expect(app.splits().Anna).toEqual([600_000, 1200_000, 1799_000]);
    expect(app.setLapTime('Anna', 1, '10:02')).toEqual({ ok: false, grund: 'zeit-abgelaufen' }); // schiebt die letzte Runde auf 30:01
    expect(app.setLapTime('Anna', 1, '10:01')).toEqual({ ok: true });                            // genau 30:00
    expect(app.splits().Anna).toEqual([601_000, 1201_000, 1800_000]);
  });

  it('bei fester Zeit gibt es die Scansperre (mehrere Runden), bei einer Strecke nicht', () => {
    expect(hatScansperre({ ...standardRegeln('klassisch'), wertungsart: 'zeit', rundenKm: 0.4 })).toBe(true);
    expect(hatScansperre({ ...standardRegeln('klassisch'), rundenKm: 5 })).toBe(false);
  });

  it('Voreinstellung ist die Strecke; Events ohne Angabe richten sich nach der Rundenzahl', () => {
    expect(standardRegeln('klassisch')).toMatchObject({ wertungsart: 'strecke', runden: 1 });
    expect(wertungsart({ ...standardRegeln('klassisch'), wertungsart: undefined, runden: 5 })).toBe('runden');
    expect(wertungsart({ ...standardRegeln('klassisch'), wertungsart: undefined, runden: 1 })).toBe('strecke');
    expect(standardRegeln('pace-up').wertungsart).toBeUndefined();
  });
});
