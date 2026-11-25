'use strict';
/*
  Urkunden & QR-Codes – druckfertige PDFs direkt auf dem iPad, ohne Internet.

  Urkunden: Design „Pizzeria-Rennplakat“ (A4 quer). Jede Urkunde wird auf einem Canvas gezeichnet
  und als Bild (200 dpi) in eine PDF-Seite gelegt. Passt sich an den Spielmodus an.
  QR-Codes: Vektor-PDF (gestochen scharf) als Karten (A4, 8 pro Seite) oder Etiketten 30 × 20 mm.

  Diese Datei wird VOR app.js geladen und nutzt deren Funktionen (state, standingsFor …) erst beim Aufruf.
*/

const PRINT_FONT_URLS = (typeof window !== 'undefined' && window.PRINT_FONT_URLS) || {
  anton: 'fonts/anton-400.woff2',
  pacifico: 'fonts/pacifico-400.woff2',
  sans: 'fonts/dm-sans-400.woff2',
  sansBold: 'fonts/dm-sans-700.woff2',
  sansItalic: 'fonts/dm-sans-400-italic.woff2',
  mono: 'fonts/dm-mono-500.woff2'
};

let printFontsReady = null;
function loadPrintFonts() {
  if (printFontsReady) return printFontsReady;
  const defs = [
    ['UAnton', PRINT_FONT_URLS.anton, {}],
    ['UPacifico', PRINT_FONT_URLS.pacifico, {}],
    ['USans', PRINT_FONT_URLS.sans, { weight: '400' }],
    ['USans', PRINT_FONT_URLS.sansBold, { weight: '700' }],
    ['USans', PRINT_FONT_URLS.sansItalic, { weight: '400', style: 'italic' }],
    ['UMono', PRINT_FONT_URLS.mono, { weight: '500' }]
  ];
  printFontsReady = Promise.all(defs.map(([fam, url, d]) =>
    new FontFace(fam, `url(${url})`, d).load().then(f => document.fonts.add(f)).catch(e => console.warn('Schrift fehlt', fam, e))
  )).then(() => true);
  return printFontsReady;
}

/* ---------------------------------------------------------------
   Daten für die Urkunden (je Spielmodus)
   --------------------------------------------------------------- */

const CERT_TITLES = { main: 'Gesamtwertung', kids: 'Kids-Wertung', prec: 'Präzisionswertung' };

function certModel(s) {
  const m = modeOf(s), L = s.settings.laps, km = s.settings.distanceKm;
  const S = standingsFor(s);
  const P = m === 'pizza' ? computePrecision(s, S) : null;
  const st = raceStatus(s);

  // Kids-Wertung: gleiche Reihenfolge wie die Hauptwertung, nur unter den Kindern
  const kidRows = S.rows.filter(r => r.p.kid && r.done > 0);
  const kidBetter = isElim(s)
    ? (a, b) => a.done > b.done || (a.done === b.done && (a.outKey > b.outKey || (a.outKey === b.outKey && a.total < b.total)))
    : (a, b) => a.done > b.done || (a.done === b.done && a.total < b.total);
  const kidRank = {};
  kidRows.forEach(r => { kidRank[r.p.id] = 1 + kidRows.filter(o => kidBetter(o, r)).length; });

  const rows = S.rows.map(row => {
    const id = row.p.id;
    const places = [];
    const mainOk = m === 'pizza' ? row.status === 'ranked' : !(m === 'race' && row.dnf);
    if (row.rank && row.rank <= 3 && mainOk && row.done > 0) places.push({ kind: 'main', n: row.rank });
    if (kidRank[id] && kidRank[id] <= 3) places.push({ kind: 'kids', n: kidRank[id] });
    if (P) { const e = P.byId[id]; if (e && e.eligible && e.rank <= 3) places.push({ kind: 'prec', n: e.rank }); }

    const bars = [];
    let stats = [], gain = [], fin = '';
    const lapsRun = row.laps.map((l, i) => ({ l, i })).filter(x => x.l && x.l.sec != null && x.l.state !== 'late');
    const best = lapsRun.length ? lapsRun.reduce((a, b) => (b.l.sec < a.l.sec ? b : a)) : null;
    const bestStat = best
      ? { label: 'Schnellste Runde', value: fmtTime(best.l.sec), sub: `Runde ${best.i + 1} · ${fmtPace(best.l.sec, km)} min/km` }
      : { label: 'Schnellste Runde', value: '–' };
    const improveGain = () => {
      if (lapsRun.length < 2) return lapsRun.length ? [{ t: 'Eine Runde voller Einsatz – Pizza mehr als verdient.' }] : [];
      const a = lapsRun[0], b = lapsRun[lapsRun.length - 1], d = a.l.sec - b.l.sec;
      return d > 0
        ? [{ t: `Von Runde ${a.i + 1} bis Runde ${b.i + 1} um ` }, { t: fmtTime(d), mono: true }, { t: ' schneller geworden.' }]
        : [{ t: `${lapsRun.length} Runden voller Einsatz – Pizza mehr als verdient.` }];
    };

    if (m === 'pizza') {
      for (let i = 0; i < L; i++) {
        const l = row.laps[i];
        if (l && l.sec != null) {
          const cls = l.check == null ? 'base' : l.check === 'ok' ? 'ok' : 'bad';
          bars.push({ label: `R${i + 1}`, sec: l.sec, pen: cls === 'bad' ? l.penalty : 0, cls,
            tag: { base: 'Startrunde', ok: '✓ schneller', bad: '✕ nicht schneller' }[cls], pace: l.pace });
        } else bars.push({ label: `R${i + 1}`, cls: 'empty', tag: l && l.state === 'pause' ? 'Pause' : l && l.state === 'stopped' ? 'Fertig' : '–' });
      }
      stats = [
        { label: 'Gesamtzeit', value: row.done ? fmtTime(row.total) : '–', sub: row.penaltySum ? 'Runden + Strafen' : 'ohne Strafen', dark: true },
        { label: 'Strafen', value: row.penaltySum ? '+' + fmtTime(row.penaltySum) : 'keine', red: !!row.penaltySum },
        bestStat
      ];
      gain = improveGain();
      fin = `${lapsRun.length} / ${L} Runden`;
    } else if (m === 'race') {
      for (let i = 0; i < L; i++) {
        const l = row.laps[i];
        if (l) {
          const isBest = best && best.i === i && lapsRun.length > 1;
          bars.push({ label: `R${i + 1}`, sec: l.sec, cls: isBest ? 'ok' : 'base', tag: isBest ? '★ schnellste Runde' : `nach ${fmtTime(l.cum)}`, pace: l.pace });
        } else bars.push({ label: `R${i + 1}`, cls: 'empty', tag: row.dnf && i === row.done ? 'aufgegeben' : '–' });
      }
      stats = [
        { label: row.finished ? 'Gesamtzeit' : 'Zeit bisher', value: row.done ? fmtTime(row.total) : '–', sub: row.finished ? `${L} Runden à ${fmtKm(km)} km` : `nach ${row.done} von ${L} Runden`, dark: true },
        { label: 'Runden', value: `${row.done} / ${L}` },
        bestStat
      ];
      gain = improveGain();
      fin = `${row.done} / ${L} Runden`;
    } else {
      row.laps.forEach((l, i) => {
        if (!l) return;
        const lim = S.infos[i].limit;
        if (l.ok) bars.push({ label: `R${i + 1}`, sec: l.sec, lim, cls: 'ok', tag: `✓ Puffer ${fmtTime(l.buffer) || '00:00'}`, pace: l.pace });
        else if (l.state === 'late') bars.push({ label: `R${i + 1}`, sec: l.sec, lim, cls: 'late', tag: '✕ nicht im Limit', pace: l.pace || '' });
        else if (l.state === 'stopped') bars.push({ label: `R${i + 1}`, lim, cls: 'empty', tag: 'aufgegeben' });
        else bars.push({ label: `R${i + 1}`, lim, cls: 'empty', tag: 'unterwegs' });
      });
      stats = [
        { label: 'Runden geschafft', value: String(row.done), sub: row.done ? `${fmtKm(row.done * km)} km` : '', dark: true },
        { label: 'Gesamtzeit', value: row.done ? fmtTime(row.total) : '–' },
        bestStat
      ];
      const runden = `${row.done} ${row.done === 1 ? 'Runde' : 'Runden'}`;
      if (!row.out) gain = [{ t: st.phase === 'finished' ? `Bis zum Schluss im Rennen – ${runden} geschafft!` : `${runden} geschafft – noch im Rennen.` }];
      else if (row.out.reason === 'quit') gain = [{ t: `${runden} geschafft – aufgehört in Runde ${row.out.r + 1}.` }];
      else gain = [{ t: `${runden} geschafft – das Limit von ` }, { t: fmtTime(S.infos[row.out.r].limit), mono: true }, { t: ` in Runde ${row.out.r + 1} war zu knapp.` }];
      fin = runden;
    }
    const cheer = places.length && places[0].kind === 'main' && places[0].n === 1 ? 'Campione!' : places.length ? 'Bravissimo!' : row.p.kid ? 'Bravo!' : 'Grande!';
    return { row, p: row.p, kid: !!row.p.kid, places, bars, stats, gain, fin, cheer };
  });

  const dateIso = s.settings.date || (s.race.start || (s.race.rounds[0] && s.race.rounds[0].start) ? new Date(s.race.start || s.race.rounds[0].start).toISOString().slice(0, 10) : '');
  const what = m === 'pizza' || m === 'race' ? `${L} Runden à ${fmtKm(km)} km` : `${MODES[m].name} · Runden à ${fmtKm(km)} km`;
  const foot = [s.settings.place, longDate(dateIso), what].filter(Boolean).join('  ·  ');
  return { rows, mode: m, event: s.settings.eventName || 'PACE & PIZZA RUN', foot, live: st.phase !== 'finished' };
}

function longDate(iso) {
  const mt = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!mt) return '';
  const d = new Date(+mt[1], +mt[2] - 1, +mt[3]);
  const days = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const months = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  return `${days[d.getDay()]}, ${d.getDate()}. ${months[d.getMonth()]} ${d.getFullYear()}`;
}

/* ---------------------------------------------------------------
   Urkunde zeichnen (Koordinaten in mm, A4 quer 297 × 210)
   --------------------------------------------------------------- */

const UC = { paper: '#F6EFE1', ink: '#221C18', tomato: '#C8361D', basil: '#2F6B3A', ochre: '#B9822A', mute: '#7A6E62', line: '#DCCFB8', cloth: '#FBF7EE' };
const PLACE_COLOR = { main: UC.tomato, kids: UC.basil, prec: UC.ochre, fin: UC.basil };
const PT_MM = 0.3528;

// Text in mm-Koordinaten zeichnen; Schrift wird in echten Pixeln gesetzt (zuverlässig auf allen Geräten)
function utext(ctx, K, str, x, y, o = {}) {
  const px = (o.pt || 10) * PT_MM * K;
  ctx.save();
  ctx.translate(x * K, y * K);
  if (o.rot) ctx.rotate(o.rot * Math.PI / 180);
  ctx.font = `${o.style || 'normal'} ${o.weight || 400} ${px}px ${o.fam || 'USans'}, sans-serif`;
  ctx.fillStyle = o.color || UC.ink;
  ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
  ctx.textBaseline = o.base || 'alphabetic';
  const sp = (o.sp || 0) * PT_MM * K;
  const chars = [...String(str)];
  const widthPx = sp ? chars.reduce((a, c) => a + ctx.measureText(c).width, 0) + sp * (chars.length - 1) : ctx.measureText(str).width;
  let x0 = o.align === 'center' ? -widthPx / 2 : o.align === 'right' ? -widthPx : 0;
  if (o.measure) { ctx.restore(); return widthPx / K; }
  if (sp) chars.forEach(c => { ctx.fillText(c, x0, 0); x0 += ctx.measureText(c).width + sp; });
  else { ctx.textAlign = 'left'; ctx.fillText(str, x0, 0); }
  ctx.restore();
  return widthPx / K;
}
const umeasure = (ctx, K, str, o) => utext(ctx, K, str, 0, 0, { ...o, measure: true });

function urect(ctx, K, x, y, w, h, r, fill, stroke, lw) {
  ctx.beginPath();
  if (r) ctx.roundRect(x * K, y * K, w * K, h * K, r * K); else ctx.rect(x * K, y * K, w * K, h * K);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = (lw || .35) * K; ctx.stroke(); }
}

function hatch(ctx, K, x, y, w, h, color) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x * K, y * K, w * K, h * K); ctx.clip();
  ctx.fillStyle = 'rgba(200,54,29,.08)'; ctx.fillRect(x * K, y * K, w * K, h * K);
  ctx.strokeStyle = 'rgba(200,54,29,.32)'; ctx.lineWidth = 1.2 * K;
  for (let k = -h; k < w + h; k += 2.4) { ctx.beginPath(); ctx.moveTo((x + k) * K, (y + h) * K); ctx.lineTo((x + k + h) * K, y * K); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = color; ctx.lineWidth = .4 * K; ctx.strokeRect(x * K, y * K, w * K, h * K);
}

function drawStamp(ctx, K, cx, cy, d, color, top, big, bot, rot, small) {
  ctx.save();
  ctx.translate(cx * K, cy * K);
  ctx.rotate(rot * Math.PI / 180);
  ctx.translate(-cx * K, -cy * K);
  const r = d / 2, bw = small ? .8 : 1.1;
  ctx.strokeStyle = color;
  ctx.lineWidth = bw * K; ctx.beginPath(); ctx.arc(cx * K, cy * K, (r - bw / 2) * K, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = (small ? .3 : .35) * K; ctx.beginPath(); ctx.arc(cx * K, cy * K, (r - bw - (small ? 1.15 : 1.57)) * K, 0, Math.PI * 2); ctx.stroke();
  const o = { color, align: 'center', weight: 700 };
  utext(ctx, K, top, cx, cy - (small ? 4.6 : 6.6), { ...o, pt: small ? 5.5 : 7, sp: small ? 1.2 : 1.8 });
  let bigPt = small ? 15 : 24;
  while (umeasure(ctx, K, big, { fam: 'UAnton', pt: bigPt }) > d - (small ? 6 : 9) && bigPt > 8) bigPt -= .5;
  utext(ctx, K, big, cx, cy + (small ? 2.4 : 3.6), { color, align: 'center', fam: 'UAnton', pt: bigPt });
  bot.forEach((line, i) => utext(ctx, K, line.toUpperCase(), cx, cy + (small ? 6.6 + i * 2.3 : 9.6 + i * 3), { ...o, pt: small ? 5.4 : 7.2, sp: small ? .6 : 1.2 }));
  ctx.restore();
}

function drawSlice(ctx, K, x, y, size) {
  const s = size / 60 * K;
  ctx.save(); ctx.translate(x * K, y * K); ctx.scale(s, s);
  const P = (d, c) => { ctx.fillStyle = c; ctx.fill(new Path2D(d)); };
  P('M6 10 Q30 2 54 10 L30 56 Z', '#E9B64A');
  P('M6 10 Q30 2 54 10 L51 16 Q30 9 9 16 Z', '#C98A2E');
  ctx.fillStyle = UC.tomato;
  [[24, 22, 4.2], [36, 27, 3.8], [29, 38, 3.4]].forEach(([a, b, r]) => { ctx.beginPath(); ctx.arc(a, b, r, 0, Math.PI * 2); ctx.fill(); });
  P('M38 17 q3 -1 4 2 q-3 1 -4 -2z', UC.basil);
  ctx.restore();
}

function drawCertificate(ctx, K, M, c) {
  const W = 297, H = 210;
  ctx.fillStyle = UC.paper; ctx.fillRect(0, 0, W * K, H * K);
  // Tischdecke
  ctx.fillStyle = UC.cloth; ctx.fillRect(0, 0, W * K, 15 * K);
  ctx.fillStyle = 'rgba(200,54,29,.55)';
  for (let x = 0; x < W; x += 10) ctx.fillRect(x * K, 0, 5 * K, 15 * K);
  ctx.fillRect(0, 5 * K, W * K, 5 * K);
  ctx.fillStyle = UC.tomato; ctx.fillRect(0, 15 * K, W * K, .8 * K);

  // ---- linke Spalte ----
  const L0 = 16, LW = 104;
  utext(ctx, K, M.event.toUpperCase(), L0, 28.6, { pt: 9, weight: 700, sp: 2.6, color: UC.tomato });
  utext(ctx, K, 'Urkunde', L0, 43.5, { fam: 'UPacifico', pt: 34, color: UC.tomato });
  utext(ctx, K, 'für', L0, 50.2, { pt: 10, style: 'italic', color: UC.mute });
  const name = c.p.name.toUpperCase();
  let fs = name.length <= 6 ? 78 : name.length <= 9 ? 66 : name.length <= 12 ? 54 : 42;
  while (umeasure(ctx, K, name, { fam: 'UAnton', pt: fs, sp: .5 }) > LW && fs > 20) fs -= 1;
  const nameBase = 52 + fs * PT_MM * .86;
  utext(ctx, K, name, L0, nameBase, { fam: 'UAnton', pt: fs, sp: .5 });
  // Startnummer
  const bib = /^\d+$/.test(c.p.bib || '') ? c.p.bib.padStart(2, '0') : (c.p.bib || '—');
  const by = nameBase + 4;
  const lw = umeasure(ctx, K, 'STARTNUMMER', { pt: 7.5, weight: 700, sp: 1.5 });
  const bw = umeasure(ctx, K, bib, { fam: 'UMono', pt: 13, weight: 500 });
  urect(ctx, K, L0, by, lw + bw + 8.5, 7.6, 1.2, null, UC.ink, .5);
  utext(ctx, K, 'STARTNUMMER', L0 + 3, by + 5, { pt: 7.5, weight: 700, sp: 1.5 });
  utext(ctx, K, bib, L0 + 5.5 + lw, by + 5.5, { fam: 'UMono', pt: 13, weight: 500 });
  // Stempel
  const sy = by + 7.6 + 7 + 22;
  if (c.places.length) {
    const [k, n] = [c.places[0].kind, c.places[0].n];
    drawStamp(ctx, K, L0 + 22, sy, 44, PLACE_COLOR[k], '★ ★ ★', `${n}. PLATZ`, [CERT_TITLES[k]], -9, false);
    c.places.slice(1, 3).forEach((pl, i) => {
      drawStamp(ctx, K, L0 + 44 + 5 + 15.5 + i * 33, sy + 2, 31, PLACE_COLOR[pl.kind], '★ ★ ★', `${pl.n}. PLATZ`, CERT_TITLES[pl.kind].replace('wertung', '-|wertung').replace('Kids--', 'Kids-').split('|'), 7, true);
    });
  } else if (c.kid) {
    drawStamp(ctx, K, L0 + 22, sy, 44, PLACE_COLOR.fin, 'Pace & Pizza', c.row.done > 0 ? 'FINISHER' : 'DABEI!', [c.row.done > 0 ? c.fin : 'mitgelaufen'], -9, false);
  }
  utext(ctx, K, c.cheer, L0, 186, { fam: 'UPacifico', pt: 24, color: UC.basil, rot: -3 });

  // ---- rechte Spalte ----
  const R0 = 134, R1 = 281;
  const n = c.bars.length;
  const head = M.mode === 'los' || M.mode === 'pace' ? `Deine ${n} ${n === 1 ? 'Runde' : 'Runden'}` : `Deine ${n} Runden`;
  const hw = utext(ctx, K, head.toUpperCase(), R0, 28.6, { pt: 9, weight: 700, sp: 2.4 });
  ctx.fillStyle = UC.ink; ctx.fillRect((R0 + hw + 3) * K, 27.3 * K, (R1 - R0 - hw - 3) * K, .35 * K);

  const top = 33, AV = 92;
  let chartH;
  if (n <= 10) chartH = drawRows(ctx, K, c, R0, R1, top, AV);
  else chartH = drawColumns(ctx, K, c, R0, R1, top, AV);

  // Kennzahlen
  const yS = top + chartH + 9, hS = 27;
  const ws = [1.35, 1, 1], tot = 3.35, gap = 3, avail = R1 - R0 - 2 * gap;
  let x = R0;
  c.stats.forEach((st, i) => {
    const w = avail * ws[i] / tot;
    if (st.dark) urect(ctx, K, x, yS, w, hS, 1.5, UC.ink, null);
    else urect(ctx, K, x, yS, w, hS, 1.5, null, UC.ink, .4);
    const col = st.dark ? UC.paper : UC.ink;
    utext(ctx, K, st.label.toUpperCase(), x + 4, yS + 6.4, { pt: 7.5, weight: 700, sp: 1.6, color: col });
    let vpt = st.dark ? 34 : 24;
    while (umeasure(ctx, K, st.value, { fam: 'UAnton', pt: vpt }) > w - 8 && vpt > 10) vpt -= 1;
    utext(ctx, K, st.value, x + 4, yS + (st.dark ? 20.5 : 18.5), { fam: 'UAnton', pt: vpt, color: st.red ? UC.tomato : col });
    if (st.sub) utext(ctx, K, st.sub, x + 4, yS + 24.6, { pt: 7.5, color: col, alpha: .75 });
    x += w + gap;
  });
  // Satz zur Leistung
  let gx = R0;
  c.gain.forEach(part => {
    gx += utext(ctx, K, part.t, gx, yS + hS + 9, part.mono ? { fam: 'UMono', weight: 500, pt: 12 } : { pt: 12, style: 'italic' });
  });

  // Fußzeile
  ctx.strokeStyle = UC.line; ctx.lineWidth = .35 * K; ctx.setLineDash([1.2 * K, 1.2 * K]);
  ctx.beginPath(); ctx.moveTo(16 * K, 192 * K); ctx.lineTo(281 * K, 192 * K); ctx.stroke(); ctx.setLineDash([]);
  utext(ctx, K, M.foot, 16, 199, { pt: 8.5, sp: .6, color: UC.mute });
  drawSlice(ctx, K, 272, 193.5, 9);
}

// Runden als waagerechte Balken (bis 10 Runden)
function drawRows(ctx, K, c, R0, R1, top, AV) {
  const n = c.bars.length;
  let gap = 3.6, h = 14.5;
  if (n * h + (n - 1) * gap > AV) { gap = 2.4; h = (AV - (n - 1) * gap) / n; }
  const tx = R0 + 13, tw = R1 - 35 - tx;
  const mx = Math.max(1, ...c.bars.map(b => Math.max((b.sec || 0) + (b.pen || 0), b.lim || 0)));
  const small = h < 11;
  c.bars.forEach((b, i) => {
    const y = top + i * (h + gap);
    utext(ctx, K, b.label, R0, y + h / 2 + (small ? 2 : 2.7), { fam: 'UAnton', pt: small ? 13 : 17 });
    // Spur mit feinen Linien
    ctx.fillStyle = 'rgba(34,28,24,.07)';
    for (let k = 1; k < 10; k++) ctx.fillRect((tx + tw * k / 10) * K, y * K, .25 * K, h * K);
    ctx.fillStyle = UC.line; ctx.fillRect(tx * K, (y + h - .3) * K, tw * K, .3 * K);
    if (b.cls === 'empty') {
      utext(ctx, K, b.tag, tx + 2.5, y + h / 2 + 1, { pt: 8, color: UC.mute });
    } else {
      const late = b.cls === 'late';
      const w = Math.max(1, tw * (late && b.sec == null ? b.lim : b.sec) / mx);
      const col = { base: UC.ink, ok: UC.basil, bad: UC.tomato, late: UC.tomato }[b.cls];
      if (late && b.sec == null) hatch(ctx, K, tx, y, w, h, UC.tomato);
      else urect(ctx, K, tx, y, w, h, .8, col, null);
      let tag = b.tag;
      if (b.pen) {
        const pw = tw * b.pen / mx;
        hatch(ctx, K, tx + w, y, pw, h, UC.tomato);
        if (pw >= 13) utext(ctx, K, '+' + fmtTime(b.pen), tx + w + pw / 2, y + h / 2 + 1.1, { fam: 'UMono', weight: 500, pt: 8.5, color: UC.tomato, align: 'center' });
        else tag += ' · Strafe +' + fmtTime(b.pen);
      } else if (b.cls === 'bad') tag += ' · keine Strafe';
      utext(ctx, K, tag, tx + 2.5, y + h / 2 + 1.1, { pt: small ? 7 : 8, weight: 700, color: late && b.sec == null ? UC.tomato : '#fff', sp: .4 });
    }
    if (b.lim) { // Limit-Markierung
      const lx = tx + tw * b.lim / mx;
      ctx.strokeStyle = UC.ink; ctx.lineWidth = .4 * K; ctx.setLineDash([.8 * K, .8 * K]);
      ctx.beginPath(); ctx.moveTo(lx * K, (y - 1) * K); ctx.lineTo(lx * K, (y + h + 1) * K); ctx.stroke(); ctx.setLineDash([]);
    }
    if (b.sec != null) {
      utext(ctx, K, fmtTime(b.sec), R1, y + h / 2 + (small ? 1.2 : 1.6), { fam: 'UMono', weight: 500, pt: small ? 13 : 17, align: 'right', color: b.cls === 'late' ? UC.tomato : UC.ink });
      if (b.pace && !small) utext(ctx, K, `${b.pace} min/km`, R1, y + h / 2 + 5, { pt: 7.5, color: UC.mute, align: 'right' });
    }
  });
  return n * h + (n - 1) * gap;
}

// Viele Runden (Last One Standing): senkrechte Säulen
function drawColumns(ctx, K, c, R0, R1, top, AV) {
  const n = c.bars.length, gap = n > 24 ? .8 : 1.6;
  const cw = (R1 - R0 - (n - 1) * gap) / n;
  const base = top + AV - 6, hmax = AV - 12;
  const mx = Math.max(1, ...c.bars.map(b => Math.max(b.sec || 0, b.lim || 0)));
  ctx.fillStyle = UC.line; ctx.fillRect(R0 * K, base * K, (R1 - R0) * K, .3 * K);
  c.bars.forEach((b, i) => {
    const x = R0 + i * (cw + gap);
    if (b.sec != null) {
      const h = hmax * b.sec / mx;
      urect(ctx, K, x, base - h, cw, h, .6, b.cls === 'late' ? UC.tomato : UC.basil, null);
      if (cw >= 4.2) utext(ctx, K, fmtTime(b.sec), x + cw / 2 + 1.2, base - 2, { fam: 'UMono', weight: 500, pt: Math.min(8, cw * 1.6), color: '#fff', rot: -90 });
    } else if (b.lim) {
      hatch(ctx, K, x, base - hmax * b.lim / mx, cw, hmax * b.lim / mx, UC.tomato);
    }
    if (b.lim) {
      ctx.fillStyle = UC.ink; ctx.fillRect((x - .3) * K, (base - hmax * b.lim / mx) * K, (cw + .6) * K, .4 * K);
    }
    if (n <= 30 || i % 2 === 0) utext(ctx, K, String(i + 1), x + cw / 2, base + 4.2, { pt: n > 24 ? 6 : 7, weight: 700, align: 'center', color: UC.mute });
  });
  utext(ctx, K, 'Säule = Rundenzeit · Strich = Zeitlimit', R0, top + AV + 2.5, { pt: 7, color: UC.mute });
  return AV + 3;
}

async function certCanvas(M, c, dpi) {
  await loadPrintFonts();
  const K = dpi / 25.4;
  const cv = document.createElement('canvas');
  cv.width = Math.round(297 * K); cv.height = Math.round(210 * K);
  drawCertificate(cv.getContext('2d'), K, M, c);
  return cv;
}

/* ---------------------------------------------------------------
   Kleiner PDF-Baukasten (ohne Bibliothek)
   --------------------------------------------------------------- */

const PDF_W = {
  H: [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,556,556,222,556,333,1000,556,556,333,1000,667,333,1000,556,611,556,556,222,222,333,333,350,556,1000,333,1000,500,333,944,556,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],
  HB: [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,556,611,278,556,500,1000,556,556,333,1000,667,333,1000,611,611,611,611,278,278,500,500,350,556,1000,333,1000,556,333,944,611,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556]
};

function pdfStr(str) {
  // Text in WinAnsi (Windows-1252) – deckt deutsche Umlaute ab
  const map = { '€': 128, '‚': 130, '„': 132, '…': 133, '–': 150, '—': 151, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '™': 153 };
  let out = '';
  for (const ch of String(str)) {
    let c = ch.charCodeAt(0);
    if (map[ch]) c = map[ch];
    else if (c > 255 || (c >= 128 && c < 160)) c = 63;
    const b = String.fromCharCode(c);
    out += b === '(' || b === ')' || b === '\\' ? '\\' + b : b;
  }
  return out;
}
function pdfWidth(str, size, bold) {
  const t = PDF_W[bold ? 'HB' : 'H'];
  let w = 0;
  for (const ch of String(str)) {
    let c = ch.charCodeAt(0);
    if (c < 32 || c > 255) c = 63;
    w += t[c - 32] || 556;
  }
  return w * size / 1000;
}

class PdfPage {
  constructor(wMm, hMm) { this.w = wMm * 72 / 25.4; this.h = hMm * 72 / 25.4; this.ops = []; this.images = []; }
  // Koordinaten in mm, oben links = 0/0
  X(mm) { return (mm * 72 / 25.4).toFixed(2); }
  Y(mm) { return (this.h - mm * 72 / 25.4).toFixed(2); }
  text(str, x, y, size, { bold = false, align = 'left', gray = 0 } = {}) {
    const w = pdfWidth(str, size, bold) * 25.4 / 72;
    const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    this.ops.push(`${gray} g BT /${bold ? 'F2' : 'F1'} ${size} Tf ${this.X(x0)} ${this.Y(y)} Td (${pdfStr(str)}) Tj ET`);
    return w;
  }
  fit(str, maxMm, size, bold) { // Text kürzen, bis er passt
    let s = String(str);
    while (s.length > 1 && pdfWidth(s, size, bold) * 25.4 / 72 > maxMm) s = s.slice(0, -1);
    return s === String(str) ? s : s.replace(/\s+$/, '') + '.';
  }
  rect(x, y, w, h, { fill = null, stroke = null, lw = .2, dash = null } = {}) {
    const k = 72 / 25.4;
    let op = `${(x * k).toFixed(2)} ${(this.h - (y + h) * k).toFixed(2)} ${(w * k).toFixed(2)} ${(h * k).toFixed(2)} re`;
    const pre = [];
    if (fill != null) pre.push(`${fill} g`);
    if (stroke != null) pre.push(`${stroke} G ${(lw * k).toFixed(2)} w ${dash ? `[${dash.map(d => (d * k).toFixed(2)).join(' ')}] 0 d` : '[] 0 d'}`);
    this.ops.push(`${pre.join(' ')} ${op} ${fill != null && stroke != null ? 'B' : fill != null ? 'f' : 'S'}`);
  }
  line(x1, y1, x2, y2, { gray = 0, lw = .2, dash = null } = {}) {
    const k = 72 / 25.4;
    this.ops.push(`${gray} G ${(lw * k).toFixed(2)} w ${dash ? `[${dash.map(d => (d * k).toFixed(2)).join(' ')}] 0 d` : '[] 0 d'} ${this.X(x1)} ${this.Y(y1)} m ${this.X(x2)} ${this.Y(y2)} l S`);
  }
  qr(code, x, y, size) { // QR-Code als Vektor, inkl. 4 Module Ruhezone innerhalb von size
    const q = qrcode(0, 'H');
    q.addData(code, 'Alphanumeric');
    q.make();
    const n = q.getModuleCount(), mod = size / (n + 8), k = 72 / 25.4;
    const parts = ['0 g'];
    for (let r = 0; r < n; r++) {
      let c = 0;
      while (c < n) {
        if (!q.isDark(r, c)) { c++; continue; }
        let e = c; while (e < n && q.isDark(r, e)) e++;
        const px = (x + (c + 4) * mod) * k, py = this.h - (y + (r + 4 + 1) * mod) * k;
        parts.push(`${px.toFixed(3)} ${py.toFixed(3)} ${((e - c) * mod * k + .02).toFixed(3)} ${(mod * k + .02).toFixed(3)} re`);
        c = e;
      }
    }
    parts.push('f');
    this.ops.push(parts.join('\n'));
  }
  image(jpegBytes, pxW, pxH) { // ganze Seite
    const name = 'Im' + this.images.length;
    this.images.push({ name, bytes: jpegBytes, pxW, pxH });
    this.ops.push(`q ${this.w.toFixed(2)} 0 0 ${this.h.toFixed(2)} 0 0 cm /${name} Do Q`);
  }
}

function pdfBuild(pages, title = '') {
  const enc = s => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; return b; };
  const chunks = [], offsets = [];
  let len = 0;
  const push = b => { if (typeof b === 'string') b = enc(b); chunks.push(b); len += b.length; };
  const objs = []; // [id, parts]
  let nextId = 1;
  const reserve = () => nextId++;
  const catalog = reserve(), pagesId = reserve(), f1 = reserve(), f2 = reserve(), info = reserve();
  const kids = [];
  const body = [];
  pages.forEach(pg => {
    const pid = reserve(), cid = reserve();
    kids.push(pid);
    const xo = pg.images.map(im => ({ ...im, id: reserve() }));
    const content = pg.ops.join('\n');
    body.push([pid, `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pg.w.toFixed(2)} ${pg.h.toFixed(2)}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >>${xo.length ? ` /XObject << ${xo.map(im => `/${im.name} ${im.id} 0 R`).join(' ')} >>` : ''} >> /Contents ${cid} 0 R >>`]);
    body.push([cid, `<< /Length ${content.length} >>\nstream\n`, content, '\nendstream']);
    xo.forEach(im => body.push([im.id, `<< /Type /XObject /Subtype /Image /Width ${im.pxW} /Height ${im.pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length} >>\nstream\n`, im.bytes, '\nendstream']));
  });
  objs.push([catalog, `<< /Type /Catalog /Pages ${pagesId} 0 R >>`]);
  objs.push([pagesId, `<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`]);
  objs.push([f1, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>']);
  objs.push([f2, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>']);
  objs.push([info, `<< /Title (${pdfStr(title)}) /Producer (Pace & Pizza App) >>`]);
  objs.push(...body);
  objs.sort((a, b) => a[0] - b[0]);
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  objs.forEach(([id, ...parts]) => {
    offsets[id] = len;
    push(`${id} 0 obj\n`);
    parts.forEach(p => push(p));
    push('\nendobj\n');
  });
  const xref = len;
  let x = `xref\n0 ${nextId}\n0000000000 65535 f \n`;
  for (let i = 1; i < nextId; i++) x += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  push(x + `trailer\n<< /Size ${nextId} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(len);
  let o = 0; chunks.forEach(c => { out.set(c, o); o += c.length; });
  return out;
}

function canvasJpeg(cv, q = .9) {
  return new Promise((res, rej) => cv.toBlob(b => b ? b.arrayBuffer().then(a => res(new Uint8Array(a))) : rej(new Error('Bild konnte nicht erzeugt werden')), 'image/jpeg', q));
}

const CERT_DPI = 200;
async function certPdf(ids, onProgress) {
  const M = certModel(state);
  const list = ids.map(id => M.rows.find(c => c.p.id === id)).filter(Boolean);
  const pages = [];
  for (let i = 0; i < list.length; i++) {
    if (onProgress) onProgress(i + 1, list.length);
    const cv = await certCanvas(M, list[i], CERT_DPI);
    const pg = new PdfPage(297, 210);
    pg.image(await canvasJpeg(cv), cv.width, cv.height);
    pages.push(pg);
    cv.width = cv.height = 1; // Speicher freigeben (wichtig auf dem iPad)
    await new Promise(r => setTimeout(r, 0));
  }
  return pdfBuild(pages, `Urkunden ${M.event}`);
}

/* ---------------------------------------------------------------
   QR-Codes drucken
   --------------------------------------------------------------- */

function qrCodeFor(p) {
  const n = parseInt(p.bib, 10);
  return /^\d+$/.test(p.bib || '') ? 'PP' + String(n).padStart(2, '0') : p.id;
}

// A4 hoch, 2 × 4 Karten pro Seite, mit Schnittlinien. Erste Karte: Start-Karte für die Rennleitung.
function qrCardsPdf(s) {
  const people = [...s.participants].sort(byBib);
  const items = [{ start: true }, ...people.map(p => ({ p }))];
  const pages = [];
  const CWd = 90, CHt = 66, X0 = 15, Y0 = 16;
  items.forEach((it, i) => {
    if (i % 8 === 0) pages.push(new PdfPage(210, 297));
    const pg = pages[pages.length - 1], k = i % 8;
    const x = X0 + (k % 2) * CWd, y = Y0 + Math.floor(k / 2) * CHt;
    pg.rect(x, y, CWd, CHt, { stroke: .75, lw: .2, dash: [1.5, 1.5] });
    const code = it.start ? 'PPSTART' : qrCodeFor(it.p);
    pg.qr(code, x + 3, y + (CHt - 50) / 2, 50);
    const tx = x + 55, tw = CWd - 58;
    if (it.start) {
      pg.text('START-KARTE', tx, y + 16, 12, { bold: true });
      pg.text('Rennleitung', tx, y + 22, 9, { gray: .35 });
      pg.text('Scannen startet', tx, y + 34, 9);
      pg.text('die nächste Runde', tx, y + 38.5, 9);
      pg.text('(mit Countdown).', tx, y + 43, 9);
    } else {
      const bib = /^\d+$/.test(it.p.bib || '') ? it.p.bib.padStart(2, '0') : (it.p.bib || '–');
      pg.text('STARTNUMMER', tx, y + 13, 7, { bold: true, gray: .35 });
      pg.text(bib, tx, y + 31, 34, { bold: true });
      const parts = it.p.name.trim().split(/\s+/);
      pg.text(pg.fit(parts[0], tw, 13, true), tx, y + 41, 13, { bold: true });
      if (parts.length > 1) pg.text(pg.fit(parts.slice(1).join(' '), tw, 10, false), tx, y + 46.5, 10);
    }
    pg.text(code, tx, y + CHt - 8, 8, { gray: .35 });
    pg.text(pg.fit(s.settings.eventName || '', tw, 6.5, false), tx, y + CHt - 4.5, 6.5, { gray: .5 });
  });
  return pdfBuild(pages, 'QR-Karten');
}

// Etiketten 30 × 20 mm auf A4 (6 × 13), QR 18 mm mit Ruhezone, daneben Startnummer und Vorname
function qrLabelsPdf(s) {
  const people = [...s.participants].sort(byBib);
  const items = [...people.map(p => ({ p })), { start: true }];
  const pages = [];
  const LW = 30, LH = 20, COLS = 6, ROWS = 13, X0 = 15, Y0 = 18.5, PER = COLS * ROWS;
  items.forEach((it, i) => {
    if (i % PER === 0) {
      const pg = new PdfPage(210, 297);
      for (let c = 0; c <= COLS; c++) pg.line(X0 + c * LW, Y0, X0 + c * LW, Y0 + ROWS * LH, { gray: .8, lw: .1 });
      for (let r = 0; r <= ROWS; r++) pg.line(X0, Y0 + r * LH, X0 + COLS * LW, Y0 + r * LH, { gray: .8, lw: .1 });
      pg.text('Etiketten 30 × 20 mm · beim Drucken „Tatsächliche Größe“ / 100 % wählen', X0, Y0 - 6, 7, { gray: .45 });
      pages.push(pg);
    }
    const pg = pages[pages.length - 1], k = i % PER;
    const x = X0 + (k % COLS) * LW, y = Y0 + Math.floor(k / COLS) * LH;
    const code = it.start ? 'PPSTART' : qrCodeFor(it.p);
    pg.qr(code, x + 1, y + 1, 18);
    if (it.start) {
      pg.text('START', x + 24.5, y + 11.5, 8, { bold: true, align: 'center' });
    } else {
      const bib = /^\d+$/.test(it.p.bib || '') ? it.p.bib.padStart(2, '0') : (it.p.bib || '');
      pg.text(bib, x + 24.5, y + 11, 14, { bold: true, align: 'center' });
      pg.text(pg.fit(it.p.name.trim().split(/\s+/)[0], 10, 5.5, false), x + 24.5, y + 15.5, 5.5, { align: 'center' });
    }
  });
  return pdfBuild(pages, 'QR-Etiketten');
}

/* ---------------------------------------------------------------
   Oberfläche: Karte in den Einstellungen und Aktionen
   --------------------------------------------------------------- */

let certPick = null;                  // ausgewählte Person für die Vorschau
let certPreview = { key: '', url: '' };
let printBusy = false;

function renderPrintCard() {
  if (!state.participants.length) return '';
  const M = certModel(state);
  const order = M.rows.map(c => c.p);
  if (!certPick || !findP(state, certPick)) certPick = order[0].id;
  const opts = order.map(p => `<option value="${p.id}"${p.id === certPick ? ' selected' : ''}>${esc(bibLabel(p))} · ${esc(p.name)}</option>`).join('');
  const kids = state.participants.filter(p => p.kid).length;
  const key = certPick + '|' + JSON.stringify(M.rows.find(c => c.p.id === certPick)) + M.foot + M.event;
  const img = certPreview.key === key && certPreview.url ? `<img class="cert-img" src="${certPreview.url}" alt="Vorschau Urkunde">` : '<div class="cert-img cert-wait">Vorschau wird erstellt …</div>';
  if (certPreview.key !== key) setTimeout(() => updateCertPreview(key), 0);
  return `<section class="card" id="print-card">
    <h2>Urkunden &amp; QR-Codes</h2>
    ${M.live ? '<p class="hint" style="margin:0 0 12px"><b>Das Rennen läuft noch</b> – die Urkunden zeigen den aktuellen Stand.</p>' : ''}
    <div class="cert-wrap">
      <div class="cert-prev">${img}</div>
      <div class="cert-side">
        <label class="field"><span>Vorschau für</span><select id="cert-pick">${opts}</select></label>
        <div class="btn-col">
          <button class="btn" data-action="cert-one" ${printBusy ? 'disabled' : ''}>Diese Urkunde (PDF)</button>
          <button class="btn primary" data-action="cert-all" ${printBusy ? 'disabled' : ''}>Alle Urkunden in einer PDF</button>
          <button class="btn" data-action="cert-each" ${printBusy ? 'disabled' : ''}>Alle als einzelne PDFs</button>
        </div>
      </div>
    </div>
    <p class="hint">A4 quer. Platzierungen stehen nur bei Platz 1–3 (Gesamt${modeOf(state) === 'pizza' ? ', Präzision' : ''} und Kids-Wertung), alle anderen bekommen ihre Zeiten. Kinder ohne Podestplatz bekommen einen Finisher-Stempel. ${kids ? `<b>${kids} ${kids === 1 ? 'Kind' : 'Kinder'}</b> markiert` : 'Kinder in der Teilnehmerliste mit <b>Kind</b> markieren'} – das ergibt die Kids-Wertung. Drucken: im Teilen-Menü „Drucken“ wählen, Größe 100 %.</p>
    <div class="set-row" style="margin-top:6px">
      <div><b>QR-Codes zum Scannen</b><span>Inhalt: <code>PP</code> + Startnummer (z. B. <code>PP07</code>) und die Start-Karte <code>PPSTART</code>. Passend zum Bluetooth-Scanner.</span></div>
    </div>
    <div class="btn-row">
      <button class="btn" data-action="qr-cards" ${printBusy ? 'disabled' : ''}>QR-Karten (A4, 8 pro Seite)</button>
      <button class="btn" data-action="qr-labels" ${printBusy ? 'disabled' : ''}>QR-Etiketten 30 × 20 mm</button>
    </div>
  </section>`;
}

async function updateCertPreview(key) {
  if (certPreview.pending === key) return;
  certPreview.pending = key;
  try {
    const M = certModel(state);
    const c = M.rows.find(r => r.p.id === certPick);
    if (!c) return;
    const cv = await certCanvas(M, c, 60);
    const url = cv.toDataURL('image/jpeg', .85);
    certPreview = { key, url };
    const box = document.querySelector('#print-card .cert-prev');
    if (box) box.innerHTML = `<img class="cert-img" src="${url}" alt="Vorschau Urkunde">`;
  } catch (e) { console.error(e); certPreview.pending = null; }
}

function fileSafe(name) {
  return String(name).normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'Teilnehmer';
}

async function sharePdfs(files) {
  // files: [{ name, bytes }]
  const fs = files.map(f => new File([f.bytes], f.name, { type: 'application/pdf' }));
  try {
    if (navigator.canShare && navigator.canShare({ files: fs })) {
      await navigator.share({ files: fs, title: files.length === 1 ? files[0].name : `${files.length} PDFs` });
      return;
    }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  for (const [i, f] of fs.entries()) {
    if (i) await new Promise(r => setTimeout(r, 400));
    const url = URL.createObjectURL(f);
    const a = document.createElement('a');
    a.href = url; a.download = f.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
}

async function runPrint(action, id) {
  if (printBusy) { toast('Einen Moment – die PDF wird noch erstellt.'); return; }
  printBusy = true;
  render();
  const progress = (i, n) => toast(`Urkunden werden erstellt … ${i}/${n}`);
  try {
    const M = certModel(state);
    const ev = fileSafe(M.event);
    if (action === 'cert-one') {
      const p = findP(state, id || certPick);
      const bytes = await certPdf([p.id]);
      await sharePdfs([{ name: `Urkunde-${fileSafe(p.name)}.pdf`, bytes }]);
    } else if (action === 'cert-all') {
      const bytes = await certPdf(M.rows.map(c => c.p.id), progress);
      await sharePdfs([{ name: `Urkunden-${ev}.pdf`, bytes }]);
    } else if (action === 'cert-each') {
      const files = [];
      for (let i = 0; i < M.rows.length; i++) {
        progress(i + 1, M.rows.length);
        const p = M.rows[i].p;
        files.push({ name: `Urkunde-${fileSafe(p.name)}.pdf`, bytes: await certPdf([p.id]) });
      }
      await sharePdfs(files);
    } else if (action === 'qr-cards') {
      await sharePdfs([{ name: `QR-Karten-${ev}.pdf`, bytes: qrCardsPdf(state) }]);
    } else if (action === 'qr-labels') {
      await sharePdfs([{ name: `QR-Etiketten-30x20-${ev}.pdf`, bytes: qrLabelsPdf(state) }]);
    }
  } catch (e) {
    console.error(e);
    toast('PDF konnte nicht erstellt werden: ' + (e && e.message ? e.message : e), true);
  } finally {
    printBusy = false;
    render();
  }
}
