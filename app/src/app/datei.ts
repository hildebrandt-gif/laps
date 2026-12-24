// Dateien speichern und auswählen – am iPad über das Teilen-Menü, sonst als Download.

export async function speichereDatei(name: string, text: string, typ = 'application/json'): Promise<void> {
  return speichereBlob(name, new Blob([text], { type: typ }));
}

/** Datei (z. B. ein Bild) teilen oder speichern. */
export const speichereBlob = (name: string, blob: Blob): Promise<void> => speichereDateien([{ name, blob }]);

/**
 * Mehrere Dateien zusammen ins Teilen-Menü geben – oder, wo es das nicht gibt, einzeln speichern.
 * @param dazu ein Text, der mit ins Teilen-Menü geht (z. B. der Spendenlink, in der Nachricht antippbar)
 */
export async function speichereDateien(dateien: { name: string; blob: Blob }[], dazu?: { text: string }): Promise<void> {
  if (!dateien.length) return;
  try {
    const files = dateien.map(d => new File([d.blob], d.name, { type: d.blob.type }));
    if (navigator.canShare?.({ files })) {
      await navigator.share({ files, title: dateien[0]!.name, ...(dazu ? { text: dazu.text } : {}) });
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

/**
 * Lesbarer Dateiname aus Eventname und Datum, z. B. „Lauftreff-Abend 2026-12-04.xlsx“. Nur Zeichen, die ein
 * Dateisystem nicht erlaubt, werden ersetzt. datum: JJJJ-MM-TT des Events, sonst der heutige Tag.
 */
export function eventDateiName(eventName: string, datum: string, endung: string, ersatz: string, jetzt = new Date()): string {
  const name = eventName.replace(/[\u0000-\u001F\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').replace(/^[\s.-]+|[\s.-]+$/g, '').slice(0, 60) || ersatz;
  const tag = /^\d{4}-\d\d-\d\d$/.test(datum) ? datum
    : `${jetzt.getFullYear()}-${String(jetzt.getMonth() + 1).padStart(2, '0')}-${String(jetzt.getDate()).padStart(2, '0')}`;
  return `${name} ${tag}.${endung}`;
}

/** Dateiname ohne Sonderzeichen, z. B. „anyrace-sicherung-lauftreff-abend-2027-01-16.json“. */
export function dateiName(vorsilbe: string, eventName: string, jetzt = new Date(), endung = 'json'): string {
  const kurz = eventName.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'event';
  const tag = `${jetzt.getFullYear()}-${String(jetzt.getMonth() + 1).padStart(2, '0')}-${String(jetzt.getDate()).padStart(2, '0')}`;
  return `${vorsilbe}-${kurz}-${tag}.${endung}`;
}
