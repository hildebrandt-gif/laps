/*
  Das AnyRace-Logo (design/AENDERUNGEN.md, „Umbenennung in AnyRace“). Eingebunden werden die SVG-Dateien aus
  design/logo unverändert (Kopien in ./logo, ein Test vergleicht sie Byte für Byte) – nichts ist nachgesetzt.
  In der App (Kopfzeile, Erster Start): negativ auf dunklem Grund, positiv auf hellem; wo die Breite nicht reicht, nur das Zeichen.
  Auf Startnummern, Urkunden und im Ergebnisbild: immer einfarbig, ohne orangen Haken, in der Farbe der Schrift auf demselben
  Untergrund (design/AENDERUNGEN.md, „Logo auf Startnummern und Urkunden“).
*/
import type { CSSProperties } from 'react';
import logoNegativ from './logo/anyrace-logo-negativ.svg?raw';
import logoPositiv from './logo/anyrace-logo-positiv.svg?raw';
import zeichenNegativ from './logo/anyrace-zeichen-negativ.svg?raw';
import zeichenPositiv from './logo/anyrace-zeichen-positiv.svg?raw';
import logoEinfarbigHell from './logo/anyrace-logo-einfarbig-hell.svg?raw';
import logoEinfarbigDunkel from './logo/anyrace-logo-einfarbig-dunkel.svg?raw';
import { APP_NAME } from '../texte/name';
import './logo-bild.css';

/** Breite : Höhe, aus der viewBox der Dateien */
export const LOGO_FORM = { logo: 393.83 / 101.28, zeichen: 107 / 101.28 } as const;

/** Die Datei als Bildadresse; mit festen Maßen, damit sie sich auch in ein Bild (Canvas) zeichnen lässt. */
const alsBild = (svg: string, form: number) =>
  'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', `<svg width="${Math.round(form * 200)}" height="200" `));

export const LOGO_BILD = {
  logo: { negativ: alsBild(logoNegativ, LOGO_FORM.logo), positiv: alsBild(logoPositiv, LOGO_FORM.logo) },
  zeichen: { negativ: alsBild(zeichenNegativ, LOGO_FORM.zeichen), positiv: alsBild(zeichenPositiv, LOGO_FORM.zeichen) },
  /** für Drucksachen: nach der Farbe der Schrift auf demselben Untergrund */
  einfarbig: { hell: alsBild(logoEinfarbigHell, LOGO_FORM.logo), dunkel: alsBild(logoEinfarbigDunkel, LOGO_FORM.logo) }
} as const;

export type LogoGrund = 'dunkel' | 'hell';
/** Farbe der Schrift, neben der das einfarbige Logo steht */
export type Schriftfarbe = 'hell' | 'dunkel';

/**
 * @param grund `auto`: folgt dem Farbmodus der App (dunkel: negativ, Sonnenmodus: positiv); sonst der Grund, auf dem das Logo steht
 * @param schmal auf dem Smartphone nur das Zeichen
 * @param hoehe Höhe in px oder als CSS-Wert; ohne Angabe gilt `--logo-hoehe` der Umgebung
 * @param einfarbig für Startnummern und Urkunden: das Logo ohne orangen Haken, hell neben heller Schrift, dunkel neben dunkler
 */
export function LogoBild({ grund = 'auto', schmal = false, nurZeichen = false, hoehe, className, einfarbig }: {
  grund?: 'auto' | LogoGrund; schmal?: boolean; nurZeichen?: boolean; hoehe?: number | string; className?: string; einfarbig?: Schriftfarbe;
}) {
  const bild = (g: LogoGrund) => {
    const art = g === 'dunkel' ? 'negativ' : 'positiv';
    return (
      <picture key={g} className={g}>
        {schmal && !nurZeichen && <source media="(max-width: 640px)" srcSet={LOGO_BILD.zeichen[art]} />}
        <img src={nurZeichen ? LOGO_BILD.zeichen[art] : LOGO_BILD.logo[art]} alt={APP_NAME} draggable={false} />
      </picture>
    );
  };
  const stil = hoehe === undefined ? undefined : ({ '--logo-hoehe': typeof hoehe === 'number' ? `${hoehe}px` : hoehe } as CSSProperties);
  if (einfarbig) return (
    <span className={'logo-bild einfarbig' + (className ? ' ' + className : '')} style={stil}>
      <picture><img src={LOGO_BILD.einfarbig[einfarbig]} alt={APP_NAME} draggable={false} /></picture>
    </span>
  );
  return (
    <span className={'logo-bild ' + grund + (className ? ' ' + className : '')} style={stil}>
      {grund === 'auto' ? [bild('dunkel'), bild('hell')] : bild(grund)}
    </span>
  );
}

/** Lädt das einfarbige Logo zum Zeichnen in ein Bild (Ergebnisbild, Urkunde als Bild oder PDF): in der Farbe der Schrift daneben. */
export function ladeLogo(schrift: Schriftfarbe): Promise<HTMLImageElement> {
  return new Promise((fertig, fehler) => {
    const bild = new Image();
    bild.onload = () => fertig(bild);
    bild.onerror = () => fehler(new Error('Logo lässt sich nicht laden'));
    bild.src = LOGO_BILD.einfarbig[schrift];
  });
}
