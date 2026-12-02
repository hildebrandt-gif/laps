/*
  Proberennen starten (design/AENDERUNGEN.md, docs/05): Format wählen, sofort startbereit – ein normales Event mit dem
  Kennzeichen „Probe“ und sechs Beispiel-Läufern, das die echten Ansichten nutzt. Es zählt nie als Event und steht
  nicht in „Meine Events“. Verwendet von „Erster Start“, „Meine Events“ und den App-Einstellungen.
*/
import { useCallback, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Dialog, Knopf, useMeldung } from '../design/bausteine';
import type { FormatId, Regeln } from '../rennlogik';
import { t } from '../texte/de';
import { useApp } from './kontext';
import { geheZu, wegZu } from './weg';

/** Kurze Übungsrunden: Klassisch 1 km von Start bis Ziel, Pace Up 3 Runden à 400 m. */
const REGELN: Partial<Record<FormatId, Partial<Regeln>>> = {
  klassisch: { wertungsart: 'strecke', runden: 1, rundenKm: 1 },
  'pace-up': { runden: 3, rundenKm: 0.4 }
};
const FORMATE: FormatId[] = ['pace-up', 'klassisch'];

export function useProberennen(): { oeffnen: () => void; teile: ReactNode } {
  const { speicher } = useApp();
  const melde = useMeldung();
  const [offen, setOffen] = useState(false);
  const tx = t.proberennen;

  const starte = useCallback(async (format: FormatId) => {
    setOffen(false);
    try {
      const d = await speicher.proberennenAnlegen({ name: tx.name, format, regeln: REGELN[format] ?? {}, namen: [...tx.laeufer] });
      geheZu(wegZu.event(d.event.id));
    } catch { melde(tx.fehler, true); }
  }, [speicher, melde, tx]);

  const teile = offen && (
    <Dialog titel={tx.wahl.titel} onSchliessen={() => setOffen(false)} knoepfe={<Knopf art="neben" onClick={() => setOffen(false)}>{tx.wahl.abbrechen}</Knopf>}>
      <p>{tx.wahl.text}</p>
      <div className="probe-wahl">
        {FORMATE.map(f => (
          <button key={f} type="button" style={{ '--probe-farbe': `var(--format-${f})` } as CSSProperties} onClick={() => void starte(f)}>
            <span aria-hidden="true" /><b>{t.formate[f].name}</b><span>{t.formate[f].regel}</span>
          </button>
        ))}
      </div>
    </Dialog>
  );
  return { oeffnen: () => setOffen(true), teile };
}
