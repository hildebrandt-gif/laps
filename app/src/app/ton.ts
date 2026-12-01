/*
  Töne der App. Sie entstehen auf dem Gerät (Web Audio), ohne Dateien und ohne Internet.
  Vorläufige Fassung für das Anlegen eines Events: ein Testton und ein kurzes Signal. Die Töne aus
  App 2.1 (Kasse, Trompete, Schiffshorn, Glocke) werden mit Teilpaket 2.3 übertragen und ersetzen diese.
*/
export type Ton = 'test' | 'horn';

let kontext: AudioContext | null = null;

/** Spielt einen Ton. Gibt false zurück, wenn das Gerät keinen Ton abspielen kann. */
export function spieleTon(ton: Ton): boolean {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return false;
    kontext ??= new AC();
    const ctx = kontext;
    if (ctx.state === 'suspended') void ctx.resume();
    const jetzt = ctx.currentTime;
    const toene = ton === 'horn' ? [[110, 0, 0.9], [165, 0, 0.9]] : [[660, 0, 0.14], [880, 0.16, 0.2]];
    for (const [frequenz, ab, dauer] of toene as [number, number, number][]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = ton === 'horn' ? 'sawtooth' : 'sine';
      o.frequency.value = frequenz;
      g.gain.setValueAtTime(0.0001, jetzt + ab);
      g.gain.exponentialRampToValueAtTime(ton === 'horn' ? 0.25 : 0.3, jetzt + ab + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, jetzt + ab + dauer);
      o.connect(g).connect(ctx.destination);
      o.start(jetzt + ab);
      o.stop(jetzt + ab + dauer + 0.05);
    }
    return true;
  } catch { return false; }
}
