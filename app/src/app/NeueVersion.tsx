/*
  Offline und Updates
  -------------------
  Der Service Worker legt alle Dateien der App auf dem Gerät ab; danach startet die App ohne Internet.
  Eine neue Version wird im Hintergrund geladen, aber nie von selbst mitten in der Nutzung übernommen:
  Es erscheint nur ein Hinweis – und der bleibt aus, solange ein Rennen wirklich läuft.

  Damit der Hinweis zuverlässig kommt (design/AENDERUNGEN.md, „App-Update“):
  - Eine App auf dem Home-Bildschirm wird selten neu geladen, und nur beim Laden sucht das Gerät von selbst nach
    einer neuen Version. Deshalb fragt die App selbst nach: wenn sie wieder in den Vordergrund kommt, wenn das
    Netz zurück ist und regelmäßig, solange sie offen ist.
  - Ob gerade ein Rennen läuft, wird immer wieder neu geprüft. Ein vor Tagen gestartetes, nie beendetes Rennen
    hält den Hinweis nicht zurück.
*/
import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { Knopf, useMeldung } from '../design/bausteine';
import { t } from '../texte/de';
import { useApp } from './kontext';
import { aktiveRennen } from './uebersicht';

const NACHFRAGEN_ALLE_MS = 20 * 60_000;
const RENNEN_PRUEFEN_ALLE_MS = 60_000;

export function NeueVersion() {
  const { speicher } = useApp();
  const melde = useMeldung();
  const [bereit, setBereit] = useState(false);
  const [rennenLaeuft, setRennenLaeuft] = useState(true); // bis zur ersten Prüfung zurückhalten
  const aktualisiere = useRef<((neuLaden?: boolean) => Promise<void>) | null>(null);
  const anmeldung = useRef<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    /** Nach einer neuen Version fragen. Ohne Netz passiert nichts. */
    const frage = () => { if (navigator.onLine !== false) void anmeldung.current?.update().catch(() => undefined); };
    const sichtbar = () => { if (document.visibilityState === 'visible') frage(); };
    aktualisiere.current = registerSW({
      onNeedRefresh: () => setBereit(true),
      onOfflineReady: () => melde(t.app.offlineBereit),
      onRegisteredSW: (_adresse, r) => {
        anmeldung.current = r ?? null;
        // Wartet schon eine neue Version (z. B. beim letzten Mal geladen, aber nicht übernommen)? Dann gleich anbieten.
        if (r?.waiting && navigator.serviceWorker.controller) setBereit(true);
      }
    });
    document.addEventListener('visibilitychange', sichtbar);
    window.addEventListener('online', frage);
    const takt = setInterval(frage, NACHFRAGEN_ALLE_MS);
    return () => { document.removeEventListener('visibilitychange', sichtbar); window.removeEventListener('online', frage); clearInterval(takt); };
  }, [melde]);

  const pruefeRennen = useCallback(() => {
    speicher.uebersicht().then(liste => setRennenLaeuft(aktiveRennen(liste, Date.now()).length > 0)).catch(() => setRennenLaeuft(false));
  }, [speicher]);
  useEffect(() => {
    if (!bereit) return;
    pruefeRennen();
    window.addEventListener('hashchange', pruefeRennen);
    document.addEventListener('visibilitychange', pruefeRennen);
    const takt = setInterval(pruefeRennen, RENNEN_PRUEFEN_ALLE_MS);
    return () => { window.removeEventListener('hashchange', pruefeRennen); document.removeEventListener('visibilitychange', pruefeRennen); clearInterval(takt); };
  }, [bereit, pruefeRennen]);

  /** Neue Fassung übernehmen und laden – auch dann, wenn die Rückmeldung des Service Workers ausbleibt. */
  function uebernimm() {
    let geladen = false;
    const lade = () => { if (!geladen) { geladen = true; window.location.reload(); } };
    navigator.serviceWorker?.addEventListener('controllerchange', lade);
    anmeldung.current?.waiting?.postMessage({ type: 'SKIP_WAITING' });
    void aktualisiere.current?.(true);
    setTimeout(lade, 4000);
  }

  if (!bereit || rennenLaeuft) return null;
  return (
    <div className="update-leiste" role="status">
      <span>{t.app.update.text}</span>
      <Knopf klein onClick={uebernimm}>{t.app.update.knopf}</Knopf>
    </div>
  );
}
