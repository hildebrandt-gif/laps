// Welche Ansicht gezeigt wird, steht hinter dem # in der Adresse. So braucht die App keine Server-Regeln
// und funktioniert genauso offline und später in der App-Store-Hülle.
import { useEffect, useState } from 'react';

export type Weg = { seite: 'events' } | { seite: 'event'; id: string } | { seite: 'bausteine' };

export function leseWeg(hash: string): Weg {
  const teile = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (teile[0] === 'event' && teile[1]) return { seite: 'event', id: decodeURIComponent(teile[1]) };
  if (teile[0] === 'bausteine') return { seite: 'bausteine' };
  return { seite: 'events' };
}

export const wegZu = {
  events: '#/',
  event: (id: string) => '#/event/' + encodeURIComponent(id),
  bausteine: '#/bausteine'
};

export function geheZu(ziel: string): void {
  window.location.hash = ziel;
  window.scrollTo(0, 0);
}

export function useWeg(): Weg {
  const [weg, setWeg] = useState(() => leseWeg(window.location.hash));
  useEffect(() => {
    const neu = () => setWeg(leseWeg(window.location.hash));
    window.addEventListener('hashchange', neu);
    return () => window.removeEventListener('hashchange', neu);
  }, []);
  return weg;
}
