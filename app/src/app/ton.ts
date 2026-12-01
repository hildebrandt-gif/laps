/*
  Töne der App. Sie entstehen auf dem Gerät (Web Audio), ohne Dateien und ohne Internet.
  Die Klänge selbst stammen unverändert aus App 2.1 (toene21.ts); hier stehen nur Ein- und Ausgabe.
  Ob Töne an sind, entscheidet der Aufrufer (Option „Töne“ des Events).
*/
import { SOUNDS } from './toene21';

/** „test“ ist der Ton beim Zieleinlauf (zum Probehören im Testlauf). */
export type Ton = 'kasse' | 'trompete' | 'horn' | 'piep' | 'glocke' | 'finale' | 'bonk' | 'test';

let kontext: AudioContext | null = null;
let ausgang: GainNode | null = null;

function bereit(): AudioContext | null {
  try {
    if (!kontext) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      kontext = new AC();
      const druck = kontext.createDynamicsCompressor(); // macht es lauter, ohne zu übersteuern (wie in 2.1)
      druck.threshold.value = -14; druck.ratio.value = 4;
      ausgang = kontext.createGain(); ausgang.gain.value = 1;
      ausgang.connect(druck).connect(kontext.destination);
    }
    if (kontext.state === 'suspended') void kontext.resume();
    return kontext;
  } catch { return null; }
}

/**
 * iPad und iPhone spielen Ton erst nach einer Berührung: Beim ersten Tipp wird der Ton „aufgeweckt“,
 * damit später auch Töne ohne direkte Berührung kommen (Countdown, Zieleinlauf per Scan).
 */
export function weckeTon(): void {
  try { const sitzung = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (sitzung) sitzung.type = 'playback'; } catch { /* nicht überall vorhanden */ }
  const ctx = bereit();
  if (!ctx) return;
  try { const puffer = ctx.createBuffer(1, 1, 22050), quelle = ctx.createBufferSource(); quelle.buffer = puffer; quelle.connect(ctx.destination); quelle.start(0); } catch { /* egal */ }
}

/** Spielt einen Ton. Gibt false zurück, wenn das Gerät keinen Ton abspielen kann. */
export function spieleTon(ton: Ton): boolean {
  const ctx = bereit();
  const klang = (SOUNDS as Record<string, (ctx: AudioContext, aus: AudioNode, t: number) => void>)[ton === 'test' ? 'kasse' : ton];
  if (!ctx || !ausgang || !klang) return false;
  try { klang(ctx, ausgang, ctx.currentTime + 0.02); return true; } catch { return false; }
}
