import { AppRahmen } from './app/kontext';
import { NeueVersion } from './app/NeueVersion';
import { useWeg } from './app/weg';
import { Assistent, Fertig } from './ansichten/assistent/Assistent';
import { AssistentFormat } from './ansichten/assistent/Format';
import { BausteineSeite } from './ansichten/BausteineSeite';
import { EventSeite } from './ansichten/EventSeite';
import { MeineEvents } from './ansichten/MeineEvents';
import { Rennleitung } from './ansichten/rennen/Rennleitung';
import { StandFolgt } from './ansichten/rennen/StandFolgt';
import { Meldungen } from './design/bausteine';
import './design/schriften';
import './app/app.css';

export function App() {
  const weg = useWeg();
  return (
    <Meldungen>
      <AppRahmen>
        <NeueVersion />
        {weg.seite === 'events' && <MeineEvents />}
        {weg.seite === 'neu' && <AssistentFormat />}
        {weg.seite === 'anlegen' && <Assistent key={weg.id + weg.schritt} id={weg.id} schritt={weg.schritt} />}
        {weg.seite === 'fertig' && <Fertig key={weg.id} id={weg.id} />}
        {weg.seite === 'event' && <Rennleitung key={weg.id} id={weg.id} />}
        {weg.seite === 'event-stand' && <StandFolgt key={weg.id} id={weg.id} />}
        {weg.seite === 'event-einstellungen' && <EventSeite key={weg.id} id={weg.id} />}
        {weg.seite === 'bausteine' && <BausteineSeite />}
      </AppRahmen>
    </Meldungen>
  );
}
