/*
  Teilnehmer nachmelden (docs/05, „Entscheidungen vom 01.12.2026“)
    Klassisches Rennen  jederzeit, die Zeit zählt ab dem gemeinsamen Start
    Pace Up             regulär bis zum Start der ersten Runde, danach „außer Wertung“ ab der nächsten Runde
    Last One Standing   nur bis zum Start der ersten Runde
  Dazu die Nummerneingabe: Länge nach der höchsten Startnummer, gezählt wird nur, wer im Rennen ist.
*/
import { describe, it, expect } from 'vitest';
import { openApp } from '../treiber/neu';
import { T0, t } from '../hilfen/zeit.js';

type Opt = Parameters<ReturnType<typeof openApp>['setup']>[0];
const neu = (o: Opt) => openApp().setup({ scansperre: false, nachfrage: false, ...o });

describe('Nachmelden · vor dem Start', () => {
  it('ist eine gewöhnliche Anmeldung: nächste freie Startnummer, kein Protokoll-Eintrag, reguläre Wertung', () => {
    const app = neu({ mode: 'pizza', laps: 2, participants: ['Anna', 'Ben'] });
    expect(app.lateEntry('Dana', T0 - 60_000)).toEqual({ ok: true, round: 1, logged: false });
    app.round(T0, { Anna: '10:00', Ben: '11:00' });
    expect(app.status()).toMatchObject({ phase: 'running', active: ['Anna', 'Ben', 'Dana'] });
    app.finish('Dana', t('12:00'));
    expect(app.standings().by.Dana).toMatchObject({ bib: '3', status: 'ranked' });
    expect(app.canLateEntry()).toEqual({ ok: true });
  });
});

describe('Nachmelden · Klassisches Rennen', () => {
  it('jederzeit während des Rennens; die Zeit zählt ab dem gemeinsamen Start', () => {
    const app = neu({ mode: 'race', laps: 1, participants: ['Anna', 'Ben'] });
    app.start(T0);
    app.finish('Anna', t('20:00'));
    expect(app.lateEntry('Dana', t('5:00'))).toEqual({ ok: true, round: 1, logged: true });
    expect(app.status()).toMatchObject({ phase: 'running', active: ['Anna', 'Ben', 'Dana'] });
    app.finish('Dana', t('19:00'));
    app.finish('Ben', t('21:00'));
    expect(app.standings().by.Dana).toMatchObject({ total: 1140, rank: 1 });
    expect(app.status().phase).toBe('finished');
  });

  it('nach dem Rennende nicht mehr', () => {
    const app = neu({ mode: 'race', laps: 1, participants: ['Anna', 'Ben'] });
    app.round(T0, { Anna: '20:00', Ben: '21:00' });
    expect(app.canLateEntry()).toEqual({ ok: false, grund: 'beendet' });
    expect(app.lateEntry('Dana', t('22:00'))).toEqual({ ok: false, grund: 'beendet' });
    expect(app.rennen.teilnehmer.map(p => p.name)).toEqual(['Anna', 'Ben']);
  });

  it('feste Zeit: die nachgemeldete Person sammelt ab sofort Runden', () => {
    const app = neu({ mode: 'race', wertungsart: 'zeit', dauerSec: 1800, distanceKm: 0.4, participants: ['Anna'] });
    app.start(T0);
    app.finish('Anna', t('2:00'));
    app.lateEntry('Dana', t('3:00'));
    app.finish('Dana', t('5:00'));
    app.finish('Dana', t('7:00'));
    expect(app.ranks()).toEqual({ Dana: 1, Anna: 2 });
  });
});

describe('Nachmelden · Pace Up', () => {
  const laeuft = () => {
    const app = neu({ mode: 'pizza', laps: 3, distanceKm: 2.1, participants: ['Anna', 'Ben'] });
    app.start(T0);
    return app;
  };

  it('während Runde 1: Die Runde wird ohne die nachgemeldete Person vollständig, Einstieg in Runde 2', () => {
    const app = laeuft();
    app.finish('Anna', t('10:00'));
    expect(app.lateEntry('Dana', t('10:30'))).toEqual({ ok: true, round: 2, logged: true });
    app.finish('Ben', t('11:00'));
    expect(app.status()).toMatchObject({ phase: 'break', active: ['Anna', 'Ben'] });
    app.start(t('15:00'));
    expect(app.status()).toMatchObject({ phase: 'running', active: ['Anna', 'Ben', 'Dana'] });
  });

  it('in der Pause nach Runde 1: Einstieg in Runde 2', () => {
    const app = laeuft();
    app.finish('Anna', t('10:00')); app.finish('Ben', t('11:00'));
    expect(app.lateEntry('Dana', t('12:00'))).toEqual({ ok: true, round: 2, logged: true });
  });

  it('läuft „außer Wertung“: Zeiten sichtbar, keine Gesamtzeit, kein Platz, kein Einfluss auf die Strafen der anderen', () => {
    const app = laeuft();
    app.finish('Anna', t('10:00')); app.finish('Ben', t('11:00'));
    app.lateEntry('Dana', t('12:00'));
    // Runde 2: Anna nicht schneller (10:30), Ben schneller (10:40), Dana mit Abstand am langsamsten (15:00)
    app.round(t('15:00'), { Anna: '10:30', Ben: '10:40', Dana: '15:00' });
    const S = app.standings().by;
    expect(S.Dana).toMatchObject({ status: 'aw', rank: null, total: null });
    expect(S.Dana.laps[0]).toMatchObject({ state: 'pause' });
    expect(S.Dana.laps[1]).toMatchObject({ state: 'final', sec: 900, aw: true, penalty: 0 });
    expect(S.Anna.laps[1].penalty).toBe(10); // langsamste gewertete Zeit 10:40 − 10:30; Danas 15:00 zählt nicht mit
    expect(app.ranks()).toMatchObject({ Anna: 1, Ben: 2, Dana: null });
  });

  it('die nachgemeldete Person wird in ihren Runden erwartet: Die Runde ist erst mit ihr vollständig', () => {
    const app = laeuft();
    app.finish('Anna', t('10:00')); app.finish('Ben', t('11:00'));
    app.lateEntry('Dana', t('12:00'));
    app.round(t('15:00'), { Anna: '9:50', Ben: '10:50' });
    expect(app.status().phase).toBe('running');
    app.finish('Dana', t('15:00') + 780_000);
    expect(app.status().phase).toBe('break');
  });

  it('läuft schon die letzte Runde, ist keine Nachmeldung mehr möglich', () => {
    const app = neu({ mode: 'pizza', laps: 2, participants: ['Anna', 'Ben'] });
    app.round(T0, { Anna: '10:00', Ben: '11:00' });
    app.start(t('15:00'));
    expect(app.canLateEntry()).toEqual({ ok: false, grund: 'keine-runde-uebrig' });
    expect(app.lateEntry('Dana', t('16:00'))).toEqual({ ok: false, grund: 'keine-runde-uebrig' });
    expect(app.rennen.teilnehmer).toHaveLength(2);
  });

  it('nach dem Neuberechnen aus dem Protokoll derselbe Stand (die Nachmeldung blockiert keine frühere Runde)', () => {
    const app = laeuft();
    app.finish('Anna', t('10:00'));
    app.lateEntry('Dana', t('10:30'));
    app.finish('Ben', t('11:00'));
    app.round(t('15:00'), { Anna: '10:30', Ben: '10:40', Dana: '15:00' });
    app.round(t('30:00'), { Anna: '10:20', Ben: '10:30', Dana: '14:00' });
    const vorher = { stand: app.standings().rows, status: app.status(), runden: app.roundCount() };
    expect(vorher.status.phase).toBe('finished');
    app.replay();
    expect({ stand: app.standings().rows, status: app.status(), runden: app.roundCount() }).toEqual(vorher);
  });
});

describe('Nachmelden · Last One Standing', () => {
  it('nur bis zum Start der ersten Runde', () => {
    const app = neu({ mode: 'los', limitSec: 600, participants: ['Anna', 'Ben'] });
    expect(app.lateEntry('Cleo', T0 - 1000)).toEqual({ ok: true, round: 1, logged: false });
    app.start(T0);
    expect(app.canLateEntry()).toEqual({ ok: false, grund: 'zu-spaet' });
    expect(app.lateEntry('Dana', t('1:00'))).toEqual({ ok: false, grund: 'zu-spaet' });
    expect(app.rennen.teilnehmer.map(p => p.name)).toEqual(['Anna', 'Ben', 'Cleo']);
  });
});

describe('Nummerneingabe', () => {
  it('die Länge richtet sich nach der höchsten Startnummer des Events, höchstens vier Stellen', () => {
    const stellen = (bibs: (string | number)[]) => neu({ mode: 'race', participants: bibs.map((bib, i) => ({ name: 'P' + i, bib })) }).digits();
    expect(stellen([7])).toBe(1);
    expect(stellen([1, 2, 14])).toBe(2);
    expect(stellen([1, 101])).toBe(3);
    expect(stellen([1, 1500])).toBe(4);
    expect(stellen([1, 12345])).toBe(4);
    expect(stellen(['007'])).toBe(1); // führende Nullen zählen nicht
    expect(stellen([])).toBe(1);
  });

  it('gezählt wird nur, wer im Rennen ist; sonst nennt der Status den Grund', () => {
    const app = neu({ mode: 'race', laps: 1, participants: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    expect(app.checkNumber(2, T0)).toEqual({ name: 'Ben', zaehlbar: false, grund: 'nicht-gestartet' });
    app.dns('Dana', true);
    app.start(T0);
    expect(app.checkNumber('2', t('10:00'))).toEqual({ name: 'Ben', zaehlbar: true });
    expect(app.checkNumber('02', t('10:00'))).toEqual({ name: 'Ben', zaehlbar: true });
    app.finish('Ben', t('20:00'));
    app.setDnf('Cleo', true);
    expect(app.checkNumber(2, t('21:00'))).toEqual({ name: 'Ben', zaehlbar: false, grund: 'im-ziel' });
    expect(app.checkNumber(3, t('21:00'))).toEqual({ name: 'Cleo', zaehlbar: false, grund: 'aufgegeben' });
    expect(app.checkNumber(4, t('21:00'))).toEqual({ name: 'Dana', zaehlbar: false, grund: 'nicht-angetreten' });
    expect(app.checkNumber(99, t('21:00'))).toEqual({ name: null, zaehlbar: false, grund: 'unbekannt' });
    expect(app.checkNumber('', t('21:00'))).toEqual({ name: null, zaehlbar: false, grund: 'unbekannt' });
  });

  it('Pace Up: schon im Ziel dieser Runde bzw. keine laufende Runde', () => {
    const app = neu({ mode: 'pizza', laps: 3, participants: ['Anna', 'Ben'] });
    app.start(T0);
    app.finish('Anna', t('10:00'));
    expect(app.checkNumber(1, t('10:30'))).toEqual({ name: 'Anna', zaehlbar: false, grund: 'schon-erfasst' });
    app.finish('Ben', t('11:00'));
    expect(app.checkNumber(2, t('12:00'))).toEqual({ name: 'Ben', zaehlbar: false, grund: 'keine-runde' });
  });

  it('Last One Standing: ausgeschieden', () => {
    const app = neu({ mode: 'los', limitSec: 600, autoStart: false, participants: ['Anna', 'Ben', 'Cleo'] });
    app.round(T0, { Anna: '8:00', Ben: '9:00' });
    app.closeRound(t('10:00'));
    app.start(t('10:00'));
    expect(app.checkNumber(3, t('15:00'))).toEqual({ name: 'Cleo', zaehlbar: false, grund: 'ausgeschieden' });
  });

  it('das Prüfen einer Nummer ändert nichts: kein Eintrag, kein Zeitpunkt', () => {
    const app = neu({ mode: 'race', laps: 1, participants: ['Anna'] });
    app.start(T0);
    app.checkNumber(1, t('10:00'));
    expect(app.log()).toEqual([]);
    expect(app.rennen.protokoll).toHaveLength(1);
  });
});
