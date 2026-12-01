import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { Kopf } from '../app/Kopf';
import { useApp } from '../app/kontext';
import { geheZu, wegZu } from '../app/weg';
import { leseSicherung, SpeicherProblem } from '../daten';
import type { EventUebersicht, Sicherung } from '../daten';
import { Auswahl, Dialog, Feld, Karte, Knopf, KnopfLink, Marke, useMeldung } from '../design/bausteine';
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
  const melde = useMeldung();
  const [liste, setListe] = useState<EventUebersicht[] | null>(null);
  const [neu, setNeu] = useState(false);
  const [ersetzen, setErsetzen] = useState<Sicherung | null>(null);
  const dateiFeld = useRef<HTMLInputElement>(null);

  const lade = useCallback(() => { speicher.uebersicht().then(setListe); }, [speicher]);
  useEffect(lade, [lade]);

  async function sicherungGewaehlt(datei: File | undefined) {
    if (!datei) return;
    const gelesen = leseSicherung(await datei.text());
    if (!gelesen.ok) {
      const grund = gelesen.befunde[0]!;
      melde(grund in t.sicherung.fehler ? t.sicherung.fehler[grund as keyof typeof t.sicherung.fehler] : t.sicherung.fehler.sonst, true);
      return;
    }
    await ladeSicherung(gelesen.sicherung, false);
  }

  async function ladeSicherung(s: Sicherung, ueberschreiben: boolean) {
    try {
      await speicher.sicherungLaden(s, { ersetzen: ueberschreiben });
      setErsetzen(null);
      melde(t.sicherung.geladen(s.event.name));
      lade();
    } catch (e) {
      if (e instanceof SpeicherProblem && e.grund === 'existiert-schon') setErsetzen(s); // erst nachfragen
      else melde(t.sicherung.fehler.sonst, true);
    }
  }

  const sicherungKnopf = (
    <>
      <Knopf art="neben" onClick={() => dateiFeld.current?.click()}>{t.events.sicherungLaden}</Knopf>
      <input ref={dateiFeld} type="file" accept=".json,application/json" hidden onChange={e => { void sicherungGewaehlt(e.target.files?.[0]); e.target.value = ''; }} />
    </>
  );

  return (
    <>
      <Kopf>{istFrei('event-anlegen') && <Knopf klein onClick={() => setNeu(true)}>{t.events.neu}</Knopf>}</Kopf>
      <main className="seite">
        <div className="seitenkopf">
          <div>
            <span className="t-marke akzent">{t.events.marke}</span>
            <h1 className="t-titel">{t.events.titel}</h1>
          </div>
        </div>

        {liste && liste.length === 0 && (
          <Karte className="leer">
            <h2 className="t-titel">{t.events.leer.titel}</h2>
            <p className="t-text">{t.events.leer.text}</p>
            <div className="zeile">
              <Knopf onClick={() => setNeu(true)}>{t.events.leer.knopf}</Knopf>
              {sicherungKnopf}
            </div>
          </Karte>
        )}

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

      {neu && <NeuesEvent onSchliessen={() => setNeu(false)} />}
      {ersetzen && (
        <Dialog titel={t.sicherung.ersetzen.titel} onSchliessen={() => setErsetzen(null)} knoepfe={
          <>
            <Knopf art="neben" onClick={() => setErsetzen(null)}>{t.app.abbrechen}</Knopf>
            <Knopf art="gefahr" onClick={() => void ladeSicherung(ersetzen, true)}>{t.sicherung.ersetzen.ja}</Knopf>
          </>
        }>{t.sicherung.ersetzen.text(ersetzen.event.name)}</Dialog>
      )}
    </>
  );
}

/** Ein Event entsteht mit Name und Wettkampfformat. Ohne Auswahl: Klassisches Rennen. */
function NeuesEvent({ onSchliessen }: { onSchliessen: () => void }) {
  const { speicher } = useApp();
  const melde = useMeldung();
  const [name, setName] = useState('');
  const [format, setFormat] = useState<FormatId>('klassisch');

  async function anlegen(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) { melde(t.neuesEvent.nameFehlt, true); return; }
    const d = await speicher.eventAnlegen({ name, format });
    onSchliessen();
    geheZu(wegZu.event(d.event.id));
  }

  return (
    <Dialog titel={t.neuesEvent.titel} onSchliessen={onSchliessen} knoepfe={
      <>
        <Knopf art="neben" onClick={onSchliessen}>{t.app.abbrechen}</Knopf>
        <Knopf type="submit" form="neues-event">{t.neuesEvent.anlegen}</Knopf>
      </>
    }>
      <form id="neues-event" onSubmit={anlegen} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Feld titel={t.neuesEvent.name} wert={name} onAendern={setName} placeholder={t.neuesEvent.namePlatzhalter} autoFocus enterKeyHint="done" />
        <div className="feld">
          {t.neuesEvent.format}
          <Auswahl titel={t.neuesEvent.format} wert={format} onWahl={setFormat} gross moeglich={FORMATE.map(f => ({ wert: f, text: t.formate[f].name }))} />
        </div>
        <p className="t-klein" style={formatFarbe(format)}><b style={{ color: 'var(--format-farbe)' }}>{t.formate[format].name}:</b> {t.formate[format].regel}</p>
      </form>
    </Dialog>
  );
}
