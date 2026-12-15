/*
  Name direkt in der Zeile ändern (design/AENDERUNGEN.md, „Rückmeldungen nach Teilpaket 2.5“): Ein Tipp auf den Namen
  macht ihn zum Eingabefeld. Enter oder ein Tipp daneben speichert, Escape verwirft. Ein leerer Name wird nicht
  übernommen. Geht auch während des Rennens.
*/
import { useState } from 'react';
import { t } from '../texte/de';

/** `ansage`: eigene Bezeichnungen für Knopf und Feld (z. B. bei Wertungsgruppen); sonst die der Personen. */
export function NameAendern({ name, klasse, onAendern, ansage, maxLaenge = 80 }: { name: string; klasse: string; onAendern: (neu: string) => void | Promise<void>; ansage?: { knopf: string; feld: string }; maxLaenge?: number }) {
  const [wert, setWert] = useState<string | null>(null);

  if (wert === null) {
    return <button type="button" className={klasse + ' name-aendern'} aria-label={ansage?.knopf ?? t.app.nameAendern(name)} onClick={() => setWert(name)}>{name}</button>;
  }
  const fertig = () => {
    const neu = wert.trim();
    setWert(null);
    if (neu && neu !== name) void onAendern(neu);
  };
  return (
    <input
      className={klasse + ' name-aendern'} value={wert} onChange={e => setWert(e.target.value)} aria-label={ansage?.feld ?? t.app.nameFeld(name)} autoFocus
      onFocus={e => e.currentTarget.select()} onBlur={fertig}
      onKeyDown={e => {
        if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
        else if (e.key === 'Escape') { e.stopPropagation(); setWert(null); }
      }}
      autoComplete="off" autoCorrect="off" autoCapitalize="words" spellCheck={false} enterKeyHint="done" maxLength={maxLaenge}
    />
  );
}
