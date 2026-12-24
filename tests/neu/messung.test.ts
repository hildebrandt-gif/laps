// @vitest-environment jsdom
/*
  Reichweitenmessung (design/AENDERUNGEN.md, „Reichweitenmessung (Teilpaket 2.19)“; Datenschutzerklärung, Nr. 5).
  Festgehalten wird, was die Datenschutzerklärung zusagt: genau drei Zählpunkte, jeweils nur mit dem Format; keine
  Namen, Titel, Zeiten, Teilnehmerzahlen oder Kennungen, auch nicht in der Adresse; ohne Netz nichts; in Vorschau und
  Tests nichts; und die Messung stört nie. Das Mess-Skript von Vercel selbst läuft hier nicht – geprüft wird, was die
  App ihm übergibt (die Warteschlange „window.vaq“ und die Funktion, die jede Adresse vor dem Senden bereinigt).
*/
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Aufruf = { type: 'pageview' | 'event'; url: string; payload?: unknown };
type VorDemSenden = (a: Aufruf) => Aufruf | null;

const pfad = (...teile: string[]) => join(import.meta.dirname, '..', '..', ...teile);
const lies = (...teile: string[]) => readFileSync(pfad(...teile), 'utf8');
const ohneKommentare = (code: string) => code.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');

const skripte = () => [...document.head.querySelectorAll('script')].map(s => s.getAttribute('src'));
const schlange = () => (window.vaq ?? []).map(e => [...e]);
const vorDemSenden = () => schlange().find(([art]) => art === 'beforeSend')![1] as VorDemSenden;
const netz = (da: boolean) => vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(da);

/** Lädt die App-Module frisch, als wäre die App unter dieser Adresse geöffnet worden. */
async function oeffne(adresse = '/') {
  window.history.replaceState(null, '', adresse);
  vi.resetModules();
  return await import('../../app/src/app/messung');
}

beforeEach(() => {
  document.head.innerHTML = '';
  delete window.va; delete window.vaq; delete window.vam; delete window.vai;
  netz(true);
});
afterEach(() => { vi.restoreAllMocks(); });

describe('Nur die veröffentlichte Fassung misst', () => {
  it('Vorschau, Entwicklung und Tests: nichts wird geladen, nichts gezählt', async () => {
    const m = await oeffne();
    m.starteMessung(); // ohne Angabe gilt der Schalter vom Bauen – in den Tests ist er aus
    m.zaehlePunkt('proberennen-gestartet', 'pace-up');
    m.zaehlePunkt('event-angelegt', 'klassisch');
    m.zaehlePunkt('rennen-beendet', 'pace-race');
    expect(skripte()).toEqual([]);
    expect(window.va).toBeUndefined();
    expect(window.vaq).toBeUndefined();
  });

  it('der Schalter wird beim Bauen gesetzt: nur wenn Vercel die veröffentlichte Fassung baut', () => {
    expect(lies('vite.config.ts')).toContain("__APP_MESSUNG__: JSON.stringify(process.env.VERCEL_ENV === 'production')");
    expect(lies('app/src/app/messung.ts')).toContain("const VEROEFFENTLICHT: boolean = typeof __APP_MESSUNG__ === 'boolean' && __APP_MESSUNG__;");
    // beim Start der App, einmal, ohne darauf zu warten
    expect(ohneKommentare(lies('app/src/main.tsx'))).toMatch(/\.render\([\s\S]+\);\s+starteMessung\(\);\s*$/);
  });

  it('veröffentlicht: das Mess-Skript kommt von der eigenen Adresse, einmal, und ist auf „senden“ gestellt', async () => {
    const m = await oeffne();
    m.starteMessung(true);
    m.starteMessung(true);
    expect(skripte()).toEqual(['/_vercel/insights/script.js']);
    expect(document.head.querySelector('script')!.defer).toBe(true); // hält das Laden der App nicht auf
    expect(window.vam).toBe('production'); // nie das Entwickler-Skript von einer fremden Adresse
    expect(schlange().map(([art]) => art)).toEqual(['beforeSend']);
  });
});

describe('Genau drei Zählpunkte, jeweils nur mit dem Format', () => {
  it('übertragen werden der Name des Zählpunkts und das Format – sonst nichts', async () => {
    const m = await oeffne();
    m.starteMessung(true);
    m.zaehlePunkt('proberennen-gestartet', 'pace-up');
    m.zaehlePunkt('event-angelegt', 'klassisch');
    m.zaehlePunkt('rennen-beendet', 'pace-race');
    expect(schlange().filter(([art]) => art === 'event').map(([, e]) => e)).toEqual([
      { name: 'Proberennen gestartet', data: { format: 'pace-up' }, options: undefined },
      { name: 'Event angelegt', data: { format: 'classic-race' }, options: undefined },
      { name: 'Rennen beendet', data: { format: 'pace-race' }, options: undefined }
    ]);
  });

  it('das Format heißt wie in den Adressen der Webseite, nicht wie die interne Kennung', async () => {
    const { formatName } = await oeffne();
    expect((['klassisch', 'pace-up', 'pace-race', 'last-one-standing', 'schaetzlauf', 'spendenlauf'] as const).map(formatName)).toEqual(['classic-race', 'pace-up', 'pace-race', 'last-one-standing', 'schaetzlauf', 'spendenlauf']);
  });

  it('im Code der App wird an genau drei Stellen gezählt, und nur dort, wo es hingehört', () => {
    const code = (readdirSync(pfad('app/src'), { recursive: true }) as string[]).filter(d => /\.(ts|tsx)$/.test(d)).map(d => join('app/src', d));
    const stellen = code.flatMap(d => [...ohneKommentare(lies(d)).matchAll(/\bzaehlePunkt\(([^)]*)\)/g)].filter(() => !d.endsWith(join('app', 'messung.ts'))).map(t => `${d}: ${t[1]}`));
    expect(stellen.sort()).toEqual([
      `${join('app/src/ansichten/assistent/Format.tsx')}: 'event-angelegt', wahl`,
      `${join('app/src/ansichten/rennen/Rennleitung.tsx')}: 'rennen-beendet', regeln.format`,
      `${join('app/src/app/proberennen.tsx')}: 'proberennen-gestartet', format`
    ]);
    // das Paket von Vercel kennt nur diese eine Datei; niemand sonst ruft es auf
    expect(code.filter(d => /@vercel\/analytics|window\.va\b|\bvaq\b/.test(lies(d)))).toEqual([join('app/src/app/messung.ts')]);
    const messung = ohneKommentare(lies('app/src/app/messung.ts'));
    expect(messung.match(/\btrack\(/g)).toHaveLength(1);
    expect(messung).toContain("track(ZAEHLPUNKTE[punkt], { format: formatName(format) });");
    // die App meldet selbst keine Seitenaufrufe, ordnet niemanden zu und legt nichts auf dem Gerät ab
    expect(messung).not.toMatch(/pageview\(|identify|localStorage|sessionStorage|indexedDB|cookie/i);
    // ein beendetes Proberennen zählt nicht als Rennen: Es wurde schon beim Start gezählt
    expect(lies('app/src/ansichten/rennen/Rennleitung.tsx')).toContain("if (!istProbe) zaehlePunkt('rennen-beendet', regeln.format);");
  });
});

describe('Keine Namen, Titel oder Kennungen in der Adresse', () => {
  it('übertragen wird nur die App selbst: alles hinter „#“ und alle Zusätze fallen weg', async () => {
    const m = await oeffne('/?name=Lena%20Beispiel&utm_source=x#/event/3f2c9a1e-77aa-4c1b-9d10-0b8e5a6c1234/urkunden/9b7e-teilnehmerin');
    m.starteMessung(true);
    const bereinige = vorDemSenden();
    const ursprung = window.location.origin;
    for (const type of ['pageview', 'event'] as const) {
      const gesendet = bereinige({ type, url: window.location.href })!;
      expect(gesendet.url).toBe(ursprung + '/');
      expect(gesendet.type).toBe(type);
    }
    // auch wenn das Mess-Skript später eine andere Ansicht meldet
    for (const hinten of ['#/event/abc/einstellungen', '#/event/abc/urkunden/wertung/Kids', '?x=Max%20Muster', '#/neu']) {
      expect(bereinige({ type: 'pageview', url: ursprung + '/' + hinten })!.url).toBe(ursprung + '/');
    }
    expect(m.messAdresse('https://beispiel.test')).toBe('https://beispiel.test/');
  });

  it('was das Mess-Skript mitschickt (Zählpunkt und Format), bleibt unverändert', async () => {
    const m = await oeffne('/#/event/abc');
    m.starteMessung(true);
    const payload = { name: 'Rennen beendet', data: { format: 'pace-up' } };
    expect(vorDemSenden()({ type: 'event', url: window.location.href, payload })).toEqual({ type: 'event', url: window.location.origin + '/', payload });
  });

  it.each([
    ['/?probe=pace-up', '/?probe=pace-up'], ['/?probe=classic-race', '/?probe=classic-race'], ['/?probe=pace-race', '/?probe=pace-race'], ['/?probe=last-one-standing', '/?probe=last-one-standing'], ['/?probe', '/?probe'],
    ['/?probe=PACE-UP&name=Max', '/?probe=pace-up'], ['/?probe=Max%20Muster', '/'], ['/?probe=pace-up#/event/abc', '/?probe=pace-up']
  ])('der Direktlink der Webseite darf bleiben: %s wird als %s gezählt', async (adresse, erwartet) => {
    const m = await oeffne(adresse);
    expect(window.location.search).not.toContain('probe'); // die App nimmt den Zusatz sofort aus der Adresse – gezählt wird er trotzdem
    m.starteMessung(true);
    const ursprung = window.location.origin;
    expect(vorDemSenden()({ type: 'pageview', url: window.location.href })!.url).toBe(ursprung + erwartet);
    // nur beim Aufruf der App, nicht an den Zählpunkten
    expect(vorDemSenden()({ type: 'event', url: window.location.href })!.url).toBe(ursprung + '/');
  });

  it('der Zusatz wird so geschrieben, wie die Webseite ihn schreibt', async () => {
    await oeffne();
    const { leseDirektlink, schreibeDirektlink } = await import('../../app/src/app/direktlink');
    for (const zusatz of ['?probe', '?probe=classic-race', '?probe=pace-up', '?probe=pace-race', '?probe=last-one-standing', '?probe=schaetzlauf', '?probe=spendenlauf']) expect(schreibeDirektlink(leseDirektlink(zusatz)!)).toBe(zusatz);
  });
});

describe('Ohne Netz wird nichts gesendet, nichts gesammelt und nichts nachgereicht', () => {
  it('App ohne Netz geöffnet: kein Skript, keine Zählung; kommt das Netz zurück, beginnt die Messung – ohne das Versäumte', async () => {
    netz(false);
    const m = await oeffne();
    m.starteMessung(true);
    m.zaehlePunkt('rennen-beendet', 'klassisch');
    expect(skripte()).toEqual([]);
    expect(window.vaq).toBeUndefined();

    netz(true);
    window.dispatchEvent(new Event('online'));
    window.dispatchEvent(new Event('online'));
    expect(skripte()).toEqual(['/_vercel/insights/script.js']);
    expect(schlange().map(([art]) => art)).toEqual(['beforeSend']); // das Rennen von vorhin ist nicht dabei
    m.zaehlePunkt('event-angelegt', 'pace-up');
    expect(schlange().map(([art]) => art)).toEqual(['beforeSend', 'event']);
  });

  it('Netz fällt im Rennen weg: Zählpunkte werden verworfen, nicht aufgehoben', async () => {
    const m = await oeffne();
    m.starteMessung(true);
    netz(false);
    m.zaehlePunkt('rennen-beendet', 'pace-up');
    expect(schlange().map(([art]) => art)).toEqual(['beforeSend']);
    // und was das Mess-Skript von sich aus senden will, wird ohne Netz ebenfalls verworfen
    expect(vorDemSenden()({ type: 'pageview', url: window.location.href })).toBeNull();
    expect(vorDemSenden()({ type: 'event', url: window.location.href })).toBeNull();
    netz(true);
    m.zaehlePunkt('rennen-beendet', 'pace-race');
    expect(schlange().filter(([art]) => art === 'event').map(([, e]) => (e as { data: unknown }).data)).toEqual([{ format: 'pace-race' }]);
  });
});

describe('Die Messung stört nie', () => {
  it('schlägt das Zählen fehl, passiert nichts: kein Fehler, keine Meldung', async () => {
    const m = await oeffne();
    m.starteMessung(true);
    window.va = () => { throw new Error('Mess-Skript kaputt'); };
    expect(() => m.zaehlePunkt('rennen-beendet', 'klassisch')).not.toThrow();
    expect(m.zaehlePunkt('rennen-beendet', 'klassisch')).toBeUndefined(); // nichts, worauf jemand warten könnte
  });

  it('lässt sich das Mess-Skript nicht einhängen, startet die App trotzdem', async () => {
    const m = await oeffne();
    vi.spyOn(document.head, 'appendChild').mockImplementation(() => { throw new Error('gesperrt'); });
    expect(() => m.starteMessung(true)).not.toThrow();
    expect(() => m.zaehlePunkt('event-angelegt', 'pace-up')).not.toThrow();
  });

  it('an den drei Stellen wird erst gespeichert, dann gezählt – und auf das Zählen wartet niemand', () => {
    const probe = ohneKommentare(lies('app/src/app/proberennen.tsx'));
    expect(probe).toMatch(/await speicher\.proberennenAnlegen\([^\n]+\n\s+zaehlePunkt\('proberennen-gestartet', format\);\n\s+geheZu\(/);
    const assistent = ohneKommentare(lies('app/src/ansichten/assistent/Format.tsx'));
    expect(assistent).toMatch(/await speicher\.eventAnlegen\([^\n]+\n\s+zaehlePunkt\('event-angelegt', wahl\);/);
    for (const code of [probe, assistent, ohneKommentare(lies('app/src/ansichten/rennen/Rennleitung.tsx'))]) expect(code).not.toMatch(/await\s+zaehlePunkt|zaehlePunkt\([^)]*\)\s*\.then/);
  });
});
