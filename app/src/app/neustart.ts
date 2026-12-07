/*
  Neustart mitten im Rennen (design/AENDERUNGEN.md, „Sicherung und Wiederherstellung“): Nach einem Absturz oder
  Neuladen führt die App direkt zurück in Race Control und zeigt deutlich „Rennen läuft weiter“.
  „Frisch geladen“ gilt, bis zum ersten Mal zu einer anderen Ansicht gewechselt wird – außer die App selbst
  leitet nach dem Laden zum laufenden Rennen weiter.
*/
let frisch = true;
let weitergereicht = false;

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    if (weitergereicht) weitergereicht = false;
    else frisch = false;
  });
}

/** Wurde die App gerade erst geladen (und seitdem keine andere Ansicht geöffnet)? */
export const istNeustart = (): boolean => frisch;

/** Die App wurde über einen Direktlink geöffnet (Proberennen): Sie springt nicht von selbst in ein laufendes Rennen. */
export function keinNeustart(): void { frisch = false; }

/** Die App leitet selbst zum laufenden Rennen weiter: Dort gilt der Neustart noch. */
export function reicheNeustartWeiter(): void { frisch = true; weitergereicht = true; }
