/*
  Eine PDF aus Bildern, auf dem Gerät erzeugt (ohne Internet, ohne zusätzliche Bibliothek): je Bild eine Seite,
  das Bild füllt die Seite. Gebraucht für „Alle teilen“ bei den Urkunden.
  Aufbau nach PDF 1.4: Katalog, Seitenliste, je Seite ein Seitenobjekt, ein Inhalt und das Bild (JPEG, unverändert eingebettet).
*/
export interface PdfBild { jpeg: Uint8Array; breite: number; hoehe: number }

const PUNKT_PRO_MM = 72 / 25.4;

/** @param seiteMm Größe jeder Seite in Millimetern */
export function bilderPdf(bilder: PdfBild[], seiteMm: { breite: number; hoehe: number }): Uint8Array {
  const b = Math.round(seiteMm.breite * PUNKT_PRO_MM * 100) / 100, h = Math.round(seiteMm.hoehe * PUNKT_PRO_MM * 100) / 100;
  const teile: Uint8Array[] = [];
  const stellen: number[] = []; // Beginn jedes Objekts (für die Querverweis-Tabelle)
  let laenge = 0;
  const text = (s: string) => { const bytes = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i) & 0xff; return bytes; };
  const schreibe = (teil: Uint8Array | string) => { const bytes = typeof teil === 'string' ? text(teil) : teil; teile.push(bytes); laenge += bytes.length; };
  const objekt = (nr: number, inhalt: string, strom?: Uint8Array) => {
    stellen[nr] = laenge;
    schreibe(`${nr} 0 obj\n${inhalt}\n`);
    if (strom) { schreibe('stream\n'); schreibe(strom); schreibe('\nendstream\n'); }
    schreibe('endobj\n');
  };

  schreibe('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  // Objekt 1: Katalog · 2: Seitenliste · danach je Seite drei Objekte (Seite, Inhalt, Bild)
  const seitenNr = (i: number) => 3 + i * 3;
  objekt(1, '<< /Type /Catalog /Pages 2 0 R >>');
  objekt(2, `<< /Type /Pages /Count ${bilder.length} /Kids [${bilder.map((_, i) => `${seitenNr(i)} 0 R`).join(' ')}] >>`);
  bilder.forEach((bild, i) => {
    const seite = seitenNr(i), inhalt = seite + 1, bildNr = seite + 2;
    const zeichne = text(`q ${b} 0 0 ${h} 0 0 cm /B Do Q`);
    objekt(seite, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${b} ${h}] /Resources << /XObject << /B ${bildNr} 0 R >> >> /Contents ${inhalt} 0 R >>`);
    objekt(inhalt, `<< /Length ${zeichne.length} >>`, zeichne);
    objekt(bildNr, `<< /Type /XObject /Subtype /Image /Width ${bild.breite} /Height ${bild.hoehe} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bild.jpeg.length} >>`, bild.jpeg);
  });
  const anzahl = 3 + bilder.length * 3;
  const tabelle = laenge;
  schreibe(`xref\n0 ${anzahl}\n0000000000 65535 f \n`);
  for (let nr = 1; nr < anzahl; nr++) schreibe(`${String(stellen[nr]).padStart(10, '0')} 00000 n \n`);
  schreibe(`trailer\n<< /Size ${anzahl} /Root 1 0 R >>\nstartxref\n${tabelle}\n%%EOF\n`);

  const pdf = new Uint8Array(laenge);
  let ort = 0;
  for (const teil of teile) { pdf.set(teil, ort); ort += teil.length; }
  return pdf;
}
