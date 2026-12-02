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
 * langsamer   Pace Up, Zieleinlauf nicht schneller als die eigene Runde davor: drei absteigende, weiche Töne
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
  form?: 'sine' | 'square' | 'triangle';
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
  // „Nicht schneller“: 392 → 349 → 311 Hz, warmer Klang mit Obertönen, der letzte Ton länger und leicht absinkend, zusammen etwa 1 s
  langsamer: [
    ...[{ f: 392, ab: 0, dauer: 0.24 }, { f: 349.23, ab: 0.24, dauer: 0.24 }, { f: 311.13, ab: 0.48, dauer: 0.52, bis: 296, klingtAus: true }]
      .flatMap(n => [{ ...n, form: 'triangle' as const }, { ...n, f: n.f * 2, ...(n.bis ? { bis: n.bis * 2 } : {}), laut: 0.28 }, { ...n, f: n.f * 3, ...(n.bis ? { bis: n.bis * 3 } : {}), laut: 0.12 }])
  ],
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

function plane(ctx: AudioContext, ton: Ton, t: number): void {
  for (const n of KLAENGE[ton]) {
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
  const neu = !kontext;
  const ctx = bereit();
  if (!ctx) return;
  if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
  if (neu) {
    try { const puffer = ctx.createBuffer(1, 1, 22050), quelle = ctx.createBufferSource(); quelle.buffer = puffer; quelle.connect(ctx.destination); quelle.start(0); } catch { /* egal */ }
  }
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
