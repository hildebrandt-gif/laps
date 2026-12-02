// Gemeinsame Helfer der Browser-Tests: App öffnen, Event im Assistenten anlegen, Ansicht prüfen.
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import qrcode from 'qrcode-generator';

export const ERSTER_START = 'Dein eigener Wettkampftag. In wenigen Schritten.';

/** App öffnen: leer zeigt sie „Erster Start“, sonst „Meine Events“. */
export async function start(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: ERSTER_START }).or(page.getByRole('heading', { name: 'Alle Events' }))).toBeVisible();
}

export type Person = string | { name: string; kind: true };
export interface Angaben { format?: 'Klassisches Rennen' | 'Pace Up'; teilnehmer?: Person[]; bis?: 2 | 3 | 4 }

export const nameFeld = (page: Page) => page.getByLabel('Person hinzufügen');
export const zeilen = (page: Page) => page.getByRole('list', { name: 'Teilnehmerliste' }).getByRole('listitem');
export const karte = (page: Page, name: string) => page.locator('.me-karte', { has: page.getByRole('heading', { name, exact: true }) });

export async function trageEin(page: Page, name: string) {
  await nameFeld(page).fill(name);
  await nameFeld(page).press('Enter');
  await expect(nameFeld(page)).toHaveValue('');
  await expect(zeilen(page).filter({ hasText: name })).toHaveCount(1); // gespeichert und in der Liste
}

/** Geht durch den Assistenten: Format → Strecke & Regeln → Teilnehmer → Testlauf → „Dein Rennen steht!“ (oder nur bis zum Schritt „bis“). */
export async function legeEventAn(page: Page, name?: string, { format, teilnehmer = [], bis }: Angaben = {}) {
  await page.getByRole('link', { name: /^(Neues Event|Erstes Event anlegen)$/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Welches Wettkampfformat?' })).toBeVisible();
  if (format) await page.getByRole('radio', { name: new RegExp(format) }).click();
  await page.getByRole('button', { name: 'Weiter: Strecke & Regeln' }).click();
  await expect(page.getByLabel('Eventname')).toBeVisible();
  if (name) { await page.getByLabel('Eventname').fill(name); await page.getByLabel('Eventname').blur(); }
  if (bis === 2) return;
  await page.getByRole('button', { name: 'Weiter: Teilnehmer' }).click();
  await expect(page.getByRole('heading', { name: 'Wer läuft mit?' })).toBeVisible();
  for (const p of teilnehmer) await trageEin(page, typeof p === 'string' ? p : p.name);
  const kinder = teilnehmer.filter((p): p is { name: string; kind: true } => typeof p !== 'string');
  if (kinder.length) {
    await page.getByRole('switch', { name: 'Wertungsgruppen' }).click();
    for (const k of kinder) await page.getByRole('button', { name: `${k.name}: Kind` }).click();
  }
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
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
};

/** Keine Seite darf seitlich über den Bildschirm hinausragen. */
export async function ohneSeitlichesScrollen(page: Page) {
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
  format?: 'Klassisches Rennen' | 'Pace Up';
  teilnehmer: Person[];
  /** Optionen, die im Assistenten ausgeschaltet werden (Namen der Schalter) */
  aus?: string[];
  /** weitere Eingaben in „Strecke & Regeln“ */
  strecke?: (page: Page) => Promise<void>;
}

/** Legt ein Event an und geht über „Zum Start“ zu „Rennen bereit“. Ohne weitere Angabe ohne Countdown und ohne Sicherheitsnachfrage. */
export async function bisRennenBereit(page: Page, name: string, { format, teilnehmer, aus = ['Start-Countdown', 'Hinweis bei zu schnellen Zeiten'], strecke }: Aufbau) {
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
  const kinder = teilnehmer.filter((p): p is { name: string; kind: true } => typeof p !== 'string');
  if (kinder.length) {
    await page.getByRole('switch', { name: 'Wertungsgruppen' }).click();
    for (const k of kinder) await page.getByRole('button', { name: `${k.name}: Kind` }).click();
  }
  await page.getByRole('button', { name: 'Weiter: Testlauf' }).click();
  await page.getByRole('button', { name: 'Event speichern' }).click();
  await page.getByRole('link', { name: /Zum Start/ }).click();
  await expect(page.getByText('Startbereit', { exact: true }).first()).toBeVisible();
}

export const starten = (page: Page) => page.getByRole('button', { name: /Starten/ }).click();
export const kachel = (page: Page, name: string) => page.getByRole('list', { name: 'Läufer' }).getByRole('button', { name: new RegExp(name) });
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
