import { AppRahmen } from './app/kontext';
import { NeueVersion } from './app/NeueVersion';
import { useWeg } from './app/weg';
import { BausteineSeite } from './ansichten/BausteineSeite';
import { EventSeite } from './ansichten/EventSeite';
import { MeineEvents } from './ansichten/MeineEvents';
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
        {weg.seite === 'event' && <EventSeite key={weg.id} id={weg.id} />}
        {weg.seite === 'bausteine' && <BausteineSeite />}
      </AppRahmen>
    </Meldungen>
  );
}
