/*
  PDF aus Bildern (app/src/app/pdf.ts) – für „Alle teilen“ bei den Urkunden: eine Seite je Bild, in der
  angegebenen Seitengröße, mit gültiger Querverweis-Tabelle (sonst öffnen manche Programme die Datei nicht).
*/
import { describe, expect, it } from 'vitest';
import { bilderPdf } from '../../app/src/app/pdf';

const text = (pdf: Uint8Array) => Array.from(pdf, b => String.fromCharCode(b)).join('');
const bild = (n: number) => ({ jpeg: new Uint8Array([0xff, 0xd8, n, n, n, 0xff, 0xd9]), breite: 2136, hoehe: 1510 });

describe('PDF aus Bildern', () => {
  it('eine Seite je Bild, A4 quer, das Bild füllt die Seite', () => {
    const pdf = text(bilderPdf([bild(1), bild(2), bild(3)], { breite: 297, hoehe: 210 }));
    expect(pdf.startsWith('%PDF-1.4\n')).toBe(true);
    expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(pdf).toContain('/Type /Pages /Count 3 /Kids [3 0 R 6 0 R 9 0 R]');
    expect(pdf.match(/\/MediaBox \[0 0 841\.89 595\.28\]/g)).toHaveLength(3);
    expect(pdf.match(/q 841\.89 0 0 595\.28 0 0 cm \/B Do Q/g)).toHaveLength(3);
    expect(pdf.match(/\/Subtype \/Image \/Width 2136 \/Height 1510 .*\/Filter \/DCTDecode \/Length 7/g)).toHaveLength(3);
  });

  it('die Querverweis-Tabelle zeigt auf den Beginn jedes Objekts', () => {
    const bytes = bilderPdf([bild(1), bild(200)], { breite: 210, hoehe: 297 });
    const pdf = text(bytes);
    const tabelle = Number(/startxref\n(\d+)\n%%EOF/.exec(pdf)![1]);
    expect(pdf.slice(tabelle, tabelle + 4)).toBe('xref');
    const zeilen = pdf.slice(tabelle).split('\n').slice(2, 2 + 9);
    expect(zeilen[0]).toBe('0000000000 65535 f ');
    zeilen.slice(1).forEach((zeile, i) => {
      const stelle = Number(zeile.slice(0, 10));
      expect(pdf.slice(stelle, stelle + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`);
    });
    expect(pdf).toContain('/Size 9 /Root 1 0 R');
    // die Bilddaten stehen unverändert in der Datei
    expect(Array.from(bytes).join(',')).toContain([0xff, 0xd8, 200, 200, 200, 0xff, 0xd9].join(','));
  });

  it('ohne Bilder entsteht eine leere, gültige Datei', () => {
    expect(text(bilderPdf([], { breite: 297, hoehe: 210 }))).toContain('/Count 0 /Kids []');
  });
});
