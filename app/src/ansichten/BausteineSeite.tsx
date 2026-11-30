// Schauseite des Design-Systems: alle Bausteine in beiden Farbmodi, zum Prüfen auf iPad, Smartphone und Desktop.
import { useState } from 'react';
import { Kopf } from '../app/Kopf';
import { Auswahl, Dialog, Feld, Karte, Knopf, Marke, Reiter, Schrittleiste, Startnummer, Zaehler, useMeldung } from '../design/bausteine';
import type { FormatId } from '../rennlogik';
import { t } from '../texte/de';

const FARBEN = ['grund', 'flaeche', 'feld', 'linie-stark', 'text', 'text-leise', 'akzent', 'erfolg', 'gold', 'gefahr'] as const;
const FORMATE: FormatId[] = ['pace-up', 'klassisch', 'last-one-standing'];

export function BausteineSeite() {
  const b = t.bausteine;
  const melde = useMeldung();
  const [name, setName] = useState('Lauftreff-Abend');
  const [wertung, setWertung] = useState<string>(b.wertungWahl[0]);
  const [runden, setRunden] = useState(5);
  const [reiter, setReiter] = useState<string>(b.reiter[1]);
  const [frage, setFrage] = useState(false);

  return (
    <>
      <Kopf zusatz={b.marke} />
      <main className="seite">
        <div className="seitenkopf">
          <div>
            <span className="t-marke akzent">{b.marke}</span>
            <h1 className="t-titel-gross">{b.titel}</h1>
            <p className="t-text" style={{ maxWidth: 640 }}>{b.text}</p>
          </div>
        </div>

        <div className="spalten">
          <Karte>
            <span className="t-marke">{b.farben}</span>
            <div className="muster">
              {FARBEN.map(f => (
                <div key={f}><span className="flaeche" style={{ background: `var(--${f})` }} />{b.farbnamen[f]}<small>--{f}</small></div>
              ))}
            </div>
            <span className="t-marke">{b.formatfarben}</span>
            <div className="muster">
              {FORMATE.map(f => (
                <div key={f}><span className="flaeche" style={{ background: `var(--format-${f})`, height: 40, borderRadius: 12 }} /><small>{t.formate[f].name}</small></div>
              ))}
            </div>
          </Karte>

          <Karte>
            <span className="t-marke">{b.schrift}</span>
            <span className="t-titel">{b.schriftTitel}</span>
            <span className="t-zahl" style={{ fontSize: 'clamp(48px, 9vw, 72px)' }}>08:48 · 4,8 km</span>
            <p className="t-text">{b.schriftText}</p>
            <span className="t-marke">{b.marken}</span>
            <div className="zeile">
              <Marke>{t.events.stand['in-vorbereitung']}</Marke>
              <Marke farbe="gold">{t.events.stand.startbereit}</Marke>
              <Marke farbe="akzent">{t.events.stand.laeuft}</Marke>
              <Marke farbe="erfolg">{t.events.stand.abgeschlossen}</Marke>
              <Marke farbe="gefahr">{t.events.stand['nicht-lesbar']}</Marke>
            </div>
          </Karte>

          <Karte>
            <span className="t-marke">{b.knoepfe}</span>
            <div className="zeile">
              <Knopf>{b.weiter} →</Knopf>
              <Knopf art="neben">{b.zurueck}</Knopf>
              <Knopf art="gefahr">{t.event.loeschenFrage.ja}</Knopf>
              <Knopf art="leise">{t.app.abbrechen}</Knopf>
            </div>
            <span className="t-marke">{b.eingabe}</span>
            <Feld titel={b.eventname} wert={name} onAendern={setName} />
            <Auswahl titel={b.wertung} wert={wertung} onWahl={setWertung} moeglich={b.wertungWahl.map(w => ({ wert: w, text: w }))} />
            <Zaehler titel={b.runden} wert={runden} einheit={b.runden} min={1} max={20} onAendern={setRunden} weniger={b.weniger} mehr={b.mehr} />
          </Karte>

          <Karte>
            <span className="t-marke">{b.navigation}</span>
            <Reiter titel={b.navigation} wert={reiter} onWahl={setReiter} moeglich={b.reiter.map(r => ({ wert: r, text: r }))} />
            <Schrittleiste titel={b.schritteTitel} schritte={[...b.schritte]} aktuell={1} />
            <span className="t-marke">{b.hinweise}</span>
            <div className="zeile">
              <Knopf art="neben" klein onClick={() => melde(b.beispielMeldung)}>{b.meldungZeigen}</Knopf>
              <Knopf art="neben" klein onClick={() => melde(b.beispielFehler, true)}>{b.fehlerZeigen}</Knopf>
              <Knopf art="neben" klein onClick={() => setFrage(true)}>{b.rueckfrageZeigen}</Knopf>
            </div>
          </Karte>

          <Karte>
            <span className="t-marke">{b.startnummer}</span>
            <div className="zeile" style={{ alignItems: 'flex-start', gap: 16 }}>
              {FORMATE.map((f, i) => <Startnummer key={f} nummer={String([16, 7, 120][i])} event={name || b.eventname} fuss={t.formate[f].name} farbe={`var(--format-${f})`} />)}
            </div>
          </Karte>
        </div>
      </main>

      {frage && (
        <Dialog titel={b.beispielFrage.titel} onSchliessen={() => setFrage(false)} knoepfe={
          <>
            <Knopf art="neben" onClick={() => setFrage(false)}>{t.app.abbrechen}</Knopf>
            <Knopf art="gefahr" onClick={() => setFrage(false)}>{b.beispielFrage.ja}</Knopf>
          </>
        }>{b.beispielFrage.text}</Dialog>
      )}
    </>
  );
}
