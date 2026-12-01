import type { OfflineStand } from '../app/offline';

/** Platzhalter – wird durch den Screen nach design/screens ersetzt. */
export function ErsterStart(_p: { offline: OfflineStand; onSicherungLaden: () => void; onProberennen?: () => void }) {
  return <main className="seite schmal"><h1 className="t-titel">LAPS</h1></main>;
}
