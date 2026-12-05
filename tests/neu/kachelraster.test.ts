/*
  Kacheln in Race Control (app/src/app/kachelraster.ts, design/AENDERUNGEN.md „Race Control neu gestaltet“):
  Größe und Raster aus Platz und Teilnehmerzahl; Reihenfolge, die während einer Runde nicht springt.
*/
import { beforeEach, describe, it, expect } from 'vitest';
import { KACHEL, folgeDerRunde, kachelFolge, kachelRaster, kachelSchrift, rasterDerRunde, vergissKacheln } from '../../app/src/app/kachelraster';

// Flächen wie in design/screens/RaceControlNeu (iPad quer, 1180 × 820): ohne und mit angedocktem Zieleingabe-Fenster
const OFFEN = { b: 1132, h: 493 }, MIT_FENSTER = { b: 688, h: 493 };
const raster = (n: number, f: { b: number; h: number }) => kachelRaster(n, f.b, f.h);
const breite = (r: ReturnType<typeof kachelRaster>, b: number) => (b - (r.spalten - 1) * r.abstand) / r.spalten;

describe('Kachelraster: drei Stufen aus Platz und Teilnehmerzahl', () => {
  it('14 Läufer: große Kacheln, fünf Spalten, drei Zeilen – wie im Screen', () => {
    expect(raster(14, OFFEN)).toEqual({ art: 'gross', spalten: 5, zeilen: 3, hoehe: 156, abstand: 12 });
  });

  it('38 Läufer bei offenem Fenster: kompakte Kacheln, fünf Spalten, acht Zeilen, alle ohne Wischen', () => {
    expect(raster(38, MIT_FENSTER)).toEqual({ art: 'kompakt', spalten: 5, zeilen: 8, hoehe: 55, abstand: 7 });
  });

  it('100 Läufer: feste Mindestgröße 54 px, die Liste wischt; bei offenem Fenster fünf Spalten', () => {
    expect(raster(100, MIT_FENSTER)).toMatchObject({ art: 'wischen', spalten: 5, hoehe: 54 });
    expect(raster(100, OFFEN)).toMatchObject({ art: 'wischen', spalten: 8, hoehe: 54 });
  });

  it('die Grenzen ergeben sich aus dem Platz: so groß wie möglich, solange alle passen', () => {
    for (const f of [OFFEN, MIT_FENSTER, { b: 788, h: 850 }, { b: 1392, h: 570 }]) {
      let stufe = 0;
      for (let n = 1; n <= 150; n++) {
        const r = raster(n, f);
        const jetzt = ['gross', 'kompakt', 'wischen'].indexOf(r.art);
        expect(jetzt, `${n} auf ${f.b}×${f.h}`).toBeGreaterThanOrEqual(stufe); // mit mehr Teilnehmern nie eine größere Stufe
        stufe = jetzt;
        expect(breite(r, f.b)).toBeGreaterThanOrEqual(KACHEL.minBreite); // nie schmaler als 120 px
        expect(r.hoehe).toBeGreaterThanOrEqual(KACHEL.minHoehe);         // nie niedriger als 54 px
        expect(r.hoehe).toBeLessThanOrEqual(KACHEL.maxHoehe);
        if (r.art === 'gross') { expect(r.hoehe).toBeGreaterThanOrEqual(KACHEL.grossHoehe); expect(breite(r, f.b)).toBeGreaterThanOrEqual(KACHEL.grossBreite); }
        // ohne Wischen passen alle in die Fläche
        if (r.art !== 'wischen') {
          expect(r.spalten * r.zeilen).toBeGreaterThanOrEqual(n);
          expect(r.zeilen * r.hoehe + (r.zeilen - 1) * r.abstand).toBeLessThanOrEqual(f.h);
        } else if (n > 1) {
          // gewischt wird erst, wenn die Mindestgröße unterschritten würde
          const zeilen = Math.ceil(n / r.spalten);
          expect(zeilen * KACHEL.minHoehe + (zeilen - 1) * r.abstand).toBeGreaterThan(f.h);
        }
      }
    }
  });

  it('bis etwa 20 groß, bis etwa 40 kompakt, darüber wischen (iPad quer mit offenem Fenster)', () => {
    const bis = (art: string) => { let n = 0; while (raster(n + 1, MIT_FENSTER).art === art || (art === 'kompakt' && raster(n + 1, MIT_FENSTER).art === 'gross')) n++; return n; };
    expect(bis('gross')).toBe(16);
    expect(bis('kompakt')).toBe(40);
    // ohne Fenster ist mehr Platz: mehr Spalten, die Grenzen liegen höher
    expect(raster(28, OFFEN).art).toBe('gross');
    expect(raster(29, OFFEN).art).toBe('kompakt');
    expect(raster(64, OFFEN).art).toBe('kompakt');
    expect(raster(65, OFFEN).art).toBe('wischen');
  });

  it('bei offenem Fenster entsprechend weniger Spalten', () => {
    for (const n of [8, 14, 30, 38, 100]) expect(raster(n, MIT_FENSTER).spalten).toBeLessThan(raster(n, OFFEN).spalten);
  });

  it('wenige Teilnehmer: Kacheln werden nicht riesig', () => {
    expect(raster(1, OFFEN)).toMatchObject({ art: 'gross', spalten: 3, hoehe: 220 });
    expect(raster(3, OFFEN)).toMatchObject({ art: 'gross', spalten: 3, zeilen: 1, hoehe: 220 });
    expect(raster(5, OFFEN)).toMatchObject({ art: 'gross', spalten: 3, zeilen: 2 });
  });

  it('Smartphone: zwei Spalten mit fester Höhe 64 px, gleich wie viele', () => {
    for (const n of [2, 14, 100]) expect(kachelRaster(n, 366, 300)).toMatchObject({ art: 'wischen', spalten: 2, hoehe: 64, abstand: 7 });
  });

  it('ohne feste Höhe (die Seite wischt als Ganzes) gilt die Mindestgröße', () => {
    expect(kachelRaster(6, 800, 120, true)).toMatchObject({ art: 'wischen', spalten: 6, hoehe: 54 });
  });

  it('Schrift wächst mit der Kachel: Maße der Screens', () => {
    expect(kachelSchrift(raster(14, OFFEN))).toEqual({ nummer: 68, name: 22, stand: 14.5, rand: 15.5 });
    expect(kachelSchrift(raster(38, MIT_FENSTER))).toEqual({ nummer: 32, name: 14.5, stand: 12, rand: 10 });
    expect(kachelSchrift(raster(100, MIT_FENSTER))).toEqual({ nummer: 32, name: 14.5, stand: 12, rand: 10 });
    expect(kachelSchrift(kachelRaster(14, 366, 300))).toEqual({ nummer: 38, name: 16, stand: 12, rand: 12 });
  });
});

describe('Reihenfolge: Kacheln springen nie während einer Runde', () => {
  const l = (id: string, raus = false) => ({ id, raus });

  it('zu Beginn einer Runde: nach Startnummer, wer nicht mehr im Rennen ist, am Ende', () => {
    expect(kachelFolge(null, [l('01'), l('02', true), l('03'), l('04', true), l('05')])).toEqual(['01', '03', '05', '02', '04']);
  });

  it('während der Runde behält jede Kachel ihren Platz – bei Aufgabe, Ausscheiden und „nicht angetreten“', () => {
    const start = kachelFolge(null, [l('01'), l('02'), l('03'), l('04', true)]);
    expect(start).toEqual(['01', '02', '03', '04']);
    expect(kachelFolge(start, [l('01', true), l('02'), l('03', true), l('04', true)])).toEqual(start);
    // … und auch, wenn jemand wieder ins Rennen kommt (Aufgabe zurückgenommen)
    expect(kachelFolge(start, [l('01'), l('02'), l('03'), l('04')])).toEqual(start);
  });

  it('Nachmeldung: die neue Kachel kommt ans Ende, auch mit kleinerer Startnummer; alle anderen bleiben', () => {
    const start = kachelFolge(null, [l('01'), l('03'), l('05', true)]);
    expect(kachelFolge(start, [l('01'), l('02'), l('03'), l('05', true), l('06')])).toEqual(['01', '03', '05', '02', '06']);
  });

  it('wer gelöscht wird, verschwindet; die Reihenfolge der übrigen bleibt', () => {
    expect(kachelFolge(['01', '03', '02'], [l('01'), l('02')])).toEqual(['01', '02']);
  });

  describe('gemerkt je Event und Runde', () => {
    beforeEach(vergissKacheln);

    it('innerhalb der Runde bleibt die Reihenfolge stehen, mit der nächsten Runde wird neu einsortiert', () => {
      const vorher = [l('01'), l('02'), l('03')];
      expect(folgeDerRunde('e', 'runde 1', vorher)).toEqual(['01', '02', '03']);
      const danach = [l('01'), l('02', true), l('03')];
      expect(folgeDerRunde('e', 'runde 1', danach)).toEqual(['01', '02', '03']);
      expect(folgeDerRunde('e', 'pause 1', danach)).toEqual(['01', '03', '02']);
      expect(folgeDerRunde('e', 'runde 2', danach)).toEqual(['01', '03', '02']);
      // ein anderes Event hat seine eigene Reihenfolge
      expect(folgeDerRunde('f', 'runde 1', danach)).toEqual(['01', '03', '02']);
    });

    it('das Raster bleibt in der Runde stehen: Kommt jemand dazu und passt nicht mehr hinein, wird gewischt statt umgebaut', () => {
      folgeDerRunde('e', 'runde 1', [l('01')]);
      const vorher = rasterDerRunde('e', 'runde 1', 15, OFFEN.b, OFFEN.h);
      expect(vorher).toMatchObject({ art: 'gross', spalten: 5, zeilen: 3 });
      expect(rasterDerRunde('e', 'runde 1', 16, OFFEN.b, OFFEN.h)).toEqual(vorher);
      // andere Fläche (Fenster geöffnet, Gerät gedreht) oder neue Runde: Das Raster wird neu berechnet
      expect(rasterDerRunde('e', 'runde 1', 16, MIT_FENSTER.b, MIT_FENSTER.h)).toEqual(kachelRaster(16, MIT_FENSTER.b, MIT_FENSTER.h));
      folgeDerRunde('e', 'runde 2', [l('01')]);
      expect(rasterDerRunde('e', 'runde 2', 16, OFFEN.b, OFFEN.h)).toEqual(kachelRaster(16, OFFEN.b, OFFEN.h));
    });
  });
});
