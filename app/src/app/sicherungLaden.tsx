/*
  Sicherung laden: Datei auswählen, prüfen, laden – eine Datei mit einem Event oder mit allen Events.
  Was es auf diesem Gerät noch nicht gibt, wird sofort geladen. Gibt es ein Event schon, fragt die App pro Event nach:
  „Vorhandenen Stand ersetzen“ oder „Überspringen“. Am Ende steht, was passiert ist (neu geladen, ersetzt,
  übersprungen). So lässt sich auch ein versehentlich zurückgesetztes Event aus seiner Sicherung wiederherstellen.
  Verwendet von „Erster Start“, den App-Einstellungen und den Event-Einstellungen.
*/
import { useCallback, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { leseSicherungen, SpeicherProblem } from '../daten';
import type { Sicherung } from '../daten';
import { Dialog, Knopf, useMeldung } from '../design/bausteine';
import { t } from '../texte/de';
import { useApp } from './kontext';

interface Ablauf {
  /** Events, die es schon gibt und über die noch entschieden wird */
  offen: Sicherung[];
  /** so viele gab es schon (für „Event 2 von 3“) */
  fragen: number;
  neu: string[];
  ersetzt: string[];
  uebersprungen: string[];
}

/** „02.12.2026, 21:40“ */
const wann = (zeit: number) => new Date(zeit).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export function useSicherungLaden(nachLaden: () => void): { oeffnen: () => void; teile: ReactNode } {
  const { speicher } = useApp();
  const melde = useMeldung();
  const tx = t.sicherung;
  const [ablauf, setAblauf] = useState<Ablauf | null>(null);
  const [ergebnis, setErgebnis] = useState<Ablauf | null>(null);
  const dateiFeld = useRef<HTMLInputElement>(null);

  /** Alles entschieden: Bei einem einzelnen neuen Event genügt die kurze Meldung, sonst steht das Ergebnis im Fenster. */
  const fertig = useCallback((a: Ablauf) => {
    setAblauf(null);
    if (a.neu.length === 1 && !a.fragen) melde(tx.geladen(a.neu[0]!));
    else setErgebnis(a);
    if (a.neu.length || a.ersetzt.length) nachLaden();
  }, [melde, nachLaden, tx]);

  const gewaehlt = useCallback(async (datei: File | undefined) => {
    if (!datei) return;
    const gelesen = leseSicherungen(await datei.text());
    if (!gelesen.ok) {
      const grund = gelesen.befunde[0]!;
      melde(grund in tx.fehler ? tx.fehler[grund as keyof typeof tx.fehler] : tx.fehler.sonst, true);
      return;
    }
    // Neues sofort laden; was es schon gibt, wird einzeln nachgefragt.
    const a: Ablauf = { offen: [], fragen: 0, neu: [], ersetzt: [], uebersprungen: [] };
    for (const s of gelesen.sicherungen) {
      try { await speicher.sicherungLaden(s); a.neu.push(s.event.name); }
      catch (e) {
        if (e instanceof SpeicherProblem && e.grund === 'existiert-schon') a.offen.push(s);
        else { melde(tx.fehler.sonst, true); if (a.neu.length) nachLaden(); return; }
      }
    }
    a.fragen = a.offen.length;
    if (a.offen.length) setAblauf(a); else fertig(a);
  }, [melde, speicher, nachLaden, fertig, tx]);

  const entscheide = useCallback(async (ersetzen: boolean) => {
    if (!ablauf) return;
    const [s, ...rest] = ablauf.offen;
    if (!s) return;
    const weiter: Ablauf = { ...ablauf, offen: rest };
    if (ersetzen) {
      try { await speicher.sicherungLaden(s, { ersetzen: true }); weiter.ersetzt = [...ablauf.ersetzt, s.event.name]; }
      catch { melde(tx.fehler.sonst, true); weiter.uebersprungen = [...ablauf.uebersprungen, s.event.name]; }
    } else weiter.uebersprungen = [...ablauf.uebersprungen, s.event.name];
    if (rest.length) setAblauf(weiter); else fertig(weiter);
  }, [ablauf, speicher, melde, fertig, tx]);

  const aktuell = ablauf?.offen[0];
  const liste = (titel: string, namen: string[]) => namen.length > 0 && <p><b>{titel}:</b> {namen.map(n => `„${n}“`).join(', ')}</p>;
  const teile = (
    <>
      <input ref={dateiFeld} type="file" accept=".json,application/json" hidden onChange={e => { void gewaehlt(e.target.files?.[0]); e.target.value = ''; }} />
      {ablauf && aktuell && (
        // Schließen ohne Entscheidung heißt: nichts überschreiben
        <Dialog titel={tx.frage.titel} onSchliessen={() => void entscheide(false)} knoepfe={
          <>
            <Knopf art="neben" onClick={() => void entscheide(false)}>{tx.frage.ueberspringen}</Knopf>
            <Knopf art="gefahr" onClick={() => void entscheide(true)}>{tx.frage.ersetzen}</Knopf>
          </>
        }>
          <p>{tx.frage.text(aktuell.event.name, wann(aktuell.erstelltAm))}</p>
          <p>{tx.frage.folge}</p>
          {ablauf.fragen > 1 && <p>{tx.frage.von(ablauf.fragen - ablauf.offen.length + 1, ablauf.fragen)}</p>}
        </Dialog>
      )}
      {ergebnis && (
        <Dialog titel={ergebnis.neu.length || ergebnis.ersetzt.length ? tx.ergebnis.titel : tx.ergebnis.titelNichts} onSchliessen={() => setErgebnis(null)} knoepfe={<Knopf onClick={() => setErgebnis(null)}>{tx.ergebnis.ok}</Knopf>}>
          {liste(tx.ergebnis.neu, ergebnis.neu)}
          {liste(tx.ergebnis.ersetzt, ergebnis.ersetzt)}
          {liste(tx.ergebnis.uebersprungen, ergebnis.uebersprungen)}
        </Dialog>
      )}
    </>
  );
  return { oeffnen: () => dateiFeld.current?.click(), teile };
}
