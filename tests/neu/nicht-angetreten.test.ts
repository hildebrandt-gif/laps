/*
  „Nicht angetreten“ (docs/05, Abschnitt 5; design/AENDERUNGEN.md, Rennen bereit)
  Wer nicht angetreten ist, blockiert keine Runde, wird nicht gezählt und steht ohne Platz in der Ergebnisübersicht.
*/
import { describe, it, expect } from 'vitest';
import { openApp } from '../treiber/neu';
import { T0, t } from '../hilfen/zeit.js';

type Opt = Parameters<ReturnType<typeof openApp>['setup']>[0];
const neu = (o: Opt) => openApp().setup({ scansperre: false, nachfrage: false, ...o });
const DREI = ['Anna', 'Ben', 'Cleo'];

describe('Nicht angetreten · vor dem Start', () => {
  it('Pace Up: die Runde ist vollständig, sobald alle Angetretenen im Ziel sind', () => {
    const app = neu({ mode: 'pizza', laps: 3, participants: DREI });
    expect(app.dns('Cleo', true)).toEqual({ ok: true });
    app.round(T0, { Anna: '10:00', Ben: '11:00' });
    expect(app.status()).toMatchObject({ phase: 'break', active: ['Anna', 'Ben'] });
  });

  it('Klassisches Rennen: sind alle Angetretenen im Ziel, ist das Rennen beendet', () => {
    const app = neu({ mode: 'race', laps: 1, participants: DREI });
    app.dns('Cleo', true);
    app.round(T0, { Anna: '20:00', Ben: '21:00' });
    expect(app.status().phase).toBe('finished');
  });

  it('steht ohne Platz am Ende der Ergebnisübersicht', () => {
    const app = neu({ mode: 'race', laps: 1, participants: DREI });
    app.dns('Anna', true);
    app.round(T0, { Ben: '21:00', Cleo: '20:00' });
    const S = app.standings();
    expect(S.order).toEqual(['Cleo', 'Ben', 'Anna']);
    expect(S.by.Anna).toMatchObject({ status: 'dns', rank: null, done: 0, total: null });
    expect(app.ranks()).toEqual({ Cleo: 1, Ben: 2, Anna: null });
  });

  it('eine Erfassung für die Person wird nicht gezählt, steht aber im Verlauf', () => {
    const app = neu({ mode: 'race', laps: 1, participants: DREI });
    app.dns('Cleo', true);
    app.start(T0);
    expect(app.capture('Cleo', 'scan', t('20:00'))).toMatchObject({ ergebnis: 'abgelehnt', grund: 'nicht-angetreten' });
    expect(app.log()).toEqual([{ name: 'Cleo', zeit: t('20:00'), quelle: 'scan', zustand: 'abgelehnt', grund: 'nicht-angetreten' }]);
    expect(app.checkNumber(3, t('20:00'))).toEqual({ name: 'Cleo', zaehlbar: false, grund: 'nicht-angetreten' });
  });

  it('zurückgenommen vor dem Start: Die Person läuft ganz normal mit', () => {
    const app = neu({ mode: 'pizza', laps: 3, participants: DREI });
    app.dns('Cleo', true);
    expect(app.dns('Cleo', false)).toEqual({ ok: true, round: 1 });
    app.round(T0, { Anna: '10:00', Ben: '11:00' });
    expect(app.status()).toMatchObject({ phase: 'running', active: DREI });
    expect(app.standings().by.Cleo.status).toBe('ranked');
  });

  it('doppelt setzen oder ohne Grund zurücknehmen wird abgelehnt', () => {
    const app = neu({ mode: 'race', laps: 1, participants: DREI });
    app.dns('Cleo', true);
    expect(app.dns('Cleo', true)).toEqual({ ok: false, grund: 'nicht-angetreten' });
    expect(app.dns('Anna', false)).toEqual({ ok: false, grund: 'nicht-raus' });
  });

  it('sind alle nicht angetreten, lässt sich nicht starten', () => {
    const app = neu({ mode: 'race', laps: 1, participants: ['Anna'] });
    app.dns('Anna', true);
    expect(app.start(T0)).toEqual({ ok: false, grund: 'keine-teilnehmer' });
  });
});

describe('Nicht angetreten · nach dem Start', () => {
  it('nachträglich markiert (Pace Up): Die offene Runde wird damit vollständig', () => {
    const app = neu({ mode: 'pizza', laps: 3, participants: DREI });
    app.round(T0, { Anna: '10:00', Ben: '11:00' });
    expect(app.status().phase).toBe('running'); // Cleo fehlt
    expect(app.dns('Cleo', true, t('12:00'))).toEqual({ ok: true });
    expect(app.status().phase).toBe('break');
  });

  it('wer schon eine Zeit hat, ist angetreten', () => {
    const app = neu({ mode: 'pizza', laps: 3, participants: DREI });
    app.round(T0, { Anna: '10:00' });
    expect(app.dns('Anna', true)).toEqual({ ok: false, grund: 'schon-erfasst' });
  });

  it('eine offene Erfassung der Person wird verworfen', () => {
    const app = openApp().setup({ mode: 'pizza', laps: 3, distanceKm: 2.1, participants: DREI });
    app.start(T0);
    expect(app.capture('Cleo', 'tippen', t('1:00'))).toMatchObject({ ergebnis: 'offen', grund: 'nachfrage' });
    app.dns('Cleo', true);
    expect(app.open()).toEqual([]);
    expect(app.log().at(-1)).toMatchObject({ name: 'Cleo', zustand: 'verworfen' });
  });

  it('zurückgenommen bei Pace Up: Einstieg ab der nächsten Runde, außer Wertung', () => {
    const app = neu({ mode: 'pizza', laps: 3, participants: DREI });
    app.dns('Cleo', true);
    app.round(T0, { Anna: '10:00', Ben: '11:00' });
    expect(app.dns('Cleo', false, t('12:00'))).toEqual({ ok: true, round: 2 });
    app.round(t('15:00'), { Anna: '9:50', Ben: '10:50' });
    expect(app.status()).toMatchObject({ phase: 'running', active: DREI }); // jetzt wird auf Cleo gewartet
    app.finish('Cleo', t('15:00') + 720_000);
    const cleo = app.standings().by.Cleo;
    expect(cleo).toMatchObject({ status: 'aw', rank: null, total: null });
    expect(cleo.laps.map((l: any) => l.state)).toEqual(['pause', 'final']);
  });

  it('zurückgenommen im Klassischen Rennen: Die Zeit zählt ab dem gemeinsamen Start', () => {
    const app = neu({ mode: 'race', laps: 1, participants: DREI });
    app.dns('Cleo', true);
    app.start(T0);
    expect(app.dns('Cleo', false, t('5:00'))).toEqual({ ok: true, round: 1 });
    app.finish('Cleo', t('25:00'));
    expect(app.standings().by.Cleo).toMatchObject({ status: 'ranked', total: 1500 });
  });

  it('zurücknehmen bei Last One Standing geht nur bis zum Start der ersten Runde', () => {
    const app = neu({ mode: 'los', limitSec: 600, participants: DREI });
    app.dns('Cleo', true);
    app.start(T0);
    expect(app.dns('Cleo', false, t('1:00'))).toEqual({ ok: false, grund: 'zu-spaet' });
  });

  it('nach dem Neuberechnen aus dem Protokoll derselbe Stand', () => {
    const app = neu({ mode: 'pizza', laps: 3, participants: DREI });
    app.dns('Cleo', true);
    app.round(T0, { Anna: '10:00', Ben: '11:00' });
    app.dns('Cleo', false, t('12:00'));
    app.round(t('15:00'), { Anna: '9:50', Ben: '10:50', Cleo: '12:00' });
    const vorher = { stand: app.standings().rows, status: app.status() };
    app.replay();
    expect({ stand: app.standings().rows, status: app.status() }).toEqual(vorher);
  });

  it('Kids-Wertung: ein nicht angetretenes Kind hat keinen Platz', () => {
    const app = neu({ mode: 'race', laps: 1, participants: [{ name: 'Kim', kid: true }, { name: 'Leo', kid: true }, 'Anna'] });
    app.dns('Kim', true);
    app.round(T0, { Leo: '30:00', Anna: '20:00' });
    expect(app.kids().rows.map((r: any) => [r.name, r.rank])).toEqual([['Leo', 1], ['Kim', null]]);
  });
});
