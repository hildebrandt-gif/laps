/*
  Wellenstart und Einzelstart: was Race Control und Leaderboard dazu zeigen (app/src/app/startanzeige.ts,
  app/src/app/rennanzeige.ts, app/src/app/ergebnis.ts). Vorlagen: design/startarten.

  Schätzlauf (Ergänzung zur Freigabe von 3.4b): Auch die Uhren der einzelnen Wellen und die eigene Laufzeit beim
  Einzelstart bleiben verdeckt („••:••“), bis „Zeiten zeigen“ an ist. Der Countdown bis zum nächsten Start bleibt sichtbar.
*/
import { describe, it, expect } from 'vitest';
import { urkunden } from '../../app/src/app/druck';
import { bildSeiten, exportZusatz, karten, fuerWertung, tabelle, wartetText, wertungen, wertungMit, zielLeiste } from '../../app/src/app/ergebnis';
import { kachelStand, zuletztImZiel } from '../../app/src/app/rennanzeige';
import { bisSek, eigeneLaufzeit, startsZuletzt, uhrText, wartet, wellenAnzeige } from '../../app/src/app/startanzeige';
import { uhrzeit } from '../../app/src/app/useRennen';
import type { RennenSicht } from '../../app/src/app/useRennen';
import { STANDARD_OPTIONEN } from '../../app/src/daten';
import { ausfuehren, ergebnisTabelle, standardRegeln, status, wertung, zustand } from '../../app/src/rennlogik';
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
    sicht: (): RennenSicht => ({ id: 'e', rennen, z: zustand(rennen), st: status(rennen), W: wertung(rennen), optionen: { ...STANDARD_OPTIONEN }, daten: { event: { id: 'e', name: 'Sommerlauf', ort: '', datum: '2026-12-04' }, lauf: {}, teilnahmen: [] } } as unknown as RennenSicht)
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

/* ---------- Teil 4: Endstand, Urkunde, Ergebnisbild, Excel ---------- */

describe('Endstand mit Wellen (Vorlage „endstand“): Spalte „Welle“, Netto-Zeit, jede Welle einzeln', () => {
  // wie in der Vorlage: Noah 24:41 (Welle 2), Ella 25:09 (3), Paul 27:12 (2), Mia 27:18 (1), Lina 28:56 (1), Finn 29:35 (3)
  const VORLAGE: Person[] = [['Mia', 1], ['Lina', 1], ['Noah', 2], ['Paul', 2], ['Ella', 3], ['Finn', 3]];
  function endstand() {
    const l = lauf({ startart: 'wellen' }, 'klassisch', VORLAGE);
    l.start(); l.welle(2, '05:00'); l.welle(3, '10:00');
    l.ziel('Mia', '27:18'); l.ziel('Lina', '28:56'); l.ziel('Noah', '29:41'); l.ziel('Paul', '32:12'); l.ziel('Ella', '35:09'); l.ziel('Finn', '39:35');
    return l;
  }
  it('Tabelle: #, Name, Welle, Zeit (Netto) – nach Netto-Zeit über alle Wellen', () => {
    const tab = tabelle(endstand().sicht());
    expect(tab.spalten.map(sp => sp.titel)).toEqual(['Welle', 'Zeit (Netto)']);
    expect(tab.zeilen.map(z => [z.platz, z.name, ...z.zellen.map(c => c.text)])).toEqual([
      ['1', 'Noah', '2', '24:41'], ['2', 'Ella', '3', '25:09'], ['3', 'Paul', '2', '27:12'], ['4', 'Mia', '1', '27:18'], ['5', 'Lina', '1', '28:56'], ['6', 'Finn', '3', '29:35']
    ]);
    expect(tab.fuss).toBe('Gewertet wird die Zeit ab dem Start der eigenen Welle. Jede Welle einzeln: Auswahl oben.');
    // Smartphone: dieselben zwei Spalten, schmal
    expect(tab.schmal?.spalten.map(sp => sp.titel)).toEqual(['Welle', 'Zeit (Netto)']);
    expect(tab.schmal?.zellen[endstand().id('Noah')]?.map(c => c.text)).toEqual(['2', '24:41']);
  });
  it('im laufenden Rennen steht die Spalte noch nicht da', () => {
    const l = lauf({ startart: 'wellen' }, 'klassisch', VORLAGE);
    l.start(); l.welle(2, '05:00'); l.ziel('Mia', '27:18');
    expect(tabelle(l.sicht()).spalten.map(sp => sp.titel)).toEqual(['Zielzeit']);
  });
  it('Auswahl „Gesamt · Welle 1 · Welle 2 · Welle 3“: dieselbe Reihenfolge, Plätze neu gezählt', () => {
    const s = endstand().sicht();
    expect(wertungen(s).map(w => w.name)).toEqual(['Gesamt', 'Welle 1', 'Welle 2', 'Welle 3']);
    const welle2 = tabelle(fuerWertung(s, wertungMit(s, 'welle-2')));
    expect(welle2.zeilen.map(z => [z.platz, z.name])).toEqual([['1', 'Noah'], ['2', 'Paul']]);
    const welle1 = tabelle(fuerWertung(s, wertungMit(s, 'welle-1')));
    expect(welle1.zeilen.map(z => [z.platz, z.name, z.zellen.at(-1)!.text])).toEqual([['1', 'Mia', '27:18'], ['2', 'Lina', '28:56']]);
  });
  it('eine einzige Welle: keine Auswahl', () => {
    const l = lauf({ startart: 'wellen' }, 'klassisch', [['Mia', 1], ['Lina', 1]]);
    l.start(); l.ziel('Mia', '27:18'); l.ziel('Lina', '28:56');
    expect(wertungen(l.sicht()).map(w => w.name)).toEqual(['Gesamt']);
  });
  it('Siegerehrung: hinter der Zeit die Welle („Zielzeit 24:41 · Welle 2“)', () => {
    const sieg = karten(endstand().sicht()).sieg;
    expect(sieg?.namen).toEqual(['Noah']);
    expect(sieg?.text).toMatch(/24:41 · Welle 2$/);
  });
  it('Urkunde: Netto-Zeit groß, unter dem Namen klein die Welle; kein „Platz in der Welle“', () => {
    const { liste } = urkunden(endstand().sicht(), false, { plaetze: 'alle', zieleinlauf: false });
    const noah = liste.find(u => u.name === 'Noah')!;
    expect(noah.unter).toBe('Startnummer 03 · Classic Race · Welle 2');
    expect(noah.held).toMatchObject({ wert: '24:41' });
    expect(noah.block).toMatchObject({ art: 'platz', zahl: 1 });
    const mia = liste.find(u => u.name === 'Mia')!;
    expect(mia.unter).toBe('Startnummer 01 · Classic Race · Welle 1');
    expect(mia.zusatz).toEqual([]); // Platz 1 in Welle 1 steht nicht auf der Urkunde
    expect(mia.block).toMatchObject({ art: 'wort', zeile: 'Platz 4 von 6' });
  });
  it('Ergebnisbild: Netto-Zeiten, im Kopf „Netto-Zeit“', () => {
    const [bild] = bildSeiten(endstand().sicht(), '04.12.2026');
    expect(bild!.stand).toBe('Endstand · Netto-Zeit');
    expect(bild!.zeilen[0]).toMatchObject({ platz: '1', name: 'Noah' });
    expect(bild!.zeilen[0]!.text).toContain('24:41');
  });
  it('Excel: hinter dem Namen „Welle“ und „Startzeit“ (Uhrzeit), die Zeit ist die Netto-Zeit', () => {
    const s = endstand().sicht();
    const zusatz = exportZusatz(s);
    expect(zusatz.spalten.map(sp => sp.titel)).toEqual(['Welle', 'Startzeit']);
    expect(zusatz.wertungen).toEqual([]);
    const noah = s.rennen.teilnehmer.find(p => p.name === 'Noah')!;
    expect(zusatz.spalten.map(sp => sp.wert(noah))).toEqual(['2', uhrzeit(t('05:00'))]);
    const zeilen = ergebnisTabelle(s.rennen, 'Classic Race', false, zusatz);
    const kopf = zeilen.find(z => z.includes('Welle'))!;
    expect(kopf).toContain('Startzeit');
    const zeile = zeilen.find(z => z.includes('Noah'))!;
    expect(zeile[kopf.indexOf('Welle')]).toBe('2');
    expect(zeile[kopf.indexOf('Startzeit')]).toBe(uhrzeit(t('05:00')));
  });
});

describe('Endstand beim Einzelstart und beim gemeinsamen Start', () => {
  it('Einzelstart: „Zeit (Netto)“ ohne Spalte „Welle“ und ohne Auswahl; Excel mit „Startzeit“', () => {
    const l = lauf({ startart: 'einzeln' }, 'klassisch', [['Mia'], ['Noah']]);
    l.start(); l.person('Mia', '00:30'); l.person('Noah', '01:00'); l.ziel('Noah', '25:00'); l.ziel('Mia', '26:00');
    const s = l.sicht();
    const tab = tabelle(s);
    expect(tab.spalten.map(sp => sp.titel)).toEqual(['Zeit (Netto)']);
    expect(tab.zeilen.map(z => [z.platz, z.name, z.zellen[0]!.text])).toEqual([['1', 'Noah', '24:00'], ['2', 'Mia', '25:30']]);
    expect(tab.fuss).toBe('Gewertet wird die Zeit ab dem eigenen Start.');
    expect(tab.schmal).toBeUndefined();
    expect(wertungen(s).map(w => w.name)).toEqual(['Gesamt']);
    expect(exportZusatz(s).spalten.map(sp => sp.titel)).toEqual(['Startzeit']);
    expect(urkunden(s, false, { plaetze: 'alle', zieleinlauf: false }).liste[0]!.unter).toBe('Startnummer 02 · Classic Race');
    expect(bildSeiten(s, '')[0]!.stand).toBe('Endstand · Netto-Zeit');
  });
  it('gemeinsamer Start: alles wie bisher', () => {
    const l = lauf({}, 'klassisch', [['Mia', 2], ['Noah', 3]]); // eingetragene Wellen zählen ohne Wellenstart nicht
    l.start(); l.ziel('Noah', '25:00'); l.ziel('Mia', '26:00');
    const s = l.sicht();
    const tab = tabelle(s);
    expect(tab.spalten.map(sp => sp.titel)).toEqual(['Zielzeit']);
    expect(tab.fuss).toBe('Wer zuerst im Ziel ist, gewinnt. Gleiche Zeit = gleicher Platz.');
    expect(wertungen(s).map(w => w.name)).toEqual(['Gesamt']);
    expect(exportZusatz(s).spalten).toEqual([]);
    expect(karten(s).sieg?.text).toBe('Zielzeit 25:00');
    expect(urkunden(s, false, { plaetze: 'alle', zieleinlauf: false }).liste[0]!.unter).toBe('Startnummer 02 · Classic Race');
    expect(bildSeiten(s, '')[0]!.stand).toBe('Endstand');
  });
});

describe('Endstand mit Wellen bei Schätzlauf und Spendenlauf', () => {
  it('Schätzlauf: Spalte „Welle“ vor Prognose und Zeit; der Fuß nennt zuerst die Netto-Zeit', () => {
    const l = lauf({ startart: 'wellen', schaetzung: 'gemeinsam', zielzeitSek: 1500 }, 'schaetzlauf', [['Mia', 1], ['Noah', 2]]);
    l.start(); l.welle(2, '05:00'); l.ziel('Mia', '25:10'); l.ziel('Noah', '29:55');
    const s = l.sicht();
    expect(s.st.phase).toBe('beendet');
    (s.daten.lauf as { aufloesung?: { bisPlatz: number } }).aufloesung = { bisPlatz: 1 }; // ganz aufgelöst
    const tab = tabelle(s, false, true);
    expect(tab.spalten[0]!.titel).toBe('Welle');
    expect(tab.zeilen.every(z => ['1', '2'].includes(z.zellen[0]!.text))).toBe(true);
    expect(tab.fuss).toMatch(/^Gewertet wird die Zeit ab dem Start der eigenen Welle\. Jede Welle einzeln: Auswahl oben\. \S/);
    expect(wertungen(s).map(w => w.name)).toEqual(['Gesamt', 'Welle 1', 'Welle 2']);
  });
  it('Spendenlauf: Auswahl „Alle · Welle 1 · Welle 2“, Spalte „Welle“ vor den Runden', () => {
    const l = lauf({ startart: 'wellen', dauerSek: 0, rundenKm: 0.4 }, 'spendenlauf', [['Mia', 1], ['Noah', 2]]);
    l.start(); l.welle(2, '05:00'); l.ziel('Mia', '03:00'); l.ziel('Noah', '08:00');
    l.run({ art: 'ende', zeit: t('20:00') });
    const s = l.sicht();
    expect(wertungen(s).map(w => w.name)).toEqual(['Alle', 'Welle 1', 'Welle 2']);
    const tab = tabelle(s);
    expect(tab.spalten[0]!.titel).toBe('Welle');
    expect(tab.zeilen.map(z => [z.name, z.zellen[0]!.text])).toEqual([['Mia', '1'], ['Noah', '2']]);
  });
});
