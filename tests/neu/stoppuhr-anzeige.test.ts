/*
  Stoppuhr (Teilpaket 3.5): was Race Control und der Korrekturmodus anzeigen (app/src/app/rennanzeige.ts).
  Die Regeln selbst prüft stoppuhr.test.ts. Vorlagen: design/paket3/freie-zeitmessung („live“).
*/
import { describe, it, expect } from 'vitest';
import { kachelStand, kopfZeile, korrekturStand, korrekturVerlauf, zuletztImZiel } from '../../app/src/app/rennanzeige';
import { streckeText } from '../../app/src/app/uebersicht';
import type { RennenSicht } from '../../app/src/app/useRennen';
import { ausfuehren, standardRegeln, status, wertung, zustand } from '../../app/src/rennlogik';
import type { Kommando, Regeln, Rennen, Teilnehmer } from '../../app/src/rennlogik';
import { t } from '../hilfen/zeit.js';

function uhr(regeln: Partial<Regeln> = {}) {
  const teilnehmer: Teilnehmer[] = ['Mia', 'Noah', 'Lina'].map((name, i) => ({ id: 'T' + (i + 1), name, startnummer: String(i + 1), kind: false }));
  let rennen: Rennen = { regeln: { ...standardRegeln('stoppuhr'), rundenKm: 0.4, ...regeln }, teilnehmer, protokoll: [] };
  let nr = 0;
  const run = (k: Kommando) => { const a = ausfuehren(rennen, k, () => 'E' + ++nr); rennen = a.rennen; return a; };
  const id = (name: string) => teilnehmer.find(p => p.name === name)!.id;
  const sicht = (): RennenSicht => ({ id: 'x', rennen, z: zustand(rennen), st: status(rennen), W: wertung(rennen) }) as unknown as RennenSicht;
  return {
    run, sicht,
    start: (zeit: string) => run({ art: 'start', zeit: t(zeit) }),
    tipp: (wer: string, zeit: string) => run({ art: 'erfassung', teilnehmer: id(wer), zeit: t(zeit), quelle: 'tippen' }),
    kachel: (wer: string) => { const s = sicht(); return kachelStand(s, s.rennen.teilnehmer.find(p => p.name === wer)!); },
    stand: (wer: string) => { const s = sicht(); return korrekturStand(s, s.rennen.teilnehmer.find(p => p.name === wer)!); }
  };
}

/** Noah: Durchgang 1 mit 1:38 und 1:40, Durchgang 2 (ab 10:00) mit 1:36; Mia: 1:55 im ersten Durchgang. */
function vorlage(regeln: Partial<Regeln> = {}) {
  const u = uhr(regeln);
  u.start('0:00');
  u.tipp('Noah', '1:38'); u.tipp('Mia', '1:55'); u.tipp('Noah', '3:18');
  u.start('10:00');
  u.tipp('Noah', '11:36');
  return u;
}

describe('Zeile über der Uhr', () => {
  it('nennt, was gezählt wird, und die Länge – auf dem Smartphone nur die Länge', () => {
    const regeln = { ...standardRegeln('stoppuhr'), rundenKm: 0.4 };
    expect(kopfZeile(regeln)).toBe('Stoppuhr · Runden à 400 m');
    expect(kopfZeile(regeln, undefined, true)).toBe('Stoppuhr · 400 m');
    expect(kopfZeile({ ...regeln, einheit: 'bahnen', rundenKm: 0.05 })).toBe('Stoppuhr · Bahnen à 50 m');
  });
  it('ohne Länge steht nur, was gezählt wird', () => {
    const regeln = standardRegeln('stoppuhr');
    expect(streckeText(regeln)).toBe('Runden');
    expect(kopfZeile({ ...regeln, einheit: 'zeiten' })).toBe('Stoppuhr · Zeiten');
    expect(kopfZeile(regeln, undefined, true)).toBe('Stoppuhr');
  });
});

describe('Kacheln', () => {
  it('nennen die Zahl der Zeiten und die letzte – über alle Durchgänge', () => {
    const u = vorlage();
    expect(u.kachel('Noah')).toEqual({ art: 'unterwegs', text: '3 Runden · zuletzt 1:36', kurz: '3 Runden · 1:36', knapp: '3 · 1:36', offen: false });
    expect(u.kachel('Mia')).toMatchObject({ art: 'unterwegs', text: '1 Runde · zuletzt 1:55', kurz: '1 Runde · 1:55' });
    expect(u.kachel('Lina')).toMatchObject({ art: 'unterwegs', text: '0 Runden', kurz: '0 Runden', knapp: '0' });
  });
  it('heißen so, wie beim Anlegen gewählt', () => {
    expect(vorlage({ einheit: 'bahnen' }).kachel('Noah').text).toBe('3 Bahnen · zuletzt 1:36');
    expect(vorlage({ einheit: 'zeiten' }).kachel('Mia').text).toBe('1 Zeit · zuletzt 1:55');
  });
  it('vor dem Start und nach dem Beenden steht dasselbe: Niemand ist „im Ziel“ oder „nicht angetreten“', () => {
    const u = uhr();
    expect(u.kachel('Mia')).toMatchObject({ art: 'unterwegs', text: '0 Runden' });
    const v = vorlage();
    v.run({ art: 'ende', nichtAngetreten: true, zeit: t('15:00') });
    expect(v.kachel('Noah')).toMatchObject({ art: 'unterwegs', text: '3 Runden · zuletzt 1:36' });
    expect(v.kachel('Lina')).toMatchObject({ art: 'unterwegs', text: '0 Runden' });
  });
  it('der Korrekturmodus zeigt denselben Stand', () => {
    const u = vorlage();
    expect(u.stand('Noah')).toEqual({ art: 'unterwegs', text: '3 Runden · zuletzt 1:36', karte: '3 Runden · zuletzt 1:36' });
  });
});

describe('„Zuletzt“', () => {
  it('zeigt je Person die letzte Zeit – die Zeit der Runde, nicht die Zeit seit dem ersten Start', () => {
    const u = vorlage();
    expect(zuletztImZiel(u.sicht()).map(x => [x.name, x.zeit])).toEqual([['Noah', '1:36'], ['Mia', '1:55']]);
  });
});

describe('Erfassungsverlauf im Korrekturmodus', () => {
  it('jede Zeit mit ihrer Rundenzeit und der Uhr ihres Durchgangs, neueste zuerst', () => {
    const u = vorlage();
    expect(korrekturVerlauf(u.sicht()).map(x => [x.teilnehmer.name, x.art, x.sek, x.rennzeit])).toEqual([
      ['Noah', 'einlauf', 96, 96],
      ['Noah', 'einlauf', 100, 198],
      ['Mia', 'einlauf', 115, 115],
      ['Noah', 'einlauf', 98, 98]
    ]);
  });
  it('eine doppelte Erfassung steht dabei: mit der Zeit, die sie gehabt hätte', () => {
    const u = vorlage();
    expect(u.tipp('Noah', '11:39').ok).toBe(false); // Doppelscanschutz: 5 Sekunden
    const doppelt = korrekturVerlauf(u.sicht())[0]!;
    expect([doppelt.teilnehmer.name, doppelt.art, doppelt.sek, doppelt.rennzeit]).toEqual(['Noah', 'erfassung', 3, 99]);
  });
});
