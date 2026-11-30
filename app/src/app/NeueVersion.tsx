/*
  Offline und Updates
  -------------------
  Der Service Worker legt alle Dateien der App auf dem Gerät ab; danach startet LAPS ohne Internet.
  Eine neue Version wird im Hintergrund geladen, aber nie von selbst mitten in der Nutzung übernommen:
  Es erscheint nur ein Hinweis – und der bleibt aus, solange irgendein Rennen läuft.
*/
import { useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { Knopf, useMeldung } from '../design/bausteine';
import { t } from '../texte/de';
import { useApp } from './kontext';

export function NeueVersion() {
  const { speicher } = useApp();
  const melde = useMeldung();
  const [bereit, setBereit] = useState(false);
  const [rennenLaeuft, setRennenLaeuft] = useState(false);
  const aktualisiere = useRef<((neuLaden?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    aktualisiere.current = registerSW({
      onNeedRefresh: () => setBereit(true),
      onOfflineReady: () => melde(t.app.offlineBereit)
    });
  }, [melde]);

  useEffect(() => {
    if (!bereit) return;
    speicher.uebersicht().then(liste => setRennenLaeuft(liste.some(u => u.stand === 'laeuft'))).catch(() => setRennenLaeuft(true));
  }, [bereit, speicher]);

  if (!bereit || rennenLaeuft) return null;
  return (
    <div className="update-leiste" role="status">
      <span>{t.app.update.text}</span>
      <Knopf klein onClick={() => void aktualisiere.current?.(true)}>{t.app.update.knopf}</Knopf>
    </div>
  );
}
