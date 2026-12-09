/*
  Töne der App (design/AENDERUNGEN.md, „Rückmeldungen nach Teilpaket 2.3“ und „Signaltöne: Michis Auswahl“, Teilpaket 2.15).
  Sie entstehen auf dem Gerät (Web Audio), ohne Tondateien und ohne Internet, und erklingen sofort zur Aktion:
  Der Klang wird ohne Vorlauf auf der Uhr des Tonausgangs eingeplant, der Tonausgang bleibt nach dem ersten
  Tippen wach. Ob Töne an sind, entscheidet der Aufrufer (Option „Töne“ des Events).

  Countdown, Start, Hinweis und „Nicht schneller“ sind seit 2.3 unverändert (Noten). Zieleinlauf, Runde abgeschlossen,
  Glocke und Rennende stammen aus der Hörprobe design/toene/Tonprobe.html (Fassung A, die Glocke aus Fassung C) und
  sind von dort übernommen, damit sie genauso klingen: dieselben Klangfarben, dasselbe Echo, derselbe Begrenzer.
*/

/**
 * countdown   bei 3, 2, 1 je ein kurzer Ton
 * start       Startsignal bei 0
 * ziel        Zieleinlauf: zwei angeschlagene Töne aufwärts, ohne Nachklang
 * langsamer   Pace Up, Zieleinlauf nicht schneller als die eigene Runde davor: trauriger Doppelton im Posaunenklang von App 2.1
 * hinweis     Hinweis (nicht gezählt, offen): zwei tiefe absteigende Töne
 * runde       Runde abgeschlossen: drei angeschlagene Töne aufwärts, der letzte klingt aus
 * glocke      letzte Runde bei fester Rundenzahl: Handglocke, viermal angeschlagen
 * ende        Rennende: drei kurze Bläsertöne aufwärts, dann ein gehaltener Akkord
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

/**
 * Klangfarben der Hörprobe (dort die Funktionen schlag, blech, glocke und tick):
 * schlag   wie ein angeschlagener Metallstab: Grundton, zwei Obertöne und ein sehr kurzer heller Anschlag
 * blech    Bläserklang: zwei leicht verstimmte Sägezahn-Töne hinter einem Tiefpass, der sich öffnet
 * glocke   die acht Teiltöne einer gegossenen Glocke über dem Grundton f
 * tick     kurzer Anschlag aus gefiltertem Rauschen (mitte = Mittenfrequenz des Filters)
 * „raum“ ist der Anteil, der zusätzlich ins Echo geht (ohne Angabe keiner).
 */
export type Stimme =
  | { art: 'schlag' | 'blech'; f: number; ab: number; dauer: number; laut: number; raum?: number }
  | { art: 'glocke'; f: number; ab: number; laut: number }
  | { art: 'tick'; mitte: number; ab: number; laut: number };

export type Klang = Note | Stimme;

const C5 = 523.25, E5 = 659.25, G5 = 783.99, G4 = 392, D4 = 293.66;
/** Grundton der Glocke: H4. Offen ist nur, ob sie einen Ton tiefer (A4, 440 Hz) gestimmt wird; bis dahin gilt H4. */
export const GLOCKE_GRUNDTON = 493.88;
/** Die vier Schläge der Glocke, im Abstand der Hörprobe (0,42 s) */
export const GLOCKE_SCHLAEGE = [0, 0.42, 0.84, 1.26];
/** Teiltöne der Glocke: Vielfaches des Grundtons, Stärke, Ausklang in Sekunden */
const GLOCKE_TEILTOENE: [faktor: number, staerke: number, dauer: number][] = [
  [0.5, 0.22, 2.4], [1, 0.42, 2.2], [1.2, 0.22, 1.6], [1.5, 0.14, 1.3], [2, 0.24, 1.1], [2.5, 0.09, 0.8], [3, 0.1, 0.6], [4.2, 0.05, 0.4]
];
const TICK_DAUER = 0.03;

/** Die Klänge. Alle schwingen weich ein und aus (kein Knacken). */
export const KLAENGE: Record<Ton, Klang[]> = {
  countdown: [{ f: 880, ab: 0, dauer: 0.13 }],
  start: [{ f: 1320, ab: 0, dauer: 0.75 }, { f: 660, ab: 0, dauer: 0.75, laut: 0.55 }],
  // Zieleinlauf (Fassung A): zwei Schläge aufwärts, ohne Echo, damit viele Zieleinläufe kurz hintereinander klar bleiben
  ziel: [{ art: 'schlag', f: 1318.5, ab: 0, dauer: 0.2, laut: 1 }, { art: 'schlag', f: 1760, ab: 0.085, dauer: 0.34, laut: 1.05 }],
  // „Nicht schneller“: trauriger Doppelton Es – C im Posaunenklang von App 2.1 (dort vier Töne), der zweite Ton
  // länger, nach unten gezogen und mit leichtem Vibrato; zusammen knapp 1 s
  langsamer: [{ f: 311.13, ab: 0, dauer: 0.28, form: 'posaune' }, { f: 261.63, ab: 0.32, dauer: 0.62, form: 'posaune', bis: 246 }],
  hinweis: [{ f: G4, ab: 0, dauer: 0.16, form: 'square' }, { f: D4, ab: 0.17, dauer: 0.24, form: 'square' }],
  // Runde abgeschlossen (Fassung A): drei Schläge aufwärts, der letzte klingt 0,75 s aus, mit leichtem Echo
  runde: [
    { art: 'schlag', f: 1046.5, ab: 0, dauer: 0.3, laut: 0.9, raum: 0.3 }, { art: 'schlag', f: 1318.5, ab: 0.1, dauer: 0.3, laut: 0.9, raum: 0.3 },
    { art: 'schlag', f: 1568, ab: 0.2, dauer: 0.75, laut: 1, raum: 0.4 }
  ],
  // Glocke (Fassung C): Handglocke, viermal angeschlagen. Die Hörprobe schlägt zweimal an (der zweite Schlag etwas leiser);
  // hier folgt dasselbe Paar im selben Takt ein zweites Mal. Zu jedem Schlag gehört ein kurzer Anschlag.
  glocke: GLOCKE_SCHLAEGE.flatMap((ab, i): Stimme[] => [
    { art: 'glocke', f: GLOCKE_GRUNDTON, ab, laut: i % 2 ? 0.85 : 1 }, { art: 'tick', mitte: 3000, ab, laut: i % 2 ? 0.13 : 0.16 }
  ]),
  // Rennende (Fassung A): drei kurze Bläsertöne aufwärts, dann ein gehaltener Akkord mit einem hellen Schlag darüber
  ende: [
    { art: 'blech', f: G4, ab: 0, dauer: 0.14, laut: 0.9, raum: 0.25 }, { art: 'blech', f: C5, ab: 0.14, dauer: 0.14, laut: 0.9, raum: 0.25 },
    { art: 'blech', f: E5, ab: 0.28, dauer: 0.14, laut: 0.9, raum: 0.25 },
    { art: 'blech', f: C5, ab: 0.42, dauer: 1, laut: 0.75, raum: 0.25 }, { art: 'blech', f: E5, ab: 0.42, dauer: 1, laut: 0.75, raum: 0.25 },
    { art: 'blech', f: G5, ab: 0.42, dauer: 1, laut: 0.75, raum: 0.25 }, { art: 'blech', f: 1046.5, ab: 0.42, dauer: 1, laut: 0.6, raum: 0.25 },
    { art: 'schlag', f: 2093, ab: 0.42, dauer: 1, laut: 0.5, raum: 0.4 }
  ]
};

const laenge = (k: Klang): number => !('art' in k) || k.art === 'schlag' || k.art === 'blech' ? k.dauer
  : k.art === 'glocke' ? Math.max(...GLOCKE_TEILTOENE.map(([, , dauer]) => dauer)) : TICK_DAUER;
/** Länge eines Klangs in Sekunden (ohne das leise Echo danach). */
export const klangDauer = (ton: Ton): number => Math.max(...KLAENGE[ton].map(k => k.ab + laenge(k)));

const EIN = 0.006; // Einschwingen in Sekunden
let kontext: AudioContext | null = null;
let ausgang: GainNode | null = null;
let weich: BiquadFilterNode | null = null;
let raum: GainNode | null = null;
let rauschen: AudioBuffer | null = null;

function bereit(): AudioContext | null {
  try {
    if (!kontext) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC({ latencyHint: 'interactive' });
      // Begrenzer am Ausgang wie in der Hörprobe: fängt Spitzen ab, wenn viele Töne zusammenfallen (nichts verzerrt)
      const grenze = ctx.createDynamicsCompressor();
      grenze.threshold.value = -3; grenze.knee.value = 3; grenze.ratio.value = 12; grenze.attack.value = 0.002; grenze.release.value = 0.12;
      const haupt = ctx.createGain();
      haupt.gain.value = 0.9;
      haupt.connect(grenze);
      grenze.connect(ctx.destination);
      // Raum: ein kurzes, gedämpftes Echo (nur für die Klänge, die es in der Hörprobe nutzen)
      const raumEin = ctx.createGain();
      const echo = ctx.createDelay(0.5), rueck = ctx.createGain(), daempfer = ctx.createBiquadFilter(), nass = ctx.createGain();
      echo.delayTime.value = 0.105;
      rueck.gain.value = 0.3;
      daempfer.type = 'lowpass';
      daempfer.frequency.value = 2400;
      nass.gain.value = 0.24;
      raumEin.connect(echo); echo.connect(daempfer); daempfer.connect(rueck); rueck.connect(echo); daempfer.connect(nass); nass.connect(haupt);
      const filter = ctx.createBiquadFilter(); // nimmt dem Rechteck-Klang die Schärfe
      filter.type = 'lowpass';
      filter.frequency.value = 1400;
      filter.connect(haupt);
      // Rauschen für den Anschlag der Glocke
      const puffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.06), ctx.sampleRate);
      const daten = puffer.getChannelData(0);
      for (let i = 0; i < daten.length; i++) daten[i] = Math.random() * 2 - 1;
      kontext = ctx; ausgang = haupt; weich = filter; raum = raumEin; rauschen = puffer;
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

/* ---------- Klangfarben der Hörprobe (design/toene/Tonprobe.html), unverändert übernommen ---------- */

/** Zum Ausgang, und mit dem Anteil „anteil“ zusätzlich ins Echo. */
function aus(ctx: AudioContext, knoten: AudioNode, anteil = 0): void {
  knoten.connect(ausgang!);
  if (anteil) { const abzweig = ctx.createGain(); abzweig.gain.value = anteil; knoten.connect(abzweig); abzweig.connect(raum!); }
}
/** Hülle: schneller Anschlag, kurz auf voller Lautstärke halten (trägt draußen weiter), dann ausklingen. */
function huelle(pegel: GainNode, t: number, dauer: number, spitze: number, ein = 0.004, halt = 0): void {
  pegel.gain.setValueAtTime(0.0001, t);
  pegel.gain.linearRampToValueAtTime(spitze, t + ein);
  if (halt) pegel.gain.setValueAtTime(spitze, t + ein + halt);
  pegel.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
}
/** Ein reiner Teilton mit Hülle. */
function teil(ctx: AudioContext, f: number, t: number, dauer: number, laut: number, anteil = 0, halt = 0): void {
  const quelle = ctx.createOscillator(), pegel = ctx.createGain();
  quelle.frequency.value = f;
  huelle(pegel, t, dauer, laut, 0.004, halt);
  quelle.connect(pegel);
  aus(ctx, pegel, anteil);
  quelle.start(t);
  quelle.stop(t + dauer + 0.05);
}
function schlag(ctx: AudioContext, f: number, t: number, dauer: number, laut: number, anteil = 0): void {
  const halt = Math.min(0.07, dauer * 0.3);
  teil(ctx, f, t, dauer, 0.5 * laut, anteil, halt);
  teil(ctx, f * 2, t, dauer * 0.6, 0.16 * laut, anteil, halt * 0.6);
  teil(ctx, f * 4, t, dauer * 0.3, 0.10 * laut, anteil);
  teil(ctx, Math.min(f * 6.3, 9000), t, 0.035, 0.07 * laut, 0); // Anschlag
}
function blech(ctx: AudioContext, f: number, t: number, dauer: number, laut: number, anteil = 0): void {
  const filter = ctx.createBiquadFilter(), pegel = ctx.createGain(), ende = t + dauer;
  filter.type = 'lowpass';
  filter.Q.value = 1.6;
  filter.frequency.setValueAtTime(500, t);
  filter.frequency.linearRampToValueAtTime(Math.min(f * 5.5, 4200), t + 0.07);
  filter.frequency.linearRampToValueAtTime(Math.min(f * 3, 2600), ende);
  const spitze = 0.24 * laut;
  pegel.gain.setValueAtTime(0.0001, t);
  pegel.gain.linearRampToValueAtTime(spitze, t + 0.03);
  pegel.gain.setValueAtTime(spitze, Math.max(t + 0.04, ende - 0.1));
  pegel.gain.linearRampToValueAtTime(0.0001, ende);
  for (const verstimmt of [-6, 6]) {
    const quelle = ctx.createOscillator();
    quelle.type = 'sawtooth';
    quelle.frequency.value = f;
    quelle.detune.value = verstimmt;
    quelle.connect(filter);
    quelle.start(t);
    quelle.stop(ende + 0.03);
  }
  filter.connect(pegel);
  aus(ctx, pegel, anteil);
}
function glocke(ctx: AudioContext, f: number, t: number, laut: number): void {
  for (const [faktor, staerke, dauer] of GLOCKE_TEILTOENE) teil(ctx, f * faktor, t, dauer, staerke * laut);
}
function tick(ctx: AudioContext, t: number, mitte: number, laut: number): void {
  const quelle = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), pegel = ctx.createGain();
  quelle.buffer = rauschen;
  filter.type = 'bandpass';
  filter.frequency.value = mitte;
  filter.Q.value = 1.3;
  pegel.gain.setValueAtTime(0.0001, t);
  pegel.gain.linearRampToValueAtTime(laut, t + 0.0015);
  pegel.gain.exponentialRampToValueAtTime(0.0001, t + TICK_DAUER);
  quelle.connect(filter);
  filter.connect(pegel);
  pegel.connect(ausgang!);
  quelle.start(t);
  quelle.stop(t + 0.05);
}
function stimme(ctx: AudioContext, s: Stimme, t: number): void {
  switch (s.art) {
    case 'schlag': schlag(ctx, s.f, t, s.dauer, s.laut, s.raum); break;
    case 'blech': blech(ctx, s.f, t, s.dauer, s.laut, s.raum); break;
    case 'glocke': glocke(ctx, s.f, t, s.laut); break;
    case 'tick': tick(ctx, t, s.mitte, s.laut); break;
  }
}

function plane(ctx: AudioContext, ton: Ton, t: number): void {
  for (const n of KLAENGE[ton]) {
    if ('art' in n) { stimme(ctx, n, t + n.ab); continue; }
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
  kontext = null; ausgang = null; weich = null; raum = null; rauschen = null; marke = null;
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
