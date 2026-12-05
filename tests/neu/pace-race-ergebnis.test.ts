/*
  Pace Race: Leaderboard, Endstand, Siegerehrung, Läufer-Details, Urkunde, Ergebnisbild und Excel-Liste
  (Teilpaket 2.8, design/AENDERUNGEN.md „Pace Race für die Beta“, Screen LeaderboardPaceRace).
  Gewertet wird nur nach der Rundenzahl – nirgends steht eine Gesamtzeit. Wo ein Limit steht, steht das Tempo dabei.
*/
import { describe, it, expect } from 'vitest';
import { urkunden } from '../../app/src/app/druck';
import { bildSeiten, detail, ehrung, hatAlleRunden, karten, tabelle, zielLeiste } from '../../app/src/app/ergebnis';
import type { Tabelle } from '../../app/src/app/ergebnis';
import type { RennenSicht } from '../../app/src/app/useRennen';
import { STANDARD_OPTIONEN } from '../../app/src/daten';
import { status, wertung, zustand } from '../../app/src/rennlogik';
import { openApp } from '../treiber/neu';
import { T0, t } from '../hilfen/zeit.js';

type App = ReturnType<typeof openApp>;
const event = { id: 'e', name: 'Lauftreff-Abend', datum: '2026-12-04', ort: 'Sportplatz am Kurpark', erstelltAm: 0, geaendertAm: 0 };
const sicht = (app: App): RennenSicht => {
  const rennen = app.rennen;
  return { id: 'e', rennen, z: zustand(rennen), st: { ...status(rennen), offen: [] }, W: wertung(rennen), optionen: STANDARD_OPTIONEN, daten: { event } } as unknown as RennenSicht;
};
/** Zeilen als Text: „Platz Name | Zeit Abstand | …“ */
const text = (tab: Tabelle) => tab.zeilen.map(z => [`${z.platz} ${z.name}`, ...z.zellen.map(c => [c.text, c.unter].filter(Boolean).join(' '))].join(' | '));
const zeile = (tab: Tabelle, name: string) => tab.zeilen.find(z => z.name === name)!;

/** 1,2 km, Limit 8:00, jede Runde 0:30 kürzer. Emil ist nicht angetreten. */
function lauf(bis: 'runde3' | 'pause3' | 'ende', mehr: Parameters<App['setup']>[0] = {}) {
  const app = openApp().setup({ mode: 'pace', limitSec: 480, limitStep: 30, distanceKm: 1.2, scansperre: false, nachfrage: false, participants: ['Anna', 'Ben', 'Cleo', 'Dana', 'Emil'], ...mehr });
  app.dns('Emil', true);
  app.round(T0, { Anna: '5:12', Ben: '5:44', Cleo: '6:48', Dana: '7:55' });
  app.round(t('10:00'), { Anna: '4:58', Ben: '5:30', Cleo: '7:20' });
  app.closeRound(t('17:30'));            // Dana war nicht zurück
  app.setLapTime('Cleo', 2, '7:44');     // korrigiert: 0:14 über dem Limit von 7:30 (nach dem Zielschluss wird nichts mehr erfasst)
  app.start(t('20:00'));                 // Runde 3: Limit 7:00
  app.finish('Anna', t('24:10'));
  if (bis === 'runde3') return app;
  app.finish('Ben', t('26:59'));         // alle zurück: Runde sofort abgeschlossen
  if (bis === 'pause3') return app;
  app.start(t('30:00'));                 // Runde 4: Limit 6:30
  app.setDnf('Ben', true);
  app.finish('Anna', t('34:00'));
  return app;
}

describe('Pace Race · Leaderboard während des Rennens', () => {
  it('Spalten: die letzten drei Runden mit Limit und Tempo im Kopf, rechts die Runden – keine Gesamtzeit', () => {
    const tab = tabelle(sicht(lauf('runde3')));
    expect(tab.spalten.map(sp => [sp.titel, sp.unter ?? ''])).toEqual([
      ['Runde 1', 'Limit 8:00 · 6:40/km'], ['Runde 2', 'Limit 7:30 · 6:15/km'], ['Runde 3', 'läuft · Limit 7:00 · 5:50/km'], ['Runden', '']
    ]);
    expect(tab.spalten.map(sp => !!sp.laeuft)).toEqual([false, false, true, false]);
    expect(tab.spalten.map(sp => sp.titel)).not.toContain('Gesamt');
  });

  it('Zellen: Rundenzeit mit Abstand zum Limit; zu spät oder nicht zurück als markierte Zelle „✕ raus“', () => {
    const tab = tabelle(sicht(lauf('runde3')));
    expect(text(tab)).toEqual([
      '1 Anna | 05:12 −2:48 ✓ | 04:58 −2:32 ✓ | 04:10 −2:50 ✓ | 3 beste 04:10',
      '2 Ben | 05:44 −2:16 ✓ | 05:30 −2:00 ✓ | unterwegs | 2 beste 05:30',
      '3 Cleo | 06:48 −1:12 ✓ | 07:44 +0:14 ✕ raus |  | 1 beste 06:48',
      '3 Dana | 07:55 −0:05 ✓ | — ✕ raus |  | 1 beste 07:55',
      '– Emil |  |  |  | nicht angetreten'
    ]);
    expect(zeile(tab, 'Cleo').zellen[1]).toMatchObject({ art: 'raus' });
    expect(zeile(tab, 'Dana').zellen[1]).toMatchObject({ art: 'raus' });
    // der Abstand der laufenden Runde ist grün
    expect(zeile(tab, 'Anna').zellen[2]).toMatchObject({ art: 'frisch' });
    expect(zeile(tab, 'Anna').zellen[1]!.art).toBeUndefined();
  });

  it('wer im Limit im Ziel ist, hat die Runde schon; wer ausgeschieden ist, steht mit der Runde hinter der Startnummer – ohne Medaillenfarbe', () => {
    const tab = tabelle(sicht(lauf('runde3')));
    expect(tab.zeilen.map(z => z.rang)).toEqual(['erster', 'zweiter', 'sonst', 'sonst', 'ohne']);
    expect(tab.zeilen.map(z => z.zusatz ?? '')).toEqual(['', '', 'raus in Runde 2', 'raus in Runde 2', '']);
    expect(tab.zeilen.map(z => z.matt)).toEqual([false, false, true, true, true]);
    expect(tab.zeilen.every(z => !('hervor' in z))).toBe(true);
  });

  it('in der Pause teilen sich alle, die weiter sind, Platz 1', () => {
    const tab = tabelle(sicht(lauf('pause3')));
    expect(text(tab).slice(0, 2)).toEqual([
      '1 Anna | 05:12 −2:48 ✓ | 04:58 −2:32 ✓ | 04:10 −2:50 ✓ | 3 beste 04:10',
      '1 Ben | 05:44 −2:16 ✓ | 05:30 −2:00 ✓ | 06:59 −0:01 ✓ | 3 beste 05:30'
    ]);
    expect(tab.spalten[2]).toMatchObject({ titel: 'Runde 3', unter: 'Limit 7:00 · 5:50/km' });
    expect(tab.zeilen.map(z => z.rang)).toEqual(['erster', 'erster', 'sonst', 'sonst', 'ohne']);
  });

  it('vor dem Start: keine Rundenspalten, niemand hat einen Platz', () => {
    const app = openApp().setup({ mode: 'pace', participants: ['Anna', 'Ben'] });
    const tab = tabelle(sicht(app));
    expect(tab.spalten.map(sp => sp.titel)).toEqual(['Runden']);
    expect(text(tab)).toEqual(['– Anna | ', '– Ben | ']);
    expect(tab.infoFett).toBe('Noch nicht gestartet');
  });

  it('in der ersten Runde hat nur einen Platz, wer schon im Limit im Ziel ist', () => {
    const app = openApp().setup({ mode: 'pace', limitSec: 480, limitStep: 30, distanceKm: 1, scansperre: false, nachfrage: false, participants: ['Anna', 'Ben'] });
    app.start(T0);
    app.finish('Ben', t('5:00'));
    expect(text(tabelle(sicht(app)))).toEqual(['1 Ben | 05:00 −3:00 ✓ | 1 beste 05:00', '– Anna | unterwegs | 0']);
  });

  it('Ziel-Leiste: wer in der laufenden Runde noch erfasst werden kann – in der Pause niemand', () => {
    expect(zielLeiste(sicht(lauf('runde3'))).map(p => p.name)).toEqual(['Ben']);
    expect(zielLeiste(sicht(lauf('pause3')))).toEqual([]);
  });
});

describe('Pace Race · Endstand und Siegerehrung', () => {
  it('Endstand: die letzten drei Runden und die Rundenzahl; Medaillenfarben für die Plätze 1 bis 3', () => {
    const s = sicht(lauf('ende'));
    expect(s.st.phase).toBe('beendet');
    const tab = tabelle(s);
    expect(tab.spalten.map(sp => sp.titel)).toEqual(['Runde 2', 'Runde 3', 'Runde 4', 'Runden']);
    expect(text(tab)).toEqual([
      '1 Anna | 04:58 −2:32 ✓ | 04:10 −2:50 ✓ | 04:00 −2:30 ✓ | 4 beste 04:00',
      '2 Ben | 05:30 −2:00 ✓ | 06:59 −0:01 ✓ | — aufgegeben | 3 beste 05:30',
      '3 Cleo | 07:44 +0:14 ✕ raus |  |  | 1 beste 06:48',
      '3 Dana | — ✕ raus |  |  | 1 beste 07:55',
      '– Emil |  |  |  | nicht angetreten'
    ]);
    expect(tab.zeilen.map(z => z.rang)).toEqual(['erster', 'zweiter', 'dritter', 'dritter', 'ohne']);
    expect(tab.zeilen.map(z => z.zusatz ?? '')).toEqual(['', 'aufgegeben', 'raus in Runde 2', 'raus in Runde 2', '']);
    expect(tab.infoFett).toBe('Endstand nach 4 Runden');
    expect(tab.fuss).toContain('gleiche Rundenzahl = gleicher Platz');
  });

  it('„Alle Runden“ zeigt alle Runden in derselben Form; den Umschalter gibt es ab der vierten Runde', () => {
    const s = sicht(lauf('ende'));
    expect(hatAlleRunden(s)).toBe(true);
    const tab = tabelle(s, true);
    expect(tab.spalten.map(sp => sp.titel)).toEqual(['Runde 1', 'Runde 2', 'Runde 3', 'Runde 4', 'Runden']);
    expect(text(tab)[2]).toBe('3 Cleo | 06:48 −1:12 ✓ | 07:44 +0:14 ✕ raus |  |  | 1 beste 06:48');
    expect(hatAlleRunden(sicht(lauf('pause3')))).toBe(false);
  });

  it('auf dem Smartphone bleiben im Endstand nur Platz, Name und Runden: Die Rundenspalten sind als „nur breit“ markiert', () => {
    const tab = tabelle(sicht(lauf('ende')));
    expect(tab.spalten.map(sp => !!sp.nurBreit)).toEqual([true, true, true, false]);
  });

  it('Sieger-Karte: Runden, Limit der letzten Runde und „Als Letzte(r) im Rennen“', () => {
    expect(karten(sicht(lauf('ende')), false).sieg).toEqual({ namen: ['Anna'], text: '4 Runden · Limit in der letzten Runde: 6:30 · Als Letzte(r) im Rennen' });
  });

  it('Siegerehrung: groß die Runden statt einer Zeit; gleiche Rundenzahl steht gemeinsam auf einer Stufe', () => {
    const e = ehrung(sicht(lauf('ende')), false);
    expect(e.kopf).toBe('Pace Race · Endstand nach 4 Runden');
    expect(e.titel).toBe('Anna gewinnt!');
    expect(e.zeile).toBe('4 Runden · 4,8 km · Limit in der letzten Runde: 6:30 · schnellste Runde 4:00');
    expect(e.stufen).toEqual([
      { platz: 1, personen: [{ name: 'Anna', text: 'Als Letzte(r) im Rennen' }], gross: '4', einheit: 'Runden', hinweis: '4,8 km' },
      { platz: 2, personen: [{ name: 'Ben', text: 'aufgegeben' }], gross: '3', einheit: 'Runden', hinweis: '3,6 km' },
      { platz: 3, personen: [{ name: 'Cleo', text: 'raus in Runde 2' }, { name: 'Dana', text: 'raus in Runde 2' }], gross: '1', einheit: 'Runde', hinweis: '1,2 km · geteilter Platz' }
    ]);
  });

  it('scheiden die Letzten gemeinsam aus, gewinnen sie zusammen – ohne „Als Letzte(r) im Rennen“', () => {
    const app = openApp().setup({ mode: 'pace', limitSec: 480, limitStep: 30, distanceKm: 1, scansperre: false, nachfrage: false, participants: ['Anna', 'Ben', 'Cleo'] });
    app.round(T0, { Anna: '7:00', Ben: '7:10' });
    app.closeRound(t('8:00'));
    app.start(t('10:00'));
    app.closeRound(t('17:30'));
    const s = sicht(app);
    expect(karten(s, false).sieg).toEqual({ namen: ['Anna', 'Ben'], text: '1 Runde · Limit in der letzten Runde: 8:00' });
    expect(ehrung(s, false).titel).toBe('Anna und Ben gewinnen!');
  });

  it('Ergebnisbild: je Person die Rundenzahl', () => {
    const [bild] = bildSeiten(sicht(lauf('ende')), '4. Dezember 2026');
    expect(bild).toMatchObject({ format: 'Pace Race · Runden à 1,2 km', stand: 'Endstand nach 4 Runden' });
    expect(bild!.zeilen).toEqual([
      { platz: '1', name: 'Anna', text: '4 Runden' }, { platz: '2', name: 'Ben', text: '3 Runden' }, { platz: '3', name: 'Cleo', text: '1 Runde' },
      { platz: '3', name: 'Dana', text: '1 Runde' }, { platz: '–', name: 'Emil', text: 'nicht angetreten' }
    ]);
  });
});

describe('Pace Race · Läufer-Details', () => {
  it('je Runde das Limit und der Abstand dazu; Kennzahlen ohne Gesamtzeit', () => {
    const s = sicht(lauf('ende'));
    const cleo = detail(s, s.rennen.teilnehmer.find(p => p.name === 'Cleo')!.id)!;
    expect(cleo.stand).toBe('Platz 3 (geteilt) · raus in Runde 2');
    expect(cleo.runden.map(r => [r.runde, r.zeit, r.pace, r.hinweis, r.art])).toEqual([
      [1, '6:48', '5:40', 'Limit 8:00 · −1:12 ✓', 'gruen'],
      [2, '7:44', '6:27', 'Limit 7:30 · +0:14 ✕ raus', 'rot']
    ]);
    expect(cleo.werte).toEqual([{ titel: 'Runden', wert: '1' }, { titel: 'Schnellste Runde', wert: '6:48' }, { titel: 'Ausgeschieden', wert: 'Runde 2' }]);
    const dana = detail(s, s.rennen.teilnehmer.find(p => p.name === 'Dana')!.id)!;
    expect(dana.runden[1]).toMatchObject({ runde: 2, zeit: '–', hinweis: 'nicht im Ziel · ✕ raus', art: 'rot' });
    const anna = detail(s, s.rennen.teilnehmer.find(p => p.name === 'Anna')!.id)!;
    expect(anna.stand).toBe('Platz 1 · Endstand');
    expect(anna.werte[2]).toEqual({ titel: 'Ausgeschieden', wert: '–' });
  });

  it('während der Runde: „im Rennen“, die laufende Runde mit ihrem Limit', () => {
    const s = sicht(lauf('runde3'));
    const ben = detail(s, s.rennen.teilnehmer.find(p => p.name === 'Ben')!.id)!;
    expect(ben.stand).toBe('Platz 2 · im Rennen');
    expect(ben.runden[2]).toMatchObject({ runde: 3, zeit: '–', hinweis: 'Limit 7:00 · unterwegs' });
  });
});

describe('Pace Race · Urkunde', () => {
  it('groß die geschafften Runden, daneben das Limit der letzten Runde mit Tempo und die Rundenzeiten; für die Siegerin „Als Letzte(r) im Rennen“', () => {
    const { kopf, liste } = urkunden(sicht(lauf('ende')), false);
    expect(kopf).toMatchObject({ format: 'pace-race' });
    expect(liste.map(u => `${u.name}: ${u.platz ? u.platz.zahl + '.' : 'ohne'}`)).toEqual(['Anna: 1.', 'Ben: 2.', 'Cleo: 3.', 'Dana: 3.']);
    const anna = liste[0]!;
    expect(anna.unter).toBe('Startnummer 01 · Pace Race');
    expect(anna.zusatz).toEqual(['Als Letzte(r) im Rennen']);
    expect(anna.werte).toEqual([
      { titel: 'Runden', wert: '4', unter: '4,8 km' },
      { titel: 'Letztes Limit', wert: '6:30', unter: 'Runde 4 · 5:25 min/km' },
      { titel: 'Schnellste Runde', wert: '4:00', unter: 'Runde 4 · 3:20 min/km' }
    ]);
    expect(anna.runden.map(r => `R${r.nr} ${r.zeit}`)).toEqual(['R1 5:12', 'R2 4:58', 'R3 4:10', 'R4 4:00']);
    expect(anna.werte.map(w => w.titel)).not.toContain('Gesamtzeit');
  });

  it('eine Runde über dem Limit steht nicht bei den geschafften Runden', () => {
    const cleo = urkunden(sicht(lauf('ende')), false).liste.find(u => u.name === 'Cleo')!;
    expect(cleo.zusatz).toEqual([]);
    expect(cleo.runden.map(r => `R${r.nr} ${r.zeit}`)).toEqual(['R1 6:48']);
    expect(cleo.werte.slice(0, 2)).toEqual([{ titel: 'Runden', wert: '1', unter: '1,2 km' }, { titel: 'Letztes Limit', wert: '8:00', unter: 'Runde 1 · 6:40 min/km' }]);
  });

  it('wer keine Runde im Limit geschafft hat, bekommt trotzdem eine Urkunde – mit 0 Runden', () => {
    const app = openApp().setup({ mode: 'pace', limitSec: 480, limitStep: 30, distanceKm: 1, scansperre: false, nachfrage: false, participants: ['Anna', 'Ben', 'Cleo'] });
    app.round(T0, { Anna: '7:00', Ben: '7:10', Cleo: '7:50' });
    app.setLapTime('Cleo', 1, '8:20');   // korrigiert: über dem Limit
    app.round(t('10:00'), { Anna: '7:00' });
    app.closeRound(t('17:30'));
    const cleo = urkunden(sicht(app), false).liste.find(u => u.name === 'Cleo')!;
    expect(cleo.runden).toEqual([]);
    expect(cleo.werte).toEqual([{ titel: 'Runden', wert: '0', unter: '' }, { titel: 'Letztes Limit', wert: '–', unter: '' }, { titel: 'Schnellste Runde', wert: '–', unter: '' }]);
  });
});

describe('Pace Race · Excel-Liste', () => {
  it('ohne „Gesamtzeit“: Rundenzahl, „Ausgeschieden in Runde“, Grund, die Rundenzeiten und die schnellste Runde bleiben', () => {
    const app = lauf('ende');
    const zeilen = app.tabelle();
    expect(zeilen[0]).toEqual(['Pace Race']);
    expect(zeilen[1]).toEqual(['Platz', 'Name', 'Startnummer', 'Runden geschafft', 'Ausgeschieden in Runde', 'Grund',
      'Runde 1 Zeit', 'Runde 1 Pace', 'Runde 2 Zeit', 'Runde 2 Pace', 'Runde 3 Zeit', 'Runde 3 Pace', 'Runde 4 Zeit', 'Runde 4 Pace', 'Schnellste Runde']);
    expect(zeilen.slice(2)).toEqual([
      [1, 'Anna', 1, 4, '', '', '05:12', '4:20', '04:58', '4:08', '04:10', '3:28', '04:00', '3:20', '04:00'],
      [2, 'Ben', 2, 3, 4, 'aufgegeben', '05:44', '4:47', '05:30', '4:35', '06:59', '5:49', 'aufgegeben', '', '05:30'],
      [3, 'Cleo', 3, 1, 2, 'Zeitlimit', '06:48', '5:40', '07:44 (zu spät)', '6:27', '', '', '', '', '06:48'],
      [3, 'Dana', 4, 1, 2, 'Zeitlimit', '07:55', '6:36', 'nicht im Ziel', '', '', '', '', '', '07:55'],
      ['Nicht angetreten', 'Emil', 5, 0, '', '', '', '', '', '', '', '', '', '', '']
    ]);
  });

  it('die CSV-Fassung bleibt aufgebaut wie in App 2.1 (mit „Gesamtzeit“), damit die gemeinsamen Tests weiter gelten', () => {
    const kopf = lauf('ende').csv()[1]!;
    expect(kopf.at(-1)).toBe('Gesamtzeit');
  });

  it('die anderen Formate behalten die Spalte „Gesamtzeit“', () => {
    const app = openApp().setup({ mode: 'race', laps: 2, distanceKm: 1, scansperre: false, nachfrage: false, participants: ['Anna'] });
    app.start(T0);
    app.finish('Anna', t('4:00'));
    expect(app.tabelle()[1]!.at(-1)).toBe('Gesamtzeit');
  });
});
