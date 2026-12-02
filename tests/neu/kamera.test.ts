/*
  Kamera-Scan: Solange ein QR-Code im Bild bleibt, wird er nur einmal gemeldet. Erst wenn er 5 Sekunden lang nicht
  zu sehen war, gilt er wieder als neu (so lange wie der Doppelscanschutz der Rennlogik).
*/
import { describe, expect, it } from 'vitest';
import { SCAN_PAUSE_MS, scanFilter } from '../../app/src/app/kamera';
import { DOPPELSCHUTZ_MS } from '../../app/src/rennlogik/schutz';

describe('Kamera: derselbe Code im Bild zählt nur einmal', () => {
  it('meldet einen Code beim ersten Mal und dann nicht mehr, solange er im Bild bleibt', () => {
    const neu = scanFilter();
    expect(neu('LAPS001', 0)).toBe(true);
    // die Kamera liest etwa zehnmal pro Sekunde – auch nach einer Minute im Bild bleibt es bei einer Meldung
    for (let ms = 100; ms <= 60_000; ms += 100) expect(neu('LAPS001', ms)).toBe(false);
  });

  it('meldet ihn wieder, wenn er 5 Sekunden lang nicht zu sehen war – vorher nicht', () => {
    const neu = scanFilter();
    expect(neu('LAPS001', 0)).toBe(true);
    expect(neu('LAPS001', 1000)).toBe(false);
    expect(neu('LAPS001', 1000 + SCAN_PAUSE_MS - 1)).toBe(false); // kurz verdeckt
    expect(neu('LAPS001', 1000 + 2 * SCAN_PAUSE_MS)).toBe(true);  // nächste Runde
  });

  it('behandelt jeden Code für sich, auch wenn zwei abwechselnd gelesen werden', () => {
    const neu = scanFilter();
    expect(neu('LAPS001', 0)).toBe(true);
    expect(neu('LAPS002', 100)).toBe(true);
    expect(neu('LAPS001', 200)).toBe(false);
    expect(neu('LAPS002', 300)).toBe(false);
    expect(neu('IRGENDWAS', 400)).toBe(true); // unbekannte Codes werden genauso nur einmal gemeldet
    expect(neu('IRGENDWAS', 500)).toBe(false);
  });

  it('wartet so lange wie der Doppelscanschutz', () => {
    expect(SCAN_PAUSE_MS).toBe(DOPPELSCHUTZ_MS);
  });
});
