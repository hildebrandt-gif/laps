/*
  Zeitauflösung in Zehnteln (Teilpaket 3.5c): was Race Control, Leaderboard, Korrekturmodus, Siegerehrung, Urkunde,
  Ergebnisbild und die Exporte anzeigen. Die Regeln selbst prüft zehntel.test.ts. Überall gilt dieselbe Auflösung:
  Ein Event in Zehnteln zeigt „0:12,3“, dasselbe Rennen in Sekunden „0:12“.
*/
import { describe, it, expect } from 'vitest';
import { kachelStand, korrekturStand, korrekturVerlauf, zuletztImZiel } from '../../app/src/app/rennanzeige';
import { bildSeiten, detail, ehrung, karten, tabelle } from '../../app/src/app/ergebnis';
import { urkunden } from '../../app/src/app/druck';
import { stoppuhrBlaetter } from '../../app/src/app/stoppuhrExport';
import type { RennenSicht } from '../../app/src/app/useRennen';
import { STANDARD_OPTIONEN } from '../../app/src/daten';
import { ausfuehren, eingabeFuer, ergebnisTabelle, standardRegeln, status, wertung, zustand } from '../../app/src/rennlogik';
import type { Kommando, Regeln, Rennen, Teilnehmer } from '../../app/src/rennlogik';
import { t } from '../hilfen/zeit.js';

const event = { id: 'e', name: 'Sprinttag', datum: '2027-01-14', ort: 'Sportplatz', erstelltAm: 0, geaendertAm: 0 };

function lauf(regeln: Partial<Regeln> & Pick<Regeln, 'format'>) {
  const teilnehmer: Teilnehmer[] = ['Mia', 'Noah', 'Lina', 'Paul'].map((name, i) => ({ id: 'T' + (i + 1), name, startnummer: String(i + 1), kind: false }));
  let rennen: Rennen = { regeln: { ...standardRegeln(regeln.format), gleichstand: 'fortlaufend', ...regeln }, teilnehmer, protokoll: [] };
  let nr = 0;
  const run = (k: Kommando) => { const a = ausfuehren(rennen, k, () => 'E' + ++nr); rennen = a.rennen; return a; };
  const id = (name: string) => teilnehmer.find(p => p.name === name)!.id;
  const person = (name: string) => teilnehmer.find(p => p.name === name)!;
  const sicht = (aenderung: Partial<Regeln> = {}): RennenSicht => {
    const r = { ...rennen, regeln: { ...rennen.regeln, ...aenderung } };
    return { id: 'e', rennen: r, z: zustand(r), st: status(r), W: wertung(r), optionen: STANDARD_OPTIONEN, daten: { event } } as unknown as RennenSicht;
  };
  return {
    run, sicht, id, person,
    start: (zeit = '0:00') => run({ art: 'start', zeit: t(zeit) }),
    tipp: (wer: string, zeit: string) => run(eingabeFuer(rennen, id(wer), t(zeit), 'tippen')),
    ende: (zeit = '30:00') => run({ art: 'ende', zeit: t(zeit) })
  };
}

function sprint(regeln: Partial<Regeln> = {}) {
  const x = lauf({ format: 'klassisch', wertungsart: 'strecke', rundenKm: 0.1, zeitaufloesung: 'zehntel', ...regeln });
  x.start();
  x.tipp('Noah', '0:12.31'); x.tipp('Mia', '0:12.39'); x.tipp('Lina', '0:12.95'); x.tipp('Paul', '0:13');
  return x;
}

function bahn(regeln: Partial<Regeln> = {}) {
  const x = lauf({ format: 'stoppuhr', rundenKm: 0.4, zeitaufloesung: 'zehntel', ...regeln });
  x.start();
  x.tipp('Noah', '1:38.45'); x.tipp('Mia', '1:55.02'); x.tipp('Noah', '3:18.99');
  return x;
}

const texte = (zellen: { text: string }[]) => zellen.map(z => z.text);

describe('Classic Race über eine Strecke, in Zehnteln', () => {
  it('Leaderboard: Zielzeiten mit einem Zehntel; gleiches Zehntel = derselbe Platz', () => {
    const s = sprint().sicht();
    expect(tabelle(s).zeilen.map(z => [z.platz, z.name, ...texte(z.zellen)])).toEqual([
      ['1', 'Mia', '0:12,3'], ['1', 'Noah', '0:12,3'], ['2', 'Lina', '0:12,9'], ['3', 'Paul', '0:13,0']
    ]);
  });
  it('dasselbe Rennen in Sekunden: drei teilen sich Platz 1 – die Messdaten bleiben, nur die Auflösung ändert die Plätze', () => {
    const s = sprint().sicht({ zeitaufloesung: 'sekunden' });
    expect(tabelle(s).zeilen.map(z => [z.platz, z.name, ...texte(z.zellen)])).toEqual([
      ['1', 'Mia', '0:12'], ['1', 'Noah', '0:12'], ['1', 'Lina', '0:12'], ['2', 'Paul', '0:13']
    ]);
  });
  it('Race Control und Korrekturmodus: Kachel, Stand und Verlauf in Zehnteln', () => {
    const x = sprint(), s = x.sicht();
    expect(kachelStand(s, x.person('Mia'))).toMatchObject({ art: 'im-ziel', text: '✓ 00:12,3' });
    expect(korrekturStand(s, x.person('Lina'))).toMatchObject({ text: '✓ im Ziel · 00:12,9', karte: 'im Ziel · 00:12,9' });
    expect(korrekturVerlauf(s).map(v => [v.teilnehmer.name, v.sek])).toEqual([['Paul', 13], ['Lina', 12.9], ['Mia', 12.3], ['Noah', 12.3]]);
  });
  it('„Zuletzt“ nennt die Zeit in Zehnteln', () => {
    const x = lauf({ format: 'klassisch', wertungsart: 'strecke', rundenKm: 0.1, zeitaufloesung: 'zehntel' });
    x.start(); x.tipp('Noah', '0:12.31'); x.tipp('Mia', '0:12.39');
    expect(zuletztImZiel(x.sicht()).map(z => [z.name, z.zeit])).toEqual([['Mia', '00:12,3'], ['Noah', '00:12,3']]);
    expect(zuletztImZiel(x.sicht({ zeitaufloesung: 'sekunden' })).map(z => z.zeit)).toEqual(['00:12', '00:12']);
  });
  it('Personenkarte: Zeit in Zehnteln, Tempo wie bisher in min/km', () => {
    const x = sprint();
    expect(detail(x.sicht(), x.id('Mia'))).toMatchObject({
      stand: 'Platz 1 (geteilt) · Endstand',
      runden: [{ zeit: '0:12,3', pace: '2:03', sek: 12.3 }],
      werte: [{ titel: 'Zeit', wert: '0:12,3' }, { titel: 'Pace', wert: '2:03/km' }, { titel: 'Strecke', wert: '100 m' }]
    });
  });
  it('Siegerehrung, Ergebnisbild und Urkunde nennen dieselbe Zeit', () => {
    const x = sprint(); x.ende();
    const s = x.sicht();
    expect(karten(s).sieg).toEqual({ namen: ['Mia', 'Noah'], text: 'Zielzeit 0:12,3' });
    expect(ehrung(s)).toMatchObject({ zeile: '100 m · Zielzeit 0:12,3', stufen: [{ platz: 1, gross: '0:12,3' }, { platz: 2, gross: '0:12,9' }, { platz: 3, gross: '0:13,0' }] });
    expect(bildSeiten(s, 'x')[0]!.zeilen).toEqual([
      { platz: '1', name: 'Mia', text: '0:12,3' }, { platz: '1', name: 'Noah', text: '0:12,3' }, { platz: '2', name: 'Lina', text: '0:12,9' }, { platz: '3', name: 'Paul', text: '0:13,0' }
    ]);
    const u = urkunden(s, false).liste;
    expect(u.map(k => [k.name, k.block.art === 'platz' ? k.block.zahl : null, k.held?.wert])).toEqual([['Mia', 1, '0:12,3'], ['Noah', 1, '0:12,3'], ['Lina', 2, '0:12,9'], ['Paul', 3, '0:13,0']]);
    expect(u[2]!.leiste).toMatchObject({ erste: '0:12,3', letzte: '0:13,0', du: 'Du · 0:12,9' });
  });
  it('Ergebnisliste (Excel und CSV): Zeiten als „00:12,3“', () => {
    const x = sprint(); x.ende();
    expect(ergebnisTabelle(x.sicht().rennen, 'Classic Race', false).slice(1)).toEqual([
      ['Platz', 'Name', 'Startnummer', 'Runden geschafft', 'Runde 1 Zeit', 'Runde 1 Pace', 'Schnellste Runde', 'Gesamtzeit'],
      [1, 'Mia', 1, 1, '00:12,3', '2:03', '00:12,3', '00:12,3'], [1, 'Noah', 2, 1, '00:12,3', '2:03', '00:12,3', '00:12,3'],
      [2, 'Lina', 3, 1, '00:12,9', '2:09', '00:12,9', '00:12,9'], [3, 'Paul', 4, 1, '00:13,0', '2:10', '00:13,0', '00:13,0']
    ]);
    expect(ergebnisTabelle(x.sicht({ zeitaufloesung: 'sekunden' }).rennen, 'Classic Race', false)[2]).toEqual([1, 'Mia', 1, 1, '00:12', '2:00', '00:12', '00:12']);
  });
});

describe('Classic Race über Runden, in Zehnteln', () => {
  function runden() {
    const x = lauf({ format: 'klassisch', wertungsart: 'runden', runden: 2, rundenKm: 0.2, zeitaufloesung: 'zehntel' });
    x.start(); x.tipp('Mia', '0:40.19'); x.tipp('Noah', '0:41.5'); x.tipp('Mia', '1:21.55');
    return x;
  }
  it('Leaderboard: Rundenzeiten und Gesamtzeit in Zehnteln – die Runden ergeben zusammen genau die Gesamtzeit', () => {
    const s = runden().sicht();
    expect(tabelle(s).zeilen.slice(0, 2).map(z => texte(z.zellen))).toEqual([['0:40,1', '0:41,4', '✓ Ziel', '1:21,5'], ['0:41,5', 'unterwegs', '1/2', '0:41,5']]);
  });
  it('Korrekturmodus und Personenkarte: Rundenzeit und Rennzeit in Zehnteln', () => {
    const x = runden(), s = x.sicht();
    expect(korrekturStand(s, x.person('Mia'))).toMatchObject({ text: '✓ im Ziel · 01:21,5', karte: 'im Ziel · 2 Runden · 01:21,5' });
    expect(korrekturVerlauf(s).map(v => [v.teilnehmer.name, v.sek, v.rennzeit])).toEqual([['Mia', 41.4, 81.5], ['Noah', 41.5, 41.5], ['Mia', 40.1, 40.1]]);
    expect(detail(s, x.id('Mia'))).toMatchObject({
      runden: [{ zeit: '0:40,1', hinweis: 'nach 0:40,1' }, { zeit: '0:41,4', hinweis: 'nach 1:21,5' }],
      werte: [{ titel: 'Runden', wert: '2' }, { titel: 'Gesamt', wert: '1:21,5' }, { titel: 'Schnellste Runde', wert: '0:40,1' }]
    });
  });
});

describe('Stoppuhr, in Zehnteln', () => {
  it('Kachel, „Zuletzt“ und Korrekturmodus nennen die letzte Zeit in Zehnteln', () => {
    const x = bahn(), s = x.sicht();
    expect(kachelStand(s, x.person('Noah'))).toMatchObject({ text: '2 Runden · zuletzt 1:40,5', kurz: '2 Runden · 1:40,5', knapp: '2 · 1:40,5' });
    expect(zuletztImZiel(s).map(z => [z.name, z.zeit])).toEqual([['Noah', '1:40,5'], ['Mia', '1:55,0']]);
    expect(korrekturStand(s, x.person('Noah'))).toMatchObject({ karte: '2 Runden · zuletzt 1:40,5' });
  });
  it('Personenkarte: Zeiten, Bestzeit und Durchschnitt in Zehnteln', () => {
    const x = bahn();
    expect(detail(x.sicht(), x.id('Noah'))).toMatchObject({
      runden: [{ zeit: '1:38,4', hinweis: 'Bestzeit', sek: 98.4 }, { zeit: '1:40,5', sek: 100.5 }],
      werte: [{ titel: 'Runden', wert: '2' }, { titel: 'Beste', wert: '1:38,4' }, { wert: '1:39,5' }]
    });
  });
  it('Excel: Zeiten als „1:38,4“, die Spalte „Sekunden“ mit einer Nachkommastelle', () => {
    const [uebersicht, zeiten] = stoppuhrBlaetter(bahn().sicht()).map(b => b.zeilen.slice(5));
    expect(uebersicht!.slice(0, 2)).toEqual([[1, 'Mia', 1, '1:55,0', '1:55,0', '1:55,0', '01:55,0', 0.4, '4:48'], [2, 'Noah', 2, '1:38,4', '1:39,5', '1:40,5', '03:18,9', 0.8, '4:06']]);
    expect(zeiten).toEqual([[1, 'Mia', 1, 1, '1:55,0', 115, '4:48', '01:55,0'], [2, 'Noah', 1, 1, '1:38,4', 98.4, '4:06', '01:38,4'], [2, 'Noah', 1, 2, '1:40,5', 100.5, '4:11', '03:18,9']]);
  });
  it('dieselbe Stoppuhr in Sekunden: wie bisher', () => {
    const x = bahn(), s = x.sicht({ zeitaufloesung: 'sekunden' });
    expect(kachelStand(s, x.person('Noah'))).toMatchObject({ text: '2 Runden · zuletzt 1:40' });
    const [uebersicht, zeiten] = stoppuhrBlaetter(s).map(b => b.zeilen.slice(5));
    expect(uebersicht![1]).toEqual([2, 'Noah', 2, '1:38', '1:39', '1:40', '03:18', 0.8, '4:05']);
    expect(zeiten![1]).toEqual([2, 'Noah', 1, 1, '1:38', 98, '4:05', '01:38']);
  });
});
