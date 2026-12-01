/*
  Das Rennen eines Events für die Rennansichten: Stand und Wertung (immer aus dem Protokoll berechnet),
  Eingaben (werden sofort gespeichert) und eine Uhr für die Anzeige.
  Zeiten entstehen aus Zeitpunkten: Die Uhr sorgt nur dafür, dass die Anzeige mitläuft.
*/
import { useCallback, useEffect, useMemo, useState } from 'react';
import { alsRennen, optionenVon } from '../daten';
import type { EventDaten, Optionen } from '../daten';
import { status, wertung, zustand } from '../rennlogik';
import type { Ausgang, ErfassungsStand, Kommando, Rennen, Status, Wertung, Zustand } from '../rennlogik';
import { useApp } from './kontext';

/** Ein Kommando ohne Zeitpunkt: Der Zeitpunkt ist der Moment der Eingabe, wenn nichts anderes angegeben ist. */
export type Eingabe = Kommando extends infer K ? (K extends Kommando ? Omit<K, 'zeit'> & { zeit?: number } : never) : never;

export interface RennenSicht {
  id: string;
  daten: EventDaten;
  rennen: Rennen;
  z: Zustand;
  st: Status & { offen: ErfassungsStand[] };
  W: Wertung;
  optionen: Optionen;
  /** Eingabe ausführen und speichern; danach ist die Sicht aktuell. */
  eingabe: (e: Eingabe) => Promise<Ausgang>;
  neuLaden: () => Promise<void>;
}

export function useRennenSicht(daten: EventDaten, neuLaden: () => Promise<void>): RennenSicht {
  const { speicher } = useApp();
  const id = daten.event.id;
  const rennen = useMemo(() => alsRennen(daten), [daten]);
  const eingabe = useCallback(async (e: Eingabe): Promise<Ausgang> => {
    const a = await speicher.eingabe(id, { ...e, zeit: e.zeit ?? Date.now() } as Kommando);
    await neuLaden();
    return a;
  }, [speicher, id, neuLaden]);
  return useMemo(() => ({
    id, daten, rennen, z: zustand(rennen), st: status(rennen), W: wertung(rennen), optionen: optionenVon(daten.lauf), eingabe, neuLaden
  }), [id, daten, rennen, eingabe, neuLaden]);
}

/** Die aktuelle Zeit für laufende Anzeigen, etwa fünfmal pro Sekunde aufgefrischt. Ohne „aktiv“ steht sie still. */
export function useUhr(aktiv: boolean): number {
  const [jetzt, setJetzt] = useState(() => Date.now());
  useEffect(() => {
    if (!aktiv) return;
    setJetzt(Date.now());
    const takt = setInterval(() => setJetzt(Date.now()), 200);
    return () => clearInterval(takt);
  }, [aktiv]);
  return jetzt;
}

/** Uhrzeit „19:30:41“ für einen Zeitpunkt. */
export function uhrzeit(zeitpunkt: number): string {
  const d = new Date(zeitpunkt);
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':');
}
