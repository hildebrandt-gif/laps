/*
  Kleine Bausteine des App-Rahmens: Freischalt-Liste, Wege (Adressen der Ansichten), Dateinamen, QR-Inhalt.
*/
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, afterEach } from 'vitest';
import { dateiName } from '../../app/src/app/datei';
import { leseWeg, wegZu } from '../../app/src/app/weg';
import { istFrei, setzeFreischaltung } from '../../app/src/freischaltung';
import { leseScan, scanCodeFuer } from '../../app/src/rennlogik';
import { de } from '../../app/src/texte/de';

describe('Zentrale Freischalt-Liste', () => {
  afterEach(() => setzeFreischaltung({}, false));

  it('in der Beta ist alles frei – auch Funktionen, die niemand eingetragen hat', () => {
    expect(istFrei('event-anlegen')).toBe(true);
    expect(istFrei('irgendeine-spaetere-funktion')).toBe(true);
  });

  it('später genügt ein Eintrag an dieser einen Stelle, um eine Funktion an ein Paket zu binden', () => {
    setzeFreischaltung({ 'qr-kamera': 'bezahlt' }, false);
    expect(istFrei('qr-kamera')).toBe(false);
    expect(istFrei('event-anlegen')).toBe(true);
    setzeFreischaltung({ 'qr-kamera': 'bezahlt' }, true); // Paket gekauft
    expect(istFrei('qr-kamera')).toBe(true);
  });
});

describe('Wege zu den Ansichten', () => {
  it('ohne Angabe: Meine Events; Event und Bausteine haben eigene Adressen', () => {
    expect(leseWeg('')).toEqual({ seite: 'events' });
    expect(leseWeg('#/')).toEqual({ seite: 'events' });
    expect(leseWeg(wegZu.event('abc-123'))).toEqual({ seite: 'event', id: 'abc-123' });
    expect(leseWeg(wegZu.bausteine)).toEqual({ seite: 'bausteine' });
    expect(leseWeg('#/gibt-es-nicht')).toEqual({ seite: 'events' });
  });
});

describe('Dateien und QR-Inhalt', () => {
  it('Sicherungsdatei: Name ohne Sonderzeichen, mit Datum', () => {
    expect(dateiName(de.app.datei.sicherung, 'Lauftreff-Abend „Süd“ & Kids!', new Date(2027, 0, 16))).toBe('anyrace-sicherung-lauftreff-abend-sud-kids-2027-01-16.json');
    expect(dateiName(de.app.datei.sicherung, '!!!', new Date(2027, 0, 5))).toBe('anyrace-sicherung-event-2027-01-05.json');
  });

  it('QR-Inhalt einer Startnummer: AR + mindestens drei Ziffern, nur Buchstaben und Ziffern – und wieder lesbar', () => {
    expect(scanCodeFuer('16')).toBe('AR016');
    expect(scanCodeFuer('7')).toBe('AR007');
    expect(scanCodeFuer('1204')).toBe('AR1204');
    expect(scanCodeFuer('A7')).toBe(null);
    expect(leseScan(scanCodeFuer('16'))).toEqual({ art: 'startnummer', nummer: 16 });
    // Testcode aus dem Testlauf: eigener Code, nie eine Startnummer
    expect(leseScan('ARTEST')).toEqual({ art: 'test' });
    expect(leseScan('artest\n')).toEqual({ art: 'test' });
  });
});

describe('Zentrale Texte', () => {
  it('jedes Format hat Namen und Kurzregel; die Eigennamen stimmen', () => {
    expect(Object.keys(de.formate).sort()).toEqual(['klassisch', 'last-one-standing', 'pace-race', 'pace-up', 'schaetzlauf', 'spendenlauf', 'stoppuhr']);
    expect(de.formate.stoppuhr.name).toBe('Stoppuhr');
    expect([de.formate['pace-up'].name, de.formate.klassisch.name, de.formate['pace-race'].name, de.formate['last-one-standing'].name, de.formate.schaetzlauf.name, de.formate.spendenlauf.name]).toEqual(['Pace Up', 'Classic Race', 'Pace Race', 'Last One Standing', 'Schätzlauf', 'Spendenlauf']);
  });

  it('kein „iPad“ in nutzerseitigen Texten: Die App läuft auch auf Smartphone und Laptop, dort heißt es „Gerät“', () => {
    // einzige Ausnahme: Der Weg zur automatischen Sperre gilt nur dort und sagt das auch (Entscheidung vom 05.12.2026)
    const AUSNAHME = 'Auf iPad und iPhone:';
    const ordner = fileURLToPath(new URL('../../app/src/texte/', import.meta.url));
    const dateien = (readdirSync(ordner, { recursive: true }) as string[]).filter(d => d.endsWith('.ts'));
    expect(dateien.length).toBeGreaterThan(10);
    const fundstellen = dateien.flatMap(d => readFileSync(join(ordner, d), 'utf8').split('\n').map((zeile, i) => ({ zeile, ort: `${d}:${i + 1}` })).filter(z => /ipad/i.test(z.zeile.replace(AUSNAHME, ''))).map(z => z.ort));
    expect(fundstellen).toEqual([]);
    expect(de.assistent.testlauf.geraet.schritte[0]).toMatch(/^Auf iPad und iPhone: /);
    expect(de.assistent.testlauf.geraet.name).toBe('Gerät vorbereiten');
  });
});
