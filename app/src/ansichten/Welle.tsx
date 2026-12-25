/*
  Wellenstart: die Welle einer Person als Auswahl in der Zeile (design/startarten/ipad_teilnehmer) und die Zahlen der
  Karte „Wellen“. Zur Wahl stehen alle vergebenen Wellen und eine weitere – so entsteht eine neue Welle, sobald
  jemand die nächsthöhere Nummer bekommt. Ohne Angabe läuft eine Person in Welle 1.
*/
import { WELLEN_MAX } from '../rennlogik';
import { t } from '../texte/de';
import './wertungsangaben.css';

/** Welle einer Teilnahme, wie sie gilt (ohne Angabe 1). */
export const welleAn = (p: { welle?: number }): number => p.welle ?? 1;

/** Die Wellen mit der Zahl ihrer Personen, aufsteigend; leere Wellen kommen nicht vor. */
export function wellenVon(teilnahmen: readonly { welle?: number }[]): { nr: number; n: number }[] {
  const zahl = new Map<number, number>();
  for (const p of teilnahmen) zahl.set(welleAn(p), (zahl.get(welleAn(p)) ?? 0) + 1);
  return [...zahl].map(([nr, n]) => ({ nr, n })).sort((a, b) => a.nr - b.nr);
}

export function WelleWahl({ wert, hoechste, wer, gesperrt, klasse, nichtWaehlbar, onWahl }: {
  wert: number;
  /** höchste vergebene Welle im Event */
  hoechste: number;
  /** Name der Person, zum Vorlesen */
  wer: string;
  gesperrt?: boolean;
  klasse?: string;
  /** im laufenden Rennen: Wellen, die schon gestartet sind – dorthin lässt sich niemand mehr umsetzen */
  nichtWaehlbar?: readonly number[];
  onWahl: (welle: number) => void;
}) {
  const bis = Math.min(WELLEN_MAX, Math.max(hoechste, wert) + 1);
  return (
    <select
      className={'wa-wahl gewaehlt welle-wahl' + (klasse ? ' ' + klasse : '')} value={wert} disabled={gesperrt} aria-label={t.startarten.teilnehmer.wahl(wer)}
      onChange={e => onWahl(Number(e.target.value))}
    >
      {Array.from({ length: bis }, (_, i) => <option key={i + 1} value={i + 1} disabled={i + 1 !== wert && nichtWaehlbar?.includes(i + 1)}>{i + 1}</option>)}
    </select>
  );
}
