// Welche Ansicht gezeigt wird, steht hinter dem # in der Adresse. So braucht die App keine Server-Regeln
// und funktioniert genauso offline und später in der App-Store-Hülle.
import { useEffect, useState } from 'react';

export type Schritt = 1 | 2 | 3 | 4;
export type Weg =
  | { seite: 'events' }
  /** Assistent, Schritt 1, bevor es ein Event gibt */
  | { seite: 'neu' }
  /** Assistent für ein angelegtes Event: 1 Format · 2 Strecke & Regeln · 3 Teilnehmer · 4 Testlauf */
  | { seite: 'anlegen'; id: string; schritt: Schritt }
  | { seite: 'fertig'; id: string }
  /** Rennleitung des Events: Rennen bereit, Race Control, Pause, Rennende */
  | { seite: 'event'; id: string }
  | { seite: 'event-stand'; id: string }
  | { seite: 'event-einstellungen'; id: string }
  /** Startnummern bzw. Urkunden drucken */
  | { seite: 'event-startnummern'; id: string }
  /** Spendenlauf: Spendenliste und Abrechnungen drucken; Aushang mit dem Spenden-QR-Code */
  | { seite: 'event-abrechnung'; id: string }
  | { seite: 'event-aushang'; id: string }
  | { seite: 'event-urkunden'; id: string; /** Teilnehmer, dessen Urkunde zuerst gezeigt wird */ wer?: string; /** nur die Urkunden dieser Wertung (z. B. „kids“) */ wertung?: string }
  /** App-Einstellungen (Zahnrad in „Meine Events“): gelten für alle Events */
  | { seite: 'einstellungen' }
  /** Textseiten: Impressum und Datenschutzerklärung */
  | { seite: 'impressum' }
  | { seite: 'datenschutz' }
  | { seite: 'bausteine' };

export function leseWeg(hash: string): Weg {
  const teile = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (teile[0] === 'neu') return { seite: 'neu' };
  if (teile[0] === 'event' && teile[1]) {
    const id = decodeURIComponent(teile[1]);
    if (teile[2] === 'anlegen') { const n = Number(teile[3]); return { seite: 'anlegen', id, schritt: (n >= 1 && n <= 4 ? n : 2) as Schritt }; }
    if (teile[2] === 'fertig') return { seite: 'fertig', id };
    if (teile[2] === 'einstellungen') return { seite: 'event-einstellungen', id };
    if (teile[2] === 'stand') return { seite: 'event-stand', id };
    if (teile[2] === 'startnummern') return { seite: 'event-startnummern', id };
    if (teile[2] === 'abrechnung') return { seite: 'event-abrechnung', id };
    if (teile[2] === 'aushang') return { seite: 'event-aushang', id };
    if (teile[2] === 'urkunden' && teile[3] === 'wertung' && teile[4]) return { seite: 'event-urkunden', id, wertung: decodeURIComponent(teile[4]) };
    if (teile[2] === 'urkunden') return { seite: 'event-urkunden', id, ...(teile[3] ? { wer: decodeURIComponent(teile[3]) } : {}) };
    return { seite: 'event', id };
  }
  if (teile[0] === 'einstellungen') return { seite: 'einstellungen' };
  if (teile[0] === 'impressum') return { seite: 'impressum' };
  if (teile[0] === 'datenschutz') return { seite: 'datenschutz' };
  if (teile[0] === 'bausteine') return { seite: 'bausteine' };
  return { seite: 'events' };
}

const event = (id: string) => '#/event/' + encodeURIComponent(id);
export const wegZu = {
  events: '#/',
  neu: '#/neu',
  anlegen: (id: string, schritt: Schritt) => `${event(id)}/anlegen/${schritt}`,
  fertig: (id: string) => event(id) + '/fertig',
  event,
  eventEinstellungen: (id: string) => event(id) + '/einstellungen',
  eventStand: (id: string) => event(id) + '/stand',
  eventStartnummern: (id: string) => event(id) + '/startnummern',
  eventAbrechnung: (id: string) => event(id) + '/abrechnung',
  eventAushang: (id: string) => event(id) + '/aushang',
  eventUrkunden: (id: string, wer?: string, wertung?: string) => event(id) + '/urkunden' + (wer ? '/' + encodeURIComponent(wer) : wertung ? '/wertung/' + encodeURIComponent(wertung) : ''),
  einstellungen: '#/einstellungen',
  impressum: '#/impressum',
  datenschutz: '#/datenschutz',
  bausteine: '#/bausteine'
};

/*
  Woher man kam: Unterseiten wie „Startnummern drucken“ erreicht man von mehreren Stellen (Einstellungen, Rennende,
  „Event fertig“). Ihr Zurück-Weg oben links führt dorthin zurück, nicht über „Meine Events“. Gemerkt wird nur der
  Weg innerhalb dieser Sitzung; nach einem Neuladen gilt der feste Weg der Ansicht.
*/
const verlauf: string[] = typeof window === 'undefined' ? [] : [window.location.hash];
if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    const jetzt = window.location.hash;
    if (verlauf[verlauf.length - 2] === jetzt) verlauf.pop(); // einen Schritt zurück
    else if (verlauf[verlauf.length - 1] !== jetzt) verlauf.push(jetzt);
  });
}
/** Die Ansicht, aus der man hierher kam (Adresse hinter dem #), oder null. */
export const woher = (): string | null => (verlauf.length > 1 ? verlauf[verlauf.length - 2]! : null);

export function geheZu(ziel: string): void {
  window.location.hash = ziel;
  window.scrollTo(0, 0);
}

export function useWeg(): Weg {
  const [weg, setWeg] = useState(() => leseWeg(window.location.hash));
  useEffect(() => {
    const neu = () => setWeg(leseWeg(window.location.hash));
    window.addEventListener('hashchange', neu);
    return () => window.removeEventListener('hashchange', neu);
  }, []);
  return weg;
}
