import { wegZu } from '../../app/weg';
import type { EventDaten } from '../../daten';
import { AssistentRahmen } from './Rahmen';

/** Platzhalter – wird durch den Screen nach design/screens ersetzt. daten fehlt, solange noch kein Event angelegt ist. */
export function AssistentFormat({ daten }: { daten?: EventDaten; neuLaden?: () => Promise<void> }) {
  return (
    <AssistentRahmen schritt={1} zurueck={wegZu.events} weiter={{ text: 'Weiter', onClick: () => {} }}>
      <p className="schritt-text">AssistentFormat {daten?.event.name}</p>
    </AssistentRahmen>
  );
}
