/*
  Was Race Control anzeigt, aus dem Stand des Rennens berechnet (app/src/app/rennanzeige.ts):
  Zeile über der Uhr, Stand der Kacheln, „Zuletzt im Ziel“, Angaben zu offenen Erfassungen, Stand je Person und Erfassungsverlauf im Korrekturmodus.
*/
import { describe, it, expect } from 'vitest';
import { kachelStand, kopfZeile, korrekturStand, korrekturVerlauf, nochUnterwegs, offeneAngaben, zuletztImZiel } from '../../app/src/app/rennanzeige';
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
    expect(kopfZeile({ ...standardRegeln('klassisch'), rundenKm: 5 })).toBe('Classic Race · 5 km');
    expect(kopfZeile({ ...standardRegeln('klassisch'), wertungsart: 'runden', runden: 12, rundenKm: 0.4 })).toBe('Classic Race · 12 × 400 m');
    expect(kopfZeile({ ...standardRegeln('klassisch'), wertungsart: 'zeit', dauerSek: 1800, rundenKm: 0.4 })).toBe('Classic Race · 30 min · 400 m');
    expect(kopfZeile({ ...standardRegeln('pace-up'), runden: 4, rundenKm: 2.19 }, 1)).toBe('Pace Up · Runde 2 von 4 · 2,19 km');
  });
});

describe('Stand der Kacheln · Classic Race', () => {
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
    // kurz: Text auf dem Smartphone, knapp: Text auf kompakten Kacheln (nur die Zeit; die Farbe sagt „schneller“ oder „nicht schneller“)
    expect(stand(app, 'Anna')).toEqual({ art: 'im-ziel', text: '✓ 09:50 · schneller', kurz: '✓ 09:50', knapp: '✓ 09:50', offen: false });
    expect(stand(app, 'Ben')).toEqual({ art: 'im-ziel', text: '✓ 11:10 · nicht schneller', kurz: 'nicht schneller', knapp: '✓ 11:10', offen: false, nichtSchneller: true });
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

describe('Stand je Person im Korrekturmodus (Teilpaket 2.18)', () => {
  const ks = (app: App, name: string) => { const s = sicht(app); return korrekturStand(s, s.rennen.teilnehmer.find(p => p.name === name)!); };

  it('eine Strecke: ohne Runde – unterwegs, im Ziel mit Zeit, aufgegeben, nicht angetreten', () => {
    const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', participants: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    app.dns('Dana', true);
    app.start(T0);
    app.finish('Anna', t('24:07'));
    app.setDnf('Cleo', true);
    expect(ks(app, 'Anna')).toEqual({ art: 'im-ziel', text: '✓ im Ziel · 24:07', karte: 'im Ziel · 24:07' });
    expect(ks(app, 'Ben')).toEqual({ art: 'unterwegs', text: 'unterwegs', karte: 'unterwegs' });
    expect(ks(app, 'Cleo')).toEqual({ art: 'raus', text: 'aufgegeben', karte: 'aufgegeben' });
    expect(ks(app, 'Dana')).toEqual({ art: 'raus', text: 'nicht angetreten', karte: 'nicht angetreten' });
  });

  it('mehrere Runden: die laufende Runde; im Ziel nennt die Karte auch die Runden; feste Zeit: ebenfalls die laufende Runde', () => {
    const app = neu({ mode: 'race', laps: 3, wertungsart: 'runden', participants: ['Anna', 'Ben'] });
    app.start(T0);
    expect(ks(app, 'Anna').text).toBe('unterwegs · Runde 1');
    app.finish('Anna', t('2:05')); app.finish('Anna', t('4:21'));
    expect(ks(app, 'Anna')).toEqual({ art: 'unterwegs', text: 'unterwegs · Runde 3', karte: 'unterwegs · Runde 3' });
    app.finish('Anna', t('6:41'));
    expect(ks(app, 'Anna')).toEqual({ art: 'im-ziel', text: '✓ im Ziel · 06:41', karte: 'im Ziel · 3 Runden · 06:41' });

    const zeit = neu({ mode: 'race', wertungsart: 'zeit', dauerSec: 600, participants: ['Anna'] });
    zeit.start(T0);
    zeit.finish('Anna', t('2:00'));
    expect(ks(zeit, 'Anna')).toMatchObject({ art: 'unterwegs', text: 'unterwegs · Runde 2' });
  });

  it('eine offene Erfassung steht als „offene Erfassung“ da', () => {
    const app = openApp().setup({ mode: 'race', laps: 1, distanceKm: 5, participants: ['Anna'] });
    app.start(T0);
    app.capture('Anna', 'tippen', t('0:41'));
    expect(ks(app, 'Anna')).toEqual({ art: 'unterwegs', text: 'offene Erfassung', karte: 'offene Erfassung' });
  });

  it('Pace Up: die laufende Runde und die Zeit dieser Runde; in der Pause wie auf der Kachel', () => {
    const app = neu({ mode: 'pizza', laps: 3, participants: ['Anna', 'Ben', 'Cleo'] });
    app.round(T0, { Anna: '10:00', Ben: '11:00', Cleo: '12:00' });
    app.start(t('15:00'));
    app.finish('Anna', t('15:00') + 590_000);
    app.setDnf('Cleo', true);
    expect(ks(app, 'Anna')).toEqual({ art: 'im-ziel', text: '✓ im Ziel · 09:50', karte: 'im Ziel · 09:50' });
    expect(ks(app, 'Ben')).toMatchObject({ art: 'unterwegs', text: 'unterwegs · Runde 2' });
    expect(ks(app, 'Cleo')).toMatchObject({ art: 'raus', text: 'fertig' });
  });
});

describe('Erfassungsverlauf im Korrekturmodus', () => {
  const zeilen = (app: App) => korrekturVerlauf(sicht(app)).map(v => `${v.art === 'einlauf' ? 'R' + (v.runde + 1) : v.erfassung.zustand} ${v.teilnehmer.name} ${v.sek} ${v.quelle ?? 'korrektur'}`);

  it('Classic Race: alle Zieldurchfahrten mit ihrer Rundenzeit, neueste zuerst, mit dem Erfassungsweg', () => {
    const app = neu({ mode: 'race', laps: 3, wertungsart: 'runden', participants: ['Anna', 'Ben'] });
    app.start(T0);
    app.capture('Anna', 'tippen', t('2:00'));
    app.capture('Ben', 'scan', t('2:10'));
    app.capture('Anna', 'nummer', t('4:05'));
    expect(zeilen(app)).toEqual(['R2 Anna 125 nummer', 'R1 Ben 130 scan', 'R1 Anna 120 tippen']);
    // mehrere Runden: dazu die Rennzeit beim Zieleinlauf (nur Anzeige; geändert wird die Rundenzeit)
    expect(korrekturVerlauf(sicht(app)).map(v => v.rennzeit)).toEqual([245, 130, 120]);
    app.capture('Anna', 'nummer', t('4:08')); // doppelt: nicht gezählt, 3 Sekunden nach Runde 2
    expect(korrekturVerlauf(sicht(app))[0]).toMatchObject({ art: 'erfassung', sek: 3, rennzeit: 248 });
  });

  it('Pace Up: Zieleinläufe aller Runden; eine korrigierte Zeit steht mit ihrem neuen Wert da', () => {
    const app = neu({ mode: 'pizza', laps: 3, participants: ['Anna', 'Ben'] });
    app.round(T0, { Anna: '10:00', Ben: '11:00' });
    app.start(t('15:00'));
    app.capture('Ben', 'tippen', t('15:00') + 590_000);
    app.setLapTime('Anna', 1, '9:30');
    expect(zeilen(app)).toEqual(['R2 Ben 590 tippen', 'R1 Ben 660 rennleitung', 'R1 Anna 570 korrektur']);
    expect(korrekturVerlauf(sicht(app)).every(v => v.rennzeit === undefined)).toBe(true); // Rundenformate und eine einzelne Strecke: nur die eine Zeit
  });

  it('der Verlauf zeigt Zieleinläufe und alles, was nicht zählt: offen, doppelt, zurückgenommen, abgelehnt, verworfen (Teilpaket 2.18)', () => {
    const app = openApp().setup({ mode: 'race', laps: 3, wertungsart: 'runden', distanceKm: 1, participants: ['Anna', 'Ben', 'Cleo'], scansperre: true, nachfrage: true });
    app.start(T0);
    app.capture('Anna', 'scan', t('0:40'));       // Scansperre: offen
    app.capture('Ben', 'tippen', t('5:00'));
    app.capture('Ben', 'tippen', t('5:02'));      // doppelt angetippt (Doppelscanschutz, 5 Sekunden)
    app.capture('Cleo', 'tippen', t('6:00'));
    app.undo('Cleo');                             // zurückgenommen
    app.setDnf('Cleo', true);
    app.capture('Cleo', 'tippen', t('7:00'));     // aufgegeben: abgelehnt
    const alle = () => korrekturVerlauf(sicht(app)).map(v => `${v.art === 'einlauf' ? 'R' + (v.runde + 1) : v.erfassung.grund === 'doppelt' ? 'doppelt' : v.erfassung.zustand} ${v.teilnehmer.name} ${v.sek}`);
    expect(alle()).toEqual(['abgelehnt Cleo 420', 'zurueckgenommen Cleo 360', 'doppelt Ben 2', 'R1 Ben 300', 'offen Anna 40']);
    const offen = korrekturVerlauf(sicht(app)).find(v => v.art === 'erfassung' && v.erfassung.zustand === 'offen')!;
    app.decide(offen.schluessel, 'verworfen');
    expect(alle()).toEqual(['abgelehnt Cleo 420', 'zurueckgenommen Cleo 360', 'doppelt Ben 2', 'R1 Ben 300', 'verworfen Anna 40']);
  });

  it('der zweite Tipp innerhalb von 5 Sekunden ist „doppelt angetippt“ – auch bei einer Person, die damit schon im Ziel war; später heißt es „schon im Ziel“', () => {
    const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', participants: ['Anna', 'Ben'] });
    app.start(T0);
    expect(app.capture('Anna', 'tippen', t('20:00'))).toMatchObject({ ergebnis: 'gezaehlt' });
    expect(app.capture('Anna', 'tippen', t('20:02'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'doppelt' });
    expect(app.capture('Anna', 'tippen', t('20:10'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'im-ziel' });
    expect(app.splits()).toMatchObject({ Anna: [1200_000] }); // gezählt wurde nur einmal
  });

  it('eine nachträglich gewertete Erfassung wird zum Zieleinlauf; umgebuchte Zieleinläufe stehen bei der neuen Person', () => {
    const app = openApp().setup({ mode: 'race', laps: 1, wertungsart: 'strecke', distanceKm: 5, participants: ['Anna', 'Ben'], scansperre: false, nachfrage: true });
    app.start(T0);
    app.capture('Anna', 'tippen', t('0:41'));     // Sicherheitsnachfrage: offen
    const offen = korrekturVerlauf(sicht(app))[0]!;
    app.decide(offen.schluessel, 'bestaetigt');
    expect(zeilen(app)).toEqual(['R1 Anna 41 tippen']);
    app.rebook('Anna', 'Ben', 1);
    expect(zeilen(app)).toEqual(['R1 Ben 41 tippen']);
  });

  it('feste Zeit: die zu spät erfasste Runde steht als „abgelehnt“ da und wird nach der Richtigstellung zum Zieleinlauf', () => {
    const app = neu({ mode: 'race', wertungsart: 'zeit', dauerSec: 600, participants: ['Anna'] });
    app.start(T0);
    app.capture('Anna', 'tippen', t('5:00'));
    app.capture('Anna', 'tippen', t('10:04'));
    const v = korrekturVerlauf(sicht(app))[0]!;
    expect(v).toMatchObject({ art: 'erfassung', sek: 304, erfassung: { zustand: 'abgelehnt', grund: 'zeit-abgelaufen' } });
    app.fixCaptureTime(v.schluessel, t('9:58'));
    expect(zeilen(app)).toEqual(['R2 Anna 298 tippen', 'R1 Anna 300 tippen']);
  });
});
