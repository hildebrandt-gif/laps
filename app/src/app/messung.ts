/*
  Reichweitenmessung (design/AENDERUNGEN.md, „Reichweitenmessung (Teilpaket 2.19)“; Datenschutzerklärung, Nr. 5):
  Vercel Web Analytics, ohne Cookies und ohne Speicher auf dem Gerät. Gezählt wird der Aufruf der App und genau drei
  Zählpunkte – „Proberennen gestartet“, „Event angelegt“, „Rennen beendet“ –, jeweils nur mit dem Wettkampfformat.
  Namen, Titel, Zeiten, Teilnehmerzahlen und Kennungen werden nie übertragen, auch nicht in der Adresse.

  Die Regeln, die hier an einer Stelle stehen:
  - Nur die veröffentlichte Fassung misst. In Vorschau, Entwicklung und Tests lädt und sendet die App nichts.
  - Ohne Netz wird nichts gesendet, nichts gesammelt und nichts nachgereicht.
  - Die Messung darf nie etwas verzögern oder stören: kein Warten, kein Fehlerhinweis; schlägt sie fehl, passiert nichts.
  Das Mess-Skript kommt von der eigenen Adresse und sendet nur dorthin. Sonst misst nichts in der App
  (tests/neu/rechtliches.test.ts hält das fest).
*/
import { inject, track } from '@vercel/analytics';
import type { BeforeSendEvent } from '@vercel/analytics';
import type { FormatId } from '../rennlogik';
import { direktlinkZusatz } from './direktlink';

declare const __APP_MESSUNG__: boolean | undefined;
/** Beim Bauen eingesetzt (vite.config.ts): wahr nur in der veröffentlichten Fassung. */
const VEROEFFENTLICHT: boolean = typeof __APP_MESSUNG__ === 'boolean' && __APP_MESSUNG__;

/** Die drei Zählpunkte – mehr gibt es nicht. Der Name steht so in der Auswertung bei Vercel. */
const ZAEHLPUNKTE = {
  'proberennen-gestartet': 'Proberennen gestartet',
  'event-angelegt': 'Event angelegt',
  'rennen-beendet': 'Rennen beendet'
} as const;
export type Zaehlpunkt = keyof typeof ZAEHLPUNKTE;

/** Das Format, wie es übertragen wird: der Name aus den Adressen der Webseite („classic-race“), nicht die interne Kennung. */
export const formatName = (format: FormatId): string => (format === 'klassisch' ? 'classic-race' : format);

/**
 * Die Adresse, die übertragen wird: nur die App selbst. Was hinter „#“ steht (Kennungen von Events und Personen),
 * fällt weg; von den Zusätzen hinter „?“ bleibt allein der Direktlink der Webseite („?probe=pace-up“).
 */
export const messAdresse = (ursprung: string, zusatz = ''): string => ursprung + '/' + zusatz;

let laeuft = false;

function vorDemSenden(aufruf: BeforeSendEvent): BeforeSendEvent | null {
  if (!navigator.onLine) return null;
  return { ...aufruf, url: messAdresse(window.location.origin, aufruf.type === 'pageview' ? direktlinkZusatz() : '') };
}

/** Beim Laden der App, einmal. Ohne Netz geschieht nichts; kommt das Netz in dieser Sitzung zurück, beginnt die Messung dann. */
export function starteMessung(veroeffentlicht: boolean = VEROEFFENTLICHT): void {
  if (!veroeffentlicht || laeuft) return;
  const los = () => {
    if (laeuft) return;
    laeuft = true;
    try { inject({ mode: 'production', beforeSend: vorDemSenden }); } catch { /* Die Messung darf nie stören. */ }
  };
  try {
    if (navigator.onLine) los();
    else window.addEventListener('online', los, { once: true });
  } catch { /* Die Messung darf nie stören. */ }
}

/** Zählt einen der drei Zählpunkte, nur mit dem Format. Wartet auf nichts und meldet nichts zurück. */
export function zaehlePunkt(punkt: Zaehlpunkt, format: FormatId): void {
  try {
    if (!laeuft || !navigator.onLine) return;
    track(ZAEHLPUNKTE[punkt], { format: formatName(format) });
  } catch { /* Die Messung darf nie stören. */ }
}
