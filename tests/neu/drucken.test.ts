// @vitest-environment jsdom
/*
  Drucken (design/AENDERUNGEN.md, „Drucken auf dem iPhone“): Das Druckfenster wird geöffnet, und die App merkt, wenn ein
  Browser nicht druckt – eingebettete Browser anderer Apps und teils die App auf dem Home-Bildschirm tun beim Aufruf
  einfach nichts. Dann bieten die Druckseiten eine PDF an (Browser-Test „Browser, der nicht drucken kann“).
*/
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DRUCK_FRIST, druckeUndPruefe, kannDrucken, vergissDruck } from '../../app/src/app/drucken';

describe('Drucken: erkennen, ob der Browser wirklich druckt', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vergissDruck();
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  /** Ergebnis der Prüfung, sobald es feststeht; „offen“, solange noch gewartet wird */
  const beobachte = (versuch: Promise<boolean>) => {
    const stand: { ergebnis: boolean | 'offen' } = { ergebnis: 'offen' };
    void versuch.then(druckt => { stand.ergebnis = druckt; });
    return stand;
  };

  it('ein Browser, der sich mit „beforeprint“ meldet, druckt – sofort bekannt, ohne Wartezeit', async () => {
    window.print = () => { window.dispatchEvent(new Event('beforeprint')); };
    const stand = beobachte(druckeUndPruefe());
    await vi.advanceTimersByTimeAsync(0);
    expect(stand.ergebnis).toBe(true);
    expect(kannDrucken()).toBe(true);
  });

  it('ein Browser, dessen Druckfenster die Seite anhält (Computer), druckt', async () => {
    window.print = () => { vi.setSystemTime(Date.now() + 5000); }; // das Fenster war fünf Sekunden offen
    const stand = beobachte(druckeUndPruefe());
    await vi.advanceTimersByTimeAsync(0);
    expect(stand.ergebnis).toBe(true);
  });

  it('meldet sich das Druckfenster erst kurz nach dem Aufruf, zählt das noch', async () => {
    window.print = () => { setTimeout(() => window.dispatchEvent(new Event('beforeprint')), 300); };
    const stand = beobachte(druckeUndPruefe());
    await vi.advanceTimersByTimeAsync(DRUCK_FRIST - 1);
    expect(stand.ergebnis).toBe('offen');
    await vi.advanceTimersByTimeAsync(1);
    expect(stand.ergebnis).toBe(true);
    expect(kannDrucken()).toBe(true);
  });

  it('passiert beim Aufruf nichts, druckt der Browser nicht: Das steht nach einer Sekunde fest und gilt dann für die Sitzung', async () => {
    const aufrufe = vi.fn();
    window.print = aufrufe;
    const stand = beobachte(druckeUndPruefe());
    await vi.advanceTimersByTimeAsync(DRUCK_FRIST - 1);
    expect(stand.ergebnis).toBe('offen');
    await vi.advanceTimersByTimeAsync(1);
    expect(stand.ergebnis).toBe(false);
    expect(kannDrucken()).toBe(false);
    // beim nächsten Mal wird das Druckfenster gar nicht erst versucht
    const noch = beobachte(druckeUndPruefe());
    await vi.advanceTimersByTimeAsync(0);
    expect(noch.ergebnis).toBe(false);
    expect(aufrufe).toHaveBeenCalledTimes(1);
  });

  it('verdeckt das Druckfenster des Geräts die Seite, wird gedruckt – auch ohne „beforeprint“', async () => {
    window.print = () => { vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden'); };
    const stand = beobachte(druckeUndPruefe());
    await vi.advanceTimersByTimeAsync(DRUCK_FRIST);
    expect(stand.ergebnis).toBe(true);
  });

  it('ein Browser ohne Druckfunktion oder mit einem Fehler beim Aufruf druckt nicht', async () => {
    window.print = () => { throw new Error('nicht erlaubt'); };
    const stand = beobachte(druckeUndPruefe());
    await vi.advanceTimersByTimeAsync(0);
    expect(stand.ergebnis).toBe(false);
    vergissDruck();
    (window as unknown as { print: unknown }).print = undefined;
    expect(kannDrucken()).toBe(false);
  });
});
