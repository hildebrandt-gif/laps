/*
  Stoppuhr, einzeln gestartet (Teilpaket 3.5b): Regeln aus design/AENDERUNGEN.md („Einzelstart in der Stoppuhr“) und
  docs/05 („Stoppuhr“). Kein Verhalten aus App 2.1 – deshalb stehen die Regeln hier als Tests.

  Jeder Versuch hat seinen eigenen Start und Stopp: Eine Eingabe für eine wartende Person startet ihre Uhr, die nächste
  hält die Zeit fest, danach steht sie wieder am Start. Das Beispiel: Sprinttraining, Mia läuft 0:12, 0:11 und 0:13.
*/
import { describe, it, expect } from 'vitest';
import {
  ausfuehren, doppelschutzMs, eingabeFuer, erfassungsverlauf, kannStartZurueck, nachmelden, pruefeNummer, standardRegeln, startAutomatisch,
  startartVon, startZuruecknehmbar, startzeitVon, status, stoppuhrEinzeln, stoppuhrUebersicht, wartetAmStart, wertung, zustand
} from '../../app/src/rennlogik';
import type { Kommando, Regeln, Rennen, Teilnehmer } from '../../app/src/rennlogik';
import { T0, t } from '../hilfen/zeit.js';

const FELD = ['Mia', 'Noah', 'Lina', 'Paul'];
type Weg = 'tippen' | 'scan' | 'nummer';

function uhr(regeln: Partial<Regeln> = {}, feld: string[] = FELD) {
  const teilnehmer: Teilnehmer[] = feld.map((name, i) => ({ id: 'T' + (i + 1), name, startnummer: String(i + 1), kind: false }));
  let rennen: Rennen = { regeln: { ...standardRegeln('stoppuhr'), startart: 'einzeln', ...regeln }, teilnehmer, protokoll: [] };
  let nr = 0;
  const neueId = () => 'E' + ++nr;
  const id = (name: string) => rennen.teilnehmer.find(p => p.name === name)!.id;
  const name = (wer: string) => rennen.teilnehmer.find(p => p.id === wer)!.name;
  const run = (k: Kommando) => { const a = ausfuehren(rennen, k, neueId); rennen = a.rennen; return a; };
  const api = {
    get rennen() { return rennen; },
    id, run,
    /** Die Stoppuhr öffnen: Noch läuft keine Uhr. */
    oeffnen: (zeit = '0:00') => run({ art: 'start', zeit: t(zeit) }),
    /** Antippen, Nummer oder Scan – so, wie die Oberfläche es ausführt: wartend = Start, unterwegs = Stopp. */
    tipp: (wer: string, zeit: string, quelle: Weg = 'tippen') => run(eingabeFuer(rennen, id(wer), t(zeit), quelle)),
    /** Ein ganzer Versuch: Start und Stopp. */
    versuch: (wer: string, von: string, bis: string) => { api.tipp(wer, von); return api.tipp(wer, bis); },
    korrektur: (wer: string, runde: number, sek: number | null, zeit = '59:00') => run({ art: 'zeit', teilnehmer: id(wer), runde, sek, zeit: t(zeit) }),
    beenden: (zeit = '30:00') => run({ art: 'ende', zeit: t(zeit) }),
    st: () => status(rennen),
    amStart: () => (status(rennen).amStart ?? []).map(name),
    unterwegs: () => Object.keys(status(rennen).gestartet ?? {}).map(name),
    zeile: (wer: string) => wertung(rennen).zeilen.find(r => r.teilnehmer.name === wer)!,
    zeiten: (wer: string) => api.zeile(wer).abschnitte.map(a => a!.sek!),
    uebersicht: () => Object.fromEntries(stoppuhrUebersicht(wertung(rennen)).map(r => [r.teilnehmer.name, [r.anzahl, r.beste, r.schnitt, r.letzte]])),
    /** Derselbe Stand, ganz neu aus dem Protokoll berechnet (wie nach dem Neuladen). */
    neuGeladen: (): Rennen => ({ regeln: { ...rennen.regeln }, teilnehmer: [...rennen.teilnehmer], protokoll: [...rennen.protokoll] })
  };
  return api;
}

/** Sprinttraining: Mia 0:12, 0:11, 0:13 – Noah 0:14 – Lina ist beim zweiten Versuch noch unterwegs. */
function training() {
  const u = uhr();
  u.oeffnen();
  u.versuch('Mia', '1:00', '1:12.4');
  u.versuch('Noah', '1:05', '1:19.9');
  u.versuch('Mia', '3:00', '3:11.2');
  u.versuch('Lina', '3:30', '3:45');
  u.versuch('Mia', '5:00', '5:13');
  u.tipp('Lina', '6:00');
  return u;
}

describe('Stoppuhr einzeln: Einstellung', () => {
  it('„Alle gemeinsam“ ist die Voreinstellung; „Einzeln“ gilt nur, wenn es eingetragen ist', () => {
    expect(standardRegeln('stoppuhr').startart).toBeUndefined();
    expect(stoppuhrEinzeln(standardRegeln('stoppuhr'))).toBe(false);
    expect(stoppuhrEinzeln({ ...standardRegeln('stoppuhr'), startart: 'gemeinsam' })).toBe(false);
    expect(stoppuhrEinzeln({ ...standardRegeln('stoppuhr'), startart: 'einzeln' })).toBe(true);
    expect(startartVon({ ...standardRegeln('stoppuhr'), startart: 'einzeln' })).toBe('einzeln');
  });
  it('keine Wellen und keine Automatik – auch dann nicht, wenn sie in den Regeln stünden', () => {
    expect(startartVon({ ...standardRegeln('stoppuhr'), startart: 'wellen' })).toBe('gemeinsam');
    expect(startAutomatisch({ ...standardRegeln('stoppuhr'), startart: 'einzeln', startAuto: true, startAbstandSek: 30 })).toBe(false);
    const u = uhr({ startAuto: true, startAbstandSek: 5 });
    u.oeffnen();
    expect(u.st().naechsterStartUm).toBeNull();
    expect(u.unterwegs()).toEqual([]);
  });
  it('für andere Formate gilt die Stoppuhr-Regel nicht', () => {
    expect(stoppuhrEinzeln({ ...standardRegeln('klassisch'), startart: 'einzeln' })).toBe(false);
    expect(doppelschutzMs({ ...standardRegeln('klassisch'), startart: 'einzeln' })).toBe(5000);
    expect(doppelschutzMs(standardRegeln('stoppuhr'))).toBe(5000);
    expect(doppelschutzMs({ ...standardRegeln('stoppuhr'), startart: 'einzeln' })).toBe(2000);
  });
});

describe('Stoppuhr einzeln: Start und Stopp je Versuch', () => {
  it('öffnen startet keine Uhr: Alle stehen am Start, in der Reihenfolge der Liste', () => {
    const u = uhr();
    expect(u.st().phase).toBe('bereit');
    expect(u.oeffnen().ok).toBe(true);
    expect(u.st().phase).toBe('laeuft');
    expect(u.amStart()).toEqual(FELD);
    expect(u.unterwegs()).toEqual([]);
    expect(wartetAmStart(u.rennen, u.id('Mia'))).toBe(true);
  });
  it('vor dem Öffnen zählt nichts', () => {
    const u = uhr();
    expect(u.run({ art: 'start', teilnehmer: u.id('Mia'), zeit: t('0:10'), quelle: 'tippen' })).toMatchObject({ ok: false, grund: 'nicht-gestartet' });
    expect(u.run({ art: 'erfassung', teilnehmer: u.id('Mia'), zeit: t('0:10'), quelle: 'tippen' })).toMatchObject({ ok: false, grund: 'nicht-gestartet' });
  });
  it('der erste Tipp startet die Uhr der Person, der nächste hält ihre Zeit fest – danach steht sie wieder am Start', () => {
    const u = uhr();
    u.oeffnen();
    expect(u.tipp('Mia', '1:00')).toMatchObject({ ok: true, eintrag: { art: 'start', teilnehmer: 'T1' } });
    expect(u.unterwegs()).toEqual(['Mia']);
    expect(u.amStart()).toEqual(['Noah', 'Lina', 'Paul']);
    expect(startzeitVon(u.rennen, u.id('Mia'))).toBe(t('1:00'));
    expect(u.zeile('Mia').start).toBe(t('1:00'));
    expect(u.tipp('Mia', '1:12')).toMatchObject({ ok: true, runde: 0, sek: 12, eintrag: { art: 'erfassung' } });
    expect(u.zeiten('Mia')).toEqual([12]);
    expect(u.unterwegs()).toEqual([]);
    expect(wartetAmStart(u.rennen, u.id('Mia'))).toBe(true);
    expect(startzeitVon(u.rennen, u.id('Mia'))).toBeNull();
  });
  it('jeder Versuch zählt ab seinem eigenen Start, egal wie lange die Pause davor war', () => {
    const u = training();
    expect(u.zeiten('Mia')).toEqual([12, 11, 13]);
    expect(u.zeiten('Noah')).toEqual([14]);
    expect(u.zeiten('Lina')).toEqual([15]);
    expect(u.zeiten('Paul')).toEqual([]);
  });
  it('mehrere können gleichzeitig unterwegs sein', () => {
    const u = uhr();
    u.oeffnen();
    u.tipp('Mia', '1:00'); u.tipp('Noah', '1:02'); u.tipp('Lina', '1:04');
    expect(u.unterwegs()).toEqual(['Mia', 'Noah', 'Lina']);
    expect(u.amStart()).toEqual(['Paul']);
    u.tipp('Noah', '1:20');
    u.tipp('Mia', '1:21');
    expect(u.zeiten('Noah')).toEqual([18]);
    expect(u.zeiten('Mia')).toEqual([21]);
    expect(u.unterwegs()).toEqual(['Lina']);
  });
  it('wer gestoppt wurde, stellt sich hinten an: Vorn steht, wer am längsten wartet', () => {
    const u = uhr();
    u.oeffnen();
    u.versuch('Mia', '1:00', '1:12');
    expect(u.amStart()).toEqual(['Noah', 'Lina', 'Paul', 'Mia']);
    u.versuch('Lina', '2:00', '2:15');
    expect(u.amStart()).toEqual(['Noah', 'Paul', 'Mia', 'Lina']);
  });
  it('gewertet wird in ganzen Sekunden, abgerundet – gespeichert bleibt der genaue Zeitpunkt', () => {
    const u = uhr();
    u.oeffnen();
    u.versuch('Mia', '1:00.3', '1:12.2');
    expect(u.zeiten('Mia')).toEqual([11]);
    expect(zustand(u.rennen).durchfahrten[u.id('Mia')]).toEqual([11900]);
    expect(zustand(u.rennen).stopps![u.id('Mia')]).toEqual([t('1:12.2')]);
    expect(u.zeile('Mia').abschnitte[0]!.um).toBe(t('1:12.2'));
  });
  it('Scan und Nummer: wartend = Start, unterwegs = Stopp', () => {
    const u = uhr();
    u.oeffnen();
    expect(pruefeNummer(u.rennen, '2', t('1:00'))).toMatchObject({ zaehlbar: false, start: true, grund: 'wartet' });
    expect(u.tipp('Noah', '1:00', 'nummer')).toMatchObject({ ok: true, eintrag: { art: 'start', quelle: 'nummer' } });
    expect(pruefeNummer(u.rennen, '2', t('1:10'))).toMatchObject({ zaehlbar: true });
    expect(u.tipp('Noah', '1:10', 'scan')).toMatchObject({ ok: true, sek: 10, eintrag: { art: 'erfassung', quelle: 'scan' } });
    expect(u.tipp('Noah', '2:00', 'scan')).toMatchObject({ ok: true, eintrag: { art: 'start', quelle: 'scan' } });
  });
  it('eine Erfassung für eine wartende Person zählt nicht, steht aber im Verlauf', () => {
    const u = uhr();
    u.oeffnen();
    expect(u.run({ art: 'erfassung', teilnehmer: u.id('Mia'), zeit: t('1:00'), quelle: 'scan' })).toMatchObject({ ok: false, grund: 'wartet' });
    expect(erfassungsverlauf(u.rennen)).toMatchObject([{ zustand: 'abgelehnt', grund: 'wartet' }]);
    expect(u.zeiten('Mia')).toEqual([]);
  });
  it('wer unterwegs ist, kann nicht noch einmal starten', () => {
    const u = uhr();
    u.oeffnen();
    u.tipp('Mia', '1:00');
    expect(u.run({ art: 'start', teilnehmer: u.id('Mia'), zeit: t('1:30') })).toMatchObject({ ok: false, grund: 'schon-gestartet' });
  });
  it('es gibt keinen „Neuen Durchgang“: Ein weiterer Start ohne Person wird abgelehnt', () => {
    const u = training();
    expect(u.run({ art: 'start', zeit: t('10:00') })).toMatchObject({ ok: false, grund: 'laeuft-bereits' });
    expect(u.st().durchgaenge).toBeUndefined();
    expect(u.zeile('Mia').abschnitte.map(a => a!.durchgang)).toEqual([0, 0, 0]);
  });
  it('kein Hinweis bei zu schnellen Zeiten: Auch ein Sprint über wenige Sekunden zählt sofort', () => {
    const u = uhr({ rundenKm: 0.4, scansperre: true, nachfrage: true });
    u.oeffnen();
    u.tipp('Mia', '1:00', 'scan');
    expect(u.tipp('Mia', '1:06', 'scan')).toMatchObject({ ok: true, sek: 6 });
    expect(u.st().offen).toEqual([]);
  });
});

describe('Stoppuhr einzeln: Schutz vor dem Doppeltipp', () => {
  it('direkt nach dem eigenen Start: 2 Sekunden lang hält ein zweiter Tipp keine Zeit fest', () => {
    for (const quelle of ['tippen', 'nummer', 'scan'] as const) {
      const u = uhr();
      u.oeffnen();
      u.tipp('Mia', '1:00', quelle);
      expect(u.tipp('Mia', '1:01.9', quelle)).toMatchObject({ ok: false, grund: 'doppelt', eintrag: { art: 'erfassung', zustand: 'abgelehnt' } });
      expect(u.unterwegs()).toEqual(['Mia']);
      expect(u.zeiten('Mia')).toEqual([]);
    }
  });
  it('nach 2 Sekunden zählt der Stopp – kurze Sprints werden gemessen', () => {
    const u = uhr();
    u.oeffnen();
    u.tipp('Mia', '1:00');
    expect(u.tipp('Mia', '1:02')).toMatchObject({ ok: true, sek: 2 });
    u.tipp('Noah', '2:00');
    expect(u.tipp('Noah', '2:04.5')).toMatchObject({ ok: true, sek: 4 });
  });
  it('der abgelehnte Doppeltipp verlängert den Schutz nicht', () => {
    const u = uhr();
    u.oeffnen();
    u.tipp('Mia', '1:00');
    u.tipp('Mia', '1:01.5');
    expect(u.tipp('Mia', '1:02.5')).toMatchObject({ ok: true, sek: 2 });
  });
  it('nach dem Stopp: 5 Sekunden lang startet dieselbe Eingabe keinen neuen Versuch', () => {
    for (const quelle of ['tippen', 'nummer', 'scan'] as const) {
      const u = uhr();
      u.oeffnen();
      u.versuch('Mia', '1:00', '1:12');
      const vorher = u.rennen.protokoll.length;
      expect(u.tipp('Mia', '1:16.9', quelle)).toMatchObject({ ok: false, grund: 'doppelt' });
      expect(u.rennen.protokoll.length).toBe(vorher);
      expect(u.unterwegs()).toEqual([]);
      expect(u.tipp('Mia', '1:17', quelle)).toMatchObject({ ok: true, eintrag: { art: 'start' } });
    }
  });
  it('der Schutz gilt je Person: Andere starten und stoppen im selben Moment', () => {
    const u = uhr();
    u.oeffnen();
    u.tipp('Mia', '1:00'); u.tipp('Noah', '1:00.2');
    expect(u.unterwegs()).toEqual(['Mia', 'Noah']);
    u.tipp('Mia', '1:10');
    expect(u.tipp('Noah', '1:10.1')).toMatchObject({ ok: true, sek: 9 });
  });
});

describe('Stoppuhr einzeln: zurücknehmen', () => {
  it('den Start zurücknehmen: Die Person wartet wieder, vorn in der Reihe wie zuvor', () => {
    const u = uhr();
    u.oeffnen();
    u.tipp('Mia', '1:00');
    expect(startZuruecknehmbar(u.rennen, { teilnehmer: u.id('Mia') })).toBe(true);
    expect(startZuruecknehmbar(u.rennen, { teilnehmer: u.id('Noah') })).toBe(false);
    expect(u.run({ art: 'start-zurueck', teilnehmer: u.id('Mia'), zeit: t('1:05') }).ok).toBe(true);
    expect(u.amStart()).toEqual(FELD);
    expect(u.zeiten('Mia')).toEqual([]);
    // der zurückgenommene Start hinterlässt keinen Schutz: Sie kann sofort wieder starten
    expect(u.tipp('Mia', '1:06').ok).toBe(true);
  });
  it('die Zeit zurücknehmen: Der Stopp galt nicht, die Uhr der Person läuft seit ihrem Start weiter', () => {
    const u = uhr();
    u.oeffnen();
    u.versuch('Mia', '1:00', '1:12');
    expect(u.run({ art: 'zurueck', teilnehmer: u.id('Mia'), zeit: t('1:14') }).ok).toBe(true);
    expect(u.zeiten('Mia')).toEqual([]);
    expect(u.unterwegs()).toEqual(['Mia']);
    expect(startzeitVon(u.rennen, u.id('Mia'))).toBe(t('1:00'));
    expect(erfassungsverlauf(u.rennen).map(e => e.zustand)).toEqual(['zurueckgenommen']);
    expect(u.tipp('Mia', '1:20')).toMatchObject({ ok: true, sek: 20 });
    expect(u.amStart()).toEqual(['Noah', 'Lina', 'Paul', 'Mia']);
  });
  it('„letzte zurücknehmen“ meint die zuletzt festgehaltene Zeit', () => {
    const u = uhr();
    u.oeffnen();
    u.versuch('Mia', '1:00', '1:12');
    u.versuch('Noah', '1:05', '1:20');
    expect(u.run({ art: 'letzte-zurueck', zeit: t('1:21') })).toMatchObject({ ok: true });
    expect(u.unterwegs()).toEqual(['Noah']);
    expect(u.zeiten('Mia')).toEqual([12]);
  });
  it('läuft schon der nächste Versuch, lässt sich die Zeit davor nicht mehr zurücknehmen – nur noch löschen', () => {
    const u = uhr();
    u.oeffnen();
    u.versuch('Mia', '1:00', '1:12');
    u.tipp('Mia', '2:00');
    expect(u.run({ art: 'zurueck', teilnehmer: u.id('Mia'), zeit: t('2:01') })).toMatchObject({ ok: false, grund: 'schon-gestartet' });
    expect(u.korrektur('Mia', 0, null).ok).toBe(true);
    expect(u.zeiten('Mia')).toEqual([]);
    expect(u.unterwegs()).toEqual(['Mia']);
  });
  it('erst die Zeit, dann der Start: Der ganze Versuch ist weg', () => {
    const u = uhr();
    u.oeffnen();
    u.versuch('Mia', '1:00', '1:12');
    u.run({ art: 'zurueck', teilnehmer: u.id('Mia'), zeit: t('1:14') });
    expect(u.run({ art: 'start-zurueck', teilnehmer: u.id('Mia'), zeit: t('1:15') }).ok).toBe(true);
    expect(u.unterwegs()).toEqual([]);
    expect(u.zeiten('Mia')).toEqual([]);
    expect(u.amStart()).toEqual(FELD);
  });
  it('das Öffnen zurücknehmen: nur in den ersten 30 Sekunden und solange nichts gemessen ist und niemand unterwegs', () => {
    const u = uhr();
    u.oeffnen();
    expect(kannStartZurueck(u.rennen, t('0:20'))).toBe(true);
    expect(kannStartZurueck(u.rennen, t('0:31'))).toBe(false);
    u.tipp('Mia', '0:10');
    expect(kannStartZurueck(u.rennen, t('0:20'))).toBe(false);
    expect(u.run({ art: 'start-zurueck', zeit: t('0:20') })).toMatchObject({ ok: false, grund: 'schon-erfassungen' });
    u.run({ art: 'start-zurueck', teilnehmer: u.id('Mia'), zeit: t('0:21') });
    expect(u.run({ art: 'start-zurueck', zeit: t('0:22') }).ok).toBe(true);
    expect(u.st().phase).toBe('bereit');
  });
});

describe('Stoppuhr einzeln: Korrekturmodus', () => {
  it('den Start des laufenden Versuchs richtigstellen: Die Zeit zählt ab dem neuen Start, die fertigen Zeiten bleiben', () => {
    const u = uhr();
    u.oeffnen();
    u.versuch('Mia', '1:00', '1:12');
    u.tipp('Mia', '3:00');
    expect(u.run({ art: 'startzeit', teilnehmer: u.id('Mia'), neueZeit: t('2:58'), zeit: t('3:05') }).ok).toBe(true);
    expect(startzeitVon(u.rennen, u.id('Mia'))).toBe(t('2:58'));
    expect(u.tipp('Mia', '3:10')).toMatchObject({ ok: true, sek: 12 });
    expect(u.zeiten('Mia')).toEqual([12, 12]);
  });
  it('den Start richtigstellen: nicht für Wartende, nicht in die Zukunft, nicht ohne Änderung', () => {
    const u = uhr();
    u.oeffnen();
    u.tipp('Mia', '3:00');
    expect(u.run({ art: 'startzeit', teilnehmer: u.id('Noah'), neueZeit: t('2:58'), zeit: t('3:05') })).toMatchObject({ ok: false, grund: 'nicht-gestartet' });
    expect(u.run({ art: 'startzeit', teilnehmer: u.id('Mia'), neueZeit: t('3:06'), zeit: t('3:05') })).toMatchObject({ ok: false, grund: 'ungueltige-zeit' });
    expect(u.run({ art: 'startzeit', teilnehmer: u.id('Mia'), neueZeit: t('3:00'), zeit: t('3:05') })).toMatchObject({ ok: false, grund: 'unveraendert' });
  });
  it('eine Zeit ändern: Nur diese Zeit ändert sich', () => {
    const u = training();
    expect(u.korrektur('Mia', 1, 10).ok).toBe(true);
    expect(u.zeiten('Mia')).toEqual([12, 10, 13]);
    expect(u.zeiten('Noah')).toEqual([14]);
    expect(u.unterwegs()).toEqual(['Lina']);
    expect(u.korrektur('Mia', 1, 0)).toMatchObject({ ok: false, grund: 'ungueltige-zeit' });
  });
  it('eine Zeit löschen: Die anderen bleiben, wie sie sind', () => {
    const u = training();
    expect(u.korrektur('Mia', 0, null).ok).toBe(true);
    expect(u.zeiten('Mia')).toEqual([11, 13]);
    expect(zustand(u.rennen).stopps![u.id('Mia')]).toEqual([t('3:11.2'), t('5:13')]);
    expect(u.korrektur('Mia', 5, null)).toMatchObject({ ok: false, grund: 'nicht-in-runde' });
    expect(u.korrektur('Paul', 0, null)).toMatchObject({ ok: false, grund: 'nichts-zurueckzunehmen' });
  });
  it('eine Zeit nachtragen: am Ende, ohne eigenen Start – auch für jemanden, der gerade unterwegs ist', () => {
    const u = training();
    expect(u.korrektur('Paul', 0, 16, '7:00').ok).toBe(true);
    expect(u.zeiten('Paul')).toEqual([16]);
    expect(u.amStart()).toContain('Paul');
    expect(u.korrektur('Lina', 1, 14, '7:10').ok).toBe(true);
    expect(u.zeiten('Lina')).toEqual([15, 14]);
    expect(u.unterwegs()).toEqual(['Lina']);
    expect(u.tipp('Lina', '7:30')).toMatchObject({ ok: true, runde: 2, sek: 90 });
    expect(u.korrektur('Paul', 5, 16)).toMatchObject({ ok: false, grund: 'reihenfolge' });
  });
  it('eine nachgetragene Zeit zurücknehmen entfernt sie nur – niemand ist dadurch unterwegs', () => {
    const u = uhr();
    u.oeffnen();
    u.korrektur('Paul', 0, 16, '7:00');
    expect(u.run({ art: 'zurueck', teilnehmer: u.id('Paul'), zeit: t('7:05') }).ok).toBe(true);
    expect(u.zeiten('Paul')).toEqual([]);
    expect(u.unterwegs()).toEqual([]);
  });
  it('umbuchen gibt es nicht: Jede Zeit gehört zu ihrem eigenen Start', () => {
    const u = training();
    expect(u.run({ art: 'umbuchen', von: u.id('Mia'), nach: u.id('Paul'), runde: 0, zeit: t('8:00') })).toMatchObject({ ok: false, grund: 'falsches-format' });
    expect(u.zeiten('Mia')).toEqual([12, 11, 13]);
  });
  it('eine abgelehnte Erfassung nachträglich werten: Sie hält die Zeit des laufenden Versuchs fest', () => {
    const u = uhr();
    u.oeffnen();
    u.tipp('Mia', '1:00');
    const a = u.tipp('Mia', '1:01.5');
    expect(a).toMatchObject({ ok: false, grund: 'doppelt' });
    expect(u.run({ art: 'entscheidung', erfassung: a.eintrag!.id, ergebnis: 'bestaetigt', zeit: t('1:30') })).toMatchObject({ ok: true, sek: 1 });
    expect(u.zeiten('Mia')).toEqual([1]);
    expect(u.unterwegs()).toEqual([]);
  });
  it('niemand gibt auf: „aufgegeben“ gibt es auch hier nicht', () => {
    const u = training();
    expect(u.run({ art: 'raus', teilnehmer: u.id('Mia'), an: true, zeit: t('8:00') })).toMatchObject({ ok: false, grund: 'falsches-format' });
  });
});

describe('Stoppuhr einzeln: Übersicht, Überspringen, Nachmelden, Beenden', () => {
  it('Anzahl, Bestzeit, Durchschnitt und letzte Zeit rechnen über alle Versuche; ohne Plätze, nach Startnummer', () => {
    const u = training();
    expect(u.uebersicht()).toEqual({ Mia: [3, 11, 12, 13], Noah: [1, 14, 14, 14], Lina: [1, 15, 15, 15], Paul: [0, null, null, null] });
    expect(wertung(u.rennen).zeilen.map(r => [r.teilnehmer.name, r.platz])).toEqual([['Mia', null], ['Noah', null], ['Lina', null], ['Paul', null]]);
    expect(stoppuhrUebersicht(wertung(u.rennen), null, 'beste').map(r => r.teilnehmer.name)).toEqual(['Mia', 'Noah', 'Lina', 'Paul']);
    expect(u.zeile('Mia')).toMatchObject({ runden: 3, gesamt: 36, beste: 11 });
  });
  it('überspringen: Die Person rückt ans Ende der Reihe', () => {
    const u = uhr();
    u.oeffnen();
    expect(u.run({ art: 'ueberspringen', teilnehmer: u.id('Mia'), zeit: t('0:30') }).ok).toBe(true);
    expect(u.amStart()).toEqual(['Noah', 'Lina', 'Paul', 'Mia']);
  });
  it('nachmelden geht jederzeit; die Person steht hinten am Start', () => {
    const u = training();
    const a = nachmelden(u.rennen, { id: 'T9', name: 'Zoe', startnummer: '9', kind: false }, t('6:30'), () => 'N1');
    expect(a.ok).toBe(true);
    expect((status(a.rennen).amStart ?? []).at(-1)).toBe('T9');
    const b = ausfuehren(a.rennen, eingabeFuer(a.rennen, 'T9', t('6:40'), 'tippen'), () => 'N2');
    const c = ausfuehren(b.rennen, eingabeFuer(b.rennen, 'T9', t('6:52'), 'tippen'), () => 'N3');
    expect(c).toMatchObject({ ok: true, sek: 12 });
  });
  it('beenden: Wer noch unterwegs ist, bekommt für diesen Versuch keine Zeit', () => {
    const u = training();
    expect(u.unterwegs()).toEqual(['Lina']);
    expect(u.beenden('8:00').ok).toBe(true);
    expect(u.st().phase).toBe('beendet');
    expect(u.unterwegs()).toEqual([]);
    expect(u.zeiten('Lina')).toEqual([15]);
    expect(u.zeile('Lina').start).toBeNull();
  });
  it('niemand gilt als „nicht angetreten“ – auch wer nie gestartet ist', () => {
    const u = training();
    u.run({ art: 'ende', nichtAngetreten: true, zeit: t('8:00') });
    expect(zustand(u.rennen).dns).toEqual({});
    expect(u.zeile('Paul')).toMatchObject({ status: 'gewertet', runden: 0 });
  });
  it('nach dem Beenden zählt nichts mehr, niemand startet mehr; Zeiten lassen sich noch korrigieren', () => {
    const u = training();
    u.beenden('8:00');
    expect(u.run({ art: 'start', teilnehmer: u.id('Paul'), zeit: t('8:10'), quelle: 'tippen' })).toMatchObject({ ok: false, grund: 'beendet' });
    expect(u.run({ art: 'erfassung', teilnehmer: u.id('Lina'), zeit: t('8:10'), quelle: 'tippen' })).toMatchObject({ ok: false, grund: 'beendet' });
    expect(wartetAmStart(u.rennen, u.id('Paul'))).toBe(false);
    expect(u.korrektur('Mia', 2, 12).ok).toBe(true);
    expect(u.korrektur('Lina', 1, 14).ok).toBe(true);
    expect(u.zeiten('Lina')).toEqual([15, 14]);
    // zurücknehmen nach dem Ende entfernt die Zeit, ohne dass wieder eine Uhr läuft
    expect(u.run({ art: 'zurueck', teilnehmer: u.id('Noah'), zeit: t('9:00') }).ok).toBe(true);
    expect(u.unterwegs()).toEqual([]);
  });
  it('der Stand entsteht allein aus dem Protokoll: neu geladen ist er derselbe', () => {
    const u = training();
    u.run({ art: 'zurueck', teilnehmer: u.id('Mia'), zeit: t('6:10') });
    u.run({ art: 'startzeit', teilnehmer: u.id('Lina'), neueZeit: t('5:58'), zeit: t('6:11') });
    u.korrektur('Noah', 0, 15, '6:12');
    u.korrektur('Paul', 0, 20, '6:13');
    u.run({ art: 'ueberspringen', teilnehmer: u.id('Noah'), zeit: t('6:14') });
    const neu = u.neuGeladen();
    expect(zustand(neu)).toEqual(zustand(u.rennen));
    expect(wertung(neu)).toEqual(wertung(u.rennen));
    expect(status(neu)).toEqual(status(u.rennen));
    expect(T0).toBeLessThan(zustand(neu).starts![u.id('Mia')]!);
  });
});

describe('Stoppuhr: „Alle gemeinsam“ bleibt, wie es war', () => {
  it('ohne Angabe und mit „gemeinsam“ startet der erste Start die Uhr für alle, ein weiterer ist ein neuer Durchgang', () => {
    for (const startart of [undefined, 'gemeinsam'] as const) {
      const u = uhr({ startart });
      u.oeffnen();
      expect(u.st().amStart).toBeUndefined();
      expect(u.run({ art: 'erfassung', teilnehmer: u.id('Mia'), zeit: t('1:38'), quelle: 'tippen' })).toMatchObject({ ok: true, sek: 98 });
      expect(u.run({ art: 'start', zeit: t('10:00') })).toMatchObject({ ok: true, runde: 1 });
      expect(u.st().durchgaenge).toHaveLength(2);
      // der Doppelscanschutz bleibt hier bei 5 Sekunden
      u.run({ art: 'erfassung', teilnehmer: u.id('Noah'), zeit: t('11:00'), quelle: 'tippen' });
      expect(u.run({ art: 'erfassung', teilnehmer: u.id('Noah'), zeit: t('11:04'), quelle: 'tippen' })).toMatchObject({ ok: false, grund: 'doppelt' });
    }
  });
});
