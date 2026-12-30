/*
  Stoppuhr (Teilpaket 3.5): Regeln aus design/paket3/freie-zeitmessung/LIESMICH.md und docs/05 („Stoppuhr“).
  Kein Verhalten aus App 2.1 – deshalb stehen die Regeln hier als Tests.

  Das Beispiel der Vorlage: „Bahntraining Dienstag“, Runden à 400 m. Noah läuft im ersten Durchgang 1:38, 1:40 und
  1:41, im zweiten 1:36 und 1:39: fünf Runden, Bestzeit 1:36, Durchschnitt 1:39.
*/
import { describe, it, expect } from 'vitest';
import {
  ausfuehren, erfassungsverlauf, hatScansperre, grenzen, kannStartZurueck, nachmelden, nachmeldenMoeglich, ohneErfassung, pruefeNummer,
  standardRegeln, startartVon, hatStartarten, status, stoppuhrUebersicht, wertung, zustand
} from '../../app/src/rennlogik';
import type { Kommando, Regeln, Rennen, Teilnehmer } from '../../app/src/rennlogik';
import { T0, t } from '../hilfen/zeit.js';

const FELD = ['Mia', 'Noah', 'Lina', 'Paul', 'Ella', 'Finn'];

function uhr(regeln: Partial<Regeln> = {}, feld: string[] = FELD) {
  const teilnehmer: Teilnehmer[] = feld.map((name, i) => ({ id: 'T' + (i + 1), name, startnummer: String(i + 1), kind: false }));
  let rennen: Rennen = { regeln: { ...standardRegeln('stoppuhr'), rundenKm: 0.4, ...regeln }, teilnehmer, protokoll: [] };
  let nr = 0;
  const neueId = () => 'E' + ++nr;
  const id = (name: string) => rennen.teilnehmer.find(p => p.name === name)!.id;
  const run = (k: Kommando) => { const a = ausfuehren(rennen, k, neueId); rennen = a.rennen; return a; };
  const api = {
    get rennen() { return rennen; },
    id, run,
    /** Uhr starten – der erste Start; jeder weitere ist „Neuer Durchgang“. */
    start: (zeit = '0:00') => run({ art: 'start', zeit: t(zeit) }),
    durchgang: (zeit: string) => run({ art: 'start', zeit: t(zeit) }),
    tipp: (wer: string, zeit: string, quelle: 'tippen' | 'scan' | 'nummer' = 'tippen') => run({ art: 'erfassung', teilnehmer: id(wer), zeit: t(zeit), quelle }),
    korrektur: (wer: string, runde: number, sek: number | null, durchgang?: number) => run({ art: 'zeit', teilnehmer: id(wer), runde, sek, ...(durchgang !== undefined ? { durchgang } : {}), zeit: T0 }),
    st: () => status(rennen),
    zeile: (wer: string) => wertung(rennen).zeilen.find(r => r.teilnehmer.name === wer)!,
    /** Die Zeiten einer Person als „D1 1:38“ – Durchgang und Rundenzeit in Sekunden. */
    zeiten: (wer: string) => api.zeile(wer).abschnitte.map(a => [a!.durchgang! + 1, a!.sek!]),
    uebersicht: (durchgang: number | null = null, nach: 'nummer' | 'beste' = 'nummer') =>
      Object.fromEntries(stoppuhrUebersicht(wertung(rennen), durchgang, nach).map(r => [r.teilnehmer.name, [r.anzahl, r.beste, r.schnitt, r.letzte]])),
    reihenfolge: (durchgang: number | null, nach: 'nummer' | 'beste') => stoppuhrUebersicht(wertung(rennen), durchgang, nach).map(r => r.teilnehmer.name),
    /** Derselbe Stand, ganz neu aus dem Protokoll berechnet (wie nach dem Neuladen). */
    neuGeladen: (): Rennen => ({ regeln: { ...rennen.regeln }, teilnehmer: [...rennen.teilnehmer], protokoll: [...rennen.protokoll] })
  };
  return api;
}

/** Das Beispiel der Vorlage für Noah: Durchgang 1 mit 1:38, 1:40, 1:41 – Durchgang 2 (ab 10:00) mit 1:36, 1:39. */
function vorlage() {
  const u = uhr();
  u.start();
  u.tipp('Noah', '1:38'); u.tipp('Noah', '3:18'); u.tipp('Noah', '4:59');
  u.tipp('Mia', '1:55'); u.tipp('Mia', '3:52');
  u.durchgang('10:00');
  u.tipp('Noah', '11:36'); u.tipp('Noah', '13:15');
  u.tipp('Mia', '11:50');
  return u;
}

describe('Stoppuhr: Voreinstellung und Geltung', () => {
  it('zählt Runden, ohne Ziel und ohne Laufzeit; die Länge einer Runde ist freiwillig', () => {
    const r = standardRegeln('stoppuhr');
    expect(r).toMatchObject({ format: 'stoppuhr', einheit: 'runden', rundenKm: 0, wertungsart: 'zeit' });
  });
  it('kennt keine Startarten: Es gibt immer einen gemeinsamen Start, auch wenn eine Startart eingetragen wäre', () => {
    expect(hatStartarten(standardRegeln('stoppuhr'))).toBe(false);
    expect(startartVon({ ...standardRegeln('stoppuhr'), startart: 'wellen' })).toBe('gemeinsam');
    expect(startartVon({ ...standardRegeln('stoppuhr'), startart: 'einzeln' })).toBe('gemeinsam');
  });
  it('der „Hinweis bei zu schnellen Zeiten“ ist aus – auch dann, wenn er in den Regeln eingeschaltet wäre', () => {
    const r = standardRegeln('stoppuhr');
    expect(r.scansperre).toBe(false);
    expect(r.nachfrage).toBe(false);
    const an: Regeln = { ...r, rundenKm: 0.4, scansperre: true, nachfrage: true };
    expect(hatScansperre(an)).toBe(false);
    expect(grenzen(an)).toEqual({ scansperreMs: null, nachfrageMs: null });
  });
});

describe('Stoppuhr: messen', () => {
  it('vor dem Start zählt nichts; der Start startet die Uhr für alle', () => {
    const u = uhr();
    expect(u.st().phase).toBe('bereit');
    expect(u.tipp('Mia', '0:10')).toMatchObject({ ok: false, grund: 'nicht-gestartet' });
    expect(u.start()).toMatchObject({ ok: true, runde: 0 });
    expect(u.st()).toMatchObject({ phase: 'laeuft', durchgaenge: [T0] });
  });

  it('die erste Zeit zählt ab dem Start, jede weitere ab der vorigen', () => {
    const u = uhr();
    u.start();
    expect(u.tipp('Noah', '1:38')).toMatchObject({ ok: true, runde: 0, sek: 98, gesamt: 98 });
    expect(u.tipp('Noah', '3:18')).toMatchObject({ ok: true, runde: 1, sek: 100, gesamt: 198 });
    expect(u.tipp('Noah', '4:59')).toMatchObject({ ok: true, runde: 2, sek: 101 });
    expect(u.zeiten('Noah')).toEqual([[1, 98], [1, 100], [1, 101]]);
  });

  it('es gibt kein Ziel: Auch nach vielen Zeiten läuft die Uhr weiter, niemand ist „im Ziel“', () => {
    const u = uhr();
    u.start();
    for (let i = 1; i <= 30; i++) expect(u.tipp('Mia', `${i}:00`).ok).toBe(true);
    expect(u.st()).toMatchObject({ phase: 'laeuft', imZiel: [] });
    expect(u.zeile('Mia')).toMatchObject({ runden: 30, imZiel: false, platz: null });
  });

  it('gewertet wird in ganzen Sekunden, abgerundet – wie überall', () => {
    const u = uhr();
    u.start();
    u.tipp('Mia', '1:38.9'); u.tipp('Mia', '3:18.2');
    // 98,9 s gilt als 1:38; die zweite Runde ist die Differenz der abgerundeten Zeiten: 198 − 98
    expect(u.zeiten('Mia')).toEqual([[1, 98], [1, 100]]);
  });

  it('Doppelscanschutz: ein zweiter Tipp innerhalb von 5 Sekunden zählt nicht – bei Antippen, Nummer und Scan', () => {
    const u = uhr();
    u.start();
    u.tipp('Mia', '1:50');
    expect(u.tipp('Mia', '1:53')).toMatchObject({ ok: false, grund: 'doppelt' });
    expect(u.tipp('Mia', '1:54', 'scan')).toMatchObject({ ok: false, grund: 'doppelt' });
    expect(u.tipp('Mia', '1:54.5', 'nummer')).toMatchObject({ ok: false, grund: 'doppelt' });
    expect(u.tipp('Mia', '1:56', 'scan').ok).toBe(true);
    expect(u.zeile('Mia').runden).toBe(2);
  });

  it('kein Hinweis bei zu schnellen Zeiten: Auch eine sehr kurze Zeit zählt sofort, bei jeder Erfassungsart', () => {
    // 400 m in 20 Sekunden wäre beim Laufen unmöglich – auf dem Rad oder auf Skiern nicht
    const u = uhr({ scansperre: true, nachfrage: true });
    u.start();
    expect(u.tipp('Mia', '0:20')).toMatchObject({ ok: true, sek: 20 });
    expect(u.tipp('Noah', '0:21', 'scan')).toMatchObject({ ok: true, sek: 21 });
    expect(u.tipp('Lina', '0:22', 'nummer')).toMatchObject({ ok: true, sek: 22 });
    expect(u.tipp('Mia', '0:40', 'scan')).toMatchObject({ ok: true, sek: 20 });
    expect(u.st().offen).toEqual([]);
  });

  it('ohne Längenangabe wird genauso gemessen', () => {
    const u = uhr({ rundenKm: 0 });
    u.start();
    expect(u.tipp('Mia', '0:31')).toMatchObject({ ok: true, sek: 31 });
  });

  it('die Nummerneingabe zählt jede Person im laufenden Durchgang', () => {
    const u = uhr();
    expect(pruefeNummer(u.rennen, '2', t('0:10'))).toMatchObject({ zaehlbar: false, grund: 'nicht-gestartet' });
    u.start();
    expect(pruefeNummer(u.rennen, '2', t('0:10'))).toMatchObject({ zaehlbar: true, teilnehmer: { name: 'Noah' } });
    expect(pruefeNummer(u.rennen, '9', t('0:10'))).toMatchObject({ zaehlbar: false, grund: 'unbekannt' });
  });
});

describe('Stoppuhr: Neuer Durchgang', () => {
  it('die Uhr beginnt bei null: Die erste Zeit im neuen Durchgang zählt ab dessen Start', () => {
    const u = vorlage();
    expect(u.st().durchgaenge).toEqual([T0, t('10:00')]);
    expect(u.zeiten('Noah')).toEqual([[1, 98], [1, 100], [1, 101], [2, 96], [2, 99]]);
    expect(u.zeiten('Mia')).toEqual([[1, 115], [1, 117], [2, 110]]);
  });

  it('der neue Durchgang meldet seine Nummer; das Event und alle Zeiten bleiben', () => {
    const u = uhr();
    u.start();
    u.tipp('Mia', '1:50');
    expect(u.durchgang('5:00')).toMatchObject({ ok: true, runde: 1 });
    expect(u.durchgang('9:00')).toMatchObject({ ok: true, runde: 2 });
    expect(u.st()).toMatchObject({ phase: 'laeuft', durchgaenge: [T0, t('5:00'), t('9:00')] });
    expect(u.zeile('Mia').runden).toBe(1);
  });

  it('die Rückmeldung einer Erfassung nennt die Zeit seit dem Start des Durchgangs', () => {
    const u = uhr();
    u.start();
    u.tipp('Mia', '1:50');
    u.durchgang('10:00');
    expect(u.tipp('Mia', '11:45')).toMatchObject({ ok: true, runde: 1, sek: 105, gesamt: 105 });
    expect(u.tipp('Mia', '13:35')).toMatchObject({ ok: true, runde: 2, sek: 110, gesamt: 215 });
  });

  it('wer im ersten Durchgang fehlte, zählt im zweiten ganz normal', () => {
    const u = vorlage();
    u.tipp('Finn', '12:05');
    expect(u.zeiten('Finn')).toEqual([[2, 125]]);
    expect(u.uebersicht(0)['Finn']).toEqual([0, null, null, null]);
  });

  it('der Doppelscanschutz gilt über den Start des Durchgangs hinweg', () => {
    const u = uhr();
    u.start();
    u.tipp('Mia', '4:58');
    u.durchgang('5:00');
    expect(u.tipp('Mia', '5:02')).toMatchObject({ ok: false, grund: 'doppelt' });
    expect(u.tipp('Mia', '5:04').ok).toBe(true);
  });

  it('ein Durchgang beginnt nach allem, was schon gezählt ist – sonst wechselten Zeiten den Durchgang', () => {
    const u = uhr();
    u.start();
    u.tipp('Mia', '1:50');
    expect(u.durchgang('1:30')).toMatchObject({ ok: false, grund: 'ungueltige-zeit' });
    expect(u.durchgang('1:50')).toMatchObject({ ok: false, grund: 'ungueltige-zeit' });
    expect(u.durchgang('1:51').ok).toBe(true);
    expect(u.durchgang('1:51')).toMatchObject({ ok: false, grund: 'ungueltige-zeit' });
  });

  it('nach dem Beenden gibt es keinen neuen Durchgang', () => {
    const u = vorlage();
    u.run({ art: 'ende', nichtAngetreten: true, zeit: t('20:00') });
    expect(u.durchgang('21:00')).toMatchObject({ ok: false, grund: 'beendet' });
  });

  it('zurücknehmen: geht, solange im neuen Durchgang noch keine Zeit erfasst ist – die Uhr des vorigen läuft dann weiter', () => {
    const u = uhr();
    u.start();
    u.tipp('Mia', '1:50');
    u.durchgang('5:00');
    expect(kannStartZurueck(u.rennen, t('5:10'))).toBe(true);
    expect(u.run({ art: 'start-zurueck', zeit: t('5:10') }).ok).toBe(true);
    expect(u.st().durchgaenge).toEqual([T0]);
    // die nächste Zeit gehört wieder zum ersten Durchgang und zählt ab Mias voriger
    expect(u.tipp('Mia', '5:30')).toMatchObject({ ok: true, sek: 220 });
    expect(u.zeiten('Mia')).toEqual([[1, 110], [1, 220]]);
  });

  it('zurücknehmen: nicht mehr, sobald im neuen Durchgang eine Zeit steht, und nicht mehr nach 30 Sekunden', () => {
    const u = uhr();
    u.start();
    u.tipp('Mia', '1:50');
    u.durchgang('5:00');
    expect(kannStartZurueck(u.rennen, t('5:31'))).toBe(false);
    u.tipp('Mia', '5:20');
    expect(kannStartZurueck(u.rennen, t('5:25'))).toBe(false);
    expect(u.run({ art: 'start-zurueck', zeit: t('5:25') })).toMatchObject({ ok: false, grund: 'schon-erfassungen' });
    expect(u.st().durchgaenge).toHaveLength(2);
  });

  it('der erste Start lässt sich wie überall zurücknehmen, solange niemand erfasst ist', () => {
    const u = uhr();
    u.start();
    expect(kannStartZurueck(u.rennen, t('0:10'))).toBe(true);
    expect(u.run({ art: 'start-zurueck', zeit: t('0:10') }).ok).toBe(true);
    expect(u.st().phase).toBe('bereit');
    u.start('1:00');
    u.tipp('Mia', '2:00');
    expect(kannStartZurueck(u.rennen, t('2:05'))).toBe(false);
    expect(u.zeiten('Mia')).toEqual([[1, 60]]);
  });
});

describe('Stoppuhr: Übersicht je Person', () => {
  it('Anzahl, Bestzeit, Durchschnitt und letzte Zeit über alle Durchgänge – wie in der Vorlage', () => {
    const u = vorlage();
    // Noah: 98 + 100 + 101 + 96 + 99 = 494 → Durchschnitt 98,8 → 1:39
    expect(u.uebersicht()['Noah']).toEqual([5, 96, 99, 99]);
    // Mia: 115 + 117 + 110 = 342 → 1:54
    expect(u.uebersicht()['Mia']).toEqual([3, 110, 114, 110]);
    expect(u.uebersicht()['Lina']).toEqual([0, null, null, null]);
  });

  it('je Durchgang: nur die Zeiten dieses Durchgangs', () => {
    const u = vorlage();
    expect(u.uebersicht(0)['Noah']).toEqual([3, 98, 100, 101]);
    expect(u.uebersicht(1)['Noah']).toEqual([2, 96, 98, 99]);
    expect(u.uebersicht(1)['Mia']).toEqual([1, 110, 110, 110]);
  });

  it('der Durchschnitt wird auf ganze Sekunden gerundet', () => {
    const u = uhr();
    u.start();
    u.tipp('Mia', '1:00'); u.tipp('Mia', '2:01'); // 60 und 61 → 60,5 → 1:01
    expect(u.uebersicht()['Mia']).toEqual([2, 60, 61, 61]);
  });

  it('keine Plätze: Die Reihenfolge ist die der Startnummern, niemand hat einen Platz oder einen Rückstand', () => {
    const u = vorlage();
    const W = wertung(u.rennen);
    expect(W.zeilen.map(r => r.teilnehmer.name)).toEqual(FELD);
    expect(W.zeilen.every(r => r.platz === null && r.rueckstand === 0 && r.status === 'gewertet')).toBe(true);
    expect(u.reihenfolge(null, 'nummer')).toEqual(FELD);
  });

  it('auf Wunsch nach Bestzeit sortiert: schnellste zuerst, ohne Zeit am Ende, bei gleicher Bestzeit die Startnummer', () => {
    const u = vorlage();
    u.tipp('Ella', '11:50'); // 1:50 wie Mias Bestzeit
    u.tipp('Paul', '11:40');
    expect(u.reihenfolge(null, 'beste')).toEqual(['Noah', 'Paul', 'Mia', 'Ella', 'Lina', 'Finn']);
    // je Durchgang gilt die Bestzeit dieses Durchgangs
    expect(u.reihenfolge(0, 'beste')).toEqual(['Noah', 'Mia', 'Lina', 'Paul', 'Ella', 'Finn']);
    // Plätze gibt es auch dann nicht
    expect(wertung(u.rennen).zeilen.every(r => r.platz === null)).toBe(true);
  });

  it('die Wertung nennt Zahl, Summe und Bestzeit über alles', () => {
    const u = vorlage();
    expect(u.zeile('Noah')).toMatchObject({ runden: 5, gesamt: 494, beste: 96 });
    expect(u.zeile('Lina')).toMatchObject({ runden: 0, gesamt: 0, beste: null });
  });
});

describe('Stoppuhr: Korrekturen', () => {
  it('eine Zeit ändern: Die späteren Zeiten desselben Durchgangs behalten ihre Rundenzeit, der andere Durchgang bleibt unberührt', () => {
    const u = vorlage();
    expect(u.korrektur('Noah', 1, 95).ok).toBe(true); // D1 · Runde 2: 1:40 → 1:35
    expect(u.zeiten('Noah')).toEqual([[1, 98], [1, 95], [1, 101], [2, 96], [2, 99]]);
    expect(u.korrektur('Noah', 3, 100).ok).toBe(true); // D2 · Runde 1: 1:36 → 1:40
    expect(u.zeiten('Noah')).toEqual([[1, 98], [1, 95], [1, 101], [2, 100], [2, 99]]);
  });

  it('eine Zeit ändern: Sie kann nicht über den Start des nächsten Durchgangs hinausreichen', () => {
    const u = vorlage(); // Durchgang 2 beginnt bei 10:00, Noahs zweite Zeit steht bei 3:18
    expect(u.korrektur('Noah', 2, 402)).toMatchObject({ ok: false, grund: 'ungueltige-zeit' }); // 3:18 + 6:42 = 10:00
    expect(u.korrektur('Noah', 1, 500)).toMatchObject({ ok: false, grund: 'ungueltige-zeit' }); // schöbe die dritte Zeit hinaus
    expect(u.korrektur('Noah', 2, 0)).toMatchObject({ ok: false, grund: 'ungueltige-zeit' });
    expect(u.zeiten('Noah')).toEqual([[1, 98], [1, 100], [1, 101], [2, 96], [2, 99]]);
  });

  it('eine Zeit löschen: Die Runde davor und die danach werden zu einer – innerhalb des Durchgangs', () => {
    const u = vorlage();
    expect(u.korrektur('Noah', 1, null).ok).toBe(true);
    expect(u.zeiten('Noah')).toEqual([[1, 98], [1, 201], [2, 96], [2, 99]]);
    // die erste Zeit eines Durchgangs löschen: Die nächste zählt dann ab dem Start des Durchgangs
    expect(u.korrektur('Noah', 2, null).ok).toBe(true);
    expect(u.zeiten('Noah')).toEqual([[1, 98], [1, 201], [2, 195]]);
  });

  it('eine Zeit nachtragen: ohne Angabe am Ende des laufenden Durchgangs', () => {
    const u = vorlage();
    expect(u.korrektur('Noah', 5, 97).ok).toBe(true);
    expect(u.zeiten('Noah')).toEqual([[1, 98], [1, 100], [1, 101], [2, 96], [2, 99], [2, 97]]);
    // wer im laufenden Durchgang noch keine Zeit hat: Die nachgetragene zählt ab dessen Start
    expect(u.korrektur('Lina', 0, 120).ok).toBe(true);
    expect(u.zeiten('Lina')).toEqual([[2, 120]]);
  });

  it('eine Zeit nachtragen: auf Wunsch am Ende eines früheren Durchgangs', () => {
    const u = vorlage();
    expect(u.korrektur('Noah', 5, 102, 0).ok).toBe(true);
    expect(u.zeiten('Noah')).toEqual([[1, 98], [1, 100], [1, 101], [1, 102], [2, 96], [2, 99]]);
    expect(u.korrektur('Lina', 0, 130, 0).ok).toBe(true);
    expect(u.zeiten('Lina')).toEqual([[1, 130]]);
    // sie muss in den Durchgang passen, und den Durchgang muss es geben
    expect(u.korrektur('Lina', 1, 600, 0)).toMatchObject({ ok: false, grund: 'ungueltige-zeit' });
    expect(u.korrektur('Lina', 1, 60, 5)).toMatchObject({ ok: false, grund: 'keine-runde' });
  });

  it('die letzte Erfassung zurücknehmen', () => {
    const u = vorlage();
    expect(u.run({ art: 'zurueck', teilnehmer: u.id('Noah'), zeit: t('13:20') }).ok).toBe(true);
    expect(u.zeiten('Noah')).toEqual([[1, 98], [1, 100], [1, 101], [2, 96]]);
    expect(u.run({ art: 'letzte-zurueck', zeit: t('13:21') })).toMatchObject({ ok: true, teilnehmer: u.id('Mia') });
    expect(u.zeiten('Mia')).toEqual([[1, 115], [1, 117]]);
  });

  it('umbuchen: Die Zeit gehört der anderen Person, im selben Durchgang und mit demselben Zeitpunkt', () => {
    const u = vorlage();
    // Noahs erste Zeit im zweiten Durchgang (11:36) war in Wahrheit Lina
    expect(u.run({ art: 'umbuchen', von: u.id('Noah'), nach: u.id('Lina'), runde: 3, zeit: t('14:00') }).ok).toBe(true);
    expect(u.zeiten('Lina')).toEqual([[2, 96]]);
    // Noahs verbliebene Zeit im zweiten Durchgang zählt jetzt ab dessen Start
    expect(u.zeiten('Noah')).toEqual([[1, 98], [1, 100], [1, 101], [2, 195]]);
    expect(erfassungsverlauf(u.rennen).find(e => e.umgebuchtVon)).toMatchObject({ teilnehmer: u.id('Lina'), umgebuchtVon: u.id('Noah') });
  });

  it('niemand gibt auf: „aufgegeben“ gibt es in der Stoppuhr nicht', () => {
    const u = vorlage();
    expect(u.run({ art: 'raus', teilnehmer: u.id('Mia'), an: true, zeit: t('14:00') })).toMatchObject({ ok: false, grund: 'falsches-format' });
  });
});

describe('Stoppuhr: Nachmelden und Beenden', () => {
  it('nachmelden geht jederzeit; die Person zählt ab dem laufenden Durchgang', () => {
    const u = vorlage();
    expect(nachmeldenMoeglich(u.rennen)).toEqual({ ok: true });
    const a = nachmelden(u.rennen, { id: 'T7', name: 'Jona', startnummer: '7', kind: false }, t('14:00'), () => 'N1');
    expect(a.ok).toBe(true);
    const r = ausfuehren(a.rennen, { art: 'erfassung', teilnehmer: 'T7', zeit: t('15:00'), quelle: 'tippen' }, () => 'N2');
    expect(r).toMatchObject({ ok: true, sek: 300 });
    expect(wertung(r.rennen).zeilen.find(z => z.teilnehmer.name === 'Jona')!.abschnitte.map(x => x!.durchgang)).toEqual([1]);
  });

  it('beendet wird von Hand; danach zählt nichts mehr', () => {
    const u = vorlage();
    expect(u.run({ art: 'ende', nichtAngetreten: true, zeit: t('20:00') }).ok).toBe(true);
    expect(u.st().phase).toBe('beendet');
    expect(u.tipp('Mia', '20:10')).toMatchObject({ ok: false, grund: 'beendet' });
    expect(u.run({ art: 'ende', zeit: t('20:20') })).toMatchObject({ ok: false, grund: 'beendet' });
  });

  it('niemand gilt als „nicht angetreten“: Wer keine Zeit hat, steht mit null Zeiten in der Übersicht', () => {
    const u = vorlage();
    expect(ohneErfassung(u.rennen)).toEqual([]);
    u.run({ art: 'ende', nichtAngetreten: true, zeit: t('20:00') });
    expect(zustand(u.rennen).dns).toEqual({});
    expect(wertung(u.rennen).zeilen.map(r => r.status)).toEqual(Array(6).fill('gewertet'));
    expect(u.uebersicht()['Finn']).toEqual([0, null, null, null]);
  });

  it('nach dem Beenden lassen sich Zeiten noch korrigieren', () => {
    const u = vorlage();
    u.run({ art: 'ende', nichtAngetreten: true, zeit: t('20:00') });
    expect(u.korrektur('Noah', 4, 95).ok).toBe(true);
    expect(u.uebersicht()['Noah']).toEqual([5, 95, 98, 95]);
  });

  it('der Stand entsteht allein aus dem Protokoll: neu geladen ist er derselbe', () => {
    const u = vorlage();
    u.korrektur('Noah', 1, 95);
    u.korrektur('Lina', 0, 130, 0);
    u.durchgang('20:00');
    u.tipp('Ella', '21:10');
    const neu = u.neuGeladen();
    expect(wertung(neu)).toEqual(wertung(u.rennen));
    expect(status(neu)).toEqual(status(u.rennen));
    expect(status(neu).durchgaenge).toHaveLength(3);
  });
});
