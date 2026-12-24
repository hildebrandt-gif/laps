/*
  Wertungsgruppen und Geschlecht in der Teilnehmerliste (Teilpaket 3.2; design/screens/AssistentTeilnehmer,
  design/AENDERUNGEN.md Nr. 4 und 12). Gemeinsam für den Assistenten und die Event-Einstellungen:
  – je Person eine Auswahl „Geschlecht“ (weiblich, männlich, divers, keine Angabe) und „Wertungsgruppe“ (höchstens eine;
    „+ Neue Gruppe …“ legt eine an und trägt die Person gleich ein),
  – der Kasten „Wertungsgruppen“: jede Gruppe mit der Zahl ihrer Personen, umbenennen (Name antippen), löschen
    (mit Rückfrage; die Personen stehen danach auf „keine“) und „+ Neue Gruppe“.
  Beides wirkt nur, solange der Schalter „Wertungsgruppen“ an ist; ausgeschaltet bleibt alles gespeichert.
*/
import { useCallback, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { useApp } from '../app/kontext';
import { GRUPPENNAME_MAX, SpeicherProblem } from '../daten';
import type { Event, Teilnahme, Wertungsgruppe } from '../daten';
import { Dialog, Knopf, useMeldung } from '../design/bausteine';
import type { Geschlecht } from '../rennlogik';
import { t } from '../texte/de';
import { NameAendern } from './NameAendern';
import './wertungsangaben.css';

const tx = t.wertungsgruppen;
const GESCHLECHTER: Geschlecht[] = ['w', 'm', 'd'];
const NEU = '+neu';

/** Auswahl „Geschlecht“. `kurz`: in der schmalen Spalte der Liste steht ohne Angabe nur ein Strich. */
export function GeschlechtWahl({ wert, label, kurz, onWahl }: { wert: Geschlecht | undefined; label: string; kurz?: boolean; onWahl: (g: Geschlecht | null) => void }) {
  return (
    <select className={'wa-wahl' + (wert ? ' gewaehlt' : '')} aria-label={label} value={wert ?? ''} onChange={e => onWahl((e.target.value || null) as Geschlecht | null)}>
      <option value="">{kurz ? tx.geschlechtLeer : tx.geschlecht.keine}</option>
      {GESCHLECHTER.map(g => <option key={g} value={g}>{tx.geschlecht[g]}</option>)}
    </select>
  );
}

/** Auswahl „Wertungsgruppe“: keine, jede Gruppe des Events und – wo angeboten – „+ Neue Gruppe …“. */
export function GruppenWahl({ gruppen, wert, label, onWahl, onNeu }: { gruppen: Wertungsgruppe[]; wert: string | undefined; label: string; onWahl: (id: string | null) => void; onNeu?: () => void }) {
  const gewaehlt = gruppen.some(g => g.id === wert) ? wert! : '';
  return (
    <select className={'wa-wahl' + (gewaehlt ? ' gewaehlt' : '')} aria-label={label} value={gewaehlt}
      onChange={e => { if (e.target.value === NEU) onNeu?.(); else onWahl(e.target.value || null); }}>
      <option value="">{tx.keineGruppe}</option>
      {gruppen.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
      {onNeu && <option value={NEU}>{tx.neueGruppe}</option>}
    </select>
  );
}

const fehlerText = (e: unknown): string => {
  const grund = e instanceof SpeicherProblem ? e.grund : '';
  return grund in tx.kasten.fehler ? tx.kasten.fehler[grund as keyof typeof tx.kasten.fehler] : tx.kasten.fehler.sonst;
};

/**
 * Die Teile für eine Teilnehmerliste: die beiden Auswahlen je Zeile, der Kasten „Wertungsgruppen“ und die Fenster dazu.
 * `nachAenderung` lädt die Liste neu.
 */
export function useWertungsangaben({ event, teilnahmen, nachAenderung, hinweis }: { event: Event; teilnahmen: Teilnahme[]; nachAenderung: () => Promise<void>; /** eigener Satz unter dem Kasten (Spendenlauf: ohne „Kind“ und Geschlecht) */ hinweis?: string }): {
  geschlecht: (p: Teilnahme, wer: string) => ReactNode; gruppe: (p: Teilnahme, wer: string) => ReactNode; kasten: ReactNode; fenster: ReactNode;
} {
  const { speicher } = useApp();
  const melde = useMeldung();
  const gruppen = event.gruppen ?? [];
  /** „Neue Gruppe“ ist offen: aus dem Kasten (ohne Person) oder aus der Zeile einer Person, die gleich eingetragen wird */
  const [neu, setNeu] = useState<{ fuer?: string } | null>(null);
  const [name, setName] = useState('');
  const [loeschen, setLoeschen] = useState<Wertungsgruppe | null>(null);
  // Die Fenster schließen über gleichbleibende Funktionen, sonst holt sich das Fenster bei jedem Tastendruck den Fokus zurück.
  const schliesseNeu = useCallback(() => setNeu(null), []);
  const schliesseLoeschen = useCallback(() => setLoeschen(null), []);

  const tue = async (tun: () => Promise<unknown>): Promise<boolean> => {
    let ok = true;
    try { await tun(); } catch (e) { ok = false; melde(fehlerText(e), true); }
    await nachAenderung();
    return ok;
  };
  const anlegen = async (e: FormEvent) => {
    e.preventDefault();
    const fuer = neu?.fuer;
    const ok = await tue(async () => {
      const g = await speicher.gruppeAnlegen(event.id, name);
      if (fuer) await speicher.teilnehmerAendern(fuer, { gruppe: g.id });
      melde(tx.kasten.angelegt(g.name));
    });
    if (ok) { setNeu(null); setName(''); }
  };
  const zahl = (g: Wertungsgruppe) => teilnahmen.filter(p => p.gruppen?.includes(g.id)).length;

  return {
    geschlecht: (p, wer) => <GeschlechtWahl kurz wert={p.geschlecht} label={tx.geschlechtVon(wer)} onWahl={g => void tue(() => speicher.teilnehmerAendern(p.id, { geschlecht: g }))} />,
    gruppe: (p, wer) => (
      <GruppenWahl gruppen={gruppen} wert={p.gruppen?.[0]} label={tx.gruppeVon(wer)}
        onWahl={id => void tue(() => speicher.teilnehmerAendern(p.id, { gruppe: id }))} onNeu={() => { setName(''); setNeu({ fuer: p.id }); }} />
    ),
    kasten: (
      <div className="wa-kasten">
        {gruppen.length > 0 && (
          <ul aria-label={tx.kasten.liste}>
            {gruppen.map(g => (
              <li key={g.id}>
                <NameAendern name={g.name} klasse="wa-gruppe" maxLaenge={GRUPPENNAME_MAX} ansage={{ knopf: tx.kasten.umbenennen(g.name), feld: tx.kasten.nameFeld(g.name) }} onAendern={neuerName => void tue(() => speicher.gruppeUmbenennen(event.id, g.id, neuerName))} />
                <span className="wa-zahl">{tx.kasten.personen(zahl(g))}</span>
                <button type="button" className="wa-weg" aria-label={tx.kasten.loeschen(g.name)} onClick={() => setLoeschen(g)}>✕</button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="wa-neu" onClick={() => { setName(''); setNeu({}); }}>{tx.kasten.neu}</button>
        <span className="wa-hinweis">{hinweis ?? tx.kasten.hinweis}</span>
      </div>
    ),
    fenster: (
      <>
        {neu && (
          <Dialog titel={tx.kasten.neuTitel} onSchliessen={schliesseNeu} knoepfe={
            <><Knopf art="neben" onClick={schliesseNeu}>{t.app.abbrechen}</Knopf><Knopf type="submit" form="wa-neu-form" disabled={!name.trim()}>{tx.kasten.anlegen}</Knopf></>
          }>
            <form id="wa-neu-form" className="wa-neu-form" onSubmit={e => void anlegen(e)}>
              <input autoFocus aria-label={tx.kasten.neuFeld} placeholder={tx.kasten.neuPlatzhalter} value={name} maxLength={GRUPPENNAME_MAX} onChange={e => setName(e.target.value)}
                autoComplete="off" autoCorrect="off" autoCapitalize="words" spellCheck={false} enterKeyHint="done" />
            </form>
          </Dialog>
        )}
        {loeschen && (
          <Dialog titel={tx.kasten.frage.titel(loeschen.name)} onSchliessen={schliesseLoeschen} knoepfe={
            <>
              <Knopf art="neben" onClick={schliesseLoeschen}>{t.app.abbrechen}</Knopf>
              <Knopf art="gefahr" onClick={() => { const g = loeschen; setLoeschen(null); void tue(async () => { await speicher.gruppeLoeschen(event.id, g.id); melde(tx.kasten.geloescht(g.name)); }); }}>{tx.kasten.frage.ja}</Knopf>
            </>
          }>{tx.kasten.frage.text(zahl(loeschen))}</Dialog>
        )}
      </>
    )
  };
}
