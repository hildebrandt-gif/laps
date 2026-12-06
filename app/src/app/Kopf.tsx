import type { ReactNode } from 'react';
import { ZurueckOben } from '../design/bausteine';
import { t } from '../texte/de';
import { useApp } from './kontext';
import { wegZu } from './weg';

/** Kopfzeile der Stil-Seite: links der Weg zurück zu „Meine Events“, rechts Sonnenmodus und die Aktionen der Seite. */
export function Kopf({ children }: { children?: ReactNode }) {
  const { thema, setThema } = useApp();
  const sonne = thema === 'sonne';
  return (
    <header className="kopf">
      <ZurueckOben href={wegZu.events} label={t.appEinstellungen.zurueckLang}>‹ {t.appEinstellungen.zurueck}</ZurueckOben>
      <div className="kopf-rechts">
        <button type="button" className="thema-knopf" aria-pressed={sonne} aria-label={sonne ? t.app.sonnenmodus.aus : t.app.sonnenmodus.an} onClick={() => setThema(sonne ? 'dunkel' : 'sonne')}>
          {sonne ? t.app.sonnenmodus.kurzAus : t.app.sonnenmodus.kurzAn}
        </button>
        {children}
      </div>
    </header>
  );
}
