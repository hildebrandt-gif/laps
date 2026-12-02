/*
  Töne der App (design/AENDERUNGEN.md, „Rückmeldungen nach Teilpaket 2.3“).
  Sie entstehen auf dem Gerät (Web Audio), ohne Tondateien und ohne Internet, und erklingen sofort zur Aktion:
  Der Klang wird ohne Vorlauf auf der Uhr des Tonausgangs eingeplant, der Tonausgang bleibt nach dem ersten
  Tippen wach. Ob Töne an sind, entscheidet der Aufrufer (Option „Töne“ des Events).
*/

/**
 * countdown   bei 3, 2, 1 je ein kurzer Ton
 * start       Startsignal bei 0
 * ziel        Zieleinlauf: zwei schnelle aufsteigende Töne
 * langsamer   Pace Up, Zieleinlauf nicht schneller als die eigene Runde davor: trauriger Doppelton im Posaunenklang von App 2.1
 * hinweis     Hinweis (nicht gezählt, offen): zwei tiefe absteigende Töne
 * runde       Runde abgeschlossen: aufsteigender Dreiklang
 * glocke      letzte Runde
 * ende        Rennende: kurze Fanfare
 */
export type Ton = 'countdown' | 'start' | 'ziel' | 'langsamer' | 'hinweis' | 'runde' | 'glocke' | 'ende';

export interface Note {
  /** Frequenz in Hertz */
  f: number;
  /** Beginn in Sekunden nach dem Auslösen */
  ab: number;
  /** Länge in Sekunden */
  dauer: number;
  /** Klangfarbe; ohne Angabe ein reiner Ton */
  form?: 'sine' | 'square' | 'triangle' | 'posaune';
  /** Lautstärke 0–1 */
  laut?: number;
  /** klingt über die ganze Länge aus (Glocke, gehaltener Schlusston) */
  klingtAus?: boolean;
  /** Die Tonhöhe sinkt bis zum Ende auf diese Frequenz ab. */
  bis?: number;
}

const C5 = 523.25, E5 = 659.25, G5 = 783.99, G4 = 392, D4 = 293.66;

/** Die Klänge als Noten. Alle schwingen weich ein und aus (kein Knacken). */
export const KLAENGE: Record<Ton, Note[]> = {
  countdown: [{ f: 880, ab: 0, dauer: 0.13 }],
  start: [{ f: 1320, ab: 0, dauer: 0.75 }, { f: 660, ab: 0, dauer: 0.75, laut: 0.55 }],
  ziel: [{ f: 1175, ab: 0, dauer: 0.11 }, { f: 1568, ab: 0.11, dauer: 0.14 }],
  // „Nicht schneller“: trauriger Doppelton Es – C im Posaunenklang von App 2.1 (dort vier Töne), der zweite Ton
  // länger, nach unten gezogen und mit leichtem Vibrato; zusammen knapp 1 s
  langsamer: [{ f: 311.13, ab: 0, dauer: 0.28, form: 'posaune' }, { f: 261.63, ab: 0.32, dauer: 0.62, form: 'posaune', bis: 246 }],
  hinweis: [{ f: G4, ab: 0, dauer: 0.16, form: 'square' }, { f: D4, ab: 0.17, dauer: 0.24, form: 'square' }],
  runde: [{ f: C5, ab: 0, dauer: 0.13 }, { f: E5, ab: 0.12, dauer: 0.13 }, { f: G5, ab: 0.24, dauer: 0.34, klingtAus: true }],
  // Glocke: Grundton mit den Obertönen einer Glocke, etwa 1,5 Sekunden Ausklang
  glocke: [
    { f: 880, ab: 0, dauer: 1.5, klingtAus: true }, { f: 1760, ab: 0, dauer: 1.1, laut: 0.45, klingtAus: true },
    { f: 2429, ab: 0, dauer: 0.8, laut: 0.3, klingtAus: true }, { f: 3590, ab: 0, dauer: 0.5, laut: 0.18, klingtAus: true }
  ],
  ende: [
    { f: G4, ab: 0, dauer: 0.13, form: 'triangle' }, { f: C5, ab: 0.13, dauer: 0.13, form: 'triangle' }, { f: E5, ab: 0.26, dauer: 0.13, form: 'triangle' },
    { f: G5, ab: 0.39, dauer: 0.7, form: 'triangle', klingtAus: true }, { f: C5, ab: 0.39, dauer: 0.7, laut: 0.4, klingtAus: true }
  ]
};

/** Länge eines Klangs in Sekunden. */
export const klangDauer = (ton: Ton): number => Math.max(...KLAENGE[ton].map(n => n.ab + n.dauer));

const EIN = 0.006; // Einschwingen in Sekunden
let kontext: AudioContext | null = null;
let ausgang: GainNode | null = null;
let weich: BiquadFilterNode | null = null;

function bereit(): AudioContext | null {
  try {
    if (!kontext) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      kontext = new AC({ latencyHint: 'interactive' });
      ausgang = kontext.createGain();
      ausgang.gain.value = 0.9;
      ausgang.connect(kontext.destination);
      weich = kontext.createBiquadFilter(); // nimmt dem Rechteck-Klang die Schärfe
      weich.type = 'lowpass';
      weich.frequency.value = 1400;
      weich.connect(ausgang);
    }
    return kontext;
  } catch { return null; }
}

/** Posaune wie in App 2.1: zwei leicht verstimmte Sägezahn-Töne hinter einem Dämpfer, der sich öffnet und schließt („Wah“). */
function posaune(ctx: AudioContext, n: Note, t0: number): void {
  const t1 = t0 + n.dauer;
  const pegel = ctx.createGain();
  const daempfer = ctx.createBiquadFilter();
  daempfer.type = 'lowpass';
  daempfer.Q.value = 6;
  daempfer.frequency.setValueAtTime(350, t0);
  daempfer.frequency.linearRampToValueAtTime(1500, t0 + Math.min(0.12, n.dauer * 0.4));
  daempfer.frequency.linearRampToValueAtTime(600, t1);
  const laut = 0.3 * (n.laut ?? 1);
  pegel.gain.setValueAtTime(0.0001, t0);
  pegel.gain.exponentialRampToValueAtTime(laut, t0 + 0.04);
  pegel.gain.setValueAtTime(laut, t0 + n.dauer * 0.75);
  pegel.gain.exponentialRampToValueAtTime(0.0001, t1);
  for (const verstimmt of [0, 4]) {
    const quelle = ctx.createOscillator();
    quelle.type = 'sawtooth';
    quelle.frequency.setValueAtTime(n.f, t0);
    quelle.detune.value = verstimmt;
    if (n.bis) {
      quelle.frequency.linearRampToValueAtTime(n.bis, t1); // traurig nach unten ziehen
      const vibrato = ctx.createOscillator(), hub = ctx.createGain();
      vibrato.frequency.value = 5.5;
      hub.gain.value = 7;
      vibrato.connect(hub).connect(quelle.frequency);
      vibrato.start(t0 + Math.min(0.25, n.dauer / 2));
      vibrato.stop(t1);
    }
    quelle.connect(daempfer);
    quelle.start(t0);
    quelle.stop(t1 + 0.02);
  }
  daempfer.connect(pegel).connect(ausgang!);
}

function plane(ctx: AudioContext, ton: Ton, t: number): void {
  for (const n of KLAENGE[ton]) {
    if (n.form === 'posaune') { posaune(ctx, n, t + n.ab); continue; }
    const quelle = ctx.createOscillator();
    quelle.type = n.form ?? 'sine';
    quelle.frequency.value = n.f;
    if (n.bis) { quelle.frequency.setValueAtTime(n.f, t + n.ab); quelle.frequency.linearRampToValueAtTime(n.bis, t + n.ab + n.dauer); }
    const pegel = ctx.createGain();
    const laut = (n.laut ?? 1) * (n.form === 'square' ? 0.3 : 0.5);
    const t0 = t + n.ab, t1 = t0 + n.dauer;
    pegel.gain.setValueAtTime(0, t0);
    pegel.gain.linearRampToValueAtTime(laut, t0 + EIN);
    if (n.klingtAus) pegel.gain.exponentialRampToValueAtTime(0.0001, t1);
    else {
      pegel.gain.setValueAtTime(laut, t1 - Math.min(0.04, n.dauer / 3));
      pegel.gain.linearRampToValueAtTime(0, t1);
    }
    quelle.connect(pegel).connect(n.form === 'square' ? weich! : ausgang!);
    quelle.start(t0);
    quelle.stop(t1 + 0.03);
  }
}

/**
 * iPad und iPhone spielen Ton erst nach einer Berührung. Bei jeder Berührung wird der Tonausgang geweckt bzw. wach
 * gehalten – so kommen auch Töne ohne direkte Berührung (Countdown, Scan) und nach einer Pause ohne Verzögerung.
 */
export function weckeTon(): void {
  try { const sitzung = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (sitzung && sitzung.type !== 'playback') sitzung.type = 'playback'; } catch { /* nicht überall vorhanden */ }
  if (kontext && (kontext.state === 'closed' || haengt(kontext))) verwerfe();
  const ctx = bereit();
  if (!ctx) return;
  if (ctx.state !== 'running') {
    void ctx.resume().catch(() => undefined);
    // der stille Anstoß, mit dem iPad und iPhone den Tonausgang bei einer Berührung freigeben
    try { const puffer = ctx.createBuffer(1, 1, 22050), quelle = ctx.createBufferSource(); quelle.buffer = puffer; quelle.connect(ctx.destination); quelle.start(0); } catch { /* egal */ }
  }
}

/*
  Auf dem iPad kann der Tonausgang nach einem Wechsel der App oder einer Unterbrechung hängen bleiben: Er meldet
  „läuft“, seine Uhr steht aber, und es erklingt nichts, bis die App neu geöffnet wird. Deshalb wird bei jeder
  Berührung geprüft, ob die Uhr seit der letzten Prüfung weitergelaufen ist. Steht sie, wird der Tonausgang
  verworfen und neu geöffnet.
*/
let marke: { zeit: number; uhr: number } | null = null;
/** Vergleichspunkt neu setzen (z. B. wenn die App wieder sichtbar wird: Im Hintergrund darf die Uhr stehen). */
export function merkeTonUhr(): void {
  marke = kontext && kontext.state === 'running' ? { zeit: performance.now(), uhr: kontext.currentTime } : null;
}
function haengt(ctx: AudioContext): boolean {
  if (ctx.state !== 'running') { marke = null; return false; }
  const jetzt = performance.now();
  const alt = marke;
  marke = { zeit: jetzt, uhr: ctx.currentTime };
  if (!alt) return false;
  const vergangen = (jetzt - alt.zeit) / 1000;
  return vergangen >= 0.3 && ctx.currentTime - alt.uhr < 0.05;
}
function verwerfe(): void {
  try { void kontext?.close().catch(() => undefined); } catch { /* egal */ }
  kontext = null; ausgang = null; weich = null; marke = null;
}

/**
 * Spielt einen Ton, sofort oder um „nach“ Sekunden versetzt (für Folgen wie Countdown und Startsignal).
 * Gibt false zurück, wenn das Gerät keinen Ton abspielen kann.
 */
export function spieleTon(ton: Ton, nach = 0): boolean {
  const ctx = bereit();
  if (!ctx || !ausgang) return false;
  try {
    (window as unknown as { __lapsTon?: (ton: Ton) => void }).__lapsTon?.(ton); // nur für die automatischen Tests
    if (ctx.state === 'running') plane(ctx, ton, ctx.currentTime + nach);
    else void ctx.resume().then(() => plane(ctx, ton, ctx.currentTime + nach)).catch(() => undefined);
    return true;
  } catch { return false; }
}

const warte = (ms: number) => new Promise<void>(fertig => setTimeout(fertig, ms));

/**
 * Spielt einen Ton und prüft, ob er wirklich gestartet ist: Der Tonausgang muss laufen und seine Uhr muss
 * weiterlaufen. Für die Hörprobe im Testlauf – dort darf der Punkt nur grün werden, wenn auch etwas erklingt.
 * Läuft der Tonausgang nicht, wird er verworfen; der nächste Tipp öffnet ihn neu.
 */
export async function spieleTonGeprueft(ton: Ton): Promise<boolean> {
  weckeTon();
  const ctx = bereit();
  if (!ctx) return false;
  if (ctx.state !== 'running') await Promise.race([ctx.resume().catch(() => undefined), warte(400)]);
  if (ctx.state !== 'running') { verwerfe(); return false; }
  const vorher = ctx.currentTime;
  if (!spieleTon(ton)) return false;
  await warte(150);
  if (kontext !== ctx || ctx.state !== 'running' || ctx.currentTime - vorher < 0.05) { verwerfe(); return false; }
  return true;
}
