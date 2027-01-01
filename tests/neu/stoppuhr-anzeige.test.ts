/*
  Stoppuhr (Teilpaket 3.5): was Race Control und der Korrekturmodus anzeigen (app/src/app/rennanzeige.ts).
  Die Regeln selbst prüft stoppuhr.test.ts. Vorlagen: design/paket3/freie-zeitmessung („live“).
*/
import { describe, it, expect } from 'vitest';
import { kachelStand, kopfZeile, korrekturStand, korrekturVerlauf, zuletztImZiel } from '../../app/src/app/rennanzeige';
import { urkunden } from '../../app/src/app/druck';
import { detail } from '../../app/src/app/ergebnis';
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
    karte: (wer: string) => detail(sicht(), id(wer))!,
    korrektur: (wer: string, runde: number, sek: number | null) => run({ art: 'zeit', teilnehmer: id(wer), runde, sek, zeit: t('20:00') }),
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

describe('Karte einer Person', () => {
  it('alle Zeiten mit Durchgang und Nummer, die Bestzeit markiert, darunter Anzahl, Beste und Durchschnitt', () => {
    const k = vorlage().karte('Noah');
    expect(k.stand).toBe('Stoppuhr · 3 Runden · 1,2 km · ohne Wertung'); // mit Länge (hier 400 m) steht die Distanz dabei
    expect(k.runden.map(r => [r.titel, r.zeit, r.pace, r.hinweis])).toEqual([
      ['D1 · Runde 1', '1:38', '4:05', ''],
      ['D1 · Runde 2', '1:40', '4:10', ''],
      ['D2 · Runde 1', '1:36', '4:00', 'Bestzeit']
    ]);
    expect(k.runden.map(r => r.kurz)).toEqual(['Runde 1', 'Runde 2', 'Runde 1']);
    expect(k.werte.map(w => [w.titel, w.wert])).toEqual([['Runden', '3'], ['Beste', '1:36'], ['Durchschnitt', '1:38']]);
    expect(k.eineStrecke).toBe(false);
  });
  it('mit nur einem Durchgang ohne „D1“; ohne Länge ohne Tempo; eine einzelne Zeit trägt keine Marke', () => {
    const u = uhr({ rundenKm: 0, einheit: 'bahnen' });
    u.start('0:00');
    u.tipp('Mia', '0:52');
    const k = u.karte('Mia');
    expect(k.stand).toBe('Stoppuhr · 1 Bahn · ohne Wertung');
    expect(k.runden.map(r => [r.titel, r.zeit, r.pace, r.hinweis])).toEqual([['Bahn 1', '0:52', '', '']]);
    expect(k.werte.map(w => [w.titel, w.wert])).toEqual([['Bahnen', '1'], ['Beste', '0:52'], ['Durchschnitt', '0:52']]);
  });
  it('bei gleicher Zeit trägt die frühere die Marke „Bestzeit“; ohne Zeit steht ein Strich', () => {
    const u = uhr();
    u.start('0:00');
    u.tipp('Mia', '1:30'); u.tipp('Mia', '3:00'); u.tipp('Mia', '4:45');
    expect(u.karte('Mia').runden.map(r => r.hinweis)).toEqual(['Bestzeit', '', '']);
    expect(u.karte('Lina').werte.map(w => w.wert)).toEqual(['0', '–', '–']);
    expect(u.karte('Lina').runden).toEqual([]);
  });
  it('nach einer Korrektur rechnen Bestzeit und Durchschnitt neu', () => {
    const u = vorlage();
    expect(u.korrektur('Noah', 1, 95).ok).toBe(true);
    const k = u.karte('Noah');
    expect(k.runden.map(r => [r.zeit, r.hinweis])).toEqual([['1:38', ''], ['1:35', 'Bestzeit'], ['1:36', '']]);
    expect(k.werte.map(w => w.wert)).toEqual(['3', '1:35', '1:36']);
  });
});

/* ---------- Einzeln gestartet (Teilpaket 3.5b): jeder Versuch mit eigenem Start und Stopp ---------- */

function einzeln(regeln: Partial<Regeln> = {}) {
  const u = uhr({ startart: 'einzeln', ...regeln });
  const id = (name: string) => u.sicht().rennen.teilnehmer.find(p => p.name === name)!.id;
  return {
    ...u,
    oeffnen: (zeit = '0:00') => u.run({ art: 'start', zeit: t(zeit) }),
    startet: (wer: string, zeit: string) => u.run({ art: 'start', teilnehmer: id(wer), zeit: t(zeit), quelle: 'tippen' })
  };
}

/** Mia: 0:12 (Start 0:10), dann wieder unterwegs seit 1:00. Noah: 0:11 (Start 0:13), steht am Start. Lina: noch ohne Zeit. */
function sprints() {
  const u = einzeln();
  u.oeffnen();
  u.startet('Mia', '0:10'); u.startet('Noah', '0:13');
  u.tipp('Mia', '0:22'); u.tipp('Noah', '0:24');
  u.startet('Mia', '1:00');
  return u;
}

describe('Einzeln gestartet: Kacheln, „Zuletzt“ und Verlauf', () => {
  it('die Zeile über dem Zeit-Kasten bleibt die der Stoppuhr', () => {
    expect(kopfZeile({ ...standardRegeln('stoppuhr'), rundenKm: 0.4, startart: 'einzeln' })).toBe('Stoppuhr · Runden à 400 m');
  });
  it('wer unterwegs ist, behält seine Zahlen; wer am Start steht, auch – ohne Zeit steht „am Start“', () => {
    const u = sprints();
    expect(u.kachel('Mia')).toMatchObject({ art: 'unterwegs', text: '1 Runde · zuletzt 0:12' });
    expect(u.kachel('Noah')).toMatchObject({ art: 'wartet', text: '1 Runde · zuletzt 0:11' });
    expect(u.kachel('Lina')).toMatchObject({ art: 'wartet', text: 'am Start' });
  });
  it('„Zuletzt“ zeigt die letzte Zeit nur, solange die Person wieder am Start steht – danach steht dort ihr neuer Start', () => {
    const u = sprints();
    expect(zuletztImZiel(u.sicht()).map(x => [x.name, x.zeit])).toEqual([['Noah', '0:11']]);
    u.tipp('Mia', '1:14');
    expect(zuletztImZiel(u.sicht()).map(x => [x.name, x.zeit])).toEqual([['Mia', '0:14'], ['Noah', '0:11']]);
  });
  it('der Verlauf nennt jede Zeit mit dem Moment ihres Stopps, neueste zuerst – eine gemeinsame Uhr gibt es nicht', () => {
    const u = sprints();
    u.tipp('Mia', '1:14');
    expect(korrekturVerlauf(u.sicht()).map(x => [x.teilnehmer.name, x.art, x.sek, x.zeitpunkt, x.rennzeit])).toEqual([
      ['Mia', 'einlauf', 14, t('1:14'), undefined],
      ['Noah', 'einlauf', 11, t('0:24'), undefined],
      ['Mia', 'einlauf', 12, t('0:22'), undefined]
    ]);
  });
  it('ein Doppeltipp beim Stoppen steht im Verlauf, startet aber keinen neuen Versuch', () => {
    const u = sprints();
    u.tipp('Mia', '1:14');
    expect(u.startet('Mia', '1:15')).toMatchObject({ ok: false, grund: 'doppelt' });
    expect(u.kachel('Mia').art).toBe('wartet');
    expect(korrekturVerlauf(u.sicht()).filter(x => x.art === 'einlauf')).toHaveLength(3);
  });
  it('Karte der Person: jede Zeit ohne Durchgang; läuft ein Versuch, steht sein Start dabei', () => {
    const u = sprints();
    const mia = u.karte('Mia');
    expect(mia.stand).toMatch(/^Stoppuhr · 1 Runde · 400 m · ohne Wertung · unterwegs seit \d\d:\d\d:\d\d$/);
    expect(mia.runden.map(r => [r.titel, r.zeit])).toEqual([['Runde 1', '0:12']]);
    expect(u.karte('Noah').stand).toBe('Stoppuhr · 1 Runde · 400 m · ohne Wertung');
    u.tipp('Mia', '1:14');
    expect(u.karte('Mia').runden.map(r => [r.titel, r.zeit, r.hinweis])).toEqual([['Runde 1', '0:12', 'Bestzeit'], ['Runde 2', '0:14', '']]);
  });
});

describe('Ohne Wertung', () => {
  it('keine Urkunden – auch nicht, wenn jemand die Adresse der Urkunden-Seite direkt öffnet', () => {
    const u = vorlage();
    u.run({ art: 'ende', zeit: t('15:00') });
    const s = { ...u.sicht(), daten: { event: { id: 'x', name: 'Bahntraining', datum: '2027-01-14', ort: 'Sportplatz', erstelltAm: 0, geaendertAm: 0 }, lauf: { id: 'l', eventId: 'x', regeln: u.sicht().rennen.regeln } } } as unknown as RennenSicht;
    expect(s.st.phase).toBe('beendet');
    expect(urkunden(s, false).liste).toEqual([]);
  });
});
