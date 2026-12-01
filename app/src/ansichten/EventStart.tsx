/*
  Ein Event öffnen: Ist es noch in Vorbereitung, geht es im Assistenten weiter. Sonst zum Event.
  (Rennen bereit, Race Control und Leaderboard kommen mit den Teilpaketen 2.3 und 2.4; bis dahin öffnet
  sich die Seite mit Angaben, Teilnehmern und Sicherung.)
*/
import { useEffect } from 'react';
import { useEvent } from '../app/useEvent';
import { geheZu, wegZu } from '../app/weg';
import type { Schritt } from '../app/weg';
import { EventSeite } from './EventSeite';

export function EventStart({ id }: { id: string }) {
  const { stand } = useEvent(id);
  const schritt = stand.art === 'da' && !stand.daten.protokoll.length ? stand.daten.event.vorbereitung : undefined;
  useEffect(() => { if (schritt) window.location.replace(wegZu.anlegen(id, schritt as Schritt)); }, [schritt, id]);
  useEffect(() => { if (stand.art === 'fehlt') geheZu(wegZu.eventEinstellungen(id)); }, [stand.art, id]);
  if (stand.art === 'laedt' || schritt) return null;
  return <EventSeite id={id} />;
}
