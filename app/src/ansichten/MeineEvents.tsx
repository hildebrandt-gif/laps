/*
  Meine Events (design/screens/Main, design/AENDERUNGEN.md Nr. 1 und Design-Check 2):
  oben das nächste Event groß, darunter „Alle Events“ als Karten mit Status und passendem Knopf.
  Laufende Rennen stehen immer zuerst. Datumsangaben wie „in 3 Tagen“ werden berechnet.
  Gibt es noch kein Event, erscheint „Erster Start“.
*/
import { useCallback, useEffect, useState } from 'react';
import { istNeustart, reicheNeustartWeiter } from '../app/neustart';
import { useUhr } from '../app/useRennen';
import type { CSSProperties } from 'react';
import { abstand, kurzesDatum, tageBis } from '../app/datum';
import { useApp } from '../app/kontext';
import { useOfflineStand } from '../app/offline';
import { useSicherungLaden } from '../app/sicherungLaden';
import { wegZu } from '../app/weg';
import type { EventUebersicht } from '../daten';
import { aktiveRennen, sortiere, streckeText, waehleHeld } from '../app/uebersicht';
import { fmtZeit, sek, wertungsart } from '../rennlogik';
import type { FormatId } from '../rennlogik';
import { t } from '../texte/de';
import { ErsterStart } from './ErsterStart';
import './meine-events.css';

const FEEDBACK_ADRESSE = 'team@thisdaylab.com'; // vorläufig, bis der Name feststeht (design/AENDERUNGEN.md)

export function formatFarbe(format: FormatId): CSSProperties {
  return { '--format-farbe': `var(--format-${format})` } as CSSProperties;
}

function wann(u: EventUebersicht, jetzt: Date): string {
  const tage = tageBis(u.event.datum, jetzt);
  return tage === null ? t.meineEvents.datumOffen : t.meineEvents.abstand(abstand(tage));
}

export function MeineEvents() {
  const { speicher, thema, setThema } = useApp();
  const [liste, setListe] = useState<EventUebersicht[] | null>(null);
  const offline = useOfflineStand();
  const lade = useCallback(() => { void speicher.uebersicht().then(setListe); }, [speicher]);
  useEffect(lade, [lade]);
  const sicherung = useSicherungLaden(lade);
  const laufende = (liste ?? []).filter(u => u.stand === 'laeuft');
  const uhr = useUhr(laufende.length > 0);

  // Nach einem Absturz oder Neuladen mitten im Rennen: direkt zurück in Race Control (dort steht „Rennen läuft weiter“).
  const aktive = aktiveRennen(liste ?? [], Date.now());
  const zurueckZu = istNeustart() && aktive.length === 1 ? aktive[0]!.event.id : null;
  useEffect(() => {
    if (!zurueckZu) return;
    reicheNeustartWeiter();
    window.location.replace(wegZu.event(zurueckZu));
  }, [zurueckZu]);

  if (!liste || zurueckZu) return null;
  // Leere App: Erster Start
  if (liste.length === 0) return <>{sicherung.teile}<ErsterStart offline={offline} onSicherungLaden={sicherung.oeffnen} /></>;

  const jetzt = new Date();
  const sortiert = sortiere(liste);
  const held = waehleHeld(sortiert, jetzt);
  const sonne = thema === 'sonne';

  return (
    <div className="me">
      <header className="me-kopf">
        <div className="me-logo">
          <span className="me-logo-name">{t.app.name}</span>
          <span className="me-logo-zusatz">{t.meineEvents.untertitel}</span>
        </div>
        <div className="me-kopf-rechts">
          <span className="me-beta">{t.meineEvents.beta}</span>
          {/* Sonnenmodus: bis die App-Einstellungen (Zahnrad) da sind, direkt hier */}
          <button type="button" className="me-sonne" aria-pressed={sonne} aria-label={sonne ? t.app.sonnenmodus.aus : t.app.sonnenmodus.an} onClick={() => setThema(sonne ? 'dunkel' : 'sonne')}>
            {sonne ? t.app.sonnenmodus.kurzAus : t.app.sonnenmodus.kurzAn}
          </button>
          <a className="me-neu" href={wegZu.neu}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            {t.meineEvents.neuesEvent}
          </a>
        </div>
      </header>

      <main className="me-inhalt">
        <div className="me-oben">
          {held && <Held u={held} jetzt={jetzt} uhr={uhr} />}
          <section className="me-seite" aria-label={t.meineEvents.kostenlos.titel}>
            <h2 className="me-marke">{t.meineEvents.kostenlos.titel}</h2>
            <p className="me-seite-kopf">{t.meineEvents.kostenlos.kopf}</p>
            <p className="me-seite-text">{t.meineEvents.kostenlos.text}</p>
            <a className="me-knopf" href={`mailto:${FEEDBACK_ADRESSE}?subject=${encodeURIComponent(t.meineEvents.kostenlos.betreff)}`}>{t.meineEvents.kostenlos.feedback}</a>
          </section>
        </div>

        <section className="me-alle">
          <h2 className="me-marke">{t.meineEvents.alle}</h2>
          <div className="me-karten">
            {sortiert.map(u => <Karte key={u.event.id} u={u} jetzt={jetzt} />)}
          </div>
        </section>

        <footer className="me-fuss">
          <button type="button" onClick={sicherung.oeffnen}>{t.meineEvents.fuss.sicherungLaden}</button>
          {import.meta.env.DEV && <a href={wegZu.bausteine}>{t.meineEvents.fuss.bausteine}</a>}
        </footer>
      </main>
      {sicherung.teile}
    </div>
  );
}

function FormatMarke({ format, klein }: { format: FormatId; klein?: boolean }) {
  return <span className={'me-format' + (klein ? ' klein' : '')} style={formatFarbe(format)}><span aria-hidden="true" />{t.formate[format].name}</span>;
}

/** Oben groß: das nächste Event bzw. das laufende Rennen. */
function Held({ u, jetzt, uhr }: { u: EventUebersicht; jetzt: Date; uhr: number }) {
  const h = t.meineEvents.held;
  const laeuft = u.stand === 'laeuft';
  const live = laeuft ? u.live : undefined;
  const marke = live ? (live.runde === undefined ? h.laeuft : live.pause ? h.laeuftPause(live.runde) : h.laeuftRunde(live.runde)) : u.stand === 'in-vorbereitung' ? h.vorbereitung(u.schritt ?? 3) : `${h.naechstes} · ${wann(u, jetzt)}`;
  const tag = kurzesDatum(u.event.datum, jetzt);
  const wannText = [tag, u.event.startzeit].filter(Boolean).join(' · ') || t.meineEvents.datumOffen;
  const strecke = u.regeln ? streckeText(u.regeln) : '';
  return (
    <section className="me-held" aria-label={u.event.name}>
      <div className="me-held-zeile">
        <span className="me-held-marke">{marke}</span>
        <FormatMarke format={u.format} />
      </div>
      <h1 className="me-held-titel">{u.event.name}</h1>
      <div className="me-held-angaben">
        {live ? (
          <>
            {live.pause
              ? <div><div className="me-angabe-titel">{h.naechste}</div><div className="me-angabe-wert">{h.vonHand((live.runde ?? 0) + 1)}</div></div>
              : <div><div className="me-angabe-titel">{live.runde === undefined ? h.rennzeit : h.rundenzeit}</div><div className="me-angabe-wert" role="timer">{fmtZeit(Math.max(0, sek(uhr - (live.beginn ?? uhr))))}</div></div>}
            {live.endeUm !== undefined
              ? <div><div className="me-angabe-titel">{h.noch}</div><div className="me-angabe-wert">{fmtZeit(Math.max(0, Math.ceil((live.endeUm - uhr) / 1000)))}</div></div>
              : <div><div className="me-angabe-titel">{h.strecke}</div><div className="me-angabe-wert">{strecke || h.streckeOffen}</div></div>}
            <div><div className="me-angabe-titel">{h.unterwegs}</div><div className="me-angabe-wert">{h.unterwegsText(live.unterwegs, live.von)}</div></div>
          </>
        ) : (
          <>
            <div><div className="me-angabe-titel">{h.wann}</div><div className="me-angabe-wert">{wannText}</div></div>
            <div><div className="me-angabe-titel">{h.strecke}</div><div className="me-angabe-wert">{strecke || h.streckeOffen}</div></div>
            <div><div className="me-angabe-titel">{h.dabei}</div><div className="me-angabe-wert">{u.teilnehmer ? h.dabeiText(u.teilnehmer, u.kinder) : h.niemand}</div></div>
          </>
        )}
      </div>
      {laeuft ? (
        <div className="me-held-knoepfe">
          <a className="me-knopf gross" href={wegZu.event(u.event.id)}>{h.rennleitung}</a>
          <a className="me-knopf hoch" href={wegZu.eventStand(u.event.id)}>{h.leaderboard}</a>
        </div>
      ) : (
        <div className="me-held-knoepfe">
          <a className="me-knopf hell" href={wegZu.event(u.event.id)}>{u.stand === 'in-vorbereitung' ? h.fortsetzen : h.zumStart}</a>
          {u.teilnehmer > 0 && <a className="me-knopf" href={wegZu.eventStartnummern(u.event.id)}>{h.startnummern}</a>}
          <a className="me-knopf" href={wegZu.eventEinstellungen(u.event.id)}>{h.einstellungen}</a>
        </div>
      )}
    </section>
  );
}

/** Eine Karte in „Alle Events“: Format, Name, Angaben, Status und der passende Knopf. */
function Karte({ u, jetzt }: { u: EventUebersicht; jetzt: Date }) {
  const k = t.meineEvents.karte;
  const fertig = u.stand === 'abgeschlossen';
  const teilnehmer = u.teilnehmer ? t.events.teilnehmer(u.teilnehmer) : k.keineTeilnehmer;
  // Kommende Events zeigen das Datum, vergangene den Abstand („vor 3 Wochen“)
  const tage = tageBis(u.event.datum, jetzt);
  const datum = tage === null ? t.meineEvents.datumOffen : fertig && tage < 0 ? t.meineEvents.abstand(abstand(tage)) : kurzesDatum(u.event.datum, jetzt)!;

  let titel: string, wert: string, knopf: string;
  if (u.stand === 'nicht-lesbar') { titel = k.nichtLesbar; wert = k.nichtLesbarText; knopf = k.oeffnen; }
  else if (u.stand === 'laeuft') { titel = k.laeuft; wert = k.laeuftJetzt; knopf = k.rennleitung; }
  else if (u.stand === 'in-vorbereitung') { titel = k.vorbereitung; wert = k.schritt(u.schritt ?? 3); knopf = k.fortsetzen; }
  else if (u.stand === 'startbereit') { titel = k.startbereit; wert = wann(u, jetzt); knopf = k.zumStart; }
  else {
    titel = u.sieg ? k.sieg : k.abgeschlossen;
    const leistung = u.sieg ? (u.regeln && wertungsart(u.regeln) === 'zeit' && u.format === 'klassisch' ? k.runden(u.sieg.runden) : u.sieg.gesamt !== null ? fmtZeit(u.sieg.gesamt) : '') : '';
    wert = u.sieg ? [u.sieg.namen.join(' & '), leistung].filter(Boolean).join(' · ') : k.ohneWertung;
    knopf = k.ergebnis;
  }

  return (
    <article className="me-karte">
      {u.stand !== 'nicht-lesbar' && <FormatMarke format={u.format} klein />}
      <h3>{u.event.name}</h3>
      <div className="me-karte-angaben">{u.stand === 'nicht-lesbar' ? datum : `${datum} · ${teilnehmer}`}</div>
      <div className="me-karte-stand">
        <div className="me-karte-stand-titel">{titel}</div>
        <div className="me-karte-stand-wert">{wert}</div>
      </div>
      <div className="me-karte-knoepfe">
        <a className={'me-karte-knopf' + (u.stand === 'laeuft' ? ' stark' : '')} href={fertig ? wegZu.eventStand(u.event.id) : wegZu.event(u.event.id)}>{knopf}</a>
        {u.stand !== 'nicht-lesbar' && <a className="me-karte-knopf" href={wegZu.eventEinstellungen(u.event.id)}>{k.einstellungen}</a>}
      </div>
    </article>
  );
}
