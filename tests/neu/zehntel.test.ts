/*
  Zeitauflösung in Zehnteln (docs/05, Abschnitt 6 und „Zeitauflösung in Zehnteln“). Kein Verhalten aus App 2.1 –
  deshalb stehen die Regeln hier als Tests.

  Je Event gilt „Sekunden“ oder „Zehntel“, für Anzeige und Wertung gleichermaßen. Zehntel gibt es nur beim Classic
  Race (Strecke oder Runden) und bei der Stoppuhr. Gespeichert wird weiter in Millisekunden, abgerundet wird wie bisher.
  Das Beispiel: ein Sprint über 100 m, Mia 12,39 s · Noah 12,31 s · Lina 12,95 s · Paul 13,0 s.
*/
import { describe, it, expect } from 'vitest';
import {
  aufloesungVon, aufloesungVorschlag, ausfuehren, eingabeFuer, fmtLimit, fmtZeit, glatt, inAufloesung, kannZehntel, parseZeit, schnittSek, sek,
  standardRegeln, stoppuhrUebersicht, wertung
} from '../../app/src/rennlogik';
import type { Kommando, Regeln, Rennen, Teilnehmer } from '../../app/src/rennlogik';
import { t } from '../hilfen/zeit.js';

const FELD = ['Mia', 'Noah', 'Lina', 'Paul'];

function rennen(regeln: Partial<Regeln> & Pick<Regeln, 'format'>, feld: string[] = FELD) {
  const teilnehmer: Teilnehmer[] = feld.map((name, i) => ({ id: 'T' + (i + 1), name, startnummer: String(i + 1), kind: false }));
  let r: Rennen = { regeln: { ...standardRegeln(regeln.format), gleichstand: 'fortlaufend', ...regeln }, teilnehmer, protokoll: [] };
  let nr = 0;
  const neueId = () => 'E' + ++nr;
  const id = (name: string) => r.teilnehmer.find(p => p.name === name)!.id;
  const run = (k: Kommando) => { const a = ausfuehren(r, k, neueId); r = a.rennen; return a; };
  const api = {
    get rennen() { return r; },
    run,
    start: (zeit = '0:00') => run({ art: 'start', zeit: t(zeit) }),
    /** Antippen, so wie die Oberfläche es ausführt (beim Einzelstart: wartend = Start, unterwegs = Ziel). */
    tipp: (wer: string, zeit: string) => run(eingabeFuer(r, id(wer), t(zeit), 'tippen')),
    korrektur: (wer: string, runde: number, s: number | null, zeit = '59:00') => run({ art: 'zeit', teilnehmer: id(wer), runde, sek: s, zeit: t(zeit) }),
    zeile: (wer: string) => wertung(r).zeilen.find(z => z.teilnehmer.name === wer)!,
    zeiten: (wer: string) => api.zeile(wer).abschnitte.map(a => a!.sek!),
    plaetze: () => Object.fromEntries(wertung(r).zeilen.map(z => [z.teilnehmer.name, z.platz])),
    gesamt: () => Object.fromEntries(wertung(r).zeilen.map(z => [z.teilnehmer.name, z.gesamt])),
    /** Dasselbe Protokoll mit anderen Regeln – so, als wäre die Auflösung in den Optionen umgestellt worden. */
    mit: (aenderung: Partial<Regeln>): Rennen => ({ regeln: { ...r.regeln, ...aenderung }, teilnehmer: [...r.teilnehmer], protokoll: [...r.protokoll] })
  };
  return api;
}

/** Sprint über 100 m: Mia 12,39 s · Noah 12,31 s · Lina 12,95 s · Paul 13,0 s. */
function sprint(regeln: Partial<Regeln> = {}) {
  const x = rennen({ format: 'klassisch', wertungsart: 'strecke', rundenKm: 0.1, zeitaufloesung: 'zehntel', ...regeln });
  x.start();
  x.tipp('Noah', '0:12.31');
  x.tipp('Mia', '0:12.39');
  x.tipp('Lina', '0:12.95');
  x.tipp('Paul', '0:13');
  return x;
}

describe('Zehntel · rechnen, zeigen, eingeben', () => {
  it('abgerundet wird wie bei Sekunden: 12,39 s gelten als 12,3 – 12,999 s als 12,9', () => {
    expect([12390, 12999, 13000, 99, 100, 580900].map(ms => sek(ms, 'zehntel'))).toEqual([12.3, 12.9, 13, 0, 0.1, 580.9]);
    expect([12390, 12999, 13000, 580900].map(ms => sek(ms))).toEqual([12, 12, 13, 580]);
  });

  it('Differenzen und Summen bleiben glatt: 0,1 + 0,2 = 0,3', () => {
    expect(0.1 + 0.2).not.toBe(0.3); // so rechnet der Computer ohne Hilfe
    expect(glatt(0.1 + 0.2)).toBe(0.3);
    expect(glatt(81.5 - 40.1)).toBe(41.4);
    expect(glatt(7)).toBe(7);
  });

  it('Anzeige: immer mit einer Stelle hinter dem Komma, auch bei ,0 – und überall ohne führende Null („0:06,8“)', () => {
    expect([12.3, 12, 0.4, 6.8, 62.3, 580.9, 754.2, 3723.4].map(s => fmtZeit(s, 'zehntel'))).toEqual(['0:12,3', '0:12,0', '0:00,4', '0:06,8', '1:02,3', '9:40,9', '12:34,2', '1:02:03,4']);
    expect([12.3, 62.3, 3723.4].map(s => fmtLimit(s, 'zehntel'))).toEqual(['0:12,3', '1:02,3', '1:02:03,4']);
    // in Sekunden-Events ändert sich nichts
    expect([580, 3750].map(s => fmtZeit(s))).toEqual(['09:40', '1:02:30']);
    expect(fmtZeit(null, 'zehntel')).toBe('');
  });

  it('Eingabe in Zehntel-Events: eine Ziffer hinter dem letzten Komma oder Punkt ist das Zehntel', () => {
    const lies = (x: string) => parseZeit(x, 'zehntel');
    expect(['12,3', '12.3', '1:02,3', '0,4', '0:00,4', '1:02:03,4', '1.02,3'].map(lies)).toEqual([12.3, 12.3, 62.3, 0.4, 0.4, 3723.4, 62.3]);
    // ohne Zehntel gilt die Eingabe wie in jedem Event
    expect(['12', '1:02', '942', '0:12'].map(lies)).toEqual([12, 62, 582, 12]);
    expect(['', ',3', '0,0', 'abc', '75,3', '1:75,3'].map(lies)).toEqual([null, null, null, null, null, null]);
  });

  it('Eingabe in Sekunden-Events bleibt, wie sie war: „9,4“ sind 9 Minuten 4 Sekunden', () => {
    expect(['9,4', '9.42', '12', '1:02:30'].map(x => parseZeit(x))).toEqual([544, 582, 12, 3750]);
  });

  it('eine eingegebene Zeit zählt in der Auflösung des Events', () => {
    expect([12.3, 12.96, 12].map(s => inAufloesung(s, 'zehntel'))).toEqual([12.3, 13, 12]);
    expect([12.3, 12.9, 12].map(s => inAufloesung(s, 'sekunden'))).toEqual([12, 12, 12]);
  });

  it('Durchschnitt der Stoppuhr: kaufmännisch gerundet, in Zehntel-Events auf Zehntel', () => {
    expect(schnittSek(37, 3)).toBe(12);
    expect(schnittSek(36.5, 3, 'zehntel')).toBe(12.2);
    expect(schnittSek(0, 0, 'zehntel')).toBeNull();
  });
});

describe('Zehntel · für welche Events', () => {
  const k = (r: Partial<Regeln> = {}): Regeln => ({ ...standardRegeln('klassisch'), ...r });
  const su = (r: Partial<Regeln> = {}): Regeln => ({ ...standardRegeln('stoppuhr'), ...r });

  it('nur Classic Race (Strecke, Runden) und Stoppuhr können Zehntel', () => {
    expect(kannZehntel(k())).toBe(true);
    expect(kannZehntel(k({ wertungsart: 'runden', runden: 4 }))).toBe(true);
    expect(kannZehntel(k({ wertungsart: 'zeit' }))).toBe(false);
    expect(kannZehntel(su())).toBe(true);
    for (const format of ['pace-up', 'pace-race', 'last-one-standing', 'schaetzlauf', 'spendenlauf'] as const) expect(kannZehntel(standardRegeln(format)), format).toBe(false);
  });

  it('Vorauswahl Classic Race: bis 1 km Gesamtstrecke Zehntel, darüber Sekunden', () => {
    expect(aufloesungVorschlag(k({ rundenKm: 0.1 }))).toBe('zehntel');
    expect(aufloesungVorschlag(k({ rundenKm: 1 }))).toBe('zehntel');
    expect(aufloesungVorschlag(k({ rundenKm: 1.001 }))).toBe('sekunden');
    expect(aufloesungVorschlag(k({ rundenKm: 5 }))).toBe('sekunden');
    // Runden: Es zählt die Gesamtstrecke
    expect(aufloesungVorschlag(k({ wertungsart: 'runden', runden: 4, rundenKm: 0.2 }))).toBe('zehntel');
    expect(aufloesungVorschlag(k({ wertungsart: 'runden', runden: 5, rundenKm: 0.2 }))).toBe('zehntel');
    expect(aufloesungVorschlag(k({ wertungsart: 'runden', runden: 6, rundenKm: 0.2 }))).toBe('sekunden');
    // ohne Strecke und bei fester Zeit: Sekunden
    expect(aufloesungVorschlag(k({ rundenKm: 0 }))).toBe('sekunden');
    expect(aufloesungVorschlag(k({ wertungsart: 'zeit', rundenKm: 0.4 }))).toBe('sekunden');
  });

  it('Vorauswahl Stoppuhr: ohne Länge und bei Runden bis 1 km Zehntel, bei längeren Runden Sekunden', () => {
    expect(aufloesungVorschlag(su())).toBe('zehntel');
    expect(aufloesungVorschlag(su({ rundenKm: 0.4 }))).toBe('zehntel');
    expect(aufloesungVorschlag(su({ rundenKm: 1 }))).toBe('zehntel');
    expect(aufloesungVorschlag(su({ rundenKm: 2 }))).toBe('sekunden');
  });

  it('alle anderen Formate: immer Sekunden', () => {
    for (const format of ['pace-up', 'pace-race', 'last-one-standing', 'schaetzlauf', 'spendenlauf'] as const) {
      expect(aufloesungVorschlag({ ...standardRegeln(format), rundenKm: 0.4 }), format).toBe('sekunden');
      expect(aufloesungVon({ ...standardRegeln(format), rundenKm: 0.4, zeitaufloesung: 'zehntel' }), format).toBe('sekunden');
    }
  });

  it('ohne Angabe gelten Sekunden – so bleiben alle Events von vor der Einführung, wie sie waren', () => {
    expect(standardRegeln('klassisch').zeitaufloesung).toBeUndefined();
    expect(aufloesungVon(k({ rundenKm: 0.1 }))).toBe('sekunden');
    expect(aufloesungVon(su())).toBe('sekunden');
  });

  it('„auto“ (neu angelegte Events) folgt der Strecke, eine eigene Wahl gilt unabhängig davon', () => {
    expect(aufloesungVon(k({ rundenKm: 0.1, zeitaufloesung: 'auto' }))).toBe('zehntel');
    expect(aufloesungVon(k({ rundenKm: 5, zeitaufloesung: 'auto' }))).toBe('sekunden');
    expect(aufloesungVon(k({ rundenKm: 5, zeitaufloesung: 'zehntel' }))).toBe('zehntel');
    expect(aufloesungVon(k({ rundenKm: 0.1, zeitaufloesung: 'sekunden' }))).toBe('sekunden');
    // bei fester Zeit gibt es keine Zehntel, was auch eingestellt ist
    expect(aufloesungVon(k({ wertungsart: 'zeit', rundenKm: 0.4, zeitaufloesung: 'zehntel' }))).toBe('sekunden');
  });
});

describe('Zehntel · Classic Race', () => {
  it('Sprint über 100 m: Zeiten auf Zehntel abgerundet, gleiche Zeit im selben Zehntel ist derselbe Platz', () => {
    const x = sprint();
    expect(x.gesamt()).toEqual({ Noah: 12.3, Mia: 12.3, Lina: 12.9, Paul: 13 });
    expect(x.plaetze()).toEqual({ Noah: 1, Mia: 1, Lina: 2, Paul: 3 });
    expect(x.zeile('Mia').abschnitte[0]).toMatchObject({ sek: 12.3, kumuliert: 12.3 });
    expect(x.zeile('Mia').beste).toBe(12.3);
  });

  it('der Rückstand steht in Zehnteln, ohne Rundungsreste', () => {
    const x = sprint();
    expect(wertung(x.rennen).zeilen.map(z => z.rueckstand)).toEqual([0, 0, 0.6, 0.7]);
  });

  it('dieselben Messungen in Sekunden: drei auf Platz 1 – umgestellt wird nur die Wertung, die Messung bleibt', () => {
    const x = sprint();
    const inSek = x.mit({ zeitaufloesung: 'sekunden' });
    expect(wertung(inSek).zeilen.map(z => [z.teilnehmer.name, z.gesamt, z.platz])).toEqual([['Mia', 12, 1], ['Noah', 12, 1], ['Lina', 12, 1], ['Paul', 13, 2]]);
    expect(inSek.protokoll).toEqual(x.rennen.protokoll);
    // und zurück
    expect(wertung({ ...inSek, regeln: { ...inSek.regeln, zeitaufloesung: 'zehntel' } }).zeilen.map(z => z.gesamt)).toEqual([12.3, 12.3, 12.9, 13]);
  });

  it('was das Antippen meldet, steht in derselben Auflösung', () => {
    const x = rennen({ format: 'klassisch', wertungsart: 'strecke', rundenKm: 0.1, zeitaufloesung: 'zehntel' });
    x.start();
    expect(x.tipp('Mia', '0:12.39')).toMatchObject({ ok: true, sek: 12.3, gesamt: 12.3, imZiel: true });
  });

  it('Runden: Die Rundenzeit ist die Differenz der abgerundeten Zwischenzeiten', () => {
    const x = rennen({ format: 'klassisch', wertungsart: 'runden', runden: 3, rundenKm: 0.2, zeitaufloesung: 'zehntel' });
    x.start();
    x.tipp('Mia', '0:40.19');
    x.tipp('Mia', '1:21.55');
    expect(x.tipp('Mia', '2:01.92')).toMatchObject({ ok: true, sek: 40.4, gesamt: 121.9, imZiel: true });
    expect(x.zeiten('Mia')).toEqual([40.1, 41.4, 40.4]);
    expect(x.zeile('Mia')).toMatchObject({ gesamt: 121.9, beste: 40.1, imZiel: true });
    // die Rundenzeiten ergeben zusammen genau die Gesamtzeit
    expect(glatt(x.zeiten('Mia').reduce((a, b) => a + b, 0))).toBe(121.9);
  });

  it('Korrekturmodus: eine Zeit mit Zehntel setzen – die späteren Zwischenzeiten verschieben sich mit', () => {
    const x = rennen({ format: 'klassisch', wertungsart: 'runden', runden: 3, rundenKm: 0.2, zeitaufloesung: 'zehntel' });
    x.start();
    x.tipp('Mia', '0:40.19');
    x.tipp('Mia', '1:21.55');
    expect(x.korrektur('Mia', 0, 39.5).ok).toBe(true);
    expect(x.zeiten('Mia')).toEqual([39.5, 41.4]);
    expect(x.zeile('Mia').gesamt).toBe(80.9);
    // nachtragen am Ende
    expect(x.korrektur('Mia', 2, 40.7).ok).toBe(true);
    expect(x.zeiten('Mia')).toEqual([39.5, 41.4, 40.7]);
    expect(x.zeile('Mia')).toMatchObject({ gesamt: 121.6, imZiel: true });
    // löschen geht wie immer
    expect(x.korrektur('Mia', 2, null).ok).toBe(true);
    expect(x.zeiten('Mia')).toEqual([39.5, 41.4]);
  });

  it('eine gesetzte Rundenzeit bleibt beim Umstellen, was sie ist: 39,5 in Zehnteln, 39 in Sekunden', () => {
    const x = rennen({ format: 'klassisch', wertungsart: 'runden', runden: 3, rundenKm: 0.2, zeitaufloesung: 'zehntel' });
    x.start();
    x.tipp('Mia', '0:40.19');
    x.tipp('Mia', '1:21.55');
    x.korrektur('Mia', 1, 39.5);
    expect(x.zeiten('Mia')).toEqual([40.1, 39.5]);
    const inSek = wertung(x.mit({ zeitaufloesung: 'sekunden' })).zeilen.find(z => z.teilnehmer.name === 'Mia')!;
    expect(inSek.abschnitte.map(a => a!.sek)).toEqual([40, 39]);
  });

  it('in einem Sekunden-Event zählt von einer Eingabe mit Zehntel nur die ganze Sekunde', () => {
    const x = rennen({ format: 'klassisch', wertungsart: 'runden', runden: 2, rundenKm: 2 });
    x.start();
    x.tipp('Mia', '9:40.9');
    expect(x.korrektur('Mia', 0, 581.7).ok).toBe(true);
    expect(x.zeiten('Mia')).toEqual([581]);
    expect(x.korrektur('Mia', 0, 0.4)).toMatchObject({ ok: false, grund: 'ungueltige-zeit' });
  });

  it('Einzelstart: Es zählt die Zeit ab dem eigenen Start, in Zehnteln', () => {
    const x = rennen({ format: 'klassisch', wertungsart: 'strecke', rundenKm: 0.1, zeitaufloesung: 'zehntel', startart: 'einzeln' });
    x.start();
    x.tipp('Mia', '1:00.25');   // Start
    x.tipp('Noah', '1:30.05');  // Start
    x.tipp('Mia', '1:12.64');   // Ziel nach 12,39 s
    x.tipp('Noah', '1:42.36');  // Ziel nach 12,31 s
    expect(x.zeile('Mia').gesamt).toBe(12.3);
    expect(x.zeile('Noah').gesamt).toBe(12.3);
    expect(x.plaetze()).toMatchObject({ Mia: 1, Noah: 1 });
  });

  it('Wellenstart: Es zählt die Zeit ab dem Start der eigenen Welle, in Zehnteln', () => {
    const teilnehmer = (r: Rennen): Rennen => ({ ...r, teilnehmer: r.teilnehmer.map((p, i) => ({ ...p, welle: i < 2 ? 1 : 2 })) });
    const x = rennen({ format: 'klassisch', wertungsart: 'strecke', rundenKm: 0.1, zeitaufloesung: 'zehntel', startart: 'wellen' });
    let r = teilnehmer(x.rennen), nr = 0;
    const run = (k: Kommando) => { const a = ausfuehren(r, k, () => 'W' + ++nr); r = a.rennen; return a; };
    const id = (name: string) => r.teilnehmer.find(p => p.name === name)!.id;
    expect(run({ art: 'start', welle: 1, zeit: t('0:00') }).ok).toBe(true);
    expect(run({ art: 'start', welle: 2, zeit: t('2:00.5') }).ok).toBe(true);
    run({ art: 'erfassung', teilnehmer: id('Mia'), zeit: t('0:12.39'), quelle: 'tippen' });
    run({ art: 'erfassung', teilnehmer: id('Lina'), zeit: t('2:12.75'), quelle: 'tippen' });
    const W = wertung(r);
    expect(W.zeilen.find(z => z.teilnehmer.name === 'Mia')!.gesamt).toBe(12.3);
    expect(W.zeilen.find(z => z.teilnehmer.name === 'Lina')!.gesamt).toBe(12.2);
  });

  it('feste Zeit: immer Sekunden, was auch eingestellt ist', () => {
    const x = rennen({ format: 'klassisch', wertungsart: 'zeit', rundenKm: 0.4, dauerSek: 600, zeitaufloesung: 'zehntel' });
    x.start();
    x.tipp('Mia', '1:30.9');
    x.tipp('Mia', '3:02.5');
    expect(x.zeiten('Mia')).toEqual([90, 92]);
  });
});

describe('Zehntel · andere Formate bleiben bei Sekunden', () => {
  it('Pace Up, Schätzlauf und Spendenlauf werten in ganzen Sekunden, auch wenn Zehntel eingestellt wären', () => {
    const pu = rennen({ format: 'pace-up', runden: 2, rundenKm: 0.4, zeitaufloesung: 'zehntel' });
    pu.start();
    pu.tipp('Mia', '1:30.9');
    expect(pu.zeile('Mia').abschnitte[0]!.sek).toBe(90);

    const sl = rennen({ format: 'schaetzlauf', rundenKm: 0.4, zeitaufloesung: 'zehntel' });
    sl.start();
    sl.tipp('Mia', '1:30.9');
    expect(sl.zeile('Mia').gesamt).toBe(90);

    const sp = rennen({ format: 'spendenlauf', rundenKm: 0.4, zeitaufloesung: 'zehntel' });
    sp.start();
    sp.tipp('Mia', '1:30.9');
    expect(sp.zeile('Mia').abschnitte[0]!.sek).toBe(90);
  });
});

describe('Zehntel · Stoppuhr', () => {
  const uebersicht = (r: Rennen) => Object.fromEntries(stoppuhrUebersicht(wertung(r), null, 'nummer', aufloesungVon(r.regeln)).map(z => [z.teilnehmer.name, [z.anzahl, z.beste, z.schnitt, z.letzte, z.summe]]));

  it('eine Uhr für alle: Rundenzeiten als Differenz der abgerundeten Zeiten, Bestzeit und Durchschnitt in Zehnteln', () => {
    const x = rennen({ format: 'stoppuhr', rundenKm: 0.4, zeitaufloesung: 'zehntel' });
    x.start();
    expect(x.tipp('Mia', '1:32.19')).toMatchObject({ ok: true, sek: 92.1 });
    expect(x.tipp('Mia', '3:03.55')).toMatchObject({ ok: true, sek: 91.4, gesamt: 183.5 });
    x.tipp('Mia', '4:36.02');
    expect(x.zeiten('Mia')).toEqual([92.1, 91.4, 92.5]);
    expect(uebersicht(x.rennen).Mia).toEqual([3, 91.4, 92, 92.5, 276]);
    expect(x.zeile('Mia')).toMatchObject({ gesamt: 276, beste: 91.4 });
  });

  it('neuer Durchgang: Die Uhr beginnt bei null, die Zeiten stehen in Zehnteln', () => {
    const x = rennen({ format: 'stoppuhr', zeitaufloesung: 'zehntel' });
    x.start();
    x.tipp('Mia', '0:12.39');
    x.start('5:00.5');
    x.tipp('Mia', '5:12.45');
    expect(x.zeile('Mia').abschnitte.map(a => [a!.durchgang, a!.sek, a!.kumuliert])).toEqual([[0, 12.3, 12.3], [1, 11.9, 11.9]]);
  });

  it('Korrektur: Zeit ändern und nachtragen mit Zehntel', () => {
    const x = rennen({ format: 'stoppuhr', zeitaufloesung: 'zehntel' });
    x.start();
    x.tipp('Mia', '0:12.39');
    x.tipp('Mia', '0:25.02');
    expect(x.zeiten('Mia')).toEqual([12.3, 12.7]);
    expect(x.korrektur('Mia', 1, 12.1).ok).toBe(true);
    expect(x.zeiten('Mia')).toEqual([12.3, 12.1]);
    expect(x.korrektur('Mia', 2, 11.8).ok).toBe(true);
    expect(x.zeiten('Mia')).toEqual([12.3, 12.1, 11.8]);
  });

  it('einzeln gestartet: jeder Versuch in Zehnteln, Summe und Durchschnitt ohne Rundungsreste', () => {
    const x = rennen({ format: 'stoppuhr', startart: 'einzeln', zeitaufloesung: 'zehntel' });
    x.start();
    x.tipp('Mia', '1:00');
    expect(x.tipp('Mia', '1:12.39')).toMatchObject({ ok: true, sek: 12.3, gesamt: 12.3 });
    x.tipp('Mia', '3:00');
    x.tipp('Mia', '3:11.25');
    x.tipp('Mia', '5:00');
    x.tipp('Mia', '5:13.08');
    expect(x.zeiten('Mia')).toEqual([12.3, 11.2, 13]);
    expect(x.zeile('Mia')).toMatchObject({ gesamt: 36.5, beste: 11.2 });
    expect(uebersicht(x.rennen).Mia).toEqual([3, 11.2, 12.2, 13, 36.5]);
    // Korrektur: Dauer ändern und nachtragen
    expect(x.korrektur('Mia', 1, 11.5).ok).toBe(true);
    expect(x.korrektur('Mia', 3, 12.4).ok).toBe(true);
    expect(x.zeiten('Mia')).toEqual([12.3, 11.5, 13, 12.4]);
  });

  it('dieselben Messungen in Sekunden', () => {
    const x = rennen({ format: 'stoppuhr', startart: 'einzeln', zeitaufloesung: 'zehntel' });
    x.start();
    x.tipp('Mia', '1:00');
    x.tipp('Mia', '1:12.39');
    x.tipp('Mia', '3:00');
    x.tipp('Mia', '3:11.95');
    expect(uebersicht(x.mit({ zeitaufloesung: 'sekunden' })).Mia).toEqual([2, 11, 12, 11, 23]);
    expect(uebersicht(x.rennen).Mia).toEqual([2, 11.9, 12.1, 11.9, 24.2]);
  });
});
