/*
  Name direkt in der Zeile ändern (design/AENDERUNGEN.md, „Rückmeldungen nach Teilpaket 2.5“): Ein Tipp auf den Namen
  macht ihn zum Eingabefeld. Enter oder ein Tipp daneben speichert, Escape verwirft. Ein leerer Name wird nicht
  übernommen. Geht auch während des Rennens.
*/
import { useState } from 'react';
import { t } from '../texte/de';

export function NameAendern({ name, klasse, onAendern }: { name: string; klasse: string; onAendern: (neu: string) => void | Promise<void> }) {
  const [wert, setWert] = useState<string | null>(null);

  if (wert === null) {
    return <button type="button" className={klasse + ' name-aendern'} aria-label={t.app.nameAendern(name)} onClick={() => setWert(name)}>{name}</button>;
  }
  const fertig = () => {
    const neu = wert.trim();
    setWert(null);
    if (neu && neu !== name) void onAendern(neu);
  };
  return (
    <input
      className={klasse + ' name-aendern'} value={wert} onChange={e => setWert(e.target.value)} aria-label={t.app.nameFeld(name)} autoFocus
      onFocus={e => e.currentTarget.select()} onBlur={fertig}
      onKeyDown={e => {
        if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
        else if (e.key === 'Escape') { e.stopPropagation(); setWert(null); }
      }}
      autoComplete="off" autoCorrect="off" autoCapitalize="words" spellCheck={false} enterKeyHint="done" maxLength={80}
    />
  );
}
