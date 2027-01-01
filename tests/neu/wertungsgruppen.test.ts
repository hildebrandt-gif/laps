/*
  Wertungsgruppen und Geschlecht (Teilpaket 3.2; docs/05 Abschnitt 4, design/AENDERUNGEN.md Nr. 3, 4 und 10)
  Geschlecht, „Kind“ und Wertungsgruppe sind voneinander unabhängig und stehen an der Teilnahme. Gruppen sind frei
  benannt, höchstens eine pro Person, gespeichert als Liste. Jede Wertung mit Angaben steht in der Auswahl „Wertung“:
  dieselben Kriterien wie die Gesamtwertung, Plätze neu gezählt unter den Ausgewählten.
*/
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { urkunden } from '../../app/src/app/druck';
import { bildSeiten, ehrung, exportZusatz, fuerWertung, tabelle, wertungen, wertungMit } from '../../app/src/app/ergebnis';
import type { RennenSicht } from '../../app/src/app/useRennen';
import { alsRennen, gruppenNameFehler, oeffneSpeicher, optionenVon, pruefeSicherung, SpeicherProblem } from '../../app/src/daten';
import type { EventDaten, Speicher } from '../../app/src/daten';
import { ergebnisTabelle, status, wertung, zustand } from '../../app/src/rennlogik';
import type { FormatId } from '../../app/src/rennlogik';
import { T0, t } from '../hilfen/zeit.js';

let nr = 0;
let sp: Speicher;
beforeEach(async () => { sp = await oeffneSpeicher('laps-gruppen-' + ++nr); });
afterEach(() => sp.schliessen());

const daten = async (id: string): Promise<EventDaten> => { const g = await sp.laden(id); if (!g.ok) throw new Error(g.befunde.join()); return g.daten; };
const problem = async (p: Promise<unknown>) => { try { await p; } catch (e) { return e instanceof SpeicherProblem ? e.grund : String(e); } return 'kein Fehler'; };
const sicht = (d: EventDaten): RennenSicht => {
  const rennen = alsRennen(d);
  return { id: d.event.id, daten: d, rennen, z: zustand(rennen), st: status(rennen), W: wertung(rennen), optionen: optionenVon(d.lauf) } as unknown as RennenSicht;
};

/** Ein Event mit eingeschalteten Wertungsgruppen und sechs erfundenen Personen. */
async function event(format: FormatId = 'klassisch') {
  const { event } = await sp.eventAnlegen({ name: 'Vereinslauf', format }, T0 - 86400000);
  await sp.regelnAendern(event.id, { wertungsart: 'strecke', runden: 1, rundenKm: 5, scansperre: false, nachfrage: false });
  await sp.eventAendern(event.id, { wertungsgruppen: true });
  const id: Record<string, string> = {};
  for (const name of ['Anna', 'Ben', 'Cleo', 'Dana', 'Emil', 'Kim']) id[name] = (await sp.teilnehmerHinzufuegen(event.id, { vorname: name, kind: name === 'Kim' })).id;
  return { e: event.id, id };
}

/** Jugend: Cleo, Emil, Kim · Team Nord: Ben · Damen: Anna, Cleo, Dana · Herren: Ben, Emil · Divers: niemand */
async function mitAngaben(format: FormatId = 'klassisch') {
  const x = await event(format);
  const jugend = await sp.gruppeAnlegen(x.e, 'Jugend');
  const nord = await sp.gruppeAnlegen(x.e, 'Team Nord');
  for (const name of ['Anna', 'Cleo', 'Dana']) await sp.teilnehmerAendern(x.id[name]!, { geschlecht: 'w' });
  for (const name of ['Ben', 'Emil']) await sp.teilnehmerAendern(x.id[name]!, { geschlecht: 'm' });
  for (const name of ['Cleo', 'Emil', 'Kim']) await sp.teilnehmerAendern(x.id[name]!, { gruppe: jugend.id });
  await sp.teilnehmerAendern(x.id.Ben!, { gruppe: nord.id });
  return { ...x, jugend, nord };
}

/** Zieleinlauf: Ben 20:00, Anna 21:00, Cleo 22:00, Emil 23:00, Dana 24:00, Kim 30:00 */
async function gelaufen(format: FormatId = 'klassisch') {
  const x = await mitAngaben(format);
  await sp.eingabe(x.e, { art: 'start', zeit: T0 });
  const ziel: [string, string][] = [['Ben', '20:00'], ['Anna', '21:00'], ['Cleo', '22:00'], ['Emil', '23:00'], ['Dana', '24:00'], ['Kim', '30:00']];
  for (const [name, zeit] of ziel) await sp.eingabe(x.e, { art: 'erfassung', teilnehmer: x.id[name]!, zeit: t(zeit), quelle: 'tippen' });
  return x;
}
const plaetze = (s: RennenSicht, wertungId: string) => tabelle(fuerWertung(s, wertungMit(s, wertungId))).zeilen.map(z => `${z.platz} ${z.name}`);

describe('Wertungsgruppen anlegen, umbenennen, löschen', () => {
  it('Gruppen sind frei benannt und stehen am Event, in der Reihenfolge, in der sie angelegt wurden', async () => {
    const { e } = await event();
    const jugend = await sp.gruppeAnlegen(e, '  Jugend ');
    await sp.gruppeAnlegen(e, 'Team Nord');
    expect(jugend.name).toBe('Jugend');
    expect((await daten(e)).event.gruppen!.map(g => g.name)).toEqual(['Jugend', 'Team Nord']);
  });

  it('ein Name darf nicht leer, nicht zu lang und nicht schon vergeben sein – auch nicht „Damen“, „Kids“ oder „Gesamt“', async () => {
    const { e } = await event();
    await sp.gruppeAnlegen(e, 'Jugend');
    expect(await problem(sp.gruppeAnlegen(e, '   '))).toBe('name-fehlt');
    expect(await problem(sp.gruppeAnlegen(e, 'x'.repeat(25)))).toBe('name-zu-lang');
    expect(await problem(sp.gruppeAnlegen(e, 'jugend'))).toBe('gruppe-vorhanden');
    for (const name of ['Damen', 'herren', 'Divers', 'Kids', 'Gesamt']) expect(await problem(sp.gruppeAnlegen(e, name))).toBe('gruppe-vorhanden');
    expect((await daten(e)).event.gruppen).toHaveLength(1);
    expect(gruppenNameFehler('Senioren', (await daten(e)).event.gruppen!)).toBeNull();
  });

  it('umbenennen: Wer in der Gruppe ist, bleibt darin; der eigene Name darf bleiben, ein vergebener nicht', async () => {
    const { e, id, jugend, nord } = await mitAngaben();
    await sp.gruppeUmbenennen(e, jugend.id, 'U18');
    await sp.gruppeUmbenennen(e, nord.id, 'Team Nord'); // unverändert ist erlaubt
    expect(await problem(sp.gruppeUmbenennen(e, nord.id, 'u18'))).toBe('gruppe-vorhanden');
    expect(await problem(sp.gruppeUmbenennen(e, 'gibt-es-nicht', 'Neu'))).toBe('nicht-gefunden');
    const d = await daten(e);
    expect(d.event.gruppen!.map(g => g.name)).toEqual(['U18', 'Team Nord']);
    expect(d.teilnahmen.find(x => x.id === id.Cleo)!.gruppen).toEqual([jugend.id]);
    expect(wertungen(sicht(d)).map(w => w.name)).toContain('U18');
  });

  it('löschen setzt die Personen der Gruppe auf „keine“; die anderen Gruppen und Angaben bleiben', async () => {
    const { e, id, jugend, nord } = await mitAngaben();
    expect(await sp.gruppeLoeschen(e, jugend.id)).toBe(3);
    const d = await daten(e);
    expect(d.event.gruppen).toEqual([{ id: nord.id, name: 'Team Nord' }]);
    expect(d.teilnahmen.find(x => x.id === id.Cleo)).not.toHaveProperty('gruppen');
    expect(d.teilnahmen.find(x => x.id === id.Cleo)!.geschlecht).toBe('w');
    expect(d.teilnahmen.find(x => x.id === id.Ben)!.gruppen).toEqual([nord.id]);
    expect(await sp.gruppeLoeschen(e, nord.id)).toBe(1);
    expect((await daten(e)).event).not.toHaveProperty('gruppen');
    expect(await problem(sp.gruppeLoeschen(e, nord.id))).toBe('nicht-gefunden');
  });
});

describe('Geschlecht und Gruppe einer Person', () => {
  it('beides ist optional und unabhängig von „Kind“; die Gruppe steht als Liste an der Teilnahme, höchstens eine', async () => {
    const { e, id, jugend, nord } = await mitAngaben();
    const d = await daten(e);
    const von = (name: string) => d.teilnahmen.find(x => x.id === id[name])!;
    expect(von('Kim')).toMatchObject({ kind: true, gruppen: [jugend.id] });
    expect(von('Kim')).not.toHaveProperty('geschlecht');
    expect(von('Anna')).toMatchObject({ kind: false, geschlecht: 'w' });
    expect(von('Anna')).not.toHaveProperty('gruppen');
    // eine neue Gruppe ersetzt die alte
    await sp.teilnehmerAendern(id.Cleo!, { gruppe: nord.id });
    expect((await daten(e)).teilnahmen.find(x => x.id === id.Cleo)!.gruppen).toEqual([nord.id]);
  });

  it('„keine Angabe“ und „keine“ nehmen die Angabe zurück; eine unbekannte Gruppe wird abgelehnt', async () => {
    const { e, id } = await mitAngaben();
    await sp.teilnehmerAendern(id.Cleo!, { geschlecht: null, gruppe: null });
    const cleo = (await daten(e)).teilnahmen.find(x => x.id === id.Cleo)!;
    expect(cleo).not.toHaveProperty('geschlecht');
    expect(cleo).not.toHaveProperty('gruppen');
    expect(await problem(sp.teilnehmerAendern(id.Cleo!, { gruppe: 'gibt-es-nicht' }))).toBe('nicht-gefunden');
  });

  it('gleich beim Eintragen und beim Nachmelden lassen sich Geschlecht und Gruppe mitgeben', async () => {
    const { e, jugend } = await mitAngaben();
    const neu = await sp.teilnehmerHinzufuegen(e, { vorname: 'Finn', geschlecht: 'd', gruppe: jugend.id });
    expect(neu).toMatchObject({ geschlecht: 'd', gruppen: [jugend.id] });
    await sp.eingabe(e, { art: 'start', zeit: T0 });
    const nach = await sp.nachmelden(e, { name: 'Gina', geschlecht: 'w', gruppe: jugend.id, kind: true }, t('1:00'));
    expect(nach.teilnahme).toMatchObject({ geschlecht: 'w', gruppen: [jugend.id], kind: true });
    expect(wertungen(sicht(await daten(e))).map(w => w.name)).toEqual(['Gesamt', 'Kids', 'Damen', 'Herren', 'Divers', 'Jugend', 'Team Nord']);
  });

  it('ohne den Schalter „Wertungsgruppen“ wirken die Angaben nicht, bleiben aber gespeichert', async () => {
    const { e, id, jugend } = await mitAngaben();
    await sp.eventAendern(e, { wertungsgruppen: false });
    let d = await daten(e);
    expect(wertungen(sicht(d)).map(w => w.name)).toEqual(['Gesamt']);
    expect(alsRennen(d).teilnehmer.every(p => !p.kind && p.geschlecht === undefined && p.gruppen === undefined)).toBe(true);
    expect(d.teilnahmen.find(x => x.id === id.Cleo)).toMatchObject({ geschlecht: 'w', gruppen: [jugend.id] });
    await sp.eventAendern(e, { wertungsgruppen: true });
    d = await daten(e);
    expect(alsRennen(d).teilnehmer.find(p => p.id === id.Cleo)).toMatchObject({ geschlecht: 'w', gruppen: [jugend.id] });
  });

  it('„Namen entfernen“ lässt Geschlecht und Gruppe stehen: Die Wertungen ändern sich nicht', async () => {
    const { e, id } = await gelaufen();
    const vorher = plaetze(sicht(await daten(e)), 'damen');
    await sp.nameEntfernen(id.Cleo!);
    const d = await daten(e);
    expect(d.teilnahmen.find(x => x.id === id.Cleo)).toMatchObject({ vorname: '', geschlecht: 'w' });
    expect(plaetze(sicht(d), 'damen')).toEqual(vorher.map(z => z.replace('Cleo', 'Startnummer 03')));
  });

  it('die Sicherung enthält Gruppen und Angaben; ein unbekanntes Geschlecht oder eine kaputte Gruppenliste wird abgelehnt', async () => {
    const { e, id, jugend } = await mitAngaben();
    const s = await sp.sicherung(e);
    expect(pruefeSicherung(s)).toEqual([]);
    expect(s.event.gruppen!.map(g => g.name)).toEqual(['Jugend', 'Team Nord']);
    expect(s.teilnahmen.find(x => x.id === id.Emil)).toMatchObject({ geschlecht: 'm', gruppen: [jugend.id] });
    const kopie = () => JSON.parse(JSON.stringify(s)) as typeof s;
    const a = kopie(); (a.teilnahmen[0] as { geschlecht?: string }).geschlecht = 'x';
    expect(pruefeSicherung(a)).toEqual(['teilnahmen']);
    const b = kopie(); (b.teilnahmen[0] as { gruppen?: unknown }).gruppen = 'Jugend';
    expect(pruefeSicherung(b)).toEqual(['teilnahmen']);
    const c = kopie(); (c.event as { gruppen?: unknown }).gruppen = [{ id: 'g', name: '' }];
    expect(pruefeSicherung(c)).toEqual(['event']);
    const d = kopie(); d.event.gruppen = [d.event.gruppen![0]!, d.event.gruppen![0]!];
    expect(pruefeSicherung(d)).toEqual(['event']);
    // eine Sicherung von vor 3.2 (ohne die neuen Felder) bleibt gültig
    const alt = kopie(); delete alt.event.gruppen; for (const x of alt.teilnahmen) { delete x.geschlecht; delete x.gruppen; }
    expect(pruefeSicherung(alt)).toEqual([]);
  });
});

describe('Auswahl der Wertung', () => {
  it('nur, was Angaben hat – in der Reihenfolge Gesamt, Kids, Damen, Herren, Divers, dann die Gruppen', async () => {
    const { e, id, nord } = await mitAngaben();
    expect(wertungen(sicht(await daten(e))).map(w => w.name)).toEqual(['Gesamt', 'Kids', 'Damen', 'Herren', 'Jugend', 'Team Nord']);
    // niemand mehr in „Team Nord“, kein Kind mehr: Beide Wertungen verschwinden aus der Auswahl
    await sp.teilnehmerAendern(id.Ben!, { gruppe: null });
    await sp.teilnehmerAendern(id.Kim!, { kind: false });
    const s = sicht(await daten(e));
    expect(wertungen(s).map(w => w.name)).toEqual(['Gesamt', 'Damen', 'Herren', 'Jugend']);
    expect(wertungMit(s, 'gruppe-' + nord.id).id).toBe('gesamt'); // eine Wertung, die es nicht mehr gibt, fällt auf „Gesamt“
  });

  it('jede Wertung zählt ihre Plätze neu, in der Reihenfolge der Gesamtwertung; „Gesamt“ enthält immer alle', async () => {
    const { e, jugend, nord } = await gelaufen();
    const s = sicht(await daten(e));
    expect(plaetze(s, 'gesamt')).toEqual(['1 Ben', '2 Anna', '3 Cleo', '4 Emil', '5 Dana', '6 Kim']);
    expect(plaetze(s, 'damen')).toEqual(['1 Anna', '2 Cleo', '3 Dana']);
    expect(plaetze(s, 'herren')).toEqual(['1 Ben', '2 Emil']);
    expect(plaetze(s, 'kids')).toEqual(['1 Kim']);
    expect(plaetze(s, 'gruppe-' + jugend.id)).toEqual(['1 Cleo', '2 Emil', '3 Kim']);
    expect(plaetze(s, 'gruppe-' + nord.id)).toEqual(['1 Ben']);
  });

  it('jede Wertung hat ihr eigenes Podest in der Siegerehrung', async () => {
    const { e, jugend } = await gelaufen();
    const s = sicht(await daten(e));
    const podest = (id: string) => ehrung(fuerWertung(s, wertungMit(s, id))).stufen.map(st => `${st.platz}: ${st.personen.map(p => p.name).join('+')}`);
    expect(ehrung(fuerWertung(s, wertungMit(s, 'damen'))).titel).toBe('Anna gewinnt!');
    expect(podest('damen')).toEqual(['1: Anna', '2: Cleo', '3: Dana']);
    expect(podest('gruppe-' + jugend.id)).toEqual(['1: Cleo', '2: Emil', '3: Kim']);
  });

  it('Last One Standing: auch in jeder Gruppe gilt bei gleicher Rundenzahl derselbe Platz', async () => {
    const { e, id, jugend } = await mitAngaben('last-one-standing');
    await sp.regelnAendern(e, { rundenKm: 1, limitSek: 480, autoStart: false });
    await sp.eingabe(e, { art: 'start', zeit: T0 });
    for (const name of ['Anna', 'Ben', 'Cleo', 'Emil']) await sp.eingabe(e, { art: 'erfassung', teilnehmer: id[name]!, zeit: t('6:00'), quelle: 'tippen' });
    await sp.eingabe(e, { art: 'zielschluss', zeit: t('8:00') }); // Dana und Kim sind raus
    await sp.eingabe(e, { art: 'start', zeit: t('8:00') });
    await sp.eingabe(e, { art: 'erfassung', teilnehmer: id.Ben!, zeit: t('14:00'), quelle: 'tippen' });
    await sp.eingabe(e, { art: 'zielschluss', zeit: t('16:00') }); // Anna, Cleo und Emil sind raus: Ben gewinnt
    const s = sicht(await daten(e));
    expect(s.st.phase).toBe('beendet');
    expect(plaetze(s, 'gesamt')).toEqual(['1 Ben', '2 Anna', '2 Cleo', '2 Emil', '3 Dana', '3 Kim']);
    expect(plaetze(s, 'gruppe-' + jugend.id)).toEqual(['1 Cleo', '1 Emil', '2 Kim']);
    expect(plaetze(s, 'damen')).toEqual(['1 Anna', '1 Cleo', '2 Dana']);
  });
});

/*
  Abschluss von Paket 3 (Teilpaket 3.6): dieselben Wertungen in jedem Format mit Rangliste. Das Feld ist überall
  dasselbe und kommt überall in derselben Reihenfolge an: Ben, Anna, Cleo, Emil, Dana, Kim.
*/
describe('In jedem Format mit Rangliste: Auswahl, Podest, Urkunde, Ergebnisbild und Excel', () => {
  const REIHE = ['Ben', 'Anna', 'Cleo', 'Emil', 'Dana', 'Kim'];
  type Feld = Awaited<ReturnType<typeof mitAngaben>>;
  const tipp = (x: Feld, name: string, zeit: string) => sp.eingabe(x.e, { art: 'erfassung', teilnehmer: x.id[name]!, zeit: t(zeit), quelle: 'tippen' });

  const LAEUFE: Record<string, () => Promise<Feld>> = {
    // zwei Runden, alle in der zweiten zehn Sekunden schneller: keine Strafe, die Gesamtzeit entscheidet
    'Pace Up': async () => {
      const x = await mitAngaben('pace-up');
      await sp.regelnAendern(x.e, { runden: 2, rundenKm: 1 });
      await sp.eingabe(x.e, { art: 'start', zeit: T0 });
      for (const [i, name] of REIHE.entries()) await tipp(x, name, `${5 + i}:00`);
      await sp.eingabe(x.e, { art: 'start', zeit: t('12:00') });
      for (const [i, name] of REIHE.entries()) await tipp(x, name, `${16 + i * 2}:50`);
      return x;
    },
    // jede Runde bleibt die letzte Person der Reihe weg: Kim schafft keine Runde, Ben alle fünf
    'Pace Race': async () => {
      const x = await mitAngaben('pace-race');
      await sp.regelnAendern(x.e, { rundenKm: 1, limitSek: 480, limitSchritt: 30 });
      for (let runde = 1; runde <= 5; runde++) {
        const start = (runde - 1) * 10;
        await sp.eingabe(x.e, { art: 'start', zeit: t(`${start}:00`) });
        for (const [i, name] of REIHE.slice(0, 6 - runde).entries()) await tipp(x, name, `${start + 5}:${10 + i}`);
        if (sicht(await daten(x.e)).st.phase === 'laeuft') await sp.eingabe(x.e, { art: 'zielschluss', zeit: t(`${start + 9}:00`) });
      }
      return x;
    },
    // alle schätzen 25:00 und laufen der Reihe nach je zehn Sekunden mehr daneben
    'Schätzlauf': async () => {
      const x = await mitAngaben('schaetzlauf');
      for (const name of REIHE) await sp.prognoseSetzen(x.id[name]!, 1500);
      await sp.eingabe(x.e, { art: 'start', zeit: T0 });
      for (const [i, name] of REIHE.entries()) await tipp(x, name, `25:${10 + i * 10}`);
      await sp.aufloesungSetzen(x.e, 1); // Plätze und Wertungen gibt es erst nach der Auflösung
      return x;
    }
  };

  for (const [format, lauf] of Object.entries(LAEUFE)) {
    it(`${format}: jede Wertung zählt ihre Plätze neu, mit eigenem Podest, Zeile auf der Urkunde, Ergebnisbild und Spalte in der Excel-Datei`, async () => {
      const x = await lauf();
      const s = sicht(await daten(x.e));
      expect(s.st.phase).toBe('beendet');
      expect(wertungen(s).map(w => w.name)).toEqual(['Gesamt', 'Kids', 'Damen', 'Herren', 'Jugend', 'Team Nord']);
      expect(plaetze(s, 'gesamt')).toEqual(['1 Ben', '2 Anna', '3 Cleo', '4 Emil', '5 Dana', '6 Kim']);
      expect(plaetze(s, 'damen')).toEqual(['1 Anna', '2 Cleo', '3 Dana']);
      expect(plaetze(s, 'herren')).toEqual(['1 Ben', '2 Emil']);
      expect(plaetze(s, 'kids')).toEqual(['1 Kim']);
      expect(plaetze(s, 'gruppe-' + x.jugend.id)).toEqual(['1 Cleo', '2 Emil', '3 Kim']);

      // Siegerehrung der gewählten Wertung
      const damen = fuerWertung(s, wertungMit(s, 'damen'));
      expect(ehrung(damen).titel).toBe('Anna gewinnt!');
      expect(ehrung(damen).stufen.map(st => `${st.platz}: ${st.personen.map(p => p.name).join('+')}`)).toEqual(['1: Anna', '2: Cleo', '3: Dana']);

      // Urkunde: Gesamtplatz groß, die Podestplätze der eigenen Wertungen als Zeilen darunter
      const { liste } = urkunden(s, true);
      const von = (name: string) => { const u = liste.find(v => v.name === name)!; return { block: u.block.art === 'platz' ? `${u.block.zahl}. ${u.block.wertung}` : u.block.art, zusatz: u.zusatz }; };
      expect(von('Ben').zusatz).toEqual(['Herren-Wertung: 1. Platz', 'Wertung Team Nord: 1. Platz']);
      expect(von('Cleo').zusatz).toEqual(['Damen-Wertung: 2. Platz', 'Wertung Jugend: 1. Platz']);
      expect(von('Emil')).toEqual({ block: '2. Herren-Wertung', zusatz: ['Wertung Jugend: 2. Platz'] });

      // Ergebnisbild der gewählten Wertung: ihr Name im Kopf, nur ihre Personen, Plätze neu gezählt
      const [bild] = bildSeiten(damen, '4. Dezember 2026', 'Damen');
      expect(`${bild!.stand} ${bild!.schaetzlauf?.kopf ?? ''}`).toContain('Damen');
      expect(bild!.zeilen.map(z => `${z.platz} ${z.name}`)).toEqual(['1 Anna', '2 Cleo', '3 Dana']);

      // Excel: Geschlecht und Wertungsgruppe hinter dem Namen, am Ende je Wertung der Platz darin
      const zeilen = ergebnisTabelle(s.rennen, format, false, exportZusatz(s));
      const kopf = zeilen.find(z => z[0] === 'Platz')!;
      expect(kopf.slice(0, 4)).toEqual(['Platz', 'Name', 'Geschlecht', 'Wertungsgruppe']);
      expect(kopf.slice(-5)).toEqual(['Platz Kids', 'Platz Damen', 'Platz Herren', 'Platz Jugend', 'Platz Team Nord']);
      const zeile = (name: string) => { const z = zeilen.find(v => v[1] === name)!; return [...z.slice(0, 4), ...z.slice(-5)]; };
      expect(zeile('Ben')).toEqual([1, 'Ben', 'männlich', 'Team Nord', '', '', 1, '', 1]);
      expect(zeile('Cleo')).toEqual([3, 'Cleo', 'weiblich', 'Jugend', '', 2, '', 1, '']);
      expect(zeile('Kim')).toEqual([6, 'Kim', '', 'Jugend', 1, '', '', 3, '']);
    });
  }
});

describe('Urkunde und Excel-Datei', () => {
  it('Urkunde: der Gesamtplatz wie bisher, darunter je eine Zeile für Platz 1 bis 3 in Kids-, Geschlechter- und Gruppenwertung', async () => {
    const { e } = await gelaufen();
    const { liste } = urkunden(sicht(await daten(e)), true);
    const von = (name: string) => { const u = liste.find(x => x.name === name)!; return { block: u.block, zusatz: u.zusatz }; };
    expect(von('Ben')).toEqual({ block: { art: 'platz', zahl: 1, wertung: 'Gesamtwertung' }, zusatz: ['Herren-Wertung: 1. Platz', 'Wertung Team Nord: 1. Platz'] });
    expect(von('Cleo')).toEqual({ block: { art: 'platz', zahl: 3, wertung: 'Gesamtwertung' }, zusatz: ['Damen-Wertung: 2. Platz', 'Wertung Jugend: 1. Platz'] });
    // kein Podestplatz in der Gesamtwertung: Der erste Podestplatz einer eigenen Wertung steht groß, die übrigen als Zeile
    expect(von('Emil')).toEqual({ block: { art: 'platz', zahl: 2, wertung: 'Herren-Wertung' }, zusatz: ['Wertung Jugend: 2. Platz'] });
    expect(von('Dana')).toEqual({ block: { art: 'platz', zahl: 3, wertung: 'Damen-Wertung' }, zusatz: [] });
    expect(von('Kim')).toEqual({ block: { art: 'platz', zahl: 1, wertung: 'Kids-Wertung' }, zusatz: ['Wertung Jugend: 3. Platz'] });
  });

  it('Urkunde ohne Platzierung: keine Zeile zu einer Wertung', async () => {
    const { e } = await gelaufen();
    const { liste } = urkunden(sicht(await daten(e)), true, { plaetze: 'keine', zieleinlauf: true });
    expect(liste.every(u => u.block.art === 'wort' && u.zusatz.length === 0)).toBe(true);
  });

  it('Excel: hinter dem Namen Geschlecht und Wertungsgruppe, am Ende je Wertung der Platz darin', async () => {
    const { e } = await gelaufen();
    const s = sicht(await daten(e));
    const zeilen = ergebnisTabelle(s.rennen, 'Classic Race', false, exportZusatz(s));
    const kopf = zeilen.findIndex(z => z[0] === 'Platz');
    expect(zeilen[kopf]!.slice(0, 5)).toEqual(['Platz', 'Name', 'Geschlecht', 'Wertungsgruppe', 'Startnummer']);
    expect(zeilen[kopf]!.slice(-5)).toEqual(['Platz Kids', 'Platz Damen', 'Platz Herren', 'Platz Jugend', 'Platz Team Nord']);
    const zeile = (name: string) => { const z = zeilen.find(x => x[1] === name)!; return [...z.slice(0, 4), ...z.slice(-5)]; };
    expect(zeile('Ben')).toEqual([1, 'Ben', 'männlich', 'Team Nord', '', '', 1, '', 1]);
    expect(zeile('Cleo')).toEqual([3, 'Cleo', 'weiblich', 'Jugend', '', 2, '', 1, '']);
    expect(zeile('Kim')).toEqual([6, 'Kim', '', 'Jugend', 1, '', '', 3, '']);
    // ohne Angaben bleibt die Datei, wie sie war
    await sp.eventAendern(e, { wertungsgruppen: false });
    const ohne = sicht(await daten(e));
    expect(ergebnisTabelle(ohne.rennen, 'Classic Race', false, exportZusatz(ohne))).toEqual(ergebnisTabelle(ohne.rennen, 'Classic Race'));
  });
});
