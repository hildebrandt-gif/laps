// Dateien speichern und auswählen – am iPad über das Teilen-Menü, sonst als Download.

export async function speichereDatei(name: string, text: string, typ = 'application/json'): Promise<void> {
  return speichereBlob(name, new Blob([text], { type: typ }));
}

/** Datei (z. B. ein Bild) teilen oder speichern. */
export const speichereBlob = (name: string, blob: Blob): Promise<void> => speichereDateien([{ name, blob }]);

/** Mehrere Dateien zusammen ins Teilen-Menü geben – oder, wo es das nicht gibt, einzeln speichern. */
export async function speichereDateien(dateien: { name: string; blob: Blob }[]): Promise<void> {
  if (!dateien.length) return;
  try {
    const files = dateien.map(d => new File([d.blob], d.name, { type: d.blob.type }));
    if (navigator.canShare?.({ files })) {
      await navigator.share({ files, title: dateien[0]!.name });
      return;
    }
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') return; // Teilen abgebrochen
  }
  for (const d of dateien) {
    const url = URL.createObjectURL(d.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = d.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}

/** Dateiname ohne Sonderzeichen, z. B. „laps-sicherung-lauftreff-abend-2027-01-16.json“. */
export function dateiName(vorsilbe: string, eventName: string, jetzt = new Date(), endung = 'json'): string {
  const kurz = eventName.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'event';
  const tag = `${jetzt.getFullYear()}-${String(jetzt.getMonth() + 1).padStart(2, '0')}-${String(jetzt.getDate()).padStart(2, '0')}`;
  return `${vorsilbe}-${kurz}-${tag}.${endung}`;
}
