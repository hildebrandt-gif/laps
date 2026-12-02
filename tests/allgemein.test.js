/*
  Allgemein, für alle Modi: Doppelerfassung, Rückgängig, Scan-Erkennung, CSV-Export,
  Prüfen gespeicherter Daten (Backup), Teilnehmerliste.
  Das Verhalten beim Bedienen (Antippen, Scanner, Speichern, Backup laden) steht in bedienung.test.js.
*/
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { t, ms, T0 } from './hilfen/zeit.js';
import { fuerTreiber } from './treiber/alle.js';

fuerTreiber(({ openApp, neu, it21, itNeu, describe21, describeNeu }) => {

let app;
afterEach(() => app && app.close());
const open = setup => { app = openApp().setup(setup); return app; };

const MIN20 = ms('20:00');
const R1 = T0, R2 = R1 + MIN20;

describe('Doppelerfassung (Runden-Modi: Pace Up, Last One Standing, Pace Race)', () => {
  for (const mode of ['pizza', 'los', 'pace']) {
    it(`${mode}: wer in der Runde schon erfasst ist, wird kein zweites Mal erfasst; die erste Zeit bleibt`, () => {
      open({ mode, participants: ['Anna', 'Ben'] });
      app.start(R1);
      expect(app.finish('Anna', R1 + ms('9:40'))).toMatchObject({ ok: true, sec: 580 });
      expect(app.finish('Anna', R1 + ms('9:45'))).toEqual({ ok: false, grund: 'schon-erfasst' });
      expect(app.roundData(1).finishes).toEqual({ Anna: 580000 });
      expect(app.roundData(1).order).toEqual(['Anna']);
    });
  }

  it('in der nächsten Runde wird dieselbe Person wieder erfasst', () => {
    open({ mode: 'pizza', participants: ['Anna', 'Ben'] });
    app.round(R1, { Anna: '9:40', Ben: '10:00' });
    app.start(R2);
    expect(app.finish('Anna', R2 + ms('9:30'))).toMatchObject({ ok: true, sec: 570 });
  });
});

describe('Rückgängig (Runden-Modi)', () => {
  beforeEach(() => {
    open({ mode: 'pizza', laps: 3, participants: ['Anna', 'Ben', 'Cem'] });
    app.start(R1);
    app.finish('Anna', R1 + ms('9:40'));
    app.finish('Ben', R1 + ms('10:00'));
  });

  it('„letzten Zieleinlauf zurücknehmen“ entfernt den zuletzt erfassten', () => {
    expect(app.undoLast()).toMatchObject({ ok: true, participant: { name: 'Ben' } });
    expect(app.roundData(1).finishes).toEqual({ Anna: 580000 });
    expect(app.undoLast()).toMatchObject({ ok: true, participant: { name: 'Anna' } });
    expect(app.undoLast()).toEqual({ ok: false, grund: 'nichts-zurueckzunehmen' });
  });

  it('ein bestimmter Zieleinlauf der aktuellen Runde lässt sich zurücknehmen, danach neu erfassen', () => {
    expect(app.undo('Anna')).toMatchObject({ ok: true, participant: { name: 'Anna' } });
    expect(app.roundData(1).order).toEqual(['Ben']);
    expect(app.finish('Anna', R1 + ms('9:50'))).toMatchObject({ ok: true, sec: 590 });
  });

  it('wird der letzte Zieleinlauf einer vollständigen Runde zurückgenommen, ist die Runde wieder offen', () => {
    app.finish('Cem', R1 + ms('10:30'));
    expect(app.status().phase).toBe('break');
    app.undo('Cem');
    expect(app.status()).toMatchObject({ phase: 'running', round: 1, finished: ['Anna', 'Ben'] });
  });

  it('Zieleinläufe früherer Runden lassen sich so nicht zurücknehmen (nur per Korrektur)', () => {
    app.finish('Cem', R1 + ms('10:30'));
    app.start(R2);
    expect(app.undo('Anna')).toEqual({ ok: false, grund: 'nicht-in-runde' });
    expect(app.undoLast()).toEqual({ ok: false, grund: 'nichts-zurueckzunehmen' });
  });
});

describe('Scan-Erkennung: Text des QR-Codes', () => {
  beforeEach(() => open({ participants: ['Anna'] }));

  it('PP + Startnummer: PP07 → Startnummer 7 (führende Nullen egal)', () => {
    expect(app.parseScan('PP07')).toEqual({ type: 'bib', bib: 7 });
    expect(app.parseScan('PP7')).toEqual({ type: 'bib', bib: 7 });
    expect(app.parseScan('PP0007')).toEqual({ type: 'bib', bib: 7 });
    expect(app.parseScan('PP120')).toEqual({ type: 'bib', bib: 120 });
  });

  it('PAP + mindestens 3 Ziffern: interne ID der Person', () => {
    expect(app.parseScan('PAP003')).toEqual({ type: 'id', id: 'PAP003' });
    expect(app.parseScan('PAP1234')).toEqual({ type: 'id', id: 'PAP1234' });
  });

  it('PPSTART: Start-Karte der Rennleitung', () => {
    expect(app.parseScan('PPSTART')).toEqual({ type: 'start' });
  });

  it('Kleinschreibung, Leerzeichen und Sonderzeichen werden ignoriert', () => {
    expect(app.parseScan(' pp07 ')).toEqual({ type: 'bib', bib: 7 });
    expect(app.parseScan('pp-07')).toEqual({ type: 'bib', bib: 7 });
    expect(app.parseScan('pap003\n')).toEqual({ type: 'id', id: 'PAP003' });
    expect(app.parseScan('ppstart')).toEqual({ type: 'start' });
  });

  it21('LAPS016 kennt App 2.1 noch nicht', () => {
    expect(app.parseScan('LAPS016')).toBe(null);
  });

  itNeu('neu: LAPS + Startnummer, z. B. LAPS016 → Startnummer 16; die alten Codes werden weiter gelesen', () => {
    expect(app.parseScan('LAPS016')).toEqual({ type: 'bib', bib: 16 });
    expect(app.parseScan('laps7')).toEqual({ type: 'bib', bib: 7 });
    expect(app.parseScan(' LAPS-0120 ')).toEqual({ type: 'bib', bib: 120 });
    expect(app.parseScan('PP07')).toEqual({ type: 'bib', bib: 7 });
    expect(app.parseScan('PPSTART')).toEqual({ type: 'start' });
  });

  it('alles andere ist ein unbekannter Code', () => {
    for (const raw of ['', '07', 'PP', 'PP12345', 'PAP03', 'XX07', 'PP7A', 'STOP', 'LAPS', 'LAPS12345', 'LAPSSTART', null, undefined]) {
      expect(app.parseScan(raw), String(raw)).toBe(null);
    }
  });
});

describe('Teilnehmerliste', () => {
  it21('interne IDs sind fortlaufend (PAP001, PAP002 …), Startnummern werden fortlaufend vergeben', () => {
    open({ participants: ['Anna', 'Ben', 'Cem'] });
    expect(app.state.participants).toEqual([
      { id: 'PAP001', name: 'Anna', bib: '1' }, { id: 'PAP002', name: 'Ben', bib: '2' }, { id: 'PAP003', name: 'Cem', bib: '3' }
    ]);
  });

  it21('die nächste freie Startnummer ist die höchste vergebene + 1', () => {
    open({ participants: [{ name: 'Anna', bib: 5 }, { name: 'Ben', bib: 12 }, { name: 'Cem', bib: 'A' }] });
    expect(app.fn.nextBib(app.state)).toBe('13');
  });

  it('eingefügte Namensliste: eine Person pro Zeile, Nummerierung und Aufzählungszeichen werden entfernt', () => {
    open({});
    expect(Array.from(app.fn.parseNameList('1. Anna Muster\n2) Ben Beispiel\n- Cem Test\n\n  Dana  \nEla Probe\tela@example.org\nFin;x'))).toEqual(
      ['Anna Muster', 'Ben Beispiel', 'Cem Test', 'Dana', 'Ela Probe', 'Fin']
    );
  });

  it('Zeiteingabe bei Korrekturen: 9:42, 09:42, 9.42, 942 und 1:02:30 werden verstanden', () => {
    open({});
    const p = app.fn.parseTime;
    expect([p('9:42'), p('09:42'), p('9.42'), p('9,42'), p('942'), p('1:02:30'), p('45')]).toEqual([582, 582, 582, 582, 582, 3750, 45]);
    expect([p(''), p('abc'), p('9:75'), p('0'), p('1:2:3:4')]).toEqual([null, null, null, null, null]);
  });
});

// Der Export der neuen App hat denselben Aufbau wie in 2.1 (seit Teilpaket 2.6); nur das Klassische Rennen heißt dort „Normales Rennen“.
describe('CSV-Export', () => {
  it('Pace Up: eine Zeile je Person in der Reihenfolge des Leaderboards, mit Strafen und Präzisionswertung', () => {
    open({ mode: 'pizza', laps: 3, distanceKm: 2.1, participants: ['Anna', 'Ben', 'Cem'] });
    app.round(R1, { Anna: '9:40', Ben: '10:00', Cem: '10:30' });
    app.round(R2, { Anna: '9:30', Ben: '10:05', Cem: '10:20' });
    expect(app.csv()).toEqual([
      ['Platz', 'Name', 'Runde 1 Zeit', 'Runde 1 Pace', 'Runde 2 Zeit', 'Runde 2 Pace', 'Runde 3 Zeit', 'Runde 3 Pace', 'Strafen', 'Gesamtzeit',
        'Präzision Platz', 'Präzision Verstöße', 'Präzision Differenz R1–letzte Runde'],
      ['1', 'Anna', '09:40', '4:36', '09:30', '4:31', '', '', '00:00', '19:10', '1', '0', '00:10'],
      ['2', 'Ben', '10:00', '4:46', '10:05', '4:48', '', '', '00:15', '20:20', '3', '1', '00:05'],
      ['3', 'Cem', '10:30', '5:00', '10:20', '4:55', '', '', '00:00', '20:50', '1', '0', '00:10']
    ]);
  });

  it('Pace Up: „Fertig“, „a. W.“ und „Pause“ stehen im Export', () => {
    open({ mode: 'pizza', laps: 3, distanceKm: 2.1, participants: ['Anna', 'Ben', 'Cem', 'Dana'] });
    app.round(R1, { Anna: '9:40', Ben: '10:00', Cem: '10:30', Dana: '11:00' });
    app.setDnf('Cem', true);
    app.setDnf('Dana', true);
    app.round(R2, { Anna: '9:30', Ben: '9:50' });
    app.setDnf('Cem', false); // Cem steigt wieder ein → außer Wertung
    const rows = app.csv();
    expect(rows[3]).toEqual(['a. W.', 'Cem', '10:30', '5:00', 'Pause', '', '', '', '00:00', '10:30', '', '', '']);
    expect(rows[4]).toEqual(['Fertig', 'Dana', '11:00', '5:14', 'Fertig', '', '', '', '00:00', '11:00', '', '', '']);
  });

  it('Klassisches Rennen: Modus in der ersten Zeile, Startnummer, Runden, schnellste Runde, Gesamtzeit', () => {
    open({ mode: 'race', laps: 2, distanceKm: 2.1, participants: ['Anna', 'Ben', 'Cem'] });
    app.start(T0);
    app.finish('Anna', t('5:00'));
    app.finish('Ben', t('5:20'));
    app.finish('Anna', t('10:10'));
    app.setDnf('Ben', true);
    expect(app.csv()).toEqual([
      [neu ? 'Klassisches Rennen' : 'Normales Rennen'],
      ['Platz', 'Name', 'Startnummer', 'Runden geschafft', 'Runde 1 Zeit', 'Runde 1 Pace', 'Runde 2 Zeit', 'Runde 2 Pace', 'Schnellste Runde', 'Gesamtzeit'],
      ['1', 'Anna', '1', '2', '05:00', '2:23', '05:10', '2:28', '05:00', '10:10'],
      ['', 'Cem', '3', '0', '', '', '', '', '', ''],
      ['Aufgegeben', 'Ben', '2', '1', '05:20', '2:32', '', '', '05:20', '05:20']
    ]);
  });

  it21('Last One Standing: zusätzlich „Ausgeschieden in Runde“ und Grund', () => {
    open({ mode: 'los', limitSec: 900, distanceKm: 2.1, participants: ['Anna', 'Ben', 'Cem', 'Dana'] });
    app.round(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    app.closeRound(R1 + 900000);
    app.setDnf('Ben', true);
    app.round(R1 + 900000, { Anna: '12:30' });
    app.closeRound(R1 + 1800000);
    expect(app.csv()).toEqual([
      ['Last One Standing'],
      ['Platz', 'Name', 'Startnummer', 'Runden geschafft', 'Ausgeschieden in Runde', 'Grund', 'Runde 1 Zeit', 'Runde 1 Pace', 'Runde 2 Zeit', 'Runde 2 Pace', 'Schnellste Runde', 'Gesamtzeit'],
      ['1', 'Anna', '1', '2', '', '', '12:00', '5:43', '12:30', '5:57', '12:00', '24:30'],
      ['2', 'Ben', '2', '1', '2', 'aufgegeben', '13:00', '6:11', 'aufgegeben', '', '13:00', '13:00'],
      ['3', 'Cem', '3', '1', '2', 'Zeitlimit', '14:00', '6:40', 'nicht im Ziel', '', '14:00', '14:00'],
      ['4', 'Dana', '4', '0', '1', 'Zeitlimit', 'nicht im Ziel', '', '', '', '', '']
    ]);
  });

  // Neue App: bei gleicher Rundenzahl derselbe Platz (docs/05, Entscheidung 6) – Ben und Cem teilen sich Platz 2.
  itNeu('Last One Standing: zusätzlich „Ausgeschieden in Runde“ und Grund; bei gleicher Rundenzahl derselbe Platz', () => {
    open({ mode: 'los', limitSec: 900, distanceKm: 2.1, participants: ['Anna', 'Ben', 'Cem', 'Dana'] });
    app.round(R1, { Anna: '12:00', Ben: '13:00', Cem: '14:00' });
    app.closeRound(R1 + 900000);
    app.setDnf('Ben', true);
    app.round(R1 + 900000, { Anna: '12:30' });
    app.closeRound(R1 + 1800000);
    expect(app.csv()).toEqual([
      ['Last One Standing'],
      ['Platz', 'Name', 'Startnummer', 'Runden geschafft', 'Ausgeschieden in Runde', 'Grund', 'Runde 1 Zeit', 'Runde 1 Pace', 'Runde 2 Zeit', 'Runde 2 Pace', 'Schnellste Runde', 'Gesamtzeit'],
      ['1', 'Anna', '1', '2', '', '', '12:00', '5:43', '12:30', '5:57', '12:00', '24:30'],
      ['2', 'Ben', '2', '1', '2', 'aufgegeben', '13:00', '6:11', 'aufgegeben', '', '13:00', '13:00'],
      ['2', 'Cem', '3', '1', '2', 'Zeitlimit', '14:00', '6:40', 'nicht im Ziel', '', '14:00', '14:00'],
      ['4', 'Dana', '4', '0', '1', 'Zeitlimit', 'nicht im Ziel', '', '', '', '', '']
    ]);
  });

  it('Pace Race: gleiche Spalten, Modusname „Pace Race“', () => {
    open({ mode: 'pace', limitSec: 720, limitStep: 30, distanceKm: 2.1, participants: ['Anna', 'Ben'] });
    app.round(R1, { Anna: '10:00', Ben: '11:00' });
    const rows = app.csv();
    expect(rows[0]).toEqual(['Pace Race']);
    expect(rows[2]).toEqual(['1', 'Anna', '1', '1', '', '', '10:00', '4:46', '10:00', '10:00']);
  });

  it('das Merkmal „Kind“ steht in keinem Export', () => {
    const run = participants => {
      open({ mode: 'pizza', laps: 1, distanceKm: 2.1, participants });
      app.round(R1, { Anna: '9:40', Kim: '14:00' });
      const text = app.csvText();
      app.close();
      return text;
    };
    expect(run(['Anna', { name: 'Kim', kid: true }])).toBe(run(['Anna', 'Kim']));
  });

  it('Dateiformat: für Excel (Startzeichen, Semikolon, Windows-Zeilenenden); Namen mit Semikolon oder Anführungszeichen stehen in Anführungszeichen', () => {
    open({ mode: 'pizza', laps: 1, distanceKm: 2.1, participants: ['Muster; Anna', 'Ben "Blitz" Beispiel'] });
    app.round(R1, { 'Muster; Anna': '9:40', 'Ben "Blitz" Beispiel': '10:00' });
    const text = app.csvText();
    expect(text.charCodeAt(0)).toBe(0xFEFF);
    const lines = text.slice(1).split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe('1;"Muster; Anna";09:40;4:36;00:00;09:40;;;');
    expect(lines[2]).toBe('2;"Ben ""Blitz"" Beispiel";10:00;4:46;00:00;10:00;;;');
  });
});

describe21('Gespeicherte Daten prüfen (Backup, Gerätespeicher)', () => {
  beforeEach(() => open({ participants: ['Anna'] }));
  const valid = () => JSON.parse(app.backupText());
  const check = d => !!app.fn.isValidState(d);

  it('ein eigener Stand ist gültig', () => {
    expect(check(valid())).toBe(true);
  });

  it('abgelehnt: falsche Datenversion, fehlende Einstellungen, Teilnehmer oder Runden keine Liste, kein Rennen', () => {
    expect(check({ ...valid(), schema: 2 })).toBe(false);
    expect(check({ ...valid(), schema: undefined })).toBe(false);
    expect(check({ ...valid(), settings: null })).toBe(false);
    expect(check({ ...valid(), participants: {} })).toBe(false);
    expect(check({ ...valid(), race: null })).toBe(false);
    expect(check({ ...valid(), race: { ...valid().race, rounds: {} } })).toBe(false);
    expect(check({ ...valid(), race: { ...valid().race, dnf: undefined } })).toBe(false);
    expect(check(null)).toBe(false);
    expect(check('text')).toBe(false);
    expect(check([])).toBe(false);
  });

  it('geprüft wird nur die Grundstruktur – nicht, ob Zeiten, Runden und Teilnehmer zusammenpassen', () => {
    expect(check({ schema: 1, settings: {}, participants: [], race: { rounds: [], dnf: {} } })).toBe(true);
    expect(check({ ...valid(), race: { ...valid().race, rounds: [{ start: 'gestern', finishes: { PAP777: -5 } }] } })).toBe(true);
  });

  it('Stände ohne Modus (ältere Version) gelten als Pace & Pizza', () => {
    const d = valid();
    delete d.settings.mode;
    expect(app.fn.modeOf(d)).toBe('pizza');
    d.settings.mode = 'unbekannt';
    expect(app.fn.modeOf(d)).toBe('pizza');
  });
});
});
