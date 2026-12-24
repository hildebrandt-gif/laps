/*
  Spendenlauf: das freiwillige Feld „Spendenlink“ (design/AENDERUNGEN.md, „Spendenlauf: Regeln und Screens“).
  Steht in Schritt 2 des Assistenten und in den Event-Einstellungen. Der Link muss mit „https“ beginnen; aus ihm
  entsteht auf dem Gerät der QR-Code für den Aushang, den Abschluss und das Ergebnisbild. AnyRace nimmt kein Geld an:
  Spenden über den Link laufen direkt an den Veranstalter und erscheinen nicht in der Summe.
*/
import { useId, useState } from 'react';
import { useApp } from '../app/kontext';
import { wegZu } from '../app/weg';
import { SPENDENLINK_MAX, spendenlinkFehler } from '../daten';
import type { Event } from '../daten';
import { t } from '../texte/de';
import './sponsoren.css';

const q = t.spendenlauf.qr;

export function SpendenlinkFeld({ event, nachAenderung }: { event: Event; nachAenderung: () => Promise<void> }) {
  const { speicher } = useApp();
  const [entwurf, setEntwurf] = useState<string | null>(null);
  const [fehler, setFehler] = useState<keyof typeof q.fehler | null>(null);
  const hinweisId = useId();
  const gespeichert = event.spendenlink ?? '';
  const wert = entwurf ?? gespeichert;
  async function fertig() {
    if (entwurf === null) return;
    // Wer nur „www.beispiel.de“ tippt, bekommt das „https“ davor; ein Link mit „http“ (ohne s) bleibt ein Fehler.
    const roh = entwurf.trim();
    const link = roh && !/^[a-z][a-z0-9+.-]*:/i.test(roh) ? 'https://' + roh : roh;
    const grund = spendenlinkFehler(link);
    setFehler(grund);
    if (grund) return; // der Entwurf bleibt stehen, bis er stimmt
    if (link !== gespeichert) { try { await speicher.eventAendern(event.id, { spendenlink: link }); } catch { setFehler('ungueltig'); return; } await nachAenderung(); }
    setEntwurf(null);
  }
  const gueltig = !!gespeichert && entwurf === null;
  return (
    <div className="spl-link">
      <label>
        <span>{q.feld}</span>
        <input type="url" inputMode="url" value={wert} placeholder={q.platzhalter} maxLength={SPENDENLINK_MAX + 20} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="done"
          aria-invalid={!!fehler} aria-describedby={hinweisId} className={fehler ? 'falsch' : undefined}
          onChange={e => { setEntwurf(e.target.value); setFehler(null); }} onBlur={() => void fertig()} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
      </label>
      {fehler ? <span className="spl-link-fehler" id={hinweisId} role="alert">{q.fehler[fehler]}</span> : <span className="spl-link-hinweis" id={hinweisId}>{q.hinweis}</span>}
      {gueltig && (
        <div className="spl-link-knoepfe">
          <a href={gespeichert} target="_blank" rel="noopener noreferrer">{q.testen}</a>
          <a href={wegZu.eventAushang(event.id)}>{q.aushang.knopf}</a>
        </div>
      )}
    </div>
  );
}
