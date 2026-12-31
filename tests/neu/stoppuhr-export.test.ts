/*
  Stoppuhr (Teilpaket 3.5): die Excel-Datei mit zwei Blättern – „Übersicht“ (je Person) und „Alle Zeiten“.
  Die Datei wird mit einem unabhängigen Leseprogramm (ExcelJS) wieder geöffnet.
*/
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { stoppuhrBlaetter } from '../../app/src/app/stoppuhrExport';
import type { RennenSicht } from '../../app/src/app/useRennen';
import { xlsxMappe } from '../../app/src/app/xlsx';
import type { Zellwert } from '../../app/src/app/xlsx';
import { ausfuehren, standardRegeln, status, wertung, zustand } from '../../app/src/rennlogik';
import type { Kommando, Regeln, Rennen, Teilnehmer } from '../../app/src/rennlogik';
import { t } from '../hilfen/zeit.js';

function sicht(regeln: Partial<Regeln>, schritte: (tipp: (wer: string, zeit: string) => void, start: (zeit: string, wer?: string) => void) => void): RennenSicht {
  const teilnehmer: Teilnehmer[] = ['Mia', 'Noah', 'Lina'].map((name, i) => ({ id: 'T' + (i + 1), name, startnummer: String(i + 1), kind: false }));
  let rennen: Rennen = { regeln: { ...standardRegeln('stoppuhr'), ...regeln }, teilnehmer, protokoll: [] };
  let nr = 0;
  const run = (k: Kommando) => { const a = ausfuehren(rennen, k, () => 'E' + ++nr); expect(a.ok).toBe(true); rennen = a.rennen; };
  schritte(
    (wer, zeit) => run({ art: 'erfassung', teilnehmer: teilnehmer.find(p => p.name === wer)!.id, zeit: t(zeit), quelle: 'tippen' }),
    (zeit, wer) => run({ art: 'start', zeit: t(zeit), ...(wer ? { teilnehmer: teilnehmer.find(p => p.name === wer)!.id, quelle: 'tippen' as const } : {}) })
  );
  return { id: 'x', rennen, z: zustand(rennen), st: status(rennen), W: wertung(rennen), daten: { event: { name: 'Bahntraining', datum: '2027-01-14', ort: 'Sportplatz' } } } as unknown as RennenSicht;
}

/** Datei erzeugen und wieder einlesen: je Blatt Name und Werte (leere Zellen als ''). */
async function einlesen(s: RennenSicht) {
  const blaetter = stoppuhrBlaetter(s);
  const buch = new ExcelJS.Workbook();
  await buch.xlsx.load(Buffer.from(xlsxMappe(blaetter)) as never);
  return buch.worksheets.map((blatt, i) => {
    const werte: Zellwert[][] = [];
    for (let r = 1; r <= blatt.rowCount; r++) {
      const zeile = blatt.getRow(r);
      werte.push(Array.from({ length: blaetter[i]!.zeilen[r - 1]!.length }, (_, c) => {
        const v = zeile.getCell(c + 1).value;
        return v === null || v === undefined ? '' : (v as Zellwert);
      }));
    }
    return { blatt, name: blatt.name, werte };
  });
}

describe('Stoppuhr als Excel-Datei', () => {
  it('zwei Blätter: die Übersicht je Person und alle Zeiten einzeln, mit Durchgang und Nummer', async () => {
    const s = sicht({ rundenKm: 0.4 }, (tipp, start) => {
      start('0:00');
      tipp('Noah', '1:38'); tipp('Mia', '1:55'); tipp('Noah', '3:18');
      start('10:00');
      tipp('Noah', '11:36');
    });
    const [a, b] = await einlesen(s);
    expect([a!.name, b!.name]).toEqual(['Übersicht', 'Alle Zeiten']);

    expect(a!.werte.slice(0, 4)).toEqual([['Bahntraining'], ['Stoppuhr · Runden à 400 m · ohne Wertung'], ['14.01.2027 · Sportplatz'], []]);
    expect(a!.werte[4]).toEqual(['Startnummer', 'Name', 'Runden', 'Beste', 'Durchschnitt', 'Letzte', 'Summe', 'Distanz (km)', 'Bestes Tempo (min/km)',
      'Durchgang 1 · Runden', 'Durchgang 1 · Beste', 'Durchgang 1 · Durchschnitt', 'Durchgang 2 · Runden', 'Durchgang 2 · Beste', 'Durchgang 2 · Durchschnitt']);
    // nach Startnummer, ohne Platz; Zahlen als Zahlen, Zeiten als Text wie in der App
    expect(a!.werte.slice(5)).toEqual([
      [1, 'Mia', 1, '1:55', '1:55', '1:55', '01:55', 0.4, '4:48', 1, '1:55', '1:55', 0, '', ''],
      [2, 'Noah', 3, '1:36', '1:38', '1:36', '04:54', 1.2, '4:00', 2, '1:38', '1:39', 1, '1:36', '1:36'],
      [3, 'Lina', 0, '', '', '', '', 0, '', 0, '', '', 0, '', '']
    ]);
    // die Kopfzeile ist fett und bleibt beim Scrollen stehen – auf beiden Blättern
    for (const x of [a!, b!]) {
      expect(x.blatt.getRow(5).getCell(1).font?.bold).toBe(true);
      expect(x.blatt.getRow(6).getCell(1).font?.bold).toBeFalsy();
      expect(x.blatt.views[0]).toMatchObject({ state: 'frozen', ySplit: 5 });
    }

    expect(b!.werte[4]).toEqual(['Startnummer', 'Name', 'Durchgang', 'Runde', 'Zeit', 'Sekunden', 'Tempo (min/km)', 'Uhr im Durchgang']);
    expect(b!.werte.slice(5)).toEqual([
      [1, 'Mia', 1, 1, '1:55', 115, '4:48', '01:55'],
      [2, 'Noah', 1, 1, '1:38', 98, '4:05', '01:38'],
      [2, 'Noah', 1, 2, '1:40', 100, '4:10', '03:18'],
      [2, 'Noah', 2, 1, '1:36', 96, '4:00', '01:36']
    ]);
  });

  it('ein Durchgang, ohne Länge: keine Spalten je Durchgang, keine Distanz, kein Tempo; die Spalte heißt wie die Zähleinheit', async () => {
    const s = sicht({ einheit: 'bahnen' }, (tipp, start) => { start('0:00'); tipp('Mia', '0:52'); tipp('Mia', '1:50'); });
    const [a, b] = await einlesen(s);
    expect(a!.werte[1]).toEqual(['Stoppuhr · Bahnen · ohne Wertung']);
    expect(a!.werte[4]).toEqual(['Startnummer', 'Name', 'Bahnen', 'Beste', 'Durchschnitt', 'Letzte', 'Summe']);
    expect(a!.werte[5]).toEqual([1, 'Mia', 2, '0:52', '0:55', '0:58', '01:50']);
    expect(b!.werte[4]).toEqual(['Startnummer', 'Name', 'Durchgang', 'Bahn', 'Zeit', 'Sekunden', 'Uhr im Durchgang']);
    expect(b!.werte.slice(5)).toEqual([[1, 'Mia', 1, 1, '0:52', 52, '00:52'], [1, 'Mia', 1, 2, '0:58', 58, '01:50']]);
  });

  it('einzeln gestartet: keine Durchgänge; „Alle Zeiten“ nennt statt der Uhr im Durchgang die Uhrzeit des Stopps', async () => {
    const s = sicht({ rundenKm: 0.1, startart: 'einzeln' }, (tipp, start) => {
      start('0:00');
      start('0:10', 'Mia'); start('0:13', 'Noah');
      tipp('Mia', '0:22'); tipp('Noah', '0:24');
      start('1:00', 'Mia'); tipp('Mia', '1:14');
      start('2:00', 'Lina'); // noch unterwegs: dieser Versuch hat keine Zeit
    });
    const [a, b] = await einlesen(s);
    expect(a!.werte[1]).toEqual(['Stoppuhr · Runden à 100 m · einzeln gestartet · ohne Wertung']);
    expect(a!.werte[4]).toEqual(['Startnummer', 'Name', 'Runden', 'Beste', 'Durchschnitt', 'Letzte', 'Summe', 'Distanz (km)', 'Bestes Tempo (min/km)']);
    expect(a!.werte.slice(5)).toEqual([
      [1, 'Mia', 2, '0:12', '0:13', '0:14', '00:26', 0.2, '2:00'],
      [2, 'Noah', 1, '0:11', '0:11', '0:11', '00:11', 0.1, '1:50'],
      [3, 'Lina', 0, '', '', '', '', 0, '']
    ]);
    expect(b!.werte[4]).toEqual(['Startnummer', 'Name', 'Runde', 'Zeit', 'Sekunden', 'Tempo (min/km)', 'Gestoppt um']);
    const uhrzeit = (zeit: string) => new Date(t(zeit)).toLocaleTimeString('de-DE');
    expect(b!.werte.slice(5)).toEqual([
      [1, 'Mia', 1, '0:12', 12, '2:00', uhrzeit('0:22')],
      [1, 'Mia', 2, '0:14', 14, '2:20', uhrzeit('1:14')],
      [2, 'Noah', 1, '0:11', 11, '1:50', uhrzeit('0:24')]
    ]);
  });
});
