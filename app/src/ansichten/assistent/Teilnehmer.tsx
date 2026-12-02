/*
  Assistent, Schritt 3: Teilnehmer (design/screens/AssistentTeilnehmer, design/AENDERUNGEN.md Nr. 4).
  Ein Feld „Name“ (steht vollständig im Vornamen, docs/05 vom 01.12.2026), Enter trägt ein und leert das Feld.
  Die Reihenfolge ändert man am Griff: ziehen mit Finger oder Maus, oder Pfeiltasten. Jede Eingabe wird sofort gespeichert.
  Beta: „Wertungsgruppen“ blendet nur die Spalte „Kind“ ein; „Mehrere hinzufügen“ öffnet direkt die Namensliste.
*/
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, FormEvent, KeyboardEvent, PointerEvent } from 'react';
import { useApp } from '../../app/kontext';
import { geheZu, wegZu } from '../../app/weg';
import { anzeigeName } from '../../daten';
import { useMeldung } from '../../design/bausteine';
import { leseNamensliste } from '../../rennlogik';
import { t } from '../../texte/de';
import { NameAendern } from '../NameAendern';
import { AssistentRahmen } from './Rahmen';
import type { SchrittProps } from './typen';
import './teilnehmer.css';

/** Ab so vielen Personen erscheint das Suchfeld (bei kurzen Listen nicht). */
export const SUCHE_AB = 15;
const zweistellig = (nummer: string | number) => String(nummer).padStart(2, '0');

interface Zug {
  id: string;
  /** Stelle beim Anfassen und Stelle, an der die Zeile beim Loslassen landet */
  von: number;
  nach: number;
  /** Verschiebung der gezogenen Zeile in px */
  dy: number;
  hoehe: number;
}

export function AssistentTeilnehmer({ daten, neuLaden }: SchrittProps) {
  const { speicher } = useApp();
  const melde = useMeldung();
  const tx = t.assistent.teilnehmer;
  const { event, teilnahmen } = daten;
  const gruppen = !!event.wertungsgruppen;
  // Pace Up: Der Schalter entscheidet, ob Kinder und Erwachsene bei den Strafen getrennt verglichen werden – nach dem Start bleibt er, wie er ist.
  const gruppenGesperrt = daten.lauf.regeln.format === 'pace-up' && daten.protokoll.length > 0;
  const anpassen = event.nummernAnpassen !== false;

  const [suche, setSuche] = useState('');
  const [fenster, setFenster] = useState(false);
  const [name, setName] = useState('');
  const [zug, setZug] = useState<Zug | null>(null);
  /** Reihenfolge direkt nach dem Loslassen, bis der Speicher sie bestätigt hat */
  const [vorlaeufig, setVorlaeufig] = useState<string[] | null>(null);
  const [ansage, setAnsage] = useState('');

  const feld = useRef<HTMLInputElement>(null);
  const tabelle = useRef<HTMLDivElement>(null);
  const mehrKnopf = useRef<HTMLButtonElement>(null);
  const zugStand = useRef<{ id: string; von: number; nach: number; anzahl: number; hoehe: number; startY: number; zeigerY: number } | null>(null);
  const fokusNach = useRef<string | null>(null);
  const feldZeigen = useRef(false);
  const hilfeId = useId();

  const liste = vorlaeufig ? vorlaeufig.flatMap(id => teilnahmen.filter(x => x.id === id)) : teilnahmen;
  // Die Liste scrollt in ihrem eigenen Bereich; Kopf, Eingabezeile und die Leiste mit „Weiter“ bleiben stehen.
  const mitSuche = liste.length >= SUCHE_AB;
  const q = mitSuche ? suche.trim().toLowerCase() : '';
  const sichtbar = q ? liste.filter(p => anzeigeName(p).toLowerCase().includes(q) || zweistellig(p.startnummer).includes(q)) : liste;
  // Nach dem Eintragen ans Ende der Liste rollen, damit die neue Person zu sehen ist
  const anzahl = useRef(liste.length);
  useEffect(() => {
    if (liste.length > anzahl.current && tabelle.current) tabelle.current.scrollTop = tabelle.current.scrollHeight;
    anzahl.current = liste.length;
  }, [liste.length]);
  // Die Liste nutzt die ganze Höhe bis zur unteren Leiste, bevor sie scrollt – gemessen, nicht geschätzt.
  const [hoehe, setHoehe] = useState<number | null>(null);
  const leer = liste.length === 0;
  useLayoutEffect(() => {
    const miss = () => {
      const zeilen = tabelle.current;
      const fuss = document.querySelector('.assistent-fuss');
      const neu = zeilen?.parentElement?.querySelector('.tn-neu');
      if (!zeilen || !fuss || !neu) return;
      const oben = zeilen.getBoundingClientRect().top + window.scrollY;
      setHoehe(Math.max(220, Math.floor(window.innerHeight - fuss.getBoundingClientRect().height - oben - neu.getBoundingClientRect().height - 16)));
    };
    miss();
    window.addEventListener('resize', miss);
    return () => window.removeEventListener('resize', miss);
  }, [mitSuche, leer, gruppen]);
  const naechsteNummer = Math.max(0, ...teilnahmen.map(x => parseInt(x.startnummer, 10)).filter(n => !Number.isNaN(n))) + 1;

  const speichere = async (tun: () => Promise<unknown>) => {
    try { await tun(); } catch { melde(tx.fehler, true); }
    await neuLaden();
  };

  /* ---------- Hinzufügen ---------- */

  const trageEin = async (): Promise<void> => {
    const neu = (feld.current?.value ?? name).trim();
    if (!neu) return;
    setName('');
    setSuche('');
    feldZeigen.current = true;
    await speichere(() => speicher.teilnehmerHinzufuegen(event.id, { vorname: neu, kind: false }));
  };
  const hinzufuegen = (e: FormEvent) => {
    e.preventDefault();
    feld.current?.focus();
    void trageEin();
  };
  const mehrereHinzufuegen = async (namen: string[]) => {
    setFenster(false);
    setSuche('');
    await speichere(() => speicher.teilnehmerMehrere(event.id, namen.map(n => ({ name: n }))));
    melde(tx.mehrere.hinzugefuegt(namen.length));
  };
  const schliesseFenster = useCallback(() => { setFenster(false); mehrKnopf.current?.focus(); }, []);

  // Nach dem Eintragen bleibt das Eingabefeld im Blick; nach dem Verschieben per Tastatur bleibt der Griff im Fokus.
  useEffect(() => {
    if (feldZeigen.current) { feldZeigen.current = false; feld.current?.closest('form')?.scrollIntoView({ block: 'nearest' }); }
    if (fokusNach.current) {
      tabelle.current?.querySelector<HTMLElement>(`[data-griff="${fokusNach.current}"]`)?.focus();
      fokusNach.current = null;
    }
  }, [teilnahmen]);

  /* ---------- Verschieben ---------- */

  const zugLage = useCallback(() => {
    const z = zugStand.current;
    if (!z) return;
    const dy = Math.max(-z.von * z.hoehe, Math.min((z.anzahl - 1 - z.von) * z.hoehe, z.zeigerY + window.scrollY - z.startY));
    z.nach = z.von + Math.round(dy / z.hoehe);
    setZug({ id: z.id, von: z.von, nach: z.nach, dy, hoehe: z.hoehe });
  }, []);

  const zugStart = (e: PointerEvent<HTMLButtonElement>, id: string, von: number) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const zeile = e.currentTarget.closest<HTMLElement>('.tn-zeile');
    if (!zeile || zugStand.current || vorlaeufig) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    zugStand.current = { id, von, nach: von, anzahl: sichtbar.length, hoehe: zeile.getBoundingClientRect().height, startY: e.clientY + window.scrollY, zeigerY: e.clientY };
    zugLage();
  };
  const zugBewegt = (e: PointerEvent) => {
    if (!zugStand.current) return;
    zugStand.current.zeigerY = e.clientY;
    zugLage();
  };
  const zugEnde = async (ablegen: boolean) => {
    const z = zugStand.current;
    if (!z) return;
    zugStand.current = null;
    setZug(null);
    if (!ablegen || z.nach === z.von) return;
    const ids = liste.map(x => x.id);
    ids.splice(z.nach, 0, ...ids.splice(z.von, 1));
    setVorlaeufig(ids);
    await speichere(() => speicher.teilnehmerVerschieben(z.id, z.nach));
    setVorlaeufig(null);
  };

  // Lange Listen: Wer beim Ziehen an den oberen oder unteren Rand kommt, lässt die Seite mitlaufen.
  const zieht = zug !== null;
  useEffect(() => {
    if (!zieht) return;
    let bild = 0;
    const schritt = () => {
      const z = zugStand.current;
      if (z) {
        const oben = 90, unten = window.innerHeight - 130;
        const weg = z.zeigerY < oben ? -Math.min(16, (oben - z.zeigerY) / 4 + 2) : z.zeigerY > unten ? Math.min(16, (z.zeigerY - unten) / 4 + 2) : 0;
        if (weg) {
          const vorher = window.scrollY;
          window.scrollBy(0, weg);
          if (window.scrollY !== vorher) zugLage();
        }
      }
      bild = requestAnimationFrame(schritt);
    };
    bild = requestAnimationFrame(schritt);
    return () => cancelAnimationFrame(bild);
  }, [zieht, zugLage]);

  const griffTaste = async (e: KeyboardEvent, id: string, stelle: number, wer: string) => {
    const richtung = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!richtung) return;
    e.preventDefault();
    const ziel = stelle + richtung;
    if (ziel < 0 || ziel >= liste.length) return;
    fokusNach.current = id;
    await speichere(() => speicher.teilnehmerVerschieben(id, ziel));
    setAnsage(tx.verschoben(wer, ziel + 1, liste.length));
  };

  /** Wie weit eine Zeile ausweicht, solange eine andere über sie gezogen wird */
  const versatz = (stelle: number): CSSProperties | undefined => {
    if (!zug) return undefined;
    if (stelle === zug.von) return { transform: `translateY(${zug.dy}px)` };
    if (stelle > zug.von && stelle <= zug.nach) return { transform: `translateY(${-zug.hoehe}px)` };
    if (stelle < zug.von && stelle >= zug.nach) return { transform: `translateY(${zug.hoehe}px)` };
    return undefined;
  };

  /* ---------- Weiter ---------- */

  const weiter = async () => {
    await trageEin(); // ein eingetippter, noch nicht bestätigter Name geht nicht verloren
    await speicher.eventAendern(event.id, { vorbereitung: 4 });
    geheZu(wegZu.anlegen(event.id, 4));
  };

  return (
    <AssistentRahmen
      schritt={3}
      zurueck={wegZu.anlegen(event.id, 2)}
      weiter={{ text: t.assistent.weiter(t.assistent.schritte.namen[3]), onClick: () => void weiter() }}
    >
      <div className="tn">
        <section className="tn-haupt">
          <div className="tn-kopf">
            <span className="schritt-marke">{tx.marke}</span>
            <h1 className="schritt-titel">{tx.titel}</h1>
            {liste.length === 0
              ? <p className="tn-einleitung">{tx.leer}</p>
              : <p className="tn-einleitung"><b>{tx.anzahl(liste.length)}</b>{tx.einleitung.vorGriff} <span className="tn-griff-zeichen" aria-hidden="true">⋮⋮</span> {tx.einleitung.nachGriff}</p>}
          </div>

          <div className={'tn-liste' + (gruppen ? ' mit-kind' : '') + (zieht ? ' zieht' : '') + (q ? ' gefiltert' : '')}>
            {mitSuche && (
              <label className="tn-suche">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
                <input aria-label={tx.suchen} placeholder={tx.suchen} value={suche} onChange={e => setSuche(e.target.value)} autoComplete="off" />
              </label>
            )}
            <div className="tn-spalten" aria-hidden="true">
              <span /><span>{tx.spalten.nr}</span><span>{tx.spalten.name}</span>
              {gruppen && <span>{tx.spalten.kids}</span>}
              <span />
            </div>
            <div className="tn-zeilen" role="list" aria-label={tx.liste} ref={tabelle} style={hoehe ? { maxHeight: hoehe } : undefined}>
              {sichtbar.map((p, stelle) => {
                const wer = anzeigeName(p);
                return (
                  <div key={p.id} role="listitem" className={'tn-zeile' + (zug?.id === p.id ? ' gezogen' : '')} style={versatz(stelle)}>
                    <button
                      type="button" className="tn-griff" data-griff={p.id} aria-label={tx.griff(wer)} aria-describedby={hilfeId}
                      onPointerDown={e => zugStart(e, p.id, stelle)} onPointerMove={zugBewegt}
                      onPointerUp={() => void zugEnde(true)} onPointerCancel={() => void zugEnde(false)}
                      onKeyDown={e => void griffTaste(e, p.id, stelle, wer)}
                    ><span aria-hidden="true">⋮⋮</span></button>
                    <span className="tn-nr">{zweistellig(p.startnummer)}</span>
                    <NameAendern name={wer} klasse="tn-name" onAendern={neu => speichere(() => speicher.teilnehmerAendern(p.id, { name: neu }))} />
                    {gruppen && (
                      <button type="button" className="tn-kind" aria-pressed={p.kind} aria-label={tx.kindFuer(wer)}
                        onClick={() => void speichere(() => speicher.teilnehmerAendern(p.id, { kind: !p.kind }))}>{tx.kind}</button>
                    )}
                    <button type="button" className="tn-weg" aria-label={tx.entfernen(wer)}
                      onClick={() => void speichere(async () => { await speicher.teilnehmerEntfernen(p.id); melde(tx.entfernt(wer)); })}>✕</button>
                  </div>
                );
              })}
            </div>
            {q && sichtbar.length === 0 && <p className="tn-nichts">{tx.nichtsGefunden}</p>}
            <form className="tn-neu" onSubmit={hinzufuegen}>
              <button type="submit" className="tn-plus" aria-label={tx.neu.knopf}>+</button>
              <input
                ref={feld} value={name} onChange={e => setName(e.target.value)}
                aria-label={tx.neu.feld} placeholder={tx.neu.platzhalter(zweistellig(naechsteNummer))}
                autoComplete="off" autoCorrect="off" autoCapitalize="words" spellCheck={false} enterKeyHint="next" maxLength={80}
              />
            </form>
            <span id={hilfeId} hidden>{tx.griffHilfe}</span>
            <span className="nur-vorlesen" role="status">{ansage}</span>
          </div>
        </section>

        <aside className="tn-seite">
          <button type="button" className="tn-mehrere" ref={mehrKnopf} aria-haspopup="dialog" onClick={() => setFenster(true)}>
            <span aria-hidden="true">+</span> {tx.mehrere.knopf}
          </button>
          <section className="tn-karte tn-gruppen">
            <div className="tn-karte-kopf">
              <span className="tn-karte-titel"><b>{tx.gruppen.titel}</b><span>{tx.gruppen.unter}</span></span>
              <button type="button" className="tn-schalter" role="switch" aria-checked={gruppen} aria-label={tx.gruppen.titel} disabled={gruppenGesperrt}
                onClick={() => void speichere(() => speicher.eventAendern(event.id, { wertungsgruppen: !gruppen }))}><span /></button>
            </div>
            <span className="tn-karte-text">{gruppenGesperrt ? tx.gruppen.gesperrt : gruppen ? tx.gruppen.an : tx.gruppen.aus}</span>
          </section>
          <section className="tn-karte tn-nummern">
            <span className="tn-karte-titel"><b>{tx.nummern.titel}</b><span>{tx.nummern.text}</span></span>
            <button type="button" className="tn-schalter" role="switch" aria-checked={anpassen} aria-label={tx.nummern.titel}
              onClick={() => void speichere(() => speicher.eventAendern(event.id, { nummernAnpassen: !anpassen }))}><span /></button>
          </section>
        </aside>
      </div>

      {fenster && <NamenslisteFenster onSchliessen={schliesseFenster} onHinzufuegen={namen => void mehrereHinzufuegen(namen)} />}
    </AssistentRahmen>
  );
}

/** Fenster „Namensliste einfügen“: eine Person pro Zeile, darunter steht sofort, wie viele Namen erkannt wurden. */
export function NamenslisteFenster({ onSchliessen, onHinzufuegen }: { onSchliessen: () => void; onHinzufuegen: (namen: string[]) => void }) {
  const tx = t.assistent.teilnehmer.mehrere;
  const [text, setText] = useState('');
  const namen = leseNamensliste(text);
  const titelId = useId();
  const rahmen = useRef<HTMLFormElement>(null);
  const feld = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { feld.current?.focus(); }, []);

  // Escape schließt; die Tabulatortaste bleibt im Fenster.
  const taste = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); onSchliessen(); return; }
    if (e.key !== 'Tab' || !rahmen.current) return;
    const ziele = [...rahmen.current.querySelectorAll<HTMLElement>('textarea, button:not([disabled])')];
    const erstes = ziele[0], letztes = ziele[ziele.length - 1];
    if (e.shiftKey && document.activeElement === erstes) { e.preventDefault(); letztes?.focus(); }
    else if (!e.shiftKey && document.activeElement === letztes) { e.preventDefault(); erstes?.focus(); }
  };

  return (
    // Ein Tipp neben das Fenster schließt es nur, solange noch nichts eingefügt ist.
    <div className="tn-fenster-grund" onPointerDown={e => { if (e.target === e.currentTarget && !text.trim()) onSchliessen(); }}>
      <form
        className="tn-fenster" role="dialog" aria-modal="true" aria-labelledby={titelId} ref={rahmen} onKeyDown={taste}
        onSubmit={e => { e.preventDefault(); if (namen.length) onHinzufuegen(namen); }}
      >
        <div className="tn-fenster-kopf">
          <span className="schritt-marke">{tx.marke}</span>
          <h2 id={titelId}>{tx.titel}</h2>
        </div>
        <textarea
          ref={feld} value={text} onChange={e => setText(e.target.value)} aria-label={tx.feld} placeholder={tx.platzhalter}
          autoComplete="off" autoCorrect="off" autoCapitalize="words" spellCheck={false}
        />
        <span className="tn-fenster-text" role="status">{tx.erkannt(namen.length)}</span>
        <div className="tn-fenster-knoepfe">
          <button type="button" className="tn-fenster-neben" onClick={onSchliessen}>{t.app.abbrechen}</button>
          <button type="submit" className="tn-fenster-haupt" disabled={namen.length === 0}>{tx.hinzufuegen(namen.length)}</button>
        </div>
      </form>
    </div>
  );
}
