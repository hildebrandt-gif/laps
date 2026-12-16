/*
  Schätzlauf (Teilpaket 3.3): Regeln aus design/AENDERUNGEN.md („Schätzlauf: Regeln und Screens“) und docs/05.
  Kein Format aus App 2.1 – deshalb stehen die Regeln hier als Tests, nicht in den gemeinsamen Testfällen.
*/
import { describe, it, expect } from 'vitest';
import { ausfuehren, hatScansperre, kannStartZurueck, nachmelden, standardRegeln, status, wertung, zustand } from '../../app/src/rennlogik';
import type { Kommando, Regeln, Rennen, Teilnehmer } from '../../app/src/rennlogik';
import { T0, t, ms } from '../hilfen/zeit.js';

type Person = [name: string, prognose?: string];
/** Das Feld der Vorlage (design/paket3/schaetzlauf): fünf mit Prognose, Finn ohne. */
const FELD: Person[] = [['Mia', '27:30'], ['Noah', '24:00'], ['Lina', '29:00'], ['Paul', '26:00'], ['Ella', '25:30'], ['Finn']];
const ZEITEN = { Noah: '24:41', Ella: '25:09', Paul: '27:12', Mia: '27:18', Lina: '28:56', Finn: '30:05' };

function lauf(feld: Person[] = FELD, regeln: Partial<Regeln> = {}) {
  const teilnehmer: Teilnehmer[] = feld.map(([name, prognose], i) => ({ id: 'T' + (i + 1), name, startnummer: String(i + 1), kind: false, ...(prognose ? { prognoseSek: ms(prognose) / 1000 } : {}) }));
  let rennen: Rennen = { regeln: { ...standardRegeln('schaetzlauf'), rundenKm: 5, scansperre: false, nachfrage: false, ...regeln }, teilnehmer, protokoll: [] };
  let nr = 0;
  const neueId = () => 'E' + ++nr;
  const id = (name: string) => rennen.teilnehmer.find(p => p.name === name)!.id;
  const run = (k: Kommando) => { const a = ausfuehren(rennen, k, neueId); rennen = a.rennen; return a; };
  const api = {
    get rennen() { return rennen; },
    start: (at = T0) => run({ art: 'start', zeit: at }),
    ziel: (name: string, zeit: string) => run({ art: 'erfassung', teilnehmer: id(name), zeit: t(zeit), quelle: 'tippen' }),
    alle: (zeiten: Record<string, string> = ZEITEN) => { for (const [name, zeit] of Object.entries(zeiten)) api.ziel(name, zeit); return api; },
    prognose: (name: string, wert: string | null, at = t('40:00')) => run({ art: 'prognose', teilnehmer: id(name), sek: wert === null ? null : ms(wert) / 1000, zeit: at }),
    run,
    nachmelden(name: string, at: number, prognose?: string) {
      const person: Teilnehmer = { id: 'T' + (rennen.teilnehmer.length + 1), name, startnummer: String(rennen.teilnehmer.length + 1), kind: false, ...(prognose ? { prognoseSek: ms(prognose) / 1000 } : {}) };
      const a = nachmelden(rennen, person, at, neueId);
      rennen = a.rennen;
      return a;
    },
    zeilen: () => wertung(rennen).zeilen,
    /** Name → [Platz, Abweichung in Sekunden, Status] */
    stand: () => Object.fromEntries(wertung(rennen).zeilen.map(r => [r.teilnehmer.name, [r.platz, r.abweichung ?? null, r.status]])),
    plaetze: () => Object.fromEntries(wertung(rennen).zeilen.map(r => [r.teilnehmer.name, r.platz])),
    reihenfolge: () => wertung(rennen).zeilen.map(r => r.teilnehmer.name)
  };
  return api;
}

describe('Schätzlauf: Voreinstellung', () => {
  it('eine Strecke mit einem Zieleinlauf, jede Person schätzt ihre eigene Zeit', () => {
    expect(standardRegeln('schaetzlauf')).toMatchObject({ format: 'schaetzlauf', runden: 1, wertungsart: 'strecke', schaetzung: 'eigene' });
  });
  it('einmaliger Zieleinlauf: keine Scansperre (docs/05)', () => {
    expect(hatScansperre(standardRegeln('schaetzlauf'))).toBe(false);
  });
});

describe('Schätzlauf: Wertung nach der Abweichung', () => {
  it('das Rennen der Vorlage: Lina −0:04, Mia −0:12, Ella −0:21, Noah +0:41, Paul +1:12; Finn ohne Prognose außer Wertung', () => {
    const a = lauf();
    a.start();
    a.alle();
    expect(a.stand()).toEqual({
      Lina: [1, -4, 'gewertet'], Mia: [2, -12, 'gewertet'], Ella: [3, -21, 'gewertet'], Noah: [4, 41, 'gewertet'], Paul: [5, 72, 'gewertet'],
      Finn: [null, null, 'ausser-wertung']
    });
    expect(a.reihenfolge()).toEqual(['Lina', 'Mia', 'Ella', 'Noah', 'Paul', 'Finn']);
    // gelaufene Zeit und Prognose stehen an jeder Zeile; Finn hat eine Zeit, aber keine Prognose
    const z = Object.fromEntries(a.zeilen().map(r => [r.teilnehmer.name, [r.prognose, r.gesamt]]));
    expect(z.Lina).toEqual([1740, 1736]);
    expect(z.Finn).toEqual([null, 1805]);
    expect(status(a.rennen).phase).toBe('beendet'); // alle im Ziel
  });

  it('die schnellste Zeit ist kein Platz: Noah läuft am schnellsten und wird Vierter', () => {
    const a = lauf(); a.start(); a.alle();
    const schnellste = [...a.zeilen()].sort((x, y) => x.gesamt! - y.gesamt!)[0]!;
    expect(schnellste.teilnehmer.name).toBe('Noah');
    expect(schnellste.platz).toBe(4);
  });

  it('für den Platz zählt der Betrag: zu schnell und zu langsam sind gleich gut', () => {
    const a = lauf([['Anna', '20:00'], ['Ben', '20:00'], ['Cleo', '20:00']]);
    a.start();
    a.alle({ Anna: '19:50', Ben: '20:30', Cleo: '20:05' });
    expect(a.stand()).toEqual({ Cleo: [1, 5, 'gewertet'], Anna: [2, -10, 'gewertet'], Ben: [3, 30, 'gewertet'] });
  });

  it('gerechnet wird in ganzen Sekunden, abgerundet wie jede Zeit: 28:56,9 gilt als 28:56', () => {
    const a = lauf([['Lina', '29:00'], ['Mia', '29:00']]);
    a.start();
    a.alle({ Lina: '28:56.9', Mia: '29:03.999' });
    expect(a.stand()).toEqual({ Mia: [1, 3, 'gewertet'], Lina: [2, -4, 'gewertet'] });
  });

  it('Punktlandung: Abweichung null ist Platz 1', () => {
    const a = lauf([['Anna', '20:00'], ['Ben', '21:00']]);
    a.start();
    a.alle({ Anna: '20:00.4', Ben: '21:01' });
    expect(a.stand()).toEqual({ Anna: [1, 0, 'gewertet'], Ben: [2, 1, 'gewertet'] });
  });
});

describe('Schätzlauf: Gleichstand', () => {
  const gleich = (gleichstand?: 'ueberspringen' | 'fortlaufend') => {
    const a = lauf([['Anna', '20:00'], ['Ben', '25:00'], ['Cleo', '22:00'], ['Dana', '23:00']], gleichstand ? { gleichstand } : {});
    a.start();
    // Anna 4 s zu schnell, Ben 4 s zu langsam; Cleo 10 s, Dana 30 s daneben
    a.alle({ Anna: '19:56', Cleo: '22:10', Dana: '23:30', Ben: '25:04' });
    return a;
  };

  it('−0:04 und +0:04 sind derselbe Platz; der nächste Platz wird übersprungen (1, 1, 3, 4)', () => {
    expect(gleich().stand()).toEqual({ Anna: [1, -4, 'gewertet'], Ben: [1, 4, 'gewertet'], Cleo: [3, 10, 'gewertet'], Dana: [4, 30, 'gewertet'] });
    expect(gleich('ueberspringen').plaetze()).toEqual({ Anna: 1, Ben: 1, Cleo: 3, Dana: 4 });
  });

  it('mit „Plätze fortlaufend“ (Voreinstellung neuer Events) laufen die Plätze weiter: 1, 1, 2, 3', () => {
    expect(gleich('fortlaufend').plaetze()).toEqual({ Anna: 1, Ben: 1, Cleo: 2, Dana: 3 });
  });

  it('bei gleichem Platz steht die kleinere Startnummer zuerst', () => {
    expect(gleich().reihenfolge()).toEqual(['Anna', 'Ben', 'Cleo', 'Dana']);
  });

  it('gleich ist, was in der Wertungsauflösung gleich ist: 19:56,2 und 25:04,9 bleiben beide 4 Sekunden daneben', () => {
    const a = lauf([['Anna', '20:00'], ['Ben', '25:00']]);
    a.start();
    a.alle({ Anna: '19:56.2', Ben: '25:04.9' });
    expect(a.plaetze()).toEqual({ Anna: 1, Ben: 1 });
  });
});

describe('Schätzlauf: ohne Prognose, unterwegs, aufgegeben, nicht angetreten', () => {
  it('während des Laufs: Platz hat nur, wer mit Prognose im Ziel ist; dahinter die übrigen', () => {
    const a = lauf();
    a.start();
    a.ziel('Noah', '24:41');
    a.ziel('Finn', '25:00');
    a.ziel('Paul', '27:12');
    expect(a.stand()).toMatchObject({ Noah: [1, 41, 'gewertet'], Paul: [2, 72, 'gewertet'], Mia: [null, null, 'gewertet'], Finn: [null, null, 'ausser-wertung'] });
    // Reihenfolge: gewertet im Ziel · mit Prognose unterwegs (nach Startnummer) · außer Wertung
    expect(a.reihenfolge()).toEqual(['Noah', 'Paul', 'Mia', 'Lina', 'Ella', 'Finn']);
    expect(status(a.rennen).phase).toBe('laeuft');
  });

  it('wer aufgibt, hat keinen Platz und steht am Ende', () => {
    const a = lauf();
    a.start();
    a.run({ art: 'raus', teilnehmer: 'T2', an: true, zeit: t('10:00') });
    a.alle({ Ella: '25:09', Paul: '27:12', Mia: '27:18', Lina: '28:56', Finn: '30:05' });
    expect(a.stand().Noah).toEqual([null, null, 'raus']);
    expect(a.reihenfolge()).toEqual(['Lina', 'Mia', 'Ella', 'Paul', 'Finn', 'Noah']);
    expect(a.plaetze()).toMatchObject({ Lina: 1, Mia: 2, Ella: 3, Paul: 4 });
  });

  it('beim Beenden gilt als „nicht angetreten“, wer keine Erfassung hat (wie 2.17)', () => {
    const a = lauf();
    a.start();
    a.alle({ Noah: '24:41', Lina: '28:56' });
    expect(a.run({ art: 'ende', nichtAngetreten: true, zeit: t('35:00') }).ok).toBe(true);
    expect(a.stand()).toMatchObject({ Lina: [1, -4, 'gewertet'], Noah: [2, 41, 'gewertet'], Mia: [null, null, 'nicht-angetreten'], Finn: [null, null, 'nicht-angetreten'] });
  });

  it('mehrere ohne Prognose stehen nach ihrer Zeit hinter den Gewerteten', () => {
    const a = lauf([['Anna', '20:00'], ['Ben'], ['Cleo']]);
    a.start();
    a.alle({ Cleo: '18:00', Ben: '19:00', Anna: '21:00' });
    expect(a.reihenfolge()).toEqual(['Anna', 'Cleo', 'Ben']);
    expect(a.plaetze()).toEqual({ Anna: 1, Cleo: null, Ben: null });
  });
});

describe('Schätzlauf: Gleiche Zielzeit für alle', () => {
  const regeln = { schaetzung: 'gemeinsam' as const, zielzeitSek: 27 * 60 };

  it('alle werden an derselben Zielzeit gemessen, auch wer keine eigene Prognose hat', () => {
    const a = lauf(FELD, regeln);
    a.start();
    a.alle();
    // Zielzeit 27:00: Paul +0:12, Mia +0:18, Ella −1:51, Lina +1:56, Noah −2:19, Finn +3:05
    expect(a.stand()).toEqual({
      Paul: [1, 12, 'gewertet'], Mia: [2, 18, 'gewertet'], Ella: [3, -111, 'gewertet'], Lina: [4, 116, 'gewertet'], Noah: [5, -139, 'gewertet'], Finn: [6, 185, 'gewertet']
    });
    expect(a.zeilen().every(r => r.prognose === 1620)).toBe(true);
  });

  it('eine eigene Prognose lässt sich hier nicht korrigieren', () => {
    const a = lauf(FELD, regeln);
    a.start();
    expect(a.prognose('Mia', '26:00', t('5:00'))).toMatchObject({ ok: false, grund: 'falsches-format' });
  });

  it('Nachmeldung nach dem Start: normal gewertet, die Zeit zählt ab dem gemeinsamen Start', () => {
    const a = lauf([['Anna'], ['Ben']], regeln);
    a.start();
    expect(a.nachmelden('Cleo', t('3:00')).ok).toBe(true);
    a.alle({ Anna: '26:00', Ben: '29:00', Cleo: '27:05' });
    expect(a.stand()).toEqual({ Cleo: [1, 5, 'gewertet'], Anna: [2, -60, 'gewertet'], Ben: [3, 120, 'gewertet'] });
  });

  it('die Zielzeit lässt sich nach dem Start nur über eine Korrektur ändern: Sie steht im Protokoll, alle Plätze werden nachgerechnet', () => {
    const a = lauf(FELD, regeln);
    expect(a.run({ art: 'zielzeit', sek: 26 * 60, zeit: T0 - 1000 })).toMatchObject({ ok: false, grund: 'nicht-gestartet' });
    a.start();
    a.alle();
    expect(a.run({ art: 'zielzeit', sek: 0, zeit: t('40:00') })).toMatchObject({ ok: false, grund: 'ungueltige-zeit' });
    expect(a.run({ art: 'zielzeit', sek: 25 * 60, zeit: t('40:00') }).ok).toBe(true);
    expect(a.rennen.protokoll.at(-1)).toMatchObject({ art: 'zielzeit', sek: 1500 });
    expect(a.rennen.regeln.zielzeitSek).toBe(1620); // die Einstellung bleibt, die Korrektur geht ihr vor
    // Zielzeit 25:00: Ella +0:09, Noah −0:19, Paul +2:12, Mia +2:18, Lina +3:56, Finn +5:05
    expect(a.stand()).toEqual({
      Ella: [1, 9, 'gewertet'], Noah: [2, -19, 'gewertet'], Paul: [3, 132, 'gewertet'], Mia: [4, 138, 'gewertet'], Lina: [5, 236, 'gewertet'], Finn: [6, 305, 'gewertet']
    });
  });

  it('bei „Eigene Prognose“ gibt es keine gemeinsame Zielzeit zu korrigieren', () => {
    const a = lauf();
    a.start();
    expect(a.run({ art: 'zielzeit', sek: 1500, zeit: t('5:00') })).toMatchObject({ ok: false, grund: 'falsches-format' });
  });
});

describe('Schätzlauf: Nachmeldung bei „Eigene Prognose“', () => {
  it('vor dem Start: mit Prognose regulär dabei', () => {
    const a = lauf([['Anna', '20:00']]);
    expect(a.nachmelden('Ben', T0 - 60_000, '21:00')).toMatchObject({ ok: true });
    a.start();
    a.alle({ Anna: '20:10', Ben: '21:02' });
    expect(a.plaetze()).toEqual({ Ben: 1, Anna: 2 });
  });

  it('nach dem Start: außer Wertung, bis die Prognose im Korrekturmodus nachgetragen ist', () => {
    const a = lauf([['Anna', '20:00'], ['Ben', '22:00']]);
    a.start();
    expect(a.nachmelden('Cleo', t('2:00')).ok).toBe(true);
    a.alle({ Anna: '20:10', Cleo: '21:00', Ben: '22:30' });
    expect(a.stand()).toEqual({ Anna: [1, 10, 'gewertet'], Ben: [2, 30, 'gewertet'], Cleo: [null, null, 'ausser-wertung'] });
    expect(a.prognose('Cleo', '21:03').ok).toBe(true);
    expect(a.stand()).toEqual({ Cleo: [1, -3, 'gewertet'], Anna: [2, 10, 'gewertet'], Ben: [3, 30, 'gewertet'] });
  });
});

describe('Schätzlauf: Prognose nach dem Start korrigieren', () => {
  it('vor dem Start gibt es keinen Protokoll-Eintrag: Die Prognose steht an der Person', () => {
    const a = lauf();
    expect(a.prognose('Mia', '26:00', T0 - 1000)).toMatchObject({ ok: false, grund: 'nicht-gestartet' });
    expect(a.rennen.protokoll).toHaveLength(0);
  });

  it('Tippfehler richtigstellen: Die Korrektur steht im Protokoll und gilt für die Wertung – auch nach dem Rennen', () => {
    const a = lauf();
    a.start();
    a.alle();
    expect(a.plaetze().Paul).toBe(5); // 27:12 bei Prognose 26:00
    expect(a.prognose('Paul', '27:10').ok).toBe(true);
    expect(a.stand().Paul).toEqual([1, 2, 'gewertet']);
    expect(a.plaetze()).toEqual({ Paul: 1, Lina: 2, Mia: 3, Ella: 4, Noah: 5, Finn: null });
    const letzter = a.rennen.protokoll[a.rennen.protokoll.length - 1]!;
    expect(letzter).toMatchObject({ art: 'prognose', teilnehmer: 'T4', sek: 1630 });
    // die Angabe an der Person bleibt, wie sie beim Start war
    expect(a.rennen.teilnehmer.find(p => p.name === 'Paul')!.prognoseSek).toBe(1560);
  });

  it('nachrechnen nur aus dem Protokoll ergibt denselben Stand (App geschlossen und wieder geöffnet)', () => {
    const a = lauf();
    a.start(); a.alle(); a.prognose('Paul', '27:10'); a.prognose('Finn', '30:00');
    const neu: Rennen = { regeln: a.rennen.regeln, teilnehmer: a.rennen.teilnehmer, protokoll: [...a.rennen.protokoll] };
    expect(wertung(neu).zeilen.map(r => [r.teilnehmer.name, r.platz, r.abweichung])).toEqual(a.zeilen().map(r => [r.teilnehmer.name, r.platz, r.abweichung]));
    expect(zustand(neu).prognosen).toEqual({ T4: 1630, T6: 1800 });
  });

  it('eine Prognose entfernen: Die Person läuft wieder außer Wertung', () => {
    const a = lauf();
    a.start(); a.alle();
    expect(a.prognose('Lina', null).ok).toBe(true);
    expect(a.stand().Lina).toEqual([null, null, 'ausser-wertung']);
    expect(a.plaetze()).toMatchObject({ Mia: 1, Ella: 2, Noah: 3, Paul: 4 });
  });

  it('ungültige Werte und unbekannte Personen werden abgelehnt', () => {
    const a = lauf();
    a.start();
    expect(a.run({ art: 'prognose', teilnehmer: 'T1', sek: 0, zeit: t('1:00') })).toMatchObject({ ok: false, grund: 'ungueltige-zeit' });
    expect(a.run({ art: 'prognose', teilnehmer: 'T1', sek: 12.5, zeit: t('1:00') })).toMatchObject({ ok: false, grund: 'ungueltige-zeit' });
    expect(a.run({ art: 'prognose', teilnehmer: 'T99', sek: 600, zeit: t('1:00') })).toMatchObject({ ok: false, grund: 'unbekannt' });
  });

  it('„Start zurücknehmen“ verwirft die Korrekturen: Vor dem Start gilt wieder die Angabe an der Person', () => {
    const a = lauf();
    a.start();
    a.prognose('Mia', '26:00', T0 + 5000);
    expect(kannStartZurueck(a.rennen, T0 + 10_000)).toBe(true);
    expect(a.run({ art: 'start-zurueck', zeit: T0 + 10_000 }).ok).toBe(true);
    expect(zustand(a.rennen).prognosen).toBeUndefined();
    a.start(T0 + 60_000);
    expect(a.zeilen().find(r => r.teilnehmer.name === 'Mia')!.prognose).toBe(1650);
  });

  it('in anderen Formaten gibt es das Kommando nicht', () => {
    let rennen: Rennen = { regeln: standardRegeln('klassisch'), teilnehmer: [{ id: 'T1', name: 'Anna', startnummer: '1', kind: false }], protokoll: [] };
    rennen = ausfuehren(rennen, { art: 'start', zeit: T0 }, () => 'E1').rennen;
    expect(ausfuehren(rennen, { art: 'prognose', teilnehmer: 'T1', sek: 600, zeit: T0 + 1000 }, () => 'E2')).toMatchObject({ ok: false, grund: 'falsches-format' });
  });
});

describe('Schätzlauf: gemessen wird wie im Classic Race', () => {
  it('ein Zieleinlauf pro Person; ein zweiter Tipp zählt nicht', () => {
    const a = lauf();
    a.start();
    expect(a.ziel('Mia', '27:18')).toMatchObject({ ok: true, imZiel: true, gesamt: 1638 });
    expect(a.ziel('Mia', '27:40')).toMatchObject({ ok: false, grund: 'im-ziel' });
  });

  it('Zieleinlauf zurücknehmen und Zeit korrigieren wirken auf die Abweichung', () => {
    const a = lauf();
    a.start(); a.alle();
    expect(a.run({ art: 'zeit', teilnehmer: 'T3', runde: 0, sek: 1750, zeit: t('40:00') }).ok).toBe(true); // Lina 29:10 statt 28:56
    expect(a.stand().Lina).toEqual([1, 10, 'gewertet']);
    expect(a.run({ art: 'zeit', teilnehmer: 'T3', runde: 0, sek: 1800, zeit: t('40:00') }).ok).toBe(true); // 30:00 → +1:00
    expect(a.plaetze()).toMatchObject({ Mia: 1, Ella: 2, Noah: 3, Lina: 4, Paul: 5 });
  });

  it('ein Zieleinlauf lässt sich auf eine andere Person umbuchen', () => {
    const a = lauf();
    a.start();
    a.ziel('Mia', '28:56'); // eigentlich Lina
    expect(a.run({ art: 'umbuchen', von: 'T1', nach: 'T3', runde: 0, zeit: t('29:30') }).ok).toBe(true);
    expect(a.stand()).toMatchObject({ Lina: [1, -4, 'gewertet'], Mia: [null, null, 'gewertet'] });
  });
});
