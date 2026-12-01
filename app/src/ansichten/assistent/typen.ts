import type { EventDaten } from '../../daten';

/** Was jeder Schritt des Assistenten bekommt: die Daten des Events und eine Funktion, die sie nach dem Speichern neu lädt. */
export interface SchrittProps {
  daten: EventDaten;
  neuLaden: () => Promise<void>;
}
