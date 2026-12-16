/*
  Schätzlauf: Eingabefeld für eine Prognose in Minuten und Sekunden (design/paket3/schaetzlauf, ipad_prognosen).
  Gespeichert wird beim Verlassen oder mit Enter. Fehlt die Prognose, ist das Feld gelb gestrichelt.
  Eintippen lässt sich „27:30“, „27.30“, „27,30“ oder „2730“; ein geleertes Feld entfernt die Prognose.
*/
import { useEffect, useState } from 'react';
import { useMeldung } from '../design/bausteine';
import { fmtLimit, parseZeit } from '../rennlogik';
import { t } from '../texte/de';
import './prognose.css';

const tx = t.schaetzlauf.feld;
/** Längste Prognose: unter 24 Stunden (wie in der Prüfung der Daten). */
const MAX = 24 * 3600 - 1;

/** Liest eine Prognose: Sekunden, null für „keine“ (leer) oder undefined, wenn die Eingabe keine Zeit ist. */
export function lesePrognose(text: string): number | null | undefined {
  if (!text.trim()) return null;
  const sek = parseZeit(text);
  return sek === null || sek > MAX ? undefined : sek;
}

export function PrognoseFeld({ wert, wer, onSpeichern, gesperrt, klasse, autoFocus }: {
  wert: number | null | undefined;
  /** Name der Person, zum Vorlesen */
  wer: string;
  onSpeichern: (sek: number | null) => void | Promise<void>;
  gesperrt?: boolean;
  klasse?: string;
  autoFocus?: boolean;
}) {
  const melde = useMeldung();
  const gezeigt = wert ? fmtLimit(wert) : '';
  const [text, setText] = useState(gezeigt);
  useEffect(() => { setText(gezeigt); }, [gezeigt]);

  const fertig = () => {
    const neu = lesePrognose(text);
    if (neu === undefined) { setText(gezeigt); melde(tx.ungueltig, true); return; }
    setText(neu ? fmtLimit(neu) : '');
    if (neu !== (wert ?? null)) void onSpeichern(neu);
  };

  return (
    <input
      className={'prognose-feld' + (wert ? '' : ' fehlt') + (klasse ? ' ' + klasse : '')}
      value={text} onChange={e => setText(e.target.value)} onBlur={fertig} onFocus={e => e.currentTarget.select()}
      onKeyDown={e => {
        if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
        else if (e.key === 'Escape' && text !== gezeigt) { e.stopPropagation(); setText(gezeigt); }
      }}
      aria-label={tx.fuer(wer)} placeholder={tx.platzhalter} disabled={gesperrt} title={gesperrt ? tx.gesperrt : undefined} autoFocus={autoFocus}
      inputMode="decimal" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="done" maxLength={8}
    />
  );
}
