/*
  Spendenlauf (Teilpaket 3.4): was die Ansichten aus der Wertung machen – Leaderboard ohne Plätze, Abschluss,
  Dankes-Urkunde, Ergebnisbild, Spendenliste, Abrechnung je Person, Excel-Datei und der Aushang mit dem Spenden-QR-Code.
  Wichtigste Zusage (design/AENDERUNGEN.md, „Spendenlauf: Regeln und Screens“): Beträge einzelner Personen stehen nur
  in der Sponsorenliste und in den Abrechnungen – nicht im Leaderboard, nicht auf der Urkunde, nicht im Ergebnisbild.
  Die Regeln selbst (Runden, Beträge, Höchstbetrag, Ziel) stehen in spendenlauf.test.ts.
*/
import { describe, it, expect } from 'vitest';
import { abrechnung, aushang, spendenTabelle } from '../../app/src/app/abrechnung';
import type { Blatt } from '../../app/src/app/blatt';
import { A4 } from '../../app/src/app/blatt';
import { urkunden } from '../../app/src/app/druck';
import { detail, tabelle, wertungen } from '../../app/src/app/ergebnis';
import type { Tabelle } from '../../app/src/app/ergebnis';
import { spendenBild } from '../../app/src/app/spendenBild';
import { gruppenSummen, spendeSicht } from '../../app/src/app/spendenlauf';
import type { RennenSicht } from '../../app/src/app/useRennen';
import { SPENDENLINK_MAX, spendenlinkFehler, STANDARD_OPTIONEN } from '../../app/src/daten';
import { ausfuehren, standardRegeln, status, wertung, zustand } from '../../app/src/rennlogik';
import type { Kommando, Regeln, Rennen, Sponsor, Teilnehmer } from '../../app/src/rennlogik';
import { T0 } from '../hilfen/zeit.js';

let sn = 0;
const proRunde = (name: string, cent: number, hoechstCent?: number): Sponsor => ({ id: 'S' + ++sn, name, art: 'runde', cent, ...(hoechstCent ? { hoechstCent } : {}) });
const fest = (name: string, cent: number): Sponsor => ({ id: 'S' + ++sn, name, art: 'fest', cent });

type Person = [name: string, gruppe: string, sponsoren: Sponsor[]];
/** Das Feld der Vorlage (design/paket3/spendenlauf): sechs erfundene Kinder aus 3a und 3b, neun Sponsoren, Finn ohne. */
const FELD: Person[] = [
  ['Mia', '3a', [proRunde('Eltern', 100), fest('Tante Eva', 1000)]],
  ['Noah', '3a', [proRunde('Eltern', 50), proRunde('Opa', 100, 1000)]],
  ['Lina', '3b', [proRunde('Oma', 200, 1500)]],
  ['Paul', '3b', [proRunde('Eltern', 100), fest('Nachbarin', 500)]],
  ['Ella', '3a', [proRunde('Oma und Opa', 150), fest('Bäckerei Huber', 2000)]],
  ['Finn', '3b', []]
];
const ZWISCHEN = { Mia: 7, Noah: 9, Lina: 6, Paul: 8, Ella: 8, Finn: 5 };
const ENDE = { Mia: 12, Noah: 15, Lina: 10, Paul: 13, Ella: 14, Finn: 9 };
const EVENT = { id: 'e', name: 'Sponsorenlauf Grundschule', datum: '2026-12-15', ort: 'Schulsportplatz', erstelltAm: 0, geaendertAm: 0 };

function lauf({ regeln = {}, feld = FELD, gruppen = true, link }: { regeln?: Partial<Regeln>; feld?: Person[]; gruppen?: boolean; link?: string } = {}) {
  const teilnehmer: Teilnehmer[] = feld.map(([name, gruppe, sponsoren], i) => ({ id: 'T' + (i + 1), name, startnummer: String(i + 1), kind: false, ...(gruppen ? { gruppen: [gruppe] } : {}), sponsoren }));
  let rennen: Rennen = { regeln: { ...standardRegeln('spendenlauf'), rundenKm: 0.4, dauerSek: 1800, spendenzielCent: 10_000, scansperre: false, nachfrage: false, ...regeln }, teilnehmer, protokoll: [] };
  let nr = 0;
  const run = (k: Kommando) => { rennen = ausfuehren(rennen, k, () => 'E' + ++nr).rennen; };
  const event = { ...EVENT, ...(gruppen ? { wertungsgruppen: true, gruppen: [...new Set(feld.map(p => p[1]))].map(g => ({ id: g, name: g })) } : {}), ...(link ? { spendenlink: link } : {}) };
  const api = {
    start: () => { run({ art: 'start', zeit: T0 }); return api; },
    /** Jede Person läuft so viele Runden, gleichmäßig verteilt bis zur Minute `bis`. */
    laufen(runden: Record<string, number>, bis = 29) {
      for (const [name, n] of Object.entries(runden)) {
        const p = teilnehmer.find(x => x.name === name)!;
        const schon = wertung(rennen).zeilen.find(z => z.teilnehmer.id === p.id)!.runden;
        for (let i = schon; i < n; i++) run({ art: 'erfassung', teilnehmer: p.id, zeit: T0 + Math.round(((i + 1) * bis * 60_000) / n), quelle: 'tippen' });
      }
      return api;
    },
    ende: () => { run({ art: 'ende', nichtAngetreten: true, zeit: T0 + 31 * 60_000 }); return api; },
    sicht: (): RennenSicht => ({
      id: 'e', rennen, z: zustand(rennen), st: status(rennen), W: wertung(rennen), optionen: STANDARD_OPTIONEN,
      daten: { event, teilnahmen: [], lauf: { id: 'l', eventId: 'e', regeln: rennen.regeln } }
    }) as unknown as RennenSicht
  };
  return api;
}
const fertig = (o: Parameters<typeof lauf>[0] = {}) => lauf(o).start().laufen(ENDE).ende();
const zeilenText = (tab: Tabelle) => tab.zeilen.map(z => [`${z.platz} ${z.name}`, ...z.zellen.map(c => c.text)].join(' | '));
const texte = (blatt: Blatt) => blatt.teile.flatMap(teil => (teil.art === 'text' ? [teil.text] : []));
/** Geldbeträge in einem beliebigen Ergebnis: „17,50 €“ */
const BETRAG = /\d+,\d\d\s?€/g;
/** die Beträge der einzelnen Personen am Ende des Beispiels – keiner davon darf außerhalb der Abrechnung auftauchen */
const EINZELN = ['22,00', '17,50', '15,00', '18,00', '41,00'];

describe('Spendenlauf: Leaderboard ohne Plätze', () => {
  it('während des Laufs: nach Startnummer, mit Gruppe, Runden und Distanz – oben Runden und Summe', () => {
    const s = lauf().start().laufen(ZWISCHEN, 18).sicht();
    const tab = tabelle(s);
    expect(tab).toMatchObject({ platzTitel: 'Nr.', ohnePlaetze: true, info: 'Spendenlauf · 30 Minuten' });
    expect(tab.spalten.map(x => x.titel)).toEqual(['Gruppe', 'Runden', 'Distanz']);
    expect(zeilenText(tab)).toEqual(['01 Mia | 3a | 7 | 2,8 km', '02 Noah | 3a | 9 | 3,6 km', '03 Lina | 3b | 6 | 2,4 km', '04 Paul | 3b | 8 | 3,2 km', '05 Ella | 3a | 8 | 3,2 km', '06 Finn | 3b | 5 | 2 km']);
    const sp = spendeSicht(s);
    expect([sp.stand.runden, sp.betrag, sp.distanz, sp.ziel?.text, sp.ziel?.erreicht]).toEqual([43, '87,50 €', '17,2 km', '100 €', false]);
  });

  it('nirgends ein Betrag einer einzelnen Person: nicht in der Tabelle, nicht in der schmalen Ansicht, nicht in den Läufer-Details', () => {
    const s = fertig().sicht();
    const tab = tabelle(s);
    // der einzige Betrag ist die gemeinsame Summe über der Tabelle
    expect(JSON.stringify(tab).match(BETRAG)).toEqual(['113,50 €']);
    for (const b of EINZELN) expect(JSON.stringify(tab)).not.toContain(b);
    expect(JSON.stringify(tab)).not.toMatch(/Eltern|Tante Eva|Opa|Bäckerei/);
    for (const z of s.W.zeilen) {
      // geprüft wird, was die Läufer-Details zeigen (ohne den Datensatz der Person selbst)
      const d = JSON.stringify({ ...detail(s, z.teilnehmer.id), teilnehmer: null });
      expect(d, z.teilnehmer.name).not.toMatch(BETRAG);
      expect(d, z.teilnehmer.name).not.toMatch(/Eltern|Tante Eva|Bäckerei/);
    }
  });

  it('Auswahl „Alle · 3a · 3b“: keine Wertungen nach Geschlecht oder für Kinder; ohne Wertungsgruppen gibt es keine Auswahl und keine Spalte „Gruppe“', () => {
    expect(wertungen(fertig().sicht()).map(w => w.name)).toEqual(['Alle', '3a', '3b']);
    const ohne = fertig({ gruppen: false }).sicht();
    expect(wertungen(ohne).map(w => w.name)).toEqual(['Alle']);
    expect(tabelle(ohne).spalten.map(x => x.titel)).toEqual(['Runden', 'Distanz']);
    expect(gruppenSummen(ohne)).toEqual([]);
  });

  it('Abschluss: Summe, Ziel erreicht, Runden, Distanz, Teilnehmende – und je Gruppe Runden und Spenden', () => {
    const s = fertig().sicht();
    const sp = spendeSicht(s);
    expect([sp.betrag, sp.stand.runden, sp.distanz, sp.amStart, sp.stand.sponsoren, sp.ziel?.erreicht]).toEqual(['113,50 €', 73, '29,2 km', 6, 9, true]);
    expect(gruppenSummen(s).map(g => [g.name, g.personen, g.runden, g.betrag])).toEqual([['3a', 3, 41, '80,50 €'], ['3b', 3, 32, '33,00 €']]);
  });

  it('wer keine Runde gelaufen ist, gilt nach dem Ende als nicht angetreten, zählt nicht zu den Teilnehmenden und bringt auch mit Festbetrag nichts', () => {
    const feld: Person[] = [...FELD, ['Ole', '3b', [fest('Onkel', 5000)]]];
    const s = lauf({ feld }).start().laufen(ENDE).ende().sicht();
    const sp = spendeSicht(s);
    expect([sp.betrag, sp.amStart]).toEqual(['113,50 €', 6]);
    expect(zeilenText(tabelle(s)).at(-1)).toBe('07 Ole | 3b |  | nicht angetreten');
  });

  it('„Bis ich beende“ und ohne Spendenziel: keine Minuten, kein Ziel', () => {
    const s = lauf({ regeln: { dauerSek: 0, spendenzielCent: 0 } }).start().laufen(ZWISCHEN, 18).sicht();
    expect(tabelle(s).info).toBe('Spendenlauf · ohne feste Zeit');
    expect(spendeSicht(s).ziel).toBeNull();
  });
});

describe('Spendenlauf: Dankes-Urkunde', () => {
  it('eigene Runden und die gemeinsame Summe – für alle gleich aufgebaut, ohne Platz', () => {
    const { liste, art } = urkunden(fertig().sicht(), false);
    expect(art).toBe('spendenlauf');
    expect(liste.map(u => u.name)).toEqual(['Mia', 'Noah', 'Lina', 'Paul', 'Ella', 'Finn']);
    const noah = liste[1]!;
    expect(noah).toMatchObject({
      block: { art: 'wort', wort: 'Danke!' },
      summe: { titel: 'Gemeinsam erlaufen', wert: '113,50 €', unter: 'von 6 Teilnehmenden der Gruppen 3a und 3b' }
    });
    expect(JSON.stringify(noah.held)).toMatch(/"15"/);
    expect(JSON.stringify(noah.held)).toContain('6 km in 30 Minuten');
    expect(noah.werte.map(w => [w.titel, w.wert])).toEqual([['Distanz', '6 km'], ['Laufzeit', '30'], ['Gruppe', '3a']]);
    expect(liste.every(u => u.gesamtPlatz === null && u.zusatz.length === 0)).toBe(true);
    expect(JSON.stringify(liste)).not.toMatch(/Platz \d|\d\. Platz|Sieg/);
  });

  it('auf keiner Urkunde steht der Betrag der Person oder der Name eines Sponsors – nur die gemeinsame Summe', () => {
    const { liste } = urkunden(fertig().sicht(), false);
    for (const u of liste) {
      const text = JSON.stringify(u);
      expect(text.match(BETRAG), u.name).toEqual(['113,50 €']);
      for (const b of EINZELN) expect(text, u.name).not.toContain(b);
      expect(text, u.name).not.toMatch(/Eltern|Tante Eva|Bäckerei|Nachbarin/);
    }
  });

  it('wer nicht angetreten ist, bekommt keine Urkunde', () => {
    const feld: Person[] = [...FELD, ['Ole', '3b', []]];
    expect(urkunden(lauf({ feld }).start().laufen(ENDE).ende().sicht(), false).liste.map(u => u.name)).toEqual(['Mia', 'Noah', 'Lina', 'Paul', 'Ella', 'Finn']);
  });
});

describe('Spendenlauf: Ergebnisbild', () => {
  it('Summe, Ziel, Runden, Distanz und Zahl der Sponsoren – ohne Namen und ohne Beträge einzelner', () => {
    const bild = spendenBild(fertig().sicht(), '15.12.2026 · Schulsportplatz');
    expect(bild).toMatchObject({ event: 'Sponsorenlauf Grundschule', betrag: '113,50 €', zeile: 'Spendenlauf · 30 Minuten · 6 Teilnehmende', link: '' });
    expect(bild.ziel).toMatchObject({ erreicht: true, links: '✓ Ziel erreicht', rechts: 'Ziel 100 €' });
    expect(bild.kacheln.map(k => `${k.wert} ${k.unter}`)).toEqual(['73 Runden', '29,2 km zusammen', '9 Sponsoren']);
    const text = JSON.stringify(bild);
    expect(text.match(BETRAG)).toEqual(['113,50 €']);
    expect(text).not.toMatch(/Mia|Noah|Lina|Paul|Ella|Finn|Eltern|Bäckerei/);
  });

  it('mit Spendenlink trägt das Bild den Link für den QR-Code', () => {
    expect(spendenBild(fertig({ link: 'https://spenden.example/lauf' }).sicht(), '').link).toBe('https://spenden.example/lauf');
  });
});

describe('Spendenlauf: Abrechnung', () => {
  it('Spendenliste: alle nach Startnummer mit Runden, Zahl der Sponsoren und Betrag, die Summe und die Gruppen', () => {
    const a = abrechnung(fertig().sicht());
    expect(a.liste).toHaveLength(1);
    expect(a.liste[0]).toMatchObject({ breite: A4.breite, hoehe: A4.hoehe });
    const text = texte(a.liste[0]!);
    expect(text).toEqual(expect.arrayContaining(['SPONSORENLAUF GRUNDSCHULE', 'SPENDENLISTE', '73 Runden · 29,2 km · 9 Sponsoren', '113,50 €', '80,50 €', '33,00 €', 'Nur für den Veranstalter. Nicht aushängen.']));
    // je Person eine Zeile: Nr., Name, Gruppe, Runden, Sponsoren, Betrag
    const zeile = (name: string) => { const i = text.indexOf(name); return text.slice(i - 1, i + 5); };
    expect(zeile('Noah')).toEqual(['02', 'Noah', '3a', '15', '2', '17,50 €']);
    expect(zeile('Ella')).toEqual(['05', 'Ella', '3a', '14', '2', '41,00 €']);
    expect(zeile('Finn')).toEqual(['06', 'Finn', '3b', '9', '0', '0,00 €']);
  });

  it('je Person mit Sponsor ein Abrechnungsblatt, zwei pro A4: Vereinbarung, Betrag je Sponsor und die Summe', () => {
    const a = abrechnung(fertig().sicht());
    expect([a.personen, a.ohneSponsor, a.blaetter.length]).toEqual([5, 1, 3]); // Finn hat keinen Sponsor
    const erstes = texte(a.blaetter[0]!); // Mia oben, Noah unten
    expect(erstes).toEqual(expect.arrayContaining([
      'ABRECHNUNG FÜR MIA', 'ABRECHNUNG FÜR NOAH', 'Startnummer 02 · 3a', '15', '6 km', '30 min',
      'Eltern', '0,50 € pro Runde × 15', '7,50 €', 'Opa', '1,00 € pro Runde × 15, höchstens 10,00 €', '10,00 €', 'Summe für Noah', '17,50 €', 'Vielen Dank an alle Sponsoren!'
    ]));
    expect(erstes).toEqual(expect.arrayContaining(['Tante Eva', 'Festbetrag', 'Summe für Mia', '22,00 €']));
    // zwischen den beiden Hälften die Schnittlinie
    expect(a.blaetter[0]!.teile.some(teil => teil.art === 'linie' && teil.gestrichelt && Math.abs(teil.y1 - A4.hoehe / 2) < 1)).toBe(true);
    expect(texte(a.blaetter[2]!)).toEqual(expect.arrayContaining(['ABRECHNUNG FÜR ELLA', 'Bäckerei Huber', '41,00 €']));
    expect(texte(a.blaetter[2]!).join(' ')).not.toMatch(/Finn/);
  });

  it('die Summen der Blätter ergeben die Gesamtsumme der Liste', () => {
    const a = abrechnung(fertig().sicht());
    const summen = a.blaetter.flatMap(texte).flatMap((x, i, alle) => (x.startsWith('Summe für ') ? [alle[i + 1]!] : []));
    expect(summen).toEqual(['22,00 €', '17,50 €', '15,00 €', '18,00 €', '41,00 €']);
    expect(summen.reduce((n, x) => n + Math.round(parseFloat(x.replace(',', '.')) * 100), 0)).toBe(11_350);
  });

  it('Sponsor ohne Namen heißt „Sponsor 1“; mehr als fünf Sponsoren bekommen ein ganzes Blatt', () => {
    const viele: Sponsor[] = Array.from({ length: 7 }, (_, i) => proRunde(i === 0 ? '' : `Familie ${i}`, 100));
    const a = abrechnung(lauf({ feld: [['Mia', '3a', viele], ['Noah', '3a', [fest('', 500)]]] }).start().laufen({ Mia: 3, Noah: 2 }).ende().sicht());
    // erst die halben Blätter (Noah), dann die ganzen (Mia mit sieben Sponsoren)
    expect(a.blaetter).toHaveLength(2);
    expect(texte(a.blaetter[0]!)).toEqual(expect.arrayContaining(['ABRECHNUNG FÜR NOAH', 'Sponsor 1', '5,00 €']));
    expect(texte(a.blaetter[0]!).join(' ')).not.toMatch(/MIA/);
    expect(texte(a.blaetter[1]!)).toEqual(expect.arrayContaining(['ABRECHNUNG FÜR MIA', 'Sponsor 1', 'Familie 6', '21,00 €']));
    expect(texte(a.blaetter[1]!).join(' ')).not.toMatch(/NOAH/);
  });

  it('viele Teilnehmende: Die Spendenliste läuft über mehrere Seiten, die Summe steht einmal am Ende', () => {
    const feld: Person[] = Array.from({ length: 80 }, (_, i) => [`Kind ${i + 1}`, i % 2 ? '3b' : '3a', [proRunde('Eltern', 100)]]);
    const a = abrechnung(lauf({ feld }).start().laufen(Object.fromEntries(feld.map(p => [p[0], 2]))).ende().sicht());
    expect(a.liste.length).toBeGreaterThan(1);
    const alle = a.liste.flatMap(texte);
    expect(alle.filter(x => x === '160,00 €')).toHaveLength(1);
    for (const p of feld) expect(alle, p[0]).toContain(p[0]);
    expect(a.blaetter).toHaveLength(40);
  });

  it('Excel: eine Zeile je Sponsor mit Vereinbarung und Betrag als Zahl; die Summe am Ende', () => {
    const { zeilen, kopfzeile } = spendenTabelle(fertig().sicht());
    expect(zeilen[kopfzeile]).toEqual(['Startnummer', 'Name', 'Gruppe', 'Runden', 'Distanz (km)', 'Sponsor', 'Art', 'Vereinbart (€)', 'Höchstens (€)', 'Betrag (€)', 'Summe Person (€)']);
    const daten = zeilen.slice(kopfzeile + 1);
    expect(daten.filter(z => z[1] === 'Noah')).toEqual([[2, 'Noah', '3a', 15, 6, 'Eltern', 'pro Runde', 0.5, '', 7.5, 17.5], [2, 'Noah', '3a', 15, 6, 'Opa', 'pro Runde', 1, 10, 10, '']]);
    expect(daten.find(z => z[1] === 'Mia' && z[5] === 'Tante Eva')).toEqual([1, 'Mia', '3a', 12, 4.8, 'Tante Eva', 'fest', 10, '', 10, '']);
    expect(daten.find(z => z[1] === 'Finn')).toEqual([6, 'Finn', '3b', 9, 3.6, 'kein Sponsor', '', '', '', 0, 0]);
    expect(daten.at(-1)).toEqual(['Summe', '', '', 73, 29.2, 9, '', '', '', 113.5, 113.5]);
    // die Beträge der Sponsoren ergeben zusammen die Summe
    expect(Math.round(daten.slice(0, -2).reduce((n, z) => n + (typeof z[9] === 'number' ? z[9] : 0), 0) * 100)).toBe(11_350);
  });
});

describe('Spendenlauf: Aushang mit dem Spenden-QR-Code', () => {
  it('ohne Spendenlink gibt es keinen Aushang', () => {
    expect(aushang(EVENT)).toBeNull();
    expect(aushang({ ...EVENT, spendenlink: '' })).toBeNull();
  });

  it('mit Link: Eventname, „Jetzt mitspenden“, der QR-Code mit genau diesem Link, der Link in Klartext und der Hinweis', () => {
    const link = 'https://spenden.example/sponsorenlauf-grundschule';
    const blatt = aushang({ ...EVENT, spendenlink: link })!;
    expect(blatt).toMatchObject({ breite: A4.breite, hoehe: A4.hoehe });
    expect(blatt.teile.filter(teil => teil.art === 'qr')).toMatchObject([{ inhalt: link }]);
    const text = texte(blatt);
    expect(text).toEqual(expect.arrayContaining(['SPONSORENLAUF GRUNDSCHULE', 'JETZT MITSPENDEN', 'spenden.example/sponsorenlauf-grundschule', 'Die Spende geht direkt an den Veranstalter.']));
    expect(text.join(' ')).not.toMatch(BETRAG);
  });

  it('ein langer Link steht auf mehreren Zeilen und bleibt vollständig – auch die längste erlaubte Adresse (300 Zeichen)', () => {
    for (const laenge of [90, 150, SPENDENLINK_MAX]) {
      const link = ('https://spenden.example/' + 'abcdefghij-'.repeat(30)).slice(0, laenge - 4) + 'ende';
      expect(spendenlinkFehler(link), String(laenge)).toBeNull();
      const text = texte(aushang({ ...EVENT, spendenlink: link })!);
      const zeilen = text.slice(text.indexOf('QR-Code mit der Handykamera scannen') + 1, text.indexOf('Die Spende geht direkt an den Veranstalter.'));
      expect(zeilen.length, String(laenge)).toBeGreaterThan(1);
      expect(zeilen.join(''), String(laenge)).toBe(link.replace('https://', ''));
    }
  });
});
