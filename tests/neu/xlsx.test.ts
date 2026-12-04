/*
  Ergebnisliste als Excel-Datei (design/AENDERUNGEN.md, „Ergebnis exportieren“, entschieden am 04.12.2026).
  Die erzeugte Datei wird mit einem unabhängigen Leseprogramm (ExcelJS) wieder geöffnet: eine Spalte pro Wert,
  Kopfzeile, Zeiten als Text im angezeigten Format, Plätze, Runden und Startnummern als Zahlen – dieselben Inhalte
  wie die bisherige CSV.
*/
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { eventDateiName } from '../../app/src/app/datei';
import { xlsxDatei } from '../../app/src/app/xlsx';
import type { Zellwert } from '../../app/src/app/xlsx';
import { openApp } from '../treiber/neu';
import { T0, t } from '../hilfen/zeit.js';

type Opt = Parameters<ReturnType<typeof openApp>['setup']>[0];
const neu = (o: Opt) => openApp().setup({ scansperre: false, nachfrage: false, ...o });

/** Datei erzeugen und wieder einlesen: das Blatt und alle Werte (leere Zellen als ''). */
async function einlesen(zeilen: Zellwert[][], kopfzeile?: number) {
  const buch = new ExcelJS.Workbook();
  await buch.xlsx.load(Buffer.from(xlsxDatei(zeilen, { blatt: 'Ergebnisliste', ...(kopfzeile !== undefined ? { kopfzeile } : {}) })) as never);
  expect(buch.worksheets).toHaveLength(1);
  const blatt = buch.worksheets[0]!;
  const werte: Zellwert[][] = [];
  for (let r = 1; r <= blatt.rowCount; r++) {
    const zeile = blatt.getRow(r);
    werte.push(Array.from({ length: zeilen[r - 1]!.length }, (_, c) => {
      const v = zeile.getCell(c + 1).value;
      return v === null || v === undefined ? '' : (v as Zellwert);
    }));
  }
  return { blatt, werte };
}

describe('Ergebnisliste als Excel-Datei', () => {
  it('Klassisches Rennen: jede Zelle kommt so zurück, wie sie geschrieben wurde – Zahlen als Zahlen, Zeiten als Text', async () => {
    const app = neu({ mode: 'race', laps: 3, distanceKm: 1, participants: ['Anna', 'Ben', 'Cleo'] });
    app.dns('Cleo', true);
    app.start(T0);
    for (const [wer, zeit] of [['Anna', '4:00'], ['Ben', '4:10'], ['Anna', '8:05'], ['Ben', '8:30'], ['Anna', '12:00']] as const) app.finish(wer, t(zeit));
    const tabelle = app.tabelle();
    const { blatt, werte } = await einlesen(tabelle, 1);

    expect(blatt.name).toBe('Ergebnisliste');
    expect(werte).toEqual(tabelle);
    expect(werte[0]).toEqual(['Klassisches Rennen']);
    expect(werte[1]!.slice(0, 4)).toEqual(['Platz', 'Name', 'Startnummer', 'Runden geschafft']);
    // eine Spalte pro Wert: Platz, Startnummer und Runden sind Zahlen, Zeiten bleiben Text im angezeigten Format
    expect(werte[2]!.slice(0, 6)).toEqual([1, 'Anna', 1, 3, '04:00', '4:00']);
    expect(werte[2]!.at(-1)).toBe('12:00');
    expect(werte[3]!.slice(0, 4)).toEqual([2, 'Ben', 2, 2]);
    expect(werte[4]!.slice(0, 4)).toEqual(['Nicht angetreten', 'Cleo', 3, 0]);
    // dieselben Inhalte wie die CSV
    expect(werte.map(z => z.map(String))).toEqual(app.csv());
    // die Kopfzeile ist fett und bleibt beim Scrollen stehen
    expect(blatt.getRow(2).getCell(1).font?.bold).toBe(true);
    expect(blatt.getRow(3).getCell(1).font?.bold).toBeFalsy();
    expect(blatt.views[0]).toMatchObject({ state: 'frozen', ySplit: 2 });
  });

  it('Pace Up: Strafen, Gesamtzeit und Präzision; die Gleichstands-Auswahl gilt auch hier', async () => {
    const app = neu({ mode: 'pizza', laps: 2, distanceKm: 1, participants: ['Anna', 'Ben', 'Cleo'], gleichstand: 'fortlaufend' });
    app.round(T0, { Anna: '5:00', Ben: '5:00', Cleo: '6:00' });
    app.round(T0 + 20 * 60_000, { Anna: '4:50', Ben: '4:50', Cleo: '5:40' });
    const tabelle = app.tabelle();
    const { werte } = await einlesen(tabelle, 0);
    expect(werte).toEqual(tabelle);
    expect(werte[0]!.slice(0, 2)).toEqual(['Platz', 'Name']);
    expect(werte.slice(1).map(z => z[0])).toEqual([1, 1, 2]);
    expect(werte.map(z => z.map(String))).toEqual(app.csv());
  });

  it('Sonderzeichen, Umlaute und Emoji in Namen; Leerzellen bleiben leer', async () => {
    const zeilen: Zellwert[][] = [['Platz', 'Name', 'Notiz'], [1, 'Zoë & „Max“ <3', ''], [2, 'Ünal "Ü" \'O\' 🏃', 'a;b,c'], ['', ' führendes Leerzeichen', 1.5]];
    const { werte } = await einlesen(zeilen, 0);
    expect(werte).toEqual(zeilen);
  });

  it('mehr als 26 Spalten (AA, AB …) und viele Zeilen', async () => {
    const kopf = Array.from({ length: 40 }, (_, i) => `Spalte ${i + 1}`);
    const zeilen: Zellwert[][] = [kopf, ...Array.from({ length: 300 }, (_, r) => kopf.map((_, c) => (c % 2 ? `${r}:${c}` : r * 100 + c)))];
    const { blatt, werte } = await einlesen(zeilen, 0);
    expect(werte).toEqual(zeilen);
    expect(blatt.getCell('AN301').value).toBe('299:39');
  });

  it('ohne Zeiten: nur Kopf und Namen, die Datei ist trotzdem gültig', async () => {
    const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', distanceKm: 5, participants: ['Anna'] });
    const { werte } = await einlesen(app.tabelle(), 1);
    expect(werte).toEqual([['Klassisches Rennen'], ['Platz', 'Name', 'Startnummer', 'Runden geschafft', 'Runde 1 Zeit', 'Runde 1 Pace', 'Schnellste Runde', 'Gesamtzeit'], ['', 'Anna', 1, 0, '', '', '', '']]);
  });

  it('Dateiname aus Eventname und Datum, z. B. „Lauftreff-Abend 2026-12-04.xlsx“', () => {
    const heute = new Date(2026, 11, 4, 18, 30);
    expect(eventDateiName('Lauftreff-Abend', '2026-12-04', 'xlsx', 'Ergebnisliste', heute)).toBe('Lauftreff-Abend 2026-12-04.xlsx');
    expect(eventDateiName('Lauftreff-Abend', '', 'xlsx', 'Ergebnisliste', heute)).toBe('Lauftreff-Abend 2026-12-04.xlsx');
    expect(eventDateiName('Sommerlauf 2027', '2027-06-20', 'xlsx', 'Ergebnisliste', heute)).toBe('Sommerlauf 2027 2027-06-20.xlsx');
    expect(eventDateiName('Kids/Run: „Groß“?', '2027-06-20', 'xlsx', 'Ergebnisliste', heute)).toBe('Kids-Run- „Groß“ 2027-06-20.xlsx');
    expect(eventDateiName('  ', '', 'xlsx', 'Ergebnisliste', heute)).toBe('Ergebnisliste 2026-12-04.xlsx');
  });
});
