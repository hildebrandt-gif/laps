/*
  Umbenennung von LAPS in AnyRace (design/AENDERUNGEN.md, „Umbenennung in AnyRace (Teilpaket 2.10)“):
  Der Name steht an einer Stelle · neue QR-Codes, alte werden weiter gelesen · gespeicherte Daten bleiben, wie sie sind.

  tests/daten/stand-vor-umbenennung.json ist der Stand eines Geräts VOR der Umbenennung: vier Events, in der gebauten
  App im Browser angelegt und gefahren, die Browser-Datenbank ausgelesen; dazu, was der Code von damals daraus las
  (Übersicht, Wertung) und seine Sicherungsdateien. Erfundene Namen.
*/
import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { dateiName } from '../../app/src/app/datei';
import { alsRennen, leseSicherung, leseSicherungen, oeffneSpeicher } from '../../app/src/daten';
import type { EventDaten, Sicherung } from '../../app/src/daten';
import { leseScan, scanCodeFuer, status, TESTCODE, wertung } from '../../app/src/rennlogik';
import { de } from '../../app/src/texte/de';
import { APP_NAME, CLAIM } from '../../app/src/texte/name';

const pfad = (p: string) => fileURLToPath(new URL('../../' + p, import.meta.url));
const lies = (p: string) => readFileSync(pfad(p), 'utf8');
const dateien = (ordner: string, endung: RegExp) => (readdirSync(pfad(ordner), { recursive: true }) as string[]).filter(d => endung.test(d)).map(d => join(ordner, d));
/** wie es in einer Datei steht: ohne „undefined“ */
const alsDatei = <T>(d: T): T => JSON.parse(JSON.stringify(d)) as T;

interface Stand {
  datenbank: { name: string; version: number; speicher: Record<string, { schluessel: IDBValidKey[]; werte: unknown[] }> };
  offlineAblage: string[];
  gelesen: { uebersicht: { event: { id: string; name: string } }[]; events: Record<string, { daten: EventDaten; status: unknown; wertung: unknown }> };
  sicherung: Sicherung;
  sicherungAlle: { art: string; events: Sicherung[] };
}
const stand = JSON.parse(lies('tests/daten/stand-vor-umbenennung.json')) as Stand;

/** Legt die Browser-Datenbank so an, wie sie vor der Umbenennung auf dem Gerät lag. */
async function geraetVonFrueher(name: string) {
  const db = await openDB(name, stand.datenbank.version, {
    upgrade(d) {
      d.createObjectStore('events', { keyPath: 'id' });
      d.createObjectStore('laeufe', { keyPath: 'id' }).createIndex('eventId', 'eventId');
      d.createObjectStore('personen', { keyPath: 'id' });
      const t = d.createObjectStore('teilnahmen', { keyPath: 'id' });
      t.createIndex('eventId', 'eventId');
      t.createIndex('personId', 'personId');
      d.createObjectStore('protokoll', { keyPath: 'id' }).createIndex('laufId', 'laufId');
      d.createObjectStore('einstellungen');
    }
  });
  for (const [speicher, s] of Object.entries(stand.datenbank.speicher)) {
    const tx = db.transaction(speicher, 'readwrite');
    for (let i = 0; i < s.werte.length; i++) await (tx.store.keyPath ? tx.store.put(s.werte[i]) : tx.store.put(s.werte[i], s.schluessel[i]));
    await tx.done;
  }
  db.close();
}

describe('Der Name steht an einer Stelle', () => {
  it('die App heißt AnyRace; alle Texte lesen den Namen aus src/texte/name.ts', () => {
    expect(APP_NAME).toBe('AnyRace');
    expect(de.app.name).toBe('AnyRace');
    expect(de.app.update.text).toBe('Eine neue Version von AnyRace ist bereit.');
    expect(de.appEinstellungen.beta.betreff('1.0', '06.12.2026')).toBe('AnyRace Beta – Feedback (1.0, Stand 06.12.2026)');
    expect(de.druck.urkunden.vorlage).toBe('AnyRace');
    expect(de.ergebnis.bild.fuss).toBe('Zeitmessung mit AnyRace');
    // „AnyRace“ steht ausgeschrieben nur in name.ts
    const mitNamen = dateien('app/src', /\.(ts|tsx|css)$/).filter(d => /AnyRace['"`]/.test(lies(d).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')));
    expect(mitNamen).toEqual([join('app/src', 'texte', 'name.ts')]);
  });

  it('kein „LAPS“ mehr in einem nutzerseitigen Text – und kein Zusatz „by THISDAY“', () => {
    const texte = dateien('app/src/texte', /\.ts$/);
    expect(texte.length).toBeGreaterThan(10);
    // einzige Ausnahme: die Kontaktadresse in Impressum und Datenschutzerklärung (freigegebene Texte, Teilpaket 2.11)
    const fundstellen = texte.flatMap(d => lies(d).split('\n').map((zeile, i) => ({ zeile, ort: `${d}:${i + 1}` })).filter(z => /laps|thisday/i.test(z.zeile.replaceAll('team@thisdaylab.com', ''))).map(z => z.ort));
    expect(fundstellen).toEqual([]);
  });

  it('auch außerhalb der Texte zeigt die App nirgends „LAPS“: Code, Seitentitel, Manifest', () => {
    // einzige Ausnahme: die alten QR-Codes, die weiter gelesen werden
    const ausnahme = join('app/src', 'rennlogik', 'scan.ts');
    const fundstellen = dateien('app/src', /\.(ts|tsx|css)$/).filter(d => d !== ausnahme && /LAPS/.test(lies(d)));
    expect(fundstellen).toEqual([]);
    expect(lies('app/index.html')).not.toMatch(/laps/i);
    expect(lies('app/index.html').match(/%APP_NAME%/g)).toHaveLength(2); // Seitentitel und Name auf dem Home-Bildschirm (iOS)
    expect(lies('vite.config.ts')).toMatch(/name: APP_NAME,\s+short_name: APP_NAME,/);
  });

  it('der Claim steht genau an einer Stelle: beim ersten Start', () => {
    expect(CLAIM).toBe('Race day for everyone.');
    expect(de.ersterStart.claim).toBe(CLAIM);
    const stellen = dateien('app/src', /\.(ts|tsx)$/).filter(d => /\bCLAIM\b|\.claim\b|for everyone/.test(lies(d)));
    expect(stellen.sort()).toEqual([join('app/src', 'ansichten', 'ErsterStart.tsx'), join('app/src', 'texte', 'de', 'ersterStart.ts'), join('app/src', 'texte', 'name.ts')].sort());
  });

  it('das Logo ist eingebunden, nicht nachgesetzt: Die Dateien der App sind die aus design/logo', () => {
    for (const d of ['anyrace-logo-negativ.svg', 'anyrace-logo-positiv.svg', 'anyrace-zeichen-negativ.svg', 'anyrace-zeichen-positiv.svg', 'anyrace-logo-einfarbig-hell.svg', 'anyrace-logo-einfarbig-dunkel.svg'])
      expect(readFileSync(pfad('app/src/design/logo/' + d)).equals(readFileSync(pfad('design/logo/' + d))), d).toBe(true);
    for (const [app, vorlage] of [['favicon.svg', 'favicon.svg'], ['icon-192.png', 'icon-192.png'], ['icon-512.png', 'icon-512.png'], ['apple-touch-icon.png', 'apple-touch-icon-180.png']] as const)
      expect(readFileSync(pfad('app/public/' + app)).equals(readFileSync(pfad('design/logo/' + vorlage))), app).toBe(true);
  });

  it('keine feste Adresse: Die App läuft unter jeder Adresse, unter der sie liegt', () => {
    const quellen = [...dateien('app/src', /\.(ts|tsx|css)$/), 'app/index.html', 'app/vercel.json', 'vite.config.ts'];
    // einzige Ausnahme: Die Datenschutzerklärung nennt, wofür sie gilt („die Webseite anyrace.app und … die App unter
    // go.anyrace.app“) – freigegebener Text, kein Link und keine Adresse, die die App aufruft (Teilpaket 2.11).
    const geltung = 'gilt für die Webseite anyrace.app und die kostenlose Beta der App unter go.anyrace.app';
    expect(lies('app/src/texte/de/rechtliches.ts').split(geltung)).toHaveLength(2);
    expect(quellen.filter(d => /vercel\.app|anyrace\.app/i.test(lies(d).replace(geltung, '')))).toEqual([]);
    expect(lies('vite.config.ts')).toMatch(/start_url: '\.\/',\s+scope: '\.\/',/);
  });
});

describe('QR-Codes: neu AR016 und ARTEST, alle bisherigen werden weiter gelesen', () => {
  it('neue Startnummern tragen AR + Nummer – nur Buchstaben und Ziffern', () => {
    expect(scanCodeFuer('16')).toBe('AR016');
    expect(scanCodeFuer('7')).toBe('AR007');
    expect(scanCodeFuer('1204')).toBe('AR1204');
    for (const n of ['1', '16', '250', '1204']) {
      expect(scanCodeFuer(n)).toMatch(/^[A-Z0-9]+$/);
      expect(leseScan(scanCodeFuer(n))).toEqual({ art: 'startnummer', nummer: Number(n) });
    }
    expect(TESTCODE).toBe('ARTEST');
    expect(leseScan('ARTEST')).toEqual({ art: 'test' });
  });

  it('gedruckte Startnummern von vor der Umbenennung gelten weiter: LAPS016, LAPSTEST', () => {
    expect(leseScan('LAPS016')).toEqual({ art: 'startnummer', nummer: 16 });
    expect(leseScan('LAPS007')).toEqual({ art: 'startnummer', nummer: 7 });
    expect(leseScan('LAPS1204')).toEqual({ art: 'startnummer', nummer: 1204 });
    expect(leseScan('LAPSTEST')).toEqual({ art: 'test' });
  });

  it('die Codes aus App 2.1 gelten weiter: PP07, PAP003, PPSTART', () => {
    expect(leseScan('PP07')).toEqual({ art: 'startnummer', nummer: 7 });
    expect(leseScan('PAP003')).toEqual({ art: 'alte-kennung', kennung: 'PAP003' });
    expect(leseScan('PPSTART')).toEqual({ art: 'start' });
  });

  it('alt und neu führen zur selben Startnummer; Schreibweise und Sonderzeichen des Scanners stören nicht', () => {
    for (const code of ['AR016', 'LAPS016', 'PP16', 'ar016', ' AR-016\n', 'laps:016', 'Ar 016'])
      expect(leseScan(code), code).toEqual({ art: 'startnummer', nummer: 16 });
    for (const code of ['artest', 'LapsTest\r\n']) expect(leseScan(code), code).toEqual({ art: 'test' });
    // kein Code der App: wird nicht als Startnummer gelesen
    for (const code of ['AR', 'ARX16', 'AR12345', 'RA016', '016', 'https://example.org/AR016']) expect(leseScan(code), code).toBeNull();
  });
});

describe('Gespeicherte Daten: Nach dem Update ist alles unverändert da', () => {
  it('der Stand von vorher lag in der Datenbank „laps“ – die App öffnet weiter genau diese', async () => {
    expect(stand.datenbank.name).toBe('laps');
    expect(Object.keys(stand.datenbank.speicher).sort()).toEqual(['einstellungen', 'events', 'laeufe', 'personen', 'protokoll', 'teilnahmen']);
    await geraetVonFrueher('laps');
    const sp = await oeffneSpeicher(); // ohne Namen: so öffnet die App ihren Speicher
    try {
      // „Meine Events“ zeigt dieselben vier Events mit demselben Stand
      const uebersicht = await sp.uebersicht();
      expect(uebersicht.map(u => [u.event.name, u.format, u.teilnehmer, u.stand])).toEqual([
        ['Lauftreff-Abend', 'pace-up', 3, 'laeuft'],
        ['Sommerfest', 'klassisch', 2, 'startbereit'],
        ['Limit-Lauf', 'pace-race', 3, 'abgeschlossen'],
        ['Stadtlauf', 'klassisch', 4, 'abgeschlossen']
      ]);
      expect(alsDatei(uebersicht)).toEqual(stand.gelesen.uebersicht);
      // jedes Event: dieselben Daten, derselbe Stand des Rennens, dieselbe Wertung – bis zur letzten Sekunde
      for (const [name, vorher] of Object.entries(stand.gelesen.events)) {
        const id = uebersicht.find(u => u.event.name === name)!.event.id;
        const g = await sp.laden(id);
        if (!g.ok) throw new Error(`${name}: ${g.befunde.join()}`);
        expect(alsDatei(g.daten), name).toEqual(vorher.daten);
        const rennen = alsRennen(g.daten);
        expect(alsDatei(status(rennen)), name).toEqual(vorher.status);
        expect(alsDatei(wertung(rennen)), name).toEqual(vorher.wertung);
      }
      // die Einstellungen des Geräts
      expect(await sp.einstellung('thema', 'dunkel')).toBe('sonne');
      expect(await sp.einstellung('eingabeSeite', 'rechts')).toBe('links');
      // eine Sicherung von heute sieht aus wie eine von damals: Beide Richtungen bleiben lesbar
      const stadtlauf = uebersicht.find(u => u.event.name === 'Stadtlauf')!.event.id;
      expect(alsDatei(await sp.sicherung(stadtlauf, stand.sicherung.erstelltAm))).toEqual(stand.sicherung);
    } finally { sp.schliessen(); }
    // es ist bei der einen Datenbank geblieben, nichts wurde umbenannt oder daneben angelegt
    expect((await indexedDB.databases()).map(d => d.name)).toEqual(['laps']);
  });

  it('nichts am Stand von vorher wird beim Öffnen verändert', async () => {
    const db = await openDB('laps');
    try {
      for (const [speicher, s] of Object.entries(stand.datenbank.speicher)) {
        expect(await db.getAll(speicher), speicher).toEqual(s.werte);
        expect(await db.getAllKeys(speicher), speicher).toEqual(s.schluessel);
      }
      expect(db.version).toBe(stand.datenbank.version);
    } finally { db.close(); }
  });

  it('eine Sicherungsdatei von vorher („laps-sicherung-…“) lässt sich laden, einzeln und als „Alle Events“', async () => {
    expect(stand.sicherung.art).toBe('laps-sicherung');
    const gelesen = leseSicherung(JSON.stringify(stand.sicherung));
    if (!gelesen.ok) throw new Error(gelesen.befunde.join());
    const alle = leseSicherungen(JSON.stringify(stand.sicherungAlle));
    if (!alle.ok) throw new Error(alle.befunde.join());
    expect(alle.sicherungen.map(s => s.event.name).sort()).toEqual(['Lauftreff-Abend', 'Limit-Lauf', 'Sommerfest', 'Stadtlauf']);

    const sp = await oeffneSpeicher('anderes-geraet');
    try {
      const id = await sp.sicherungLaden(gelesen.sicherung);
      const g = await sp.laden(id);
      if (!g.ok) throw new Error(g.befunde.join());
      expect(alsDatei(wertung(alsRennen(g.daten)))).toEqual(stand.gelesen.events['Stadtlauf']!.wertung);
      for (const s of alle.sicherungen.filter(s => s.event.id !== id)) await sp.sicherungLaden(s);
      expect((await sp.uebersicht()).map(u => u.event.name).sort()).toEqual(['Lauftreff-Abend', 'Limit-Lauf', 'Sommerfest', 'Stadtlauf']);
    } finally { sp.schliessen(); }
  });

  it('neue Sicherungs- und Exportdateien heißen „anyrace-…“', () => {
    expect(dateiName(de.app.datei.sicherung, 'Stadtlauf', new Date(2027, 0, 16))).toBe('anyrace-sicherung-stadtlauf-2027-01-16.json');
    expect(dateiName(de.app.datei.rohdaten, 'event', new Date(2027, 0, 16))).toBe('anyrace-rohdaten-event-2027-01-16.json');
    expect([de.appEinstellungen.daten.datei, de.ergebnis.bild.datei, de.druck.urkunden.dateiEine, de.druck.urkunden.dateiAlle]).toEqual(['anyrace-sicherung-alle', 'anyrace-ergebnis', 'anyrace-urkunde', 'anyrace-urkunden']);
  });
});

/*
  Format heißt „Classic Race“ (Teilpaket 2.13, design/AENDERUNGEN.md, „Format heißt Classic Race“): Nur der angezeigte
  Name ändert sich. Regeln, interne Kennung (`klassisch`) und gespeicherte Events bleiben, wie sie sind.
*/
describe('Das Format heißt „Classic Race“', () => {
  it('der angezeigte Name ist „Classic Race“ – passend zu Pace Up und Pace Race; die Erklärung dazu bleibt deutsch', () => {
    expect([de.formate.klassisch.name, de.formate['pace-up'].name, de.formate['pace-race'].name]).toEqual(['Classic Race', 'Pace Up', 'Pace Race']);
    // wo der Name allein nicht reicht, steht eine deutsche Zeile darunter: Kachel im Assistenten, erster Start
    expect(de.formate.klassisch.regel).toBe('Startschuss, laufen – wer zuerst im Ziel ist, gewinnt.');
    expect(de.ersterStart.tafeln.formate.regeln.klassisch).toBe('Wer zuerst im Ziel ist, gewinnt.');
    expect(de.ersterStart.schritte[0]!.text).toBe('vom Classic Race bis Pace Up');
  });

  it('kein „Klassisches Rennen“ mehr: weder in den Texten noch sonst im Code der App, im Seitentitel oder im Manifest', () => {
    const quellen = [...dateien('app/src', /\.(ts|tsx|css|svg)$/), 'app/index.html', 'vite.config.ts'];
    const fundstellen = quellen.flatMap(d => lies(d).split('\n').map((zeile, i) => ({ zeile, ort: `${d}:${i + 1}` })).filter(z => /klassische[snrm]?\s+rennen/i.test(z.zeile)).map(z => z.ort));
    expect(fundstellen).toEqual([]);
    // kein Text hängt eine deutsche Endung an den Namen („des Classic Races“)
    expect(dateien('app/src/texte', /\.ts$/).filter(d => /Classic Race[sn]\b|Classic-Race/.test(lies(d)))).toEqual([]);
  });

  it('gespeicherte Daten bleiben unverändert: Die Kennung ist weiter „klassisch“, Events von vorher zeigen „Classic Race“', async () => {
    expect(Object.keys(de.formate)).toContain('klassisch');
    // der Datenbestand von vor den Umbenennungen: dieselben Events, dieselbe Kennung – nur der Name dazu ist neu
    await geraetVonFrueher('laps');
    const sp = await oeffneSpeicher();
    try {
      const uebersicht = await sp.uebersicht();
      expect(uebersicht.map(u => [u.event.name, u.format, de.formate[u.format].name])).toEqual([
        ['Lauftreff-Abend', 'pace-up', 'Pace Up'],
        ['Sommerfest', 'klassisch', 'Classic Race'],
        ['Limit-Lauf', 'pace-race', 'Pace Race'],
        ['Stadtlauf', 'klassisch', 'Classic Race']
      ]);
      const stadtlauf = uebersicht.find(u => u.event.name === 'Stadtlauf')!.event.id;
      const g = await sp.laden(stadtlauf);
      if (!g.ok) throw new Error(g.befunde.join());
      expect(g.daten.lauf.regeln.format).toBe('klassisch');
      expect(alsDatei(g.daten)).toEqual(stand.gelesen.events.Stadtlauf!.daten); // nichts wurde umgeschrieben
      // eine Sicherung von heute trägt weiter die Kennung, nicht den Namen
      expect(JSON.stringify(await sp.sicherung(stadtlauf))).not.toContain('Classic Race');
    } finally { sp.schliessen(); }
  });
});
