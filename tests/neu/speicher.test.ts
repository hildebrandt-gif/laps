/*
  Datenmodell und lokaler Speicher der neuen App (docs/05)
  Event und Lauf, Person und Teilnahme, Protokoll; Speichern nach jeder Eingabe; Neustart;
  Sicherung mit vollständiger Prüfung; Schutz bei beschädigten Daten; Löschen und Anonymisieren.
  Der Speicher läuft im Test in einer nachgebildeten Browser-Datenbank.
*/
import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { alsRennen, leseSicherung, leseSicherungen, oeffneSpeicher, pruefeSicherung, SpeicherProblem } from '../../app/src/daten';
import type { Sicherung, Speicher } from '../../app/src/daten';
import { aufloesungVon, kidsWertung, status, wertung } from '../../app/src/rennlogik';
import { T0, ms, t } from '../hilfen/zeit.js';

let nr = 0;
let name = '';
let sp: Speicher;
beforeEach(async () => { name = 'laps-test-' + ++nr; sp = await oeffneSpeicher(name); });
afterEach(() => sp.schliessen());

const daten = async (id: string) => { const g = await sp.laden(id); if (!g.ok) throw new Error(g.befunde.join()); return g.daten; };
const problem = async (p: Promise<unknown>) => { try { await p; } catch (e) { return e instanceof SpeicherProblem ? e.grund : String(e); } return 'kein Fehler'; };

/** Ein kleines Rennen mit drei erfundenen Personen, eine davon ein Kind. */
async function rennen(format: 'klassisch' | 'pace-up' | 'last-one-standing' = 'klassisch') {
  const { event } = await sp.eventAnlegen({ name: 'Testlauf', format }, T0 - 86400000);
  const a = await sp.teilnehmerHinzufuegen(event.id, { vorname: 'Anna', nachname: 'Muster' });
  const b = await sp.teilnehmerHinzufuegen(event.id, { vorname: 'Ben' });
  const k = await sp.teilnehmerHinzufuegen(event.id, { vorname: 'Kim', kind: true });
  return { id: event.id, a, b, k };
}

describe('Event und Lauf', () => {
  it('ein neues Event bekommt genau einen Lauf; ohne Angabe ist es ein Classic Race mit einer Runde', async () => {
    const d = await sp.eventAnlegen({ name: '  Lauftreff-Abend ' }, T0);
    expect(d.event).toMatchObject({ name: 'Lauftreff-Abend', datum: '', ort: '', erstelltAm: T0 });
    expect(d.lauf).toMatchObject({ eventId: d.event.id, regeln: { format: 'klassisch', runden: 1, scansperre: true, nachfrage: true, laufrichtung: false } });
    expect(await daten(d.event.id)).toEqual(d);
  });

  it('mehrere Events liegen nebeneinander; „Meine Events“ zeigt die zuletzt geänderten zuerst, mit Stand', async () => {
    const eins = await sp.eventAnlegen({ name: 'Eins' }, T0);
    const zwei = await sp.eventAnlegen({ name: 'Zwei', format: 'pace-up' }, T0 + 1000);
    await sp.teilnehmerHinzufuegen(eins.event.id, { vorname: 'Anna' }, T0 + 2000);
    await sp.teilnehmerHinzufuegen(eins.event.id, { vorname: 'Kim', kind: true }, T0 + 3000);
    expect((await sp.uebersicht()).map(u => [u.event.name, u.format, u.teilnehmer, u.kinder, u.stand])).toEqual([
      ['Eins', 'klassisch', 2, 1, 'startbereit'],
      ['Zwei', 'pace-up', 0, 0, 'in-vorbereitung']
    ]);
  });

  it('der Stand folgt dem Rennen: startbereit → läuft → abgeschlossen', async () => {
    const { id, a, b, k } = await rennen();
    const stand = async () => (await sp.uebersicht())[0]!.stand;
    expect(await stand()).toBe('startbereit');
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    expect(await stand()).toBe('laeuft');
    for (const p of [a, b, k]) await sp.eingabe(id, { art: 'erfassung', teilnehmer: p.id, quelle: 'rennleitung', zeit: t('5:00') });
    expect(await stand()).toBe('abgeschlossen');
  });

  it('läuft: Die Übersicht nennt Beginn, Runde, Pause und wer noch unterwegs ist (für „Läuft gerade“)', async () => {
    const { id, a, b } = await rennen();
    const live = async () => (await sp.uebersicht())[0]!.live;
    expect(await live()).toBeUndefined(); // startbereit
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    expect(await live()).toEqual({ beginn: T0, pause: false, unterwegs: 3, von: 3 });
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: a.id, quelle: 'rennleitung', zeit: t('5:00') });
    expect(await live()).toMatchObject({ unterwegs: 2, von: 3 });
    await sp.eingabe(id, { art: 'raus', teilnehmer: b.id, an: true, zeit: t('5:10') });
    expect(await live()).toMatchObject({ unterwegs: 1, von: 2 });

    // Pace Up: die laufende Runde; zwischen zwei Runden „Pause“
    sp.schliessen();
    sp = await oeffneSpeicher('laps-live-' + ++nr);
    const p = await rennen('pace-up');
    await sp.eingabe(p.id, { art: 'start', zeit: T0 });
    expect(await live()).toEqual({ beginn: T0, runde: 1, pause: false, unterwegs: 3, von: 3 });
    for (const x of [p.a, p.b, p.k]) await sp.eingabe(p.id, { art: 'erfassung', teilnehmer: x.id, quelle: 'rennleitung', zeit: t('5:00') });
    expect(await live()).toMatchObject({ runde: 1, pause: true, unterwegs: 0 });
  });

  it('ein Event braucht einen Namen', async () => {
    expect(await problem(sp.eventAnlegen({ name: '   ' }))).toBe('name-fehlt');
  });

  it('Name, Datum und Ort lassen sich ändern; Regeln ebenfalls', async () => {
    const { event } = await sp.eventAnlegen({ name: 'Alt' }, T0);
    await sp.eventAendern(event.id, { name: 'Neu', datum: '2027-01-16', ort: 'Sportplatz' }, T0 + 5000);
    await sp.regelnAendern(event.id, { runden: 4, rundenKm: 0.4 });
    const d = await daten(event.id);
    expect(d.event).toMatchObject({ name: 'Neu', datum: '2027-01-16', ort: 'Sportplatz' });
    expect(d.lauf.regeln).toMatchObject({ format: 'klassisch', runden: 4, rundenKm: 0.4 });
  });

  it('das Format lässt sich nur bis zum Start wechseln', async () => {
    const { id } = await rennen();
    await sp.regelnAendern(id, { format: 'pace-up' });
    expect((await daten(id)).lauf.regeln.format).toBe('pace-up');
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    expect(await problem(sp.regelnAendern(id, { format: 'klassisch' }))).toBe('schon-gestartet');
    await sp.regelnAendern(id, { runden: 3 }); // andere Regeln bleiben änderbar
  });

  it('unsinnige Regeln werden nicht gespeichert', async () => {
    const { id } = await rennen();
    expect(await problem(sp.regelnAendern(id, { runden: 0 }))).toBe('ungueltig');
    expect(await problem(sp.regelnAendern(id, { rundenKm: -1 }))).toBe('ungueltig');
  });
});

describe('Person und Teilnahme', () => {
  it('Teilnehmer werden direkt im Event angelegt; Startnummern fortlaufend, die Reihenfolge bleibt', async () => {
    const { id } = await rennen();
    const d = await daten(id);
    expect(d.teilnahmen.map(x => [x.vorname, x.nachname, x.startnummer, x.kind, x.reihenfolge])).toEqual([
      ['Anna', 'Muster', '1', false, 0], ['Ben', '', '2', false, 1], ['Kim', '', '3', true, 2]
    ]);
    // Die Markierung „Kind“ ist gespeichert, wirkt in der Wertung aber nur mit „Wertungsgruppen“ (siehe unten)
    expect(alsRennen(d).teilnehmer.map(p => [p.name, p.startnummer, p.kind])).toEqual([['Anna Muster', '1', false], ['Ben', '2', false], ['Kim', '3', false]]);
  });

  it('„Kind“ wirkt nur mit „Wertungsgruppen“: ohne den Schalter zählt die Markierung nirgends, bleibt aber gespeichert', async () => {
    const { id } = await rennen('pace-up');
    const kinder = async () => alsRennen(await daten(id)).teilnehmer.filter(p => p.kind).map(p => p.name);
    expect(await kinder()).toEqual([]);
    await sp.eventAendern(id, { wertungsgruppen: true });
    expect(await kinder()).toEqual(['Kim']);
    await sp.eventAendern(id, { wertungsgruppen: false });
    expect(await kinder()).toEqual([]);
    expect((await daten(id)).teilnahmen.find(x => x.vorname === 'Kim')!.kind).toBe(true); // die Markierung bleibt
  });

  it('Pace Up: Ohne „Wertungsgruppen“ werden Kinder bei den Strafen nicht getrennt verglichen – mit dem Schalter schon', async () => {
    // Runde 2: Anna und Kim sind nicht schneller. Getrennt verglichen gibt es für Kim (einziges Kind) die Ersatzstrafe,
    // gemeinsam verglichen die Differenz zur langsamsten Zeit der Runde.
    const lauf = async (gruppen: boolean) => {
      const { id, a, b, k } = await rennen('pace-up');
      await sp.regelnAendern(id, { runden: 2, rundenKm: 2 });
      if (gruppen) await sp.eventAendern(id, { wertungsgruppen: true });
      const runde = async (start: number, zeiten: [string, number][]) => {
        await sp.eingabe(id, { art: 'start', zeit: start });
        for (const [wer, sek] of zeiten) await sp.eingabe(id, { art: 'erfassung', teilnehmer: wer, quelle: 'rennleitung', zeit: start + sek * 1000 });
      };
      await runde(T0, [[a.id, 600], [b.id, 660], [k.id, 700]]);
      await runde(T0 + 1_200_000, [[a.id, 610], [b.id, 650], [k.id, 720]]);
      const W = wertung(alsRennen(await daten(id)));
      return Object.fromEntries(W.zeilen.map(z => [z.teilnehmer.name.split(' ')[0], z.strafen]));
    };
    expect(await lauf(false)).toEqual({ Anna: 110, Ben: 0, Kim: 0 });   // langsamste Zeit 12:00: Anna 12:00 − 10:10, Kim selbst die Langsamste
    expect(await lauf(true)).toEqual({ Anna: 40, Ben: 0, Kim: 60 });    // Erwachsene: 10:50 − 10:10 · Kim allein: Ersatzstrafe 30 s pro km
  });

  it('Pace Up: Nach dem Start ist der Schalter „Wertungsgruppen“ gesperrt; beim Classic Race bleibt er frei', async () => {
    const pace = await rennen('pace-up');
    await sp.eingabe(pace.id, { art: 'start', zeit: T0 });
    expect(await problem(sp.eventAendern(pace.id, { wertungsgruppen: true }))).toBe('schon-gestartet');
    await sp.eventAendern(pace.id, { name: 'Neuer Name' }); // alles andere bleibt änderbar
    const klassisch = await rennen('klassisch');
    await sp.eingabe(klassisch.id, { art: 'start', zeit: T0 });
    await sp.eventAendern(klassisch.id, { wertungsgruppen: true });
    expect((await daten(klassisch.id)).event.wertungsgruppen).toBe(true);
  });

  it('Person und Teilnahme sind getrennt: die Teilnahme trägt ihre eigene Kopie der wettkampfrelevanten Angaben', async () => {
    const { id, a } = await rennen();
    const d = await daten(id);
    const person = d.personen.find(p => p.id === a.personId)!;
    expect(person).toEqual({ id: a.personId, vorname: 'Anna', nachname: 'Muster' });
    expect(Object.keys(d.teilnahmen[0]!).sort()).toEqual(['eventId', 'id', 'kind', 'laufId', 'nachname', 'personId', 'reihenfolge', 'startnummer', 'vorname']);
  });

  it('gespeichert werden nur Name, Startnummer und „Kind“ – keine Kontaktdaten, Geburtsdaten oder Notizen', async () => {
    const { id } = await rennen();
    const d = await daten(id);
    expect(Object.keys(d.personen[0]!).sort()).toEqual(['id', 'nachname', 'vorname']);
  });

  it('eine eigene Startnummer wird übernommen; die nächste automatische ist die höchste + 1', async () => {
    const { event } = await sp.eventAnlegen({ name: 'E' });
    await sp.teilnehmerHinzufuegen(event.id, { vorname: 'Anna', startnummer: '16' });
    const ben = await sp.teilnehmerHinzufuegen(event.id, { vorname: 'Ben' });
    expect(ben.startnummer).toBe('17');
  });

  it('ohne Vornamen wird niemand eingetragen', async () => {
    const { event } = await sp.eventAnlegen({ name: 'E' });
    expect(await problem(sp.teilnehmerHinzufuegen(event.id, { vorname: ' ' }))).toBe('name-fehlt');
  });

  it('vor dem Start lässt sich eine Teilnahme entfernen (die Person wird mit gelöscht); nach dem Start nicht mehr', async () => {
    const { id, b, k } = await rennen();
    await sp.teilnehmerEntfernen(b.id);
    const d = await daten(id);
    expect(d.teilnahmen.map(x => x.vorname)).toEqual(['Anna', 'Kim']);
    expect(d.personen.map(p => p.vorname).sort()).toEqual(['Anna', 'Kim']);
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    expect(await problem(sp.teilnehmerEntfernen(k.id))).toBe('schon-gestartet');
  });

  it('„Alle Teilnehmer entfernen“: leert die Liste vor dem Start, die Personen gehen mit; nach dem Start nicht mehr (Teilpaket 2.17 Nr. 1)', async () => {
    const { id } = await rennen();
    // dieselbe Person in einem zweiten Event: Sie bleibt, weil sie dort noch teilnimmt
    const anderes = await rennen();
    expect(await sp.teilnehmerAlleEntfernen(id)).toBe(3);
    const d = await daten(id);
    expect(d.teilnahmen).toEqual([]);
    expect(d.personen).toEqual([]);
    expect((await daten(anderes.id)).teilnahmen.map(x => x.vorname)).toEqual(['Anna', 'Ben', 'Kim']);
    // die Liste lässt sich danach neu füllen, die Nummern beginnen wieder vorn
    expect((await sp.teilnehmerHinzufuegen(id, { vorname: 'Neu' })).startnummer).toBe('1');
    await sp.eingabe(anderes.id, { art: 'start', zeit: T0 });
    expect(await problem(sp.teilnehmerAlleEntfernen(anderes.id))).toBe('schon-gestartet');
    expect((await daten(anderes.id)).teilnahmen).toHaveLength(3);
  });

  it('„Startnummern gedruckt“ und der Schalter „Ziel-Leiste“ gehören zum Event und überstehen Sicherung und Neustart (Nr. 7, Nr. 11)', async () => {
    const { id } = await rennen();
    expect((await daten(id)).event.startnummernGedruckt).toBeUndefined();
    await sp.eventAendern(id, { startnummernGedruckt: true });
    await sp.optionenAendern(id, { zielLeiste: false });
    const d = await daten(id);
    expect(d.event.startnummernGedruckt).toBe(true);
    expect(d.lauf.optionen).toMatchObject({ zielLeiste: false });
    const sicherung = await sp.sicherung(id);
    expect(pruefeSicherung(sicherung)).toEqual([]);
    // ein falscher Wert fällt bei der Prüfung auf
    expect(pruefeSicherung({ ...sicherung, event: { ...sicherung.event, startnummernGedruckt: 'ja' } } as never)).toContain('event');
  });

  it('Anonymisieren: der Name verschwindet überall, Zeiten, Plätze und Startnummern bleiben', async () => {
    const { id, a, b, k } = await rennen();
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: a.id, quelle: 'rennleitung', zeit: t('5:00') });
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: b.id, quelle: 'rennleitung', zeit: t('5:10') });
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: k.id, quelle: 'rennleitung', zeit: t('7:00') });
    await sp.personAnonymisieren(a.personId);
    const d = await daten(id);
    expect(d.personen.find(p => p.id === a.personId)).toEqual({ id: a.personId, vorname: '', nachname: '', anonymisiert: true });
    expect(JSON.stringify(d)).not.toContain('Anna');
    expect(JSON.stringify(d)).not.toContain('Muster');
    expect(wertung(alsRennen(d)).zeilen.map(z => [z.teilnehmer.name, z.teilnehmer.startnummer, z.platz, z.gesamt])).toEqual([['Startnummer 01', '1', 1, 300], ['Ben', '2', 2, 310], ['Kim', '3', 3, 420]]);
  });

  /* „Namen entfernen“ (design/AENDERUNGEN.md, „Impressum und Datenschutz in der App“): was die Datenschutzerklärung zusagt */
  it('Namen entfernen nach dem Start: Der Name ist weg, überall steht „Startnummer 01“ – Zeiten, Plätze und Startnummern bleiben', async () => {
    const { id, a, b, k } = await rennen();
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: a.id, quelle: 'rennleitung', zeit: t('5:00') });
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: b.id, quelle: 'rennleitung', zeit: t('5:10') });
    expect(await problem(sp.teilnehmerEntfernen(a.id))).toBe('schon-gestartet'); // entfernen lässt sich jetzt niemand mehr
    const vorher = await daten(id);
    const zeilen = (d: typeof vorher) => wertung(alsRennen(d)).zeilen.map(z => [z.teilnehmer.startnummer, z.platz, z.gesamt]);

    await sp.nameEntfernen(a.id, T0 + 600_000);
    const d = await daten(id); // vollständig geprüft: Die Daten passen weiter zusammen
    expect(JSON.stringify(d)).not.toContain('Anna');
    expect(JSON.stringify(d)).not.toContain('Muster');
    const tn = d.teilnahmen.find(x => x.id === a.id)!;
    expect(tn).toMatchObject({ vorname: '', nachname: '', kind: false, startnummer: '1' });
    // die Zuordnung zur Stammliste ist gelöscht: Die Person von vorher gibt es nicht mehr, die Teilnahme hängt an einem leeren Platzhalter
    expect(tn.personId).not.toBe(a.personId);
    expect(d.personen.find(p => p.id === a.personId)).toBeUndefined();
    expect(d.personen.find(p => p.id === tn.personId)).toEqual({ id: tn.personId, vorname: '', nachname: '', anonymisiert: true });
    expect(d.personen).toHaveLength(3);
    // Zeiten und Plätze wie vorher, das Protokoll ist unberührt
    expect(zeilen(d)).toEqual(zeilen(vorher));
    expect(d.protokoll).toEqual(vorher.protokoll);
    expect(d.event.geaendertAm).toBe(T0 + 600_000);
    expect(alsRennen(d).teilnehmer.map(p => p.name)).toEqual(['Startnummer 01', 'Ben', 'Kim']);

    // auch nach dem Rennende und in der Sicherung, die danach gespeichert wird
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: k.id, quelle: 'rennleitung', zeit: t('7:00') });
    expect(status(alsRennen(await daten(id))).phase).toBe('beendet');
    expect((await sp.uebersicht()).find(u => u.event.id === id)!.sieg).toMatchObject({ namen: ['Startnummer 01'] }); // „Meine Events“
    await sp.nameEntfernen(k.id);
    const datei = JSON.stringify(await sp.sicherung(id));
    expect(datei).not.toContain('Kim');
    expect(datei).not.toContain('Anna');
    expect(pruefeSicherung(JSON.parse(datei))).toEqual([]);
    expect(wertung(alsRennen(await daten(id))).zeilen.map(z => [z.teilnehmer.name, z.platz, z.gesamt])).toEqual([['Startnummer 01', 1, 300], ['Ben', 2, 310], ['Startnummer 03', 3, 420]]);

    // ändert sich die Startnummer, folgt die Anzeige; ein neuer Name lässt sich wieder eintragen
    await sp.teilnehmerAendern(a.id, { startnummer: '12' });
    expect(alsRennen(await daten(id)).teilnehmer[0]!.name).toBe('Startnummer 12');
    await sp.teilnehmerAendern(a.id, { name: 'Clara' });
    expect(alsRennen(await daten(id)).teilnehmer[0]!.name).toBe('Clara');
    expect(await problem(sp.nameEntfernen('gibt-es-nicht'))).toBe('nicht-gefunden');
  });

  it('Namen entfernen: Die Markierung „Kind“ wird mitgelöscht – außer mit Wertungsgruppen, wo Wertung und Platz an ihr hängen', async () => {
    const ohne = await rennen();
    await sp.eingabe(ohne.id, { art: 'start', zeit: T0 });
    await sp.nameEntfernen(ohne.k.id);
    expect((await daten(ohne.id)).teilnahmen.find(x => x.id === ohne.k.id)).toMatchObject({ vorname: '', kind: false });

    const mit = await rennen();
    await sp.eventAendern(mit.id, { wertungsgruppen: true });
    await sp.eingabe(mit.id, { art: 'start', zeit: T0 });
    for (const [wer, zeit] of [[mit.a, '5:00'], [mit.b, '5:10'], [mit.k, '7:00']] as const) await sp.eingabe(mit.id, { art: 'erfassung', teilnehmer: wer.id, quelle: 'rennleitung', zeit: t(zeit) });
    const vorher = wertung(alsRennen(await daten(mit.id)));
    await sp.nameEntfernen(mit.k.id);
    const d = await daten(mit.id);
    expect(d.teilnahmen.find(x => x.id === mit.k.id)).toMatchObject({ vorname: '', nachname: '', kind: true });
    const nachher = wertung(alsRennen(d));
    const plaetze = (W: typeof vorher) => [W.zeilen, kidsWertung(W)].map(liste => liste.map(z => [z.teilnehmer.startnummer, z.platz, z.gesamt]));
    expect(plaetze(nachher)).toEqual(plaetze(vorher));
    expect(kidsWertung(nachher).map(z => z.teilnehmer.name)).toEqual(['Startnummer 03']); // weiter in der Kids-Wertung
    expect(nachher.zeilen.find(z => z.teilnehmer.id === mit.k.id)!.teilnehmer.name).toBe('Startnummer 03');
  });

  it('Event löschen entfernt Lauf, Teilnahmen, Personen und Protokoll; andere Events bleiben', async () => {
    const { id } = await rennen();
    const anderes = await sp.eventAnlegen({ name: 'Bleibt' });
    await sp.teilnehmerHinzufuegen(anderes.event.id, { vorname: 'Dana' });
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    await sp.eventLoeschen(id);
    expect((await sp.uebersicht()).map(u => u.event.name)).toEqual(['Bleibt']);
    const db = await openDB(name);
    expect(await Promise.all(['events', 'laeufe', 'personen', 'teilnahmen', 'protokoll'].map(s => db.count(s)))).toEqual([1, 1, 1, 1, 0]);
    db.close();
  });
});

describe('Speichern nach jeder Eingabe und Neustart', () => {
  it('jede Eingabe steht sofort als eigener Eintrag im Speicher, fortlaufend nummeriert, mit Zeitpunkt und Quelle', async () => {
    const { id, a, b } = await rennen('pace-up');
    await sp.regelnAendern(id, { rundenKm: 2.1 });
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: a.id, quelle: 'scan', zeit: t('9:40') });
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: b.id, quelle: 'tippen', zeit: t('1:00') }); // offen (Nachfrage)
    const p = (await daten(id)).protokoll;
    expect(p.map(e => [e.nr, e.art, e.quelle, e.zeit, e.zustand])).toEqual([
      [1, 'start', 'rennleitung', T0, undefined],
      [2, 'erfassung', 'scan', t('9:40'), 'gueltig'],
      [3, 'erfassung', 'tippen', t('1:00'), 'offen']
    ]);
    expect(new Set(p.map(e => e.id)).size).toBe(3);
  });

  it('gespeichert werden nur Rohdaten – Plätze, Strafen und Gesamtzeiten werden immer neu berechnet', async () => {
    const { id, a } = await rennen();
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: a.id, quelle: 'rennleitung', zeit: t('5:00') });
    const text = JSON.stringify((await daten(id)).protokoll);
    for (const wort of ['platz', 'gesamt', 'strafe', 'wertung']) expect(text).not.toContain(wort);
  });

  it('App mitten im Rennen geschlossen und wieder geöffnet: der Stand ist da, die Zeit läuft ab dem ursprünglichen Start', async () => {
    const { id, a, b, k } = await rennen();
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: a.id, quelle: 'rennleitung', zeit: t('5:00') });
    sp.schliessen();
    sp = await oeffneSpeicher(name); // neu geöffnet
    expect(status(alsRennen(await daten(id)))).toMatchObject({ phase: 'laeuft', imZiel: [a.id] });
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: b.id, quelle: 'rennleitung', zeit: t('5:30') });
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: k.id, quelle: 'rennleitung', zeit: t('7:00') });
    expect(wertung(alsRennen(await daten(id))).zeilen.map(z => [z.teilnehmer.name, z.gesamt])).toEqual([['Anna Muster', 300], ['Ben', 330], ['Kim', 420]]);
  });

  it('Eingaben im selben Augenblick überholen sich nicht: alle werden gespeichert, in der Reihenfolge der Eingabe', async () => {
    const { event } = await sp.eventAnlegen({ name: 'Zieleinlauf im Pulk' }, T0 - 1000);
    const leute = await Promise.all(Array.from({ length: 12 }, (_, i) => sp.teilnehmerHinzufuegen(event.id, { vorname: 'Person ' + (i + 1) })));
    expect(leute.map(p => p.startnummer)).toEqual(Array.from({ length: 12 }, (_, i) => String(i + 1))); // keine doppelte Startnummer
    await sp.eingabe(event.id, { art: 'start', zeit: T0 });
    // zwölf Zieleinläufe gleichzeitig abgeschickt, ohne aufeinander zu warten
    const ergebnisse = await Promise.all(leute.map((p, i) => sp.eingabe(event.id, { art: 'erfassung', teilnehmer: p.id, quelle: 'rennleitung', zeit: t('5:00') + i })));
    expect(ergebnisse.every(e => e.ok)).toBe(true);
    const d = await daten(event.id);
    expect(d.protokoll.map(e => e.nr)).toEqual(Array.from({ length: 13 }, (_, i) => i + 1));
    expect(d.protokoll.slice(1).map(e => 'teilnehmer' in e && e.teilnehmer)).toEqual(leute.map(p => p.id));
    expect(status(alsRennen(d)).phase).toBe('beendet');
  });

  it('gleichzeitige Änderungen am Event überschreiben sich nicht', async () => {
    const { event } = await sp.eventAnlegen({ name: 'Alt' });
    await Promise.all([
      sp.eventAendern(event.id, { name: 'Neu' }),
      sp.eventAendern(event.id, { datum: '2027-01-16' }),
      sp.eventAendern(event.id, { ort: 'Sportplatz' }),
      sp.regelnAendern(event.id, { runden: 4 }),
      sp.regelnAendern(event.id, { rundenKm: 0.4 })
    ]);
    const d = await daten(event.id);
    expect(d.event).toMatchObject({ name: 'Neu', datum: '2027-01-16', ort: 'Sportplatz' });
    expect(d.lauf.regeln).toMatchObject({ runden: 4, rundenKm: 0.4 });
  });

  it('eine abgelehnte Eingabe der Rennleitung wird nicht gespeichert; eine abgelehnte Erfassung schon', async () => {
    const { id, a } = await rennen();
    expect((await sp.eingabe(id, { art: 'ende', zeit: T0 })).ok).toBe(false);
    expect((await daten(id)).protokoll).toHaveLength(0);
    expect((await sp.eingabe(id, { art: 'erfassung', teilnehmer: a.id, quelle: 'scan', zeit: T0 })).ok).toBe(false);
    expect((await daten(id)).protokoll).toMatchObject([{ art: 'erfassung', zustand: 'abgelehnt', grund: 'nicht-gestartet', zeit: T0 }]);
  });

  it('App-Einstellungen des Geräts (z. B. Sonnenmodus) bleiben über den Neustart erhalten', async () => {
    expect(await sp.einstellung('sonnenmodus', false)).toBe(false);
    await sp.einstellungSetzen('sonnenmodus', true);
    sp.schliessen();
    sp = await oeffneSpeicher(name);
    expect(await sp.einstellung('sonnenmodus', false)).toBe(true);
  });
});

describe('Sicherung speichern und laden', () => {
  async function gelaufen() {
    const r = await rennen('pace-up');
    await sp.regelnAendern(r.id, { runden: 2, rundenKm: 2.1 });
    let start = T0;
    for (const zeiten of [['9:40', '10:00', '14:00'], ['9:45', '9:50', '14:10']]) {
      await sp.eingabe(r.id, { art: 'start', zeit: start });
      for (const [i, p] of [r.a, r.b, r.k].entries()) await sp.eingabe(r.id, { art: 'erfassung', teilnehmer: p.id, quelle: 'scan', zeit: start + ms(zeiten[i]!) });
      start += ms('20:00');
    }
    return r;
  }

  it('die Sicherung enthält das ganze Event; auf einem anderen Gerät geladen, sind die Ergebnisse identisch', async () => {
    const { id } = await gelaufen();
    const erwartet = wertung(alsRennen(await daten(id)));
    const datei = JSON.stringify(await sp.sicherung(id, T0 + 9999));
    expect(JSON.parse(datei)).toMatchObject({ art: 'laps-sicherung', version: 1, erstelltAm: T0 + 9999 });

    const anderes = await oeffneSpeicher(name + '-zweites-geraet');
    const gelesen = leseSicherung(datei);
    expect(gelesen.ok).toBe(true);
    const neueId = await anderes.sicherungLaden((gelesen as { sicherung: Sicherung }).sicherung);
    const g = await anderes.laden(neueId);
    expect(g.ok && wertung(alsRennen(g.daten))).toEqual(erwartet);
    expect(g.ok && g.daten).toEqual(await daten(id));
    anderes.schliessen();
  });

  it('gibt es das Event schon, wird es nur nach ausdrücklicher Bestätigung ersetzt', async () => {
    const { id, a } = await gelaufen();
    const s = await sp.sicherung(id);
    await sp.eventAendern(id, { name: 'Inzwischen umbenannt' });
    expect(await problem(sp.sicherungLaden(s))).toBe('existiert-schon');
    expect((await daten(id)).event.name).toBe('Inzwischen umbenannt');
    await sp.sicherungLaden(s, { ersetzen: true });
    expect((await daten(id)).event.name).toBe('Testlauf');
    expect((await daten(id)).teilnahmen.map(x => x.id)).toContain(a.id);
  });

  it('abgelehnt: keine Datei von LAPS, unlesbarer Text, neuere Version', async () => {
    const { id } = await gelaufen();
    const s = await sp.sicherung(id);
    expect(leseSicherung('Das ist kein Backup')).toEqual({ ok: false, befunde: ['kein-objekt'] });
    expect(pruefeSicherung({ schema: 1, settings: {}, participants: [], race: { rounds: [], dnf: {} } })).toEqual(['keine-sicherung']); // Backup aus App 2.1
    expect(pruefeSicherung({ ...s, version: 99 })).toEqual(['version-zu-neu']);
    expect(pruefeSicherung({ ...s, version: 'eins' })).toEqual(['version-unbekannt']);
    expect(pruefeSicherung(null)).toEqual(['kein-objekt']);
  });

  it('abgelehnt: fehlende oder falsche Angaben in Event, Regeln, Teilnehmern oder Protokoll', async () => {
    const { id } = await gelaufen();
    const s = await sp.sicherung(id);
    const mit = (f: (k: any) => void) => { const k = JSON.parse(JSON.stringify(s)); f(k); return pruefeSicherung(k); };
    expect(mit(k => { delete k.event.name; })).toEqual(['event']);
    expect(mit(k => { k.event.datum = '16.01.2027'; })).toEqual(['event']);
    expect(mit(k => { k.lauf.regeln.format = 'schach'; })).toEqual(['regeln']);
    expect(mit(k => { k.lauf.regeln.runden = 2.5; })).toEqual(['regeln']);
    expect(mit(k => { k.teilnahmen[0].kind = 'ja'; })).toEqual(['teilnahmen']);
    expect(mit(k => { k.personen = {}; })).toEqual(['personen']);
    expect(mit(k => { k.protokoll[0].zeit = 'gestern'; })).toEqual(['protokoll']);
    expect(mit(k => { k.protokoll[1].art = 'zaubern'; })).toEqual(['protokoll']);
    expect(mit(k => { k.protokoll[1].zustand = 'vielleicht'; })).toEqual(['protokoll']);
  });

  it('abgelehnt: Daten, die nicht zusammenpassen (Erfassung für Unbekannte, doppelte Kennungen, fremder Lauf)', async () => {
    const { id } = await gelaufen();
    const s = await sp.sicherung(id);
    const mit = (f: (k: any) => void) => { const k = JSON.parse(JSON.stringify(s)); f(k); return pruefeSicherung(k); };
    expect(mit(k => { k.protokoll[1].teilnehmer = 'gibt-es-nicht'; })).toEqual(['verweis']);
    expect(mit(k => { k.teilnahmen[0].personId = 'gibt-es-nicht'; })).toEqual(['verweis']);
    expect(mit(k => { k.teilnahmen[1].laufId = 'anderer-lauf'; })).toEqual(['verweis']);
    expect(mit(k => { k.lauf.eventId = 'anderes-event'; })).toEqual(['verweis']);
    expect(mit(k => { k.protokoll[2].id = k.protokoll[1].id; })).toEqual(['doppelte-kennung']);
    expect(mit(k => { k.protokoll[2].nr = k.protokoll[1].nr; })).toEqual(['doppelte-kennung']);
    expect(mit(k => { k.teilnahmen[1].id = k.teilnahmen[0].id; })).toContain('doppelte-kennung');
  });

  it('eine abgelehnte Sicherung verändert nichts auf dem Gerät', async () => {
    const { id } = await gelaufen();
    const s = await sp.sicherung(id);
    const kaputt = { ...s, protokoll: [{ ...s.protokoll[0]!, zeit: null }] };
    expect(await problem(sp.sicherungLaden(kaputt, { ersetzen: true }))).toBe('ungueltig');
    expect((await daten(id)).protokoll).toHaveLength(8);
  });
});

describe('Beschädigte Daten auf dem Gerät', () => {
  it('ein beschädigtes Event wird gemeldet, bleibt unangetastet liegen und lässt sich als Rohdaten sichern', async () => {
    const { id } = await rennen();
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    const db = await openDB(name);
    const lauf = (await db.getAll('laeufe'))[0];
    await db.put('laeufe', { ...lauf, regeln: { ...lauf.regeln, runden: 'viele' } }); // von außen beschädigt
    db.close();

    const g = await sp.laden(id);
    expect(g).toMatchObject({ ok: false, befunde: ['regeln'] });
    expect(!g.ok && (g.roh as any).protokoll).toHaveLength(1);               // die Rohdaten sind vollständig da
    expect(await problem(sp.eingabe(id, { art: 'ende', zeit: T0 }))).toBe('ungueltig'); // nichts wird überschrieben
    const danach = await openDB(name);
    expect((await danach.getAll('laeufe'))[0].regeln.runden).toBe('viele');
    expect(await danach.count('protokoll')).toBe(1);
    danach.close();
  });

  it('die übrigen Events bleiben nutzbar; „Meine Events“ kennzeichnet das beschädigte', async () => {
    const { id } = await rennen();
    const gut = await sp.eventAnlegen({ name: 'In Ordnung' }, T0 + 5000);
    const db = await openDB(name);
    const t0 = (await db.getAll('teilnahmen'))[0];
    await db.put('teilnahmen', { ...t0, kind: null });
    db.close();
    expect((await sp.uebersicht()).map(u => [u.event.name, u.stand]).sort()).toEqual([['In Ordnung', 'in-vorbereitung'], ['Testlauf', 'nicht-lesbar']]);
    expect((await sp.laden(gut.event.id)).ok).toBe(true);
    expect((await sp.laden(id)).ok).toBe(false);
  });

  it('ein unbekanntes Event wird als „nicht gefunden“ gemeldet', async () => {
    expect(await problem(sp.laden('gibt-es-nicht'))).toBe('nicht-gefunden');
  });
});

/*
  „Event zurücksetzen“ (von Michi am 02.12.2026 entschieden): Der ganze Rennstand geht zurück auf „vor dem Start“ –
  Zeiten, Runden, Korrekturen, „nicht angetreten“, „aufgegeben“, außer Wertung. Teilnehmer (auch nachgemeldete),
  Startnummern und Einstellungen bleiben.
*/
describe('Event zurücksetzen', () => {
  it('Classic Race: Zeiten, „aufgegeben“ und „nicht angetreten“ sind weg, das Event ist wieder startbereit', async () => {
    const { id, a, b, k } = await rennen();
    await sp.regelnAendern(id, { rundenKm: 5, nachfrage: false, scansperre: false });
    await sp.eingabe(id, { art: 'nicht-angetreten', teilnehmer: k.id, an: true, zeit: T0 - 1000 });
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: a.id, quelle: 'tippen', zeit: t('20:00') });
    await sp.eingabe(id, { art: 'raus', teilnehmer: b.id, an: true, zeit: t('21:00') });
    expect(status(alsRennen(await daten(id))).phase).toBe('beendet');
    const vorher = await daten(id);

    await sp.eventZuruecksetzen(id, T0 + 5_000_000);
    const d = await daten(id);
    expect(d.protokoll).toEqual([]);
    expect(status(alsRennen(d))).toMatchObject({ phase: 'bereit' });
    expect(wertung(alsRennen(d)).zeilen.map(z => [z.teilnehmer.name, z.platz, z.status])).toEqual([['Anna Muster', null, 'gewertet'], ['Ben', null, 'gewertet'], ['Kim', null, 'gewertet']] /* niemand hat eine Zeit, niemand ist „nicht angetreten“ oder „aufgegeben“ */);
    // Teilnehmer, Startnummern, Regeln und Optionen bleiben genau, wie sie waren
    expect(d.teilnahmen).toEqual(vorher.teilnahmen);
    expect(d.personen).toEqual(vorher.personen);
    expect(d.lauf).toEqual(vorher.lauf);
    expect(d.event).toEqual({ ...vorher.event, geaendertAm: T0 + 5_000_000 });
    // danach lässt sich ganz normal neu starten
    expect((await sp.eingabe(id, { art: 'start', zeit: T0 + 6_000_000 })).ok).toBe(true);
    expect((await sp.eingabe(id, { art: 'erfassung', teilnehmer: k.id, quelle: 'tippen', zeit: T0 + 7_500_000 })).ok).toBe(true); // Kim ist wieder dabei
  });

  it('Pace Up: Runden, Korrekturen und „außer Wertung“ sind weg; nachgemeldete Teilnehmer bleiben als normale Teilnehmer', async () => {
    const { id, a, b, k } = await rennen('pace-up');
    await sp.regelnAendern(id, { rundenKm: 1, runden: 3, nachfrage: false, scansperre: false });
    await sp.optionenAendern(id, { toene: false });
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    for (const [p, zeit] of [[a, '5:00'], [b, '5:30'], [k, '7:00']] as const) await sp.eingabe(id, { art: 'erfassung', teilnehmer: p.id, quelle: 'tippen', zeit: t(zeit) });
    const nach = await sp.nachmelden(id, { name: 'Dana' }, t('8:00')); // nach der ersten Runde: außer Wertung
    expect(nach.ok).toBe(true);
    await sp.eingabe(id, { art: 'zeit', teilnehmer: a.id, runde: 0, sek: 290, zeit: t('8:30') }); // Korrektur
    await sp.eingabe(id, { art: 'start', zeit: t('10:00') });
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: a.id, quelle: 'tippen', zeit: t('14:40') });
    const mitten = await daten(id);
    expect(wertung(alsRennen(mitten)).zeilen.find(z => z.teilnehmer.name === 'Dana')!.status).toBe('ausser-wertung');
    expect(mitten.teilnahmen).toHaveLength(4);

    await sp.eventZuruecksetzen(id);
    const d = await daten(id);
    expect(d.protokoll).toEqual([]);
    expect(status(alsRennen(d))).toMatchObject({ phase: 'bereit' });
    expect(d.teilnahmen.map(x => [x.vorname, x.startnummer])).toEqual([['Anna', '1'], ['Ben', '2'], ['Kim', '3'], ['Dana', '4']]);
    expect(d.lauf.regeln).toMatchObject({ format: 'pace-up', rundenKm: 1, runden: 3, nachfrage: false, scansperre: false });
    expect(d.lauf.optionen).toMatchObject({ toene: false });
    // Dana läuft im neuen Rennen von Anfang an in der Wertung mit
    await sp.eingabe(id, { art: 'start', zeit: T0 + 9_000_000 });
    for (const p of d.teilnahmen) await sp.eingabe(id, { art: 'erfassung', teilnehmer: p.id, quelle: 'tippen', zeit: T0 + 9_000_000 + 300_000 + p.reihenfolge * 1000 });
    const neu = wertung(alsRennen(await daten(id)));
    expect(neu.zeilen.find(z => z.teilnehmer.name === 'Dana')!.status).not.toBe('ausser-wertung');
    expect(neu.zeilen.find(z => z.teilnehmer.name === 'Anna Muster')!.abschnitte[0]!.sek).toBe(300); // die alte Korrektur (4:50) gilt nicht mehr
  });

  it('andere Events bleiben unberührt; ein unbekanntes Event wird gemeldet; ohne Rennstand ändert sich nichts', async () => {
    const eins = await rennen();
    const zwei = await rennen();
    await sp.eingabe(zwei.id, { art: 'start', zeit: T0 });
    await sp.eventZuruecksetzen(eins.id);
    expect((await daten(eins.id)).teilnahmen).toHaveLength(3);
    expect((await daten(zwei.id)).protokoll).toHaveLength(1);
    expect(await problem(sp.eventZuruecksetzen('gibt-es-nicht'))).toBe('nicht-gefunden');
  });
});

describe('Proberennen', () => {
  const probe = (format: 'klassisch' | 'pace-up' = 'klassisch') => sp.proberennenAnlegen({ name: 'Proberennen', format, regeln: format === 'pace-up' ? { rundenKm: 0.4, runden: 3 } : { rundenKm: 1, runden: 1, wertungsart: 'strecke' }, namen: ['Mia', 'Noah', 'Lina', 'Paul', 'Ella', 'Finn'] }, T0);

  it('ein normales Event mit dem Kennzeichen „Probe“ und sechs Beispiel-Teilnehmern, sofort startbereit', async () => {
    const d = await probe('pace-up');
    expect(d.event).toMatchObject({ name: 'Proberennen', probe: true });
    expect(d.event.vorbereitung).toBeUndefined();
    expect(d.teilnahmen.map(x => [x.startnummer, x.vorname])).toEqual([['1', 'Mia'], ['2', 'Noah'], ['3', 'Lina'], ['4', 'Paul'], ['5', 'Ella'], ['6', 'Finn']]);
    expect(await daten(d.event.id)).toEqual(d);
    expect((await sp.uebersicht()).map(u => [u.event.name, u.stand, u.event.probe])).toEqual([['Proberennen', 'startbereit', true]]);
  });

  it('Hinweise bei zu schnellen Zeiten sind aus (kurze Übungsrunden), der Doppelscanschutz bleibt', async () => {
    const d = await probe();
    expect(d.lauf.regeln).toMatchObject({ nachfrage: false, scansperre: false });
    const [mia] = d.teilnahmen;
    await sp.eingabe(d.event.id, { art: 'start', zeit: T0 });
    expect((await sp.eingabe(d.event.id, { art: 'erfassung', teilnehmer: mia!.id, quelle: 'tippen', zeit: T0 + 3000 })).ok).toBe(true); // nach 3 Sekunden: zählt sofort
    expect(await sp.eingabe(d.event.id, { art: 'erfassung', teilnehmer: mia!.id, quelle: 'tippen', zeit: T0 + 4000 })).toMatchObject({ ok: false });
  });

  it('es gibt immer nur ein Proberennen: Ein neues ersetzt das vorige; echte Events bleiben', async () => {
    const echt = await rennen();
    const erstes = await probe();
    await sp.eingabe(erstes.event.id, { art: 'start', zeit: T0 });
    const zweites = await probe('pace-up');
    expect((await sp.laden(erstes.event.id).catch(() => 'fehlt'))).toBe('fehlt');
    const liste = await sp.uebersicht();
    expect(liste.filter(u => u.event.probe).map(u => u.event.id)).toEqual([zweites.event.id]);
    expect(liste.filter(u => !u.event.probe).map(u => u.event.id)).toEqual([echt.id]);
  });

  it('„Neu starten“ ist Zurücksetzen: Die Beispiel-Läufer bleiben, der Rennstand ist weg', async () => {
    const d = await probe();
    await sp.eingabe(d.event.id, { art: 'start', zeit: T0 });
    await sp.eventZuruecksetzen(d.event.id);
    const danach = await daten(d.event.id);
    expect(danach.protokoll).toEqual([]);
    expect(danach.teilnahmen).toHaveLength(6);
    expect(danach.event.probe).toBe(true);
  });
});

describe('Sicherung aller Events in einer Datei', () => {
  it('enthält jedes Event vollständig, aber nie das Proberennen; die Datei lässt sich auf einem leeren Gerät wieder laden', async () => {
    const eins = await rennen();
    const zwei = await rennen('pace-up');
    await sp.eingabe(eins.id, { art: 'start', zeit: T0 });
    await sp.proberennenAnlegen({ name: 'Proberennen', format: 'klassisch', regeln: { rundenKm: 1 }, namen: ['Mia', 'Noah'] });
    const { datei, nichtLesbar } = await sp.sicherungAlle(T0 + 1);
    expect(nichtLesbar).toBe(0);
    expect(datei).toMatchObject({ art: 'laps-sicherung-alle', erstelltAm: T0 + 1 });
    expect(datei.events.map(e => e.event.id).sort()).toEqual([eins.id, zwei.id].sort());

    const gelesen = leseSicherungen(JSON.stringify(datei));
    expect(gelesen.ok).toBe(true);
    const neu = await oeffneSpeicher(name + '-zweites-geraet');
    try {
      if (gelesen.ok) for (const s of gelesen.sicherungen) await neu.sicherungLaden(s);
      const g = await neu.laden(eins.id);
      expect(g.ok && g.daten).toEqual(await daten(eins.id));
      expect((await neu.uebersicht()).map(u => u.event.id).sort()).toEqual([eins.id, zwei.id].sort());
    } finally { neu.schliessen(); }
  });

  it('eine Datei mit einem einzelnen Event wird genauso gelesen; passt ein Event nicht, wird die ganze Datei abgelehnt', async () => {
    const { id } = await rennen();
    const eine = await sp.sicherung(id);
    const einzeln = leseSicherungen(JSON.stringify(eine));
    expect(einzeln.ok && einzeln.sicherungen.map(s => s.event.id)).toEqual([id]);

    const { datei } = await sp.sicherungAlle();
    const kaputt = { ...datei, events: [...datei.events, { ...eine, teilnahmen: [{ ...eine.teilnahmen[0], laufId: 'gibt-es-nicht' }] }] };
    expect(leseSicherungen(JSON.stringify(kaputt)).ok).toBe(false);
    expect(leseSicherungen('kein json')).toEqual({ ok: false, befunde: ['kein-objekt'] });
    expect(leseSicherungen(JSON.stringify({ ...datei, version: 999 }))).toEqual({ ok: false, befunde: ['version-zu-neu'] });
  });

  it('ein Event, das es schon gibt, wird beim Laden nicht überschrieben', async () => {
    const { id, a } = await rennen();
    const { datei } = await sp.sicherungAlle();
    await sp.teilnehmerAendern(a.id, { name: 'Geändert' });
    expect(await problem(sp.sicherungLaden(datei.events[0]))).toBe('existiert-schon');
    expect((await daten(id)).teilnahmen[0]!.vorname).toBe('Geändert');
  });
});

/*
  Teilpaket 2.17, Nr. 3 (design/AENDERUNGEN.md, docs/05): Neu angelegte Events zählen die Plätze bei Gleichstand
  fortlaufend (1, 1, 2). Bestehende Events und Events ohne Angabe behalten 1, 1, 3 – alte Ergebnisse ändern sich nicht.
*/
describe('Gleichstand: Voreinstellung für neue Events', () => {
  /** Classic Race über eine Strecke, Anna und Ben zeitgleich, Kim dahinter */
  async function mitGleichstand(id: string, a: string, b: string, k: string) {
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    for (const [wer, zeit] of [[a, '20:00'], [b, '20:00'], [k, '25:00']] as const) await sp.eingabe(id, { art: 'erfassung', teilnehmer: wer, quelle: 'rennleitung', zeit: t(zeit) });
    return wertung(alsRennen(await daten(id))).zeilen.map(z => z.platz);
  }

  it('ein neues Event zählt 1, 1, 2 – die Auswahl steht in den Regeln des Laufs', async () => {
    const { id, a, b, k } = await rennen();
    expect((await daten(id)).lauf.regeln.gleichstand).toBe('fortlaufend');
    expect(await mitGleichstand(id, a.id, b.id, k.id)).toEqual([1, 1, 2]);
  });

  it('die Auswahl bleibt: Wer 1, 1, 3 wählt, bekommt 1, 1, 3', async () => {
    const { id, a, b, k } = await rennen();
    await sp.regelnAendern(id, { gleichstand: 'ueberspringen' });
    expect(await mitGleichstand(id, a.id, b.id, k.id)).toEqual([1, 1, 3]);
  });

  it('ein Event ohne Angabe (von vor 2.17) behält 1, 1, 3 – auch nach dem Laden aus einer Sicherung und im beendeten Rennen', async () => {
    const { id, a, b, k } = await rennen();
    await mitGleichstand(id, a.id, b.id, k.id);
    const alt = await sp.sicherung(id);
    delete alt.lauf.regeln.gleichstand; // so sehen die Regeln aller Events aus, die vor 2.17 angelegt wurden
    await sp.sicherungLaden(alt, { ersetzen: true });
    const d = await daten(id);
    expect(d.lauf.regeln.gleichstand).toBeUndefined();
    expect(wertung(alsRennen(d)).zeilen.map(z => z.platz)).toEqual([1, 1, 3]);
  });

  it('Format wechseln: Die Auswahl bleibt – beim neuen Event fortlaufend, beim alten ohne Angabe', async () => {
    const neu = await sp.eventAnlegen({ name: 'Neu', format: 'pace-up' }, T0);
    expect((await sp.formatWechseln(neu.event.id, 'klassisch')).regeln.gleichstand).toBe('fortlaufend');
    await sp.regelnAendern(neu.event.id, { gleichstand: 'ueberspringen' });
    expect((await sp.formatWechseln(neu.event.id, 'pace-race')).regeln.gleichstand).toBe('ueberspringen');

    const alt = await sp.sicherung(neu.event.id);
    delete alt.lauf.regeln.gleichstand;
    await sp.sicherungLaden(alt, { ersetzen: true });
    expect((await sp.formatWechseln(neu.event.id, 'pace-up')).regeln.gleichstand).toBeUndefined();
  });

  it('das Proberennen folgt der neuen Voreinstellung', async () => {
    const d = await sp.proberennenAnlegen({ name: 'Proberennen', format: 'klassisch', regeln: { rundenKm: 1, runden: 1, wertungsart: 'strecke' }, namen: ['Mia', 'Noah'] }, T0);
    expect(d.lauf.regeln.gleichstand).toBe('fortlaufend');
  });
});

describe('Zeitauflösung: Vorauswahl für neue Events', () => {
  const aufloesung = async (id: string) => aufloesungVon((await daten(id)).lauf.regeln);

  it('ein neues Event folgt der Strecke: Classic Race bis 1 km in Zehnteln, darüber in Sekunden', async () => {
    const { id } = await rennen();
    expect((await daten(id)).lauf.regeln.zeitaufloesung).toBe('auto');
    expect(await aufloesung(id)).toBe('sekunden'); // noch ohne Strecke
    await sp.regelnAendern(id, { rundenKm: 0.1 });
    expect(await aufloesung(id)).toBe('zehntel');
    await sp.regelnAendern(id, { rundenKm: 5 });
    expect(await aufloesung(id)).toBe('sekunden');
    // vor dem Start bleibt es bei der Vorauswahl
    expect((await daten(id)).lauf.regeln.zeitaufloesung).toBe('auto');
  });

  it('eine eigene Wahl gilt, auch wenn sich die Strecke ändert', async () => {
    const { id } = await rennen();
    await sp.regelnAendern(id, { rundenKm: 5, zeitaufloesung: 'zehntel' });
    expect(await aufloesung(id)).toBe('zehntel');
    await sp.regelnAendern(id, { rundenKm: 10 });
    expect(await aufloesung(id)).toBe('zehntel');
    expect(await problem(sp.regelnAendern(id, { zeitaufloesung: 'hundertstel' as never }))).toBe('ungueltig');
  });

  it('nach dem Start bleibt, was bis dahin galt: Eine berichtigte Strecke stellt die Wertung nicht um', async () => {
    const { id, a } = await rennen();
    await sp.regelnAendern(id, { rundenKm: 0.8 });
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: a.id, quelle: 'rennleitung', zeit: t('2:41.39') });
    await sp.regelnAendern(id, { rundenKm: 1.2 });
    const d = await daten(id);
    expect(d.lauf.regeln).toMatchObject({ rundenKm: 1.2, zeitaufloesung: 'zehntel' });
    expect(wertung(alsRennen(d)).zeilen[0]!.gesamt).toBe(161.3);
    // umstellen lässt es sich weiter, auch nach dem Rennen
    await sp.regelnAendern(id, { zeitaufloesung: 'sekunden' });
    expect(wertung(alsRennen(await daten(id))).zeilen[0]!.gesamt).toBe(161);
  });

  it('ein Event ohne Angabe (von vor der Einführung) bleibt bei Sekunden – auch ein kurzes, auch nach dem Laden aus einer Sicherung', async () => {
    const { id, a } = await rennen();
    await sp.regelnAendern(id, { rundenKm: 0.1 });
    await sp.eingabe(id, { art: 'start', zeit: T0 });
    await sp.eingabe(id, { art: 'erfassung', teilnehmer: a.id, quelle: 'rennleitung', zeit: t('0:12.39') });
    const alt = await sp.sicherung(id);
    delete alt.lauf.regeln.zeitaufloesung; // so sehen die Regeln aller Events von vorher aus
    await sp.sicherungLaden(alt, { ersetzen: true });
    const d = await daten(id);
    expect(d.lauf.regeln.zeitaufloesung).toBeUndefined();
    expect(wertung(alsRennen(d)).zeilen[0]!.gesamt).toBe(12);
    // eine berichtigte Strecke ändert daran nichts
    await sp.regelnAendern(id, { rundenKm: 0.2 });
    expect((await daten(id)).lauf.regeln.zeitaufloesung).toBeUndefined();
  });

  it('Format wechseln: Es gilt wieder die Vorauswahl – im alten Event ohne Angabe bleiben Sekunden', async () => {
    const neu = await sp.eventAnlegen({ name: 'Neu', format: 'pace-up' }, T0);
    expect((await sp.formatWechseln(neu.event.id, 'stoppuhr')).regeln.zeitaufloesung).toBe('auto');
    expect(await aufloesung(neu.event.id)).toBe('zehntel'); // Stoppuhr ohne Länge
    await sp.regelnAendern(neu.event.id, { zeitaufloesung: 'sekunden' });
    expect((await sp.formatWechseln(neu.event.id, 'klassisch')).regeln.zeitaufloesung).toBe('auto');

    const alt = await sp.sicherung(neu.event.id);
    delete alt.lauf.regeln.zeitaufloesung;
    await sp.sicherungLaden(alt, { ersetzen: true });
    expect((await sp.formatWechseln(neu.event.id, 'stoppuhr')).regeln.zeitaufloesung).toBeUndefined();
    expect(await aufloesung(neu.event.id)).toBe('sekunden');
  });

  it('das Proberennen folgt der Vorauswahl: Classic Race über 1 km und die Stoppuhr mit 400-m-Runden in Zehnteln', async () => {
    const k = await sp.proberennenAnlegen({ name: 'Proberennen', format: 'klassisch', regeln: { rundenKm: 1, runden: 1, wertungsart: 'strecke' }, namen: ['Mia', 'Noah'] }, T0);
    expect(aufloesungVon(k.lauf.regeln)).toBe('zehntel');
    const s = await sp.proberennenAnlegen({ name: 'Proberennen', format: 'stoppuhr', regeln: { rundenKm: 0.4 }, namen: ['Mia', 'Noah'] }, T0);
    expect(aufloesungVon(s.lauf.regeln)).toBe('zehntel');
    const p = await sp.proberennenAnlegen({ name: 'Proberennen', format: 'pace-up', regeln: { rundenKm: 1, runden: 3 }, namen: ['Mia', 'Noah'] }, T0);
    expect(aufloesungVon(p.lauf.regeln)).toBe('sekunden');
  });
});
