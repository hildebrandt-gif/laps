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

  it('Classic Race: sind alle Angetretenen im Ziel, ist das Rennen beendet', () => {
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

  it('zurückgenommen im Classic Race: Die Zeit zählt ab dem gemeinsamen Start', () => {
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

/*
  Teilpaket 2.17, Nr. 14 (design/AENDERUNGEN.md, docs/05): Wer beim Beenden keine einzige Erfassung hat, gilt automatisch
  als „nicht angetreten“. Wer mindestens eine hat, wird wie bisher mit dem bis dahin Erfassten gewertet.
*/
describe('Nicht angetreten · beim Beenden des Rennens', () => {
  const VIER = ['Anna', 'Ben', 'Cleo', 'Dana'];

  it('Classic Race über eine Strecke: Wer beim Beenden nicht im Ziel erfasst ist, gilt als nicht angetreten', () => {
    const app = neu({ mode: 'race', laps: 1, participants: VIER });
    app.round(T0, { Anna: '20:00', Ben: '21:00' });
    expect(app.withoutCapture()).toEqual(['Cleo', 'Dana']);
    expect(app.beenden(t('30:00'))).toEqual({ ok: true });
    const S = app.standings();
    expect(S.order).toEqual(['Anna', 'Ben', 'Cleo', 'Dana']);
    expect(S.by.Cleo).toMatchObject({ status: 'dns', rank: null, done: 0, total: null });
    expect(S.by.Dana).toMatchObject({ status: 'dns', rank: null });
    expect(app.ranks()).toEqual({ Anna: 1, Ben: 2, Cleo: null, Dana: null });
    expect(app.status().phase).toBe('finished');
  });

  it('Classic Race über mehrere Runden: Wer mindestens eine Runde hat, wird mit dem Erfassten gewertet', () => {
    const app = neu({ mode: 'race', laps: 3, participants: VIER });
    app.start(T0);
    for (const zeit of ['10:00', '20:00', '30:00']) app.finish('Anna', t(zeit));
    app.finish('Ben', t('11:00'));
    expect(app.withoutCapture()).toEqual(['Cleo', 'Dana']);
    app.beenden(t('40:00'));
    const S = app.standings();
    expect(S.by.Ben).toMatchObject({ status: 'ranked', rank: 2, done: 1 });
    expect(S.by.Cleo.status).toBe('dns');
    expect(S.by.Dana.status).toBe('dns');
  });

  it('wer von Hand auf „aufgegeben“ gesetzt wurde, bleibt aufgegeben; wer schon „nicht angetreten“ war, bleibt es', () => {
    const app = neu({ mode: 'race', laps: 1, participants: VIER });
    app.dns('Dana', true);
    app.start(T0);
    app.finish('Anna', t('20:00'));
    app.setDnf('Cleo', true);
    expect(app.withoutCapture()).toEqual(['Ben']);
    app.beenden(t('30:00'));
    const S = app.standings();
    expect([S.by.Ben.status, S.by.Cleo.status, S.by.Dana.status]).toEqual(['dns', 'out', 'dns']);
  });

  it('feste Zeit: Mit Ablauf der Laufzeit gilt dasselbe', () => {
    const app = neu({ mode: 'race', wertungsart: 'zeit', dauerSec: 1800, participants: DREI });
    app.start(T0);
    app.finish('Anna', t('10:00'));
    app.finish('Anna', t('20:00'));
    app.finish('Ben', t('12:00'));
    app.beenden(t('30:00'));
    expect(app.ranks()).toEqual({ Anna: 1, Ben: 2, Cleo: null });
    expect(app.standings().by.Cleo.status).toBe('dns');
  });

  it('Pace Up, in der ersten Runde beendet: Wer in der entfallenden Runde schon erfasst war, ist angetreten', () => {
    const app = neu({ mode: 'pizza', laps: 3, participants: DREI });
    app.round(T0, { Anna: '10:00' });
    expect(app.withoutCapture()).toEqual(['Ben', 'Cleo']);
    app.beenden(t('12:00'));
    const S = app.standings();
    expect(S.by.Anna.status).toBe('ranked');
    expect([S.by.Ben.status, S.by.Cleo.status]).toEqual(['dns', 'dns']);
  });

  it('Pace Up, in der Pause beendet: Alle haben Zeiten, niemand wird „nicht angetreten“', () => {
    const app = neu({ mode: 'pizza', laps: 3, participants: DREI });
    app.round(T0, { Anna: '10:00', Ben: '11:00', Cleo: '12:00' });
    expect(app.withoutCapture()).toEqual([]);
    app.beenden(t('14:00'));
    expect(app.standings().rows.map((r: any) => r.status)).toEqual(['ranked', 'ranked', 'ranked']);
  });

  it('Pace Race: Die Regeln des Formats gehen vor – wer nicht ins Ziel kommt, scheidet aus', () => {
    const app = neu({ mode: 'pace', limitSec: 600, participants: DREI });
    app.round(T0, { Anna: '5:00' });
    expect(app.withoutCapture()).toEqual([]);
    app.beenden(t('6:00'));
    expect(app.standings().rows.map((r: any) => r.status)).not.toContain('dns');
  });

  it('vor dem Start gibt es niemanden „ohne Erfassung“', () => {
    expect(neu({ mode: 'race', laps: 1, participants: DREI }).withoutCapture()).toEqual([]);
  });

  it('Rennen, die vor 2.17 beendet wurden, bleiben, wie sie waren: Ohne das Kennzeichen wird niemand umgestuft', () => {
    const app = neu({ mode: 'race', laps: 1, participants: DREI });
    app.round(T0, { Anna: '20:00' });
    app.endRace();
    const S = app.standings();
    expect([S.by.Ben.status, S.by.Cleo.status]).toEqual(['ranked', 'ranked']);
    expect(app.ranks()).toEqual({ Anna: 1, Ben: null, Cleo: null });
  });

  it('nach dem Neuberechnen aus dem Protokoll derselbe Stand', () => {
    const app = neu({ mode: 'race', laps: 1, participants: VIER });
    app.round(T0, { Anna: '20:00', Ben: '21:00' });
    app.beenden(t('30:00'));
    const vorher = { stand: app.standings().rows, status: app.status() };
    app.replay();
    expect({ stand: app.standings().rows, status: app.status() }).toEqual(vorher);
  });

  describe('danach im Korrekturmodus', () => {
    const beendet = () => {
      const app = neu({ mode: 'race', laps: 1, participants: VIER });
      app.round(T0, { Anna: '20:00', Ben: '21:00' });
      app.beenden(t('30:00'));
      return app;
    };

    it('„Doch angetreten“: Die Person steht wieder ohne Zeit in der Wertung, eine Zielzeit lässt sich nachtragen', () => {
      const app = beendet();
      expect(app.dns('Cleo', false)).toMatchObject({ ok: true });
      expect(app.standings().by.Cleo).toMatchObject({ status: 'ranked', rank: null, done: 0 });
      expect(app.status().phase).toBe('finished');
      expect(app.setLapTime('Cleo', 1, '20:30')).toEqual({ ok: true });
      expect(app.ranks()).toEqual({ Anna: 1, Cleo: 2, Ben: 3, Dana: null });
    });

    it('der Status lässt sich in „aufgegeben“ ändern und wieder zurück', () => {
      const app = beendet();
      app.dns('Cleo', false);
      expect(app.setDnf('Cleo', true)).toMatchObject({ ok: true });
      expect(app.standings().by.Cleo.status).toBe('out');
      expect(app.canUndoDnf('Cleo')).toBe(true);
      expect(app.setDnf('Cleo', false)).toMatchObject({ ok: true });
      expect(app.dns('Cleo', true)).toEqual({ ok: true });
      expect(app.standings().by.Cleo.status).toBe('dns');
    });

    it('wer Runden hat, bleibt nach dem Ende, wie er ist: keine Aufgabe mehr, kein „nicht angetreten“', () => {
      const app = beendet();
      expect(app.setDnf('Anna', true)).toEqual({ ok: false, grund: 'beendet' });
      expect(app.dns('Anna', true)).toEqual({ ok: false, grund: 'schon-erfasst' });
    });

    it('sind alle von selbst im Ziel (kein Beenden von Hand), bleibt „nicht angetreten“ nach dem Ende gesperrt wie bisher', () => {
      const app = neu({ mode: 'race', laps: 1, participants: DREI });
      app.dns('Cleo', true);
      app.round(T0, { Anna: '20:00', Ben: '21:00' });
      expect(app.dns('Cleo', false)).toEqual({ ok: false, grund: 'beendet' });
    });

    it('Pace Up: „Doch angetreten“ nach dem Beenden – die Person steht außer Wertung, eine Aufgabe gibt es nicht mehr', () => {
      const app = neu({ mode: 'pizza', laps: 3, participants: DREI });
      app.round(T0, { Anna: '10:00', Ben: '11:00' });
      app.dns('Cleo', true, t('12:00'));
      app.beenden(t('14:00'));
      expect(app.dns('Cleo', false)).toMatchObject({ ok: true });
      expect(app.standings().by.Cleo).toMatchObject({ status: 'aw', rank: null });
      expect(app.setDnf('Cleo', true)).toEqual({ ok: false, grund: 'beendet' });
    });
  });
});
