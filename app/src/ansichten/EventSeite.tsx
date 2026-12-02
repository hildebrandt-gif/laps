import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { dateiName, speichereDatei } from '../app/datei';
import { Kopf } from '../app/Kopf';
import { useApp } from '../app/kontext';
import { geheZu, wegZu } from '../app/weg';
import { anzeigeName, optionenVon, SpeicherProblem } from '../daten';
import type { Geladen } from '../daten';
import { Auswahl, Dialog, Feld, Karte, Knopf, KnopfLink, Marke, Startnummer, useMeldung } from '../design/bausteine';
import type { FormatId } from '../rennlogik';
import { t } from '../texte/de';
import { formatFarbe } from './MeineEvents';
import { NameAendern } from './NameAendern';
import { EventRahmen } from './rennen/EventRahmen';

// Formate der Beta. Ein Event in einem anderen Format (aus einer Sicherung) behält es und wird mit angezeigt.
const BETA_FORMATE: FormatId[] = ['klassisch', 'pace-up'];

export function EventSeite({ id }: { id: string }) {
  const { speicher } = useApp();
  const melde = useMeldung();
  const [geladen, setGeladen] = useState<Geladen | 'fehlt' | null>(null);
  const [loeschen, setLoeschen] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState(false);
  const nameFeld = useRef<HTMLInputElement>(null);

  const lade = useCallback(() => {
    speicher.laden(id).then(setGeladen).catch(() => setGeladen('fehlt'));
  }, [speicher, id]);
  useEffect(lade, [lade]);

  if (geladen === null) return <Kopf />;

  if (geladen === 'fehlt') {
    return (
      <>
        <Kopf />
        <main className="seite schmal">
          <h1 className="t-titel">{t.event.nichtGefunden.titel}</h1>
          <p className="t-text">{t.event.nichtGefunden.text}</p>
          <div><KnopfLink href={wegZu.events}>{t.app.zurueck}</KnopfLink></div>
        </main>
      </>
    );
  }

  if (!geladen.ok) {
    // Beschädigte Daten: nichts verändern, Rohdaten zum Sichern anbieten (docs/05, Entscheidung 11)
    const roh = JSON.stringify(geladen.roh, null, 1);
    return (
      <>
        <Kopf />
        <main className="seite schmal">
          <h1 className="t-titel">{t.event.nichtLesbar.titel}</h1>
          <p className="t-text">{t.event.nichtLesbar.text}</p>
          <div className="zeile">
            <Knopf onClick={() => void speichereDatei(dateiName('laps-rohdaten', 'event'), roh)}>{t.event.nichtLesbar.knopf}</Knopf>
            <KnopfLink art="neben" href={wegZu.events}>{t.app.zurueck}</KnopfLink>
          </div>
        </main>
      </>
    );
  }

  const { event, lauf, teilnahmen, protokoll } = geladen.daten;
  const gestartet = protokoll.length > 0;
  const format = lauf.regeln.format;

  async function aendere(feld: 'name' | 'datum' | 'ort', wert: string) {
    try { await speicher.eventAendern(id, { [feld]: wert }); lade(); }
    catch (e) { if (e instanceof SpeicherProblem && e.grund === 'name-fehlt') melde(t.neuesEvent.nameFehlt, true); lade(); }
  }

  async function fuegeHinzu(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) { melde(t.event.teilnehmerNameFehlt, true); return; }
    // Ein Pflichtfeld „Name“: Der eingetippte Name steht vollständig im Feld Vorname, der Nachname bleibt leer (docs/05, Entscheidungen vom 01.12.2026).
    const angaben = { vorname: name, kind };
    // Feld sofort leeren und den Cursor zurück in „Name“: So lassen sich Namen zügig hintereinander eintragen.
    setName(''); setKind(false);
    nameFeld.current?.focus();
    const neu = await speicher.teilnehmerHinzufuegen(id, angaben);
    melde(t.event.hinzugefuegt(anzeigeName(neu), neu.startnummer));
    lade();
  }

  async function sichere() {
    const s = await speicher.sicherung(id);
    await speichereDatei(dateiName('laps-sicherung', event.name), JSON.stringify(s, null, 1));
    melde(t.event.sicherungGespeichert);
  }

  async function loesche() {
    await speicher.eventLoeschen(id);
    melde(t.event.geloescht(event.name));
    geheZu(wegZu.events);
  }

  const letzte = teilnahmen[teilnahmen.length - 1];

  // Die Leiste mit den drei Reitern steht auf allen drei Seiten des Events – auch hier (Rückmeldung nach Prüfpunkt B).
  return (
    <EventRahmen id={id} name={event.name} reiter="einstellungen">
      <main className="seite" style={formatFarbe(format)}>
        <div className="seitenkopf">
          <div>
            <a className="t-marke" href={wegZu.events} style={{ textDecoration: 'none', minHeight: 'var(--touch)', display: 'inline-flex', alignItems: 'center' }}>‹ {t.app.zurueck}</a>
            <h1 className="t-titel">{event.name}</h1>
          </div>
          <Marke farbe="ohne-punkt" style={{ color: 'var(--format-farbe)' }}>{t.formate[format].name}</Marke>
        </div>
        <div className="zeile">
          <KnopfLink art="neben" href={wegZu.eventStartnummern(id)}>{t.druck.startnummern.titel}</KnopfLink>
          <KnopfLink art="neben" href={wegZu.eventUrkunden(id)}>{t.druck.urkunden.titel}</KnopfLink>
        </div>

        <div className="spalten">
          <Karte>
            <span className="t-marke">{t.event.abschnitt.event}</span>
            <div className="felder">
              <div className="breit"><EventFeld titel={t.event.name} wert={event.name} onFertig={w => void aendere('name', w)} /></div>
              <EventFeld titel={t.event.datum} wert={event.datum} type="date" onFertig={w => void aendere('datum', w)} />
              <EventFeld titel={t.event.ort} wert={event.ort} placeholder={t.event.ortPlatzhalter} onFertig={w => void aendere('ort', w)} />
            </div>

            <span className="t-marke" style={{ marginTop: 8 }}>{t.event.abschnitt.format}</span>
            {gestartet
              ? <p className="t-klein">{t.event.formatGesperrt}</p>
              : <Auswahl titel={t.event.abschnitt.format} wert={format} gross moeglich={[...new Set([...BETA_FORMATE, format])].map(f => ({ wert: f, text: t.formate[f].name }))}
                  onWahl={f => void speicher.formatWechseln(id, f).then(lade)} />}
            <p className="t-text">{t.formate[format].regel}</p>

            <span className="t-marke" style={{ marginTop: 8 }}>{t.event.abschnitt.zieleingabe}</span>
            <label className="haken"><input type="checkbox" checked={optionenVon(lauf).scanner} onChange={e => void speicher.optionenAendern(id, { scanner: e.target.checked }).then(lade)} />{t.event.scanner}</label>
            <p className="t-klein">{t.event.scannerText}</p>
          </Karte>

          <Karte>
            <div className="zeile auseinander">
              <span className="t-marke">{t.event.abschnitt.teilnehmer}</span>
              <span className="t-klein">{t.events.teilnehmer(teilnahmen.length)}</span>
            </div>
            {gestartet ? <p className="t-klein">{t.event.teilnehmerGesperrt}</p> : (
              <form className="teilnehmer-neu" onSubmit={fuegeHinzu}>
                <Feld titel={t.event.teilnehmerName} wert={name} onAendern={setName} enterKeyHint="done" feldRef={nameFeld} />
                <div className="zeile">
                  <label className="haken"><input type="checkbox" checked={kind} onChange={e => setKind(e.target.checked)} />{t.event.kind}</label>
                  <Knopf type="submit" klein>{t.event.hinzufuegen}</Knopf>
                </div>
              </form>
            )}
            {teilnahmen.length === 0 ? <p className="t-klein">{t.event.keineTeilnehmer}</p> : (
              <ul className="teilnehmerliste">
                {teilnahmen.map(p => (
                  <li key={p.id}>
                    <span className="teilnehmer-nr">{p.startnummer}</span>
                    <NameAendern name={anzeigeName(p)} klasse="teilnehmer-name" onAendern={neu => speicher.teilnehmerAendern(p.id, { name: neu }).then(lade).catch(() => melde(t.event.teilnehmerNameFehlt, true))} />
                    {p.kind && <Marke farbe="ohne-punkt">{t.event.kind}</Marke>}
                    <button type="button" className="symbolknopf" disabled={gestartet} aria-label={t.event.entfernen(anzeigeName(p))}
                      onClick={() => void speicher.teilnehmerEntfernen(p.id).then(lade)}>✕</button>
                  </li>
                ))}
              </ul>
            )}
            {letzte && <Startnummer nummer={letzte.startnummer} event={event.name} fuss={`${anzeigeName(letzte)} · ${t.formate[format].name}`} farbe="var(--format-farbe)" />}
          </Karte>

          <Karte>
            <span className="t-marke">{t.event.folgt.titel}</span>
            <p className="t-text">{t.event.folgt.text}</p>
            <span className="t-marke" style={{ marginTop: 8 }}>{t.event.abschnitt.daten}</span>
            <p className="t-klein">{t.event.sicherungText}</p>
            <div className="zeile">
              <Knopf art="neben" onClick={() => void sichere()}>{t.event.sicherung}</Knopf>
              <Knopf art="leise" onClick={() => setLoeschen(true)}>{t.event.loeschen}</Knopf>
            </div>
          </Karte>
        </div>
      </main>

      {loeschen && (
        <Dialog titel={t.event.loeschenFrage.titel} onSchliessen={() => setLoeschen(false)} knoepfe={
          <>
            <Knopf art="neben" onClick={() => setLoeschen(false)}>{t.app.abbrechen}</Knopf>
            <Knopf art="gefahr" onClick={() => void loesche()}>{t.event.loeschenFrage.ja}</Knopf>
          </>
        }>{t.event.loeschenFrage.text(event.name)}</Dialog>
      )}
    </EventRahmen>
  );
}

/** Feld, das beim Verlassen (oder mit Enter) speichert. */
function EventFeld({ titel, wert, onFertig, ...rest }: { titel: string; wert: string; onFertig: (w: string) => void; type?: string; placeholder?: string }) {
  const [text, setText] = useState(wert);
  useEffect(() => setText(wert), [wert]);
  const fertig = () => { if (text !== wert) onFertig(text); };
  return <Feld titel={titel} wert={text} onAendern={w => { setText(w); if (rest.type === 'date') onFertig(w); }} onBlur={fertig}
    onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} enterKeyHint="done" {...rest} />;
}
