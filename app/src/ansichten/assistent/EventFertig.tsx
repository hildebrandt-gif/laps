/*
  Abschluss des Assistenten „Neues Event“ (design/screens/EventFertig): erscheint nach „Event speichern“.
  Links die Zusammenfassung in einem Satz und die nächsten Schritte, rechts die fertige Startnummer mit Konfetti.
  Kein „Abbrechen“ mehr (das Event ist gespeichert); der kurze Dreiklang ertönt nur bei eingeschalteten Tönen
  (design/AENDERUNGEN.md, Design-Check 2). „Einladung teilen“ kommt mit V1.
*/
import { useEffect } from 'react';
import type { CSSProperties } from 'react';
import { leseDatum } from '../../app/datum';
import { spieleTon } from '../../app/ton';
import { wegZu } from '../../app/weg';
import { anzeigeName, optionenVon } from '../../daten/typen';
import type { EventDaten } from '../../daten';
import { ZurueckOben } from '../../design/bausteine';
import { StartnummerKarte } from '../../design/StartnummerKarte';
import { bisIchBeende, fmtLimit, fmtPace, limitFuer, mitAusscheiden, wertungsart, mitDurchfahrten } from '../../rennlogik';
import type { Regeln } from '../../rennlogik';
import { t } from '../../texte/de';
import { PfeilRechts } from './Rahmen';
import './event-fertig.css';


/** Events, für die der Ton in dieser Sitzung schon erklungen ist – es soll nur beim ersten Anzeigen kommen. */
const gehupt = new Set<string>();

const tx = t.assistent.fertig;

/** 2.19 → „2,19“ (höchstens zwei Stellen nach dem Komma) */
const zahl = (n: number): string => String(Math.round(n * 100) / 100).replace('.', ',');
/** Unter 1 km in Metern, sonst in Kilometern; ohne eingetragene Länge leer. */
const laenge = (km: number): string => (km > 0 ? (km < 1 ? tx.meter(Math.round(km * 1000)) : tx.kilometer(zahl(km))) : '');

/** Strecke und Regeln als Satzteil hinter dem Formatnamen, dazu die Regel in einem Satz. */
function streckeUndRegel(regeln: Regeln): { strecke: string; regel: string } {
  const runde = laenge(regeln.rundenKm);
  if (mitAusscheiden(regeln.format)) {
    const limit = limitFuer(regeln, 0);
    // Last One Standing: fester Takt statt eines Limits, das kürzer wird
    if (regeln.format === 'last-one-standing') return { strecke: tx.strecke.paceRace(runde), regel: tx.regel.los(limit, regeln.rundenKm > 0 ? fmtPace(limit, regeln.rundenKm) : '') };
    return { strecke: tx.strecke.paceRace(runde), regel: tx.regel.paceRace(fmtLimit(limit), regeln.rundenKm > 0 ? fmtPace(limit, regeln.rundenKm) : '', regeln.limitSchritt) };
  }
  if (regeln.format === 'stoppuhr') return { strecke: t.stoppuhr.fertig.strecke(t.stoppuhr.strecke(regeln.einheit ?? 'runden', runde)), regel: t.stoppuhr.fertig.regel };
  if (!mitDurchfahrten(regeln.format)) return { strecke: tx.strecke.paceUp(regeln.runden, runde), regel: tx.regel.paceUp };
  if (regeln.format === 'spendenlauf') {
    return { strecke: bisIchBeende(regeln) ? tx.strecke.offen(runde) : tx.strecke.zeit(zahl((regeln.dauerSek ?? 0) / 60), runde), regel: tx.regel.spendenlauf };
  }
  const art = wertungsart(regeln);
  if (regeln.format === 'schaetzlauf') {
    const sl = t.assistent.strecke.regel.schaetzlauf;
    return { strecke: tx.strecke.strecke(runde), regel: regeln.schaetzung === 'gemeinsam' ? sl.gemeinsam.text(Math.round(regeln.rundenKm * 1000), fmtLimit(regeln.zielzeitSek ?? 0)) : sl.eigene.text };
  }
  if (art === 'strecke') return { strecke: tx.strecke.strecke(runde), regel: tx.regel.strecke };
  if (art === 'runden') return { strecke: tx.strecke.runden(regeln.runden, runde), regel: tx.regel.runden };
  return { strecke: tx.strecke.zeit(zahl((regeln.dauerSek ?? 0) / 60), runde), regel: tx.regel.zeit };
}

/** „Freitag, 4. Dezember“ – mit Jahr, wenn es nicht das laufende ist. */
function langesDatum(d: Date): string {
  const teil = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('de-DE', o);
  return tx.datum(teil({ weekday: 'long' }), d.getDate(), teil({ month: 'long' }), d.getFullYear() === new Date().getFullYear() ? undefined : d.getFullYear());
}

/* Konfetti wie gezeichnet: Lage und Größe in der Fläche von 540 × 560 px, Farbe als Bedeutung, Drehung in Grad. */
const KONFETTI: [x: number, y: number, breite: number, hoehe: number, farbe: string, drehung: number][] = [
  [40, 40, 10, 22, 'var(--akzent)', 20],
  [420, 30, 8, 18, 'var(--gold)', -30],
  [360, 470, 10, 22, 'var(--erfolg)', 45],
  [20, 400, 8, 18, 'var(--blau)', -15],
  [480, 230, 9, 20, 'var(--format-schaetzlauf)', 60],
  [110, 520, 8, 16, 'var(--gold)', 10],
  [250, 0, 8, 18, 'var(--erfolg)', -50],
  [500, 520, 10, 10, 'var(--akzent)', 0]
];

export function EventFertig({ daten }: { daten: EventDaten }) {
  const { event, lauf } = daten;
  const id = event.id;
  const format = lauf.regeln.format;
  const toene = optionenVon(lauf).toene;

  // Ein kurzer Dreiklang einmal beim ersten Anzeigen (nur bei eingeschalteten Tönen). Lässt der Browser den Ton nicht zu, passiert einfach nichts.
  useEffect(() => {
    if (!toene || gehupt.has(id)) return;
    gehupt.add(id);
    spieleTon('runde');
  }, [id, toene]);

  const liste = [...daten.teilnahmen].sort((a, b) => a.reihenfolge - b.reihenfolge);
  const erste = liste[0];
  const kinder = liste.filter(p => p.kind).length;

  const tag = leseDatum(event.datum);
  const startzeit = event.startzeit ?? '';
  const wannWo = [tag && langesDatum(tag), startzeit && (tag ? startzeit : tx.uhrzeit(startzeit)), event.ort.trim()].filter(Boolean).join(', ');
  const { strecke, regel } = streckeUndRegel(lauf.regeln);
  const artikel = liste.length > 0 ? tx.artikel[format] : '';
  // Stoppuhr: kein Rennen und nicht nur fürs Laufen – eigene Überschrift und neutraler Satz
  const su = format === 'stoppuhr' ? t.stoppuhr.fertig : null;

  const karteDatum = tag ? tx.karte.datum(String(tag.getDate()).padStart(2, '0'), String(tag.getMonth() + 1).padStart(2, '0')) : '';

  return (
    <div className="assistent">
      <header className="assistent-kopf">
        <ZurueckOben href={wegZu.events} label={t.assistent.zurueckObenLang}>{t.assistent.zurueckOben}</ZurueckOben>
        <nav className="assistent-schritte" aria-label={t.assistent.schritte.titel}>
          {t.assistent.schritte.namen.map(name => (
            <span key={name} className="erledigt">
              <span className="balken" aria-hidden="true" />
              <span className="name">{'✓ ' + name}</span>
            </span>
          ))}
        </nav>
        <span />
      </header>

      <main className="fertig">
        <div className="fertig-text">
          <span className="schritt-marke">{tx.marke}</span>
          <h1 className="fertig-titel">{(su ?? tx).titel[0]}<br />{(su ?? tx).titel[1]}</h1>
          <p className="fertig-satz">
            {wannWo && wannWo + ' · '}{su ? su.wer(liste.length) : tx.wer(liste.length, kinder)} {artikel && artikel + ' '}<b>{t.formate[format].name}</b>{strecke && ' ' + strecke}. {regel}
          </p>
          <div className="fertig-knoepfe">
            <a className="fertig-knopf haupt" href={wegZu.event(id)}>
              <span><b>{(su ?? tx).start.titel}</b><span>{(su ?? tx).start.text}</span></span>
              <PfeilRechts />
            </a>
            {liste.length > 0 && (
              <a className="fertig-knopf" href={wegZu.eventStartnummern(id)}>
                <span><b>{tx.drucken.titel}</b><span>{tx.drucken.text(liste.length)}</span></span>
                <PfeilRechts />
              </a>
            )}
            <a className="fertig-knopf" href={wegZu.events}>
              <span><b>{tx.spaeter.titel}</b><span>{tx.spaeter.text}</span></span>
              <PfeilRechts />
            </a>
          </div>
        </div>

        <div className="fertig-bild">
          <div className="fertig-flaeche">
            {KONFETTI.map(([x, y, breite, hoehe, farbe, drehung], i) => (
              <span key={i} className="fertig-konfetti" aria-hidden="true"
                style={{ left: x / 5.4 + '%', top: y / 5.6 + '%', width: breite, height: hoehe, background: farbe, transform: `rotate(${drehung}deg)` } as CSSProperties} />
            ))}
            <div className="fertig-karte">
              <StartnummerKarte
                nummer={erste ? erste.startnummer : tx.karte.beispielNummer}
                name={erste ? anzeigeName(erste) : tx.karte.beispielName}
                event={event.name}
                zeile={[t.formate[format].name, karteDatum, event.ort.trim() || startzeit].filter(Boolean).join(' · ')}
                farbe={`var(--format-${format})`}
                neigung={-5}
                titel={tx.karte.titel}
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
