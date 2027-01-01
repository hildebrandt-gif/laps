/*
  Countdown beim Einzelstart von Hand: Regeln aus design/AENDERUNGEN.md („Countdown beim Einzelstart von Hand“) und
  docs/05 („Entscheidungen vom 01.01.2027“). Kein Verhalten aus App 2.1 – deshalb stehen die Regeln hier als Tests.

  Ist der Countdown im Event eingeschaltet, zählt jeder einzelne Start von Hand 3-2-1 herunter. Gespeichert wird
  sofort bei der Eingabe – mit dem Zeitpunkt des Startsignals (Eingabe plus 3 Sekunden). Ab dort läuft die Uhr.
  Gilt für Classic Race, Schätzlauf, Spendenlauf („Bis ich beende“) und die Stoppuhr „Einzeln“.
*/
import { describe, it, expect } from 'vitest';
import { wartetText, zielLeiste } from '../../app/src/app/ergebnis';
import { kachelStand } from '../../app/src/app/rennanzeige';
import { mitStartCountdown, startetIn, startsZuletzt, wartet } from '../../app/src/app/startanzeige';
import type { RennenSicht } from '../../app/src/app/useRennen';
import { STANDARD_OPTIONEN } from '../../app/src/daten';
import {
  ausfuehren, eingabeFuer, erfassungsverlauf, naechsteAutomatik, pruefeNummer, standardRegeln, START_COUNTDOWN_MS, startetUm,
  startZuruecknehmbar, startzeitVon, status, wartetAmStart, wertung, zustand
} from '../../app/src/rennlogik';
import type { FormatId, Kommando, Regeln, Rennen, Teilnehmer } from '../../app/src/rennlogik';
import { t } from '../hilfen/zeit.js';

const FELD = ['Mia', 'Noah', 'Lina', 'Paul'];
type Weg = 'tippen' | 'scan' | 'nummer';

function lauf(format: FormatId = 'klassisch', regeln: Partial<Regeln> = {}, feld: string[] = FELD) {
  const teilnehmer: Teilnehmer[] = feld.map((name, i) => ({ id: 'T' + (i + 1), name, startnummer: String(i + 1), kind: false, ...(format === 'schaetzlauf' ? { prognoseSek: 1500 + i * 60 } : {}) }));
  let rennen: Rennen = { regeln: { ...standardRegeln(format), rundenKm: 5, scansperre: false, nachfrage: false, startart: 'einzeln', ...regeln }, teilnehmer, protokoll: [] };
  let nr = 0;
  const neueId = () => 'E' + ++nr;
  const id = (name: string) => rennen.teilnehmer.find(p => p.name === name)!.id;
  const name = (pid: string) => rennen.teilnehmer.find(p => p.id === pid)!.name;
  const run = (k: Kommando) => { const a = ausfuehren(rennen, k, neueId); rennen = a.rennen; return a; };
  const api = {
    get rennen() { return rennen; },
    id, run,
    /** „Öffnen“: Das Rennen bzw. die Stoppuhr ist offen, noch läuft keine Uhr – ohne Countdown. */
    oeffnen: (zeit = '0:00') => run({ art: 'start', zeit: t(zeit) }),
    /** Antippen, Nummer oder Scan, wie die Oberfläche es auslöst – mit eingeschaltetem Countdown. */
    tipp: (wer: string, zeit: string, quelle: Weg = 'tippen') => run(eingabeFuer(rennen, id(wer), t(zeit), quelle, true)),
    /** dasselbe mit ausgeschaltetem Countdown */
    sofort: (wer: string, zeit: string, quelle: Weg = 'tippen') => run(eingabeFuer(rennen, id(wer), t(zeit), quelle, false)),
    beenden: (zeit: string) => run({ art: 'ende', zeit: t(zeit) }),
    /** Der Stand zu einem Zeitpunkt – so zeigt ihn die Oberfläche. */
    um: (jetzt: string) => {
      const st = status(rennen, t(jetzt));
      return { amStart: (st.amStart ?? []).map(name), startet: Object.keys(st.startet ?? {}).map(name), gestartet: Object.keys(st.gestartet ?? {}).map(name) };
    },
    zeile: (wer: string) => wertung(rennen).zeilen.find(r => r.teilnehmer.name === wer)!,
    /** Derselbe Stand, ganz neu aus dem Protokoll berechnet (wie nach dem Neuladen). */
    neuGeladen: (): Rennen => ({ regeln: { ...rennen.regeln }, teilnehmer: [...rennen.teilnehmer], protokoll: [...rennen.protokoll] })
  };
  return api;
}

describe('Countdown beim Einzelstart von Hand: Classic Race', () => {
  it('der Countdown dauert 3 Sekunden, wie beim Rennstart', () => {
    expect(START_COUNTDOWN_MS).toBe(3000);
  });

  it('gespeichert wird sofort – mit dem Zeitpunkt des Startsignals und dem Moment der Eingabe', () => {
    const a = lauf();
    a.oeffnen();
    const r = a.tipp('Mia', '0:10');
    expect(r.ok).toBe(true);
    expect(r.eintrag).toMatchObject({ art: 'start', teilnehmer: a.id('Mia'), zeit: t('0:13'), getippt: t('0:10'), quelle: 'tippen' });
    expect(startzeitVon(a.rennen, a.id('Mia'))).toBe(t('0:13'));
  });

  it('während des Countdowns steht die Person weiter am Start, an ihrem Platz – noch nicht bei den Gestarteten', () => {
    const a = lauf();
    a.oeffnen();
    a.tipp('Noah', '0:10');
    expect(a.um('0:10')).toEqual({ amStart: ['Mia', 'Noah', 'Lina', 'Paul'], startet: ['Noah'], gestartet: [] });
    expect(a.um('0:12.9')).toEqual({ amStart: ['Mia', 'Noah', 'Lina', 'Paul'], startet: ['Noah'], gestartet: [] });
    expect(startetUm(a.rennen, a.id('Noah'), t('0:12.9'))).toBe(t('0:13'));
    expect(startetUm(a.rennen, a.id('Mia'), t('0:12.9'))).toBeNull();
    // mit dem Startsignal ist sie unterwegs
    expect(a.um('0:13')).toEqual({ amStart: ['Mia', 'Lina', 'Paul'], startet: [], gestartet: ['Noah'] });
    expect(startetUm(a.rennen, a.id('Noah'), t('0:13'))).toBeNull();
  });

  it('mehrere Countdowns laufen nebeneinander, Zieleinläufe anderer zählen währenddessen', () => {
    const a = lauf();
    a.oeffnen();
    a.sofort('Mia', '0:05');
    a.tipp('Noah', '25:00');
    a.tipp('Lina', '25:01');
    expect(a.um('25:02')).toMatchObject({ startet: ['Noah', 'Lina'], gestartet: ['Mia'] });
    expect(a.tipp('Mia', '25:02')).toMatchObject({ ok: true, imZiel: true, gesamt: 1497 });
    expect(a.um('25:03.5')).toMatchObject({ startet: ['Lina'], gestartet: ['Mia', 'Noah'] });
  });

  it('die Uhr läuft ab dem Startsignal: Gewertet wird die Zeit seit dem Signal, nicht seit dem Tipp', () => {
    const a = lauf();
    a.oeffnen();
    a.tipp('Mia', '1:00');
    expect(a.tipp('Mia', '26:03')).toMatchObject({ ok: true, gesamt: 1500 });
    expect(a.zeile('Mia').gesamt).toBe(1500);
  });

  it('ein Tipp während des Countdowns bricht ab: Die Person steht wieder am Start und kann neu starten', () => {
    const a = lauf();
    a.oeffnen();
    a.tipp('Noah', '0:10');
    const r = a.tipp('Noah', '0:11.5');
    expect(r.ok).toBe(true);
    expect(r.eintrag).toMatchObject({ art: 'start-zurueck', teilnehmer: a.id('Noah') });
    expect(a.um('0:12')).toEqual({ amStart: ['Mia', 'Noah', 'Lina', 'Paul'], startet: [], gestartet: [] });
    expect(a.um('0:20')).toEqual({ amStart: ['Mia', 'Noah', 'Lina', 'Paul'], startet: [], gestartet: [] });
    expect(wartetAmStart(a.rennen, a.id('Noah'))).toBe(true);
    expect(startzeitVon(a.rennen, a.id('Noah'))).toBeNull();
    // neuer Versuch: wieder mit Countdown
    a.tipp('Noah', '0:30');
    expect(startzeitVon(a.rennen, a.id('Noah'))).toBe(t('0:33'));
  });

  it('Nummer und Scan während des Countdowns brechen nicht ab und zählen nicht – sie stehen im Verlauf', () => {
    for (const weg of ['nummer', 'scan'] as const) {
      const a = lauf();
      a.oeffnen();
      a.tipp('Mia', '0:10', weg);
      expect(a.tipp('Mia', '0:11', weg)).toMatchObject({ ok: false, grund: 'wartet' });
      expect(startzeitVon(a.rennen, a.id('Mia'))).toBe(t('0:13'));
      expect(erfassungsverlauf(a.rennen).filter(e => e.zustand === 'abgelehnt')).toHaveLength(1);
      expect(a.zeile('Mia').runden).toBe(0);
    }
  });

  it('die Nummerneingabe bietet während des Countdowns weder Start noch Zieleinlauf an', () => {
    const a = lauf();
    a.oeffnen();
    expect(pruefeNummer(a.rennen, '1', t('0:09'))).toMatchObject({ zaehlbar: false, start: true });
    a.tipp('Mia', '0:10', 'nummer');
    const p = pruefeNummer(a.rennen, '1', t('0:11'));
    expect(p).toMatchObject({ zaehlbar: false, grund: 'wartet' });
    expect(p.start).toBeUndefined();
  });

  it('der Doppeltipp-Schutz gilt ab dem Startsignal', () => {
    const a = lauf();
    a.oeffnen();
    a.tipp('Mia', '0:10');
    // 4 Sekunden nach dem Signal (7 nach dem Tipp): noch geschützt
    expect(a.tipp('Mia', '0:17')).toMatchObject({ ok: false, grund: 'doppelt' });
    expect(a.tipp('Mia', '0:18.5')).toMatchObject({ ok: true });
  });

  it('nach dem Startsignal lässt sich der Start wie bisher zurücknehmen', () => {
    const a = lauf();
    a.oeffnen();
    a.tipp('Mia', '0:10');
    expect(startZuruecknehmbar(a.rennen, { teilnehmer: a.id('Mia') })).toBe(true);
    expect(a.run({ art: 'start-zurueck', teilnehmer: a.id('Mia'), zeit: t('0:40') }).ok).toBe(true);
    expect(a.um('0:41').amStart).toEqual(['Mia', 'Noah', 'Lina', 'Paul']);
  });

  it('Countdown ausgeschaltet: Die Uhr startet wie bisher sofort mit dem Tipp', () => {
    const a = lauf();
    a.oeffnen();
    const r = a.sofort('Mia', '0:10');
    expect(r.eintrag).toMatchObject({ art: 'start', zeit: t('0:10') });
    expect(r.eintrag).not.toHaveProperty('getippt');
    expect(a.um('0:10')).toEqual({ amStart: ['Noah', 'Lina', 'Paul'], startet: [], gestartet: ['Mia'] });
  });

  it('„Öffnen“ bleibt ohne Countdown: Danach wartet jede Person, keine Uhr läuft', () => {
    const a = lauf();
    const r = a.oeffnen('0:00');
    expect(r.eintrag).toMatchObject({ art: 'start', zeit: t('0:00') });
    expect(a.um('0:00')).toEqual({ amStart: FELD, startet: [], gestartet: [] });
  });

  it('nach dem Neuladen gilt der geplante Zeitpunkt – auch wenn das Gerät den Countdown verpasst hat', () => {
    const a = lauf();
    a.oeffnen();
    a.tipp('Mia', '0:10');
    const neu = a.neuGeladen();
    expect(status(neu, t('0:11')).startet).toEqual({ [a.id('Mia')]: t('0:13') });
    expect(startzeitVon(neu, a.id('Mia'))).toBe(t('0:13'));
    expect(status(neu, t('5:00')).gestartet).toEqual({ [a.id('Mia')]: t('0:13') });
  });

  it('wird das Rennen während eines Countdowns beendet, hat dieser Start nicht stattgefunden', () => {
    const a = lauf();
    a.oeffnen();
    a.sofort('Mia', '0:05');
    a.tipp('Noah', '30:00');
    a.beenden('30:01');
    expect(startzeitVon(a.rennen, a.id('Noah'))).toBeNull();
    expect(startzeitVon(a.rennen, a.id('Mia'))).toBe(t('0:05'));
    expect(status(a.rennen).gestartet).toEqual({ [a.id('Mia')]: t('0:05') });
  });

  it('ohne Zeitpunkt gefragt, zählt jeder gespeicherte Start (Wertung, Sicherung, Export)', () => {
    const a = lauf();
    a.oeffnen();
    a.tipp('Mia', '0:10');
    expect(status(a.rennen).gestartet).toEqual({ [a.id('Mia')]: t('0:13') });
    expect(status(a.rennen).startet).toBeUndefined();
    expect(status(a.rennen).amStart).toEqual(['T2', 'T3', 'T4']);
  });
});

describe('Countdown beim Einzelstart von Hand: automatisch im Takt', () => {
  const auto = () => lauf('klassisch', { startAuto: true, startAbstandSek: 30 });

  it('ein Start von Hand zählt herunter; der nächste automatische Start folgt im Abstand auf das Startsignal', () => {
    const a = auto();
    a.oeffnen('0:00');
    a.run(naechsteAutomatik(a.rennen, t('0:00'))!); // Mia startet sofort mit dem Öffnen
    a.tipp('Lina', '0:10');
    expect(a.um('0:11')).toEqual({ amStart: ['Noah', 'Lina', 'Paul'], startet: ['Lina'], gestartet: ['Mia'] });
    expect(status(a.rennen).naechsterStartUm).toBe(t('0:43'));
    expect(naechsteAutomatik(a.rennen, t('0:42'))).toBeNull();
    expect(naechsteAutomatik(a.rennen, t('0:43'))).toMatchObject({ art: 'start', teilnehmer: a.id('Noah'), zeit: t('0:43') });
  });

  it('wer übersprungen wurde, behält während des Countdowns und nach dem Abbrechen den Platz am Ende', () => {
    const a = auto();
    a.oeffnen('0:00');
    a.run({ art: 'ueberspringen', teilnehmer: a.id('Mia'), zeit: t('0:00') });
    expect(a.um('0:01').amStart).toEqual(['Noah', 'Lina', 'Paul', 'Mia']);
    a.tipp('Mia', '0:02');
    expect(a.um('0:03')).toMatchObject({ amStart: ['Noah', 'Lina', 'Paul', 'Mia'], startet: ['Mia'] });
    a.tipp('Mia', '0:04'); // abgebrochen
    expect(a.um('0:05')).toMatchObject({ amStart: ['Noah', 'Lina', 'Paul', 'Mia'], startet: [] });
    // Ein zurückgenommener Start hält den Takt an: Der nächste Start kommt von Hand.
    expect(status(a.rennen).startAngehalten).toBe(true);
  });
});

describe('Countdown beim Einzelstart von Hand: Schätzlauf und Spendenlauf', () => {
  it('Schätzlauf: Die Zielzeit zählt ab dem Startsignal', () => {
    const a = lauf('schaetzlauf');
    a.oeffnen();
    a.tipp('Mia', '2:00');
    expect(a.um('2:02')).toMatchObject({ startet: ['Mia'], gestartet: [] });
    expect(a.tipp('Mia', '27:03')).toMatchObject({ ok: true, gesamt: 1500 });
  });

  it('Spendenlauf „Bis ich beende“: Die Runden zählen ab dem Startsignal', () => {
    const a = lauf('spendenlauf', { dauerSek: 0, rundenKm: 0.4 });
    a.oeffnen();
    a.tipp('Mia', '1:00');
    expect(a.tipp('Mia', '1:02')).toMatchObject({ ok: true, eintrag: { art: 'start-zurueck' } }); // Tipp im Countdown: abgebrochen
    a.tipp('Mia', '2:00');
    expect(a.tipp('Mia', '4:03')).toMatchObject({ ok: true, runde: 0, sek: 120 });
    expect(a.tipp('Mia', '6:13')).toMatchObject({ ok: true, runde: 1, sek: 130 });
  });
});

describe('Countdown beim Einzelstart von Hand: Stoppuhr „Einzeln“', () => {
  const uhr = () => lauf('stoppuhr', { rundenKm: 0 });

  it('jeder Versuch zählt herunter: Die Zeit läuft ab dem Startsignal', () => {
    const a = uhr();
    a.oeffnen();
    a.tipp('Mia', '0:10');
    expect(a.um('0:12')).toEqual({ amStart: FELD, startet: ['Mia'], gestartet: [] });
    expect(a.um('0:13')).toEqual({ amStart: ['Noah', 'Lina', 'Paul'], startet: [], gestartet: ['Mia'] });
    expect(a.tipp('Mia', '0:25')).toMatchObject({ ok: true, sek: 12 });
    // der nächste Versuch wieder mit Countdown
    a.tipp('Mia', '1:00');
    expect(a.tipp('Mia', '1:14')).toMatchObject({ ok: true, sek: 11 });
  });

  it('wer schon gelaufen ist, steht hinten in der Reihe – und bleibt dort, während der Countdown läuft und nach dem Abbrechen', () => {
    const a = uhr();
    a.oeffnen();
    a.tipp('Mia', '0:10');
    a.tipp('Mia', '0:25');
    expect(a.um('0:30').amStart).toEqual(['Noah', 'Lina', 'Paul', 'Mia']);
    a.tipp('Mia', '1:00');
    expect(a.um('1:01')).toMatchObject({ amStart: ['Noah', 'Lina', 'Paul', 'Mia'], startet: ['Mia'] });
    expect(a.tipp('Mia', '1:02').eintrag).toMatchObject({ art: 'start-zurueck' });
    expect(a.um('1:03')).toMatchObject({ amStart: ['Noah', 'Lina', 'Paul', 'Mia'], startet: [] });
    expect(a.zeile('Mia').runden).toBe(1);
  });

  it('Doppeltipp beim Stoppen: 5 Sekunden lang startet dieselbe Eingabe keinen neuen Versuch – gerechnet ab der Eingabe', () => {
    const a = uhr();
    a.oeffnen();
    a.tipp('Mia', '0:10');
    a.tipp('Mia', '0:25');
    // 2,5 Sekunden nach dem Stopp: Das Startsignal läge mehr als 5 Sekunden danach, die Eingabe aber nicht.
    expect(a.tipp('Mia', '0:27.5')).toMatchObject({ ok: false, grund: 'doppelt' });
    expect(a.um('0:28').startet).toEqual([]);
    expect(a.tipp('Mia', '0:30')).toMatchObject({ ok: true });
    expect(startzeitVon(a.rennen, a.id('Mia'))).toBe(t('0:33'));
  });

  it('kurzer Schutz nach dem Start: 2 Sekunden ab dem Startsignal zählt kein Stopp', () => {
    const a = uhr();
    a.oeffnen();
    a.tipp('Mia', '0:10');
    expect(a.tipp('Mia', '0:14.5')).toMatchObject({ ok: false, grund: 'doppelt' });
    expect(a.tipp('Mia', '0:15')).toMatchObject({ ok: true, sek: 2 });
  });

  it('Scan während des Countdowns: nichts wird gestoppt, der Start bleibt', () => {
    const a = uhr();
    a.oeffnen();
    a.tipp('Mia', '0:10', 'scan');
    expect(a.tipp('Mia', '0:12', 'scan')).toMatchObject({ ok: false, grund: 'wartet' });
    expect(a.tipp('Mia', '0:25', 'scan')).toMatchObject({ ok: true, sek: 12 });
  });

  it('Beenden während eines Countdowns: keine Zeit, kein laufender Versuch', () => {
    const a = uhr();
    a.oeffnen();
    a.tipp('Mia', '0:10');
    a.beenden('0:11');
    expect(a.zeile('Mia').runden).toBe(0);
    expect(status(a.rennen).gestartet).toEqual({});
  });

  it('Countdown ausgeschaltet: wie bisher sofort', () => {
    const a = uhr();
    a.oeffnen();
    a.sofort('Mia', '0:10');
    expect(a.um('0:10')).toMatchObject({ startet: [], gestartet: ['Mia'] });
    expect(a.sofort('Mia', '0:22')).toMatchObject({ ok: true, sek: 12 });
  });
});

/* ---------- Was die Ansichten dazu zeigen (app/src/app/startanzeige.ts, rennanzeige.ts, ergebnis.ts) ---------- */

function sicht(rennen: Rennen, jetzt: string): RennenSicht {
  const roh = { id: 'e', rennen, z: zustand(rennen), st: status(rennen), W: wertung(rennen), optionen: { ...STANDARD_OPTIONEN } } as unknown as RennenSicht;
  return mitStartCountdown(roh, t(jetzt));
}

describe('Countdown beim Einzelstart von Hand: Anzeige', () => {
  const person = (a: ReturnType<typeof lauf>, wer: string) => a.rennen.teilnehmer.find(p => p.name === wer)!;

  it('während des Countdowns steht die Person überall weiter am Start – Kachel, Leaderboard, Ziel-Leiste', () => {
    const a = lauf();
    a.oeffnen();
    a.sofort('Mia', '0:05');
    a.tipp('Noah', '0:10');
    const s = sicht(a.rennen, '0:11');
    expect(s.st.startet).toEqual({ [a.id('Noah')]: t('0:13') });
    expect(startetIn(s, a.id('Noah'))).toBe(true);
    expect(startetIn(s, a.id('Mia'))).toBe(false);
    expect(wartet(s, a.id('Noah'))).toBe(true);
    expect(kachelStand(s, person(a, 'Noah'))).toMatchObject({ art: 'wartet', text: 'am Start' });
    expect(kachelStand(s, person(a, 'Mia')).art).toBe('unterwegs');
    expect(wartetText(s, a.id('Noah'))).toBe('am Start');
    expect(zielLeiste(s).map(p => p.name)).toEqual(['Mia']);
  });

  it('ein Start im Countdown steht noch nicht in „Zuletzt“ – nach dem Startsignal schon', () => {
    const a = lauf();
    a.oeffnen();
    a.sofort('Mia', '0:05');
    a.tipp('Noah', '0:10');
    expect(startsZuletzt(sicht(a.rennen, '0:12')).map(x => x.name)).toEqual(['Mia']);
    expect(startsZuletzt(sicht(a.rennen, '0:13')).map(x => x.name)).toEqual(['Noah', 'Mia']);
  });

  it('mit dem Startsignal ist die Person unterwegs; ohne laufenden Countdown bleibt die Sicht dieselbe', () => {
    const a = lauf();
    a.oeffnen();
    a.tipp('Noah', '0:10');
    const s = sicht(a.rennen, '0:13');
    expect(s.st.startet).toBeUndefined();
    expect(wartet(s, a.id('Noah'))).toBe(false);
    expect(kachelStand(s, person(a, 'Noah')).art).toBe('unterwegs');
    const roh = { id: 'e', rennen: a.rennen, z: zustand(a.rennen), st: status(a.rennen), W: wertung(a.rennen), optionen: { ...STANDARD_OPTIONEN } } as unknown as RennenSicht;
    expect(mitStartCountdown(roh, t('0:13'))).toBe(roh);
  });

  it('Stoppuhr: Wer schon Zeiten hat, behält sie während des Countdowns auf der Kachel', () => {
    const a = lauf('stoppuhr', { rundenKm: 0 });
    a.oeffnen();
    a.sofort('Mia', '0:10');
    a.sofort('Mia', '0:22');
    a.tipp('Mia', '1:00');
    const s = sicht(a.rennen, '1:01');
    const k = kachelStand(s, person(a, 'Mia'));
    expect(k.art).toBe('wartet');
    expect(k.text).toContain('0:12');
    expect(kachelStand(sicht(a.rennen, '1:03'), person(a, 'Mia')).art).toBe('unterwegs');
  });
});
