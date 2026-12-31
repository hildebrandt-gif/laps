/*
  Assistent, Schritt 3: Teilnehmer (design/screens/AssistentTeilnehmer, design/AENDERUNGEN.md Nr. 4).
  Ein Feld „Name“ (steht vollständig im Vornamen, docs/05 vom 01.12.2026), Enter trägt ein und leert das Feld.
  Die Reihenfolge ändert man am Griff: ziehen mit Finger oder Maus, oder Pfeiltasten. Jede Eingabe wird sofort gespeichert.
  „Wertungsgruppen“ blendet Geschlecht, Wertungsgruppe und „Kind“ ein (Teilpaket 3.2); „Mehrere hinzufügen“ öffnet direkt die Namensliste.
  „Alle Teilnehmer entfernen“ steht unauffällig unter der Eingabezeile, mit derselben doppelten Rückfrage wie in den Einstellungen (2.17 Nr. 1).
*/
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { useApp } from '../../app/kontext';
import { geheZu, wegZu } from '../../app/weg';
import { anzeigeName } from '../../daten';
import { Dialog, Knopf, useMeldung } from '../../design/bausteine';
import { leseNamensliste, startAbstandSek, startartVon, startAutomatisch } from '../../rennlogik';
import { startabstand } from '../../texte/de/assistentStrecke';
import { t } from '../../texte/de';
import { NameAendern } from '../NameAendern';
import { PrognoseFeld } from '../Prognose';
import { useSponsoren } from '../Sponsoren';
import { welleAn, wellenVon, WelleWahl } from '../Welle';
import { useWertungsangaben } from '../Wertungsangaben';
import { AssistentRahmen } from './Rahmen';
import type { SchrittProps } from './typen';
import { useZiehen } from './ziehen';
import './teilnehmer.css';

/** Ab so vielen Personen erscheint das Suchfeld (bei kurzen Listen nicht). */
export const SUCHE_AB = 15;
const zweistellig = (nummer: string | number) => String(nummer).padStart(2, '0');

export function AssistentTeilnehmer({ daten, neuLaden }: SchrittProps) {
  const { speicher } = useApp();
  const melde = useMeldung();
  const tx = t.assistent.teilnehmer;
  const { event, teilnahmen } = daten;
  // Stoppuhr: ohne Wertung gibt es keine Wertungsgruppen, kein Geschlecht und keine Kids-Wertung
  const stoppuhr = daten.lauf.regeln.format === 'stoppuhr';
  const gruppen = !!event.wertungsgruppen && !stoppuhr;
  // Pace Up: Der Schalter entscheidet, ob Kinder und Erwachsene bei den Strafen getrennt verglichen werden – nach dem Start bleibt er, wie er ist.
  const gruppenGesperrt = daten.lauf.regeln.format === 'pace-up' && daten.protokoll.length > 0;
  const anpassen = event.nummernAnpassen !== false;
  // Schätzlauf mit eigener Prognose: Spalte „Prognose“ und Karte „Prognosen“ (design/paket3/schaetzlauf, ipad_prognosen)
  const regeln = daten.lauf.regeln;
  const prognosen = regeln.format === 'schaetzlauf' && regeln.schaetzung !== 'gemeinsam';
  const prognosenGesperrt = daten.protokoll.length > 0;
  const mitPrognose = teilnahmen.filter(p => p.prognoseSek).length;
  const ts = t.schaetzlauf;
  // Spendenlauf: Spalte „Sponsoren“; mit Wertungsgruppen nur die Gruppe (kein Geschlecht, kein „Kind“ – design/paket3/spendenlauf, ipad_teilnehmer)
  const spendenlauf = regeln.format === 'spendenlauf';
  const tsp = t.spendenlauf.sponsorenListe;

  // Wellenstart: Spalte „Welle“ und Karte „Wellen“; Einzelstart: Karte mit der Reihenfolge (design/startarten, ipad_teilnehmer)
  const startart = startartVon(regeln);
  const mitWellen = startart === 'wellen';
  const startGesperrt = daten.protokoll.length > 0;
  const wellen = wellenVon(teilnahmen);
  const hoechsteWelle = wellen.at(-1)?.nr ?? 1;
  const tw = t.startarten.teilnehmer;

  const [suche, setSuche] = useState('');
  const [fenster, setFenster] = useState(false);
  const [name, setName] = useState('');
  /** Reihenfolge direkt nach dem Loslassen, bis der Speicher sie bestätigt hat */
  const [vorlaeufig, setVorlaeufig] = useState<string[] | null>(null);
  const [ansage, setAnsage] = useState('');
  /** „Alle Teilnehmer entfernen“ (2.17 Nr. 1): zwei Rückfragen nacheinander, wie in den Einstellungen */
  const [alleWeg, setAlleWeg] = useState<null | 'frage' | 'sicher'>(null);
  const ta = t.eventEinstellungen.teilnehmer.alleEntfernen;

  const feld = useRef<HTMLInputElement>(null);
  const tabelle = useRef<HTMLDivElement>(null);
  const mehrKnopf = useRef<HTMLButtonElement>(null);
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
  const alleWegMoeglich = !leer && daten.protokoll.length === 0;
  useLayoutEffect(() => {
    const miss = () => {
      const zeilen = tabelle.current;
      const fuss = document.querySelector('.assistent-fuss');
      const neu = zeilen?.parentElement?.querySelector('.tn-neu');
      if (!zeilen || !fuss || !neu) return;
      const oben = zeilen.getBoundingClientRect().top + window.scrollY;
      const darunter = neu.getBoundingClientRect().height + (zeilen.parentElement?.querySelector('.tn-alle-weg')?.getBoundingClientRect().height ?? 0);
      setHoehe(Math.max(220, Math.floor(window.innerHeight - fuss.getBoundingClientRect().height - oben - darunter - 16)));
    };
    miss();
    window.addEventListener('resize', miss);
    return () => window.removeEventListener('resize', miss);
  }, [mitSuche, leer, gruppen, prognosen, spendenlauf, alleWegMoeglich, mitWellen]);
  const wa = useWertungsangaben({ event, teilnahmen, nachAenderung: neuLaden });
  const sp = useSponsoren({ event, teilnahmen, nachAenderung: neuLaden });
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

  const { zug, zieht, griff, versatz } = useZiehen({
    zeile: '.tn-zeile', gesperrt: !!vorlaeufig,
    onAblegen: (id, von, nach) => {
      const ids = liste.map(x => x.id);
      ids.splice(nach, 0, ...ids.splice(von, 1));
      setVorlaeufig(ids);
      void speichere(() => speicher.teilnehmerVerschieben(id, nach)).then(() => setVorlaeufig(null));
    }
  });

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
            <h1 className="schritt-titel">{prognosen ? ts.teilnehmer.titel : stoppuhr ? t.stoppuhr.anlegen.teilnehmer : tx.titel}</h1>
            {liste.length === 0
              ? <p className="tn-einleitung">{tx.leer}</p>
              : spendenlauf
              ? <p className="tn-einleitung"><b>{tsp.zaehler(liste.length, sp.anzahl)}</b>{tsp.einleitung}</p>
              : prognosen
              ? <p className="tn-einleitung"><b>{ts.teilnehmer.zaehler(tx.anzahl(liste.length), mitPrognose, liste.length)}</b>{ts.teilnehmer.einleitung(regeln.rundenKm > 0 ? t.assistent.strecke.regel.schaetzlauf.eigene.kennzahl(Math.round(regeln.rundenKm * 1000)) : '')}</p>
              : mitWellen
              ? <p className="tn-einleitung"><b>{tw.zaehler(tx.anzahl(liste.length), wellen.length)}</b>{tw.einleitung}</p>
              : <p className="tn-einleitung"><b>{tx.anzahl(liste.length)}</b>{tx.einleitung.vorGriff} <span className="tn-griff-zeichen" aria-hidden="true">⋮⋮</span> {tx.einleitung.nachGriff}</p>}
          </div>

          <div className={'tn-liste' + (spendenlauf ? ' mit-sponsoren' + (gruppen ? ' mit-gruppe' : '') : gruppen ? ' mit-kind' : '') + (prognosen ? ' mit-prognose' : '') + (mitWellen ? ' mit-welle' : '') + (zieht ? ' zieht' : '') + (q ? ' gefiltert' : '')}>
            {mitSuche && (
              <label className="tn-suche">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
                <input aria-label={tx.suchen} placeholder={tx.suchen} value={suche} onChange={e => setSuche(e.target.value)} autoComplete="off" />
              </label>
            )}
            <div className="tn-spalten" aria-hidden="true">
              <span /><span>{tx.spalten.nr}</span><span>{tx.spalten.name}</span>
              {gruppen && !spendenlauf && <><span className="tn-sp-angabe">{t.wertungsgruppen.spalten.geschlecht}</span><span className="tn-sp-angabe">{t.wertungsgruppen.spalten.gruppe}</span><span className="tn-sp-angabe">{tx.spalten.kids}</span></>}
              {spendenlauf && <>{gruppen && <span className="tn-sp-gruppe">{tsp.gruppe}</span>}<span>{tsp.spalte}</span></>}
              {prognosen && <span className="tn-sp-prognose">{ts.feld.spalte}</span>}
              {mitWellen ? <span className="tn-sp-welle">{tw.spalte}</span> : <span />}
            </div>
            <div className="tn-zeilen" role="list" aria-label={tx.liste} ref={tabelle} style={hoehe ? { maxHeight: hoehe } : undefined}>
              {sichtbar.map((p, stelle) => {
                const wer = anzeigeName(p);
                return (
                  <div key={p.id} role="listitem" className={'tn-zeile' + (zug?.id === p.id ? ' gezogen' : '')} style={versatz(stelle)}>
                    <button
                      type="button" className="tn-griff" data-griff={p.id} aria-label={tx.griff(wer)} aria-describedby={hilfeId}
                      {...griff(p.id, stelle, sichtbar.length)}
                      onKeyDown={e => void griffTaste(e, p.id, stelle, wer)}
                    ><span aria-hidden="true">⋮⋮</span></button>
                    <span className="tn-nr">{zweistellig(p.startnummer)}</span>
                    <NameAendern name={wer} klasse="tn-name" onAendern={neu => speichere(() => speicher.teilnehmerAendern(p.id, { name: neu }))} />
                    {spendenlauf && <>{gruppen && <span className="tn-gruppe">{wa.gruppe(p, wer)}</span>}{sp.knopf(p, wer)}</>}
                    {gruppen && !spendenlauf && (
                      <span className="tn-angaben">
                        {wa.geschlecht(p, wer)}
                        {wa.gruppe(p, wer)}
                        <button type="button" className="tn-kind" aria-pressed={p.kind} aria-label={tx.kindFuer(wer)}
                          onClick={() => void speichere(() => speicher.teilnehmerAendern(p.id, { kind: !p.kind }))}>{tx.kind}</button>
                      </span>
                    )}
                    {prognosen && (
                      <PrognoseFeld wert={p.prognoseSek} wer={wer} gesperrt={prognosenGesperrt} klasse="tn-prognose"
                        onSpeichern={sek => speichere(() => speicher.prognoseSetzen(p.id, sek))} />
                    )}
                    <span className="tn-ende">
                      {mitWellen && <WelleWahl wert={welleAn(p)} hoechste={hoechsteWelle} wer={wer} gesperrt={startGesperrt} onWahl={nr => void speichere(() => speicher.welleSetzen(p.id, nr))} />}
                      <button type="button" className="tn-weg" aria-label={tx.entfernen(wer)}
                        onClick={() => void speichere(async () => { await speicher.teilnehmerEntfernen(p.id); melde(tx.entfernt(wer)); })}>✕</button>
                    </span>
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
            {alleWegMoeglich && <button type="button" className="tn-alle-weg" onClick={() => setAlleWeg('frage')}>{ta.knopf}</button>}
            <span id={hilfeId} hidden>{tx.griffHilfe}</span>
            <span className="nur-vorlesen" role="status">{ansage}</span>
          </div>
        </section>

        <aside className="tn-seite">
          <button type="button" className="tn-mehrere" ref={mehrKnopf} aria-haspopup="dialog" onClick={() => setFenster(true)}>
            <span aria-hidden="true">+</span> {tx.mehrere.knopf}
          </button>
          {mitWellen && (
            <section className="tn-karte tn-prognosen" aria-label={tw.karte.titel}>
              <span className="tn-karte-titel"><b>{tw.karte.titel}</b><span>{tw.karte.stand(wellen.length, startAutomatisch(regeln), startabstand(startAbstandSek(regeln)))}</span></span>
              <span className="tn-karte-text">{wellen.length > 0 && tw.karte.aufteilung(wellen) + ' '}{startGesperrt ? tw.karte.gesperrt : tw.karte.text}</span>
            </section>
          )}
          {startart === 'einzeln' && regeln.format !== 'stoppuhr' && (
            <section className="tn-karte tn-prognosen" aria-label={tw.einzeln.titel}>
              <span className="tn-karte-titel"><b>{tw.einzeln.titel}</b><span>{tw.einzeln.stand(startAutomatisch(regeln), startAbstandSek(regeln))}</span></span>
              <span className="tn-karte-text">{tw.einzeln.text}</span>
            </section>
          )}
          {prognosen && (
            <section className="tn-karte tn-prognosen" aria-label={ts.teilnehmer.karte.titel}>
              <span className="tn-karte-titel"><b>{ts.teilnehmer.karte.titel}</b><span>{ts.teilnehmer.karte.stand(mitPrognose, liste.length)}</span></span>
              <span className="tn-karte-text">{prognosenGesperrt ? ts.teilnehmer.karte.gesperrt : ts.teilnehmer.karte.text}</span>
            </section>
          )}
          {spendenlauf && (
            <section className="tn-karte tn-prognosen" aria-label={tsp.karte.titel}>
              <span className="tn-karte-titel"><b>{tsp.karte.titel}</b><span>{tsp.karte.stand(sp.anzahl, sp.mitSponsor, liste.length)}</span></span>
              <span className="tn-karte-text">{tsp.karte.text}</span>
            </section>
          )}
          {!stoppuhr && <section className="tn-karte tn-gruppen">
            <div className="tn-karte-kopf">
              <span className="tn-karte-titel"><b>{tx.gruppen.titel}</b><span>{spendenlauf ? tsp.gruppenUnter : tx.gruppen.unter}</span></span>
              <button type="button" className="tn-schalter" role="switch" aria-checked={gruppen} aria-label={tx.gruppen.titel} disabled={gruppenGesperrt}
                onClick={() => void speichere(() => speicher.eventAendern(event.id, { wertungsgruppen: !gruppen }))}><span /></button>
            </div>
            {gruppen && wa.kasten}
            {spendenlauf ? <span className="tn-karte-text">{tsp.gruppenText}</span> : (gruppenGesperrt || !gruppen) && <span className="tn-karte-text">{gruppenGesperrt ? tx.gruppen.gesperrt : tx.gruppen.aus}</span>}
          </section>}
          <section className="tn-karte tn-nummern">
            <span className="tn-karte-titel"><b>{tx.nummern.titel}</b><span>{tx.nummern.text}</span></span>
            <button type="button" className="tn-schalter" role="switch" aria-checked={anpassen} aria-label={tx.nummern.titel}
              onClick={() => void speichere(() => speicher.eventAendern(event.id, { nummernAnpassen: !anpassen }))}><span /></button>
          </section>
        </aside>
      </div>

      {alleWeg === 'frage' && (
        <Dialog
          titel={ta.frage.titel(liste.length)} onSchliessen={() => setAlleWeg(null)}
          knoepfe={<><Knopf art="neben" onClick={() => setAlleWeg(null)}>{t.app.abbrechen}</Knopf><Knopf art="gefahr" onClick={() => setAlleWeg('sicher')}>{ta.frage.ja}</Knopf></>}
        >{ta.frage.text}</Dialog>
      )}
      {alleWeg === 'sicher' && (
        <Dialog
          titel={ta.sicher.titel} onSchliessen={() => setAlleWeg(null)}
          knoepfe={<>
            <Knopf art="neben" onClick={() => setAlleWeg(null)}>{t.app.abbrechen}</Knopf>
            <Knopf art="gefahr" onClick={() => { setAlleWeg(null); setSuche(''); void speichere(async () => { melde(ta.getan(await speicher.teilnehmerAlleEntfernen(event.id))); }); }}>{ta.sicher.ja}</Knopf>
          </>}
        >{ta.sicher.text}</Dialog>
      )}
      {wa.fenster}
      {sp.fenster}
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
