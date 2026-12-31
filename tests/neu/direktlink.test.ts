/*
  Direktlink ins Proberennen (design/AENDERUNGEN.md, „Direktlink ins Proberennen (App)“): „?probe“ öffnet die Auswahl,
  „?probe=classic-race“, „?probe=pace-up“, „?probe=pace-race“ und „?probe=last-one-standing“ starten sofort das Format. Ein unbekannter Wert öffnet
  einfach die App. Im Browser prüft e2e/direktlink.spec.ts den ganzen Weg, auch den allerersten Aufruf.
*/
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { leseDirektlink, nimmDirektlink, ohneDirektlink } from '../../app/src/app/direktlink';
import { dokument } from '../hilfen/html.js';

describe('Direktlink ins Proberennen: was die Adresse verlangt', () => {
  it('„?probe“ öffnet die Auswahl', () => {
    expect(leseDirektlink('?probe')).toEqual({ art: 'wahl' });
    expect(leseDirektlink('?probe=')).toEqual({ art: 'wahl' });
  });

  it('die Formate tragen in der Adresse ihren Namen, nicht die interne Kennung', () => {
    expect(leseDirektlink('?probe=classic-race')).toEqual({ art: 'format', format: 'klassisch' });
    expect(leseDirektlink('?probe=pace-up')).toEqual({ art: 'format', format: 'pace-up' });
    expect(leseDirektlink('?probe=pace-race')).toEqual({ art: 'format', format: 'pace-race' });
    expect(leseDirektlink('?probe=last-one-standing')).toEqual({ art: 'format', format: 'last-one-standing' });
    expect(leseDirektlink('?probe=schaetzlauf')).toEqual({ art: 'format', format: 'schaetzlauf' });
    expect(leseDirektlink('?probe=spendenlauf')).toEqual({ art: 'format', format: 'spendenlauf' });
    expect(leseDirektlink('?probe=stoppuhr')).toEqual({ art: 'format', format: 'stoppuhr' });
    expect(leseDirektlink('?probe=Pace-Up')).toEqual({ art: 'format', format: 'pace-up' }); // Schreibweise egal
    expect(leseDirektlink('?utm_source=x&probe=pace-race')).toEqual({ art: 'format', format: 'pace-race' });
  });

  it('ohne „probe“ oder mit unbekanntem Wert: nichts – die App öffnet sich wie immer', () => {
    for (const zusatz of ['', '?', '?x=1', '?probe=marathon', '?probe=klassisch', '?probe=staffel', '?probe=__proto__', '?probe=constructor', '?proberennen', '?Probe=pace-up']) {
      expect(leseDirektlink(zusatz), zusatz).toBeNull();
    }
  });

  it('danach steht die Adresse ohne den Zusatz da; alles andere bleibt', () => {
    expect(ohneDirektlink('https://go.anyrace.app/?probe')).toBe('/');
    expect(ohneDirektlink('https://go.anyrace.app/?probe=pace-up')).toBe('/');
    expect(ohneDirektlink('https://go.anyrace.app/?probe=pace-up#/einstellungen')).toBe('/#/einstellungen');
    expect(ohneDirektlink('https://go.anyrace.app/?a=1&probe=x&b=2')).toBe('/?a=1&b=2');
  });

  it('ohne Browser (hier im Test) gibt es keinen offenen Auftrag', () => {
    expect(nimmDirektlink()).toBeNull();
  });
});

describe('Die Webseite verweist nur auf Adressen, die die App versteht', () => {
  const seite = dokument(readFileSync(join(import.meta.dirname, '..', '..', 'webseite', 'index.html'), 'utf8'));
  const ziele = [...seite.querySelectorAll('a')].map(a => a.getAttribute('href')!).filter(h => h.startsWith('https://go.anyrace.app/'));

  it('„Proberennen starten“ öffnet die Auswahl, die sechs Formatkarten und die Zeile „Stoppuhr“ starten ihr Format; alle anderen Verweise öffnen die App ohne Zusatz', () => {
    const mitZusatz = ziele.filter(z => z !== 'https://go.anyrace.app/');
    expect(mitZusatz.map(ziel => [ziel, leseDirektlink(new URL(ziel).search)])).toEqual([
      ['https://go.anyrace.app/?probe', { art: 'wahl' }],
      ['https://go.anyrace.app/?probe=classic-race', { art: 'format', format: 'klassisch' }],
      ['https://go.anyrace.app/?probe=pace-up', { art: 'format', format: 'pace-up' }],
      ['https://go.anyrace.app/?probe=pace-race', { art: 'format', format: 'pace-race' }],
      ['https://go.anyrace.app/?probe=last-one-standing', { art: 'format', format: 'last-one-standing' }],
      ['https://go.anyrace.app/?probe=schaetzlauf', { art: 'format', format: 'schaetzlauf' }],
      ['https://go.anyrace.app/?probe=spendenlauf', { art: 'format', format: 'spendenlauf' }],
      ['https://go.anyrace.app/?probe=stoppuhr', { art: 'format', format: 'stoppuhr' }]
    ]);
    expect(ziele.filter(z => z === 'https://go.anyrace.app/')).toHaveLength(4); // „App öffnen“ und dreimal „Kostenlos ausprobieren“
  });
});
