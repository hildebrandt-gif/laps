/*
  Namensliste einfügen (aus App 2.1 übernommen): eine Person pro Zeile, z. B. aus einer Tabelle oder
  einem Formular kopiert. Nummerierung und Aufzählungszeichen am Zeilenanfang werden entfernt; bei
  mehreren Spalten (Tabulator oder Semikolon) zählt die erste.
*/
export function leseNamensliste(text: string | null | undefined): string[] {
  return String(text ?? '').split(/\r?\n/)
    .map(zeile => zeile.split(/[\t;]/)[0]!.replace(/^\s*(\d+[.)]\s*|[-•*]\s*)/, '').trim())
    .filter(Boolean);
}
