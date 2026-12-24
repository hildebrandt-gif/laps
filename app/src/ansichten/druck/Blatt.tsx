/*
  Ein gesetztes Blatt (app/blatt.ts) als Vektorbild: für die Vorschau und den Druck der Abrechnung und des Aushangs.
  Dieselbe Liste von Teilen zeichnet app/blattBild.ts als Bild für PDF und Teilen.
*/
import { useMemo } from 'react';
import type { Blatt, Teil } from '../../app/blatt';
import { LOGO_BILD, LOGO_FORM } from '../../design/LogoBild';
import { qrMatrix } from '../../design/QrCode';

function Qr({ teil }: { teil: Extract<Teil, { art: 'qr' }> }) {
  const rand = 2;
  const { d, n } = useMemo(() => {
    const m = qrMatrix(teil.inhalt, 'M');
    let pfad = '';
    m.forEach((zeile, z) => zeile.forEach((dunkel, s) => { if (dunkel) pfad += `M${s + rand} ${z + rand}h1v1h-1z`; }));
    return { d: pfad, n: m.length + 2 * rand };
  }, [teil.inhalt]);
  return (
    <svg x={teil.x} y={teil.y} width={teil.groesse} height={teil.groesse} viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges">
      <rect width={n} height={n} fill="#FFFFFF" />
      <path d={d} fill="#000000" />
    </svg>
  );
}

/** @param titel wird vorgelesen (Vorschau); im Druck bleibt das Bild stumm */
export function BlattBild({ blatt, titel, className }: { blatt: Blatt; titel?: string; className?: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${blatt.breite} ${blatt.hoehe}`} role={titel ? 'img' : undefined} aria-label={titel} aria-hidden={titel ? undefined : true} style={{ display: 'block', width: '100%', height: 'auto', background: '#FFFFFF' }}>
      <rect width={blatt.breite} height={blatt.hoehe} fill="#FFFFFF" />
      {blatt.teile.map((teil, i) => {
        if (teil.art === 'flaeche') return <rect key={i} x={teil.x} y={teil.y} width={teil.b} height={teil.h} rx={teil.radius} fill={teil.farbe} />;
        if (teil.art === 'linie') return <line key={i} x1={teil.x1} y1={teil.y1} x2={teil.x2} y2={teil.y2} stroke={teil.farbe} strokeWidth={teil.staerke} strokeDasharray={teil.gestrichelt ? '5 4' : undefined} />;
        if (teil.art === 'qr') return <Qr key={i} teil={teil} />;
        if (teil.art === 'logo') return <image key={i} href={LOGO_BILD.einfarbig.dunkel} x={teil.x} y={teil.y} width={teil.hoehe * LOGO_FORM.logo} height={teil.hoehe} />;
        return (
          <text key={i} x={teil.x} y={teil.y} fontSize={teil.groesse} fontWeight={teil.gewicht} fill={teil.farbe} textAnchor={teil.anker}
            fontFamily={teil.schrift === 'titel' ? "'Barlow Condensed', Inter, sans-serif" : 'Inter, system-ui, sans-serif'}
            letterSpacing={teil.sperrung ? `${teil.sperrung}em` : undefined} style={{ whiteSpace: 'pre' }}>{teil.text}</text>
        );
      })}
    </svg>
  );
}
