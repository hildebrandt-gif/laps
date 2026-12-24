/*
  Spendenlauf: Sponsoren einer Person (design/paket3/spendenlauf, „ipad_sponsoren“ und „phone_sponsoren“).
  Je Zeile Name (freiwillig), Art „pro Runde“ oder „fest“, Betrag und – nur bei „pro Runde“ – ein Höchstbetrag;
  darunter, was bei 10 und 20 Runden zusammenkommt, nach dem Start der Stand der Person.
  Gemeinsam für den Assistenten (Schritt 3) und die Event-Einstellungen: eintragbar vor, während und nach dem Lauf.
  Gespeichert wird nach jeder Eingabe (beim Verlassen eines Felds, beim Umschalten, beim Entfernen und beim Schließen);
  Zeilen ohne Betrag werden nicht gespeichert. Die Summen werden immer aus Sponsoren und Runden berechnet.
*/
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useApp } from '../app/kontext';
import { anzeigeName, nameOderNummer } from '../daten';
import type { Event, Teilnahme } from '../daten';
import { useMeldung } from '../design/bausteine';
import { fmtBetrag, fmtEuro, parseEuro, spendeBei, SPONSOR_CENT_MAX, SPONSOR_NAME_MAX, sponsorenBereinigt } from '../rennlogik';
import type { Sponsor, SponsorArt } from '../rennlogik';
import { t } from '../texte/de';
import './rennen/leaderboard.css';
import './sponsoren.css';

const tl = t.spendenlauf.sponsorenListe;
const tf = t.spendenlauf.fenster;

/** Eine Zeile des Fensters, wie sie gerade dasteht (Beträge als Text, damit auch Halbfertiges stehen bleibt). */
interface Zeile { id: string; name: string; art: SponsorArt; betrag: string; hoechst: string }

const alsZeile = (s: Sponsor): Zeile => ({ id: s.id, name: s.name, art: s.art, betrag: fmtBetrag(s.cent), hoechst: s.hoechstCent ? fmtBetrag(s.hoechstCent) : '' });
const leereZeile = (): Zeile => ({ id: crypto.randomUUID(), name: '', art: 'runde', betrag: '', hoechst: '' });
/** Betrag in Cent; null = leer, NaN = nicht lesbar oder außerhalb der Grenzen */
function cent(text: string): number | null {
  const n = parseEuro(text.replace(/\s*€\s*$/, ''));
  return n === null || Number.isNaN(n) ? n : n > SPONSOR_CENT_MAX ? NaN : n;
}
/** Was von den Zeilen gespeichert wird: nur Zeilen mit lesbarem Betrag. */
function gueltige(zeilen: Zeile[]): Sponsor[] {
  return sponsorenBereinigt(zeilen.flatMap(z => {
    const c = cent(z.betrag), h = cent(z.hoechst);
    if (c === null || Number.isNaN(c) || c <= 0) return [];
    return [{ id: z.id, name: z.name, art: z.art, cent: c, ...(z.art === 'runde' && h !== null && !Number.isNaN(h) && h > 0 ? { hoechstCent: h } : {}) }];
  }));
}

/** Knopf in der Teilnehmerliste: „2 Sponsoren ›“, ohne Sponsor gelb gestrichelt „+ Sponsor“. */
export function SponsorenKnopf({ anzahl, wer, onClick }: { anzahl: number; wer: string; onClick: () => void }) {
  return (
    <button type="button" className={'sp-knopf' + (anzahl ? '' : ' ohne')} aria-haspopup="dialog" aria-label={tl.fuer(wer, anzahl)} onClick={onClick}>
      {anzahl ? <><span><span className="sp-lang">{tl.knopf(anzahl)}</span><span className="sp-kurz">{tl.kurz(anzahl)}</span></span><span aria-hidden="true">›</span></> : tl.ohne}
    </button>
  );
}

/**
 * Fenster „Sponsoren“ einer Person. `runden`: nach dem Start die gezählten Runden der Person (dann steht ihr Stand da),
 * `beendet`: das Rennen ist vorbei.
 */
export function SponsorenFenster({ teilnahme, gruppe, runden, beendet, onZu, nachAenderung }: {
  teilnahme: Teilnahme; gruppe: string; runden?: number; beendet?: boolean; onZu: () => void; nachAenderung: () => Promise<void>;
}) {
  const { speicher } = useApp();
  const melde = useMeldung();
  const titelId = useId();
  const [zeilen, setZeilen] = useState<Zeile[]>(() => { const z = (teilnahme.sponsoren ?? []).map(alsZeile); return z.length ? z : [leereZeile()]; });
  const stand = useRef(zeilen);
  const gespeichert = useRef(JSON.stringify(teilnahme.sponsoren ?? []));
  const rahmen = useRef<HTMLElement>(null);
  const neuesFeld = useRef<string | null>(null);

  const speichere = useCallback(async (liste: Zeile[]) => {
    const neu = gueltige(liste);
    const text = JSON.stringify(neu);
    if (text === gespeichert.current) return;
    gespeichert.current = text;
    try { await speicher.sponsorenSetzen(teilnahme.id, neu); }
    catch { gespeichert.current = ''; melde(tf.fehler, true); }
    await nachAenderung();
  }, [speicher, teilnahme.id, melde, nachAenderung]);

  const setze = (neu: Zeile[], gleich = false) => { stand.current = neu; setZeilen(neu); if (gleich) void speichere(neu); };
  const aendere = (id: string, teil: Partial<Zeile>, gleich = false) => setze(stand.current.map(z => (z.id === id ? { ...z, ...teil } : z)), gleich);
  const schliesse = useCallback(() => { void speichere(stand.current).then(onZu); }, [speichere, onZu]);

  useEffect(() => {
    const taste = (e: KeyboardEvent) => { if (e.key === 'Escape') schliesse(); };
    document.addEventListener('keydown', taste);
    const scrollen = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', taste); document.body.style.overflow = scrollen; };
  }, [schliesse]);
  // Ohne Sponsoren steht der Cursor gleich im ersten Namen, sonst nur im Fenster (keine Tastatur, die den Blick verstellt).
  useEffect(() => {
    if (teilnahme.sponsoren?.length) rahmen.current?.focus();
    else rahmen.current?.querySelector<HTMLInputElement>('.sp-name')?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!neuesFeld.current) return;
    rahmen.current?.querySelector<HTMLInputElement>(`[data-zeile="${neuesFeld.current}"] .sp-name`)?.focus();
    neuesFeld.current = null;
  }, [zeilen.length]);

  /** Betrag beim Verlassen in die übliche Schreibweise bringen („0,5“ → „0,50“); Unlesbares bleibt stehen und wird rot. */
  const ordne = (text: string): string => { const c = cent(text); return c === null ? '' : Number.isNaN(c) ? text : fmtBetrag(c); };
  const sponsoren = gueltige(zeilen);
  const wer = anzeigeName(teilnahme) || nameOderNummer(teilnahme);
  const laeuft = runden !== undefined;

  return (
    <div className="ld-grund sp-grund" onClick={e => { if (e.target === e.currentTarget) schliesse(); }}>
      <section className="ld sp-fenster" role="dialog" aria-modal="true" aria-labelledby={titelId} tabIndex={-1} ref={rahmen}>
        <button type="button" className="ld-zu" aria-label={t.app.schliessen} onClick={schliesse}>✕</button>
        <div>
          <h2 id={titelId}>{wer}</h2>
          <div className="ld-nr">{tf.unter(teilnahme.startnummer.padStart(2, '0'), gruppe)}</div>
        </div>

        <div className="sp-zeilen">
          <div className="sp-spalten" aria-hidden="true"><span>{tf.spalten.sponsor}</span><span>{tf.spalten.art}</span><span>{tf.spalten.betrag}</span><span>{tf.spalten.hoechstens}</span><span /></div>
          <div className="sp-spalten-kurz" aria-hidden="true">{tf.spaltenKurz}</div>
          {zeilen.map((z, i) => {
            const c = cent(z.betrag), h = cent(z.hoechst);
            return (
              <div key={z.id} className="sp-zeile" data-zeile={z.id}>
                <input
                  className="sp-name" value={z.name} placeholder={tf.name} aria-label={tf.nameVon(i + 1)} maxLength={SPONSOR_NAME_MAX}
                  autoComplete="off" autoCorrect="off" autoCapitalize="words" spellCheck={false} enterKeyHint="next"
                  onChange={e => aendere(z.id, { name: e.target.value })} onBlur={() => void speichere(stand.current)}
                  onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.closest('.sp-zeile')?.querySelector<HTMLInputElement>('.sp-betrag input')?.focus(); }}
                />
                <div className="sp-art" role="radiogroup" aria-label={tf.artVon(i + 1)}>
                  {(['runde', 'fest'] as const).map(a => (
                    <button key={a} type="button" role="radio" aria-checked={z.art === a} onClick={() => { if (z.art !== a) aendere(z.id, { art: a }, true); }}>{tf.art[a]}</button>
                  ))}
                </div>
                <label className={'sp-betrag' + (Number.isNaN(c) ? ' fehler' : '')}>
                  <input
                    value={z.betrag} placeholder={tf.betragLeer} aria-label={tf.betragVon(i + 1)} aria-invalid={Number.isNaN(c)} inputMode="decimal" autoComplete="off" enterKeyHint="done"
                    onChange={e => aendere(z.id, { betrag: e.target.value })} onFocus={e => e.currentTarget.select()}
                    onBlur={() => { if (Number.isNaN(c)) melde(tf.ungueltig, true); aendere(z.id, { betrag: ordne(z.betrag) }, true); }}
                    onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                  />
                  <span aria-hidden="true">{tf.euro}</span>
                </label>
                {z.art === 'runde' ? (
                  <label className={'sp-betrag sp-hoechst' + (Number.isNaN(h) ? ' fehler' : '')}>
                    <input
                      value={z.hoechst} placeholder={tf.kein} aria-label={tf.hoechstVon(i + 1)} aria-invalid={Number.isNaN(h)} inputMode="decimal" autoComplete="off" enterKeyHint="done"
                      onChange={e => aendere(z.id, { hoechst: e.target.value })} onFocus={e => e.currentTarget.select()}
                      onBlur={() => { if (Number.isNaN(h)) melde(tf.ungueltig, true); aendere(z.id, { hoechst: ordne(z.hoechst) }, true); }}
                      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                    />
                    {z.hoechst.trim() !== '' && <span aria-hidden="true">{tf.euro}</span>}
                  </label>
                ) : <span className="sp-hoechst-leer" aria-hidden="true">–</span>}
                <button type="button" className="sp-weg" aria-label={tf.entfernen(i + 1)}
                  onClick={() => { const rest = stand.current.filter(x => x.id !== z.id); setze(rest.length ? rest : [leereZeile()], true); }}>✕</button>
              </div>
            );
          })}
        </div>

        <div className="sp-summe" role="status">
          <span>{laeuft ? (beendet ? tf.erlaufen : tf.bisher) : tf.zusammen}</span>
          {laeuft
            ? <b>{tf.stand(runden, fmtEuro(spendeBei(sponsoren, runden)))}</b>
            : <span className="sp-summe-werte"><b>{tf.bei(10, fmtEuro(spendeBei(sponsoren, 10)))}</b><b>{tf.bei(20, fmtEuro(spendeBei(sponsoren, 20)))}</b></span>}
        </div>
        <p className="sp-hinweis">{tf.hinweis}</p>

        <div className="sp-knoepfe">
          <button type="button" className="sp-mehr" onClick={() => { const neu = leereZeile(); neuesFeld.current = neu.id; setze([...stand.current, neu]); }}>{tf.hinzufuegen}</button>
          <button type="button" className="sp-fertig" onClick={schliesse}>{tf.fertig}</button>
        </div>
      </section>
    </div>
  );
}

/**
 * Die Teile für eine Teilnehmerliste: der Knopf je Zeile und das Fenster dazu.
 * `runden` liefert nach dem Start die gezählten Runden einer Person.
 */
export function useSponsoren({ event, teilnahmen, nachAenderung, runden, beendet }: {
  event: Event; teilnahmen: Teilnahme[]; nachAenderung: () => Promise<void>; runden?: (id: string) => number | undefined; beendet?: boolean;
}): { knopf: (p: Teilnahme, wer: string) => ReactNode; fenster: ReactNode; anzahl: number; mitSponsor: number } {
  const [offen, setOffen] = useState<string | null>(null);
  const schliesse = useCallback(() => setOffen(null), []);
  const p = offen ? teilnahmen.find(x => x.id === offen) : undefined;
  const gruppe = (p && event.wertungsgruppen && event.gruppen?.find(g => g.id === p.gruppen?.[0])?.name) || '';
  return {
    knopf: (person, wer) => <SponsorenKnopf anzahl={person.sponsoren?.length ?? 0} wer={wer} onClick={() => setOffen(person.id)} />,
    fenster: p ? <SponsorenFenster key={p.id} teilnahme={p} gruppe={gruppe} runden={runden?.(p.id)} beendet={beendet} onZu={schliesse} nachAenderung={nachAenderung} /> : null,
    anzahl: teilnahmen.reduce((n, x) => n + (x.sponsoren?.length ?? 0), 0),
    mitSponsor: teilnahmen.filter(x => x.sponsoren?.length).length
  };
}
