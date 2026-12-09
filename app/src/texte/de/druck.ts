// Startnummern und Urkunden drucken (design/screens: DruckStartnummern, Druck; design/AENDERUNGEN.md Nr. 9, 14)

import { APP_NAME, DATEI_NAME } from '../name';
export const druck = {
  zurueck: (wohin: string) => `‹ ${wohin}`,
  zurueckAllgemein: 'Zurück',
  vorherige: 'Vorherige Person',
  naechste: 'Nächste Person',
  vonAnzahl: (n: number, von: number) => `${n} von ${von}`,
  hinweisDrucken: 'Die Seiten sind für A4 hoch gesetzt: am Drucker nichts umstellen. In 100 % drucken, nicht „an Seite anpassen“. Für eine PDF im Druckfenster „Als PDF sichern“ wählen.',
  startnummern: {
    titel: 'Startnummern drucken',
    vorschau: (format: string) => `Startnummer · Vorschau · ${format}`,
    urkunden: '‹ Urkunden',
    keine: 'Noch niemand eingetragen. Startnummern gibt es, sobald Teilnehmer in der Liste stehen.',
    format: 'Format',
    formate: { a5: { name: 'A5 quer', text: '2 pro A4-Blatt' }, a4: { name: 'A4 quer', text: '1 pro Blatt, ohne Schneiden' } },
    qrText: (cm: number) => `QR-Code ${cm} × ${cm} cm, fest für dieses Format. Die hohe Fehlerkorrektur hilft bei Knicken und Falten. Am besten vor dem Rennen einmal testen.`,
    papier: 'Papier-Tipp',
    papierText: 'Mattes Papier ab 160 g/m². Glänzendes Papier spiegelt beim Scannen. Bei Regen: wetterfestes Papier oder mit matter Folie laminieren.',
    alle: (n: number, blatt: number) => `Alle ${n} Startnummern · ${blatt} Blatt A4`,
    eine: (blatt: number) => `1 Startnummer · ${blatt} Blatt A4`,
    nurDiese: 'Nur diese',
    qrTitel: (code: string, cm: number) => `QR-Code ${code}, ${cm} cm`
  },
  urkunden: {
    titel: 'Urkunden drucken',
    vorschau: 'Urkunde · Vorschau',
    nochNicht: 'Urkunden gibt es nach dem Ende des Rennens.',
    keine: 'Es gibt noch keine Zeiten für eine Urkunde.',
    design: 'Design',
    vorlage: APP_NAME,
    vorlageText: 'in der Farbe des Formats · weitere Vorlagen folgen',
    plaetze: 'Großer Platz für Platz 1–3, alle anderen „Finisher“',
    ohnePlaetze: 'Alle bekommen „Finisher“, ohne Platz',
    optionen: 'Auf der Urkunde',
    platzZeigen: { name: 'Platzierung zeigen', text: 'Aus: Alle bekommen „Finisher“ ohne Platz, zum Beispiel für Schulen und Kinderläufe.' },
    zieleinlaufZeigen: { name: 'Zieleinlauf zeigen', text: 'Eine Linie mit allen Zieleinläufen, der eigene hervorgehoben. Ohne fremde Namen.' },
    kinder: (n: number) => (n === 1 ? '1 Kind in der Kids-Wertung' : `${n} Kinder in der Kids-Wertung`),
    alle: (n: number) => (n === 1 ? '1 Urkunde · eine PDF' : `Alle ${n} Urkunden · eine PDF`),
    diese: 'Diese Urkunde',
    teilen: 'Urkunde teilen',
    alleTeilen: 'Alle teilen',
    teilenText: 'Teilen schickt die Urkunde als Bild, „Alle teilen“ alle zusammen als eine PDF.',
    teilenFehler: 'Die Urkunde ließ sich nicht erzeugen. Bitte noch einmal versuchen.',
    dateiEine: `${DATEI_NAME}-urkunde`,
    dateiAlle: `${DATEI_NAME}-urkunden`,
    platzInfo: (n: number) => `Platz ${n}`,
    /* auf der Urkunde */
    fuer: 'Urkunde für',
    startnummer: (nr: string, format: string) => `Startnummer ${nr} · ${format}`,
    /** unter dem Namen, wenn der Name entfernt wurde: Dann steht die Startnummer schon groß darüber */
    nurFormat: (format: string) => format,
    platz: 'Platz',
    gesamtwertung: 'Gesamtwertung',
    kidsWertung: 'Kids-Wertung',
    auchKids: (n: number) => `Kids-Wertung: ${n}. Platz`,
    /** statt des großen Platzes: für alle ab Platz 4 und, ohne Platzierung, für alle */
    finisher: 'Finisher',
    /** ohne Platz in der Wertung (aufgegeben, außer Wertung) */
    dabei: 'Dabei',
    platzVon: (platz: number, von: number) => `Platz ${platz} von ${von}`,
    deineZeit: 'Deine Zeit',
    zieleinlauf: 'Zieleinlauf',
    du: (zeit: string) => `Du · ${zeit}`,
    inMinuten: (min: number) => (min === 1 ? 'In 1 Minute' : `In ${min} Minuten`),
    rundenWort: (n: number) => (n === 1 ? 'Runde' : 'Runden'),
    deineRunden: (n: number) => (n === 1 ? 'Deine Runde' : `Deine ${n} Runden`),
    rundenImLimit: (n: number) => (n === 1 ? '1 Runde im Limit' : `${n} Runden im Limit`),
    /** Pace Up, hinter der ersten Runde statt einer Veränderung */
    start: 'Start',
    limit: (zeit: string) => `Limit ${zeit}`,
    jedeRundeSchneller: 'Jede Runde schneller',
    keineStrafzeit: 'keine Strafzeit',
    praezision: 'Präzisionspreis',
    bisZumSchluss: 'Bis zum Schluss im Rennen',
    werte: {
      runden: 'Runden', wertung: 'Wertung', schnellsteRunde: 'Schnellste Runde', strecke: 'Strecke', pace: 'Pace', minKm: 'min/km',
      schnitt: 'Schnitt', proRunde: 'pro Runde', platz: 'Platz', von: (n: number) => `von ${n}`, rundeNr: (runde: number) => `Runde ${runde}`,
      /** Pace Up: Differenz zwischen erster und letzter vollständiger Runde */
      runde1bis: (n: number) => `Runde 1 → ${n}`, praezisionPlatz: (platz: number) => `Präzision: Platz ${platz}`,
      /* Pace Race: Limit der letzten geschafften Runde */
      letztesLimit: 'Letztes Limit',
      ohneStrafe: 'ohne Strafe', mitStrafe: (zeit: string) => `inkl. +${zeit} Strafe`, ausserWertung: 'außer Wertung'
    }
  }
} as const;
