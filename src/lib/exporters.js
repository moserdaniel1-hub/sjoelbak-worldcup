// Exporte: Excel/CSV (Spieler), PDF (Ranglisten), JSON-Backup, öffentlicher Live-Snapshot
import { downloadBlob, displayName, fmtDate, fmtTime, slug } from './utils';
import { eventRanking, worldcupStandings, records, eventStats, rankPoints, wcCell, isEventEnded, worldcupRevealed, seasonComplete } from './ranking';
import { getMediaBlob, putMediaBlob, blobToDataUrl, dataUrlToBlob } from './media';
import { dataOf, getState } from './store';

const playerRows = (players, config, seriesByPlayer) =>
  [...players].sort((a, b) => a.nr - b.nr).map((p) => ({
    'Start-Nr': p.nr,
    Nachname: p.last,
    Vorname: p.first,
    Markierung: p.dupMark || '',
    Kategorie: config.categories.find((c) => c.id === p.category)?.name || p.category,
    'E-Mail': p.email || '',
    Telefon: p.phone || '',
    Strasse: p.street || '',
    'PLZ / Ort': p.city || '',
    Verein: p.club || '',
    Vermerk: p.note || '',
    'Öffentlich (Einwilligung)': p.consent === false ? 'Nein' : 'Ja',
    'Serien total': seriesByPlayer.get(p.id) || 0,
  }));

function countSeries(series) {
  const m = new Map();
  for (const s of series) m.set(s.playerId, (m.get(s.playerId) || 0) + 1);
  return m;
}

export async function exportPlayersXlsx(state) {
  const XLSX = await import('xlsx');
  const d = dataOf(state);
  const ws = XLSX.utils.json_to_sheet(playerRows(d.players, state.config, countSeries(d.series)));
  ws['!cols'] = [8, 18, 14, 10, 12, 28, 18, 24, 20, 20, 30, 12, 10].map((w) => ({ wch: w }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Spieler');
  // Zusatzblatt: alle Serien
  const pmap = new Map(d.players.map((p) => [p.id, p]));
  const evName = (id) => state.config.events.find((e) => e.id === id)?.name || id;
  const rows = d.series.map((s) => ({ Event: evName(s.eventId), Zeit: fmtTime(s.ts), 'Start-Nr': pmap.get(s.playerId)?.nr, Name: displayName(pmap.get(s.playerId)), B1: s.b1, B2: s.b2, B3: s.b3, Total: s.total }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Serien');
  XLSX.writeFile(wb, `${slug(state.config.title)}-spieler.xlsx`);
}

export function exportPlayersCsv(state) {
  const d = dataOf(state);
  const rows = playerRows(d.players, state.config, countSeries(d.series));
  const head = Object.keys(rows[0] || { 'Start-Nr': '' });
  const esc = (v) => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = [head.join(';'), ...rows.map((r) => head.map((h) => esc(r[h])).join(';'))].join('\r\n');
  downloadBlob(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }), `${slug(state.config.title)}-spieler.csv`);
}

/** Öffentlicher Datenstand (ohne Kontaktdaten) – für /live, QR & Online-Sync */
export function publicSnapshot(state) {
  const d = dataOf(state);
  const c = state.config;
  return {
    kind: 'sjoelbak-public', generatedAt: Date.now(),
    config: { title: c.title, season: c.season, venueName: c.venueName, venueType: c.venueType, address: c.address, locationShort: c.locationShort,
      website: c.website, events: c.events, activeEventId: c.activeEventId, categories: c.categories, entryFee: c.entryFee, currency: c.currency,
      maxPerBoard: c.maxPerBoard, topN: c.topN, points: c.points, pointsRest: c.pointsRest, bonusHighscore: c.bonusHighscore, dropResults: c.dropResults,
      show: { newsText: c.show.newsText }, tickerExtra: c.tickerExtra,
      music: { enabled: !!c.music?.enabled, volume: c.music?.volume ?? 35 },
      worldcupSecret: c.worldcupSecret !== false,
      logoId: c.logoId, bgImageId: c.bgImageId, bgMode: c.bgMode, bgDim: c.bgDim },
    players: d.players.map((p) => p.consent === false
      ? { id: p.id, nr: p.nr, first: '', last: `Spieler #${p.nr}`, category: p.category, dupMark: '', consent: true }
      : { id: p.id, nr: p.nr, first: p.first, last: p.last, category: p.category, dupMark: p.dupMark || '', consent: true }),
    series: d.series.map(({ id, eventId, playerId, b1, b2, b3, total, ts }) => ({ id, eventId, playerId, b1, b2, b3, total, ts })),
    eventState: d.eventState,
  };
}

// ---------- PDF im TV-Look (dunkelblau/gold, Emblem, Sponsoren) ----------
const PDF = { bg: [7, 16, 41], panel: [15, 29, 61], alt: [19, 36, 74], head: [26, 44, 86], gold: [232, 196, 106], gold2: [243, 207, 109],
  white: [255, 255, 255], slate: [148, 163, 184], dim: [90, 104, 130] };
const CAT_RGB = { gold: [232, 196, 106], red: [244, 63, 94], pink: [244, 114, 182], cyan: [34, 211, 238], blue: [96, 165, 250], green: [52, 211, 153], purple: [192, 132, 252] };
const PDF_LOGO = `${import.meta.env.BASE_URL}logo-worldcup.webp`;

/** Bild-URL → PNG (jsPDF versteht kein WebP) inkl. Seitenverhältnis */
async function pdfImage(url) {
  if (!url) return null;
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const max = 600, sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(img.naturalWidth * sc)); cv.height = Math.max(1, Math.round(img.naturalHeight * sc));
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    return { data: cv.toDataURL('image/png'), ratio: cv.width / cv.height };
  } catch { return null; }
}

/** Logo + Sponsoren für das PDF: vorhandene URLs (Gäste-Seite) oder direkt aus dem Speicher dieses Geräts */
async function pdfAssets(config, assets) {
  let logoUrl = assets?.logo || null;
  let sponsorUrls = assets?.sponsors || null;
  if (!assets) {
    const { guestSponsorIds } = await import('./publicassets');
    const url = async (id) => { const b = id ? await getMediaBlob(id) : null; return b ? URL.createObjectURL(b) : null; };
    const full = getState()?.config || config; // der öffentliche Auszug enthält keine Medienliste
    logoUrl = await url(full.logoId);
    sponsorUrls = (await Promise.all(guestSponsorIds(full).map(url))).filter(Boolean);
  }
  const [logo, ...sponsors] = await Promise.all([pdfImage(logoUrl || PDF_LOGO), ...(sponsorUrls || []).slice(0, 12).map(pdfImage)]);
  return { logo, sponsors: sponsors.filter(Boolean) };
}

/** PDF mit Tagesrangliste(n), Worldcup-Wertung und Rekorden – im Design der TV-Anzeige */
export async function exportResultsPdf(pub, eventId, { internal = false, assets = null } = {}) {
  const { jsPDF } = await import('jspdf');
  const { autoTable } = await import('jspdf-autotable');
  const c = pub.config;
  const ev = c.events.find((e) => e.id === eventId) || c.events[0];
  const { logo, sponsors } = await pdfAssets(c, assets);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  const M = 12, TOP = 46, FOOT = sponsors.length ? 32 : 14;
  const fill = (rgb) => doc.setFillColor(...rgb), color = (rgb) => doc.setTextColor(...rgb), draw = (rgb) => doc.setDrawColor(...rgb);
  const font = (size, style = 'bold') => { doc.setFont('helvetica', style); doc.setFontSize(size); };
  let subtitle = '';
  const painted = new Set();

  // Seitenrahmen: Hintergrund, Kopf mit Emblem, Fuss mit Sponsoren
  const paint = () => {
    const n = doc.internal.getCurrentPageInfo().pageNumber;
    if (painted.has(n)) return;
    painted.add(n);
    fill(PDF.bg); doc.rect(0, 0, W, H, 'F');
    fill([12, 26, 60]); doc.rect(0, 0, W, 38, 'F');
    draw(PDF.gold); doc.setLineWidth(0.8); doc.line(0, 38, W, 38);
    doc.setLineWidth(0.25); doc.line(0, 39.3, W, 39.3);
    if (logo) { const s = 30; doc.addImage(logo.data, 'PNG', M, 4, s * Math.min(1, logo.ratio), s / Math.max(1, logo.ratio)); }
    const tx = M + 36;
    color(PDF.gold); font(19); doc.text((c.title || '').toUpperCase(), tx, 15, { maxWidth: W - tx - M });
    color(PDF.slate); font(9.5, 'normal'); doc.text(`${c.venueName || ''}  •  ${c.address || ''}`, tx, 22);
    color(PDF.white); font(12); doc.text(subtitle.toUpperCase(), tx, 31, { maxWidth: W - tx - M });
    // Fuss
    if (sponsors.length) {
      const y0 = H - FOOT + 3;
      color(PDF.gold); font(7.5); doc.text('MIT UNTERSTÜTZUNG VON', W / 2, y0, { align: 'center', charSpace: 0.6 });
      const n2 = Math.min(sponsors.length, 6), gap = 3, bw = (W - 2 * M - gap * (n2 - 1)) / n2, bh = 16;
      const offset = (n - 1) * n2 % sponsors.length; // auf jeder Seite andere Sponsoren zuerst
      for (let i = 0; i < n2; i++) {
        const sp = sponsors[(offset + i) % sponsors.length];
        const x = M + i * (bw + gap), y = y0 + 2.5;
        fill(PDF.white); doc.roundedRect(x, y, bw, bh, 2, 2, 'F');
        const pad = 1.8, aw = bw - 2 * pad, ah = bh - 2 * pad;
        const w = Math.min(aw, ah * sp.ratio), h = w / sp.ratio;
        doc.addImage(sp.data, 'PNG', x + (bw - w) / 2, y + (bh - h) / 2, w, h);
      }
    }
    color(PDF.dim); font(7, 'normal');
    doc.text(`${c.website || ''}`, M, H - 4);
    doc.text(`Stand ${fmtDate(new Date().toISOString().slice(0, 10))} ${fmtTime(Date.now())}  •  Seite ${n}`, W - M, H - 4, { align: 'right' });
  };
  const newPage = (title) => { subtitle = title; doc.addPage(); paint(); };
  const tableTheme = {
    theme: 'plain', margin: { left: M, right: M, top: TOP, bottom: FOOT + 4 },
    styles: { font: 'helvetica', fontSize: 9, cellPadding: { top: 1.8, bottom: 1.8, left: 2, right: 2 }, textColor: PDF.white, fillColor: PDF.panel, lineColor: [32, 52, 96], lineWidth: { bottom: 0.15 } },
    headStyles: { fillColor: PDF.head, textColor: PDF.slate, fontStyle: 'bold', fontSize: 7.5 },
    alternateRowStyles: { fillColor: PDF.alt },
    willDrawPage: paint,
  };
  const catBar = (cat, label, y, info = null) => {
    const rgb = CAT_RGB[cat.color] || PDF.gold;
    fill(rgb); doc.roundedRect(M, y, W - 2 * M, 8, 1.5, 1.5, 'F');
    doc.rect(M, y + 4, W - 2 * M, 4, 'F');
    color(cat.color === 'gold' || !CAT_RGB[cat.color] ? [20, 20, 30] : PDF.white); font(11);
    doc.text(label.toUpperCase(), M + 3, y + 5.6, { charSpace: 0.4 });
    if (info?.series) { font(8.5); doc.text(`Ø ${info.avg} PKT.  •  ${info.participants} SPIELER  •  ${info.series} SERIEN`, W - M - 3, y + 5.6, { align: 'right' }); }
    return y + 8;
  };
  const room = (y, need) => { if (y + need > H - FOOT - 4) { newPage(subtitle); return TOP; } return y; };

  // ---- Seite 1: Tagesrangliste ----
  subtitle = `${ev.name}  •  ${fmtDate(ev.date, true)}  •  Tagesrangliste`;
  paint();
  const st = eventStats(c, pub.players, pub.series, ev.id);
  const stats = [['GESPIELTE SERIEN', st.seriesCount], ['TEILNEHMER', st.participants], ['Ø ALLE SERIEN', st.avg], ['BESTES BRETT', Math.max(...st.best)]];
  const sw = (W - 2 * M - 9) / 4;
  stats.forEach(([k, v], i) => {
    const x = M + i * (sw + 3);
    fill(PDF.panel); draw(PDF.gold); doc.setLineWidth(0.3); doc.roundedRect(x, TOP - 2, sw, 15, 2, 2, 'FD');
    color(PDF.gold2); font(15); doc.text(String(v), x + sw / 2, TOP + 6, { align: 'center' });
    color(PDF.slate); font(6.5); doc.text(k, x + sw / 2, TOP + 10.8, { align: 'center', charSpace: 0.4 });
  });
  let y = TOP + 18;
  const rk = eventRanking(pub.players, pub.series, ev.id, c.categories);
  for (const cat of c.categories) {
    const list = rk[cat.id] || [];
    y = room(y, 22);
    y = catBar(cat, `${cat.name}  –  Tagesrangliste`, y, st.byCat?.[cat.id]);
    autoTable(doc, { ...tableTheme, startY: y,
      head: [['RANG', 'NAME', 'B1', 'B2', 'B3', 'TOTAL', 'SERIEN', 'WC-PKT.']],
      body: list.length ? list.map((r) => [r.rank, displayName(r.player, true), r.best.b1, r.best.b2, r.best.b3, r.best.total, r.count, rankPoints(c, r.rank)]) : [['', 'Noch keine Resultate', '', '', '', '', '', '']],
      columnStyles: { 0: { cellWidth: 13, halign: 'center' }, 2: { halign: 'center' }, 3: { halign: 'center' }, 4: { halign: 'center' }, 5: { halign: 'center', fontStyle: 'bold', textColor: PDF.gold2 }, 6: { halign: 'center', textColor: PDF.slate }, 7: { halign: 'center', textColor: PDF.gold } },
      didParseCell: (d) => { if (d.section === 'body' && list.length && d.row.index === 0) { d.cell.styles.fontStyle = 'bold'; if (d.column.index <= 1) d.cell.styles.textColor = PDF.gold2; } if (d.section === 'head' && d.column.index !== 1) d.cell.styles.halign = 'center'; },
    });
    y = doc.lastAutoTable.finalY + 6;
  }

  // ---- Worldcup ----
  const showWc = internal || worldcupRevealed(c, pub.eventState);
  const done = c.events.filter((e) => isEventEnded(pub.eventState, e.id)).length;
  if (showWc) {
    const final = seasonComplete(c, pub.eventState);
    newPage(final ? `Worldcup-Schlussrangliste ${c.season || ''}`
      : `${internal && !worldcupRevealed(c, pub.eventState) ? 'INTERN – ' : ''}Worldcup-Stand nach ${done} von ${c.events.length} Events`);
    color(PDF.slate); font(8, 'normal');
    doc.text(final ? `Alle ${c.events.length} Events  •  ${c.dropResults} Streichresultat (in Klammern)  •  * = inkl. +${c.bonusHighscore} Bonus Tages-Highscore`
      : `Laufend zusammengezählt – Streichresultat erst am Schluss  •  * = inkl. +${c.bonusHighscore} Bonus Tages-Highscore`, M, TOP + 1);
    y = TOP + 5;
    const wc = worldcupStandings(c, pub.players, pub.series, pub.eventState);
    for (const cat of c.categories) {
      const list = wc[cat.id] || [];
      y = room(y, 22);
      y = catBar(cat, `Worldcup  ${cat.name}`, y);
      autoTable(doc, { ...tableTheme, startY: y,
        head: [['RANG', 'NAME', ...c.events.map((e, i) => `E${i + 1}`), 'TOTAL']],
        body: list.length ? list.map((r) => [r.rank, displayName(r.player, true), ...r.vals.map((v, i) => (r.played[i] && r.dropped[i] ? `(${wcCell(r, i, '*')})` : wcCell(r, i, '*'))), r.total]) : [['', 'Noch keine Resultate', ...c.events.map(() => ''), '']],
        columnStyles: { 0: { cellWidth: 13, halign: 'center' }, [2 + c.events.length]: { halign: 'center', fontStyle: 'bold', textColor: PDF.gold2 } },
        didParseCell: (d) => {
          if (d.section === 'head' && d.column.index !== 1) d.cell.styles.halign = 'center';
          if (d.section !== 'body' || !list.length) return;
          const r = list[d.row.index];
          const ei = d.column.index - 2;
          if (ei >= 0 && ei < c.events.length) { d.cell.styles.halign = 'center'; d.cell.styles.textColor = !r.played[ei] ? PDF.dim : r.dropped[ei] ? PDF.dim : PDF.white; }
          if (d.row.index === 0) { d.cell.styles.fontStyle = 'bold'; if (d.column.index <= 1) d.cell.styles.textColor = PDF.gold2; }
        },
      });
      y = doc.lastAutoTable.finalY + 6;
    }
  }

  // ---- Rekorde ----
  const rec = records(c, pub.players, pub.series);
  y = room(y, 30);
  fill(PDF.gold); doc.roundedRect(M, y, W - 2 * M, 8, 1.5, 1.5, 'F'); doc.rect(M, y + 4, W - 2 * M, 4, 'F');
  color([20, 20, 30]); font(11); doc.text('REKORDE', M + 3, y + 5.6, { charSpace: 0.4 });
  autoTable(doc, { ...tableTheme, startY: y + 8,
    head: [['KATEGORIE', '1 BRETT', 'SPIELER', '3 BRETTER', 'SPIELER']],
    body: c.categories.map((cat) => { const r = rec[cat.id]; return [cat.name, r.board?.value ?? '–', r.board ? displayName(r.board.player, true) : '–', r.total?.value ?? '–', r.total ? displayName(r.total.player, true) : '–']; }),
    columnStyles: { 1: { halign: 'center', fontStyle: 'bold', textColor: PDF.gold2 }, 3: { halign: 'center', fontStyle: 'bold', textColor: PDF.gold2 } },
  });
  y = doc.lastAutoTable.finalY + 4;
  color(PDF.dim); font(7, 'normal');
  doc.text('Tie-Breaker: höchstes Einzelbrett > früheres Brett > zweithöchstes Brett. Nur abgeschlossene Events zählen für den Worldcup.', M, Math.min(y + 2, H - FOOT - 2));
  doc.save(`${slug(c.title)}-${slug(ev.name)}-rangliste.pdf`);
}

/** JSON-Backup (optional inkl. Medien als Base64) */
export async function exportJson(state, withMedia = false) {
  const payload = { kind: 'sjoelbak-backup', exportedAt: Date.now(), state: { ...state, test: null, testMode: false, real: { ...state.real, undo: [] } }, media: {} };
  if (withMedia) {
    for (const m of state.config.media) {
      const b = await getMediaBlob(m.id);
      if (b) payload.media[m.id] = await blobToDataUrl(b);
    }
  }
  downloadBlob(new Blob([JSON.stringify(payload)], { type: 'application/json' }),
    `${slug(state.config.title)}-backup-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`);
}
export async function parseJsonBackup(file) {
  const data = JSON.parse(await file.text());
  if (data.kind !== 'sjoelbak-backup' || !data.state) throw new Error('Keine gültige Sjoelbak-Backup-Datei');
  for (const [id, url] of Object.entries(data.media || {})) await putMediaBlob(id, await dataUrlToBlob(url));
  return data.state;
}
