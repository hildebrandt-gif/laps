/*
  Korrekturmodus (design/screens/Korrektur, design/AENDERUNGEN.md Nr. 38 und Design-Check 2).
  Links der Erfassungsverlauf: alle Zieleinläufe, neueste zuerst – dazu, was nicht zählt (offen, abgelehnt,
  verworfen, zurückgenommen), damit keine Zielzeit unbemerkt verloren geht. Darunter stehen alle, die noch keinen
  Zieleinlauf haben (unterwegs, aufgegeben, nicht angetreten). Darüber dieselbe Filterzeile wie in Race Control:
  „Alle · Unterwegs · Im Ziel“ und als vierter Filter „Raus“ (Teilpaket 2.17 Nr. 2); geöffnet wird mit „Alle“. Rechts die Korrektur zur Auswahl:
  Zeit ändern, umbuchen, löschen, Aufgabe eintragen oder zurücknehmen. Das Rennen läuft im Hintergrund weiter:
  Scans und Nummerneingaben werden weiter erfasst, Uhr und Stand stehen in der oberen Leiste.
  Jede Korrektur ist ein eigener Eintrag im Protokoll; Plätze und Strafen werden danach neu berechnet.
*/
import { useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { kachelStand, korrekturVerlauf } from '../../app/rennanzeige';
import type { VerlaufZeile } from '../../app/rennanzeige';
import { uhrzeit } from '../../app/useRennen';
import type { Eingabe } from '../../app/useRennen';
import { useApp } from '../../app/kontext';
import { anzeigeName } from '../../daten';
import { Dialog, Knopf as Schalter, useMeldung } from '../../design/bausteine';
import { ausfuehren, fmtZeit, kannRausZurueck, nachStartnummer, parseZeit, rundenSoll, sek } from '../../rennlogik';
import type { Ausgang, ErfassungsStand, Kommando, Teilnehmer } from '../../rennlogik';
import { t } from '../../texte/de';
import type { Leitstand } from './Rennleitung';

const tx = t.rennen.korrektur;

type Wahl = { art: 'einlauf'; teilnehmer: string; runde: number } | { art: 'person'; teilnehmer: string } | { art: 'erfassung'; id: string };
type Knopf = { text: { titel: string; text: string }; rot?: boolean; tun: () => void };
/** Filter wie in Race Control, dazu „Raus“: nicht angetreten, aufgegeben, ausgeschieden */
type Filter = 'alle' | 'unterwegs' | 'im-ziel' | 'raus';

const nr = (p: Teilnehmer): string => p.startnummer.padStart(2, '0');
/** Warum eine Erfassung nicht zählt – mit klarem Grund: offen, doppelt angetippt, verworfen, zurückgenommen, sonst „nicht gezählt“. */
const grundArt = (e: ErfassungsStand): keyof typeof tx.zustand => (e.grund === 'doppelt' ? 'doppelt' : (e.zustand as keyof typeof tx.zustand));

export function Korrektur({ leit, onEnde }: { leit: Leitstand; onEnde: () => void }) {
  const { s, oeffneNummer } = leit;
  const melde = useMeldung();
  const { z, st } = s;
  const regeln = s.rennen.regeln;
  const klassisch = regeln.format === 'klassisch';
  const paceUp = regeln.format === 'pace-up';
  const strecke = klassisch && rundenSoll(regeln) === 1;
  const [wahl, setWahl] = useState<Wahl | null>(null);
  const [fenster, setFenster] = useState<null | 'person' | 'umbuchen' | 'name'>(null);
  const { speicher } = useApp();
  const [suche, setSuche] = useState('');
  const [alle, setAlle] = useState(false);

  const [filter, setFilter] = useState<Filter>('alle');

  const verlauf = useMemo(() => korrekturVerlauf(s, alle), [s, alle]);
  // Stand jeder Person wie auf ihrer Kachel in Race Control; „weiter“ (Pace Race zwischen den Runden) heißt hier „im Ziel“.
  const staende = useMemo(() => new Map(s.rennen.teilnehmer.map(p => {
    const stand = kachelStand(s, p);
    return [p.id, { text: stand.text, art: (stand.art === 'weiter' ? 'im-ziel' : stand.art) as Exclude<Filter, 'alle'> }];
  })), [s]);
  // Wer noch keinen Zieleinlauf hat, steht als eigene Zeile unter dem Verlauf – „Alle“ zeigt damit wirklich alle.
  const ohneEinlauf = useMemo(() => {
    const mit = new Set(verlauf.filter(v => v.art === 'einlauf').map(v => v.teilnehmer.id));
    return [...s.rennen.teilnehmer].filter(p => !mit.has(p.id)).sort(nachStartnummer);
  }, [s, verlauf]);
  const zahl = (f: Filter) => (f === 'alle' ? staende.size : [...staende.values()].filter(x => x.art === f).length);
  const filterWahl: [Filter, string][] = [
    ['alle', t.rennen.control.filter.alle(zahl('alle'))], ['unterwegs', t.rennen.control.filter.unterwegs(zahl('unterwegs'))],
    ['im-ziel', t.rennen.control.filter.imZiel(zahl('im-ziel'))], ['raus', tx.filterRaus(zahl('raus'))]
  ];
  const q = suche.trim().toLowerCase();
  const passt = (p: Teilnehmer) => (filter === 'alle' || staende.get(p.id)?.art === filter) && (!q || p.name.toLowerCase().includes(q) || nr(p).includes(q));
  const sichtbar = verlauf.filter(v => passt(v.teilnehmer));
  const personen = ohneEinlauf.filter(passt);
  const einlauf = wahl?.art === 'einlauf' ? verlauf.find(v => v.art === 'einlauf' && v.teilnehmer.id === wahl.teilnehmer && v.runde === wahl.runde) : undefined;
  const erfassung = wahl?.art === 'erfassung' ? verlauf.find(v => v.art === 'erfassung' && v.schluessel === wahl.id) : undefined;
  // Gibt es den gewählten Zieleinlauf nicht mehr (gelöscht, umgebucht), bleibt die Person gewählt.
  const person = erfassung?.teilnehmer ?? (wahl && wahl.art !== 'erfassung' ? s.rennen.teilnehmer.find(p => p.id === wahl.teilnehmer) : undefined);

  const fehlerText = (a: Ausgang): string => (a.ok ? '' : tx.fehler[a.grund] ?? t.rennen.grund[a.grund] ?? tx.fehlerSonst);
  /** Korrektur ausführen und speichern; das Ergebnis wird kurz gemeldet. */
  async function tue(k: Eingabe, erfolg: string): Promise<boolean> {
    const a = await s.eingabe(k);
    melde(a.ok ? erfolg : fehlerText(a), !a.ok);
    return a.ok;
  }
  /** Ginge diese Korrektur gerade? (rechnet nur, speichert nichts) */
  const geht = (k: Eingabe): boolean => ausfuehren(s.rennen, { ...k, zeit: Date.now() } as Kommando, () => 'probe').ok;

  /* ---------- Was sich für die gewählte Person korrigieren lässt ---------- */
  const knoepfe: Knopf[] = [];
  let nachtrag: number | null = null; // Runde (0 = erste), für die sich eine Zeit nachtragen lässt
  if (person && !erfassung) {
    const id = person.id, name = person.name;
    if (einlauf?.art === 'einlauf') {
      knoepfe.push({ text: tx.umbuchen, tun: () => setFenster('umbuchen') });
      knoepfe.push({ text: { titel: tx.loeschen.titel, text: tx.loeschen.text(name) }, tun: () => void tue({ art: 'zeit', teilnehmer: id, runde: einlauf.runde, sek: null }, tx.loeschen.getan(name)) });
    } else if (klassisch) {
      const i = z.durchfahrten[id]?.length ?? 0;
      if (geht({ art: 'zeit', teilnehmer: id, runde: i, sek: 1 })) nachtrag = i;
    } else {
      for (let r = z.runden.length - 1; r >= 0 && nachtrag === null; r--) {
        if (z.runden[r]!.zeiten[id] === undefined && geht({ art: 'zeit', teilnehmer: id, runde: r, sek: 1 })) nachtrag = r;
      }
    }
    const raus = z.raus[id] !== undefined;
    if (z.dns[id]) {
      if (geht({ art: 'nicht-angetreten', teilnehmer: id, an: false })) knoepfe.push({ text: tx.dnsZurueck, tun: () => void tue({ art: 'nicht-angetreten', teilnehmer: id, an: false }, tx.dnsZurueck.getan(name)) });
    } else if (raus) {
      if (paceUp && !kannRausZurueck(s.rennen, id)) {
        if (geht({ art: 'raus', teilnehmer: id, an: false })) knoepfe.push({ text: tx.wiederEin, tun: () => void s.eingabe({ art: 'raus', teilnehmer: id, an: false }).then(a => melde(a.ok ? tx.wiederEin.getan(name, (a.runde ?? 0) + 1) : fehlerText(a), !a.ok)) });
      } else if (kannRausZurueck(s.rennen, id)) {
        const text = paceUp ? tx.versehen : tx.wiederHolen;
        knoepfe.push({ text, tun: () => void tue({ art: 'raus', teilnehmer: id, an: false, ...(paceUp ? { versehen: true } : {}) }, text.getan(name)) });
      }
    } else {
      const fertig = klassisch && (z.durchfahrten[id]?.length ?? 0) >= rundenSoll(regeln);
      // nach dem Ende nur noch für jemanden ohne jede Erfassung (Status richtigstellen, Teilpaket 2.17 Nr. 14)
      if (!fertig && (st.phase !== 'beendet' || geht({ art: 'raus', teilnehmer: id, an: true }))) {
        const text = paceUp ? tx.fertig : tx.aufgabe;
        knoepfe.push({ text, rot: true, tun: () => void tue({ art: 'raus', teilnehmer: id, an: true }, text.getan(name)) });
      }
      if (geht({ art: 'nicht-angetreten', teilnehmer: id, an: true })) knoepfe.push({ text: tx.dns, tun: () => void tue({ art: 'nicht-angetreten', teilnehmer: id, an: true }, tx.dns.getan(name)) });
    }
  }

  /* „Namen entfernen“: nur solange die Person einen Namen hat. Kein Eintrag im Protokoll – am Rennen ändert sich nichts. */
  const teilnahme = person && !erfassung ? s.daten.teilnahmen.find(x => x.id === person.id) : undefined;
  const hatNamen = !!teilnahme && anzeigeName(teilnahme) !== '';
  async function entferneNamen() {
    setFenster(null);
    if (!teilnahme) return;
    try {
      await speicher.nameEntfernen(teilnahme.id);
      await s.neuLaden();
      melde(tx.nameEntfernen.getan(t.rennen.ohneNamen(teilnahme.startnummer.padStart(2, '0'))));
    } catch { melde(tx.nameEntfernen.fehler, true); }
  }

  const laeuft = st.phase === 'laeuft';
  const offen = wahl !== null && (person !== undefined || erfassung !== undefined);

  return (
    <main className="kr">
      <div className="kr-banner">
        <span>{laeuft ? <>{tx.banner.vor}<b>{tx.banner.fett}</b>{tx.banner.nach}</> : tx.bannerRuhe}</span>
        {laeuft && s.optionen.nummer && <button type="button" className="rl-knopf kr-nummer" onClick={oeffneNummer}><b>123</b>{t.rennen.control.startnummer}</button>}
        <button type="button" className="kr-beenden" onClick={onEnde}>{tx.beenden}</button>
      </div>

      <div className="kr-spalten">
        <section className="kr-verlauf" aria-label={tx.alle}>
          <div className="kr-verlauf-kopf">
            <label className="kr-suche">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
              <input aria-label={tx.personSuchen} placeholder={tx.personSuchen} value={suche} onChange={ev => setSuche(ev.target.value)} autoComplete="off" />
            </label>
            <div className="rc-filterknoepfe">
              {filterWahl.map(([f, text]) => <button key={f} type="button" className="rc-filterknopf" aria-pressed={filter === f} onClick={() => setFilter(f)}>{text}</button>)}
            </div>
          </div>
          {/* für alle, die noch keinen Zieleinlauf haben (Zeit nachtragen, Aufgabe, nicht angetreten) */}
          <div className="kr-person-zeile">
            <label className="kr-alle"><input type="checkbox" checked={alle} onChange={ev => setAlle(ev.target.checked)} />{tx.auchNichtGezaehlte}</label>
            <button type="button" className="kr-person" onClick={() => setFenster('person')}>{tx.personWaehlen}</button>
          </div>
          <div className="kr-zeilen">
            {verlauf.length === 0 && filter === 'alle' && !q && <p className="kr-leer">{tx.keine}</p>}
            {(verlauf.length > 0 || filter !== 'alle' || !!q) && sichtbar.length + personen.length === 0 && <p className="kr-leer">{t.rennen.control.nichtsGefunden}</p>}
            {sichtbar.map(v => {
              const gewaehlt = v.art === 'einlauf' ? einlauf === v : erfassung === v;
              return (
                <button key={v.schluessel} type="button" aria-pressed={gewaehlt}
                  className={'kr-zeile' + (gewaehlt ? ' gewaehlt' : '') + (v.art === 'erfassung' ? ' ohne ' + v.erfassung.zustand : '')}
                  onClick={() => setWahl(v.art === 'einlauf' ? { art: 'einlauf', teilnehmer: v.teilnehmer.id, runde: v.runde } : { art: 'erfassung', id: v.schluessel })}>
                  <span className="kr-runde">{v.art === 'einlauf' ? (strecke ? tx.ziel : tx.runde(v.runde + 1)) : tx.zustand[grundArt(v.erfassung)]}</span>
                  <b className="kr-nr">{nr(v.teilnehmer)}</b>
                  <b className="kr-name">{v.teilnehmer.name}</b>
                  <span className="kr-zeit">{fmtZeit(v.sek)}</span>
                  <span className="kr-quelle">{tx.quelle[v.quelle ?? 'korrektur']}</span>
                </button>
              );
            })}
            {personen.map(p => {
              const gewaehlt = wahl?.art === 'person' && wahl.teilnehmer === p.id;
              return (
                <button key={p.id} type="button" aria-pressed={gewaehlt} className={'kr-zeile person' + (gewaehlt ? ' gewaehlt' : '') + (staende.get(p.id)?.art === 'raus' ? ' raus' : '')}
                  onClick={() => setWahl({ art: 'person', teilnehmer: p.id })}>
                  <span className="kr-runde" />
                  <b className="kr-nr">{nr(p)}</b>
                  <b className="kr-name">{p.name}</b>
                  <span className="kr-stand">{staende.get(p.id)?.text}</span>
                </button>
              );
            })}
          </div>
        </section>

        <aside className={'kr-seite' + (offen ? ' offen' : '')}>
          {!offen && <p className="kr-nichts">{tx.nichtsGewaehlt}</p>}
          {offen && erfassung?.art === 'erfassung' && (
            <NichtGezaehlt key={erfassung.schluessel} leit={leit} v={erfassung} onZu={() => setWahl(null)} tue={tue} />
          )}
          {offen && !erfassung && person && (
            <>
              <section className="kr-karte">
                <Kopf onZu={() => setWahl(null)} />
                <div className="kr-wer">
                  <b>{person.name}</b>
                  <span>{einlauf?.art === 'einlauf'
                    ? [nr(person), strecke ? tx.ziel : tx.runde(einlauf.runde + 1), tx.per(tx.quelle[einlauf.quelle ?? 'korrektur'])].join(' · ')
                    : [nr(person), kachelStand(s, person).text].join(' · ')}</span>
                </div>
                {einlauf?.art === 'einlauf' && (
                  <ZeitFeld key={einlauf.schluessel + '/' + einlauf.sek} titel={strecke ? tx.zielzeit : tx.zeitRunde} anfang={fmtZeit(einlauf.sek)} knopf={tx.zeitSpeichern}
                    onSpeichern={sekunden => tue({ art: 'zeit', teilnehmer: person.id, runde: einlauf.runde, sek: sekunden }, tx.zeitGespeichert(person.name))} />
                )}
                {!einlauf && nachtrag !== null && (
                  <ZeitFeld key={person.id + '/' + nachtrag} titel={strecke ? tx.nachtragen.ziel : klassisch ? tx.nachtragen.rennzeit(nachtrag + 1) : tx.nachtragen.runde(nachtrag + 1)} anfang="" knopf={tx.nachtragen.knopf}
                    onSpeichern={async sekunden => {
                      const runde = nachtrag!;
                      // Classic Race: Eingetragen wird die Rennzeit beim Zieleinlauf (die steht auf der Uhr), gespeichert die Rundenzeit.
                      const davor = klassisch ? sek(z.durchfahrten[person.id]?.[runde - 1] ?? 0) : 0;
                      if (sekunden <= davor) { melde(tx.fehler['ungueltige-zeit']!, true); return false; }
                      const ok = await tue({ art: 'zeit', teilnehmer: person.id, runde, sek: sekunden - davor }, tx.nachtragen.getan(person.name));
                      if (ok) setWahl({ art: 'einlauf', teilnehmer: person.id, runde });
                      return ok;
                    }} />
                )}
              </section>
              {knoepfe.length > 0 && (
                <section className="kr-weitere">
                  <span className="kr-marke">{tx.weitere}</span>
                  {knoepfe.map(k => (
                    <button key={k.text.titel} type="button" className={k.rot ? 'rot' : ''} onClick={k.tun}><span>{k.text.titel}</span><span>{k.text.text}</span></button>
                  ))}
                </section>
              )}
              {hatNamen && <button type="button" className="kr-name-weg" onClick={() => setFenster('name')}>{tx.nameEntfernen.knopf}</button>}
            </>
          )}
        </aside>
      </div>

      {fenster === 'person' && (
        <PersonenWahl leit={leit} titel={tx.personWaehlen} onZu={() => setFenster(null)} onWahl={p => { setFenster(null); setWahl({ art: 'person', teilnehmer: p.id }); }} />
      )}
      {fenster === 'name' && person && (
        <Dialog titel={tx.nameEntfernen.titel} onSchliessen={() => setFenster(null)} knoepfe={
          <>
            <Schalter art="neben" onClick={() => setFenster(null)}>{t.app.abbrechen}</Schalter>
            <Schalter art="gefahr" onClick={() => void entferneNamen()}>{tx.nameEntfernen.ja}</Schalter>
          </>
        }><b>{person.name} · {nr(person)}</b><br />{tx.nameEntfernen.text}</Dialog>
      )}
      {fenster === 'umbuchen' && einlauf?.art === 'einlauf' && (
        <Umbuchen leit={leit} von={einlauf.teilnehmer} runde={einlauf.runde} onZu={() => setFenster(null)}
          onFertig={nach => { setFenster(null); setWahl({ art: 'person', teilnehmer: nach.id }); }} />
      )}
    </main>
  );
}

function Kopf({ onZu }: { onZu: () => void }) {
  return (
    <div className="kr-karte-kopf">
      <span className="kr-marke">{tx.ausgewaehlt}</span>
      <button type="button" className="kr-zu" aria-label={tx.schliessen} onClick={onZu}>✕</button>
    </div>
  );
}

/** Eingabe einer Zeit („8:47“, „08:47“, „847“). Gespeichert wird erst mit dem Knopf. */
function ZeitFeld({ titel, anfang, knopf, hinweis, onSpeichern }: { titel: string; anfang: string; knopf: string; hinweis?: ReactNode; onSpeichern: (sek: number) => Promise<boolean> }) {
  const [text, setText] = useState(anfang);
  const [fehler, setFehler] = useState(false);
  async function speichern(ev: FormEvent) {
    ev.preventDefault();
    const sekunden = parseZeit(text);
    if (sekunden === null) { setFehler(true); return; }
    setFehler(false);
    await onSpeichern(sekunden);
  }
  return (
    <form className="kr-zeitfeld" onSubmit={ev => void speichern(ev)}>
      <label>{titel}
        <input value={text} inputMode="decimal" autoComplete="off" placeholder="00:00" aria-invalid={fehler} onChange={ev => { setText(ev.target.value); setFehler(false); }} />
      </label>
      {fehler && <span className="kr-fehler" role="alert">{tx.zeitUngueltig}</span>}
      {hinweis}
      <button type="submit" className="kr-speichern">{knopf}</button>
    </form>
  );
}

/** Eine Erfassung, die nicht zählt: nachträglich werten, verwerfen oder – bei fester Zeit – den Zeitpunkt richtigstellen. */
function NichtGezaehlt({ leit, v, onZu, tue }: { leit: Leitstand; v: VerlaufZeile & { art: 'erfassung' }; onZu: () => void; tue: (k: Eingabe, erfolg: string) => Promise<boolean> }) {
  const { s } = leit;
  const e = v.erfassung;
  const p = v.teilnehmer;
  const h = t.rennen.hinweis;
  const start = s.z.start;
  const zuSpaet = e.grund === 'zeit-abgelaufen' && start !== null;
  const warum = e.zustand === 'offen' ? tx.offenText : e.grund === 'doppelt' ? tx.zustandLang.doppelt : e.zustand === 'abgelehnt' ? t.rennen.grund[e.grund ?? 'unbekannt'] ?? t.rennen.grundSonst : tx.zustandLang[grundArt(e)];
  return (
    <section className="kr-karte">
      <Kopf onZu={onZu} />
      <div className="kr-wer"><b>{p.name}</b><span>{nr(p)} · {tx.erfasstUm(uhrzeit(e.zeit), tx.quelle[e.quelle])}</span></div>
      <p className="kr-warum">{warum}</p>
      {zuSpaet ? (
        <ZeitFeld titel={tx.richtigstellen.feld} anfang={fmtZeit(sek(e.zeit - start))} knopf={tx.richtigstellen.knopf} hinweis={<span className="kr-klein">{tx.richtigstellen.hinweis}</span>}
          onSpeichern={sekunden => tue({ art: 'erfassung-zeit', erfassung: e.id, neueZeit: start + sekunden * 1000 }, tx.richtigstellen.getan(p.name))} />
      ) : (
        <div className="kr-zwei">
          {e.zustand === 'offen' && <button type="button" className="rl-knopf" onClick={() => void tue({ art: 'entscheidung', erfassung: e.id, ergebnis: 'verworfen' }, h.verworfen(p.name))}>{tx.verwerfen}</button>}
          <button type="button" className="kr-speichern" onClick={() => void tue({ art: 'entscheidung', erfassung: e.id, ergebnis: 'bestaetigt' }, h.gezaehlt(p.name))}>{tx.zaehlen}</button>
        </div>
      )}
    </section>
  );
}

/**
 * Zieleinlauf auf eine andere Person umbuchen (Korrekturmodus und Läufer-Details): Person wählen; hat sie für diese
 * Runde schon eine Erfassung, wird erst nachgefragt – keine doppelte Runde.
 */
export function Umbuchen({ leit, von, runde, onFertig, onZu }: { leit: Leitstand; von: Teilnehmer; /** 0 = erste Runde */ runde: number; onFertig: (nach: Teilnehmer) => void; onZu: () => void }) {
  const melde = useMeldung();
  const [ersetzen, setErsetzen] = useState<Teilnehmer | null>(null);
  async function buche(nach: Teilnehmer, ja = false) {
    const a = await leit.s.eingabe({ art: 'umbuchen', von: von.id, nach: nach.id, runde, ...(ja ? { ersetzen: true } : {}) });
    if (a.ok) { melde(tx.umbuchen.getan(von.name, nach.name)); onFertig(nach); }
    else if (a.grund === 'schon-erfasst' && !ja) setErsetzen(nach);
    else { melde(tx.fehler[a.grund] ?? t.rennen.grund[a.grund] ?? tx.fehlerSonst, true); onZu(); }
  }
  if (!ersetzen) return <PersonenWahl leit={leit} titel={tx.umbuchen.wahl(von.name)} ohne={von.id} onZu={onZu} onWahl={p => void buche(p)} />;
  return (
    <div className="rl-schleier oben">
      <section className="rc-frage" role="alertdialog" aria-modal="true" aria-labelledby="kr-frage-titel">
        <h2 id="kr-frage-titel">{tx.umbuchen.frage.titel}</h2>
        <p>{tx.umbuchen.frage.text(ersetzen.name)}</p>
        <div>
          <button type="button" className="rl-knopf" onClick={onZu}>{tx.umbuchen.frage.nein}</button>
          <button type="button" className="rc-frage-ja" onClick={() => void buche(ersetzen, true)}>{tx.umbuchen.frage.ja}</button>
        </div>
      </section>
    </div>
  );
}

/** Person aus der Teilnehmerliste wählen (für „Person wählen“ und als Ziel beim Umbuchen). */
function PersonenWahl({ leit, titel, ohne, onWahl, onZu }: { leit: Leitstand; titel: string; ohne?: string; onWahl: (p: Teilnehmer) => void; onZu: () => void }) {
  const { s } = leit;
  const [suche, setSuche] = useState('');
  const q = suche.trim().toLowerCase();
  const liste = [...s.rennen.teilnehmer].sort(nachStartnummer).filter(p => p.id !== ohne && (!q || p.name.toLowerCase().includes(q) || nr(p).includes(q)));
  return (
    <div className="rl-schleier oben">
      <section className="kr-wahl" role="dialog" aria-modal="true" aria-labelledby="kr-wahl-titel">
        <div className="kr-wahl-kopf">
          <h2 id="kr-wahl-titel">{titel}</h2>
          <button type="button" className="kr-zu immer" aria-label={t.rennen.nummer.schliessen} onClick={onZu}>✕</button>
        </div>
        <label className="rl-suche dunkel">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input aria-label={tx.personSuchen} placeholder={tx.personSuchen} value={suche} onChange={ev => setSuche(ev.target.value)} autoComplete="off" />
        </label>
        <div className="kr-wahl-liste">
          {liste.map(p => (
            <button key={p.id} type="button" onClick={() => onWahl(p)}>
              <b className="kr-nr">{nr(p)}</b><b className="kr-name">{p.name}</b><span>{kachelStand(s, p).text}</span>
            </button>
          ))}
          {liste.length === 0 && <p className="kr-leer">{t.rennen.control.nichtsGefunden}</p>}
        </div>
      </section>
    </div>
  );
}
