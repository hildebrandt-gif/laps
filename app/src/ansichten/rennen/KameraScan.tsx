/*
  Zieleingabe mit der Kamera (design/screens/Scan, ScanFehler und RaceControl; design/AENDERUNGEN.md „Zieleingabe
  mit Kamera“, „Hinweise beim Scannen“): Die Kamera bleibt nach einem Scan offen, es gibt keine Bestätigung vor dem
  nächsten Scan – nur eine kurze Rückmeldung mit Name, Zeit und Ton, die nichts blockiert. Sie bleibt auch offen,
  solange Hinweise zu Erfassungen offen sind. Ohne Zugriff auf die Kamera: Erklärung und Knopf zur Nummerneingabe.

  Wer schon im Ziel ist und noch im Bild steht, wird leise genannt: kein Ton, kein Eintrag im Verlauf.
*/
import { useEffect, useState } from 'react';
import { useKamera } from '../../app/kamera';
import { aufloesungVon, ausfuehren, findeNummer, fmtLimit, fmtZeit, leseScan, mitDurchfahrten, wartetAmStart } from '../../rennlogik';
import type { Grund } from '../../rennlogik';
import { t } from '../../texte/de';
import type { Leitstand } from './Rennleitung';

const tx = t.rennen.kamera;
/** Die Person ist schon erfasst – das ist beim Scannen kein Fehler, sie steht nur noch im Bild. */
const SCHON_ERFASST: Grund[] = ['im-ziel', 'schon-erfasst', 'doppelt'];

interface Meldung { art: 'erfasst' | 'offen' | 'hinweis' | 'unbekannt' | 'zurueck'; wer: string; text: string; /** erfasst: wer sich direkt zurücknehmen lässt */ person?: { id: string; name: string }; /** Einzelstart: Der Scan war der Start der Person. */ start?: true }

export function KameraScan({ leit, zurNummer }: { leit: Leitstand; /** fehlt, wenn „Startnummer eintippen“ für das Event aus ist */ zurNummer?: () => void }) {
  const { s, erfasse, ton } = leit;
  const [meldung, setMeldung] = useState<Meldung | null>(null);
  // Die Eckmarken leuchten bei jedem erkannten Code kurz grün auf.
  const [erkannt, setErkannt] = useState(0);
  useEffect(() => {
    if (!erkannt) return;
    const zeit = setTimeout(() => setErkannt(0), 700);
    return () => clearTimeout(zeit);
  }, [erkannt]);

  const { video, stand, neu } = useKamera(true, roh => {
    setErkannt(n => n + 1);
    const code = leseScan(roh);
    const p = code?.art === 'startnummer' ? findeNummer(s.rennen.teilnehmer, code.nummer) : undefined;
    if (!p) { ton('hinweis'); setMeldung({ art: 'unbekannt', wer: tx.unbekannt, text: tx.unbekanntText }); return; }
    const wer = tx.wer(p.startnummer.padStart(2, '0'), p.name);
    const grundText = (grund: Grund) => t.rennen.grund[grund] ?? t.rennen.grundSonst;
    // Einzelstart: Für eine wartende Person ist der Scan ihr Start (design/AENDERUNGEN.md, „Scan und Nummer“).
    if (wartetAmStart(s.rennen, p.id)) {
      void erfasse(p.id, 'scan').then(a => setMeldung(a.ok
        ? { art: 'erfasst', wer: '▸ ' + wer, text: a.eintrag?.art === 'start' && a.eintrag.getippt !== undefined ? tx.startetGleich : tx.gestartet, person: { id: p.id, name: p.name }, start: true }
        : { art: 'hinweis', wer, text: grundText(a.grund) }));
      return;
    }
    const vorab = ausfuehren(s.rennen, { art: 'erfassung', teilnehmer: p.id, quelle: 'scan', zeit: Date.now() }, () => 'vorab');
    if (!vorab.ok && !vorab.offen && SCHON_ERFASST.includes(vorab.grund)) { setMeldung({ art: 'hinweis', wer, text: grundText(vorab.grund) }); return; }
    void erfasse(p.id, 'scan').then(a => {
      if (a.ok) setMeldung({ art: 'erfasst', wer: '✓ ' + wer, text: s.rennen.regeln.format === 'stoppuhr' ? tx.erfasst(fmtLimit(a.sek ?? 0, aufloesungVon(s.rennen.regeln))) : leit.zeiten ? tx.erfasst(fmtZeit(mitDurchfahrten(s.rennen.regeln.format) && a.gesamt !== undefined ? a.gesamt : a.sek, aufloesungVon(s.rennen.regeln))) : t.schaetzlauf.control.imZielOhneZeit, person: { id: p.id, name: p.name } });
      else {
        const offen = a.offen || a.grund === 'schon-offen'; // noch einmal zu früh gescannt: gehört zum offenen Hinweis der Person
        setMeldung({ art: offen ? 'offen' : 'hinweis', wer, text: offen ? tx.offen : grundText(a.grund) });
      }
    });
  });

  if (stand === 'keine-erlaubnis' || stand === 'keine-kamera') {
    const k = stand === 'keine-erlaubnis' ? tx.keineErlaubnis : tx.keineKamera;
    return (
      <div className="nf-ohne" role="alert">
        <h2>{k.titel}</h2>
        <p>{k.text}</p>
        {zurNummer && <button type="button" className="nf-ok" onClick={zurNummer}>{tx.zurNummer}</button>}
        <button type="button" className="nf-loeschen" onClick={neu}>{tx.nochmal}</button>
      </div>
    );
  }

  const offene = s.st.offen.length > 0;
  return (
    <>
      <div className="nf-kamera">
        <video ref={video} aria-label={tx.bild} muted playsInline autoPlay />
        <span className={'nf-rahmen' + (erkannt ? ' erkannt' : '')} aria-hidden="true"><i /><i /><i /><i /></span>
        <span className="nf-kamera-text">{stand === 'startet' ? tx.startet : offene ? tx.aktiv : tx.hinweis}</span>
      </div>
      <span className="nf-ziellinie">{tx.ziellinie}</span>
      <div className={'nf-scan ' + (meldung?.art ?? 'leer')} role="status">
        <span className="nf-scan-text">{meldung ? <><b>{meldung.wer}</b> <span>{meldung.text}</span></> : <span>{tx.bereit}</span>}</span>
        {/* Falsche Person gescannt? Direkt hier zurücknehmen, ohne die Kamera zu schließen (design/screens/Scan). */}
        {meldung?.art === 'erfasst' && meldung.person && (
          <button type="button" aria-label={tx.zurueck(meldung.person.name)} onClick={() => {
            const wer = meldung.person!;
            void s.eingabe(meldung.start ? { art: 'start-zurueck', teilnehmer: wer.id } : { art: 'zurueck', teilnehmer: wer.id }).then(a => { if (a.ok) setMeldung({ art: 'zurueck', wer: wer.name, text: tx.zurueckgenommen('').trim() }); });
          }}>↶</button>
        )}
      </div>
      <span className="nf-fuss">{tx.fuss}</span>
    </>
  );
}
