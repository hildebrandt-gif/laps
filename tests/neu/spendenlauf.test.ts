/*
  Spendenlauf (Teilpaket 3.4): Regeln aus design/AENDERUNGEN.md („Spendenlauf: Regeln und Screens“) und docs/05.
  Kein Format aus App 2.1 – deshalb stehen die Regeln hier als Tests, nicht in den gemeinsamen Testfällen.
*/
import { describe, it, expect } from 'vitest';
import {
  ausfuehren, bisIchBeende, fmtBetrag, fmtEuro, hatScansperre, laufzeitMs, naechsteAutomatik, parseEuro, spendeBei, spendenstand, sponsorBetrag,
  sponsorenBereinigt, standardRegeln, status, wertung, zielStand
} from '../../app/src/rennlogik';
import type { Kommando, Regeln, Rennen, Sponsor, Teilnehmer } from '../../app/src/rennlogik';
import { T0, t } from '../hilfen/zeit.js';

let sn = 0;
const proRunde = (name: string, cent: number, hoechstCent?: number): Sponsor => ({ id: 'S' + ++sn, name, art: 'runde', cent, ...(hoechstCent ? { hoechstCent } : {}) });
const fest = (name: string, cent: number): Sponsor => ({ id: 'S' + ++sn, name, art: 'fest', cent });

type Person = [name: string, gruppe: string, sponsoren: Sponsor[]];
/** Das Feld der Vorlage (design/paket3/spendenlauf): sechs Kinder aus 3a und 3b, neun Sponsoren, Finn ohne. */
const FELD: Person[] = [
  ['Mia', '3a', [proRunde('Eltern', 100), fest('Tante Eva', 1000)]],
  ['Noah', '3a', [proRunde('Eltern', 50), proRunde('Opa', 100, 1000)]],
  ['Lina', '3b', [proRunde('Oma', 200, 1500)]],
  ['Paul', '3b', [proRunde('Eltern', 100), fest('Nachbarin', 500)]],
  ['Ella', '3a', [proRunde('Oma und Opa', 150), fest('Bäckerei Huber', 2000)]],
  ['Finn', '3b', []]
];
/** Runden wie in der Vorlage: nach 18:20 Minuten zusammen 43, am Ende 73. */
const ZWISCHEN = { Mia: 7, Noah: 9, Lina: 6, Paul: 8, Ella: 8, Finn: 5 };
const ENDE = { Mia: 12, Noah: 15, Lina: 10, Paul: 13, Ella: 14, Finn: 9 };

function lauf(regeln: Partial<Regeln> = {}, feld: Person[] = FELD) {
  const teilnehmer: Teilnehmer[] = feld.map(([name, gruppe, sponsoren], i) => ({ id: 'T' + (i + 1), name, startnummer: String(i + 1), kind: false, gruppen: [gruppe], sponsoren }));
  let rennen: Rennen = { regeln: { ...standardRegeln('spendenlauf'), rundenKm: 0.4, scansperre: false, nachfrage: false, ...regeln }, teilnehmer, protokoll: [] };
  let nr = 0;
  const neueId = () => 'E' + ++nr;
  const id = (name: string) => rennen.teilnehmer.find(p => p.name === name)!.id;
  const run = (k: Kommando) => { const a = ausfuehren(rennen, k, neueId); rennen = a.rennen; return a; };
  const api = {
    get rennen() { return rennen; },
    set rennen(r: Rennen) { rennen = r; },
    id,
    run,
    start: (at = T0) => run({ art: 'start', zeit: at }),
    runde: (name: string, zeit: string | number) => run({ art: 'erfassung', teilnehmer: id(name), zeit: typeof zeit === 'number' ? zeit : t(zeit), quelle: 'tippen' }),
    /** Jede Person läuft so viele Runden, gleichmäßig verteilt bis zur Minute `bis`. */
    laufen(runden: Record<string, number>, ab = 0, bis = 18) {
      for (const [name, n] of Object.entries(runden)) {
        const schon = wertung(rennen).zeilen.find(z => z.teilnehmer.name === name)!.runden;
        for (let i = schon; i < n; i++) expect(api.runde(name, T0 + Math.round((ab + ((i - schon + 1) * (bis - ab)) / (n - schon)) * 60_000) - 1000).ok, `${name} Runde ${i + 1}`).toBe(true);
      }
      return api;
    },
    ende: (zeit: string) => run({ art: 'ende', nichtAngetreten: true, zeit: t(zeit) }),
    zeilen: () => wertung(rennen).zeilen,
    stand: () => spendenstand(wertung(rennen).zeilen),
    gruppe: (g: string) => spendenstand(wertung(rennen).zeilen.filter(z => z.teilnehmer.gruppen?.includes(g))),
    betraege: () => Object.fromEntries(spendenstand(wertung(rennen).zeilen).personen.map(p => [p.teilnehmer.name, p.cent]))
  };
  return api;
}

describe('Spendenlauf: Voreinstellung', () => {
  it('Runden zählen über eine feste Zeit von 30 Minuten', () => {
    const r = standardRegeln('spendenlauf');
    expect(r).toMatchObject({ format: 'spendenlauf', wertungsart: 'zeit', dauerSek: 1800 });
    expect(laufzeitMs(r)).toBe(1_800_000);
    expect(bisIchBeende(r)).toBe(false);
  });
  it('jede Erfassung eine Runde: Die Scansperre gibt es (docs/05)', () => {
    expect(hatScansperre(standardRegeln('spendenlauf'))).toBe(true);
  });
  it('„Bis ich beende“ ist die Laufzeit 0: keine feste Zeit, kein automatisches Ende', () => {
    const r = { ...standardRegeln('spendenlauf'), dauerSek: 0 };
    expect(bisIchBeende(r)).toBe(true);
    expect(laufzeitMs(r)).toBeNull();
    // das Classic Race kennt „Bis ich beende“ nicht
    expect(bisIchBeende({ ...standardRegeln('klassisch'), wertungsart: 'zeit', dauerSek: 0 })).toBe(false);
  });
});

describe('Spendenlauf: Runden zählen', () => {
  it('jede Erfassung zählt eine Runde', () => {
    const a = lauf();
    a.start();
    expect(a.runde('Mia', '2:10')).toMatchObject({ ok: true, runde: 0 });
    expect(a.runde('Mia', '4:30')).toMatchObject({ ok: true, runde: 1 });
    expect(a.runde('Noah', '2:00')).toMatchObject({ ok: true, runde: 0 });
    expect(a.zeilen().find(z => z.teilnehmer.name === 'Mia')!.runden).toBe(2);
    expect(a.stand().runden).toBe(3);
  });

  it('feste Zeit: genau zum Schlusssignal zählt noch, danach nichts mehr', () => {
    const a = lauf();
    a.start();
    expect(a.runde('Mia', '30:00').ok).toBe(true);
    expect(a.runde('Noah', T0 + 1_800_001)).toMatchObject({ ok: false, grund: 'zeit-abgelaufen' });
    expect(a.stand().runden).toBe(1);
  });

  it('feste Zeit: Das Rennen endet mit Ablauf der Laufzeit von selbst, zum geplanten Zeitpunkt', () => {
    const a = lauf();
    a.start();
    a.runde('Mia', '5:00');
    expect(status(a.rennen)).toMatchObject({ phase: 'laeuft', endeUm: t('30:00') });
    expect(naechsteAutomatik(a.rennen, t('29:59'))).toBeNull();
    expect(naechsteAutomatik(a.rennen, t('31:00'))).toMatchObject({ art: 'ende', zeit: t('30:00') });
  });

  it('„Bis ich beende“: Es wird gezählt, bis die Rennleitung beendet – auch nach Stunden, ohne automatisches Ende', () => {
    const a = lauf({ dauerSek: 0 });
    a.start();
    expect(a.runde('Mia', '45:00').ok).toBe(true);
    expect(a.runde('Mia', '2:10:00').ok).toBe(true);
    expect(status(a.rennen).endeUm).toBeUndefined();
    expect(naechsteAutomatik(a.rennen, t('5:00:00'))).toBeNull();
    expect(a.ende('2:15:00').ok).toBe(true);
    expect(status(a.rennen).phase).toBe('beendet');
    expect(a.runde('Mia', '2:16:00')).toMatchObject({ ok: false, grund: 'beendet' });
    expect(a.stand().runden).toBe(2);
  });

  it('keine Plätze: niemand hat einen Platz oder Rückstand, die Reihenfolge ist die der Startnummern', () => {
    const a = lauf();
    a.start();
    a.laufen(ENDE, 0, 29);
    expect(a.zeilen().map(z => z.teilnehmer.name)).toEqual(['Mia', 'Noah', 'Lina', 'Paul', 'Ella', 'Finn']);
    expect(a.zeilen().every(z => z.platz === null && z.rueckstand === 0)).toBe(true);
    // auch mit „Plätze fortlaufend“ (Voreinstellung neuer Events) bleibt es dabei
    const b = lauf({ gleichstand: 'fortlaufend' });
    b.start();
    b.laufen(ENDE, 0, 29);
    expect(b.zeilen().every(z => z.platz === null)).toBe(true);
  });

  it('wer aufgibt, behält seine Runden und seinen Betrag', () => {
    const a = lauf();
    a.start();
    a.laufen({ Noah: 4 }, 0, 10);
    expect(a.run({ art: 'raus', teilnehmer: a.id('Noah'), an: true, zeit: t('11:00') }).ok).toBe(true);
    const noah = a.stand().personen.find(p => p.teilnehmer.name === 'Noah')!;
    expect(noah).toMatchObject({ runden: 4, status: 'raus', cent: 4 * 50 + 4 * 100 });
  });

  it('eine zurückgenommene Runde zählt nicht mehr, auch nicht für den Betrag', () => {
    const a = lauf();
    a.start();
    a.laufen({ Lina: 3 }, 0, 9);
    expect(a.betraege().Lina).toBe(600);
    expect(a.run({ art: 'zurueck', teilnehmer: a.id('Lina'), zeit: t('9:30') }).ok).toBe(true);
    expect(a.betraege().Lina).toBe(400);
  });
});

describe('Spendenlauf: Betrag je Sponsor, auf den Cent', () => {
  it('Betrag pro Runde: Runden × Betrag', () => {
    expect(sponsorBetrag(proRunde('Eltern', 50), 15)).toBe(750);
    expect(sponsorBetrag(proRunde('Eltern', 33), 7)).toBe(231);
  });
  it('Höchstbetrag: Mehr zahlt der Sponsor nicht', () => {
    const opa = proRunde('Opa', 100, 1000);
    expect(sponsorBetrag(opa, 9)).toBe(900);
    expect(sponsorBetrag(opa, 10)).toBe(1000);
    expect(sponsorBetrag(opa, 15)).toBe(1000);
  });
  it('Festbetrag: unabhängig von der Rundenzahl', () => {
    const huber = fest('Bäckerei Huber', 2000);
    expect(sponsorBetrag(huber, 1)).toBe(2000);
    expect(sponsorBetrag(huber, 14)).toBe(2000);
  });
  it('ohne eine einzige Runde kommt nichts zusammen – auch kein Festbetrag', () => {
    expect(sponsorBetrag(fest('Bäckerei Huber', 2000), 0)).toBe(0);
    expect(sponsorBetrag(proRunde('Eltern', 50), 0)).toBe(0);
  });
  it('ein Höchstbetrag am Festbetrag gilt nicht (es gibt ihn nur bei „pro Runde“)', () => {
    expect(sponsorBetrag({ ...fest('Firma', 2000), hoechstCent: 500 }, 3)).toBe(2000);
    expect(sponsorenBereinigt([{ ...fest('Firma', 2000), hoechstCent: 500 }])[0]).not.toHaveProperty('hoechstCent');
  });
  it('mehrere Sponsoren einer Person werden zusammengezählt; „So viel kommt zusammen“ bei 10 und 20 Runden', () => {
    const noah = FELD[1]![2];
    expect(spendeBei(noah, 10)).toBe(1500);
    expect(spendeBei(noah, 20)).toBe(2000);
    expect(spendeBei(undefined, 10)).toBe(0);
  });
  it('gespeichert wird ohne leere Zeilen, mit gekürztem Namen', () => {
    const liste = sponsorenBereinigt([proRunde('  Eltern  ', 50), proRunde('', 0), fest('x'.repeat(60), 100)]);
    expect(liste.map(s => s.name)).toEqual(['Eltern', 'x'.repeat(40)]);
  });
});

describe('Spendenlauf: das Beispiel der Vorlage', () => {
  it('nach 18:20 Minuten: 43 Runden und 87,50 €', () => {
    const a = lauf();
    a.start();
    a.laufen(ZWISCHEN);
    expect(a.stand()).toMatchObject({ runden: 43, cent: 8750, sponsoren: 9, mitSponsor: 5 });
  });

  it('am Ende: 73 Runden und 113,50 €; Noah 17,50 €, Ella 41,00 €, Finn ohne Sponsor 0,00 €', () => {
    const a = lauf();
    a.start();
    a.laufen(ZWISCHEN).laufen(ENDE, 18, 30);
    expect(a.stand()).toMatchObject({ runden: 73, cent: 11350, sponsoren: 9 });
    expect(a.betraege()).toEqual({ Mia: 2200, Noah: 1750, Lina: 1500, Paul: 1800, Ella: 4100, Finn: 0 });
    const noah = a.stand().personen.find(p => p.teilnehmer.name === 'Noah')!;
    expect(noah.posten.map(p => [p.sponsor.name, p.cent])).toEqual([['Eltern', 750], ['Opa', 1000]]);
  });

  it('Summen je Klasse: 3a 41 Runden und 80,50 €, 3b 32 Runden und 33,00 €', () => {
    const a = lauf();
    a.start();
    a.laufen(ENDE, 0, 30);
    expect(a.gruppe('3a')).toMatchObject({ runden: 41, cent: 8050 });
    expect(a.gruppe('3b')).toMatchObject({ runden: 32, cent: 3300 });
    expect(a.gruppe('3a').personen.map(p => p.teilnehmer.name)).toEqual(['Mia', 'Noah', 'Ella']);
  });

  it('Stand zum Spendenziel von 100 €: unterwegs 87,5 %, am Ende erreicht (Balken bleibt voll)', () => {
    expect(zielStand(8750, 10000)).toEqual({ anteil: 0.875, erreicht: false });
    expect(zielStand(10000, 10000)).toEqual({ anteil: 1, erreicht: true });
    expect(zielStand(11350, 10000)).toEqual({ anteil: 1, erreicht: true });
  });
  it('ohne Spendenziel gibt es keinen Stand zum Ziel', () => {
    expect(zielStand(8750, undefined)).toBeNull();
    expect(zielStand(8750, 0)).toBeNull();
  });
});

describe('Spendenlauf: Sponsoren vor, während und nach dem Lauf', () => {
  it('ein Sponsor, der während des Laufs dazukommt, zählt sofort – für alle Runden, auch die schon gelaufenen', () => {
    const a = lauf();
    a.start();
    a.laufen({ Finn: 5 });
    expect(a.betraege().Finn).toBe(0);
    a.rennen = { ...a.rennen, teilnehmer: a.rennen.teilnehmer.map(p => (p.name === 'Finn' ? { ...p, sponsoren: [proRunde('Papa', 100)] } : p)) };
    expect(a.betraege().Finn).toBe(500);
    a.laufen({ Finn: 9 }, 18, 30);
    expect(a.betraege().Finn).toBe(900);
  });

  it('nach dem Ende lässt sich ein Sponsor nachtragen oder ändern; die Summe folgt', () => {
    const a = lauf();
    a.start();
    a.laufen(ENDE, 0, 30);
    a.ende('30:00');
    a.rennen = { ...a.rennen, teilnehmer: a.rennen.teilnehmer.map(p => (p.name === 'Finn' ? { ...p, sponsoren: [fest('Verein', 1000)] } : p)) };
    expect(a.stand().cent).toBe(12350);
    expect(a.stand().sponsoren).toBe(10);
  });
});

describe('Spendenlauf: nicht angetreten', () => {
  it('wer beim Beenden keine Runde hat, gilt als nicht angetreten und bringt nichts ein – auch keinen Festbetrag', () => {
    const feld: Person[] = [['Mia', '3a', [proRunde('Eltern', 100)]], ['Tom', '3a', [fest('Firma', 5000), proRunde('Oma', 100)]]];
    const a = lauf({}, feld);
    a.start();
    a.laufen({ Mia: 3 }, 0, 10);
    expect(a.stand().cent).toBe(300); // schon im Lauf: Der Festbetrag zählt erst ab der ersten Runde
    a.ende('30:00');
    const tom = a.stand().personen.find(p => p.teilnehmer.name === 'Tom')!;
    expect(tom).toMatchObject({ status: 'nicht-angetreten', runden: 0, cent: 0 });
    expect(a.stand()).toMatchObject({ runden: 3, cent: 300, sponsoren: 3 });
  });

  it('mit der ersten Runde zählt der Festbetrag', () => {
    const a = lauf({}, [['Tom', '3a', [fest('Firma', 5000), proRunde('Oma', 100)]]]);
    a.start();
    a.runde('Tom', '3:00');
    expect(a.stand().cent).toBe(5100);
  });
});

describe('Spendenlauf: Beträge lesen und schreiben', () => {
  it('Beträge werden mit Komma, Tausenderpunkt und Eurozeichen geschrieben', () => {
    expect(fmtEuro(11350)).toBe('113,50 €');
    expect(fmtEuro(50)).toBe('0,50 €');
    expect(fmtEuro(0)).toBe('0,00 €');
    expect(fmtEuro(125000)).toBe('1.250,00 €');
  });
  it('das Spendenziel steht ohne Nachkommastellen da', () => {
    expect(fmtEuro(10000, true)).toBe('100 €');
    expect(fmtEuro(250000, true)).toBe('2.500 €');
    expect(fmtEuro(10050, true)).toBe('100,50 €');
  });
  it('im Eingabefeld steht der Betrag ohne Zeichen', () => {
    expect(fmtBetrag(50)).toBe('0,50');
    expect(fmtBetrag(125000)).toBe('1250,00');
  });
  it('eingetippte Beträge: Komma oder Punkt, mit oder ohne Eurozeichen', () => {
    expect(parseEuro('0,5')).toBe(50);
    expect(parseEuro('0.50')).toBe(50);
    expect(parseEuro('1,50 €')).toBe(150);
    expect(parseEuro('20')).toBe(2000);
    expect(parseEuro('9999,99')).toBe(999999);
    expect(parseEuro('')).toBeNull();
    expect(parseEuro('  ')).toBeNull();
  });
  it('kein Betrag: Buchstaben, drei Nachkommastellen, Minus, zu groß', () => {
    for (const falsch of ['abc', '1,234', '-5', '10000', '1,2,3', ',50']) expect(parseEuro(falsch), falsch).toBeNaN();
  });
});
