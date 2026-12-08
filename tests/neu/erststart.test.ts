/*
  Erster Start überarbeitet (Teilpaket 2.14; design/erststart/Erststart_Texte_und_Gestaltung.md, design/AENDERUNGEN.md,
  „Erster Start überarbeitet“): Die Texte stehen wörtlich wie in der Vorlage, der Beschreibungstext ist wortgleich mit
  der Webseite, und die fünf Vorschauen zeigen ein einziges Beispielrennen – dasselbe wie die Webseite („Lauftreff-Abend“,
  Pace Up, 3 Runden à 1 km). Was die Vorschauen an Zeiten, Plätzen und Strafen zeigen, wird hier mit der Rennlogik und
  mit den echten Druckdaten der App nachgerechnet.
*/
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { startnummern, urkunden } from '../../app/src/app/druck';
import type { RennenSicht } from '../../app/src/app/useRennen';
import { STANDARD_OPTIONEN } from '../../app/src/daten';
import type { EventDaten } from '../../app/src/daten';
import { standardRegeln, status, wertung, zustand } from '../../app/src/rennlogik';
import { de } from '../../app/src/texte/de';
import { DATUM, EVENT, LAEUFER, einlauf } from '../../e2e/webseite/beispielrennen';
import { dokument } from '../hilfen/html.js';
import { T0 } from '../hilfen/zeit.js';
import { openApp } from '../treiber/neu';

const lies = (...teile: string[]) => readFileSync(join(import.meta.dirname, '..', '..', ...teile), 'utf8');
const glatt = (text: string) => text.replace(/\s+/g, ' ').trim();
const mmss = (sek: number) => `${Math.floor(sek / 60)}:${String(sek % 60).padStart(2, '0')}`;
const zwei = (zahl: number) => String(zahl).padStart(2, '0');

const es = de.ersterStart;
const tt = es.tafeln;
const vorlage = lies('design/erststart/Erststart_Texte_und_Gestaltung.md');
const quelle = lies('app/src/texte/de/ersterStart.ts') + lies('app/src/ansichten/ErsterStart.tsx');

describe('Erster Start: die Texte der Vorlage', () => {
  it('der Beschreibungstext ist wortgleich mit dem Einstieg der Webseite', () => {
    const webseite = glatt(dokument(lies('webseite/index.html')).querySelector('.einstieg-erklaerung')!.textContent!);
    expect(es.text).toBe(webseite);
    expect(vorlage).toContain(es.text);
  });

  it('linker Bereich: Claim, Überschrift in zwei Zeilen, die beiden Knöpfe und die zwei Zeilen darunter', () => {
    expect(es.claim).toBe('Race day for everyone.');
    expect(es.titel).toEqual(['Euer Rennen', 'beginnt hier.']);
    expect(vorlage).toContain(`**${es.titel.join(' ')}**`);
    expect([es.proberennen, es.anlegen]).toEqual(['Proberennen starten', 'Event anlegen']);
    expect(es.beispiel).toBe('Im Proberennen sind sechs Beispielteilnehmer schon dabei.');
    expect(es.beta).toBe('Kostenlose Beta · Ohne Konto');
    for (const zeile of [es.proberennen, es.anlegen, es.beispiel, es.beta]) expect(vorlage).toContain(`**${zeile}**`);
    // die Liste mit drei Einrichtungsschritten gibt es nicht mehr
    expect(es).not.toHaveProperty('schritte');
  });

  it('„Ein Blick in die App“: fünf Vorschauen, Formate zuerst (AENDERUNGEN, „Nachtrag 08.12.“), jede mit Rubrik, Überschrift und Begleittext', () => {
    expect(tt.bereich).toBe('Ein Blick in die App');
    const folge = [tt.formate, tt.zeiten, tt.wertung, tt.startnummer, tt.urkunde];
    expect(folge.map(x => x.name)).toEqual(['Formate', 'Zeiten', 'Wertung', 'Startnummern', 'Urkunden']);
    expect(folge.map(x => [x.marke, x.titel, x.text])).toEqual([
      ['RENNFORMATE', 'Welches Rennen passt zu euch?', ''],
      ['ZEITERFASSUNG', 'Zeiten erfassen. Direkt am Ziel.', 'Erfasse Runden und Zieleinläufe per Antippen, Startnummer oder QR-Scan.'],
      ['WERTUNG', 'Den Rennstand im Blick.', 'AnyRace berechnet Zeiten, Runden und Platzierungen nach den Regeln eures Formats.'],
      ['STARTNUMMERN', 'Eure Namen. Eure Startnummern.', 'Drucke eure Startnummern mit Namen und QR-Code direkt aus der App.'],
      ['URKUNDEN', 'Ein Ergebnis zum Mitnehmen.', 'Drucke persönliche Urkunden mit den Ergebnissen eures Rennens.']
    ]);
    for (const x of folge) for (const text of [x.marke, x.titel, x.text].filter(Boolean)) expect(vorlage, text).toContain(`**${text}**`);
    expect(tt.zeiten.wege.join(' · ')).toBe('Antippen · Startnummer · QR-Scan');
    expect(tt.startnummer.angaben.join(' · ')).toBe('A5 oder A4 · QR-Code inklusive');
    for (const zeile of [tt.zeiten.wege.join(' · '), tt.startnummer.angaben.join(' · ')]) expect(vorlage).toContain(`**${zeile}**`);
    // in dieser Reihenfolge stehen sie auch in der Ansicht; die erste ist beim Öffnen gewählt
    const stellen = ['tt.formate,', 'tt.zeiten,', 'tt.wertung,', 'tt.startnummer,', 'tt.urkunde,'].map(x => quelle.indexOf('text: ' + x));
    expect(stellen.every(i => i > 0)).toBe(true);
    expect([...stellen].sort((a, b) => a - b)).toEqual(stellen);
  });

  it('Formate: nur die drei, die es gibt – mit den Texten der Vorlage; nichts Geplantes wird als verfügbar gezeigt', () => {
    expect(tt.formate.regeln).toEqual({
      klassisch: 'Eine feste Strecke, eine Rundenzahl oder möglichst viele Runden in einer vorgegebenen Zeit.',
      paceUp: 'Jede Runde schneller. Sonst kann eine Zeitstrafe dazukommen.',
      paceRace: 'Das Zeitlimit wird jede Runde kürzer. Wer es verpasst, scheidet aus.'
    });
    expect(tt.formate.abschluss).toBe('Alle drei Formate kannst du im Proberennen ausprobieren.');
    for (const text of [...Object.values(tt.formate.regeln), `**${tt.formate.abschluss}**`]) expect(vorlage).toContain(text);
    // die geplanten Formate stehen nur in der einen Zeile „Bald dabei“ (AENDERUNGEN, „Nachtrag 08.12. (geplante Formate)“),
    // nirgends sonst – und die Freie Zeitmessung wird nicht genannt (Name offen)
    expect(tt.formate.bald).toBe('Bald dabei: Last One Standing, Schätzlauf, Spendenlauf.');
    const ohneZeile = quelle.replace(/^.*bald: '.*$/m, '').replace(/^\s*\/\/.*$/gm, '');
    expect(ohneZeile).not.toMatch(/last-one-standing|Last One Standing|Schätzlauf|schaetzlauf|Spendenlauf|spendenlauf/);
    expect(quelle).not.toMatch(/Freie Zeitmessung/);
    expect(quelle).not.toMatch(/Klassische[sn]? Rennen/);
  });

  it('Hinweise darunter: „Auch ohne Netz startklar.“ mit den drei echten Zuständen, „Auf diesem Gerät gespeichert.“ mit „Sicherung laden“', () => {
    expect(es.offline.titel).toBe('Auch ohne Netz startklar.');
    expect(es.offline.text).toBe('Öffne die App vor eurem Rennen mit Internet. Sobald „Offline bereit“ erscheint, funktionieren Zeiterfassung und Auswertung auch ohne Netz.');
    expect(es.offline.home).toBe('Auf dem Home-Bildschirm ist AnyRace schneller zur Hand.');
    expect(Object.keys(es.offline.stand)).toEqual(['bereit', 'vorbereitung', 'fehler']);
    expect(es.speicher.titel).toBe('Auf diesem Gerät gespeichert.');
    expect(es.speicher.text).toBe('Deine Eingaben werden automatisch im Browser gespeichert. Für eine zusätzliche Kopie nutze „Sicherung speichern“ in der App.');
    expect(es.speicher.sicherungLaden).toBe('Sicherung laden');
    for (const text of [es.offline.titel, es.offline.text, es.offline.home, es.speicher.titel, es.speicher.text, es.speicher.sicherungLaden]) expect(vorlage, text).toContain(`**${text}**`);
    // „Sicherung speichern“ heißt in der App wirklich so
    expect(de.appEinstellungen.daten.sichern.name).toBe('Sicherung speichern');
  });

  it('keine Versprechen, die die Vorlage ausschließt', () => {
    const texte = JSON.stringify(es);
    expect(texte).not.toMatch(/60 Sekunden|unbegrenzt|vollautomatisch|Auf jedem Drucker|Live/i);
  });
});

describe('Die Vorschauen zeigen ein Rennen: „Lauftreff-Abend“, Pace Up, 3 Runden à 1 km – wie die Webseite', () => {
  const app = openApp().setup({ mode: 'pizza', laps: 3, distanceKm: 1, participants: LAEUFER.map(l => ({ name: l.name, bib: l.nummer })), scansperre: false, nachfrage: false });
  const runde = (r: 0 | 1 | 2, namen = LAEUFER.map(l => l.name)) =>
    app.round(T0 + r * 20 * 60_000, Object.fromEntries(LAEUFER.filter(l => namen.includes(l.name)).map(l => [l.name, mmss(l.runden[r])])));
  runde(0); runde(1); runde(2);
  const stand = app.standings().by as Record<string, { rank: number; total: number; penalty: number }>;
  const event = { id: 'e', name: EVENT, datum: DATUM.slice(0, 10), ort: '', erstelltAm: 0, geaendertAm: 0 };
  const sicht = { id: 'e', rennen: app.rennen, z: zustand(app.rennen), st: status(app.rennen), W: wertung(app.rennen), optionen: STANDARD_OPTIONEN, daten: { event } } as unknown as RennenSicht;

  it('überall dieselben sechs Personen mit denselben Startnummern', () => {
    const erwartet = LAEUFER.map(l => `${zwei(l.nummer)} ${l.name}`).sort();
    expect(tt.zeiten.kacheln.map(k => `${k.nummer} ${k.name}`).sort()).toEqual(erwartet);
    expect(tt.wertung.zeilen.map(z => `${z.nummer} ${z.name}`).sort()).toEqual(erwartet);
    // Race Control ordnet nach Startnummer
    expect(tt.zeiten.kacheln.map(k => Number(k.nummer))).toEqual(LAEUFER.map(l => l.nummer).sort((a, b) => a - b));
  });

  it('Zeiten: Runde 3 läuft, die ersten zwei sind im Ziel – die Uhr zeigt die Zeit des zweiten Einlaufs', () => {
    const [erster, zweiter] = einlauf(2);
    const mitNull = (sek: number) => `${zwei(Math.floor(sek / 60))}:${zwei(sek % 60)}`;
    expect(tt.zeiten.kacheln.filter(k => k.zeit).map(k => `${k.name} ${k.zeit}`).sort()).toEqual([`${erster!.name} ${mitNull(erster!.sek)}`, `${zweiter!.name} ${mitNull(zweiter!.sek)}`].sort());
    expect(tt.zeiten.zeit).toBe(mitNull(zweiter!.sek));
    expect(tt.zeiten.runde('Pace Up')).toBe('Pace Up · Runde 3 von 3');
    expect(tt.zeiten.imZiel).toBe('2 von 6 im Ziel');
  });

  it('Wertung: „Stand nach Runde 3“ mit den Plätzen, Rundenzeiten, Strafen und Gesamtzeiten der Rennlogik', () => {
    expect(tt.wertung.stand('Pace Up')).toBe('Pace Up · Stand nach Runde 3');
    const nachPlatz = Object.entries(stand).sort((a, b) => a[1].rank - b[1].rank);
    expect(nachPlatz.map(([, z]) => z.rank)).toEqual([1, 2, 3, 4, 5, 6]); // keine geteilten Plätze
    expect(tt.wertung.zeilen.map(z => ({ name: z.name, runden: [...z.runden], strafe: z.strafe, gesamt: z.gesamt }))).toEqual(nachPlatz.map(([name, z]) => ({
      name,
      runden: LAEUFER.find(l => l.name === name)!.runden.map(mmss),
      strafe: z.penalty ? '+' + mmss(z.penalty) : '',
      gesamt: mmss(z.total)
    })));
    // dieselben Gesamtzeiten wie auf der Webseite
    expect(Object.fromEntries(tt.wertung.zeilen.map(z => [z.name, z.gesamt]))).toEqual(Object.fromEntries(LAEUFER.map(l => [l.name, l.gesamt])));
    // grün ist in der Vorschau jede Runde, die schneller war als die davor; rot nur die eine mit Strafe
    for (const l of LAEUFER) expect(l.runden[1] < l.runden[0] && (l.runden[2] < l.runden[1]) === !stand[l.name]!.penalty, l.name).toBe(true);
  });

  it('Startnummer: Lena mit der 06 – Kopf, Fußzeile und QR-Code wie auf dem echten Ausdruck', () => {
    const lena = LAEUFER.find(l => l.name === 'Lena')!;
    const daten = {
      event, lauf: { id: 'l', eventId: 'e', regeln: { ...standardRegeln('pace-up'), runden: 3, rundenKm: 1 } }, personen: [], protokoll: [],
      teilnahmen: [{ id: 't', eventId: 'e', laufId: 'l', personId: 'p', vorname: lena.name, nachname: '', startnummer: String(lena.nummer), kind: false, reihenfolge: 0 }]
    } as unknown as EventDaten;
    const { kopf, liste } = startnummern(daten);
    const s = tt.startnummer;
    expect({ event: s.event, datum: s.datum, fuss: s.fuss(de.formate[kopf.format].name) }).toEqual({ event: kopf.event, datum: kopf.datum, fuss: kopf.fuss });
    expect(kopf.format).toBe('pace-up');
    expect({ nummer: s.nummer, name: s.person }).toEqual({ nummer: liste[0]!.nummer, name: liste[0]!.name });
    expect(liste[0]!.code).toBe('AR006'); // die Ansicht erzeugt den Code mit derselben Funktion (scanCodeFuer)
    expect(quelle).toContain('scanCodeFuer(s.nummer)');
  });

  it('Urkunde: Andi, Platz 1, drei Runden – Wort für Wort die Angaben, die die App für dieses Rennen druckt', () => {
    const { kopf, liste } = urkunden(sicht, false);
    const andi = liste.find(x => x.name === 'Andi')!;
    const u = tt.urkunde;
    expect({ event: u.event, fuss: u.fuss }).toEqual({ event: kopf.event, fuss: kopf.fuss });
    expect(kopf.format).toBe('pace-up');
    expect(u.person).toBe(andi.name);
    expect(u.zeile('Pace Up')).toBe(andi.unter);
    expect({ platz: u.platz, wertung: u.wertung }).toEqual({ platz: andi.platz!.zahl + '.', wertung: andi.platz!.wertung.toUpperCase() });
    expect(u.rundenTitel).toBe(de.druck.urkunden.deineRunden(3).toUpperCase());
    expect(u.schnellste).toBe(de.druck.urkunden.schnellste);
    expect(u.runden.map(r => ({ runde: r.runde, zeit: r.zeit, anteil: r.anteil, beste: r.beste }))).toEqual(andi.runden.map(r => ({ runde: 'R' + r.nr, zeit: r.zeit, anteil: Math.round(r.anteil * 100), beste: r.schnellste })));
    expect(u.werte.map(w => ({ titel: w.titel, wert: w.wert, unter: w.zusatz }))).toEqual(andi.werte.map(w => ({ ...w, titel: w.titel.toUpperCase() })));
    expect(andi.zusatz).toEqual([]); // keine weitere Auszeichnung, die in der Vorschau fehlen würde
  });
});
