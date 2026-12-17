// Startnummern und Urkunden drucken (design/screens: DruckStartnummern, Druck; design/AENDERUNGEN.md Nr. 9, 14)

import { APP_NAME, DATEI_NAME } from '../name';
import { abweichungWort } from './schaetzlauf';
export const druck = {
  zurueck: (wohin: string) => `‹ ${wohin}`,
  zurueckAllgemein: 'Zurück',
  vorherige: 'Vorherige Person',
  naechste: 'Nächste Person',
  vonAnzahl: (n: number, von: number) => `${n} von ${von}`,
  hinweisDrucken: 'Die Seiten sind für A4 hoch gesetzt: am Drucker nichts umstellen. In 100 % drucken, nicht „an Seite anpassen“. Für eine PDF im Druckfenster „Als PDF sichern“ wählen.',
  /** Browser, die nicht drucken können (eingebettete Browser, teils die App auf dem Home-Bildschirm): stattdessen eine PDF */
  ohneDruck: 'Dieser Browser kann nicht direkt drucken. Du bekommst stattdessen eine PDF zum Teilen. Dort „Drucken“ wählen.',
  hinweisOhneDruck: 'Dieser Browser kann nicht direkt drucken: Die Knöpfe erzeugen eine PDF und öffnen das Teilen-Menü. Dort „Drucken“ wählen. Die Seiten sind fertig für A4 gesetzt.',
  pdfFehler: 'Die PDF ließ sich nicht erzeugen. Bitte noch einmal versuchen.',
  /** das Erzeugen hat länger gedauert, als das Gerät das Teilen-Menü nach einem Tipp öffnet */
  pdfBereit: 'Die PDF ist fertig. Bitte noch einmal tippen, dann öffnet sich das Teilen-Menü.',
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
    qrTitel: (code: string, cm: number) => `QR-Code ${code}, ${cm} cm`,
    dateiEine: `${DATEI_NAME}-startnummer`,
    dateiAlle: `${DATEI_NAME}-startnummern`
  },
  urkunden: {
    titel: 'Urkunden drucken',
    vorschau: 'Urkunde · Vorschau',
    nochNicht: 'Urkunden gibt es nach dem Ende des Rennens.',
    keine: 'Es gibt noch keine Zeiten für eine Urkunde.',
    design: 'Design',
    vorlage: APP_NAME,
    vorlageText: 'in der Farbe des Formats · weitere Vorlagen folgen',
    optionen: 'Auf der Urkunde',
    /** Auswahl mit drei Möglichkeiten (design/AENDERUNGEN.md, „Auswahl Platzierung“) */
    platzierung: {
      name: 'Platzierung',
      wahl: { alle: 'Alle Plätze', podest: 'Nur Platz 1 bis 3', keine: 'Keine' },
      text: {
        alle: 'Platz 1 bis 3 groß, alle anderen „Finisher“ mit ihrem Platz.',
        podest: 'Platz 1 bis 3 groß, alle anderen „Finisher“ ohne Platz.',
        keine: 'Alle bekommen „Finisher“, nirgends ein Platz. Zum Beispiel für Schulen und Kinderläufe.'
      },
      /** Pace Race und Last One Standing: statt „Finisher“ steht groß die Zahl der geschafften Runden */
      textRunden: {
        alle: 'Platz 1 bis 3 groß, alle anderen mit ihrer Rundenzahl und ihrem Platz.',
        podest: 'Platz 1 bis 3 groß, alle anderen mit ihrer Rundenzahl, ohne Platz.',
        keine: 'Alle bekommen groß ihre Rundenzahl, nirgends ein Platz. Zum Beispiel für Schulen und Kinderläufe.'
      }
    },
    zieleinlaufZeigen: { name: 'Zieleinlauf zeigen', text: 'Eine Linie mit allen Zieleinläufen, der eigene hervorgehoben. Ohne fremde Namen.' },
    kinder: (n: number) => (n === 1 ? '1 Kind in der Kids-Wertung' : `${n} Kinder in der Kids-Wertung`),
    /* geöffnet aus Leaderboard oder Siegerehrung mit einer anderen Wertung als „Gesamt“ */
    nurWertung: (name: string) => `Nur die Urkunden der Wertung „${name}“`,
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
    /* Schätzlauf (Teilpaket 3.3, Vorlage design/paket3/schaetzlauf/urkunden) */
    schaetzlauf: {
      wertung: 'Schätzwertung',
      platzVon: (platz: number, von: number) => `Platz ${platz} von ${von} in der Schätzwertung`,
      ohnePrognose: 'ohne Prognose gelaufen',
      neben: 'Neben der eigenen Prognose',
      nebenZielzeit: 'Neben der Zielzeit',
      /** unter der großen Abweichung: „4 Sekunden schneller als geschätzt“ */
      satz: (sek: number, gemeinsam: boolean) => {
        if (sek === 0) return gemeinsam ? 'Punktlandung: genau die Zielzeit' : 'Punktlandung: genau die eigene Prognose';
        const n = Math.abs(sek), wie = sek < 0 ? 'schneller' : 'langsamer';
        return `${abweichungWort(n)} ${wie} als ${gemeinsam ? 'die Zielzeit' : 'geschätzt'}`;
      },
      balken: 'Geschätzt und gelaufen',
      balkenZielzeit: 'Zielzeit und gelaufen',
      prognose: 'Prognose',
      zielzeit: 'Zielzeit',
      gelaufen: 'Gelaufen',
      schnellste: 'Schnellste Zeit',
      schnellsteNeben: 'von allen im Feld',
      ohneUhr: 'ohne Uhr'
    },
    kidsWertung: 'Kids-Wertung',
    auchKids: (n: number) => `Kids-Wertung: ${n}. Platz`,
    /* Urkunde: Name einer Wertung im großen Platz-Block und in der Zeile „Damen-Wertung: 2. Platz“ (Teilpaket 3.2) */
    wertungen: { damen: 'Damen-Wertung', herren: 'Herren-Wertung', divers: 'Wertung Divers', gruppe: (name: string) => `Wertung ${name}` },
    auch: (wertung: string, n: number) => `${wertung}: ${n}. Platz`,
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
      /* Last One Standing: fester Startabstand */
      startabstand: 'Startabstand',
      /* Pace Race und Last One Standing: klein unter der geschafften Strecke, wenn die Rundenzahl nicht groß im Block steht */
      rundenZahl: (n: number) => (n === 1 ? '1 Runde' : `${n} Runden`),
      ohneStrafe: 'ohne Strafe', mitStrafe: (zeit: string) => `inkl. +${zeit} Strafe`, ausserWertung: 'außer Wertung'
    }
  }
} as const;
