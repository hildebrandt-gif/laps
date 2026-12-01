import { useCallback, useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { Kopf } from '../app/Kopf';
import { useApp } from '../app/kontext';
import { useOfflineStand } from '../app/offline';
import { useSicherungLaden } from '../app/sicherungLaden';
import { wegZu } from '../app/weg';
import type { EventUebersicht } from '../daten';
import { Karte, Knopf, KnopfLink, Marke } from '../design/bausteine';
import { ErsterStart } from './ErsterStart';
import { istFrei } from '../freischaltung';
import type { FormatId } from '../rennlogik';
import { t } from '../texte/de';

const FORMATE: FormatId[] = ['klassisch', 'pace-up', 'last-one-standing'];
const STAND_FARBE = { 'in-vorbereitung': undefined, startbereit: 'gold', laeuft: 'akzent', abgeschlossen: 'erfolg', 'nicht-lesbar': 'gefahr' } as const;

export function formatFarbe(format: FormatId): CSSProperties {
  return { '--format-farbe': `var(--format-${format})` } as CSSProperties;
}

export function datumText(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return t.events.ohneDatum;
  return new Date(+m[1]!, +m[2]! - 1, +m[3]!).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

export function MeineEvents() {
  const { speicher } = useApp();
  const [liste, setListe] = useState<EventUebersicht[] | null>(null);
  const offline = useOfflineStand();

  const lade = useCallback(() => { speicher.uebersicht().then(setListe); }, [speicher]);
  useEffect(lade, [lade]);
  const sicherung = useSicherungLaden(lade);

  // Leere App: Erster Start
  if (liste && liste.length === 0) return <>{sicherung.teile}<ErsterStart offline={offline} onSicherungLaden={sicherung.oeffnen} /></>;

  const sicherungKnopf = <Knopf art="neben" onClick={sicherung.oeffnen}>{t.events.sicherungLaden}</Knopf>;

  return (
    <>
      <Kopf>{istFrei('event-anlegen') && <KnopfLink klein href={wegZu.neu}>{t.events.neu}</KnopfLink>}</Kopf>
      <main className="seite">
        <div className="seitenkopf">
          <div>
            <span className="t-marke akzent">{t.events.marke}</span>
            <h1 className="t-titel">{t.events.titel}</h1>
          </div>
        </div>

        {liste && liste.length > 0 && (
          <>
            <div className="eventliste">
              {liste.map(u => (
                <Karte key={u.event.id} className="eventkarte" style={formatFarbe(u.format)}>
                  <div className="format-zeile">
                    <span className="format-name">{u.stand === 'nicht-lesbar' ? '' : t.formate[u.format].name}</span>
                    <Marke farbe={STAND_FARBE[u.stand]}>{t.events.stand[u.stand]}</Marke>
                  </div>
                  <h2 className="t-abschnitt">{u.event.name}</h2>
                  <p className="t-klein">
                    {datumText(u.event.datum)}
                    {u.stand !== 'nicht-lesbar' && <> · {t.events.teilnehmer(u.teilnehmer)}{u.kinder > 0 && <> · {t.events.kinder(u.kinder)}</>}</>}
                  </p>
                  <KnopfLink art="neben" klein breit href={wegZu.event(u.event.id)}>{t.events.oeffnen}</KnopfLink>
                </Karte>
              ))}
            </div>
            <div className="zeile">{sicherungKnopf}</div>
          </>
        )}

        <footer className="fuss">
          <span>{t.app.name} {t.app.zusatz} · {t.app.beta}</span>
          <a href={wegZu.bausteine}>{t.events.bausteine}</a>
        </footer>
      </main>

      {sicherung.teile}
    </>
  );
}
