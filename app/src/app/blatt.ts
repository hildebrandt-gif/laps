/*
  Ein gedrucktes Blatt als Liste gesetzter Teile (Text, Fläche, Linie, QR-Code, Logo) – ohne Oberfläche und ohne
  Zeichenbereich berechnet, damit sich der Inhalt testen lässt. Zwei schlanke Zeichner setzen dieselbe Liste um:
  als Vektorbild für Vorschau und Druck (ansichten/druck/Blatt.tsx) und als Bild für PDF und Teilen (blattBild.ts).
  Gebraucht für die Abrechnung des Spendenlaufs und den Aushang mit dem Spenden-QR-Code.
  Maße in Bildpunkten bei 96 pro Zoll: A4 hoch ist 794 × 1123.
*/
export const A4 = { breite: 794, hoehe: 1123 } as const;
export const BLATT_FARBE = { papier: '#FFFFFF', tinte: '#141012', mittel: '#3A3336', grau: '#6B645C', linie: '#D9D4C8', kasten: '#F1EFEA' } as const;

export type Schrift = 'titel' | 'text';
export type Teil =
  /** y ist die Grundlinie; sperrung in em; gross: in Großbuchstaben */
  | { art: 'text'; x: number; y: number; text: string; groesse: number; gewicht: number; schrift: Schrift; farbe: string; anker: 'start' | 'end' | 'middle'; sperrung: number }
  | { art: 'flaeche'; x: number; y: number; b: number; h: number; farbe: string; radius: number }
  | { art: 'linie'; x1: number; y1: number; x2: number; y2: number; farbe: string; staerke: number; gestrichelt: boolean }
  | { art: 'qr'; x: number; y: number; groesse: number; inhalt: string }
  | { art: 'logo'; x: number; y: number; hoehe: number };
export interface Blatt { breite: number; hoehe: number; teile: Teil[] }

/** Geschätzte Breite eines Textes: Die Barlow Condensed (Titel) ist schmal, die Inter breiter; fett etwas mehr. */
export function textBreite(text: string, groesse: number, schrift: Schrift = 'text', gewicht = 500): number {
  const em = [...text].reduce((summe, z) => summe + (schrift === 'titel'
    ? (/[.,:·\s!]/.test(z) ? 0.24 : /[mwMW€]/.test(z) ? 0.62 : 0.46)
    : (/[.,:;·\s!|il'’]/.test(z) ? 0.3 : /[mwMW@%]/.test(z) ? 0.86 : /[A-ZÄÖÜ0-9€]/.test(z) ? 0.64 : 0.55)), 0);
  return em * groesse * (schrift === 'text' && gewicht >= 700 ? 1.05 : 1);
}

/** Kürzt einen Text mit „…“, bis er (geschätzt) in die Breite passt. */
export function kuerze(text: string, breite: number, groesse: number, schrift: Schrift = 'text', gewicht = 500): string {
  if (textBreite(text, groesse, schrift, gewicht) <= breite) return text;
  let kurz = text;
  while (kurz.length > 1 && textBreite(kurz + '…', groesse, schrift, gewicht) > breite) kurz = kurz.slice(0, -1);
  return kurz.trimEnd() + '…';
}

/** Schriftgröße, mit der ein Text (geschätzt) in die Breite passt – zwischen kleinster und größter. */
export function passendeGroesse(text: string, breite: number, groesste: number, kleinste: number, schrift: Schrift = 'titel'): number {
  const eins = textBreite(text, 1, schrift);
  return Math.max(kleinste, Math.min(groesste, Math.floor(breite / Math.max(eins, 0.01))));
}

/** Verteilt einen langen Text ohne Leerzeichen (einen Link) auf Zeilen von höchstens so vielen Zeichen; trennt bevorzugt nach „/“, „?“, „&“, „-“. */
export function umbrich(text: string, zeichen: number, zeilenMax: number): string[] {
  const zeilen: string[] = [];
  let rest = text;
  while (rest.length > zeichen && zeilen.length < zeilenMax - 1) {
    const stueck = rest.slice(0, zeichen);
    const stelle = Math.max(stueck.lastIndexOf('/'), stueck.lastIndexOf('?'), stueck.lastIndexOf('&'), stueck.lastIndexOf('-'));
    const ende = stelle >= zeichen * 0.5 ? stelle + 1 : zeichen;
    zeilen.push(rest.slice(0, ende));
    rest = rest.slice(ende);
  }
  zeilen.push(rest.length > zeichen ? rest.slice(0, zeichen - 1) + '…' : rest);
  return zeilen;
}

/** Kleine Schreibhilfe: sammelt die Teile eines Blatts. */
export function schreiber(breite: number = A4.breite, hoehe: number = A4.hoehe) {
  const teile: Teil[] = [];
  const F = BLATT_FARBE;
  return {
    blatt: (): Blatt => ({ breite, hoehe, teile }),
    text(x: number, y: number, text: string, groesse: number, o: { gewicht?: number; schrift?: Schrift; farbe?: string; anker?: 'start' | 'end' | 'middle'; sperrung?: number; gross?: boolean } = {}) {
      if (!text) return;
      teile.push({ art: 'text', x, y, text: o.gross ? text.toUpperCase() : text, groesse, gewicht: o.gewicht ?? 500, schrift: o.schrift ?? 'text', farbe: o.farbe ?? F.tinte, anker: o.anker ?? 'start', sperrung: o.sperrung ?? 0 });
    },
    flaeche(x: number, y: number, b: number, h: number, farbe: string, radius = 0) { teile.push({ art: 'flaeche', x, y, b, h, farbe, radius }); },
    linie(x1: number, y1: number, x2: number, y2: number, farbe: string = F.linie, staerke = 1, gestrichelt = false) { teile.push({ art: 'linie', x1, y1, x2, y2, farbe, staerke, gestrichelt }); },
    qr(x: number, y: number, groesse: number, inhalt: string) { teile.push({ art: 'qr', x, y, groesse, inhalt }); },
    logo(x: number, y: number, hoehe: number) { teile.push({ art: 'logo', x, y, hoehe }); }
  };
}
export type Schreiber = ReturnType<typeof schreiber>;
