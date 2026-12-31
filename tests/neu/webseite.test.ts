/*
  Webseite anyrace.app (design/AENDERUNGEN.md, „Webseite für die Beta (Teilpaket 2.12)“), Ordner webseite/:
  – Das Beispielrennen der Bilder geht nach den Regeln von Pace Up auf (dieselbe Rennlogik wie in der App).
  – Die Texte der Startseite sind wörtlich die aus design/webseite/Webseitenkonzept_und_Texte.md (Abschnitte 3 bis 8),
    und es steht nichts Erfundenes daneben.
  – /impressum und /datenschutz tragen wörtlich die freigegebenen Texte aus design/rechtstexte/.
  – Die Seite lädt nichts von fremden Adressen: keine fremde Adresse in irgendeiner Datei, Schriften liegen bei.
  Im Browser prüft dasselbe e2e/webseite/seite.spec.ts.
*/
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { openApp } from '../treiber/neu';
import { dokument } from '../hilfen/html.js';
import { T0 } from '../hilfen/zeit.js';
import { LAEUFER } from '../../e2e/webseite/beispielrennen';
import { SCHRIFTEN, dateien } from '../../scripts/webseite.mjs';

const pfad = (...teile: string[]) => join(import.meta.dirname, '..', '..', ...teile);
const lies = (...teile: string[]) => readFileSync(pfad(...teile), 'utf8');
const glatt = (text: string) => text.replace(/\s+/g, ' ').trim();
const mmss = (sek: number) => `${Math.floor(sek / 60)}:${String(sek % 60).padStart(2, '0')}`;

const seite = lies('webseite/index.html');
const dom = dokument(seite);

describe('Das Beispielrennen der Bilder: „Lauftreff-Abend“, Pace Up, 3 Runden', () => {
  const app = openApp().setup({ mode: 'pizza', laps: 3, participants: LAEUFER.map(l => ({ name: l.name, bib: l.nummer })), scansperre: false, nachfrage: false });
  const runde = (r: 0 | 1 | 2) => app.round(T0 + r * 20 * 60_000, Object.fromEntries(LAEUFER.map(l => [l.name, mmss(l.runden[r])])));
  runde(0); runde(1);
  const nachZwei = app.standings().by as Record<string, { rank: number; total: number; penalty: number }>;
  const standNachZwei = Object.fromEntries(Object.entries(nachZwei).map(([name, z]) => [name, { rank: z.rank, total: z.total }]));
  runde(2);
  const stand = app.standings().by as Record<string, { rank: number; total: number; penalty: number }>;

  it('Gesamtzeiten und Plätze nach Runde 3 sind die vorgegebenen', () => {
    const erwartet = { Andi: '12:51', Michi: '13:20', Lena: '13:44', Stefan: '14:02', Clara: '14:31', Kai: '14:58' };
    expect(Object.fromEntries(LAEUFER.map(l => [l.name, l.gesamt]))).toEqual(erwartet);
    expect(Object.fromEntries(Object.entries(stand).map(([name, z]) => [name, mmss(z.total)]))).toEqual(erwartet);
    expect(Object.entries(stand).sort((a, b) => a[1].rank - b[1].rank).map(([name]) => name)).toEqual(['Andi', 'Michi', 'Lena', 'Stefan', 'Clara', 'Kai']);
  });

  it('Andi läuft 4:26, 4:13 und 4:12; nur Clara bekommt eine Strafe (0:07, in Runde 3 langsamer als in Runde 2)', () => {
    expect(LAEUFER.find(l => l.name === 'Andi')!.runden.map(mmss)).toEqual(['4:26', '4:13', '4:12']);
    expect(Object.fromEntries(Object.entries(stand).map(([name, z]) => [name, z.penalty]))).toEqual({ Andi: 0, Michi: 0, Lena: 0, Stefan: 0, Clara: 7, Kai: 0 });
  });

  it('die Bildbeschreibungen der Seite nennen dieselben Zeiten wie die Wertung', () => {
    const alt = (datei: string) => dom.querySelector(`img[src="bilder/${datei}"]`)!.getAttribute('alt')!;
    for (const l of LAEUFER) expect(alt('endstand.webp')).toContain(`${l.name} ${l.gesamt}`);
    for (const name of ['Andi', 'Michi', 'Lena']) expect(alt('wertung.webp')).toContain(`${name} ${mmss(standNachZwei[name]!.total)}`);
    expect(Object.entries(standNachZwei).filter(([, z]) => z.rank <= 3).map(([name]) => name).sort()).toEqual(['Andi', 'Lena', 'Michi']);
    expect(alt('urkunde.webp')).toContain('Andi');
    expect(alt('urkunde.webp')).toContain('12:51');
    // die Balken bei „Pace Up“ zeigen Andis Rundenzeiten
    expect([...dom.querySelectorAll('.format-paceup .wert')].map(e => e.textContent)).toEqual(['04:26', '04:13', '04:12']);
  });
});

/*
  Die öffentlichen Texte des Konzepts, Abschnitte 3 bis 8: Überschriften, Absätze und die Beschriftungen der Schaltflächen.
  Nicht dazu gehören die Zeilen, die nur sagen, was folgt („**Überschrift**“), Bildanweisungen („**Bild:** …“) und die
  Unterabschnitte mit Hinweisen für die Gestaltung. Fett gesetzte Zeilen, die keine solche Ansage sind, sind Text der Seite
  („**Mit Smartphone oder Tablet**“, „**Auf Zeit. Oder auf Runden.**“).
*/
function konzeptTexte(): string[] {
  const konzept = lies('design/webseite/Webseitenkonzept_und_Texte.md');
  const von = konzept.indexOf('## 3. Website-Text: Einstieg');
  const bis = konzept.indexOf('## 9. Gestaltung und Übergabe an Claude');
  expect(von).toBeGreaterThan(-1);
  expect(bis).toBeGreaterThan(von);
  const NUR_HINWEISE = ['Produktbild und Bildunterschrift', 'Hinweise für die Gestaltung', 'Darstellung des Ablaufs', 'Bild und Vertrauensbeleg'];
  const KEIN_TEXT = ['Drei kurze Vorteile unter dem Einstieg', 'Footer']; // Überschrift nur zur Gliederung, der Inhalt darunter zählt
  const ANSAGEN = ['Kleine Zeile über der Hauptüberschrift', 'Hauptüberschrift', 'Erklärung', 'Überschrift', 'Einleitung', 'Hinweis unter den Formaten', 'Text', 'Zwischenüberschrift', 'Kontaktzeile'];
  const BESCHRIFTUNG = /^\*\*(Hauptbutton|Zweiter Button|Hinweis unter den Buttons|Button|Link|Hinweis|Bildunterschrift):\*\* (.+)$/;
  const texte: string[] = [];
  let hinweise = false;
  for (const absatz of konzept.slice(von, bis).split(/\n{2,}/).map(a => a.trim())) {
    if (!absatz || absatz.startsWith('<!--') || absatz.startsWith('## ')) { hinweise &&= !absatz.startsWith('## '); continue; }
    if (absatz.startsWith('### ')) {
      const titel = absatz.slice(4);
      hinweise = NUR_HINWEISE.includes(titel);
      if (!hinweise && !KEIN_TEXT.includes(titel)) texte.push(titel.replace(/^\d\. /, ''));
      continue;
    }
    const beschriftung = BESCHRIFTUNG.exec(absatz);
    if (beschriftung) { texte.push(beschriftung[2]!); continue; } // auch die Bildunterschrift im Hinweis-Abschnitt
    if (hinweise || /^\*\*(Bild|Ziel):\*\*/.test(absatz)) continue;
    const fett = /^\*\*([^*]+)\*\*$/.exec(absatz);
    if (fett) { if (!ANSAGEN.includes(fett[1]!)) texte.push(fett[1]!); continue; }
    if (absatz === 'Impressum, Datenschutz, Kontakt') { texte.push(...absatz.split(', ')); continue; }
    texte.push(glatt(absatz));
  }
  return texte;
}

/** Alles, was auf der Seite zu lesen ist: ein Eintrag je Textstück (der Zeilenumbruch in der Hauptüberschrift ist ein Leerzeichen) */
function seitenTexte(html: string): string[] {
  const d = dokument(html.replace(/<br>/g, ' '));
  const texte: string[] = [];
  const lauf = d.createTreeWalker(d.body, 4 /* nur Text */);
  while (lauf.nextNode()) { const text = glatt(lauf.currentNode.textContent ?? ''); if (text) texte.push(text); }
  return texte;
}

describe('Startseite: die Texte des Konzepts, wörtlich, und nichts Erfundenes daneben', () => {
  const konzept = konzeptTexte();
  const aufDerSeite = seitenTexte(seite);

  it('das Konzept liefert die erwarteten Texte (Stichprobe, damit die Auswahl nicht still leer läuft)', () => {
    expect(konzept).toContain('Laufwettkämpfe selbst organisieren');
    expect(konzept).toContain('Deine Leute. Euer Rennen.');
    expect(konzept).toContain('Classic Race');
    expect(konzept).toContain('Proberennen starten'); // zweiter Knopf im Einstieg, seit 07.12.2026 statt „Formate entdecken“
    expect(konzept).not.toContain('Formate entdecken');
    expect(konzept).toContain('Auf Zeit. Oder auf Runden.');
    expect(konzept).toContain('Keine App für Teilnehmende');
    expect(konzept).toContain('Jetzt gemeinsam weiterentwickeln.');
    expect(konzept).not.toContain('Überschrift');
    expect(konzept).toContain('Rennen vorbereiten');
    expect(konzept).toContain('Zeiterfassung und Wertung auf deinem Gerät.');
    expect(konzept).toContain('Muss ich die App installieren?');
    expect(konzept).toContain('Die erste Version entstand für den PACE & PIZZA RUN in Bad Wörishofen und wurde dort mit 16 Läufern eingesetzt. Aus dieser Idee ist AnyRace entstanden: eine App für Gruppen, die ihre eigenen Wettkämpfe veranstalten möchten.');
    expect(konzept.filter(t => t === 'Kostenlos ausprobieren')).toHaveLength(3);
    expect(konzept.length).toBeGreaterThan(60);
    expect(konzept.join('\n')).not.toMatch(/\*\*|Bild:|Zeigen:|Nachtrag/);
  });

  it('jeder Text des Konzepts steht wörtlich auf der Seite', () => {
    const fehlt = konzept.filter(text => text !== 'AnyRace' && !aufDerSeite.includes(text));
    expect(fehlt).toEqual([]);
    // „AnyRace“ im Fuß ist das Logo
    expect(dom.querySelector('.fuss img')!.getAttribute('alt')).toBe('AnyRace');
    for (const knopf of ['Kostenlos ausprobieren', 'Kostenlose Beta. Ohne Konto.']) {
      expect(aufDerSeite.filter(t => t === knopf).length, knopf).toBe(konzept.filter(t => t === knopf).length);
    }
  });

  it('daneben stehen nur das Menü, die Links ins Proberennen, die Überschrift der Fragen und die Zahlen der Schaubilder', () => {
    // „Im Proberennen ausprobieren →“ an jeder Formatkarte: design/AENDERUNGEN.md, Zeile „Schaltflächen“
    expect(lies('design/AENDERUNGEN.md')).toContain('**„Im Proberennen ausprobieren →“**');
    const dazu = aufDerSeite.filter(text => !konzept.includes(text));
    expect(dazu).toEqual([
      'Formate', 'So funktioniert’s', 'Fragen', 'App öffnen',
      'Platz 1', '21:48', 'Platz 2', '23:05', 'Platz 3', '24:31', 'Im Proberennen ausprobieren', '→',
      'Runde 1', '04:26', 'Runde 2', '04:13', 'Runde 3', '04:12', 'Im Proberennen ausprobieren', '→',
      'Limit 1', '08:00', 'Limit 2', '07:30', 'Limit 3', '07:00', 'Im Proberennen ausprobieren', '→',
      'Runde 1', '08:00', 'Runde 2', '08:00', 'Runde 3', '08:00', 'Im Proberennen ausprobieren', '→',
      'Prognose', '29:00', 'Gelaufen', '28:56', 'Abweichung', '−0:04', 'Im Proberennen ausprobieren', '→',
      'Runden', '43', 'Erlaufen', '87,50 €', 'Ziel', '100 €', 'Im Proberennen ausprobieren', '→',
      // die eigene Zeile „Stoppuhr“ unter den sechs Formatkarten (design/AENDERUNGEN.md, „Stoppuhr“; Wortlaut von Michi am 31.12.2026)
      'Stoppuhr', 'Kein Rennen, nur Zeiten: eine Uhr für alle oder jeder einzeln, beliebig viele Zeiten je Person, am Ende Bestzeit und Durchschnitt. Fürs Training und alles ohne Wertung.', 'Stoppuhr ausprobieren', '→',
      '1', '2', '3', '4',
      '→',
      'Häufige Fragen'
    ]);
    // die Schaubilder und Ziffern sind Schmuck, für Vorlesehilfen ausgeblendet
    for (const e of dom.querySelectorAll('.balken, .schritt-nr')) expect(e.getAttribute('aria-hidden')).toBe('true');
  });

  it('Reihenfolge: Einstieg mit drei Vorteilen, Formate, Ablauf, Ursprung und Beta, häufige Fragen, Abschluss, Fuß', () => {
    const marken = ['Deine Leute. Euer Rennen.', 'Mit Smartphone oder Tablet', 'Welches Rennen passt zu euch?', 'Du leitest das Rennen. Die Auswertung läuft mit.',
      'Für einen Lauf unter Freunden entwickelt.', 'Häufige Fragen', 'Euer nächstes Rennen beginnt bei dir.', 'Race day for everyone.'];
    const stellen = marken.map(m => aufDerSeite.indexOf(m));
    expect(stellen.every(s => s >= 0)).toBe(true);
    expect(stellen).toEqual([...stellen].sort((a, b) => a - b));
    // die sechs Formate in der Reihenfolge des Konzepts (Schätzlauf seit Teilpaket 3.3, Spendenlauf seit 3.4); der Name „Klassisches Rennen“ kommt nicht mehr vor
    expect([...dom.querySelectorAll('.format-name')].map(e => glatt(e.textContent ?? ''))).toEqual(['Classic Race', 'Pace Up', 'Pace Race', 'Last One Standing', 'Schätzlauf', 'Spendenlauf']);
    // die Karte „Schätzlauf“ mit Michis Texten vom 16.12.2026
    const schaetz = dom.querySelector('.format-schaetzlauf')!;
    expect(glatt(schaetz.querySelector('h3')!.textContent ?? '')).toBe('Wer kennt sein Tempo am besten?');
    expect([...schaetz.querySelectorAll(':scope > p')].map(e => glatt(e.textContent ?? ''))).toEqual(['Schätzlauf',
      'Vor dem Start schätzt jeder seine Zielzeit. Gelaufen wird ohne Uhr. Es gewinnt, wer seiner Prognose am nächsten kommt, nicht wer am schnellsten ist.',
      'Für einen Lauftreff-Abend, an dem alle eine Chance haben, egal wie schnell.']);
    expect([...schaetz.querySelectorAll('.zeile')].map(e => glatt(e.textContent ?? ''))).toEqual(['Prognose29:00', 'Gelaufen28:56', 'Abweichung−0:04']);
    // die Karte „Spendenlauf“ (seit Teilpaket 3.4)
    const spende = dom.querySelector('.format-spendenlauf')!;
    expect(glatt(spende.querySelector('h3')!.textContent ?? '')).toBe('Wie viel schafft ihr gemeinsam?');
    expect([...spende.querySelectorAll(':scope > p')].map(e => glatt(e.textContent ?? ''))).toEqual(['Spendenlauf',
      'Jede Runde bringt Geld für euren Zweck. Sponsoren geben einen Betrag pro Runde oder einen festen Betrag. Es gibt keine Plätze, am Ende steht die gemeinsame Summe.',
      'Für Schulen, Vereine und Firmen, die gemeinsam etwas bewegen wollen.']);
    expect([...spende.querySelectorAll('.zeile')].map(e => glatt(e.textContent ?? ''))).toEqual(['Runden43', 'Erlaufen87,50 €', 'Ziel100 €']);
    expect(seite).toContain('Alle sechs Formate kannst du im Proberennen mit Beispielteilnehmern kennenlernen.');
    // die Stoppuhr ist keine siebte Formatkarte: eine eigene Zeile unter den sechs, vor dem Satz mit „sechs Formate“ (Wortlaut vom 31.12.2026)
    const auch = dom.querySelector('.auch-dabei')!;
    expect(auch.closest('.formate')).toBeNull();
    expect(auch.querySelector('.format')).toBeNull();
    expect(glatt(auch.querySelector('h3')!.textContent ?? '')).toBe('Stoppuhr');
    expect(glatt(auch.querySelector('p')!.textContent ?? '')).toBe('Kein Rennen, nur Zeiten: eine Uhr für alle oder jeder einzeln, beliebig viele Zeiten je Person, am Ende Bestzeit und Durchschnitt. Fürs Training und alles ohne Wertung.');
    const link = auch.querySelector('a')!;
    expect(glatt(link.textContent ?? '')).toBe('Stoppuhr ausprobieren →');
    expect(link.getAttribute('href')).toBe('https://go.anyrace.app/?probe=stoppuhr');
    expect(seite.indexOf('class="formate"')).toBeLessThan(seite.indexOf('class="auch-dabei"'));
    expect(seite.indexOf('class="auch-dabei"')).toBeLessThan(seite.indexOf('class="formate-fuss"'));
    expect(seite).not.toMatch(/(vier|fünf) (verfügbaren )?Formate/);
    expect(seite).not.toMatch(/Klassisch|Normales Rennen|Pace & Pizza(?! RUN)/);
  });

  it('Seitentitel, Beschreibung und Vorschaubild für geteilte Links (Konzept, Abschnitt 9)', () => {
    const TITEL = 'AnyRace: Laufwettkämpfe organisieren und Zeiten messen';
    const BESCHREIBUNG = 'Organisiere euren Laufwettkampf mit AnyRace. Zeiten erfassen, Ergebnisse auswerten und Urkunden drucken. Mit Smartphone oder Tablet. Beta kostenlos testen.';
    const konzeptText = lies('design/webseite/Webseitenkonzept_und_Texte.md');
    expect(konzeptText).toContain(`**Seitentitel:** ${TITEL}`);
    expect(konzeptText).toContain(`**Beschreibung:** ${BESCHREIBUNG}`);
    const meta = (wahl: string) => dom.querySelector(wahl)!.getAttribute('content');
    expect(dom.title).toBe(TITEL);
    expect(meta('meta[name=description]')).toBe(BESCHREIBUNG);
    expect(meta('meta[property="og:title"]')).toBe(TITEL);
    expect(meta('meta[property="og:description"]')).toBe(BESCHREIBUNG);
    expect(meta('meta[property="og:image"]')).toBe('https://anyrace.app/vorschau.png');
    expect(readFileSync(pfad('webseite/vorschau.png')).subarray(1, 4).toString()).toBe('PNG');
    expect(dom.documentElement.lang).toBe('de');
  });

  it('Ziele der Schaltflächen: App, Proberennen, E-Mail, rechtliche Seiten', () => {
    const ziele = (text: string) => [...dom.querySelectorAll('a')].filter(a => glatt(a.textContent ?? '').replace(' →', '') === text).map(a => a.getAttribute('href'));
    expect(ziele('Kostenlos ausprobieren')).toEqual(Array(3).fill('https://go.anyrace.app/'));
    expect(ziele('App öffnen')).toEqual(['https://go.anyrace.app/']);
    expect(ziele('Formate entdecken')).toEqual([]);
    expect(ziele('Proberennen starten')).toEqual(['https://go.anyrace.app/?probe']);
    // an den Formatkarten, in der Reihenfolge Classic Race, Pace Up, Pace Race, Last One Standing, Schätzlauf, Spendenlauf
    expect(ziele('Im Proberennen ausprobieren')).toEqual(['classic-race', 'pace-up', 'pace-race', 'last-one-standing', 'schaetzlauf', 'spendenlauf'].map(f => `https://go.anyrace.app/?probe=${f}`));
    expect([...dom.querySelectorAll('.format')].map(karte => karte.querySelector('a')!.getAttribute('href'))).toEqual(ziele('Im Proberennen ausprobieren'));
    expect(ziele('Kontakt aufnehmen')).toEqual(['mailto:team@thisdaylab.com?subject=AnyRace%20Beta']);
    expect(ziele('Kontakt')).toEqual(['mailto:team@thisdaylab.com?subject=AnyRace']);
    expect(ziele('Impressum')).toEqual(['impressum']);
    expect(ziele('Datenschutz')).toEqual(['datenschutz']);
    expect(ziele('Formate')).toEqual(['#formate']);
    expect(ziele('So funktioniert’s')).toEqual(['#ablauf']);
    expect(ziele('Fragen')).toEqual(['#fragen']);
    // jedes Sprungziel gibt es; nach außen führt die Seite nur zur App
    for (const a of dom.querySelectorAll('a[href^="#"]')) expect(dom.querySelector(a.getAttribute('href')!), a.getAttribute('href')!).not.toBeNull();
    expect([...dom.querySelectorAll('a')].map(a => a.getAttribute('href')).filter(h => h!.startsWith('http')).sort()).toEqual([...Array(4).fill('https://go.anyrace.app/'), 'https://go.anyrace.app/?probe', 'https://go.anyrace.app/?probe=classic-race', 'https://go.anyrace.app/?probe=last-one-standing', 'https://go.anyrace.app/?probe=pace-race', 'https://go.anyrace.app/?probe=pace-up', 'https://go.anyrace.app/?probe=schaetzlauf', 'https://go.anyrace.app/?probe=spendenlauf', 'https://go.anyrace.app/?probe=stoppuhr']);
  });

  it('keine Anmeldung, kein Formular, keine Preise, kein eingebetteter fremder Inhalt', () => {
    expect(dom.querySelectorAll('form, input, select, textarea, iframe, video, audio, object, embed').length).toBe(0);
    // keine Preise: Das einzige „€“ steht im Beispiel der Karte „Spendenlauf“ (Spendensumme und Spendenziel, kein Preis)
    const ohneSpendenBeispiel = seite.replace(/<span class="wert">(87,50|100) €<\/span>/g, '');
    expect(seite.length - ohneSpendenBeispiel.length).toBe('<span class="wert">87,50 €</span><span class="wert">100 €</span>'.length);
    expect(ohneSpendenBeispiel).not.toMatch(/€|\bEUR\b|Newsletter|Anmeld|Registrier|Passwort/);
    // die Medaille: Hochformat 4:5 mit der vorgegebenen Beschreibung
    const medaille = dom.querySelector('img.medaille')!;
    expect(medaille.getAttribute('alt')).toBe('Medaille vom PACE & PIZZA RUN 2026');
    expect(Number(medaille.getAttribute('width')) / Number(medaille.getAttribute('height'))).toBe(4 / 5);
  });
});

describe('/impressum und /datenschutz: die freigegebenen Texte, wörtlich', () => {
  const vorlage = lies('design/rechtstexte/impressum-datenschutz.md');
  const abschnitt = (titel: string) => {
    const von = vorlage.indexOf(`## ${titel}\n`);
    expect(von, titel).toBeGreaterThan(-1);
    const bis = vorlage.indexOf('\n## ', von + 1);
    return vorlage.slice(von, bis === -1 ? undefined : bis);
  };
  // Vorlage ohne die Auszeichnung (Überschriften, fett), Seite ohne Kopf, Rücksprung und Fuß
  const reinerText = (md: string) => glatt(md.replace(/^#{2,3} /gm, '').replace(/\*\*/g, ''));
  const hauptText = (html: string) => {
    const haupt = dokument(html.replace(/<br>/g, ' ')).querySelector('main')!;
    haupt.querySelector('.recht-zurueck')!.remove();
    return glatt([...haupt.children].map(e => e.textContent).join(' '));
  };

  it.each([['impressum.html', 'Impressum'], ['datenschutz.html', 'Datenschutzerklärung']])('%s trägt den Abschnitt „%s“ Wort für Wort', (datei, titel) => {
    expect(hauptText(lies('webseite', datei))).toBe(reinerText(abschnitt(titel)));
  });

  it('die Datenschutzerklärung passt zur Webseite: Stand, kein Konto, keine Cookies', () => {
    const text = hauptText(lies('webseite/datenschutz.html'));
    expect(text).toContain('Dezember 2026');
    expect(text).toMatch(/Cookies/);
  });

  it('beide Seiten führen zurück zur Startseite, zur App und zueinander', () => {
    for (const datei of ['impressum.html', 'datenschutz.html']) {
      const d = dokument(lies('webseite', datei));
      const ziele = [...d.querySelectorAll('a')].map(a => a.getAttribute('href'));
      expect(ziele).toEqual(expect.arrayContaining(['./', 'https://go.anyrace.app/', 'impressum', 'datenschutz']));
      expect(ziele.filter(z => z!.startsWith('http'))).toEqual(['https://go.anyrace.app/']);
    }
  });
});

describe('Der Ordner webseite/ ist vollständig und lädt nichts von fremden Adressen', () => {
  const alle = (readdirSync(pfad('webseite'), { recursive: true }) as string[]).filter(d => /\.\w+$/.test(d)).map(d => d.replace(/\\/g, '/')).sort();
  const BILDER = ['erfassung', 'wertung', 'startnummer', 'endstand', 'urkunde'].flatMap(b => [`bilder/${b}.webp`, `bilder/${b}@2x.webp`]);

  it('was aus anderen Quellen stammt (Rechtstexte, Logo, Schriften), ist auf dem Stand der Quelle – sonst „npm run webseite“', () => {
    for (const [name, inhalt] of Object.entries(dateien())) {
      const da = readFileSync(pfad('webseite', name));
      expect(da.equals(Buffer.from(inhalt)), `webseite/${name} ist nicht auf dem Stand der Vorlage`).toBe(true);
    }
  });

  it('im Ordner liegt genau das, was die Seite braucht', () => {
    expect(alle).toEqual([
      'ablauf.js', 'apple-touch-icon.png', ...BILDER, 'bilder/medaille-400.webp', 'bilder/medaille-800.webp',
      'datenschutz.html', 'favicon.svg', 'impressum.html', 'index.html', 'logo.svg', 'messung.js', 'robots.txt',
      ...SCHRIFTEN.map(([familie, gewicht]) => `schriften/${familie}-latin-${gewicht}-normal.woff2`),
      'stil.css', 'vercel.json', 'vorschau.png'
    ].sort());
  });

  it('jede Datei, auf die eine Seite verweist, liegt im Ordner (Bilder, Schriften, Stil, Skript)', () => {
    const verweise = new Set<string>();
    for (const datei of ['index.html', 'impressum.html', 'datenschutz.html']) {
      const d = dokument(lies('webseite', datei));
      for (const e of d.querySelectorAll('[src], link[href]')) verweise.add((e.getAttribute('src') ?? e.getAttribute('href'))!);
      for (const e of d.querySelectorAll('[srcset]')) for (const teil of e.getAttribute('srcset')!.split(',')) verweise.add(teil.trim().split(' ')[0]!);
    }
    for (const treffer of lies('webseite/stil.css').matchAll(/url\(["']?([^"')]+)["']?\)/g)) verweise.add(treffer[1]!);
    const lokal = [...verweise].filter(v => v !== 'https://anyrace.app/');
    expect(lokal.filter(v => !alle.includes(v))).toEqual([]);
    // die Schriften kommen vom eigenen Server: jede Schrift der Stildatei liegt im Ordner schriften/
    expect(lokal.filter(v => v.endsWith('.woff2')).sort()).toEqual(alle.filter(d => d.startsWith('schriften/')));
    expect(BILDER.concat('bilder/medaille-400.webp', 'bilder/medaille-800.webp').filter(b => !verweise.has(b))).toEqual([]);
  });

  it('in keiner Datei steht eine fremde Adresse', () => {
    const ERLAUBT = ['https://go.anyrace.app/', 'https://go.anyrace.app/?probe', 'https://go.anyrace.app/?probe=classic-race', 'https://go.anyrace.app/?probe=pace-up', 'https://go.anyrace.app/?probe=pace-race',
      'https://go.anyrace.app/?probe=last-one-standing', 'https://go.anyrace.app/?probe=schaetzlauf', 'https://go.anyrace.app/?probe=spendenlauf', 'https://go.anyrace.app/?probe=stoppuhr', 'https://anyrace.app/', 'https://anyrace.app/vorschau.png'];
    const fremd: string[] = [];
    for (const datei of alle.filter(d => /\.(html|css|js|json|txt)$/.test(d))) {
      for (const [adresse] of lies('webseite', datei).matchAll(/(?:https?:)?\/\/[\w.-]+\.[a-z]{2,}[^\s"'<>)]*/gi)) if (!ERLAUBT.includes(adresse)) fremd.push(`${datei}: ${adresse}`);
    }
    expect(fremd).toEqual([]);
    // Logo und Symbol binden nichts ein (kein Bild, keine Schrift, kein Skript von außen)
    for (const datei of ['logo.svg', 'favicon.svg']) expect(lies('webseite', datei)).not.toMatch(/<image|<script|<use|href=|@import|url\(\s*["']?http/);
    expect(lies('webseite/stil.css')).not.toContain('@import');
  });

  it('keine Cookies, kein Speicher im Browser; die Seite erlaubt nur Inhalte der eigenen Adresse', () => {
    for (const skript of ['ablauf.js', 'messung.js']) expect(lies('webseite', skript), skript).not.toMatch(/cookie|localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|sendBeacon|WebSocket|import\(/);
    for (const datei of ['index.html', 'impressum.html', 'datenschutz.html']) {
      const html = lies('webseite', datei);
      const d = dokument(html);
      // Skripte und Stil nur als eigene Dateien (die Vorgabe der Seite verbietet alles andere)
      expect([...d.querySelectorAll('script')].map(s => s.getAttribute('src'))).toEqual(datei === 'index.html' ? ['ablauf.js', 'messung.js'] : ['messung.js']);
      expect([...d.querySelectorAll('script')].every(s => s.defer), datei).toBe(true); // hält das Laden der Seite nicht auf
      expect(d.querySelectorAll('style, [style], [onclick], [onload]').length, datei).toBe(0);
      // gemessen wird nur über die eigene Datei messung.js – kein anderer Dienst, nichts direkt in der Seite
      // (der Text der Datenschutzerklärung nennt „Vercel Web Analytics“; geprüft wird alles außerhalb des Textes)
      expect(html.replace(/<main[\s\S]*<\/main>/, ''), datei).not.toMatch(/analytics|insights|gtag|googletagmanager|_vercel/i);
    }
    const vercel = JSON.parse(lies('webseite/vercel.json')) as { cleanUrls: boolean; headers: { source: string; headers: { key: string; value: string }[] }[] };
    expect(vercel.cleanUrls).toBe(true); // /impressum und /datenschutz ohne „.html“
    const vorgabe = vercel.headers.find(h => h.source === '/(.*)')!.headers.find(k => k.key === 'Content-Security-Policy')!.value;
    // „connect-src 'self'“ seit Teilpaket 2.19: Das Mess-Skript sendet an die eigene Adresse, sonst nirgendwohin
    expect(vorgabe).toBe("default-src 'none'; img-src 'self'; style-src 'self'; font-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
    expect(Object.keys(vercel)).not.toContain('analytics');
  });

  describe('Reichweitenmessung (Teilpaket 2.19): Vercel Web Analytics, nur auf der veröffentlichten Webseite', () => {
    /** Führt webseite/messung.js aus, als wäre die Seite unter dieser Adresse geöffnet. */
    function oeffne(adresse: string) {
      const ort = new URL(adresse);
      const eingehaengt: { src: string; defer: boolean }[] = [];
      const fenster: { location: URL; va?: (...a: unknown[]) => void; vaq?: ArrayLike<unknown>[] } = { location: ort };
      const seite = { createElement: () => ({ src: '', defer: false }), head: { appendChild: (s: { src: string; defer: boolean }) => { eingehaengt.push(s); } } };
      new Function('window', 'document', lies('webseite/messung.js'))(fenster, seite);
      return { fenster, eingehaengt, schlange: () => (fenster.vaq ?? []).map(e => [...Array.from(e)]) };
    }
    type VorDemSenden = (a: { type: string; url: string }) => { type: string; url: string } | null;

    it.each(['https://anyrace.app/', 'https://www.anyrace.app/datenschutz'])('%s: das Mess-Skript kommt von der eigenen Adresse', adresse => {
      const { eingehaengt, schlange } = oeffne(adresse);
      expect(eingehaengt).toEqual([{ src: '/_vercel/insights/script.js', defer: true }]);
      expect(schlange().map(([art]) => art)).toEqual(['beforeSend']);
    });

    it.each(['https://anyrace-web-git-vorschau-beispiel.vercel.app/', 'https://anyrace-web.vercel.app/', 'http://localhost:4174/', 'https://anyrace.app.beispiel.test/'])('%s (Vorschau, Test, fremde Adresse): nichts wird geladen, nichts gesendet', adresse => {
      const { fenster, eingehaengt } = oeffne(adresse);
      expect(eingehaengt).toEqual([]);
      expect(fenster.va).toBeUndefined();
      expect(fenster.vaq).toBeUndefined();
    });

    it('übertragen wird nur die Seite selbst: keine Zusätze hinter „?“ oder „#“', () => {
      const { schlange } = oeffne('https://anyrace.app/datenschutz?fbclid=abc123&name=Lena#ablauf');
      const bereinige = schlange()[0]![1] as VorDemSenden;
      expect(bereinige({ type: 'pageview', url: 'https://anyrace.app/datenschutz?fbclid=abc123&name=Lena#ablauf' })).toEqual({ type: 'pageview', url: 'https://anyrace.app/datenschutz' });
    });

    it('die Webseite zählt nur Seitenaufrufe: keine eigenen Zählpunkte, niemand wird zugeordnet', () => {
      const skript = lies('webseite/messung.js');
      expect(skript).not.toMatch(/'event'|'identify'|'group'|enableCookie/);
      expect(skript.match(/window\.va\(/g)).toHaveLength(1);
      expect(lies('webseite/ablauf.js')).not.toMatch(/\bva\b|vaq|_vercel/);
    });
  });

  it('Bilder sind sparsam: Bildschirmfotos als WebP, zusammen unter 400 kB, das Vorschaubild unter 200 kB', () => {
    const groesse = (d: string) => readFileSync(pfad('webseite', d)).length;
    for (const bild of alle.filter(d => d.startsWith('bilder/'))) expect(readFileSync(pfad('webseite', bild)).subarray(8, 12).toString(), bild).toBe('WEBP');
    expect(alle.filter(d => d.startsWith('bilder/')).reduce((s, d) => s + groesse(d), 0)).toBeLessThan(400_000);
    expect(groesse('vorschau.png')).toBeLessThan(200_000);
  });
});
