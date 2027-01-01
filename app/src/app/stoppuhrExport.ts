/*
  Stoppuhr: die Excel-Datei mit zwei Blättern (Teilpaket 3.5).
  „Übersicht“: je Person Anzahl, Beste, Durchschnitt, Letzte und Summe, bei mehreren Durchgängen zusätzlich je Durchgang.
  „Alle Zeiten“: jede Zeit in einer Zeile, mit Durchgang und Nummer. Zeiten stehen als Text wie in der App („1:38“),
  auf dem zweiten Blatt daneben in Sekunden – damit lässt sich weiterrechnen.
  Einzeln gestartet (Teilpaket 3.5b): keine Durchgänge; statt der Uhr im Durchgang steht die Uhrzeit des Stopps.
*/
import { aufloesungVon, fmtLimit, fmtPace, fmtZeit, stoppuhrEinzeln, stoppuhrUebersicht } from '../rennlogik';
import { t } from '../texte/de';
import { eventDateiName, speichereBlob } from './datei';
import { leseDatum } from './datum';
import { uhrzeit } from './useRennen';
import type { RennenSicht } from './useRennen';
import { laengeText } from './zahl';
import { XLSX_TYP, xlsxMappe } from './xlsx';
import type { Blatt, Zellwert } from './xlsx';

const x = t.stoppuhr.export;
const datumKurz = (iso: string): string => { const d = leseDatum(iso); return d ? d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : ''; };

export function stoppuhrBlaetter(s: RennenSicht): Blatt[] {
  const regeln = s.rennen.regeln, event = s.daten.event;
  const einheit = regeln.einheit ?? 'runden';
  const km = regeln.rundenKm;
  const durchgaenge = s.st.durchgaenge?.length ?? 0;
  const einzeln = stoppuhrEinzeln(regeln);
  const nummer = (startnummer: string): Zellwert => (/^[1-9]\d{0,8}$/.test(startnummer) ? Number(startnummer) : startnummer);
  // Zeiten in der Auflösung des Events: in Zehntel-Events „0:12,3“, die Spalte „Sekunden“ dann mit einer Nachkommastelle
  const a = aufloesungVon(regeln);
  const zeit = (sek: number | null): Zellwert => (sek === null ? '' : fmtLimit(sek, a));
  const kopf: Zellwert[][] = [
    [event.name],
    [`${t.formate.stoppuhr.name} · ${t.stoppuhr.strecke(einheit, km > 0 ? laengeText(km) : '')}${einzeln ? ' · ' + t.stoppuhr.rennen.einzeln.kopf : ''} · ${t.stoppuhr.ohneWertung}`],
    [[datumKurz(event.datum), event.ort.trim()].filter(Boolean).join(' · ')],
    []
  ];
  const mehrere = t.stoppuhr.mehrere(einheit);

  /* Blatt 1: Übersicht */
  const alle = stoppuhrUebersicht(s.W, null, 'nummer', a);
  const je = durchgaenge > 1 ? Array.from({ length: durchgaenge }, (_, d) => new Map(stoppuhrUebersicht(s.W, d, 'nummer', a).map(z => [z.teilnehmer.id, z]))) : [];
  const uebersicht: Zellwert[][] = [
    ...kopf,
    [x.nr, x.name, mehrere, x.beste, x.schnitt, x.letzte, x.summe, ...(km > 0 ? [x.distanz, x.tempo] : []),
      ...je.flatMap((_, d) => [x.jeDurchgang(d + 1, mehrere), x.jeDurchgang(d + 1, x.beste), x.jeDurchgang(d + 1, x.schnitt)])],
    ...alle.map(z => [
      nummer(z.teilnehmer.startnummer), z.teilnehmer.name, z.anzahl, zeit(z.beste), zeit(z.schnitt), zeit(z.letzte), z.anzahl ? fmtZeit(z.summe, a) : '',
      ...(km > 0 ? [Math.round(z.anzahl * km * 1000) / 1000, z.beste === null ? '' : fmtPace(z.beste, km)] : []),
      ...je.flatMap(m => { const d = m.get(z.teilnehmer.id); return [d?.anzahl ?? 0, zeit(d?.beste ?? null), zeit(d?.schnitt ?? null)]; })
    ])
  ];

  /* Blatt 2: alle Zeiten, je Person in der Reihenfolge der Erfassung */
  const zeiten: Zellwert[][] = [
    ...kopf,
    [x.nr, x.name, ...(einzeln ? [] : [x.durchgang]), t.stoppuhr.eine(einheit), x.zeit, x.sekunden, ...(km > 0 ? [x.tempoZeit] : []), einzeln ? x.gestoppt : x.uhr]
  ];
  for (const z of alle) {
    const zeile = s.W.zeilen.find(r => r.teilnehmer.id === z.teilnehmer.id);
    const zaehler = new Map<number, number>();
    for (const ab of zeile?.abschnitte ?? []) {
      if (!ab || ab.sek === undefined) continue;
      const d = ab.durchgang ?? 0;
      const n = (zaehler.get(d) ?? 0) + 1;
      zaehler.set(d, n);
      zeiten.push([
        nummer(z.teilnehmer.startnummer), z.teilnehmer.name, ...(einzeln ? [] : [d + 1]), n, fmtLimit(ab.sek, a), ab.sek, ...(km > 0 ? [fmtPace(ab.sek, km)] : []),
        einzeln ? (ab.um !== undefined ? uhrzeit(ab.um) : '') : ab.kumuliert !== undefined ? fmtZeit(ab.kumuliert, a) : ''
      ]);
    }
  }
  return [
    { zeilen: uebersicht, blatt: x.uebersicht, kopfzeile: kopf.length },
    { zeilen: zeiten, blatt: x.alleZeiten, kopfzeile: kopf.length }
  ];
}

/** Die Excel-Datei speichern bzw. teilen (Event-Einstellungen, „Daten“, und nach dem Beenden in der Übersicht). */
export async function speichereStoppuhrExcel(s: RennenSicht): Promise<void> {
  const event = s.daten.event;
  await speichereBlob(eventDateiName(event.name, event.datum, 'xlsx', x.uebersicht), new Blob([xlsxMappe(stoppuhrBlaetter(s))], { type: XLSX_TYP }));
}
