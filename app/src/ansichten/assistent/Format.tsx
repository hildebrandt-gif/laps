/*
  Assistent, Schritt 1: Wettkampfformat wählen (design/screens/Assistent, AENDERUNGEN Nr. 2).
  Ohne Event (#/neu) legt „Weiter“ das Event an; mit Event („Format ändern“ aus Schritt 2) wechselt es das Format.
*/
import { useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { useApp } from '../../app/kontext';
import { zaehlePunkt } from '../../app/messung';
import { geheZu, wegZu } from '../../app/weg';
import type { EventDaten } from '../../daten';
import { useMeldung } from '../../design/bausteine';
import { t } from '../../texte/de';
import { FormatRegeln, RegelnKnopf } from '../FormatRegeln';
import { AssistentRahmen } from './Rahmen';
import './format.css';

/** Die wählbaren Formate, das einfachste zuerst (Last One Standing seit Teilpaket 3.1, Schätzlauf seit 3.3). */
const FORMATE = ['klassisch', 'pace-up', 'pace-race', 'last-one-standing', 'schaetzlauf'] as const;
type Wahl = (typeof FORMATE)[number];

/** Symbole aus dem Entwurf (80 × 60), in der Kennfarbe des Formats. */
function Symbol({ format }: { format: Wahl }) {
  return (
    <svg width="80" height="60" viewBox="0 0 80 60" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
      {format === 'klassisch' ? (
        <>
          <path d="M16 56V8" />
          <path d="M16 10h40v24H16" />
          <path d="M16 10h10v8H16zM36 10h10v8H36zM26 18h10v8H26zM46 18h10v8H46zM16 26h10v8H16zM36 26h10v8H36z" fill="currentColor" stroke="none" />
        </>
      ) : format === 'last-one-standing' ? (
        <>
          {/* Stoppuhr: im festen Takt startet die nächste Runde */}
          <circle cx="40" cy="32" r="22" />
          <path d="M40 32V18M40 32l9 7" />
          <path d="M34 6h12M40 6v4" />
          <path d="M58 14l4-4" />
        </>
      ) : format === 'schaetzlauf' ? (
        <>
          {/* Stoppuhr mit Fragezeichen: Die Zeit ist verdeckt */}
          <circle cx="40" cy="32" r="22" />
          <path d="M34 6h12M40 6v4" />
          <path d="M33 27a7 7 0 1 1 9 6.7c-1.3.5-2 1.6-2 3V39" />
          <circle cx="40" cy="45" r="1.8" fill="currentColor" stroke="none" />
        </>
      ) : format === 'pace-race' ? (
        <>
          {/* absteigende Stufen mit Pfeil: Das Limit wird jede Runde kürzer */}
          <path d="M12 12h14v12h14v12h14v12h14" strokeLinejoin="round" />
          <path d="M54 8v14M47 16l7 7 7-7" strokeLinejoin="round" />
          <path d="M2 30h6M0 40h8M4 50h5" />
        </>
      ) : (
        <>
          <path d="M12 50 L30 32 L42 42 L66 16" strokeLinejoin="round" />
          <path d="M50 14h17v17" strokeLinejoin="round" />
          <path d="M2 22h8M0 32h7M4 42h6" />
        </>
      )}
    </svg>
  );
}

/** Heute als JJJJ-MM-TT in Ortszeit. */
function heute(): string {
  const d = new Date();
  const zwei = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
}

export function AssistentFormat({ daten, neuLaden }: { daten?: EventDaten; neuLaden?: () => Promise<void> }) {
  const { speicher } = useApp();
  const melde = useMeldung();
  const bisher = daten?.lauf.regeln.format;
  const [wahl, setWahl] = useState<Wahl>(FORMATE.find(f => f === bisher) ?? 'klassisch');
  // Sperre gegen doppeltes Tippen: Es darf nie ein zweites Event entstehen.
  const laeuft = useRef(false);
  const [gesperrt, setGesperrt] = useState(false);
  const [regeln, setRegeln] = useState<Wahl | null>(null);

  async function weiter() {
    if (laeuft.current) return;
    laeuft.current = true;
    setGesperrt(true);
    try {
      let id = daten?.event.id;
      if (!id) {
        id = (await speicher.eventAnlegen({ name: t.assistent.ohneName, format: wahl, datum: heute(), vorbereitung: 2 })).event.id;
        zaehlePunkt('event-angelegt', wahl);
      } else if (wahl !== bisher) {
        await speicher.formatWechseln(id, wahl);
        await neuLaden?.();
      }
      geheZu(wegZu.anlegen(id, 2));
    } catch {
      melde(t.assistent.format.fehler, true);
      laeuft.current = false;
      setGesperrt(false);
    }
  }

  return (
    <AssistentRahmen
      schritt={1}
      zurueck={wegZu.events}
      hinweis={t.assistent.format.gewaehlt(t.formate[wahl].name)}
      weiter={{ text: t.assistent.weiter(t.assistent.schritte.namen[1]), onClick: () => void weiter(), gesperrt }}
    >
      <div className="formatwahl-kopf">
        <span className="schritt-marke">{t.assistent.format.marke}</span>
        <h1 className="schritt-titel">{t.assistent.format.titel}</h1>
        <p className="schritt-text">{t.assistent.format.text}</p>
      </div>
      <div className="formatwahl" role="radiogroup" aria-label={t.assistent.format.auswahl}>
        {FORMATE.map(f => (
          <div key={f} className="formatwahl-feld">
            <button type="button" role="radio" aria-checked={f === wahl} className={'formatwahl-karte formatwahl-' + f} onClick={() => setWahl(f)}>
              <span className="formatwahl-karte-kopf">
                <Symbol format={f} />
                <span className="formatwahl-haken" aria-hidden="true" />
              </span>
              <span className="formatwahl-karte-text">
                <span className="formatwahl-name">{t.formate[f].name}</span>
                <span className="formatwahl-regel">{t.formate[f].regel}</span>
                <span className="formatwahl-stichworte">{t.assistent.format.stichworte[f]}</span>
              </span>
            </button>
            {/* liegt über der Kachel: öffnet die Anleitung, ohne das Format zu wählen */}
            <RegelnKnopf format={f} className="formatwahl-regeln" onClick={() => setRegeln(f)} />
          </div>
        ))}
        {/* Die übrigen Formate kommen mit der ersten Vollversion. Steht eine Kachel allein in der letzten Reihe, füllt der Hinweis den Rest der Reihe. */}
        <div className={'formatwahl-folgen' + (FORMATE.length % 3 ? ' neben' : '')} style={{ '--folgen-breite': 6 - (FORMATE.length % 3) * 2 } as CSSProperties}>
          <span className="formatwahl-beta">{t.assistent.format.folgen.marke}</span>
          <span className="formatwahl-folgen-text"><b>{t.assistent.format.folgen.titel}</b><span>{t.assistent.format.folgen.text}</span></span>
          <span className="formatwahl-folgen-liste">
            {t.assistent.format.folgen.formate.map(([name, kennung]) => <span key={kennung}><span style={{ background: `var(--format-${kennung})` }} aria-hidden="true" />{name}</span>)}
          </span>
        </div>
      </div>
      {regeln && <FormatRegeln format={regeln} onSchliessen={() => setRegeln(null)} onWaehlen={() => { setWahl(regeln); setRegeln(null); }} />}
    </AssistentRahmen>
  );
}
