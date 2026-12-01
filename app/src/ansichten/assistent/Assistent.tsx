/*
  Assistent „Neues Event“: lädt das Event und zeigt den gewünschten Schritt.
  Das Event wird beim ersten „Weiter“ in Schritt 1 angelegt und danach bei jeder Eingabe gespeichert;
  bricht man ab, steht es als „In Vorbereitung“ in „Meine Events“ und lässt sich dort fortsetzen.
*/
import { useEffect } from 'react';
import { useEvent } from '../../app/useEvent';
import { geheZu, wegZu } from '../../app/weg';
import type { Schritt } from '../../app/weg';
import { KnopfLink } from '../../design/bausteine';
import { t } from '../../texte/de';
import { EventFertig } from './EventFertig';
import { AssistentFormat } from './Format';
import { StreckeRegeln } from './StreckeRegeln';
import { AssistentTeilnehmer } from './Teilnehmer';
import { AssistentTestlauf } from './Testlauf';

function Fehlt() {
  return (
    <main className="seite schmal">
      <h1 className="t-titel">{t.assistent.nichtGefunden.titel}</h1>
      <p className="t-text">{t.assistent.nichtGefunden.text}</p>
      <div><KnopfLink href={wegZu.events}>{t.app.zurueck}</KnopfLink></div>
    </main>
  );
}

export function Assistent({ id, schritt }: { id: string; schritt: Schritt }) {
  const { stand, neuLaden } = useEvent(id);
  const gestartet = stand.art === 'da' && stand.daten.protokoll.length > 0;
  // Nach dem Start wird nichts mehr über den Assistenten geändert.
  useEffect(() => { if (gestartet) geheZu(wegZu.event(id)); }, [gestartet, id]);

  if (stand.art === 'laedt' || gestartet) return null;
  if (stand.art !== 'da') return <Fehlt />;
  const p = { daten: stand.daten, neuLaden };
  if (schritt === 1) return <AssistentFormat {...p} />;
  if (schritt === 2) return <StreckeRegeln {...p} />;
  if (schritt === 3) return <AssistentTeilnehmer {...p} />;
  return <AssistentTestlauf {...p} />;
}

export function Fertig({ id }: { id: string }) {
  const { stand } = useEvent(id);
  if (stand.art === 'laedt') return null;
  if (stand.art !== 'da') return <Fehlt />;
  return <EventFertig daten={stand.daten} />;
}
