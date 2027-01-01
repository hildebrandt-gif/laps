// Gemeinsame Helfer der Browser-Tests: App öffnen, Event im Assistenten anlegen, Ansicht prüfen.
import { expect, test as basis } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

/*
  Die Datenschutzerklärung sagt zu: Die App überträgt nichts an fremde Server (design/AENDERUNGEN.md, Teilpaket 2.11).
  Darum horcht jeder Browser-Test mit: Ruft die App irgendwo eine Adresse außerhalb der eigenen auf, schlägt der Test
  fehl. Alle Tests nehmen „test“ deshalb von hier, nicht direkt von Playwright.
*/
export const test = basis.extend<{ fremdeAdressen: string[] }>({
  fremdeAdressen: [async ({ context, baseURL }, use, info) => {
    const eigen = new URL(baseURL!).origin;
    const fremd: string[] = [];
    // Reichweitenmessung (Teilpaket 2.19): In der Test-Fassung der App wird nichts gemessen – auch nicht an die eigene
    // Adresse. Nur das Projekt „Messung“ baut die App wie die veröffentlichte Fassung (e2e/messung/).
    const misst = info.project.name === 'Messung';
    const pruefe = (adresse: string) => {
      const u = new URL(adresse);
      if (['http:', 'https:', 'ws:', 'wss:'].includes(u.protocol) && (u.origin.replace(/^ws/, 'http') !== eigen || (!misst && u.pathname.startsWith('/_vercel/')))) fremd.push(adresse);
    };
    context.on('request', anfrage => pruefe(anfrage.url()));
    context.on('page', seite => seite.on('websocket', ws => pruefe(ws.url())));
    await use(fremd);
    expect(fremd, 'Die App hat eine fremde Adresse aufgerufen oder in der Test-Fassung gemessen – das widerspricht der Datenschutzerklärung').toEqual([]);
  }, { auto: true }]
});
export { expect };
import qrcode from 'qrcode-generator';

export const ERSTER_START = 'Euer Rennen beginnt hier.';

/** App öffnen: leer zeigt sie „Erster Start“, sonst „Meine Events“. */
export async function start(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: ERSTER_START }).or(page.getByRole('heading', { name: 'Alle Events' }))).toBeVisible();
}

/** Eine Person: nur der Name oder mit Angaben zur Wertung (dann wird „Wertungsgruppen“ eingeschaltet). Eine noch unbekannte Gruppe wird dabei angelegt. */
export type Person = string | { name: string; kind?: true; geschlecht?: 'weiblich' | 'männlich' | 'divers'; gruppe?: string };
export interface Angaben { format?: 'Classic Race' | 'Pace Up' | 'Pace Race' | 'Last One Standing' | 'Schätzlauf' | 'Spendenlauf' | 'Stoppuhr'; teilnehmer?: Person[]; bis?: 2 | 3 | 4 }

export const nameFeld = (page: Page) => page.getByLabel('Person hinzufügen');
export const zeilen = (page: Page) => page.getByRole('list', { name: 'Teilnehmerliste' }).getByRole('listitem');
export const karte = (page: Page, name: string) => page.locator('.me-karte', { has: page.getByRole('heading', { name, exact: true }) });

export async function trageEin(page: Page, name: string) {
  await nameFeld(page).fill(name);
  await nameFeld(page).press('Enter');
  await expect(nameFeld(page)).toHaveValue('');
  await expect(zeilen(page).filter({ hasText: name })).toHaveCount(1); // gespeichert und in der Liste
}

/** Schaltet im Schritt „Teilnehmer“ die Wertungsgruppen ein und trägt Kind, Geschlecht und Wertungsgruppe ein, wo sie angegeben sind. */
export async function trageAngabenEin(page: Page, teilnehmer: Person[]) {
  const mit = teilnehmer.filter((p): p is Exclude<Person, string> => typeof p !== 'string');
  if (!mit.length) return;
  await page.getByRole('switch', { name: 'Wertungsgruppen' }).click();
  const gruppen = new Set<string>();
  for (const p of mit) {
    if (p.kind) await page.getByRole('button', { name: `${p.name}: Kind` }).click();
    if (p.geschlecht) await page.getByLabel(`Geschlecht von ${p.name}`, { exact: true }).selectOption({ label: p.geschlecht });
    if (!p.gruppe) continue;
    const wahl = page.getByLabel(`Wertungsgruppe von ${p.name}`, { exact: true });
    if (gruppen.has(p.gruppe)) await wahl.selectOption({ label: p.gruppe });
    else {
      await wahl.selectOption({ label: '+ Neue Gruppe …' });
      await page.getByLabel('Name der Gruppe', { exact: true }).fill(p.gruppe);
      await page.getByRole('button', { name: 'Anlegen' }).click();
      gruppen.add(p.gruppe);
    }
    await expect(wahl.locator('option:checked')).toHaveText(p.gruppe);
  }
}

/** Geht durch den Assistenten: Format → Strecke & Regeln → Teilnehmer → Testlauf → „Dein Rennen steht!“ (oder nur bis zum Schritt „bis“). */
export async function legeEventAn(page: Page, name?: string, { format, teilnehmer = [], bis }: Angaben = {}) {
  await page.getByRole('link', { name: /^(Neues Event|Event anlegen)$/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Welches Wettkampfformat?' })).toBeVisible();
  if (format) await page.getByRole('radio', { name: new RegExp(format) }).click();
  await page.getByRole('button', { name: 'Weiter: Strecke & Regeln' }).click();
  await expect(page.getByLabel('Eventname')).toBeVisible();
  if (name) { await page.getByLabel('Eventname').fill(name); await page.getByLabel('Eventname').blur(); }
  if (bis === 2) return;
  await page.getByRole('button', { name: 'Weiter: Teilnehmer' }).click();
  await expect(page.getByRole('heading', { name: 'Wer läuft mit?' })).toBeVisible();
  for (const p of teilnehmer) await trageEin(page, typeof p === 'string' ? p : p.name);
  await trageAngabenEin(page, teilnehmer);
  if (bis === 3) return;
  await page.getByRole('button', { name: 'Weiter: Testlauf' }).click();
  await expect(page.getByRole('heading', { name: 'Alles bereit? Kurzer Test vor dem Start.' })).toBeVisible();
  if (bis === 4) return;
  await page.getByRole('button', { name: 'Event speichern' }).click();
  await expect(page.getByRole('heading', { name: 'Dein Rennen steht!' })).toBeVisible();
}

export const zuMeineEvents = async (page: Page) => {
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: 'Alle Events' })).toBeVisible();
};

/** Vom Abschluss-Screen über „Zum Start“ und den Reiter „Einstellungen“ zur Seite des Events (Angaben, Teilnehmer, Sicherung). */
export const zumEvent = async (page: Page, name: string) => {
  await page.getByRole('link', { name: /Zum Start/ }).click();
  await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
  await expect(page.getByLabel('Eventname')).toHaveValue(name);
};

/**
 * Keine Seite darf seitlich über den Bildschirm hinausragen. Gemessen wird, sobald die Schriften geladen sind: Solange noch
 * die Ersatzschrift steht, ist mancher Text für einen Augenblick breiter (nachgestellt am 06.12.2026: etwa 3 von 100 Starts
 * auf dem Smartphone, danach immer in Ordnung).
 */
export async function ohneSeitlichesScrollen(page: Page) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined)); // ohne Warten auf ein Bild: Viele Tests halten die Uhr an
  const ueber = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(ueber, 'Seite ragt seitlich über den Bildschirm hinaus').toBeLessThanOrEqual(0);
}

/**
 * Alle Knöpfe und Verweise müssen groß genug zum Antippen sein. Gemessen wird die Tippfläche: Wo der Entwurf
 * einen Knopf kleiner zeichnet, vergrößert ein unsichtbarer Rand (::before / ::after) die Fläche auf mindestens 44 px.
 */
export async function touchflaechenGrossGenug(page: Page) {
  const zuKlein = await page.evaluate(() => {
    const zugabe = (el: HTMLElement) => Math.max(0, ...['::before', '::after'].map(teil => {
      const s = getComputedStyle(el, teil);
      if (s.content === 'none' || s.position !== 'absolute') return 0;
      return -(parseFloat(s.top) || 0) - (parseFloat(s.bottom) || 0);
    }));
    return [...document.querySelectorAll<HTMLElement>('button, a, input:not([type=hidden]):not([hidden]):not([type=checkbox]), label.haken')] // Haken: gemessen wird die ganze Zeile
      .filter(el => el.offsetParent !== null)
      .map(el => ({ text: (el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 30), h: Math.round(el.getBoundingClientRect().height + zugabe(el)) }))
      .filter(x => x.h < 44);
  });
  expect(zuKlein, 'zu kleine Touchflächen').toEqual([]);
}

/**
 * Sonnenmodus in Papierweiß (Teilpaket 2.15): Auf der sichtbaren Seite ist keine helle Fläche und keine Linie mehr
 * sandfarben (leicht gelblich-braun wie #F6F4EF, #EEEBE4, #E3DFD6 oder der frühere Goldton hinter „Proberennen“).
 * Neutrale Töne (#FAFAF8, #F0F0EC, #E4E4DF), Weiß und die orange, grün oder blau getönten Flächen zählen nicht dazu.
 * Papier ist ausgenommen: Startnummer und Urkunde sehen in beiden Farbmodi aus wie gedruckt.
 */
export async function nichtsSandfarbenes(page: Page, wo = '') {
  const funde = await page.evaluate(() => {
    const PAPIER = '.snk, .startnummer, .dr-sn, .dr-ur, .dr-vorlage, .es-papier, .es-zettel, .ee-mini-sn, .ee-mini-ur, canvas, img, svg';
    const sand = (farbe: string) => {
      const teile = farbe.match(/[\d.]+/g)?.map(Number);
      if (!teile || teile.length < 3) return false;
      const deckung = teile[3] ?? 1;
      if (deckung === 0) return false;
      const [r, g, b] = teile.slice(0, 3).map(w => Math.round(w! * deckung + 255 * (1 - deckung))) as [number, number, number];
      return Math.min(r, g, b) >= 200 && r - g >= 2 && r - g <= 10 && g - b >= 4;
    };
    const liste: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('body *')) {
      if (el.closest(PAPIER)) continue;
      const kasten = el.getBoundingClientRect();
      if (!kasten.width || !kasten.height) continue;
      const stil = getComputedStyle(el);
      if (stil.visibility === 'hidden' || stil.display === 'none') continue;
      const rand = stil.borderTopStyle !== 'none' && parseFloat(stil.borderTopWidth) > 0 ? stil.borderTopColor : '';
      for (const [was, farbe] of [['Fläche', stil.backgroundColor], ['Linie', rand]] as const)
        if (farbe && sand(farbe)) liste.push(`${was} ${farbe} an <${el.tagName.toLowerCase()} class="${el.className}">`);
    }
    return [...new Set(liste)].slice(0, 8);
  });
  expect(funde, 'sandfarben ' + wo).toEqual([]);
}

export const pruefeAnsicht = async (page: Page) => { await ohneSeitlichesScrollen(page); await touchflaechenGrossGenug(page); };

/** Datum in n Tagen als JJJJ-MM-TT (Ortszeit des Test-Browsers). */
export const inTagen = (page: Page, n: number) => page.evaluate(tage => {
  const d = new Date(); d.setDate(d.getDate() + tage);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}, n);


/**
 * Ein Scan des Bluetooth-Scanners: Er tippt den Code wie eine Tastatur in wenigen Millisekunden und schließt mit Enter.
 * Die Tasten kommen hier in einem Zug, damit der Test nicht von der Auslastung des Rechners abhängt.
 */
export const scanne = (page: Page, code: string) => page.evaluate(text => {
  for (const key of [...text, 'Enter']) document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}, code);

/**
 * Merkt sich, welche Töne die App auslöst – in der Reihenfolge des Auslösens, mit dem Abstand zum letzten Tipp in
 * Millisekunden. Vor dem Öffnen der App aufrufen. (Ob der Ton auf dem Gerät zu hören ist, zeigt nur der Gerätetest.)
 */
export async function merkeToene(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __toene: { ton: string; ms: number }[]; __lapsTon: (ton: string) => void };
    let tipp = 0;
    w.__toene = [];
    window.addEventListener('click', () => { tipp = performance.now(); }, true);
    w.__lapsTon = ton => w.__toene.push({ ton, ms: Math.round(performance.now() - tipp) });
  });
}
type TonFenster = { __toene: { ton: string; ms: number }[] };
export const toene = (page: Page) => page.evaluate(() => (window as unknown as TonFenster).__toene.map(x => x.ton));
export const tonAbstaende = (page: Page) => page.evaluate(() => (window as unknown as TonFenster).__toene.map(x => x.ms));
export const toeneLeeren = (page: Page) => page.evaluate(() => { (window as unknown as TonFenster).__toene.length = 0; });

/* ---------- Rennen ---------- */

export interface Aufbau {
  format?: 'Classic Race' | 'Pace Up' | 'Pace Race' | 'Last One Standing' | 'Schätzlauf' | 'Spendenlauf' | 'Stoppuhr';
  teilnehmer: Person[];
  /** weitere Eingaben im Schritt „Teilnehmer“, nachdem alle eingetragen sind (Schätzlauf: die Prognosen) */
  nachTeilnehmer?: (page: Page) => Promise<void>;
  /** Optionen, die im Assistenten ausgeschaltet werden (Namen der Schalter) */
  aus?: string[];
  /** weitere Eingaben in „Strecke & Regeln“ */
  strecke?: (page: Page) => Promise<void>;
  /** viele Teilnehmer auf einmal, über „Mehrere hinzufügen“ (zusätzlich zu `teilnehmer`) */
  liste?: string[];
}

/** Legt ein Event an und geht über „Zum Start“ zu „Rennen bereit“. Ohne weitere Angabe ohne Countdown und ohne Sicherheitsnachfrage. */
export async function bisRennenBereit(page: Page, name: string, { format, teilnehmer, aus = ['Start-Countdown', 'Hinweis bei zu schnellen Zeiten'], strecke, liste, nachTeilnehmer }: Aufbau) {
  await start(page);
  await legeEventAn(page, name, { format, bis: 2 });
  if (strecke) await strecke(page);
  if (aus.length) {
    await page.getByRole('button', { name: /^Optionen/ }).click();
    for (const schalter of aus) {
      await page.getByRole('dialog').getByRole('switch', { name: schalter }).click();
      await expect(page.getByRole('dialog').getByRole('switch', { name: schalter })).not.toBeChecked();
    }
    await page.keyboard.press('Escape');
  }
  await page.getByRole('button', { name: 'Weiter: Teilnehmer' }).click();
  for (const p of teilnehmer) await trageEin(page, typeof p === 'string' ? p : p.name);
  if (liste?.length) {
    await page.getByRole('button', { name: 'Mehrere hinzufügen' }).click();
    await page.getByRole('dialog').getByLabel('Namensliste').fill(liste.join('\n'));
    await page.getByRole('dialog').getByRole('button', { name: `${liste.length} Teilnehmer hinzufügen` }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  await trageAngabenEin(page, teilnehmer);
  if (nachTeilnehmer) await nachTeilnehmer(page);
  await page.getByRole('button', { name: 'Weiter: Testlauf' }).click();
  await page.getByRole('button', { name: 'Event speichern' }).click();
  await page.getByRole('link', { name: /Zum Start/ }).click();
  await expect(page.getByText('Startbereit', { exact: true }).first()).toBeVisible();
}

/**
 * Für `strecke` in `bisRennenBereit`: stellt den Gleichstand auf „1, 1, 3 · nächster Platz wird übersprungen“.
 * Neue Events sind seit Teilpaket 2.17 auf „1, 1, 2 · Plätze fortlaufend“ voreingestellt.
 */
export async function gleichstandUeberspringen(page: Page) {
  await page.getByRole('button', { name: /^Optionen/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Bei Gleichstand: 1, 1, 2' }).click();
  await page.getByRole('option', { name: '1, 1, 3 · nächster Platz wird übersprungen' }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Bei Gleichstand: 1, 1, 3' })).toBeVisible();
  await page.keyboard.press('Escape');
}

export const starten = (page: Page) => page.getByRole('button', { name: /Starten/ }).click();
/** „⋯“ in Race Control auf dem Smartphone: dahinter liegen Nachmelden, Korrekturmodus und Rennen beenden. */
export const mehr = (page: Page) => page.getByRole('button', { name: /^Mehr:/ });
/**
 * Seltene Aktion in Race Control und in der Pause: auf iPad und Desktop rechts in der unteren Leiste („+“ heißt
 * „Teilnehmer nachmelden“), auf dem Smartphone hinter „⋯“. Gibt den Knopf zurück, nachdem er sichtbar ist.
 */
export async function aktionsKnopf(page: Page, name: 'Teilnehmer nachmelden' | 'Korrekturmodus' | 'Rennen beenden' | 'Beenden') {
  const knopf = page.getByRole('main').getByRole('button', { name, exact: true });
  await expect(knopf.or(mehr(page)).first()).toBeVisible();
  if (!(await knopf.isVisible())) await mehr(page).click();
  await expect(knopf).toBeVisible();
  return knopf;
}
export const aktion = async (page: Page, name: 'Teilnehmer nachmelden' | 'Korrekturmodus' | 'Rennen beenden' | 'Beenden') => (await aktionsKnopf(page, name)).click();
export const kachel = (page: Page, name: string) => page.getByRole('list', { name: 'Läufer' }).getByRole('button', { name: new RegExp(name) });
/**
 * Korrekturmodus (Teilpaket 2.18): links die Personenliste (oder der Verlauf), rechts die Karte der Auswahl – auf dem
 * Smartphone als Blatt über der Liste. `waehle` schließt deshalb erst die offene Karte und tippt dann die Zeile an.
 */
export const korrektur = {
  liste: (page: Page) => page.getByRole('region', { name: 'Personen' }),
  verlauf: (page: Page) => page.getByRole('region', { name: 'Verlauf' }),
  person: (page: Page, name: string | RegExp) => page.getByRole('region', { name: 'Personen' }).locator('.kr-zeile').filter({ hasText: name }),
  karte: (page: Page) => page.getByRole('complementary', { name: 'Ausgewählt' }),
  /** die Zeilen unter „Erfassungen · n“ in der Karte der Person */
  erfassungen: (page: Page) => page.getByRole('complementary', { name: 'Ausgewählt' }).locator('.kr-erf-zeile:not(.nachtrag) > button'),
  zu: async (page: Page) => { const zu = page.getByRole('button', { name: 'Auswahl schließen' }); if (await zu.isVisible()) await zu.click(); },
  waehle: async (page: Page, name: string | RegExp) => {
    await korrektur.zu(page);
    await korrektur.person(page, name).click();
  },
  /** „Korrekturmodus beenden“ – auf dem Smartphone liegt die offene Karte darüber, deshalb erst schließen */
  beenden: async (page: Page) => {
    await korrektur.zu(page);
    await page.getByRole('button', { name: 'Korrekturmodus beenden' }).click();
  }
};
export const uhr = (page: Page) => page.getByRole('timer', { name: 'Rennzeit' });
export const rundenSetzen = async (page: Page, n: number) => {
  await page.getByRole('textbox', { name: 'Anzahl Runden' }).fill(String(n));
  await page.getByRole('textbox', { name: 'Anzahl Runden' }).press('Enter');
  await expect(page.getByRole('textbox', { name: 'Anzahl Runden' })).toHaveValue(String(n));
};

/** Seite neu laden – aber erst, wenn alles gespeichert ist (die Seite trägt solange das Kennzeichen „data-speichert“). */
export async function neuLaden(page: Page) {
  await expect(page.locator('html[data-speichert]')).toHaveCount(0);
  await page.reload();
}

/*
  Kamera im Test: Statt einer echten Kamera liefert eine Zeichenfläche das Bild. `zeigeCode` hält einen QR-Code
  hinein (oder nimmt ihn mit `null` wieder weg); gelesen wird er vom echten QR-Leser der App.
*/
/** Lage des Codes im Kamerabild: gedreht (Grad), gekippt (schräg von der Seite, 0–1) und Kantenlänge in Bildpunkten */
export interface CodeLage { drehung?: number; schraeg?: number; kante?: number; /** Unschärfe in Bildpunkten, wie bei einer echten Kamera */ unscharf?: number }
interface KameraFenster { __kamera: { zeige: (zeilen: string[] | null, lage?: CodeLage) => void; offen: () => number } }
export async function merkeKamera(page: Page, { verboten = false }: { verboten?: boolean } = {}) {
  await page.addInitScript(gesperrt => {
    const flaeche = document.createElement('canvas');
    flaeche.width = 640; flaeche.height = 480;
    const stift = flaeche.getContext('2d')!;
    let zeilen: string[] | null = null, takt = 0, lage: { drehung?: number; schraeg?: number; kante?: number; unscharf?: number } = {};
    // Der Code wird einmal scharf vorgezeichnet; jedes Kamerabild setzt ihn dann gedreht, gekippt und bei Bedarf unscharf ins Bild.
    let vorlage: HTMLCanvasElement | null = null;
    const zeichneVorlage = () => {
      vorlage = null;
      if (!zeilen) return;
      const n = zeilen.length, feld = 12, kante = feld * (n + 8);
      vorlage = document.createElement('canvas');
      vorlage.width = vorlage.height = kante;
      const v = vorlage.getContext('2d')!;
      v.fillStyle = '#fff'; v.fillRect(0, 0, kante, kante);
      v.fillStyle = '#000';
      zeilen.forEach((zeile, r) => [...zeile].forEach((punkt, s) => { if (punkt === '1') v.fillRect((s + 4) * feld, (r + 4) * feld, feld, feld); }));
    };
    const male = () => {
      stift.fillStyle = '#777'; stift.fillRect(0, 0, 640, 480);
      stift.fillStyle = takt++ % 2 ? '#787878' : '#767676'; stift.fillRect(0, 0, 4, 4); // jedes Bild zählt als neues Bild
      if (!vorlage) return;
      const kante = lage.kante ?? 320;
      stift.save();
      // Mitte des Bildes, gedreht; „schräg“ staucht den Code wie beim Blick von der Seite und schert ihn leicht
      stift.translate(320, 240);
      stift.rotate(((lage.drehung ?? 0) * Math.PI) / 180);
      if (lage.schraeg) stift.transform(1 - lage.schraeg, 0, lage.schraeg * 0.35, 1, 0, 0);
      if (lage.unscharf) stift.filter = `blur(${lage.unscharf}px)`;
      stift.imageSmoothingEnabled = true;
      stift.drawImage(vorlage, -kante / 2, -kante / 2, kante, kante);
      stift.restore();
    };
    male();
    setInterval(male, 80);
    const stroeme: MediaStream[] = [];
    (window as unknown as KameraFenster).__kamera = {
      zeige: (z, l) => { zeilen = z; lage = l ?? {}; zeichneVorlage(); male(); },
      offen: () => stroeme.filter(strom => strom.getTracks().some(spur => spur.readyState === 'live')).length
    };
    navigator.mediaDevices.getUserMedia = async () => {
      if (gesperrt) throw new DOMException('nicht erlaubt', 'NotAllowedError');
      const strom = flaeche.captureStream(15);
      stroeme.push(strom);
      return strom;
    };
  }, verboten);
}
/** Hält einen QR-Code mit diesem Inhalt vor die Kamera; `null` nimmt ihn weg. */
export async function zeigeCode(page: Page, inhalt: string | null, lage: CodeLage = {}) {
  let zeilen: string[] | null = null;
  if (inhalt !== null) {
    const qr = qrcode(0, 'M');
    qr.addData(inhalt);
    qr.make();
    const n = qr.getModuleCount();
    zeilen = Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, s) => (qr.isDark(r, s) ? '1' : '0')).join(''));
  }
  await page.evaluate(([z, l]) => (window as unknown as KameraFenster).__kamera.zeige(z, l), [zeilen, lage] as const);
}
/** Zahl der gerade geöffneten Kameras (0 = die App hat die Kamera wieder freigegeben). */
export const kamerasOffen = (page: Page) => page.evaluate(() => (window as unknown as KameraFenster).__kamera.offen());

/* ---------- Drucken und Arbeiten ohne Netz ---------- */

/** Merkt Druckaufträge, statt das Druckfenster zu öffnen: wie viele Bögen bereitstanden. Vor dem Öffnen der App aufrufen. */
export async function merkeDruck(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __druck: number[] };
    w.__druck = [];
    // ein Browser, der druckt, meldet sich mit „beforeprint“ (sonst böte die App eine PDF an)
    window.print = () => { window.dispatchEvent(new Event('beforeprint')); w.__druck.push(document.querySelectorAll('.dr-druck .dr-bogen').length); };
  });
}
/** Die Druckaufträge seit dem letzten Laden der Seite: je Auftrag die Zahl der Bögen. */
export const druck = (page: Page) => page.evaluate(() => (window as unknown as { __druck: number[] }).__druck);

/** Ab hier gibt es kein Netz mehr: Jede Anfrage, die die App nicht vom Gerät beantworten kann, schlägt fehl. */
export async function ohneNetz(page: Page, context: BrowserContext) {
  await expect(page.getByRole('status').filter({ hasText: 'Offline bereit' })).toBeVisible({ timeout: 20_000 });
  await context.setOffline(true);
}

/**
  Sonnenmodus: Die Ansicht ist hell – der Hintergrund der Seite weiß, die Schrift dunkel, nichts Sandfarbenes –,
  ohne seitliches Scrollen und mit großen Tippflächen. „wo“ nennt die Ansicht in der Fehlermeldung.
*/
export async function hellImSonnenmodus(page: Page, wo: string) {
  const farben = await page.evaluate(() => {
    const wurzel = document.querySelector('.el, .me, .assistent, .ae, .es') ?? document.body;
    return { thema: document.documentElement.dataset.thema, grund: getComputedStyle(wurzel).backgroundColor, schrift: getComputedStyle(wurzel).color };
  });
  expect(farben.thema, wo).toBe('sonne');
  const hellig = (rgb: string) => { const [r, g, b] = rgb.match(/[\d.]+/g)!.map(Number); return (0.299 * r! + 0.587 * g! + 0.114 * b!) / 255; };
  expect(hellig(farben.grund), wo + ' Hintergrund ' + farben.grund).toBeGreaterThan(0.85);
  expect(hellig(farben.schrift), wo + ' Schrift ' + farben.schrift).toBeLessThan(0.3);
  await nichtsSandfarbenes(page, wo); // Papierweiß (2.15)
  await pruefeAnsicht(page);
}

/* ---------- Sichere Ränder des Geräts ---------- */

export interface Raender { oben?: number; unten?: number; links?: number; rechts?: number }
/**
 * Sichere Ränder wie bei der vom Home-Bildschirm gestarteten App auf dem iPhone (Statusleiste und Notch oben,
 * Home-Balken unten; im Querformat der Notch an der Seite). Der Test-Browser kennt keine solchen Ränder; die App
 * rechnet überall mit vier Werten (`--sicher-…`), die hier von Hand gesetzt werden. Vor dem Öffnen der App aufrufen.
 */
export async function setzeRaender(page: Page, raender: Raender) {
  await page.addInitScript(r => {
    // Das Skript läuft, bevor die Seite gelesen ist: Die Werte kommen an das fertige <html>, sobald es da ist.
    const setze = () => { for (const [seite, wert] of Object.entries(r)) document.documentElement?.style.setProperty('--sicher-' + seite, wert + 'px'); };
    setze();
    new MutationObserver(setze).observe(document, { childList: true });
    document.addEventListener('DOMContentLoaded', setze);
  }, raender);
}

/**
 * Nichts Bedienbares und kein Text liegt in den unsicheren Rändern: oben und seitlich nie; unten nichts, was fest am
 * Bildschirmrand steht oder nach dem Scrollen ans Ende dort liegen bleibt. Was von einer festen Leiste verdeckt
 * wird (weggescrollter Inhalt), zählt nicht.
 */
export async function innerhalbDerRaender(page: Page, wo: string) {
  const messe = () => page.evaluate(async () => {
    const st = getComputedStyle(document.documentElement);
    const px = (seite: string) => parseFloat(st.getPropertyValue('--sicher-' + seite)) || 0;
    const R = { oben: px('oben'), unten: px('unten'), links: px('links'), rechts: px('rechts') };
    if (!(R.oben || R.unten || R.links || R.rechts)) return ['keine Ränder gesetzt – setzeRaender() vor dem Öffnen der App aufrufen'];
    const bedienbar = 'button, a, input:not([type=hidden]), select, textarea, [role=tab], [role=switch], [role=radio]';
    const hatText = (el: Element) => [...el.childNodes].some(n => n.nodeType === 3 && (n.textContent ?? '').trim().length > 0);
    const fest = (el: Element | null): boolean => { for (; el && el !== document.body; el = el.parentElement) { const p = getComputedStyle(el).position; if (p === 'fixed' || p === 'sticky') return true; } return false; };
    // Inhalt in einem eigenen Scrollbereich (z. B. ein langes Blatt): Was sich noch weiterscrollen lässt, liegt nicht fest im Rand.
    const scrollt = (el: Element | null, richtung: 'hoch' | 'runter'): boolean => {
      for (el = el?.parentElement ?? null; el && el !== document.documentElement; el = el.parentElement) {
        const s = getComputedStyle(el).overflowY;
        if ((s === 'auto' || s === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
          if (richtung === 'runter' ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
        }
      }
      return false;
    };
    const quer = (el: Element | null): boolean => {
      for (el = el?.parentElement ?? null; el && el !== document.documentElement; el = el.parentElement) {
        const sx = getComputedStyle(el).overflowX;
        if ((sx === 'auto' || sx === 'scroll') && el.scrollWidth > el.clientWidth + 1) return true;
      }
      return false;
    };
    const name = (el: Element) => (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 32) + ' <' + el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '') + '>';
    const pruefe = (unten: 'fest' | 'alle') => {
      const liste: string[] = [];
      for (const el of document.querySelectorAll<HTMLElement>('body *')) {
        if (el.closest('.nur-vorlesen, .dr-druck, svg, video')) continue;
        const knopf = el.matches(bedienbar);
        if (!knopf && !hatText(el)) continue;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) continue;
        const cx = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), cy = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
        const oben = document.elementFromPoint(cx, cy);
        if (!oben || !(el.contains(oben) || oben.contains(el))) continue; // verdeckt
        // oben zählt, was beim Öffnen der Ansicht dort steht oder fest am Bildschirm hängt – nicht, was gerade hindurchscrollt
        if (R.oben && r.top < R.oben - 0.5 && (scrollY === 0 || fest(el)) && !scrollt(el, 'hoch')) liste.push('oben: ' + name(el));
        // in einer Leiste, die sich seitlich wischen lässt (Reiter, Knopfreihe), darf etwas bis an den Rand reichen
        if (R.links && r.left < R.links - 0.5 && !quer(el)) liste.push('links: ' + name(el));
        if (R.rechts && r.right > innerWidth - R.rechts + 0.5 && !quer(el)) liste.push('rechts: ' + name(el));
        if (R.unten && r.bottom > innerHeight - R.unten + 0.5 && knopf && (unten === 'alle' || fest(el)) && !scrollt(el, 'runter')) liste.push('unten: ' + name(el));
      }
      return liste;
    };
    const erste = pruefe('fest');
    // ans Ende scrollen: Dann darf auch vom normalen Inhalt nichts Bedienbares im unteren Rand liegen bleiben
    const start = scrollY;
    scrollTo(0, document.documentElement.scrollHeight);
    await new Promise(r => requestAnimationFrame(() => r(null)));
    const amEnde = document.querySelector('.dialog-grund, .rl-schleier, .nm-grund, .ld-grund, .fr-grund, .tn-fenster-grund, .sr-fenster-grund, .cd') ? [] : pruefe('alle').filter(x => x.startsWith('unten'));
    scrollTo(0, start);
    return [...new Set([...erste, ...amEnde])];
  });
  // Eine Ansicht, die gerade noch aufbaut, wird noch einmal gemessen; es zählt, was stehen bleibt.
  let fehler = await messe();
  for (let i = 0; i < 3 && fehler.length; i++) { await page.waitForTimeout(200); fehler = await messe(); }
  expect.soft(fehler, wo + ': außerhalb der sicheren Ränder').toEqual([]); // „soft“: Der Rundgang nennt alle Stellen auf einmal
}
