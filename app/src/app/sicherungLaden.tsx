/*
  Sicherung laden: Datei auswählen, prüfen, laden. Gibt es das Event schon auf diesem Gerät, wird erst nachgefragt.
  Eine Datei mit allen Events (App-Einstellungen) lädt nur Events, die es auf diesem Gerät noch nicht gibt – vorhandene
  bleiben unverändert. Verwendet von „Erster Start“, den App-Einstellungen und den Event-Einstellungen.
*/
import { useCallback, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { leseSicherungen, SpeicherProblem } from '../daten';
import type { Sicherung } from '../daten';
import { Dialog, Knopf, useMeldung } from '../design/bausteine';
import { t } from '../texte/de';
import { useApp } from './kontext';

export function useSicherungLaden(nachLaden: () => void): { oeffnen: () => void; teile: ReactNode } {
  const { speicher } = useApp();
  const melde = useMeldung();
  const [ersetzen, setErsetzen] = useState<Sicherung | null>(null);
  const dateiFeld = useRef<HTMLInputElement>(null);

  const lade = useCallback(async (s: Sicherung, ueberschreiben: boolean) => {
    try {
      await speicher.sicherungLaden(s, { ersetzen: ueberschreiben });
      setErsetzen(null);
      melde(t.sicherung.geladen(s.event.name));
      nachLaden();
    } catch (e) {
      if (e instanceof SpeicherProblem && e.grund === 'existiert-schon') setErsetzen(s); // erst nachfragen
      else melde(t.sicherung.fehler.sonst, true);
    }
  }, [speicher, melde, nachLaden]);

  const gewaehlt = useCallback(async (datei: File | undefined) => {
    if (!datei) return;
    const gelesen = leseSicherungen(await datei.text());
    if (!gelesen.ok) {
      const grund = gelesen.befunde[0]!;
      melde(grund in t.sicherung.fehler ? t.sicherung.fehler[grund as keyof typeof t.sicherung.fehler] : t.sicherung.fehler.sonst, true);
      return;
    }
    const [eine] = gelesen.sicherungen;
    if (gelesen.sicherungen.length === 1 && eine) { await lade(eine, false); return; }
    // alle Events: nur laden, was es hier noch nicht gibt
    let neu = 0, vorhanden = 0;
    for (const s of gelesen.sicherungen) {
      try { await speicher.sicherungLaden(s); neu++; }
      catch (e) { if (e instanceof SpeicherProblem && e.grund === 'existiert-schon') vorhanden++; else { melde(t.sicherung.fehler.sonst, true); return; } }
    }
    melde(t.sicherung.alleGeladen(neu, vorhanden));
    nachLaden();
  }, [lade, melde, speicher, nachLaden]);

  const teile = (
    <>
      <input ref={dateiFeld} type="file" accept=".json,application/json" hidden onChange={e => { void gewaehlt(e.target.files?.[0]); e.target.value = ''; }} />
      {ersetzen && (
        <Dialog titel={t.sicherung.ersetzen.titel} onSchliessen={() => setErsetzen(null)} knoepfe={
          <>
            <Knopf art="neben" onClick={() => setErsetzen(null)}>{t.app.abbrechen}</Knopf>
            <Knopf art="gefahr" onClick={() => void lade(ersetzen, true)}>{t.sicherung.ersetzen.ja}</Knopf>
          </>
        }>{t.sicherung.ersetzen.text(ersetzen.event.name)}</Dialog>
      )}
    </>
  );
  return { oeffnen: () => dateiFeld.current?.click(), teile };
}
