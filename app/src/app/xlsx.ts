/*
  Excel-Datei (.xlsx) mit einer Tabelle – ohne fremde Bibliothek (design/AENDERUNGEN.md, „Ergebnis exportieren“).
  Eine .xlsx ist ein ZIP-Archiv mit ein paar XML-Dateien. Hier: ein Blatt, Texte als gemeinsame Zeichenketten
  (das lesen Excel, Numbers und Google Tabellen gleich), Zahlen als Zahlen, eine fette Kopfzeile, die beim Scrollen
  stehen bleibt, und Spaltenbreiten nach dem Inhalt. Das Archiv ist unkomprimiert (Methode „stored“); bei einer
  Ergebnisliste sind das wenige Kilobyte.
*/

export type Zellwert = string | number;

const kodiere = (text: string) => new TextEncoder().encode(text);

/* ---------- ZIP (unkomprimiert) ---------- */

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(daten: Uint8Array): number {
  let c = 0xFFFFFFFF;
  for (const b of daten) c = CRC[(c ^ b) & 0xFF]! ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

/** Fester Zeitstempel 01.01.1980 (DOS-Format): dieselbe Tabelle ergibt dieselbe Datei. */
const DOS_DATUM = 0x21;

function zip(dateien: { name: string; inhalt: Uint8Array }[]): Uint8Array<ArrayBuffer> {
  const teile: Uint8Array[] = [];
  const verzeichnis: Uint8Array[] = [];
  let stelle = 0;
  for (const d of dateien) {
    const name = kodiere(d.name);
    const crc = crc32(d.inhalt);
    const n = d.inhalt.length;
    const kopf = new Uint8Array(30 + name.length);
    const k = new DataView(kopf.buffer);
    k.setUint32(0, 0x04034B50, true);
    k.setUint16(4, 20, true);
    k.setUint16(6, 0x0800, true); // Namen in UTF-8
    k.setUint16(12, DOS_DATUM, true);
    k.setUint32(14, crc, true);
    k.setUint32(18, n, true);
    k.setUint32(22, n, true);
    k.setUint16(26, name.length, true);
    kopf.set(name, 30);
    const eintrag = new Uint8Array(46 + name.length);
    const e = new DataView(eintrag.buffer);
    e.setUint32(0, 0x02014B50, true);
    e.setUint16(4, 20, true);
    e.setUint16(6, 20, true);
    e.setUint16(8, 0x0800, true);
    e.setUint16(14, DOS_DATUM, true);
    e.setUint32(16, crc, true);
    e.setUint32(20, n, true);
    e.setUint32(24, n, true);
    e.setUint16(28, name.length, true);
    e.setUint32(42, stelle, true);
    eintrag.set(name, 46);
    teile.push(kopf, d.inhalt);
    verzeichnis.push(eintrag);
    stelle += kopf.length + n;
  }
  const groesse = verzeichnis.reduce((s, v) => s + v.length, 0);
  const ende = new Uint8Array(22);
  const z = new DataView(ende.buffer);
  z.setUint32(0, 0x06054B50, true);
  z.setUint16(8, dateien.length, true);
  z.setUint16(10, dateien.length, true);
  z.setUint32(12, groesse, true);
  z.setUint32(16, stelle, true);
  const alles = [...teile, ...verzeichnis, ende];
  const datei = new Uint8Array(alles.reduce((s, a) => s + a.length, 0));
  let p = 0;
  for (const a of alles) { datei.set(a, p); p += a.length; }
  return datei;
}

/* ---------- Tabelle ---------- */

/** Text für XML: Sonderzeichen maskiert, in XML unzulässige Steuerzeichen entfernt. */
const xml = (text: string): string =>
  text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Spaltenname: 0 → A, 25 → Z, 26 → AA … */
function spalte(i: number): string {
  let name = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

const KOPF = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const HAUPT = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const BEZUG = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PAKET = 'http://schemas.openxmlformats.org/package/2006/relationships';
const TYP = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

export const XLSX_TYP = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export interface Blatt { zeilen: Zellwert[][]; blatt: string; kopfzeile?: number }

/**
 * Die Excel-Datei. zeilen: Zeilen × Zellen; leere Texte bleiben leere Zellen. kopfzeile: Nummer der Zeile (ab 0), die
 * fett gesetzt wird und beim Scrollen oben stehen bleibt. blatt: Name des Tabellenblatts.
 */
export function xlsxDatei(zeilen: Zellwert[][], { blatt, kopfzeile }: { blatt: string; kopfzeile?: number }): Uint8Array<ArrayBuffer> {
  return xlsxMappe([{ zeilen, blatt, ...(kopfzeile !== undefined ? { kopfzeile } : {}) }]);
}

/** Dieselbe Datei mit mehreren Tabellenblättern (Stoppuhr: „Übersicht“ und „Alle Zeiten“). */
export function xlsxMappe(blaetter: Blatt[]): Uint8Array<ArrayBuffer> {
  const texte: string[] = [];
  const nummer = new Map<string, number>();
  const textNr = (text: string) => {
    let n = nummer.get(text);
    if (n === undefined) { n = texte.length; texte.push(text); nummer.set(text, n); }
    return n;
  };

  const blattXml = ({ zeilen, kopfzeile }: Blatt, erstes: boolean): string => {
    const breiten: number[] = [];
    const zeilenXml = zeilen.map((zeile, r) => {
      const fett = r === kopfzeile ? ' s="1"' : '';
      const zellen = zeile.map((wert, c) => {
        const ort = spalte(c) + (r + 1);
        const laenge = String(wert).length;
        // die Überschrift über einer Tabelle (eine einzelne Zelle in der ersten Zeile) bestimmt keine Breite
        if (!(zeile.length === 1 && r !== kopfzeile)) breiten[c] = Math.max(breiten[c] ?? 0, laenge);
        if (typeof wert === 'number' && Number.isFinite(wert)) return `<c r="${ort}"${fett}><v>${wert}</v></c>`;
        const text = String(wert);
        return text === '' ? '' : `<c r="${ort}"${fett} t="s"><v>${textNr(text)}</v></c>`;
      }).join('');
      return `<row r="${r + 1}">${zellen}</row>`;
    }).join('');
    const spalten = breiten.length
      ? '<cols>' + breiten.map((b, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.min(40, Math.max(8, b + 2))}" customWidth="1"/>`).join('') + '</cols>'
      : '';
    const fixiert = kopfzeile !== undefined
      ? `<sheetViews><sheetView${erstes ? '' : ' tabSelected="0"'} workbookViewId="0"><pane ySplit="${kopfzeile + 1}" topLeftCell="A${kopfzeile + 2}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
      : '';
    return `${KOPF}<worksheet xmlns="${HAUPT}">${fixiert}${spalten}<sheetData>${zeilenXml}</sheetData></worksheet>`;
  };
  const blattXmls = blaetter.map((b, i) => blattXml(b, i === 0));
  const texteXml = `${KOPF}<sst xmlns="${HAUPT}" count="${texte.length}" uniqueCount="${texte.length}">`
    + texte.map(t => `<si><t${/^\s|\s$/.test(t) ? ' xml:space="preserve"' : ''}>${xml(t)}</t></si>`).join('') + '</sst>';
  const stile = `${KOPF}<styleSheet xmlns="${HAUPT}">`
    + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
    + '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
    + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
    + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
    + '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>'
    + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  // Blattnamen: höchstens 31 Zeichen, ohne : \ / ? * [ ]
  const namen = blaetter.map(b => b.blatt.replace(/[:\\/?*[\]]/g, ' ').trim().slice(0, 31) || 'Tabelle');
  const n = blaetter.length;

  return zip([
    { name: '[Content_Types].xml', inhalt: kodiere(`${KOPF}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">`
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
      + `<Override PartName="/xl/workbook.xml" ContentType="${TYP}.sheet.main+xml"/>`
      + blaetter.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${TYP}.worksheet+xml"/>`).join('')
      + `<Override PartName="/xl/styles.xml" ContentType="${TYP}.styles+xml"/>`
      + `<Override PartName="/xl/sharedStrings.xml" ContentType="${TYP}.sharedStrings+xml"/></Types>`) },
    { name: '_rels/.rels', inhalt: kodiere(`${KOPF}<Relationships xmlns="${PAKET}"><Relationship Id="rId1" Type="${BEZUG}/officeDocument" Target="xl/workbook.xml"/></Relationships>`) },
    { name: 'xl/workbook.xml', inhalt: kodiere(`${KOPF}<workbook xmlns="${HAUPT}" xmlns:r="${BEZUG}"><sheets>`
      + namen.map((name, i) => `<sheet name="${xml(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>') },
    { name: 'xl/_rels/workbook.xml.rels', inhalt: kodiere(`${KOPF}<Relationships xmlns="${PAKET}">`
      + blaetter.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${BEZUG}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')
      + `<Relationship Id="rId${n + 1}" Type="${BEZUG}/styles" Target="styles.xml"/>`
      + `<Relationship Id="rId${n + 2}" Type="${BEZUG}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`) },
    ...blattXmls.map((inhalt, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, inhalt: kodiere(inhalt) })),
    { name: 'xl/styles.xml', inhalt: kodiere(stile) },
    { name: 'xl/sharedStrings.xml', inhalt: kodiere(texteXml) }
  ]);
}
