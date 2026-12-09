/*
  Signaltöne nach Michis Auswahl (design/AENDERUNGEN.md, „Signaltöne: Michis Auswahl“, Teil von Teilpaket 2.15).
  Countdown, Start, Hinweis und „Nicht schneller“ bleiben, wie sie waren. Zieleinlauf, Runde abgeschlossen und Rennende
  kommen aus Fassung A der Hörprobe (design/toene/Tonprobe.html), die Glocke aus Fassung C. Geprüft wird hier, was sich
  ohne Lautsprecher prüfen lässt: welche Töne mit welcher Tonhöhe, welchem Abstand und welcher Länge eingeplant werden,
  dass alles über den Begrenzer zum Ausgang geht und dass nur „Runde“ und „Rennende“ das Echo nutzen.
  Wie es klingt, hört nur Michi auf dem iPad.
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Ton } from '../../app/src/app/ton';

/* ---------- Ein Tonausgang, der nur mitschreibt ---------- */
type Schritt = [art: 'setze' | 'linear' | 'exponentiell', wert: number, zeit: number];
class Regler {
  value = 0;
  verlauf: Schritt[] = [];
  setValueAtTime(wert: number, zeit: number) { this.verlauf.push(['setze', wert, zeit]); return this; }
  linearRampToValueAtTime(wert: number, zeit: number) { this.verlauf.push(['linear', wert, zeit]); return this; }
  exponentialRampToValueAtTime(wert: number, zeit: number) { this.verlauf.push(['exponentiell', wert, zeit]); return this; }
  /** höchster eingeplanter Wert */
  get spitze() { return Math.max(this.value, ...this.verlauf.map(([, wert]) => wert)); }
}
class Knoten {
  ziele: (Knoten | Regler)[] = [];
  type = 'sine';
  buffer: unknown = null;
  beginn: number | null = null;
  ende: number | null = null;
  gain = new Regler(); frequency = new Regler(); detune = new Regler(); Q = new Regler(); delayTime = new Regler();
  threshold = new Regler(); knee = new Regler(); ratio = new Regler(); attack = new Regler(); release = new Regler();
  constructor(readonly art: string) {}
  connect<Z extends Knoten | Regler>(ziel: Z): Z { this.ziele.push(ziel); return ziel; }
  start(zeit = 0) { this.beginn = zeit; }
  stop(zeit = 0) { this.ende = zeit; }
  /** Führt von hier ein Weg zu diesem Knoten? */
  erreicht(ziel: Knoten, gesehen = new Set<Knoten>()): boolean {
    if (this === ziel) return true;
    if (gesehen.has(this)) return false;
    gesehen.add(this);
    return this.ziele.some(z => z instanceof Knoten && z.erreicht(ziel, gesehen));
  }
}
class Tonausgang {
  static letzter: Tonausgang | null = null;
  state = 'running';
  currentTime = 0;
  sampleRate = 44100;
  destination = new Knoten('ausgang');
  knoten: Knoten[] = [];
  constructor() { Tonausgang.letzter = this; }
  private neu(art: string) { const k = new Knoten(art); this.knoten.push(k); return k; }
  createGain() { return this.neu('pegel'); }
  createOscillator() { return this.neu('schwinger'); }
  createBiquadFilter() { return this.neu('filter'); }
  createDynamicsCompressor() { return this.neu('begrenzer'); }
  createDelay() { return this.neu('echo'); }
  createBufferSource() { return this.neu('rauschen'); }
  createBuffer(_kanaele: number, laenge: number) { const daten = new Float32Array(laenge); return { length: laenge, getChannelData: () => daten }; }
  resume() { return Promise.resolve(); }
  close() { return Promise.resolve(); }
  arten(art: string) { return this.knoten.filter(k => k.art === art); }
}

type TonModul = typeof import('../../app/src/app/ton');
let ton: TonModul;
/** Spielt einen Ton auf einem frischen Tonausgang und gibt zurück, was eingeplant wurde. */
function spiele(name: Ton) {
  const vorher = Tonausgang.letzter?.knoten.length ?? 0;
  expect(ton.spieleTon(name)).toBe(true);
  const ctx = Tonausgang.letzter!;
  const neu = ctx.knoten.slice(vorher); // nur, was dieser Ton eingeplant hat
  const schwinger = neu.filter(k => k.art === 'schwinger' && k.beginn !== null);
  return {
    ctx, schwinger,
    /** [Tonhöhe, Beginn] aller Schwinger, gerundet */
    plan: schwinger.map(k => [Math.round((k.frequency.value || k.frequency.verlauf[0]![1]) * 100) / 100, Math.round(k.beginn! * 1000) / 1000] as [number, number]),
    echo: ctx.arten('echo')[0]!
  };
}
/** Die Schwinger eines Schlags: Grundton, zwei Obertöne und der kurze helle Anschlag */
const schlag = (f: number, ab: number): [number, number][] => [f, f * 2, f * 4, Math.min(f * 6.3, 9000)].map(x => [Math.round(x * 100) / 100, ab]);

beforeEach(async () => {
  vi.resetModules();
  Tonausgang.letzter = null;
  vi.stubGlobal('window', { AudioContext: Tonausgang });
  ton = await import('../../app/src/app/ton');
});

describe('Michis Auswahl: vier Töne bleiben, vier sind neu', () => {
  it('Countdown, Start, Hinweis und „Nicht schneller“ sind unverändert', () => {
    expect(ton.KLAENGE.countdown).toEqual([{ f: 880, ab: 0, dauer: 0.13 }]);
    expect(ton.KLAENGE.start).toEqual([{ f: 1320, ab: 0, dauer: 0.75 }, { f: 660, ab: 0, dauer: 0.75, laut: 0.55 }]);
    expect(ton.KLAENGE.hinweis).toEqual([{ f: 392, ab: 0, dauer: 0.16, form: 'square' }, { f: 293.66, ab: 0.17, dauer: 0.24, form: 'square' }]);
    expect(ton.KLAENGE.langsamer).toEqual([{ f: 311.13, ab: 0, dauer: 0.28, form: 'posaune' }, { f: 261.63, ab: 0.32, dauer: 0.62, form: 'posaune', bis: 246 }]);
    // so werden sie auch gespielt: reine Töne, Rechteck hinter dem Tiefpass, Posaune mit zwei verstimmten Sägezahn-Tönen je Note
    expect(spiele('countdown').plan).toEqual([[880, 0]]);
    expect(spiele('start').plan).toEqual([[1320, 0], [660, 0]]);
    const hinweis = spiele('hinweis');
    expect(hinweis.plan).toEqual([[392, 0], [293.66, 0.17]]);
    expect(hinweis.schwinger.map(k => k.type)).toEqual(['square', 'square']);
    const langsamer = spiele('langsamer');
    expect(langsamer.schwinger.filter(k => k.type === 'sawtooth').map(k => k.beginn)).toEqual([0, 0, 0.32, 0.32]);
  });

  it('Zieleinlauf (Fassung A): zwei angeschlagene Töne aufwärts, 0,085 s versetzt, der zweite etwas lauter, ohne Nachklang', () => {
    const { plan, schwinger, echo } = spiele('ziel');
    expect(plan).toEqual([...schlag(1318.5, 0), ...schlag(1760, 0.085)]);
    // Grundtöne: 0,2 s und 0,34 s lang, der zweite mit der 1,05-fachen Lautstärke
    const [erster, zweiter] = [schwinger[0]!, schwinger[4]!];
    expect([erster.ende, zweiter.ende].map(x => Math.round(x! * 1000) / 1000)).toEqual([0.25, 0.475]);
    const pegel = (k: Knoten) => (k.ziele[0] as Knoten).gain.spitze;
    expect(pegel(erster)).toBeCloseTo(0.5);
    expect(pegel(zweiter)).toBeCloseTo(0.525);
    // kein Echo: viele Zieleinläufe kurz hintereinander bleiben klar
    expect(schwinger.some(k => k.erreicht(echo))).toBe(false);
  });

  it('Runde abgeschlossen (Fassung A): drei angeschlagene Töne aufwärts, je 0,1 s versetzt, der letzte klingt 0,75 s aus, mit leichtem Echo', () => {
    const { plan, schwinger, echo } = spiele('runde');
    expect(plan).toEqual([...schlag(1046.5, 0), ...schlag(1318.5, 0.1), ...schlag(1568, 0.2)]);
    expect(Math.round(schwinger[8]!.ende! * 1000) / 1000).toBe(1); // 0,2 + 0,75 + 0,05 Nachlauf
    expect(schwinger[0]!.erreicht(echo) && schwinger[8]!.erreicht(echo)).toBe(true);
  });

  it('Glocke (Fassung C): Handglocke auf H4, viermal angeschlagen im Abstand von 0,42 s (das Paar der Hörprobe zweimal: laut, etwas leiser), acht Teiltöne und je ein Anschlag aus Rauschen', () => {
    const { plan, schwinger, ctx, echo } = spiele('glocke');
    expect(ton.GLOCKE_GRUNDTON).toBe(493.88);
    expect(ton.GLOCKE_SCHLAEGE).toEqual([0, 0.42, 0.84, 1.26]);
    const teiltoene = [0.5, 1, 1.2, 1.5, 2, 2.5, 3, 4.2].map(faktor => Math.round(493.88 * faktor * 100) / 100);
    expect(plan).toEqual(ton.GLOCKE_SCHLAEGE.flatMap(ab => teiltoene.map(f => [f, ab])));
    const pegel = (k: Knoten) => (k.ziele[0] as Knoten).gain.spitze;
    // Grundton je Schlag: der zweite und vierte etwas leiser, wie der zweite Schlag der Hörprobe
    [0.42, 0.42 * 0.85, 0.42, 0.42 * 0.85].forEach((soll, i) => expect(pegel(schwinger[i * 8 + 1]!)).toBeCloseTo(soll));
    const anschlaege = ctx.arten('rauschen');
    expect(anschlaege.map(k => k.beginn)).toEqual(ton.GLOCKE_SCHLAEGE);
    expect(anschlaege.every(k => k.buffer !== null)).toBe(true);
    expect(anschlaege.map(k => (k.ziele[0] as Knoten).frequency.value)).toEqual([3000, 3000, 3000, 3000]);
    expect(schwinger.some(k => k.erreicht(echo))).toBe(false);
  });

  it('Rennende (Fassung A): drei kurze Bläsertöne aufwärts, dann ein gehaltener Akkord mit einem hellen angeschlagenen Ton darüber', () => {
    const { schwinger, echo } = spiele('ende');
    const blaeser = schwinger.filter(k => k.type === 'sawtooth');
    // je Bläserton zwei leicht verstimmte Sägezahn-Töne
    expect(blaeser.map(k => [k.frequency.value, k.beginn, k.detune.value])).toEqual(
      [[392, 0], [523.25, 0.14], [659.25, 0.28], [523.25, 0.42], [659.25, 0.42], [783.99, 0.42], [1046.5, 0.42]].flatMap(([f, ab]) => [[f, ab, -6], [f, ab, 6]])
    );
    // die drei kurzen Töne sind 0,14 s lang, der Akkord 1 s
    expect(blaeser.map(k => Math.round((k.ende! - k.beginn!) * 100) / 100)).toEqual([...Array(6).fill(0.17), ...Array(8).fill(1.03)]);
    const heller = schwinger.filter(k => k.type === 'sine');
    expect(heller.map(k => [k.frequency.value, k.beginn])).toEqual(schlag(2093, 0.42));
    expect(blaeser[0]!.erreicht(echo) && heller[0]!.erreicht(echo)).toBe(true);
  });

  it('Längen der Klänge (ohne das leise Echo danach)', () => {
    const laengen = Object.fromEntries((Object.keys(ton.KLAENGE) as Ton[]).map(name => [name, Math.round(ton.klangDauer(name) * 1000) / 1000]));
    expect(laengen).toEqual({ countdown: 0.13, start: 0.75, ziel: 0.425, langsamer: 0.94, hinweis: 0.41, runde: 0.95, glocke: 3.66, ende: 1.42 });
    // der Zieleinlauf bleibt kurz: Bei vielen Einläufen hintereinander überlagert er sich nicht lange
    expect(ton.klangDauer('ziel')).toBeLessThan(0.5);
  });
});

describe('Tonausgang: Begrenzer und Echo wie in der Hörprobe', () => {
  it('alles geht über einen Begrenzer zum Ausgang – auch die unveränderten Töne; nichts umgeht ihn', () => {
    for (const name of Object.keys(ton.KLAENGE) as Ton[]) spiele(name); // derselbe Tonausgang für alle
    const ctx = Tonausgang.letzter!;
    const begrenzer = ctx.arten('begrenzer');
    expect(begrenzer).toHaveLength(1);
    const b = begrenzer[0]!;
    expect([b.threshold.value, b.knee.value, b.ratio.value, b.attack.value, b.release.value]).toEqual([-3, 3, 12, 0.002, 0.12]);
    expect(ctx.knoten.filter(k => k.ziele.includes(ctx.destination))).toEqual([b]);
    const quellen = [...ctx.arten('schwinger'), ...ctx.arten('rauschen')].filter(k => k.beginn !== null);
    expect(quellen.length).toBeGreaterThan(60);
    // alle Quellen erreichen den Begrenzer – bis auf das Vibrato der Posaune, das nur eine Tonhöhe bewegt (zwei Schwinger)
    const vorbei = quellen.filter(k => !k.erreicht(b));
    expect(vorbei).toHaveLength(2);
    expect(vorbei.every(k => k.frequency.value === 5.5 && (k.ziele[0] as Knoten).ziele.every(z => z instanceof Regler))).toBe(true);
    // die Gesamtlautstärke vor dem Begrenzer ist dieselbe wie bisher
    const haupt = ctx.knoten.find(k => k.art === 'pegel' && k.ziele.includes(b))!;
    expect(haupt.gain.value).toBe(0.9);
  });

  it('Echo: kurze Verzögerung von 0,105 s mit gedämpfter Rückführung', () => {
    const { ctx, echo } = spiele('runde');
    expect(echo.delayTime.value).toBe(0.105);
    const daempfer = echo.ziele[0] as Knoten;
    expect([daempfer.art, daempfer.type, daempfer.frequency.value]).toEqual(['filter', 'lowpass', 2400]);
    const rueck = daempfer.ziele.find(z => z instanceof Knoten && z.ziele.includes(echo)) as Knoten;
    expect(rueck.gain.value).toBe(0.3);
    const nass = daempfer.ziele.find(z => z instanceof Knoten && z !== rueck) as Knoten;
    expect(nass.gain.value).toBe(0.24);
    expect(nass.erreicht(ctx.arten('begrenzer')[0]!)).toBe(true);
  });

  it('ohne Tonausgang im Gerät: kein Ton, kein Fehler', async () => {
    vi.resetModules();
    vi.stubGlobal('window', {});
    const ohne = await import('../../app/src/app/ton');
    expect(ohne.spieleTon('ziel')).toBe(false);
  });
});
