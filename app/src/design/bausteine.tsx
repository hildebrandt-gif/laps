/*
  Grundbausteine des App-Stils (design/screens/LapsStil). Klein gehalten: Jeder Baustein ist ein
  dünnes Stück Aufbau über den Stilen in bausteine.css. Texte kommen immer von außen (texte/).
*/
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, CSSProperties, InputHTMLAttributes, ReactNode, Ref } from 'react';
import './farben.css';
import './basis.css';
import './bausteine.css';
import { LogoBild } from './LogoBild';

const klassen = (...k: (string | false | null | undefined)[]) => k.filter(Boolean).join(' ');

/* ---------- Zurück-Weg oben links ---------- */

/**
 * Ansichten mit einem Weg zurück (Assistent, App-Einstellungen, Drucken …) zeigen oben links kein Logo, sondern links bündig
 * „‹ Ziel“ (design/AENDERUNGEN.md, „Logo nur auf Hauptansichten“). Das Logo steht nur in „Meine Events“, beim ersten Start
 * und in der Kopfzeile der Event-Ansichten.
 */
export function ZurueckOben({ href, children, label }: { href: string; children: ReactNode; /** wohin es geht, zum Vorlesen */ label?: string }) {
  return <a className="zurueck-oben" href={href} aria-label={label}>{children}</a>;
}

/* ---------- Knopf ---------- */

type KnopfArt = 'haupt' | 'neben' | 'leise' | 'gefahr';
interface KnopfProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  art?: KnopfArt;
  klein?: boolean;
  breit?: boolean;
}
export function Knopf({ art = 'haupt', klein, breit, className, type = 'button', ...rest }: KnopfProps) {
  return <button type={type} className={klassen('knopf', art !== 'haupt' && art, klein && 'klein', breit && 'breit', className)} {...rest} />;
}
/** Sieht aus wie ein Knopf, ist aber ein Verweis (Wechsel der Ansicht). */
export function KnopfLink({ art = 'haupt', klein, breit, href, children }: { art?: KnopfArt; klein?: boolean; breit?: boolean; href: string; children: ReactNode }) {
  return <a href={href} className={klassen('knopf', art !== 'haupt' && art, klein && 'klein', breit && 'breit')}>{children}</a>;
}

/* ---------- Karte ---------- */

export function Karte({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return <section className={klassen('karte', className)} style={style}>{children}</section>;
}

/* ---------- Feld ---------- */

interface FeldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  titel: string;
  wert: string;
  onAendern: (wert: string) => void;
  feldRef?: Ref<HTMLInputElement>;
}
export function Feld({ titel, wert, onAendern, feldRef, ...rest }: FeldProps) {
  return (
    <label className="feld">
      {titel}
      <input ref={feldRef} value={wert} onChange={e => onAendern(e.target.value)} autoComplete="off" autoCorrect="off" {...rest} />
    </label>
  );
}

/* ---------- Auswahl ---------- */

export function Auswahl<T extends string>({ titel, wert, moeglich, onWahl, gross }: { titel: string; wert: T; moeglich: { wert: T; text: string }[]; onWahl: (w: T) => void; gross?: boolean }) {
  return (
    <div className={klassen('auswahl', gross && 'gross')} role="group" aria-label={titel}>
      {moeglich.map(m => <button key={m.wert} type="button" aria-pressed={m.wert === wert} onClick={() => onWahl(m.wert)}>{m.text}</button>)}
    </div>
  );
}

/* ---------- Zähler ---------- */

export function Zaehler({ titel, wert, einheit, min = 1, max = 999, onAendern, weniger, mehr }: { titel: string; wert: number; einheit?: string; min?: number; max?: number; onAendern: (n: number) => void; weniger: string; mehr: string }) {
  return (
    <div className="zaehler" role="group" aria-label={titel}>
      <button type="button" aria-label={weniger} disabled={wert <= min} onClick={() => onAendern(Math.max(min, wert - 1))}>−</button>
      <span className="zaehler-wert" aria-live="polite">{wert} {einheit && <small>{einheit}</small>}</span>
      <button type="button" aria-label={mehr} disabled={wert >= max} onClick={() => onAendern(Math.min(max, wert + 1))}>+</button>
    </div>
  );
}

/* ---------- Reiter ---------- */

export function Reiter<T extends string>({ titel, wert, moeglich, onWahl }: { titel: string; wert: T; moeglich: { wert: T; text: string }[]; onWahl: (w: T) => void }) {
  return (
    <div className="reiter" role="tablist" aria-label={titel}>
      {moeglich.map(m => <button key={m.wert} type="button" role="tab" aria-selected={m.wert === wert} onClick={() => onWahl(m.wert)}>{m.text}</button>)}
    </div>
  );
}

/* ---------- Schrittleiste ---------- */

export function Schrittleiste({ titel, schritte, aktuell }: { titel: string; schritte: string[]; aktuell: number }) {
  return (
    <ol className="schritte" aria-label={titel}>
      {schritte.map((s, i) => (
        <li key={s} aria-current={i === aktuell ? 'step' : undefined} className={i < aktuell ? 'erledigt' : undefined}><span>{i + 1} · {s}</span></li>
      ))}
    </ol>
  );
}

/* ---------- Marke ---------- */

export function Marke({ children, farbe, style }: { children: ReactNode; farbe?: 'erfolg' | 'akzent' | 'gold' | 'gefahr' | 'ohne-punkt'; style?: CSSProperties }) {
  return <span className={klassen('marke', farbe)} style={style}>{children}</span>;
}

/* ---------- Dialog (Rückfrage) ---------- */

export function Dialog({ titel, children, knoepfe, onSchliessen }: { titel: string; children: ReactNode; knoepfe: ReactNode; onSchliessen: () => void }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const taste = (e: KeyboardEvent) => { if (e.key === 'Escape') onSchliessen(); };
    document.addEventListener('keydown', taste);
    // Ein Eingabefeld im Fenster, das den Fokus schon hat (autoFocus), behält ihn.
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus();
    return () => document.removeEventListener('keydown', taste);
  }, [onSchliessen]);
  return (
    <div className="dialog-grund" onClick={e => { if (e.target === e.currentTarget) onSchliessen(); }}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={ref}>
        <h2 id={id}>{titel}</h2>
        <div className="t-text">{children}</div>
        <div className="dialog-knoepfe">{knoepfe}</div>
      </div>
    </div>
  );
}

/* ---------- Meldungen ---------- */

interface Meldung { nr: number; text: string; fehler: boolean }
const MeldungKontext = createContext<(text: string, fehler?: boolean) => void>(() => {});
export const useMeldung = () => useContext(MeldungKontext);

export function Meldungen({ children }: { children: ReactNode }) {
  const [liste, setListe] = useState<Meldung[]>([]);
  const zaehler = useRef(0);
  const melde = useCallback((text: string, fehler = false) => {
    const nr = ++zaehler.current;
    setListe(l => [...l.slice(-2), { nr, text, fehler }]);
    setTimeout(() => setListe(l => l.filter(m => m.nr !== nr)), fehler ? 5000 : 3000);
  }, []);
  return (
    <MeldungKontext.Provider value={melde}>
      {children}
      <div className="meldungen" role="status" aria-live="polite">
        {liste.map(m => <div key={m.nr} className={klassen('meldung', m.fehler && 'fehler')}>{m.text}</div>)}
      </div>
    </MeldungKontext.Provider>
  );
}

/* ---------- Startnummer ---------- */

export function Startnummer({ nummer, event, fuss, farbe }: { nummer: string; event: string; fuss?: string; farbe?: string }) {
  const zahl = /^\d+$/.test(nummer) ? nummer.padStart(3, '0') : nummer;
  return (
    <div className="startnummer" style={farbe ? ({ '--startnummer-farbe': farbe } as CSSProperties) : undefined}>
      <div className="startnummer-kopf"><span>{event}</span><LogoBild einfarbig="dunkel" hoehe={12} /></div>
      <div className="startnummer-zahl">{zahl}</div>
      {fuss && <div className="startnummer-fuss">{fuss}</div>}
    </div>
  );
}
