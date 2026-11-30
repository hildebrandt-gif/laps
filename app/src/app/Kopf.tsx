import type { ReactNode } from 'react';
import { Logo } from '../design/bausteine';
import { t } from '../texte/de';
import { useApp } from './kontext';
import { wegZu } from './weg';

/** Kopfzeile jeder Seite: Logo (führt zu „Meine Events“), Sonnenmodus, rechts die Aktionen der Seite. */
export function Kopf({ zusatz, children }: { zusatz?: string; children?: ReactNode }) {
  const { thema, setThema } = useApp();
  const sonne = thema === 'sonne';
  return (
    <header className="kopf">
      <Logo zusatz={zusatz ?? t.app.beta} href={wegZu.events} />
      <div className="kopf-rechts">
        <button type="button" className="thema-knopf" aria-pressed={sonne} aria-label={sonne ? t.app.sonnenmodus.aus : t.app.sonnenmodus.an} onClick={() => setThema(sonne ? 'dunkel' : 'sonne')}>
          {sonne ? t.app.sonnenmodus.kurzAus : t.app.sonnenmodus.kurzAn}
        </button>
        {children}
      </div>
    </header>
  );
}
