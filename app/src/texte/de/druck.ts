// Startnummern und Urkunden drucken (design/screens: DruckStartnummern, Druck; design/AENDERUNGEN.md Nr. 9, 14)

export const druck = {
  zurueck: '‹ Zurück',
  vorherige: 'Vorherige Person',
  naechste: 'Nächste Person',
  vonAnzahl: (n: number, von: number) => `${n} von ${von}`,
  hinweisDrucken: 'Im Druckfenster „Als PDF sichern“ wählen, um eine PDF zu erhalten.',
  startnummern: {
    titel: 'Startnummern drucken',
    vorschau: (format: string) => `Startnummer · Vorschau · ${format}`,
    urkunden: '‹ Urkunden',
    keine: 'Noch niemand eingetragen. Startnummern gibt es, sobald Teilnehmer in der Liste stehen.',
    format: 'Format',
    formate: { a5: { name: 'A5 quer', text: '2 pro A4' }, a6: { name: 'A6', text: 'für Kinder' }, a4: { name: 'A4', text: '1 pro Blatt' } },
    qr: 'QR-Code',
    groessen: { 4: { name: '4 cm', text: 'kompakt' }, 5: { name: '5 cm', text: 'empfohlen' }, 6: { name: '6 cm', text: 'nur A4' } },
    qrText: (cm: number) => `Mit ${cm} cm lässt sich der Code in der Regel auch aus etwas Abstand gut scannen. Die hohe Fehlerkorrektur hilft bei Knicken und Falten. Am besten vor dem Rennen einmal testen.`,
    papier: 'Papier-Tipp',
    papierText: 'Mattes Papier ab 160 g/m². Glänzendes Papier spiegelt beim Scannen. Bei Regen: wetterfestes Papier oder mit matter Folie laminieren.',
    alle: (n: number, blatt: number) => `Alle ${n} Startnummern · ${blatt} Blatt A4`,
    eine: (blatt: number) => `1 Startnummer · ${blatt} Blatt A4`,
    nurDiese: 'Nur diese',
    code: (code: string, cm: number) => `${code} · ${cm} × ${cm} cm`,
    qrTitel: (code: string, cm: number) => `QR-Code ${code}, ${cm} cm`,
    imZiel: 'Im Ziel scannen',
    ohneCode: 'ohne QR-Code'
  },
  urkunden: {
    titel: 'Urkunden drucken',
    vorschau: 'Urkunde · Vorschau',
    nochNicht: 'Urkunden gibt es nach dem Ende des Rennens.',
    keine: 'Es gibt noch keine Zeiten für eine Urkunde.',
    design: 'Design',
    vorlage: 'LAPS',
    vorlageText: 'in der Farbe des Formats · weitere Vorlagen folgen',
    plaetze: 'Platzierungen nur für Platz 1–3',
    kinder: (n: number) => (n === 1 ? '1 Kind in der Kids-Wertung' : `${n} Kinder in der Kids-Wertung`),
    alle: (n: number) => (n === 1 ? '1 Urkunde · eine PDF' : `Alle ${n} Urkunden · eine PDF`),
    diese: 'Diese Urkunde',
    naechstes: 'Fürs nächste Rennen',
    startnummern: 'Startnummern',
    startnummernText: 'A5 · QR 5 cm',
    platzInfo: (n: number) => `Platz ${n}`,
    /* auf der Urkunde */
    urkunde: 'Urkunde',
    fuer: 'Urkunde für',
    startnummer: (nr: string, format: string) => `Startnummer ${nr} · ${format}`,
    platz: 'Platz',
    gesamtwertung: 'Gesamtwertung',
    kidsWertung: 'Kids-Wertung',
    auchKids: (n: number) => `Kids-Wertung: ${n}. Platz`,
    praezision: 'Präzisionspreis',
    deineRunden: (n: number) => (n === 1 ? 'Deine Runde' : `Deine ${n} Runden`),
    schnellste: 'schnellste Runde',
    werte: {
      runden: 'Runden', gesamtzeit: 'Gesamtzeit', wertung: 'Wertung', schnellsteRunde: 'Schnellste Runde', strecke: 'Strecke', zielzeit: 'Zielzeit', pace: 'Pace', laufzeit: 'Laufzeit',
      proKm: (pace: string) => `${pace} min/km`, rundePace: (runde: number, pace: string) => (pace ? `Runde ${runde} · ${pace} min/km` : `Runde ${runde}`),
      ohneStrafe: 'ohne Strafe', mitStrafe: (zeit: string) => `inkl. +${zeit} Strafe`, minuten: (min: number) => `${min} Minuten`, ausserWertung: 'außer Wertung'
    }
  }
} as const;
