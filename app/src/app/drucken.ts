/*
  Das Druckfenster des Geräts öffnen – und merken, wenn ein Browser gar nicht drucken kann
  (design/AENDERUNGEN.md, „Drucken auf dem iPhone“).

  Der Aufruf muss direkt im Tipp stehen: Smartphones öffnen das Druckfenster sonst nicht. Manche Browser tun auch
  dann nichts – eingebettete Browser anderer Apps (Link aus einer Nachricht) und teils die App auf dem
  Home-Bildschirm. Eine Auskunft darüber gibt es nicht, deshalb wird beobachtet: Ein Browser, der druckt, hält die
  Seite an, solange sein Druckfenster offen ist, oder meldet „beforeprint“. Bleibt beides aus, druckt er nicht; dann
  erzeugen die Druckseiten eine PDF fürs Teilen-Menü.
*/

/** So lange darf sich ein Druckfenster nach dem Aufruf noch melden. */
export const DRUCK_FRIST = 1000;
/** Hat der Aufruf selbst so lange gedauert, war das Druckfenster offen. */
const ANGEHALTEN = 400;

let ohneDruck = false;

/** Ob dieses Gerät direkt drucken kann – so weit bisher bekannt. */
export const kannDrucken = (): boolean => !ohneDruck && typeof window.print === 'function';

/** Für Tests: vergisst, was über das Gerät bekannt ist. */
export function vergissDruck(): void { ohneDruck = false; }

/**
 * Öffnet das Druckfenster – aufzurufen direkt im Tipp, wenn die Bögen schon im Dokument stehen.
 * @returns ob der Browser wirklich druckt; false heißt: Es ist nichts passiert.
 */
export function druckeUndPruefe(frist = DRUCK_FRIST): Promise<boolean> {
  return new Promise(fertig => {
    if (!kannDrucken()) { fertig(false); return; }
    let gesehen = false;
    const merke = () => { gesehen = true; };
    const medium = typeof window.matchMedia === 'function' ? window.matchMedia('print') : null;
    const ende = (druckt: boolean) => {
      window.removeEventListener('beforeprint', merke);
      window.removeEventListener('afterprint', merke);
      medium?.removeEventListener?.('change', merke);
      if (!druckt) ohneDruck = true;
      fertig(druckt);
    };
    window.addEventListener('beforeprint', merke);
    window.addEventListener('afterprint', merke);
    medium?.addEventListener?.('change', merke);
    const beginn = Date.now();
    try { window.print(); } catch { ende(false); return; }
    if (gesehen || Date.now() - beginn >= ANGEHALTEN) { ende(true); return; }
    // Ist die Seite inzwischen verdeckt (das Gerät zeigt sein eigenes Druckfenster), wird ebenfalls gedruckt.
    setTimeout(() => ende(gesehen || document.visibilityState !== 'visible'), frist);
  });
}
