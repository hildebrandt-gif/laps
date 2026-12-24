/*
  Spendenlauf (Teilpaket 3.4) im Speicher: Sponsoren an der Teilnahme (nie gesperrt, ohne Kontaktdaten), der
  Spendenlink am Event, beides in der Sicherung; „Meine Events“ zeigt die Spendensumme statt eines Siegers; wer
  einen Namen entfernt oder eine Person anonymisiert, entfernt auch die Namen ihrer Sponsoren – die Beträge bleiben.
  Der Speicher läuft im Test in einer nachgebildeten Browser-Datenbank. Alle Namen sind erfunden.
*/
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { alsRennen, oeffneSpeicher, pruefeSicherung, SpeicherProblem } from '../../app/src/daten';
import type { Speicher } from '../../app/src/daten';
import { spendenstand, status, wertung } from '../../app/src/rennlogik';
import { T0 } from '../hilfen/zeit.js';

let nr = 0;
let name = '';
let sp: Speicher;
beforeEach(async () => { name = 'laps-spende-' + ++nr; sp = await oeffneSpeicher(name); });
afterEach(() => sp.schliessen());

const daten = async (id: string) => { const g = await sp.laden(id); if (!g.ok) throw new Error(g.befunde.join()); return g.daten; };
const problem = async (p: Promise<unknown>) => { try { await p; } catch (e) { return e instanceof SpeicherProblem ? e.grund : String(e); } return 'kein Fehler'; };
const stand = async (id: string) => spendenstand(wertung(alsRennen(await daten(id))).zeilen);
const sponsorenVon = async (id: string, teilnahmeId: string) => (await daten(id)).teilnahmen.find(t => t.id === teilnahmeId)!.sponsoren ?? [];

/** Ein Spendenlauf mit drei erfundenen Personen: 400 m, 30 Minuten, Ziel 50 €. */
async function spendenlauf() {
  const { event } = await sp.eventAnlegen({ name: 'Spendenrunde', format: 'spendenlauf' }, T0 - 86_400_000);
  await sp.regelnAendern(event.id, { rundenKm: 0.4, dauerSek: 1800, spendenzielCent: 5000 });
  const a = await sp.teilnehmerHinzufuegen(event.id, { vorname: 'Anna' });
  const b = await sp.teilnehmerHinzufuegen(event.id, { vorname: 'Ben' });
  const c = await sp.teilnehmerHinzufuegen(event.id, { vorname: 'Cleo' });
  await sp.sponsorenSetzen(a.id, [{ name: 'Eltern', art: 'runde', cent: 100 }, { name: 'Tante Ida', art: 'fest', cent: 1000 }]);
  await sp.sponsorenSetzen(b.id, [{ name: '', art: 'runde', cent: 200, hoechstCent: 500 }]);
  return { id: event.id, a, b, c };
}
/** gestartet; Anna läuft 4 Runden, Ben 3, Cleo 2 */
async function gelaufen() {
  const r = await spendenlauf();
  await sp.eingabe(r.id, { art: 'start', zeit: T0 });
  let zeit = T0;
  for (const [p, n] of [[r.a, 4], [r.b, 3], [r.c, 2]] as const) for (let i = 0; i < n; i++) expect((await sp.eingabe(r.id, { art: 'erfassung', teilnehmer: p.id, quelle: 'tippen', zeit: (zeit += 60_000) })).ok).toBe(true);
  return r;
}

describe('Spendenlauf: Sponsoren speichern', () => {
  it('Sponsoren stehen an der Teilnahme: Name (freiwillig), Art, Betrag, Höchstbetrag – sonst nichts', async () => {
    const r = await spendenlauf();
    const anna = await sponsorenVon(r.id, r.a.id);
    expect(anna.map(({ id: _id, ...rest }) => rest)).toEqual([{ name: 'Eltern', art: 'runde', cent: 100 }, { name: 'Tante Ida', art: 'fest', cent: 1000 }]);
    expect(anna.every(s => typeof s.id === 'string' && s.id.length > 0)).toBe(true);
    expect((await sponsorenVon(r.id, r.b.id)).map(({ id: _id, ...rest }) => rest)).toEqual([{ name: '', art: 'runde', cent: 200, hoechstCent: 500 }]);
    expect((await daten(r.id)).teilnahmen.find(t => t.id === r.c.id)).not.toHaveProperty('sponsoren');
    // keine Kontaktdaten: Ein Sponsor hat genau diese Felder
    for (const s of [...anna, ...(await sponsorenVon(r.id, r.b.id))]) expect(Object.keys(s).filter(k => !['id', 'name', 'art', 'cent', 'hoechstCent'].includes(k))).toEqual([]);
  });

  it('Zeilen ohne Betrag fallen weg; der Höchstbetrag gilt nur bei „pro Runde“; der Name ist auf 40 Zeichen begrenzt', async () => {
    const r = await spendenlauf();
    await sp.sponsorenSetzen(r.c.id, [{ name: 'leer', art: 'runde', cent: 0 }, { name: 'Onkel', art: 'fest', cent: 500, hoechstCent: 900 }, { name: 'x'.repeat(60), art: 'runde', cent: 50 }]);
    const cleo = await sponsorenVon(r.id, r.c.id);
    expect(cleo.map(({ id: _id, ...rest }) => rest)).toEqual([{ name: 'Onkel', art: 'fest', cent: 500 }, { name: 'x'.repeat(40), art: 'runde', cent: 50 }]);
    await sp.sponsorenSetzen(r.c.id, []);
    expect((await daten(r.id)).teilnahmen.find(t => t.id === r.c.id)).not.toHaveProperty('sponsoren');
  });

  it('gespeichert werden nur ganze Cent bis höchstens 9.999,99 €; negative Beträge fallen weg', async () => {
    const r = await spendenlauf();
    await sp.sponsorenSetzen(r.c.id, [{ name: 'Onkel', art: 'runde', cent: 12.4 }, { name: 'Firma', art: 'fest', cent: 99_999_999 }, { name: 'Minus', art: 'fest', cent: -500 }]);
    expect((await sponsorenVon(r.id, r.c.id)).map(s => [s.name, s.cent])).toEqual([['Onkel', 12], ['Firma', 999_999]]);
    expect(await problem(sp.sponsorenSetzen('gibt-es-nicht', []))).toBe('nicht-gefunden');
  });

  it('Sponsoren sind nie gesperrt: eintragen und ändern geht vor, während und nach dem Lauf – die Summe rechnet sofort neu', async () => {
    const r = await gelaufen();
    // Anna 4 × 1,00 + 10,00 fest = 14,00; Ben 3 × 2,00, höchstens 5,00
    expect([(await stand(r.id)).cent, (await stand(r.id)).runden, (await stand(r.id)).sponsoren]).toEqual([1900, 9, 3]);
    await sp.sponsorenSetzen(r.c.id, [{ name: 'Nachbar', art: 'runde', cent: 150 }]); // während des Laufs
    expect((await stand(r.id)).cent).toBe(2200);
    await sp.eingabe(r.id, { art: 'ende', nichtAngetreten: true, zeit: T0 + 31 * 60_000 });
    expect(status(alsRennen(await daten(r.id))).phase).toBe('beendet');
    const anna = await sponsorenVon(r.id, r.a.id);
    await sp.sponsorenSetzen(r.a.id, [...anna, { name: 'Verein', art: 'fest', cent: 2500 }]); // nach dem Lauf
    expect([(await stand(r.id)).cent, (await stand(r.id)).sponsoren]).toEqual([4700, 5]);
    // die Kennungen der vorhandenen Sponsoren bleiben
    expect((await sponsorenVon(r.id, r.a.id)).slice(0, 2).map(s => s.id)).toEqual(anna.map(s => s.id));
  });

  it('in einem anderen Format zählen Sponsoren nicht – sie bleiben aber gespeichert, falls das Format zurückwechselt', async () => {
    const r = await spendenlauf();
    await sp.formatWechseln(r.id, 'klassisch');
    expect(alsRennen(await daten(r.id)).teilnehmer.every(p => !p.sponsoren)).toBe(true);
    await sp.formatWechseln(r.id, 'spendenlauf');
    expect(alsRennen(await daten(r.id)).teilnehmer.find(p => p.id === r.a.id)!.sponsoren).toHaveLength(2);
  });
});

describe('Spendenlauf: Datenschutz', () => {
  it('Name entfernen: Die Namen der Sponsoren gehen mit, Beträge und Runden bleiben', async () => {
    const r = await gelaufen();
    await sp.nameEntfernen(r.a.id);
    const anna = await sponsorenVon(r.id, r.a.id);
    expect(anna.map(s => [s.name, s.art, s.cent])).toEqual([['', 'runde', 100], ['', 'fest', 1000]]);
    expect((await stand(r.id)).cent).toBe(1900);
    expect(JSON.stringify(await sp.sicherung(r.id))).not.toMatch(/Anna|Eltern|Tante Ida/);
  });

  it('Person anonymisieren: auch dann verschwinden die Namen ihrer Sponsoren', async () => {
    const r = await gelaufen();
    const personId = (await daten(r.id)).teilnahmen.find(t => t.id === r.a.id)!.personId;
    await sp.personAnonymisieren(personId);
    expect((await sponsorenVon(r.id, r.a.id)).map(s => s.name)).toEqual(['', '']);
    expect((await stand(r.id)).cent).toBe(1900);
  });

  it('vor dem Start entfernt: Mit der Teilnahme sind auch die Sponsoren weg', async () => {
    const r = await spendenlauf();
    await sp.teilnehmerEntfernen(r.a.id);
    expect(JSON.stringify(await sp.sicherung(r.id))).not.toMatch(/Eltern|Tante Ida/);
  });
});

describe('Spendenlauf: Spendenlink', () => {
  it('freiwillig; muss mit „https“ beginnen; leer entfernt ihn wieder', async () => {
    const r = await spendenlauf();
    expect((await daten(r.id)).event).not.toHaveProperty('spendenlink');
    await sp.eventAendern(r.id, { spendenlink: '  https://spenden.example/runde  ' });
    expect((await daten(r.id)).event.spendenlink).toBe('https://spenden.example/runde');
    for (const falsch of ['http://spenden.example/runde', 'spenden.example', 'https://ohne punkt', 'javascript:alert(1)', 'https://spenden.example/' + 'a'.repeat(300)]) {
      expect(await problem(sp.eventAendern(r.id, { spendenlink: falsch })), falsch).toBe('link-ungueltig');
    }
    expect((await daten(r.id)).event.spendenlink).toBe('https://spenden.example/runde');
    await sp.eventAendern(r.id, { spendenlink: '' });
    expect((await daten(r.id)).event).not.toHaveProperty('spendenlink');
  });

  it('der Link lässt sich auch nach dem Lauf eintragen', async () => {
    const r = await gelaufen();
    await sp.eingabe(r.id, { art: 'ende', nichtAngetreten: true, zeit: T0 + 31 * 60_000 });
    await sp.eventAendern(r.id, { spendenlink: 'https://spenden.example/danach' });
    expect((await daten(r.id)).event.spendenlink).toBe('https://spenden.example/danach');
  });
});

describe('Spendenlauf: Sicherung und „Meine Events“', () => {
  it('die Sicherung enthält Sponsoren, Spendenziel und Spendenlink; nach dem Laden stimmt die Summe wieder', async () => {
    const r = await gelaufen();
    await sp.eventAendern(r.id, { spendenlink: 'https://spenden.example/runde' });
    const datei = JSON.parse(JSON.stringify(await sp.sicherung(r.id)));
    expect(pruefeSicherung(datei)).toEqual([]);
    sp.schliessen();
    sp = await oeffneSpeicher(name + '-neu');
    const id = await sp.sicherungLaden(datei);
    const d = await daten(id);
    expect([d.event.spendenlink, d.lauf.regeln.spendenzielCent, d.lauf.regeln.format]).toEqual(['https://spenden.example/runde', 5000, 'spendenlauf']);
    expect([(await stand(id)).cent, (await stand(id)).runden, (await stand(id)).sponsoren]).toEqual([1900, 9, 3]);
  });

  it('eine Sicherung mit beschädigten Sponsoren oder einem Link ohne „https“ wird abgelehnt', async () => {
    const r = await gelaufen();
    const gut = JSON.parse(JSON.stringify(await sp.sicherung(r.id)));
    const kaputt = (aendere: (d: { event: Record<string, unknown>; teilnahmen: { sponsoren?: unknown }[] }) => void) => { const d = JSON.parse(JSON.stringify(gut)); aendere(d); return pruefeSicherung(d); };
    expect(pruefeSicherung(gut)).toEqual([]);
    expect(kaputt(d => { d.teilnahmen[0]!.sponsoren = [{ id: 'x', name: 'Eltern', art: 'runde', cent: -5 }]; })).toContain('teilnahmen');
    expect(kaputt(d => { d.teilnahmen[0]!.sponsoren = [{ id: 'x', name: 'Eltern', art: 'monatlich', cent: 100 }]; })).toContain('teilnahmen');
    expect(kaputt(d => { d.teilnahmen[0]!.sponsoren = [{ id: 'x', name: 'Eltern', art: 'fest', cent: 100, email: 'eltern@example.org' }]; })).toContain('teilnahmen');
    expect(kaputt(d => { d.event.spendenlink = 'http://spenden.example'; })).toContain('event');
  });

  it('„Meine Events“ zeigt beim Spendenlauf Runden und Summe statt eines Siegers – im Lauf und danach', async () => {
    const r = await gelaufen();
    const laeuft = (await sp.uebersicht()).find(u => u.event.id === r.id)!;
    expect(laeuft).toMatchObject({ stand: 'laeuft', spende: { runden: 9, cent: 1900 } });
    await sp.eingabe(r.id, { art: 'ende', nichtAngetreten: true, zeit: T0 + 31 * 60_000 });
    const fertig = (await sp.uebersicht()).find(u => u.event.id === r.id)!;
    expect(fertig).toMatchObject({ stand: 'abgeschlossen', spende: { runden: 9, cent: 1900 } });
    expect(fertig).not.toHaveProperty('sieg');
  });

  it('das Proberennen bringt das Beispiel mit: zwei Gruppen, neun Sponsoren, Ziel 100 €', async () => {
    const d = await sp.proberennenAnlegen({
      name: 'Proberennen', format: 'spendenlauf', regeln: { rundenKm: 0.4, dauerSek: 180, spendenzielCent: 10_000 }, namen: ['Mia', 'Noah', 'Finn'],
      gruppen: { namen: ['3a', '3b'], zuordnung: [0, 0, 1] },
      sponsoren: [[{ name: 'Eltern', art: 'runde', cent: 100 }], [{ name: 'Opa', art: 'runde', cent: 100, hoechstCent: 1000 }], []]
    });
    expect(d.event.gruppen?.map(g => g.name)).toEqual(['3a', '3b']);
    expect(d.teilnahmen.map(t => [t.vorname, d.event.gruppen!.find(g => g.id === t.gruppen?.[0])?.name, t.sponsoren?.length ?? 0])).toEqual([['Mia', '3a', 1], ['Noah', '3a', 1], ['Finn', '3b', 0]]);
  });
});
