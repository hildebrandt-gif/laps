/*
  Wellenstart und Einzelstart (Teilpaket 3.4b) im Speicher: Startart in den Regeln des Laufs, Welle an der Teilnahme,
  Starts im Protokoll, Sperren nach dem Start, Sicherung mit Prüfung. Vorhandene Events bleiben unverändert lesbar.
  Der Speicher läuft im Test in einer nachgebildeten Browser-Datenbank.
*/
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { alsRennen, oeffneSpeicher, pruefeEventDaten, pruefeSicherung, SpeicherProblem } from '../../app/src/daten';
import type { Speicher } from '../../app/src/daten';
import { startartVon, startzeitVon, status, welleDer, wertung } from '../../app/src/rennlogik';
import type { FormatId, Regeln } from '../../app/src/rennlogik';
import { T0, t } from '../hilfen/zeit.js';

let nr = 0;
let sp: Speicher;
beforeEach(async () => { sp = await oeffneSpeicher('laps-startarten-' + ++nr); });
afterEach(() => sp.schliessen());

const daten = async (id: string) => { const g = await sp.laden(id); if (!g.ok) throw new Error(g.befunde.join()); return g.daten; };
const problem = async (p: Promise<unknown>) => { try { await p; } catch (e) { return e instanceof SpeicherProblem ? e.grund : String(e); } return 'kein Fehler'; };

/** Ein Lauf mit vier erfundenen Personen: Anna und Ben in Welle 1 (Ben ohne Angabe), Cleo und Dana in Welle 2. */
async function lauf(regeln: Partial<Regeln> = { startart: 'wellen' }, format: FormatId = 'klassisch') {
  const { event } = await sp.eventAnlegen({ name: 'Wellenlauf', format }, T0 - 86400000);
  await sp.regelnAendern(event.id, { rundenKm: 5, nachfrage: false, scansperre: false, ...regeln });
  const a = await sp.teilnehmerHinzufuegen(event.id, { vorname: 'Anna', welle: 1 });
  const b = await sp.teilnehmerHinzufuegen(event.id, { vorname: 'Ben' });
  const c = await sp.teilnehmerHinzufuegen(event.id, { vorname: 'Cleo', welle: 2 });
  const d = await sp.teilnehmerHinzufuegen(event.id, { vorname: 'Dana', welle: 2 });
  return { id: event.id, a, b, c, d };
}

describe('Startarten im Speicher: anlegen', () => {
  it('ein neues Event startet gemeinsam; die Startart steht erst nach der Wahl in den Regeln', async () => {
    const { event } = await sp.eventAnlegen({ name: 'Lauf' }, T0);
    const d = await daten(event.id);
    expect(d.lauf.regeln).not.toHaveProperty('startart');
    expect(startartVon(d.lauf.regeln)).toBe('gemeinsam');
    await sp.regelnAendern(event.id, { startart: 'wellen', startAuto: true, startAbstandSek: 300 });
    expect((await daten(event.id)).lauf.regeln).toMatchObject({ startart: 'wellen', startAuto: true, startAbstandSek: 300 });
  });
  it('unsinnige Angaben werden nicht gespeichert', async () => {
    const { event } = await sp.eventAnlegen({ name: 'Lauf' }, T0);
    expect(await problem(sp.regelnAendern(event.id, { startart: 'gruppen' as never }))).toBe('ungueltig');
    expect(await problem(sp.regelnAendern(event.id, { startAbstandSek: 0 }))).toBe('ungueltig');
    expect(await problem(sp.regelnAendern(event.id, { startAbstandSek: 7200 }))).toBe('ungueltig');
    expect(await problem(sp.teilnehmerHinzufuegen(event.id, { vorname: 'Anna', welle: 0 }))).toBe('ungueltig');
    expect(await problem(sp.teilnehmerHinzufuegen(event.id, { vorname: 'Anna', welle: 21 }))).toBe('ungueltig');
  });
  it('die Welle steht an der Teilnahme; ohne Angabe gibt es das Feld nicht (gilt als Welle 1)', async () => {
    const { id, b, c } = await lauf();
    expect((await daten(id)).teilnahmen.map(x => [x.vorname, x.welle])).toEqual([['Anna', 1], ['Ben', undefined], ['Cleo', 2], ['Dana', 2]]);
    expect((await daten(id)).teilnahmen[1]).not.toHaveProperty('welle');
    await sp.welleSetzen(b.id, 3);
    await sp.welleSetzen(c.id, null);
    const r = alsRennen(await daten(id));
    expect(r.teilnehmer.map(p => welleDer(r, p.id))).toEqual([1, 3, 1, 2]);
  });
  it('bei „Alle gemeinsam“ und beim Einzelstart bleibt die Welle gespeichert, zählt aber nicht', async () => {
    const { id } = await lauf({ startart: 'einzeln' });
    expect(alsRennen(await daten(id)).teilnehmer.every(p => p.welle === undefined)).toBe(true);
    expect((await daten(id)).teilnahmen[2]!.welle).toBe(2);
    await sp.regelnAendern(id, { startart: 'wellen' });
    expect(alsRennen(await daten(id)).teilnehmer.map(p => p.welle)).toEqual([1, undefined, 2, 2]);
  });
});

describe('Startarten im Speicher: im Rennen', () => {
  it('jeder Start steht mit Zeitpunkt, Quelle und Kennung im Protokoll; der Stand übersteht das Neuladen', async () => {
    const { id, a, c } = await lauf();
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    await sp.eingabe(id, { art: 'start', welle: 2, zeit: t('5:00') });
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: c.id, quelle: 'tippen', zeit: t('30:00') });
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: a.id, quelle: 'tippen', zeit: t('26:00') });
    const d = await daten(id);
    expect(d.protokoll.filter(e => e.art === 'start').map(e => [e.art === 'start' && e.welle, e.zeit, e.quelle, typeof e.id])).toEqual([[1, T0, 'rennleitung', 'string'], [2, t('5:00'), 'rennleitung', 'string']]);
    const r = alsRennen(d);
    expect(startzeitVon(r, c.id)).toBe(t('5:00'));
    expect(wertung(r).zeilen.slice(0, 2).map(z => [z.teilnehmer.name, z.platz, z.gesamt, z.welle])).toEqual([['Cleo', 1, 1500, 2], ['Anna', 2, 1560, 1]]);
  });
  it('nach dem Start sind Startart und Welle an der Teilnahme gesperrt; umgesetzt wird über das Protokoll', async () => {
    const { id, b, c } = await lauf();
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    expect(await problem(sp.regelnAendern(id, { startart: 'gemeinsam' }))).toBe('schon-gestartet');
    expect(await problem(sp.regelnAendern(id, { startAuto: true }))).toBe('schon-gestartet');
    expect(await problem(sp.welleSetzen(c.id, 1))).toBe('schon-gestartet');
    // andere Regeln bleiben änderbar wie bisher (z. B. der Schalter für die Hinweise)
    await sp.regelnAendern(id, { nachfrage: true });
    // Ben hat den Start von Welle 1 verpasst
    expect((await sp.eingabe(id, { art: 'welle', teilnehmer: b.id, welle: 2, zeit: t('1:00') })).ok).toBe(true);
    const d = await daten(id);
    expect(d.teilnahmen[1]).not.toHaveProperty('welle'); // die Teilnahme bleibt, wie sie beim Start war
    expect(welleDer(alsRennen(d), b.id)).toBe(2);
  });
  it('Einzelstart: Start der Person, Überspringen und Zurücknehmen im Protokoll', async () => {
    const { id, a, b } = await lauf({ startart: 'einzeln' });
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    await sp.eingabe(id, { art: 'ueberspringen', teilnehmer: a.id, zeit: t('0:05') });
    await sp.eingabe(id, { art: 'start', teilnehmer: b.id, quelle: 'scan', zeit: t('0:10') });
    await sp.eingabe(id, { art: 'start-zurueck', teilnehmer: b.id, zeit: t('0:12') });
    await sp.eingabe(id, { art: 'start', teilnehmer: b.id, quelle: 'tippen', zeit: t('0:20') });
    await sp.eingabe(id, { art: 'startzeit', teilnehmer: b.id, neueZeit: t('0:19'), zeit: t('1:00') });
    const r = alsRennen(await daten(id));
    expect(status(r).amStart).toEqual([r.teilnehmer[2]!.id, r.teilnehmer[3]!.id, a.id]);
    expect(startzeitVon(r, b.id)).toBe(t('0:19'));
  });
  it('Nachmeldung mit Welle: Teilnahme und Protokoll-Eintrag gemeinsam gespeichert', async () => {
    const { id } = await lauf();
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    const n = await sp.nachmelden(id, { name: 'Emil', welle: 2 }, t('2:00'));
    expect(n.ok).toBe(true);
    const d = await daten(id);
    expect(d.teilnahmen.at(-1)).toMatchObject({ vorname: 'Emil', welle: 2 });
    const r = alsRennen(d);
    expect(status(r).wellen![1]!.personen).toContain(n.teilnahme!.id);
    expect(startzeitVon(r, n.teilnahme!.id)).toBeNull();
  });
  it('„Event zurücksetzen“ macht Startart und Wellen wieder änderbar', async () => {
    const { id, c } = await lauf();
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    await sp.eventZuruecksetzen(id);
    await sp.welleSetzen(c.id, 1);
    await sp.regelnAendern(id, { startart: 'einzeln' });
    expect(startartVon((await daten(id)).lauf.regeln)).toBe('einzeln');
  });
});

describe('Schätzlauf im Speicher: Prognosen sind ab dem ersten Start des Rennens für alle gesperrt', () => {
  it('Wellen: auch wer noch wartet, kann seine Prognose nicht mehr ändern – nur der Korrekturmodus (Protokoll)', async () => {
    const { id, c } = await lauf({ startart: 'wellen' }, 'schaetzlauf');
    await sp.prognoseSetzen(c.id, 1500); // vor dem Start frei
    await sp.eingabe(id, { art: 'start', zeit: T0 }); // Welle 1 läuft, Cleo (Welle 2) wartet
    expect(startzeitVon(alsRennen(await daten(id)), c.id)).toBeNull();
    expect(await problem(sp.prognoseSetzen(c.id, 1400))).toBe('schon-gestartet');
    expect((await sp.eingabe(id, { art: 'prognose', teilnehmer: c.id, sek: 1450, zeit: t('1:00') })).ok).toBe(true);
    await sp.eingabe(id, { art: 'start', welle: 2, zeit: t('5:00') });
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: c.id, quelle: 'tippen', zeit: t('29:20') });
    expect(wertung(alsRennen(await daten(id))).zeilen[0]).toMatchObject({ prognose: 1450, abweichung: 10, platz: 1 });
  });
  it('Einzelstart: gesperrt, sobald das Rennen eröffnet ist; auch die gemeinsame Zielzeit', async () => {
    const { id, a } = await lauf({ startart: 'einzeln', schaetzung: 'gemeinsam', zielzeitSek: 1500 }, 'schaetzlauf');
    await sp.eingabe(id, { art: 'start', zeit: T0 }); // eröffnet, noch läuft niemand
    expect(await problem(sp.prognoseSetzen(a.id, 1400))).toBe('schon-gestartet');
    expect(status(alsRennen(await daten(id))).phase).toBe('laeuft');
    expect((await sp.eingabe(id, { art: 'zielzeit', sek: 1560, zeit: t('0:30') })).ok).toBe(true);
  });
  it('eine Nachmeldung nach dem ersten Start bringt keine Prognose mehr mit', async () => {
    const { id } = await lauf({ startart: 'wellen' }, 'schaetzlauf');
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    const n = await sp.nachmelden(id, { name: 'Emil', welle: 2, prognoseSek: 1500 }, t('2:00'));
    expect(n.teilnahme).not.toHaveProperty('prognoseSek');
  });
});

describe('Startarten: Sicherung und Prüfung', () => {
  it('die Sicherung enthält Startart, Wellen und alle Starts; sie lässt sich prüfen und wieder einlesen', async () => {
    const { id, c } = await lauf({ startart: 'wellen', startAuto: true, startAbstandSek: 120 });
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    await sp.eingabe(id, { art: 'start', welle: 2, zeit: t('2:00'), quelle: 'automatik' });
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: c.id, quelle: 'tippen', zeit: t('27:00') });
    const s = await sp.sicherung(id);
    expect(pruefeSicherung(s)).toEqual([]);
    const andere = await oeffneSpeicher('laps-startarten-ziel-' + nr);
    const neu = await andere.sicherungLaden(JSON.parse(JSON.stringify(s)));
    const g = await andere.laden(neu);
    if (!g.ok) throw new Error(g.befunde.join());
    expect(g.daten.lauf.regeln).toMatchObject({ startart: 'wellen', startAuto: true, startAbstandSek: 120 });
    expect(wertung(alsRennen(g.daten)).zeilen[0]).toMatchObject({ gesamt: 1500, welle: 2 });
    andere.schliessen();
  });
  it('unsinnige Werte in einer Sicherung werden abgelehnt', async () => {
    const { id, c } = await lauf();
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    const d = JSON.parse(JSON.stringify(await daten(id)));
    const mit = (aendere: (x: typeof d) => void) => { const x = JSON.parse(JSON.stringify(d)); aendere(x); return pruefeEventDaten(x); };
    expect(pruefeEventDaten(d)).toEqual([]);
    expect(mit(x => { x.lauf.regeln.startart = 'staffel'; })).toEqual(['regeln']);
    expect(mit(x => { x.lauf.regeln.startAuto = 'ja'; })).toEqual(['regeln']);
    expect(mit(x => { x.lauf.regeln.startAbstandSek = -5; })).toEqual(['regeln']);
    expect(mit(x => { x.teilnahmen[0].welle = 0; })).toEqual(['teilnahmen']);
    expect(mit(x => { x.teilnahmen[0].welle = 'A'; })).toEqual(['teilnahmen']);
    expect(mit(x => { x.protokoll[0].welle = 99; })).toEqual(['protokoll']);
    expect(mit(x => { x.protokoll.push({ id: 'x1', laufId: x.lauf.id, nr: 99, art: 'start', teilnehmer: 'gibt-es-nicht', quelle: 'tippen', zeit: T0 + 1 }); })).toEqual(['verweis']);
    expect(mit(x => { x.protokoll.push({ id: 'x2', laufId: x.lauf.id, nr: 99, art: 'welle', teilnehmer: c.id, welle: 0, quelle: 'rennleitung', zeit: T0 + 1 }); })).toEqual(['protokoll']);
    expect(mit(x => { x.protokoll.push({ id: 'x3', laufId: x.lauf.id, nr: 99, art: 'startzeit', welle: 1, neueZeit: 'früher', quelle: 'rennleitung', zeit: T0 + 1 }); })).toEqual(['protokoll']);
  });
  it('ein Event von vor 3.4b (ohne Startart, ohne Welle) wird unverändert gelesen und startet gemeinsam', async () => {
    const { event } = await sp.eventAnlegen({ name: 'Alt' }, T0 - 1000);
    const a = await sp.teilnehmerHinzufuegen(event.id, { vorname: 'Anna' });
    await sp.eingabe(event.id, { art: 'start', zeit: T0 });
    await sp.eingabe(event.id, { art: 'erfassung', teilnehmer: a.id, quelle: 'tippen', zeit: t('25:00') });
    const d = await daten(event.id);
    expect(d.protokoll[0]).not.toHaveProperty('welle');
    const r = alsRennen(d);
    expect(status(r).wellen).toBeUndefined();
    expect(wertung(r).zeilen[0]).toMatchObject({ gesamt: 1500, platz: 1 });
    expect(wertung(r).zeilen[0]).not.toHaveProperty('welle');
  });
});
