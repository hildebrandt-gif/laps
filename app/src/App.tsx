import { AppRahmen } from './app/kontext';
import { NeueVersion } from './app/NeueVersion';
import { ProbeDirektlink } from './app/proberennen';
import { useWeg } from './app/weg';
import { Assistent, Fertig } from './ansichten/assistent/Assistent';
import { AssistentFormat } from './ansichten/assistent/Format';
import { BausteineSeite } from './ansichten/BausteineSeite';
import { StartnummernDrucken, UrkundenDrucken } from './ansichten/druck/Druckseiten';
import { AbrechnungDrucken, AushangDrucken } from './ansichten/druck/Spendendruck';
import { AppEinstellungen } from './ansichten/einstellungen/AppEinstellungen';
import { EventEinstellungen } from './ansichten/einstellungen/EventEinstellungen';
import { MeineEvents } from './ansichten/MeineEvents';
import { Rechtstext } from './ansichten/Rechtstext';
import { Rennleitung } from './ansichten/rennen/Rennleitung';
import { Meldungen } from './design/bausteine';
import './design/schriften';
import './app/app.css';

export function App() {
  const weg = useWeg();
  return (
    <Meldungen>
      <AppRahmen>
        <NeueVersion />
        {/* Direktlink der Webseite ins Proberennen („?probe“) */}
        <ProbeDirektlink />
        {weg.seite === 'events' && <MeineEvents />}
        {weg.seite === 'neu' && <AssistentFormat />}
        {weg.seite === 'anlegen' && <Assistent key={weg.id + weg.schritt} id={weg.id} schritt={weg.schritt} />}
        {weg.seite === 'fertig' && <Fertig key={weg.id} id={weg.id} />}
        {/* Race Control und Leaderboard sind zwei Reiter derselben Rennleitung: Uhr, Scanner und Töne laufen in beiden weiter. */}
        {(weg.seite === 'event' || weg.seite === 'event-stand') && <Rennleitung key={weg.id} id={weg.id} reiter={weg.seite === 'event' ? 'race-control' : 'leaderboard'} />}
        {weg.seite === 'event-einstellungen' && <EventEinstellungen key={weg.id} id={weg.id} />}
        {weg.seite === 'event-startnummern' && <StartnummernDrucken key={weg.id} id={weg.id} />}
        {weg.seite === 'event-abrechnung' && <AbrechnungDrucken key={weg.id} id={weg.id} />}
        {weg.seite === 'event-aushang' && <AushangDrucken key={weg.id} id={weg.id} />}
        {weg.seite === 'event-urkunden' && <UrkundenDrucken key={weg.id} id={weg.id} wer={weg.wer} wertung={weg.wertung} />}
        {weg.seite === 'einstellungen' && <AppEinstellungen />}
        {(weg.seite === 'impressum' || weg.seite === 'datenschutz') && <Rechtstext key={weg.seite} welche={weg.seite} />}
        {weg.seite === 'bausteine' && <BausteineSeite />}
      </AppRahmen>
    </Meldungen>
  );
}
