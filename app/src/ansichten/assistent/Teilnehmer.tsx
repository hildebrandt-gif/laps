import { wegZu } from '../../app/weg';
import { AssistentRahmen } from './Rahmen';
import type { SchrittProps } from './typen';

/** Platzhalter – wird durch den Screen nach design/screens ersetzt. */
export function AssistentTeilnehmer({ daten }: SchrittProps) {
  return (
    <AssistentRahmen schritt={3} zurueck={wegZu.anlegen(daten.event.id, 2)} weiter={{ text: 'Weiter', onClick: () => {} }}>
      <p className="schritt-text">AssistentTeilnehmer {daten.event.name}</p>
    </AssistentRahmen>
  );
}
