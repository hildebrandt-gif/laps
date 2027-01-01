/*
  Ergebnisliste – Aufbau wie in App 2.1 (docs/rennlogik-2.1.md, Abschnitt 6; dieselben Tests laufen
  gegen beide Apps): eine Zeile je Person in der Reihenfolge des Leaderboards, Semikolon, Windows-Zeilenenden,
  Startzeichen für Excel. Pace Up mit Strafen und Präzisionswertung; die anderen Formate mit dem Formatnamen in der
  ersten Zeile, Startnummer, geschafften Runden und schnellster Runde. „Kind“ steht in keinem Export.
  Die Plätze kommen aus derselben Wertung wie das Leaderboard – einschließlich der Gleichstands-Auswahl des Events.
  Neu gegenüber 2.1: „Nicht angetreten“ in der Spalte Platz.
  Die App speichert die Liste als Excel-Datei (`app/src/app/xlsx.ts`, design/AENDERUNGEN.md „Ergebnis exportieren“):
  Plätze, Runden und Startnummern als Zahlen, Zeiten als Text im angezeigten Format. Die CSV-Fassung bleibt für die
  gemeinsamen Tests mit App 2.1.
  Pace Race und Last One Standing: Die Excel-Datei hat keine Spalte „Gesamtzeit“ – gewertet wird nur nach Rundenzahl
  (Entscheidung vom 05.12.2026). Die CSV-Fassung behält sie, damit sie wie in 2.1 aufgebaut bleibt.
*/
import { praezision } from './formate/paceUp';
import { mitDurchfahrten } from './gemeinsam';
import { teilwertung, wertung, zustand } from './rennen';
import type { Rennen } from './rennen';
import type { Teilnehmer } from './typen';
import { aufloesungVon, fmtLimit, fmtPace, fmtZeit } from './zeit';

export type ErgebnisZelle = string | number;

/** Startnummer als Zahl, wenn sie eine ist (ohne führende Null), sonst als Text. */
const nummer = (startnummer: string): ErgebnisZelle => (/^[1-9]\d{0,8}$/.test(startnummer) ? Number(startnummer) : startnummer);

/**
 * Zusätzliche Spalten der Excel-Datei für Events mit Wertungsgruppen (Teilpaket 3.2): Angaben zur Person direkt
 * hinter dem Namen (z. B. Geschlecht, Wertungsgruppe) und am Ende je Wertung der Platz darin („Platz Damen“).
 */
export interface ExportZusatz {
  spalten: { titel: string; wert: (p: Teilnehmer) => string }[];
  wertungen: { name: string; auswahl: (p: Teilnehmer) => boolean }[];
}

/**
 * Die Ergebnisliste als Zeilen × Zellen (ohne Dateiformat): Zahlen bleiben Zahlen, alles andere ist Text.
 * formatName: Name des Formats in der ersten Zeile, z. B. „Classic Race“.
 * wie21: Aufbau genau wie in App 2.1 – bei Pace Race und Last One Standing mit der Spalte „Gesamtzeit“.
 */
export function ergebnisTabelle(rennen: Rennen, formatName: string, wie21 = false, zusatz?: ExportZusatz): ErgebnisZelle[][] {
  const zeilen = grundTabelle(rennen, formatName, wie21);
  if (!zusatz || (!zusatz.spalten.length && !zusatz.wertungen.length)) return zeilen;
  // Die Zeilen stehen in der Reihenfolge der Wertung; die Kopfzeile ist die mit „Platz“ vorn.
  const W = wertung(rennen);
  const kopf = zeilen.findIndex(z => z[0] === 'Platz');
  const plaetze = zusatz.wertungen.map(w => new Map(teilwertung(W, w.auswahl).map(z => [z.teilnehmer.id, z.platz])));
  return zeilen.map((zeile, i) => {
    if (i < kopf) return zeile;
    const person = W.zeilen[i - kopf - 1]?.teilnehmer;
    const mitte = i === kopf ? zusatz.spalten.map(x => x.titel) : zusatz.spalten.map(x => (person ? x.wert(person) : ''));
    const ende = i === kopf ? zusatz.wertungen.map(w => `Platz ${w.name}`) : plaetze.map(m => (person ? m.get(person.id) ?? '' : ''));
    return [...zeile.slice(0, 2), ...mitte, ...zeile.slice(2), ...ende];
  });
}

function grundTabelle(rennen: Rennen, formatName: string, wie21: boolean): ErgebnisZelle[][] {
  const { regeln } = rennen;
  const km = regeln.rundenKm;
  const W = wertung(rennen);
  const paceUp = regeln.format === 'pace-up';
  const gezeigt = Math.max(0, ...W.zeilen.map(z => z.abschnitte.length));
  // feste Rundenzahl: alle Runden als Spalten; feste Zeit und Formate ohne feste Rundenzahl: so viele, wie es gab
  const festeRunden = paceUp || (mitDurchfahrten(regeln.format) && regeln.wertungsart !== 'zeit');
  const L = festeRunden ? Math.max(regeln.runden, 0) : gezeigt;
  const rundenKopf = Array.from({ length: L }, (_, i) => [`Runde ${i + 1} Zeit`, `Runde ${i + 1} Pace`]).flat();

  if (paceUp) {
    const P = new Map(praezision(zustand(rennen), { regeln, teilnehmer: rennen.teilnehmer }, W).liste.map(e => [e.zeile.teilnehmer.id, e]));
    const zeilen: ErgebnisZelle[][] = [['Platz', 'Name', ...rundenKopf, 'Strafen', 'Gesamtzeit', 'Präzision Platz', 'Präzision Verstöße', 'Präzision Differenz R1–letzte Runde']];
    for (const z of W.zeilen) {
      const platz = z.status === 'nicht-angetreten' ? 'Nicht angetreten' : z.status === 'raus' ? 'Fertig' : z.status === 'ausser-wertung' ? 'a. W.' : z.platz ?? '';
      const zeile: (string | number)[] = [platz, z.teilnehmer.name];
      let summe = 0;
      for (let i = 0; i < L; i++) {
        const a = z.abschnitte[i];
        if (a?.sek != null) { zeile.push(fmtZeit(a.sek), fmtPace(a.sek, km)); summe += a.sek; }
        else zeile.push(a?.zustand === 'pause' ? 'Pause' : a?.zustand === 'gestoppt' ? 'Fertig' : '', '');
      }
      zeile.push(fmtZeit(z.strafen), fmtZeit(z.gesamt ?? summe));
      const p = P.get(z.teilnehmer.id);
      if (p?.dabei) zeile.push(p.platz ?? '', p.verstoesse ?? '', fmtZeit(p.differenz)); else zeile.push('', '', '');
      zeilen.push(zeile);
    }
    return zeilen;
  }

  // Schätzlauf (Teilpaket 3.3): Prognose bzw. Zielzeit, gelaufene Zeit und Abweichung statt der Rundenspalten.
  // Minus = schneller als geschätzt, Plus = langsamer; ohne Prognose „a. W.“ (außer Wertung).
  if (regeln.format === 'schaetzlauf') {
    const gemeinsam = regeln.schaetzung === 'gemeinsam';
    const zeilen: ErgebnisZelle[][] = [[formatName], ['Platz', 'Name', 'Startnummer', gemeinsam ? 'Zielzeit' : 'Prognose', 'Gelaufen', 'Abweichung', ...(km > 0 ? ['Pace'] : [])]];
    for (const z of W.zeilen) {
      const platz = z.platz ?? (z.status === 'nicht-angetreten' ? 'Nicht angetreten' : z.status === 'raus' ? 'Aufgegeben' : z.status === 'ausser-wertung' ? 'a. W.' : '');
      const abweichung = z.abweichung != null && z.platz !== null ? (z.abweichung > 0 ? '+' : z.abweichung < 0 ? '−' : '±') + fmtLimit(Math.abs(z.abweichung)) : '';
      zeilen.push([platz, z.teilnehmer.name, nummer(z.teilnehmer.startnummer), z.prognose != null && z.status !== 'nicht-angetreten' ? fmtLimit(z.prognose) : '',
        z.imZiel ? fmtZeit(z.gesamt) : '', abweichung, ...(km > 0 ? [z.imZiel && z.gesamt ? fmtPace(z.gesamt, km) : ''] : [])]);
    }
    return zeilen;
  }

  const klassisch = mitDurchfahrten(regeln.format);
  // Zeiten in der Auflösung des Events (Zehntel nur beim Classic Race über eine Strecke oder Runden): „00:12,3“
  const a = aufloesungVon(regeln);
  const mitGesamt = klassisch || wie21;
  const kopf = ['Platz', 'Name', 'Startnummer', 'Runden geschafft', ...(klassisch ? [] : ['Ausgeschieden in Runde', 'Grund']), ...rundenKopf, 'Schnellste Runde', ...(mitGesamt ? ['Gesamtzeit'] : [])];
  const zeilen: ErgebnisZelle[][] = [[formatName], kopf];
  for (const z of W.zeilen) {
    const zeile: (string | number)[] = [z.platz ?? (z.status === 'nicht-angetreten' ? 'Nicht angetreten' : z.status === 'raus' ? 'Aufgegeben' : ''), z.teilnehmer.name, nummer(z.teilnehmer.startnummer), z.runden];
    if (!klassisch) zeile.push(z.aus ? z.aus.runde + 1 : '', z.aus ? (z.aus.grund === 'aufgabe' ? 'aufgegeben' : 'Zeitlimit') : '');
    for (let i = 0; i < L; i++) {
      const x = z.abschnitte[i];
      if (x?.sek != null) zeile.push(fmtZeit(x.sek, a) + (x.zustand === 'zu-spaet' ? ' (zu spät)' : ''), km > 0 ? fmtPace(x.sek, km) : '');
      else zeile.push(x?.zustand === 'gestoppt' ? 'aufgegeben' : x?.zustand === 'zu-spaet' ? 'nicht im Ziel' : '', '');
    }
    zeile.push(z.beste != null ? fmtZeit(z.beste, a) : '', ...(mitGesamt ? [z.runden ? fmtZeit(z.gesamt, a) : ''] : []));
    zeilen.push(zeile);
  }
  return zeilen;
}

/** Dieselbe Tabelle, jede Zelle als Text (CSV, Tests gegen App 2.1). */
export const csvZeilen = (rennen: Rennen, formatName: string): string[][] => ergebnisTabelle(rennen, formatName, true).map(zeile => zeile.map(String));

/** Die Datei: Startzeichen für Excel, Semikolon, Windows-Zeilenenden; Zellen mit Semikolon oder Anführungszeichen stehen in Anführungszeichen. */
export function csvText(rennen: Rennen, formatName: string): string {
  const zelle = (v: string) => (/[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v);
  return '﻿' + csvZeilen(rennen, formatName).map(zeile => zeile.map(zelle).join(';')).join('\r\n');
}
