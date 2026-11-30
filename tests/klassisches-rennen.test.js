/*
  Klassisches Rennen (in App 2.1: „Normales Rennen“, Modus race)
  Ein Start, alle Runden am Stück. Jede Zieldurchfahrt zählt eine Runde.
*/
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openApp, t, ms, T0 } from './treiber/app21.js';

let app;
afterEach(() => app && app.close());

function race(participants = ['Anna', 'Ben', 'Cem'], settings = {}) {
  app = openApp().setup({ mode: 'race', laps: 3, distanceKm: 2.1, participants, ...settings });
  return app;
}
// Durchfahrten in zeitlicher Reihenfolge: [['Anna', '5:00'], ['Ben', '5:10'], …] (Zeit seit dem Start)
const cross = list => list.map(([who, time]) => app.finish(who, t(time)));

describe('Klassisches Rennen · Start und Rundenzählung', () => {
  beforeEach(() => race());

  it('ein gemeinsamer Start; ein laufendes Rennen kann nicht noch einmal gestartet werden', () => {
    expect(app.status()).toEqual({ phase: 'ready', next: 1 });
    expect(app.finish('Anna', t('5:00'))).toEqual({ ok: false, msg: 'Das Rennen ist noch nicht gestartet.' });
    expect(app.start(T0)).toMatchObject({ ok: true });
    expect(app.state.race.start).toBe(T0);
    expect(app.status()).toMatchObject({ phase: 'running', active: ['Anna', 'Ben', 'Cem'], finished: [] });
    expect(app.start(T0 + 1000)).toEqual({ ok: false, msg: 'Das Rennen läuft bereits.' });
  });

  it('jede Zieldurchfahrt zählt eine Runde; gespeichert wird die Zeit seit dem Start', () => {
    app.start(T0);
    expect(app.finish('Anna', t('5:00'))).toMatchObject({ ok: true, sec: 300, cum: 300, finished: false });
    expect(app.finish('Anna', t('10:05'))).toMatchObject({ ok: true, sec: 305, cum: 605, finished: false });
    expect(app.finish('Anna', t('15:00'))).toMatchObject({ ok: true, sec: 295, cum: 900, finished: true });
    expect(app.state.race.splits.PAP001).toEqual([300000, 605000, 900000]);
    expect(app.standings().by.Anna).toMatchObject({ done: 3, total: 900, finished: true, best: 295 });
    expect(app.standings().by.Anna.laps.map(l => [l.sec, l.cum])).toEqual([[300, 300], [305, 605], [295, 900]]);
  });

  it('wer alle Runden hat, ist im Ziel und wird nicht weiter gezählt', () => {
    app.start(T0);
    cross([['Anna', '5:00'], ['Anna', '10:05'], ['Anna', '15:00']]);
    expect(app.finish('Anna', t('20:00'))).toEqual({ ok: false, msg: 'Anna ist bereits im Ziel.' });
    expect(app.status()).toMatchObject({ phase: 'running', finished: ['Anna'] });
  });

  it('das Rennen ist beendet, sobald alle alle Runden geschafft haben', () => {
    race(['Anna', 'Ben'], { laps: 2 });
    app.start(T0);
    cross([['Anna', '5:00'], ['Ben', '5:10'], ['Anna', '10:00']]);
    expect(app.status().phase).toBe('running');
    cross([['Ben', '10:30']]);
    expect(app.status().phase).toBe('finished');
    expect(app.finish('Ben', t('16:00'))).toEqual({ ok: false, msg: 'Das Rennen ist beendet.' });
    expect(app.start(t('20:00'))).toEqual({ ok: false, msg: 'Das Rennen ist beendet.' });
  });

  it('eine Durchfahrt, die nicht nach der vorherigen eigenen liegt, ist ungültig', () => {
    app.start(T0);
    cross([['Anna', '5:00']]);
    expect(app.finish('Anna', t('5:00'))).toEqual({ ok: false, msg: 'Ungültige Zeit.' });
    expect(app.finish('Ben', T0)).toEqual({ ok: false, msg: 'Ungültige Zeit.' });
  });

  it('„Start zurücknehmen“ geht nur, solange es keine Durchfahrt gibt', () => {
    expect(app.cancelStart()).toEqual({ ok: false, msg: 'Das Rennen wurde noch nicht gestartet.' });
    app.start(T0);
    expect(app.cancelStart()).toEqual({ ok: true });
    expect(app.status().phase).toBe('ready');
    app.start(T0);
    cross([['Anna', '5:00']]);
    expect(app.cancelStart()).toEqual({ ok: false, msg: 'Es gibt bereits Zieldurchfahrten.' });
  });
});

describe('Klassisches Rennen · Platzierung während und nach dem Rennen', () => {
  beforeEach(() => { race(); app.start(T0); });

  it('während des Rennens: mehr Runden liegt vorne, bei gleich vielen Runden die frühere Durchfahrt', () => {
    cross([['Anna', '5:00'], ['Ben', '5:10'], ['Cem', '5:30']]);
    expect(app.standings().rows.map(r => [r.name, r.done, r.total, r.rank])).toEqual([['Anna', 1, 300, 1], ['Ben', 1, 310, 2], ['Cem', 1, 330, 3]]);
    cross([['Ben', '10:00']]); // Ben geht als Erster in Runde 3
    expect(app.standings().rows.map(r => [r.name, r.done, r.total, r.rank])).toEqual([['Ben', 2, 600, 1], ['Anna', 1, 300, 2], ['Cem', 1, 330, 3]]);
    cross([['Anna', '10:05']]);
    expect(app.standings().order).toEqual(['Ben', 'Anna', 'Cem']);
  });

  it('wer noch keine Durchfahrt hat, hat keinen Platz', () => {
    cross([['Anna', '5:00']]);
    expect(app.ranks()).toEqual({ Anna: 1, Ben: null, Cem: null });
  });

  it('nach dem Rennen: Reihenfolge nach Gesamtzeit, Rückstand auf Platz 1', () => {
    cross([['Anna', '5:00'], ['Ben', '5:10'], ['Cem', '5:30'], ['Ben', '10:00'], ['Anna', '10:05'], ['Cem', '11:00'],
      ['Anna', '15:00'], ['Ben', '15:20'], ['Cem', '16:40']]);
    expect(app.status().phase).toBe('finished');
    expect(app.standings().rows.map(r => [r.name, r.total, r.rank, r.gap, r.best])).toEqual([
      ['Anna', 900, 1, 0, 295],
      ['Ben', 920, 2, 20, 290],
      ['Cem', 1000, 3, 100, 330]
    ]);
  });

  it('gleiche Gesamtzeit = gleicher Platz (1, 1, 3)', () => {
    cross([['Anna', '5:00'], ['Ben', '5:10'], ['Cem', '5:30'], ['Ben', '10:00'], ['Anna', '10:05'], ['Cem', '11:00'],
      ['Anna', '15:00'], ['Ben', '15:00'], ['Cem', '16:40']]);
    expect(app.standings().rows.map(r => [r.name, r.total, r.rank])).toEqual([['Anna', 900, 1], ['Ben', 900, 1], ['Cem', 1000, 3]]);
  });

  it('auch unterwegs gilt: gleiche Rundenzahl und gleiche Zeit = gleicher Platz', () => {
    cross([['Anna', '5:00'], ['Ben', '5:00'], ['Cem', '5:30']]);
    expect(app.ranks()).toEqual({ Anna: 1, Ben: 1, Cem: 3 });
  });

  it('„Rennen beenden“ von Hand: gewertet wird nach gelaufenen Runden und Zeit', () => {
    cross([['Anna', '5:00'], ['Ben', '5:10'], ['Cem', '5:30'], ['Ben', '10:00'], ['Anna', '10:05'], ['Anna', '15:00']]);
    expect(app.endRace()).toEqual({ ok: true });
    expect(app.status().phase).toBe('finished');
    expect(app.standings().rows.map(r => [r.name, r.done, r.total, r.rank, r.finished])).toEqual([
      ['Anna', 3, 900, 1, true], ['Ben', 2, 600, 2, false], ['Cem', 1, 330, 3, false]
    ]);
    expect(app.finish('Ben', t('15:30'))).toEqual({ ok: false, msg: 'Das Rennen ist beendet.' });
    expect(app.endRace()).toEqual({ ok: false, msg: 'Das Rennen ist bereits beendet.' });
  });

  it('„Rennen beenden“ geht nicht vor dem Start', () => {
    race();
    expect(app.endRace()).toEqual({ ok: false, msg: 'Das Rennen wurde noch nicht gestartet.' });
  });
});

describe('Klassisches Rennen · Rückfrage und Sperre bei erneuter Durchfahrt kurz nacheinander', () => {
  beforeEach(() => { race(); app.start(T0); });

  it('Antippen in den ersten 2 Minuten nach dem Start: erst Rückfrage, noch nichts gezählt', async () => {
    await app.tap('Anna', t('1:59'));
    expect(app.dialog()).toMatchObject({ title: 'Anna: wirklich eine Runde?', ok: 'Ja, zählen' });
    expect(app.state.race.splits.PAP001).toBeUndefined();
  });

  it('„Ja, zählen“: es zählt die Zeit vom Moment des Antippens, nicht vom Bestätigen', async () => {
    await app.tap('Anna', t('1:59'));
    app.setTime(t('2:25')); // die Rückfrage bleibt eine Weile offen
    await app.answer(true);
    expect(app.state.race.splits.PAP001).toEqual([119000]);
    expect(app.saved().race.splits.PAP001).toEqual([119000]); // sofort gespeichert
  });

  it('„Abbrechen“: die Durchfahrt wird nicht gezählt', async () => {
    await app.tap('Anna', t('1:59'));
    await app.answer(false);
    expect(app.dialog()).toBe(null);
    expect(app.state.race.splits.PAP001).toBeUndefined();
  });

  it('ab genau 2:00 Minuten wird ohne Rückfrage gezählt', async () => {
    await app.tap('Anna', t('2:00'));
    expect(app.dialog()).toBe(null);
    expect(app.state.race.splits.PAP001).toEqual([120000]);
  });

  it('die 2 Minuten zählen ab der letzten eigenen Durchfahrt', async () => {
    await app.tap('Anna', t('5:00'));
    await app.tap('Anna', t('6:59'));
    expect(app.dialog()).not.toBe(null);
    await app.answer(false);
    await app.tap('Ben', t('6:59')); // Bens letzte „Durchfahrt“ ist der Start, 6:59 her
    expect(app.dialog()).toBe(null);
    await app.tap('Anna', t('7:00'));
    expect(app.dialog()).toBe(null);
    expect(app.state.race.splits).toEqual({ PAP001: [300000, 420000], PAP002: [419000] });
  });

  it('solange eine Rückfrage offen ist, werden andere Knöpfe nicht angenommen', async () => {
    await app.tap('Anna', t('1:00'));
    await app.tap('Ben', t('3:00'));
    expect(app.dialog().title).toBe('Anna: wirklich eine Runde?');
    expect(app.state.race.splits).toEqual({});
  });

  it('Scans werden auch bei offener Rückfrage gezählt', async () => {
    await app.tap('Anna', t('1:00'));
    await app.scanKeys('PP02', t('3:00'));
    expect(app.dialog().title).toBe('Anna: wirklich eine Runde?');
    expect(app.state.race.splits).toEqual({ PAP002: [180000] });
  });

  it('Scan in der ersten Minute nach der letzten eigenen Durchfahrt wird abgelehnt (keine Rückfrage)', async () => {
    await app.scanKeys('PP01', t('0:59'));
    expect(app.scanCard()).toEqual({ kind: 'err', title: '01 · Anna', text: 'Anna: zu früh – Runde erst 00:59 alt' });
    expect(app.dialog()).toBe(null);
    expect(app.state.race.splits).toEqual({});
  });

  it('Scan ab genau 1:00 Minute wird gezählt – auch zwischen 1 und 2 Minuten ohne Rückfrage', async () => {
    await app.scanKeys('PP01', t('1:00'));
    expect(app.scanCard()).toMatchObject({ kind: 'ok', title: '01 · Anna' });
    await app.scanKeys('PP01', t('2:30')); // 1:30 nach der letzten Durchfahrt
    expect(app.dialog()).toBe(null);
    expect(app.state.race.splits.PAP001).toEqual([60000, 150000]);
    await app.scanKeys('PP01', t('3:00')); // nur 30 s später
    expect(app.scanCard().kind).toBe('err');
    expect(app.state.race.splits.PAP001).toHaveLength(2);
  });

  it('wer schon im Ziel ist, wird beim Antippen oder Scannen abgelehnt', async () => {
    cross([['Anna', '5:00'], ['Anna', '10:00'], ['Anna', '15:00']]);
    await app.tap('Anna', t('15:10'));
    expect(app.dialog()).toBe(null);
    expect(app.toast()).toEqual({ text: 'Anna ist bereits im Ziel.', error: true });
    await app.scanKeys('PP01', t('15:20'));
    expect(app.scanCard()).toMatchObject({ kind: 'err', text: 'Anna ist bereits im Ziel.' });
    expect(app.state.race.splits.PAP001).toHaveLength(3);
  });
});

describe('Klassisches Rennen · Korrektur und nachgetragene Durchfahrt', () => {
  beforeEach(() => {
    race();
    app.start(T0);
    cross([['Anna', '5:00.4'], ['Ben', '5:10'], ['Cem', '5:30'], ['Anna', '10:05.7'], ['Anna', '15:20']]);
  });

  it('Rundenzeit ändern: diese und alle späteren Zwischenzeiten der Person verschieben sich mit', () => {
    expect(app.standings().by.Anna.laps.map(l => [l.sec, l.cum])).toEqual([[300, 300], [305, 605], [315, 920]]);
    expect(app.setLapTime('Anna', 2, '5:00')).toEqual({ ok: true }); // Runde 2: 5:05 → 5:00
    expect(app.standings().by.Anna.laps.map(l => [l.sec, l.cum])).toEqual([[300, 300], [300, 600], [315, 915]]);
    expect(app.state.race.splits.PAP001).toEqual([300400, 600700, 915000]); // verschoben um ganze Sekunden
  });

  it('Runde 1 ändern verschiebt alle Durchfahrten der Person', () => {
    app.setLapTime('Anna', 1, '4:50');
    expect(app.standings().by.Anna.laps.map(l => [l.sec, l.cum])).toEqual([[290, 290], [305, 595], [315, 910]]);
    expect(app.standings().by.Ben.total).toBe(310); // andere bleiben unberührt
  });

  it('eine vergessene Durchfahrt kann am Ende der eigenen Runden nachgetragen werden', () => {
    expect(app.setLapTime('Ben', 2, '5:00')).toEqual({ ok: true });
    expect(app.state.race.splits.PAP002).toEqual([310000, 610000]);
    expect(app.standings().by.Ben).toMatchObject({ done: 2, total: 610 });
    expect(app.ranks()).toEqual({ Anna: 1, Ben: 2, Cem: 3 });
  });

  it('nachtragen nur der Reihe nach und höchstens bis zur eingestellten Rundenzahl', () => {
    expect(app.setLapTime('Ben', 3, '5:00')).toEqual({ ok: false, msg: 'Bitte die Runden der Reihe nach eintragen.' });
    expect(app.setLapTime('Anna', 4, '5:00')).toEqual({ ok: false, msg: 'Bitte die Runden der Reihe nach eintragen.' });
    expect(app.setLapTime('Ben', 2, 0)).toEqual({ ok: false, msg: 'Ungültige Zeit.' });
  });

  it('eine nachgetragene letzte Runde kann das Rennen beenden', () => {
    race(['Anna', 'Ben'], { laps: 2 });
    app.start(T0);
    cross([['Anna', '5:00'], ['Ben', '5:10'], ['Anna', '10:00']]);
    app.setLapTime('Ben', 2, '5:20');
    expect(app.status().phase).toBe('finished');
    expect(app.standings().rows.map(r => [r.name, r.total, r.rank])).toEqual([['Anna', 600, 1], ['Ben', 630, 2]]);
  });

  it('löschen lässt sich nur die letzte gelaufene Runde', () => {
    expect(app.setLapTime('Anna', 1, null)).toEqual({ ok: false, msg: 'Nur die letzte gelaufene Runde kann gelöscht werden.' });
    expect(app.setLapTime('Anna', 3, null)).toMatchObject({ ok: true });
    expect(app.standings().by.Anna).toMatchObject({ done: 2, total: 605 });
  });

  it('vor dem Start gibt es nichts zu korrigieren', () => {
    race();
    expect(app.setLapTime('Anna', 1, '5:00')).toEqual({ ok: false, msg: 'Das Rennen wurde noch nicht gestartet.' });
  });

  it('eine nachgetragene Durchfahrt steht nicht im Protokoll der Durchfahrten („zuletzt erfasst“)', () => {
    const log = () => app.state.race.log.map(app.name);
    expect(log()).toEqual(['Anna', 'Ben', 'Cem', 'Anna', 'Anna']);
    app.setLapTime('Ben', 2, '5:00');
    expect(log()).toEqual(['Anna', 'Ben', 'Cem', 'Anna', 'Anna']);
    // „Letzte Erfassung zurücknehmen“ trifft deshalb Annas dritte Runde, nicht Bens nachgetragene
    expect(app.undoLast()).toMatchObject({ ok: true, participant: { name: 'Anna' } });
    expect(app.standings().by.Anna.done).toBe(2);
    expect(app.standings().by.Ben.done).toBe(2);
  });
});

describe('Klassisches Rennen · Rückgängig und Aufgeben', () => {
  beforeEach(() => { race(); app.start(T0); cross([['Anna', '5:00'], ['Ben', '5:10'], ['Anna', '10:05']]); });

  it('„zurücknehmen“ entfernt die letzte Durchfahrt (insgesamt oder einer bestimmten Person)', () => {
    expect(app.undoLast()).toMatchObject({ ok: true, participant: { name: 'Anna' } });
    expect(app.state.race.splits.PAP001).toEqual([300000]);
    expect(app.undo('Ben')).toMatchObject({ ok: true });
    expect(app.state.race.splits.PAP002).toEqual([]);
    expect(app.undo('Ben')).toEqual({ ok: false, msg: 'Keine Zieldurchfahrt zum Zurücknehmen.' });
    expect(app.undoLast()).toMatchObject({ ok: true, participant: { name: 'Anna' } });
    expect(app.undoLast()).toEqual({ ok: false, msg: 'Nichts rückgängig zu machen.' });
  });

  it('Aufgeben: kein Platz, steht am Ende, gelaufene Runden bleiben sichtbar; niemand wartet mehr', () => {
    expect(app.setDnf('Ben', true)).toMatchObject({ ok: true });
    expect(app.finish('Ben', t('10:30'))).toEqual({ ok: false, msg: 'Ben hat aufgegeben.' });
    cross([['Cem', '6:00']]);
    const S = app.standings();
    expect(S.order).toEqual(['Anna', 'Cem', 'Ben']);
    expect(S.by.Ben).toMatchObject({ status: 'out', rank: null, done: 1, total: 310 });
    expect(app.ranks()).toEqual({ Anna: 1, Cem: 2, Ben: null });
    cross([['Anna', '15:00'], ['Cem', '12:00'], ['Cem', '18:00']]);
    expect(app.status().phase).toBe('finished'); // beendet, obwohl Ben nur eine Runde hat
  });

  it('Aufgeben lässt sich zurücknehmen, solange das Rennen nicht von Hand beendet wurde', () => {
    app.setDnf('Ben', true);
    expect(app.canUndoDnf('Ben')).toBe(true);
    expect(app.setDnf('Ben', false)).toMatchObject({ ok: true, undo: true });
    expect(app.finish('Ben', t('10:30'))).toMatchObject({ ok: true });
    app.setDnf('Ben', true);
    app.endRace();
    expect(app.canUndoDnf('Ben')).toBe(false);
    expect(app.setDnf('Ben', false)).toEqual({ ok: false, msg: 'Das lässt sich nicht mehr zurücknehmen.' });
  });

  it('abgelehnt: doppelt aufgeben, aufgeben im Ziel, zurücknehmen ohne Aufgabe', () => {
    app.setDnf('Ben', true);
    expect(app.setDnf('Ben', true)).toEqual({ ok: false, msg: 'Hat bereits aufgegeben.' });
    expect(app.setDnf('Cem', false)).toEqual({ ok: false, msg: 'Hat nicht aufgegeben.' });
    cross([['Anna', '15:00']]);
    expect(app.setDnf('Anna', true)).toEqual({ ok: false, msg: 'Ist bereits im Ziel.' });
  });

  it('haben alle aufgegeben, lässt sich das Rennen nicht starten', () => {
    race(['Anna', 'Ben']);
    app.setDnf('Anna', true);
    app.setDnf('Ben', true);
    expect(app.start(T0)).toEqual({ ok: false, msg: 'Keine aktiven Teilnehmer.' });
  });
});
