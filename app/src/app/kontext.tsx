// Was jede Ansicht braucht: der lokale Speicher und der Farbmodus (dunkel / Sonnenmodus).
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { beiSchreiben, oeffneSpeicher } from '../daten';
import type { Speicher } from '../daten';
import { t } from '../texte/de';

type Thema = 'dunkel' | 'sonne';
interface AppKontext {
  speicher: Speicher;
  thema: Thema;
  setThema: (thema: Thema) => void;
}
const Kontext = createContext<AppKontext | null>(null);

export function useApp(): AppKontext {
  const k = useContext(Kontext);
  if (!k) throw new Error('useApp außerhalb von <AppRahmen>');
  return k;
}

function zeigeThema(thema: Thema) {
  if (thema === 'sonne') document.documentElement.dataset.thema = 'sonne';
  else delete document.documentElement.dataset.thema;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', thema === 'sonne' ? '#FAFAF8' : '#0B0B0C');
}

export function AppRahmen({ children }: { children: ReactNode }) {
  const [speicher, setSpeicher] = useState<Speicher | null>(null);
  const [fehler, setFehler] = useState(false);
  const [thema, setzeThema] = useState<Thema>('dunkel');

  // Solange noch etwas gespeichert wird, trägt die Seite das Kennzeichen „data-speichert“ (für die Browser-Tests:
  // Sie laden erst neu, wenn wirklich alles auf dem Gerät liegt).
  useEffect(() => {
    beiSchreiben(n => { if (n > 0) document.documentElement.dataset.speichert = ''; else delete document.documentElement.dataset.speichert; });
    return () => beiSchreiben(null);
  }, []);

  useEffect(() => {
    let offen: Speicher | null = null;
    let abgebrochen = false;
    oeffneSpeicher()
      .then(async s => {
        if (abgebrochen) { s.schliessen(); return; }
        offen = s;
        const gemerkt = await s.einstellung<Thema>('thema', 'dunkel');
        zeigeThema(gemerkt);
        setzeThema(gemerkt);
        setSpeicher(s);
        // Nur während der Entwicklung: Zugriff für Probeläufe im Browser (nicht in der ausgelieferten App)
        if (import.meta.env.DEV) (window as unknown as { __laps?: unknown }).__laps = { speicher: s };
        // Das Gerät bitten, den Speicher dauerhaft zu behalten (wird sonst bei Platzmangel gelöscht)
        navigator.storage?.persist?.().catch(() => {});
      })
      .catch(() => setFehler(true));
    return () => { abgebrochen = true; offen?.schliessen(); };
  }, []);

  const setThema = useCallback((neu: Thema) => {
    zeigeThema(neu);
    setzeThema(neu);
    speicher?.einstellungSetzen('thema', neu).catch(() => {});
  }, [speicher]);

  if (fehler) {
    return (
      <main className="seite schmal">
        <h1 className="t-titel">{t.app.speicherFehler.titel}</h1>
        <p className="t-text">{t.app.speicherFehler.text}</p>
      </main>
    );
  }
  if (!speicher) return <main className="seite schmal" aria-busy="true"><p className="t-klein">{t.app.laedt}</p></main>;
  return <Kontext.Provider value={{ speicher, thema, setThema }}>{children}</Kontext.Provider>;
}
