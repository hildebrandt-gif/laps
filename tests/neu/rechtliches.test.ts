/*
  Impressum und Datenschutz in der App (design/AENDERUNGEN.md, „Impressum und Datenschutz in der App (Teilpaket 2.11)“):
  Die Texte der App sind wörtlich die freigegebenen aus design/rechtstexte/impressum-datenschutz.md. Und: Was die
  Datenschutzerklärung zusagt, wird hier festgehalten. Schlägt einer dieser Tests an, weil etwas Neues dazukommt
  (Konto, Sicherung im Internet, Zahlung, weitere Statistik), müssen zuerst die Texte angepasst und freigegeben werden.
  Seit Teilpaket 2.19 beschreibt die Erklärung die Reichweitenmessung mit Vercel Web Analytics (tests/neu/messung.test.ts).
  Zur Laufzeit prüft dasselbe jeder Browser-Test (e2e/hilfen.ts, „fremdeAdressen“) und e2e/rechtliches.spec.ts.
*/
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { de } from '../../app/src/texte/de';

const pfad = (...teile: string[]) => join(import.meta.dirname, '..', '..', ...teile);
const lies = (...teile: string[]) => readFileSync(pfad(...teile), 'utf8');
const dateien = (ordner: string, endung: RegExp) => (readdirSync(pfad(ordner), { recursive: true }) as string[]).filter(d => endung.test(d)).map(d => join(ordner, d));
const ohneKommentare = (code: string) => code.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');

const vorlage = lies('design/rechtstexte/impressum-datenschutz.md');
/** Der Abschnitt der Vorlage von einer „## “-Überschrift bis vor die nächste */
function abschnitt(titel: string): string {
  const von = vorlage.indexOf(`## ${titel}\n`);
  expect(von, titel).toBeGreaterThan(-1);
  const bis = vorlage.indexOf('\n## ', von + 1);
  return vorlage.slice(von, bis === -1 ? undefined : bis).replace(/^\n+|\n+$/g, '');
}

describe('Die Texte stehen wörtlich so in der App, wie Michi sie freigegeben hat', () => {
  const tx = de.rechtliches;

  it('Impressum: Zeichen für Zeichen wie in design/rechtstexte', () => {
    expect(tx.impressum.text).toBe(abschnitt('Impressum'));
    // Anschrift und Kontakt stehen zeilenweise: Die zwei Leerzeichen am Zeilenende sind noch da
    expect(tx.impressum.text).toContain('Michael Hildebrandt  \nEinzelunternehmer  \n');
    expect(tx.impressum.text).toContain('Telefon: +49 1525 9347209  \nE-Mail: team@thisdaylab.com');
  });

  it('Datenschutzerklärung: Zeichen für Zeichen wie in design/rechtstexte, mit dem Stand „Dezember 2026“', () => {
    expect(tx.datenschutz.text).toBe(abschnitt('Datenschutzerklärung'));
    // der Satz zum Löschen, wie er zur App passt (Events löschen, vor dem Start entfernen, nach dem Start „Namen entfernen“)
    expect(tx.datenschutz.text).toContain('Einzelne Personen entfernst du vor dem Start aus der Teilnehmerliste; nach dem Start kannst du ihren Namen entfernen, Zeiten und Plätze bleiben dann ohne Namen erhalten.');
    expect(tx.datenschutz.text).toContain('Stand: Dezember 2026 · gilt für die Webseite anyrace.app und die kostenlose Beta der App unter go.anyrace.app');
    expect(tx.datenschutz.text.match(/^### .+$/gm)).toEqual([
      '### Das Wichtigste in Kürze', '### 1. Verantwortlicher', '### 2. Daten, die du in der App einträgst', '### 3. Speicher auf deinem Gerät',
      '### 4. Aufruf von Webseite und App, Hosting', '### 5. Reichweitenmessung', '### 6. Kamera', '### 7. Dateien, die du selbst weitergibst', '### 8. Feedback per E-Mail',
      '### 9. Deine Rechte', '### 10. Änderungen'
    ]);
    // Fassung vom 15.12.2026 (Teilpaket 2.19): Die Reichweitenmessung ist beschrieben; „keine Auswertung“ wird nicht mehr zugesagt
    expect(tx.datenschutz.text).toContain('In der App zählen wir zusätzlich, wenn ein Proberennen gestartet, ein Event angelegt oder ein Rennen beendet wird, jeweils nur mit dem Wettkampfformat.');
    expect(tx.datenschutz.text).toContain('Es werden keine Cookies gesetzt und nichts auf deinem Gerät gespeichert.');
    expect(tx.datenschutz.text + tx.kurzfassung).not.toMatch(/keine Auswertung|wertet Besuche nicht aus/);
  });

  it('Kurzfassung für die App-Einstellungen: wörtlich die zitierte Zeile der Vorlage', () => {
    const zitat = abschnitt('Kurzfassung für die App-Einstellungen').split('\n').filter(z => z.startsWith('> '));
    expect(zitat).toHaveLength(1);
    expect(tx.kurzfassung).toBe(zitat[0]!.slice(2));
    expect(tx.kurzfassung).toMatch(/^\*\*Deine Daten bleiben bei dir\.\*\* /);
    expect(tx.kurzfassung).toContain('Wie oft AnyRace genutzt wird, zählen wir ohne Cookies und ohne Namen oder Zeiten.');
  });

  it('die Texte liegen zentral in src/texte – sonst nirgends in der App', () => {
    const woanders = dateien('app/src', /\.(ts|tsx)$/).filter(d => !d.startsWith(join('app/src', 'texte')) && /Verbraucherschlichtungsstelle|Auftragsverarbeitung|Aggensteinstraße/.test(lies(d)));
    expect(woanders).toEqual([]);
  });
});

describe('Was die Datenschutzerklärung zusagt, stimmt für den Code der App', () => {
  const quellen = [...dateien('app/src', /\.(ts|tsx|css)$/), 'app/index.html', 'app/vercel.json', 'vite.config.ts'];

  it('gemessen wird nur mit Vercel Web Analytics (Datenschutzerklärung, Nr. 5); sonst kein Paket für Analyse, Statistik, Werbung oder Fehlermeldungen an Dritte', () => {
    const paket = JSON.parse(lies('package.json')) as { dependencies: Record<string, string>; devDependencies: Record<string, string> };
    const namen = [...Object.keys(paket.dependencies), ...Object.keys(paket.devDependencies)];
    // die eine Ausnahme, in fester Version: Eine neue Fassung des Pakets kommt nur bewusst in die App. Kein Speed Insights.
    expect(namen.filter(n => /^@vercel\/|analytics|insights|gtag|google|sentry|bugsnag|plausible|matomo|posthog|mixpanel|segment|hotjar|facebook|pixel|ads\b/i.test(n))).toEqual(['@vercel/analytics']);
    expect(paket.dependencies['@vercel/analytics']).toMatch(/^\d+\.\d+\.\d+$/);
    // was im Browser läuft, ist überschaubar: Speicher, QR-Leser, die Oberfläche und die Reichweitenmessung
    expect(Object.keys(paket.dependencies).sort()).toEqual(['@vercel/analytics', 'idb', 'jsqr', 'react', 'react-dom']);
    // sie steht an genau einer Stelle (app/src/app/messung.ts; Regeln und Zählpunkte: tests/neu/messung.test.ts)
    expect(quellen.filter(d => /@vercel\/|_vercel\/|va\.vercel-scripts|vitals\.vercel|speed-insights|googletagmanager|google-analytics/i.test(lies(d)))).toEqual([join('app/src', 'app', 'messung.ts')]);
  });

  it('im Code der App steht keine Adresse eines fremden Servers', () => {
    // einzige Ausnahme: Namensräume in SVG- und Excel-Dateien – das sind Kennungen, sie werden nie aufgerufen
    const namensraum = /^https?:\/\/(www\.w3\.org|schemas\.openxmlformats\.org)\//;
    const alle = [...quellen, ...dateien('app/src', /\.svg$/), ...dateien('app/public', /\.(svg|html|json|webmanifest|js|css)$/)];
    const fundstellen = alle.flatMap(d => (lies(d).match(/(?:https?|wss?):\/\/[^\s"'`<>)]+/g) ?? []).filter(a => !namensraum.test(a) && a !== 'https://openapi.vercel.sh/vercel.json').map(a => `${d}: ${a}`));
    expect(fundstellen).toEqual([]);
  });

  it('die App lädt und sendet von sich aus nichts und setzt keine Cookies', () => {
    const code = dateien('app/src', /\.(ts|tsx)$/);
    const sendet = /\bfetch\s*\(|XMLHttpRequest|\bWebSocket\b|sendBeacon|EventSource|document\.cookie|\bimportScripts\b/;
    expect(code.filter(d => sendet.test(ohneKommentare(lies(d))))).toEqual([]);
    // Schriften liegen in der App, nicht bei einem Schriftendienst
    expect(lies('app/src/design/schriften.ts')).toMatch(/@fontsource\/inter/);
    expect(quellen.filter(d => /fonts\.googleapis|fonts\.gstatic|use\.typekit/.test(lies(d)))).toEqual([]);
  });

  it('weitergegeben wird nur, was die Rennleitung selbst teilt: Das Teilen-Menü steht an genau einer Stelle', () => {
    const teilt = dateien('app/src', /\.(ts|tsx)$/).filter(d => /navigator\.share\b/.test(ohneKommentare(lies(d))));
    expect(teilt).toEqual([join('app/src', 'app', 'datei.ts')]);
  });

  it('„Feedback senden“: Der Betreff enthält die Version der App, sonst hängt nichts aus der App an', () => {
    expect(de.appEinstellungen.beta.betreff('Version 3.0 Beta', '07.12.2026 · abc1234')).toBe('AnyRace Beta – Feedback (Version 3.0 Beta, Stand 07.12.2026 · abc1234)');
    const einstellungen = lies('app/src/ansichten/einstellungen/AppEinstellungen.tsx');
    expect(einstellungen).toContain('export const feedbackLink = () => `mailto:${FEEDBACK_ADRESSE}?subject=${encodeURIComponent(tx.beta.betreff(tx.version, STAND))}`;');
    expect(ohneKommentare(einstellungen)).not.toMatch(/[?&]body=/);
    expect(dateien('app/src', /\.(ts|tsx)$/).filter(d => /[?&]body=/.test(lies(d)))).toEqual([]);
  });
});
