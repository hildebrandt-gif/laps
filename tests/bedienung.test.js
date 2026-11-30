/*
  Bedienung, für alle Modi: Antippen mit Rückfrage, Scanner, Start mit Countdown,
  Speichern nach jeder Eingabe, Neustart mitten im Rennen, Backup speichern und laden, Zurücksetzen.
  Hier wird die App wie am iPad bedient (Knöpfe, Tastatur-Scanner, gestellte Uhr).
*/
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openApp, ms, T0, STORAGE_KEY } from './treiber/app21.js';

let app;
afterEach(() => app && app.close());
const open = setup => { app = openApp().setup(setup); return app; };

const MIN20 = ms('20:00');
const R1 = T0, R2 = R1 + MIN20;

describe('Erster Start', () => {
  it('ohne gespeicherte Daten startet 2.1 mit 10 Demo-Teilnehmern, Pace & Pizza, 5 Runden à 2,10 km', () => {
    app = openApp();
    expect(app.state.participants).toHaveLength(10);
    expect(app.state.participants[0]).toEqual({ id: 'PAP001', name: 'Michael', bib: '1' });
    expect(app.state.settings).toMatchObject({ mode: 'pizza', laps: 5, distanceKm: 2.1, limitSec: 900, limitStep: 30, autoStart: true });
    expect(app.status()).toEqual({ phase: 'ready', next: 1 });
    expect(app.errors).toEqual([]);
  });
});

describe('Antippen: Rückfrage kurz nach dem Rundenstart (Runden-Modi)', () => {
  for (const mode of ['pizza', 'los']) {
    describe(mode, () => {
      beforeEach(() => { open({ mode, participants: ['Anna', 'Ben'] }); app.start(R1); });

      it('in den ersten 2 Minuten nach dem Rundenstart: erst Rückfrage', async () => {
        await app.tap('Anna', R1 + ms('1:59'));
        expect(app.dialog()).toMatchObject({ title: 'Anna wirklich im Ziel?', ok: 'Ja, erfassen' });
        expect(app.state.race.rounds[0].finishes).toEqual({});
      });

      it('„Ja, erfassen“: es zählt die Zeit vom Moment des Antippens', async () => {
        await app.tap('Anna', R1 + ms('1:59'));
        app.setTime(R1 + ms('2:30'));
        await app.answer(true);
        expect(app.state.race.rounds[0].finishes).toEqual({ PAP001: 119000 });
      });

      it('„Abbrechen“: nichts wird erfasst', async () => {
        await app.tap('Anna', R1 + ms('1:59'));
        await app.answer(false);
        expect(app.state.race.rounds[0].finishes).toEqual({});
      });

      it('ab genau 2:00 Minuten ohne Rückfrage', async () => {
        await app.tap('Anna', R1 + ms('2:00'));
        expect(app.dialog()).toBe(null);
        expect(app.state.race.rounds[0].finishes).toEqual({ PAP001: 120000 });
      });

      it('Scan in der ersten Minute wird abgelehnt, ab genau 1:00 angenommen (ohne Rückfrage)', async () => {
        await app.scanKeys('PP01', R1 + ms('0:59'));
        expect(app.scanCard()).toEqual({ kind: 'err', title: '01 · Anna', text: 'Anna: zu früh – erst 00:59 seit dem Start' });
        expect(app.state.race.rounds[0].finishes).toEqual({});
        await app.scanKeys('PP01', R1 + ms('1:00'));
        expect(app.scanCard()).toMatchObject({ kind: 'ok', title: '01 · Anna' });
        expect(app.state.race.rounds[0].finishes).toEqual({ PAP001: 60000 });
      });
    });
  }
});

describe('Doppelerfassung beim Bedienen', () => {
  beforeEach(() => { open({ mode: 'pizza', participants: ['Anna', 'Ben'] }); app.start(R1); });

  it('zweites Antippen derselben Person: Fehlermeldung, die erste Zeit bleibt', async () => {
    await app.tap('Anna', R1 + ms('9:40'));
    expect(app.toast()).toEqual({ text: 'Anna · Runde 1 · 09:40', error: false });
    await app.tap('Anna', R1 + ms('9:45'));
    expect(app.toast()).toEqual({ text: 'Anna ist in dieser Runde bereits erfasst.', error: true });
    expect(app.state.race.rounds[0].finishes).toEqual({ PAP001: 580000 });
  });

  it('zweiter Scan derselben Person: Hinweis „Schon im Ziel“, die erste Zeit bleibt', async () => {
    await app.scanKeys('PP01', R1 + ms('9:40'));
    expect(app.scanCard()).toEqual({ kind: 'ok', title: '01 · Anna', text: 'Runde 1 · 09:40 ✓' });
    await app.scanKeys('PP01', R1 + ms('9:45'));
    expect(app.scanCard()).toEqual({ kind: 'info', title: '01 · Anna', text: 'Schon im Ziel ✓ 09:40' });
    expect(app.state.race.rounds[0].finishes).toEqual({ PAP001: 580000 });
  });

  it('der letzte Zieleinlauf vervollständigt die Runde', async () => {
    await app.tap('Anna', R1 + ms('9:40'));
    await app.tap('Ben', R1 + ms('10:00'));
    expect(app.toast().text).toBe('Ben · Runde 1 · 10:00 — RUNDE VOLLSTÄNDIG');
    expect(app.status().phase).toBe('break');
  });

  it('Zurücknehmen in Race Control fragt nach und entfernt dann den Zieleinlauf', async () => {
    await app.tap('Anna', R1 + ms('9:40'));
    await app.press('undo-one', 'Anna');
    expect(app.dialog().title).toBe('Anna zurücknehmen?');
    await app.answer(true);
    expect(app.state.race.rounds[0].finishes).toEqual({});
    expect(app.saved().race.rounds[0].finishes).toEqual({});
  });
});

describe('Scanner (Bluetooth, tippt wie eine Tastatur)', () => {
  beforeEach(() => { open({ mode: 'pizza', participants: ['Anna', 'Ben', { name: 'Cem', bib: '07' }] }); });

  it('PP + Startnummer erfasst die Person mit dieser Startnummer (07 und 7 sind dasselbe)', async () => {
    app.start(R1);
    await app.scanKeys('PP7', R1 + ms('9:40'));
    expect(app.state.race.rounds[0].finishes).toEqual({ PAP003: 580000 });
  });

  it('PAP + ID erfasst die Person mit dieser internen ID', async () => {
    app.start(R1);
    await app.scanKeys('PAP002', R1 + ms('9:40'));
    expect(app.state.race.rounds[0].finishes).toEqual({ PAP002: 580000 });
  });

  it('als Zeit zählt das erste Zeichen des Scans, nicht das Ende der Übertragung', async () => {
    app.start(R1);
    await app.scanKeys('PP01', R1 + ms('9:40'), { gap: 40 }); // 4 Zeichen + Enter, je 40 ms
    expect(app.now()).toBe(R1 + 580160);
    expect(app.state.race.rounds[0].finishes).toEqual({ PAP001: 580000 });
  });

  it('ohne Enter am Ende wird der Code nach einer Viertelsekunde Pause verarbeitet', async () => {
    app.start(R1);
    await app.scanKeys('PP01', R1 + ms('9:40'), { enter: false });
    expect(app.state.race.rounds[0].finishes).toEqual({});
    await app.advance(250);
    expect(app.state.race.rounds[0].finishes).toEqual({ PAP001: 580000 });
  });

  it('langsames Tippen von Hand (mehr als 0,3 s zwischen den Zeichen) ergibt keinen Scan', async () => {
    app.start(R1);
    await app.scanKeys('PP01', R1 + ms('9:40'), { gap: 400, enter: false });
    await app.advance(1000);
    expect(app.state.race.rounds[0].finishes).toEqual({});
  });

  it('Tastatureingaben in einem Eingabefeld sind kein Scan', async () => {
    app.start(R1);
    app.view('settings');
    const input = app.doc.querySelector('input[data-set="eventName"]');
    await app.scanKeys('PP01', R1 + ms('9:40'), { target: input });
    expect(app.state.race.rounds[0].finishes).toEqual({});
  });

  it('unbekannter Code und unbekannte Startnummer: Fehlermeldung, nichts erfasst', async () => {
    app.start(R1);
    await app.scanKeys('HALLO', R1 + ms('9:40'));
    expect(app.scanCard()).toEqual({ kind: 'err', title: 'Unbekannter Code', text: '„HALLO“' });
    await app.scanKeys('PP99', R1 + ms('9:41'));
    expect(app.scanCard()).toEqual({ kind: 'err', title: 'Unbekannte Startnummer', text: 'Nr. 99' });
    await app.scanKeys('PAP099', R1 + ms('9:42'));
    expect(app.scanCard()).toEqual({ kind: 'err', title: 'Unbekannte Startnummer', text: 'PAP099' });
    expect(app.state.race.rounds[0].finishes).toEqual({});
  });

  it('Scan ohne laufende Runde: Person wird erkannt, aber nichts erfasst', async () => {
    await app.scanKeys('PP01', R1);
    expect(app.scanCard()).toEqual({ kind: 'info', title: '01 · Anna', text: 'Erkannt – aber gerade läuft keine Runde' });
  });

  it('haben zwei Personen dieselbe Startnummer, trifft der Scan die erste in der Liste', async () => {
    open({ mode: 'pizza', participants: [{ name: 'Anna', bib: 5 }, { name: 'Ben', bib: 5 }] });
    app.start(R1);
    await app.scanKeys('PP05', R1 + ms('9:40'));
    expect(app.state.race.rounds[0].finishes).toEqual({ PAP001: 580000 });
  });
});

describe('Start', () => {
  beforeEach(() => open({ mode: 'pizza', participants: ['Anna', 'Ben'] }));

  it('mit Countdown (voreingestellt): 3 – 2 – 1, die Runde startet genau 3 Sekunden nach dem Antippen', async () => {
    app.setTime(R1).view('control');
    await app.press('start');
    await app.advance(0);
    expect(app.countdown()).toBe('3');
    expect(app.status().phase).toBe('ready');
    await app.advance(1000);
    expect(app.countdown()).toBe('2');
    await app.advance(1000);
    expect(app.countdown()).toBe('1');
    await app.advance(1000);
    expect(app.countdown()).toBe('LOS!');
    expect(app.state.race.rounds[0].start).toBe(R1 + 3000);
    expect(app.saved().race.rounds[0].start).toBe(R1 + 3000);
  });

  it('der Countdown lässt sich abbrechen, dann startet nichts', async () => {
    app.setTime(R1).view('control');
    await app.press('start');
    await app.advance(1500);
    await app.press('countdown-cancel');
    await app.advance(5000);
    expect(app.status().phase).toBe('ready');
    expect(app.countdown()).toBe(null);
  });

  it('ohne Countdown startet die Runde im Moment des Antippens', async () => {
    app.state.settings.countdown = false;
    app.setTime(R1 + 777).view('control');
    await app.press('start');
    expect(app.state.race.rounds[0].start).toBe(R1 + 777);
  });

  it('Start-Karte PPSTART startet wie der Knopf (mit Countdown 3 Sekunden nach dem Scan)', async () => {
    await app.scanKeys('PPSTART', R1);
    await app.advance(3000);
    expect(app.state.race.rounds[0].start).toBe(R1 + 3000);
  });

  it('Start-Karte während einer laufenden Runde: Hinweis, kein neuer Start', async () => {
    app.start(R1);
    await app.scanKeys('PPSTART', R1 + ms('5:00'));
    expect(app.scanCard()).toEqual({ kind: 'info', title: 'Runde läuft bereits', text: 'Runde 1' });
    await app.advance(5000);
    expect(app.state.race.rounds).toHaveLength(1);
  });
});

describe('Speichern und Neustart', () => {
  beforeEach(() => open({ mode: 'pizza', laps: 3, participants: ['Anna', 'Ben', 'Cem'] }));

  it('nach jeder Eingabe steht der vollständige Stand im Gerätespeicher', async () => {
    app.setTime(R1);
    app.state.settings.countdown = false;
    app.view('control');
    await app.press('start');
    expect(app.saved()).toEqual(JSON.parse(JSON.stringify(app.state)));
    await app.tap('Anna', R1 + ms('9:40'));
    expect(app.saved().race.rounds[0].finishes).toEqual({ PAP001: 580000 });
    await app.scanKeys('PP02', R1 + ms('10:00'));
    expect(app.saved().race.rounds[0].finishes).toEqual({ PAP001: 580000, PAP002: 600000 });
    expect(app.saved()).toEqual(JSON.parse(JSON.stringify(app.state)));
  });

  it('gespeichert werden nur Rohdaten: Startzeitpunkte und Rundenzeiten – keine Strafen, Plätze oder Gesamtzeiten', () => {
    app.round(R1, { Anna: '9:40', Ben: '10:00', Cem: '10:30' });
    app.round(R2, { Anna: '9:50', Ben: '9:50', Cem: '10:20' });
    app.fn.saveState();
    expect(app.saved().race).toEqual({
      rounds: [
        { start: R1, finishes: { PAP001: 580000, PAP002: 600000, PAP003: 630000 }, order: ['PAP001', 'PAP002', 'PAP003'] },
        { start: R2, finishes: { PAP001: 590000, PAP002: 590000, PAP003: 620000 }, order: ['PAP001', 'PAP002', 'PAP003'] }
      ],
      dnf: {}, skip: {}, start: null, splits: {}, log: [], ended: false
    });
  });

  it('App mitten in der Runde geschlossen und wieder geöffnet: der Stand ist da, die Rundenzeit läuft weiter', async () => {
    app.setTime(R1);
    app.state.settings.countdown = false;
    app.view('control');
    await app.press('start');
    await app.tap('Anna', R1 + ms('9:40'));
    const before = app.standings();
    app = app.reload({ at: R1 + ms('9:55') });
    expect(app.status()).toMatchObject({ phase: 'running', round: 1, finished: ['Anna'] });
    expect(app.standings()).toEqual(before);
    await app.tap('Ben', R1 + ms('10:00')); // Zeit zählt weiter ab dem ursprünglichen Start
    expect(app.state.race.rounds[0].finishes).toEqual({ PAP001: 580000, PAP002: 600000 });
  });

  it('unlesbarer oder ungültiger Gerätespeicher: 2.1 startet ohne Meldung mit den Demo-Teilnehmern', () => {
    for (const raw of ['{kaputt', JSON.stringify({ schema: 99 }), 'null']) {
      const broken = openApp({ storage: { [STORAGE_KEY]: raw } });
      expect(broken.state.participants).toHaveLength(10);
      expect(broken.state.race.rounds).toEqual([]);
      expect(broken.storage()[STORAGE_KEY]).toBe(raw); // bleibt liegen, bis die nächste Eingabe ihn überschreibt
      broken.close();
    }
  });

  it('schlägt das Speichern fehl, erscheint ein Warnhinweis; die Erfassung läuft im Arbeitsspeicher weiter', async () => {
    app.start(R1);
    expect(app.saveErrorShown()).toBe(false);
    app.win.Storage.prototype.setItem = () => { throw new Error('Speicher voll'); };
    await app.tap('Anna', R1 + ms('9:40'));
    expect(app.saveErrorShown()).toBe(true);
    expect(app.state.race.rounds[0].finishes).toEqual({ PAP001: 580000 });
  });
});

describe('Backup speichern und laden', () => {
  beforeEach(() => {
    open({ mode: 'pizza', laps: 3, participants: ['Anna', 'Ben', 'Cem'] });
    app.round(R1, { Anna: '9:40', Ben: '10:00', Cem: '10:30' });
    app.round(R2, { Anna: '9:50', Ben: '9:50', Cem: '10:20' });
    app.fn.saveState();
  });

  it('„Backup speichern“ schreibt den vollständigen Stand als Datei', async () => {
    app.view('settings');
    await app.press('export-backup');
    expect(JSON.parse(await app.lastDownload())).toEqual(JSON.parse(JSON.stringify(app.state)));
  });

  it('„CSV exportieren“ schreibt die Ergebnistabelle als Datei', async () => {
    app.view('settings');
    await app.press('export-csv');
    const text = await app.lastDownload();
    expect(text.replace(/^﻿/, '')).toBe(app.csvText().replace(/^﻿/, ''));
    expect(text).toContain('Anna;09:40');
  });

  it('Backup auf einem anderen Gerät laden: nach Rückfrage ersetzt es den Stand, Ergebnisse sind identisch', async () => {
    const backup = app.backupText();
    const expected = app.standings();
    const other = openApp(); // „anderes iPad“ mit Demo-Daten
    await other.chooseBackupFile(backup);
    expect(other.dialog()).toMatchObject({ title: 'Backup laden?', ok: 'Backup laden' });
    expect(other.state.participants).toHaveLength(10); // noch nichts ersetzt
    await other.answer(true);
    expect(other.toast()).toEqual({ text: 'Backup geladen', error: false });
    expect(other.standings()).toEqual(expected);
    expect(other.saved()).toEqual(JSON.parse(backup)); // sofort gespeichert
    other.close();
  });

  it('„Abbrechen“ bei der Rückfrage lässt den Stand unverändert', async () => {
    const other = openApp();
    await other.chooseBackupFile(app.backupText());
    await other.answer(false);
    expect(other.state.participants).toHaveLength(10);
    other.close();
  });

  it('eine Datei mit falscher Struktur wird abgelehnt', async () => {
    await app.chooseBackupFile(JSON.stringify({ schema: 1, hallo: 'welt' }));
    expect(app.dialog()).toBe(null);
    expect(app.toast()).toEqual({ text: 'Diese Datei ist kein gültiges Backup.', error: true });
    expect(app.state.participants).toHaveLength(3);
  });

  it('eine unlesbare Datei wird abgelehnt', async () => {
    await app.chooseBackupFile('Das ist kein Backup');
    expect(app.toast()).toEqual({ text: 'Backup konnte nicht gelesen werden.', error: true });
    expect(app.state.participants).toHaveLength(3);
  });
});

describe('Event zurücksetzen', () => {
  beforeEach(() => {
    open({ mode: 'pizza', laps: 3, participants: ['Anna', 'Ben'] });
    app.round(R1, { Anna: '9:40', Ben: '10:00' });
    app.view('settings');
  });
  const reset = async (word, keep) => {
    await app.press('reset-open');
    const input = app.doc.querySelector('#reset-confirm');
    input.value = word;
    input.dispatchEvent(new app.win.Event('input', { bubbles: true }));
    app.doc.querySelector('#reset-keep').checked = keep;
    // der Knopf bleibt gesperrt, bis RESET eingetippt ist
    const btn = app.doc.querySelector('#reset-btn');
    if (!btn.disabled) { btn.click(); await app.flush(); }
    return btn.disabled;
  };

  it('nur nach Eintippen von RESET', async () => {
    expect(await reset('ja', true)).toBe(true);
    expect(app.state.race.rounds).toHaveLength(1);
  });

  it('„Teilnehmer behalten“: alle Zeiten weg, Teilnehmer und Einstellungen bleiben', async () => {
    await reset('reset', true);
    expect(app.state.race).toEqual({ rounds: [], dnf: {}, skip: {}, start: null, splits: {}, log: [], ended: false });
    expect(app.state.participants.map(p => p.name)).toEqual(['Anna', 'Ben']);
    expect(app.state.settings.laps).toBe(3);
    expect(app.saved().race.rounds).toEqual([]);
  });

  it('ohne „Teilnehmer behalten“: leeres Event mit Grundeinstellungen', async () => {
    await reset('RESET', false);
    expect(app.state.participants).toEqual([]);
    expect(app.state.settings).toMatchObject({ mode: 'pizza', laps: 5, distanceKm: 2.1 });
    expect(app.state.nextId).toBe(1);
  });
});
