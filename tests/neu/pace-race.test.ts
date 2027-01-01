/*
  Pace Race als eigenes Format der neuen App (Teilpaket 2.8, design/AENDERUNGEN.md „Pace Race für die Beta“)
  Die Regeln von App 2.1 stehen in tests/pace-race.test.js und laufen für beide Apps. Hier: was die neue App
  bewusst anders macht (docs/05, „Entscheidungen vom 05.12.2026“) und was nur sie hat.
    1. Wertung nur nach der Rundenzahl; wer als Letzte oder Letzter übrig bleibt, gewinnt allein
    2. die nächste Runde startet nur von Hand
    3. Nachmelden nur bis zum Start der ersten Runde
*/
import { describe, it, expect } from 'vitest';
import { openApp } from '../treiber/neu';
import { T0, t } from '../hilfen/zeit.js';
import { abstandZumLimit, kachelStand, kopfZeile, limitTeile, limitText, paceRacePause } from '../../app/src/app/rennanzeige';
import type { RennenSicht } from '../../app/src/app/useRennen';
import { streckeText } from '../../app/src/app/uebersicht';
import { ausfuehren, fmtLimit, fmtPace, FORMATE, limitFuer, mitAusscheiden, nachmeldenMoeglich, standardRegeln, status, wertung, zustand } from '../../app/src/rennlogik';
import type { Rennen } from '../../app/src/rennlogik';

type Opt = Parameters<ReturnType<typeof openApp>['setup']>[0];
const neu = (o: Opt = {}) => openApp().setup({ mode: 'pace', limitSec: 480, limitStep: 30, distanceKm: 1, scansperre: false, nachfrage: false, participants: ['Anna', 'Ben', 'Cleo', 'Dana'], ...o });

describe('Pace Race · eigenes Format', () => {
  it('Voreinstellungen: 8:00 in Runde 1, jede Runde 30 s kürzer, Start von Hand', () => {
    expect(standardRegeln('pace-race')).toMatchObject({ format: 'pace-race', limitSek: 480, limitSchritt: 30, autoStart: false });
    // die anderen Formate bleiben, wie sie waren
    expect(standardRegeln('pace-up')).toMatchObject({ limitSek: 900, limitSchritt: 0, autoStart: true, runden: 5 });
    expect(standardRegeln('klassisch')).toMatchObject({ limitSek: 900, limitSchritt: 0, autoStart: true, wertungsart: 'strecke' });
  });

  it('nutzt denselben Baustein wie Last One Standing; beide scheiden über das Limit aus', () => {
    expect(FORMATE['pace-race']).toBe(FORMATE['last-one-standing']);
    expect((['pace-race', 'last-one-standing', 'pace-up', 'klassisch'] as const).map(mitAusscheiden)).toEqual([true, true, false, false]);
  });

  it('der Treiber legt für „Pace Race“ das eigene Format an; die Ergebnisliste nennt es beim Namen', () => {
    const app = neu();
    expect(app.rennen.regeln).toMatchObject({ format: 'pace-race', autoStart: false, limitSchritt: 30 });
    app.round(T0, { Anna: '7:00', Ben: '7:30', Cleo: '7:40', Dana: '7:50' });
    expect(app.tabelle()[0]![0]).toContain('Pace Race');
  });
});

describe('Pace Race · Limit und nötiges Tempo', () => {
  const regeln = { ...standardRegeln('pace-race'), rundenKm: 1.2, limitSek: 480, limitSchritt: 30 };

  it('Limit ohne führende Null, lange Limits mit Stunden', () => {
    expect([480, 90, 60, 3750].map(s => fmtLimit(s))).toEqual(['8:00', '1:30', '1:00', '1:02:30']);
  });

  it('das Tempo kommt aus Limit und Rundenlänge: 6:00 auf 1,2 km sind 5:00 min/km', () => {
    expect(limitFuer(regeln, 4)).toBe(360);
    expect(fmtPace(360, 1.2)).toBe('5:00');
    expect(limitText(regeln, 360)).toBe('Limit 6:00 · 5:00 min/km');
    expect(limitText(regeln, 330, true)).toBe('Limit 5:30 · schneller als 4:35 min/km');
  });

  it('ohne Rundenlänge steht nur das Limit da, kein erfundenes Tempo', () => {
    expect(limitText({ ...regeln, rundenKm: 0 }, 360)).toBe('Limit 6:00');
  });

  it('nie kürzer als 1:00: Danach bleiben Limit und Tempo gleich', () => {
    const kurz = { ...regeln, limitSek: 120, limitSchritt: 30, rundenKm: 0.4 };
    expect([0, 1, 2, 3, 9].map(r => fmtLimit(limitFuer(kurz, r)))).toEqual(['2:00', '1:30', '1:00', '1:00', '1:00']);
    expect(fmtPace(limitFuer(kurz, 9), 0.4)).toBe('2:30');
  });

  it('Zeile über der Uhr und Strecke in einer Zeile: Die Rundenzahl steht nicht fest', () => {
    expect(kopfZeile(regeln, 4)).toBe('Pace Race · Runde 5 · 1,2 km');
    expect(kopfZeile(regeln)).toBe('Pace Race · Runden à 1,2 km');
    expect(streckeText(regeln)).toBe('Runden à 1,2 km');
    expect(streckeText({ ...regeln, rundenKm: 0 })).toBe('');
  });
});

describe('Pace Race · Abweichung 1: Wertung nur nach der Rundenzahl', () => {
  it('gleiche Rundenzahl ist derselbe Platz, egal wie schnell; wer als Letzte übrig bleibt, gewinnt allein', () => {
    const app = neu();
    app.round(T0, { Anna: '7:00', Ben: '7:10', Cleo: '7:20', Dana: '7:59' });          // Limit 8:00: alle weiter
    app.round(t('10:00'), { Anna: '7:00', Ben: '7:29', Cleo: '7:30' }, );               // Limit 7:30: Dana kommt nicht mehr
    app.closeRound(t('17:30'));
    app.round(t('20:00'), { Anna: '6:50' });                                             // Limit 7:00: Ben und Cleo schaffen es nicht
    app.closeRound(t('27:00'));
    expect(app.status().phase).toBe('finished');
    const by = app.standings().by;
    expect(by.Anna).toMatchObject({ rank: 1, done: 3 });
    // Ben war in Runde 1 und 2 schneller als Cleo: trotzdem derselbe Platz
    expect(by.Ben).toMatchObject({ rank: 2, done: 2 });
    expect(by.Cleo).toMatchObject({ rank: 2, done: 2 });
    expect(by.Dana).toMatchObject({ rank: 4, done: 1 });
  });

  it('scheiden die letzten Verbliebenen in derselben Runde aus, teilen sie sich Platz 1', () => {
    const app = neu({ participants: ['Anna', 'Ben', 'Cleo'] });
    app.round(T0, { Anna: '7:00', Ben: '7:10' });
    app.closeRound(t('8:00'));
    app.start(t('10:00'));
    app.closeRound(t('17:30'));                                                          // niemand zurück
    expect(app.status().phase).toBe('finished');
    const by = app.standings().by;
    expect([by.Anna.rank, by.Ben.rank, by.Cleo.rank]).toEqual([1, 1, 3]);
  });

  it('mit „Plätze fortlaufend“ folgt auf zwei Zweite Platz 3', () => {
    const app = neu({ gleichstand: 'fortlaufend' });
    app.round(T0, { Anna: '7:00', Ben: '7:10', Cleo: '7:20', Dana: '7:59' });
    app.round(t('10:00'), { Anna: '7:00', Ben: '7:29', Cleo: '7:30' });
    app.closeRound(t('17:30'));
    app.round(t('20:00'), { Anna: '6:50' });
    app.closeRound(t('27:00'));
    const by = app.standings().by;
    expect([by.Anna.rank, by.Ben.rank, by.Cleo.rank, by.Dana.rank]).toEqual([1, 2, 2, 3]);
  });
});

describe('Pace Race · Abweichung 2: Die nächste Runde startet nur von Hand', () => {
  it('nach dem Zielschluss ist Pause, ohne Zeitpunkt für einen automatischen Start; das nächste Limit steht fest', () => {
    const app = neu();
    app.round(T0, { Anna: '7:00', Ben: '7:10', Cleo: '7:20' });
    app.closeRound(t('8:00'));
    const st = status(app.rennen);
    expect(st).toMatchObject({ phase: 'pause', naechste: 1, naechstesLimit: 450, naechsterStartUm: null });
    // auch lange nach dem Zielschluss startet nichts von allein
    expect(status(app.rennen).phase).toBe('pause');
    app.start(t('30:00'));
    expect(status(app.rennen)).toMatchObject({ phase: 'laeuft', runde: 1, limit: 450, zielschlussUm: t('30:00') + 450_000 });
  });

  it('auch während der Runde ist kein nächster Start angesetzt', () => {
    const app = neu();
    app.start(T0);
    expect(status(app.rennen)).toMatchObject({ phase: 'laeuft', naechsterStartUm: null, zielschlussUm: T0 + 480_000 });
  });
});

describe('Pace Race · Abweichung 3: Nachmelden nur bis zum ersten Start', () => {
  it('vor dem Start möglich, danach gesperrt – auch in der Pause', () => {
    const app = neu();
    expect(app.canLateEntry()).toEqual({ ok: true });
    expect(app.lateEntry('Emil', T0 - 60_000)).toMatchObject({ ok: true, round: 1 });
    app.start(T0);
    expect(nachmeldenMoeglich(app.rennen)).toMatchObject({ ok: false, grund: 'zu-spaet' });
    expect(app.lateEntry('Fritz', t('1:00'))).toMatchObject({ ok: false });
    app.finish('Anna', t('7:00'));
    app.finish('Ben', t('7:10'));
    app.closeRound(t('8:00'));
    expect(status(app.rennen).phase).toBe('pause');
    expect(nachmeldenMoeglich(app.rennen)).toMatchObject({ ok: false, grund: 'zu-spaet' });
    expect(app.rennen.teilnehmer.map(p => p.name)).not.toContain('Fritz');
  });
});

/* ---------- Teil 2: Race Control ---------- */

type App = ReturnType<typeof openApp>;
/** Die Sicht der Rennansichten auf ein Rennen des Test-Treibers. */
const sichtVon = (rennen: Rennen): RennenSicht => ({ id: 'x', rennen, z: zustand(rennen), st: { ...status(rennen), offen: zustand(rennen).erfassungen.filter(e => e.zustand === 'offen') }, W: wertung(rennen) }) as unknown as RennenSicht;
const sicht = (app: App) => sichtVon(app.rennen);
const kachel = (app: App, name: string) => { const s = sicht(app); return kachelStand(s, s.rennen.teilnehmer.find(p => p.name === name)!); };

describe('Pace Race · Kacheln in Race Control', () => {
  it('Abstand zum Limit: Minus heißt unter dem Limit, Plus darüber', () => {
    expect(abstandZumLimit(287, 360)).toBe('−1:13');
    expect(abstandZumLimit(374, 360)).toBe('+0:14');
    expect(abstandZumLimit(360, 360)).toBe('±0:00');
    expect(abstandZumLimit(355, 360)).toBe('−0:05');
  });

  it('Limit in Teilen, damit die Zahl hervorgehoben werden kann', () => {
    const regeln = { ...standardRegeln('pace-race'), rundenKm: 1.2 };
    expect(limitTeile(regeln, 360)).toEqual({ vor: 'Limit ', limit: '6:00', nach: ' · 5:00 min/km' });
    expect(limitTeile(regeln, 330, true)).toEqual({ vor: 'Limit ', limit: '5:30', nach: ' · schneller als 4:35 min/km' });
    expect(limitTeile({ ...regeln, rundenKm: 0 }, 360)).toEqual({ vor: 'Limit ', limit: '6:00', nach: '' });
    const t1 = limitTeile(regeln, 360), t2 = limitTeile(regeln, 330, true);
    expect(t1.vor + t1.limit + t1.nach).toBe(limitText(regeln, 360));
    expect(t2.vor + t2.limit + t2.nach).toBe(limitText(regeln, 330, true));
  });

  it('Runde läuft: „unterwegs“, im Ziel mit Zeit und Abstand zum Limit', () => {
    const app = neu();
    app.start(T0);
    expect(kachel(app, 'Anna')).toMatchObject({ art: 'unterwegs', text: 'unterwegs' });
    app.finish('Anna', t('4:47'));
    expect(kachel(app, 'Anna')).toMatchObject({ art: 'im-ziel', text: '✓ 04:47 · −3:13' });
    app.finish('Ben', t('8:00')); // genau im Limit zählt noch
    expect(kachel(app, 'Ben')).toMatchObject({ art: 'im-ziel', text: '✓ 08:00 · ±0:00' });
  });

  it('Runde abgeschlossen: „weiter · n Runden“; wer gerade ausgeschieden ist, ist eine Pause lang hervorgehoben', () => {
    const app = neu();
    app.round(T0, { Anna: '5:00', Ben: '6:00', Cleo: '7:00' });
    expect(app.closeRound(t('8:00'))).toBe(true); // Dana war nicht zurück
    expect(app.status().phase).toBe('break');
    expect(kachel(app, 'Anna')).toMatchObject({ art: 'weiter', text: 'weiter · 1 Runde' });
    expect(kachel(app, 'Dana')).toMatchObject({ art: 'raus', text: 'raus in Runde 1', frisch: true });
    // in der nächsten Runde ist Dana nicht mehr hervorgehoben
    app.start(t('10:00'));
    expect(kachel(app, 'Dana')).toMatchObject({ art: 'raus', text: 'raus in Runde 1', frisch: false });
    expect(kachel(app, 'Anna')).toMatchObject({ art: 'unterwegs' });
    // Aufgabe während der Runde: „aufgegeben“
    app.setDnf('Cleo', true);
    expect(kachel(app, 'Cleo')).toMatchObject({ art: 'raus', text: 'aufgegeben' });
    app.finish('Anna', t('15:00'));
    app.finish('Ben', t('16:00'));
    expect(app.status().phase).toBe('break'); // alle Verbliebenen zurück: sofort abgeschlossen
    expect(kachel(app, 'Anna')).toMatchObject({ art: 'weiter', text: 'weiter · 2 Runden' });
    expect(kachel(app, 'Cleo')).toMatchObject({ art: 'raus', text: 'aufgegeben', frisch: true });
    expect(kachel(app, 'Dana')).toMatchObject({ frisch: false });
    // nach dem Rennende (nur Anna schafft Runde 3) steht bei der Siegerin die Rundenzahl
    app.round(t('20:00'), { Anna: '5:00' });
    app.closeRound(t('27:00'));
    expect(app.status().phase).toBe('finished');
    expect(kachel(app, 'Anna')).toMatchObject({ art: 'weiter', text: '3 Runden' });
    expect(kachel(app, 'Ben')).toMatchObject({ art: 'raus', text: 'raus in Runde 3', frisch: false });
  });
});

describe('Pace Race · Runde abgeschlossen', () => {
  it('nennt, wie viele weiter sind, wer nicht zurück war und seit wann die Pause läuft (ab dem Zielschluss)', () => {
    const app = neu();
    app.round(T0, { Anna: '5:00', Ben: '6:00' });
    expect(paceRacePause(sicht(app))).toBeNull(); // die Runde läuft noch
    app.closeRound(t('8:00'));
    expect(paceRacePause(sicht(app))).toEqual({ runde: 0, weiter: 2, raus: 2, nichtZurueck: ['Cleo', 'Dana'], aufgegeben: [], seit: t('8:00') });
  });

  it('sind alle vor dem Zielschluss zurück, läuft die Pause ab dem letzten Zieleinlauf', () => {
    const app = neu();
    app.round(T0, { Anna: '5:00', Ben: '6:00', Cleo: '6:30', Dana: '7:10' });
    expect(paceRacePause(sicht(app))).toEqual({ runde: 0, weiter: 4, raus: 0, nichtZurueck: [], aufgegeben: [], seit: t('7:10') });
  });

  it('wer aufgibt, zählt zu den Ausgeschiedenen – auch nach dem eigenen Zieleinlauf', () => {
    const app = neu();
    app.start(T0);
    app.setDnf('Dana', true);                 // gibt in der Runde auf
    app.finish('Anna', t('5:00'));
    app.finish('Ben', t('6:00'));
    app.finish('Cleo', t('7:00'));
    app.setDnf('Cleo', true);                 // hört nach der Runde auf
    expect(paceRacePause(sicht(app))).toMatchObject({ weiter: 2, raus: 2, nichtZurueck: [], aufgegeben: ['Cleo', 'Dana'] });
  });

  it('der Zielschluss vor Ablauf des Limits wird abgelehnt; danach schließt er die Runde zum Zeitpunkt des Limits', () => {
    const app = neu();
    app.round(T0, { Anna: '5:00' });
    expect(app.closeRound(t('7:59'))).toBe(false);
    expect(app.status().phase).toBe('running');
    // die App bemerkt den Zielschluss erst später (Bildschirmsperre): Sie trägt den Zielschluss selbst ein
    const st = status(app.rennen);
    expect(st.zielschlussUm).toBe(t('8:00'));
    expect(app.closeRound(st.zielschlussUm!)).toBe(true);
    expect(paceRacePause(sicht(app))?.seit ?? status(app.rennen).zielschlussUm).toBe(t('8:00'));
  });
});

describe('Pace Race · Zielschluss und zurückgehaltene Erfassungen', () => {
  it('eine offene Erfassung hält den Zielschluss auf; bestätigt zählt sie mit ihrem Zeitpunkt', () => {
    const app = openApp().setup({ mode: 'pace', limitSec: 480, limitStep: 30, distanceKm: 1, participants: ['Anna', 'Ben'] });
    app.start(T0);
    let rennen = app.rennen;
    let n = 0;
    const tue = (k: Parameters<typeof ausfuehren>[1]) => { const a = ausfuehren(rennen, k, () => 'e' + n++); rennen = a.rennen; return a; };
    const anna = rennen.teilnehmer.find(p => p.name === 'Anna')!.id;
    const ben = rennen.teilnehmer.find(p => p.name === 'Ben')!.id;
    // Anna wird nach 60 s angetippt: ungewöhnlich schnell, die Erfassung bleibt offen
    const offen = tue({ art: 'erfassung', teilnehmer: anna, quelle: 'tippen', zeit: t('1:00') });
    expect(offen).toMatchObject({ ok: false, offen: true });
    expect(tue({ art: 'erfassung', teilnehmer: ben, quelle: 'tippen', zeit: t('5:00') }).ok).toBe(true);
    // Zielschluss erreicht, aber die Entscheidung steht aus: Die Runde bleibt offen
    expect(tue({ art: 'zielschluss', zeit: t('8:00'), quelle: 'automatik' })).toMatchObject({ ok: false, grund: 'offene-erfassungen' });
    expect(status(rennen).phase).toBe('laeuft');
    // „Trotzdem zählen“ lange nach dem Zielschluss: Es zählt der Zeitpunkt der Erfassung
    expect(tue({ art: 'entscheidung', erfassung: offen.eintrag!.id, ergebnis: 'bestaetigt', zeit: t('9:30') }).ok).toBe(true);
    expect(status(rennen).phase).toBe('pause'); // beide zurück: Die Runde ist abgeschlossen
    expect(kachelStand(sichtVon(rennen), rennen.teilnehmer[0]!)).toMatchObject({ art: 'weiter' });
    expect(wertung(rennen).zeilen.find(z => z.teilnehmer.id === anna)!.abschnitte[0]).toMatchObject({ sek: 60, imLimit: true });
  });
});
