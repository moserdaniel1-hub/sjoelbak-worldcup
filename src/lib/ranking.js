// Ranglisten, Worldcup-Wertung (Variante A), Rekorde, Statistik, KI-Newsflash (regelbasiert)
import { displayName, catPhrase, fmtDateShort, fmtMoney, parseDate } from './utils';

export const boardsOf = (s) => [s.b1, s.b2, s.b3];

/**
 * Vergleich zweier Serien (besser = negativ)
 * 1) Total  2) Höchstes Einzelbrett  3) Früheres Brett (Brett, auf dem das Höchste erzielt wurde: B1 vor B2 vor B3)
 * 4) Zweithöchstes Einzelbrett  5) früher gespielt
 */
export function cmpSeries(a, b) {
  if (b.total !== a.total) return b.total - a.total;
  const A = boardsOf(a), B = boardsOf(b);
  const mA = Math.max(...A), mB = Math.max(...B);
  if (mB !== mA) return mB - mA;
  const iA = A.indexOf(mA), iB = B.indexOf(mB);
  if (iA !== iB) return iA - iB;
  const sA = [...A].sort((x, y) => y - x)[1], sB = [...B].sort((x, y) => y - x)[1];
  if (sB !== sA) return sB - sA;
  return (a.ts || 0) - (b.ts || 0);
}

export const eventSeries = (series, eventId) => series.filter((s) => s.eventId === eventId);

/** Tagesrangliste je Kategorie: beste Serie pro Spieler zählt, weitere Serien = Re-Buys */
export function eventRanking(players, series, eventId, categories) {
  const pmap = new Map(players.map((p) => [p.id, p]));
  const byPlayer = new Map();
  for (const s of series) {
    if (s.eventId !== eventId || !pmap.has(s.playerId)) continue;
    if (!byPlayer.has(s.playerId)) byPlayer.set(s.playerId, []);
    byPlayer.get(s.playerId).push(s);
  }
  const res = {};
  categories.forEach((c) => (res[c.id] = []));
  for (const [pid, list] of byPlayer) {
    const p = pmap.get(pid);
    const best = [...list].sort(cmpSeries)[0];
    const row = { player: p, best, count: list.length, rebuys: list.length - 1, lastTs: Math.max(...list.map((x) => x.ts)) };
    (res[p.category] ||= []).push(row);
  }
  for (const k of Object.keys(res)) {
    res[k].sort((a, b) => cmpSeries(a.best, b.best));
    res[k].forEach((r, i) => (r.rank = i + 1));
  }
  return res;
}

/** Tages-Einzelbrett-Highscore je Kategorie (bei Gleichstand: wer ihn zuerst erzielt hat) */
export function dayBoardHighscores(players, series, eventId) {
  const pmap = new Map(players.map((p) => [p.id, p]));
  const out = {};
  const sorted = eventSeries(series, eventId).sort((a, b) => a.ts - b.ts);
  for (const s of sorted) {
    const p = pmap.get(s.playerId); if (!p) continue;
    const B = boardsOf(s); const m = Math.max(...B);
    const cur = out[p.category];
    if (!cur || m > cur.value) out[p.category] = { value: m, board: B.indexOf(m) + 1, player: p, series: s };
  }
  return out;
}

export function rankPoints(config, rank) {
  return config.points[rank - 1] ?? config.pointsRest;
}

/** Punkte eines Events je Spieler (Rangpunkte + Bonus) */
export function eventPoints(config, players, series, eventId) {
  const ranking = eventRanking(players, series, eventId, config.categories);
  const highs = dayBoardHighscores(players, series, eventId);
  const pts = new Map();
  for (const rows of Object.values(ranking)) {
    for (const r of rows) pts.set(r.player.id, { rank: r.rank, points: rankPoints(config, r.rank), bonus: 0, best: r.best });
  }
  for (const h of Object.values(highs)) {
    const e = pts.get(h.player.id);
    if (e) e.bonus = config.bonusHighscore || 0;
  }
  return pts;
}

/** Ist ein Event abgeschlossen („Event beenden“ gedrückt)? */
export const isEventEnded = (eventState, eventId) => !!eventState?.[eventId]?.ended;

/** Zellen-Text einer Worldcup-Event-Spalte: „13★“ wenn ein Bonus enthalten ist */
export function wcCell(r, i, star = '★') {
  if (!r.played[i]) return '–';
  return `${r.vals[i]}${r.details[i]?.bonus ? star : ''}`;
}

/**
 * Worldcup-Gesamtwertung mit Streichresultat.
 * Es zählen nur abgeschlossene Events (eventState[id].ended); laufende/kommende Events bleiben leer.
 */
/** Alle Events der Saison abgeschlossen? */
export const seasonComplete = (config, eventState) => config.events.length > 0 && config.events.every((e) => isEventEnded(eventState, e.id));
/** Ist der Finaltag (letzter Event) aktiv und noch nicht beendet? */
export const isFinalDay = (config, eventState) => {
  const last = config.events[config.events.length - 1];
  return !!last && config.activeEventId === last.id && !isEventEnded(eventState, last.id);
};
/**
 * Darf der Worldcup-Stand öffentlich gezeigt werden? Nach Event 1, 2, 3 … ja (Zwischenstand).
 * Am Finaltag bleibt er geheim (Spannung!) und wird nach dem letzten Event als Schlussrangliste enthüllt.
 */
export const worldcupRevealed = (config, eventState) => config.worldcupSecret === false || !isFinalDay(config, eventState);

export function worldcupStandings(config, players, series, eventState) {
  const evs = config.events;
  const perEvent = evs.map((e) => (isEventEnded(eventState, e.id) ? eventPoints(config, players, series, e.id) : new Map()));
  const countedSeries = series.filter((s) => isEventEnded(eventState, s.eventId));
  // Während der Saison wird alles laufend zusammengezählt; das Streichresultat gilt erst, wenn alle Events
  // abgeschlossen sind. Wer nicht an allen Events war, hat sein Streichresultat im verpassten Event (0 Punkte).
  const final = seasonComplete(config, eventState);
  const counted = final ? Math.max(1, evs.length - (config.dropResults || 0)) : evs.length;
  const res = {};
  config.categories.forEach((c) => (res[c.id] = []));
  for (const p of players) {
    const vals = perEvent.map((m) => { const e = m.get(p.id); return e ? e.points + e.bonus : 0; });
    const played = perEvent.map((m) => m.has(p.id));
    if (!played.some(Boolean)) continue;
    const order = vals.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v || a.i - b.i);
    const countedIdx = new Set(order.slice(0, counted).map((o) => o.i));
    const total = order.slice(0, counted).reduce((a, o) => a + o.v, 0);
    const dropped = vals.map((v, i) => !countedIdx.has(i) && played[i]);
    const wins = perEvent.filter((m) => m.get(p.id)?.rank === 1).length;
    let bestBoard = 0;
    for (const s of countedSeries) if (s.playerId === p.id) bestBoard = Math.max(bestBoard, s.b1, s.b2, s.b3);
    (res[p.category] ||= []).push({ player: p, vals, played, dropped, total, gross: vals.reduce((a, b) => a + b, 0), wins, bestBoard,
      details: perEvent.map((m) => m.get(p.id) || null) });
  }
  for (const k of Object.keys(res)) {
    res[k].sort((a, b) => b.total - a.total || b.wins - a.wins || b.bestBoard - a.bestBoard || b.gross - a.gross);
    res[k].forEach((r, i) => (r.rank = i + 1));
  }
  return res;
}

/** Rekorde je Kategorie: 1 Brett und 3 Bretter. eventId=null → Worldcup gesamt */
export function records(config, players, series, eventId = null) {
  const pmap = new Map(players.map((p) => [p.id, p]));
  const out = {};
  config.categories.forEach((c) => (out[c.id] = { board: null, total: null }));
  const list = [...(eventId ? eventSeries(series, eventId) : series)].sort((a, b) => a.ts - b.ts);
  for (const s of list) {
    const p = pmap.get(s.playerId); if (!p || !out[p.category]) continue;
    const r = out[p.category];
    const B = boardsOf(s); const m = Math.max(...B);
    if (!r.board || m > r.board.value) r.board = { value: m, board: B.indexOf(m) + 1, player: p, eventId: s.eventId };
    if (!r.total || cmpSeries(s, r.total.series) < 0) r.total = { value: s.total, series: s, player: p, eventId: s.eventId };
  }
  return out;
}

/** Durchschnitt aller gespielten Serien je Kategorie: { [catId]: { avg, series, participants } } */
function catAverages(config, players, ev) {
  const catOf = new Map(players.map((p) => [p.id, p.category]));
  const out = {};
  for (const c of config.categories) out[c.id] = { avg: 0, series: 0, participants: 0, sum: 0, ids: new Set() };
  for (const s of ev) { const o = out[catOf.get(s.playerId)]; if (!o) continue; o.series++; o.sum += s.total; o.ids.add(s.playerId); }
  for (const o of Object.values(out)) { o.avg = o.series ? Math.round(o.sum / o.series) : 0; o.participants = o.ids.size; delete o.sum; delete o.ids; }
  return out;
}

export function eventStats(config, players, series, eventId) {
  const ev = eventSeries(series, eventId);
  const participants = new Set(ev.map((s) => s.playerId)).size;
  const sum = ev.reduce((a, s) => a + s.total, 0);
  const best = [0, 0, 0];
  for (const s of ev) boardsOf(s).forEach((v, i) => (best[i] = Math.max(best[i], v)));
  return {
    seriesCount: ev.length,
    participants,
    avg: ev.length ? Math.round(sum / ev.length) : 0,
    best,
    rebuys: Math.max(0, ev.length - participants),
    cash: ev.length * (Number(config.entryFee) || 0),
    byCat: catAverages(config, players, ev),
  };
}

/**
 * Nächster Event für Countdown/Ticker.
 * Der aktive Event zählt mit, solange er noch nicht begonnen hat (z. B. Event 1 vor dem ersten Termin).
 * excludeActive: nach „Event beenden“ den aktiven Event überspringen.
 */
export function nextEvent(config, now = Date.now(), excludeActive = false) {
  const sorted = [...config.events].sort((a, b) => parseDate(a.date, a.start) - parseDate(b.date, b.start));
  const active = config.events.find((e) => e.id === config.activeEventId);
  const after = sorted.filter((e) => parseDate(e.date, e.start).getTime() > now && !(excludeActive && e.id === active?.id));
  if (after.length) return after[0];
  // Fallback: nächster Event nach dem aktiven in der Liste
  const idx = sorted.findIndex((e) => e.id === active?.id);
  return sorted[idx + 1] || null;
}

/** Regelbasierter „KI-Newsflash“ aus der zuletzt gespeicherten Serie */
export function newsflash(config, players, series, eventId, publicView = true) {
  const ev = eventSeries(series, eventId).sort((a, b) => a.ts - b.ts);
  const msgs = [];
  if (config.show.newsText?.trim()) msgs.push(config.show.newsText.trim());
  if (!ev.length) {
    msgs.push(`Willkommen beim ${config.title}! Die ersten Resultate folgen in Kürze – 1 Serie = ${fmtMoney(config.entryFee, config.currency)}`);
    return msgs;
  }
  const last = ev[ev.length - 1];
  const pmap = new Map(players.map((p) => [p.id, p]));
  const p = pmap.get(last.playerId);
  if (!p) return msgs;
  const cat = config.categories.find((c) => c.id === p.category);
  const name = displayName(p, publicView).toUpperCase();
  const B = boardsOf(last); const m = Math.max(...B);
  const before = ev.slice(0, -1);
  const prevHigh = before.filter((s) => pmap.get(s.playerId)?.category === p.category).reduce((a, s) => Math.max(a, s.b1, s.b2, s.b3), 0);
  const nowRank = eventRanking(players, ev, eventId, config.categories)[p.category] || [];
  const prevRank = eventRanking(players, before, eventId, config.categories)[p.category] || [];
  const leaderNow = nowRank[0], leaderPrev = prevRank[0];
  let s = '';
  if (m > prevHigh && before.length) s += `NEUER TAGESREKORD! ${name} (${m} Pkt. Brett ${B.indexOf(m) + 1} | ${last.total} Total)`;
  else s += `${name} spielt ${last.total} Pkt. (${B.join(' / ')})`;
  if (leaderNow?.player.id === p.id) s += ` und führt ${catPhrase(cat)}!`;
  else { const r = nowRank.find((x) => x.player.id === p.id); s += r ? ` – aktuell Rang ${r.rank} ${catPhrase(cat)}.` : '.'; }
  msgs.push(s);
  if (leaderNow && leaderPrev && leaderNow.player.id !== leaderPrev.player.id) {
    msgs.push(`Wechsel ${catPhrase(cat)}: ${displayName(leaderNow.player, publicView)} (${leaderNow.best.total} Pkt.) überholt ${displayName(leaderPrev.player, publicView)} (${leaderPrev.best.total} Pkt.)!`);
  }
  return msgs;
}

export function tickerItems(config, players, series, eventId, publicView = true) {
  const items = [];
  const ranking = eventRanking(players, series, eventId, config.categories);
  const highs = dayBoardHighscores(players, series, eventId);
  for (const c of config.categories) {
    const l = ranking[c.id]?.[0];
    if (l) items.push(`${displayName(l.player, publicView).toUpperCase()} FÜHRT ${catPhrase(c).toUpperCase()} (${l.best.total} PKT.)`);
    const h = highs[c.id];
    if (h) items.push(`TAGES-HIGHSCORE ${c.name.toUpperCase()}: ${h.value} PKT. AUF BRETT ${h.board}`);
  }
  const nx = nextEvent(config);
  if (nx) items.push(`NÄCHSTER EVENT: ${fmtDateShort(nx.date)}${nx.date.slice(0, 4)} • ${nx.start}–${nx.end} UHR`);
  if (config.website) items.push(config.website.toUpperCase());
  items.push(`1 SERIE = ${fmtMoney(config.entryFee, config.currency)}`);
  if (config.tickerExtra?.trim()) config.tickerExtra.split('\n').filter(Boolean).forEach((t) => items.push(t.trim().toUpperCase()));
  return items;
}
