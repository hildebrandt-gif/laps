/*
  Proberennen starten (design/AENDERUNGEN.md, docs/05): Format wählen, sofort startbereit – ein normales Event mit dem
  Kennzeichen „Probe“ und sechs Beispiel-Läufern, das die echten Ansichten nutzt. Es zählt nie als Event und steht
  nicht in „Meine Events“. Verwendet von „Erster Start“, „Meine Events“ und den App-Einstellungen – und vom
  Direktlink der Webseite (app/direktlink.ts, „?probe“ und „?probe=pace-up“).
*/
import { useCallback, useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Dialog, Knopf, useMeldung } from '../design/bausteine';
import { mitDurchfahrten } from '../rennlogik';
import type { FormatId, Regeln } from '../rennlogik';
import { t } from '../texte/de';
import { nimmDirektlink } from './direktlink';
import { useApp } from './kontext';
import { zaehlePunkt } from './messung';
import { geheZu, wegZu } from './weg';

/**
 * Kurze Übungsrunden: Klassisch 1 km von Start bis Ziel, Pace Up 3 Runden à 400 m, Pace Race 400 m mit Limit 2:00, jede Runde
 * 0:30 kürzer, Last One Standing 400 m alle 3 Minuten (Teilpaket 3.1), Schätzlauf 200 m (Teilpaket 3.3), Spendenlauf 3 Minuten (3.4), Stoppuhr mit Runden à 400 m (3.5).
 */
const REGELN: Partial<Record<FormatId, Partial<Regeln>>> = {
  klassisch: { wertungsart: 'strecke', runden: 1, rundenKm: 1 },
  'pace-up': { runden: 3, rundenKm: 0.4 },
  'pace-race': { rundenKm: 0.4, limitSek: 120, limitSchritt: 30 },
  'last-one-standing': { rundenKm: 0.4, limitSek: 180 },
  // Schätzlauf: 200 m mit kurzen Prognosen (0:20 bis 0:45), damit man beim Ausprobieren wirklich schätzen kann – wer die
  // Beispiel-Läufer nach ein paar Sekunden antippt, bekäme bei 5 km sonst Abweichungen wie „−23:58“ (Michi, 16.12.2026).
  // Das Ergebnis der Vorlage (Lina −0:04 …) bleibt in den Tests, mit vorgegebenen Zeiten.
  schaetzlauf: { wertungsart: 'strecke', runden: 1, rundenKm: 0.2, schaetzung: 'eigene' },
  // Spendenlauf: das Beispiel der Vorlage (400 m, Spendenziel 100 €), aber nur 3 Minuten statt 30 (Teilpaket 3.4)
  spendenlauf: { wertungsart: 'zeit', runden: 1, rundenKm: 0.4, dauerSek: 180, spendenzielCent: 10_000 },
  // Stoppuhr: das Beispiel der Vorlage, Runden à 400 m (Teilpaket 3.5)
  stoppuhr: { rundenKm: 0.4 }
};
const FORMATE: FormatId[] = ['pace-up', 'klassisch', 'pace-race', 'last-one-standing', 'schaetzlauf', 'spendenlauf', 'stoppuhr'];

export function useProberennen(): { oeffnen: () => void; starte: (format: FormatId) => Promise<void>; teile: ReactNode } {
  const { speicher } = useApp();
  const melde = useMeldung();
  const [offen, setOffen] = useState(false);
  const tx = t.proberennen;

  const starte = useCallback(async (format: FormatId) => {
    setOffen(false);
    try {
      // Spendenlauf: das Beispiel der Vorlage mit zwei Gruppen und neun Sponsoren
      const spende = format === 'spendenlauf' ? { gruppen: { namen: [...tx.spendenlauf.gruppen], zuordnung: [...tx.spendenlauf.zuordnung] }, sponsoren: tx.spendenlauf.sponsoren.map(liste => liste.map(x => ({ ...x }))) } : {};
      // Wellen sind schon eingetragen: Sie zählen, sobald unter „Einstellungen“ der Wellenstart gewählt wird.
      const wellen = mitDurchfahrten(format) ? { wellen: [1, 1, 2, 2, 3, 3] } : {};
      const d = await speicher.proberennenAnlegen({ name: tx.name, format, regeln: REGELN[format] ?? {}, namen: [...tx.laeufer], ...(format === 'schaetzlauf' ? { prognosen: [...tx.prognosen] } : {}), ...spende, ...wellen });
      zaehlePunkt('proberennen-gestartet', format);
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
  return { oeffnen: useCallback(() => setOffen(true), []), starte, teile };
}

/**
 * Direktlink ins Proberennen (design/AENDERUNGEN.md): „?probe“ öffnet die Auswahl, „?probe=pace-up“ startet sofort.
 * Läuft schon ein Proberennen, fragt die App, bevor sie es ersetzt. Eigene Events bleiben unberührt.
 * Steht einmal in der App, innerhalb des geöffneten Speichers – so geht es auch beim allerersten Aufruf.
 */
export function ProbeDirektlink() {
  const { speicher } = useApp();
  const probe = useProberennen();
  const { oeffnen, starte } = probe;
  const [frage, setFrage] = useState<{ format: FormatId; laeuft: { id: string; format: FormatId } } | null>(null);
  const tx = t.proberennen.neuStartenFrage;

  useEffect(() => {
    const auftrag = nimmDirektlink();
    if (!auftrag) return;
    if (auftrag.art === 'wahl') { oeffnen(); return; }
    void speicher.uebersicht()
      .then(alle => alle.find(u => u.event.probe && u.stand === 'laeuft'))
      .catch(() => undefined)
      .then(laeuft => (laeuft ? setFrage({ format: auftrag.format, laeuft: { id: laeuft.event.id, format: laeuft.format } }) : starte(auftrag.format)));
  }, [speicher, oeffnen, starte]);

  const weiter = useCallback(() => { if (frage) geheZu(wegZu.event(frage.laeuft.id)); setFrage(null); }, [frage]);
  return (
    <>
      {probe.teile}
      {frage && (
        <Dialog titel={tx.titel} onSchliessen={weiter} knoepfe={<>
          <Knopf art="neben" onClick={weiter}>{tx.nein}</Knopf>
          <Knopf onClick={() => { const { format } = frage; setFrage(null); void starte(format); }}>{tx.ja}</Knopf>
        </>}>
          <p>{tx.text(t.formate[frage.laeuft.format].name, t.formate[frage.format].name)}</p>
        </Dialog>
      )}
    </>
  );
}
