// @ts-nocheck
/*
  Töne aus App 2.1, unverändert übernommen (app-2.1/app.js). Sie werden auf dem Gerät erzeugt (Web Audio),
  ohne Sounddateien – das funktioniert offline.
    kasse     Zieleinlauf: „Kling-Kling“ wie eine alte Registrierkasse
    trompete  Zieleinlauf bei Pace Up, aber nicht schneller: traurige Posaune
    horn / go Rundenstart und Startsignal nach dem Countdown: tiefes Schiffshorn
    piep      Countdown 3 – 2 – 1
    glocke    Glocke zur letzten Runde
    finale    Tarantella zum Rennende
    bonk      Fehlerton (Erfassung nicht gezählt oder zurückgehalten)
  Diese Datei wird nicht typgeprüft, damit der Klang-Code Zeile für Zeile dem Original entspricht.
*/
export const SOUNDS = {
  kasse(ctx, out, t) {
    // mechanisches Klacken der Schublade
    const len = 0.05, buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const noise = ctx.createBufferSource(); noise.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 1.2;
    const ng = ctx.createGain(); ng.gain.value = 0.55;
    noise.connect(bp).connect(ng).connect(out); noise.start(t);
    // zwei helle Glockenschläge „kling – kling“
    [[t + 0.06, 1760], [t + 0.2, 2349]].forEach(([at, f]) => bell(ctx, out, at, f));
  },
  trompete(ctx, out, t) {
    const notes = [[311, 0.3], [294, 0.3], [277, 0.3], [262, 1.2]]; // Es – D – Des – C
    let at = t;
    notes.forEach(([f, dur], i) => {
      const last = i === notes.length - 1;
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 6;
      // „Wah“: Dämpfer öffnen und schließen
      lp.frequency.setValueAtTime(350, at);
      lp.frequency.linearRampToValueAtTime(1500, at + Math.min(0.12, dur * 0.4));
      lp.frequency.linearRampToValueAtTime(600, at + dur);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.3, at + 0.04);
      g.gain.setValueAtTime(0.3, at + dur * 0.75);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      [0, 4].forEach(det => {
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(f, at); o.detune.value = det;
        if (last) {
          o.frequency.linearRampToValueAtTime(f * 0.94, at + dur); // traurig nach unten ziehen
          const lfo = ctx.createOscillator(), lg = ctx.createGain();
          lfo.frequency.value = 5.5; lg.gain.value = 7; lfo.connect(lg).connect(o.frequency);
          lfo.start(at + 0.25); lfo.stop(at + dur);
        }
        o.connect(lp); o.start(at); o.stop(at + dur + 0.02);
      });
      lp.connect(g).connect(out);
      at += dur + 0.04;
    });
  },
  horn(ctx, out, t) {
    shipHorn(ctx, out, t, 1.8);
  },
  // Startsignal nach dem Countdown: Schiffshorn – die Zeit startet mit dem Beginn des Tons
  go(ctx, out, t) {
    shipHorn(ctx, out, t, 1.8);
  },
  // Countdown-Piep (3 – 2 – 1)
  piep(ctx, out, t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.7, t + 0.01);
    g.gain.setValueAtTime(0.7, t + 0.13);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.2);
  },
  // nur zum Probehören: kompletter Countdown
  countdown(ctx, out, t) {
    [0, 1, 2].forEach(i => SOUNDS.piep(ctx, out, t + i));
    SOUNDS.go(ctx, out, t + 3);
  },
  // Glocke zur letzten Runde, wie in der Leichtathletik
  glocke(ctx, out, t) {
    for (let i = 0; i < 8; i++) bell(ctx, out, t + i * 0.19, i % 2 ? 1245 : 1319, 0.75);
  },
  // Pizza-Finale: kurze Tarantella mit Akkordeon-Klang (eigene Melodie)
  finale(ctx, out, t) {
    const E = 0.13; // Achtelnote
    const m = n => 440 * Math.pow(2, (n - 69) / 12);
    const melody = [76, 81, 84, 83, 81, 80,  81, 76, 72, 76, 81, 84,  86, 84, 83, 81, 80, 77,  76, 80, 83];
    const bass = [[45, 0], [40, 3], [45, 6], [40, 9], [38, 12], [40, 15], [40, 18]];
    melody.forEach((n, i) => accordion(ctx, out, t + i * E, m(n), E * 0.92, 0.15));
    const end = t + melody.length * E;
    [69, 72, 76, 81].forEach(n => accordion(ctx, out, end, m(n), 0.9, 0.1));           // Schlussakkord a-Moll
    bass.forEach(([n, step]) => accordion(ctx, out, t + step * E, m(n), E * 1.4, 0.22, true));
    accordion(ctx, out, end, m(45), 0.9, 0.22, true);
  },
  bonk(ctx, out, t) {
    [[220, 0], [165, 0.13]].forEach(([f, off]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + off);
      g.gain.exponentialRampToValueAtTime(0.4, t + off + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + off + 0.12);
      o.connect(g).connect(out); o.start(t + off); o.stop(t + off + 0.13);
    });
  }
};

// Tiefes Schiffshorn: zwei leicht verstimmte tiefe Töne (Schwebung) plus Oktave und Quinte,
// damit es auch über kleine iPad-Lautsprecher kräftig klingt
function shipHorn(ctx, out, t, dur) {
  const shaper = ctx.createWaveShaper(); shaper.curve = softClip(); shaper.oversample = '2x';
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.4;
  lp.frequency.setValueAtTime(500, t);
  lp.frequency.linearRampToValueAtTime(1500, t + 0.25);     // Horn „öffnet“ sich
  lp.frequency.setValueAtTime(1500, t + dur - 0.35);
  lp.frequency.linearRampToValueAtTime(600, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.55, t + 0.07);
  g.gain.setValueAtTime(0.55, t + dur - 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  shaper.connect(lp).connect(g).connect(out);
  [[110, 'sawtooth', 0.55], [110.7, 'sawtooth', 0.45], [220, 'sawtooth', 0.3], [165, 'square', 0.14]].forEach(([f, type, v]) => {
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f * 0.96, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.12);  // tiefes Anblasen
    og.gain.value = v;
    o.connect(og).connect(shaper); o.start(t); o.stop(t + dur + 0.05);
  });
}

function hornBlasts(ctx, out, t, blasts) {
  const shaper = ctx.createWaveShaper(); shaper.curve = softClip(); shaper.oversample = '2x';
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180;
  const master = ctx.createGain(); master.gain.value = 0.38;
  shaper.connect(hp).connect(master).connect(out);
  let at = t;
  blasts.forEach(([dur, gap]) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(1, at + 0.02);
    g.gain.setValueAtTime(1, at + dur - 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    g.connect(shaper);
    [466, 470, 698, 932].forEach(f => {
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 0.93, at);
      o.frequency.exponentialRampToValueAtTime(f, at + 0.05); // kurzes Anblasen
      o.connect(g); o.start(at); o.stop(at + dur + 0.02);
    });
    at += dur + gap;
  });
}

function accordion(ctx, out, t, f, dur, vol, bassNote = false) {
  const g = ctx.createGain(), lp = ctx.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = bassNote ? 900 : 2800;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.setValueAtTime(vol, t + dur * 0.8);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const trem = ctx.createOscillator(), tg = ctx.createGain(); // leichtes Balg-Tremolo
  trem.frequency.value = 6; tg.gain.value = vol * 0.18; trem.connect(tg).connect(g.gain);
  trem.start(t); trem.stop(t + dur);
  (bassNote ? [[f, 'sawtooth', 0]] : [[f, 'sawtooth', -7], [f, 'sawtooth', 7], [f / 2, 'square', 0]]).forEach(([fr, type, det]) => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = fr; o.detune.value = det;
    o.connect(lp); o.start(t); o.stop(t + dur + 0.02);
  });
  lp.connect(g).connect(out);
}

function bell(ctx, out, t, f, scale = 1) {
  // Glocke = Grundton + unharmonische Obertöne, schnell angeschlagen, langsam ausklingend
  [[1, 0.48, 1.0], [2.76, 0.24, 0.55], [5.4, 0.12, 0.28], [8.9, 0.06, 0.14]].forEach(([mul, v, decay]) => {
    const vol = v * scale;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f * mul;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g).connect(out); o.start(t); o.stop(t + decay + 0.02);
  });
}

function softClip() {
  const n = 1024, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(2.2 * x); }
  return c;
}

