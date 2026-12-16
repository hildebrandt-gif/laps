/*
  Schätzlauf (Teilpaket 3.3) im Speicher: Prognosen an der Teilnahme, nach dem Start gesperrt (Korrektur über das
  Protokoll), der Stand der Auflösung am Lauf – er übersteht Neuladen und Sicherung – und „Meine Events“,
  das vor der Auflösung nichts verrät. Der Speicher läuft im Test in einer nachgebildeten Browser-Datenbank.
*/
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { alsRennen, oeffneSpeicher, pruefeSicherung, SpeicherProblem } from '../../app/src/daten';
import type { Speicher } from '../../app/src/daten';
import { status, wertung } from '../../app/src/rennlogik';
import { T0, t } from '../hilfen/zeit.js';

let nr = 0;
let name = '';
let sp: Speicher;
beforeEach(async () => { name = 'laps-schaetz-' + ++nr; sp = await oeffneSpeicher(name); });
afterEach(() => sp.schliessen());

const daten = async (id: string) => { const g = await sp.laden(id); if (!g.ok) throw new Error(g.befunde.join()); return g.daten; };
const problem = async (p: Promise<unknown>) => { try { await p; } catch (e) { return e instanceof SpeicherProblem ? e.grund : String(e); } return 'kein Fehler'; };
const plaetze = async (id: string) => wertung(alsRennen(await daten(id))).zeilen.map(z => [z.teilnehmer.name, z.platz, z.abweichung ?? null]);

/** Ein Schätzlauf mit drei erfundenen Personen: zwei mit Prognose, eine ohne. */
async function schaetzlauf() {
  const { event } = await sp.eventAnlegen({ name: 'Schätzabend', format: 'schaetzlauf' }, T0 - 86400000);
  const a = await sp.teilnehmerHinzufuegen(event.id, { vorname: 'Anna', prognoseSek: 1500 });
  const b = await sp.teilnehmerHinzufuegen(event.id, { vorname: 'Ben', prognoseSek: 1620 });
  const c = await sp.teilnehmerHinzufuegen(event.id, { vorname: 'Cleo' });
  return { id: event.id, a, b, c };
}
/** gestartet, alle im Ziel: Anna +0:10, Ben −0:30, Cleo ohne Prognose */
async function gelaufen() {
  const r = await schaetzlauf();
  await sp.eingabe(r.id, { art: 'start', zeit: T0 });
  await sp.eingabe(r.id, { art: 'erfassung', teilnehmer: r.a.id, quelle: 'tippen', zeit: t('25:10') });
  await sp.eingabe(r.id, { art: 'erfassung', teilnehmer: r.b.id, quelle: 'tippen', zeit: t('26:30') });
  await sp.eingabe(r.id, { art: 'erfassung', teilnehmer: r.c.id, quelle: 'tippen', zeit: t('28:00') });
  return r;
}

describe('Schätzlauf im Speicher: Prognosen', () => {
  it('die Prognose steht an der Teilnahme; bis zum Start lässt sie sich eintragen, ändern und löschen', async () => {
    const { id, a, c } = await schaetzlauf();
    expect((await daten(id)).teilnahmen.map(x => [x.vorname, x.prognoseSek])).toEqual([['Anna', 1500], ['Ben', 1620], ['Cleo', undefined]]);
    await sp.prognoseSetzen(c.id, 1740);
    await sp.prognoseSetzen(a.id, null);
    expect((await daten(id)).teilnahmen.map(x => [x.vorname, x.prognoseSek])).toEqual([['Anna', undefined], ['Ben', 1620], ['Cleo', 1740]]);
    // ohne Prognose gibt es das Feld nicht – auch nicht als leeren Wert
    expect((await daten(id)).teilnahmen[0]).not.toHaveProperty('prognoseSek');
  });

  it('ab dem Start ist die Prognose an der Teilnahme gesperrt; Tippfehler korrigiert das Protokoll (Korrekturmodus)', async () => {
    const { id, a, b, c } = await gelaufen();
    expect(await problem(sp.prognoseSetzen(a.id, 1400))).toBe('schon-gestartet');
    expect(await plaetze(id)).toEqual([['Anna', 1, 10], ['Ben', 2, -30], ['Cleo', null, null]]);
    // Bens Prognose war ein Tippfehler, Cleo bekommt ihre nachgetragen
    await sp.eingabe(id, { art: 'prognose', teilnehmer: b.id, sek: 1590, zeit: t('40:00') });
    await sp.eingabe(id, { art: 'prognose', teilnehmer: c.id, sek: 1685, zeit: t('40:10') });
    expect(await plaetze(id)).toEqual([['Ben', 1, 0], ['Cleo', 2, -5], ['Anna', 3, 10]]);
    // die Teilnahme bleibt, wie sie beim Start war: Die Korrektur steht als Eintrag im Protokoll
    const d = await daten(id);
    expect(d.teilnahmen.map(x => x.prognoseSek)).toEqual([1500, 1620, undefined]);
    expect(d.protokoll.filter(e => e.art === 'prognose').map(e => [e.teilnehmer, e.sek])).toEqual([[b.id, 1590], [c.id, 1685]]);
  });

  it('Nachmeldung vor dem Start nimmt die Prognose mit; nach dem Start läuft die Person außer Wertung, bis eine nachgetragen wird', async () => {
    const { id } = await schaetzlauf();
    const vorher = await sp.nachmelden(id, { name: 'Dana', prognoseSek: 1560 }, T0 - 1000);
    expect(vorher.teilnahme).toMatchObject({ vorname: 'Dana', prognoseSek: 1560 });
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    const spaet = await sp.nachmelden(id, { name: 'Emil' }, t('2:00'));
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: spaet.teilnahme!.id, quelle: 'tippen', zeit: t('27:00') });
    const emil = async () => wertung(alsRennen(await daten(id))).zeilen.find(z => z.teilnehmer.name === 'Emil')!;
    expect(await emil()).toMatchObject({ platz: null, status: 'ausser-wertung', gesamt: 1620 });
    await sp.eingabe(id, { art: 'prognose', teilnehmer: spaet.teilnahme!.id, sek: 1600, zeit: t('30:00') });
    expect(await emil()).toMatchObject({ platz: 1, abweichung: 20 });
  });

  it('„Gleiche Zielzeit für alle“: wer nach dem Start nachgemeldet wird, wird normal gewertet – Zeit ab dem gemeinsamen Start', async () => {
    const { event } = await sp.eventAnlegen({ name: 'Zielzeit', format: 'schaetzlauf' }, T0 - 1000);
    await sp.regelnAendern(event.id, { schaetzung: 'gemeinsam', zielzeitSek: 1620 });
    const a = await sp.teilnehmerHinzufuegen(event.id, { vorname: 'Anna' });
    await sp.eingabe(event.id, { art: 'start', zeit: T0 });
    const spaet = await sp.nachmelden(event.id, { name: 'Ben' }, t('3:00'));
    await sp.eingabe(event.id, { art: 'erfassung', teilnehmer: a.id, quelle: 'tippen', zeit: t('26:00') });
    await sp.eingabe(event.id, { art: 'erfassung', teilnehmer: spaet.teilnahme!.id, quelle: 'tippen', zeit: t('27:20') });
    expect(await plaetze(event.id)).toEqual([['Ben', 1, 20], ['Anna', 2, -60]]);
  });
});

describe('Schätzlauf im Speicher: Stand der Auflösung', () => {
  it('Neu laden während der Auflösung: Es geht beim selben Platz weiter – nicht von vorn und nicht alles aufgedeckt', async () => {
    const { id } = await gelaufen();
    expect((await daten(id)).lauf.aufloesung).toBeUndefined();
    await sp.aufloesungSetzen(id, 3); // „Auflösung starten“: hinter dem letzten Platz
    await sp.aufloesungSetzen(id, 2); // Platz 2 ist aufgedeckt, Platz 1 noch nicht
    sp.schliessen();
    sp = await oeffneSpeicher(name); // App geschlossen und wieder geöffnet
    const d = await daten(id);
    expect(d.lauf.aufloesung).toEqual({ bisPlatz: 2 });
    expect(status(alsRennen(d)).phase).toBe('beendet');
    // „Meine Events“ verrät weiter nichts
    expect((await sp.uebersicht())[0]).toMatchObject({ stand: 'abgeschlossen', verdeckt: true });
    expect((await sp.uebersicht())[0]).not.toHaveProperty('sieg');
  });

  it('„Meine Events“ zeigt den Sieg erst, wenn die Auflösung ganz gezeigt wurde', async () => {
    const { id } = await gelaufen();
    expect((await sp.uebersicht())[0]).toMatchObject({ stand: 'abgeschlossen', verdeckt: true });
    await sp.aufloesungSetzen(id, 1);
    const u = (await sp.uebersicht())[0]!;
    expect(u).not.toHaveProperty('verdeckt');
    expect(u.sieg).toMatchObject({ namen: ['Anna'], abweichung: 10 });
  });

  it('der Stand gehört zur Sicherung; ein unsinniger Wert wird beim Prüfen bemerkt', async () => {
    const { id } = await gelaufen();
    await sp.aufloesungSetzen(id, 2);
    const s = await sp.sicherung(id);
    expect(pruefeSicherung(s)).toEqual([]);
    expect(s.lauf.aufloesung).toEqual({ bisPlatz: 2 });
    expect(s.teilnahmen.map(x => x.prognoseSek)).toEqual([1500, 1620, undefined]);
    expect(pruefeSicherung({ ...s, lauf: { ...s.lauf, aufloesung: { bisPlatz: 0 } } } as never)).toContain('lauf');
    const anderes = await oeffneSpeicher(name + '-b');
    const neueId = await anderes.sicherungLaden(s);
    const g = await anderes.laden(neueId);
    expect(g.ok && g.daten.lauf.aufloesung).toEqual({ bisPlatz: 2 });
    anderes.schliessen();
  });

  it('„Zurück auf Anfang“ und das Zurücksetzen des Events löschen den Stand', async () => {
    const { id } = await gelaufen();
    await sp.aufloesungSetzen(id, 1);
    await sp.aufloesungSetzen(id, null);
    expect((await daten(id)).lauf).not.toHaveProperty('aufloesung');
    await sp.aufloesungSetzen(id, 2);
    await sp.eventZuruecksetzen(id);
    const d = await daten(id);
    expect(d.lauf).not.toHaveProperty('aufloesung');
    expect(status(alsRennen(d)).phase).toBe('bereit');
    // die Prognosen bleiben beim Zurücksetzen erhalten, wie die Teilnehmer
    expect(d.teilnahmen.map(x => x.prognoseSek)).toEqual([1500, 1620, undefined]);
  });
});
