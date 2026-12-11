/*
  Leaderboard, Endergebnis, Siegerehrung und Läufer-Details (app/src/app/ergebnis.ts): Spalten je Wertungsart,
  vorläufige Plätze, Gleichstände auf dem Podest, Kids-Wertung, Präzisionswertung, Ziel-Leiste, Ergebnisbild.
  Zeiten, Strafen und Plätze kommen aus der Rennlogik; hier wird geprüft, was die Ansichten daraus zeigen.
*/
import { describe, it, expect } from 'vitest';
import { bildSeiten, detail, ehrung, fuerWertung, hatAlleRunden, karten, kurz, tabelle, wertungen, wertungMit, zielLeiste } from '../../app/src/app/ergebnis';
import type { Tabelle } from '../../app/src/app/ergebnis';
import type { RennenSicht } from '../../app/src/app/useRennen';
import { STANDARD_OPTIONEN } from '../../app/src/daten';
import type { Optionen } from '../../app/src/daten';
import { status, wertung, zustand } from '../../app/src/rennlogik';
import { openApp } from '../treiber/neu';
import { T0, t } from '../hilfen/zeit.js';

type App = ReturnType<typeof openApp>;
const sicht = (app: App, optionen: Partial<Optionen> = {}): RennenSicht => {
  const rennen = app.rennen;
  return { id: 'x', rennen, z: zustand(rennen), st: status(rennen), W: wertung(rennen), optionen: { ...STANDARD_OPTIONEN, ...optionen }, daten: { event: { name: 'Lauftreff-Abend' } } } as unknown as RennenSicht;
};
const neu = (o: Parameters<App['setup']>[0]) => openApp().setup({ scansperre: false, nachfrage: false, ...o });
/** dasselbe Rennen in einem Event mit Kids-Wertung, aus Sicht der Wertung „Kids“ */
const mitKids = (s: RennenSicht): RennenSicht => ({ ...s, daten: { event: { name: 'Lauftreff-Abend', wertungsgruppen: true } } }) as unknown as RennenSicht;
const kidsSicht = (s: RennenSicht): RennenSicht => fuerWertung(mitKids(s), wertungMit(mitKids(s), 'kids'));
/** Zeilen als Text: „Platz Name | Zelle | Zelle“ */
const text = (tab: Tabelle) => tab.zeilen.map(z => [`${z.platz} ${z.name}`, ...z.zellen.map(c => c.text)].join(' | '));
const titel = (tab: Tabelle) => tab.spalten.map(s => s.titel);
const MIN = 60_000;

describe('Zeiten in den Ergebnis-Ansichten', () => {
  it('ohne führende Null bei den Minuten', () => {
    expect([kurz(482), kurz(2395), kurz(3750), kurz(8), kurz(null)]).toEqual(['8:02', '39:55', '1:02:30', '0:08', '']);
  });
});

describe('Classic Race · Strecke', () => {
  const lauf = () => { const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', distanceKm: 5, participants: ['Anna', 'Ben', 'Cleo', 'Dana', 'Emil'] }); app.dns('Emil', true); return app; };

  it('vor dem Start: alle ohne Platz und ohne Zeit', () => {
    const tab = tabelle(sicht(lauf()));
    expect(tab.infoFett).toBe('Noch nicht gestartet');
    expect(titel(tab)).toEqual(['Zielzeit']);
    expect(text(tab).slice(0, 2)).toEqual(['– Anna | ', '– Ben | ']);
  });

  it('nur Platz, Name und Zielzeit; wer im Ziel ist, hat seinen endgültigen Platz – gleiche Zeit, gleicher Platz', () => {
    const app = lauf();
    app.start(T0);
    app.finish('Ben', t('21:48'));
    app.finish('Anna', t('23:05'));
    app.finish('Cleo', t('23:05.900'));
    const tab = tabelle(sicht(app));
    expect(tab.info).toBe('Classic Race · 5 km');
    expect(tab.infoFett).toBe('3 von 4 im Ziel');
    expect(text(tab)).toEqual(['1 Ben | 21:48', '2 Anna | 23:05', '2 Cleo | 23:05', '– Dana | unterwegs', '– Emil | nicht angetreten']);
    // Platz 1 bis 3 schon während des Rennens in Gold, Silber und Bronze; bei Gleichstand dieselbe Farbe (wie in App 2.1)
    expect(tab.zeilen.map(z => z.rang)).toEqual(['erster', 'zweiter', 'zweiter', 'ohne', 'ohne']);
    // nur die Platznummer ist farbig – die Zeile von Platz 1 wird nicht eingefärbt
    expect(tab.zeilen[0]).not.toHaveProperty('hervor');
    expect(tab.zeilen[4]!.matt).toBe(true);
  });

  it('nach dem Ende: Endstand; wer aufgegeben hat, steht ohne Platz da', () => {
    const app = lauf();
    app.start(T0);
    app.finish('Ben', t('21:48'));
    app.setDnf('Dana', true);
    app.endRace();
    const tab = tabelle(sicht(app));
    expect(tab.infoFett).toBe('Endstand');
    expect(text(tab)).toEqual(['1 Ben | 21:48', '– Anna | ', '– Cleo | ', '– Dana | aufgegeben', '– Emil | nicht angetreten']);
  });
});

describe('Classic Race · feste Rundenzahl', () => {
  it('Rundenzeiten, Rundenzahl und Gesamtzeit; wer noch läuft, hat einen vorläufigen Platz (~)', () => {
    const app = neu({ mode: 'race', laps: 3, wertungsart: 'runden', distanceKm: 0.4, participants: ['Anna', 'Ben', 'Cleo'] });
    app.start(T0);
    for (const [wer, zeit] of [['Anna', '2:00'], ['Ben', '2:10'], ['Anna', '4:05'], ['Ben', '4:30'], ['Anna', '6:01']] as const) app.finish(wer, t(zeit));
    const tab = tabelle(sicht(app));
    expect(titel(tab)).toEqual(['R1', 'R2', 'R3', 'Runden', 'Gesamt']);
    expect(tab.infoFett).toBe('Plätze mit ~ sind vorläufig');
    expect(text(tab)).toEqual(['1 Anna | 2:00 | 2:05 | 1:56 | ✓ Ziel | 6:01', '~2 Ben | 2:10 | 2:20 | unterwegs | 2/3 | 4:30', '– Cleo | unterwegs |  |  | 0/3 | ']);
    expect(tab.zeilen.map(z => z.rang)).toEqual(['erster', 'vorlaeufig', 'ohne']);
  });
});

describe('Classic Race · feste Zeit', () => {
  const lauf = () => {
    const app = neu({ mode: 'race', wertungsart: 'zeit', dauerSec: 1800, distanceKm: 0.4, participants: ['Anna', 'Ben', 'Cleo'] });
    app.start(T0);
    for (const [wer, zeit] of [['Anna', '2:00'], ['Ben', '2:10'], ['Cleo', '2:30'], ['Ben', '4:10'], ['Anna', '4:20']] as const) app.finish(wer, t(zeit));
    return app;
  };

  it('Rundenzahl, Distanz und Zeitpunkt der letzten gültigen Runde; alle Plätze sind bis zum Ende vorläufig', () => {
    const tab = tabelle(sicht(lauf()));
    expect(tab.info).toBe('Classic Race · 30 Minuten');
    expect(titel(tab)).toEqual(['Runden', 'Distanz', 'Letzte gültige Runde bei']);
    expect(text(tab)).toEqual(['~1 Ben | 2 | 800 m | 4:10', '~2 Anna | 2 | 800 m | 4:20', '~3 Cleo | 1 | 400 m | 2:30']);
  });

  it('nach dem Ablauf der Zeit: endgültige Plätze', () => {
    const app = lauf();
    app.endRace();
    expect(text(tabelle(sicht(app))).map(z => z.split(' | ')[0])).toEqual(['1 Ben', '2 Anna', '3 Cleo']);
  });

  it('Ziel-Leiste: alle, die noch erfasst werden können, in fester Reihenfolge nach Startnummer', () => {
    const app = lauf();
    expect(zielLeiste(sicht(app)).map(p => p.name)).toEqual(['Anna', 'Ben', 'Cleo']); // nicht nach Platz: kein Knopf springt
    app.setDnf('Ben', true);
    expect(zielLeiste(sicht(app)).map(p => p.name)).toEqual(['Anna', 'Cleo']);
    app.endRace();
    expect(zielLeiste(sicht(app))).toEqual([]);
  });
});

describe('Pace Up · während des Rennens', () => {
  /* Runde 1 und 2 abgeschlossen (Ben in Runde 2 nicht schneller: Strafe 11:40 − 11:30 = 0:10), Runde 3 läuft: Cleo ist schon im Ziel. */
  const lauf = () => {
    const app = neu({ mode: 'pizza', laps: 4, distanceKm: 2, participants: ['Anna', 'Ben', 'Cleo'] });
    app.round(T0, { Anna: '10:00', Ben: '11:00', Cleo: '12:00' });
    app.round(T0 + 20 * MIN, { Anna: '9:50', Ben: '11:30', Cleo: '11:40' });
    app.start(T0 + 40 * MIN);
    app.finish('Cleo', T0 + 40 * MIN + 9 * MIN);
    return app;
  };

  it('neben jeder Rundenzeit die Pace; ✓ schneller, ✗ nicht schneller; die laufende Runde ist gekennzeichnet', () => {
    const tab = tabelle(sicht(lauf()));
    expect(titel(tab)).toEqual(['Runde 1', 'Runde 2', 'Runde 3 · läuft', 'Strafen bisher', 'Gesamt']);
    expect(tab.info).toBe('Pace Up · Runde 3 von 4 · 2 km');
    expect(tab.zeilen.find(z => z.name === 'Ben')!.zellen.map(c => c.text)).toEqual(['11:00 / 5:30', '11:30 / 5:45 ✗', 'unterwegs', '+0:10', '22:40 +']);
    expect(tab.zeilen.find(z => z.name === 'Anna')!.zellen[1]).toEqual({ text: '9:50 / 4:55 ✓', art: 'gruen' });
  });

  it('vorläufige Plätze: Wer in der laufenden Runde schon im Ziel ist, steht vorn – mit ~ und vorläufiger Wertungszeit', () => {
    const tab = tabelle(sicht(lauf()));
    expect(tab.infoFett).toBe('Plätze mit ~ sind vorläufig');
    expect(text(tab).map(z => z.split(' | ')[0])).toEqual(['~1 Cleo', '~2 Anna', '~3 Ben']);
    expect(tab.zeilen[0]).toMatchObject({ rang: 'erster' });
    expect(tab.zeilen[0]!.zellen.at(-1)!.text).toBe('32:40'); // 12:00 + 11:40 + 9:00, Strafen der Runde folgen
    expect(tab.zeilen[1]!.zellen.at(-1)!.text).toBe('19:50 +');
  });

  it('gleiche vorläufige Wertungszeit = gleicher Platz', () => {
    const app = neu({ mode: 'pizza', laps: 3, participants: ['Anna', 'Ben', 'Cleo'] });
    app.round(T0, { Anna: '10:00', Ben: '10:00', Cleo: '12:00' });
    app.start(T0 + 20 * MIN);
    expect(text(tabelle(sicht(app))).map(z => z.split(' | ')[0])).toEqual(['~1 Anna', '~1 Ben', '~3 Cleo']);
  });

  it('ohne vorläufige Plätze: der zuletzt bestätigte Stand, die laufende Runde zählt noch nicht', () => {
    const tab = tabelle(sicht(lauf(), { vorlaeufig: false }));
    expect(tab.infoFett).toBe('Stand nach Runde 2');
    expect(text(tab).map(z => z.split(' | ')[0])).toEqual(['1 Anna', '2 Ben', '3 Cleo']);
    expect(tab.zeilen[2]!.zellen.at(-1)!.text).toBe('23:40');
    expect(tab.zeilen[2]!.zellen[2]!.text).toBe('9:00 / 4:30 ✓'); // die Zeit der laufenden Runde bleibt sichtbar
  });

  it('in der ersten Runde: Wer im Ziel ist, hat einen vorläufigen Platz, die anderen noch keinen', () => {
    const app = neu({ mode: 'pizza', laps: 3, participants: ['Anna', 'Ben'] });
    app.start(T0);
    app.finish('Ben', t('9:00'));
    expect(text(tabelle(sicht(app)))).toEqual(['~1 Ben | 9:00 / 4:17 | – | 9:00', '– Anna | unterwegs | – | ']);
  });

  it('in der Pause: bestätigter Stand ohne ~; außer Wertung und „läuft nicht mehr mit“ stehen ohne Platz dahinter', () => {
    const app = neu({ mode: 'pizza', laps: 4, participants: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    app.round(T0, { Anna: '10:00', Ben: '11:00', Cleo: '12:00', Dana: '12:30' });
    app.setDnf('Dana', true);
    app.lateEntry('Emil', T0 + 15 * MIN);
    app.round(T0 + 20 * MIN, { Anna: '9:50', Ben: '10:50', Cleo: '11:50', Emil: '9:00' });
    const tab = tabelle(sicht(app));
    expect(text(tab).map(z => z.split(' | ')[0])).toEqual(['1 Anna', '2 Ben', '3 Cleo', '– Emil', '– Dana']);
    expect(tab.zeilen.find(z => z.name === 'Emil')!.zellen.map(c => c.text)).toEqual(['setzt aus', '9:00 / 4:17', '–', 'außer Wertung']);
    expect(tab.zeilen.find(z => z.name === 'Dana')).toMatchObject({ matt: true });
  });
});

describe('Pace Up · Platzwechsel im Leaderboard (wie App 2.1)', () => {
  const lauf = () => {
    const app = neu({ mode: 'pizza', laps: 4, distanceKm: 1, participants: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    app.round(T0, { Anna: '5:00', Ben: '5:10', Cleo: '5:20', Dana: '5:30' });
    return app;
  };
  const pfeile = (tab: Tabelle) => Object.fromEntries(tab.zeilen.map(z => [z.name, z.wechsel ?? 0]));

  it('nach der ersten Runde noch keine Pfeile; Platz 1 bis 3 in Gold, Silber und Bronze', () => {
    const tab = tabelle(sicht(lauf()));
    expect(pfeile(tab)).toEqual({ Anna: 0, Ben: 0, Cleo: 0, Dana: 0 });
    expect(tab.zeilen.map(z => z.rang)).toEqual(['erster', 'zweiter', 'dritter', 'sonst']);
  });

  it('ab der zweiten abgeschlossenen Runde: Plätze gewonnen (+) oder verloren (−) gegenüber der Runde davor; ohne Änderung nichts', () => {
    const app = lauf();
    app.round(T0 + 20 * MIN, { Anna: '4:59', Ben: '5:30', Cleo: '4:20', Dana: '4:50' });
    const tab = tabelle(sicht(app));
    const plaetze = Object.fromEntries(tab.zeilen.map(z => [z.name, z.platz]));
    expect(plaetze).toEqual({ Cleo: '1', Anna: '2', Dana: '3', Ben: '4' });
    expect(pfeile(tab)).toEqual({ Cleo: 2, Anna: -1, Dana: 1, Ben: -2 });
  });

  it('verglichen wird nach abgeschlossenen Runden, nicht nach jedem Zieleinlauf: in der laufenden Runde bleiben die Pfeile stehen', () => {
    const app = lauf();
    app.round(T0 + 20 * MIN, { Anna: '4:59', Ben: '5:30', Cleo: '4:20', Dana: '4:50' });
    app.start(T0 + 40 * MIN);
    app.finish('Ben', T0 + 40 * MIN + t('4:00'));
    const vorlaeufig = tabelle(sicht(app, { vorlaeufig: true }));
    expect(vorlaeufig.zeilen[0]!.name).toBe('Ben'); // vorläufig vorn, der Pfeil zeigt trotzdem die letzte abgeschlossene Runde
    expect(pfeile(vorlaeufig)).toEqual({ Cleo: 2, Anna: -1, Dana: 1, Ben: -2 });
    expect(pfeile(tabelle(sicht(app, { vorlaeufig: false })))).toEqual({ Cleo: 2, Anna: -1, Dana: 1, Ben: -2 });
  });

  it('wer aufgibt, hat keinen Pfeil; nach dem Ende stehen keine Pfeile mehr', () => {
    const app = lauf();
    app.round(T0 + 20 * MIN, { Anna: '4:59', Ben: '5:30', Cleo: '4:20', Dana: '4:50' });
    app.setDnf('Ben', true);
    expect(pfeile(tabelle(sicht(app))).Ben).toBe(0);
    app.endRace();
    expect(Object.values(pfeile(tabelle(sicht(app)))).every(d => d === 0)).toBe(true);
    expect(Object.values(pfeile(tabelle(sicht(app), true))).every(d => d === 0)).toBe(true);
  });
});

describe('Pace Up · Endergebnis', () => {
  const lauf = (kid = false) => {
    const app = neu({ mode: 'pizza', laps: 3, distanceKm: 2, participants: ['Anna', 'Ben', 'Cleo', kid ? { name: 'Kim', kid: true } : 'Kim', kid ? { name: 'Lio', kid: true } : 'Lio'] as never });
    app.round(T0, { Anna: '10:00', Ben: '10:10', Cleo: '12:00', Kim: '13:00', Lio: '14:00' });
    app.round(T0 + 20 * MIN, { Anna: '9:50', Ben: '10:20', Cleo: '11:40', Kim: '12:50', Lio: '13:30' });
    app.round(T0 + 40 * MIN, { Anna: '9:40', Ben: '10:00', Cleo: '11:30', Kim: '12:40', Lio: '13:40' });
    return app;
  };

  it('Zeit, Strafe, Präzision und Wertung; die Präzision nur, wenn sie im Event eingeschaltet ist', () => {
    const tab = tabelle(sicht(lauf()));
    expect(titel(tab)).toEqual(['Zeit', 'Strafe', 'Präzision', 'Wertung']);
    expect(tab.info).toBe('Pace Up · 3 × 2 km');
    expect(tab.infoFett).toBe('Endstand nach 3 Runden');
    expect(text(tab)[0]).toBe('1 Anna | 29:30 | – | 0:20 | 29:30');
    // Ben war in Runde 2 nicht schneller: Strafe = langsamste Zeit der Runde (13:30) minus eigene Zeit (10:20)
    expect(text(tab)[1]).toBe('2 Ben | 30:30 | +3:10 | 0:10 | 33:40');
    // die Präzisionswertung ist immer dabei – auch bei Events von früher, in denen der Schalter aus war
    expect(titel(tabelle(sicht(lauf(), { praezision: false } as never)))).toEqual(['Zeit', 'Strafe', 'Präzision', 'Wertung']);
    expect(tab.fuss).toContain('Wertung = Laufzeit + Strafen.');
  });

  it('Sieg, Präzisionspreis und Kids-Wertung (dieselbe Logik wie die Gesamtwertung, Plätze unter den Kindern neu gezählt)', () => {
    const k = karten(sicht(lauf(true)));
    expect(k.sieg).toEqual({ namen: ['Anna'], text: '29:30 · keine Strafe · jede Runde schneller' });
    // Anna und Kim: beide ohne Regelverstoß und mit derselben Abweichung – geteilter Präzisionspreis
    expect(k.praezision).toEqual({ namen: ['Anna', 'Kim'], text: 'nur 20 s Abweichung zwischen erster und letzter Runde' });
    // Kids-Wertung: eine eigene Auswahl, dieselben Zeiten und Strafen, Plätze unter den Kindern neu gezählt
    const kids = kidsSicht(sicht(lauf(true)));
    expect(text(tabelle(kids))).toEqual(['1 Kim | 38:30 | – | 0:20 | 38:30', '2 Lio | 41:10 | – | 0:20 | 41:10']);
    expect(karten(kids).sieg).toEqual({ namen: ['Kim'], text: '38:30 · keine Strafe · jede Runde schneller' });
    expect(karten(sicht(lauf(true), { praezision: false } as never)).praezision).toEqual(k.praezision);
  });

  it('von Hand in Runde 1 beendet: keine Wertung, kein Sieg', () => {
    const app = neu({ mode: 'pizza', laps: 3, participants: ['Anna', 'Ben'] });
    app.start(T0);
    app.endRace();
    expect(karten(sicht(app)).sieg).toBeNull();
    expect(ehrung(sicht(app))).toMatchObject({ titel: 'Keine Wertung', stufen: [] });
  });
});

describe('Siegerehrung', () => {
  it('Podest für die Plätze 1 bis 3, dahinter „Weitere Plätze“', () => {
    const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', distanceKm: 5, participants: ['Anna', 'Ben', 'Cleo', 'Dana', 'Emil'] });
    app.start(T0);
    for (const [wer, zeit] of [['Ben', '21:48'], ['Anna', '22:31'], ['Dana', '23:05'], ['Cleo', '24:12'], ['Emil', '24:40']] as const) app.finish(wer, t(zeit));
    const e = ehrung(sicht(app));
    expect(e).toMatchObject({ kopf: 'Classic Race · Endstand', titel: 'Ben gewinnt!', zeile: '5 km · Zielzeit 21:48' });
    expect(e.stufen.map(st => `${st.platz}: ${st.personen.map(p => p.name).join('+')} ${st.gross}`)).toEqual(['1: Ben 21:48', '2: Anna 22:31', '3: Dana 23:05']);
    expect(e.weitere.map(w => `${w.platz} ${w.name} ${w.text}`)).toEqual(['4 Cleo 24:12', '5 Emil 24:40']);
  });

  it('Gleichstand: mehrere Personen auf einer Stufe, die Plätze laufen weiter wie in der Wertung (1, 2, 2, 4)', () => {
    const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', participants: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    app.start(T0);
    for (const [wer, zeit] of [['Ben', '21:48'], ['Anna', '23:05'], ['Dana', '23:05.400'], ['Cleo', '24:12']] as const) app.finish(wer, t(zeit));
    const e = ehrung(sicht(app));
    expect(e.stufen.map(st => `${st.platz}: ${st.personen.map(p => p.name).join('+')}${st.hinweis ? ' (' + st.hinweis + ')' : ''}`)).toEqual(['1: Ben', '2: Anna+Dana (geteilter Platz)']);
    expect(e.weitere.map(w => `${w.platz} ${w.name}`)).toEqual(['4 Cleo']);
  });

  it('geteilter erster Platz (1, 1, 3) – auch in der Kids-Wertung', () => {
    const app = neu({ mode: 'pizza', laps: 2, participants: ['Anna', 'Ben', { name: 'Kim', kid: true }, { name: 'Lio', kid: true }, 'Cleo'] as never });
    app.round(T0, { Anna: '10:00', Ben: '10:10', Kim: '13:00', Lio: '13:10', Cleo: '11:00' });
    app.round(T0 + 20 * MIN, { Anna: '9:50', Ben: '9:40', Kim: '12:50', Lio: '12:40', Cleo: '10:50' });
    const e = ehrung(sicht(app));
    expect(e.titel).toBe('Anna und Ben gewinnen!');
    expect(e.kopf).toBe('Pace Up · Endstand nach 2 Runden');
    expect(e.zeile).toBe('2 Runden · 4,2 km · Gesamtzeit 19:50 · keine Strafe');
    expect(e.stufen.map(st => `${st.platz}: ${st.personen.map(p => p.name).join('+')} ${st.gross}`)).toEqual(['1: Anna+Ben 19:50', '3: Cleo 21:50']);
    // dasselbe Podest für die Kids-Wertung: immer genau ein Podest, das der gewählten Wertung
    const kids = ehrung(kidsSicht(sicht(app)));
    expect(kids.titel).toBe('Kim und Lio gewinnen!');
    expect(kids.stufen.map(st => `${st.platz}: ${st.personen.map(p => p.name).join('+')} ${st.gross}`)).toEqual(['1: Kim+Lio 25:50']);
    expect(kids.weitere).toEqual([]);
  });

  it('feste Zeit: auf der Stufe steht die Rundenzahl, darunter Distanz und letzter Zieldurchlauf', () => {
    const app = neu({ mode: 'race', wertungsart: 'zeit', dauerSec: 600, distanceKm: 0.4, participants: ['Anna', 'Ben'] });
    app.start(T0);
    for (const [wer, zeit] of [['Anna', '2:00'], ['Ben', '2:10'], ['Anna', '4:20']] as const) app.finish(wer, t(zeit));
    app.endRace();
    const e = ehrung(sicht(app));
    expect(e.stufen[0]).toEqual({ platz: 1, personen: [{ name: 'Anna', text: 'letzte Runde bei 4:20' }], gross: '2', einheit: 'Runden', hinweis: '800 m' });
    expect(e.stufen[1]).toMatchObject({ gross: '1', einheit: 'Runde' });
  });
});

describe('Auswahl der Wertung (Teilpaket 2.17 Nr. 10)', () => {
  const lauf = () => {
    const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', distanceKm: 5, participants: ['Anna', { name: 'Kim', kid: true }, 'Ben', { name: 'Lio', kid: true }, { name: 'Mia', kid: true }] as never });
    app.start(T0);
    for (const [wer, zeit] of [['Anna', '21:00'], ['Kim', '24:00'], ['Ben', '25:00'], ['Lio', '27:00']] as const) app.finish(wer, t(zeit));
    return app;
  };

  it('ohne Kids-Wertung gibt es nur „Gesamt“ – mit ihr „Gesamt · Kids“, voreingestellt „Gesamt“', () => {
    const s = sicht(lauf());
    expect(wertungen(s).map(w => w.name)).toEqual(['Gesamt']);
    expect(wertungen(mitKids(s)).map(w => w.name)).toEqual(['Gesamt', 'Kids']);
    expect(wertungMit(mitKids(s), undefined).id).toBe('gesamt');
    expect(wertungMit(mitKids(s), 'gibt-es-nicht').id).toBe('gesamt');
    expect(wertungMit(s, 'kids').id).toBe('gesamt'); // ohne Kids-Wertung im Event
    // „Gesamt“ ist das Rennen selbst, unverändert
    expect(fuerWertung(s, wertungMit(s, 'gesamt'))).toBe(s);
  });

  it('im Rennen: Die Tabelle zeigt nur die Kinder, mit ihren Plätzen unter den Kindern', () => {
    const s = sicht(lauf());
    expect(text(tabelle(s))).toEqual(['1 Anna | 21:00', '2 Kim | 24:00', '3 Ben | 25:00', '4 Lio | 27:00', '– Mia | unterwegs']);
    expect(text(tabelle(kidsSicht(s)))).toEqual(['1 Kim | 24:00', '2 Lio | 27:00', '– Mia | unterwegs']);
    // das Fenster zur Person nennt den Platz der gezeigten Wertung
    const kim = s.rennen.teilnehmer.find(p => p.name === 'Kim')!.id;
    expect(detail(s, kim)!.stand).toBe('Platz 2 · im Ziel');
    expect(detail(kidsSicht(s), kim)!.stand).toBe('Platz 1 · im Ziel');
  });

  it('nach dem Ende: Podest, weitere Plätze und Ergebnisbild gehören zur gewählten Wertung', () => {
    const app = lauf();
    app.finish('Mia', t('29:00'));
    const s = sicht(app);
    const kids = kidsSicht(s);
    expect(ehrung(s).stufen.map(st => `${st.platz}: ${st.personen[0]!.name}`)).toEqual(['1: Anna', '2: Kim', '3: Ben']);
    expect(ehrung(kids)).toMatchObject({ titel: 'Kim gewinnt!', zeile: '5 km · Zielzeit 24:00' });
    expect(ehrung(kids).stufen.map(st => `${st.platz}: ${st.personen[0]!.name} ${st.gross}`)).toEqual(['1: Kim 24:00', '2: Lio 27:00', '3: Mia 29:00']);
    const [bild] = bildSeiten(kids, '16. Januar 2027', 'Kids');
    expect(bild!.stand).toBe('Endstand · Kids');
    expect(bild!.zeilen.map(z => `${z.platz} ${z.name} ${z.text}`)).toEqual(['1 Kim 24:00', '2 Lio 27:00', '3 Mia 29:00']);
    expect(bildSeiten(s, '')[0]!.stand).toBe('Endstand');
  });

  it('Pace Up: Platzwechsel und Präzision rechnen in der Kids-Wertung nur unter den Kindern', () => {
    const app = neu({ mode: 'pizza', laps: 3, distanceKm: 1, participants: ['Anna', { name: 'Kim', kid: true }, { name: 'Lio', kid: true }] as never });
    app.round(T0, { Kim: '5:00', Anna: '6:00', Lio: '7:00' });
    app.round(T0 + 20 * MIN, { Kim: '4:50', Anna: '5:50', Lio: '4:00' });
    // Gesamt: Lio hat Anna in Runde 2 überholt (von Platz 3 auf 2) …
    expect(tabelle(sicht(app)).zeilen.map(z => `${z.platz} ${z.name} ${z.wechsel ?? 0}`)).toEqual(['1 Kim 0', '2 Lio 1', '3 Anna -1']);
    // … unter den Kindern hat sich nichts verschoben
    expect(tabelle(kidsSicht(sicht(app))).zeilen.map(z => `${z.platz} ${z.name} ${z.wechsel ?? 0}`)).toEqual(['1 Kim 0', '2 Lio 0']);
  });
});

describe('Läufer-Details', () => {
  it('Pace Up: bestätigte Runden mit Vergleich und Strafe, die laufende Runde ist als vorläufig gekennzeichnet', () => {
    const app = neu({ mode: 'pizza', laps: 4, distanceKm: 2, participants: ['Anna', 'Ben', 'Cleo'] });
    app.round(T0, { Anna: '10:00', Ben: '11:00', Cleo: '12:00' });
    app.round(T0 + 20 * MIN, { Anna: '9:50', Ben: '11:30', Cleo: '11:40' });
    app.start(T0 + 40 * MIN);
    app.finish('Ben', T0 + 40 * MIN + 10 * MIN);
    const d = detail(sicht(app), app.id('Ben'))!;
    expect(d.stand).toBe('Vorläufig Platz 1 · im Rennen');
    expect(d.runden).toEqual([
      { runde: 1, zeit: '11:00', pace: '5:30', hinweis: 'Ausgangsrunde', art: 'neutral', sek: 660 },
      { runde: 2, zeit: '11:30', pace: '5:45', hinweis: '✗ nicht schneller · +0:10 Strafe', art: 'rot', sek: 690 },
      { runde: 3, zeit: '10:00', pace: '5:00', hinweis: 'vorläufig · noch nicht bestätigt', art: 'neutral', sek: 600 }
    ]);
    expect(d.werte).toEqual([{ titel: 'Runden', wert: '2' }, { titel: 'Gesamt', wert: '22:40' }, { titel: 'Strafen', wert: '+0:10' }]);
    expect(d.letzte).toEqual({ runde: 2, sek: 600 });
    expect(detail(sicht(app), app.id('Anna'))!.runden.at(-1)).toMatchObject({ zeit: '–', hinweis: 'unterwegs' });
  });

  it('Classic Race: Rundenzeiten mit Zwischenzeit, schnellste Runde; geteilter Platz wird genannt', () => {
    const app = neu({ mode: 'race', laps: 2, wertungsart: 'runden', distanceKm: 1, participants: ['Anna', 'Ben', 'Cleo'] });
    app.start(T0);
    for (const [wer, zeit] of [['Anna', '4:00'], ['Ben', '4:10'], ['Anna', '8:20'], ['Ben', '8:20.500']] as const) app.finish(wer, t(zeit));
    const d = detail(sicht(app), app.id('Ben'))!;
    expect(d.stand).toBe('Platz 1 (geteilt) · im Ziel');
    expect(d.runden.map(r => `${r.zeit} ${r.pace} ${r.hinweis}`)).toEqual(['4:10 4:10 nach 4:10', '4:10 4:10 nach 8:20']);
    expect(d.werte[2]).toEqual({ titel: 'Schnellste Runde', wert: '4:10' });
    expect(detail(sicht(app), app.id('Cleo'))).toMatchObject({ stand: 'Noch ohne Platz · unterwegs', runden: [], letzte: null });
    expect(detail(sicht(app), 'gibt-es-nicht')).toBeNull();
    expect(detail(sicht(app), app.id('Ben'))!.eineStrecke).toBe(false);
  });

  it('Classic Race über eine Strecke: Zeit, Pace und Strecke – keine „Schnellste Runde“ und keine Rundenliste (Teilpaket 2.17 Nr. 9)', () => {
    const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', distanceKm: 5, participants: ['Anna', 'Ben'] });
    app.start(T0);
    app.finish('Anna', t('24:10'));
    const d = detail(sicht(app), app.id('Anna'))!;
    expect(d.eineStrecke).toBe(true);
    expect(d.werte).toEqual([{ titel: 'Zeit', wert: '24:10' }, { titel: 'Pace', wert: '4:50/km' }, { titel: 'Strecke', wert: '5 km' }]);
    expect(d.letzte).toEqual({ runde: 0, sek: 1450 }); // die Zielzeit lässt sich weiter korrigieren
    // noch unterwegs: Zeit und Pace offen, die Strecke steht fest
    expect(detail(sicht(app), app.id('Ben'))!.werte).toEqual([{ titel: 'Zeit', wert: '–' }, { titel: 'Pace', wert: '–' }, { titel: 'Strecke', wert: '5 km' }]);
    // ohne Streckenlänge nur die Zeit
    const ohne = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', distanceKm: 0, participants: ['Anna'] });
    ohne.start(T0);
    ohne.finish('Anna', t('24:10'));
    expect(detail(sicht(ohne), ohne.id('Anna'))!.werte).toEqual([{ titel: 'Zeit', wert: '24:10' }]);
  });
});

describe('Ergebnisbild', () => {
  const lauf = (anzahl: number) => {
    const namen = Array.from({ length: anzahl }, (_, i) => 'Person ' + String(i + 1).padStart(2, '0'));
    const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', distanceKm: 5, participants: namen });
    app.start(T0);
    namen.forEach((n, i) => app.finish(n, T0 + (20 * 60 + i * 10) * 1000));
    return app;
  };

  it('bis zehn Personen ein Bild mit Event, Format, Stand und allen Plätzen', () => {
    const seiten = bildSeiten(sicht(lauf(10)), '16. Januar 2027 · Sportplatz');
    expect(seiten).toHaveLength(1);
    expect(seiten[0]).toMatchObject({ event: 'Lauftreff-Abend', unter: '16. Januar 2027 · Sportplatz', format: 'Classic Race · 5 km', stand: 'Endstand', seite: 1, seiten: 1 });
    expect(seiten[0]!.zeilen).toHaveLength(10);
    expect(seiten[0]!.zeilen[0]).toEqual({ platz: '1', name: 'Person 01', text: '20:00' });
  });

  it('mehr Personen: das erste Bild mit den ersten zehn, weitere Bilder mit je 15 – alle Teilnehmer stehen drauf', () => {
    const seiten = bildSeiten(sicht(lauf(38)), '');
    expect(seiten.map(b => `${b.seite}/${b.seiten}: ${b.zeilen.length}`)).toEqual(['1/3: 10', '2/3: 15', '3/3: 13']);
    expect(seiten[1]!.zeilen[0]).toMatchObject({ platz: '11', name: 'Person 11' });
    expect(seiten.flatMap(b => b.zeilen)).toHaveLength(38);
    expect(seiten[2]).toMatchObject({ event: 'Lauftreff-Abend', format: 'Classic Race · 5 km' }); // jedes Bild trägt den Eventnamen
  });

  it('wer ohne Platz ist, steht am Ende mit seinem Stand', () => {
    const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', participants: ['Anna', 'Ben', 'Cleo'] });
    app.dns('Cleo', true);
    app.start(T0);
    app.finish('Anna', t('20:00'));
    app.setDnf('Ben', true);
    app.endRace();
    expect(bildSeiten(sicht(app), '')[0]!.zeilen).toEqual([
      { platz: '1', name: 'Anna', text: '20:00' }, { platz: '–', name: 'Ben', text: 'aufgegeben' }, { platz: '–', name: 'Cleo', text: 'nicht angetreten' }
    ]);
  });
});

describe('Ergebnisseite: „Endstand“ und „Alle Runden“', () => {
  it('Pace Up: „Alle Runden“ zeigt jede Rundenzeit mit Pace, ✓/✗ und Strafen – mit den endgültigen Plätzen', () => {
    const app = neu({ mode: 'pizza', laps: 2, distanceKm: 2, participants: ['Anna', 'Ben', 'Cleo'] });
    app.round(T0, { Anna: '10:00', Ben: '11:00', Cleo: '12:00' });
    app.round(T0 + 20 * MIN, { Anna: '9:50', Ben: '11:30', Cleo: '11:40' });
    const s = sicht(app);
    expect(hatAlleRunden(s)).toBe(true);
    expect(titel(tabelle(s))).toEqual(['Zeit', 'Strafe', 'Präzision', 'Wertung']);
    const alle = tabelle(s, true);
    expect(titel(alle)).toEqual(['Runde 1', 'Runde 2', 'Strafen', 'Gesamt']);
    expect(text(alle)).toEqual(['1 Anna | 10:00 / 5:00 | 9:50 / 4:55 ✓ | – | 19:50', '2 Ben | 11:00 / 5:30 | 11:30 / 5:45 ✗ | +0:10 | 22:40', '3 Cleo | 12:00 / 6:00 | 11:40 / 5:50 ✓ | – | 23:40']);
    expect(alle.infoFett).toBe('Endstand nach 2 Runden');
  });

  it('Classic Race mit mehreren Runden: Endstand kompakt, „Alle Runden“ mit jeder Rundenzeit; bei einer Strecke gibt es keinen Umschalter', () => {
    const app = neu({ mode: 'race', laps: 2, wertungsart: 'runden', participants: ['Anna', 'Ben'] });
    app.start(T0);
    for (const [wer, zeit] of [['Anna', '2:00'], ['Ben', '2:10'], ['Anna', '4:05'], ['Ben', '4:30']] as const) app.finish(wer, t(zeit));
    const s = sicht(app);
    expect(text(tabelle(s))).toEqual(['1 Anna | ✓ Ziel | 4:05', '2 Ben | ✓ Ziel | 4:30']);
    expect(text(tabelle(s, true))).toEqual(['1 Anna | 2:00 | 2:05 | ✓ Ziel | 4:05', '2 Ben | 2:10 | 2:20 | ✓ Ziel | 4:30']);
    const zeit = neu({ mode: 'race', wertungsart: 'zeit', dauerSec: 600, distanceKm: 0.4, participants: ['Anna', 'Ben'] });
    zeit.start(T0);
    for (const [wer, z] of [['Anna', '2:00'], ['Ben', '2:10'], ['Anna', '4:20']] as const) zeit.finish(wer, t(z));
    zeit.endRace();
    expect(text(tabelle(sicht(zeit), true))).toEqual(['1 Anna | 2:00 | 2:20 | 2 | 800 m | 4:20', '2 Ben | 2:10 |  | 1 | 400 m | 2:10']);
    expect(hatAlleRunden(sicht(neu({ mode: 'race', laps: 1, wertungsart: 'strecke', participants: ['Anna'] })))).toBe(false);
  });
});

describe('Korrektur einer früheren Runde', () => {
  it('Pace Up: „schneller / nicht schneller“ und die Strafen der betroffenen Runden werden neu berechnet', () => {
    const app = neu({ mode: 'pizza', laps: 3, distanceKm: 2, participants: ['Anna', 'Ben', 'Cleo'] });
    app.round(T0, { Anna: '10:00', Ben: '11:00', Cleo: '12:00' });
    app.round(T0 + 20 * MIN, { Anna: '9:50', Ben: '10:50', Cleo: '11:50' });
    expect(detail(sicht(app), app.id('Anna'))!.runden[1]).toMatchObject({ hinweis: '✓ schneller', art: 'gruen' });
    app.setLapTime('Anna', 1, '9:40'); // Runde 1 war in Wahrheit 9:40 – dann war Runde 2 nicht schneller
    const d = detail(sicht(app), app.id('Anna'))!;
    expect(d.runden[1]).toMatchObject({ hinweis: '✗ nicht schneller · +2:00 Strafe', art: 'rot' }); // langsamste Zeit 11:50 − 9:50
    expect(d.werte[2]).toEqual({ titel: 'Strafen', wert: '+2:00' });
    expect(tabelle(sicht(app)).zeilen.map(z => `${z.platz} ${z.name}`)).toEqual(['1 Anna', '2 Ben', '3 Cleo']);
  });
});
