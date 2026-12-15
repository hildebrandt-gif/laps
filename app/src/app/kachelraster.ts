/*
  Kacheln in Race Control (design/AENDERUNGEN.md, „Race Control neu gestaltet“): Die Kacheln füllen die Fläche.
  Aus dem Platz und der Zahl der angezeigten Teilnehmer ergeben sich Spalten, Zeilen und eine von drei Stufen –
  so groß wie möglich, solange alle passen; erst wenn die Mindestgröße unterschritten würde, wird gewischt.
  Dazu die Reihenfolge: nach Startnummer, wer nicht mehr im Rennen ist, am Ende – neu einsortiert wird nur zwischen
  den Runden. Reine Funktionen, mit Tests abgesichert.
*/

/** groß: Nummer groß oben, Name und Status darunter · kompakt: Nummer und Name nebeneinander · wischen: feste Mindestgröße, die Liste wischt */
export type RasterArt = 'gross' | 'kompakt' | 'wischen';

export interface Raster {
  art: RasterArt;
  spalten: number;
  /** Zeilen, die ohne Wischen zu sehen sind */
  zeilen: number;
  /** Höhe einer Kachel in px */
  hoehe: number;
  /** Abstand zwischen den Kacheln in px */
  abstand: number;
}

export const KACHEL = {
  /** Eine Kachel ist nie schmaler (sicher treffbar, Name lesbar). */
  minBreite: 120,
  /** … und nie niedriger. */
  minHoehe: 54,
  /** Ab dieser Größe trägt eine Kachel die Nummer groß über dem Namen. */
  grossBreite: 140,
  grossHoehe: 108,
  /** Größer wird eine Kachel nicht, auch wenn nur wenige im Rennen sind. */
  maxHoehe: 220,
  abstandGross: 12,
  abstandKompakt: 7,
  /** Smartphone: zwei Spalten mit fester Höhe, die Liste wischt. */
  handyBis: 500,
  handyHoehe: 64
} as const;

/** Nutzbare Fläche einer Kachel: Was über das angenehme Seitenverhältnis hinausgeht, zählt nicht mit. */
function nutzflaeche(breite: number, hoehe: number, flach: number, breit: number): number {
  return Math.min(breite, hoehe * breit) * Math.min(hoehe, breite / flach);
}

/**
 * Raster für `anzahl` Kacheln auf einer Fläche von `breite` × `hoehe` px. `frei`: Die Fläche hat keine feste Höhe
 * (die Seite wischt als Ganzes, z. B. Smartphone im Querformat) – dann gilt die feste Mindestgröße.
 */
export function kachelRaster(anzahl: number, breite: number, hoehe: number, frei = false): Raster {
  const n = Math.max(1, anzahl);
  const k = KACHEL;
  if (breite < k.handyBis) return { art: 'wischen', spalten: 2, zeilen: Math.max(1, Math.floor((hoehe + k.abstandKompakt) / (k.handyHoehe + k.abstandKompakt))), hoehe: k.handyHoehe, abstand: k.abstandKompakt };

  const hoechstens = (min: number, abstand: number) => Math.max(1, Math.floor((breite + abstand) / (min + abstand)));
  const mass = (spalten: number, abstand: number) => {
    const zeilen = Math.ceil(n / spalten);
    return { zeilen, b: (breite - (spalten - 1) * abstand) / spalten, h: (hoehe - (zeilen - 1) * abstand) / zeilen };
  };
  /** die Spaltenzahl mit den größten Kacheln, bei der alle passen; null, wenn die Mindesthöhe unterschritten würde */
  const beste = (art: RasterArt, abstand: number, minB: number, minH: number, flach: number, breit: number): Raster | null => {
    let wahl: Raster | null = null, wert = -1;
    // wenige Teilnehmer: mindestens drei Spalten, damit eine einzelne Kachel nicht über die ganze Breite läuft
    for (let spalten = Math.min(3, hoechstens(minB, abstand)); spalten <= hoechstens(minB, abstand); spalten++) {
      const { zeilen, b, h } = mass(spalten, abstand);
      if (h < minH) continue;
      const kachelHoehe = Math.min(h, k.maxHoehe);
      const flaeche = nutzflaeche(b, kachelHoehe, flach, breit);
      if (flaeche >= wert) { wert = flaeche; wahl = { art, spalten, zeilen, hoehe: Math.floor(kachelHoehe), abstand }; }
      if (zeilen === 1) break; // mehr Spalten machen die Kacheln nur schmaler
    }
    return wahl;
  };

  if (!frei) {
    const gross = beste('gross', k.abstandGross, k.grossBreite, k.grossHoehe, 0.9, 1.5);
    if (gross) return gross;
    const kompakt = beste('kompakt', k.abstandKompakt, k.minBreite, k.minHoehe, 1.6, 3.2);
    if (kompakt) return kompakt;
  }
  const spalten = hoechstens(k.minBreite, k.abstandKompakt);
  return { art: 'wischen', spalten, zeilen: Math.max(1, Math.floor((hoehe + k.abstandKompakt) / (k.minHoehe + k.abstandKompakt))), hoehe: k.minHoehe, abstand: k.abstandKompakt };
}

/** Schriftgrößen und Innenrand der Kachel in px, passend zu ihrer Höhe (Maße aus design/screens/RaceControlNeu und iPhoneRaceControlNeu). */
export function kachelSchrift(raster: Raster): { nummer: number; name: number; stand: number; rand: number } {
  const zwischen = (min: number, wert: number, max: number) => Math.round(Math.min(max, Math.max(min, wert)) * 2) / 2;
  const h = raster.hoehe;
  if (raster.art === 'gross') return { nummer: zwischen(44, h * 0.436, 76), name: zwischen(18, h * 0.141, 22), stand: zwischen(13, h * 0.093, 14.5), rand: zwischen(10, h * 0.1, 16) };
  if (raster.hoehe === KACHEL.handyHoehe && raster.spalten === 2 && raster.art === 'wischen') return { nummer: 38, name: 16, stand: 12, rand: 12 };
  return { nummer: zwischen(32, h * 0.52, 44), name: zwischen(14.5, h * 0.24, 18), stand: zwischen(12, h * 0.2, 13.5), rand: 10 };
}

/**
 * Reihenfolge der Kacheln. `laeufer` kommt nach Startnummer sortiert; `raus` heißt: nicht mehr im Rennen
 * (ausgeschieden, aufgegeben, nicht angetreten). Ohne `vorher` (eine neue Runde beginnt) stehen die, die nicht mehr
 * im Rennen sind, am Ende. Mit `vorher` (die Runde läuft) behält jede Kachel ihren Platz, was auch geschieht; wer
 * nachgemeldet wird, kommt ans Ende. So springt während einer Runde keine Kachel unter dem Finger weg.
 */
export function kachelFolge(vorher: readonly string[] | null, laeufer: readonly { id: string; raus: boolean }[]): string[] {
  if (!vorher) return [...laeufer.filter(l => !l.raus), ...laeufer.filter(l => l.raus)].map(l => l.id);
  const da = new Set(laeufer.map(l => l.id));
  const bekannt = new Set(vorher);
  return [...vorher.filter(id => da.has(id)), ...laeufer.filter(l => !bekannt.has(l.id)).map(l => l.id)];
}

/** Was sich das Gerät je Event merkt, solange die App offen ist: Reihenfolge und Raster der laufenden Runde. */
interface Gemerkt { runde: string; folge: string[]; rasterFuer?: string; raster?: Raster }
const gemerkt = new Map<string, Gemerkt>();

/**
 * Reihenfolge für die Anzeige: bleibt innerhalb einer Runde (`runde` ist ihr Schlüssel) stehen – auch wenn man
 * zwischendurch ins Leaderboard oder in den Korrekturmodus wechselt.
 */
export function folgeDerRunde(event: string, runde: string, laeufer: readonly { id: string; raus: boolean }[]): string[] {
  const alt = gemerkt.get(event);
  const folge = kachelFolge(alt && alt.runde === runde ? alt.folge : null, laeufer);
  gemerkt.set(event, alt && alt.runde === runde ? { ...alt, folge } : { runde, folge });
  return folge;
}

/**
 * Raster für „Alle“: bleibt innerhalb einer Runde stehen, solange sich die Fläche nicht ändert. Kommt jemand dazu
 * (Nachmeldung) und passt nicht mehr hinein, wird gewischt – die übrigen Kacheln bleiben, wo und wie groß sie sind.
 */
export function rasterDerRunde(event: string, runde: string, anzahl: number, breite: number, hoehe: number, frei = false, variante = ''): Raster {
  const alt = gemerkt.get(event);
  const fuer = `${runde}|${breite}x${hoehe}|${frei}|${variante}`;
  if (alt && alt.runde === runde && alt.rasterFuer === fuer && alt.raster) return alt.raster;
  const raster = kachelRaster(anzahl, breite, hoehe, frei);
  if (alt && alt.runde === runde) gemerkt.set(event, { ...alt, rasterFuer: fuer, raster });
  return raster;
}

/** nur für Tests */
export const vergissKacheln = (): void => gemerkt.clear();
