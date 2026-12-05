/*
  Startnummern und Urkunden (app/src/app/druck.ts): was auf den Blättern steht. Plätze kommen aus derselben Wertung
  wie Leaderboard und Siegerehrung – einschließlich Gleichständen und der Gleichstands-Auswahl des Events.
*/
import { describe, it, expect } from 'vitest';
import { BLATT, blattAnzahl, PAPIER, startnummern, urkunden, urkundenName } from '../../app/src/app/druck';
import type { RennenSicht } from '../../app/src/app/useRennen';
import { STANDARD_OPTIONEN } from '../../app/src/daten';
import type { EventDaten, Optionen } from '../../app/src/daten';
import { leseScan, standardRegeln, status, wertung, zustand } from '../../app/src/rennlogik';
import { openApp } from '../treiber/neu';
import { T0, t } from '../hilfen/zeit.js';

type App = ReturnType<typeof openApp>;
const event = { id: 'e', name: 'Lauftreff-Abend', datum: '2026-12-04', ort: 'Sportplatz am Kurpark', erstelltAm: 0, geaendertAm: 0 };
const sicht = (app: App, optionen: Partial<Optionen> = {}): RennenSicht => {
  const rennen = app.rennen;
  return { id: 'e', rennen, z: zustand(rennen), st: status(rennen), W: wertung(rennen), optionen: { ...STANDARD_OPTIONEN, ...optionen }, daten: { event } } as unknown as RennenSicht;
};
const neu = (o: Parameters<App['setup']>[0]) => openApp().setup({ scansperre: false, nachfrage: false, ...o });
const MIN = 60_000;

describe('Startnummern', () => {
  const daten = (namen: string[]): EventDaten => ({
    event, lauf: { id: 'l', eventId: 'e', regeln: { ...standardRegeln('pace-up'), runden: 4, rundenKm: 2.19 } }, personen: [], protokoll: [],
    teilnahmen: namen.map((vorname, i) => ({ id: 't' + i, eventId: 'e', laufId: 'l', personId: 'p' + i, vorname, nachname: '', startnummer: String(i + 1), kind: false, reihenfolge: i }))
  } as unknown as EventDaten);

  it('jede Person mit Nummer, Name und einem QR-Code, den die App wieder lesen kann', () => {
    const { kopf, liste } = startnummern(daten(['Anna', 'Ben']));
    expect(kopf).toEqual({ event: 'Lauftreff-Abend', datum: '04.12.2026', format: 'pace-up', fuss: 'Pace Up · 4 × 2,19 km · Sportplatz am Kurpark' });
    expect(liste).toEqual([{ id: 't0', nummer: '1', name: 'Anna', code: 'LAPS001' }, { id: 't1', nummer: '2', name: 'Ben', code: 'LAPS002' }]);
    expect(leseScan(liste[1]!.code)).toEqual({ art: 'startnummer', nummer: 2 });
  });

  it('Beta: zwei Formate mit fester QR-Größe – A5 quer zwei pro A4-Blatt (5 × 5 cm), A4 quer eine pro Blatt (6 × 6 cm)', () => {
    expect(Object.keys(BLATT)).toEqual(['a5', 'a4']); // A6 kommt später
    expect([blattAnzahl(14, 'a5'), blattAnzahl(14, 'a4'), blattAnzahl(1, 'a5'), blattAnzahl(0, 'a5')]).toEqual([7, 14, 1, 0]);
    expect(BLATT.a5).toEqual({ breite: 210, hoehe: 148.5, proSeite: 2, qrCm: 5, gedreht: false });
    expect(BLATT.a4).toEqual({ breite: 297, hoehe: 210, proSeite: 1, qrCm: 6, gedreht: true });
  });

  it('Papier ist immer A4 hoch; die Startnummern passen exakt darauf und sind nie größer als ihr Format', () => {
    expect(PAPIER).toEqual({ breite: 210, hoehe: 297 });
    // zwei A5 quer untereinander füllen das Blatt genau
    expect(BLATT.a5.breite).toBe(PAPIER.breite);
    expect(BLATT.a5.hoehe * BLATT.a5.proSeite).toBe(PAPIER.hoehe);
    // A4 quer, um 90° gedreht
    expect([BLATT.a4.hoehe, BLATT.a4.breite]).toEqual([PAPIER.breite, PAPIER.hoehe]);
  });
});

describe('Urkunden', () => {
  it('Pace Up: Platz nur für die Plätze 1 bis 3, Runden als Balken (schnellste hervorgehoben), drei Kennzahlen', () => {
    const app = neu({ mode: 'pizza', laps: 2, distanceKm: 2, participants: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    app.round(T0, { Anna: '10:00', Ben: '11:00', Cleo: '12:00', Dana: '13:00' });
    app.round(T0 + 20 * MIN, { Anna: '9:50', Ben: '11:30', Cleo: '11:40', Dana: '12:50' });
    const { kopf, liste } = urkunden(sicht(app), false);
    expect(kopf).toEqual({ event: 'Lauftreff-Abend', format: 'pace-up', fuss: 'Sportplatz am Kurpark · Freitag, 4. Dezember 2026 · 2 × 2 km' });
    expect(liste.map(u => `${u.name}: ${u.platz ? u.platz.zahl + '. ' + u.platz.wertung : 'ohne'}`)).toEqual(['Anna: 1. Gesamtwertung', 'Cleo: 2. Gesamtwertung', 'Ben: 3. Gesamtwertung', 'Dana: ohne']);
    const anna = liste[0]!;
    expect(anna.unter).toBe('Startnummer 01 · Pace Up');
    expect(anna.runden).toEqual([{ nr: 1, zeit: '10:00', anteil: 1, schnellste: false }, { nr: 2, zeit: '9:50', anteil: 590 / 600, schnellste: true }]);
    expect(anna.werte).toEqual([
      { titel: 'Runden', wert: '2', unter: '4 km' }, { titel: 'Wertung', wert: '19:50', unter: 'ohne Strafe' }, { titel: 'Schnellste Runde', wert: '9:50', unter: 'Runde 2 · 4:55 min/km' }
    ]);
    // Ben war in Runde 2 nicht schneller: Strafe 12:50 − 11:30, damit hinter Cleo
    expect(liste[2]!.werte[1]).toEqual({ titel: 'Wertung', wert: '23:50', unter: 'inkl. +1:20 Strafe' });
    expect(liste[3]!.gesamtPlatz).toBe(4);
  });

  it('Gleichstand und die Gleichstands-Auswahl des Events gelten auch auf der Urkunde', () => {
    const lauf = (gleichstand?: 'fortlaufend') => {
      const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', distanceKm: 5, participants: ['Anna', 'Ben', 'Cleo', 'Dana'], ...(gleichstand ? { gleichstand } : {}) });
      app.start(T0);
      for (const [wer, zeit] of [['Anna', '20:00'], ['Ben', '20:00.500'], ['Cleo', '21:00'], ['Dana', '22:00']] as const) app.finish(wer, t(zeit));
      return urkunden(sicht(app), false).liste.map(u => u.platz?.zahl ?? null);
    };
    expect(lauf()).toEqual([1, 1, 3, null]);             // 1, 1, 3, 4: Dana ist Vierte, ohne Platz auf der Urkunde
    expect(lauf('fortlaufend')).toEqual([1, 1, 2, 3]);   // 1, 1, 2, 3
  });

  it('Kids-Wertung: Kinder auf den Plätzen 1 bis 3 ihrer Wertung bekommen ihren Platz – nur mit „Wertungsgruppen“', () => {
    const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', distanceKm: 1, participants: ['Anna', 'Ben', 'Cleo', { name: 'Kim', kid: true }, { name: 'Lio', kid: true }] as never });
    app.start(T0);
    for (const [wer, zeit] of [['Kim', '4:00'], ['Anna', '4:10'], ['Ben', '4:20'], ['Cleo', '4:30'], ['Lio', '5:00']] as const) app.finish(wer, t(zeit));
    const mit = urkunden(sicht(app), true);
    expect(mit.kinder).toBe(2);
    expect(mit.liste.find(u => u.name === 'Kim')).toMatchObject({ platz: { zahl: 1, wertung: 'Gesamtwertung' }, zusatz: ['Kids-Wertung: 1. Platz'] });
    expect(mit.liste.find(u => u.name === 'Lio')).toMatchObject({ platz: { zahl: 2, wertung: 'Kids-Wertung' }, zusatz: [] });
    expect(urkunden(sicht(app), false).liste.find(u => u.name === 'Lio')).toMatchObject({ platz: null });
  });

  it('Klassisches Rennen über eine Strecke: Strecke, Zielzeit und Pace statt Rundenbalken', () => {
    const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', distanceKm: 5, participants: ['Anna'] });
    app.start(T0);
    app.finish('Anna', t('25:00'));
    const u = urkunden(sicht(app), false).liste[0]!;
    expect(u.runden).toEqual([]);
    expect(u.werte).toEqual([{ titel: 'Strecke', wert: '5 km', unter: '' }, { titel: 'Zielzeit', wert: '25:00', unter: '' }, { titel: 'Pace', wert: '5:00', unter: 'min/km' }]);
  });

  it('Präzisionspreis steht auf der Urkunde, wenn die Wertung im Event eingeschaltet ist; wer keine Zeit hat, bekommt keine Urkunde', () => {
    const app = neu({ mode: 'pizza', laps: 2, participants: ['Anna', 'Ben', 'Cleo'] });
    app.dns('Cleo', true);
    app.round(T0, { Anna: '10:00', Ben: '11:00' });
    app.round(T0 + 20 * MIN, { Anna: '9:59', Ben: '10:00' });
    expect(urkunden(sicht(app), false).liste.map(u => `${u.name}: ${u.zusatz.join()}`)).toEqual(['Anna: Präzisionspreis', 'Ben: ']);
    // immer dabei: Auch ein Event von früher, in dem der Schalter aus war, zeigt den Präzisionspreis
    expect(urkunden(sicht(app, { praezision: false } as never), false).liste[0]!.zusatz).toEqual(['Präzisionspreis']);
  });
});

describe('Name auf der Urkunde: lange Namen', () => {
  it('kurze Namen stehen in einer Zeile, sehr groß', () => {
    expect(urkundenName('Anna')).toEqual({ zeilen: ['Anna'], groesse: 112 });
    expect(urkundenName(' Bo  Li ')).toEqual({ zeilen: ['Bo Li'], groesse: 112 });
  });

  it('Vor- und Nachname kommen in zwei Zeilen', () => {
    expect(urkundenName('Max Mustermann').zeilen).toEqual(['Max', 'Mustermann']);
    expect(urkundenName('Max Mustermann').groesse).toBe(62);
  });

  it('mehrere Wörter werden so verteilt, dass die längere Zeile möglichst kurz ist', () => {
    expect(urkundenName('Anna Maria Müller').zeilen).toEqual(['Anna Maria', 'Müller']);
    expect(urkundenName('Maximiliane Alexandra von Hohenstein-Wittgenstein').zeilen).toEqual(['Maximiliane Alexandra von', 'Hohenstein-Wittgenstein']);
  });

  it('die Schrift wird kleiner, bis die längste Zeile in die Spalte passt (310 breit, etwa 0,5 em je Zeichen)', () => {
    for (const name of ['Max Mustermann', 'Anna Maria Müller-Lüdenscheidt', 'Maximiliane Alexandra von Hohenstein-Wittgenstein', 'Hildegard']) {
      const { zeilen, groesse } = urkundenName(name);
      expect(groesse).toBeGreaterThanOrEqual(20);
      for (const z of zeilen) expect(z.length * 0.5 * groesse).toBeLessThanOrEqual(310);
    }
  });
});
