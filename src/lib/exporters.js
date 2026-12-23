// Exporte: Excel/CSV (Spieler), PDF (Ranglisten), JSON-Backup, öffentlicher Live-Snapshot
import { downloadBlob, displayName, fmtDate, fmtTime, slug } from './utils';
import { eventRanking, worldcupStandings, records, eventStats, rankPoints, wcCell, isEventEnded, worldcupRevealed, seasonComplete } from './ranking';
import { getMediaBlob, putMediaBlob, blobToDataUrl, dataUrlToBlob } from './media';
import { dataOf } from './store';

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

/** PDF mit Tagesrangliste(n), Worldcup-Wertung und Rekorden */
export async function exportResultsPdf(pub, eventId, { internal = false } = {}) {
  const { jsPDF } = await import('jspdf');
  const { autoTable } = await import('jspdf-autotable');
  const c = pub.config;
  const ev = c.events.find((e) => e.id === eventId) || c.events[0];
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const header = (title) => {
    doc.setFillColor(15, 23, 42); doc.rect(0, 0, W, 26, 'F');
    doc.setTextColor(245, 158, 11); doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
    doc.text(c.title.toUpperCase(), 12, 11);
    doc.setTextColor(255, 255, 255); doc.setFontSize(10); doc.setFont('helvetica', 'normal');
    doc.text(`${c.venueName} · ${c.address}`, 12, 17);
    doc.text(title, 12, 22.5);
    doc.setTextColor(20, 20, 20);
  };
  header(`${ev.name} · ${fmtDate(ev.date, true)} · Rangliste (Stand ${fmtDate(new Date().toISOString().slice(0, 10))} ${fmtTime(Date.now())})`);
  const st = eventStats(c, pub.players, pub.series, ev.id);
  doc.setFontSize(9);
  doc.text(`Serien: ${st.seriesCount}  ·  Teilnehmer: ${st.participants}  ·  Ø ${st.avg} Pkt.  ·  Beste Bretter B1 ${st.best[0]} / B2 ${st.best[1]} / B3 ${st.best[2]}  ·  Re-Buys: ${st.rebuys}`, 12, 32);
  const rk = eventRanking(pub.players, pub.series, ev.id, c.categories);
  let y = 36;
  for (const cat of c.categories) {
    const rows = (rk[cat.id] || []).map((r) => [r.rank, displayName(r.player, true), r.best.b1, r.best.b2, r.best.b3, r.best.total, r.rebuys, rankPoints(c, r.rank)]);
    autoTable(doc, {
      startY: y, head: [[{ content: `Kategorie: ${cat.name}`, colSpan: 8, styles: { fillColor: [217, 119, 6], textColor: 255 } }], ['Rang', 'Name', 'B1', 'B2', 'B3', 'Total', 'Re-Buys', 'WC-Pkt.']],
      body: rows.length ? rows : [['', 'Noch keine Resultate', '', '', '', '', '', '']],
      styles: { fontSize: 8.5, cellPadding: 1.4 }, headStyles: { fillColor: [30, 41, 59] }, margin: { left: 12, right: 12 },
      columnStyles: { 0: { cellWidth: 12 }, 5: { fontStyle: 'bold' } },
    });
    y = doc.lastAutoTable.finalY + 6;
  }
  // Worldcup – öffentlich erst nach dem letzten Event (Überraschung); intern für die Turnierleitung jederzeit
  const showWc = internal || worldcupRevealed(c, pub.eventState);
  const done = c.events.filter((e) => isEventEnded(pub.eventState, e.id)).length;
  if (showWc) {
  doc.addPage(); header(seasonComplete(c, pub.eventState)
    ? `Worldcup-Schlussrangliste ${c.season || ''} (${c.events.length} Events, ${c.dropResults} Streichresultat)`
    : `${internal && !worldcupRevealed(c, pub.eventState) ? 'INTERN – NICHT VERÖFFENTLICHEN • ' : ''}Worldcup-Zwischenstand nach ${done} von ${c.events.length} Events (Streichresultat erst am Schluss)`);
  const wc = worldcupStandings(c, pub.players, pub.series, pub.eventState);
  y = 32;
  for (const cat of c.categories) {
    const rows = (wc[cat.id] || []).map((r) => [r.rank, displayName(r.player, true), ...r.vals.map((v, i) => (r.played[i] && r.dropped[i] ? `(${wcCell(r, i, '*')})` : wcCell(r, i, '*'))), r.total]);
    autoTable(doc, {
      startY: y, head: [[{ content: `Worldcup ${cat.name}`, colSpan: 3 + c.events.length, styles: { fillColor: [217, 119, 6], textColor: 255 } }], ['Rang', 'Name', ...c.events.map((e) => e.name.replace('Event ', 'E')), 'Total']],
      body: rows.length ? rows : [['', 'Noch keine Resultate', ...c.events.map(() => ''), '']],
      styles: { fontSize: 8.5, cellPadding: 1.4 }, headStyles: { fillColor: [30, 41, 59] }, margin: { left: 12, right: 12 },
    });
    y = doc.lastAutoTable.finalY + 6;
  }
  }
  const rec = records(c, pub.players, pub.series);
  autoTable(doc, {
    startY: y, head: [['Rekorde', '1 Brett', 'Spieler', '3 Bretter', 'Spieler']],
    body: c.categories.map((cat) => { const r = rec[cat.id]; return [cat.name, r.board?.value ?? '–', r.board ? displayName(r.board.player, true) : '–', r.total?.value ?? '–', r.total ? displayName(r.total.player, true) : '–']; }),
    styles: { fontSize: 8.5 }, headStyles: { fillColor: [30, 41, 59] }, margin: { left: 12, right: 12 },
  });
  doc.setFontSize(7.5); doc.setTextColor(120);
  doc.text(`* = inkl. +${c.bonusHighscore} Bonus Tages-Highscore (1 Brett). Klammerwerte = Streichresultat. Nur abgeschlossene Events zählen.`, 12, 286);
  doc.text('Tie-Breaker: höchstes Einzelbrett > früheres Brett > zweithöchstes Brett.', 12, 290);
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
