import { wegZu } from '../../app/weg';
import { AssistentRahmen } from './Rahmen';
import type { SchrittProps } from './typen';

/** Platzhalter – wird durch den Screen nach design/screens ersetzt. */
export function AssistentTestlauf({ daten }: SchrittProps) {
  return (
    <AssistentRahmen schritt={4} zurueck={wegZu.anlegen(daten.event.id, 3)} weiter={{ text: 'Weiter', onClick: () => {} }}>
      <p className="schritt-text">AssistentTestlauf {daten.event.name}</p>
    </AssistentRahmen>
  );
}
