/*
  Ergebnis als CSV – was die neue App über 2.1 hinaus festlegt (der gemeinsame Aufbau steht in allgemein.test.js):
  Gleichstands-Auswahl des Events, „Nicht angetreten“, Klassisches Rennen über eine Strecke und mit fester Zeit.
*/
import { describe, expect, it } from 'vitest';
import { openApp } from '../treiber/neu';
import { T0, t } from '../hilfen/zeit.js';

type Opt = Parameters<ReturnType<typeof openApp>['setup']>[0];
const neu = (o: Opt) => openApp().setup({ scansperre: false, nachfrage: false, ...o });

describe('CSV: Gleichstand', () => {
  const lauf = (gleichstand?: 'fortlaufend') => {
    const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', distanceKm: 5, participants: ['Anna', 'Ben', 'Cleo', 'Dana'], ...(gleichstand ? { gleichstand } : {}) });
    app.start(T0);
    for (const [wer, zeit] of [['Anna', '20:00'], ['Ben', '20:00.400'], ['Cleo', '21:00'], ['Dana', '22:00']] as const) app.finish(wer, t(zeit));
    return app.csv().slice(2).map(z => [z[0], z[1]]);
  };

  it('Standard: gleiche Zeit ist derselbe Platz, der nächste Platz wird übersprungen (1, 1, 3, 4)', () => {
    expect(lauf()).toEqual([['1', 'Anna'], ['1', 'Ben'], ['3', 'Cleo'], ['4', 'Dana']]);
  });

  it('„Plätze fortlaufend“ gilt auch im Export (1, 1, 2, 3)', () => {
    expect(lauf('fortlaufend')).toEqual([['1', 'Anna'], ['1', 'Ben'], ['2', 'Cleo'], ['3', 'Dana']]);
  });

  it('Pace Up: die Gleichstands-Auswahl gilt für die Plätze der Gesamtwertung', () => {
    const lauf2 = (gleichstand?: 'fortlaufend') => {
      const app = neu({ mode: 'pizza', laps: 1, distanceKm: 1, participants: ['Anna', 'Ben', 'Cleo'], ...(gleichstand ? { gleichstand } : {}) });
      app.round(T0, { Anna: '5:00', Ben: '5:00', Cleo: '6:00' });
      return app.csv().slice(1).map(z => z[0]);
    };
    expect(lauf2()).toEqual(['1', '1', '3']);
    expect(lauf2('fortlaufend')).toEqual(['1', '1', '2']);
  });
});

describe('CSV: Klassisches Rennen in der neuen App', () => {
  it('eine Strecke: Zielzeit als Runde 1 und Gesamtzeit; wer nicht angetreten ist, steht so in der Spalte Platz', () => {
    const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', distanceKm: 5, participants: ['Anna', 'Ben', 'Cleo'] });
    app.dns('Cleo', true);
    app.start(T0);
    app.finish('Ben', t('24:10'));
    expect(app.csv()).toEqual([
      ['Klassisches Rennen'],
      ['Platz', 'Name', 'Startnummer', 'Runden geschafft', 'Runde 1 Zeit', 'Runde 1 Pace', 'Schnellste Runde', 'Gesamtzeit'],
      ['1', 'Ben', '2', '1', '24:10', '4:50', '24:10', '24:10'],
      ['', 'Anna', '1', '0', '', '', '', ''],
      ['Nicht angetreten', 'Cleo', '3', '0', '', '', '', '']
    ]);
  });

  it('feste Zeit: so viele Rundenspalten, wie jemand gelaufen ist', () => {
    const app = neu({ mode: 'race', wertungsart: 'zeit', dauerSec: 600, distanceKm: 0.4, participants: ['Anna', 'Ben'] });
    app.start(T0);
    app.finish('Anna', t('2:00')); app.finish('Ben', t('2:30')); app.finish('Anna', t('4:10')); app.finish('Anna', t('6:30'));
    const zeilen = app.csv();
    expect(zeilen[1]).toEqual(['Platz', 'Name', 'Startnummer', 'Runden geschafft', 'Runde 1 Zeit', 'Runde 1 Pace', 'Runde 2 Zeit', 'Runde 2 Pace', 'Runde 3 Zeit', 'Runde 3 Pace', 'Schnellste Runde', 'Gesamtzeit']);
    expect(zeilen[2]).toEqual(['1', 'Anna', '1', '3', '02:00', '5:00', '02:10', '5:25', '02:20', '5:50', '02:00', '06:30']);
    expect(zeilen[3]!.slice(0, 6)).toEqual(['2', 'Ben', '2', '1', '02:30', '6:15']);
  });

  it('ohne Zeiten: nur Kopf und Namen, keine Fehler', () => {
    const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', distanceKm: 5, participants: ['Anna'] });
    expect(app.csv()).toEqual([['Klassisches Rennen'], ['Platz', 'Name', 'Startnummer', 'Runden geschafft', 'Runde 1 Zeit', 'Runde 1 Pace', 'Schnellste Runde', 'Gesamtzeit'], ['', 'Anna', '1', '0', '', '', '', '']]);
    expect(app.csvText().charCodeAt(0)).toBe(0xfeff);
  });
});
