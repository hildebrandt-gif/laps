import type { EventDaten } from '../../daten';

/** Platzhalter – wird durch den Screen nach design/screens ersetzt. */
export function EventFertig({ daten }: { daten: EventDaten }) {
  return <main className="seite schmal"><h1 className="t-titel">{daten.event.name}</h1></main>;
}
