/*
  Impressum und Datenschutzerklärung als Textseiten in der App (design/AENDERUNGEN.md, „Impressum und Datenschutz in
  der App (Teilpaket 2.11)“). Die Texte stehen wörtlich in src/texte/de/rechtliches.ts und liegen damit im Paket der
  App: Die Seiten funktionieren offline wie alles andere. Ansicht mit Weg zurück, also ohne Logo: links „‹ Ziel“.
  Der Weg zurück führt dorthin, wo man herkam (erster Start oder App-Einstellungen).
*/
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { leseWeg, wegZu, woher } from '../app/weg';
import { ZurueckOben } from '../design/bausteine';
import { t } from '../texte/de';
import './rechtstext.css';

const tx = t.rechtliches;

/** **fett**, E-Mail-Adresse oder Telefonnummer (beide antippbar) */
const AUSZEICHNUNG = /(\*\*[^*]+\*\*|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|\+\d[\d ]{6,}\d)/;

/** Ein Stück Text aus der Vorlage: **fett** wird fett, E-Mail-Adresse und Telefonnummer werden zu Links. */
export function Auszeichnung({ text }: { text: string }) {
  return (
    <>
      {text.split(AUSZEICHNUNG).map((teil, i) => {
        if (i % 2 === 0) return teil;
        if (teil.startsWith('**')) return <b key={i}>{teil.slice(2, -2)}</b>;
        if (teil.startsWith('+')) return <a key={i} href={'tel:' + teil.replace(/ /g, '')}>{teil}</a>;
        return <a key={i} href={'mailto:' + teil}>{teil}</a>;
      })}
    </>
  );
}

/** Die Absätze der Vorlage: Überschriften wie im Dokument, Anschrift und Kontakt zeilenweise. */
function absaetze(text: string): ReactNode[] {
  return text.split(/\n{2,}/).map((absatz, i) => {
    if (absatz.startsWith('## ')) return <h1 key={i}>{absatz.slice(3)}</h1>;
    if (absatz.startsWith('### ')) return <h2 key={i}>{absatz.slice(4)}</h2>;
    const zwischen = /^\*\*([^*]+)\*\*$/.exec(absatz);
    if (zwischen) return <h3 key={i}>{zwischen[1]}</h3>;
    const zeilen = absatz.split(/ {2}\n/);
    return <p key={i}>{zeilen.map((zeile, z) => <span key={z}>{z > 0 && <br />}<Auszeichnung text={zeile} /></span>)}</p>;
  });
}

export function Rechtstext({ welche }: { welche: 'impressum' | 'datenschutz' }) {
  const [ziel] = useState(() => {
    const von = woher();
    return von !== null && leseWeg(von).seite === 'events'
      ? { href: wegZu.events, name: tx.zurueck.allgemein }
      : { href: wegZu.einstellungen, name: tx.zurueck.einstellungen };
  });
  useEffect(() => { window.scrollTo(0, 0); }, []);
  return (
    <div className="rt">
      <header className="rt-kopf"><ZurueckOben href={ziel.href}>‹ {ziel.name}</ZurueckOben></header>
      <main className="rt-text">{absaetze(tx[welche].text)}</main>
    </div>
  );
}
