// Lädt die Daten eines Events und hält sie nach jeder Änderung aktuell.
import { useCallback, useEffect, useState } from 'react';
import type { EventDaten } from '../daten';
import { useApp } from './kontext';

export type EventStand =
  | { art: 'laedt' }
  | { art: 'fehlt' }
  /** Die gespeicherten Daten passen nicht zusammen; sie bleiben unangetastet. */
  | { art: 'nicht-lesbar'; roh: unknown }
  | { art: 'da'; daten: EventDaten };

export function useEvent(id: string): { stand: EventStand; neuLaden: () => Promise<void> } {
  const { speicher } = useApp();
  const [stand, setStand] = useState<EventStand>({ art: 'laedt' });
  const neuLaden = useCallback(async () => {
    try {
      const g = await speicher.laden(id);
      setStand(g.ok ? { art: 'da', daten: g.daten } : { art: 'nicht-lesbar', roh: g.roh });
    } catch { setStand({ art: 'fehlt' }); }
  }, [speicher, id]);
  useEffect(() => { void neuLaden(); }, [neuLaden]);
  return { stand, neuLaden };
}
