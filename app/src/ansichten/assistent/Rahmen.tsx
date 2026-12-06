/*
  Rahmen des Assistenten „Neues Event“ (design/screens: Assistent, StreckeNormal, AssistentTeilnehmer, AssistentTest):
  oben Logo, Schrittleiste und „Abbrechen“, unten „Zurück“ und der eine Hauptknopf „Weiter“.
  Reihenfolge der Schritte: 1 Format → 2 Strecke & Regeln → 3 Teilnehmer → 4 Testlauf.
*/
import type { ReactNode } from 'react';
import { ZurueckOben } from '../../design/bausteine';
import { t } from '../../texte/de';
import { wegZu } from '../../app/weg';
import type { Schritt } from '../../app/weg';
import './assistent.css';

export function PfeilRechts() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
}

export function AssistentRahmen({ schritt, zurueck, hinweis, weiter, children }: {
  schritt: Schritt;
  /** Ziel von „Zurück“ */
  zurueck: string;
  /** kurzer Text in der Mitte der Fußzeile */
  hinweis?: ReactNode;
  weiter: { text: string; onClick: () => void; gesperrt?: boolean; ohnePfeil?: boolean };
  children: ReactNode;
}) {
  const namen = t.assistent.schritte.namen;
  return (
    <div className="assistent">
      <header className="assistent-kopf">
        <ZurueckOben href={wegZu.events} label={t.assistent.zurueckObenLang}>{t.assistent.zurueckOben}</ZurueckOben>
        <nav className="assistent-schritte" aria-label={t.assistent.schritte.titel}>
          {namen.map((name, i) => {
            const n = i + 1;
            const stand = n < schritt ? 'erledigt' : n === schritt ? 'aktuell' : 'offen';
            return (
              <span key={name} className={stand} aria-current={stand === 'aktuell' ? 'step' : undefined}>
                <span className="balken" aria-hidden="true" />
                <span className="name">{stand === 'erledigt' ? '✓ ' + name : n + ' · ' + name}</span>
              </span>
            );
          })}
        </nav>
        <a className="assistent-abbrechen" href={wegZu.events}>{t.app.abbrechen}</a>
      </header>
      <main className="assistent-inhalt">{children}</main>
      <footer className="assistent-fuss">
        <a className="assistent-zurueck" href={zurueck}>{t.assistent.zurueck}</a>
        <span className="assistent-hinweis">{hinweis}</span>
        <button type="button" className="assistent-weiter" disabled={weiter.gesperrt} onClick={weiter.onClick}>
          {weiter.text}{!weiter.ohnePfeil && <PfeilRechts />}
        </button>
      </footer>
    </div>
  );
}
