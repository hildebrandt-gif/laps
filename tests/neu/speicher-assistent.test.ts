/*
  Speicher für das Anlegen eines Events (Paket 2.2): Angaben und Optionen des Events, Teilnehmerliste
  bearbeiten, verschieben, mehrere auf einmal eintragen, Stand „In Vorbereitung“.
*/
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mitUrkundenPlaetzen, nummeriere, oeffneSpeicher, optionenVon, SpeicherProblem, urkundenPlaetze } from '../../app/src/daten';
import type { Speicher } from '../../app/src/daten';
import { T0 } from '../hilfen/zeit.js';

let nr = 0;
let sp: Speicher;
beforeEach(async () => { sp = await oeffneSpeicher('laps-assistent-' + ++nr); });
afterEach(() => sp.schliessen());

const daten = async (id: string) => { const g = await sp.laden(id); if (!g.ok) throw new Error(g.befunde.join()); return g.daten; };
const problem = async (p: Promise<unknown>) => { try { await p; } catch (e) { return e instanceof SpeicherProblem ? e.grund : String(e); } return 'kein Fehler'; };
const liste = async (id: string) => (await daten(id)).teilnahmen.map(t => t.startnummer + ' ' + t.vorname);
async function mitNamen(namen: string[]) {
  const { event } = await sp.eventAnlegen({ name: 'Testlauf', format: 'pace-up' }, T0);
  const teilnahmen = await sp.teilnehmerMehrere(event.id, namen.map(name => ({ name })));
  return { id: event.id, t: Object.fromEntries(teilnahmen.map(t => [t.vorname, t.id])) };
}

describe('Event anlegen und Angaben ändern', () => {
  it('ein Event im Assistenten merkt sich den Schritt und steht als „In Vorbereitung“ in der Übersicht', async () => {
    const { event } = await sp.eventAnlegen({ name: 'Schulsportfest', format: 'klassisch', datum: '2027-01-16', vorbereitung: 2 }, T0);
    expect((await sp.uebersicht())[0]).toMatchObject({ stand: 'in-vorbereitung', schritt: 2 });
    await sp.eventAendern(event.id, { vorbereitung: 3, startzeit: '18:30', ort: 'Sportplatz' });
    expect((await daten(event.id)).event).toMatchObject({ vorbereitung: 3, startzeit: '18:30', ort: 'Sportplatz' });
    await sp.teilnehmerHinzufuegen(event.id, { vorname: 'Anna' });
    expect((await sp.uebersicht())[0]).toMatchObject({ stand: 'in-vorbereitung', schritt: 3 }); // der Assistent ist noch nicht abgeschlossen
    await sp.eventAendern(event.id, { vorbereitung: null });
    expect((await daten(event.id)).event.vorbereitung).toBeUndefined();
    expect((await sp.uebersicht())[0]).toMatchObject({ stand: 'startbereit' });
  });

  it('ohne Teilnehmer geht es bei Schritt 3 weiter', async () => {
    await sp.eventAnlegen({ name: 'Leer' }, T0);
    expect((await sp.uebersicht())[0]).toMatchObject({ stand: 'in-vorbereitung', schritt: 3 });
  });

  it('eine ungültige Startzeit wird nicht gespeichert', async () => {
    const { event } = await sp.eventAnlegen({ name: 'Testlauf' }, T0);
    expect(await problem(sp.eventAendern(event.id, { startzeit: '25 Uhr' }))).toBe('ungueltig');
    expect((await daten(event.id)).event.startzeit).toBeUndefined();
  });

  it('neue Events übernehmen die Standards der App-Einstellungen; danach gehören sie zum Event', async () => {
    const erstes = await sp.eventAnlegen({ name: 'Eins', format: 'pace-up' }, T0);
    expect(erstes.lauf.regeln).toMatchObject({ nachfrage: true, scansperre: true });
    expect(optionenVon(erstes.lauf)).toEqual({ countdown: true, toene: true, vorlaeufig: true, glocke: true, scanner: false, nummer: true, kamera: true, urkundePlatz: true, urkundeNurPodest: false, urkundeZieleinlauf: true, zielLeiste: true }); // der Bluetooth-Scanner ist standardmäßig aus
    await sp.einstellungSetzen('standards', { countdown: false, toene: true, nachfrage: false, scansperre: true });
    const zweites = await sp.eventAnlegen({ name: 'Zwei', format: 'pace-up' }, T0);
    expect(zweites.lauf.regeln).toMatchObject({ nachfrage: false, scansperre: true });
    expect(optionenVon(zweites.lauf)).toMatchObject({ countdown: false, toene: true });
    expect(optionenVon((await daten(erstes.event.id)).lauf).countdown).toBe(true); // das erste Event bleibt, wie es war
  });

  it('Optionen ändern gilt nur für dieses Event', async () => {
    const { event } = await sp.eventAnlegen({ name: 'Testlauf', format: 'pace-up' }, T0);
    await sp.optionenAendern(event.id, { vorlaeufig: false });
    expect(optionenVon((await daten(event.id)).lauf)).toMatchObject({ vorlaeufig: false, countdown: true });
  });

  it('Urkunden, Auswahl „Platzierung“: Standard „Alle Plätze“; der frühere Schalter gilt weiter (an = alle, aus = keine); je Event gemerkt', async () => {
    const { event, lauf } = await sp.eventAnlegen({ name: 'Testlauf' }, T0);
    expect(urkundenPlaetze(optionenVon(lauf))).toBe('alle');
    // Events aus Teilpaket 2.16 kennen nur den Schalter „Platzierung zeigen“
    const frueher = (urkundePlatz: boolean) => optionenVon({ ...lauf, optionen: { countdown: true, toene: true, urkundePlatz, urkundeZieleinlauf: true } as typeof lauf.optionen });
    expect(urkundenPlaetze(frueher(true))).toBe('alle');
    expect(urkundenPlaetze(frueher(false))).toBe('keine');
    for (const wahl of ['podest', 'keine', 'alle'] as const) {
      await sp.optionenAendern(event.id, mitUrkundenPlaetzen(wahl));
      expect(urkundenPlaetze(optionenVon((await daten(event.id)).lauf))).toBe(wahl);
    }
    // von „Nur Platz 1 bis 3“ direkt auf „Keine“ und zurück auf „Alle Plätze“: nichts bleibt hängen
    await sp.optionenAendern(event.id, mitUrkundenPlaetzen('podest'));
    await sp.optionenAendern(event.id, mitUrkundenPlaetzen('keine'));
    await sp.optionenAendern(event.id, { urkundePlatz: true });
    expect(urkundenPlaetze(optionenVon((await daten(event.id)).lauf))).toBe('alle');
  });

  it('Zieleingabe: „Startnummer eintippen“ und „Kamera-Scan“ sind an – auch bei Events von vorher – und einzeln abschaltbar', async () => {
    const { event, lauf } = await sp.eventAnlegen({ name: 'Testlauf' }, T0);
    // ein Event aus einer älteren Fassung oder Sicherung kennt die beiden Schalter noch nicht
    expect(optionenVon({ ...lauf, optionen: { countdown: true, toene: true } as typeof lauf.optionen })).toMatchObject({ nummer: true, kamera: true });
    await sp.optionenAendern(event.id, { kamera: false });
    expect(optionenVon((await daten(event.id)).lauf)).toMatchObject({ nummer: true, kamera: false });
    await sp.optionenAendern(event.id, { nummer: false });
    expect(optionenVon((await daten(event.id)).lauf)).toMatchObject({ nummer: false, kamera: false });
    await sp.optionenAendern(event.id, { nummer: true, kamera: true });
    expect(optionenVon((await daten(event.id)).lauf)).toMatchObject({ nummer: true, kamera: true });
  });

  it('Format wechseln: Regeln beginnen mit den Voreinstellungen des neuen Formats, die Sicherheitsoptionen bleiben', async () => {
    const { event } = await sp.eventAnlegen({ name: 'Testlauf', format: 'pace-up' }, T0);
    await sp.regelnAendern(event.id, { runden: 7, rundenKm: 2.19, nachfrage: false });
    const lauf = await sp.formatWechseln(event.id, 'klassisch');
    expect(lauf.regeln).toMatchObject({ format: 'klassisch', runden: 1, rundenKm: 0, wertungsart: 'strecke', nachfrage: false, scansperre: true });
  });

  it('nach dem Start lässt sich das Format nicht mehr wechseln', async () => {
    const { event } = await sp.eventAnlegen({ name: 'Testlauf', format: 'pace-up' }, T0);
    await sp.teilnehmerHinzufuegen(event.id, { vorname: 'Anna' });
    await sp.eingabe(event.id, { art: 'start', zeit: T0 });
    expect(await problem(sp.formatWechseln(event.id, 'klassisch'))).toBe('schon-gestartet');
  });
});

describe('Teilnehmerliste', () => {
  it('mehrere auf einmal: fortlaufende Startnummern in der Reihenfolge der Liste, leere Namen werden übergangen', async () => {
    const { id } = await mitNamen(['Anna', ' ', 'Ben', 'Cleo']);
    expect(await liste(id)).toEqual(['1 Anna', '2 Ben', '3 Cleo']);
    await sp.teilnehmerMehrere(id, [{ name: 'Kim', kind: true }]);
    expect((await daten(id)).teilnahmen.at(-1)).toMatchObject({ startnummer: '4', vorname: 'Kim', nachname: '', kind: true });
  });

  it('Name und „Kind“ ändern; der Name steht vollständig im Feld Vorname', async () => {
    const { id, t } = await mitNamen(['Anna']);
    await sp.teilnehmerAendern(t.Anna!, { name: ' Anna Muster ', kind: true });
    const d = await daten(id);
    expect(d.teilnahmen[0]).toMatchObject({ vorname: 'Anna Muster', nachname: '', kind: true });
    expect(d.personen[0]).toMatchObject({ vorname: 'Anna Muster', nachname: '' });
    expect(await problem(sp.teilnehmerAendern(t.Anna!, { name: '  ' }))).toBe('name-fehlt');
  });

  it('Startnummer von Hand: muss im Event frei sein und gilt danach als fest', async () => {
    const { id, t } = await mitNamen(['Anna', 'Ben', 'Cleo']);
    expect(await problem(sp.teilnehmerAendern(t.Cleo!, { startnummer: '02' }))).toBe('nummer-vergeben');
    expect(await problem(sp.teilnehmerAendern(t.Cleo!, { startnummer: 'A1' }))).toBe('nummer-ungueltig');
    expect(await problem(sp.teilnehmerAendern(t.Cleo!, { startnummer: '0' }))).toBe('nummer-ungueltig');
    await sp.teilnehmerAendern(t.Cleo!, { startnummer: '16' });
    expect((await daten(id)).teilnahmen[2]).toMatchObject({ startnummer: '16', nummerFest: true });
    const neu = await sp.teilnehmerHinzufuegen(id, { vorname: 'Dana' });
    expect(neu.startnummer).toBe('17'); // die nächste freie Nummer ist die höchste vergebene + 1
  });

  it('verschieben: Die automatisch vergebenen Startnummern passen sich an', async () => {
    const { id, t } = await mitNamen(['Anna', 'Ben', 'Cleo', 'Dana']);
    await sp.teilnehmerVerschieben(t.Dana!, 0);
    expect(await liste(id)).toEqual(['1 Dana', '2 Anna', '3 Ben', '4 Cleo']);
    await sp.teilnehmerVerschieben(t.Dana!, 99); // über das Ende hinaus = ans Ende
    expect(await liste(id)).toEqual(['1 Anna', '2 Ben', '3 Cleo', '4 Dana']);
  });

  it('verschieben: fest zugewiesene Startnummern bleiben unverändert und werden übersprungen', async () => {
    const { id, t } = await mitNamen(['Anna', 'Ben', 'Cleo', 'Dana']);
    await sp.teilnehmerAendern(t.Ben!, { startnummer: '3' }).catch(() => undefined); // 3 ist vergeben
    await sp.teilnehmerAendern(t.Ben!, { startnummer: '10' });
    await sp.teilnehmerVerschieben(t.Dana!, 0);
    expect(await liste(id)).toEqual(['1 Dana', '2 Anna', '10 Ben', '3 Cleo']);
  });

  it('ist „Startnummern beim Verschieben anpassen“ aus, bleibt jede Nummer bei ihrer Person', async () => {
    const { id, t } = await mitNamen(['Anna', 'Ben', 'Cleo']);
    await sp.eventAendern(id, { nummernAnpassen: false });
    await sp.teilnehmerVerschieben(t.Cleo!, 0);
    expect(await liste(id)).toEqual(['3 Cleo', '1 Anna', '2 Ben']);
  });

  it('nach dem Start wird nicht mehr verschoben', async () => {
    const { id, t } = await mitNamen(['Anna', 'Ben']);
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    expect(await problem(sp.teilnehmerVerschieben(t.Ben!, 0))).toBe('schon-gestartet');
  });

  it('Namen lassen sich auch während des Rennens ändern', async () => {
    const { id, t } = await mitNamen(['Anna', 'Ben']);
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    await sp.teilnehmerAendern(t.Ben!, { name: 'Benjamin' });
    expect(await liste(id)).toEqual(['1 Anna', '2 Benjamin']);
  });

  it('nummeriere(): feste Nummern bleiben, automatische laufen in Listenreihenfolge durch', () => {
    const t = (startnummer: string, nummerFest?: boolean) => ({ startnummer, ...(nummerFest ? { nummerFest } : {}) });
    expect(nummeriere([t('7'), t('2', true), t('9'), t('1')]).map(x => x.startnummer)).toEqual(['1', '2', '3', '4']);
    expect(nummeriere([t('5'), t('1', true), t('4')]).map(x => x.startnummer)).toEqual(['2', '1', '3']);
  });
});

describe('Nachmelden im Speicher', () => {
  it('vor dem Start: gewöhnliche Anmeldung mit der nächsten freien Startnummer, kein Protokoll-Eintrag', async () => {
    const { id } = await mitNamen(['Anna', 'Ben']);
    const a = await sp.nachmelden(id, { name: ' Dana ', kind: true }, T0);
    expect(a).toMatchObject({ ok: true, teilnahme: { startnummer: '3', vorname: 'Dana', kind: true } });
    expect((await daten(id)).protokoll).toHaveLength(0);
  });

  it('im laufenden Rennen: Person, Teilnahme und Protokoll-Eintrag werden gemeinsam gespeichert', async () => {
    const { id } = await mitNamen(['Anna', 'Ben']);
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    const a = await sp.nachmelden(id, { name: 'Dana' }, T0 + 60_000);
    expect(a).toMatchObject({ ok: true, runde: 1 }); // Pace Up: Einstieg ab der nächsten Runde (Index 1), außer Wertung
    const d = await daten(id);
    expect(d.teilnahmen.map(t => t.vorname)).toEqual(['Anna', 'Ben', 'Dana']);
    expect(d.protokoll.at(-1)).toMatchObject({ art: 'nachmeldung', teilnehmer: a.teilnahme!.id, nr: 2 });
  });

  it('lassen die Regeln es nicht zu, wird nichts gespeichert', async () => {
    const { event } = await sp.eventAnlegen({ name: 'Kurz', format: 'klassisch' }, T0);
    const [anna] = await sp.teilnehmerMehrere(event.id, [{ name: 'Anna' }]);
    await sp.eingabe(event.id, { art: 'start', zeit: T0 });
    await sp.eingabe(event.id, { art: 'erfassung', teilnehmer: anna!.id, zeit: T0 + 600_000, quelle: 'tippen' });
    const a = await sp.nachmelden(event.id, { name: 'Dana' }, T0 + 700_000); // das Rennen ist beendet
    expect(a).toMatchObject({ ok: false, grund: 'beendet' });
    expect((await daten(event.id)).teilnahmen).toHaveLength(1);
    expect(await problem(sp.nachmelden(event.id, { name: '  ' }))).toBe('name-fehlt');
  });
});
