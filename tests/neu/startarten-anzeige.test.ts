/*
  Wellenstart und Einzelstart: was Race Control und Leaderboard dazu zeigen (app/src/app/startanzeige.ts,
  app/src/app/rennanzeige.ts, app/src/app/ergebnis.ts). Vorlagen: design/startarten.

  Schätzlauf (Ergänzung zur Freigabe von 3.4b): Auch die Uhren der einzelnen Wellen und die eigene Laufzeit beim
  Einzelstart bleiben verdeckt („••:••“), bis „Zeiten zeigen“ an ist. Der Countdown bis zum nächsten Start bleibt sichtbar.
*/
import { describe, it, expect } from 'vitest';
import { tabelle, wartetText, zielLeiste } from '../../app/src/app/ergebnis';
import { kachelStand, zuletztImZiel } from '../../app/src/app/rennanzeige';
import { bisSek, eigeneLaufzeit, startsZuletzt, uhrText, wartet, wellenAnzeige } from '../../app/src/app/startanzeige';
import type { RennenSicht } from '../../app/src/app/useRennen';
import { STANDARD_OPTIONEN } from '../../app/src/daten';
import { ausfuehren, standardRegeln, status, wertung, zustand } from '../../app/src/rennlogik';
import type { FormatId, Kommando, Regeln, Rennen, Teilnehmer } from '../../app/src/rennlogik';
import { restzeit } from '../../app/src/texte/de/startarten';
import { t } from '../hilfen/zeit.js';

type Person = [name: string, welle?: number];
const FELD: Person[] = [['Mia', 1], ['Noah', 1], ['Lina', 2], ['Paul', 2], ['Ella', 3], ['Finn', 3]];

function lauf(regeln: Partial<Regeln>, format: FormatId = 'klassisch', feld: Person[] = FELD) {
  const teilnehmer: Teilnehmer[] = feld.map(([name, welle], i) => ({ id: 'T' + (i + 1), name, startnummer: String(i + 1), kind: false, ...(welle ? { welle } : {}) }));
  let rennen: Rennen = { regeln: { ...standardRegeln(format), rundenKm: 5, scansperre: false, nachfrage: false, ...regeln }, teilnehmer, protokoll: [] };
  let nr = 0;
  const id = (name: string) => rennen.teilnehmer.find(p => p.name === name)!.id;
  const run = (k: Kommando) => { const a = ausfuehren(rennen, k, () => 'E' + ++nr); rennen = a.rennen; expect(a.ok, JSON.stringify(k)).toBe(true); return a; };
  return {
    id, run,
    start: () => run({ art: 'start', zeit: t('00:00') }),
    welle: (welle: number, zeit: string) => run({ art: 'start', welle, zeit: t(zeit) }),
    person: (wer: string, zeit: string) => run({ art: 'start', teilnehmer: id(wer), zeit: t(zeit), quelle: 'tippen' }),
    ziel: (wer: string, zeit: string) => run({ art: 'erfassung', teilnehmer: id(wer), zeit: t(zeit), quelle: 'tippen' }),
    sicht: (): RennenSicht => ({ id: 'e', rennen, z: zustand(rennen), st: status(rennen), W: wertung(rennen), optionen: { ...STANDARD_OPTIONEN }, daten: { event: { id: 'e', name: 'Sommerlauf' }, teilnahmen: [] } } as unknown as RennenSicht)
  };
}
const kachel = (l: ReturnType<typeof lauf>, wer: string) => kachelStand(l.sicht(), l.sicht().rennen.teilnehmer.find(p => p.name === wer)!);

describe('Wellenstart: Uhren und nächster Start', () => {
  it('gemeinsamer Start: keine Wellen-Anzeige, niemand wartet', () => {
    const l = lauf({});
    l.start();
    expect(wellenAnzeige(l.sicht(), t('01:00'))).toBeNull();
    expect(wartet(l.sicht(), l.id('Ella'))).toBe(false);
    expect(startsZuletzt(l.sicht())).toEqual([]);
  });

  it('von Hand: groß die Uhr der zuletzt gestarteten Welle, ältere klein; die nächste wartet mit „2 Personen“', () => {
    const l = lauf({ startart: 'wellen' });
    l.start();
    let a = wellenAnzeige(l.sicht(), t('08:12'))!;
    expect(a.aktuell).toMatchObject({ nr: 1, uhr: '08:12' });
    expect(a.aeltere).toEqual([]);
    expect(a.naechste).toEqual({ nr: 2, personen: 2, inSek: null, angehalten: false });
    expect([a.gestartet, a.wartet]).toEqual([2, 4]);

    l.welle(2, '08:12');
    a = wellenAnzeige(l.sicht(), t('12:40'))!;
    expect(a.aktuell).toMatchObject({ nr: 2, uhr: '04:28' });
    expect(a.aeltere.map(w => [w.nr, w.uhr])).toEqual([[1, '12:40']]);
    expect(a.naechste).toMatchObject({ nr: 3, personen: 2 });

    l.welle(3, '13:00');
    a = wellenAnzeige(l.sicht(), t('14:00'))!;
    expect(a.aktuell).toMatchObject({ nr: 3, uhr: '01:00' });
    expect(a.aeltere.map(w => w.nr)).toEqual([2, 1]); // die jüngste zuerst
    expect(a.naechste).toBeNull();
    expect([a.gestartet, a.wartet]).toEqual([6, 0]);
  });

  it('automatisch: „Welle 2 startet in 0:32“ zählt bis zum geplanten Zeitpunkt; nach „Anhalten“ kommt der Start von Hand', () => {
    const l = lauf({ startart: 'wellen', startAuto: true, startAbstandSek: 300 });
    l.start();
    let a = wellenAnzeige(l.sicht(), t('04:28'))!;
    expect(a.naechste).toEqual({ nr: 2, personen: 2, inSek: 32, angehalten: false });
    expect(restzeit(a.naechste!.inSek!)).toBe('0:32');
    expect(wellenAnzeige(l.sicht(), t('05:30'))!.naechste!.inSek).toBe(0); // überfällig: nicht negativ
    l.run({ art: 'start-halt', an: true, zeit: t('04:30') });
    a = wellenAnzeige(l.sicht(), t('04:40'))!;
    expect(a.naechste).toEqual({ nr: 2, personen: 2, inSek: null, angehalten: true });
  });

  it('wer nicht angetreten ist oder aufgegeben hat, zählt nicht mit', () => {
    const l = lauf({ startart: 'wellen' });
    l.run({ art: 'nicht-angetreten', teilnehmer: l.id('Paul'), an: true, zeit: t('00:00') - 1000 });
    l.start();
    const a = wellenAnzeige(l.sicht(), t('01:00'))!;
    expect(a.naechste).toMatchObject({ nr: 2, personen: 1 });
    expect([a.gestartet, a.wartet]).toEqual([2, 3]);
  });

  it('feste Zeit: jede Welle mit ihrer eigenen Restzeit', () => {
    const l = lauf({ wertungsart: 'zeit', dauerSek: 600, rundenKm: 0.4, startart: 'wellen' });
    l.start();
    l.welle(2, '03:00');
    const a = wellenAnzeige(l.sicht(), t('04:00'))!;
    expect(a.aktuell).toMatchObject({ nr: 2, restSek: 540, endeUm: t('13:00') });
    expect(a.aeltere[0]).toMatchObject({ nr: 1, restSek: 360, endeUm: t('10:00') });
  });

  it('Sekunden bis zu einem Zeitpunkt runden auf wie der Countdown', () => {
    expect([bisSek(t('00:10'), t('00:07') + 1), bisSek(t('00:10'), t('00:10')), bisSek(t('00:10'), t('00:12'))]).toEqual([3, 0, 0]);
    expect([restzeit(0), restzeit(9), restzeit(72), restzeit(600)]).toEqual(['0:00', '0:09', '1:12', '10:00']);
  });
});

describe('Wellenstart: Kacheln, „Zuletzt“ und Leaderboard', () => {
  it('wartende Kacheln nennen ihre Welle; gestartete laufen wie gewohnt', () => {
    const l = lauf({ startart: 'wellen' });
    l.start();
    expect(kachel(l, 'Lina')).toMatchObject({ art: 'wartet', text: 'Welle 2 · wartet', welle: 2 });
    expect(kachel(l, 'Mia')).toMatchObject({ art: 'unterwegs', text: 'unterwegs' });
    expect(wartet(l.sicht(), l.id('Lina'))).toBe(true);
    expect(wartet(l.sicht(), l.id('Mia'))).toBe(false);
  });

  it('laufen mehrere Wellen, nennt die Kachel die Welle („unterwegs · W2“)', () => {
    const l = lauf({ startart: 'wellen' });
    l.start();
    l.welle(2, '05:00');
    expect(kachel(l, 'Mia').text).toBe('unterwegs · W1');
    expect(kachel(l, 'Lina').text).toBe('unterwegs · W2');
    expect(kachel(l, 'Ella').text).toBe('Welle 3 · wartet');
  });

  it('im Ziel steht die Netto-Zeit ab dem Start der eigenen Welle – auf der Kachel und in „Zuletzt“', () => {
    const l = lauf({ startart: 'wellen' });
    l.start();
    l.welle(2, '05:00');
    l.ziel('Mia', '24:10');
    l.ziel('Lina', '27:30'); // 22:30 nach dem Start von Welle 2
    expect(kachel(l, 'Lina').text).toContain('22:30');
    expect(zuletztImZiel(l.sicht(), 5).map(c => [c.name, c.zeit])).toEqual([['Lina', '22:30'], ['Mia', '24:10']]);
  });

  it('die Starts stehen in „Zuletzt“, der neueste zuerst („Welle 2 · Start“)', () => {
    const l = lauf({ startart: 'wellen' });
    l.start();
    l.welle(2, '05:00');
    expect(startsZuletzt(l.sicht())).toEqual([
      { schluessel: 'welle-2', um: t('05:00'), welle: 2, name: 'Welle 2' },
      { schluessel: 'welle-1', um: t('00:00'), welle: 1, name: 'Welle 1' }
    ]);
  });

  it('Leaderboard: Wer wartet, ist nicht „unterwegs“ und steht nicht in der Ziel-Leiste', () => {
    const l = lauf({ startart: 'wellen' });
    l.start();
    const s = l.sicht();
    expect(wartetText(s, l.id('Ella'))).toBe('Welle 3 · wartet');
    expect(wartetText(s, l.id('Mia'))).toBeNull();
    const zeile = (wer: string) => tabelle(s).zeilen.find(z => z.name === wer)!.zellen.at(-1)!.text;
    expect([zeile('Mia'), zeile('Lina'), zeile('Ella')]).toEqual(['unterwegs', 'Welle 2 · wartet', 'Welle 3 · wartet']);
    expect(zielLeiste(s).map(p => p.name)).toEqual(['Mia', 'Noah']);
  });
});

describe('Einzelstart: eigene Laufzeit und Starts', () => {
  it('wer wartet, steht „am Start“; wer gestartet ist, hat seine eigene Laufzeit', () => {
    const l = lauf({ startart: 'einzeln' });
    l.start();
    l.person('Mia', '00:10');
    l.person('Noah', '00:40');
    const s = l.sicht();
    expect(kachel(l, 'Lina')).toMatchObject({ art: 'wartet', text: 'am Start' });
    expect(eigeneLaufzeit(s, l.id('Mia'), t('03:22'))).toBe('03:12');
    expect(eigeneLaufzeit(s, l.id('Noah'), t('03:22'))).toBe('02:42');
    expect(eigeneLaufzeit(s, l.id('Lina'), t('03:22'))).toBeNull();
    expect(wartetText(s, l.id('Lina'))).toBe('am Start');
    expect(startsZuletzt(s).map(x => [x.name, x.teilnehmer])).toEqual([['Noah', l.id('Noah')], ['Mia', l.id('Mia')]]);
  });
});

describe('Schätzlauf: verdeckte Uhren bei Wellen- und Einzelstart', () => {
  it('ohne „Zeiten zeigen“ bleibt jede Uhr verdeckt („••:••“) – die große wie die der älteren Wellen', () => {
    const l = lauf({ startart: 'wellen', schaetzung: 'gemeinsam', zielzeitSek: 1500 }, 'schaetzlauf');
    l.start();
    l.welle(2, '05:00');
    const verdeckt = wellenAnzeige(l.sicht(), t('08:00'), false)!;
    expect(verdeckt.aktuell!.uhr).toBe('••:••');
    expect(verdeckt.aeltere.map(w => w.uhr)).toEqual(['••:••']);
    const offen = wellenAnzeige(l.sicht(), t('08:00'), true)!;
    expect([offen.aktuell!.uhr, offen.aeltere[0]!.uhr]).toEqual(['03:00', '08:00']);
    expect(uhrText(t('00:00'), t('08:00'), false)).toBe('••:••');
  });

  it('der Countdown bis zum nächsten Start bleibt sichtbar, auch wenn die Zeiten verdeckt sind', () => {
    const l = lauf({ startart: 'wellen', startAuto: true, startAbstandSek: 300, schaetzung: 'gemeinsam', zielzeitSek: 1500 }, 'schaetzlauf');
    l.start();
    const a = wellenAnzeige(l.sicht(), t('04:28'), false)!;
    expect(a.aktuell!.uhr).toBe('••:••');
    expect(a.naechste!.inSek).toBe(32);
    expect(restzeit(a.naechste!.inSek!)).toBe('0:32');
  });

  it('Einzelstart: Die eigene Laufzeit bleibt verdeckt, bis „Zeiten zeigen“ an ist', () => {
    const l = lauf({ startart: 'einzeln', schaetzung: 'gemeinsam', zielzeitSek: 1500 }, 'schaetzlauf');
    l.start();
    l.person('Mia', '00:10');
    expect(eigeneLaufzeit(l.sicht(), l.id('Mia'), t('03:22'), false)).toBe('••:••');
    expect(eigeneLaufzeit(l.sicht(), l.id('Mia'), t('03:22'), true)).toBe('03:12');
  });
});
