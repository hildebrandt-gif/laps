/*
  Was Race Control anzeigt, aus dem Stand des Rennens berechnet (app/src/app/rennanzeige.ts):
  Zeile über der Uhr, Stand der Kacheln, „Zuletzt im Ziel“, Angaben zu offenen Erfassungen.
*/
import { describe, it, expect } from 'vitest';
import { kachelStand, kopfZeile, nochUnterwegs, offeneAngaben, zuletztImZiel } from '../../app/src/app/rennanzeige';
import type { RennenSicht } from '../../app/src/app/useRennen';
import { standardRegeln, status, wertung, zustand } from '../../app/src/rennlogik';
import { openApp } from '../treiber/neu';
import { T0, t } from '../hilfen/zeit.js';

type App = ReturnType<typeof openApp>;
/** Die Sicht der Rennansichten auf ein Rennen des Test-Treibers. */
const sicht = (app: App): RennenSicht => {
  const rennen = app.rennen;
  return { id: 'x', rennen, z: zustand(rennen), st: status(rennen), W: wertung(rennen) } as unknown as RennenSicht;
};
const stand = (app: App, name: string) => { const s = sicht(app); return kachelStand(s, s.rennen.teilnehmer.find(p => p.name === name)!); };
const neu = (o: Parameters<App['setup']>[0]) => openApp().setup({ scansperre: false, nachfrage: false, ...o });

describe('Zeile über der Uhr', () => {
  it('nennt Format und Strecke, bei Pace Up die Runde', () => {
    expect(kopfZeile({ ...standardRegeln('klassisch'), rundenKm: 5 })).toBe('Klassisches Rennen · 5 km');
    expect(kopfZeile({ ...standardRegeln('klassisch'), wertungsart: 'runden', runden: 12, rundenKm: 0.4 })).toBe('Klassisches Rennen · 12 × 400 m');
    expect(kopfZeile({ ...standardRegeln('klassisch'), wertungsart: 'zeit', dauerSek: 1800, rundenKm: 0.4 })).toBe('Klassisches Rennen · 30 min · 400 m');
    expect(kopfZeile({ ...standardRegeln('pace-up'), runden: 4, rundenKm: 2.19 }, 1)).toBe('Pace Up · Runde 2 von 4 · 2,19 km');
  });
});

describe('Stand der Kacheln · Klassisches Rennen', () => {
  it('Strecke: unterwegs, im Ziel mit Zeit, aufgegeben, nicht angetreten', () => {
    const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', participants: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    app.dns('Dana', true);
    app.start(T0);
    app.finish('Anna', t('24:07'));
    app.setDnf('Cleo', true);
    expect(stand(app, 'Anna')).toEqual({ art: 'im-ziel', text: '✓ 24:07', offen: false });
    expect(stand(app, 'Ben')).toEqual({ art: 'unterwegs', text: 'unterwegs', offen: false });
    expect(stand(app, 'Cleo')).toMatchObject({ art: 'raus', text: 'aufgegeben' });
    expect(stand(app, 'Dana')).toMatchObject({ art: 'raus', text: 'nicht angetreten' });
    expect(nochUnterwegs(sicht(app)).map(p => p.name)).toEqual(['Ben']);
  });

  it('feste Rundenzahl: die laufende Runde; feste Zeit: gezählte Runden, niemand ist „im Ziel“', () => {
    const runden = neu({ mode: 'race', laps: 3, wertungsart: 'runden', participants: ['Anna'] });
    runden.start(T0);
    expect(stand(runden, 'Anna').text).toBe('Runde 1 von 3');
    runden.finish('Anna', t('2:00'));
    expect(stand(runden, 'Anna')).toMatchObject({ art: 'unterwegs', text: 'Runde 2 von 3' });

    const zeit = neu({ mode: 'race', wertungsart: 'zeit', dauerSec: 1800, participants: ['Anna'] });
    zeit.start(T0);
    expect(stand(zeit, 'Anna').text).toBe('unterwegs');
    zeit.finish('Anna', t('2:00'));
    zeit.finish('Anna', t('4:00'));
    expect(stand(zeit, 'Anna')).toMatchObject({ art: 'unterwegs', text: '2 Runden' });
  });

  it('eine offene Erfassung zählt noch nicht: Die Person bleibt unterwegs, die Kachel zeigt „offen“', () => {
    const app = openApp().setup({ mode: 'race', laps: 1, distanceKm: 5, participants: ['Anna'] });
    app.start(T0);
    app.capture('Anna', 'tippen', t('0:41'));
    expect(stand(app, 'Anna')).toEqual({ art: 'unterwegs', text: 'offen', offen: true });
    expect(offeneAngaben(sicht(app), sicht(app).st.offen[0]!)).toEqual({ seitSek: 41, runde: null });
  });
});

describe('Stand der Kacheln · Pace Up', () => {
  const lauf = () => {
    const app = neu({ mode: 'pizza', laps: 3, participants: ['Anna', 'Ben', 'Cleo'] });
    app.round(T0, { Anna: '10:00', Ben: '11:00', Cleo: '12:00' });
    app.start(t('15:00'));
    return app;
  };

  it('in der Runde: schneller oder nicht schneller als in der Runde davor', () => {
    const app = lauf();
    app.finish('Anna', t('15:00') + 590_000);
    app.finish('Ben', t('15:00') + 670_000);
    expect(stand(app, 'Anna')).toEqual({ art: 'im-ziel', text: '✓ 09:50 · schneller', offen: false });
    expect(stand(app, 'Ben')).toEqual({ art: 'im-ziel', text: '✓ 11:10 · nicht schneller', offen: false, nichtSchneller: true });
    expect(stand(app, 'Cleo')).toMatchObject({ art: 'unterwegs', text: 'unterwegs' });
  });

  it('Runde 1 ohne Vergleich; wer „fertig“ ist oder aussetzt, wird nicht erwartet', () => {
    const erste = neu({ mode: 'pizza', laps: 3, participants: ['Anna', 'Ben'] });
    erste.start(T0);
    erste.finish('Anna', t('10:00'));
    expect(stand(erste, 'Anna').text).toBe('✓ 10:00');
    const app = lauf();
    app.setDnf('Cleo', true);
    expect(stand(app, 'Cleo')).toMatchObject({ art: 'raus', text: 'fertig' });
  });

  it('nachgemeldet: läuft die laufende Runde nicht mit, danach außer Wertung', () => {
    const app = lauf();
    app.lateEntry('Dana', t('16:00'));
    expect(stand(app, 'Dana')).toMatchObject({ art: 'raus', text: 'setzt aus' });
    app.finish('Anna', t('24:00')); app.finish('Ben', t('25:00')); app.finish('Cleo', t('26:00'));
    app.start(t('30:00'));
    expect(stand(app, 'Dana')).toMatchObject({ art: 'unterwegs', text: 'unterwegs · a. W.' });
  });
});

describe('Zuletzt im Ziel', () => {
  it('neueste zuerst, höchstens vier, je Person nur die letzte Erfassung', () => {
    const app = neu({ mode: 'race', laps: 3, wertungsart: 'runden', participants: ['Anna', 'Ben', 'Cleo', 'Dana', 'Eva'] });
    app.start(T0);
    for (const [wer, zeit] of [['Anna', '2:00'], ['Ben', '2:10'], ['Cleo', '2:20'], ['Dana', '2:30'], ['Eva', '2:40'], ['Anna', '4:00']] as const) app.finish(wer, t(zeit));
    expect(zuletztImZiel(sicht(app)).map(c => `${c.name} ${c.zeit}`)).toEqual(['Anna 04:00', 'Eva 02:40', 'Dana 02:30', 'Cleo 02:20']);
  });

  it('zurückgenommene Erfassungen und frühere Runden (Pace Up) stehen nicht mehr da', () => {
    const app = neu({ mode: 'race', laps: 1, participants: ['Anna', 'Ben'] });
    app.start(T0);
    app.finish('Anna', t('20:00'));
    app.undo('Anna');
    expect(zuletztImZiel(sicht(app))).toEqual([]);

    const pace = neu({ mode: 'pizza', laps: 3, participants: ['Anna', 'Ben'] });
    pace.round(T0, { Anna: '10:00', Ben: '11:00' });
    expect(zuletztImZiel(sicht(pace))).toEqual([]); // in der Pause lässt sich nichts direkt zurücknehmen
    pace.start(t('15:00'));
    pace.finish('Ben', t('15:00') + 600_000);
    expect(zuletztImZiel(sicht(pace)).map(c => `${c.name} ${c.zeit}`)).toEqual(['Ben 10:00']);
  });
});

describe('Offene Erfassung', () => {
  it('Pace Up: wie lange die Runde lief und welche Runde es ist', () => {
    const app = openApp().setup({ mode: 'pizza', laps: 3, distanceKm: 2.1, participants: ['Anna', 'Ben'], nachfrage: false, scansperre: false });
    app.round(T0, { Anna: '10:00', Ben: '11:00' });
    app.changeSettings({});
    const mitSchutz = openApp().setup({ mode: 'pizza', laps: 3, distanceKm: 2.1, participants: ['Anna', 'Ben'] });
    mitSchutz.start(T0);
    mitSchutz.capture('Anna', 'scan', t('0:50'));
    const s = sicht(mitSchutz);
    expect(s.st.offen[0]).toMatchObject({ grund: 'scansperre' });
    expect(offeneAngaben(s, s.st.offen[0]!)).toEqual({ seitSek: 50, runde: 1 });
  });
});
