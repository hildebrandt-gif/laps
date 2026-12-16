/*
  Schätzlauf (Teilpaket 3.3): was die Ansichten aus der Wertung machen – verdeckte Liste, „Zeiten zeigen“, Auflösung
  Platz für Platz, Siegerehrung, Endstand, Läufer-Details, Urkunden, Ergebnisbild und Excel-Liste.
  Die Regeln selbst (Abweichung, Plätze, Gleichstand) stehen in schaetzlauf.test.ts.
*/
import { describe, it, expect } from 'vitest';
import { bildSeiten, detail, ehrung, karten, tabelle } from '../../app/src/app/ergebnis';
import type { Tabelle } from '../../app/src/app/ergebnis';
import { urkunden } from '../../app/src/app/druck';
import { kachelStand } from '../../app/src/app/rennanzeige';
import { abweichungText, aufgedeckt, aufloesung, prognosenStand, schnellsteZeit } from '../../app/src/app/schaetzlauf';
import type { RennenSicht } from '../../app/src/app/useRennen';
import { STANDARD_OPTIONEN } from '../../app/src/daten';
import { ausfuehren, ergebnisTabelle, standardRegeln, status, wertung, zustand } from '../../app/src/rennlogik';
import type { Kommando, Regeln, Rennen, Teilnehmer } from '../../app/src/rennlogik';
import { T0, t, ms } from '../hilfen/zeit.js';

type Person = [name: string, prognose?: string];
/** Das Feld der Vorlagen (design/paket3/schaetzlauf): fünf mit Prognose, Finn ohne. */
const FELD: Person[] = [['Mia', '27:30'], ['Noah', '24:00'], ['Lina', '29:00'], ['Paul', '26:00'], ['Ella', '25:30'], ['Finn']];
const ZEITEN: Record<string, string> = { Noah: '24:41', Ella: '25:09', Paul: '27:12', Mia: '27:18', Lina: '28:56', Finn: '29:35' };
const event = { id: 'e', name: 'Lauftreff-Abend', datum: '2026-12-04', ort: 'Bad Wörishofen', erstelltAm: 0, geaendertAm: 0 };

function lauf(feld: Person[] = FELD, regeln: Partial<Regeln> = {}) {
  const teilnehmer: Teilnehmer[] = feld.map(([name, prognose], i) => ({ id: 'T' + (i + 1), name, startnummer: String(i + 1), kind: false, ...(prognose ? { prognoseSek: ms(prognose) / 1000 } : {}) }));
  let rennen: Rennen = { regeln: { ...standardRegeln('schaetzlauf'), rundenKm: 5, scansperre: false, nachfrage: false, ...regeln }, teilnehmer, protokoll: [] };
  let nr = 0;
  const run = (k: Kommando) => { rennen = ausfuehren(rennen, k, () => 'E' + ++nr).rennen; };
  const api = {
    person: (name: string) => teilnehmer.find(p => p.name === name)!,
    start: () => { run({ art: 'start', zeit: T0 }); return api; },
    ziel: (zeiten: Record<string, string>) => { for (const [name, zeit] of Object.entries(zeiten)) run({ art: 'erfassung', teilnehmer: api.person(name).id, zeit: t(zeit), quelle: 'tippen' }); return api; },
    /** Sicht der Ansichten; bisPlatz = gespeicherter Stand der Auflösung (ohne: noch nicht begonnen) */
    sicht: (bisPlatz?: number): RennenSicht => ({
      id: 'e', rennen, z: zustand(rennen), st: status(rennen), W: wertung(rennen), optionen: STANDARD_OPTIONEN,
      daten: { event, lauf: { id: 'l', eventId: 'e', regeln: rennen.regeln, ...(bisPlatz !== undefined ? { aufloesung: { bisPlatz } } : {}) } }
    }) as unknown as RennenSicht
  };
  return api;
}
/** das Rennen der Vorlagen: gestartet, alle im Ziel */
const fertig = () => lauf().start().ziel(ZEITEN);
const text = (tab: Tabelle) => tab.zeilen.map(z => [`${z.platz} ${z.name}`, ...z.zellen.map(c => c.text)].join(' | '));
const schmal = (tab: Tabelle) => tab.zeilen.map(z => [`${z.platz} ${z.name}`, ...tab.schmal!.zellen[z.id]!.map(c => c.text)].join(' | '));
const titel = (tab: Tabelle) => tab.spalten.map(s => s.titel);

describe('Schätzlauf: vor dem Start', () => {
  it('„5 von 6 Prognosen“: wer fehlt, steht in der Rückfrage beim Start; nicht Angetretene zählen nicht mit', () => {
    const app = lauf();
    expect(prognosenStand(app.sicht())).toMatchObject({ mit: 5, von: 6, fehlend: [{ name: 'Finn' }] });
    const ohneFinn = lauf(FELD.slice(0, 5));
    expect(prognosenStand(ohneFinn.sicht())).toMatchObject({ mit: 5, von: 5, fehlend: [] });
  });

  it('bei „Gleiche Zielzeit für alle“ fehlt niemandem eine Prognose', () => {
    const app = lauf([['Mia'], ['Noah']], { schaetzung: 'gemeinsam', zielzeitSek: 1620 });
    expect(prognosenStand(app.sicht()).fehlend).toEqual([]);
  });

  it('Abweichung als Text: Minus = schneller, Plus = langsamer, Punktlandung „±0:00“', () => {
    expect([abweichungText(-4), abweichungText(72), abweichungText(0), abweichungText(-3605)]).toEqual(['−0:04', '+1:12', '±0:00', '−1:00:05']);
  });
});

describe('Schätzlauf: während des Rennens bleibt alles verdeckt', () => {
  const app = () => lauf().start().ziel({ Noah: '24:41', Ella: '25:09', Paul: '27:12' });

  it('Leaderboard: Liste nach Startnummer, nur „unterwegs“ und „✓ im Ziel“ – keine Zeiten, keine Plätze', () => {
    const tab = tabelle(app().sicht());
    expect(tab).toMatchObject({ info: 'Schätzlauf · 5 km', infoFett: '3 von 6 im Ziel', platzTitel: 'Nr.' });
    expect(titel(tab)).toEqual(['Stand']);
    expect(text(tab)).toEqual(['01 Mia | unterwegs', '02 Noah | ✓ im Ziel', '03 Lina | unterwegs', '04 Paul | ✓ im Ziel', '05 Ella | ✓ im Ziel', '06 Finn | unterwegs']);
    expect(JSON.stringify(tab)).not.toMatch(/\d\d:\d\d/);
  });

  it('mit „Zeiten zeigen“: Prognose und gelaufene Zeit erscheinen – Abweichung und Plätze erst nach der Auflösung', () => {
    const tab = tabelle(app().sicht(), false, true);
    expect(titel(tab)).toEqual(['Prognose', 'Gelaufen']);
    expect(text(tab)).toEqual(['01 Mia | 27:30 | unterwegs', '02 Noah | 24:00 | 24:41', '03 Lina | 29:00 | unterwegs', '04 Paul | 26:00 | 27:12', '05 Ella | 25:30 | 25:09', '06 Finn | – | unterwegs']);
    // weiter nach Startnummer, ohne Gold, Silber, Bronze
    expect(tab.zeilen.map(z => z.rang)).toEqual(Array(6).fill('sonst'));
    expect(JSON.stringify(tab)).not.toMatch(/[+−]\d:\d\d/);
    // Smartphone: beides in einer Spalte
    expect(schmal(tab).slice(0, 2)).toEqual(['01 Mia | 27:30 → unterwegs', '02 Noah | 24:00 → 24:41']);
  });

  it('Kacheln in Race Control: verdeckt nur der Stand, mit „Zeiten zeigen“ Zeit und Prognose', () => {
    const a = app(), s = a.sicht();
    const kachel = (name: string, zeiten: boolean) => kachelStand(s, a.person(name), zeiten).text;
    expect(['Mia', 'Noah', 'Finn'].map(n => kachel(n, false))).toEqual(['unterwegs', '✓ im Ziel', 'unterwegs']);
    expect(['Mia', 'Noah', 'Finn'].map(n => kachel(n, true))).toEqual(['Prognose 27:30', '✓ 24:41 · Prognose 24:00', 'ohne Prognose']);
    expect(kachelStand(s, a.person('Noah'), true).kurz).toBe('✓ 24:41');
  });

  it('Läufer-Details: verdeckt ohne Zeit und ohne Platz; mit „Zeiten zeigen“ Prognose und Zeit, aber keine Abweichung', () => {
    const a = app();
    expect(detail(a.sicht(), 'T2')).toMatchObject({ stand: 'im Ziel', runden: [], werte: [] });
    const offen = detail(a.sicht(), 'T2', true)!;
    expect(offen.werte).toEqual([{ titel: 'Prognose', wert: '24:00' }, { titel: 'Gelaufen', wert: '24:41' }]);
    expect(offen.stand).toBe('im Ziel');
  });
});

describe('Schätzlauf: Auflösung Platz für Platz', () => {
  it('beginnt hinter dem letzten Platz und geht nach vorn; wer keinen Platz hat, steht von Beginn an da', () => {
    const app = fertig();
    expect(app.sicht().st.phase).toBe('beendet');
    // noch nicht begonnen: alles verdeckt
    expect(aufloesung(app.sicht())).toEqual({ stand: 'vor', bisPlatz: 6, naechster: 5, zurueck: null, anfang: 6 });
    // „Auflösung starten“ speichert den Anfang; der erste Tipp deckt Platz 5 auf
    expect(aufloesung(app.sicht(6))).toEqual({ stand: 'laeuft', bisPlatz: 6, naechster: 5, zurueck: null, anfang: 6 });
    expect(aufloesung(app.sicht(4))).toEqual({ stand: 'laeuft', bisPlatz: 4, naechster: 3, zurueck: 5, anfang: 6 });
    expect(aufloesung(app.sicht(2))).toMatchObject({ stand: 'laeuft', naechster: 1, zurueck: 3 });
    expect(aufloesung(app.sicht(1))).toMatchObject({ stand: 'fertig', naechster: null });

    const a = aufloesung(app.sicht(4));
    const offen = app.sicht(4).W.zeilen.filter(z => aufgedeckt(a, z)).map(z => z.teilnehmer.name);
    expect(offen).toEqual(['Noah', 'Paul', 'Finn']);
  });

  it('solange das Rennen läuft, ist nichts aufgedeckt – auch wenn von einer früheren Auflösung noch ein Stand gespeichert ist', () => {
    const app = lauf().start().ziel({ Noah: '24:41' });
    expect(aufloesung(app.sicht(1))).toMatchObject({ stand: 'vor', zurueck: null });
  });

  it('Ansicht: verdeckte Stufen ohne Namen und Zeit; „Schon aufgedeckt“ wächst von hinten', () => {
    const app = fertig();
    const vor = ehrung(app.sicht(6));
    expect(vor).toMatchObject({ kopf: 'Schätzlauf · Auflösung', titel: 'Wer hat am besten geschätzt?', schnellste: null });
    expect(vor.stufen.map(s => [s.platz, s.verdeckt, s.personen.length, s.gross])).toEqual([[1, true, 0, ''], [2, true, 0, ''], [3, true, 0, '']]);
    expect(vor.weitere).toEqual([{ platz: null, name: 'Finn', text: 'ohne Prognose' }]);

    const mitte = ehrung(app.sicht(4));
    expect(mitte.zeile).toBe('5 km · Platz 4 und 5 sind aufgedeckt, jetzt kommt das Podest.');
    expect(mitte.weitere).toEqual([{ platz: 4, name: 'Noah', text: '+0:41' }, { platz: 5, name: 'Paul', text: '+1:12' }, { platz: null, name: 'Finn', text: 'ohne Prognose' }]);
    // die Podestplätze verraten nichts
    expect(JSON.stringify(mitte.stufen)).not.toMatch(/Lina|Mia|Ella|\d:\d\d/);

    const dritter = ehrung(app.sicht(3));
    expect(dritter.stufen.map(s => [s.platz, !!s.verdeckt, s.personen.map(p => p.name).join(), s.gross])).toEqual([[1, true, '', ''], [2, true, '', ''], [3, false, 'Ella', '−0:21']]);
    expect(dritter.titel).toBe('Wer hat am besten geschätzt?');
  });

  it('nach dem letzten Tipp: „… gewinnt!“, Podest mit Abweichung, dazu die schnellste Zeit', () => {
    const e = ehrung(fertig().sicht(1));
    expect(e.titel).toBe('Lina gewinnt!');
    expect(e.zeile).toBe('5 km · beste Schätzung: nur 4 Sekunden neben der eigenen Prognose');
    expect(e.stufen.map(s => [s.platz, s.personen[0]!.name, s.personen[0]!.text, s.gross])).toEqual([
      [1, 'Lina', 'geschätzt 29:00 · gelaufen 28:56', '−0:04'], [2, 'Mia', 'geschätzt 27:30 · gelaufen 27:18', '−0:12'], [3, 'Ella', 'geschätzt 25:30 · gelaufen 25:09', '−0:21']
    ]);
    expect(e.schnellste).toEqual({ namen: ['Noah'], zeit: '24:41' });
  });

  it('Gleichstand: gleicher Betrag der Abweichung (−0:04 und +0:04) = derselbe Platz, zusammen aufgedeckt', () => {
    const feld: Person[] = [['Anna', '25:00'], ['Ben', '25:00'], ['Cleo', '26:00'], ['Dana', '27:00']];
    const zeiten = { Anna: '24:56', Ben: '25:04', Cleo: '26:30', Dana: '28:00' };
    // Events vor 2.17 zählen 1, 1, 3 – neue Events 1, 1, 2 (Gleichstands-Auswahl des Events)
    const alt = lauf(feld, { gleichstand: 'ueberspringen' }).start().ziel(zeiten);
    expect(alt.sicht().W.zeilen.map(z => [z.teilnehmer.name, z.platz])).toEqual([['Anna', 1], ['Ben', 1], ['Cleo', 3], ['Dana', 4]]);
    expect(aufloesung(alt.sicht(4))).toMatchObject({ naechster: 3, zurueck: 5 });
    // nach Platz 3 folgt gleich Platz 1 – mit beiden Namen
    expect(aufloesung(alt.sicht(3))).toMatchObject({ stand: 'laeuft', naechster: 1, zurueck: 4 });
    const e = ehrung(alt.sicht(1));
    expect(e.titel).toBe('Anna und Ben gewinnen!');
    expect(e.stufen[0]!.personen.map(p => p.name)).toEqual(['Anna', 'Ben']);
    // eine Person schneller, eine langsamer: groß der gemeinsame Betrag, bei jeder Person ihre Zeiten
    expect(e.stufen[0]).toMatchObject({ gross: '±0:04', personen: [{ text: 'geschätzt 25:00 · gelaufen 24:56' }, { text: 'geschätzt 25:00 · gelaufen 25:04' }] });

    const neu = lauf(feld, { gleichstand: 'fortlaufend' }).start().ziel(zeiten);
    expect(neu.sicht().W.zeilen.map(z => [z.teilnehmer.name, z.platz])).toEqual([['Anna', 1], ['Ben', 1], ['Cleo', 2], ['Dana', 3]]);
    expect(aufloesung(neu.sicht())).toMatchObject({ anfang: 4, naechster: 3 });
  });

  it('niemand mit Prognose: Es gibt nichts aufzudecken – „Auflösung starten“ zeigt sofort den Endstand', () => {
    const app = lauf([['Mia'], ['Noah']]).start().ziel({ Mia: '27:18', Noah: '24:41' });
    expect(aufloesung(app.sicht())).toMatchObject({ stand: 'vor', anfang: 1, naechster: null });
    expect(aufloesung(app.sicht(1))).toMatchObject({ stand: 'fertig' });
  });
});

describe('Schätzlauf: Endstand', () => {
  it('Tabelle nach der Abweichung: Prognose, gelaufene Zeit, Abweichung; ohne Prognose „a. W.“', () => {
    const tab = tabelle(fertig().sicht(1));
    expect(titel(tab)).toEqual(['Prognose', 'Gelaufen', 'Abweichung']);
    expect(text(tab)).toEqual([
      '1 Lina | 29:00 | 28:56 | −0:04', '2 Mia | 27:30 | 27:18 | −0:12', '3 Ella | 25:30 | 25:09 | −0:21',
      '4 Noah | 24:00 | 24:41 | +0:41', '5 Paul | 26:00 | 27:12 | +1:12', '– Finn | – | 29:35 | a. W.'
    ]);
    expect(tab.zeilen.map(z => z.rang)).toEqual(['erster', 'zweiter', 'dritter', 'sonst', 'sonst', 'ohne']);
    expect(tab.fuss).toMatch(/Wer am nächsten an der eigenen Prognose liegt, gewinnt.*a\. W\. = außer Wertung/);
    expect(schmal(tab)[0]).toBe('1 Lina | 29:00 → 28:56 | −0:04');
  });

  it('ohne gespeicherte Auflösung bleibt auch nach dem Ende alles verdeckt', () => {
    const tab = tabelle(fertig().sicht());
    expect(titel(tab)).toEqual(['Stand']);
    expect(new Set(tab.zeilen.map(z => z.zellen[0]!.text))).toEqual(new Set(['✓ im Ziel']));
  });

  it('Karten: Sieg mit der Abweichung in Worten, „Schnellste Zeit“ unter allen im Ziel', () => {
    const k = karten(fertig().sicht(1));
    expect(k.sieg).toEqual({ namen: ['Lina'], text: 'nur 4 Sekunden neben der Prognose' });
    expect(k.schnellste).toEqual({ namen: ['Noah'], zeit: '24:41', text: '24:41 · Platz 4 in der Wertung' });
  });

  it('„Schnellste Zeit“ zählt auch ohne Prognose; teilen sich mehrere die Zeit, stehen alle Namen da', () => {
    const app = lauf().start().ziel({ ...ZEITEN, Finn: '24:00' });
    expect(schnellsteZeit(app.sicht(1))).toEqual({ namen: ['Finn'], sek: 1440, platz: null, ids: ['T6'] });
    expect(karten(app.sicht(1)).schnellste!.text).toBe('24:00 · ohne Prognose gelaufen');
    const gleich = lauf().start().ziel({ ...ZEITEN, Ella: '24:41' });
    expect(schnellsteZeit(gleich.sicht(1))!.namen).toEqual(['Noah', 'Ella']);
  });

  it('Punktlandung und Abweichungen ab einer Minute in Worten', () => {
    const punkt = lauf([['Mia', '27:30'], ['Noah', '24:00']]).start().ziel({ Mia: '27:30', Noah: '25:12' });
    expect(ehrung(punkt.sicht(1)).zeile).toBe('5 km · beste Schätzung: Punktlandung, genau die eigene Prognose');
    expect(tabelle(punkt.sicht(1)).zeilen[0]!.zellen[2]!.text).toBe('±0:00');
    const weit = lauf([['Noah', '24:00']]).start().ziel({ Noah: '25:12' });
    expect(karten(weit.sicht(1)).sieg!.text).toBe('1:12 Minuten neben der Prognose');
  });

  it('Läufer-Details nach der Auflösung: Platz, Prognose, Zeit, Abweichung und Pace', () => {
    const app = fertig();
    expect(detail(app.sicht(1), 'T3')).toMatchObject({
      stand: 'Platz 1 · Endstand',
      werte: [{ titel: 'Prognose', wert: '29:00' }, { titel: 'Gelaufen', wert: '28:56' }, { titel: 'Abweichung', wert: '−0:04' }, { titel: 'Pace', wert: '5:47/km' }]
    });
    expect(detail(app.sicht(1), 'T6')!.werte.map(w => w.wert)).toEqual(['–', '29:35', 'außer Wertung', '5:55/km']);
    // vor der Auflösung steht dort kein Platz
    expect(detail(app.sicht(), 'T3')!.stand).not.toMatch(/Platz/);
  });

  it('„Gleiche Zielzeit für alle“: keine Spalte Prognose; die Regel nennt die Zielzeit', () => {
    const app = lauf([['Mia'], ['Noah'], ['Lina']], { schaetzung: 'gemeinsam', zielzeitSek: 1620 }).start().ziel({ Noah: '26:20', Mia: '27:18', Lina: '28:56' });
    const tab = tabelle(app.sicht(1));
    expect(titel(tab)).toEqual(['Gelaufen', 'Abweichung']);
    expect(text(tab)).toEqual(['1 Mia | 27:18 | +0:18', '2 Noah | 26:20 | −0:40', '3 Lina | 28:56 | +1:56']);
    expect(tab.fuss).toBe('Wer am nächsten an der Zielzeit 27:00 liegt, gewinnt. Minus = schneller, Plus = langsamer.');
    expect(ehrung(app.sicht(1)).zeile).toBe('5 km · beste Schätzung: nur 18 Sekunden neben der Zielzeit');
    expect(ehrung(app.sicht(1)).stufen[0]!.personen[0]!.text).toBe('gelaufen 27:18');
    // mit „Zeiten zeigen“ vor der Auflösung: nur die gelaufene Zeit
    expect(titel(tabelle(app.sicht(), false, true))).toEqual(['Gelaufen']);
  });
});

describe('Schätzlauf: Urkunden, Ergebnisbild und Excel', () => {
  it('Urkunden: groß die Abweichung mit Satz, Balken „Prognose“ und „Gelaufen“, Platz in der Schätzwertung', () => {
    const { kopf, liste, art } = urkunden(fertig().sicht(1), false);
    expect(art).toBe('schaetzlauf');
    expect(kopf).toEqual({ event: 'Lauftreff-Abend', format: 'schaetzlauf', fuss: 'Bad Wörishofen · Freitag, 4. Dezember 2026 · 5 km · ohne Uhr' });
    const lina = liste[0]!;
    expect(lina).toMatchObject({
      name: 'Lina', unter: 'Startnummer 03 · Schätzlauf', block: { art: 'platz', zahl: 1, wertung: 'Schätzwertung' },
      held: { titel: 'Neben der eigenen Prognose', wert: '−0:04', unter: '4 Sekunden schneller als geschätzt' }
    });
    expect(lina.runden!.zeilen.map(z => [z.name, z.zeit])).toEqual([['Prognose', '29:00'], ['Gelaufen', '28:56']]);
    expect(lina.werte.map(w => [w.titel, w.wert, w.unter])).toEqual([['Strecke', '5 km', ''], ['Pace', '5:47', 'min/km'], ['Platz', '1', 'von 5']]);
  });

  it('ab Platz 4 „Finisher“ mit Platz in der Schätzwertung; die schnellste Zeit bekommt eine Auszeichnung', () => {
    const { liste } = urkunden(fertig().sicht(1), false);
    const noah = liste.find(u => u.name === 'Noah')!;
    expect(noah.block).toEqual({ art: 'wort', wort: 'Finisher', zeile: 'Platz 4 von 5 in der Schätzwertung' });
    expect(noah.held).toMatchObject({ wert: '+0:41', unter: '41 Sekunden langsamer als geschätzt' });
    expect(noah.marken).toEqual([{ text: 'Schnellste Zeit', neben: 'von allen im Feld' }]);
    expect(liste.find(u => u.name === 'Paul')!.held!.unter).toBe('1:12 Minuten langsamer als geschätzt');
    expect(liste.filter(u => u.marken.length).map(u => u.name)).toEqual(['Noah']);
  });

  it('ohne Prognose: „Deine Zeit“ groß, „ohne Prognose gelaufen“, kein Platz und keine Balken', () => {
    const finn = urkunden(fertig().sicht(1), false).liste.find(u => u.name === 'Finn')!;
    expect(finn).toMatchObject({ block: { art: 'wort', wort: 'Finisher', zeile: 'ohne Prognose gelaufen' }, held: { titel: 'Deine Zeit', wert: '29:35' }, runden: null, gesamtPlatz: null });
    expect(finn.werte.map(w => w.titel)).toEqual(['Strecke', 'Pace']);
  });

  it('Urkunde bei „Gleiche Zielzeit für alle“: „Neben der Zielzeit“, Balken „Zielzeit“ und „Gelaufen“', () => {
    const app = lauf([['Mia'], ['Noah']], { schaetzung: 'gemeinsam', zielzeitSek: 1620 }).start().ziel({ Noah: '26:20', Mia: '27:18' });
    const mia = urkunden(app.sicht(1), false).liste[0]!;
    expect(mia.held).toMatchObject({ titel: 'Neben der Zielzeit', wert: '+0:18', unter: '18 Sekunden langsamer als die Zielzeit' });
    expect(mia.runden!.zeilen.map(z => [z.name, z.zeit])).toEqual([['Zielzeit', '27:00'], ['Gelaufen', '27:18']]);
  });

  it('Ergebnisbild: eigener Aufbau mit Geschätzt, Gelaufen und Abweichung; unten die schnellste Zeit', () => {
    const [seite] = bildSeiten(fertig().sicht(1), '04.12.2026 · Bad Wörishofen', '');
    expect(seite!.schaetzlauf).toEqual({ kopf: 'Schätzlauf · 5 km ohne Uhr', datumOrt: '04.12.2026 · Bad Wörishofen', mitPrognose: true, schnellste: { namen: 'Noah', zeit: '24:41' } });
    expect(seite!.zeilen.map(z => [z.platz, z.name, z.geschaetzt, z.gelaufen, z.text])).toEqual([
      ['1', 'Lina', '29:00', '28:56', '−0:04'], ['2', 'Mia', '27:30', '27:18', '−0:12'], ['3', 'Ella', '25:30', '25:09', '−0:21'],
      ['4', 'Noah', '24:00', '24:41', '+0:41'], ['5', 'Paul', '26:00', '27:12', '+1:12'], ['–', 'Finn', '–', '29:35', 'ohne Prognose']
    ]);
  });

  it('Excel-Liste: Prognose, gelaufene Zeit, Abweichung und Pace; ohne Prognose „a. W.“', () => {
    expect(ergebnisTabelle(fertig().sicht().rennen, 'Schätzlauf', false)).toEqual([
      ['Schätzlauf'],
      ['Platz', 'Name', 'Startnummer', 'Prognose', 'Gelaufen', 'Abweichung', 'Pace'],
      [1, 'Lina', 3, '29:00', '28:56', '−0:04', '5:47'], [2, 'Mia', 1, '27:30', '27:18', '−0:12', '5:28'], [3, 'Ella', 5, '25:30', '25:09', '−0:21', '5:02'],
      [4, 'Noah', 2, '24:00', '24:41', '+0:41', '4:56'], [5, 'Paul', 4, '26:00', '27:12', '+1:12', '5:26'], ['a. W.', 'Finn', 6, '', '29:35', '', '5:55']
    ]);
    const gemeinsam = lauf([['Mia'], ['Noah']], { schaetzung: 'gemeinsam', zielzeitSek: 1620 }).start().ziel({ Noah: '26:20', Mia: '27:18' });
    expect(ergebnisTabelle(gemeinsam.sicht().rennen, 'Schätzlauf', false).slice(1, 3)).toEqual([
      ['Platz', 'Name', 'Startnummer', 'Zielzeit', 'Gelaufen', 'Abweichung', 'Pace'], [1, 'Mia', 1, '27:00', '27:18', '+0:18', '5:28']
    ]);
  });
});
