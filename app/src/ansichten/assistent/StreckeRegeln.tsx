import { wegZu } from '../../app/weg';
import { AssistentRahmen } from './Rahmen';
import type { SchrittProps } from './typen';

/** Platzhalter – wird durch den Screen nach design/screens ersetzt. */
export function StreckeRegeln({ daten }: SchrittProps) {
  return (
    <AssistentRahmen schritt={2} zurueck={wegZu.anlegen(daten.event.id, 1)} weiter={{ text: 'Weiter', onClick: () => {} }}>
      <p className="schritt-text">StreckeRegeln {daten.event.name}</p>
    </AssistentRahmen>
  );
}
