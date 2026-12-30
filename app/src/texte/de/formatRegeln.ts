// „So funktioniert’s“: die ganze Anleitung eines Formats in wenigen kurzen Abschnitten (design/screens/Assistent,
// design/AENDERUNGEN.md „Rückmeldungen nach Teilpaket 2.3“). Eine Quelle für alle Stellen: Formatkachel,
// „Strecke & Regeln“ und „Regeln zeigen“ in „Rennen bereit“.
import type { FormatId } from '../../rennlogik';

interface Anleitung { kurz: string; abschnitte: readonly { titel: string; text: string }[] }

export const formatRegeln = {
  marke: 'So funktioniert’s',
  knopf: 'Regeln',
  knopfZu: (format: string) => `Regeln zu ${format}`,
  schliessen: 'Schließen',
  spaeter: 'Dieselbe Anleitung findest du später unter „Regeln zeigen“.',
  waehlen: 'Dieses Format wählen',
  formate: {
    'pace-up': {
      kurz: 'Jeder läuft gegen die eigene Vorrunde: Jede Runde muss schneller sein als die davor. Ausscheiden kann niemand, alle kommen gemeinsam ins Ziel.',
      abschnitte: [
        { titel: 'Ablauf', text: 'Alle starten jede Runde gemeinsam. Zwischen den Runden ist Pause, die nächste Runde startest du von Hand.' },
        { titel: 'Strafzeit', text: 'Wer eine Runde nicht schneller läuft als die eigene davor, bekommt Strafzeit: die langsamste Zeit der Runde minus die eigene. Kinder und Erwachsene werden getrennt verglichen.' },
        { titel: 'Wertung', text: 'Alle Rundenzeiten plus Strafzeiten. Die kleinste Gesamtzeit gewinnt. Wer langsam anfängt und sich steigert, hat echte Chancen.' },
        // immer dabei, ohne Schalter (design/AENDERUNGEN.md „Pace Up: Präzisionspreis immer dabei“)
        { titel: 'Präzisionspreis', text: 'Eine zweite Wertung neben dem Sieg: Wer jede Runde schneller wird und sich das Rennen dabei am gleichmäßigsten einteilt, gewinnt den Präzisionspreis. Strafzeiten spielen dafür keine Rolle.' },
        { titel: 'Gut für', text: 'Gemischte Gruppen: Weil jeder gegen sich selbst läuft, hat auch die langsamste Person echte Siegchancen.' },
        { titel: 'Nicht verwechseln mit', text: 'Pace Race. Dort gilt ein gemeinsames Limit, und wer es nicht schafft, scheidet aus. Bei Pace Up kostet eine langsame Runde nur Zeit.' }
      ]
    },
    klassisch: {
      kurz: 'Ein gemeinsamer Start, und wer zuerst im Ziel ist, gewinnt. Drei Arten, wie gewertet wird:',
      abschnitte: [
        { titel: 'Strecke', text: 'Eine Distanz von Start bis Ziel, zum Beispiel 100 m oder 5 km. Jede Person wird im Ziel einmal erfasst.' },
        { titel: 'Feste Rundenzahl', text: 'Alle laufen dieselbe Zahl an Runden. Jede Runde wird erfasst, die kleinste Gesamtzeit gewinnt.' },
        { titel: 'Feste Zeit', text: 'Alle laufen zum Beispiel 30 Minuten. Die meisten Runden gewinnen; bei Gleichstand, wer die letzte Runde früher beendet hat.' },
        { titel: 'Gut für', text: 'Vereinslauf, Sportfest, Sprint, Bestzeit-Abend.' }
      ]
    },
    'last-one-standing': {
      kurz: 'Alle laufen im festen Takt eine Runde nach der anderen. Wer zu spät zurück ist, scheidet aus.',
      abschnitte: [
        { titel: 'Ablauf', text: 'Zum Beispiel alle 10 Minuten startet eine neue Runde. Wer vorher zurück ist, hat Pause bis zum nächsten Start.' },
        { titel: 'Ausscheiden', text: 'Wer beim nächsten Start nicht im Ziel ist oder aufgibt, ist raus. Seine gelaufenen Runden zählen.' },
        { titel: 'Wertung', text: 'Wer als Letzte oder Letzter übrig bleibt, gewinnt. Dahinter zählt nur die Zahl der Runden; gleiche Rundenzahl ist derselbe Platz.' },
        { titel: 'Gut für', text: 'Fitte Gruppen, die sich messen wollen, ohne dass das Tempo entscheidet.' }
      ]
    },
    // design/screens/Assistent, RULES.pacerace (Teilpaket 2.8)
    'pace-race': {
      kurz: 'Alle laufen gegen dasselbe Zeitlimit, und das wird jede Runde kürzer. Wer es nicht schafft, scheidet aus, bis nur noch eine Person übrig ist.',
      abschnitte: [
        { titel: 'Ablauf', text: 'Alle starten jede Runde gemeinsam. Wer im Limit zurück ist, hat Pause, bis du die nächste Runde startest.' },
        { titel: 'Limit', text: 'Du legst das Limit für Runde 1 fest und um wie viel es jede Runde kürzer wird, zum Beispiel 8:00 und dann jede Runde 30 Sekunden weniger.' },
        { titel: 'Ausscheiden', text: 'Wer beim Zielschluss nicht zurück ist oder aufgibt, ist raus. Die geschafften Runden zählen.' },
        { titel: 'Wertung', text: 'Wer als Letzte oder Letzter übrig bleibt, gewinnt. Dahinter zählt die Zahl der Runden; gleiche Rundenzahl ist derselbe Platz.' },
        { titel: 'Gut für', text: 'Gruppen mit ähnlichem Tempo: Das Limit gilt für alle, deshalb sollten die Tempos nicht zu weit auseinanderliegen. Gemütlicher Beginn, spannendes Ende.' },
        { titel: 'Nicht verwechseln mit', text: 'Pace Up. Dort läuft jeder gegen die eigene Vorrunde, eine langsame Runde kostet nur Strafzeit, und alle bleiben bis zum Schluss dabei.' }
      ]
    },
    // design/screens/Assistent, RULES.schaetz; Regeln: design/AENDERUNGEN.md („Schätzlauf: Regeln und Screens“)
    schaetzlauf: {
      kurz: 'Alle schätzen vorher ihre Zeit und laufen ohne Uhr. Wer seiner Schätzung am nächsten kommt, gewinnt.',
      abschnitte: [
        { titel: 'Ablauf', text: 'Jede Person gibt vor dem Start ihre Prognose ab. Während des Laufs ist die Zeit verdeckt.' },
        { titel: 'Wertung', text: 'Es zählt der Abstand zur eigenen Prognose, egal ob zu schnell oder zu langsam. Wer ohne Prognose läuft, bekommt eine Zeit, aber keinen Platz.' },
        { titel: 'Auflösung', text: 'Nach dem Lauf deckst du die Plätze einzeln auf, von hinten nach vorn. Die schnellste Zeit bekommt eine eigene Auszeichnung.' },
        { titel: 'Variante', text: 'Statt eigener Prognosen eine gemeinsame Zielzeit für alle („Punktlandung“).' },
        { titel: 'Gut für', text: 'Familien, Schulklassen und alle Tempos: Gefühl schlägt Geschwindigkeit.' }
      ]
    },
    // design/screens/Assistent, RULES.spende; Regeln: design/AENDERUNGEN.md („Spendenlauf: Regeln und Screens“)
    spendenlauf: {
      kurz: 'Alle sammeln Runden für einen guten Zweck. Sponsoren zahlen pro Runde oder einen festen Betrag.',
      abschnitte: [
        { titel: 'Ablauf', text: 'Start, dann laufen bis zum Schlusssignal oder bis du beendest. Jede Erfassung zählt eine Runde, Pausen sind jederzeit möglich.' },
        { titel: 'Sponsoren', text: 'Pro Person beliebig viele, je mit Betrag pro Runde oder Festbetrag und auf Wunsch einem Höchstbetrag. Eintragen kannst du sie vor, während oder nach dem Lauf.' },
        { titel: 'Ergebnis', text: 'Es gibt keine Plätze. Am Ende steht die gemeinsame Summe, dazu die Abrechnung je Person und eine Dankes-Urkunde.' },
        { titel: 'Beträge', text: 'Was eine einzelne Person erlaufen hat, steht nur in der Sponsorenliste und auf der Abrechnung, nicht im Leaderboard.' },
        { titel: 'Gut für', text: 'Schulen, Vereine und Firmen, die für einen guten Zweck laufen.' }
      ]
    },
    // design/paket3/freie-zeitmessung (Vorlage „anlegen“: „Ohne Wertung · eine Uhr für alle“)
    stoppuhr: {
      kurz: 'Eine Uhr für alle, ohne Wertung. Jeder Tipp hält für die Person eine Zeit fest.',
      abschnitte: [
        { titel: 'Ablauf', text: 'Start, dann für jede Runde, Bahn oder Zeit die Person antippen, ihre Nummer eingeben oder scannen. Die erste Zeit zählt ab dem Start, jede weitere ab der vorigen.' },
        { titel: 'Neuer Durchgang', text: 'Die Uhr beginnt bei null, das Event bleibt dasselbe. Alle Zeiten zählen weiter für Anzahl, Bestzeit und Durchschnitt.' },
        { titel: 'Übersicht', text: 'Es gibt keine Plätze und keine Siegerehrung. Für jede Person stehen Anzahl, Bestzeit, Durchschnitt und letzte Zeit da, auf Wunsch je Durchgang.' },
        { titel: 'Am Ende', text: 'Du beendest von Hand. Alle Zeiten lassen sich als Excel-Datei sichern.' },
        { titel: 'Gut für', text: 'Training im Verein, im Lauftreff oder in der Schule: Laufen, Rad, Ski oder Schwimmen.' }
      ]
    }
  } satisfies Record<FormatId, Anleitung>
} as const;
