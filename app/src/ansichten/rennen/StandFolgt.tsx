/*
  Reiter „Leaderboard“: Das Leaderboard kommt mit Teilpaket 2.4. Bis dahin steht hier nur der Hinweis,
  damit keine spätere Funktion als verfügbar erscheint.
*/
import { useEvent } from '../../app/useEvent';
import { t } from '../../texte/de';
import { EventRahmen } from './EventRahmen';

export function StandFolgt({ id }: { id: string }) {
  const { stand } = useEvent(id);
  if (stand.art !== 'da') return null;
  const tx = t.rennen.standFolgt;
  return (
    <EventRahmen id={id} name={stand.daten.event.name} reiter="leaderboard">
      <main className="rb"><section className="rb-stand"><div className="rb-titel"><span>{tx.titel}</span></div><p className="rb-text">{tx.text}</p></section></main>
    </EventRahmen>
  );
}
