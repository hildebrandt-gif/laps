/*
  Schätzlauf
  ----------
  Kein Format aus App 2.1. Regeln: design/AENDERUNGEN.md („Schätzlauf: Regeln und Screens“) und docs/05.

  Gemessen wird wie im Classic Race über eine Strecke: ein gemeinsamer Start, ein Zieleinlauf. Gewertet wird nicht
  die Zeit, sondern die Abweichung zwischen Prognose und gelaufener Zeit:
    – Abweichung = gelaufene Zeit − Prognose, in der Wertungsauflösung (ganze Sekunden). Minus heißt schneller als geschätzt.
    – Für den Platz zählt der Betrag: −0:04 und +0:04 sind gleich gut und ergeben denselben Platz.
    – Wer keine Prognose hat, läuft außer Wertung: mit Zeit, ohne Platz.
    – Die schnellste Zeit ist eine Auszeichnung, kein Platz (siehe app/ergebnis.ts).
  Zwei Arten: jede Person schätzt ihre eigene Zeit, oder alle laufen auf dieselbe Zielzeit.
*/
import { nachStartnummer, prognoseVon } from '../gemeinsam';
import type { Format, Kontext, Wertung, Zeile, Zustand } from '../typen';
import { klassisch } from './klassisch';

function wertung(z: Zustand, k: Kontext): Wertung {
  const roh = klassisch.wertung(z, k);
  const zeilen: Zeile[] = roh.zeilen.map(r => {
    const prognose = prognoseVon(z, k.regeln, r.teilnehmer);
    const abweichung = r.imZiel && prognose !== null ? r.gesamt! - prognose : null;
    const status = r.status === 'gewertet' && prognose === null ? 'ausser-wertung' : r.status;
    return { ...r, status, prognose, abweichung, platz: null, rueckstand: 0 };
  });
  const betrag = (r: Zeile) => Math.abs(r.abweichung!);
  const gewertete = zeilen.filter(r => r.status === 'gewertet' && r.abweichung !== null);
  for (const r of gewertete) r.platz = 1 + gewertete.filter(o => betrag(o) < betrag(r)).length;
  // Reihenfolge: die Gewerteten nach ihrem Platz · wer mit Prognose noch unterwegs ist · außer Wertung (im Ziel nach
  // Zeit, dann unterwegs) · aufgegeben
  const stufe = (r: Zeile) => (r.platz !== null ? 0 : r.status === 'gewertet' ? 1 : r.status === 'ausser-wertung' ? (r.imZiel ? 2 : 3) : 4);
  zeilen.sort((a, b) => (stufe(a) - stufe(b)) || ((a.platz ?? 0) - (b.platz ?? 0))
    || (stufe(a) === 2 ? a.gesamt! - b.gesamt! : 0) || nachStartnummer(a.teilnehmer, b.teilnehmer));
  return { ...roh, zeilen };
}

export const schaetzlauf: Format = {
  ...klassisch,
  wertung,

  // Ein neuer Start beginnt ohne Korrekturen: Vor dem Start gilt wieder, was an den Personen eingetragen ist.
  // Gemeint ist der Start des Rennens – nicht der einer weiteren Welle oder Person (Wellenstart, Einzelstart).
  starten(z, k, zeit, limit, ziel) {
    const erster = z.start === null;
    const r = klassisch.starten(z, k, zeit, limit, ziel);
    if (r.ok && erster) { delete z.prognosen; delete z.zielzeit; }
    return r;
  },
  startZurueck(z, k, ziel) {
    const r = klassisch.startZurueck(z, k, ziel);
    if (r.ok && z.start === null) { delete z.prognosen; delete z.zielzeit; }
    return r;
  }
};
