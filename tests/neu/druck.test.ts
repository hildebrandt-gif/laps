/*
  Startnummern und Urkunden (app/src/app/druck.ts): was auf den Blättern steht. Plätze kommen aus derselben Wertung
  wie Leaderboard und Siegerehrung – einschließlich Gleichständen und der Gleichstands-Auswahl des Events.
*/
import { describe, it, expect } from 'vitest';
import { BLATT, blattAnzahl, LEISTE, leisteTexte, PAPIER, SN_ZIFFER, startnummerMass, startnummern, URKUNDE, urkunden, urkundenName, urkundeRaster, werteMass } from '../../app/src/app/druck';
import type { UrkundeDaten } from '../../app/src/app/druck';
import type { RennenSicht } from '../../app/src/app/useRennen';
import { STANDARD_OPTIONEN } from '../../app/src/daten';
import type { EventDaten, Optionen } from '../../app/src/daten';
import { leseScan, standardRegeln, status, wertung, zustand } from '../../app/src/rennlogik';
import { openApp } from '../treiber/neu';
import { T0, t } from '../hilfen/zeit.js';

type App = ReturnType<typeof openApp>;
const event = { id: 'e', name: 'Lauftreff-Abend', datum: '2026-12-04', ort: 'Sportplatz am Kurpark', erstelltAm: 0, geaendertAm: 0 };
const sicht = (app: App, optionen: Partial<Optionen> = {}): RennenSicht => {
  const rennen = app.rennen;
  return { id: 'e', rennen, z: zustand(rennen), st: status(rennen), W: wertung(rennen), optionen: { ...STANDARD_OPTIONEN, ...optionen }, daten: { event } } as unknown as RennenSicht;
};
const neu = (o: Parameters<App['setup']>[0]) => openApp().setup({ scansperre: false, nachfrage: false, ...o });
const MIN = 60_000;

describe('Startnummern', () => {
  const daten = (namen: string[]): EventDaten => ({
    event, lauf: { id: 'l', eventId: 'e', regeln: { ...standardRegeln('pace-up'), runden: 4, rundenKm: 2.19 } }, personen: [], protokoll: [],
    teilnahmen: namen.map((vorname, i) => ({ id: 't' + i, eventId: 'e', laufId: 'l', personId: 'p' + i, vorname, nachname: '', startnummer: String(i + 1), kind: false, reihenfolge: i }))
  } as unknown as EventDaten);

  it('jede Person mit Nummer, Name und einem QR-Code, den die App wieder lesen kann', () => {
    const { kopf, liste } = startnummern(daten(['Anna', 'Ben']));
    expect(kopf).toEqual({ event: 'Lauftreff-Abend', datum: '04.12.2026', format: 'pace-up', fuss: 'Pace Up · 4 × 2,19 km · Sportplatz am Kurpark' });
    expect(liste).toEqual([{ id: 't0', nummer: '1', name: 'Anna', code: 'AR001' }, { id: 't1', nummer: '2', name: 'Ben', code: 'AR002' }]);
    expect(leseScan(liste[1]!.code)).toEqual({ art: 'startnummer', nummer: 2 });
  });

  it('Beta: zwei Formate mit fester QR-Größe – A5 quer zwei pro A4-Blatt (5 × 5 cm), A4 quer eine pro Blatt (6 × 6 cm)', () => {
    expect(Object.keys(BLATT)).toEqual(['a5', 'a4']); // A6 kommt später
    expect([blattAnzahl(14, 'a5'), blattAnzahl(14, 'a4'), blattAnzahl(1, 'a5'), blattAnzahl(0, 'a5')]).toEqual([7, 14, 1, 0]);
    expect(BLATT.a5).toEqual({ breite: 210, hoehe: 148.5, proSeite: 2, qrCm: 5, gedreht: false });
    expect(BLATT.a4).toEqual({ breite: 297, hoehe: 210, proSeite: 1, qrCm: 6, gedreht: true });
  });

  it('Papier ist immer A4 hoch; die Startnummern passen exakt darauf und sind nie größer als ihr Format', () => {
    expect(PAPIER).toEqual({ breite: 210, hoehe: 297 });
    // zwei A5 quer untereinander füllen das Blatt genau
    expect(BLATT.a5.breite).toBe(PAPIER.breite);
    expect(BLATT.a5.hoehe * BLATT.a5.proSeite).toBe(PAPIER.hoehe);
    // A4 quer, um 90° gedreht
    expect([BLATT.a4.hoehe, BLATT.a4.breite]).toEqual([PAPIER.breite, PAPIER.hoehe]);
  });

  // design/AENDERUNGEN.md, „Startnummer: lange Nummern und Lochmarken“ (09.12.2026)
  it('lange Nummern: ein- und zweistellig so groß wie immer; ab drei Stellen kleiner, mit Abstand zum weißen Feld des QR-Codes (im Druck mindestens 4 mm)', () => {
    const { kopf } = startnummern(daten(['Anna']));
    const groessen: Record<string, number[]> = {};
    for (const format of ['a5', 'a4'] as const) {
      const blatt = BLATT[format], proMm = 712 / blatt.breite;
      groessen[format] = ['7', '42', '117', '888', '9999'].map(nummer => {
        const m = startnummerMass(kopf, { id: 't', nummer, name: 'Anna', code: 'AR' + nummer.padStart(3, '0') }, blatt.breite, blatt.qrCm, 21);
        expect(m.zahl).toBe(nummer.padStart(2, '0'));
        // die Nummer beginnt 54 px vom Rand; das weiße Feld des QR-Codes endet 54 px vor dem rechten Rand
        const abstandMm = (712 - 54 - m.qr - (54 + m.zahl.length * SN_ZIFFER * m.zahlGroesse)) / proMm;
        expect(abstandMm).toBeGreaterThanOrEqual(nummer.length > 2 ? 9 : 20);
        return m.zahlGroesse;
      });
    }
    expect(groessen).toEqual({ a5: [300, 300, 232, 232, 174], a4: [300, 300, 252, 252, 189] });
  });
});

describe('Urkunden', () => {
  it('Pace Up: Plätze 1 bis 3 groß, alle anderen „Finisher“; Rundenbalken mit der Veränderung zur Runde davor; Werte: Wertung, Runde 1 → n, schnellste Runde, Platz', () => {
    const app = neu({ mode: 'pizza', laps: 2, distanceKm: 2, participants: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    app.round(T0, { Anna: '10:00', Ben: '11:00', Cleo: '12:00', Dana: '13:00' });
    app.round(T0 + 20 * MIN, { Anna: '9:50', Ben: '11:30', Cleo: '11:40', Dana: '12:50' });
    const { kopf, liste, art } = urkunden(sicht(app), false);
    expect(kopf).toEqual({ event: 'Lauftreff-Abend', format: 'pace-up', fuss: 'Sportplatz am Kurpark · Freitag, 4. Dezember 2026 · 2 × 2 km' });
    expect(art).toBe('pace-up');
    expect(liste.map(u => `${u.name}: ${u.block.art === 'platz' ? u.block.zahl + '. ' + u.block.wertung : u.block.wort + ' · ' + u.block.zeile}`))
      .toEqual(['Anna: 1. Gesamtwertung', 'Cleo: 2. Gesamtwertung', 'Ben: 3. Gesamtwertung', 'Dana: Finisher · Platz 4 von 4']);
    const anna = liste[0]!;
    expect(anna.unter).toBe('Startnummer 01 · Pace Up');
    expect(anna.held).toBeNull();
    expect(anna.runden).toEqual({
      titel: 'Deine 2 Runden', extra: 'schmal',
      zeilen: [
        { nr: 1, zeit: '10:00', bahn: 1, anteil: 1, schnellste: false, extra: { text: 'Start', farbig: false } },
        { nr: 2, zeit: '9:50', bahn: 1, anteil: 0.983, schnellste: true, extra: { text: '−0:10', farbig: true } }
      ]
    });
    // der Wert „Runden“ entfällt: Die Zahl steht schon in der Überschrift
    expect(anna.werte).toEqual([
      { titel: 'Wertung', wert: '19:50', unter: 'ohne Strafe' }, { titel: 'Runde 1 → 2', wert: '−0:10', unter: 'Präzision: Platz 1' },
      { titel: 'Schnellste Runde', wert: '9:50', unter: 'Runde 2' }, { titel: 'Platz', wert: '1', unter: 'von 4' }
    ]);
    // Ben war in Runde 2 nicht schneller: Strafe 12:50 − 11:30, damit hinter Cleo; die Veränderung steht mit „+“ und ohne Farbe
    const ben = liste[2]!;
    expect(ben.werte[0]).toEqual({ titel: 'Wertung', wert: '23:50', unter: 'inkl. +1:20 Strafe' });
    expect(ben.werte[1]).toMatchObject({ titel: 'Runde 1 → 2', wert: '+0:30' });
    expect(ben.runden!.zeilen[1]!.extra).toEqual({ text: '+0:30', farbig: false });
    expect(liste[3]!.gesamtPlatz).toBe(4);
  });

  it('Pace Up: die Marke „JEDE RUNDE SCHNELLER · keine Strafzeit“ nur, wenn es stimmt; dazu „PRÄZISIONSPREIS“ für den ersten Platz der Präzisionswertung', () => {
    const app = neu({ mode: 'pizza', laps: 3, participants: ['Anna', 'Ben', 'Cleo', 'Dana'] });
    app.dns('Dana', true);
    app.round(T0, { Anna: '10:00', Ben: '11:00', Cleo: '12:00' });
    app.round(T0 + 20 * MIN, { Anna: '9:59', Ben: '10:00', Cleo: '12:10' });
    app.round(T0 + 40 * MIN, { Anna: '9:58', Ben: '9:30', Cleo: '11:00' });
    const marken = (u: { marken: { text: string; neben: string }[] }) => u.marken.map(m => [m.text, m.neben].filter(Boolean).join(' · '));
    const { liste } = urkunden(sicht(app), false);
    expect(liste.map(u => u.name).sort()).toEqual(['Anna', 'Ben', 'Cleo']); // wer keine Zeit hat, bekommt keine Urkunde
    // Anna: jede Runde schneller und mit 0:02 die kleinste Differenz – höchstens zwei Marken untereinander
    expect(marken(liste.find(u => u.name === 'Anna')!)).toEqual(['Jede Runde schneller · keine Strafzeit', 'Präzisionspreis']);
    expect(marken(liste.find(u => u.name === 'Ben')!)).toEqual(['Jede Runde schneller · keine Strafzeit']);
    expect(marken(liste.find(u => u.name === 'Cleo')!)).toEqual([]); // Runde 2 war langsamer
    for (const u of liste) expect(u.marken.length).toBeLessThanOrEqual(2);
    // immer dabei: Auch ein Event von früher, in dem der Schalter aus war, zeigt den Präzisionspreis
    expect(marken(urkunden(sicht(app, { praezision: false } as never), false).liste.find(u => u.name === 'Anna')!)).toContain('Präzisionspreis');
    // Platzierung „Keine“: der Präzisionsplatz entfällt, die Marke bleibt
    const ohne = urkunden(sicht(app), false, { plaetze: 'keine', zieleinlauf: true }).liste.find(u => u.name === 'Anna')!;
    expect(ohne.werte.map(w => `${w.titel}: ${w.unter}`)).toEqual(['Wertung: ohne Strafe', 'Runde 1 → 3: ', 'Schnellste Runde: Runde 3']);
    expect(marken(ohne)).toContain('Präzisionspreis');
  });

  it('Pace Up, Platzierung „Nur Platz 1 bis 3“: Gesamtplatz und Präzisionsplatz stehen nur bis Platz 3 da, die Marke „PRÄZISIONSPREIS“ bleibt', () => {
    const app = neu({ mode: 'pizza', laps: 2, participants: ['Anna', 'Ben', 'Cleo', 'Dana', 'Emil'] });
    // Gesamt: Emil, Dana, Cleo, Ben, Anna – Präzision (kleinste Differenz) genau umgekehrt
    app.round(T0, { Anna: '12:00', Ben: '11:00', Cleo: '10:00', Dana: '9:00', Emil: '8:00' });
    app.round(T0 + 20 * MIN, { Anna: '11:58', Ben: '10:50', Cleo: '9:40', Dana: '8:30', Emil: '7:20' });
    const zeile = (plaetze: 'alle' | 'podest' | 'keine') => Object.fromEntries(urkunden(sicht(app), false, { plaetze, zieleinlauf: true }).liste.map(u => [u.name, {
      block: u.block.art === 'platz' ? `${u.block.zahl}. Platz` : [u.block.wort, u.block.zeile].filter(Boolean).join(' · '),
      genau: u.werte.find(w => w.titel === 'Runde 1 → 2')!.unter, platz: u.werte.find(w => w.titel === 'Platz')?.wert ?? null,
      preis: u.marken.some(m => m.text === 'Präzisionspreis')
    }]));
    expect(zeile('alle')).toEqual({
      Emil: { block: '1. Platz', genau: 'Präzision: Platz 5', platz: '1', preis: false }, Dana: { block: '2. Platz', genau: 'Präzision: Platz 4', platz: '2', preis: false },
      Cleo: { block: '3. Platz', genau: 'Präzision: Platz 3', platz: '3', preis: false }, Ben: { block: 'Finisher · Platz 4 von 5', genau: 'Präzision: Platz 2', platz: '4', preis: false },
      Anna: { block: 'Finisher · Platz 5 von 5', genau: 'Präzision: Platz 1', platz: '5', preis: true }
    });
    expect(zeile('podest')).toEqual({
      Emil: { block: '1. Platz', genau: '', platz: '1', preis: false }, Dana: { block: '2. Platz', genau: '', platz: '2', preis: false },
      Cleo: { block: '3. Platz', genau: 'Präzision: Platz 3', platz: '3', preis: false }, Ben: { block: 'Finisher', genau: 'Präzision: Platz 2', platz: null, preis: false },
      Anna: { block: 'Finisher', genau: 'Präzision: Platz 1', platz: null, preis: true }
    });
    expect(zeile('keine')).toEqual(Object.fromEntries(['Emil', 'Dana', 'Cleo', 'Ben', 'Anna'].map(n => [n, { block: 'Finisher', genau: '', platz: null, preis: n === 'Anna' }])));
  });

  it('Pace Up mit nur einer vollständigen Runde: der Wert „Runde 1 → n“ entfällt', () => {
    const app = neu({ mode: 'pizza', laps: 3, participants: ['Anna', 'Ben'] });
    app.round(T0, { Anna: '10:00', Ben: '11:00' });
    const u = urkunden(sicht(app), false).liste[0]!;
    expect(u.werte.map(w => w.titel)).toEqual(['Wertung', 'Platz']);
    expect(u.marken).toEqual([]);
    expect(u.runden!.titel).toBe('Deine Runde');
  });

  it('Gleichstand und die Gleichstands-Auswahl des Events gelten auch auf der Urkunde', () => {
    const lauf = (gleichstand?: 'fortlaufend') => {
      const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', distanceKm: 5, participants: ['Anna', 'Ben', 'Cleo', 'Dana'], ...(gleichstand ? { gleichstand } : {}) });
      app.start(T0);
      for (const [wer, zeit] of [['Anna', '20:00'], ['Ben', '20:00.500'], ['Cleo', '21:00'], ['Dana', '22:00']] as const) app.finish(wer, t(zeit));
      return urkunden(sicht(app), false).liste.map(u => (u.block.art === 'platz' ? u.block.zahl : u.block.zeile));
    };
    expect(lauf()).toEqual([1, 1, 3, 'Platz 4 von 4']); // 1, 1, 3, 4: Dana ist Vierte und „Finisher“
    expect(lauf('fortlaufend')).toEqual([1, 1, 2, 3]);   // 1, 1, 2, 3
  });

  it('Kids-Wertung: Kinder auf den Plätzen 1 bis 3 ihrer Wertung bekommen ihren Platz – nur mit „Wertungsgruppen“', () => {
    const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', distanceKm: 1, participants: ['Anna', 'Ben', 'Cleo', { name: 'Kim', kid: true }, { name: 'Lio', kid: true }] as never });
    app.start(T0);
    for (const [wer, zeit] of [['Kim', '4:00'], ['Anna', '4:10'], ['Ben', '4:20'], ['Cleo', '4:30'], ['Lio', '5:00']] as const) app.finish(wer, t(zeit));
    const mit = urkunden(sicht(app), true);
    expect(mit.kinder).toBe(2);
    expect(mit.liste.find(u => u.name === 'Kim')).toMatchObject({ block: { art: 'platz', zahl: 1, wertung: 'Gesamtwertung' }, zusatz: ['Kids-Wertung: 1. Platz'] });
    expect(mit.liste.find(u => u.name === 'Lio')).toMatchObject({ block: { art: 'platz', zahl: 2, wertung: 'Kids-Wertung' }, zusatz: [] });
    expect(urkunden(sicht(app), false).liste.find(u => u.name === 'Lio')).toMatchObject({ block: { art: 'wort', wort: 'Finisher', zeile: 'Platz 5 von 5' } });
    // Platzierung „Nur Platz 1 bis 3“: Die Kids-Wertung bleibt (sie zeigt ohnehin nur Plätze bis 3), alle anderen ohne Platz
    const podest = urkunden(sicht(app), true, { plaetze: 'podest', zieleinlauf: true }).liste;
    expect(podest.find(u => u.name === 'Kim')).toMatchObject({ block: { art: 'platz', zahl: 1, wertung: 'Gesamtwertung' }, zusatz: ['Kids-Wertung: 1. Platz'] });
    expect(podest.find(u => u.name === 'Lio')).toMatchObject({ block: { art: 'platz', zahl: 2, wertung: 'Kids-Wertung' }, zusatz: [] });
    expect(podest.find(u => u.name === 'Lio')!.werte.map(w => w.titel)).toEqual(['Strecke', 'Pace']); // Gesamtplatz 5 steht nicht da
    expect(podest.find(u => u.name === 'Cleo')).toMatchObject({ block: { art: 'wort', wort: 'Finisher', zeile: '' }, zusatz: [] });
    // Platzierung „Keine“: auch die Kids-Wertung steht nicht auf der Urkunde
    expect(urkunden(sicht(app), true, { plaetze: 'keine', zieleinlauf: true }).liste.map(u => [u.block, u.zusatz])).toEqual(Array(5).fill([{ art: 'wort', wort: 'Finisher', zeile: '' }, []]));
  });

  describe('Classic Race über eine feste Strecke', () => {
    const lauf = (zeiten: Record<string, string>) => {
      const app = neu({ mode: 'race', laps: 1, wertungsart: 'strecke', distanceKm: 5, participants: Object.keys(zeiten) });
      app.start(T0);
      for (const [wer, zeit] of Object.entries(zeiten)) app.finish(wer, t(zeit));
      return app;
    };
    const sechs = lauf({ Andi: '24:31', Ben: '25:10', Cleo: '26:02', Lena: '27:48', Emil: '29:15', Clara: '31:40' });

    it('rechts „DEINE ZEIT“ sehr groß, keine Rundenbalken; Werte: Strecke, Pace, Platz', () => {
      const { liste, art } = urkunden(sicht(sechs), false);
      expect(art).toBe('strecke');
      const andi = liste[0]!;
      expect(andi.held).toEqual({ titel: 'Deine Zeit', art: 'gross', wert: '24:31' });
      expect(andi.runden).toBeNull();
      expect(andi.werte).toEqual([{ titel: 'Strecke', wert: '5 km', unter: '' }, { titel: 'Pace', wert: '4:54', unter: 'min/km' }, { titel: 'Platz', wert: '1', unter: 'von 6' }]);
      expect(andi.block).toEqual({ art: 'platz', zahl: 1, wertung: 'Gesamtwertung' });
      expect(liste[3]!.block).toEqual({ art: 'wort', wort: 'Finisher', zeile: 'Platz 4 von 6' });
    });

    it('„ZIELEINLAUF“: ein Strich je Person vom ersten bis zum letzten Zieleinlauf, der eigene hervorgehoben, an den Enden die erste und letzte Zeit – keine fremden Namen', () => {
      const { liste } = urkunden(sicht(sechs), false);
      const lena = liste[3]!.leiste!;
      expect(lena).toMatchObject({ titel: 'Zieleinlauf', eigen: 3, erste: '24:31', letzte: '31:40', du: 'Du · 27:48' });
      expect(lena.striche.map(x => Math.round(x * 1000) / 1000)).toEqual([0, 0.091, 0.212, 0.459, 0.662, 1]);
      expect(JSON.stringify(lena)).not.toMatch(/Andi|Ben|Cleo|Emil|Clara/);
      // Beschriftung: an den Enden die Zeiten, der eigene Zeitpunkt unter dem eigenen Strich – am Rand statt der Zeit dort
      expect(leisteTexte(lena).map(x => `${x.art} ${x.text} ${x.anker}`)).toEqual(['erste 24:31 start', 'letzte 31:40 end', 'du Du · 27:48 middle']);
      expect(leisteTexte(liste[0]!.leiste!).map(x => `${x.art} ${x.text} ${x.anker}`)).toEqual(['letzte 31:40 end', 'du Du · 24:31 start']);
      expect(leisteTexte(liste[5]!.leiste!).map(x => `${x.art} ${x.text} ${x.anker}`)).toEqual(['erste 24:31 start', 'du Du · 31:40 end']);
      // der eigene Zeitpunkt berührt die Zeiten an den Enden nicht
      for (const u of liste.slice(1, 5)) { const du = leisteTexte(u.leiste!).find(x => x.art === 'du')!; expect(du.x).toBeGreaterThanOrEqual(LEISTE.duVon); expect(du.x).toBeLessThanOrEqual(LEISTE.duBis); }
    });

    it('die Leiste entfällt mit dem Schalter „Zieleinlauf zeigen“ und von selbst bei weniger als drei Personen im Ziel', () => {
      expect(urkunden(sicht(sechs), false, { plaetze: 'alle', zieleinlauf: false }).liste.every(u => u.leiste === null)).toBe(true);
      expect(urkunden(sicht(lauf({ Anna: '25:00', Ben: '26:00' })), false).liste.map(u => u.leiste)).toEqual([null, null]);
      expect(urkunden(sicht(lauf({ Anna: '25:00', Ben: '26:00', Cleo: '27:00' })), false).liste.every(u => u.leiste !== null)).toBe(true);
    });

    it('Platzierung „Nur Platz 1 bis 3“: das Podest groß und mit dem Wert „Platz“, alle anderen „FINISHER“ ohne Platzzeile und ohne den Wert', () => {
      const { liste } = urkunden(sicht(sechs), false, { plaetze: 'podest', zieleinlauf: true });
      expect(liste.map(u => (u.block.art === 'platz' ? u.block.zahl : `${u.block.wort}|${u.block.zeile}`))).toEqual([1, 2, 3, 'Finisher|', 'Finisher|', 'Finisher|']);
      expect(liste.map(u => u.werte.map(w => w.titel).join(' '))).toEqual([...Array(3).fill('Strecke Pace Platz'), ...Array(3).fill('Strecke Pace')]);
      expect(liste[3]!.leiste).not.toBeNull(); // der Zieleinlauf bleibt: Er nennt keine Plätze
    });

    it('Platzierung „Keine“: alle bekommen „FINISHER“ ohne Platzzeile, der Wert „Platz“ entfällt – auch für die ersten drei', () => {
      const { liste } = urkunden(sicht(sechs), false, { plaetze: 'keine', zieleinlauf: false });
      expect(liste.map(u => u.block)).toEqual(Array(6).fill({ art: 'wort', wort: 'Finisher', zeile: '' }));
      expect(liste[0]!.werte.map(w => w.titel)).toEqual(['Strecke', 'Pace']);
      expect(liste[0]!.gesamtPlatz).toBe(1); // die Wertung selbst bleibt, wie sie ist
    });
  });

  it('Classic Race mit fester Rundenzahl: „DEINE ZEIT“ mit der Gesamtzeit, darunter die Rundenbalken; Werte: Runden, Pace, schnellste Runde, Platz', () => {
    const app = neu({ mode: 'race', laps: 3, wertungsart: 'runden', distanceKm: 1, participants: ['Michi', 'Ben'] });
    app.start(T0);
    for (const zeit of ['4:58', '9:53', '14:34']) app.finish('Michi', t(zeit));
    for (const zeit of ['5:10', '10:30', '16:00']) app.finish('Ben', t(zeit));
    const { liste, art } = urkunden(sicht(app), false);
    expect(art).toBe('runden');
    const michi = liste[0]!;
    expect(michi.held).toEqual({ titel: 'Deine Zeit', art: 'mittel', wert: '14:34' });
    expect(michi.leiste).toBeNull();
    expect(michi.runden).toEqual({
      titel: 'Deine 3 Runden', extra: 'keins',
      zeilen: [{ nr: 1, zeit: '4:58', bahn: 1, anteil: 1, schnellste: false }, { nr: 2, zeit: '4:55', bahn: 1, anteil: 0.99, schnellste: false }, { nr: 3, zeit: '4:41', bahn: 1, anteil: 0.943, schnellste: true }]
    });
    expect(michi.werte).toEqual([
      { titel: 'Runden', wert: '3', unter: '3 km' }, { titel: 'Pace', wert: '4:51', unter: 'min/km' },
      { titel: 'Schnellste Runde', wert: '4:41', unter: 'Runde 3' }, { titel: 'Platz', wert: '1', unter: 'von 2' }
    ]);
  });

  it('Classic Race mit fester Zeit: „IN 30 MINUTEN“ mit der Rundenzahl sehr groß und der Strecke; Werte: Strecke, Schnitt pro Runde, schnellste Runde, Platz', () => {
    const app = neu({ mode: 'race', wertungsart: 'zeit', dauerSec: 1800, distanceKm: 1, participants: ['Stefan', 'Ben'] });
    app.start(T0);
    for (const zeit of ['4:12', '8:27', '12:45']) app.finish('Stefan', t(zeit));
    app.finish('Ben', t('6:00'));
    const { liste, art } = urkunden(sicht(app), false);
    expect(art).toBe('zeit');
    const stefan = liste[0]!;
    expect(stefan.held).toEqual({ titel: 'In 30 Minuten', art: 'zahlwort', wert: '3', wort: 'Runden', unter: '3 km' });
    expect(stefan.runden!.zeilen.map(r => `R${r.nr} ${r.zeit}${r.schnellste ? ' *' : ''}`)).toEqual(['R1 4:12 *', 'R2 4:15', 'R3 4:18']);
    expect(stefan.werte).toEqual([
      { titel: 'Strecke', wert: '3 km', unter: '' }, { titel: 'Schnitt', wert: '4:15', unter: 'pro Runde' },
      { titel: 'Schnellste Runde', wert: '4:12', unter: 'Runde 1' }, { titel: 'Platz', wert: '1', unter: 'von 2' }
    ]);
    expect(liste[1]!.held).toMatchObject({ wert: '1', wort: 'Runde', unter: '1 km' });
  });

  it('wer aufgegeben hat, steht in keiner Wertung: „DABEI“ statt „FINISHER“, ohne Platz', () => {
    const app = neu({ mode: 'race', laps: 2, wertungsart: 'runden', distanceKm: 1, participants: ['Anna', 'Ben'] });
    app.start(T0);
    app.finish('Anna', t('5:00')); app.finish('Ben', t('5:30'));
    app.setDnf('Ben', true);
    app.finish('Anna', t('10:00'));
    const ben = urkunden(sicht(app), false).liste.find(u => u.name === 'Ben')!;
    expect(ben.block).toEqual({ art: 'wort', wort: 'Dabei', zeile: '' });
    expect(ben.werte.map(w => w.titel)).not.toContain('Platz');
  });
});

describe('Aufbau der rechten Hälfte: nichts berührt die Wertezeile', () => {
  const blatt = (n: number, held: UrkundeDaten['held'], marken: number, extra: 'keins' | 'schmal' | 'breit' = 'keins'): UrkundeDaten => ({
    id: 'x', name: 'Anna', unter: '', block: { art: 'wort', wort: 'Finisher', zeile: '' }, gesamtPlatz: 4, zusatz: [], held, leiste: null,
    runden: { titel: `Deine ${n} Runden`, extra, zeilen: Array.from({ length: n }, (_, i) => ({ nr: i + 1, zeit: '4:00', bahn: 1, anteil: 1, schnellste: false })) },
    marken: Array.from({ length: marken }, (_, i) => ({ text: 'Marke ' + i, neben: '' })), werte: []
  });
  const zeit: UrkundeDaten['held'] = { titel: 'Deine Zeit', art: 'mittel', wert: '24:15' }, inZeit: UrkundeDaten['held'] = { titel: 'In 30 Minuten', art: 'zahlwort', wert: '7', wort: 'Runden', unter: '7 km' };
  const faelle: [string, (n: number) => UrkundeDaten][] = [
    ['feste Rundenzahl', n => blatt(n, zeit, 0)], ['feste Zeit', n => blatt(n, inZeit, 0)],
    ['Pace Up mit zwei Marken', n => blatt(n, null, 2, 'schmal')], ['Pace Race mit Marke', n => blatt(n, null, 1, 'breit')]
  ];

  for (const [name, mache] of faelle) {
    it(`${name}: 1, 3, 7, 12 und 20 Runden passen, die Balken rücken enger zusammen`, () => {
      const abstaende = [1, 3, 7, 12, 20].map(n => {
        const u = mache(n), r = urkundeRaster(u);
        expect(r.runden, `${n} Runden`).not.toBeNull();
        const unten = r.runden!.y + URKUNDE.titel + 4 + n * r.runden!.abstand;
        const ende = r.marken.length ? r.marken[r.marken.length - 1]! + URKUNDE.marke : unten;
        expect(ende, `${n} Runden`).toBeLessThanOrEqual(r.werte - 9.9);        // Luft über der Wertezeile
        if (r.marken.length) expect(r.marken[0]!).toBeGreaterThan(unten);      // Marken stehen unter den Balken
        expect(r.runden!.abstand).toBeGreaterThanOrEqual(URKUNDE.rundeEng);
        expect(r.werte + URKUNDE.werte).toBe(URKUNDE.unten);
        return r.runden!.abstand;
      });
      expect(abstaende[0]).toBe(URKUNDE.rundeWeit);
      for (let i = 1; i < abstaende.length; i++) expect(abstaende[i]!).toBeLessThanOrEqual(abstaende[i - 1]!);
    });
  }

  it('sehr viele Runden passen nicht mehr: Die Balken entfallen wie bisher, die große Angabe und die Werte bleiben', () => {
    const r = urkundeRaster(blatt(60, inZeit, 0));
    expect(r.runden).toBeNull();
    expect(r.held!.groesse).toBe(112);                                         // ohne Balken bleibt die große Angabe groß
    // bis hierhin passen die Balken noch
    expect(urkundeRaster(blatt(23, inZeit, 0)).runden).not.toBeNull();
    expect(urkundeRaster(blatt(24, inZeit, 0)).runden).toBeNull();
    expect(urkundeRaster(blatt(23, zeit, 0)).runden).not.toBeNull();
    expect(urkundeRaster(blatt(28, null, 1, 'breit')).runden).not.toBeNull();
    expect(urkundeRaster(blatt(34, null, 0, 'schmal')).runden).not.toBeNull();
    expect(urkundeRaster(blatt(35, null, 0, 'schmal')).runden).toBeNull();
  });

  it('bei fester Zeit wird die große Rundenzahl kleiner, wenn viele Runden Platz brauchen', () => {
    expect(urkundeRaster(blatt(7, inZeit, 0)).held!.groesse).toBe(112);
    expect(urkundeRaster(blatt(20, inZeit, 0)).held!.groesse).toBeLessThan(112);
  });

  it('eine Zielzeit mit Stunden wird so weit kleiner, dass sie in die Spalte passt', () => {
    const gross = (wert: string) => urkundeRaster({ ...blatt(0, { titel: 'Deine Zeit', art: 'gross', wert }, 0), runden: null }).held!.groesse;
    expect(gross('24:31')).toBe(132);
    expect(gross('1:24:31')).toBeLessThan(132);
  });

  it('Wertezeile: Passen die Werte nicht nebeneinander, werden sie gemeinsam kleiner gesetzt', () => {
    const kurz = [{ titel: 'Strecke', wert: '5 km', unter: '' }, { titel: 'Pace', wert: '4:54', unter: 'min/km' }, { titel: 'Platz', wert: '1', unter: 'von 6' }];
    const lang = [{ titel: 'Wertung', wert: '1:23:50', unter: 'inkl. +1:20 Strafe' }, { titel: 'Runde 1 → 12', wert: '−0:21', unter: 'Präzision: Platz 12' }, { titel: 'Schnellste Runde', wert: '4:07', unter: 'Runde 12' }, { titel: 'Platz', wert: '12', unter: 'von 24' }];
    expect(werteMass(kurz)).toBe(1);
    expect(werteMass(lang)).toBeLessThan(1);
    expect(werteMass(lang)).toBeGreaterThanOrEqual(0.7);
  });
});

describe('Name auf der Urkunde: lange Namen', () => {
  it('kurze Namen stehen in einer Zeile, sehr groß', () => {
    expect(urkundenName('Anna')).toEqual({ zeilen: ['Anna'], groesse: 104 });
    expect(urkundenName(' Bo  Li ')).toEqual({ zeilen: ['Bo Li'], groesse: 104 });
  });

  it('Vor- und Nachname kommen in zwei Zeilen', () => {
    expect(urkundenName('Max Mustermann').zeilen).toEqual(['Max', 'Mustermann']);
    expect(urkundenName('Max Mustermann').groesse).toBe(58);
  });

  it('mehrere Wörter werden so verteilt, dass die längere Zeile möglichst kurz ist', () => {
    expect(urkundenName('Anna Maria Müller').zeilen).toEqual(['Anna Maria', 'Müller']);
    expect(urkundenName('Maximiliane Alexandra von Hohenstein-Wittgenstein').zeilen).toEqual(['Maximiliane Alexandra von', 'Hohenstein-Wittgenstein']);
  });

  it('die Schrift wird kleiner, bis die längste Zeile in die Spalte passt (300 breit, etwa 0,5 em je Zeichen)', () => {
    for (const name of ['Max Mustermann', 'Anna Maria Müller-Lüdenscheidt', 'Maximiliane Alexandra von Hohenstein-Wittgenstein', 'Hildegard']) {
      const { zeilen, groesse } = urkundenName(name);
      expect(groesse).toBeGreaterThanOrEqual(20);
      for (const z of zeilen) expect(z.length * 0.5 * groesse).toBeLessThanOrEqual(300);
    }
  });
});
