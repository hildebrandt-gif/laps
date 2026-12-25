/*
  Wellenstart und Einzelstart (Teilpaket 3.4b): Regeln aus design/AENDERUNGEN.md („Wellenstart und Einzelstart“)
  und docs/05 („Entscheidungen vom 25.12.2026“). Kein Verhalten aus App 2.1 – deshalb stehen die Regeln hier als Tests.

  Das Feld der Vorlage (design/startarten): Mia und Noah in Welle 1, Lina und Paul in Welle 2, Ella und Finn in Welle 3.
*/
import { describe, it, expect } from 'vitest';
import {
  ausfuehren, eingabeFuer, kannStartZurueck, nachmelden, naechsteAutomatik, pruefeNummer, standardRegeln, startAbstandSek, startartVon,
  startZuruecknehmbar, startzeitVon, status, teilwertung, wartetAmStart, welleDer, wertung, zustand
} from '../../app/src/rennlogik';
import type { FormatId, Kommando, Regeln, Rennen, Teilnehmer } from '../../app/src/rennlogik';
import { T0, t, ms } from '../hilfen/zeit.js';

type Person = [name: string, welle?: number, prognose?: string];
const FELD: Person[] = [['Mia', 1], ['Noah', 1], ['Lina', 2], ['Paul', 2], ['Ella', 3], ['Finn', 3]];

function lauf(regeln: Partial<Regeln> = {}, feld: Person[] = FELD, format: FormatId = 'klassisch') {
  const teilnehmer: Teilnehmer[] = feld.map(([name, welle, prognose], i) => ({
    id: 'T' + (i + 1), name, startnummer: String(i + 1), kind: false, ...(welle ? { welle } : {}), ...(prognose ? { prognoseSek: ms(prognose) / 1000 } : {})
  }));
  let rennen: Rennen = { regeln: { ...standardRegeln(format), rundenKm: 5, scansperre: false, nachfrage: false, ...regeln }, teilnehmer, protokoll: [] };
  let nr = 0;
  const neueId = () => 'E' + ++nr;
  const id = (name: string) => rennen.teilnehmer.find(p => p.name === name)!.id;
  const name = (pid: string) => rennen.teilnehmer.find(p => p.id === pid)!.name;
  const run = (k: Kommando) => { const a = ausfuehren(rennen, k, neueId); rennen = a.rennen; return a; };
  const api = {
    get rennen() { return rennen; },
    id, run,
    /** Rennen starten: gemeinsam alle, bei Wellen die nächste Welle, beim Einzelstart wird das Rennen eröffnet. */
    start: (at = T0) => run({ art: 'start', zeit: at }),
    welle: (welle: number, zeit: string) => run({ art: 'start', welle, zeit: t(zeit) }),
    person: (wer: string, zeit: string) => run({ art: 'start', teilnehmer: id(wer), zeit: t(zeit), quelle: 'tippen' }),
    ziel: (wer: string, zeit: string, quelle: 'tippen' | 'scan' | 'nummer' = 'tippen') => run({ art: 'erfassung', teilnehmer: id(wer), zeit: t(zeit), quelle }),
    /** Antippen, wie es die Oberfläche auslöst: beim Einzelstart ein Start, solange die Person wartet. */
    tipp: (wer: string, zeit: string) => run(eingabeFuer(rennen, id(wer), t(zeit), 'tippen')),
    /** Was die App von selbst auslöst, bis nichts mehr ansteht – wie die Oberfläche es zum Zeitpunkt „jetzt“ nachholt. */
    automatik(jetzt: string) {
      const ausgeloest: Kommando[] = [];
      for (let i = 0; i < 50; i++) {
        const k = naechsteAutomatik(rennen, t(jetzt));
        if (!k) break;
        ausgeloest.push(k);
        if (!run(k).ok) break;
      }
      return ausgeloest;
    },
    nachmelden(wer: string, zeit: string, welle?: number) {
      const person: Teilnehmer = { id: 'T' + (rennen.teilnehmer.length + 1), name: wer, startnummer: String(rennen.teilnehmer.length + 1), kind: false, ...(welle ? { welle } : {}) };
      const a = nachmelden(rennen, person, t(zeit), neueId);
      rennen = a.rennen;
      return a;
    },
    st: () => status(rennen),
    amStart: () => (status(rennen).amStart ?? []).map(name),
    /** Name → [Platz, Netto-Zeit in Sekunden] */
    stand: () => Object.fromEntries(wertung(rennen).zeilen.map(r => [r.teilnehmer.name, [r.platz, r.gesamt]])),
    zeile: (wer: string) => wertung(rennen).zeilen.find(r => r.teilnehmer.name === wer)!,
    /** Derselbe Stand, ganz neu aus dem Protokoll berechnet (wie nach dem Neuladen). */
    neuGeladen: (): Rennen => ({ regeln: { ...rennen.regeln }, teilnehmer: [...rennen.teilnehmer], protokoll: [...rennen.protokoll] })
  };
  return api;
}
const wellen = (regeln: Partial<Regeln> = {}, feld?: Person[], format?: FormatId) => lauf({ startart: 'wellen', ...regeln }, feld, format);
const einzeln = (regeln: Partial<Regeln> = {}, feld?: Person[], format?: FormatId) => lauf({ startart: 'einzeln', ...regeln }, feld, format);

describe('Startarten: Voreinstellung und Geltung', () => {
  it('ohne Angabe starten alle gemeinsam – wie in allen Events von vor 3.4b', () => {
    for (const f of ['klassisch', 'schaetzlauf', 'spendenlauf', 'pace-up', 'pace-race', 'last-one-standing'] as const) {
      expect(standardRegeln(f).startart).toBeUndefined();
      expect(startartVon(standardRegeln(f))).toBe('gemeinsam');
    }
  });
  it('Wellen und Einzelstart gibt es nur bei Classic Race, Schätzlauf und Spendenlauf', () => {
    for (const f of ['klassisch', 'schaetzlauf'] as const) {
      expect(startartVon({ ...standardRegeln(f), startart: 'wellen' })).toBe('wellen');
      expect(startartVon({ ...standardRegeln(f), startart: 'einzeln' })).toBe('einzeln');
    }
    expect(startartVon({ ...standardRegeln('spendenlauf'), startart: 'wellen' })).toBe('wellen');
    for (const f of ['pace-up', 'pace-race', 'last-one-standing'] as const) {
      expect(startartVon({ ...standardRegeln(f), startart: 'wellen' })).toBe('gemeinsam');
      expect(startartVon({ ...standardRegeln(f), startart: 'einzeln' })).toBe('gemeinsam');
    }
  });
  it('bei fester Zeit gibt es keinen Einzelstart (Classic Race „Feste Zeit“, Spendenlauf mit Laufzeit) – wohl aber Wellen', () => {
    expect(startartVon({ ...standardRegeln('klassisch'), wertungsart: 'zeit', dauerSek: 1800, startart: 'einzeln' })).toBe('gemeinsam');
    expect(startartVon({ ...standardRegeln('spendenlauf'), startart: 'einzeln' })).toBe('gemeinsam');
    expect(startartVon({ ...standardRegeln('klassisch'), wertungsart: 'zeit', dauerSek: 1800, startart: 'wellen' })).toBe('wellen');
    // Spendenlauf „Bis ich beende“ hat kein eigenes Ende je Person: Einzelstart möglich
    expect(startartVon({ ...standardRegeln('spendenlauf'), dauerSek: 0, startart: 'einzeln' })).toBe('einzeln');
    expect(startartVon({ ...standardRegeln('klassisch'), wertungsart: 'runden', runden: 3, startart: 'einzeln' })).toBe('einzeln');
  });
  it('Abstand: Wellen 1 bis 60 Minuten (Vorschlag 5), Einzelstart 5 bis 600 Sekunden (Vorschlag 30)', () => {
    const w = { ...standardRegeln('klassisch'), startart: 'wellen' as const }, e = { ...standardRegeln('klassisch'), startart: 'einzeln' as const };
    expect(startAbstandSek(w)).toBe(300);
    expect(startAbstandSek(e)).toBe(30);
    expect(startAbstandSek({ ...w, startAbstandSek: 10 })).toBe(60);
    expect(startAbstandSek({ ...w, startAbstandSek: 99999 })).toBe(3600);
    expect(startAbstandSek({ ...e, startAbstandSek: 1 })).toBe(5);
    expect(startAbstandSek({ ...e, startAbstandSek: 900 })).toBe(600);
    expect(startAbstandSek({ ...e, startAbstandSek: 45 })).toBe(45);
  });
  it('„Alle gemeinsam“ rechnet genau wie ohne Angabe; die Welle an der Person spielt dann keine Rolle', () => {
    const ohne = lauf(), mit = lauf({ startart: 'gemeinsam' });
    for (const a of [ohne, mit]) {
      a.start();
      a.ziel('Lina', '24:00'); a.ziel('Mia', '25:00');
    }
    expect(mit.st()).toEqual(ohne.st());
    expect(mit.stand()).toEqual(ohne.stand());
    expect(ohne.stand()).toMatchObject({ Lina: [1, 1440], Mia: [2, 1500] });
    expect(ohne.st().wellen).toBeUndefined();
    expect(ohne.zeile('Lina').welle).toBeUndefined();
  });
});

describe('Wellenstart: starten', () => {
  it('„Rennen starten“ startet Welle 1; die übrigen warten', () => {
    const a = wellen();
    expect(a.st().phase).toBe('bereit');
    const r = a.start();
    expect(r).toMatchObject({ ok: true, welle: 1 });
    expect(r.eintrag).toMatchObject({ art: 'start', welle: 1, zeit: T0 }); // der Eintrag hält fest, welche Welle es war
    const st = a.st();
    expect(st.phase).toBe('laeuft');
    expect(st.wellen).toEqual([
      { nr: 1, start: T0, personen: ['T1', 'T2'] }, { nr: 2, start: null, personen: ['T3', 'T4'] }, { nr: 3, start: null, personen: ['T5', 'T6'] }
    ]);
    expect(st.naechsteWelle).toBe(2);
    expect(st.naechsterStartUm).toBeNull(); // von Hand
    expect(startzeitVon(a.rennen, a.id('Mia'))).toBe(T0);
    expect(startzeitVon(a.rennen, a.id('Lina'))).toBeNull();
  });
  it('ohne Angabe gilt Welle 1; leere Wellen werden übersprungen; gestartet wird aufsteigend', () => {
    const a = wellen({}, [['Mia'], ['Noah', 3], ['Lina', 3], ['Paul', 7]]);
    expect(a.start()).toMatchObject({ ok: true, welle: 1 });
    expect(a.st().wellen!.map(w => w.nr)).toEqual([1, 3, 7]);
    expect(a.run({ art: 'start', zeit: t('5:00') })).toMatchObject({ ok: true, welle: 3 });
    expect(a.run({ art: 'start', zeit: t('10:00') })).toMatchObject({ ok: true, welle: 7 });
    expect(a.st().naechsteWelle).toBeNull();
    expect(a.run({ art: 'start', zeit: t('15:00') })).toMatchObject({ ok: false, grund: 'laeuft-bereits' });
  });
  it('eine Welle startet nur einmal; eine Welle ohne Personen startet nicht', () => {
    const a = wellen();
    a.start();
    expect(a.welle(1, '1:00')).toMatchObject({ ok: false, grund: 'schon-gestartet' });
    expect(a.welle(5, '1:00')).toMatchObject({ ok: false, grund: 'keine-teilnehmer' });
    expect(a.welle(2, '5:00')).toMatchObject({ ok: true, welle: 2 });
    expect(a.rennen.protokoll.filter(e => e.art === 'start')).toHaveLength(2);
  });
  it('wer wartet, kann nicht ins Ziel kommen: Die Erfassung zählt nicht, steht aber im Protokoll', () => {
    const a = wellen();
    a.start();
    const r = a.ziel('Lina', '3:00');
    expect(r).toMatchObject({ ok: false, grund: 'wartet' });
    expect(r.eintrag).toMatchObject({ art: 'erfassung', zustand: 'abgelehnt', grund: 'wartet' });
    expect(pruefeNummer(a.rennen, '3', t('3:00'))).toMatchObject({ zaehlbar: false, grund: 'wartet' });
    expect(pruefeNummer(a.rennen, '1', t('3:00'))).toMatchObject({ zaehlbar: true });
    expect(a.zeile('Lina').runden).toBe(0);
    // beim Wellenstart ist ein Tipp nie ein Start
    expect(wartetAmStart(a.rennen, a.id('Lina'))).toBe(false);
    expect(eingabeFuer(a.rennen, a.id('Lina'), t('3:00'), 'tippen')).toMatchObject({ art: 'erfassung' });
  });
});

describe('Wellenstart: Netto-Zeit und Wertung', () => {
  it('gewertet wird die Zeit ab dem Start der eigenen Welle, alle in einer Wertung', () => {
    const a = wellen();
    a.start();
    a.welle(2, '5:00');
    a.welle(3, '10:00');
    a.ziel('Mia', '26:00');   // Welle 1: 26:00
    a.ziel('Lina', '30:00');  // Welle 2: 25:00 – später im Ziel, aber schneller
    a.ziel('Ella', '35:30');  // Welle 3: 25:30
    a.ziel('Noah', '36:00');  // Welle 1: 36:00
    expect(a.stand()).toMatchObject({ Lina: [1, 1500], Ella: [2, 1530], Mia: [3, 1560], Noah: [4, 2160] });
    expect(a.zeile('Lina')).toMatchObject({ welle: 2, start: t('5:00'), imZiel: true });
    expect(a.zeile('Paul')).toMatchObject({ welle: 2, start: t('5:00'), runden: 0, platz: null });
    expect(a.zeile('Mia').rueckstand).toBe(60);
  });
  it('jede Welle auch einzeln: dieselbe Reihenfolge, Plätze neu gezählt', () => {
    const a = wellen();
    a.start(); a.welle(2, '5:00'); a.welle(3, '10:00');
    a.ziel('Mia', '26:00'); a.ziel('Lina', '30:00'); a.ziel('Noah', '36:00'); a.ziel('Paul', '37:00');
    const welle = (n: number) => teilwertung(wertung(a.rennen), p => welleDer(a.rennen, p.id) === n).map(r => [r.teilnehmer.name, r.platz]);
    expect(welle(1)).toEqual([['Mia', 1], ['Noah', 2]]);
    expect(welle(2)).toEqual([['Lina', 1], ['Paul', 2]]);
    expect(welle(3)).toEqual([['Ella', null], ['Finn', null]]);
  });
  it('gleiche Netto-Zeit aus verschiedenen Wellen ist derselbe Platz (ganze Sekunden, wie bisher)', () => {
    const a = wellen({ gleichstand: 'fortlaufend' });
    a.start(); a.welle(2, '5:00'); a.welle(3, '10:00');
    a.ziel('Mia', '25:00.2'); a.ziel('Lina', '30:00.9'); a.ziel('Ella', '36:00');
    expect(a.stand()).toMatchObject({ Mia: [1, 1500], Lina: [1, 1500], Ella: [2, 1560] });
  });
  it('feste Rundenzahl: Runden- und Zwischenzeiten zählen ab dem Start der eigenen Welle', () => {
    const a = wellen({ wertungsart: 'runden', runden: 2, rundenKm: 1 });
    a.start(); a.welle(2, '5:00');
    a.ziel('Lina', '9:00'); a.ziel('Lina', '13:30');
    expect(a.zeile('Lina').abschnitte.map(x => [x!.sek, x!.kumuliert])).toEqual([[240, 240], [270, 510]]);
    expect(a.zeile('Lina')).toMatchObject({ imZiel: true, gesamt: 510 });
  });
  it('das Rennen endet erst, wenn niemand mehr wartet und alle im Ziel sind', () => {
    const a = wellen();
    a.start();
    a.ziel('Mia', '20:00'); a.ziel('Noah', '21:00');
    expect(a.st().phase).toBe('laeuft'); // Welle 1 ist komplett im Ziel, die Wellen 2 und 3 warten
    a.welle(2, '22:00'); a.welle(3, '23:00');
    a.ziel('Lina', '45:00'); a.ziel('Paul', '46:00'); a.ziel('Ella', '47:00');
    expect(a.st().phase).toBe('laeuft');
    a.ziel('Finn', '48:00');
    expect(a.st().phase).toBe('beendet');
  });
  it('wer beim Beenden nie gestartet wurde, gilt als „nicht angetreten“', () => {
    const a = wellen();
    a.start(); a.welle(2, '5:00');
    a.ziel('Mia', '20:00'); a.ziel('Lina', '30:00');
    expect(a.run({ art: 'ende', nichtAngetreten: true, zeit: t('40:00') }).ok).toBe(true);
    expect(Object.fromEntries(wertung(a.rennen).zeilen.map(r => [r.teilnehmer.name, r.status]))).toEqual({
      Mia: 'gewertet', Lina: 'gewertet', Noah: 'nicht-angetreten', Paul: 'nicht-angetreten', Ella: 'nicht-angetreten', Finn: 'nicht-angetreten'
    });
    expect(a.zeile('Ella').welle).toBe(3);
  });
  it('Doppelschutz und „Ungewöhnlich schnell“ zählen ab dem eigenen Start', () => {
    const a = wellen({ nachfrage: true });
    a.start(); a.welle(2, '15:00');
    // 5 km unter 10:00 fragt nach: Lina ist 16 Minuten nach dem Rennstart, aber erst 1 Minute nach ihrem Start im Ziel
    expect(a.ziel('Lina', '16:00')).toMatchObject({ ok: false, grund: 'nachfrage', offen: true });
    expect(a.ziel('Mia', '16:00')).toMatchObject({ ok: true });
    expect(a.ziel('Paul', '26:00')).toMatchObject({ ok: true, gesamt: 660 });
    expect(a.ziel('Paul', '26:03')).toMatchObject({ ok: false, grund: 'doppelt' });
  });
});

describe('Wellenstart: Start zurücknehmen und korrigieren', () => {
  it('der Start einer Welle lässt sich zurücknehmen, solange niemand aus ihr erfasst wurde', () => {
    const a = wellen();
    a.start(); a.welle(2, '5:00');
    expect(startZuruecknehmbar(a.rennen, { welle: 2 })).toBe(true);
    expect(a.run({ art: 'start-zurueck', welle: 2, zeit: t('5:20') }).ok).toBe(true);
    expect(a.st().naechsteWelle).toBe(2);
    expect(startzeitVon(a.rennen, a.id('Lina'))).toBeNull();
    a.welle(2, '6:00');
    a.ziel('Lina', '30:00');
    expect(a.zeile('Lina').gesamt).toBe(1440);
    expect(startZuruecknehmbar(a.rennen, { welle: 2 })).toBe(false);
    expect(a.run({ art: 'start-zurueck', welle: 2, zeit: t('31:00') })).toMatchObject({ ok: false, grund: 'schon-erfassungen' });
    expect(a.run({ art: 'start-zurueck', welle: 3, zeit: t('31:00') })).toMatchObject({ ok: false, grund: 'nicht-gestartet' });
  });
  it('auch ein offener Hinweis zählt als Erfassung', () => {
    const a = wellen({ nachfrage: true });
    a.start(); a.welle(2, '5:00');
    expect(a.ziel('Lina', '6:00')).toMatchObject({ offen: true });
    expect(startZuruecknehmbar(a.rennen, { welle: 2 })).toBe(false);
  });
  it('wird der einzige Start zurückgenommen, ist das Rennen wieder „bereit“', () => {
    const a = wellen();
    a.start();
    expect(kannStartZurueck(a.rennen, T0 + 10_000)).toBe(true);
    expect(a.run({ art: 'start-zurueck', welle: 1, zeit: T0 + 10_000 }).ok).toBe(true);
    expect(a.st().phase).toBe('bereit');
    expect(a.start(t('2:00'))).toMatchObject({ ok: true, welle: 1 });
    expect(startzeitVon(a.rennen, a.id('Mia'))).toBe(t('2:00'));
  });
  it('„Start zurücknehmen“ für das ganze Rennen setzt alle Wellen zurück – nur ohne Erfassung', () => {
    const a = wellen();
    a.start(); a.welle(2, T0 + 5000 as unknown as string);
    expect(a.run({ art: 'start-zurueck', zeit: T0 + 9000 }).ok).toBe(true);
    expect(a.st().phase).toBe('bereit');
    a.start(); a.ziel('Mia', '20:00');
    expect(a.run({ art: 'start-zurueck', zeit: t('20:10') })).toMatchObject({ ok: false, grund: 'schon-erfassungen' });
  });
  it('Korrektur der Startzeit: Die Zeitpunkte der Erfassungen bleiben, die Netto-Zeiten ändern sich', () => {
    const a = wellen();
    a.start(); a.welle(2, '5:00');
    a.ziel('Lina', '30:00'); a.ziel('Mia', '26:00');
    expect(a.run({ art: 'startzeit', welle: 2, neueZeit: t('5:10'), zeit: t('40:00') }).ok).toBe(true);
    expect(a.zeile('Lina')).toMatchObject({ gesamt: 1490, start: t('5:10') });
    expect(a.zeile('Mia').gesamt).toBe(1560); // Welle 1 bleibt
    expect(a.run({ art: 'startzeit', welle: 2, neueZeit: t('4:00'), zeit: t('41:00') }).ok).toBe(true);
    expect(a.zeile('Lina').gesamt).toBe(1560);
    // kein Start nach der ersten Erfassung der Welle; eine wartende Welle hat keine Startzeit
    expect(a.run({ art: 'startzeit', welle: 2, neueZeit: t('30:00'), zeit: t('42:00') })).toMatchObject({ ok: false, grund: 'ungueltige-zeit' });
    expect(a.run({ art: 'startzeit', welle: 3, neueZeit: t('9:00'), zeit: t('42:00') })).toMatchObject({ ok: false, grund: 'nicht-gestartet' });
    expect(wertung(a.neuGeladen())).toEqual(wertung(a.rennen));
  });
  it('ein Zieleinlauf, der zu einer Person aus einer anderen Welle gehört: Der Zeitpunkt bleibt, die Netto-Zeit zählt ab deren Start', () => {
    const a = wellen();
    a.start(); a.welle(2, '5:00');
    a.ziel('Mia', '30:00'); // gemeint war Lina
    expect(a.run({ art: 'umbuchen', von: a.id('Mia'), nach: a.id('Lina'), runde: 0, zeit: t('31:00') }).ok).toBe(true);
    expect(a.zeile('Lina').gesamt).toBe(1500);
    expect(a.zeile('Mia').runden).toBe(0);
    // nicht zu einer Person, die noch wartet
    a.ziel('Noah', '32:00');
    expect(a.run({ art: 'umbuchen', von: a.id('Noah'), nach: a.id('Ella'), runde: 0, zeit: t('33:00') })).toMatchObject({ ok: false, grund: 'wartet' });
  });
});

describe('Wellenstart: Welle wechseln nach dem Start (Start verpasst)', () => {
  it('ohne Erfassung in eine noch wartende Welle', () => {
    const a = wellen();
    expect(a.run({ art: 'welle', teilnehmer: a.id('Mia'), welle: 2, zeit: T0 - 1000 })).toMatchObject({ ok: false, grund: 'nicht-gestartet' }); // vor dem Start steht die Welle an der Person
    a.start();
    expect(a.run({ art: 'welle', teilnehmer: a.id('Mia'), welle: 2, zeit: t('1:00') }).ok).toBe(true);
    expect(welleDer(a.rennen, a.id('Mia'))).toBe(2);
    expect(startzeitVon(a.rennen, a.id('Mia'))).toBeNull();
    expect(a.st().wellen![1]).toMatchObject({ nr: 2, personen: ['T1', 'T3', 'T4'] });
    a.welle(2, '5:00');
    a.ziel('Mia', '30:00');
    expect(a.zeile('Mia')).toMatchObject({ gesamt: 1500, welle: 2 });
    expect(wertung(a.neuGeladen())).toEqual(wertung(a.rennen));
  });
  it('nicht in eine gestartete Welle, nicht mit Erfassung, nicht in dieselbe', () => {
    const a = wellen();
    a.start(); a.welle(2, '5:00');
    expect(a.run({ art: 'welle', teilnehmer: a.id('Ella'), welle: 2, zeit: t('6:00') })).toMatchObject({ ok: false, grund: 'schon-gestartet' });
    expect(a.run({ art: 'welle', teilnehmer: a.id('Ella'), welle: 3, zeit: t('6:00') })).toMatchObject({ ok: false, grund: 'unveraendert' });
    a.ziel('Lina', '30:00');
    expect(a.run({ art: 'welle', teilnehmer: a.id('Lina'), welle: 3, zeit: t('31:00') })).toMatchObject({ ok: false, grund: 'schon-erfasst' });
    expect(a.run({ art: 'welle', teilnehmer: a.id('Paul'), welle: 3, zeit: t('31:00') }).ok).toBe(true); // Paul hat den Start von Welle 2 verpasst
    expect(a.run({ art: 'welle', teilnehmer: a.id('Paul'), welle: 4, zeit: t('32:00') }).ok).toBe(true); // auch in eine neue Welle
    expect(a.st().wellen!.map(w => w.nr)).toEqual([1, 2, 3, 4]);
  });
});

describe('Wellenstart: nachmelden', () => {
  it('in eine gestartete Welle: Die Zeit zählt ab deren Start (wie beim gemeinsamen Start); in eine wartende: wartet mit', () => {
    const a = wellen();
    a.start(); a.welle(2, '5:00');
    expect(a.nachmelden('Zoe', '8:00', 2).ok).toBe(true);
    expect(a.nachmelden('Yann', '8:00', 3).ok).toBe(true);
    a.ziel('Zoe', '30:00');
    expect(a.zeile('Zoe')).toMatchObject({ gesamt: 1500, welle: 2 });
    expect(a.ziel('Yann', '30:00')).toMatchObject({ ok: false, grund: 'wartet' });
    expect(a.st().wellen![2]!.personen).toEqual(['T5', 'T6', 'T8']);
    expect(wertung(a.neuGeladen())).toEqual(wertung(a.rennen));
  });
});

describe('Wellenstart: feste Zeit', () => {
  const zeit = (extra: Partial<Regeln> = {}) => wellen({ wertungsart: 'zeit', dauerSek: 600, rundenKm: 0.4, ...extra });
  it('die Laufzeit gilt je Welle ab ihrem Start; danach zählt für diese Welle nichts mehr', () => {
    const a = zeit();
    a.start(); a.welle(2, '5:00');
    expect(a.st().wellen!.map(w => w.endeUm)).toEqual([t('10:00'), t('15:00'), undefined]);
    expect(a.ziel('Mia', '5:00')).toMatchObject({ ok: true });
    expect(a.ziel('Mia', '10:00')).toMatchObject({ ok: true }); // genau zum Signal zählt noch
    expect(a.ziel('Noah', '10:01')).toMatchObject({ ok: false, grund: 'zeit-abgelaufen' });
    expect(a.ziel('Lina', '10:01')).toMatchObject({ ok: true, gesamt: 301 });
    expect(a.ziel('Lina', '15:01')).toMatchObject({ ok: false, grund: 'zeit-abgelaufen' });
    expect(a.zeile('Mia').runden).toBe(2);
  });
  it('das Rennen endet mit dem Schluss der letzten Welle – erst bekannt, wenn keine Welle mehr wartet', () => {
    const a = zeit();
    a.start(); a.welle(2, '5:00');
    expect(a.st().endeUm).toBeUndefined();
    expect(a.automatik('16:00')).toEqual([]); // Wellen 1 und 2 sind vorbei, Welle 3 wartet: Das Rennen läuft weiter
    a.welle(3, '20:00');
    expect(a.st().endeUm).toBe(t('30:00'));
    a.ziel('Ella', '25:00');
    expect(a.automatik('30:00.5')).toEqual([{ art: 'ende', nichtAngetreten: true, zeit: t('30:00'), quelle: 'automatik' }]);
    expect(a.st().phase).toBe('beendet');
    expect(a.zeile('Ella')).toMatchObject({ runden: 1, platz: 1 });
  });
  it('Plätze nach Runden, bei gleicher Rundenzahl nach der Netto-Zeit der letzten Runde', () => {
    const a = zeit();
    a.start(); a.welle(2, '5:00');
    a.ziel('Mia', '4:00'); a.ziel('Mia', '8:00');
    a.ziel('Lina', '8:30'); a.ziel('Lina', '12:30'); // Netto 3:30 und 7:30
    expect(a.stand()).toMatchObject({ Lina: [1, 450], Mia: [2, 480] });
  });
});

describe('Wellenstart: automatisch', () => {
  const auto = (extra: Partial<Regeln> = {}) => wellen({ startAuto: true, startAbstandSek: 300, ...extra });
  it('die nächste Welle startet im Abstand nach dem Start der vorigen', () => {
    const a = auto();
    a.start();
    expect(a.st()).toMatchObject({ naechsteWelle: 2, naechsterStartUm: t('5:00') });
    expect(a.automatik('4:59')).toEqual([]);
    expect(a.automatik('5:00.2')).toEqual([{ art: 'start', welle: 2, zeit: t('5:00'), quelle: 'automatik' }]);
    expect(a.st()).toMatchObject({ naechsteWelle: 3, naechsterStartUm: t('10:00') });
    expect(startzeitVon(a.rennen, a.id('Lina'))).toBe(t('5:00'));
  });
  it('war das Gerät gesperrt, gilt der geplante Zeitpunkt – Schritt für Schritt nachgeholt', () => {
    const a = auto();
    a.start();
    expect(a.automatik('17:00').map(k => [k.art, (k as { welle?: number }).welle, k.zeit])).toEqual([['start', 2, t('5:00')], ['start', 3, t('10:00')]]);
    expect(a.st()).toMatchObject({ naechsteWelle: null, naechsterStartUm: null });
    a.ziel('Ella', '35:00');
    expect(a.zeile('Ella').gesamt).toBe(1500);
  });
  it('„Jetzt starten“: Der Abstand zählt ab diesem Start', () => {
    const a = auto();
    a.start();
    a.welle(2, '3:00');
    expect(a.st().naechsterStartUm).toBe(t('8:00'));
  });
  it('„Anhalten“: Die nächste Welle startet von Hand, danach geht es im Abstand weiter', () => {
    const a = auto();
    a.start();
    expect(a.run({ art: 'start-halt', an: true, zeit: t('2:00') }).ok).toBe(true);
    expect(a.st()).toMatchObject({ startAngehalten: true, naechsterStartUm: null, naechsteWelle: 2 });
    expect(a.automatik('9:00')).toEqual([]);
    // die Uhr löst im selben Moment aus wie „Anhalten“: Der Start zählt nicht
    expect(a.run({ art: 'start', welle: 2, zeit: t('5:00'), quelle: 'automatik' })).toMatchObject({ ok: false, grund: 'angehalten' });
    a.welle(2, '9:30');
    expect(a.st().startAngehalten).toBeUndefined();
    expect(a.st().naechsterStartUm).toBe(t('14:30'));
  });
  it('wieder automatisch geht nur, solange der geplante Start noch bevorsteht', () => {
    const a = auto();
    a.start();
    a.run({ art: 'start-halt', an: true, zeit: t('2:00') });
    expect(a.run({ art: 'start-halt', an: true, zeit: t('2:10') })).toMatchObject({ ok: false, grund: 'unveraendert' });
    expect(a.run({ art: 'start-halt', an: false, zeit: t('3:00') }).ok).toBe(true);
    expect(a.st().naechsterStartUm).toBe(t('5:00'));
    a.run({ art: 'start-halt', an: true, zeit: t('4:00') });
    expect(a.run({ art: 'start-halt', an: false, zeit: t('6:00') })).toMatchObject({ ok: false, grund: 'zu-spaet' });
  });
  it('von Hand gibt es nichts anzuhalten', () => {
    const a = wellen();
    a.start();
    expect(a.run({ art: 'start-halt', an: true, zeit: t('2:00') })).toMatchObject({ ok: false, grund: 'falsches-format' });
  });
  it('ein zurückgenommener Start hält den Plan an – sonst würde die Welle sofort wieder starten', () => {
    const a = auto();
    a.start();
    a.automatik('5:00');
    a.run({ art: 'start-zurueck', welle: 2, zeit: t('5:10') });
    expect(a.st()).toMatchObject({ naechsteWelle: 2, startAngehalten: true, naechsterStartUm: null });
    expect(a.automatik('12:00')).toEqual([]);
  });
  it('offene Erfassungen halten den nächsten Start nicht auf', () => {
    const a = auto({ nachfrage: true });
    a.start();
    expect(a.ziel('Mia', '1:00')).toMatchObject({ offen: true });
    expect(a.automatik('5:00')).toHaveLength(1);
  });
  it('kommt nach dem letzten Start noch eine Welle dazu, startet sie nicht rückwirkend von selbst', () => {
    const a = auto();
    a.start();
    a.automatik('10:00');
    expect(a.st().naechsteWelle).toBeNull();
    a.nachmelden('Zoe', '20:00', 4); // der Plan hätte Welle 4 für 15:00 vorgesehen
    expect(a.st()).toMatchObject({ naechsteWelle: 4, startAngehalten: true, naechsterStartUm: null });
    expect(a.automatik('21:00')).toEqual([]);
    a.welle(4, '21:00');
    a.ziel('Zoe', '46:00');
    expect(a.zeile('Zoe').gesamt).toBe(1500);
    expect(status(a.neuGeladen())).toEqual(a.st());
  });
  it('kommt die neue Welle vor dem geplanten Zeitpunkt dazu, startet sie nach Plan', () => {
    const a = auto();
    a.start();
    a.automatik('10:00');
    a.nachmelden('Zoe', '12:00', 4);
    expect(a.st()).toMatchObject({ naechsteWelle: 4, naechsterStartUm: t('15:00') });
  });
});

describe('Einzelstart: starten', () => {
  it('„Rennen starten“ eröffnet das Rennen: Noch läuft niemand, alle warten in der Reihenfolge der Teilnehmerliste', () => {
    const a = einzeln();
    expect(a.start().ok).toBe(true);
    const st = a.st();
    expect(st.phase).toBe('laeuft');
    expect(a.amStart()).toEqual(['Mia', 'Noah', 'Lina', 'Paul', 'Ella', 'Finn']);
    expect(st.gestartet).toEqual({});
    expect(st.naechsterStartUm).toBeNull(); // von Hand
    expect(a.start(t('1:00'))).toMatchObject({ ok: false, grund: 'laeuft-bereits' });
  });
  it('vor dem Eröffnen lässt sich niemand starten', () => {
    const a = einzeln();
    expect(a.person('Mia', '0:00')).toMatchObject({ ok: false, grund: 'nicht-gestartet' });
  });
  it('jede Person hat ihren eigenen Start; gewertet wird ihre Netto-Zeit', () => {
    const a = einzeln();
    a.start();
    a.person('Mia', '0:30'); a.person('Noah', '1:00'); a.person('Lina', '1:30');
    expect(a.st().gestartet).toEqual({ T1: t('0:30'), T2: t('1:00'), T3: t('1:30') });
    expect(a.amStart()).toEqual(['Paul', 'Ella', 'Finn']);
    a.ziel('Mia', '26:30');  // 26:00
    a.ziel('Lina', '26:40'); // 25:10
    a.ziel('Noah', '27:00'); // 26:00
    expect(a.stand()).toMatchObject({ Lina: [1, 1510], Mia: [2, 1560], Noah: [2, 1560] });
    expect(a.zeile('Lina').start).toBe(t('1:30'));
    expect(a.zeile('Lina').welle).toBeUndefined();
    expect(a.person('Mia', '30:00')).toMatchObject({ ok: false, grund: 'schon-gestartet' });
  });
  it('die Reihenfolge ist frei: Jede wartende Person lässt sich direkt starten', () => {
    const a = einzeln();
    a.start();
    a.person('Paul', '0:10');
    expect(a.amStart()).toEqual(['Mia', 'Noah', 'Lina', 'Ella', 'Finn']);
  });
  it('Antippen, Nummer und Scan: bei einer wartenden Person ein Start, bei einer gestarteten ein Zieleinlauf', () => {
    const a = einzeln();
    a.start();
    expect(wartetAmStart(a.rennen, a.id('Mia'))).toBe(true);
    expect(pruefeNummer(a.rennen, '1', t('0:10'))).toMatchObject({ zaehlbar: false, grund: 'wartet', start: true });
    expect(eingabeFuer(a.rennen, a.id('Mia'), t('0:10'), 'scan')).toEqual({ art: 'start', teilnehmer: 'T1', zeit: t('0:10'), quelle: 'scan' });
    expect(a.tipp('Mia', '0:10')).toMatchObject({ ok: true });
    expect(wartetAmStart(a.rennen, a.id('Mia'))).toBe(false);
    expect(eingabeFuer(a.rennen, a.id('Mia'), t('25:10'), 'scan')).toMatchObject({ art: 'erfassung' });
    expect(a.tipp('Mia', '25:10')).toMatchObject({ ok: true, gesamt: 1500, imZiel: true });
    // eine wartende Person direkt als Zieleinlauf: zählt nicht
    expect(a.ziel('Noah', '26:00')).toMatchObject({ ok: false, grund: 'wartet' });
  });
  it('ein zweiter Tipp auf dieselbe Person in den ersten 5 Sekunden nach ihrem Start ist kein Zieleinlauf', () => {
    const a = einzeln({ wertungsart: 'runden', runden: 3, rundenKm: 0 });
    a.start();
    a.tipp('Mia', '0:10');
    expect(a.tipp('Mia', '0:13')).toMatchObject({ ok: false, grund: 'doppelt' });
    expect(a.zeile('Mia').runden).toBe(0);
    expect(a.tipp('Mia', '0:16')).toMatchObject({ ok: true, sek: 6 });
  });
  it('der Hinweis bei zu schnellen Zeiten zählt ab dem eigenen Start und fängt Verwechslungen ab', () => {
    const a = einzeln({ nachfrage: true });
    a.start();
    a.tipp('Mia', '20:00');
    expect(a.tipp('Mia', '21:00')).toMatchObject({ ok: false, grund: 'nachfrage', offen: true });
  });
  it('wer aufgibt oder nicht antritt, wartet nicht mehr am Start', () => {
    const a = einzeln();
    a.start();
    a.run({ art: 'raus', teilnehmer: a.id('Noah'), an: true, zeit: t('0:05') });
    a.run({ art: 'nicht-angetreten', teilnehmer: a.id('Lina'), an: true, zeit: t('0:06') });
    expect(a.amStart()).toEqual(['Mia', 'Paul', 'Ella', 'Finn']);
    expect(a.person('Noah', '0:10')).toMatchObject({ ok: false, grund: 'aufgegeben' });
    a.run({ art: 'nicht-angetreten', teilnehmer: a.id('Lina'), an: false, zeit: t('0:20') });
    expect(a.amStart()).toEqual(['Mia', 'Lina', 'Paul', 'Ella', 'Finn']);
  });
  it('das Rennen endet, wenn alle gestartet und im Ziel sind; wer nie gestartet wurde, gilt beim Beenden als „nicht angetreten“', () => {
    const a = einzeln({}, [['Mia'], ['Noah'], ['Lina']]);
    a.start();
    a.person('Mia', '0:30'); a.person('Noah', '1:00');
    a.ziel('Mia', '25:00'); a.ziel('Noah', '26:00');
    expect(a.st().phase).toBe('laeuft'); // Lina wartet noch
    a.run({ art: 'ende', nichtAngetreten: true, zeit: t('30:00') });
    expect(a.st().phase).toBe('beendet');
    expect(a.zeile('Lina').status).toBe('nicht-angetreten');
    const b = einzeln({}, [['Mia'], ['Noah']]);
    b.start(); b.person('Mia', '0:30'); b.person('Noah', '1:00'); b.ziel('Mia', '25:00'); b.ziel('Noah', '26:00');
    expect(b.st().phase).toBe('beendet');
  });
});

describe('Einzelstart: Reihenfolge, Überspringen, Nachmelden', () => {
  it('„Überspringen“ setzt die Person ans Ende', () => {
    const a = einzeln();
    a.start();
    expect(a.run({ art: 'ueberspringen', teilnehmer: a.id('Mia'), zeit: t('0:10') }).ok).toBe(true);
    expect(a.amStart()).toEqual(['Noah', 'Lina', 'Paul', 'Ella', 'Finn', 'Mia']);
    a.run({ art: 'ueberspringen', teilnehmer: a.id('Noah'), zeit: t('0:20') });
    expect(a.amStart()).toEqual(['Lina', 'Paul', 'Ella', 'Finn', 'Mia', 'Noah']);
    expect(a.run({ art: 'ueberspringen', teilnehmer: a.id('Noah'), zeit: t('0:30') })).toMatchObject({ ok: false, grund: 'unveraendert' }); // steht schon am Ende
    a.person('Lina', '0:40');
    expect(a.run({ art: 'ueberspringen', teilnehmer: a.id('Lina'), zeit: t('0:50') })).toMatchObject({ ok: false, grund: 'schon-gestartet' });
    expect(status(a.neuGeladen()).amStart).toEqual(a.st().amStart);
  });
  it('nach dem Start nachgemeldet: ans Ende von „Am Start“, auch hinter Übersprungene', () => {
    const a = einzeln();
    a.start();
    a.run({ art: 'ueberspringen', teilnehmer: a.id('Mia'), zeit: t('0:10') });
    expect(a.nachmelden('Zoe', '0:20').ok).toBe(true);
    expect(a.amStart()).toEqual(['Noah', 'Lina', 'Paul', 'Ella', 'Finn', 'Mia', 'Zoe']);
    a.tipp('Zoe', '1:00');
    a.ziel('Zoe', '26:00');
    expect(a.zeile('Zoe').gesamt).toBe(1500);
    expect(status(a.neuGeladen())).toEqual(a.st());
  });
  it('beim Wellenstart und beim gemeinsamen Start gibt es kein Überspringen', () => {
    const a = wellen(); a.start();
    expect(a.run({ art: 'ueberspringen', teilnehmer: a.id('Lina'), zeit: t('0:10') })).toMatchObject({ ok: false, grund: 'falsches-format' });
  });
});

describe('Einzelstart: Start zurücknehmen und korrigieren', () => {
  it('der Start einer Person lässt sich zurücknehmen, solange sie nicht erfasst wurde; sie ist dann wieder an ihrer Stelle', () => {
    const a = einzeln();
    a.start();
    a.person('Mia', '0:30'); a.person('Noah', '1:00');
    expect(startZuruecknehmbar(a.rennen, { teilnehmer: a.id('Noah') })).toBe(true);
    expect(a.run({ art: 'start-zurueck', teilnehmer: a.id('Noah'), zeit: t('1:05') }).ok).toBe(true);
    expect(a.amStart()).toEqual(['Noah', 'Lina', 'Paul', 'Ella', 'Finn']);
    // der neue Start ist kein Doppeltipp
    expect(a.tipp('Noah', '1:07')).toMatchObject({ ok: true });
    a.ziel('Mia', '25:30');
    expect(startZuruecknehmbar(a.rennen, { teilnehmer: a.id('Mia') })).toBe(false);
    expect(a.run({ art: 'start-zurueck', teilnehmer: a.id('Mia'), zeit: t('26:00') })).toMatchObject({ ok: false, grund: 'schon-erfassungen' });
    expect(a.run({ art: 'start-zurueck', teilnehmer: a.id('Finn'), zeit: t('26:00') })).toMatchObject({ ok: false, grund: 'nicht-gestartet' });
    expect(a.st().phase).toBe('laeuft'); // das Rennen bleibt eröffnet
  });
  it('Korrektur der Startzeit einer Person', () => {
    const a = einzeln();
    a.start();
    a.person('Mia', '0:30'); a.ziel('Mia', '25:30');
    expect(a.run({ art: 'startzeit', teilnehmer: a.id('Mia'), neueZeit: t('0:20'), zeit: t('30:00') }).ok).toBe(true);
    expect(a.zeile('Mia')).toMatchObject({ gesamt: 1510, start: t('0:20') });
    expect(a.run({ art: 'startzeit', teilnehmer: a.id('Mia'), neueZeit: t('25:30'), zeit: t('30:00') })).toMatchObject({ ok: false, grund: 'ungueltige-zeit' });
    expect(a.run({ art: 'startzeit', teilnehmer: a.id('Noah'), neueZeit: t('0:40'), zeit: t('30:00') })).toMatchObject({ ok: false, grund: 'nicht-gestartet' });
    expect(wertung(a.neuGeladen())).toEqual(wertung(a.rennen));
  });
  it('„Start zurücknehmen“ für das ganze Rennen: in den ersten 30 Sekunden, solange niemand erfasst ist', () => {
    const a = einzeln();
    a.start();
    a.person('Mia', '0:05');
    expect(kannStartZurueck(a.rennen, t('0:20'))).toBe(true);
    expect(kannStartZurueck(a.rennen, t('0:31'))).toBe(false);
    expect(a.run({ art: 'start-zurueck', zeit: t('0:20') }).ok).toBe(true);
    expect(a.st().phase).toBe('bereit');
    a.start(t('2:00'));
    expect(a.st().gestartet).toEqual({});
  });
});

describe('Einzelstart: automatisch im Takt', () => {
  const auto = (extra: Partial<Regeln> = {}, feld?: Person[]) => einzeln({ startAuto: true, startAbstandSek: 30, ...extra }, feld);
  it('die erste Person startet mit dem Rennen, jede weitere im Abstand', () => {
    const a = auto();
    a.start();
    expect(a.st().naechsterStartUm).toBe(T0);
    expect(a.automatik('0:00')).toEqual([{ art: 'start', teilnehmer: 'T1', zeit: T0, quelle: 'automatik' }]);
    expect(a.st().naechsterStartUm).toBe(t('0:30'));
    expect(a.automatik('0:29')).toEqual([]);
    expect(a.automatik('0:30.3')).toEqual([{ art: 'start', teilnehmer: 'T2', zeit: t('0:30'), quelle: 'automatik' }]);
    expect(a.amStart()).toEqual(['Lina', 'Paul', 'Ella', 'Finn']);
  });
  it('war das Gerät gesperrt, gilt für jede Person ihr geplanter Zeitpunkt', () => {
    const a = auto();
    a.start();
    expect(a.automatik('1:40').map(k => [(k as { teilnehmer?: string }).teilnehmer, k.zeit])).toEqual([['T1', T0], ['T2', t('0:30')], ['T3', t('1:00')], ['T4', t('1:30')]]);
    expect(a.st().naechsterStartUm).toBe(t('2:00'));
  });
  it('„Überspringen“: Die nächste Person übernimmt den Startplatz', () => {
    const a = auto();
    a.start(); a.automatik('0:00');
    a.run({ art: 'ueberspringen', teilnehmer: a.id('Noah'), zeit: t('0:18') });
    expect(a.st().naechsterStartUm).toBe(t('0:30'));
    expect(a.automatik('0:30')).toMatchObject([{ teilnehmer: 'T3', zeit: t('0:30') }]);
    expect(a.amStart()).toEqual(['Paul', 'Ella', 'Finn', 'Noah']);
  });
  it('„Jetzt“ und jeder Start von Hand: Der Abstand zählt ab diesem Start', () => {
    const a = auto();
    a.start(); a.automatik('0:00');
    a.tipp('Paul', '0:10'); // außer der Reihe von Hand
    expect(a.st().naechsterStartUm).toBe(t('0:40'));
    expect(a.automatik('0:40')).toMatchObject([{ teilnehmer: 'T2' }]);
  });
  it('„Takt anhalten“: Die nächste Person startet von Hand, danach geht es im Takt weiter', () => {
    const a = auto();
    a.start(); a.automatik('0:00');
    expect(a.run({ art: 'start-halt', an: true, zeit: t('0:10') }).ok).toBe(true);
    expect(a.st()).toMatchObject({ startAngehalten: true, naechsterStartUm: null });
    expect(a.automatik('2:00')).toEqual([]);
    a.tipp('Noah', '2:00');
    expect(a.st().naechsterStartUm).toBe(t('2:30'));
    expect(a.st().startAngehalten).toBeUndefined();
  });
  it('ein zurückgenommener Start hält den Takt an', () => {
    const a = auto();
    a.start(); a.automatik('0:30');
    a.run({ art: 'start-zurueck', teilnehmer: a.id('Noah'), zeit: t('0:35') });
    expect(a.st()).toMatchObject({ startAngehalten: true, naechsterStartUm: null });
    expect(a.amStart()[0]).toBe('Noah');
  });
  it('sind alle gestartet, ist nichts mehr geplant; wer danach dazukommt, startet von Hand', () => {
    const a = auto({}, [['Mia'], ['Noah']]);
    a.start(); a.automatik('0:30');
    expect(a.st()).toMatchObject({ amStart: [], naechsterStartUm: null });
    a.nachmelden('Zoe', '5:00');
    expect(a.st()).toMatchObject({ amStart: ['T3'], startAngehalten: true, naechsterStartUm: null });
    expect(a.automatik('6:00')).toEqual([]);
    a.tipp('Zoe', '6:00');
    expect(startzeitVon(a.rennen, a.id('Zoe'))).toBe(t('6:00'));
  });
  it('von Hand ist nichts geplant', () => {
    const a = einzeln();
    a.start();
    expect(a.automatik('5:00')).toEqual([]);
  });
});

describe('Schätzlauf mit Wellen und Einzelstart', () => {
  const FELD_S: Person[] = [['Mia', 1, '27:30'], ['Noah', 1, '24:00'], ['Lina', 2, '29:00'], ['Paul', 2, '26:00']];
  it('die Abweichung zählt von der Netto-Zeit', () => {
    const a = wellen({}, FELD_S, 'schaetzlauf');
    a.start(); a.welle(2, '10:00');
    a.ziel('Mia', '27:18');  // −0:12
    a.ziel('Lina', '38:56'); // Netto 28:56: −0:04
    const z = Object.fromEntries(wertung(a.rennen).zeilen.map(r => [r.teilnehmer.name, [r.platz, r.abweichung ?? null]]));
    expect(z).toMatchObject({ Lina: [1, -4], Mia: [2, -12] });
    const b = einzeln({}, FELD_S, 'schaetzlauf');
    b.start(); b.person('Noah', '3:00'); b.ziel('Noah', '27:41');
    expect(wertung(b.rennen).zeilen.find(r => r.teilnehmer.name === 'Noah')).toMatchObject({ gesamt: 1481, abweichung: 41, platz: 1 });
  });
  it('Prognosen sind ab dem ersten Start des Rennens für alle gesperrt – auch für die, die noch warten; korrigiert wird über das Protokoll', () => {
    const a = wellen({}, FELD_S, 'schaetzlauf');
    // vor dem Start steht die Prognose an der Person: kein Protokoll-Eintrag
    expect(a.run({ art: 'prognose', teilnehmer: a.id('Lina'), sek: 1700, zeit: T0 - 1000 })).toMatchObject({ ok: false, grund: 'nicht-gestartet' });
    a.start();
    expect(a.st().phase).toBe('laeuft'); // das Rennen läuft für alle – daran hängt die Sperre in den Ansichten und im Speicher
    expect(startzeitVon(a.rennen, a.id('Lina'))).toBeNull(); // Lina wartet noch
    expect(a.run({ art: 'prognose', teilnehmer: a.id('Lina'), sek: 1700, zeit: t('1:00') }).ok).toBe(true); // Korrekturmodus
    // der Start der nächsten Welle löscht die Korrektur nicht
    a.welle(2, '10:00');
    a.ziel('Lina', '38:30');
    expect(wertung(a.rennen).zeilen.find(r => r.teilnehmer.name === 'Lina')).toMatchObject({ prognose: 1700, abweichung: 10 });
    expect(wertung(a.neuGeladen())).toEqual(wertung(a.rennen));
  });
  it('Einzelstart: gesperrt, sobald das Rennen eröffnet ist; eine Korrektur übersteht die Starts der anderen', () => {
    const a = einzeln({}, FELD_S, 'schaetzlauf');
    a.start();
    expect(a.st().phase).toBe('laeuft');
    expect(a.run({ art: 'prognose', teilnehmer: a.id('Paul'), sek: 1500, zeit: t('0:10') }).ok).toBe(true);
    a.person('Mia', '0:30'); a.person('Paul', '1:00');
    a.ziel('Paul', '26:10');
    expect(wertung(a.rennen).zeilen.find(r => r.teilnehmer.name === 'Paul')).toMatchObject({ prognose: 1500, abweichung: 10 });
  });
  it('gleiche Zielzeit für alle: ebenfalls ab dem ersten Start gesperrt, Korrektur bleibt über die Wellen erhalten', () => {
    const a = wellen({ schaetzung: 'gemeinsam', zielzeitSek: 1500 }, FELD_S, 'schaetzlauf');
    expect(a.run({ art: 'zielzeit', sek: 1560, zeit: T0 - 1000 })).toMatchObject({ ok: false, grund: 'nicht-gestartet' });
    a.start();
    expect(a.run({ art: 'zielzeit', sek: 1560, zeit: t('1:00') }).ok).toBe(true);
    a.welle(2, '10:00');
    a.ziel('Lina', '36:05');
    expect(wertung(a.rennen).zeilen.find(r => r.teilnehmer.name === 'Lina')).toMatchObject({ prognose: 1560, abweichung: 5 });
  });
  it('ein ganz neuer Start des Rennens beginnt wieder ohne Korrekturen', () => {
    const a = wellen({}, FELD_S, 'schaetzlauf');
    a.start();
    a.run({ art: 'prognose', teilnehmer: a.id('Lina'), sek: 1700, zeit: T0 + 5000 });
    a.run({ art: 'start-zurueck', welle: 1, zeit: T0 + 9000 });
    a.start(t('2:00'));
    expect(zustand(a.rennen).prognosen).toBeUndefined();
  });
});

describe('Spendenlauf mit Wellen und Einzelstart', () => {
  it('feste Zeit je Welle: Runden zählen ab dem Start der eigenen Welle bis zu ihrem Schluss; keine Plätze', () => {
    const a = wellen({ dauerSek: 600, rundenKm: 0.4 }, FELD, 'spendenlauf');
    a.start(); a.welle(2, '5:00');
    a.ziel('Mia', '3:00'); a.ziel('Mia', '6:00'); a.ziel('Mia', '9:00');
    expect(a.ziel('Mia', '12:00')).toMatchObject({ ok: false, grund: 'zeit-abgelaufen' });
    a.ziel('Lina', '8:00'); a.ziel('Lina', '14:00');
    expect(a.zeile('Mia')).toMatchObject({ runden: 3, platz: null });
    expect(a.zeile('Lina')).toMatchObject({ runden: 2, platz: null, welle: 2 });
  });
  it('„Bis ich beende“ mit Einzelstart: Runden zählen ab dem eigenen Start', () => {
    const a = einzeln({ dauerSek: 0, rundenKm: 0.4 }, FELD, 'spendenlauf');
    a.start();
    a.person('Mia', '1:00');
    a.ziel('Mia', '4:00'); a.ziel('Mia', '7:30');
    expect(a.zeile('Mia').abschnitte.map(x => x!.sek)).toEqual([180, 210]);
  });
});

describe('Startarten: alles steht im Protokoll', () => {
  it('ein Rennen mit Wellen ergibt nach dem Neuladen denselben Stand und dieselbe Wertung', () => {
    const a = wellen({ startAuto: true, startAbstandSek: 300 });
    a.start();
    a.run({ art: 'welle', teilnehmer: a.id('Noah'), welle: 2, zeit: t('1:00') });
    a.automatik('5:00');
    a.run({ art: 'start-halt', an: true, zeit: t('6:00') });
    a.ziel('Mia', '26:00'); a.ziel('Noah', '30:00'); a.ziel('Ella', '31:00');
    a.welle(3, '32:00');
    a.run({ art: 'startzeit', welle: 3, neueZeit: t('32:05'), zeit: t('33:00') });
    expect(status(a.neuGeladen())).toEqual(a.st());
    expect(wertung(a.neuGeladen())).toEqual(wertung(a.rennen));
    expect(a.rennen.protokoll.every(e => typeof e.id === 'string' && typeof e.zeit === 'number' && typeof e.quelle === 'string')).toBe(true);
  });
  it('ein Rennen mit Einzelstart ebenso', () => {
    const a = einzeln({ startAuto: true });
    a.start(); a.automatik('0:30');
    a.run({ art: 'ueberspringen', teilnehmer: a.id('Lina'), zeit: t('0:40') });
    a.automatik('1:00');
    a.run({ art: 'start-zurueck', teilnehmer: a.id('Paul'), zeit: t('1:05') });
    a.tipp('Paul', '1:20');
    a.ziel('Mia', '25:00');
    a.nachmelden('Zoe', '26:00');
    expect(status(a.neuGeladen())).toEqual(a.st());
    expect(wertung(a.neuGeladen())).toEqual(wertung(a.rennen));
  });
});
