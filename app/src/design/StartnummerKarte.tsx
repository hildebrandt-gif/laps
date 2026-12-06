/*
  Startnummer als wiederkehrendes Motiv (design/screens: StreckeNormal, EventFertig, LapsStil):
  Band in der Eventfarbe mit Eventname und Logo, Nummer sehr groß, QR-Code rechts daneben,
  Name darunter. Die Karte passt alle Maße an ihre Breite an (Entwurf: 330 px breit).
*/
import type { CSSProperties } from 'react';
import { scanCodeFuer } from '../rennlogik';
import { QrCode } from './QrCode';
import './startnummer-karte.css';
import { LogoBild } from './LogoBild';

export function StartnummerKarte({ nummer, name, event, zeile, farbe, neigung = -2, titel }: {
  nummer: string;
  name: string;
  event: string;
  /** kleine Zeile unter dem Namen, z. B. „Klassisches Rennen · 5 km“ */
  zeile?: string;
  /** Farbe des Bandes (Eventfarbe oder Kennfarbe des Formats) */
  farbe?: string;
  /** Drehung in Grad, wie im Entwurf */
  neigung?: number;
  /** Beschriftung für Vorleseprogramme */
  titel: string;
}) {
  const zahl = /^\d+$/.test(nummer) ? nummer.padStart(3, '0') : nummer;
  const code = scanCodeFuer(nummer);
  return (
    <div className="snk" aria-label={titel} style={{ '--snk-farbe': farbe, '--snk-neigung': neigung + 'deg' } as CSSProperties}>
      <div className={'snk-karte' + (zahl.length > 3 ? ' lang' : '')}>
        <span className="snk-loch ol" aria-hidden="true" /><span className="snk-loch or" aria-hidden="true" />
        <span className="snk-loch ul" aria-hidden="true" /><span className="snk-loch ur" aria-hidden="true" />
        <div className="snk-band"><span>{event}</span><LogoBild einfarbig="dunkel" hoehe="calc(15 * var(--e))" /></div>
        <div className="snk-mitte">
          <span className="snk-zahl">{zahl}</span>
          {code && <span className="snk-qr"><QrCode inhalt={code} groesse="100%" ruhezone={2} /></span>}
        </div>
        <div className="snk-name">{name}</div>
        {zeile && <div className="snk-zeile">{zeile}</div>}
      </div>
    </div>
  );
}
